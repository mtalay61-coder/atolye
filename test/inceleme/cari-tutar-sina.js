#!/usr/bin/env node
// 180 — CARİ FİŞ BAŞLIĞI ↔ CARİ / KASA SATIRLARI TUTAR DENETİMİ: SUNUCU SINAMASI (6 Aralık, dört bölüm kapanışı #136). Gerçek yetki
// (LOGIN inc_istemci → SET LOCAL ROLE authenticated + JWT + x-atolye-surum — PostgREST'in kurduğu ortam). Her durum atılabilir kopyada.
// Kullanıcı: "Cari başlık–hareket tutarı kontrolü için de yerel tasarım ve test hazırla. Para birimi, defter, KDV ve bağlı peşin makbuz
// ayrımlarını dikkate al; farklı toplamları körlemesine eşitleme."
// Yükler GERÇEK: cari-kapanis.js (1.744.238 istemcisi, 180 kurulu şablon) sırasında istemcinin gönderdiği 15 rpc/fis_kes gövdesi
// (yuk-cari-180.json, KOPRU_KAYIT ile kaydedildi: açılış, KDV'li alış / satış TRY / EUR / USD, peşinli satış + bağlı makbuz, Muhasebe
// defteri, farklı birimli tahsilat / ödeme (kur), virman). Şablon: o koşunun sonundaki veritabanı (`TABAN`, cariler / kasalar / ürünler
// hazır). 180 her koşuda DEPODAKİ dosyadan yeniden kurulur (geri al + uygula) — sınanan = depodaki.
// ÜRT: zincir ANA S2 (`REZ_TABAN=rz178_s2`, 178 kurulu) + 180; yük yuk-rez-178.json (gerçek 1.744.238 teslim yükü, işçilik satırlı).
// Koşu: KOPRU_PG=… TABAN=ct_taban node test/inceleme/cari-tutar-sina.js
const { execFileSync } = require("child_process");
const path = require("path");
const { Client } = require(process.env.KOPRU_PG || "pg");
const TABAN = process.env.TABAN || "ct_taban";
const REZ_TABAN = process.env.REZ_TABAN || "rz178_s2";
const GV = path.join(__dirname, "../../stok-v2/guvenlik");
const UYGULA = path.join(GV, "180-cari-tutar-denetimi-uygula.sql"), GERI = path.join(GV, "180-cari-tutar-denetimi-geri-al.sql");
const SALT = path.join(GV, "180-cari-tutar-siniflama-salt-okur.sql");
const Y = require(path.join(__dirname, "yuk-cari-180.json"));
const URT = require(path.join(__dirname, "yuk-rez-178.json"));
let gecen = 0, kalan = 0, sayac = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} ${ad}: ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(`    · ${s}`);
const psql = (db, sql) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db], { input: sql, encoding: "utf8" }).trim();
const psqlDosya = (db, f) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db, "-f", f], { encoding: "utf8" }).trim();
const sil = (ad) => psql("postgres", `drop database if exists ${ad} with (force)`);
const yeniDb = (taban) => { const ad = `cts_${process.pid}_${++sayac}`;
  psql("postgres", `set client_min_messages = warning; drop database if exists ${ad}; create database ${ad} template ${taban};`); return ad; };
const kopya = (x) => JSON.parse(JSON.stringify(x));
// Aynı işin başka gönderimi: istek + bütün satır / makbuz / bağ kimlikleri yeni (yanıt kaybındaki AYNI istek ayrıca J'de)
const yeni = (p, ek) => JSON.parse(JSON.stringify(p).replace(/\b(fis|hrk|mhrk|mhbag)-[a-z0-9]+-[a-z0-9]+/g, (m) => `${m}-${ek}`));
const bul = (onek, tur, pb, tutar) => { const i = Y.findIndex((p) => p.fis.onek === onek && p.fis.tur === tur && p.fis.paraBirimi === pb && p.fis.tutar === tutar && p.fis.aile === (onek === "TH" || onek === "ÖD" || onek === "CVR" ? "para" : p.fis.aile));
  if (i < 0) throw new Error(`yük yok: ${onek} ${tur} ${pb} ${tutar}`); return Y[i]; };

async function istemci(db, { eposta = "ali@atolye.local", surum = "1.744.238", jwt = true } = {}) {
  const c = new Client({ host: "localhost", database: db, user: jwt ? "inc_istemci" : "postgres" }); await c.connect();
  c.rpc = async (ad, p) => {
    await c.query("begin");
    if (jwt) {
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: "authenticated", email: eposta, sub: "00000000-0000-0000-0000-000000000001" })]);
      await c.query(`select set_config('request.headers', $1, true)`, [JSON.stringify({ "x-atolye-surum": surum })]);
      await c.query("set local role authenticated");
      const kim = (await c.query("select current_user u")).rows[0].u;
      if (kim !== "authenticated") throw new Error(`yetki ortamı yanlış: ${kim}`);
    }
    try { const r = (await c.query(`select public.${ad}($1::jsonb) r`, [JSON.stringify(p)])).rows[0].r; await c.query("commit"); return r; }
    catch (e) { await c.query("rollback").catch(() => {}); return { hata: e.code, ileti: String(e.message).slice(0, 400) }; }
  };
  return c;
}
const sayim = (db) => psql(db, `select (select count(*) from public.stk_fis) || '/' || (select count(*) from public.car_hareket) || '/' ||
  (select count(*) from public.kas_hareket) || '/' || (select count(*) from public.stk_hareket)`);
// Bir fişin (ve bağlı makbuzunun) bulguları — kural adları (ilk sözcük), sıralı
const bulgu = (db, no) => JSON.parse(psql(db, `select coalesce(jsonb_agg(distinct split_part(split_part(b, ' ', 1), ':', 1) order by split_part(split_part(b, ' ', 1), ':', 1)), '[]')
  from jsonb_array_elements_text(public.car_tutar_bulgu('${no}') -> 'bulgu') b`));
const kurallar = (r) => (r && r.hata === "KR150") ? [...new Set((r.ileti.split(" — ")[1] || "").split(" · ").map((s) => s.split(/[ :]/)[0]).filter(Boolean))].sort() : (r && r.hata ? [r.hata] : "kabul");

(async () => {
  psql("postgres", `do $$ begin if not exists (select 1 from pg_roles where rolname = 'inc_istemci') then create role inc_istemci login noinherit; end if; end $$; grant authenticated to inc_istemci;`);
  // Çalışma şablonları: depodaki 180 yeniden kurulu
  const CT = `ctb_${process.pid}`, RZ = `ctr_${process.pid}`;
  for (const [ad, t] of [[CT, TABAN], [RZ, REZ_TABAN]]) {
    psql("postgres", `set client_min_messages = warning; drop database if exists ${ad}; create database ${ad} template ${t};`);
    psqlDosya(ad, GERI); psqlDosya(ad, UYGULA);
  }
  console.log(`cari-tutar-sina · şablon ${TABAN} (+ ${REZ_TABAN}) · 180 depodan kuruldu · kapı ${psql(CT, "select coalesce(min_istemci_surum, 'yok') from public.stk_ayar where id = 'tekil'")}`);
  console.log(`  yükler: ${Y.map((p) => `${p.fis.onek}${p.bagli ? "+" + p.bagli.fis.onek : ""} ${p.fis.tutar} ${p.fis.paraBirimi} ${p.fis.defter}`).join(" · ")}`);

  console.log("\n■ A meşru yükler (1.744.238 istemcisinin gönderdiği, yeni istek / kimlikle) — hepsi kabul, bulgu yok");
  { const db = yeniDb(CT); const A = await istemci(db);
    const sonuc = [], yeniNo = [];
    for (const [i, p] of Y.entries()) {
      const r = await A.rpc("fis_kes", yeni(p, `a${i}`));
      if (!r.hata) yeniNo.push(r.fisNo, ...(r.bagliFisNo ? [r.bagliFisNo] : []));
      const b = r.hata ? r.hata : [...bulgu(db, r.fisNo), ...(r.bagliFisNo ? bulgu(db, r.bagliFisNo) : [])];
      sonuc.push(r.hata ? `${i}:${r.hata} ${r.ileti}` : (b.length ? `${i}:${b.join(",")}` : null));
    }
    k_(`A ${Y.length} meşru yük (bağlı makbuzlar dahil) kabul, car_tutar_bulgu boş`, sonuc.filter(Boolean), []);
    const liste = yeniNo.map((n) => `'${n}'`).join(",");
    const sinif = JSON.parse(psql(db, `select jsonb_object_agg(s, n) from (select public.car_tutar_bulgu(id) ->> 'sinif' s, count(*) n from public.stk_fis where id in (${liste}) group by 1) x`));
    not(`sınıflar (A fişleri): ${JSON.stringify(sinif)} · P önekleri ${psql(db, `select string_agg(onek || '/' || coalesce(defter, '-'), ' ' order by onek) from public.stk_fis
      where id in (${liste}) and public.car_tutar_bulgu(id) ->> 'sinif' = 'P'`)}`);
    k_("A sınıf dağılımı: S (ürünlü alış / satış) 9, P 10 (açılış 2, tahsilat / ödeme 3, virman 1, bağlı peşin makbuz 4)", [sinif.S, sinif.P], [9, 10]);
    // J aynı istek ikinci kez (yanıt kaybı): zatenVar, KR150 yok
    const p = yeni(Y[3], "j"); const r1 = await A.rpc("fis_kes", p), r2 = await A.rpc("fis_kes", p);
    k_("J aynı istek ikinci kez: ilk kabul, ikinci zatenVar (aynı fiş)", [!r1.hata, r2.zatenVar, r2.fisNo === r1.fisNo], [true, true, true]);
    await A.end(); sil(db); }

  console.log("\n■ B ürünlü satış fişi (SF 240 TRY, KDV %20: matrah 200 + 40) — değiştirilmiş yük KR150, hiçbir şey yazılmaz");
  const SF = bul("SF", "Satış", "TRY", 240);
  { const db = yeniDb(CT); const A = await istemci(db); const s0 = sayim(db);
    const d = (ad, f, beklenen) => { const p = yeni(SF, ad); f(p); return A.rpc("fis_kes", p).then((r) => k_(`${ad}`, kurallar(r), beklenen)); };
    await d("B1 başlık 250 (satır 240)", (p) => { p.fis.tutar = 250; }, ["TOPLAM"]);
    await d("B2 cari satırı USD (başlık TRY)", (p) => { p.cari.satirlar[0].para_birimi = "USD"; }, ["BİRİM"]);
    await d("B3 cari satırı Muhasebe defteri (başlık Genel)", (p) => { p.cari.satirlar[0].defter = "Muhasebe"; }, ["DEFTER"]);
    await d("B4 matrah 210 (tutar 240 = 210 + 40 değil)", (p) => { p.cari.satirlar[0].ek.matrah = 210; }, ["KDV"]);
    await d("B5 KDV 41 (200 × %20 = 40)", (p) => { p.cari.satirlar[0].ek.kdvTutari = 41; p.cari.satirlar[0].ek.matrah = 199; }, ["KDV"]);
    await d("B6 satır 999 EUR, başlık 240 TRY (177 R5)", (p) => { Object.assign(p.cari.satirlar[0], { tutar: 999, para_birimi: "EUR" }); }, ["BİRİM", "KDV", "TOPLAM"]);
    k_("B1–B6 reddinde hiçbir kayıt yazılmadı (fiş / cari / kasa / stok sayısı)", sayim(db), s0);
    await d("B7 KDV oranı yok (null) — matrah / KDV alanı denetlenmez (işçilik satırı gibi)", (p) => { Object.assign(p.cari.satirlar[0].ek, { kdvOrani: null, matrah: 1, kdvTutari: 1 }); }, "kabul");
    // B-R: Resmi defterli ürünlü fiş — istemci başlığa Resmi OLMAYAN satırların toplamını (0) yazar; sunucu 0'ı ve bütün satırların
    // toplamını kabul eder, ARADAKİ bir değeri kabul etmez (körlemesine eşitleme yok).
    const resmi = (t) => (p) => { p.fis.defter = "Resmi"; p.fis.tutar = t; p.cari.satirlar[0].defter = "Resmi"; };
    await d("B8 Resmi defter, başlık 0 (bugünkü istemcinin yazdığı — B-R)", resmi(0), "kabul");
    await d("B9 Resmi defter, başlık 240 (bütün satırlar — istemci düzeltilirse)", resmi(240), "kabul");
    await d("B10 Resmi defter, başlık 100 (ne 0 ne 240)", resmi(100), ["TOPLAM"]);
    // Karışık birim: başlıkta birim yok, satırlar TRY + USD → toplam anlamsız, denetlenmez (farklı birimler toplanmaz)
    { const p = yeni(SF, "B11"); p.fis.paraBirimi = null; p.fis.tutar = 777;
      const ek = kopya(p.cari.satirlar[0]); Object.assign(ek, { id: `${ek.id}-u`, para_birimi: "USD", tutar: 12, ek: { ...ek.ek, kdvOrani: null } });
      p.cari.satirlar.push(ek); const r = await A.rpc("fis_kes", p);
      k_("B11 başlıkta birim yok + satırlar TRY / USD (karışık): toplam denetlenmez → kabul, sınıf S karışık birim", r.hata ? kurallar(r) : JSON.parse(psql(db, `select jsonb_build_array(public.car_tutar_bulgu('${r.fisNo}') -> 'karisikBirim', public.car_tutar_bulgu('${r.fisNo}') -> 'bulgu')`)), [true, []]); }
    await A.end(); sil(db); }

  console.log("\n■ C para fişleri — tahsilat / ödeme (kasa ayağı, kur), açılış, virman");
  const TH_USD = bul("TH", "Tahsilat", "USD", 10), TH_TRY = bul("TH", "Tahsilat", "TRY", 100), OD_EUR = bul("ÖD", "Ödeme", "EUR", 20);
  const CVR = bul("CVR", "Cari virmanı", "TRY", 50), ACI = Y.find((p) => p.fis.aile === "para" && p.fis.onek === "AF" && p.fis.defter === "Resmi");
  { const db = yeniDb(CT); const A = await istemci(db); const s0 = sayim(db);
    const d = (y, ad, f, beklenen) => { const p = yeni(y, ad.split(" ")[0]); f(p); return A.rpc("fis_kes", p).then((r) => k_(ad, kurallar(r), beklenen)); };
    const kv = (p) => p.kasa.hareketler[0].veri;
    await d(TH_USD, "C1 TH 10 USD ← kasa 400 TRY (kur 40): kasa 410 (10 × 40 ≠ 410)", (p) => { kv(p).tutar = 410; }, ["KUR"]);
    await d(TH_USD, "C2 kasa cariPB EUR (fişin cari birimi USD)", (p) => { kv(p).cariPB = "EUR"; }, ["KUR"]);
    await d(TH_USD, "C3 cari + başlık 11 USD, kasa 10 USD karşılığı (400 TRY) — cariye kasadan fazlası işlenemez", (p) => { p.fis.tutar = 11; p.cari.satirlar[0].tutar = 11; }, ["KASA"]);
    await d(TH_USD, "C4 kasa cariTutar 11 + tutar 440 (kendi içinde tutarlı), cari 10", (p) => { kv(p).cariTutar = 11; kv(p).tutar = 440; }, ["KASA"]);
    await d(TH_USD, "C5 cari 12, başlık 10", (p) => { p.cari.satirlar[0].tutar = 12; }, ["TOPLAM"]);
    await d(TH_TRY, "C6 TH 100 TRY, kasa 90 TRY (aynı birim, cariTutar yok)", (p) => { kv(p).tutar = 90; delete kv(p).cariTutar; delete kv(p).cariPB; }, ["KASA"]);
    await d(TH_TRY, "C7 TH 100 TRY, kasa 100 ama cariTutar / cariPB yazılmamış (eski biçim) — aynı birim kuralı", (p) => { delete kv(p).cariTutar; delete kv(p).cariPB; }, "kabul");
    await d(OD_EUR, "C8 ÖD 20 EUR ← banka 900 TRY (kur 45): kur 44", (p) => { kv(p).kur = 44; }, ["KUR"]);
    // Farklı birimli ve cariTutar'sız kasa ayağı (1.744.238'den eski peşin biçimi): kur bilinmiyor → KASA denetlenmez
    await d(OD_EUR, "C9 ÖD 20 EUR, banka 900 TRY ama kur / cariTutar yok (eski biçim) — karşılaştırılamaz, kabul", (p) => { delete kv(p).kur; delete kv(p).cariTutar; delete kv(p).cariPB; }, "kabul");
    await d(CVR, "C10 virman: bir ayak 60 (başlık 50)", (p) => { p.cari.satirlar[0].tutar = 60; }, ["TOPLAM"]);
    await d(CVR, "C11 virman: iki ayak 60, başlık 50", (p) => { p.cari.satirlar.forEach((s) => { s.tutar = 60; }); }, ["TOPLAM"]);
    await d(CVR, "C12 virman: iki ayak 60, başlık 60 (tutarlı)", (p) => { p.fis.tutar = 60; p.cari.satirlar.forEach((s) => { s.tutar = 60; }); }, "kabul");
    await d(ACI, "C13 açılış (Resmi, EUR 300): cari satırı Genel defter", (p) => { p.cari.satirlar[0].defter = "Genel"; }, ["DEFTER"]);
    await d(ACI, "C14 açılış: cari 301", (p) => { p.cari.satirlar[0].tutar = 301; }, ["TOPLAM"]);
    k_("C reddedilenlerde hiçbir kayıt yazılmadı (kabul edilen 3 fiş dışında)", sayim(db).split("/").map(Number).map((n, i) => n - Number(s0.split("/")[i])), [3, 4, 2, 0]);
    await A.end(); sil(db); }

  console.log("\n■ D bağlı peşin makbuz (satış fişi + aynı işlemde tahsilat makbuzu) — ayrı fiş, kendi başlığıyla; ana fişin toplamına katılmaz");
  const PES = Y.find((p) => p.bagli && p.fis.paraBirimi === "USD" && p.bagli.kasa);
  { const db = yeniDb(CT); const A = await istemci(db); const s0 = sayim(db);
    not(`yük: ${PES.fis.onek} ${PES.fis.tutar} ${PES.fis.paraBirimi} + bağlı ${PES.bagli.fis.onek} ${PES.bagli.fis.tutar} ${PES.bagli.fis.paraBirimi} (kasa ${PES.bagli.kasa.hareketler[0].veri.tutar})`);
    const d = (ad, f, beklenen) => { const p = yeni(PES, ad.split(" ")[0]); f(p); return A.rpc("fis_kes", p).then((r) => k_(ad, kurallar(r), beklenen)); };
    await d("D1 makbuz cari 120, makbuz başlığı 100", (p) => { p.bagli.cari.satirlar[0].tutar = 120; }, ["TOPLAM"]);
    await d("D2 makbuz başlığı + cari 120, kasa 100 (aynı birim)", (p) => { p.bagli.fis.tutar = 120; p.bagli.cari.satirlar[0].tutar = 120; p.bagli.cari.satirlar[0].ek.hesapTutar = 120; }, ["KASA"]);
    await d("D3 makbuz kasa 90", (p) => { p.bagli.kasa.hareketler[0].veri.tutar = 90; }, ["KASA"]);
    await d("D4 makbuz satırı Muhasebe defteri", (p) => { p.bagli.cari.satirlar[0].defter = "Muhasebe"; }, ["DEFTER"]);
    k_("D1–D4: makbuz reddi ana satış fişini de yazdırmadı (tek işlem)", sayim(db), s0);
    // Ana fiş başlığı = ürün satırları (150); makbuz (100) ondan düşülmez / ona eklenmez → ana fiş başlığını 50 ya da 250 yapmak reddedilir
    await d("D5 ana fiş başlığı 50 (150 − peşin 100)", (p) => { p.fis.tutar = 50; }, ["TOPLAM"]);
    await d("D6 ana fiş başlığı 250 (150 + peşin 100)", (p) => { p.fis.tutar = 250; }, ["TOPLAM"]);
    { const r = await A.rpc("fis_kes", yeni(PES, "D7"));
      k_("D7 meşru: ana fiş S 150 / makbuz P 100, ikisi de bulgusuz", r.hata ? kurallar(r) : JSON.parse(psql(db, `select jsonb_build_array(f.tutar::float, public.car_tutar_bulgu(f.id) -> 'sinif', b.tutar::float, public.car_tutar_bulgu(b.id) -> 'sinif',
        jsonb_array_length(public.car_tutar_bulgu(f.id) -> 'bulgu') + jsonb_array_length(public.car_tutar_bulgu(b.id) -> 'bulgu')) from public.stk_fis f join public.stk_fis b on b.id = f.bagli_fis where f.id = '${r.fisNo}'`)), [150, "S", 100, "P", 0]); }
    await A.end(); sil(db); }

  console.log("\n■ U üretim teslimi (ÜRT, işçilik satırı; 178 kurulu zincir şablonu) — başlık = işçilik toplamı, defter karşılaştırılmaz");
  { const db = yeniDb(RZ); const A = await istemci(db); const s0 = sayim(db);
    const d = (ad, f, beklenen) => { const p = kopya(URT); p.istek = `${p.istek}-${ad.split(" ")[0]}`; f(p); return A.rpc("fis_kes_rez", p).then((r) => k_(ad, kurallar(r), beklenen)); };
    await d("U1 başlık 25 (işçilik 20)", (p) => { p.fis.tutar = 25; }, ["TOPLAM"]);
    await d("U2 işçilik 30 (başlık 20)", (p) => { p.cari.satirlar[0].tutar = 30; }, ["TOPLAM"]);
    k_("U1–U2 reddinde fiş / stok / rezervasyon yazılmadı", [sayim(db), psql(db, "select tuketilen::float from public.stok_rezervasyonlari where id = '" + URT.rez[0].id + "'")], [s0, "0"]);
    await d("U3 işçilik satırı Resmi defter (firma işçilik defteri) — başlık Genel, defter karşılaştırılmaz", (p) => { p.cari.satirlar[0].defter = "Resmi"; }, "kabul");
    await A.end(); sil(db); }
  { const db = yeniDb(RZ); const A = await istemci(db);
    const r = await A.rpc("fis_kes_rez", URT);
    k_("U4 meşru teslim yükü (gerçek, değiştirilmemiş): kabul, sınıf U, bulgu yok", r.hata ? kurallar(r) : JSON.parse(psql(db, `select jsonb_build_array(public.car_tutar_bulgu('${r.fisNo}') -> 'sinif', public.car_tutar_bulgu('${r.fisNo}') -> 'bulgu')`)), ["U", []]);
    await A.end(); sil(db); }

  console.log("\n■ K kapsam: JWT'siz (SQL Editor / sunucu) yazma denetlenmez; geri al → değiştirilmiş yük yine kabul (180 ÖNCESİ kanıtı)");
  { const db = yeniDb(CT);
    const S = await istemci(db, { jwt: false }); const p = yeni(SF, "K1"); p.fis.tutar = 250;
    const r = await S.rpc("fis_kes", p); await S.end();
    k_("K1 JWT yok (postgres) + başlık 250: denetlenmez, yazılır; bulgu sonradan okunur", [r.hata || "kabul", bulgu(db, r.fisNo)], ["kabul", ["TOPLAM"]]);
    psqlDosya(db, GERI);
    const A = await istemci(db);
    const sonuc = [];
    for (const [ad, y, f] of [["K2", SF, (q) => { q.fis.tutar = 250; }], ["K3", TH_USD, (q) => { q.kasa.hareketler[0].veri.tutar = 410; }], ["K4", CVR, (q) => { q.cari.satirlar[0].tutar = 60; }],
      ["K5", SF, (q) => { q.cari.satirlar[0].ek.matrah = 210; }], ["K6", TH_TRY, (q) => { q.kasa.hareketler[0].veri.tutar = 90; delete q.kasa.hareketler[0].veri.cariTutar; delete q.kasa.hareketler[0].veri.cariPB; }],
      ["K7", SF, (q) => { q.cari.satirlar[0].para_birimi = "USD"; }], ["K8", SF, (q) => { q.cari.satirlar[0].defter = "Muhasebe"; }]]) {
      const q = yeni(y, ad); f(q); const r2 = await A.rpc("fis_kes", q); sonuc.push(r2.hata ? `${ad}:${r2.hata}` : r2.fisNo); }
    k_("K2–K8 180 geri alınınca değiştirilmiş yükler KABUL (önce: açık buydu)", sonuc.filter((x) => x.includes(":")), []);
    // L salt okur sınıflama = car_tutar_bulgu (aynı ifadeler): 180 yeniden kurulur (fişler geçmiş olur, denetlenmez), iki çıktı karşılaştırılır
    psqlDosya(db, UYGULA);
    const tum = psql(db, "select id from public.stk_fis where not iptal").split("\n").filter(Boolean);
    const islev = {}; for (const id of tum) { const b = bulgu(db, id); if (b.length) islev[id] = b.join(","); }
    const sql = require("fs").readFileSync(SALT, "utf8").replace(/^begin transaction read only;$/m, "").replace(/^rollback;$/m, "");
    const satirlar = psql(db, sql).split("\n").map((l) => l.split("|"));
    const salt = {}; for (const s of satirlar) if (s[0] === "fiş" && s[5]) salt[s[1]] = s[5];
    not(`bulgulu fişler (işlev): ${JSON.stringify(islev)}`);
    const sirala = (o) => Object.fromEntries(Object.entries(o).sort());
    k_("L salt okur sınıflama = car_tutar_bulgu (fiş başına kural kümesi)", sirala(salt), sirala(islev));
    k_("L bulgulu fiş sayısı: K1–K8 (8)", Object.keys(islev).length, 8);
    k_("L sayım satırları var (sınıf başına)", satirlar.filter((s) => s[0] === "sayım").map((s) => s[1]).sort(), ["P", "S"]);
    await A.end(); sil(db); }

  sil(CT); sil(RZ);
  console.log(`\n── cari-tutar-sina: ${gecen} geçti, ${kalan} kaldı ──`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
