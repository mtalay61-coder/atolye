// K-6b PİLOT İKİ KASA ONARIMI — UYGULA + GERİ-AL YEREL SINAMASI (21 Aralık 2026). YALNIZ YEREL; pilota bağlanmaz.
// Sınanan dosyalar: wplan `stok-v2/pilot-pebqvacukggzgbdpnpab/k6b-iki-kasa-onarim-UYGULA.sql` ve `…-GERI-AL.sql` (klasör K6B_KLASOR ile).
// Yardımcılar (pilot durumunun yeniden üretimi, özetler) k6b-onarim-dene.js'ten BİREBİR kopya.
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
const KLASOR = process.env.K6B_KLASOR; const DOSYA = KLASOR && path.join(KLASOR, "k6b-iki-kasa-onarim-UYGULA.sql");
const GERI = KLASOR && path.join(KLASOR, "k6b-iki-kasa-onarim-GERI-AL.sql"); const KANIT = KLASOR && path.join(KLASOR, "k6-kasa-kanit-salt-okur.sql");
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, "cikti/k6b-uygula-sina.txt");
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
// Dosyalar DEĞİŞTİRİLMEDEN koşar; yalnız pilot işlem izi numaraları (islem_no 3016 / 3032) yereldekilerle değiştirilir.
const yerlestir = (f, iz) => fs.readFileSync(f, "utf8").replace(/\b3016\b/g, String(iz.izUsd)).replace(/\b3032\b/g, String(iz.izTl));
const calis = (db, f, iz, ek = []) => { const r = psql(db, ["-v", "yerel=evet", ...ek], yerlestir(f, iz)); /* -q YOK: COMMIT / ROLLBACK satırları görünsün (pilottaki gibi) */ return { rc: r.status, cikti: (r.stdout + r.stderr).trim() }; };
const kanit = (db, iz) => { const r = psql(db, ["-At", "-v", "yerel=evet"], yerlestir(KANIT, iz)); return { rc: r.status, cikti: (r.stdout + r.stderr).trim() }; };
const oz = (k) => (k.cikti.match(/^kanit\|OZET\|.*$/m) || ["yok"])[0];
const satirlar = (k, on) => k.cikti.split("\n").filter((x) => x.startsWith(on)).join("\n");
const envanter = (db) => psql(db, ["-At", "-f", path.join(__dirname, "../../stok-v2/pilot/p2-hak-envanteri-salt-okur.sql")]).stdout;
const hesapOzet = (db) => psql(db, ["-At", "-c", "select md5(coalesce(string_agg(to_jsonb(h)::text, '|' order by id),'')) || '/' || (select count(*) from kas_hareket) from kas_hesap h"]).stdout.trim();

(async () => {
  if (!KLASOR || ![DOSYA, GERI, KANIT].every((f) => fs.existsSync(f))) { console.error("K6B_KLASOR / dosyalar yok"); process.exit(2); }
  yaz(`# K-6b UYGULA + GERİ-AL yerel sınaması — taban ${KAYNAK} kopyası (M21 yok); klasör ${path.basename(KLASOR)}`);
  const D = "k6b_uyg"; const iz = await kur(D);
  yaz(`# başlangıç: ${durum(D)} · iz USD ${iz.izUsd} TL ${iz.izTl}`);
  const o0 = ozet(D), h0 = hesapOzet(D), e0 = envanter(D), k0 = kanit(D, iz);
  fs.writeFileSync(CIKTI.replace(/\.txt$/, "-kanit-0.txt"), k0.cikti + "\n");
  let r = calis(D, DOSYA, iz);
  olc("A1 UYGULA onaysız", "rc≠0, DUR; hiçbir şey değişmez", `rc=${r.rc} · ${(r.cikti.match(/DUR:[^\n]*/) || ["-"])[0].slice(0, 90)} · özet ${o0 === ozet(D) ? "aynı" : "FARKLI"}`,
    r.rc !== 0 && /DUR: -v onay=UYGULA/.test(r.cikti) && o0 === ozet(D));
  r = calis(D, DOSYA, iz, ["-v", "onay=DENE"]);
  olc("A2 UYGULA onay=DENE (yanlış değer)", "rc≠0, DUR; hiçbir şey değişmez", `rc=${r.rc} · özet ${o0 === ozet(D) ? "aynı" : "FARKLI"}`, r.rc !== 0 && o0 === ozet(D));
  r = calis(D, DOSYA, iz, ["-v", "onay=UYGULA"]);
  fs.writeFileSync(CIKTI.replace(/\.txt$/, "-uygula-ciktisi.txt"), r.cikti + "\n");
  const o1 = ozet(D), k1 = kanit(D, iz);
  fs.writeFileSync(CIKTI.replace(/\.txt$/, "-kanit-1.txt"), k1.cikti + "\n");
  const dS = durum(D);
  olc("A3 UYGULA onay=UYGULA", "rc=0; koşullar tamam + sonraki durum doğrulandı + UYGULA SONU + COMMIT; iki çöp, iki yayınlanmış niyet, bekleyen 0",
    `rc=${r.rc} · ${/koşullar tamam/.test(r.cikti)}/${/sonraki durum doğrulandı/.test(r.cikti)}/${/UYGULA SONU/.test(r.cikti)}/${/^COMMIT$/m.test(r.cikti)} · ${dS}`,
    r.rc === 0 && /koşullar tamam/.test(r.cikti) && /sonraki durum doğrulandı/.test(r.cikti) && /UYGULA SONU/.test(r.cikti) && /^COMMIT$/m.test(r.cikti)
    && /cop cop-mxwcjrbt-jrk0/.test(dS) && /cop cop-k6b-kasa-mxwchwbj-col9/.test(dS) && !/yayin=(false|f)\b/.test(dS) && (dS.match(/yayin=t\b/g) || []).length === 2  /* psql boolean "t" basar */);
  olc("A4 kasalar ve bakiyeler değişmedi", "kas_hesap satırları + kas_hareket sayısı aynı; kanıtın kasa| satırları aynı; iki kasa aktif=f",
    `kas_hesap/hareket ${h0 === hesapOzet(D) ? "aynı" : "FARKLI"} · kasa| ${satirlar(k0, "kasa|") === satirlar(k1, "kasa|") ? "aynı" : "FARKLI"}`,
    h0 === hesapOzet(D) && satirlar(k0, "kasa|") === satirlar(k1, "kasa|") && /yfv4 aktif=f\b/.test(dS) && /col9 aktif=f\b/.test(dS));
  olc("A5 hak / nesne envanteri değişmedi", "P-2 envanteri UYGULA öncesiyle birebir (A yalnız veri yazar)", e0 === envanter(D) ? "aynı" : "FARKLI", e0 === envanter(D));
  { const n = satirlar(k1, "niyet|"), c = satirlar(k1, "cop|"), ko = satirlar(k1, "k6b_kosul|");
    olc("A6 kanıt-4 eşdeğeri (sonraki kanıt satırları)", "TL niyet yayin dolu; USD niyet cop-k6b yayin dolu, sahip = iz 3016 kullanıcısı; cop| 2 satır; k6b_kosul cop_0=f usd_niyet_0=f tl_niyet_1_bekliyor=f",
      `${n.replace(/\n/g, " ¶ ").slice(0, 420)} ¶ ${c.replace(/\n/g, " ¶ ")} ¶ ${ko}`,
      /niyet\|cop-mxwcjrbt-jrk0\|[^\n]*yayin=20/.test(n) && /niyet\|cop-k6b-kasa-mxwchwbj-col9\|[^\n]*yayin=20[^\n]*sahip_iz3016=true/.test(n)
      && c.split("\n").length === 2 && /cop_0=f/.test(ko) && /usd_niyet_0=f/.test(ko) && /tl_niyet_1_bekliyor=f/.test(ko)); }
  r = calis(D, DOSYA, iz, ["-v", "onay=UYGULA"]);
  olc("A7 UYGULA ikinci kez", "rc≠0, DUR; hiçbir şey değişmez", `rc=${r.rc} · ${(r.cikti.match(/DUR:[^\n]*/) || ["-"])[0].slice(0, 100)} · özet ${o1 === ozet(D) ? "aynı" : "FARKLI"}`,
    r.rc !== 0 && /DUR:/.test(r.cikti) && o1 === ozet(D));
  // Tarayıcının bekleyen kaydı onarımdan sonra gönderilirse
  { const c = await baglan(D); await oturumAc(c);
    const y = (await c.query("select cop_yaz($1::jsonb) r", [JSON.stringify({ kayitlar: [copNesnesi(NTL, TL, "Kasa TL")] })])).rows[0].r; await c.query("commit"); await c.end();
    olc("A8 onarımdan sonra tarayıcının bekleyen cop_yaz'ı", "zaten; veritabanı değişmez", `${y[0].durum} · özet ${o1 === ozet(D) ? "aynı" : "FARKLI"}`, y[0].durum === "zaten" && o1 === ozet(D)); }
  r = calis(D, GERI, iz);
  olc("A9 GERİ-AL onaysız", "rc≠0, DUR; değişmez", `rc=${r.rc} · özet ${o1 === ozet(D) ? "aynı" : "FARKLI"}`, r.rc !== 0 && /DUR: -v onay=DENE ya da/.test(r.cikti) && o1 === ozet(D));
  r = calis(D, GERI, iz, ["-v", "onay=DENE"]);
  fs.writeFileSync(CIKTI.replace(/\.txt$/, "-geri-al-dene-ciktisi.txt"), r.cikti + "\n");
  olc("A10 GERİ-AL onay=DENE (prova)", "rc=0; koşullar tamam + onarım öncesi duruma dönüldü + ROLLBACK; veritabanı UYGULA sonrasıyla aynı",
    `rc=${r.rc} · ${/koşullar tamam/.test(r.cikti)}/${/onarım öncesi duruma dönüldü/.test(r.cikti)}/${/^ROLLBACK$/m.test(r.cikti)} · özet ${o1 === ozet(D) ? "aynı" : "FARKLI"}`,
    r.rc === 0 && /koşullar tamam/.test(r.cikti) && /onarım öncesi duruma dönüldü/.test(r.cikti) && /^ROLLBACK$/m.test(r.cikti) && o1 === ozet(D));
  // Çöp kaydı uygulamadan geri yüklenmiş / silinmiş gibi: bir çöp satırı eksik → GERİ-AL DUR.
  { const D3 = "k6b_uyg3"; psql("postgres", ["-c", `drop database if exists ${D3}`]); psql("postgres", ["-c", `create database ${D3} template ${D}`]);
    psql(D3, ["-c", "delete from cop where id = 'cop-k6b-kasa-mxwchwbj-col9'"]); const o3 = ozet(D3);
    r = calis(D3, GERI, iz, ["-v", "onay=GERIAL"]);
    olc("A11 GERİ-AL, çöp satırı eksikken", "rc≠0, DUR (elle inceleme); değişmez", `rc=${r.rc} · ${(r.cikti.match(/DUR:[^\n]*/) || ["-"])[0].slice(0, 100)} · özet ${o3 === ozet(D3) ? "aynı" : "FARKLI"}`,
      r.rc !== 0 && /DUR:/.test(r.cikti) && o3 === ozet(D3));
    psql("postgres", ["-c", `drop database ${D3}`]); }
  r = calis(D, GERI, iz, ["-v", "onay=GERIAL"]);
  const k2 = kanit(D, iz);
  // Beklenen: kanıt, UYGULA öncesiyle `arsiv|` ve OZET satırları DIŞINDA birebir; arsiv| = cop DELETE 2 (silme arşivi koruması, kasıtlı açık).
  const arsivsiz = (k) => k.cikti.split("\n").filter((x) => !x.startsWith("arsiv|") && !x.startsWith("kanit|OZET")).join("\n");
  fs.writeFileSync(CIKTI.replace(/\.txt$/, "-kanit-2.txt"), k2.cikti + "\n");
  olc("A12 GERİ-AL onay=GERIAL (kalıcı)", "rc=0 + COMMIT; kanıt UYGULA öncesiyle arsiv| dışında birebir, arsiv| = cop DELETE 2 + toplam 2; veritabanı özeti (kasa/hareket/çöp/niyet) öncesiyle birebir; envanter aynı",
    `rc=${r.rc} · ${/^COMMIT$/m.test(r.cikti)} · kanıt(arsiv dışı) ${arsivsiz(k2) === arsivsiz(k0) ? "aynı" : "FARKLI"} · ${satirlar(k2, "arsiv|").replace(/\n/g, " ; ")} · db ${o0 === ozet(D) ? "aynı" : "FARKLI"} · envanter ${e0 === envanter(D) ? "aynı" : "FARKLI"}`,
    r.rc === 0 && /^COMMIT$/m.test(r.cikti) && arsivsiz(k2) === arsivsiz(k0) && satirlar(k2, "arsiv|") === "arsiv|tablo=cop|islem=DELETE|adet=2\narsiv|toplam=2"
    && satirlar(k0, "arsiv|") === "arsiv|toplam=0" && o0 === ozet(D) && e0 === envanter(D));
  r = calis(D, DOSYA, iz, ["-v", "onay=UYGULA"]);
  olc("A13 geri almadan sonra UYGULA yeniden", "rc=0 (geri dönüş gerçekten onarım öncesi hâl); veritabanı ilk UYGULA sonrasıyla aynı",
    `rc=${r.rc} · özet ${o1 === ozet(D) ? "aynı" : "FARKLI (yayin zamanı farkı beklenebilir)"}`, r.rc === 0 && durum(D) === dS);
  { const m21 = psql(D, ["-q", "-f", path.join(__dirname, "../../stok-v2/model2/M21-kasa-sil-tek-islem.sql")]);
    const o2 = ozet(D); const c = await baglan(D); const sonuc = [];
    for (const id of [TL, USD]) { await oturumAc(c);
      try { sonuc.push((await c.query("select kasa_hesap_sil($1::jsonb) r", [JSON.stringify({ id, cop_id: `cop-yeni-${id}` })])).rows[0].r.durum); await c.query("commit"); }
      catch (e) { sonuc.push(e.code); await c.query("rollback"); } }
    await c.end();
    olc("A14 A sonra B: M21 kurulur, kasa_hesap_sil iki kasada", "zaten, zaten; değişiklik yok", `M21 rc=${m21.status} · ${sonuc.join(", ")} · özet ${o2 === ozet(D) ? "aynı" : "FARKLI"}`,
      m21.status === 0 && sonuc.join() === "zaten,zaten" && o2 === ozet(D)); }
  psql("postgres", ["-c", `drop database ${D}`]);
  yaz(`# özet: ${uygun} UYGUN · ${bulgu} BULGU`);
  fs.writeFileSync(CIKTI, satir.join("\n") + "\n");
  process.exit(bulgu ? 1 : 0);
})().catch((e) => { yaz(`HATA ${e.stack}`); fs.writeFileSync(CIKTI, satir.join("\n") + "\n"); process.exit(2); });
