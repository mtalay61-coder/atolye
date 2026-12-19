#!/usr/bin/env node
// M14 ÇÖP YAZMA HEDEFLİ SINAMASI — GERÇEK PostgREST üstünden (19 Aralık 2026).
// Kullanıcı: "Yalnız çöp yazmasına özel dar bir sunucu işlevi hazırla … Kullanıcı ve silen bilgisi sunucudaki oturumdan alınsın. Kaynak kaydı
// silme yetkisi doğrulansın; başka kullanıcının çöp kaydı değiştirilemesin. Aynı isteğin tekrarı ikinci çöp kaydı oluşturmasın … Yetkili
// kullanıcıda başarı, yetkisizde ret, tekrar deneme ve hata durumunda veri bütünlüğünü hedefli testlerle doğrula."
// Düzenek: k26_k1 (K1_KAYNAK) kopyası + M12 + M13 (+ M14; K1C_M14=0 → M14'süz ters kontrol: eski yol 42501, cop_yaz yok). PostgREST ikili
// dosyası PGRST_BIN; bağlantı rolü geçici `k1c_authenticator` (sonda silinir). JWT HS256 yerel sırla — gerçek Supabase GoTrue DEĞİL.
// Fikstür Yönetici rol taklidiyle / bakım bağlantısıyla (yalnız hazırlık, ölçüm DEĞİL). Ölçümlerin hepsi HTTP isteği.
"use strict";
const { execFileSync, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const KOK = path.resolve(__dirname, "../..");
const M = (a) => path.join(KOK, `stok-v2/model2/${a}.sql`);
const M14_VAR = process.env.K1C_M14 !== "0";
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, M14_VAR ? "cikti/k1-cop-m14.txt" : "cikti/k1-cop-m14-oncesi.txt");
const KAYNAK = process.env.K1_KAYNAK || "k26_k1";
const DB = "k1c_cop14";
const ROL = "k1c_authenticator";
const BIN = process.env.PGRST_BIN || path.join(process.env.PGRST_DIZIN || "", "postgrest");
const PORT = Number(process.env.K1C_PORT || 3921);
const SIR = crypto.randomBytes(32).toString("hex");
const SURUM = "1.744.965";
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
  yon: ["yonetici@atolye.local"],
  depo: ["depo@atolye.local"],                                                        // pilot kaydı: stok g + k — SİLME YOK
  stoksil: ["k1c-stoksil@atolye.local", { stok: tam }, "K1C Stok Silen"],
  stoksil2: ["k1c-stoksil2@atolye.local", { stok: tam }, "K1C Stok Silen 2"],
  carisil: ["k1c-carisil@atolye.local", { cari: tam }, "K1C Cari Silen"],
  fiyatsizsil: ["k1c-fiyatsizsil@atolye.local", { stok: tam }, "K1C Fiyatsiz Silen"],  // stok silme, alış / satış görme YOK
};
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
const copSatiri = async (id) => (await tek("select id, tur, baslik, silen, veri, md5(veri::text) m from cop where id = $1", [id]))[0] || null;
const copSay = async (id) => Number((await tek("select count(*) n from cop where id = $1", [id]))[0].n);
const niyet = async (id) => (await tek("select sahip::text, kaynak_tablo, kaynak_id, yayin is not null yayin, son_hata from cop_niyet where id = $1", [id]).catch(() => []))[0] || null;
// İstemcinin çöp nesnesi (077 copaAt biçimi). Kimlik / zaman alanlarına SAHTE değer konur: sunucu oturumdan yazmalı.
const copNesne = (id, tur, baslik, veri, ek = {}) => ({ id, tur, baslik, ozet: "", veri, ustKayit: null, yanEtkiliMi: false, geriAlinabilirMi: true,
  silinmeTarihi: "2001-01-01T00:00:00.000Z", kullaniciAd: "SAHTE AD", kullaniciId: "u-sahte", ...ek });

async function kur() {
  psql("postgres", ["-c", `drop database if exists ${DB}`]);
  psql("postgres", ["-c", `create database ${DB} template ${KAYNAK}`]);
  psql(DB, ["-f", M("M12-mali-fis-yetkisi")]);
  psql(DB, ["-f", M("M13-okuma-yetkisi")]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  psql("postgres", ["-c", `create role ${ROL} login noinherit; grant anon, authenticated to ${ROL}`]);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const yeni = Object.entries(KUL).filter(([, v]) => v[1]).map(([k, v]) => ({ id: `u-k1c-${k}`, kullaniciAdi: v[2], ad: v[2], eposta: v[0], rol: "Personel", yetkiler: v[1] }));
  for (const u of yeni) await c.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [sub(u.eposta), u.eposta]);
  const yon = async (sql, p) => {
    await c.query("begin");
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: KUL.yon[0], sub: (await c.query("select id::text from auth.users where email = $1", [KUL.yon[0]])).rows[0].id }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    try { const r = await c.query(sql, p); await c.query("commit"); return r; } catch (e) { await c.query("rollback"); throw e; }
  };
  await yon("update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(yeni)]);
  for (const [id, ad] of [["u-c14-1", "C14 Urun 1"], ["u-c14-2", "C14 Urun 2"], ["u-c14-3", "C14 Urun 3"], ["u-c14-4", "C14 Urun 4"], ["u-c14-5", "C14 Urun 5"], ["u-c14-6", "C14 Urun 6"]]) {
    await yon("select korumali_yaz('urunler', $1::jsonb)", [JSON.stringify([{ alanlar: { id, ad, kategori: "Hammadde", birim: "Adet", alis_fiyati: 77.5, satis_fiyati: 99.25 } }])]);
  }
  await yon("select korumali_yaz('cariler', $1::jsonb)", [JSON.stringify([{ alanlar: { id: "c-c14-1", unvan: "C14 Cari", tip: "Müşteri", kod: 1414 } }])]);
  await yon("select lst_yaz($1::jsonb)", [JSON.stringify({ tablo: "koliler", kayitlar: [{ id: "kk-c14-1", veri: { id: "kk-c14-1", kod: "K-C14-1", durum: "Hazır" } },
    { id: "kk-c14-2", veri: { id: "kk-c14-2", kod: "K-C14-2", durum: "Hazır" } }] })]);
  if (M14_VAR) psql(DB, ["-f", M("M14-cop-yazma")]);
  const ayar = path.join(process.env.TMPDIR || "/tmp", `k1c-${process.pid}.conf`);
  fs.writeFileSync(ayar, [`db-uri = "postgres://${ROL}@127.0.0.1:5432/${DB}"`, `db-schemas = "public"`, `db-anon-role = "anon"`,
    `jwt-secret = "${SIR}"`, `server-host = "127.0.0.1"`, `server-port = ${PORT}`, `db-pool = 2`].join("\n") + "\n");
  sunucu = spawn(BIN, [ayar], { stdio: ["ignore", "pipe", "pipe"] });
  let gunluk = ""; sunucu.stdout.on("data", (d) => { gunluk += d; }); sunucu.stderr.on("data", (d) => { gunluk += d; });
  for (let n = 0; n < 50; n++) {
    await new Promise((r) => setTimeout(r, 200));
    try { const r = await fetch(`http://127.0.0.1:${PORT}/`); if (r.status < 500) return; } catch (_) { /* henüz açılmadı */ }
  }
  throw new Error(`PostgREST açılmadı: ${kisa(gunluk)}`);
}

// Hak envanteri (çıktıya): cop / cop_niyet tablo ve sütun hakları + M14 işlevlerinin EXECUTE hakları, istemci rolleri için.
async function envanter() {
  const t = await tek(`select c.relname || ' ' || coalesce(array_to_string(c.relacl, ','), '(varsayılan)') s from pg_class c
                        where c.relname in ('cop', 'cop_niyet') and c.relnamespace = 'public'::regnamespace order by 1`);
  const s = await tek(`select a.attname || ' ' || array_to_string(a.attacl, ',') s from pg_attribute a where a.attrelid = 'public.cop'::regclass
                        and a.attnum > 0 and a.attacl is not null order by a.attnum`);
  const f = await tek(`select p.proname || ' ' || coalesce(array_to_string(p.proacl, ','), '(varsayılan)') s from pg_proc p
                        where p.pronamespace = 'public'::regnamespace and (p.proname like 'm14%' or p.proname = 'cop_yaz') order by 1`);
  const tg = await tek(`select c.relname || '.' || t.tgname s from pg_trigger t join pg_class c on c.oid = t.tgrelid where t.tgname = 'm14_cop_yayinla' order by 1`);
  return { tablo: t.map((x) => x.s), sutun: s.map((x) => x.s), islev: f.map((x) => x.s), tetik: tg.map((x) => x.s) };
}

(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  if (!fs.existsSync(BIN)) { console.error(`PostgREST ikili dosyası yok: ${BIN} (PGRST_BIN)`); process.exit(3); }
  yaz(`# M14 çöp yazma — ${execFileSync(BIN, ["--version"]).toString().trim()} (gerçek PostgREST; JWT yerel HS256, GoTrue DEĞİL); taban ${KAYNAK} + M12 + M13${M14_VAR ? " + M14" : " (M14 YOK — ters kontrol)"}`);
  await kur();
  let uygun = 0, fark = 0;
  const olc = (ad, beklenen, iyi, gorulen) => { iyi ? uygun++ : fark++; yaz(`  ${iyi ? "UYGUN " : "FARKLI"} ${ad} — beklenen: ${beklenen} · görülen: ${kisa(gorulen)}`); };
  const durumu = (r, id) => (Array.isArray(r.j) ? (r.j.find((x) => x.id === id) || {}) : {});
  const copYaz = (kim, kayitlar) => istek(kim, "rpc/cop_yaz", { p: { kayitlar } });
  const env0 = await envanter();
  yaz("── Hak envanteri (kurulu hâl)"); [...env0.tablo, ...env0.sutun.map((x) => `cop.${x}`), ...env0.islev, ...env0.tetik].forEach((x) => yaz(`   ${x}`));

  yaz("── E. Eski yol (istemci ≤ 964): doğrudan tablo yazması");
  { const r = await istek("yon", "cop", [copNesne("cop-c14-eski", "urun", "Eski", { id: "u-yok" })].map((k) => ({ id: k.id, tur: k.tur, baslik: k.baslik, veri: k, silen: null })),
      "POST", { Prefer: "resolution=merge-duplicates,return=minimal" });
    olc("E1 POST cop merge-duplicates (Yönetici)", "42501 (M14 öncesi de 42501 — 249 §10.4)", r.durum === 403 || /42501/.test(String(r.kod)), `HTTP ${r.durum} ${r.kod || ""}`); }
  { const r = await istek("yon", "cop", { id: "cop-c14-duz", tur: "urun", baslik: "Düz", veri: { id: "x" } }, "POST", { Prefer: "return=minimal" });
    olc("E2 düz POST cop (genel tablo yazması)", M14_VAR ? "42501 (INSERT hakkı kaldırıldı)" : "201 (M14 öncesi açık)", M14_VAR ? /42501/.test(String(r.kod)) : r.durum === 201, `HTTP ${r.durum} ${r.kod || ""}`);
    if (!M14_VAR) await c.query("delete from cop where id = 'cop-c14-duz'"); }

  if (!M14_VAR) {
    const r = await copYaz("stoksil", [copNesne("cop-c14-1", "urun", "C14 Urun 1", { id: "u-c14-1" })]);
    olc("E3 rpc/cop_yaz", "yok (404 / PGRST202)", r.durum === 404, `HTTP ${r.durum} ${r.kod || ""}`);
    // Ters kontrolün asıl bulgusu: M14 öncesi başka kullanıcının çöp kaydı doğrudan PATCH ile değiştirilebiliyordu.
    await c.query("insert into cop (id, tur, baslik, veri) values ('cop-c14-baskasi', 'urun', 'Yöneticinin kaydı', '{}'::jsonb)");
    const r2 = await istek("depo", "cop?id=eq.cop-c14-baskasi", { baslik: "DEPO DEĞİŞTİRDİ" }, "PATCH", { Prefer: "return=minimal" });
    const b = (await tek("select baslik from cop where id = 'cop-c14-baskasi'"))[0].baslik;
    olc("E4 depo PATCH başkasının çöp kaydı", "M14 öncesi: değişir (bulgu)", r2.durum < 300 && b === "DEPO DEĞİŞTİRDİ", `HTTP ${r2.durum} · başlık ${b}`);
  } else {
    // A. NİYET ÖNCE → SİLME → AYNI İŞLEMDE YAYIN
    yaz("── A. Yetkili kullanıcı (stok silme), niyet silmeden ÖNCE");
    const kA = copNesne("cop-c14-1", "urun", "C14 Urun 1", { id: "u-c14-1", ad: "C14 Urun 1" });
    { const r = await copYaz("stoksil", [kA]); const d = durumu(r, kA.id);
      olc("A1 cop_yaz (kaynak duruyor)", "bekliyor; çöp kaydı YOK", r.durum === 200 && d.durum === "bekliyor" && (await copSay(kA.id)) === 0, `HTTP ${r.durum} · ${d.durum} · cop ${await copSay(kA.id)}`); }
    { const r = await istek("stoksil", "urunler?id=eq.u-c14-1", null, "DELETE");
      const s = await copSatiri(kA.id); const n = await niyet(kA.id);
      const iyi = r.durum < 300 && s && s.silen === "K1C Stok Silen" && s.veri.kullaniciAd === "K1C Stok Silen" && s.veri.kullaniciId === "u-k1c-stoksil"
        && s.veri.silinmeTarihi !== kA.silinmeTarihi && n && n.yayin;
      olc("A2 DELETE urunler (aynı işlemde yayın; kimlik oturumdan)", "silindi; cop 1 satır, silen + kullaniciAd + kullaniciId oturumdan, SAHTE değerler yok", iyi,
        `HTTP ${r.durum} · cop ${s ? 1 : 0} · silen ${s && s.silen} · kullaniciAd ${s && s.veri.kullaniciAd} · kullaniciId ${s && s.veri.kullaniciId} · zaman ${s && s.veri.silinmeTarihi}`); }
    { const once = await copSatiri(kA.id); const r = await copYaz("stoksil", [kA]); const d = durumu(r, kA.id); const sonra = await copSatiri(kA.id);
      olc("A3 aynı istek tekrarı (yanıt kaybı sonrası)", "zaten; tek satır, içerik değişmedi", d.durum === "zaten" && (await copSay(kA.id)) === 1 && once.m === sonra.m && d.kayit && d.kayit.kullaniciAd === "K1C Stok Silen",
        `${d.durum} · cop ${await copSay(kA.id)} · md5 ${once.m === sonra.m ? "aynı" : "DEĞİŞTİ"} · kayit ${JSON.stringify(d.kayit || null)}`); }

    // B. SİLME ÖNCE → NİYET SONRA (sıra kaçtı)
    yaz("── B. Yetkili kullanıcı (cari silme), silme ÖNCE");
    const kB = copNesne("cop-c14-2", "cari", "C14 Cari", { id: "c-c14-1", unvan: "C14 Cari" });
    { const r0 = await istek("carisil", "cariler?id=eq.c-c14-1", null, "DELETE");
      const r = await copYaz("carisil", [kB]); const d = durumu(r, kB.id); const s = await copSatiri(kB.id);
      olc("B1 DELETE cariler sonra cop_yaz", "yayinlandi; cop 1, silen oturumdan", r0.durum < 300 && d.durum === "yayinlandi" && s && s.silen === "K1C Cari Silen" && s.veri.kullaniciAd === "K1C Cari Silen",
        `HTTP ${r0.durum}/${r.durum} · ${d.durum} · silen ${s && s.silen}`); }
    { const r = await copYaz("carisil", [kB]); const d = durumu(r, kB.id);
      olc("B2 tekrar", "zaten; tek satır", d.durum === "zaten" && (await copSay(kB.id)) === 1, `${d.durum} · cop ${await copSay(kB.id)}`); }

    // C. YETKİSİZ
    yaz("── C. Yetkisiz kullanıcılar");
    const kC = copNesne("cop-c14-3", "urun", "C14 Urun 2", { id: "u-c14-2" });
    { const r = await copYaz("depo", [kC]); const d = durumu(r, kC.id);
      olc("C1 depo (stok silme yok)", "ret CP001; niyet yok, cop yok", d.durum === "ret" && d.kod === "CP001" && !(await niyet(kC.id)) && (await copSay(kC.id)) === 0, `${d.durum} ${d.kod || ""} · ${d.sebep || ""}`); }
    { const r = await copYaz("carisil", [kC]); const d = durumu(r, kC.id);
      olc("C2 cari silen, ürün çöpü", "ret CP001", d.durum === "ret" && d.kod === "CP001", `${d.durum} ${d.kod || ""}`); }
    { const r = await copYaz(null, [kC]);
      olc("C3 oturumsuz (anon)", "401 / 42501; hiçbir şey yazılmaz", r.durum === 401 || /42501/.test(String(r.kod)), `HTTP ${r.durum} ${r.kod || ""}`); }
    { const r = await istek("depo", "cop", { id: "cop-c14-zorla", tur: "urun", baslik: "Zorla", veri: {} }, "POST", { Prefer: "return=minimal" });
      olc("C4 depo doğrudan POST cop", "42501", /42501/.test(String(r.kod)), `HTTP ${r.durum} ${r.kod || ""}`); }

    // D. BAŞKA KULLANICININ ÇÖP KAYDI
    yaz("── D. Başka kullanıcının çöp kaydı değiştirilemez");
    { const once = await copSatiri(kA.id);
      const r = await copYaz("stoksil2", [{ ...kA, baslik: "DEĞİŞTİRİLDİ", veri: { ...kA.veri, ad: "DEĞİŞTİRİLDİ" } }]); const d = durumu(r, kA.id);
      const sonra = await copSatiri(kA.id);
      olc("D1 cop_yaz başkasının yayınlanmış kaydı", "ret CP002; içerik aynı", d.durum === "ret" && d.kod === "CP002" && once.m === sonra.m, `${d.durum} ${d.kod || ""} · md5 ${once.m === sonra.m ? "aynı" : "DEĞİŞTİ"}`); }
    { const once = await copSatiri(kA.id);
      const r = await istek("stoksil2", `cop?id=eq.${kA.id}`, { baslik: "PATCH" }, "PATCH", { Prefer: "return=minimal" }); const sonra = await copSatiri(kA.id);
      olc("D2 PATCH cop başlığı (doğrudan)", "42501; değişmedi", /42501/.test(String(r.kod)) && once.baslik === sonra.baslik, `HTTP ${r.durum} ${r.kod || ""} · başlık ${sonra.baslik}`); }
    const kD = copNesne("cop-c14-4", "urun", "C14 Urun 3", { id: "u-c14-3" });
    { await copYaz("stoksil", [kD]);
      const r = await copYaz("stoksil2", [kD]); const d = durumu(r, kD.id); const n = await niyet(kD.id);
      olc("D3 başkasının bekleyen niyeti (aynı kimlik)", "ret CP002; niyet sahibi değişmedi", d.durum === "ret" && d.kod === "CP002" && n && n.sahip === sub(KUL.stoksil[0]), `${d.durum} ${d.kod || ""} · sahip ${n && n.sahip === sub(KUL.stoksil[0]) ? "aynı" : "DEĞİŞTİ"}`); }
    { const r = await copYaz("stoksil", [{ ...kD, baslik: "Başka içerik" }]); const d = durumu(r, kD.id);
      olc("D4 aynı kullanıcı, aynı kimlik, farklı içerik", "ret CP004", d.durum === "ret" && d.kod === "CP004", `${d.durum} ${d.kod || ""}`); }

    // F. KANITSIZ
    yaz("── F. Kaynak bu oturumda silinmedi");
    { await c.query("delete from urunler where id = 'u-c14-4'");   // bakım bağlantısı: arşivde silen = null (başkası)
      const k = copNesne("cop-c14-5", "urun", "C14 Urun 4", { id: "u-c14-4" }); const r = await copYaz("stoksil", [k]); const d = durumu(r, k.id);
      olc("F1 başkasının sildiği kaynak", "ret CP003; niyet yok, cop yok", d.durum === "ret" && d.kod === "CP003" && !(await niyet(k.id)) && (await copSay(k.id)) === 0, `${d.durum} ${d.kod || ""}`); }
    { const k = copNesne("cop-c14-6", "urun", "Hayali", { id: "u-hic-yok" }); const r = await copYaz("stoksil", [k]); const d = durumu(r, k.id);
      olc("F2 hiç olmayan kaynak", "ret CP003", d.durum === "ret" && d.kod === "CP003", `${d.durum} ${d.kod || ""}`); }
    { const k = copNesne("cop-c14-7", "tur-yok", "X", { id: "x" }); const r = await copYaz("stoksil", [k]); const d = durumu(r, k.id);
      olc("F3 tanınmayan tür", "ret CP000", d.durum === "ret" && d.kod === "CP000", `${d.durum} ${d.kod || ""}`); }

    // G. LİSTE (koli) — niyet önce, lst_yaz iptali aynı işlemde yayınlar
    yaz("── G. Liste kaydı (koli)");
    const kG = copNesne("cop-c14-8", "koli", "K-C14-1", { id: "kk-c14-1", kod: "K-C14-1" });
    { const r1 = await copYaz("stoksil", [kG]); const r2 = await istek("stoksil", "rpc/lst_yaz", { p: { tablo: "koliler", kayitlar: [], iptal: ["kk-c14-1"] } });
      const s = await copSatiri(kG.id);
      olc("G1 niyet → lst_yaz iptal", "bekliyor → iptal ile aynı işlemde cop 1, silen oturumdan", durumu(r1, kG.id).durum === "bekliyor" && r2.durum === 200 && s && s.silen === "K1C Stok Silen",
        `${durumu(r1, kG.id).durum} · HTTP ${r2.durum} · cop ${s ? 1 : 0} · silen ${s && s.silen}`); }
    { const k = copNesne("cop-c14-9", "koli", "K-C14-2", { id: "kk-c14-2" });
      await istek("yon", "rpc/lst_yaz", { p: { tablo: "koliler", kayitlar: [], iptal: ["kk-c14-2"] } });
      const r = await copYaz("stoksil", [k]); const d = durumu(r, k.id);
      olc("G2 başkasının iptal ettiği koli", "ret CP003", d.durum === "ret" && d.kod === "CP003", `${d.durum} ${d.kod || ""}`); }

    // H. HATA DURUMUNDA BÜTÜNLÜK
    yaz("── H. Hata durumunda veri bütünlüğü");
    const kH = copNesne("cop-c14-10", "urun", "C14 Urun 5", { id: "u-c14-5" });
    { await copYaz("stoksil", [kH]);
      await c.query(`create or replace function public.c14_silme_red() returns trigger language plpgsql as $$ begin
        if old.id = 'u-c14-5' then raise exception 'C14 deneme: silme reddi' using errcode = 'KR990'; end if; return old; end $$`);
      await c.query("create trigger c14_silme_red before delete on urunler for each row execute function public.c14_silme_red()");
      const r = await istek("stoksil", "urunler?id=eq.u-c14-5", null, "DELETE");
      await c.query("drop trigger c14_silme_red on urunler"); await c.query("drop function public.c14_silme_red()");
      const var_ = (await tek("select count(*) n from urunler where id = 'u-c14-5'"))[0].n === "1"; const n = await niyet(kH.id);
      olc("H1 silme reddedildi", "ürün duruyor; cop YOK; niyet bekliyor (yayınlanmadı)", r.durum >= 400 && var_ && (await copSay(kH.id)) === 0 && n && !n.yayin,
        `HTTP ${r.durum} ${r.kod || ""} · ürün ${var_ ? "duruyor" : "YOK"} · cop ${await copSay(kH.id)} · niyet ${n ? (n.yayin ? "yayınlandı" : "bekliyor") : "yok"}`); }
    { const r = await copYaz("stoksil", [kH]); const d = durumu(r, kH.id);
      olc("H2 silme reddinden sonra cop_yaz", "bekliyor (başarı denmez)", d.durum === "bekliyor" && (await copSay(kH.id)) === 0, `${d.durum} · cop ${await copSay(kH.id)}`); }
    const kH3 = copNesne("cop-c14-11", "urun", "C14 Urun 6", { id: "u-c14-6" });
    { await copYaz("stoksil", [kH3]);
      await c.query(`create or replace function public.c14_cop_red() returns trigger language plpgsql as $$ begin
        if new.id = 'cop-c14-11' then raise exception 'C14 deneme: çöp yazma hatası' using errcode = 'KR991'; end if; return new; end $$`);
      await c.query("create trigger c14_cop_red before insert on cop for each row execute function public.c14_cop_red()");
      const r = await istek("stoksil", "urunler?id=eq.u-c14-6", null, "DELETE");
      const yok = (await tek("select count(*) n from urunler where id = 'u-c14-6'"))[0].n === "0"; const n = await niyet(kH3.id);
      olc("H3 silme tetiğinde yayın hatası", "silme gerçekleşir (durmaz); cop YOK; niyet son_hata ile", r.durum < 300 && yok && (await copSay(kH3.id)) === 0 && n && !n.yayin && /KR991/.test(n.son_hata || ""),
        `HTTP ${r.durum} · ürün ${yok ? "silindi" : "duruyor"} · cop ${await copSay(kH3.id)} · son_hata ${kisa(n && n.son_hata)}`);
      const r2 = await copYaz("stoksil", [kH3]); const d = durumu(r2, kH3.id);
      olc("H4 hata sürerken cop_yaz", "ret CP005 (başarı denmez)", d.durum === "ret" && d.kod === "CP005" && (await copSay(kH3.id)) === 0, `${d.durum} ${d.kod || ""} · ${d.sebep || ""}`);
      await c.query("drop trigger c14_cop_red on cop"); await c.query("drop function public.c14_cop_red()");
      const r3 = await copYaz("stoksil", [kH3]); const d3 = durumu(r3, kH3.id); const s = await copSatiri(kH3.id);
      olc("H5 hata giderilince açık yeniden deneme", "yayinlandi; tek satır, silen oturumdan", d3.durum === "yayinlandi" && (await copSay(kH3.id)) === 1 && s.silen === "K1C Stok Silen", `${d3.durum} · cop ${await copSay(kH3.id)}`); }
    { // Mali görme koruması niyette: fiyat görmeyen silen, kopyada alış fiyatıyla → niyette ret (silme tetiğinde değil).
      const k = copNesne("cop-c14-12", "urun", "C14 Urun 2", { id: "u-c14-2", alisFiyati: 77.5, satisFiyati: 99.25 });
      const r = await copYaz("fiyatsizsil", [k]); const d = durumu(r, k.id);
      olc("H6 fiyat görmeyen silen, kopyada fiyat", "ret KR167 niyette; niyet yok", d.durum === "ret" && d.kod === "KR167" && !(await niyet(k.id)), `${d.durum} ${d.kod || ""}`);
      const k2 = copNesne("cop-c14-13", "urun", "C14 Urun 2", { id: "u-c14-2", gizliAlanlar: ["alis_fiyati", "satis_fiyati"] });
      const r1 = await copYaz("fiyatsizsil", [k2]); const rs = await istek("fiyatsizsil", "urunler?id=eq.u-c14-2", null, "DELETE"); const s = await copSatiri(k2.id);
      const alis = s && (s.veri.veri || {}).alisFiyati;
      olc("H7 fiyatsız kopya → silme", "bekliyor → silindi; cop 1, alış fiyatı sunucudan geri konur (a0 kuralı)", durumu(r1, k2.id).durum === "bekliyor" && rs.durum < 300 && s && Number(alis) === 77.5,
        `${durumu(r1, k2.id).durum} · HTTP ${rs.durum} · cop ${s ? 1 : 0} · alış ${alis}`); }
    { const r = await istek("depo", "rpc/cop_oku", {}); const gor = Array.isArray(r.j) && r.j.some((x) => x.id === kA.id);
      olc("H8 cop_oku (başka kullanıcı)", "yayınlanan kayıt herkese görünür (okuma değişmedi)", r.durum === 200 && gor, `HTTP ${r.durum} · ${gor ? "görünür" : "YOK"}`); }
    { const r = await istek("stoksil", "cop_niyet?select=*", null, "GET");
      olc("H9 cop_niyet doğrudan okuma", "42501 (hak yok)", /42501/.test(String(r.kod)), `HTTP ${r.durum} ${r.kod || ""}`); }
    // GERİ ALMA + YENİDEN KURMA (idempotent) envanteri
    psql(DB, ["-f", M("M14-cop-yazma-geri-al")]);
    const env1 = await envanter();
    yaz("── Hak envanteri (geri alma sonrası)"); [...env1.tablo, ...env1.islev, ...env1.tetik].forEach((x) => yaz(`   ${x}`));
    const copAcl = env1.tablo.find((x) => x.startsWith("cop ")) || "";
    olc("R1 geri alma", "cop: authenticated=awdDxt (M14 öncesi), işlev / tetik / cop_niyet yok, yayınlanmış çöp satırları duruyor",
      /authenticated=awdDxt/.test(copAcl) && env1.islev.length === 0 && env1.tetik.length === 0 && !env1.tablo.some((x) => x.startsWith("cop_niyet")) && (await copSay(kA.id)) === 1,
      `${copAcl} · işlev ${env1.islev.length} · tetik ${env1.tetik.length}`);
    psql(DB, ["-f", M("M14-cop-yazma")]); psql(DB, ["-f", M("M14-cop-yazma")]);
    const env2 = await envanter();
    olc("R2 yeniden kurma (iki kez)", "envanter ilk kurulumla aynı", JSON.stringify(env2) === JSON.stringify(env0), JSON.stringify(env2) === JSON.stringify(env0) ? "aynı" : "FARKLI");
  }
  yaz(`# SONUÇ: ${uygun} UYGUN · ${fark} FARKLI`);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  sunucu.kill(); await c.end();
  psql("postgres", ["-c", `drop database if exists ${DB}`]); psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  process.exit(fark ? 1 : 0);
})().catch(async (e) => { console.error(e); try { sunucu && sunucu.kill(); } catch (_) { /* */ } process.exit(2); });
