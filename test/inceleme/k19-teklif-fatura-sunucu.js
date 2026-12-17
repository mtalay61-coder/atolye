#!/usr/bin/env node
// K19 — TEKLİF / FATURA OKUMA VE SİPARİŞE DÖNÜŞÜM: SUNUCU YOLLARI (7b-3; YALNIZ YEREL PG). Plan: wplan stok-v2/tasarim/241.
// Kullanıcı (17 Aralık): "teklif/fatura okuma ve kopyalarını koru; tekliften siparişe dönüşümde fiyatı sunucudaki kaynak belgeden al ...
// fiyat gerçekten eksikse dönüşüm açık retle dursun. Kaynak belge değişmişse bayat önizlemeyi reddet. Yetkili ve yetkisiz kullanıcı,
// arşiv/çöp, çıktı ve yeniden gönderim yollarını hedefli ölç."
// YÖNTEM: k16 gibi — her deneme kendi işleminde, hesap JWT'siyle (`authenticated`), sonra GERİ ALINIR. Taban: M7b3 kurulu temiz kurulum
// kopyası (K19_SABLON, varsayılan tk_m7b3). Yerel taban; canlıya hizalı SAYILMAZ.
// Kullanım: node inceleme/k19-teklif-fatura-sunucu.js
const { execSync } = require("child_process");
const { Client } = require("pg");
const SABLON = process.env.K19_SABLON || "tk_m7b3";
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const DB = `k19_${process.pid}`;
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const j = (x) => tirnak(JSON.stringify(x));
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo"];
const yetki = (fiyat) => ({ ...Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true }])), ...(fiyat ? { fiyat } : {}) });
const K = {
  yon: { id: "k19-y", ad: "K19 Yönetici", kullaniciAdi: "k19yon", eposta: "k19yon@atolye.local", rol: "Yönetici", yetkiler: yetki() },
  cg: { id: "k19-cg", ad: "K19 Depo", kullaniciAdi: "k19cg", eposta: "k19cg@atolye.local", rol: "Kullanıcı", yetkiler: yetki() },
  s: { id: "k19-s", ad: "K19 Satış", kullaniciAdi: "k19s", eposta: "k19s@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ satisGor: true }) },
  a: { id: "k19-a", ad: "K19 Alış", kullaniciAdi: "k19a", eposta: "k19a@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ alisGor: true }) },
  t: { id: "k19-t", ad: "K19 Tam", kullaniciAdi: "k19t", eposta: "k19t@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ cariGor: true, alisGor: true, satisGor: true }) },
  ys: { id: "k19-ys", ad: "K19 Sipariş yok", kullaniciAdi: "k19ys", eposta: "k19ys@atolye.local", rol: "Kullanıcı",
    yetkiler: { ...yetki({ satisGor: true }), siparis: { goruntuleme: true, kaydetme: false, duzenleme: false, silme: false } } },
};
const SIR = Object.keys(K);
const FIYAT = 7654321.12;
const teklif = (id, o = {}) => ({ id, teklifNo: "T-" + id, cariId: "k19-cari", durum: "Bekliyor", tarih: "2026-12-17", not: "GIZLI-NOT-K19",
  kayitParaBirimi: "TRY", kayitKurlari: { USD: 33.3 }, kalemler: [
    { id: id + "-1", urunId: "k19-u", urunAd: "K19 Ürün", renk: "Siyah", beden: "40", miktar: 4, birimFiyat: FIYAT, paraBirimi: "TRY", kdvOrani: 10, not: "KALEM-NOT" },
    { id: id + "-2", urunId: "k19-u", urunAd: "K19 Ürün", renk: "Siyah", beden: "41", miktar: 2, birimFiyat: 0, paraBirimi: "TRY" },
    { id: id + "-0", urunId: "k19-u", urunAd: "K19 Ürün", renk: "Siyah", beden: "42", miktar: 0, birimFiyat: 5, paraBirimi: "TRY" }], ...o });
// Gerçek kayıt biçimi (277-fatura `kaydet`): fiyat/tutar SATIRI YOK — yalnız fişe bağ, kur, not, ETTN. Maske bu iki alanı (kur, not) kapsar.
const fatura = (id) => ({ id, fisNo: "FIS-" + id, cariId: "k19-cari", durum: "Taslak", ettn: "e-" + id, senaryo: "EARSIVFATURA", tarih: "2026-12-17", kur: 33.3, not: "FATURA-GIZLI-NOT", istisnaKodu: "" });

let gecen = 0; let kalan = 0;
function kayit(s, ok) { if (ok === true) gecen += 1; else { kalan += 1; s.SORUN = "beklenmeyen sonuç"; } console.log(JSON.stringify(s)); }
let pg;
async function dene(kim, fn, olc) {
  await pg.query("begin");
  let sonuc; let olcum = null;
  try {
    if (kim) {
      await pg.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
        [JSON.stringify({ role: "authenticated", email: K[kim].eposta, sub: `00000000-0000-0000-0000-0000000019${String(SIR.indexOf(kim)).padStart(2, "0")}` }), JSON.stringify({ "x-atolye-surum": SURUM })]);
      await pg.query("set local role authenticated");
    }
    sonuc = { tamam: true, r: await fn() };
  } catch (e) { sonuc = { tamam: false, kod: e.code, ileti: String(e.message).slice(0, 140) }; }
  try { if (sonuc.tamam) { await pg.query("reset role"); olcum = olc ? await olc() : null; } } catch (e) { olcum = { olcumHatasi: String(e.message).slice(0, 120) }; }
  await pg.query("rollback");
  return { ...sonuc, olcum };
}
const SURUM = (require("fs").readFileSync(require("path").join(__dirname, "..", "..", "src", "015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const rpc = (ad, p) => pg.query(`select public.${ad}($1::jsonb) r`, [JSON.stringify(p)]).then((x) => x.rows[0].r);
const oku = (tablo) => pg.query("select public.teklif_oku($1) r", [tablo]).then((x) => x.rows[0].r[0]);
const IM = {};
// 947 (M7b4 §8i): teklif / fatura satırı oturumlu kullanıcıya DOĞRUDAN (lst_kayit) dönmez; imza istemcinin yoluyla (teklif_oku imzalar) okunur.
const imza = async (id) => IM[id] || (await pg.query("select public.teklif_oku('teklifler') r")).rows[0].r[0].imzalar[id];
const cevirP = async (tid, o = {}) => ({ teklif_id: tid, imza: await imza(tid), siparis_id: "k19-sip-" + tid, siparis_no: "SAT-K19-" + tid, kalem_idler: ["k19-k-" + tid + "-a", "k19-k-" + tid + "-b"], tarih: "2026-12-17", olusturan: "K19", ...o });
const siparisOlc = async (sid) => ({
  sip: (await pg.query("select count(*)::int n, max(cari_id) c, max(ek::text) ek from public.siparisler where id=$1", [sid])).rows[0],
  kalem: (await pg.query("select id, fiyat::text f, miktar::text m, para_birimi, ek::text from public.siparis_kalemleri where siparis_id=$1 order by sira", [sid])).rows,
  not_: (await pg.query("select not_metni n from public.siparisler where id=$1", [sid])).rows[0],
  tek: (await pg.query("select veri->>'durum' d, veri->>'siparisId' s from public.lst_kayit where tablo='teklifler' and id=$1", [sid.replace("k19-sip-", "")])).rows[0] });
const icerir = (x, ...a) => { const s = JSON.stringify(x); return a.some((k) => s.includes(String(k))); };

async function main() {
  console.log(`# K19 — teklif/fatura sunucu yolları; şablon ${SABLON}; istemci ${SURUM}`);
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${j(Object.values(K))}::jsonb), '{girisAktifMi}', 'true') where id = 'tekil'`);
  sql(`set session_replication_role = replica;
    insert into public.cariler (id, unvan, tip, ek) values ('k19-cari', 'K19 Müşteri', 'Müşteri', '{}') on conflict do nothing;
    insert into public.lst_kayit (tablo, id, veri) values ${["t1", "t2", "t3", "t4", "t5", "t6"].map((i) => `('teklifler', '${i}', ${j(teklif(i))})`).join(", ")},
      ('teklifler', 't-fiyatsiz', ${j(teklif("t-fiyatsiz", { kalemler: [{ id: "tf1", urunAd: "x", miktar: 3, paraBirimi: "TRY" }] }))}),
      ('teklifler', 't-carisiz', ${j(teklif("t-carisiz", { cariId: "" }))}),
      ('faturalar', 'f1', ${j(fatura("f1"))});
    set session_replication_role = origin;`);
  pg = new Client({ host: process.env.PGHOST || "localhost", user: process.env.PGUSER || "postgres", database: DB });
  await pg.connect();
  for (const r of (await pg.query("select id, (extract(epoch from guncelleme)*1000000)::bigint::text i from public.lst_kayit where tablo='teklifler'")).rows) IM[r.id] = r.i;
  const GORUR = { yon: true, cg: false, s: true, a: false, t: true, ys: true };
  const FGORUR = { yon: true, cg: false, s: false, a: false, t: true, ys: false };

  // R: okuma (teklif_oku), doğrudan okuma kapalı
  for (const kim of SIR) {
    const d = await dene(kim, () => oku("teklifler"));
    const v = d.tamam ? d.r.veri : null;
    const t1 = v && v.find((x) => x.id === "t1");
    const sizdi = d.tamam && icerir(d.r, FIYAT, "GIZLI-NOT-K19", "KALEM-NOT", "33.3");
    kayit({ grup: "R1", kim, ad: "teklif_oku", tamam: d.tamam, kayit: v && v.length, gorur: GORUR[kim], sizdi, gizliAlanlar: t1 && t1.gizliAlanlar },
      d.tamam && v.length === 8 && (GORUR[kim] ? !!sizdi && t1.kalemler[0].birimFiyat === FIYAT : !sizdi && t1.gizliAlanlar.includes("fiyat") && t1.kalemler[0].gizliAlanlar.includes("fiyat") && t1.kalemler[0].miktar === 4 && t1.cariId === "k19-cari"));
    const df = await dene(kim, () => oku("faturalar"));
    const fs = df.tamam && icerir(df.r, "FATURA-GIZLI-NOT", "33.3");
    kayit({ grup: "R2", kim, ad: "fatura teklif_oku", tamam: df.tamam, gorur: FGORUR[kim], sizdi: fs },
      df.tamam && (FGORUR[kim] ? !!fs : !fs));
    for (const [ad, q] of [["lst_belge(teklifler)", "select public.lst_belge('teklifler')"], ["lst_belge(faturalar)", "select public.lst_belge('faturalar')"],
      ["view teklifler", "select * from public.teklifler"], ["view faturalar", "select * from public.faturalar"],
      ["tablo lst_kayit teklifler", "select * from public.lst_kayit where tablo='teklifler'"]]) {
      const x = await dene(kim, () => pg.query(q));
      const satir = x.tamam ? x.r.rows.length : 0;
      // doğrudan tablo: RLS, görmeyene 0 satır; görene de ham okuma yolu kapalı DEĞİL (tablo okuması yetkiliye açık). Beklenen: görmeyen sızdırmaz.
      const sz = x.tamam && icerir(x.r.rows, FIYAT, "GIZLI-NOT-K19", "FATURA-GIZLI-NOT");
      const beklenen = ad.startsWith("tablo") ? (GORUR[kim] ? true : satir === 0) : (!x.tamam && x.kod === "42501");
      kayit({ grup: "R3", kim, ad, tamam: x.tamam, kod: x.kod, satir, sizdi: sz }, beklenen && (ad.startsWith("tablo") ? (GORUR[kim] || !sz) : true));
    }
  }

  // Y: lst_yaz — görmeyen var olan kaydı yazamaz/iptal edemez; yeni kayıt serbest; görenin yazması imza döner
  for (const kim of SIR) {
    const m = await dene(kim, () => rpc("lst_yaz", { tablo: "teklifler", kayitlar: [{ id: "t2", veri: { ...teklif("t2"), durum: "Beklemede" } }] }));
    kayit({ grup: "Y1", kim, ad: "var olan teklifi yaz", tamam: m.tamam, kod: m.kod, imza: m.tamam && !!(m.r.imzalar || {}).t2 }, GORUR[kim] ? m.tamam && !!m.r.imzalar.t2 : !m.tamam && m.kod === "KR168");
    const ip = await dene(kim, () => rpc("lst_yaz", { tablo: "teklifler", kayitlar: [], iptal: ["t3"] }));
    kayit({ grup: "Y2", kim, ad: "var olan teklifi iptal et", tamam: ip.tamam, kod: ip.kod }, GORUR[kim] ? ip.tamam : !ip.tamam && ip.kod === "KR168");
    const yn = await dene(kim, () => rpc("lst_yaz", { tablo: "teklifler", kayitlar: [{ id: "yeni-" + kim, veri: teklif("yeni-" + kim) }] }), async () => (await pg.query("select count(*)::int n from public.lst_kayit where id=$1", ["yeni-" + kim])).rows[0].n);
    kayit({ grup: "Y3", kim, ad: "yeni teklif yaz", tamam: yn.tamam, kod: yn.kod, sonra: yn.olcum }, yn.tamam && yn.olcum === 1);
    const fy = await dene(kim, () => rpc("lst_yaz", { tablo: "faturalar", kayitlar: [{ id: "f1", veri: { ...fatura("f1"), not: "x" } }] }));
    kayit({ grup: "Y4", kim, ad: "var olan faturayı yaz", tamam: fy.tamam, kod: fy.kod }, FGORUR[kim] ? fy.tamam : !fy.tamam && fy.kod === "KR168");
  }

  // A: arşiv / çöp (silinen_arsiv + cop_oku): görmeyene maskeli; iptal edilen teklif arşive düşer
  for (const kim of ["cg", "s", "yon"]) {
    const d = await dene(null, async () => {
      await rpc("lst_yaz", { tablo: "teklifler", kayitlar: [], iptal: ["t4"] }).catch(() => null);
      await pg.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)", [JSON.stringify({ role: "authenticated", email: K[kim].eposta, sub: "00000000-0000-0000-0000-000000001999" }), JSON.stringify({ "x-atolye-surum": SURUM })]);
      await pg.query("set local role authenticated");
      return { arsiv: await pg.query("select public.arsiv_oku('lst_kayit') r").then((x) => x.rows[0].r), cop: await pg.query("select public.cop_oku() r").then((x) => x.rows[0].r) };
    });
    const sz = d.tamam && icerir(d.r, FIYAT, "GIZLI-NOT-K19", "KALEM-NOT");
    const var_ = d.tamam && icerir(d.r, "T-t4");
    kayit({ grup: "A1", kim, ad: "arşiv + çöp (iptal edilmiş teklif)", tamam: d.tamam, kod: d.kod, kayitGorunur: !!var_, sizdi: sz }, d.tamam && (GORUR[kim] ? true : !sz));
  }
  // A2: arşiv satırını elle kur (iki zarf biçimi) ve oku — görmeyene maskeli
  for (const kim of ["cg", "s"]) {
    const d = await dene(null, async () => {
      await pg.query("set session_replication_role = replica");
      await pg.query("insert into public.silinen_arsiv (tablo, islem, satir_id, veri) values ('lst_kayit', 'DELETE', 'a-t1', $1::jsonb)", [JSON.stringify({ tablo: "teklifler", id: "t1", veri: teklif("t1") })]);
      await pg.query("insert into public.silinen_arsiv (tablo, islem, satir_id, veri) values ('lst_kayit', 'DELETE', 'a-f1', $1::jsonb)", [JSON.stringify({ tablo: "faturalar", id: "f1", veri: fatura("f1") })]);
      await pg.query("set session_replication_role = origin");
      await pg.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)", [JSON.stringify({ role: "authenticated", email: K[kim].eposta, sub: "00000000-0000-0000-0000-000000001998" }), JSON.stringify({ "x-atolye-surum": SURUM })]);
      await pg.query("set local role authenticated");
      return pg.query("select public.arsiv_oku('lst_kayit') r").then((x) => x.rows[0].r);
    });
    const g = d.tamam && icerir(d.r, "T-t1");
    const sz = d.tamam && icerir(d.r, FIYAT, "GIZLI-NOT-K19", "FATURA-GIZLI-NOT", "33.3");
    kayit({ grup: "A2", kim, ad: "arşiv (elle kurulu satırlar)", tamam: d.tamam, kod: d.kod, satirGorunur: !!g, sizdi: sz }, d.tamam && !!g && (GORUR[kim] ? true : !sz));
  }

  // D: dönüşüm
  for (const kim of SIR) {
    const tid = "t1";
    const p = await cevirP(tid);
    const d = await dene(kim, () => rpc("teklif_siparise_cevir", p), () => siparisOlc("k19-sip-" + tid));
    const beklenenOk = kim !== "ys";   // ys: siparis kaydetme yetkisi yok
    const f = d.olcum && d.olcum.kalem;
    const okSonuc = d.tamam && d.olcum.sip.n === 1 && f.length === 2 && f[0].f === String(FIYAT) && f[0].m === "4" && f[1].f === "0" && f[0].ek.includes('"kdvOrani": 10') && d.olcum.tek.d === "Siparişe dönüştü" && d.olcum.sip.c === "k19-cari";
    const notOk = d.tamam && (GORUR[kim] ? d.olcum.not_.n === "GIZLI-NOT-K19" && f[0].ek.includes("KALEM-NOT") : d.olcum.not_.n === null && !f[0].ek.includes("KALEM-NOT"));
    const yanitSizdi = d.tamam && icerir(d.r, FIYAT);
    kayit({ grup: "D1", kim, ad: "dönüşüm (fiyat kaynak belgeden)", tamam: d.tamam, kod: d.kod, ileti: d.tamam ? undefined : d.ileti, kalem: f && f.map((x) => x.f), notOk, yanitSizdi },
      beklenenOk ? okSonuc && !yanitSizdi && notOk : !d.tamam && d.kod === "42501");
  }
  // D2: ret yolları (kim = görmeyen cg; hepsi "Hiçbir şey değişmedi")
  const RET = [
    ["D2a bayat imza", "t2", async () => ({ imza: "1" }), "KR169"],
    ["D2b fiyatsız kalem", "t-fiyatsiz", async () => ({ kalem_idler: ["x1"] }), "KR170"],
    ["D2c carisiz", "t-carisiz", async () => ({}), "KR171"],
    ["D2d bilinmeyen teklif", "yok", async () => ({ imza: "1" }), "KR171"],
    ["D2e eksik kalem kimliği", "t3", async () => ({ kalem_idler: ["a"] }), "22023"],
    ["D2f sipariş numarası çakışması", "t5", async () => ({ siparis_no: "SAT-K19-ONCE" }), "KR171"],
  ];
  for (const [ad, tid, ek, kod] of RET) {
    for (const kim of ["cg", "yon"]) {
      let p;
      const d = await dene(kim, async () => {
        await pg.query("reset role");
        await pg.query("insert into public.siparisler (id, siparis_no, tip, cari_id, durum, tarih) values ('k19-once', 'SAT-K19-ONCE', 'Satış', 'k19-cari', 'Bekliyor', '2026-12-17')");
        await pg.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)", [JSON.stringify({ role: "authenticated", email: K[kim].eposta, sub: "00000000-0000-0000-0000-000000001997" }), JSON.stringify({ "x-atolye-surum": SURUM })]);
        await pg.query("set local role authenticated");
        p = { ...(tid === "yok" ? { teklif_id: "yok", imza: "1", siparis_id: "k19-sip-yok", siparis_no: "SAT-YOK", kalem_idler: ["a", "b"] } : await cevirP(tid)), ...(await ek(tid)) };
        return rpc("teklif_siparise_cevir", p);
      }, null);
      // Ret sonrası "hiçbir şey değişmedi" ayrıca ölçülür (aşağıda D3).
      kayit({ grup: ad.split(" ")[0], kim, ad, tamam: d.tamam, kod: d.kod, ileti: d.ileti }, !d.tamam && d.kod === kod);
    }
  }
  // D3: ret sonrası yan etki yok — fiyatsız teklif reddedilince sipariş/kalem/durum değişmemiş
  {
    await pg.query("begin");
    await pg.query("savepoint s1");
    let hata;
    try { await rpc("teklif_siparise_cevir", await cevirP("t-fiyatsiz", { kalem_idler: ["x1"] })); } catch (e) { hata = e.code; }
    await pg.query("rollback to savepoint s1");
    const n = (await pg.query("select (select count(*) from public.siparisler where id like 'k19-sip-%')::int s, (select veri->>'durum' from public.lst_kayit where id='t-fiyatsiz') d")).rows[0];
    await pg.query("rollback");
    kayit({ grup: "D3", ad: "KR170 sonrası: sipariş yok, teklif durumu aynı", kod: hata, sonra: n }, hata === "KR170" && n.s === 0 && n.d === "Bekliyor");
  }
  // D4: iki kez dönüşüm / kayıp yanıt sonrası yeniden gönderim (aynı kimlikler) — ikinci çağrı reddedilir, kopya yok
  for (const kim of ["cg", "s"]) {
    const d = await dene(kim, async () => {
      const p = await cevirP("t6");
      await rpc("teklif_siparise_cevir", p);
      const ikinci = await pg.query("savepoint x").then(() => rpc("teklif_siparise_cevir", { ...p, imza: p.imza })).catch(async (e) => { await pg.query("rollback to savepoint x"); return { hata: e.code }; });
      const ucuncu = await pg.query("savepoint y").then(() => rpc("teklif_siparise_cevir", { ...p, imza: "1", siparis_id: "baska", siparis_no: "SAT-BASKA", kalem_idler: ["q1", "q2"] })).catch(async (e) => { await pg.query("rollback to savepoint y"); return { hata: e.code }; });
      return { ikinci, ucuncu };
    }, async () => (await pg.query("select (select count(*) from public.siparisler where id like 'k19-sip-t6%' or id='baska')::int s, (select count(*) from public.siparis_kalemleri where siparis_id like 'k19-sip-t6%')::int k")).rows[0]);
    kayit({ grup: "D4", kim, ad: "yeniden gönderim / ikinci dönüşüm", tamam: d.tamam, sonuc: d.tamam ? d.r : d.kod, sonra: d.olcum }, d.tamam && (d.r.ikinci.tekrar === true || d.r.ikinci.hata === "KR171") && d.olcum.s === 1 && d.olcum.k === 2);
  }
  // D5: yazma sonrası imza — görmeyen kullanıcının teklifi görenin yazması imzayı değiştirir; eski imza bayat
  {
    const d = await dene("s", async () => {
      const eski = await imza("t5");
      await new Promise((r) => setTimeout(r, 20));
      delete IM.t5;
      const w = await rpc("lst_yaz", { tablo: "teklifler", kayitlar: [{ id: "t5", veri: { ...teklif("t5"), tarih: "2026-12-18" } }] });
      const yeni = w.imzalar.t5;
      let bay = null; await pg.query("savepoint z");
      try { await rpc("teklif_siparise_cevir", { ...(await cevirP("t5")), imza: eski }); } catch (e) { bay = e.code; await pg.query("rollback to savepoint z"); }
      const tamam = await rpc("teklif_siparise_cevir", { ...(await cevirP("t5")), imza: yeni });
      return { eskiDegisti: eski !== yeni, bay, tamam: tamam.siparis_no };
    });
    kayit({ grup: "D5", ad: "yazma sonrası yeni imza geçerli, eskisi bayat", tamam: d.tamam, kod: d.kod, ileti: d.ileti, sonuc: d.r }, d.tamam && d.r.eskiDegisti && d.r.bay === "KR169" && d.r.tamam === "SAT-K19-t5");
  }
  // S: sipariş fiyatı hâlâ görmeyene maskeli (M7b2 korunuyor): dönüşümle gelen kalemin fiyatı cg'ye okunmaz
  {
    const d = await dene("cg", async () => {
      await pg.query("reset role");
      await pg.query("set session_replication_role = origin");
      await pg.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: K.cg.eposta, sub: "00000000-0000-0000-0000-000000001996" })]);
      await pg.query("set local role authenticated");
      await rpc("teklif_siparise_cevir", await cevirP("t6"));
      return pg.query("select public.siparis_kalemleri_oku(100, 0, null) r").then((x) => x.rows[0].r).catch((e) => ({ hata: e.message.slice(0, 80) }));
    });
    kayit({ grup: "S1", ad: "dönüşüm sonrası cg sipariş kalem fiyatını görmez", tamam: d.tamam, kod: d.kod, ileti: d.ileti, ornek: d.tamam && JSON.stringify(d.r).slice(0, 120), sizdi: d.tamam && icerir(d.r, FIYAT) }, d.tamam && !icerir(d.r, FIYAT));
  }
  // B: bayrak kapalıyken eski davranış (kapatma geri alınabilir; okuma açılır)
  {
    const d = await dene(null, async () => {
      await pg.query("select public.mali_gizlilik_ayarla('teklif', false)");
      await pg.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)", [JSON.stringify({ role: "authenticated", email: K.cg.eposta, sub: "00000000-0000-0000-0000-000000001995" }), JSON.stringify({ "x-atolye-surum": SURUM })]);
      await pg.query("set local role authenticated");
      const v = await pg.query("select public.lst_belge('teklifler') r").then((x) => x.rows[0].r);
      return icerir(v, FIYAT);
    });
    kayit({ grup: "B1", ad: "bayrak kapalı: görmeyen eskisi gibi okur (kapalıyken gizlilik yok)", tamam: d.tamam, kod: d.kod, okur: d.r }, d.tamam && d.r === true);
  }
  await pg.end();
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database ${DB}`)}`);
  console.log(`# SONUÇ geçen ${gecen} kalan ${kalan}`);
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB}`)}`); } catch (x) {} process.exit(2); });
