// 208 KORUMALARININ D1 SINIFLAMASI — HEDEFLİ ÖLÇÜM (17 Aralık; 241 §10.3 A-2, görev 20). YALNIZ YEREL.
// NEDEN: 208 (üretim silme kilit sırası; canlıda kurulu) temiz zincire kurulamıyor (önkoşulu canlıdaki uretim_sil gövdesini ister).
// Kullanıcı: "208'i yalnız eski paket olduğu için zorunlu sayma" → 208'in her değişikliği D1'de (temiz kurulum, yalnız yeni model)
// hâlâ erişilebilir bir yarışı mı kapatıyor, ölç. 208'in düzelttiği şey KİLİT SIRASI: aynı üretime dokunan iki işlem ters sırada kilit
// alırsa Postgres kilitlenmeyi (deadlock) yakalar ve birini 40P01 ile geri alır — yarım kayıt kalmaz; etki KULLANILABİLİRLİK (işlem
// reddi), veri bütünlüğü değil. Yine de kullanıcı yolundan doğabiliyorsa D1'de gereklidir.
// Ölçülenler (taze zincir, D1, Yönetici oturumu — PostgREST benzetimi):
//   R-1 eski stok fişi (üretime bağlı) D1'de doğamaz; R-2 rezervasyon satırı doğamaz → 208'in rezervasyon / stok fişi kilit adımları D1'de boş.
//   R-3 üretime bağlı PARA fişi (fis_kes para ailesi, uretimId) D1'de doğabilir mi.
//   R-4 bu fişle uretim_sil, fis_bag_coz yolu ve fis_iptal_rez D1'de çağrılabilir mi (her biri geri alınan işlemde; kayıt kalmaz).
//   R-5 zincirdeki gövdelerde kilit sırası: hangisi üretimi fişten ÖNCE, hangisi SONRA kilitliyor (gövde metninden, ilk geçiş sırası).
//   R-6 (17 Aralık, 208 eşdeğeri — 241 YÖ-1): iki gerçek oturumla eşzamanlılık sondası; önce eşdeğer geri alınmış, sonra kurulu hâlde.
// Fikstür (sunucu rolüyle, BİLİNÇLİ): bir eski üretim satırı + bir cari. D1'de uygulama eski üretimi uretim_planla ile açar; bu ölçüm
// planlama yolunu değil, üretime bağlı fişin doğup doğamadığını ölçer.
// Kendi tabanı: TK_208_DB (varsayılan tk_208), her koşuda silinip kurulur. Çıktı: cikti/k208.txt.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");

const KOK = path.resolve(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/k208.txt");
const DB = process.env.TK_208_DB || "tk_208";
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];
const YON = "tk-yonetici@atolye.local";
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const bilgi = (ad, ayrinti) => yaz(`BİLGİ ${ad} — ${ayrinti}`);
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 170);
let c;
// geriAl: işlem sonunda ROLLBACK (yalnız "çağrılabilir mi" ölçülür, kayıt kalmaz).
async function oturum(sql, p = [], { geriAl = false } = {}) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: YON, sub: sub(YON) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    const r = await c.query(sql, p);
    await c.query(geriAl ? "rollback" : "commit");
    return { ok: true, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e) { await c.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
const sonuc = (r) => (r.ok ? "kabul" : `ret ${r.kod} ${kisa(r.ileti)}`);
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };

async function main() {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# 208 korumalarının D1 sınıflaması — uygulama sürümü ${SURUM}; zincir stok-v2/temiz-kurulum/kur.sh`);
  execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-q", "-d", "postgres", "-c", `drop database if exists ${DB}`]); // yalnız kendi tabanı
  execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: YON }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 });
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  ok("R-0 açık dönem D1", (await deger("select acik_donem from stk2_ayar")) === "D1");
  // Fikstür (sunucu rolü): eski üretim + cari.
  await c.query("insert into public.cariler (id, unvan, tip) values ('c-208', 'Usta 208', 'Tedarikçi')");
  await c.query("insert into public.uretim (id) values ('u-208')");
  const YUK = JSON.parse(fs.readFileSync(path.join(KOK, "test/model2/eski-yol-yuk.json"), "utf8"));
  const yukHazirla = (ad, n) => {
    const y = JSON.parse(JSON.stringify(YUK[ad]).split("«N»").join(n).split("«FIS»").join(`F-${n}`).split("inc-musteri").join("c-208"));
    y.istemci = { surum: SURUM };
    // Üretim bağlı fiş sunucuda "üretim fişi" sayılır (rct_teslim_fis_denetle KR097): güncel istemcinin reçete tüketim işaretini taşır.
    if (y.fis) { y.fis.uretimId = "u-208"; y.fis.ek = { ...(y.fis.ek || {}), receteTuketimi: true }; }
    for (const s of (y.cari && y.cari.satirlar) || []) { s.id = `hrk-${n}`; s.uretim_id = "u-208"; Object.assign(s.ek || {}, { resmiTutar: 10, matrah: 10, kdvOrani: 0, kdvTutari: 0 }); }
    return y;
  };
  // R-1: üretime bağlı eski stok fişi.
  let r = await oturum("select fis_kes($1::jsonb) r", [JSON.stringify(yukHazirla("stok", "208s"))]);
  ok("R-1 üretime bağlı eski STOK fişi D1'de doğamaz", !r.ok && /^M20/.test(r.kod || ""), sonuc(r));
  // R-2: rezervasyon satırı (sunucu rolüyle bile).
  try { await c.query("insert into public.stok_rezervasyonlari (id) values ('rz-208')"); r = { ok: true }; } catch (e) { r = { ok: false, kod: e.code, ileti: e.message }; }
  ok("R-2 rezervasyon satırı D1'de doğamaz (sunucu rolüyle de)", !r.ok && r.kod === "M2003", sonuc(r));
  // R-3: üretime bağlı para fişi.
  r = await oturum("select fis_kes($1::jsonb) r", [JSON.stringify(yukHazirla("para", "208p"))]);
  const paraFis = await deger("select id from public.stk_fis where uretim_id = 'u-208' and aile = 'para' and not iptal limit 1");
  bilgi("R-3 üretime bağlı PARA fişi (fis_kes para, uretimId) D1'de", `${sonuc(r)} · stk_fis.uretim_id dolu fiş: ${paraFis || "yok"}`);
  const paraVar = Boolean(paraFis);
  // R-4: bu fişe dokunan yollar D1'de çağrılabilir mi (geri alınan işlemlerde).
  if (paraVar) {
    const fisNo = paraFis; // stk_fis kimliği fiş numarasıdır
    const a = await oturum("select uretim_sil($1::jsonb) r", [JSON.stringify({ id: "u-208", istek: "us-208", sebep: "k208", istemci: { surum: SURUM } })], { geriAl: true });
    const b = await oturum("select fis_iptal_rez($1::jsonb) r", [JSON.stringify({ fisler: [fisNo], sebep: "k208", rez: [], istek: "ir-208", istemci: { surum: SURUM } })], { geriAl: true });
    const t = await oturum("select fis_iptal_toplu($1::jsonb) r", [JSON.stringify({ fisler: [fisNo], sebep: "k208", istek: "it-208", istemci: { surum: SURUM } })], { geriAl: true });
    bilgi("R-4 üretime bağlı para fişiyle D1'de çağrı (geri alındı)", `uretim_sil ${sonuc(a)} · fis_iptal_rez ${sonuc(b)} · fis_iptal_toplu ${sonuc(t)}`);
  }
  // R-5: kilit sırası (gövde metninde üretim satırı kilidinin fiş / kasa kilidine göre yeri).
  const sira = async (ad) => {
    const g = await deger("select prosrc from pg_proc where oid = to_regprocedure($1)", [`public.${ad}(jsonb)`]);
    if (!g) return { ad, yok: true };
    const gs = g.replace(/--[^\n]*/g, "");
    const uret = gs.search(/from public\.uretim\b[^;]*for update|perform 1 from public\.uretim where[^;]*for update|from public\.uretim u[^;]*for update/i);
    const fis = gs.search(/from public\.stk_fis[^;]*for update|kas_hesap_kilitle|fis_iptal_toplu\(/i);
    return { ad, uret, fis, once: uret < 0 ? "üretim kilidi yok" : fis < 0 ? "fiş kilidi yok" : uret < fis ? "ÜRETİM → fiş" : "fiş → ÜRETİM" };
  };
  // fis_iptal zincirde M7b1 sarmalayıcısı; özgün gövde fis_iptal__m7b1fk (208 eşdeğeri onu değiştirir).
  const ADLAR = ["uretim_sil", "uretim_plan_geri_al", "fis_iptal__m7b1fk", "fis_iptal_toplu", "fis_bag_coz", "fis_iptal_rez"];
  const siraOlc = async () => { const s = []; for (const ad of ADLAR) s.push(await sira(ad)); return s; };
  const tersMi = (s) => s.some((x) => x.once === "ÜRETİM → fiş") && s.some((x) => x.once === "fiş → ÜRETİM");
  const siraYaz = (s) => s.map((x) => `${x.ad}: ${x.yok ? "YOK" : x.once}`).join(" · ");
  const PSQL = (dosya) => execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", DB, "-f", path.join(KOK, dosya)], { stdio: ["ignore", "pipe", "pipe"] });
  // R-6 EŞZAMANLILIK SONDASI (gerçek iki oturum; pencere genişletme yok, gövde değişmez): H oturumu üretim satırını tutar (fis_iptal_rez'in
  // ilk adımı: ÜRETİM), P oturumu yolu çağırır ve bir kilitte bekler; sonra H aynı işlemde fişi ister (fis_iptal_rez'in ikinci adımı: fiş).
  // P fişi üretimden ÖNCE kilitlediyse bu ters çifttir → Postgres 40P01 ile birini geri alır. ÜRETİM → fiş sırasında H fişi hemen alır,
  // H bitince P sürer. P'nin sonucu kayıt bırakmaz (geri alınır); yalnız kilitlenme olup olmadığı ölçülür.
  const sonda = async (ad, yuk) => {
    const H = new Client({ host: "127.0.0.1", database: DB, user: "postgres" }), P = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
    await H.connect(); await P.connect();
    const pPid = (await P.query("select pg_backend_pid() p")).rows[0].p;
    const out = { ad };
    try {
      await H.query("begin"); await H.query("set local statement_timeout = '15s'");
      await H.query("select 1 from public.uretim where id = 'u-208' for update");
      await P.query("begin"); await P.query("set local statement_timeout = '20s'");
      await P.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
        [JSON.stringify({ role: "authenticated", email: YON, sub: sub(YON) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
      await P.query("set local role authenticated");
      const pSoz = P.query(`select ${ad}($1::jsonb) r`, [JSON.stringify(yuk)]).then(() => ({ ok: true }), (e) => ({ ok: false, kod: e.code, ileti: e.message }));
      let bekliyor = false;
      for (let i = 0; i < 100 && !bekliyor; i++) {
        bekliyor = (await c.query("select wait_event_type = 'Lock' b from pg_stat_activity where pid = $1", [pPid])).rows[0]?.b === true;
        if (!bekliyor) await new Promise((r) => setTimeout(r, 50));
      }
      out.bekledi = bekliyor;
      const t0 = Date.now();
      try { await H.query("select 1 from public.stk_fis where id = $1 for update", [paraFis]); out.h = { ok: true }; }
      catch (e) { out.h = { ok: false, kod: e.code }; }
      out.hMs = Date.now() - t0;
      await H.query("rollback").catch(() => {});
      out.p = await pSoz;
      await P.query("rollback").catch(() => {});
    } finally { await H.end().catch(() => {}); await P.end().catch(() => {}); }
    out.kilitlenme = (out.h && out.h.kod === "40P01") || (out.p && out.p.kod === "40P01");
    out.yazi = `${ad}: P kilit bekledi ${out.bekledi ? "evet" : "HAYIR"} · H fişi ${out.h.ok ? `aldı (${out.hMs} ms)` : out.h.kod} · P ${out.p.ok ? "kabul (geri alındı)" : out.p.kod + " " + kisa(out.p.ileti).slice(0, 90)}`;
    return out;
  };
  const yukler = paraVar ? [
    ["uretim_sil", { id: "u-208", istek: "us-208s", sebep: "k208", istemci: { surum: SURUM } }],
    ["fis_iptal", { no: paraFis, sebep: "k208", istemci: { surum: SURUM } }],
    ["fis_iptal_toplu", { fisler: [paraFis], sebep: "k208", istek: "it-208s", istemci: { surum: SURUM } }]] : [];
  // ÖNCE: 208 eşdeğeri geri alınmış zincir (kur.sh §4b-4 öncesi hâl). Sondanın ters çifti gerçekten yakaladığını gösterir.
  PSQL("stok-v2/temiz-kurulum/208-esdegeri-geri-al.sql");
  const sOnce = await siraOlc();
  bilgi("R-5 ÖNCE (eşdeğer geri alınmış) kilit sırası", siraYaz(sOnce) + ` · ters çift ${tersMi(sOnce) ? "VAR" : "yok"}`);
  const r6once = [];
  for (const [ad, y] of yukler) r6once.push(await sonda(ad, y));
  bilgi("R-6 ÖNCE eşzamanlı sonda", r6once.map((x) => x.yazi).join(" | "));
  ok("R-6a eşdeğer yokken sonda ters çifti yakalar: uretim_sil fişi üretimden önce tutar → 40P01 (kilitlenme)", paraVar && tersMi(sOnce) && r6once[0] && r6once[0].kilitlenme,
    r6once[0] ? r6once[0].yazi : "para fişi yok");
  // SONRA: 208 eşdeğeri yeniden kurulur (zincirdeki son hâl).
  PSQL("stok-v2/temiz-kurulum/208-esdegeri.sql");
  const s = await siraOlc();
  bilgi("R-5 zincir gövdelerinde kilit sırası (208 eşdeğeri kurulu)", siraYaz(s));
  const ters = tersMi(s);
  // uretim_plan_geri_al gövdesinde fiş kilidi yok: üretimi kilitledikten SONRA uretim_sil'i çağırır, fişler orada (üretim → fiş) kilitlenir.
  ok("R-5 208 eşdeğeriyle ters çift YOK — her yol üretimi kilitler; fişi kilitleyenlerin hepsi ÜRETİM → fiş (plan geri alma fişi uretim_sil içinde)",
    !ters && s.every((x) => !x.yok && (x.once === "ÜRETİM → fiş" || (x.ad === "uretim_plan_geri_al" && x.once === "fiş kilidi yok"))), siraYaz(s));
  const r6 = [];
  for (const [ad, y] of yukler) r6.push(await sonda(ad, y));
  ok("R-6b 208 eşdeğeriyle üç yol (uretim_sil, fis_iptal, fis_iptal_toplu) kilitlenmez: P üretimde bekler, H fişi hemen alır, 40P01 yok",
    paraVar && r6.length === 3 && r6.every((x) => x.bekledi && x.h.ok && !x.kilitlenme && x.hMs < 900), r6.map((x) => x.yazi).join(" | "));
  const kalanFis = await deger("select count(*)::int from public.stk_fis where uretim_id = 'u-208' and not iptal");
  ok("R-6c sondalar kayıt bırakmadı — para fişi geçerli, üretim yerinde", kalanFis === 1 && (await deger("select count(*)::int from public.uretim where id = 'u-208'")) === 1, `geçerli fiş ${kalanFis}`);
  yaz(`# SINIF: ${paraVar ? "208'in fiş ↔ üretim sırası D1'de GEREKLİ (para fişi üretime bağlanabiliyor); temiz zincirde 208-esdegeri.sql ile KURULU (R-5, R-6)" : "D1'de erişilemez görünüyor (ayrıntı yukarıda)"}`
    + "; rezervasyon / stok fişi adımları D1'de boş (R-1, R-2). uretim_plan_geri_al ve fis_bag_coz yalnız gövde sırasıyla ölçüldü (sipariş / plan fikstürü yok).");
  yaz(`# SONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  await c.end();
  execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-q", "-d", "postgres", "-c", `drop database if exists ${DB}`]);
  fs.writeFileSync(CIKTI, satirlar.join("\n").split(process.env.TK_MASKE || "\u0000").join("<S>") + "\n");
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
