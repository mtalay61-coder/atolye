// K-6b PİLOT İKİ KASA ONARIMI — YEREL SINAMA (21 Aralık 2026). YALNIZ YEREL; pilota bağlanmaz.
// Sınanan dosya: wplan `stok-v2/pilot-pebqvacukggzgbdpnpab/k6b-iki-kasa-onarim-DENE.sql` (yol K6B_DOSYA ile verilir).
// Pilot durumu uygulamanın kendi sunucu yollarıyla yeniden üretilir (p9k5 kopyası: temiz kurulum + M12–M20; M21 YOK — pilotta da yok):
//   KASA USD: kas_yaz {hesapSil} (pasif, iz) → sonra cop_yaz → CP003 (sıralı yarış; niyet 0, çöp 0).
//   Kasa TL : C1 cop_yaz (işlem açık, niyet bekliyor) ‖ C2 kas_yaz {hesapSil} commit → C1 commit (eşzamanlı yarış; niyet yetim, çöp 0).
// Dosyadaki pilot işlem izi NUMARALARI (islem_no 3016 / 3032) yerelde oluşan izlerin islem_no değeriyle değiştirilir; başka değişiklik yok.
// (21 Aralık düzeltmesi: ilk sürüm burada id kullanıyordu; dosya da id arıyordu → yerelde id ile islem_no karıştırılması görünmedi,
// pilotta iz bulunamadı. islem_no = txid_current(), yerelde id'den çok farklı olduğundan karışıklık artık B0'da yakalanır.)
// Ölçülenler:
//   B1 DENE rc=0; sonraki durum doğrulandı; ROLLBACK sonrası veritabanı özeti ÖNCEKİYLE AYNI.
//   B2 UYGULA eşdeğeri (son satır COMMIT): iki kasa pasif + değişmedi, çöp 1 + 1, bekleyen niyet 0; kas_hesap / kas_hareket özeti aynı.
//   B3 onarım sonrası tarayıcının bekleyen cop_yaz'ı (aynı kimlik + aynı içerik) → `zaten`, ikinci çöp yok.
//   B4 onarım sonrası M21 kurulur: kasa_hesap_sil iki kasada `zaten` (KH005 değil), hiçbir şey değişmez.
//   B5 onarım sonrası DENE yeniden → DUR (rc≠0), hiçbir şey değişmez.
//   B6 onarımdan ÖNCE bekleyen cop_yaz yeniden gönderilirse → CP003, niyet silinir; DENE → DUR (Kasa TL koşulu), hiçbir şey değişmez.
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");
const { Client } = require("pg");
const KAYNAK = process.env.K6B_KAYNAK || "p9k5";
const DOSYA = process.env.K6B_DOSYA;
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/k6b-onarim-dene.txt");
const YON = { sub: "bbe28d09-86cb-4ef1-9f91-e4eb753e9a47", email: "yonetici@atolye.local" };
const TL = "kasa-mxwchq1p-yfv4", USD = "kasa-mxwchwbj-col9", NTL = "cop-mxwcjrbt-jrk0", NUSD = "cop-mxwci7hf-6vmu";
const satir = []; let uygun = 0, bulgu = 0;
const yaz = (s) => { satir.push(s); console.log(s); };
const olc = (ad, beklenen, gorulen, ok) => { ok ? uygun++ : bulgu++; yaz(`ÖLÇÜM ${ad} — beklenen: ${beklenen} · görülen: ${gorulen} · ${ok ? "UYGUN" : "BULGU"}`); };
const psql = (db, args, girdi) => spawnSync("psql", ["-U", "postgres", "-h", "localhost", "-X", "-v", "ON_ERROR_STOP=1", "-d", db, ...args], { encoding: "utf8", input: girdi });

async function baglan(db) { const c = new Client({ host: "127.0.0.1", database: db, user: "postgres" }); await c.connect(); return c; }
async function oturumAc(c) {
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
    [JSON.stringify({ role: "authenticated", ...YON }), JSON.stringify({ "x-atolye-surum": "1.744.976" })]);
  await c.query("set local role authenticated");
}
const copNesnesi = (id, hesap, ad) => ({ id, tur: "kasa", baslik: ad, ozet: "hareketsiz", veri: { id: hesap, ad, paraBirimi: "TRY", hareketler: [] },
  ustKayit: null, yanEtkiliMi: false, geriAlinabilirMi: false, kullaniciAd: "Yönetici", kullaniciId: "u-yonetici" });

async function kur(db) {
  psql("postgres", ["-c", `drop database if exists ${db}`]); psql("postgres", ["-c", `create database ${db} template ${KAYNAK}`]);
  const a = await baglan(db), b = await baglan(db);
  await oturumAc(a);
  await a.query("select kas_yaz($1::jsonb)", [JSON.stringify({ hesaplar: [[TL, "Kasa TL"], [USD, "KASA USD"]].map(([id, ad]) => ({ id, tur: "kasa", veri: { id, ad, paraBirimi: "TRY" } })) })]);
  await a.query("commit");
  // USD: önce pasif (iz), sonra çöp kaydı → CP003.
  await oturumAc(a); await a.query("select kas_yaz($1::jsonb)", [JSON.stringify({ hesapSil: [USD] })]); await a.query("commit");
  const izUsd = (await a.query("select islem_no::bigint::text m from islem_izi order by id desc limit 1")).rows[0].m;
  await oturumAc(a);
  const rUsd = (await a.query("select cop_yaz($1::jsonb) r", [JSON.stringify({ kayitlar: [copNesnesi(NUSD, USD, "KASA USD")] })])).rows[0].r;
  await a.query("commit");
  // TL: eşzamanlı yarış.
  await oturumAc(a);
  const rTl = (await a.query("select cop_yaz($1::jsonb) r", [JSON.stringify({ kayitlar: [copNesnesi(NTL, TL, "Kasa TL")] })])).rows[0].r;
  await oturumAc(b); await b.query("select kas_yaz($1::jsonb)", [JSON.stringify({ hesapSil: [TL] })]); await b.query("commit");
  await a.query("commit");
  const izTl = (await a.query("select islem_no::bigint::text m from islem_izi order by id desc limit 1")).rows[0].m;
  await a.end(); await b.end();
  return { izUsd, izTl, rUsd: JSON.stringify(rUsd), rTl: JSON.stringify(rTl) };
}
const durum = (db) => psql(db, ["-At", "-c", `select string_agg(x, ' ; ' order by x) from (
  select format('%s aktif=%s', id, aktif) x from kas_hesap where id in ('${TL}','${USD}')
  union all select format('niyet %s yayin=%s', id, yayin is not null) from cop_niyet where kaynak_id in ('${TL}','${USD}')
  union all select format('cop %s', id) from cop where (veri->'veri')->>'id' in ('${TL}','${USD}')) q`]).stdout.trim();
const ozet = (db) => psql(db, ["-At", "-c", `select md5(string_agg(t, '|' order by t)) from (
  select 'h'||to_jsonb(h)::text t from kas_hesap h union all select 'x'||to_jsonb(x)::text from kas_hareket x
  union all select 'c'||id||coalesce(veri::text,'')||olusturma from cop union all select 'n'||id||coalesce(yayin::text,'-')||icerik::text from cop_niyet) q`]).stdout.trim();
const dosya = (iz, son) => fs.readFileSync(DOSYA, "utf8").replace(/\b3016\b/g, String(iz.izUsd)).replace(/\b3032\b/g, String(iz.izTl))
  .replace(/^rollback;\s*$/m, son ? "commit;" : "rollback;");
const calis = (db, metin) => { const r = psql(db, ["-q", "-v", "yerel=evet"], metin); return { rc: r.status, cikti: (r.stdout + r.stderr).trim() }; };

(async () => {
  if (!DOSYA || !fs.existsSync(DOSYA)) { console.error("K6B_DOSYA yok"); process.exit(2); }
  yaz(`# K-6b onarım DENE yerel sınaması — taban ${KAYNAK} kopyası (M21 yok); dosya ${path.basename(DOSYA)}`);
  const D = "k6b_dene";
  let iz = await kur(D);
  yaz(`# yeniden üretim: USD cop_yaz → ${iz.rUsd.slice(0, 160)} · TL cop_yaz (yarışta) → ${iz.rTl.slice(0, 120)}`);
  yaz(`# başlangıç: ${durum(D)} · iz USD ${iz.izUsd} TL ${iz.izTl}`);
  const o0 = ozet(D);
  // B0 salt okur kanıt dosyası (k6-kasa-kanit-salt-okur.sql, aynı klasörde; K6B_KANIT ile verilir): koşulların hepsi evet; DENE'den önce / sonra aynı.
  const KANIT = process.env.K6B_KANIT || path.join(path.dirname(DOSYA), "k6-kasa-kanit-salt-okur.sql");
  const kanit = (db, i) => { const r = psql(db, ["-At", "-v", "yerel=evet"], fs.readFileSync(KANIT, "utf8").replace(/\b3016\b/g, String(i.izUsd)).replace(/\b3032\b/g, String(i.izTl)));
    return { rc: r.status, cikti: (r.stdout + r.stderr).trim() }; };
  const k0 = kanit(D, iz);
  const kosul = (k0.cikti.match(/^k6b_kosul\|.*$/m) || [""])[0];
  fs.writeFileSync(CIKTI.replace(/\.txt$/, "-kanit-ciktisi.txt"), k0.cikti + "\n");
  let r = calis(D, dosya(iz, false));
  const k1 = kanit(D, iz);
  const oz = (k) => (k.cikti.match(/^kanit\|OZET\|.*$/m) || ["yok"])[0];
  olc("B0 salt okur kanıt (onarım öncesi)", "rc=0; k6b_kosul alanlarının hepsi true; DENE (ROLLBACK) sonrası kanıt özeti aynı; veritabanı özeti aynı",
    `rc=${k0.rc} · ${kosul.slice(0, 260)} · ${oz(k0)} / sonra ${oz(k1) === oz(k0) ? "aynı" : "FARKLI"} · db ${o0 === ozet(D) ? "aynı" : "FARKLI"}`,
    k0.rc === 0 && kosul && !/=false|=f\b/.test(kosul) && oz(k0) !== "yok" && oz(k0) === oz(k1) && o0 === ozet(D));
  olc("B1 DENE (ROLLBACK)", "rc=0; 'koşullar tamam' + 'sonraki durum doğrulandı'; veritabanı özeti aynı",
    `rc=${r.rc} · ${/koşullar tamam/.test(r.cikti)} / ${/sonraki durum doğrulandı/.test(r.cikti)} · özet ${o0 === ozet(D) ? "aynı" : "FARKLI"}`,
    r.rc === 0 && /koşullar tamam/.test(r.cikti) && /sonraki durum doğrulandı/.test(r.cikti) && o0 === ozet(D));
  fs.writeFileSync(CIKTI.replace(/\.txt$/, "-dene-ciktisi.txt"), r.cikti + "\n");
  const hOnce = psql(D, ["-At", "-c", "select md5(string_agg(to_jsonb(h)::text, '|' order by id)) from kas_hesap h"]).stdout.trim();
  r = calis(D, dosya(iz, true));
  const hSonra = psql(D, ["-At", "-c", "select md5(string_agg(to_jsonb(h)::text, '|' order by id)) from kas_hesap h"]).stdout.trim();
  const dS = durum(D);
  const copSatir = psql(D, ["-At", "-c", `select string_agg(format('%s|%s|%s|%s', id, veri->>'kullaniciAd', veri->>'silinmeTarihi', olusturma), ' ; ' order by id) from cop where (veri->'veri')->>'id' in ('${TL}','${USD}')`]).stdout.trim();
  olc("B2 UYGULA eşdeğeri (COMMIT)", "rc=0; iki kasa aktif=false ve kas_hesap aynı; her kasaya çöp 1; bekleyen niyet 0",
    `rc=${r.rc} · ${dS} · kas_hesap ${hOnce === hSonra ? "aynı" : "FARKLI"} · çöp [${copSatir}]`,
    r.rc === 0 && hOnce === hSonra && /cop cop-mxwcjrbt-jrk0/.test(dS) && /cop cop-k6b-kasa-mxwchwbj-col9/.test(dS) && !/yayin=false/.test(dS) && /yfv4 aktif=f\b/.test(dS) && /col9 aktif=f\b/.test(dS));
  // B3 bekleyen cop_yaz yeniden gönderimi
  { const c = await baglan(D); await oturumAc(c);
    const y = (await c.query("select cop_yaz($1::jsonb) r", [JSON.stringify({ kayitlar: [copNesnesi(NTL, TL, "Kasa TL")] })])).rows[0].r; await c.query("commit"); await c.end();
    const n = psql(D, ["-At", "-c", `select count(*) from cop where (veri->'veri')->>'id' = '${TL}'`]).stdout.trim();
    olc("B3 onarımdan sonra tarayıcının bekleyen cop_yaz'ı", "durum zaten; TL çöp 1", `${JSON.stringify(y).slice(0, 140)} · çöp ${n}`, y[0].durum === "zaten" && n === "1"); }
  // B4 M21 kurulduktan sonra kasa_hesap_sil
  { const m21 = psql(D, ["-q", "-f", path.join(__dirname, "../../stok-v2/model2/M21-kasa-sil-tek-islem.sql")]);
    const o1 = ozet(D); const c = await baglan(D); const sonuc = [];
    for (const id of [TL, USD]) { await oturumAc(c);
      try { sonuc.push((await c.query("select kasa_hesap_sil($1::jsonb) r", [JSON.stringify({ id, cop_id: `cop-yeni-${id}` })])).rows[0].r.durum); await c.query("commit"); }
      catch (e) { sonuc.push(e.code); await c.query("rollback"); } }
    await c.end();
    olc("B4 onarımdan sonra M21 kasa_hesap_sil (iki kasa)", "zaten, zaten; değişiklik yok", `M21 kurulum rc=${m21.status} · ${sonuc.join(", ")} · özet ${o1 === ozet(D) ? "aynı" : "FARKLI"}`,
      m21.status === 0 && sonuc.join() === "zaten,zaten" && o1 === ozet(D)); }
  // B5 ikinci DENE
  { const o1 = ozet(D); r = calis(D, dosya(iz, false));
    olc("B5 onarımdan sonra DENE yeniden", "rc≠0, DUR; değişiklik yok", `rc=${r.rc} · ${(r.cikti.match(/DUR:[^\n]*/) || ["-"])[0].slice(0, 120)} · özet ${o1 === ozet(D) ? "aynı" : "FARKLI"}`,
      r.rc !== 0 && /DUR:/.test(r.cikti) && o1 === ozet(D)); }
  // B6 onarımdan önce yeniden gönderim
  { const D2 = "k6b_dene2"; const iz2 = await kur(D2);
    const c = await baglan(D2); await oturumAc(c);
    const y = (await c.query("select cop_yaz($1::jsonb) r", [JSON.stringify({ kayitlar: [copNesnesi(NTL, TL, "Kasa TL")] })])).rows[0].r; await c.query("commit"); await c.end();
    const o1 = ozet(D2); r = calis(D2, dosya(iz2, true));
    olc("B6 onarımdan ÖNCE bekleyen cop_yaz yeniden gönderilir", "CP003 ve niyet silinir; onarım (COMMIT sürümü bile) DUR, değişiklik yok",
      `${JSON.stringify(y).slice(0, 110)} · ${durum(D2)} · rc=${r.rc} · ${(r.cikti.match(/DUR:[^\n]*/) || ["-"])[0].slice(0, 110)} · özet ${o1 === ozet(D2) ? "aynı" : "FARKLI"}`,
      y[0].kod === "CP003" && r.rc !== 0 && /DUR: Kasa TL niyet sayısı 0/.test(r.cikti) && o1 === ozet(D2));
    psql("postgres", ["-c", `drop database ${D2}`]); }
  psql("postgres", ["-c", `drop database ${D}`]);
  yaz(`# özet: ${uygun} UYGUN · ${bulgu} BULGU`);
  fs.writeFileSync(CIKTI, satir.join("\n") + "\n");
  process.exit(bulgu ? 1 : 0);
})().catch((e) => { yaz(`HATA ${e.stack}`); fs.writeFileSync(CIKTI, satir.join("\n") + "\n"); process.exit(2); });
