#!/usr/bin/env node
// K-1 AÇIK OKUMA SINIFLAMASI — modül izni olmayan kullanıcının cari / sipariş / mali veriye hangi yoldan neyi okuyabildiği (19 Aralık 2026).
// Kullanıcı: "planlamanın müşteri seçimi için gereken asgari kimlik/ad ile tam cari kartı ve mali veri erişimini ayır. Meşru seçim listesini
// körlemesine kapatma; genel tablo erişimini güvenli sayma." Bu betik YALNIZ ÖLÇER; hiçbir izni değiştirmez.
// Taban: K1_KAYNAK (öntanımlı k26_k1) kopyası k1o_okuma (+ M12). Fikstür Yönetici oturumuyla: dolu cari kartı (telefon, vergi no, adres,
// e-fatura / iletişim ek alanları), tahsilat fişi (kasa K1), Satış siparişi. Okuyan: pilot dar kullanıcıları (planlama, depo, fiyatsiz) +
// cari görüntüleyip hiçbir fiyat kutusu olmayan bir kullanıcı (carigor0). Oturum: rol taklidi (gerçek tarayıcı–JWT–PostgREST yolu DEĞİL;
// PostgREST tablo okuması = authenticated rolüyle düz SELECT, RLS + sütun hakları aynı).
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const KOK = path.resolve(__dirname, "../..");
const M12 = path.join(KOK, "stok-v2/model2/M12-mali-fis-yetkisi.sql");
const YUK = require("../model2/eski-yol-yuk.json");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/k1-okuma.txt");
const KAYNAK = process.env.K1_KAYNAK || "k26_k1";
const DB = "k1o_okuma";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, args) => execFileSync("psql", [...PG, "-d", db, ...args], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
const satirlar = []; const yaz = (s) => { satirlar.push(s); console.log(s); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 140);
// İzlenen değerler: yanıtta geçiyorsa o veri sızıyor demektir (biçimden bağımsız arama).
const IZ = { telefon: "0555 111 22 33", vergiNo: "1234567890", adres: "K1O Sokak 7", tckn: "11122233344", eposta: "k1o-musteri@ornek.invalid",
  vergiDairesi: "K1O Vergi Dairesi", tahsilatTutari: "4321.98", siparisAciklama: "K1O gizli not" };
const KUL = {
  yon: ["yonetici@atolye.local"],
  planlama: ["planlama@atolye.local"],   // pilot: uretim g, siparis g
  depo: ["depo@atolye.local"],           // pilot: stok g + k
  fiyatsiz: ["fiyatsiz@atolye.local"],   // pilot: cari g + k, görme kutuları kapalı
  carigor0: ["k1o-carigor0@atolye.local", { cari: { goruntuleme: true } }],
};
let c;
async function oturum(e, sql, p = []) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
      [JSON.stringify({ role: "authenticated", email: e, sub: sub(e) }), JSON.stringify({ "x-atolye-surum": "1.744.959" })]);
    await c.query("set local role authenticated");
    const r = await c.query(sql, p);
    await c.query("commit");
    return { ok: true, rows: r.rows };
  } catch (e2) { await c.query("rollback"); return { ok: false, kod: e2.code, ileti: e2.message }; }
}
const OKUMALAR = [
  ["T1 cariler tablosu: id, unvan, kod, tip (seçim için asgari)", "select id, unvan, kod, tip from cariler where id = 'c-k1o'"],
  ["T2 cariler tablosu: tam satır (select *)", "select * from cariler where id = 'c-k1o'"],
  ["T3 cariler tablosu: tüm cariler sayısı", "select count(*) n from cariler"],
  ["T4 car_hareket (yeni model cari satırı) tutar", "select tutar from car_hareket where cari_id = 'c-k1o'"],
  ["T5 car_hareket satır sayısı (tutarsız)", "select count(*) n from car_hareket where cari_id = 'c-k1o'"],
  ["T6 kas_hareket (kasa satırı)", "select veri from kas_hareket"],
  ["T7 stk_fis başlığı (tutar)", "select tur, tutar from stk_fis where cari_id = 'c-k1o'"],
  ["T8 cari_hareketleri (eski görünüm / tablo)", "select * from cari_hareketleri where cari_id = 'c-k1o'"],
  ["T9 muhasebe görünümü", "select * from muhasebe"],
  ["T10 fis_listesi görünümü", "select * from fis_listesi"],
  ["T11 fis_defteri görünümü", "select * from fis_defteri"],
  ["F1 cari_bakiye_oku", "select public.cari_bakiye_oku(array['c-k1o'])::text r"],
  ["F2 cari_hareketleri_oku", "select public.cari_hareketleri_oku(array['c-k1o'], 100, 0)::text r"],
  ["F3 fis_listesi_oku", "select public.fis_listesi_oku(100, 0)::text r"],
  ["F4 muhasebe_oku", "select public.muhasebe_oku()::text r"],
  ["S1 siparisler tablosu (tam satır)", "select * from siparisler where id = 's-k1o'"],
  ["S2 siparisler_okuma görünümü", "select * from siparisler_okuma where id = 's-k1o'"],
];
function sinifla(r) {
  if (!r.ok) return { durum: `RET ${r.kod}`, sizan: [], satir: 0 };
  const metin = JSON.stringify(r.rows);
  const sizan = Object.entries(IZ).filter(([, v]) => metin.includes(v) || metin.includes(v.replace(".", ","))).map(([k]) => k);
  // Tutar biçimi: 4321.98 sayı olarak da gelebilir.
  if (!sizan.includes("tahsilatTutari") && /4321\.98/.test(metin)) sizan.push("tahsilatTutari");
  const unvan = metin.includes("K1O Musteri");
  // Ham yanıt (kısaltılmış; yalnız fikstür değerleri — kişisel veri yok): maskeli alanı ve satır varlığını gözle doğrulamak için.
  return { durum: `OKUDU ${r.rows.length} satır`, sizan, unvan, satir: r.rows.length, n: r.rows[0] && r.rows[0].n, ham: metin.replace(/\s+/g, " ").slice(0, 600) };
}
(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  psql("postgres", ["-c", `drop database if exists ${DB}`]);
  psql("postgres", ["-c", `create database ${DB} template ${KAYNAK}`]);
  psql(DB, ["-f", M12]);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const yeni = Object.entries(KUL).filter(([, v]) => v[1]).map(([k, v]) => ({ id: `u-k1o-${k}`, kullaniciAdi: `k1o-${k}`, eposta: v[0], rol: "Personel", yetkiler: v[1] }));
  for (const u of yeni) await c.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [sub(u.eposta), u.eposta]);
  const f = [];
  f.push(await oturum(KUL.yon[0], "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil' returning 'ok'", [JSON.stringify(yeni)]));
  f.push(await oturum(KUL.yon[0], "select korumali_yaz('cariler', $1::jsonb)::text", [JSON.stringify([{ alanlar: { id: "c-k1o", unvan: "K1O Musteri", tip: "Müşteri",
    telefon: IZ.telefon, vergi_no: IZ.vergiNo, adres: IZ.adres }, ek_yama: { tckn: IZ.tckn, eposta: IZ.eposta, vergiDairesi: IZ.vergiDairesi, whatsapp: IZ.telefon, il: "K1O İl" } }])]));
  f.push(await oturum(KUL.yon[0], "select kas_yaz($1::jsonb)::text", [JSON.stringify({ hesaplar: [{ id: "K1", tur: "kasa", veri: { id: "K1", ad: "Kasa", paraBirimi: "TRY" } }] })]));
  // Tahsilat (078 paraFisiYuku biçimi) — Yönetici.
  const y = JSON.parse(JSON.stringify(YUK.odeme)); const i = `k1o-th-${process.pid}`; y.istek = i;
  Object.assign(y.fis, { tur: "Tahsilat", onek: "TH", cariId: "c-k1o", tutar: 4321.98, tarih: "2026-12-19", aciklama: "K1O tahsilat", kullanici: "x", siparisId: null });
  Object.assign(y.cari.satirlar[0], { id: `hrk-${i}`, cari_id: "c-k1o", tarih: "2026-12-19", zaman: "2026-12-19T10:00:00.000Z", yon: "Alacak", tutar: 4321.98, aciklama: "K1O tahsilat", siparis_no: null });
  Object.assign(y.cari.satirlar[0].ek, { islemTipi: "Tahsilat", muhasebeBagId: `mhbag-${i}`, kullanici: "x", hesapTutar: 4321.98, siparisId: null });
  y.kasa.hareketler[0].id = `mhrk-${i}`;
  Object.assign(y.kasa.hareketler[0].veri, { id: `mhrk-${i}`, tarih: "2026-12-19", yon: "Giriş", tutar: 4321.98, cariId: "c-k1o", muhasebeBagId: `mhbag-${i}`, aciklama: "K1O tahsilat" });
  f.push(await oturum(KUL.yon[0], "select fis_kes($1::jsonb)::text", [JSON.stringify(y)]));
  await c.query("insert into siparisler (id, tip, cari_id, durum, aciklama) values ('s-k1o', 'Satış', 'c-k1o', 'Bekliyor', $1)", [IZ.siparisAciklama]).catch(async () =>
    c.query("insert into siparisler (id, tip, cari_id, durum) values ('s-k1o', 'Satış', 'c-k1o', 'Bekliyor')"));
  yaz(`# K-1 açık okuma sınıflaması — taban ${KAYNAK} kopyası ${DB} (+M12); oturum rol taklidi (gerçek tarayıcı–JWT–PostgREST sınaması DEĞİL)`);
  yaz(`# fikstür: ${f.map((r) => (r.ok ? "ok" : `${r.kod} ${kisa(r.ileti)}`)).join(" · ")}`);
  yaz(`# izlenen değerler: ${Object.keys(IZ).join(", ")} (yanıtta geçiyorsa o alan okunuyor)`);
  for (const [k, v] of Object.entries(KUL)) {
    yaz(`── ${k} ${v[1] ? JSON.stringify(v[1]) : "(pilot kaydı)"}`);
    for (const [ad, sql] of OKUMALAR) {
      const s = sinifla(await oturum(v[0], sql));
      const ek = s.n !== undefined ? ` (n=${s.n})` : "";
      yaz(`  ${ad}: ${s.durum}${ek}${s.unvan ? " · unvan görünür" : ""}${s.sizan.length ? " · AÇIK: " + s.sizan.join(", ") : ""}`);
      if (k === "planlama" && /^(F|S1)/.test(ad) && s.ham) yaz(`      ham: ${s.ham}`);
    }
  }
  await c.end();
  psql("postgres", ["-c", `drop database if exists ${DB}`]);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
})().catch((e) => { console.error(e); process.exit(2); });
