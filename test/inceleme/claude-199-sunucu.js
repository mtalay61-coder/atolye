// 199 SUNUCU SINAMASI — üretim silme koruması (stok-v2/guvenlik/199-uretim-silme-koruma-uygula.sql), yerel PostgreSQL.
// Her senaryo zincir anlık görüntüsünün (ZINCIR_ONCEKI_g_s1..s4) taze kopyasında koşar:
//   s1 — üretim planlandı, hiç iş verilmedi, fiş yok      → silinebilmeli
//   s2 — bir adım personele verildi (6 adet), teslim yok   → KR159; "İş vermeyi iptal et" (196) sonrası silinebilmeli
//   s3 — 4 adet teslim alındı (fiş ÜRT-…001), 2 adet verildi → KR158
//   s4 — üretim tamamlandı, mamul stoğa eklendi            → KR158
// Üç silme yolu ölçülür: uretim_sil (12), uretim_plan_geri_al (174, istemcinin bugünkü yolu), doğrudan REST DELETE (eski istemci).
// Oturum: Yönetici JWT'si (ali@atolye.local, rolü her yetkiyi geçer) — kural "Yönetici dahil" olduğu için en güçlü hesapla sınanır.
// Ret senaryolarında ölçümün TAMAMI (üretim, atamalar, fiş/hareket iptal durumu, öteki tablolar) değişmemeli.
// Kullanım: KOPRU_PG=<pg modülü> node test/inceleme/claude-199-sunucu.js [SENARYO,...]   (ZINCIR_ONCEKI=zincir_3369 öntanımlı)
"use strict";
const path = require("path");
const { execFileSync } = require("child_process");
const { Client } = require(process.env.KOPRU_PG || "pg");

const KOK = path.resolve(__dirname, "..", "..");
const ONCEKI = process.env.ZINCIR_ONCEKI || "zincir_3369";
const UYGULA = path.join(KOK, "stok-v2/guvenlik/199-uretim-silme-koruma-uygula.sql");
const GERI_AL = path.join(KOK, "stok-v2/guvenlik/199-uretim-silme-koruma-geri-al.sql");
const IS_IPTAL = path.join(KOK, "stok-v2/guvenlik/196-is-verme-iptal-uygula.sql");
const EMIR = "uretim-mxdozfcf-pxzk";
const YONETICI = "ali@atolye.local";
const psql = (db, args) => execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-d", db, ...args], { stdio: "pipe" }).toString();
const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
const SONUC = [];

function kopya(ad, kaynak, dosyalar = [UYGULA]) {
  const db = `s199_${ad.toLowerCase()}`;
  psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]);
  psql("postgres", ["-qc", `create database ${db} template ${ONCEKI}_g_${kaynak}`]);
  for (const f of dosyalar) psql(db, ["-v", "ON_ERROR_STOP=1", "-q", "-f", f]);
  return db;
}
async function baglan(db) { const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect(); return c; }
async function q(c, sql, deg) { return (await c.query(sql, deg)).rows; }

const OLCU_SQL = `select
  (select count(*)::int from public.uretim where id = '${EMIR}') uretim,
  (select count(*)::int from public.uretim_atamalari where uretim_id = '${EMIR}') atama,
  (select count(*)::int from public.stk_fis where uretim_id = '${EMIR}' and iptal) fis_iptal,
  (select count(*)::int from public.stk_fis where uretim_id = '${EMIR}' and not iptal) fis_gecerli,
  (select count(*)::int from public.stk_hareket where uretim_id = '${EMIR}' and not iptal) stk_gecerli,
  (select count(*)::int from public.car_hareket where uretim_id = '${EMIR}' and not iptal) car_gecerli,
  (select md5(coalesce(string_agg(x, '|' order by x), '')) from (
     select 'h' || id || iptal::text || miktar::text x from public.stk_hareket
     union all select 'c' || id || iptal::text || tutar::text from public.car_hareket
     union all select 'r' || id || miktar::text || coalesce(tuketilen, 0)::text from public.stok_rezervasyonlari
     union all select 'f' || id || iptal::text from public.stk_fis
     union all select 'u' || id || surum::text from public.uretim
     union all select 'a' || id || coalesce(verildi_mi, false)::text || coalesce(tamamlandi_mi, false)::text from public.uretim_atamalari
     union all select 'k' || id || miktar::text || coalesce(planlama::text, '') from public.siparis_kalemleri) z) yan_etki`;
const olc = async (c) => (await q(c, OLCU_SQL))[0];
const kisa = (r) => `üretim ${r.uretim} · atama ${r.atama} · fiş geçerli/iptal ${r.fis_gecerli}/${r.fis_iptal} · stok hrk ${r.stk_gecerli} · cari hrk ${r.car_gecerli} · yan etki ${String(r.yan_etki).slice(0, 8)}`;
const ayni = (x, y) => JSON.stringify(x) === JSON.stringify(y);
function denetle(ad, kosul, metin) { SONUC.push([ad, metin, kosul ? "GEÇTİ" : "KALDI"]); yaz(`  ${kosul ? "✓" : "✗"} ${metin}`); }
const sonucMetni = (s) => (s.ok ? `TAMAM ${JSON.stringify(s.r).slice(0, 160)}` : `RET ${s.kod}: ${s.ileti}`);

// Bir işlemi Yönetici oturumuyla (JWT + güncel sürüm başlığı) çalıştırır; başarılıysa commit, değilse rollback.
async function oturumla(c, sql, deg, eposta = YONETICI) {
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
    [JSON.stringify({ email: eposta, role: "authenticated" }), JSON.stringify({ "x-atolye-surum": "9.999.999" })]);
  try { const r = await q(c, sql, deg); await c.query("commit"); return { ok: true, r: r[0] ? Object.values(r[0])[0] : null }; }
  catch (e) { await c.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
const uretimSil = (c) => oturumla(c, "select public.uretim_sil($1::jsonb) r", [JSON.stringify({ id: EMIR, sebep: "199 sınama" })]);
// İstemcinin gönderdiği gibi: bu üretime bağlı kalemlerin önceki hâli + bağı boşaltılmış yeni satırları (076 planKalemFarki'nin karşılığı).
async function planGeriAl(c, istek) {
  const k = await q(c, "select jsonb_build_object('id', id, 'miktar', miktar, 'karsilanan', karsilanan, 'referansNo', planlama ->> 'referansNo') once,"
    + " to_jsonb(s) || '{\"planlama\": null}'::jsonb satir from public.siparis_kalemleri s where planlama ->> 'referansNo' = '10001'");
  return oturumla(c, "select public.uretim_plan_geri_al($1::jsonb) r", [JSON.stringify({ istek, id: EMIR, uretimNo: "10001", sebep: "Üretim 10001 silindi",
    kalemOnce: k.map((x) => x.once), kalemSatirlari: k.map((x) => x.satir), kalemSil: [] })]);
}
const restSil = (c) => oturumla(c, "with d as (delete from public.uretim where id = $1 returning id) select count(*)::int n from d", [EMIR]);

// Üç yolun üçü de reddetmeli, her birinden sonra hiçbir şey değişmemiş olmalı.
async function ucYolRet(ad, c, kod) {
  const once = await olc(c); yaz(`  önce: ${kisa(once)}`);
  for (const [yol, f] of [["uretim_sil", () => uretimSil(c)], ["uretim_plan_geri_al", () => planGeriAl(c, `ist-${ad}`)], ["REST DELETE", () => restSil(c)]]) {
    const s = await f(); yaz(`  ${yol}: ${sonucMetni(s)}`);
    denetle(ad, !s.ok && s.kod === kod && ayni(once, await olc(c)), `${yol} → ${kod}, hiçbir kayıt değişmedi (fişler iptal EDİLMEDİ)`);
  }
}

const SENARYO = {
  // ÖNCE (199 kurulu değil) — bugünkü davranışın kanıtı: Yönetici tamamlanmış üretimi tek çağrıyla siler, fişler iptal edilir.
  ONCE: async () => {
    const db = kopya("once", "s4", []); const c = await baglan(db);
    const once = await olc(c); yaz(`  önce: ${kisa(once)}`);
    const s = await uretimSil(c); yaz(`  uretim_sil (199 YOK): ${sonucMetni(s)}`);
    const son = await olc(c); yaz(`  sonra: ${kisa(son)}`);
    denetle("ONCE", s.ok && son.uretim === 0 && son.fis_gecerli === 0 && son.fis_iptal === 2, "199 yokken tamamlanmış üretim silindi, 2 fiş iptal edildi (korunacak durum)");
    await c.end(); },
  // s1: hiç iş verilmemiş → silinir (yanlış açılmış üretim temizlenebilmeli).
  P1: async () => {
    for (const [yol, f] of [["uretim_sil", uretimSil], ["uretim_plan_geri_al", (c) => planGeriAl(c, "ist-p1")], ["REST DELETE", restSil]]) {
      const db = kopya(`p1_${yol.split(" ")[0].replace(/[^a-z_]/gi, "")}`, "s1"); const c = await baglan(db);
      const s = await f(c); const son = await olc(c); yaz(`  ${yol}: ${sonucMetni(s)} · sonra: ${kisa(son)}`);
      denetle("P1", s.ok && son.uretim === 0, `iş verilmemiş üretim ${yol} ile silindi`);
      await c.end();
    }
  },
  // s2: verilmiş iş → KR159; 196 ile iş geri alınınca silinir.
  P2: async () => {
    const db = kopya("p2", "s2", [UYGULA, IS_IPTAL]); const c = await baglan(db);
    await ucYolRet("P2", c, "KR159");
    const iptal = await oturumla(c, "select public.is_verme_iptal($1::jsonb) r", [JSON.stringify({ istek: "ist-p2-iptal", uretimId: EMIR, proses: "Üretim",
      atamaId: "atama-mxdp06px-b1r2", once: { miktar: 6, personelId: "zc-usta", tamirMi: false } })]);
    yaz(`  İş vermeyi iptal et (196): ${sonucMetni(iptal)}`);
    const ara = await olc(c); yaz(`  iptal sonrası: ${kisa(ara)}`);
    denetle("P2", iptal.ok && ara.atama === 0, "iş verme iptal edildi (atama yok)");
    const s = await planGeriAl(c, "ist-p2-sil"); const son = await olc(c); yaz(`  uretim_plan_geri_al: ${sonucMetni(s)} · sonra: ${kisa(son)}`);
    denetle("P2", s.ok && son.uretim === 0, "iş geri alındıktan sonra üretim silindi");
    await c.end(); },
  // s3: teslim alınmış (kısmi) → KR158 her yolda; fiş iptal edilmez.
  P3: async () => { const db = kopya("p3", "s3"); const c = await baglan(db); await ucYolRet("P3", c, "KR158"); await c.end(); },
  // s4: tamamlanmış, stoğa eklenmiş → KR158 her yolda.
  P4: async () => { const db = kopya("p4", "s4"); const c = await baglan(db); await ucYolRet("P4", c, "KR158"); await c.end(); },
  // s3 + teslim sonradan geri alınmış (fiş ayrı işlemde iptal, atamalar bakımda silinmiş): fiş izi kaldığı için yine KR158 (katı yorum).
  P5: async () => {
    const db = kopya("p5", "s3"); const c = await baglan(db);
    const g = await oturumla(c, "select public.fis_iptal_toplu($1::jsonb) r", [JSON.stringify({ fisler: ["ÜRT-261207001"], sebep: "Teslimi geri al (sınama)" })]);
    yaz(`  teslimi geri al (fiş iptali, ayrı işlem): ${sonucMetni(g)}`);
    await c.query("delete from public.uretim_atamalari where uretim_id = $1", [EMIR]);
    await c.query("update public.uretim set proses_ilerleme = (select jsonb_agg(e - 'atamalar' || jsonb_build_object('verildiMi', false, 'tamamlandiMi', false)) from jsonb_array_elements(proses_ilerleme) e) where id = $1", [EMIR]);
    const once = await olc(c); yaz(`  önce: ${kisa(once)}`);
    const s = await uretimSil(c); yaz(`  uretim_sil: ${sonucMetni(s)}`);
    denetle("P5", g.ok && !s.ok && s.kod === "KR158" && ayni(once, await olc(c)), "teslimi geri alınmış üretimde iptal fiş izi → KR158, değişiklik yok");
    await c.end(); },
  // SQL Editor / bakım oturumu (JWT yok) muaf — 12 korumalarıyla aynı.
  P6: async () => {
    const db = kopya("p6", "s4"); const c = await baglan(db);
    const s = await q(c, "select public.uretim_sil($1::jsonb) r", [JSON.stringify({ id: EMIR, sebep: "bakım" })]).then((x) => ({ ok: true, r: x[0].r }), (e) => ({ ok: false, kod: e.code, ileti: e.message }));
    const son = await olc(c); yaz(`  JWT yok: ${sonucMetni(s)} · sonra: ${kisa(son)}`);
    denetle("P6", s.ok && son.uretim === 0, "JWT'siz bakım oturumu muaf (bilinçli elle temizlik)");
    await c.end(); },
  // Geri al: tetikleyici kalkınca 199 öncesi davranış döner.
  P7: async () => {
    const db = kopya("p7", "s4", [UYGULA, GERI_AL]); const c = await baglan(db);
    const t = await q(c, "select count(*)::int n from pg_trigger where tgname = 'a_uretim_hareketli_silme_koru'");
    const s = await uretimSil(c); const son = await olc(c); yaz(`  geri al sonrası tetikleyici ${t[0].n} · uretim_sil: ${sonucMetni(s)} · sonra: ${kisa(son)}`);
    denetle("P7", t[0].n === 0 && s.ok && son.uretim === 0, "geri al: tetikleyici yok, 199 öncesi davranış");
    await c.end(); },
  // EŞZAMANLILIK: A iş verir (atama ekler, commit etmeden), B siler → B bekler; A commit → B KR159.
  P8: async () => {
    const db = kopya("p8", "s1"); const a = await baglan(db); const b = await baglan(db);
    await a.query("begin");
    await a.query("insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, miktar, verildi_mi, tamamlandi_mi) values ('atama-p8', $1, 'Üretim', 'zc-usta', 3, true, false)", [EMIR]);
    let bitti = false; const bSoz = uretimSil(b).then((s) => { bitti = true; return s; });
    await new Promise((r) => setTimeout(r, 800));
    const bekliyor = !bitti; yaz(`  B silme A'nın işlemi açıkken bekliyor: ${bekliyor}`);
    await a.query("commit");
    const s = await bSoz; const son = await olc(a); yaz(`  B: ${sonucMetni(s)} · sonra: ${kisa(son)}`);
    denetle("P8", bekliyor && !s.ok && s.kod === "KR159" && son.uretim === 1 && son.atama === 1, "eşzamanlı iş verme önce işlendi → silme KR159, iş ve üretim yerinde");
    await a.end(); await b.end(); },
};

(async () => {
  const sec = (process.argv[2] || Object.keys(SENARYO).join(",")).split(",");
  for (const ad of sec) { yaz(`== ${ad}`); await SENARYO[ad](); }
  const kaldi = SONUC.filter((s) => s[2] === "KALDI").length;
  yaz(`\nSONUÇ: ${SONUC.length - kaldi} geçti, ${kaldi} kaldı`);
  for (const ad of sec) psql("postgres", ["-qc", `select 1`]);
  for (const db of (await (async () => { const c = await baglan("postgres"); const r = await q(c, "select datname from pg_database where datname like 's199_%'"); await c.end(); return r.map((x) => x.datname); })())) {
    psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]);
  }
  process.exit(kaldi ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
