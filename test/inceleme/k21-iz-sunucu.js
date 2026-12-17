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
  // İ: KİMLİK OKUMA KAPANIŞI (dilim 6 dar kapanış). Kullanıcı (17 Aralık): "fis_listesi.iptalEden, silinen_arsiv.silen_eposta ve stk2_iz
  // okumalarını mevcut geçmiş ve belge görme kurallarıyla denetle. E-posta yanıtlara dönmesin; UUID de izinsiz kullanıcıya kimlik bilgisi
  // olarak açılmasın. Geçmiş görme iznini mali gizlilik bayrağından bağımsız uygula."
  // YÖNTEM: k21-iz-yuzey.js — her kimlik sütununa / belge damgasına TOHUM (e-posta, uuid, ad) yazılır; tohum e-posta bir kullanıcıya (adı
  // TOHUM.ad) ve auth.users'ta tohum uuid'e bağlanır (yerel taklitte auth.users yok: yalnız bu işlemde kurulur). Sonra rolün okuyabildiği
  // BÜTÜN ilişkiler + okuma işlevleri + stk2_iz taranır. Bayrak açık ve kapalı, dört rol. İşlem sonunda GERİ ALINIR.
  {
    const Y = require("./k21-iz-yuzey.js");
    const ROL = { s: "gecmis yok (satış + tam fiyat değil)", g: "yalnız gecmis (teklif fiyatı görmez)", tg: "gecmis + tam fiyat", yon: "Yönetici" };
    const ANAHTAR = ["işlev fis_listesi_oku", "işlev arsiv_oku", "işlev cop_oku", "işlev gunluk_oku", "işlev teklif_oku teklifler", "işlev teklif_oku faturalar"];
    for (const bayrak of [true, false]) {
      for (const kim of Object.keys(ROL)) {
        await pg.query("begin");
        let s; let t; let stk2 = []; let hata = null;
        try {
          await pg.query("set local session_replication_role = replica");
          s = await Y.tohumla(pg);
          await pg.query("set local session_replication_role = origin");
          await pg.query("create table if not exists auth.users (id uuid primary key, email text)");
          await pg.query("insert into auth.users (id, email) values ($1, $2) on conflict do nothing", [Y.TOHUM.uuid, Y.TOHUM.eposta]);
          await pg.query(`update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'`,
            [JSON.stringify([{ id: "k21-tohum", ad: Y.TOHUM.ad, kullaniciAdi: Y.TOHUM.ad, eposta: Y.TOHUM.eposta, rol: "Kullanıcı", yetkiler: yetki() }])]);
          await pg.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: K.yon.eposta })]);
          for (const tb of ["urunler", "cari", "siparis", "teklif"]) await pg.query("select public.mali_gizlilik_ayarla($1, $2)", [tb, bayrak]);
          for (const [tur, tablo] of Y.STK2_IZ_TURLERI) {
            for (const r of (await q1(`select id::text id from public.${tablo} where olusturan = $1::uuid limit 1`, [Y.TOHUM.uuid]))) stk2.push([`stk2_iz ${tur}`, `select public.stk2_iz('${tur}', '${r.id}') r`]);
          }
          await oturum(kim, SIR.indexOf(kim));
          t = await Y.tara(pg, stk2);
        } catch (e) { hata = String(e.message).slice(0, 140); }
        await pg.query("rollback");
        if (hata) { kayit({ grup: "İ1", bayrak, kim, ad: "tohum taraması kurulamadı", hata }, false); continue; }
        // 948 (kullanıcı, 17 Aralık: "Yönetici tam kullanıcı listesini görsün; diğer kullanıcıya uygulamanın çalışması için gereken en az bilgi
        // dönsün. E-posta gerekmeyen yanıtlarda bulunmasın."): 947'deki BİLİNEN AÇIK (İ0: tablo tanimlar e-posta + ad) KAPANDI. Kullanıcı
        // listesi yalnız tanimlar_oku ile; tohum kullanıcının e-postası YALNIZ Yönetici'nin tanimlar_oku yanıtında olabilir (karar), adı orada
        // her role döner (görev / sohbet alıcısı için en az bilgi — kimlik izi değil, kullanıcı listesi). Bu iki istisna dışında her yol sızıntı.
        const rehber = t.cikti.filter((c) => c.yol === "işlev tanimlar_oku");
        kayit({ grup: "İ0", bayrak, kim, ad: "kullanıcı listesi: tablo tanimlar tohum taşımaz; tanimlar_oku e-postayı yalnız Yönetici'ye verir", rehber, tabloTanimlar: t.cikti.filter((c) => c.yol === "tablo tanimlar") },
          !t.cikti.some((c) => c.yol === "tablo tanimlar") && rehber.every((c) => kim === "yon" || !c.tohum.includes("eposta")) && !t.hata["işlev tanimlar_oku"]);
        t.cikti = t.cikti.map((c) => (c.yol === "işlev tanimlar_oku" ? { ...c, tohum: c.tohum.filter((x) => x !== "ad" && (kim !== "yon" || x !== "eposta")) } : c)).filter((c) => c.tohum.length);
        const ep = t.cikti.filter((c) => c.tohum.includes("eposta")).map((c) => c.yol);
        const uu = t.cikti.filter((c) => c.tohum.includes("uuid")).map((c) => c.yol);
        const ad = t.cikti.filter((c) => c.tohum.includes("ad")).map((c) => c.yol);
        const kirik = ANAHTAR.filter((k) => t.hata[k]);
        const stk2Kirik = stk2.map(([a]) => "işlev " + a).filter((k) => t.hata[k]);
        kayit({ grup: "İ1", bayrak, kim, ad: `e-posta / uuid hiçbir yanıtta yok; okuma yolları çalışıyor (${ROL[kim]})`, eklenemedi: s.eklenemedi.length, stk2: stk2.length, eposta: ep, uuid: uu, kirik, stk2Kirik },
          ep.length === 0 && uu.length === 0 && kirik.length === 0 && stk2Kirik.length === 0 && stk2.length >= 4);
        if (GEC[kim]) {
          // gecmis: ad okunabilir olmalı (fiş iptal eden / arşiv silen / stk2 izi); teklif / fatura damgası yalnız fiyatı da görene (bayrak kapalıyken herkes görür).
          const beklenen = ["işlev fis_listesi_oku", "işlev arsiv_oku", "işlev stk2_iz fatura"];
          const tGor = !bayrak || TGOR[kim];
          const teklifYol = ad.filter((y) => /teklif_oku teklifler|lst_belge teklifler/.test(y));
          kayit({ grup: "İ2", bayrak, kim, ad: "gecmis: ad yalnız kural yollarında; teklif damgası yalnız teklifi gören", adYollari: ad, teklifYol },
            beklenen.every((y) => ad.includes(y)) && (tGor ? teklifYol.length > 0 : teklifYol.length === 0));
        } else {
          kayit({ grup: "İ2", bayrak, kim, ad: "gecmis yok: hiçbir yanıtta kişi adı yok (bayraktan bağımsız)", adYollari: ad }, ad.length === 0);
        }
      }
    }
    // İ3: doğrudan tablo okuma — kimlik sütunu 42501, kimlik dışı sütun okunur; fis_listesi görünümü (bayrak kapalı) çalışır ve e-posta taşımaz.
    {
      const d = await dene("t", async () => {
        const o = {};
        for (const [ad, q] of [["stk_fis *", "select * from public.stk_fis limit 1"], ["stk_fis id", "select id, iptal from public.stk_fis limit 1"],
          ["stk_fis iptal_eden", "select iptal_eden from public.stk_fis limit 1"], ["car_hareket olusturan", "select olusturan from public.car_hareket limit 1"],
          ["stk2_fis olusturan", "select olusturan from public.stk2_fis limit 1"], ["gunluk kullanici_ad", "select kullanici_ad from public.gunluk limit 1"],
          ["cop veri", "select veri from public.cop limit 1"], ["cop id", "select id, tur from public.cop limit 1"],
          ["lst_kayit teklif", "select count(*)::int n from public.lst_kayit where tablo = 'teklifler'"], ["islem_izi", "select count(*) from public.islem_izi"]]) {
          await pg.query("savepoint x");
          try { const r = await q1(q); o[ad] = ad === "lst_kayit teklif" ? r[0].n : "okundu"; await pg.query("release savepoint x"); } catch (e) { o[ad] = e.code; await pg.query("rollback to savepoint x"); }
        }
        return o;
      });
      const o = d.r || {};
      kayit({ grup: "İ3", ad: "doğrudan okuma: kimlik sütunları 42501, kimlik dışı okunur, teklif satırı doğrudan dönmez, islem_izi kapalı", tamam: d.tamam, o },
        d.tamam && ["stk_fis *", "stk_fis iptal_eden", "car_hareket olusturan", "stk2_fis olusturan", "gunluk kullanici_ad", "cop veri", "islem_izi"].every((k) => o[k] === "42501")
        && o["stk_fis id"] === "okundu" && o["cop id"] === "okundu" && o["lst_kayit teklif"] === 0);
    }
    // İ4: bayrak açıp kapamak kimlik haklarını geri AÇMAZ (M7-0b1 hak kurucuları tablo hakkını yeniden verir; sarmalayıcı yeniden kaldırır).
    {
      const sonuc = {};
      for (const bayrak of [false, true, false]) {
        await pg.query("begin");
        await pg.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: K.yon.eposta })]);
        for (const tb of ["urunler", "cari", "siparis", "teklif"]) await pg.query("select public.mali_gizlilik_ayarla($1, $2)", [tb, bayrak]);
        await pg.query("commit");
        const r = (await q1(`select has_column_privilege('authenticated', 'public.gunluk', 'kullanici_ad', 'SELECT') g, has_column_privilege('authenticated', 'public.stk_fis', 'iptal_eden', 'SELECT') f,
          has_column_privilege('authenticated', 'public.cop', 'silen', 'SELECT') c, has_column_privilege('authenticated', 'public.car_hareket', 'iptal_eden', 'SELECT') h,
          has_column_privilege('authenticated', 'public.gunluk', 'eylem', 'SELECT') e, has_column_privilege('authenticated', 'public.car_hareket', 'tutar', 'SELECT') t,
          has_column_privilege('authenticated', 'public.tanimlar', 'veri', 'SELECT') v, has_column_privilege('authenticated', 'public.tanimlar', 'surum', 'SELECT') vs`))[0];
        sonuc[sonuc.ilk ? (sonuc.iki ? "uc" : "iki") : "ilk"] = { bayrak, ...r };
      }
      const v = Object.values(sonuc);
      kayit({ grup: "İ4", ad: "bayrak kapalı → açık → kapalı: kimlik sütunu hakkı hep kapalı (948: tanimlar.veri dahil, tanimlar.surum açık); kapalıyken öteki sütunlar açık (car_hareket.tutar; gunluk.eylem M7-0b1'de zaten doğrudan kapalı, bilgi)", sonuc },
        v.every((x) => !x.g && !x.f && !x.c && !x.h && !x.v && x.vs) && v.filter((x) => !x.bayrak).every((x) => x.t));
    }
    // İ5: zorunlu iz (islem_izi) — yazmayla aynı işlemde, sunucu kimliğiyle; iptal_eden'in dolduğu güncelleme (mevcut iz) yeniden üretilmez; hata → iz de yok.
    {
      // 948 biçimi: işlem başına tek satır, tablolar = {tablo: {ekleme|guncelleme: [anahtar]}} (lst_kayit anahtarı "tablo/id").
      const iz = () => q1("select kullanici_id, kullanici_ad, sayi, tablolar from public.islem_izi order by id");
      const a = await dene("tg", () => rpc("lst_yaz", { tablo: "teklifler", kayitlar: [{ id: "t2", veri: teklif("t2", { not: "IZ-DEGISTI" }) }] }), iz);
      kayit({ grup: "İ5", ad: "teklif güncellemesi: tek iz satırı, sunucu adı, tutar yok", tamam: a.tamam, kod: a.kod, ileti: a.ileti, iz: a.olcum },
        a.tamam && a.olcum.length === 1 && JSON.stringify(a.olcum[0].tablolar) === JSON.stringify({ lst_kayit: { guncelleme: ["teklifler/t2"] } })
        && a.olcum[0].kullanici_ad === K.tg.kullaniciAdi && a.olcum[0].kullanici_id === K.tg.id && a.olcum[0].sayi === 1 && !icerir(a.olcum, FIYAT, "IZ-DEGISTI"));
      const b = await dene("tg", () => rpc("lst_yaz", { tablo: "teklifler", kayitlar: [], iptal: ["t2"] }), async () => ({ iz: await iz(), ie: (await q1("select iptal, iptal_eden from public.lst_kayit where tablo='teklifler' and id='t2'"))[0] }));
      kayit({ grup: "İ5", ad: "teklif silme: iptal_eden (mevcut iz) yazılır, islem_izi'ne ikinci iz yazılmaz", tamam: b.tamam, kod: b.kod, ileti: b.ileti, olcum: b.olcum },
        b.tamam && b.olcum.ie && b.olcum.ie.iptal === true && b.olcum.ie.iptal_eden && b.olcum.iz.length === 0);
      // 948: tanimlar.veri doğrudan okunmaz (Yönetici dahil) → yazılacak değer tanimlar_oku'dan kurulur (istemci de tam değeri gönderir).
      const TV = "(public.tanimlar_oku() -> 0 -> 'veri')";
      const c = await dene("yon", async () => { await q1(`update public.tanimlar set veri = jsonb_set(${TV}, '{k21IzDeneme}', '1') where id = 'tekil'`); return 1; }, iz);
      kayit({ grup: "İ5", ad: "tanımlar güncellemesi (Yönetici): iz satırı", tamam: c.tamam, kod: c.kod, ileti: c.ileti, iz: c.olcum },
        c.tamam && c.olcum.length === 1 && JSON.stringify(c.olcum[0].tablolar) === JSON.stringify({ tanimlar: { guncelleme: ["tekil"] } }) && c.olcum[0].kullanici_ad === K.yon.kullaniciAdi);
      const h = await dene("tg", async () => { await q1(`update public.tanimlar set veri = jsonb_set(${TV}, '{k21IzDeneme}', '1') where id = 'tekil'`); return 1; }, iz);
      kayit({ grup: "İ5", ad: "reddedilen yazma (KR040): iz de yazılmaz (aynı işlem)", tamam: h.tamam, kod: h.kod }, !h.tamam && h.kod === "KR040");
      const e = await dene(null, async () => { await q1("update public.tanimlar set veri = jsonb_set(veri, '{k21IzDeneme}', '2') where id = 'tekil'"); return 1; }, iz);
      kayit({ grup: "İ5", ad: "sunucu (JWT'siz) yazma izlenmez", tamam: e.tamam, iz: e.olcum }, e.tamam && e.olcum.length === 0);
    }
  }
  // İ6: KULLANICI LİSTESİ (948, M7b4 §10). Kullanıcı (17 Aralık): "Yönetici tam kullanıcı listesini görsün; diğer kullanıcıya uygulamanın
  // çalışması için gereken en az bilgi dönsün. E-posta gerekmeyen yanıtlarda bulunmasın. Giriş ve yetki çözümlemesini bozmayacak dar çözüm."
  {
    const IZIN = ["id", "kullaniciAdi", "ad", "rol", "pasif", "epostaGizli", "epostaTuretilmis"];
    const kanon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((y) => [y, v[y]])) : v));
    for (const kim of SIR) {
      const d = await dene(kim, async () => (await q1("select public.tanimlar_oku() r"))[0].r);
      const liste = d.tamam ? (((d.r || [])[0] || {}).veri || {}).kullanicilar || [] : [];
      const ben = liste.find((u) => u.id === K[kim].id) || {};
      const oteki = liste.filter((u) => u.id !== K[kim].id);
      const ok = kim === "yon"
        ? liste.length === SIR.length && liste.every((u) => u.eposta && u.yetkiler)
        : ben.eposta === K[kim].eposta && kanon(ben.yetkiler) === kanon(K[kim].yetkiler)   // jsonb anahtar sırasını değiştirir
          && oteki.length === SIR.length - 1 && oteki.every((u) => Object.keys(u).every((k) => IZIN.includes(k)) && u.epostaGizli === true && u.kullaniciAdi && u.rol && !u.yetkiler)
          && !icerir(oteki, "@");
      kayit({ grup: "İ6a", kim, ad: kim === "yon" ? "tanimlar_oku: Yönetici tam liste (e-posta + yetkiler)" : "tanimlar_oku: kendi kaydı tam; öteki yalnız id / ad / rol / pasif, e-posta yok",
        tamam: d.tamam, kod: d.kod, sayi: liste.length, otekiAlanlar: [...new Set(oteki.flatMap((u) => Object.keys(u)))].sort() }, d.tamam && ok);
    }
    for (const kim of ["yon", "t"]) {
      const o = {};
      for (const [ad, q] of [["veri", "select veri from public.tanimlar"], ["*", "select * from public.tanimlar"], ["id,surum", "select id, surum from public.tanimlar"]]) {
        const d = await dene(kim, () => q1(q)); o[ad] = d.tamam ? "okundu" : d.kod;
      }
      kayit({ grup: "İ6b", kim, ad: "tablo tanimlar: veri / * doğrudan okunmaz (Yönetici dahil), id / surum okunur", o }, o.veri === "42501" && o["*"] === "42501" && o["id,surum"] === "okundu");
    }
    {
      const d = await dene(null, async () => { await pg.query("set local role anon"); return q1("select public.tanimlar_oku() r"); });
      kayit({ grup: "İ6b", ad: "anon tanimlar_oku çağıramaz", tamam: d.tamam, kod: d.kod }, !d.tamam && d.kod === "42501");
    }
    // Yönetici olmayan, Tanımlar düzenleme yetkili kullanıcı (yalnız bu işlemlerde eklenir): istemcinin gönderdiği hâllerle PATCH.
    const TAN = { id: "k21-tan", ad: "Tanım Kişi", kullaniciAdi: "Tanım Kişi", eposta: "k21tan@atolye.local", rol: "Kullanıcı",
      yetkiler: { ...yetki(), tanimlar: { goruntuleme: true, duzenleme: true } } };
    const yaz6 = async (fn, olc) => {
      await pg.query("begin");
      let s; let m = null;
      try {
        await pg.query("update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify([TAN])]);
        await pg.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
          [JSON.stringify({ role: "authenticated", email: TAN.eposta, sub: "00000000-0000-0000-0000-000000002199" }), JSON.stringify({ "x-atolye-surum": SURUM })]);
        await pg.query("set local role authenticated");
        const v = (await q1("select public.tanimlar_oku() r"))[0].r[0];
        s = { tamam: true, r: await fn(v) };
      } catch (e) { s = { tamam: false, kod: e.code, ileti: String(e.message).slice(0, 140) }; }
      try { if (s.tamam && olc) { await pg.query("reset role"); m = await olc(); } } catch (e) { m = { olcumHatasi: String(e.message).slice(0, 120) }; }
      await pg.query("rollback");
      return { ...s, olcum: m };
    };
    const sakli = async () => (await q1(`select (select count(*) from jsonb_array_elements(veri -> 'kullanicilar') k where k ->> 'eposta' like '%@atolye.local')::int e,
      (select string_agg(k ->> 'id' || ':' || coalesce(k ->> 'rol', ''), ',' order by k ->> 'id') from jsonb_array_elements(veri -> 'kullanicilar') k) r,
      veri -> 'renkler' @> '[{"id":"r-k21"}]' renk from public.tanimlar where id = 'tekil'`))[0];
    const once = await (async () => { await pg.query("begin"); await pg.query("update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify([TAN])]);
      const x = await sakli(); await pg.query("rollback"); return x; })();
    const patch = (v, veri, donus = "id, surum") => q1(`update public.tanimlar set veri = $1::jsonb where id = 'tekil' and surum = $2 returning ${donus}`, [JSON.stringify(veri), v.surum]);
    const renkli = (veri) => ({ ...veri, renkler: [...(veri.renkler || []), { id: "r-k21", ad: "K21" }] });
    const a = await dene6("maskeli liste + renk", (v) => patch(v, renkli(v.veri)));
    async function dene6(ad, fn) { return yaz6(fn, sakli); }
    kayit({ grup: "İ6c", ad: "maskeli listeyle Tanımlar kaydı (renk): kabul; saklı e-postalar ve roller aynen, renk yazıldı", tamam: a.tamam, kod: a.kod, ileti: a.ileti, once, sonra: a.olcum },
      a.tamam && a.olcum.e === once.e && a.olcum.r === once.r && a.olcum.renk === true);
    const b = await dene6("karışık", (v) => patch(v, renkli({ ...v.veri, kullanicilar: v.veri.kullanicilar.map((u) => (u.id === "k21-s" ? K.s : u)) })));
    kayit({ grup: "İ6c", ad: "karışık liste (bir öteki kullanıcı önbellekten TAM hâliyle): kabul, saklı liste korunur", tamam: b.tamam, kod: b.kod, ileti: b.ileti, sonra: b.olcum },
      b.tamam && b.olcum.e === once.e && b.olcum.r === once.r && b.olcum.renk === true);
    const c = await dene6("rol değişimi", (v) => patch(v, { ...v.veri, kullanicilar: v.veri.kullanicilar.map((u) => (u.id === "k21-s" ? { ...u, rol: "Yönetici" } : u)) }));
    kayit({ grup: "İ6c", ad: "maskeli listede başkasının rolü değişmiş: RET (kullanıcı koruması)", tamam: c.tamam, kod: c.kod, ileti: c.ileti }, !c.tamam);
    const e = await dene6("eposta uydurma", (v) => patch(v, { ...v.veri, kullanicilar: v.veri.kullanicilar.map((u) => (u.id === "k21-s" ? { ...u, epostaGizli: undefined, eposta: "uydurma@atolye.local" } : u)) }));
    kayit({ grup: "İ6c", ad: "başkasının e-postası değiştirilmiş: RET", tamam: e.tamam, kod: e.kod, ileti: e.ileti }, !e.tamam);
    const f = await dene6("upsert", (v) => q1("insert into public.tanimlar (id, veri) values ('tekil', $1::jsonb) on conflict (id) do update set veri = excluded.veri", [JSON.stringify(renkli(v.veri))]));
    kayit({ grup: "İ6c", ad: "upsert (merge-duplicates eşleniği) 42501 — istemci bu yolu kullanmaz (030 / 086 948)", tamam: f.tamam, kod: f.kod }, !f.tamam && f.kod === "42501");
    const g = await dene6("returning *", (v) => patch(v, renkli(v.veri), "*"));
    kayit({ grup: "İ6c", ad: "PATCH returning * 42501 (veri döndürülemez); returning id, surum kabul (İ6c-1)", tamam: g.tamam, kod: g.kod }, !g.tamam && g.kod === "42501");
  }
  await pg.end();
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database ${DB}`)}`);
  console.log(`# SONUÇ geçen ${gecen} kalan ${kalan}`);
  process.exit(kalan ? 1 : 0);
}
main().catch((e) => { console.error(e); try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB}`)}`); } catch (x) {} process.exit(2); });
