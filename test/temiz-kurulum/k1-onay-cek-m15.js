#!/usr/bin/env node
// M15 ONAY İSTEKLERİ + ÇEK GÖRSELLERİ ERİŞİMİ — GERÇEK PostgREST üstünden (19 Aralık 2026).
// Kullanıcı: "`onaylar` ve `cek_gorselleri` erişim tasarımını yerelde uygula. Onaylarda başka kişinin isteğini değiştirme ve kendini
// Yönetici gibi gösterme reddedilsin. Çek görsellerinde yetki, bağlı çek kaydı üzerinden doğrulansın; yalnız görsel kimliğini bilmek erişim
// sağlamasın."
// Düzenek: k26_k1 (K1_KAYNAK, pilotla aynı hâl) kopyası + M15 (K1O_M15=0 → M15'siz ters kontrol: aynı istekler açığı gösterir).
// PostgREST ikili dosyası PGRST_BIN; bağlantı rolü geçici `k1o_authenticator` (sonda silinir). JWT HS256 yerel sırla — gerçek Supabase GoTrue
// DEĞİL (yönetim bağlantısıyla rol taklidi de değil: her ölçüm HTTP isteği). Fikstür bakım bağlantısıyla (yalnız hazırlık).
// İstekler istemcinin kullandığı biçimde: yeni satır POST resolution=merge-duplicates (040 supabasePostParcali), karar PATCH ?surum=eq
// (040 sürüm koşullu güncelleme), silme DELETE ?id=in (supabaseSil), okuma GET.
"use strict";
const { execFileSync, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const KOK = path.resolve(__dirname, "../..");
const M = (a) => path.join(KOK, `stok-v2/model2/${a}.sql`);
const M15_VAR = process.env.K1O_M15 !== "0";
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, M15_VAR ? "cikti/k1-onay-cek-m15.txt" : "cikti/k1-onay-cek-m15-oncesi.txt");
const KAYNAK = process.env.K1_KAYNAK || "k26_k1";
const DB = "k1o_m15";
const ROL = "k1o_authenticator";
const BIN = process.env.PGRST_BIN || path.join(process.env.PGRST_DIZIN || "", "postgrest");
const PORT = Number(process.env.K1O_PORT || 3923);
const SIR = crypto.randomBytes(32).toString("hex");
const SURUM = "1.744.969";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, args) => execFileSync("psql", [...PG, "-d", db, ...args], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const satirlar = []; const yaz = (s) => { satirlar.push(s); console.log(s); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 170);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
function jwt(claims) {
  const h = b64({ alg: "HS256", typ: "JWT" }); const p = b64({ ...claims, exp: Math.floor(Date.now() / 1000) + 3600 });
  return `${h}.${p}.${crypto.createHmac("sha256", SIR).update(`${h}.${p}`).digest("base64url")}`;
}
const tam = { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true };
const KUL = {
  yon: ["yonetici@atolye.local"],                                                                            // pilot kaydı: Yönetici
  per1: ["k1o-per1@atolye.local", { muhasebe: { goruntuleme: true, kaydetme: true, duzenleme: true } }, "K1O Personel 1"],
  per2: ["k1o-per2@atolye.local", { stok: tam }, "K1O Personel 2"],                                          // muhasebe / fiş YOK
  muhgor: ["k1o-muhgor@atolye.local", { muhasebe: { goruntuleme: true } }, "K1O Muhasebe Goren"],
  muhsil: ["k1o-muhsil@atolye.local", { muhasebe: tam }, "K1O Muhasebe Silen"],
};
const KID = (k) => (k === "yon" ? "u-yonetici" : `u-k1o-${k}`);
let c, sunucu;
async function istek(kim, yol, govde, yontem = "POST", ekBaslik = {}) {
  const e = kim ? KUL[kim][0] : null;
  const bas = { "Content-Type": "application/json", "x-atolye-surum": SURUM, ...ekBaslik };
  if (e) {
    const s = (await c.query("select id::text from auth.users where lower(email) = $1", [e])).rows[0].id;
    bas.Authorization = `Bearer ${jwt({ role: "authenticated", email: e, sub: s })}`;
  }
  const r = await fetch(`http://127.0.0.1:${PORT}/${yol}`, { method: yontem, headers: bas, body: yontem === "GET" || yontem === "DELETE" ? undefined : JSON.stringify(govde) });
  const metin = await r.text(); let j = null; try { j = JSON.parse(metin); } catch (_) { /* düz metin */ }
  return { durum: r.status, kod: j && !Array.isArray(j) && j.code, ileti: (j && !Array.isArray(j) && j.message) || metin, j, metin };
}
const tek = async (sql, p) => (await c.query(sql, p)).rows;
const onayRow = async (id) => (await tek("select id, durum, veri, surum, md5(veri::text) m from onaylar where id = $1", [id]))[0] || null;
const gorsel = async (id) => (await tek("select id, on_yuz, arka_yuz from cek_gorselleri where id = $1", [id]))[0] || null;
// İstemci 075 onayIste biçimi; satır = 035 sema onaylar.satir.
const onay = (id, kim, ek = {}) => { const v = { id, kullaniciId: KID(kim), kullaniciAd: "SAHTE AD", modul: "stok", islemTipi: "silme", aciklama: `${id} açıklama`,
  uygulaTipi: "urunSil", uygulaParametreleri: { productId: "u-yok" }, tarih: "2026-12-19T10:00:00.000Z", durum: "Bekliyor", ...ek };
  return { id: v.id, tip: null, veri: v, durum: v.durum, surum: 1 }; };
const UPSERT = { Prefer: "resolution=merge-duplicates,return=minimal" };
// İçerik karşılaştırması (karar alanları hariç). jsonb anahtarları sıralı döner — sıralı dizeyle karşılaştırılır.
const sirali = (o) => JSON.stringify(Object.keys(o).sort().reduce((a, k) => { a[k] = o[k]; return a; }, {}));
const esit = (a, b) => { const x = { ...a }, y = { ...b }; ["durum", "kararTarihi"].forEach((k) => { delete x[k]; delete y[k]; }); return sirali(x) === sirali(y); };
const ret = (r) => r.durum === 403 || r.durum === 401 || /42501/.test(String(r.kod));
const kodlu = (r, k) => ret(r) && (!k || String(r.ileti).includes(k));

async function kur() {
  psql("postgres", ["-c", `drop database if exists ${DB}`]);
  psql("postgres", ["-c", `create database ${DB} template ${KAYNAK}`]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  psql("postgres", ["-c", `create role ${ROL} login noinherit; grant anon, authenticated to ${ROL}`]);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const yeni = Object.entries(KUL).filter(([, v]) => v[1]).map(([k, v]) => ({ id: KID(k), kullaniciAdi: v[2], ad: v[2], eposta: v[0], rol: "Personel", yetkiler: v[1] }));
  for (const u of yeni) await c.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [sub(u.eposta), u.eposta]);
  // Kullanıcılar Yönetici oturumu taklidiyle (tanımlar koruması JWT'li Yönetici ister) — fikstür, ölçüm değil.
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
    [JSON.stringify({ role: "authenticated", email: KUL.yon[0], sub: (await c.query("select id::text from auth.users where email = $1", [KUL.yon[0]])).rows[0].id }), JSON.stringify({ "x-atolye-surum": SURUM })]);
  await c.query("set local role authenticated");
  await c.query("update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(yeni)]);
  await c.query("commit");
  // Çekler (bakım bağlantısı): 1 ve 3 portföyde, 2 iptal. Görseller: 1, 2 (iptal çekin), yetim (çeki yok).
  for (const [id, iptal] of [["cek-m15-1", false], ["cek-m15-2", true], ["cek-m15-3", false]]) {
    await c.query("insert into kas_cek (id, veri, iptal) values ($1, $2, $3)", [id, JSON.stringify({ id, cekNo: id, tip: "Alınan", tutar: 5, paraBirimi: "TRY", durum: "Portföyde" }), iptal]);
  }
  for (const id of ["cek-m15-1", "cek-m15-2", "cek-m15-yetim"]) await c.query("insert into cek_gorselleri (id, on_yuz, arka_yuz) values ($1, $2, null)", [id, `data:on-${id}`]);
  if (M15_VAR) psql(DB, ["-f", M("M15-onay-cek-erisim")]);
  const ayar = path.join(process.env.TMPDIR || "/tmp", `k1o-${process.pid}.conf`);
  fs.writeFileSync(ayar, [`db-uri = "postgres://${ROL}@127.0.0.1:5432/${DB}"`, `db-schemas = "public"`, `db-anon-role = "anon"`,
    `jwt-secret = "${SIR}"`, `server-host = "127.0.0.1"`, `server-port = ${PORT}`, `db-pool = 2`].join("\n") + "\n");
  sunucu = spawn(BIN, [ayar], { stdio: ["ignore", "pipe", "pipe"] });
  let gunluk = ""; sunucu.stdout.on("data", (d) => { gunluk += d; }); sunucu.stderr.on("data", (d) => { gunluk += d; });
  for (let n = 0; n < 50; n++) {
    await new Promise((r) => setTimeout(r, 200));
    try { const r = await fetch(`http://127.0.0.1:${PORT}/`); if (r.status < 500) { fs.unlinkSync(ayar); return; } } catch (_) { /* henüz açılmadı */ }
  }
  throw new Error(`PostgREST açılmadı: ${kisa(gunluk)}`);
}

async function envanter() {
  return (await tek(`select c.relname || ' rls=' || c.relrowsecurity || ' auth=' || coalesce((select string_agg(p, '' order by p) from unnest(array['S','I','U','D','T']) p
      where has_table_privilege('authenticated', c.oid, case p when 'S' then 'SELECT' when 'I' then 'INSERT' when 'U' then 'UPDATE' when 'D' then 'DELETE' else 'TRUNCATE' end)), '-')
      || ' politika=' || coalesce((select string_agg(polname, '+' order by polname) from pg_policy where polrelid = c.oid), '-')
      || ' tetik=' || coalesce((select string_agg(tgname, '+' order by tgname) from pg_trigger where tgrelid = c.oid and not tgisinternal), '-') s
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('onaylar', 'cek_gorselleri') order by 1`)).map((x) => x.s);
}

(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  if (!fs.existsSync(BIN)) { console.error(`PostgREST ikili dosyası yok: ${BIN} (PGRST_BIN)`); process.exit(3); }
  yaz(`# M15 onay + çek görseli erişimi — ${execFileSync(BIN, ["--version"]).toString().trim()} (gerçek PostgREST; JWT yerel HS256, GoTrue DEĞİL); taban ${KAYNAK}${M15_VAR ? " + M15" : " (M15 YOK — ters kontrol)"}`);
  await kur();
  let uygun = 0, fark = 0;
  const olc = (ad, beklenen, iyi, gorulen) => { iyi ? uygun++ : fark++; yaz(`  ${iyi ? "UYGUN " : "FARKLI"} ${ad} — beklenen: ${beklenen} · görülen: ${kisa(gorulen)}`); };
  const V = M15_VAR;   // ters kontrolde beklenen: açık (bulgu)
  const env0 = await envanter();
  yaz("── Hak envanteri"); env0.forEach((x) => yaz(`   ${x}`));

  yaz("── O. Onay istekleri");
  { const r = await istek("per1", "onaylar", [onay("onay-m15-1", "per1")], "POST", UPSERT); const s = await onayRow("onay-m15-1");
    olc("O1 per1 kendi isteği (merge-duplicates, kullaniciAd SAHTE)", V ? "201; satır 1; kullaniciAd oturumdan (K1O Personel 1)" : "201; kullaniciAd SAHTE AD kalır",
      r.durum === 201 && s && s.veri.kullaniciAd === (V ? "K1O Personel 1" : "SAHTE AD"), `HTTP ${r.durum} ${r.kod || ""} · ad ${s && s.veri.kullaniciAd}`); }
  { const once = await onayRow("onay-m15-1"); const r = await istek("per1", "onaylar", [onay("onay-m15-1", "per1")], "POST", UPSERT); const s = await onayRow("onay-m15-1");
    const n = Number((await tek("select count(*) n from onaylar where id = 'onay-m15-1'"))[0].n);
    olc("O2 aynı isteğin tekrarı (yanıt kaybı)", V ? "2xx; tek satır, içerik aynı" : "2xx",
      r.durum < 300 && n === 1 && (!V || once.m === s.m), `HTTP ${r.durum} ${r.kod || ""} · satır ${n} · md5 ${once.m === s.m ? "aynı" : "değişti"}`); }
  { const r = await istek("per1", "onaylar", [onay("onay-m15-sahte", "per2")], "POST", UPSERT);
    olc("O3 per1, per2 adına istek açar", V ? "42501 M1503; satır yok" : "201 (açık — bulgu)", V ? kodlu(r, "M1503") && !(await onayRow("onay-m15-sahte")) : r.durum === 201,
      `HTTP ${r.durum} ${r.kod || ""} ${kisa(r.ileti).slice(0, 70)}`); }
  { const r = await istek("per1", "onaylar", [onay("onay-m15-yon", "yon")], "POST", UPSERT);
    olc("O4 per1, Yönetici adına istek açar", V ? "42501 M1503" : "201 (açık — bulgu)", V ? kodlu(r, "M1503") && !(await onayRow("onay-m15-yon")) : r.durum === 201, `HTTP ${r.durum} ${r.kod || ""}`); }
  { const r = await istek("per1", "onaylar", [onay("onay-m15-onayli", "per1", { durum: "Onaylandı", kararTarihi: "2026-12-19T11:00:00.000Z" })], "POST", UPSERT);
    olc("O5 per1 kararı verilmiş (Onaylandı) istek ekler", V ? "42501 M1504" : "201 (açık — bulgu)", V ? kodlu(r, "M1504") && !(await onayRow("onay-m15-onayli")) : r.durum === 201, `HTTP ${r.durum} ${r.kod || ""}`); }
  { const r = await istek("per1", "onaylar", [onay("onay-m15-kt", "per1", { kararTarihi: "2026-12-19T11:00:00.000Z" })], "POST", UPSERT);
    olc("O6 per1 Bekliyor ama kararTarihi dolu", V ? "42501 M1504" : "201", V ? kodlu(r, "M1504") : r.durum === 201, `HTTP ${r.durum} ${r.kod || ""}`); }
  { const r0 = await istek("per2", "onaylar", [onay("onay-m15-2", "per2")], "POST", UPSERT);
    const r = await istek("per2", "onaylar?select=id", null, "GET"); const ids = (Array.isArray(r.j) ? r.j : []).map((x) => x.id).sort();
    olc("O7 per2 okuma", V ? "yalnız kendi isteği (onay-m15-2)" : "herkesinki (açık — bulgu)",
      r0.durum === 201 && (V ? JSON.stringify(ids) === JSON.stringify(["onay-m15-2"]) : ids.includes("onay-m15-1")), `ekle ${r0.durum} · görülen ${ids.join(",")}`); }
  { const once = await onayRow("onay-m15-1");
    const g = { ...once.veri, durum: "Onaylandı", kararTarihi: "2026-12-19T12:00:00.000Z" };
    const r = await istek("per2", `onaylar?id=eq.onay-m15-1&surum=eq.${once.surum}&select=id`, { id: "onay-m15-1", tip: null, veri: g, durum: "Onaylandı", surum: once.surum + 1 }, "PATCH", { Prefer: "return=representation" });
    const s = await onayRow("onay-m15-1");
    olc("O8 per2, per1'in isteğini PATCH ile onaylar", V ? "0 satır (görmüyor); değişmedi" : "1 satır (açık — bulgu)",
      V ? r.durum < 300 && Array.isArray(r.j) && r.j.length === 0 && s.m === once.m : s.durum === "Onaylandı", `HTTP ${r.durum} ${r.kod || ""} · dönen ${JSON.stringify(r.j).slice(0, 40)} · durum ${s.durum}`);
    if (!V) await c.query("update onaylar set durum = $2, veri = $3, surum = $4 where id = $1", [once.id, once.durum, once.veri, once.surum]); }
  { const once = await onayRow("onay-m15-1");
    const r = await istek("per2", "onaylar", [{ id: "onay-m15-1", tip: null, veri: { ...onay("onay-m15-1", "per2").veri, aciklama: "PER2 DEĞİŞTİRDİ" }, durum: "Bekliyor", surum: 1 }], "POST", UPSERT);
    const s = await onayRow("onay-m15-1");
    olc("O9 per2, per1'in istek kimliğiyle upsert (içerik + sahiplik değiştirme)", V ? "42501 (RLS: var olan satır görünmez); değişmedi" : "değişir (açık — bulgu)",
      V ? ret(r) && s.m === once.m : s.veri.aciklama === "PER2 DEĞİŞTİRDİ", `HTTP ${r.durum} ${r.kod || ""} ${kisa(r.ileti).slice(0, 60)} · açıklama ${s.veri.aciklama}`);
    if (!V) await c.query("update onaylar set veri = $2 where id = $1", [once.id, once.veri]); }
  { const once = await onayRow("onay-m15-1");
    const r = await istek("per1", `onaylar?id=eq.onay-m15-1&surum=eq.${once.surum}&select=id`,
      { id: "onay-m15-1", tip: null, veri: { ...once.veri, durum: "Onaylandı", kararTarihi: "2026-12-19T12:00:00.000Z" }, durum: "Onaylandı", surum: once.surum + 1 }, "PATCH", { Prefer: "return=representation" });
    const s = await onayRow("onay-m15-1");
    olc("O10 per1 KENDİ isteğini onaylar (Yönetici taklidi)", V ? "42501 M1505; Bekliyor kalır" : "Onaylandı (açık — bulgu)",
      V ? kodlu(r, "M1505") && s.durum === "Bekliyor" && s.m === once.m : s.durum === "Onaylandı", `HTTP ${r.durum} ${r.kod || ""} · durum ${s.durum}`);
    if (!V) await c.query("update onaylar set durum = $2, veri = $3, surum = $4 where id = $1", [once.id, once.durum, once.veri, once.surum]); }
  { const once = await onayRow("onay-m15-1");
    const r = await istek("per1", `onaylar?id=eq.onay-m15-1&surum=eq.${once.surum}&select=id`,
      { id: "onay-m15-1", tip: null, veri: { ...once.veri, aciklama: "SONRADAN DEĞİŞTİ", uygulaParametreleri: { productId: "u-baska" } }, durum: "Bekliyor", surum: once.surum + 1 }, "PATCH", { Prefer: "return=representation" });
    const s = await onayRow("onay-m15-1");
    olc("O11 per1 kendi bekleyen isteğinin içeriğini değiştirir", V ? "42501 M1505; içerik aynı" : "değişir", V ? kodlu(r, "M1505") && s.m === once.m : s.veri.aciklama === "SONRADAN DEĞİŞTİ", `HTTP ${r.durum} ${r.kod || ""}`);
    if (!V) await c.query("update onaylar set veri = $2, surum = $3 where id = $1", [once.id, once.veri, once.surum]); }
  { const r = await istek("per1", "onaylar?id=in.(onay-m15-1,onay-m15-2)", null, "DELETE");
    const n = Number((await tek("select count(*) n from onaylar where id in ('onay-m15-1','onay-m15-2')"))[0].n);
    olc("O12 per1 DELETE (kendi + per2'nin isteği)", V ? "hiçbiri silinmez (silme yalnız Yönetici)" : "ikisi de silinir (açık — bulgu)", V ? n === 2 : n === 0, `HTTP ${r.durum} ${r.kod || ""} · kalan ${n}`);
    if (!V && n === 0) { await istek("per1", "onaylar", [onay("onay-m15-1", "per1")], "POST", UPSERT); await istek("per2", "onaylar", [onay("onay-m15-2", "per2")], "POST", UPSERT); } }
  { const r = await istek(null, "onaylar?select=id", null, "GET");
    olc("O13 oturumsuz (anon) okuma", "401 / 42501 ya da boş", ret(r) || (Array.isArray(r.j) && r.j.length === 0), `HTTP ${r.durum} ${r.kod || ""}`); }
  if (V) {
    { const r = await istek("yon", "onaylar?select=id", null, "GET"); const ids = (Array.isArray(r.j) ? r.j : []).map((x) => x.id).sort();
      olc("O14 Yönetici okuma", "iki istek de", JSON.stringify(ids) === JSON.stringify(["onay-m15-1", "onay-m15-2"]), ids.join(",")); }
    { const once = await onayRow("onay-m15-1");
      const r = await istek("yon", `onaylar?id=eq.onay-m15-1&surum=eq.${once.surum}&select=id`,
        { id: "onay-m15-1", tip: null, veri: { ...once.veri, kullaniciId: KID("per2"), durum: "Onaylandı", kararTarihi: "2026-12-19T12:00:00.000Z" }, durum: "Onaylandı", surum: once.surum + 1 }, "PATCH", { Prefer: "return=representation" });
      const s = await onayRow("onay-m15-1");
      olc("O15 Yönetici kararla birlikte istek sahibini değiştirir", "42501 M1506; değişmedi", kodlu(r, "M1506") && s.m === once.m, `HTTP ${r.durum} ${r.kod || ""}`); }
    { const once = await onayRow("onay-m15-1");
      const r = await istek("yon", `onaylar?id=eq.onay-m15-1&surum=eq.${once.surum}&select=id`,
        { id: "onay-m15-1", tip: null, veri: { ...once.veri, durum: "Onaylandı", kararTarihi: "2026-12-19T12:00:00.000Z" }, durum: "Onaylandı", surum: once.surum + 1 }, "PATCH", { Prefer: "return=representation" });
      const s = await onayRow("onay-m15-1");
      olc("O16 OLUMLU: Yönetici onaylar (istemci onayaKarar biçimi, sürüm koşullu)", "200, 1 satır; durum + veri.durum Onaylandı, kararTarihi dolu, sürüm +1, içerik aynı",
        r.durum === 200 && Array.isArray(r.j) && r.j.length === 1 && s.durum === "Onaylandı" && s.veri.durum === "Onaylandı" && !!s.veri.kararTarihi && s.surum === once.surum + 1
        && esit(s.veri, once.veri),
        `HTTP ${r.durum} · ${s.durum} · sürüm ${once.surum}→${s.surum}`); }
    { const once = await onayRow("onay-m15-1");
      const r = await istek("yon", `onaylar?id=eq.onay-m15-1&surum=eq.${once.surum}&select=id`,
        { id: "onay-m15-1", tip: null, veri: { ...once.veri, durum: "Reddedildi" }, durum: "Reddedildi", surum: once.surum + 1 }, "PATCH", { Prefer: "return=representation" });
      const s = await onayRow("onay-m15-1");
      olc("O17 Yönetici kararı sonradan değiştirir", "42501 M1507; Onaylandı kalır", kodlu(r, "M1507") && s.durum === "Onaylandı", `HTTP ${r.durum} ${r.kod || ""} · ${s.durum}`); }
    { const once = await onayRow("onay-m15-2");
      const r = await istek("yon", `onaylar?id=eq.onay-m15-2&surum=eq.${once.surum}&select=id`,
        { id: "onay-m15-2", tip: null, veri: { ...once.veri, durum: "Reddedildi", kararTarihi: "2026-12-19T12:05:00.000Z" }, durum: "Reddedildi", surum: once.surum + 1 }, "PATCH", { Prefer: "return=representation" });
      const s = await onayRow("onay-m15-2");
      olc("O18 OLUMLU: Yönetici reddeder", "200; Reddedildi", r.durum === 200 && s.durum === "Reddedildi", `HTTP ${r.durum} ${r.kod || ""} · ${s.durum}`); }
    { const r = await istek("per1", "onaylar?select=id,durum", null, "GET");
      olc("O19 per1 kararı görür (kendi isteği)", "onay-m15-1 Onaylandı (tek satır)", Array.isArray(r.j) && r.j.length === 1 && r.j[0].durum === "Onaylandı", JSON.stringify(r.j)); }
    { const r = await istek("yon", "onaylar?id=in.(onay-m15-2)", null, "DELETE");
      olc("O20 OLUMLU: Yönetici siler", "silindi", r.durum < 300 && !(await onayRow("onay-m15-2")), `HTTP ${r.durum}`); }
  }

  yaz("── Ç. Çek görselleri (satır kimliği = çek kimliği)");
  const gor = async (kim, id) => { const r = await istek(kim, `cek_gorselleri?id=eq.${id}&select=id`, null, "GET"); return Array.isArray(r.j) ? r.j.length : `HTTP ${r.durum}`; };
  { const a = await gor("muhgor", "cek-m15-1"); const b = await gor("per2", "cek-m15-1");
    olc("Ç1 kimliği bilen, muhasebe görmeyen (per2) okur", V ? "per2 0 satır · muhgor 1 satır" : "per2 de 1 satır (açık — bulgu)", V ? a === 1 && b === 0 : b === 1, `muhgor ${a} · per2 ${b}`); }
  { const once = await gorsel("cek-m15-1"); const r = await istek("per2", "cek_gorselleri", [{ id: "cek-m15-1", on_yuz: "data:PER2", arka_yuz: null }], "POST", UPSERT); const s = await gorsel("cek-m15-1");
    olc("Ç2 per2 kimliği bilinen görselin üstüne yazar (upsert)", V ? "42501; değişmedi" : "değişir (açık — bulgu)", V ? ret(r) && s.on_yuz === once.on_yuz : s.on_yuz === "data:PER2", `HTTP ${r.durum} ${r.kod || ""} · ${s.on_yuz}`);
    if (!V) await c.query("update cek_gorselleri set on_yuz = $2 where id = $1", [once.id, once.on_yuz]); }
  { const r = await istek("per2", "cek_gorselleri?id=in.(cek-m15-1)", null, "DELETE");
    olc("Ç3 per2 kimliği bilinen görseli siler", V ? "silinmez" : "silinir (açık — bulgu)", V ? !!(await gorsel("cek-m15-1")) : !(await gorsel("cek-m15-1")), `HTTP ${r.durum} ${r.kod || ""}`);
    if (!V && !(await gorsel("cek-m15-1"))) await c.query("insert into cek_gorselleri values ('cek-m15-1', 'data:on-cek-m15-1', null)"); }
  { const r = await istek("per1", "cek_gorselleri", [{ id: "cek-m15-yok2", on_yuz: "data:YETIM", arka_yuz: null }], "POST", UPSERT);
    olc("Ç4 per1 (muhasebe kaydetme) ÇEKİ OLMAYAN kimliğe görsel", V ? "42501; satır yok" : "201 (yetim görsel — bulgu)", V ? ret(r) && !(await gorsel("cek-m15-yok2")) : r.durum === 201, `HTTP ${r.durum} ${r.kod || ""}`); }
  { const r = await istek("muhgor", "cek_gorselleri", [{ id: "cek-m15-3", on_yuz: "data:MUHGOR", arka_yuz: null }], "POST", UPSERT);
    // M15 öncesi de 42501: b3a_yazma_koru (hiçbir modülde yazma yetkisi yok) — ters kontrolde ölçüldü.
    olc("Ç5 muhgor (yalnız görüntüleme) görsel ekler", V ? "42501" : "42501 (M15 öncesi de: b3a — hiç yazma yetkisi yok)", ret(r) && !(await gorsel("cek-m15-3")), `HTTP ${r.durum} ${r.kod || ""}`); }
  { const r = await istek("per1", "cek_gorselleri", [{ id: "cek-m15-3", on_yuz: "data:PER1", arka_yuz: "data:PER1-ARKA" }], "POST", UPSERT); const s = await gorsel("cek-m15-3");
    olc("Ç6 OLUMLU: per1 bağlı çeke görsel ekler (merge-duplicates)", "201; satır var", r.durum === 201 && s && s.on_yuz === "data:PER1", `HTTP ${r.durum} ${r.kod || ""}`); }
  { const r = await istek("per1", "cek_gorselleri", [{ id: "cek-m15-1", on_yuz: "data:YENI", arka_yuz: null }], "POST", UPSERT); const s = await gorsel("cek-m15-1");
    olc("Ç7 OLUMLU: per1 var olan görseli değiştirir (upsert, düzenleme)", "2xx; yeni içerik", r.durum < 300 && s.on_yuz === "data:YENI", `HTTP ${r.durum} ${r.kod || ""} · ${s.on_yuz}`); }
  { const a = await gor("per1", "cek-m15-2"); const b = await gor("yon", "cek-m15-2");
    olc("Ç8 İPTAL çekin görseli", V ? "per1 0 · Yönetici 1" : "per1 1", V ? a === 0 && b === 1 : a === 1, `per1 ${a} · yon ${b}`); }
  { const once = await gorsel("cek-m15-2"); const r = await istek("per1", "cek_gorselleri", [{ id: "cek-m15-2", on_yuz: "data:IPTAL-DEGISTI", arka_yuz: null }], "POST", UPSERT);
    const s = await gorsel("cek-m15-2");
    olc("Ç9 per1 iptal çekin görselini değiştirir", V ? "42501; değişmedi" : "değişir", V ? ret(r) && s.on_yuz === once.on_yuz : s.on_yuz === "data:IPTAL-DEGISTI", `HTTP ${r.durum} ${r.kod || ""}`); }
  { const a = await gor("muhgor", "cek-m15-yetim"); const b = await gor("yon", "cek-m15-yetim");
    olc("Ç10 YETİM görsel (çeki yok) okuma", V ? "muhgor 0 · Yönetici 1" : "muhgor 1", V ? a === 0 && b === 1 : a === 1, `muhgor ${a} · yon ${b}`); }
  { const r = await istek("muhsil", "cek_gorselleri?id=in.(cek-m15-yetim)", null, "DELETE"); const kaldi = !!(await gorsel("cek-m15-yetim"));
    olc("Ç11 muhsil (muhasebe silme) yetim görseli siler", V ? "silinmez (yetim yalnız Yönetici)" : "silinir", V ? kaldi : !kaldi, `HTTP ${r.durum} · kaldı ${kaldi}`); }
  if (V) {
    { const r = await istek("yon", "cek_gorselleri?id=in.(cek-m15-yetim)", null, "DELETE");
      olc("Ç12 OLUMLU: Yönetici yetim görseli siler", "silindi", r.durum < 300 && !(await gorsel("cek-m15-yetim")), `HTTP ${r.durum}`); }
    { const r = await istek("muhgor", "cek_gorselleri?id=in.(cek-m15-3)", null, "DELETE");
      olc("Ç13 muhgor (yalnız görüntüleme) siler", "silinmez", !!(await gorsel("cek-m15-3")), `HTTP ${r.durum}`); }
    { const r = await istek("muhsil", "cek_gorselleri?id=in.(cek-m15-3)", null, "DELETE");
      olc("Ç14 OLUMLU: muhsil bağlı çekin görselini siler (istemci: görsel kaldırma = DELETE)", "silindi", r.durum < 300 && !(await gorsel("cek-m15-3")), `HTTP ${r.durum}`); }
    { const r = await istek("per1", "cek_gorselleri?id=in.(cek-m15-2)", null, "DELETE");
      olc("Ç15 per1 (düzenleme) iptal çekin görselini siler", "silinmez (iptal çekin görseli yalnız Yönetici — seçim)", !!(await gorsel("cek-m15-2")), `HTTP ${r.durum}`);
      const r2 = await istek("yon", "cek_gorselleri?id=in.(cek-m15-2)", null, "DELETE");
      olc("Ç15b OLUMLU: Yönetici iptal çekin görselini siler", "silindi", r2.durum < 300 && !(await gorsel("cek-m15-2")), `HTTP ${r2.durum}`); }
    { const r = await istek("per1", "cek_gorselleri?id=eq.cek-m15-1", { id: "cek-m15-yetim2" }, "PATCH", { Prefer: "return=minimal" });
      olc("Ç16 per1 görselin kimliğini çeki olmayan kimliğe taşır (PATCH id)", "42501; satır yerinde", ret(r) && !!(await gorsel("cek-m15-1")) && !(await gorsel("cek-m15-yetim2")), `HTTP ${r.durum} ${r.kod || ""}`); }
  }

  yaz("── T. TRUNCATE hakkı");
  { const t = await tek("select has_table_privilege('authenticated', 'public.onaylar', 'TRUNCATE') a, has_table_privilege('authenticated', 'public.cek_gorselleri', 'TRUNCATE') b");
    olc("T1 authenticated TRUNCATE (onaylar / cek_gorselleri)", V ? "yok / yok" : "var / var (bulgu)", V ? !t[0].a && !t[0].b : t[0].a && t[0].b, `${t[0].a} / ${t[0].b}`); }

  if (V) {
    yaz("── R. Geri alma ve yeniden kurma");
    psql(DB, ["-f", M("M15-onay-cek-erisim-geri-al")]);
    const env1 = await envanter(); env1.forEach((x) => yaz(`   ${x}`));
    olc("R1 geri alma", "RLS kapalı, M15 politika / tetik yok, TRUNCATE geri (M15 öncesi hâl)",
      env1.every((x) => / rls=false /.test(x) && / auth=DISTU /.test(x) && !/m15/.test(x)), env1.join(" | "));
    psql(DB, ["-f", M("M15-onay-cek-erisim")]); psql(DB, ["-f", M("M15-onay-cek-erisim")]);
    const env2 = await envanter();
    olc("R2 yeniden kurma (iki kez)", "envanter ilk kurulumla aynı", JSON.stringify(env2) === JSON.stringify(env0), JSON.stringify(env2) === JSON.stringify(env0) ? "aynı" : env2.join(" | "));
  }
  yaz(`# SONUÇ: ${uygun} UYGUN · ${fark} FARKLI`);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  sunucu.kill(); await c.end();
  psql("postgres", ["-c", `drop database if exists ${DB}`]); psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  process.exit(fark ? 1 : 0);
})().catch(async (e) => { console.error(e); try { sunucu && sunucu.kill(); } catch (_) { /* */ } process.exit(2); });
