#!/usr/bin/env node
// M18 ONAYLANAN MALİ İŞLEMİN SUNUCUDA UYGULANMASI — GERÇEK PostgREST üstünden (19 Aralık 2026).
// Kullanıcı: "Altı türün olumlu/olumsuz, kesinti ve iki bağlantılı testlerini yap. Bir hata olduğunda karar, mali hareket ve çöp dahil
// hiçbir kısmi değişiklik kalmadığını doğrula."
// Düzenek: K1_KAYNAK (varsayılan m18_taban = k26_k1 + M12..M17) kopyası + M18. PostgREST ikili dosyası PGRST_BIN; bağlantı rolü geçici
// `k1u_authenticator` (sonda silinir). JWT HS256 yerel sırla — gerçek Supabase GoTrue DEĞİL. Fikstür bakım bağlantısıyla (yalnız hazırlık,
// kilit tutma ve kesinti benzetimi — ölçümler HTTP isteği). "Değişmedi" = ilgili 11 tablonun TAM içerik özeti önce/sonra aynı.
"use strict";
const { execFileSync, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const KOK = path.resolve(__dirname, "../..");
const M = (a) => path.join(KOK, `stok-v2/model2/${a}.sql`);
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/k1-onay-uygula-m18.txt");
const KAYNAK = process.env.K1_KAYNAK || "m18_taban";
const DB = "k1u_m18";
const ROL = "k1u_authenticator";
const BIN = process.env.PGRST_BIN || path.join(process.env.PGRST_DIZIN || "", "postgrest");
const PORT = Number(process.env.K1U_PORT || 3931);
const SIR = crypto.randomBytes(32).toString("hex");
const SURUM = "1.744.974";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, args) => execFileSync("psql", [...PG, "-d", db, ...args], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const satirlar = []; const yaz = (s) => { satirlar.push(s); console.log(s); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 190);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
function jwt(claims) {
  const h = b64({ alg: "HS256", typ: "JWT" }); const p = b64({ ...claims, exp: Math.floor(Date.now() / 1000) + 3600 });
  return `${h}.${p}.${crypto.createHmac("sha256", SIR).update(`${h}.${p}`).digest("base64url")}`;
}
const KUL = {
  yon: ["yonetici@atolye.local"],
  per: ["k1u-per@atolye.local", { muhasebe: { goruntuleme: true, kaydetme: true, duzenleme: true }, cari: { goruntuleme: true } }, "K1U Personel"],
  per2: ["k1u-per2@atolye.local", { stok: { goruntuleme: true, kaydetme: true } }, "K1U Personel 2"],
};
const KID = (k) => (k === "yon" ? "u-yonetici" : `u-k1u-${k}`);
let c, sunucu;
async function istek(kim, yol, govde, yontem = "POST", ekBaslik = {}, sinyal) {
  const e = kim ? KUL[kim][0] : null;
  const bas = { "Content-Type": "application/json", "x-atolye-surum": SURUM, ...ekBaslik };
  if (e) {
    const s = (await c.query("select id::text from auth.users where lower(email) = $1", [e])).rows[0].id;
    bas.Authorization = `Bearer ${jwt({ role: "authenticated", email: e, sub: s })}`;
  }
  const r = await fetch(`http://127.0.0.1:${PORT}/${yol}`, { method: yontem, headers: bas, signal: sinyal,
    body: yontem === "GET" || yontem === "DELETE" ? undefined : JSON.stringify(govde) });
  const metin = await r.text(); let j = null; try { j = JSON.parse(metin); } catch (_) { /* düz metin */ }
  return { durum: r.status, kod: j && !Array.isArray(j) && j.code, ileti: (j && !Array.isArray(j) && j.message) || metin, j, metin };
}
const tek = async (sql, p) => (await c.query(sql, p)).rows;
const KARAR = "2026-12-19T12:00:00.000Z";
const uygula = (kim, id, ek = {}, sinyal) => istek(kim, "rpc/onay_karar_uygula", { p: { onay_id: id, istek_id: `ou:${id}`, karar_tarihi: KARAR, ...ek } }, "POST", {}, sinyal);
const UPSERT = { Prefer: "resolution=merge-duplicates,return=minimal" };
// İstemci 075 onayIste biçimi.
async function onayAc(id, tip, par, kim = "per") {
  const v = { id, kullaniciId: KID(kim), kullaniciAd: "SAHTE AD", modul: "muhasebe", islemTipi: "Sil", aciklama: `${id} açıklama`,
    uygulaTipi: tip, uygulaParametreleri: par, tarih: "2026-12-19T10:00:00.000Z", durum: "Bekliyor" };
  const r = await istek(kim, "onaylar", [{ id, tip: null, veri: v, durum: "Bekliyor", surum: 1 }], "POST", UPSERT);
  if (r.durum >= 300) throw new Error(`onay açılamadı ${id}: ${r.durum} ${kisa(r.ileti)}`);
  return r;
}
const TABLOLAR = ["kas_hareket", "car_hareket", "kas_hesap", "kas_cek", "stk_fis", "stk_hareket", "fis_cek_iz", "cop", "cop_niyet", "onaylar", "onay_uygulama"];
async function ozet() {
  const o = {};
  for (const t of TABLOLAR) o[t] = (await tek(`select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) m from public.${t} x`))[0].m;
  return o;
}
const ozetFark = (a, b) => TABLOLAR.filter((t) => a[t] !== b[t]);
const onayDurum = async (id) => (await tek("select o.durum, o.veri ->> 'kararTarihi' k, o.surum, u.durum ud, u.istek_id, u.hedef is not null hedef from onaylar o left join onay_uygulama u on u.onay_id = o.id where o.id = $1", [id]))[0];
const kasa = async (id) => (await tek("select id, iptal, veri from kas_hareket where id = $1", [id]))[0];
const cari = async (id) => (await tek("select id, iptal, tutar, tarih, aciklama, ek from car_hareket where id = $1", [id]))[0];
const copSay = async (id) => Number((await tek("select count(*) n from cop where id = $1", [`cop-onay-${id}`]))[0].n);
const niyetSay = async (id) => Number((await tek("select count(*) n from cop_niyet where id = $1", [`cop-onay-${id}`]))[0].n);

let sira = 9000;
async function hesap(id, tur = "kasa", pb = "TRY") {
  await c.query("insert into kas_hesap (id, tur, sira, veri, aktif) values ($1, $2, $3, $4, true)", [id, tur, ++sira, JSON.stringify({ ad: `H ${id}`, paraBirimi: pb })]);
}
async function hareket(id, hesapId, veri, fis = null) {
  await c.query("insert into kas_hareket (id, hesap_id, veri, fis_id) values ($1, $2, $3, $4)", [id, hesapId, JSON.stringify({ id, tarih: "2026-12-10", ...veri }), fis]);
}
async function cariH(id, tutar, ek = {}, fis = null, pb = "TRY") {
  await c.query("insert into car_hareket (id, cari_id, tarih, yon, tutar, para_birimi, aciklama, ek, fis_id) values ($1, 'cari-k1u', '2026-12-10', 'Tahsilat', $2, $3, $4, $5, $6)",
    [id, tutar, pb, `Tahsilat (${id})`, JSON.stringify(ek), fis]);
}
async function fis(id, ek = {}) {
  await c.query("insert into stk_fis (id, tur, aile, siparis_id, kasa_hesap_id, para_birimi, tutar) values ($1, $2, 'para', $3, $4, 'TRY', 100)",
    [id, ek.tur || "Tahsilat", ek.siparis || null, ek.hesap || null]);
}
async function cek(id, veri) { await c.query("insert into kas_cek (id, veri) values ($1, $2)", [id, JSON.stringify({ id, cekNo: id, tip: "Alınan", tutar: 50, paraBirimi: "TRY", durum: "Portföyde", ...veri })]); }

async function kur() {
  psql("postgres", ["-c", `drop database if exists ${DB}`]);
  psql("postgres", ["-c", `create database ${DB} template ${KAYNAK}`]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  psql("postgres", ["-c", `create role ${ROL} login noinherit; grant anon, authenticated to ${ROL}`]);
  psql(DB, ["-f", M("M18-onay-uygula")]);
  // K1U_EK: M18'in üstüne kurulacak ek paketler (virgülle; ör. M21-kasa-sil-tek-islem — onaylı hesap silme M21 kapısından geçmeli).
  for (const ek of String(process.env.K1U_EK || "").split(",").filter(Boolean)) psql(DB, ["-1", "-f", M(ek)]);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const yeni = Object.entries(KUL).filter(([, v]) => v[1]).map(([k, v]) => ({ id: KID(k), kullaniciAdi: v[2], ad: v[2], eposta: v[0], rol: "Personel", yetkiler: v[1] }));
  for (const u of yeni) await c.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [sub(u.eposta), u.eposta]);
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
    [JSON.stringify({ role: "authenticated", email: KUL.yon[0], sub: (await c.query("select id::text from auth.users where email = $1", [KUL.yon[0]])).rows[0].id }), JSON.stringify({ "x-atolye-surum": SURUM })]);
  await c.query("set local role authenticated");
  await c.query("update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(yeni)]);
  await c.query("commit");
  const ayar = path.join(process.env.TMPDIR || "/tmp", `k1u-${process.pid}.conf`);
  fs.writeFileSync(ayar, [`db-uri = "postgres://${ROL}@127.0.0.1:5432/${DB}"`, `db-schemas = "public"`, `db-anon-role = "anon"`,
    `jwt-secret = "${SIR}"`, `server-host = "127.0.0.1"`, `server-port = ${PORT}`, `db-pool = 4`].join("\n") + "\n");
  sunucu = spawn(BIN, [ayar], { stdio: ["ignore", "pipe", "pipe"] });
  let gunluk = ""; sunucu.stdout.on("data", (d) => { gunluk += d; }); sunucu.stderr.on("data", (d) => { gunluk += d; });
  for (let n = 0; n < 50; n++) {
    await bekle(200);
    try { const r = await fetch(`http://127.0.0.1:${PORT}/`); if (r.status < 500) { fs.unlinkSync(ayar); return; } } catch (_) { /* henüz açılmadı */ }
  }
  throw new Error(`PostgREST açılmadı: ${kisa(gunluk)}`);
}

let uygun = 0, bulgu = 0;
function sonuc(ad, kosul, ayrinti) { if (kosul) uygun++; else bulgu++; yaz(`${kosul ? "UYGUN" : "BULGU"} ${ad} — ${ayrinti}`); }
const hataKod = (r) => { const m = String(r.ileti || "").match(/^(M18\d\d)/); return m ? m[1] : String(r.kod || r.durum); };
// Olumsuz durum: beklenen kod + tam içerik özeti değişmedi + onay hâlâ Bekliyor.
async function olumsuz(ad, id, kod, once) {
  const r = await uygula("yon", id);
  const sonra = await ozet(); const f = ozetFark(once, sonra); const d = await onayDurum(id);
  sonuc(ad, r.durum >= 400 && hataKod(r) === kod && f.length === 0 && d.durum === "Bekliyor",
    `HTTP ${r.durum} ${hataKod(r)} · değişen tablo: ${f.join(",") || "yok"} · onay ${d.durum}/${d.ud} · «${kisa(r.ileti).slice(0, 120)}»`);
  return r;
}

(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  if (!fs.existsSync(BIN)) { console.error(`PostgREST ikili dosyası yok: ${BIN} (PGRST_BIN)`); process.exit(3); }
  yaz(`# M18 onay_karar_uygula — ${execFileSync(BIN, ["--version"]).toString().trim()} (gerçek PostgREST; JWT yerel HS256, GoTrue DEĞİL); taban ${KAYNAK} + M18`);
  await kur();
  // ---------- FİKSTÜR (bakım; tetikler kapalı — var olan / göç verisini temsil eder, ölçüm değil) ----------
  await c.query("set session_replication_role = replica");
  await hesap("h-k1"); await hesap("h-k2"); await hesap("h-b1", "banka"); await hesap("h-bos"); await hesap("h-bos2"); await hesap("h-dolu");
  await fis("F-DOLU", { hesap: "h-dolu" }); await hareket("kh-dolu", "h-dolu", { yon: "Giriş", tutar: 10 }, "F-DOLU");
  // Fişsiz (eski usul) satırlar
  await hareket("kh-e1", "h-k1", { yon: "Giriş", tutar: 100, muhasebeBagId: "bag-e1", cariId: "cari-k1u", aciklama: "e1" });
  await cariH("ch-e1", 3000, { muhasebeBagId: "bag-e1", hesapTutar: 100 });
  await hareket("kh-e9", "h-k1", { yon: "Giriş", tutar: 100, muhasebeBagId: "bag-e9", aciklama: "eski" });
  // Virman fişi (iki ayak tek fiş)
  await fis("F-V", { hesap: "h-k1", tur: "Virman" });
  await hareket("kh-v1", "h-k1", { yon: "Çıkış", tutar: 40, virmanMi: true, muhasebeBagId: "bag-v" }, "F-V");
  await hareket("kh-v2", "h-k2", { yon: "Giriş", tutar: 40, virmanMi: true, muhasebeBagId: "bag-v" }, "F-V");
  // Saf mali tahsilat fişi (kasa + cari satırı)
  await fis("F-T3", { hesap: "h-k1" }); await hareket("kh-t3", "h-k1", { yon: "Giriş", tutar: 70, fisNo: "F-T3" }, "F-T3"); await cariH("ch-t3", 70, {}, "F-T3");
  // Sipariş bağlı fiş
  await fis("F-T4", { hesap: "h-k1", siparis: "sip-yok" }); await hareket("kh-t4", "h-k1", { yon: "Giriş", tutar: 5 }, "F-T4");
  // Eski çek tahsiline bağlı (fiş çek izinde YOK) hareket
  await fis("F-T5", { hesap: "h-b1" }); await hareket("kh-t5", "h-b1", { yon: "Giriş", tutar: 50 }, "F-T5");
  await cek("cek-t5", { durum: "Tahsil Edildi", gecmis: [{ id: "g1", yeniDurum: "Tahsil Edildi", oncekiDurum: "Tahsilde", hesapHareketId: "kh-t5" }] });
  // Fiş çek iziyle tahsil (sunucu yolu): çek Tahsilde → Tahsil Edildi, iz onceki/sonraki
  await fis("F-T5B", { hesap: "h-b1" }); await hareket("kh-t5b", "h-b1", { yon: "Giriş", tutar: 60 }, "F-T5B");
  await cek("cek-t5b", { durum: "Tahsil Edildi", gecmis: [{ id: "g9", yeniDurum: "Tahsil Edildi", oncekiDurum: "Tahsilde", hesapHareketId: "kh-t5b" }] });
  await c.query(`insert into fis_cek_iz (fis_id, cek_id, onceki, sonraki) select 'F-T5B', id, jsonb_set(veri - 'gecmis', '{durum}', '"Tahsilde"'), veri from kas_cek where id = 'cek-t5b'`);
  // Değişecek / dönem
  await fis("F-T7", { hesap: "h-k1" }); await hareket("kh-t7", "h-k1", { yon: "Giriş", tutar: 7 }, "F-T7");
  await fis("F-T8", { hesap: "h-k1" }); await hareket("kh-t8", "h-k1", { yon: "Giriş", tutar: 8, tarih: "2026-11-01" }, "F-T8");
  await fis("F-T10", { hesap: "h-k1" }); await hareket("kh-t10", "h-k1", { yon: "Giriş", tutar: 9 }, "F-T10"); await cariH("ch-t10", 9, {}, "F-T10");
  // Çekler
  await cek("cek-t14", {});
  await cek("cek-t15", { gecmis: [{ id: "g2", yeniDurum: "Tahsilde", oncekiDurum: "Portföyde" }] });
  await cek("cek-t15b", { gecmis: [{ id: "g3", yeniDurum: "Tahsilde" }, { id: "g4", geriAlma: true, geriAlinanSatirId: "g3" }] });   // geri alınmış → silinebilir
  await fis("F-T16", { hesap: "h-k1" }); await cariH("ch-t16", 50, {}, "F-T16");
  await cek("cek-t16", { hareketId: "ch-t16" });
  await c.query("insert into fis_cek_iz (fis_id, cek_id, onceki, sonraki) select 'F-T16', id, null, veri from kas_cek where id = 'cek-t16'");
  await cariH("ch-t17", 50, {});
  await cek("cek-t17", { hareketId: "ch-t17" });
  await cek("cek-h2", {});
  // Kesinti / iki bağlantı / son adım hatası: her biri kendi saf mali fişi
  for (const k of ["kx1", "kx2", "kx3", "kx4", "kx5"]) {
    await fis(`F-${k}`, { hesap: "h-k2" }); await hareket(`kh-${k}`, "h-k2", { yon: "Giriş", tutar: 11 }, `F-${k}`); await cariH(`ch-${k}`, 11, {}, `F-${k}`);
  }
  await c.query("set session_replication_role = origin");

  // ---------- İSTEKLER (personel; görüntü INSERT tetiğinde) ----------
  const HS = (hesapId, hareketId, tur = "kasa") => ["muhasebeHareketSil", { tur, hesapId, hareketId }];
  const ist = {
    e1: HS("h-k1", "kh-e1"), v: HS("h-k1", "kh-v1"), t3: HS("h-k1", "kh-t3"), t4: HS("h-k1", "kh-t4"), t5: HS("h-b1", "kh-t5", "banka"),
    t5b: HS("h-b1", "kh-t5b", "banka"), t7: HS("h-k1", "kh-t7"), t8: HS("h-k1", "kh-t8"),
    t9: ["muhasebeHareketGuncelle", { tur: "kasa", hesapId: "h-k1", hareketId: "kh-e9", yeni: { tutar: 150, tarih: "2026-12-12", aciklama: "yeni" } }],
    t10: ["muhasebeHareketGuncelle", { tur: "kasa", hesapId: "h-k1", hareketId: "kh-t10", yeni: { tutar: 10, tarih: "", aciklama: "x" } }],
    t11: ["muhasebeHesapSil", { tur: "kasa", id: "h-bos" }], t12: ["muhasebeHesapSil", { tur: "kasa", id: "h-dolu" }], t13: ["muhasebeHesapSil", { tur: "kasa", id: "h-bos2" }],
    t14: ["muhasebeCekSil", { id: "cek-t14" }], t15: ["muhasebeCekSil", { id: "cek-t15" }], t15b: ["muhasebeCekSil", { id: "cek-t15b" }],
    t16: ["muhasebeCekSil", { id: "cek-t16" }], t17: ["muhasebeCekSil", { id: "cek-t17" }], h2: ["muhasebeCekSil", { id: "cek-h2" }],
    t18s: ["siparisSil", { siparisId: "sip-yok" }], t18u: ["uretimSil", { id: "ur-yok" }],
    kx1: HS("h-k2", "kh-kx1"), kx2: HS("h-k2", "kh-kx2"), kx3: HS("h-k2", "kh-kx3"), kx4a: HS("h-k2", "kh-kx4"), kx4b: HS("h-k2", "kh-kx4"), kx5: HS("h-k2", "kh-kx5"),
    eski1: ["muhasebeCekSil", { id: "cek-t14" }], eski2: HS("h-k1", "kh-t7"),
  };
  for (const [k, [tip, par]] of Object.entries(ist)) await onayAc(`on-${k}`, tip, par);
  const gor = await tek("select count(*) filter (where hedef is not null) v, count(*) filter (where hedef is null) y, string_agg(case when hedef is null then onay_id || ':' || goruntu_hatasi end, ',' order by onay_id) e from onay_uygulama");
  sonuc("G0 istek anında görüntü (sipariş / üretim hariç)", Number(gor[0].v) === Object.keys(ist).length - 2 && gor[0].e === "on-t18s:tur-desteklenmiyor,on-t18u:tur-desteklenmiyor",
    `görüntülü ${gor[0].v}, görüntüsüz ${gor[0].y} (${gor[0].e})`);
  const fisIptal = async (f) => (await tek("select iptal from stk_fis where id = $1", [f]))[0].iptal;

  // ---------- 1) HAREKET SİLME ----------
  await olumsuz("T1 fişsiz (eski usul) hareket — sunucu kuralı, ret", "on-e1", "M1820", await ozet());
  {
    const r = await uygula("yon", "on-t3"); const d = await onayDurum("on-t3");
    if (r.durum !== 200) yaz(`  ayrıntı: ${kisa(r.metin)}`);
    sonuc("T3 saf mali fiş → fiş iptali (kasa + cari satırı)", r.durum === 200 && r.j.durum === "uygulandi" && await fisIptal("F-T3") && (await kasa("kh-t3")).iptal && (await cari("ch-t3")).iptal
      && await copSay("on-t3") === 0 && d.durum === "Onaylandı" && d.k === KARAR && d.ud === "uygulandi" && d.istek_id === "ou:on-t3",
      `${r.durum} ${r.j && JSON.stringify(r.j.sonuc)} · onay ${d.durum}/${d.ud}/${d.istek_id} · çöp ${await copSay("on-t3")} (istemci fiş yolunda da çöp yok)`);
    const once = await ozet(); const r2 = await uygula("yon", "on-t3"); const f = ozetFark(once, await ozet());
    sonuc("T3b aynı onay ikinci kez (yeniden deneme)", r2.durum === 200 && r2.j.durum === "zaten" && f.length === 0 && JSON.stringify(r2.j.sonuc) === JSON.stringify(r.j.sonuc),
      `${r2.durum} ${r2.j && r2.j.durum} · değişen tablo: ${f.join(",") || "yok"} · sonuç aynı ${JSON.stringify(r2.j && r2.j.sonuc) === JSON.stringify(r.j.sonuc)}`);
  }
  {
    const r = await uygula("yon", "on-v");
    sonuc("T2 virman fişi → iki ayak birlikte", r.durum === 200 && (await kasa("kh-v1")).iptal && (await kasa("kh-v2")).iptal, `${r.durum} ${r.j && r.j.durum} · ayaklar iptal ${(await kasa("kh-v1")).iptal}/${(await kasa("kh-v2")).iptal}`);
  }
  await olumsuz("T4 sipariş bağlı fiş (ret)", "on-t4", "M1808", await ozet());
  await olumsuz("T5 eski çek tahsiline bağlı hareket (ret — çek geri alma yolu)", "on-t5", "M1810", await ozet());
  {
    const r = await uygula("yon", "on-t5b"); const k = (await tek("select iptal, veri ->> 'durum' d from kas_cek where id = 'cek-t5b'"))[0];
    sonuc("T5b fiş çek iziyle tahsil edilmiş çekin hareketi → fiş iptali, çek önceki durumuna", r.durum === 200 && await fisIptal("F-T5B") && !k.iptal && k.d === "Tahsilde",
      `${r.durum} ${r.j && JSON.stringify(r.j.sonuc)} · çek ${k.d} iptal ${k.iptal}`);
  }
  await c.query("set session_replication_role = replica"); await c.query("update stk_fis set iptal = true where id = 'F-T7'");
  await c.query("update kas_hareket set iptal = true where fis_id = 'F-T7'"); await c.query("set session_replication_role = origin");
  await olumsuz("T7 istekten sonra fiş başka yoldan iptal edildi (ret)", "on-t7", "M1806", await ozet());
  await c.query("update tanimlar set veri = jsonb_set(veri, '{firmaBilgileri}', '{\"donemKapanis\":\"2026-11-30\"}') where id = 'tekil'");
  await olumsuz("T8a dönem kapanışı istekten sonra girildi (görüntü farkı, ret)", "on-t8", "M1806", await ozet());
  await onayAc("on-t8b", "muhasebeHareketSil", { tur: "kasa", hesapId: "h-k1", hareketId: "kh-t8" });
  await olumsuz("T8b kapalı dönemde hareket (ret)", "on-t8b", "M1812", await ozet());
  await c.query("update tanimlar set veri = veri - 'firmaBilgileri' where id = 'tekil'");

  // ---------- 2) HAREKET DÜZELTME (sunucu kuralı: kasa satırı değişmez) ----------
  await olumsuz("T9 fişsiz satır düzeltme (ret)", "on-t9", "M1813", await ozet());
  await olumsuz("T10 fişli satır düzeltme (ret)", "on-t10", "M1813", await ozet());

  // ---------- 3) HESAP SİLME ----------
  {
    const r = await uygula("yon", "on-t11"); const a = (await tek("select aktif from kas_hesap where id = 'h-bos'"))[0];
    sonuc("T11 hareketsiz hesap → pasif + çöp", r.durum === 200 && a.aktif === false && await copSay("on-t11") === 1, `${r.durum} · aktif ${a.aktif} · çöp ${await copSay("on-t11")}`);
  }
  await olumsuz("T12 hareketli hesap (ret)", "on-t12", "M1815", await ozet());
  await c.query("set session_replication_role = replica"); await fis("F-T13", { hesap: "h-bos2" });
  await hareket("kh-t13", "h-bos2", { yon: "Giriş", tutar: 1 }, "F-T13"); await c.query("set session_replication_role = origin");
  await olumsuz("T13 istekten sonra hesaba hareket girdi (ret)", "on-t13", "M1806", await ozet());

  // ---------- 4) ÇEK SİLME ----------
  {
    const r = await uygula("yon", "on-t14"); const k = (await tek("select iptal from kas_cek where id = 'cek-t14'"))[0];
    sonuc("T14 portföydeki çek → iptal + çöp", r.durum === 200 && k.iptal && await copSay("on-t14") === 1, `${r.durum} · çek iptal ${k.iptal} · çöp ${await copSay("on-t14")}`);
  }
  await olumsuz("T15 geçmişi olan çek (ret)", "on-t15", "M1817", await ozet());
  {
    const r = await uygula("yon", "on-t15b"); const k = (await tek("select iptal from kas_cek where id = 'cek-t15b'"))[0];
    sonuc("T15b geri alınmış geçmişli çek silinir (istemci cekEtkinGecmis ile aynı)", r.durum === 200 && k.iptal, `${r.durum} · iptal ${k.iptal}`);
  }
  {
    const r = await uygula("yon", "on-t16"); const k = (await tek("select iptal from kas_cek where id = 'cek-t16'"))[0];
    sonuc("T16 fişli cari hareketine bağlı çek → fiş iptali (çek fiş iziyle)", r.durum === 200 && k.iptal && await fisIptal("F-T16") && (await cari("ch-t16")).iptal,
      `${r.durum} ${r.j && JSON.stringify(r.j.sonuc)} · çek iptal ${k.iptal}`);
  }
  await olumsuz("T17 fişsiz cari hareketine bağlı çek (ret)", "on-t17", "M1819", await ozet());

  // ---------- 5-6) SİPARİŞ / ÜRETİM SİLME ----------
  for (const k of ["t18s", "t18u"]) {
    const once = await ozet(); const r = await uygula("yon", `on-${k}`); const f = ozetFark(once, await ozet()); const d = await onayDurum(`on-${k}`);
    sonuc(`T18 ${k === "t18s" ? "sipariş" : "üretim"} silme onayı → inceleme`, r.durum === 200 && r.j.durum === "inceleme" && r.j.neden === "tur-desteklenmiyor" && f.length === 0 && d.durum === "Bekliyor",
      `${r.durum} ${r.j && r.j.durum}/${r.j && r.j.neden} · değişen tablo: ${f.join(",") || "yok"}`);
  }

  // ---------- ESKİ / GÖRÜNTÜSÜZ ----------
  {
    await c.query("update onay_uygulama set hedef = null, hedef_ozet = null, goruntu_hatasi = 'sınama: M18 öncesi istek' where onay_id = 'on-eski2'");
    const once = await ozet(); const r = await uygula("yon", "on-eski2"); const f = ozetFark(once, await ozet());
    sonuc("E1 görüntüsüz istek → inceleme (uygulanmaz)", r.durum === 200 && r.j.durum === "inceleme" && r.j.neden === "goruntu-yok" && f.length === 0, `${r.j && r.j.durum}/${r.j && r.j.neden} · değişen: ${f.join(",") || "yok"}`);
    await c.query("update onaylar set durum = 'Onaylandı', veri = veri || '{\"durum\":\"Onaylandı\",\"kararTarihi\":\"2026-12-18T00:00:00.000Z\"}' where id = 'on-eski1'");   // M18 öncesi karar (bakım)
    const once2 = await ozet(); const r2 = await uygula("yon", "on-eski1"); const f2 = ozetFark(once2, await ozet());
    sonuc("E2 M18 öncesi «Onaylandı» → inceleme, sessizce tamamlanmaz", r2.durum === 200 && r2.j.durum === "inceleme" && r2.j.neden === "eski-onay" && f2.length === 0,
      `${r2.j && r2.j.durum}/${r2.j && r2.j.neden} · değişen: ${f2.join(",") || "yok"}`);
  }

  // ---------- YETKİ / KAPI ----------
  {
    const once = await ozet();
    const p1 = await uygula("per", "on-kx5");
    const p2 = await istek("yon", "rpc/onay_karar_uygula", { p: { onay_id: "on-kx5", istek_id: String(Date.now()), karar_tarihi: KARAR } });
    const v5 = (await tek("select veri, surum from onaylar where id = 'on-kx5'"))[0];
    const p3 = await istek("yon", `onaylar?id=eq.on-kx5&surum=eq.${v5.surum}`, { durum: "Onaylandı", veri: { ...v5.veri, durum: "Onaylandı", kararTarihi: KARAR }, surum: v5.surum + 1 }, "PATCH", { Prefer: "return=minimal" });
    const p4 = await istek("per", "onay_uygulama", { onay_id: "on-x", tip: "muhasebeCekSil", durum: "uygulandi" }, "POST");
    const p5 = await istek("per", "onay_uygulama?onay_id=eq.on-kx5", { durum: "uygulandi" }, "PATCH");
    const p6 = await istek("per", "onay_uygulama?onay_id=eq.on-kx5", null, "DELETE");
    const p7 = await istek("yon", "onay_uygulama?onay_id=eq.on-kx5", { durum: "uygulandi" }, "PATCH");
    const f = ozetFark(once, await ozet());
    sonuc("Y1 yetki: personel uygulayamaz, saatle istek kimliği reddi, doğrudan «Onaylandı» PATCH reddi, onay_uygulama'ya istemci (Yönetici dahil) yazamaz",
      p1.durum === 403 && /M1801/.test(p1.ileti) && p2.durum === 400 && /M1802/.test(p2.ileti) && p3.durum === 403 && /M1809/.test(p3.ileti)
      && p4.durum >= 400 && p5.durum >= 400 && p6.durum >= 400 && p7.durum >= 400 && f.length === 0,
      `personel ${p1.durum} ${hataKod(p1)} · saat-kimliği ${p2.durum} ${hataKod(p2)} · PATCH ${p3.durum} «${kisa(p3.ileti).slice(0, 40)}» · INSERT ${p4.durum} · UPDATE ${p5.durum} · DELETE ${p6.durum} · Yönetici UPDATE ${p7.durum} · değişen: ${f.join(",") || "yok"}`);
    const g1 = await istek("per", "onay_uygulama?select=onay_id,durum,istek_id&onay_id=eq.on-t3", null, "GET");
    const g2 = await istek("per2", "onay_uygulama?select=onay_id,durum&onay_id=eq.on-t3", null, "GET");
    const g3 = await istek("per", "onay_uygulama?select=hedef&onay_id=eq.on-t3", null, "GET");
    const g4 = await istek(null, "onay_uygulama?select=onay_id", null, "GET");
    const g5 = await istek("yon", "onay_uygulama?select=onay_id,durum&onay_id=eq.on-t3", null, "GET");
    sonuc("Y2 okuma: isteyen ve Yönetici sonucu görür, başka personel görmez, görüntü sütunu kapalı, anonim kapalı",
      g1.durum === 200 && g1.j.length === 1 && g1.j[0].durum === "uygulandi" && g2.durum === 200 && g2.j.length === 0 && g3.durum >= 400 && g4.durum >= 400 && g5.durum === 200 && g5.j.length === 1,
      `isteyen ${g1.durum} ${JSON.stringify(g1.j)} · Yönetici ${g5.durum} ${g5.j && g5.j.length} · başka personel ${g2.durum} ${JSON.stringify(g2.j)} · hedef sütunu ${g3.durum} · anonim ${g4.durum}`);
    const v12 = (await tek("select veri, surum from onaylar where id = 'on-t12'"))[0];
    const red = await istek("yon", `onaylar?id=eq.on-t12&surum=eq.${v12.surum}`, { durum: "Reddedildi", veri: { ...v12.veri, durum: "Reddedildi", kararTarihi: KARAR }, surum: v12.surum + 1 }, "PATCH", { Prefer: "return=minimal" });
    const r2 = await uygula("yon", "on-t12");
    sonuc("Y3 ret eskisi gibi PATCH ile; reddedilmiş istek uygulanmaz", red.durum === 204 && hataKod(r2) === "M1805", `ret PATCH ${red.durum} · sonra uygula ${r2.durum} ${hataKod(r2)}`);
  }

  // ---------- SON ADIMDA HATA: hiçbir kısmi değişiklik kalmaz ----------
  await c.query(`create function public.k1u_son_adim_hata() returns trigger language plpgsql as $$ begin raise exception 'K1U: sınama — son adımda hata'; end $$`);
  await c.query("create trigger k1u_son_adim before update on public.onay_uygulama for each row when (new.durum = 'uygulandi') execute function public.k1u_son_adim_hata()");
  {
    const once = await ozet(); const r = await uygula("yon", "on-kx1"); const f = ozetFark(once, await ozet());
    const d = await onayDurum("on-kx1");
    sonuc("H1 fiş iptali (kasa + cari satırı) yazıldıktan sonra son adımda hata → hiçbiri kalmaz",
      r.durum >= 400 && f.length === 0 && !(await kasa("kh-kx1")).iptal && !(await cari("ch-kx1")).iptal && !(await fisIptal("F-kx1")) && d.durum === "Bekliyor" && d.ud === "bekliyor",
      `${r.durum} «${kisa(r.ileti).slice(0, 40)}» · değişen tablo: ${f.join(",") || "yok"} · onay ${d.durum}/${d.ud}`);
    const once2 = await ozet(); const r2 = await uygula("yon", "on-h2"); const f2 = ozetFark(once2, await ozet());
    sonuc("H2 çek iptali + çöp yazıldıktan sonra son adımda hata → çöp / niyet / çek / karar kalmaz",
      r2.durum >= 400 && f2.length === 0 && !(await tek("select iptal from kas_cek where id = 'cek-h2'"))[0].iptal && await copSay("on-h2") === 0 && await niyetSay("on-h2") === 0,
      `${r2.durum} · değişen tablo: ${f2.join(",") || "yok"} · çöp ${await copSay("on-h2")} niyet ${await niyetSay("on-h2")}`);
  }
  await c.query("drop trigger k1u_son_adim on public.onay_uygulama; drop function public.k1u_son_adim_hata()");
  {
    const r = await uygula("yon", "on-kx1"); const r2 = await uygula("yon", "on-h2");
    sonuc("H1b/H2b hata giderilince aynı onaylar bir kez uygulanır", r.durum === 200 && r.j.durum === "uygulandi" && await fisIptal("F-kx1") && r2.durum === 200 && await copSay("on-h2") === 1 && await niyetSay("on-h2") === 1,
      `${r.j && r.j.durum} / ${r2.j && r2.j.durum} · çöp ${await copSay("on-h2")}`);
  }

  // ---------- KESİNTİ: işlem ortasında bağlantı kopar ----------
  const tutucu = async (anahtar) => { const t = new Client({ host: "127.0.0.1", database: DB, user: "postgres" }); await t.connect();
    await t.query("select pg_advisory_lock(hashtextextended($1, 0))", [anahtar]); return t; };
  const birak = async (t, anahtar) => { await t.query("select pg_advisory_unlock(hashtextextended($1, 0))", [anahtar]); await t.end(); };
  {
    const t = await tutucu("kas_hesap:h-k2");
    const once = await ozet();
    const giden = uygula("yon", "on-kx2").catch((e) => ({ durum: 0, ileti: String(e) }));
    let pid = null;
    for (let n = 0; n < 40 && !pid; n++) {
      await bekle(100);
      const r = await tek("select pid from pg_stat_activity where datname = $1 and wait_event_type = 'Lock' and query ilike '%onay_karar_uygula%'", [DB]);
      if (r.length) pid = r[0].pid;
    }
    const onayKilidi = pid ? Number((await tek("select count(*) n from pg_locks where pid = $1 and locktype = 'advisory' and granted", [pid]))[0].n) : 0;
    if (pid) await tek("select pg_terminate_backend($1)", [pid]);
    const r = await giden; await birak(t, "kas_hesap:h-k2"); await bekle(300);
    const f = ozetFark(once, await ozet());
    sonuc("K1 kesinti (uygulama onay kilidini aldıktan sonra kasa kilidini beklerken bağlantı koparıldı) → hiçbir değişiklik yok",
      !!pid && onayKilidi >= 1 && r.durum !== 200 && f.length === 0 && !(await kasa("kh-kx2")).iptal && (await onayDurum("on-kx2")).durum === "Bekliyor",
      `arka uç ${pid ? "bulundu" : "YOK"} (tuttuğu danışma kilidi ${onayKilidi}) · yanıt ${r.durum} «${kisa(r.ileti).slice(0, 50)}» · değişen: ${f.join(",") || "yok"}`);
    const r2 = await uygula("yon", "on-kx2");
    sonuc("K1b kesintiden sonra yeniden deneme bir kez uygular", r2.durum === 200 && r2.j.durum === "uygulandi" && await fisIptal("F-kx2"), `${r2.durum} ${r2.j && r2.j.durum}`);
  }
  // ---------- YANIT KAYBI ----------
  {
    const t = await tutucu("kas_hesap:h-k2");
    const ac = new AbortController();
    const giden = uygula("yon", "on-kx3", {}, ac.signal).catch((e) => ({ durum: 0, ileti: String(e.name || e) }));
    await bekle(500); ac.abort(); const r = await giden; await birak(t, "kas_hesap:h-k2");
    let d; for (let n = 0; n < 30; n++) { await bekle(100); d = await onayDurum("on-kx3"); if (d.ud === "uygulandi") break; }
    const ilk = d.ud; const once = await ozet();
    const r2 = await uygula("yon", "on-kx3"); const f = ozetFark(once, await ozet());
    const iptalSay = Number((await tek("select count(*) n from kas_hareket where fis_id = 'F-kx3' and iptal"))[0].n);
    sonuc("YK1 yanıt kaybı: istemci yanıtı almadı; ikinci çağrı mükerrer işlem yapmaz",
      r.durum === 0 && iptalSay === 1 && ((ilk === "uygulandi" && r2.j && r2.j.durum === "zaten" && f.length === 0) || (ilk !== "uygulandi" && r2.j && r2.j.durum === "uygulandi")),
      `ilk çağrı istemcide ${r.ileti} · sunucuda ilk çağrı ${ilk === "uygulandi" ? "TAMAMLANDI (yanıt kayboldu)" : "tamamlanmadı"} · ikinci çağrı ${r2.j && r2.j.durum} (değişen: ${f.join(",") || "yok"}) · iptal kasa satırı ${iptalSay}`);
  }
  // ---------- İKİ BAĞLANTI ----------
  {
    const t = await tutucu("onay_uygula:on-kx5");
    const a = uygula("yon", "on-kx5"); const b = uygula("yon", "on-kx5");
    await bekle(600); await birak(t, "onay_uygula:on-kx5");
    const [ra, rb] = await Promise.all([a, b]);
    const ds = [ra.j && ra.j.durum, rb.j && rb.j.durum].sort().join("+");
    const kas = Number((await tek("select count(*) n from kas_hareket where fis_id = 'F-kx5' and iptal"))[0].n);
    const car = Number((await tek("select count(*) n from car_hareket where fis_id = 'F-kx5' and iptal"))[0].n);
    sonuc("İ1 aynı onay iki bağlantıdan eşzamanlı → bir uygulama + bir «zaten»", ds === "uygulandi+zaten" && kas === 1 && car === 1,
      `${ra.durum}/${rb.durum} ${ds} · iptal kasa ${kas} cari ${car}`);
    const t2 = await tutucu("kas_hesap:h-k2");
    const x = uygula("yon", "on-kx4a"); const y = uygula("yon", "on-kx4b");
    await bekle(600); await birak(t2, "kas_hesap:h-k2");
    const [rx, ry] = await Promise.all([x, y]);
    const tamam = [rx, ry].filter((r) => r.durum === 200 && r.j.durum === "uygulandi").length;
    const ret = [rx, ry].filter((r) => r.durum >= 400 && ["M1806", "M1807"].includes(hataKod(r))).length;
    const kas4 = Number((await tek("select count(*) n from kas_hareket where fis_id = 'F-kx4' and iptal"))[0].n);
    sonuc("İ2 aynı hareketi silen iki ayrı onay eşzamanlı → biri uygulanır, öteki «kayıt değişti» reddi", tamam === 1 && ret === 1 && kas4 === 1,
      `a ${rx.durum} ${rx.j && rx.j.durum || hataKod(rx)} · b ${ry.durum} ${ry.j && ry.j.durum || hataKod(ry)} · iptal kasa satırı ${kas4}`);
  }

  yaz(`# ${uygun} UYGUN · ${bulgu} BULGU`);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  await c.end(); sunucu.kill();
  psql("postgres", ["-c", `drop database if exists ${DB}`]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  process.exit(bulgu ? 1 : 0);
})().catch(async (e) => {
  console.error("HATA", e && e.stack || e);
  try { if (sunucu) sunucu.kill(); } catch (_) { /* */ }
  try { await c.end(); } catch (_) { /* */ }
  process.exit(2);
});
