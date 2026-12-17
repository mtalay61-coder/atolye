#!/usr/bin/env node
// K21 — İŞLEM İZİ: SUNUCU YOLLARI (dilim 6; M7b4; YALNIZ YEREL PG). Plan: wplan stok-v2/tasarim/238 §3.4, 229 K-A4-5, ölçüt A4-O4.
// Kullanıcı (17 Aralık): "işlemi yapan kişi sunucunun doğruladığı sabit kullanıcı kimliğinden alınsın; istemciden gönderilen ad veya kullanıcı
// kimliği güvenilir sayılmasın. İz kaydı yapılan işlemle birlikte yazılsın. Geçmiş görme yetkisi, gizli tutar ve açıklamaları açmasın."
// YÖNTEM: k19 gibi — her deneme kendi işleminde, hesap JWT'siyle (`authenticated`), sonra GERİ ALINIR. Taban: M7b4 kurulu temiz kurulum kopyası
// (K21_SABLON, varsayılan tk_m7b4). Yerel taban; canlıya hizalı SAYILMAZ.
const { execSync } = require("child_process");
const { Client } = require("pg");
const SABLON = process.env.K21_SABLON || "tk_m7b4";
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const DB = `k21_${process.pid}`;
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const j = (x) => tirnak(JSON.stringify(x));
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo"];
const yetki = (fiyat) => ({ ...Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true }])), ...(fiyat ? { fiyat } : {}) });
const TAM = { cariGor: true, alisGor: true, satisGor: true };
const K = {
  yon: { id: "k21-y", ad: "Yönetici Kişi", kullaniciAdi: "Yönetici Kişi", eposta: "k21yon@atolye.local", rol: "Yönetici", yetkiler: yetki() },
  g: { id: "k21-g", ad: "Yalnız Geçmiş", kullaniciAdi: "Yalnız Geçmiş", eposta: "k21g@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ gecmisGor: true }) },
  s: { id: "k21-s", ad: "Satış Kişi", kullaniciAdi: "Satış Kişi", eposta: "k21s@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ satisGor: true }) },
  sg: { id: "k21-sg", ad: "Satış Geçmiş", kullaniciAdi: "Satış Geçmiş", eposta: "k21sg@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ satisGor: true, gecmisGor: true }) },
  t: { id: "k21-t", ad: "Tam Kişi", kullaniciAdi: "Tam Kişi", eposta: "k21t@atolye.local", rol: "Kullanıcı", yetkiler: yetki(TAM) },
  tg: { id: "k21-tg", ad: "Tam Geçmiş", kullaniciAdi: "Tam Geçmiş", eposta: "k21tg@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ ...TAM, gecmisGor: true }) },
  cg: { id: "k21-cg", ad: "Cari Geçmiş", kullaniciAdi: "Cari Geçmiş", eposta: "k21cg@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ cariGor: true, gecmisGor: true }) },
};
const SIR = Object.keys(K);
const GEC = { yon: true, g: true, s: false, sg: true, t: false, tg: true, cg: true };   // gecmis izni
const TGOR = { yon: true, g: false, s: true, sg: true, t: true, tg: true, cg: false };   // teklifi görür (satış)
const CGOR = { yon: true, g: false, s: false, sg: false, t: true, tg: true, cg: true };  // cari → gunluk kapsam 'siparis' metni
const FIYAT = 7654321.12;
const teklif = (id, o = {}) => ({ id, teklifNo: "T-" + id, cariId: "k21-cari", durum: "Bekliyor", tarih: "2026-12-17", not: "GIZLI-NOT-K21", olusturan: "Eski Ad",
  kayitParaBirimi: "TRY", kalemler: [{ id: id + "-1", urunId: "k21-u", urunAd: "K21 Ürün", renk: "Siyah", beden: "40", miktar: 4, birimFiyat: FIYAT, paraBirimi: "TRY", not: "KALEM-NOT" }], ...o });
let gecen = 0; let kalan = 0;
function kayit(s, ok) { if (ok === true) gecen += 1; else { kalan += 1; s.SORUN = "beklenmeyen sonuç"; } console.log(JSON.stringify(s)); }
let pg;
const SURUM = (require("fs").readFileSync(require("path").join(__dirname, "..", "..", "src", "015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
async function oturum(kim, sira) {
  await pg.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
    [JSON.stringify({ role: "authenticated", email: kim === "hayalet" ? "hayalet@atolye.local" : K[kim].eposta, sub: `00000000-0000-0000-0000-0000000021${String(sira).padStart(2, "0")}` }), JSON.stringify({ "x-atolye-surum": SURUM })]);
  await pg.query("set local role authenticated");
}
async function dene(kim, fn, olc) {
  await pg.query("begin");
  let sonuc; let olcum = null;
  try {
    if (kim) await oturum(kim, kim === "hayalet" ? 90 : SIR.indexOf(kim));
    sonuc = { tamam: true, r: await fn() };
  } catch (e) { sonuc = { tamam: false, kod: e.code, ileti: String(e.message).slice(0, 140) }; }
  try { if (sonuc.tamam && olc) { await pg.query("reset role"); olcum = await olc(); } } catch (e) { olcum = { olcumHatasi: String(e.message).slice(0, 120) }; }
  await pg.query("rollback");
  return { ...sonuc, olcum };
}
const rpc = (ad, p) => pg.query(`select public.${ad}($1::jsonb) r`, [JSON.stringify(p)]).then((x) => x.rows[0].r);
const q1 = (s, a) => pg.query(s, a).then((x) => x.rows);
const icerir = (x, ...a) => { const s = JSON.stringify(x); return a.some((k) => s.includes(String(k))); };
const SAHTE = "SAHTE-AD-ISTEMCI";
const logYaz = (id, kapsam = "oturum", eylem = "deneme") => q1("insert into public.gunluk (id, zaman, kullanici_id, kullanici_ad, eylem, kapsam, ayrinti) values ($1, now()::text, 'sahte-id', $2, $3, $4, '{}')", [id, SAHTE, eylem, kapsam]);

async function main() {
  console.log(`# K21 — işlem izi sunucu yolları; şablon ${SABLON}; istemci ${SURUM}`);
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${j(Object.values(K))}::jsonb), '{girisAktifMi}', 'true') where id = 'tekil'`);
  sql(`set session_replication_role = replica;
    insert into public.cariler (id, unvan, tip, ek) values ('k21-cari', 'K21 Müşteri', 'Müşteri', '{}') on conflict do nothing;
    insert into public.lst_kayit (tablo, id, veri) values ('teklifler', 't1', ${j(teklif("t1"))}), ('teklifler', 't2', ${j(teklif("t2"))}),
      ('teklifler', 't3', ${j(teklif("t3", { olusturan: undefined }))}), ('teklifler', 't-fiyatsiz', ${j(teklif("t-fiyatsiz", { kalemler: [{ id: "tf1", urunAd: "x", miktar: 3, paraBirimi: "TRY" }] }))}),
      ('faturalar', 'f1', ${j({ id: "f1", fisNo: "FIS-f1", cariId: "k21-cari", durum: "Taslak", kullanici: "Eski Fatura Kişisi", not: "FATURA-GIZLI-NOT" })});
    insert into public.gunluk (id, zaman, kullanici_id, kullanici_ad, eylem, kapsam, ayrinti) values
      ('g-eski-sip', '2026-12-16T10:00:00Z', 'k21-y', 'Eski Ad Satırı', 'Sipariş değişti: satış fiyatı: 1 → 2', 'siparis', '{"degisiklikler":"satış fiyatı: 1 → 2"}'),
      ('g-eski-oturum', '2026-12-16T11:00:00Z', 'k21-s', 'Eski Satış Kişi', 'Giriş yapıldı', 'oturum', '{}'),
      ('g-eski-s', '2026-12-16T12:00:00Z', 'k21-s', 'Eski Satış Kişi', 'Sipariş açıldı', 'siparis', '{}');
    set session_replication_role = origin;`);
  pg = new Client({ host: process.env.PGHOST || "localhost", user: process.env.PGUSER || "postgres", database: DB });
  await pg.connect();
  const im = {}; for (const r of await q1("select id, (extract(epoch from guncelleme)*1000000)::bigint::text i from public.lst_kayit where tablo='teklifler'")) im[r.id] = r.i;

  // A: gunluk yazma — istemci adı / kimliği yok sayılır
  for (const kim of [...SIR, "hayalet"]) {
    const d = await dene(kim, () => logYaz("a-" + kim), async () => (await q1("select kullanici_id, kullanici_ad from public.gunluk where id=$1", ["a-" + kim]))[0]);
    const beklenenAd = kim === "hayalet" ? null : K[kim].kullaniciAdi; const beklenenId = kim === "hayalet" ? null : K[kim].id;
    kayit({ grup: "A1", kim, ad: "istemci adı / kimliği yok sayıldı, sunucu kimliği yazıldı", tamam: d.tamam, kod: d.kod, yazilan: d.olcum },
      d.tamam && d.olcum.kullanici_ad === beklenenAd && d.olcum.kullanici_id === beklenenId && !icerir(d.olcum, SAHTE, "sahte-id"));
  }
  {
    const d = await dene(null, () => logYaz("a-servis"), async () => (await q1("select kullanici_id, kullanici_ad from public.gunluk where id='a-servis'"))[0]);
    kayit({ grup: "A2", ad: "JWT'siz / servis yolu değişmez (verilen değer kalır)", tamam: d.tamam, yazilan: d.olcum }, d.tamam && d.olcum.kullanici_ad === SAHTE);
  }
  {
    const d = await dene("t", async () => { await logYaz("a-up"); await q1("update public.gunluk set kullanici_ad=$1, kullanici_id='x' where id='a-up'", [SAHTE]); },
      async () => (await q1("select kullanici_id, kullanici_ad from public.gunluk where id='a-up'"))[0]);
    kayit({ grup: "A3", ad: "UPDATE ile kimlik değiştirilemez", tamam: d.tamam, kod: d.kod, yazilan: d.olcum, ileti: d.ileti }, d.tamam && d.olcum.kullanici_ad === K.t.kullaniciAdi);
  }
  {
    const d = await dene("tg", () => q1("select kullanici_ad from public.gunluk limit 1"));
    kayit({ grup: "A4", ad: "doğrudan REST: kullanici_ad sütunu okunamaz (gunluk_oku atlanamaz)", tamam: d.tamam, kod: d.kod }, !d.tamam && d.kod === "42501");
    const e = await dene("tg", () => q1("select kullanici_id from public.gunluk limit 1"));
    kayit({ grup: "A5", ad: "doğrudan REST: kullanici_id sütunu okunamaz", tamam: e.tamam, kod: e.kod }, !e.tamam && e.kod === "42501");
    const f = await dene("s", () => q1("select id, zaman, kapsam from public.gunluk limit 1"));
    kayit({ grup: "A6", ad: "öteki sütunlar (id/zaman/kapsam) hâlâ okunur", tamam: f.tamam, kod: f.kod }, f.tamam);
  }

  // B: gunluk_oku — A4-O4 matrisi
  for (const kim of SIR) {
    const d = await dene(kim, async () => ({ v2: (await q1("select public.gunluk_oku(300) r"))[0].r }),
      async () => (await q1("select public.gunluk_oku__m7b4(300) r"))[0].r);
    const v = d.tamam ? d.r.v2 : [];
    const sat = (id) => v.find((x) => x.id === id) || {};
    const sip = sat("g-eski-sip"); const otr = sat("g-eski-oturum"); const ben = sat("g-eski-s");
    const adSip = sip.kullanici_ad; const adOtr = otr.kullanici_ad;
    // belgeyi gören (cari ∨ açık kapsam) ∧ gecmis → ad; aksi null
    const beklSip = GEC[kim] && CGOR[kim] ? "Eski Ad Satırı" : null;
    const beklOtr = GEC[kim] ? "Eski Satış Kişi" : null;
    const eposta = icerir(v, "@atolye.local", "@test", "@");
    // eylem / ayrıntı maskesi gecmis'ten bağımsız: M7b3 gövdesi ile aynı
    const ayni = d.tamam && JSON.stringify(v.map((x) => ({ id: x.id, eylem: x.eylem, ayrinti: x.ayrinti }))) === JSON.stringify(d.olcum.map((x) => ({ id: x.id, eylem: x.eylem, ayrinti: x.ayrinti })));
    kayit({ grup: "B1", kim, ad: "gunluk_oku kişi alanı (A4-O4)", tamam: d.tamam, kod: d.kod, sipAd: adSip, oturumAd: adOtr, benBayragi: ben.ben, epostaVar: eposta, eylemAyni: ayni, ileti: d.ileti },
      d.tamam && adSip === (beklSip === null ? null : beklSip) && adOtr === (beklOtr === null ? null : beklOtr) && !eposta && ayni
        && ben.ben === (kim === "s") && sip.ben === (kim === "yon") && (beklSip === null ? sip.kullanici_id === null : sip.kullanici_id === "k21-y"));
    // gecmis tutar / açıklama açmaz: gecmis olup cari olmayan 'g' / 'sg' siparis satırında ayrıntı gizli kalır
    if (GEC[kim] && !CGOR[kim] && kim !== "yon") {
      kayit({ grup: "B2", kim, ad: "gecmis izni var, cari yok: eylem '(ayrıntı gizli)', ayrıntı boş, ad boş", tamam: d.tamam, eylem: sip.eylem, ayrinti: sip.ayrinti, ad: sip.kullanici_ad },
        d.tamam && sip.eylem === "(ayrıntı gizli)" && (sip.ayrinti === null) && sip.kullanici_ad === null && !icerir(v, "1 → 2"));
    }
  }

  // C: teklif → sipariş dönüşümü: istemci adı yok, iz aynı işlemde
  const cevirP = (tid, o = {}) => ({ teklif_id: tid, imza: im[tid], siparis_id: "k21-sip-" + tid, siparis_no: "SAT-K21-" + tid, kalem_idler: ["k21-k-" + tid + "-a"], olusturan: SAHTE, ...o });
  for (const kim of ["tg", "s", "t"]) {
    const d = await dene(kim, () => rpc("teklif_siparise_cevir", cevirP("t1")),
      async () => ({ iz: await q1("select kullanici_id, kullanici_ad, eylem, kapsam, ayrinti::text a from public.gunluk where ayrinti->>'sunucu'='true'"),
                     ek: (await q1("select ek::text e from public.siparisler where id='k21-sip-t1'"))[0], n: (await q1("select count(*)::int n from public.gunluk where eylem like 'Teklif siparişe dönüştü%'"))[0].n }));
    const iz = d.olcum && d.olcum.iz && d.olcum.iz[0];
    kayit({ grup: "C1", kim, ad: "dönüşüm: iz sunucu kimliğiyle, aynı işlemde; istemci adı yok; tutar yok", tamam: d.tamam, kod: d.kod, ileti: d.ileti, iz: iz && { id: iz.kullanici_id, ad: iz.kullanici_ad, eylem: iz.eylem, kapsam: iz.kapsam } },
      d.tamam && d.olcum.n === 1 && iz.kullanici_id === K[kim].id && iz.kullanici_ad === K[kim].kullaniciAdi && iz.kapsam === "siparis" && iz.eylem === "Teklif siparişe dönüştü: T-t1 → SAT-K21-t1"
        && !icerir(d.olcum, SAHTE, String(FIYAT), "GIZLI-NOT", "KALEM-NOT") && !/olusturan/.test(d.olcum.ek.e));
  }
  {
    const d = await dene("tg", async () => { const a = await rpc("teklif_siparise_cevir", cevirP("t1")); const im2 = a.imza; const b = await rpc("teklif_siparise_cevir", cevirP("t1", { imza: im2 })); return { a, b }; },
      async () => (await q1("select count(*)::int n from public.gunluk where eylem like 'Teklif siparişe dönüştü%'"))[0].n);
    kayit({ grup: "C2", ad: "aynı kimliklerle yeniden gönderim: ikinci iz yazılmaz", tamam: d.tamam, kod: d.kod, ileti: d.ileti, tekrar: d.tamam && d.r.b.tekrar, izSayisi: d.olcum }, d.tamam && d.r.b.tekrar === true && d.olcum === 1);
  }
  {
    const d = await dene("tg", () => rpc("teklif_siparise_cevir", cevirP("t-fiyatsiz", { imza: im["t-fiyatsiz"] })));
    kayit({ grup: "C3", ad: "ret edilen dönüşüm (KR170): iz yok", tamam: d.tamam, kod: d.kod }, !d.tamam && d.kod === "KR170");
    kayit({ grup: "C4", ad: "ret sonrası günlükte dönüşüm izi kalmadı (işlem geri alındı)", tamam: true, kalan: (await q1("select count(*)::int n from public.gunluk where eylem like 'Teklif siparişe dönüştü%'"))[0].n },
      (await q1("select count(*)::int n from public.gunluk where eylem like 'Teklif siparişe dönüştü%'"))[0].n === 0);
  }
  {
    // atomiklik: dönüşümden sonra aynı işlem geri alınırsa iz de kalmaz (ayrı işlem açıp sayımla)
    await pg.query("begin"); await oturum("tg", 5); await rpc("teklif_siparise_cevir", cevirP("t2")); await pg.query("rollback");
    const n = (await q1("select count(*)::int n from public.gunluk where ayrinti->>'sunucu'='true'"))[0].n;
    kayit({ grup: "C5", ad: "işlem geri alınınca iz de geri alınır (aynı işlem)", tamam: true, n }, n === 0);
  }

  // D: lst_yaz damgası (teklifler.olusturan / faturalar.kullanici)
  const yaz = (kim, tablo, kayitlar) => dene(kim, () => rpc("lst_yaz", { tablo, kayitlar }), async () => (await q1("select id, veri->>'olusturan' o, veri->>'kullanici' k from public.lst_kayit where tablo=$1", [tablo])).reduce((m, r) => ({ ...m, [r.id]: r }), {}));
  {
    const d = await yaz("tg", "teklifler", [{ id: "yeni1", veri: teklif("yeni1", { olusturan: SAHTE }) }]);
    kayit({ grup: "D1", ad: "yeni teklif: istemci olusturan yok sayılır, sunucu adı yazılır", tamam: d.tamam, kod: d.kod, ileti: d.ileti, o: d.olcum && d.olcum.yeni1 && d.olcum.yeni1.o }, d.tamam && d.olcum.yeni1.o === K.tg.kullaniciAdi);
    const e = await yaz("tg", "teklifler", [{ id: "t1", veri: teklif("t1", { olusturan: SAHTE }) }]);
    kayit({ grup: "D2", ad: "var olan teklif: saklı damga korunur", tamam: e.tamam, kod: e.kod, ileti: e.ileti, o: e.olcum && e.olcum.t1 && e.olcum.t1.o }, e.tamam && e.olcum.t1.o === "Eski Ad");
    const f = await yaz("tg", "teklifler", [{ id: "t1", veri: (({ olusturan, ...x }) => x)(teklif("t1")) }]);
    kayit({ grup: "D3", ad: "damgasız gönderilen var olan teklif: saklı damga düşmez", tamam: f.tamam, kod: f.kod, ileti: f.ileti, o: f.olcum && f.olcum.t1 && f.olcum.t1.o }, f.tamam && f.olcum.t1.o === "Eski Ad");
    const g = await yaz("tg", "teklifler", [{ id: "t3", veri: teklif("t3", { olusturan: SAHTE }) }]);
    kayit({ grup: "D4", ad: "damgasız eski kayıt: sahte damga eklenemez", tamam: g.tamam, kod: g.kod, ileti: g.ileti, o: g.olcum && g.olcum.t3 && g.olcum.t3.o }, g.tamam && g.olcum.t3.o === null);
    const h = await yaz("tg", "faturalar", [{ id: "fyeni", veri: { id: "fyeni", fisNo: "FIS-yeni", cariId: "k21-cari", durum: "Taslak", kullanici: SAHTE } }, { id: "f1", veri: { id: "f1", fisNo: "FIS-f1", cariId: "k21-cari", durum: "Taslak", kullanici: SAHTE } }]);
    kayit({ grup: "D5", ad: "fatura: yeni = sunucu adı, var olan = saklı değer", tamam: h.tamam, kod: h.kod, ileti: h.ileti, yeni: h.olcum && h.olcum.fyeni && h.olcum.fyeni.k, eski: h.olcum && h.olcum.f1 && h.olcum.f1.k },
      h.tamam && h.olcum.fyeni.k === K.tg.kullaniciAdi && h.olcum.f1.k === "Eski Fatura Kişisi");
  }

  // E: okuma — damga yalnız gecmis ∧ belgeyi gören
  for (const kim of SIR) {
    const d = await dene(kim, async () => ({ t: (await q1("select public.teklif_oku('teklifler') r"))[0].r[0].veri, f: (await q1("select public.teklif_oku('faturalar') r"))[0].r[0].veri }));
    const t1 = d.tamam && d.r.t.find((x) => x.id === "t1"); const f1 = d.tamam && d.r.f.find((x) => x.id === "f1");
    const gor = GEC[kim] && TGOR[kim]; const fgor = GEC[kim] && CGOR[kim] && K[kim].yetkiler.fiyat && (kim === "yon" || (K[kim].yetkiler.fiyat.alisGor && K[kim].yetkiler.fiyat.satisGor)) || kim === "yon";
    kayit({ grup: "E1", kim, ad: "teklif_oku: olusturan yalnız gecmis ∧ görür", tamam: d.tamam, kod: d.kod, ileti: d.ileti, olusturan: t1 && t1.olusturan, fatKullanici: f1 && f1.kullanici },
      d.tamam && (gor ? t1.olusturan === "Eski Ad" : !("olusturan" in t1)) && (fgor ? f1.kullanici === "Eski Fatura Kişisi" : !("kullanici" in f1)) && !icerir(d.r, "@atolye.local"));
    const a = await dene(null, async () => {
      await q1("set session_replication_role = replica");
      await q1("insert into public.silinen_arsiv (tablo, islem, satir_id, veri) values ('lst_kayit', 'DELETE', 'a-t1', $1::jsonb)", [JSON.stringify({ tablo: "teklifler", id: "t1", veri: teklif("t1") })]);
      await q1("insert into public.cop (id, tur, baslik, veri) values ('c-t1', 'teklif', 'T', $1::jsonb)", [JSON.stringify({ veri: teklif("t1") })]);
      await q1("insert into public.cop (id, tur, baslik, veri) values ('c-t2', 'teklif', 'T', $1::jsonb)", [JSON.stringify(teklif("t2"))]);
      await q1("set session_replication_role = origin");
      await oturum(kim, SIR.indexOf(kim));
      return { ar: (await q1("select public.arsiv_oku('lst_kayit') r"))[0].r, cop: (await q1("select public.cop_oku() r"))[0].r };
    });
    const arv = a.tamam && a.r.ar.find((x) => x.satir_id === "a-t1").veri.veri; const c1 = a.tamam && a.r.cop.find((x) => x.id === "c-t1").veri.veri; const c2 = a.tamam && a.r.cop.find((x) => x.id === "c-t2").veri;
    kayit({ grup: "E2", kim, ad: "arşiv + çöp (iki zarf): olusturan yalnız gecmis ∧ görür", tamam: a.tamam, kod: a.kod, ileti: a.ileti, arsiv: arv && arv.olusturan, cop1: c1 && c1.olusturan, cop2: c2 && c2.olusturan },
      a.tamam && [arv, c1, c2].every((x) => (gor ? x.olusturan === "Eski Ad" : !("olusturan" in x))) && !icerir(a.r, "@atolye.local"));
  }

  // F: gecmis tutar / açıklama açmaz — görmeyen teklifte, gecmis izniyle bile tutar / not yok
  {
    const d = await dene("g", async () => (await q1("select public.teklif_oku('teklifler') r"))[0].r[0].veri);
    kayit({ grup: "F1", ad: "yalnız gecmis izni: teklif tutarı / notu hâlâ gizli, damga da yok", tamam: d.tamam, kod: d.kod, sizdi: d.tamam && icerir(d.r, FIYAT, "GIZLI-NOT-K21", "KALEM-NOT"), damga: d.tamam && icerir(d.r, "Eski Ad") },
      d.tamam && !icerir(d.r, FIYAT, "GIZLI-NOT-K21", "KALEM-NOT", "Eski Ad"));
  }
  // G: gorebilir('gecmis') — varsayılan kapalı; geçersiz alan hâlâ ret
  {
    // gorebilir iç yardımcıdır (authenticated çağıramaz); oturum bağlamı korunarak sahip rolüyle ölçülür.
    for (const kim of SIR) {
      const d = await dene(kim, async () => 1, async () => (await q1("select public.gorebilir('gecmis') r"))[0].r);
      kayit({ grup: "G1", kim, ad: "gorebilir('gecmis') (varsayılan kapalı; Yönetici açık)", tamam: d.tamam, deger: d.olcum }, d.tamam && d.olcum === GEC[kim]);
    }
    const d = await dene("t", async () => 1, async () => q1("select public.gorebilir('baska')").catch((x) => ({ kod: x.code })));
    kayit({ grup: "G2", ad: "bilinmeyen alan hâlâ 22023", tamam: d.tamam, olcum: d.olcum }, d.tamam && d.olcum && d.olcum.kod === "22023");
    const e = await dene("t", () => q1("select public.iz_kisi()"));
    kayit({ grup: "G3", ad: "iz_kisi() istemciye açık değil", tamam: e.tamam, kod: e.kod }, !e.tamam && e.kod === "42501");
  }
  await pg.end();
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database ${DB}`)}`);
  console.log(`# SONUÇ geçen ${gecen} kalan ${kalan}`);
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB}`)}`); } catch (x) {} process.exit(2); });
