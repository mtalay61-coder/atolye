#!/usr/bin/env node
// M12 HEDEFLİ SINAMA — elle kesilen mali fişte türe özel işlem yetkisi + tutar görme koşulu (19 Aralık 2026; pilot K-1 yerel bulgusu B1d).
// Kullanıcı: "Cari kartı ekleme yetkisi tek başına alış fişi, tahsilat veya ödeme yazdırmasın … doğru yetkili kullanıcıda ürünsüz fiş, tahsilat ve
// ödeme çalışsın. Yetkisiz denemede cari, kasa ve fiş tabloları değişmesin. Geçerli kasa hesabıyla ölç."
// Taban: K1_KAYNAK (öntanımlı k26_k1: 959 + P-5a + pilot dar kullanıcıları) iki kopyası — ÖNCE (M12 yok) ve SONRA (M12 kurulu). Aynı matris
// iki tabanda; ÖNCE sütunu bugünkü davranışı, SONRA sütunu M12'yi gösterir. Yalnız SONRA beklenene bağlanır (ÖNCE bilgi).
// Oturum: yönetim bağlantısından JWT iddiası / rol taklidi (dar-yetki.js deseni) — gerçek tarayıcı–JWT–PostgREST sınamasının yerine geçmez.
// Yük: 078 paraFisiYuku biçimi (test/model2/eski-yol-yuk.json odeme şablonu); kasa hesabı K1 Yönetici oturumuyla kas_yaz'dan açılır.
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const KOK = path.resolve(__dirname, "../..");
const M12 = path.join(KOK, "stok-v2/model2/M12-mali-fis-yetkisi.sql");
const YUK = require("../model2/eski-yol-yuk.json");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/k1-mali-fis.txt");
const KAYNAK = process.env.K1_KAYNAK || "k26_k1";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, args) => execFileSync("psql", [...PG, "-d", db, ...args], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = "1.744.959";
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
const satirlar = []; const yaz = (s) => { satirlar.push(s); console.log(s); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 150);
const g = { goruntuleme: true, kaydetme: true };
const KUL = {
  yon: ["yonetici@atolye.local"],
  fiyatsiz: ["fiyatsiz@atolye.local"],   // pilottaki: yalnız cari görüntüleme + kaydetme, görme kutuları kapalı
  carigor: ["k1m-carigor@atolye.local", { cari: g, fiyat: { cariGor: true, alisGor: true, satisGor: true } }],
  muh: ["k1m-muh@atolye.local", { muhasebe: g, fiyat: { cariGor: true, alisGor: true, satisGor: true } }],
  fis: ["k1m-fis@atolye.local", { fisler: g, fiyat: { cariGor: true, alisGor: true, satisGor: true } }],
  muhkor: ["k1m-muhkor@atolye.local", { muhasebe: g }],
  muhalis: ["k1m-muhalis@atolye.local", { muhasebe: g, fiyat: { cariGor: true, alisGor: true } }],
  sip: ["k1m-sip@atolye.local", { siparis: g, fiyat: { cariGor: true, satisGor: true } }],
  depo: ["depo@atolye.local"],           // pilottaki: stok görüntüleme + kaydetme
};
let c, no = 0;
async function oturum(e, sql, p = []) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: e, sub: sub(e) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    const r = await c.query(sql, p);
    await c.query("commit");
    return { ok: true, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e2) { await c.query("rollback"); return { ok: false, kod: e2.code, ileti: e2.message }; }
}
const sayim = async () => (await c.query(`select (select count(*) from stk_fis) f, (select count(*) from car_hareket) ch, (select count(*) from kas_hareket) kh,
  (select count(*) from stk_hareket) sh, (select coalesce(sum(case when veri ->> 'yon' = 'Giriş' then (veri ->> 'tutar')::numeric else -(veri ->> 'tutar')::numeric end), 0) from kas_hareket where hesap_id = 'K1' and not iptal) kasa,
  (select md5(coalesce(string_agg(id || ':' || coalesce(surum::text, ''), ',' order by id), '')) from cariler) cariler`)).rows[0];
// Para fişi yükü (078 paraFisiYuku): kasa ayağı isteğe bağlı (Ürünsüz kayıt kasasız), sipariş bağı isteğe bağlı.
function paraFis(tur, onek, cariId, yon, tutar, kasaYon, siparisId) {
  const y = JSON.parse(JSON.stringify(YUK.odeme));
  const i = `k1m-${onek}-${process.pid}-${++no}`;
  y.istek = i;
  Object.assign(y.fis, { tur, onek, cariId, tutar, tarih: "2026-12-19", aciklama: `K1M ${tur}`, kullanici: "x", siparisId: siparisId || null });
  if (!kasaYon) { delete y.fis.kasaHesapId; delete y.kasa; }
  const s = y.cari.satirlar[0];
  Object.assign(s, { id: `hrk-${i}`, cari_id: cariId, tarih: "2026-12-19", zaman: "2026-12-19T10:00:00.000Z", yon, tutar, aciklama: `K1M ${tur}`, siparis_no: null });
  Object.assign(s.ek, { islemTipi: tur, muhasebeBagId: `mhbag-${i}`, kullanici: "x", hesapTutar: tutar, siparisId: siparisId || null });
  if (kasaYon) {
    const k = y.kasa.hareketler[0];
    k.id = `mhrk-${i}`;
    Object.assign(k.veri, { id: k.id, tarih: "2026-12-19", yon: kasaYon, tutar, cariId, muhasebeBagId: `mhbag-${i}`, aciklama: `K1M ${tur}` });
  }
  return y;
}
// Kasa-yalnız gider fişi (205 muhasebe Gider biçimi: cari satırı yok).
function giderFis(tutar) {
  const y = paraFis("Gider", "GD", "c-k1m-ted", "Borç", tutar, "Çıkış");
  delete y.fis.cariId; delete y.cari; y.kasa.hareketler[0].veri.cariId = null;
  return y;
}
const DENEMELER = [
  ["Ürünsüz Alış (kasasız)", () => paraFis("Alış", "AF", "c-k1m-ted", "Alacak", 55.55)],
  ["Ürünsüz Satış (kasasız)", () => paraFis("Satış", "SF", "c-k1m-mus", "Borç", 44.44)],
  ["Tahsilat (kasa K1)", () => paraFis("Tahsilat", "TH", "c-k1m-mus", "Alacak", 66.66, "Giriş")],
  ["Ödeme (kasa K1)", () => paraFis("Ödeme", "ÖD", "c-k1m-ted", "Borç", 33.33, "Çıkış")],
  ["Gider (yalnız kasa K1)", () => giderFis(11.11)],
  ["Ürünsüz Satış + geçerli Satış siparişi kimliği (para fişi — muafiyet YOK)", () => paraFis("Satış", "SF", "c-k1m-mus", "Borç", 22.22, null, "s-k1m-satis")],
];
// Beklenen (SONRA, M12): K = kabul, R = ret 42501. Sütunlar DENEMELER sırasıyla.
const BEKLENEN = {
  yon:      "KKKKKK",
  fiyatsiz: "RRRRRR",   // cari kaydetme tek başına hiçbir mali fişe yetmez (kullanıcı, 19 Aralık)
  carigor:  "RRRRRR",
  muh:      "KKKKKK",
  fis:      "KKKKKK",
  muhkor:   "RRRRRR",
  muhalis:  "KRKKKR",
  sip:      "RKRRRK",
  depo:     "RRRRRR",
};
// 6. sütun: ürünsüz (para) Satış fişi başlığında geçerli Satış siparişi kimliği. ÖNCE 186 bunu sevk sayıp muaf tutuyordu (ölçülen açık);
// M12'de muafiyet yalnız stoklu fişte — beklenen = siparişsiz Satış ile aynı (sütun 2). Stoklu sevkin muafiyeti claude-b2-yetki-sunucu.js'te.

async function kur(db, m12) {
  psql("postgres", ["-c", `drop database if exists ${db}`]);
  psql("postgres", ["-c", `create database ${db} template ${KAYNAK}`]);
  if (m12) psql(db, ["-f", M12]);
  c = new Client({ host: "127.0.0.1", database: db, user: "postgres" });
  await c.connect();
  // Fikstür: dar sınama kullanıcıları (Yönetici oturumuyla, uygulamanın yazma yolu), auth taklidi, iki cari, kasa hesabı, Satış siparişi.
  const yeni = Object.entries(KUL).filter(([, v]) => v[1]).map(([k, v]) => ({ id: `u-k1m-${k}`, kullaniciAdi: `k1m-${k}`, eposta: v[0], rol: "Personel", yetkiler: v[1] }));
  for (const u of yeni) await c.query("insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now()) on conflict do nothing", [sub(u.eposta), u.eposta]).catch(async () => {
    await c.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [sub(u.eposta), u.eposta]); });
  // Pilot kullanıcılarının auth kimliği sub() ile aynı olmayabilir: oturum e-postayla eşleşir (gorebilir / yetki_var_mi e-postaya bakar).
  const r0 = await oturum(KUL.yon[0], "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil' returning 'ok'", [JSON.stringify(yeni)]);
  const r1 = await oturum(KUL.yon[0], "select korumali_yaz('cariler', $1::jsonb)::text", [JSON.stringify([{ alanlar: { id: "c-k1m-mus", unvan: "K1M Musteri", tip: "Müşteri" } }, { alanlar: { id: "c-k1m-ted", unvan: "K1M Tedarikci", tip: "Tedarikçi" } }])]);
  const r2 = await oturum(KUL.yon[0], "select kas_yaz($1::jsonb)::text", [JSON.stringify({ hesaplar: [{ id: "K1", tur: "kasa", veri: { id: "K1", ad: "Kasa", paraBirimi: "TRY" } }] })]);
  await c.query("insert into siparisler (id, tip, cari_id, durum) values ('s-k1m-satis', 'Satış', 'c-k1m-mus', 'Bekliyor')");
  return [r0, r1, r2].map((r) => (r.ok ? "ok" : `${r.kod} ${kisa(r.ileti)}`)).join(" · ");
}

async function matris(etiket) {
  const sonuc = {};
  for (const [k, v] of Object.entries(KUL)) {
    sonuc[k] = [];
    for (const [ad, yukF] of DENEMELER) {
      const once = await sayim();
      const r = await oturum(v[0], "select fis_kes($1::jsonb)::text", [JSON.stringify(yukF())]);
      const sonra = await sayim();
      const degisti = JSON.stringify(once) !== JSON.stringify(sonra);
      sonuc[k].push({ ad, ok: r.ok, kod: r.kod, ileti: r.ileti, degisti, once, sonra });
    }
  }
  return sonuc;
}

(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  yaz(`# M12 mali fiş yetkisi hedefli sınama — taban ${KAYNAK} kopyaları; oturum rol taklidi (gerçek tarayıcı yolu DEĞİL)`);
  yaz(`# denemeler: ${DENEMELER.map((d, i) => `${i + 1}=${d[0]}`).join(" · ")}`);
  yaz(`# ÖNCE fikstür: ${await kur("k1m_once", false)}`);
  const once = await matris("ÖNCE"); await c.end();
  yaz(`# SONRA fikstür: ${await kur("k1m_sonra", true)}`);
  const sonra = await matris("SONRA");
  let uygun = 0, fark = 0;
  for (const k of Object.keys(KUL)) {
    const yetki = KUL[k][1] ? JSON.stringify(KUL[k][1]) : "(pilot kaydı)";
    yaz(`── ${k} ${yetki}`);
    sonra[k].forEach((s, i) => {
      const bek = BEKLENEN[k][i];
      const gor = s.ok ? "K" : "R";
      // Ret: kod 42501 VE hiçbir tablo değişmedi. Kabul: tablolar değişti.
      const tutarli = s.ok ? s.degisti : (s.kod === "42501" && !s.degisti);
      const iyi = gor === bek && tutarli;
      iyi ? uygun++ : fark++;
      const o = once[k][i];
      yaz(`  ${i + 1} ${s.ad}: ÖNCE ${o.ok ? "KABUL" : "RET " + o.kod} · SONRA ${s.ok ? "KABUL" : "RET " + s.kod} (tablolar ${s.degisti ? "değişti" : "AYNI"}) · beklenen ${bek === "K" ? "KABUL" : "RET 42501 + tablolar aynı"} · ${iyi ? "UYGUN" : "FARKLI"}${s.ok ? "" : " · " + kisa(s.ileti)}`);
    });
  }
  // Kasa bakiyesi: yetkisiz denemelerden sonra yalnız kabul edilenlerin toplamı (tutarlı mı) — son sayım.
  const son = await sayim();
  yaz(`# SONRA son durum: fiş ${son.f} · cari hareket ${son.ch} · kasa hareket ${son.kh} · K1 bakiye ${son.kasa}`);
  yaz(`K1 MALİ FİŞ (M12): ${uygun}/${uygun + fark} uygun${fark ? " — FARK VAR" : " — TEMİZ"}`);
  await c.end();
  psql("postgres", ["-c", "drop database if exists k1m_once"]); psql("postgres", ["-c", "drop database if exists k1m_sonra"]);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  process.exit(fark ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
