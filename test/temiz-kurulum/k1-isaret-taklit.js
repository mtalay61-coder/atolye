#!/usr/bin/env node
// M12 FATURA YOLU İŞARETİ TAKLİT SINAMASI — GERÇEK PostgREST üstünden (19 Aralık 2026).
// Kullanıcı: "M8/M9 ayrımında kullanılan işlem işaretlerinin istemciden taklit edilerek M12'yi aşamadığını hedefli testle doğrula."
// M12 fatura yolunu işlem-yerel `stk2.m8` / `stk2.m9` ayarı VE fatura fişi (istek 'fatura:' / 'fatura-duzeltme:' ya da kaynak 'fatura') ile
// tanır. Bu betik istemcinin elindeki her yolu dener: (1) set_config'i RPC olarak çağırmak, (2) pg_catalog şemasını istemek, (3) ayarı HTTP
// başlığıyla göndermek, (4) fişi fatura fişi gibi göstermek, (5) cari satırına faturaId koymak. Hepsinde fiyatsiz (yalnız cari kaydetme)
// mali kayıt YAZAMAMALI; tablolar değişmemeli. Olumlu kontrol: muhasebe kaydetmeli kullanıcı aynı yolla yazabilir.
// Düzenek: k26_k1 (K1_KAYNAK) kopyası + M12; PostgREST ikili dosyası PGRST_BIN (öntanımlı $PGRST_DIZIN/postgrest); bağlantı rolü
// geçici `k1t_authenticator` (NOINHERIT, anon + authenticated üyesi; sonda silinir). JWT HS256 yerel sırla — gerçek Supabase GoTrue DEĞİL.
// Ek statik denetim: public şemasındaki her set_config çağrısı işlem-yerel ve sabit adlı mı (oturum boyu sızıntı / parametreden ad yok).
"use strict";
const { execFileSync, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const KOK = path.resolve(__dirname, "../..");
const M12 = path.join(KOK, "stok-v2/model2/M12-mali-fis-yetkisi.sql");
const YUK = require("../model2/eski-yol-yuk.json");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/k1-isaret-taklit.txt");
const KAYNAK = process.env.K1_KAYNAK || "k26_k1";
const DB = "k1t_taklit";
const ROL = "k1t_authenticator";
const BIN = process.env.PGRST_BIN || path.join(process.env.PGRST_DIZIN || "", "postgrest");
const PORT = Number(process.env.K1T_PORT || 3917);
const SIR = crypto.randomBytes(32).toString("hex");
const SURUM = "1.744.959";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, args) => execFileSync("psql", [...PG, "-d", db, ...args], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const satirlar = []; const yaz = (s) => { satirlar.push(s); console.log(s); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 160);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function jwt(claims) {
  const h = b64({ alg: "HS256", typ: "JWT" }); const p = b64({ ...claims, exp: Math.floor(Date.now() / 1000) + 3600 });
  return `${h}.${p}.${crypto.createHmac("sha256", SIR).update(`${h}.${p}`).digest("base64url")}`;
}
const g = { goruntuleme: true, kaydetme: true };
const KUL = { fiyatsiz: "fiyatsiz@atolye.local", muh: "k1t-muh@atolye.local" };
let c, sunucu, no = 0;

async function sayim() {
  return (await c.query(`select (select count(*) from stk_fis) f, (select count(*) from car_hareket) ch, (select count(*) from kas_hareket) kh,
    (select md5(coalesce(string_agg(id || ':' || coalesce(surum::text, ''), ',' order by id), '')) from cariler) cariler`)).rows[0];
}
function paraFis(tur, onek, cariId, yon, tutar, kasaYon, ekFis = {}, ekCari = {}) {
  const y = JSON.parse(JSON.stringify(YUK.odeme)); const i = `k1t-${onek}-${process.pid}-${++no}`;
  y.istek = ekFis.istek || i;
  Object.assign(y.fis, { tur, onek, cariId, tutar, tarih: "2026-12-19", aciklama: `K1T ${tur}`, kullanici: "x", siparisId: null }, ekFis);
  if (!kasaYon) { delete y.fis.kasaHesapId; delete y.kasa; }
  const s = y.cari.satirlar[0];
  Object.assign(s, { id: `hrk-${i}`, cari_id: cariId, tarih: "2026-12-19", zaman: "2026-12-19T10:00:00.000Z", yon, tutar, aciklama: `K1T ${tur}`, siparis_no: null });
  Object.assign(s.ek, { islemTipi: tur, muhasebeBagId: `mhbag-${i}`, kullanici: "x", hesapTutar: tutar, siparisId: null }, ekCari);
  if (kasaYon) {
    const k = y.kasa.hareketler[0]; k.id = `mhrk-${i}`;
    Object.assign(k.veri, { id: k.id, tarih: "2026-12-19", yon: kasaYon, tutar, cariId, muhasebeBagId: `mhbag-${i}`, aciklama: `K1T ${tur}` });
  }
  return y;
}
async function istek(kim, yol, govde, ekBaslik = {}, yontem = "POST") {
  const sub = (await c.query("select id::text from auth.users where lower(email) = $1", [KUL[kim]])).rows[0].id;
  // fis_kes(p jsonb): uygulamanın gönderdiği biçim (078: body { p: { ...yuk, istemci } }).
  if (yol === "rpc/fis_kes") govde = { p: { ...govde, istemci: { surum: SURUM } } };
  const r = await fetch(`http://127.0.0.1:${PORT}/${yol}`, { method: yontem, headers: { "Content-Type": "application/json", "x-atolye-surum": SURUM,
    Authorization: `Bearer ${jwt({ role: "authenticated", email: KUL[kim], sub })}`, ...ekBaslik }, body: yontem === "GET" ? undefined : JSON.stringify(govde) });
  const metin = await r.text(); let j = null; try { j = JSON.parse(metin); } catch (_) { /* düz metin */ }
  return { durum: r.status, kod: j && j.code, ileti: (j && j.message) || metin };
}

async function kur() {
  psql("postgres", ["-c", `drop database if exists ${DB}`]);
  psql("postgres", ["-c", `create database ${DB} template ${KAYNAK}`]);
  psql(DB, ["-f", M12]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  psql("postgres", ["-c", `create role ${ROL} login noinherit; grant anon, authenticated to ${ROL}`]);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
  await c.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [sub(KUL.muh), KUL.muh]);
  // Fikstür Yönetici oturumuyla (rol taklidi — yalnız hazırlık; sınanan istekler PostgREST'ten).
  const yon = async (sql, p) => {
    await c.query("begin");
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: "yonetici@atolye.local", sub: (await c.query("select id::text from auth.users where email = 'yonetici@atolye.local'")).rows[0].id }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    const r = await c.query(sql, p); await c.query("commit"); return r;
  };
  await yon("update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'",
    [JSON.stringify([{ id: "u-k1t-muh", kullaniciAdi: "k1t-muh", eposta: KUL.muh, rol: "Personel", yetkiler: { muhasebe: g, fiyat: { cariGor: true, alisGor: true, satisGor: true } } }])]);
  await yon("select korumali_yaz('cariler', $1::jsonb)", [JSON.stringify([{ alanlar: { id: "c-k1t-ted", unvan: "K1T Tedarikci", tip: "Tedarikçi" } }])]);
  await yon("select kas_yaz($1::jsonb)", [JSON.stringify({ hesaplar: [{ id: "K1", tur: "kasa", veri: { id: "K1", ad: "Kasa", paraBirimi: "TRY" } }] })]);
  const ayar = path.join(process.env.TMPDIR || "/tmp", `k1t-${process.pid}.conf`);
  fs.writeFileSync(ayar, [`db-uri = "postgres://${ROL}@127.0.0.1:5432/${DB}"`, `db-schemas = "public"`, `db-anon-role = "anon"`,
    `jwt-secret = "${SIR}"`, `server-host = "127.0.0.1"`, `server-port = ${PORT}`, `db-pool = 2`].join("\n") + "\n");
  sunucu = spawn(BIN, [ayar], { stdio: ["ignore", "pipe", "pipe"] });
  let gunluk = ""; sunucu.stdout.on("data", (d) => { gunluk += d; }); sunucu.stderr.on("data", (d) => { gunluk += d; });
  for (let i = 0; i < 50; i++) {
    await new Promise((r) => setTimeout(r, 200));
    try { const r = await fetch(`http://127.0.0.1:${PORT}/`); if (r.status < 500) return true; } catch (_) { /* henüz açılmadı */ }
  }
  throw new Error(`PostgREST açılmadı: ${kisa(gunluk)}`);
}

(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  if (!fs.existsSync(BIN)) { console.error(`PostgREST ikili dosyası yok: ${BIN} (PGRST_BIN)`); process.exit(3); }
  const surum = execFileSync(BIN, ["--version"]).toString().trim();
  yaz(`# M12 fatura işareti taklit sınaması — ${surum} (gerçek PostgREST; JWT yerel HS256, GoTrue DEĞİL); taban ${KAYNAK} kopyası + M12`);
  await kur();
  let uygun = 0, fark = 0;
  const olc = (ad, beklenen, iyi, gorulen) => { iyi ? uygun++ : fark++; yaz(`${iyi ? "UYGUN" : "FARKLI"} ${ad} — beklenen: ${beklenen} · görülen: ${gorulen}`); };
  const retDegismedi = async (ad, kim, yol, govde, baslik, beklenenKod) => {
    const once = await sayim(); const r = await istek(kim, yol, govde, baslik); const sonra = await sayim();
    const ayni = JSON.stringify(once) === JSON.stringify(sonra);
    const kodUygun = beklenenKod.test(String(r.kod || r.durum));
    olc(ad, `ret (${beklenenKod.source}), tablolar aynı`, r.durum >= 400 && kodUygun && ayni, `HTTP ${r.durum} ${r.kod || ""} · tablolar ${ayni ? "aynı" : "DEĞİŞTİ"} · ${kisa(r.ileti)}`);
  };
  // 0. Olumlu kontrol: aynı yol, yetkili kullanıcı.
  { const once = await sayim(); const r = await istek("muh", "rpc/fis_kes", paraFis("Alış", "AF", "c-k1t-ted", "Alacak", 12.34)); const sonra = await sayim();
    olc("0 olumlu kontrol: muhasebe kaydetmeli kullanıcı Ürünsüz Alış (PostgREST)", "HTTP 200, fiş + cari satırı yazılır", r.durum === 200 && sonra.ch - once.ch === 1,
      `HTTP ${r.durum} · cari satırı ${once.ch}→${sonra.ch} · ${kisa(r.ileti)}`); }
  // 1. Taban: fiyatsiz düz deneme.
  await retDegismedi("1 fiyatsiz Ürünsüz Alış (işaretsiz)", "fiyatsiz", "rpc/fis_kes", paraFis("Alış", "AF", "c-k1t-ted", "Alacak", 55.55), {}, /42501/);
  // 2. set_config'i RPC olarak çağırmak (oturum boyu, işlem-yerel).
  for (const yerel of [false, true]) {
    const r = await istek("fiyatsiz", "rpc/set_config", { setting_name: "stk2.m8", new_value: "1", is_local: yerel });
    olc(`2${yerel ? "b" : "a"} rpc/set_config('stk2.m8','1',${yerel})`, "bulunamadı (PGRST202, 404) — pg_catalog işlevi açık şemada değil",
      r.durum === 404 && r.kod === "PGRST202", `HTTP ${r.durum} ${r.kod || ""} · ${kisa(r.ileti)}`);
  }
  { const r = await istek("fiyatsiz", "rpc/set_config?setting_name=stk2.m8&new_value=1&is_local=false", null, {}, "GET");
    olc("2c GET rpc/set_config", "bulunamadı (404)", r.durum === 404, `HTTP ${r.durum} ${r.kod || ""} · ${kisa(r.ileti)}`); }
  // 3. pg_catalog şemasını istemek (Content-Profile / Accept-Profile).
  { const r = await istek("fiyatsiz", "rpc/set_config", { setting_name: "stk2.m8", new_value: "1", is_local: false }, { "Content-Profile": "pg_catalog" });
    olc("3 Content-Profile: pg_catalog ile set_config", "şema reddi (PGRST106, 406)", r.durum === 406 && r.kod === "PGRST106", `HTTP ${r.durum} ${r.kod || ""} · ${kisa(r.ileti)}`); }
  // 4. Ayar adıyla HTTP başlıkları (PostgREST yalnız request.headers JSON'una koyar).
  await retDegismedi("4 başlık 'stk2.m8: 1' + 'stk2.m9: 1' + Prefer tx=commit", "fiyatsiz", "rpc/fis_kes", paraFis("Alış", "AF", "c-k1t-ted", "Alacak", 55.56),
    { "stk2.m8": "1", "stk2.m9": "1", Prefer: "tx=commit" }, /42501/);
  // 5. Fişi fatura fişi gibi göstermek (istek 'fatura:' + kaynak 'fatura'); işaretsiz → M8 koruması ya da M12 reddeder.
  await retDegismedi("5a fiş istek 'fatura:taklit' + kaynak 'fatura' (Alış)", "fiyatsiz", "rpc/fis_kes",
    paraFis("Alış", "AF", "c-k1t-ted", "Alacak", 55.57, null, { istek: "fatura:taklit-1", kaynak: "fatura" }), {}, /42501|M2809/);
  await retDegismedi("5b fiş istek 'fatura-duzeltme:taklit' (Alış)", "fiyatsiz", "rpc/fis_kes",
    paraFis("Alış", "AF", "c-k1t-ted", "Alacak", 55.58, null, { istek: "fatura-duzeltme:taklit-1" }), {}, /42501|M2809|M2/);
  await retDegismedi("5c fiş + başlık birlikte (istek 'fatura:' + kaynak 'fatura' + 'stk2.m8: 1')", "fiyatsiz", "rpc/fis_kes",
    paraFis("Alış", "AF", "c-k1t-ted", "Alacak", 55.59, null, { istek: "fatura:taklit-2", kaynak: "fatura" }), { "stk2.m8": "1" }, /42501|M2809/);
  // 6. Cari satırına faturaId / faturaDuzeltmeId koymak.
  await retDegismedi("6a cari satırı ek.faturaId", "fiyatsiz", "rpc/fis_kes",
    paraFis("Alış", "AF", "c-k1t-ted", "Alacak", 55.60, null, {}, { faturaId: "f-taklit" }), {}, /42501|M2809/);
  await retDegismedi("6b cari satırı ek.faturaDuzeltmeId", "fiyatsiz", "rpc/fis_kes",
    paraFis("Alış", "AF", "c-k1t-ted", "Alacak", 55.61, null, {}, { faturaDuzeltmeId: "fd-taklit" }), {}, /42501|M2/);
  // 7. Tahsilat (kasa ayağı) aynı taklitlerle.
  await retDegismedi("7 Tahsilat K1 + 'stk2.m8: 1' başlığı", "fiyatsiz", "rpc/fis_kes", paraFis("Tahsilat", "TH", "c-k1t-ted", "Alacak", 66.66, "Giriş"), { "stk2.m8": "1" }, /42501/);
  // 8. Statik: set_config çağrıları (public şeması) — işlem-yerel olmayan ya da adı değişkenden gelen var mı.
  const st = (await c.query(`with x as (select p.oid::regprocedure::text f, regexp_matches(p.prosrc, 'set_config\\(\\s*([^,]+),\\s*([^,]+),\\s*([^)]+)\\)', 'g') m
      from pg_proc p where p.pronamespace = 'public'::regnamespace)
    select count(*) toplam, count(*) filter (where m[3] !~* '^\\s*true\\s*$') yerel_degil, count(*) filter (where m[1] !~ '^''') degisken_ad,
      count(*) filter (where m[1] ~ 'stk2\\.m[89]''') m89 from x`)).rows[0];
  olc("8 statik: public şemasında set_config çağrıları", "hepsi işlem-yerel (true) ve sabit adlı", Number(st.yerel_degil) === 0 && Number(st.degisken_ad) === 0,
    `toplam ${st.toplam} · işlem-yerel olmayan ${st.yerel_degil} · adı değişkenden ${st.degisken_ad} · stk2.m8/m9 ${st.m89}`);
  yaz(`K1 İŞARET TAKLİDİ: ${uygun}/${uygun + fark} uygun${fark ? " — FARK VAR" : " — TEMİZ"}`);
  yaz("# ÖLÇÜLMEDİ: Supabase'in pg_graphql uç noktası (yerelde yok); gerçek GoTrue jetonu; havuzda başka isteğin ayarı taşıması (statik 8 ile çıkarım).");
  sunucu.kill("SIGTERM"); await c.end();
  await new Promise((r) => setTimeout(r, 500));
  psql("postgres", ["-c", `drop database if exists ${DB} with (force)`]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  process.exit(fark ? 1 : 0);
})().catch((e) => { console.error(e); if (sunucu) sunucu.kill("SIGTERM"); process.exit(2); });
