#!/usr/bin/env node
// A3-R REÇETEDEN ÜRETİM İHTİYACI — SUNUCU SINAMASI. YALNIZ yerel PostgreSQL (den210 kopyası + M1 + M2 + M3).
// Kullanıcı kararları (12 Aralık): (1) reçete doğrulaması zorunlu, aynı doğrulanmış sürüm yeniden kullanılır, ilgili alan değişince yeniden
// doğrulanır; (2) eski istemcide reçete düzenlemesi SUNUCUDA reddedilir, ileti güncel reçete ekranına yönlendirir; (3) model 2 teslimi sabit
// reçeteyi okur, model 1 davranışı değişmez; yuvarlama: sessiz yuvarlama yok; geçmiş: geri alınan başlatmanın kopyası silinmez.
// Gruplar: P (D0: model 1 / Paket R eşitliği, pln özet yan etkisi), H (hesap: Tüm Bedenler / beden, kullanılmaz, mamul renk, ambalaj, birim
// dönüşümü, hassasiyet), D (doğrulama: öneri, çok aday, üstüne yazma, bayat ekran, yeniden kullanım, değişince yeniden doğrulama), B (başlatma
// kapıları M2275 / M2276 / M2277, eski yük), E (eski istemci M2283 / kimlik M2284), T (sabit kopya + teslim M2278 / M2279 + beden), G (geri
// alma: kopya 'geri_alindi'), U (denetim U17 / U18), Y (yetki). Kişi adı yok. Kopyalar sonda silinir (RCT_TUT=1 tutar).
// A3-R2 (kullanıcı, 12 Aralık 2. tur): eksik kimlik = TASLAK (kaydedilir, doğrulanmış görünmez, üretimde kullanılamaz), çelişkili kimlik RET;
// malzemesiz proses açık tanımla tüketimsiz teslim, malzemeli adımda eksik tüketim RET; ara proses asıl prosese kimlikle bağlı; kutu rengi
// kimliği; model 1 planlama onayı yalnız kimlik eklenince bayatlamaz, gerçek değişiklikte bayatlar. Ek gruplar: A (ara proses), M (malzemesiz
// / eksik tüketim), K (kutu rengi kimliği), O (model 1 onayı), N (Modelhane ön denetimi).
// Kullanım: KOPRU_PG=... node model2/recete-sinama.js [P,H,D,B,E,T,G,U,Y,A,M,K,O,N]
const path = require("path");
const M = require("./ortak.js");
const KOK = path.join(__dirname, "../..");
const SABLON = process.env.M2_SABLON || "den210";
const DB = `rct_${process.pid}`, DB0 = `rct0_${process.pid}`;
const SECIM = (process.argv[2] || "P,H,D,B,E,T,G,U,Y,A,M,K,O,N").split(",");
let gec = 0, kal = 0; const kalanlar = [];
const kisa = (s, n = 260) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod.split(" ")[0]); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti, 500) : ""}`); };
const bolum = (b) => console.log(`\n── ${b}`);

// Kimlikler (sınama verisi; kişi adı yok).
const R = { siyah: "r-siyah", taba: "srenk-b0f70f1be079", beyaz: "rs-beyaz", kahve: "rs-kahve", lac1: "rs-lac-1", lac2: "rs-lac-2" };
const O = { b40: "b-40", b41: "b-41" };
const U = { mamul: "rs-mamul", m2: "rs-mamul2", m3: "rs-mamul3", m4: "rs-mamul4", deri: "rs-deri", taban: "rs-taban", kutu: "rs-kutu", ip: "rs-ip" };
const V = { mS40: "vry-rs-m-S40", mS41: "vry-rs-m-S41", mT40: "vry-rs-m-T40", mT41: "vry-rs-m-T41", m2: "vry-rs-m2", m3S: "vry-rs-m3-S", m4: "vry-rs-m4",
  deriS: "vry-rs-deri-S", deriT: "vry-rs-deri-T", t40: "vry-rs-taban-40", t41: "vry-rs-taban-41", kB: "vry-rs-kutu-B", kK: "vry-rs-kutu-K",
  ipL1: "vry-rs-ip-L1", ipL2: "vry-rs-ip-L2", ipT: "vry-rs-ip-T" };
const PR = { kesim: "prs-rs-kesim", saya: "prs-rs-saya", paket: "prs-rs-paket", kontrol: "prs-rs-kontrol", boya1: "prs-rs-boya-1", boya2: "prs-rs-boya-2" };
const ARA = { nakis: "ara-rs-nakis", baski: "ara-rs-baski" };
const PER = "per-rs-1";
const KUL = { yon: "ali@atolye.local", dog: "rsdogrula@atolye.local", gor: "rsgorur@atolye.local", urt: "rsuretim@atolye.local" };
const YENI = "1.744.905", ESKI = "1.744.904";   // A3-E3: «malzeme gerektirmez» işaretini bilmeyen 1.744.904 artık ESKİ (1.744.903 de ad damgalıyordu)

let c; const F = {};
const q = async (sql, p) => (await c.query(sql, p)).rows;
const d1 = async (sql, p, cc = c) => { const r = (await cc.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
let istekNo = 0;
const ist = (on = "r") => `${on}-${process.pid}-${++istekNo}`;
const cagir = async (fn, yuk, cc = c) => { const r = await M.dene(cc, `select ${fn}($1::jsonb) r`, [JSON.stringify(yuk)]); if (r.ok) r.s = r.rows[0].r; return r; };
const kodu = (r) => (r.ok ? "KABUL" : r.kod);
const subOf = (e) => `00000000-0000-4000-8000-${require("crypto").createHash("md5").update(e).digest("hex").slice(0, 12)}`;
// Oturumlu (authenticated) çağrı: istemci sürümü başlığıyla (null → başlık yok). Başarıda kesinleşir.
async function oturumla(eposta, sql, p, surum = YENI, cc = c) {
  await cc.query("begin");
  await cc.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
  await cc.query("select set_config('request.headers', $1, true)", [JSON.stringify(surum ? { "x-atolye-surum": surum } : {})]);
  await cc.query("set local role authenticated");
  const r = await M.deneTx(cc, sql, p);
  await cc.query(r.ok ? "commit" : "rollback");
  return r;
}
const rpcOt = async (eposta, fn, yuk, surum = YENI) => { const r = await oturumla(eposta, `select ${fn}($1::jsonb) r`, [JSON.stringify(yuk)], surum); if (r.ok) r.s = r.rows[0].r; return r; };
const urunYazOt = (eposta, urun, recete, ek, surum, cc = c) => oturumla(eposta,
  "update urunler set recete = $2::jsonb, ek = coalesce(ek, '{}'::jsonb) || $3::jsonb where id = $1", [urun, JSON.stringify(recete), JSON.stringify(ek || {})], surum, cc);
// Yönetim bağlantısıyla (oturumsuz) reçete yaz — fikstür.
const receteYaz = (urun, recete, ek = {}) => q("update urunler set recete = $2::jsonb, ek = coalesce(ek, '{}'::jsonb) - 'receteEkProsesler' - 'receteEkProsesKimlik' - 'araProsesEklentileri' - 'araProsesAsilKimlik' - 'araProsesMalzemesiz' || $3::jsonb where id = $1",
  [urun, JSON.stringify(recete), JSON.stringify(ek)]);
const durum = async (urun) => d1("select stk2_recete_durum($1)", [urun]);
const ihtiyac = async (uretim) => d1("select stk2_recete_ihtiyac($1)", [uretim]);
const dogrula = async (urun, ek = {}, iz) => cagir("stk2_recete_dogrula", { istek: ist("rdg"), urun_id: urun, recete_iz: iz || (await durum(urun)).recete_iz, ...ek });
const baslat = async (uretim, ek = {}) => { const h = await ihtiyac(uretim); return cagir("stk2_uretim_baslat", { istek: ist("bas"), uretim_id: uretim, hesap_iz: h.hesap_iz, ...ek }); };
const urunIz = async (urun) => d1("select md5(coalesce(recete::text, '') || '|' || coalesce(ek::text, '')) from urunler where id = $1", [urun]);
const denetim = async () => (await q(`select 'A1:' || kod k, sayi from stk2_denetim_v where sayi <> 0 union all select 'A2:' || kod, sayi from stk2_a2_denetim_v where sayi <> 0
  union all select 'A3:' || kod, sayi from stk2_a3_denetim_v where sayi <> 0 order by 1`)).map((r) => `${r.k}:${r.sayi}`);
const ihOzet = (h) => (h.ihtiyaclar || []).map((x) => `${x.adim_sira}:${x.varyant_id.replace("vry-rs-", "")}=${x.ana_miktar}`).join(" ");
const hataSinif = (h) => (h.hatalar || []).map((x) => x.sinif).join(",");

// ─── reçete satırı yapıcı (yeni istemcinin yazacağı biçim: kimlikler + adlar) ───
const sat = (id, o) => ({ id, proses: o.pad, prosesId: o.pid, hammaddeUrunId: o.h, hammaddeAd: o.had || o.h, renk: o.renk || "", ...(o.renkId ? { renkId: o.renkId } : {}),
  beden: o.beden || "", ...(o.olcuId ? { olcuId: o.olcuId } : {}), birim: o.birim, ...(o.birimId ? { birimId: o.birimId } : {}), miktar: o.m,
  mamulRenk: o.mr || "", ...(o.mrId ? { mamulRenkId: o.mrId } : {}), mamulBeden: o.mb == null ? "Tüm Bedenler" : o.mb, ...(o.mbId ? { mamulOlcuId: o.mbId } : {}),
  ...(o.kul ? { kullanilmaz: true } : {}), ...(o.secenek ? { ambalajSecenekleri: o.secenek } : {}) });
// Tam (kimlikli) reçete: Siyah ve Taba mamul satırları ayrı (kart bazlı); Siyah'ta bedene özel taban + değişken ambalaj; Taba'da "bu renkte
// kullanılmaz" ip satırı; hammaddesiz proses "RS kontrol".
const TAM = () => [
  sat("rs-1", { pad: "RS kesim", pid: PR.kesim, h: U.deri, had: "RS Deri", renk: "Siyah", renkId: R.siyah, birim: "Santimetre", birimId: F.cm, m: 25, mr: "Siyah", mrId: R.siyah }),
  sat("rs-2", { pad: "RS kesim", pid: PR.kesim, h: U.deri, had: "RS Deri", renk: "Taba", renkId: R.taba, birim: "Santimetre", birimId: F.cm, m: 30, mr: "Taba", mrId: R.taba }),
  sat("rs-3", { pad: "RS saya", pid: PR.saya, h: U.taban, had: "RS Taban", beden: "40", olcuId: O.b40, birim: "Çift", birimId: F.cf, m: 1, mr: "Siyah", mrId: R.siyah, mb: "40", mbId: O.b40 }),
  sat("rs-4", { pad: "RS saya", pid: PR.saya, h: U.taban, had: "RS Taban", beden: "41", olcuId: O.b41, birim: "Çift", birimId: F.cf, m: 1, mr: "Siyah", mrId: R.siyah, mb: "41", mbId: O.b41 }),
  sat("rs-5", { pad: "RS paket", pid: PR.paket, h: U.kutu, had: "RS Kutu", birim: "Adet", birimId: F.ad, m: 1, mr: "Siyah", mrId: R.siyah, secenek: ["Beyaz", "Kahve"] }),
  sat("rs-6", { pad: "RS kesim", pid: PR.kesim, h: U.ip, had: "RS İp", renk: "Lacivert", renkId: R.lac1, birim: "Metre", birimId: F.m, m: 1, mr: "Taba", mrId: R.taba, kul: true }),
  sat("rs-7", { pad: "RS paket", pid: PR.paket, h: U.kutu, had: "RS Kutu", birim: "Adet", birimId: F.ad, m: 1, mr: "Taba", mrId: R.taba }),
];
const TAM_EK = { receteEkProsesler: ["RS kontrol"], receteEkProsesKimlik: { "RS kontrol": PR.kontrol } };

async function kur() {
  M.dbAc(DB, SABLON);
  for (const f of ["M1-temel.sql", "M2-ayirma.sql", "M3-uretim.sql"]) M.psql(DB, ["-f", path.join(KOK, "stok-v2/model2", f)]);
  c = await M.baglan(DB);
  // Tanımlar: prosesler (adı aynı iki "RS boya" — belirsiz), ara proses, kullanıcılar.
  const kul = (id, ad, eposta, yetkiler) => ({ id, kullaniciAdi: ad, eposta, rol: "Personel", yetkiler });
  await q(`update tanimlar set veri = jsonb_set(jsonb_set(jsonb_set(jsonb_set(coalesce(veri, '{}'::jsonb), '{kullanicilar}', (coalesce(veri -> 'kullanicilar', '[]'::jsonb)) || $1::jsonb),
    '{girisAktifMi}', 'true'), '{prosesler}', coalesce(veri -> 'prosesler', '[]'::jsonb) || $2::jsonb), '{araProsesler}', coalesce(veri -> 'araProsesler', '[]'::jsonb) || $3::jsonb)
    where id = 'tekil'`, [JSON.stringify([
    kul("rs-k-d", "rsdogrula", KUL.dog, { uretim: { recete_dogrula: true } }),
    kul("rs-k-g", "rsgorur", KUL.gor, { stok: { goruntuleme: true }, uretim: { goruntuleme: true } }),
    kul("rs-k-u", "rsuretim", KUL.urt, { uretim: { uretim_baslat: true, malzeme_ver: true, teslim_al: true } }),
  ]), JSON.stringify([{ id: PR.kesim, ad: "RS kesim", sira: 101 }, { id: PR.saya, ad: "RS saya", sira: 102 }, { id: PR.paket, ad: "RS paket", sira: 103 },
    { id: PR.kontrol, ad: "RS kontrol", sira: 104 }, { id: PR.boya1, ad: "RS boya", sira: 105 }, { id: PR.boya2, ad: "RS boya", sira: 106 }]),
  JSON.stringify([{ id: ARA.nakis, ad: "RS nakış" }, { id: ARA.baski, ad: "RS baskı" }])]);
  // Ürünler + renk / ölçü / varyant (yönetim bağlantısı).
  await q(`insert into stk_renk (id, ad, tur) values ('${R.beyaz}', 'Beyaz', 'serbest'), ('${R.kahve}', 'Kahve', 'serbest'), ('${R.lac1}', 'Lacivert', 'serbest'), ('${R.lac2}', 'Lacivert', 'serbest')`);
  await q(`insert into urunler (id, ad, kategori, malzeme_tipi, birim) values ('${U.mamul}', 'RS Bot', 'Mamul', null, 'çift'), ('${U.m2}', 'RS Terlik', 'Mamul', null, 'çift'),
    ('${U.m3}', 'RS Eski Bot', 'Mamul', null, 'çift'), ('${U.m4}', 'RS Nakışlı', 'Mamul', null, 'çift'),
    ('${U.deri}', 'RS Deri', 'Hammadde', 'Deri', 'metre'), ('${U.taban}', 'RS Taban', 'Hammadde', 'Taban', 'çift'),
    ('${U.kutu}', 'RS Kutu', 'Hammadde', 'Ambalaj', 'adet'), ('${U.ip}', 'RS İp', 'Hammadde', 'İp', 'metre')`);
  await q(`insert into stk_varyant (id, urun_id, renk_id, olcu_id) values
    ('${V.mS40}', '${U.mamul}', '${R.siyah}', '${O.b40}'), ('${V.mS41}', '${U.mamul}', '${R.siyah}', '${O.b41}'),
    ('${V.mT40}', '${U.mamul}', '${R.taba}', '${O.b40}'), ('${V.mT41}', '${U.mamul}', '${R.taba}', '${O.b41}'),
    ('${V.m2}', '${U.m2}', null, '${O.b40}'), ('${V.m3S}', '${U.m3}', '${R.siyah}', null), ('${V.m4}', '${U.m4}', null, null),
    ('${V.deriS}', '${U.deri}', '${R.siyah}', null), ('${V.deriT}', '${U.deri}', '${R.taba}', null),
    ('${V.t40}', '${U.taban}', null, '${O.b40}'), ('${V.t41}', '${U.taban}', null, '${O.b41}'),
    ('${V.kB}', '${U.kutu}', '${R.beyaz}', null), ('${V.kK}', '${U.kutu}', '${R.kahve}', null),
    ('${V.ipL1}', '${U.ip}', '${R.lac1}', null), ('${V.ipL2}', '${U.ip}', '${R.lac2}', null), ('${V.ipT}', '${U.ip}', '${R.taba}', null)`);
  await q(`insert into cariler (id, unvan, tip) values ('${PER}', 'Sınama usta R', 'Personel')`);
}

// D1 fikstürü: depo, birimler, stok ayarları, dönüşümler, stok, emirler.
async function kurD1() {
  await q("select stk2_donem_ac('D1')");
  F.A = await d1("select stk2_depo_ekle('Depo A')");
  for (const [k, ad, ks] of [["cf", "Çift", "cf"], ["m", "Metre", "mt"], ["cm", "Santimetre", "cm"], ["dm", "Desimetre", "dm"], ["ad", "Adet", "ad"]])
    F[k] = await d1("select stk2_birim_ekle($1, $2)", [ad, ks]);
  for (const [u, b, o] of [[U.mamul, F.cf, 0], [U.m2, F.cf, 0], [U.m3, F.cf, 0], [U.m4, F.cf, 0], [U.deri, F.m, 2], [U.taban, F.cf, 0], [U.kutu, F.ad, 0], [U.ip, F.m, 2]])
    await q("select stk2_urun_stok_ayar($1, $2, $3, $4, null)", [u, b, F.A, o]);
  await q("select stk2_urun_birim_tanimla($1, $2, 0.01, '{giris,cikis,uretim}')", [U.deri, F.cm]);
  await q("select stk2_urun_birim_tanimla($1, $2, 0.1, '{alis}')", [U.deri, F.dm]);   // üretimde izinsiz
  for (const [v, m] of [[V.deriS, 50], [V.deriT, 50], [V.t40, 20], [V.t41, 20], [V.kB, 20], [V.kK, 20]])
    await cagir("stk2_fis_yaz", { istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: v, depo_id: F.A, girilen_miktar: m }] });
  // Emirler (kimlikli renk / beden).
  const ek = (renkId) => JSON.stringify({ ...(renkId ? { renkId } : {}), olcuIdleri: { 40: O.b40, 41: O.b41 } });
  const bm = (a, b) => JSON.stringify([{ beden: "40", miktar: a }, { beden: "41", miktar: b }].filter((x) => x.miktar));
  await q(`insert into uretim (id, siparis_no, urun_id, adet, renk, ek, beden_miktarlari, ambalaj) values
    ('ur-r1', 'SNM-R1', '${U.mamul}', 3, 'Siyah', $1::jsonb, $2::jsonb, '{"renk": "Beyaz"}'::jsonb),
    ('ur-r2', 'SNM-R2', '${U.mamul}', 2, 'Taba', $3::jsonb, '[]'::jsonb, '{"kutusuz": true}'::jsonb),
    ('ur-r3', 'SNM-R3', '${U.mamul}', 3, 'Siyah', $1::jsonb, $2::jsonb, null),
    ('ur-r4', 'SNM-R4', '${U.mamul}', 2, 'Taba', $3::jsonb, '[]'::jsonb, '{"kutusuz": true}'::jsonb),
    ('ur-r5', 'SNM-R5', '${U.mamul}', 1, 'Siyah', $1::jsonb, $4::jsonb, '{"renk": "Mor"}'::jsonb),
    ('ur-t3', 'SNM-T3', '${U.m2}', 3, null, '{}'::jsonb, '[]'::jsonb, null), ('ur-t4', 'SNM-T4', '${U.m2}', 4, null, '{}'::jsonb, '[]'::jsonb, null),
    ('ur-n1', 'SNM-N1', '${U.m4}', 2, null, '{}'::jsonb, '[]'::jsonb, null)`,
  [ek(R.siyah), bm(2, 1), ek(R.taba), bm(1, 0)]);
}

// ════════ P — D0: model 1 / Paket R davranışı değişmez; pln özet yan etkisi ════════
async function grupP() {
  bolum("P — D0'da (yeni dönem kapalı) model 1 davranışı");
  // Aynı eski istemci yazması: M3'süz saf şablon kopyası ↔ M3 kurulu kopya (D0). Satır prosesId / birimId taşımaz (eski istemci).
  const eskiSatir = [{ id: "p-1", proses: "RS kesim", hammaddeUrunId: U.deri, hammaddeAd: "RS Deri", renk: "Siyah", renkId: R.siyah, beden: "", birim: "metre", miktar: 0.25,
    mamulRenk: "", mamulBeden: "Tüm Bedenler" }];
  M.dbAc(DB0, SABLON);
  const c0 = await M.baglan(DB0);
  try {
    await c0.query(`insert into urunler (id, ad, kategori, birim) values ('${U.deri}', 'RS Deri', 'Hammadde', 'metre'), ('${U.m3}', 'RS Eski Bot', 'Mamul', 'çift')`);
    const r0 = await urunYazOt(KUL.yon, U.m3, eskiSatir, {}, ESKI, c0);
    const r1 = await urunYazOt(KUL.yon, U.m3, eskiSatir, {}, ESKI);
    ok("P1 D0: eski istemcinin (1.744.900) kimliksiz reçete yazması M3'lü ve M3'süz kopyada AYNI sonuç (M2283 / M2284 yok)",
      kodu(r0) === kodu(r1) && !["M2283", "M2284"].includes(r1.kod), `M3'süz ${kodu(r0)} · M3'lü ${kodu(r1)} ${kisa(r1.ileti, 120)}`);
    const z0 = await urunYazOt(KUL.yon, U.m3, eskiSatir, {}, null, c0), z1 = await urunYazOt(KUL.yon, U.m3, eskiSatir, {}, null);
    ok("P2 D0: sürüm başlığı olmayan yazmada da iki kopya aynı sonuç", kodu(z0) === kodu(z1), `${kodu(z0)} · ${kodu(z1)}`);
    const trg = await d1("select string_agg(tgname, ',' order by tgname) from pg_trigger where tgrelid = 'urunler'::regclass and not tgisinternal and tgname ~ '^(rct_|zz_pln)'");
    const trg0 = await d1("select string_agg(tgname, ',' order by tgname) from pg_trigger where tgrelid = 'urunler'::regclass and not tgisinternal and tgname ~ '^(rct_|zz_pln)'", [], c0);
    const fn = await d1("select md5(string_agg(pg_get_functiondef(oid), '' order by proname)) from pg_proc where proname ~ '^rct_' and pronamespace = 'public'::regnamespace");
    const fn0 = await d1("select md5(string_agg(pg_get_functiondef(oid), '' order by proname)) from pg_proc where proname ~ '^rct_' and pronamespace = 'public'::regnamespace", [], c0);
    ok("P3 Paket R (rct_*) tetikleyicileri ve işlev gövdeleri M3 kurulumunda DEĞİŞMEDİ", trg === trg0 && fn === fn0, `${trg} · ${fn === fn0 ? "gövde aynı" : "GÖVDE FARKLI"}`);
  } finally { await c0.end(); M.dbSil(DB0); }
  // pln_recete_ozet YAN ETKİSİ (açık nokta, düzeltilmedi): prosesId / birimId eklemek model 1 planlama reçete onayının özetini değiştirir.
  const r = [{ id: "p-1", proses: "RS kesim", hammaddeUrunId: U.deri, renk: "Siyah", birim: "metre", miktar: 0.25 }];
  const a = await d1("select pln_recete_ozet($1::jsonb, '{}'::jsonb)", [JSON.stringify(r)]);
  const b = await d1("select pln_recete_ozet($1::jsonb, '{}'::jsonb)", [JSON.stringify([{ ...r[0], prosesId: PR.kesim, birimId: "b-x" }])]);
  ok("P4 prosesId / birimId eklenince pln_recete_ozet DEĞİŞİR (model 1 onay imzası bütün alanları özetler) — A3-R2'de onay taşıma bunun için var (grup O)", a !== b, `${a} → ${b}`);
}

// ════════ H — hesap ════════
async function grupH() {
  bolum("H — reçeteden ihtiyaç hesabı (dönüşüm sırası, sessiz yuvarlama yok)");
  await receteYaz(U.mamul, TAM(), TAM_EK);
  const dg = await dogrula(U.mamul);
  F.dog1 = dg.ok && dg.s.dogrulama_id;
  ok("H0 tam kimlikli reçete doğrulandı (yönetim bağlantısı)", dg.ok, dg.ok ? dg.s.dogrulama_id : dg.ileti);
  const h1 = await ihtiyac("ur-r1");
  ok("H1 Siyah, 40×2 + 41×1, kutu Beyaz: kesim deri 25 cm × 3 = 0,75 m (cm → m katsayı 0,01); saya taban 40 = 2, 41 = 1 (bedene özel); paket kutu Beyaz 3; hata yok",
    ihOzet(h1) === "1:deri-S=0.75 2:taban-40=2 2:taban-41=1 3:kutu-B=3" && h1.hatalar.length === 0, `${ihOzet(h1)} ${hataSinif(h1)}`);
  ok("H2 adımlar Tanımlar sırasıyla: kesim, saya, paket + hammaddesiz «RS kontrol»", h1.adimlar.map((x) => x.proses_id).join(",") === [PR.kesim, PR.saya, PR.paket, PR.kontrol].join(","),
    h1.adimlar.map((x) => x.proses_ad).join(","));
  const s1 = h1.ihtiyaclar[0].satirlar[0];
  ok("H3 dönüşüm sırası satırda görünür: katsayı 25 (reçete birimi) × adet 3 = 75 cm × birim katsayısı 0,01 = 0,75 m", String(s1.katsayi) === "25" && String(s1.recete_miktar) === "75"
    && String(s1.birim_katsayi) === "0.01" && String(s1.ana_miktar) === "0.75" && /Metre/.test(h1.ihtiyaclar[0].ana_birim), JSON.stringify(s1) + " " + h1.ihtiyaclar[0].ana_birim);
  const h2 = await ihtiyac("ur-r2");
  ok("H4 Taba, bedensiz 2 adet, kutusuz: yalnız kesim deri Taba 0,6 m; «bu renkte kullanılmaz» ip düşer; Siyah satırları (bedene özel taban) girmez; kutu düşer",
    ihOzet(h2) === "1:deri-T=0.6" && h2.hatalar.length === 0, `${ihOzet(h2)} ${hataSinif(h2)}`);
  ok("H5 Taba adım kümesi: kesim (kullanılmaz satırı dahil — model 1 ile aynı), paket (kutusuz), kontrol; saya YOK (Taba'da saya satırı yok)",
    h2.adimlar.map((x) => x.proses_id).join(",") === [PR.kesim, PR.paket, PR.kontrol].join(","), h2.adimlar.map((x) => x.proses_ad).join(","));
  const h3 = await ihtiyac("ur-r3");
  ok("H6 değişken ambalaj, emirde kutu seçilmemiş → «kutu» hatası (tahmin edilmez)", h3.hatalar.some((x) => x.sinif === "kutu" && /kutu seçilmemiş/.test(x.ileti)), hataSinif(h3));
  const h5 = await ihtiyac("ur-r5");
  ok("H7 emirdeki kutu rengi reçetenin seçeneklerinde yok → hata", h5.hatalar.some((x) => x.sinif === "kutu" && /seçeneklerde yok/.test(x.ileti)), hataSinif(h5));
  // Hassasiyet: Terlik — taban 40, katsayı 0,5 Çift (ana birim, 0 ondalık).
  await receteYaz(U.m2, [sat("t-1", { pad: "RS kesim", pid: PR.kesim, h: U.taban, had: "RS Taban", beden: "40", olcuId: O.b40, birim: "Çift", birimId: F.cf, m: 0.5 })]);
  const d2 = await dogrula(U.m2);
  const t3 = await ihtiyac("ur-t3"), t4 = await ihtiyac("ur-t4");
  const hs = t3.hatalar.find((x) => x.sinif === "hassasiyet");
  ok("H8 hassasiyet: 0,5 × 3 = 1,5 çift (0 ondalık) → HATA, en yakın geçerli 1 / 2 gösterilir, «sessiz yuvarlama yapılmaz»; ihtiyaç 1,5 olarak görünür (yuvarlanmadı)",
    d2.ok && hs && /1 \/ 2/.test(hs.ileti) && /sessiz yuvarlama yapılmaz/.test(hs.ileti) && ihOzet(t3) === "1:taban-40=1.5", `${hs && hs.ileti} · ${ihOzet(t3)}`);
  ok("H9 aynı reçete 4 adet: 2 çift, hatasız", ihOzet(t4) === "1:taban-40=2" && t4.hatalar.length === 0, `${ihOzet(t4)} ${hataSinif(t4)}`);
  const bt = await baslat("ur-t3");
  ok("H10 hassasiyet hatalı emir başlatılamaz (M2275), hiçbir şey yazılmadı", bt.kod === "M2275" && /oturmuyor/.test(bt.ileti) && !(await d1("select count(*)::int from stk2_uretim where uretim_id = 'ur-t3'")),
    `${kodu(bt)} ${kisa(bt.ileti, 160)}`);
  // Katsayı 7 ondalık → doğrulama reddi; üretimde izinsiz birim → hata.
  await receteYaz(U.m2, [sat("t-1", { pad: "RS kesim", pid: PR.kesim, h: U.taban, had: "RS Taban", beden: "40", olcuId: O.b40, birim: "Çift", birimId: F.cf, m: 0.1234567 }),
    sat("t-2", { pad: "RS kesim", pid: PR.kesim, h: U.deri, had: "RS Deri", renk: "Siyah", renkId: R.siyah, birim: "Desimetre", birimId: F.dm, m: 1 })]);
  const d3 = await dogrula(U.m2);
  ok("H11 katsayı 0,1234567 (7 ondalık) → doğrulama M2280 «en çok 6 ondalık — yuvarlanmaz»; üretimde izinsiz birim (Desimetre yalnız alış) → aynı iletide",
    d3.kod === "M2280" && /6 ondalık/.test(d3.ileti) && /yuvarlanmaz/.test(d3.ileti) && /üretim işleminde izinli değil/.test(d3.ileti), kisa(d3.ileti, 400));
}

// ════════ D — doğrulama ════════
async function grupD() {
  bolum("D — bir defalık doğrulama (öneri yalnız öneri, belirsizlikte durur, üstüne yazmaz)");
  // Eski (kimliksiz) reçete: proses adla, birim adla, renk adla (tek aday), ip «Lacivert» (iki aday), «RS boya» (iki proses), mamul bedeni boş.
  const eski = [
    { id: "e-1", proses: "RS kesim", hammaddeUrunId: U.deri, hammaddeAd: "RS Deri", renk: "Siyah", beden: "", birim: "Metre", miktar: 0.2, mamulRenk: "Siyah", mamulBeden: "Tüm Bedenler" },
    { id: "e-2", proses: "RS boya", hammaddeUrunId: U.ip, hammaddeAd: "RS İp", renk: "Lacivert", beden: "", birim: "Metre", birimId: F.m, miktar: 0.5, mamulRenk: "Siyah", mamulRenkId: R.siyah, mamulBeden: "" },
  ];
  await receteYaz(U.m3, eski, { receteEkProsesler: ["RS kontrol"] });
  const d = await durum(U.m3);
  const h = (alan, sid) => d.hatalar.find((x) => x.alan === alan && (sid ? x.satir_id === sid : true));
  ok("D1 durum: e-1 prosesId önerisi (adı aynı tek kayıt), birimId önerisi, renkId önerisi (hammaddenin tek Siyah'ı), mamulRenkId önerisi; doğrulanmadı",
    h("prosesId", "e-1").oneri_id === PR.kesim && h("birimId", "e-1").oneri_id === F.m && h("renkId", "e-1").oneri_id === R.siyah && h("mamulRenkId", "e-1").oneri_id === R.siyah && d.dogrulandi === false,
    d.hatalar.map((x) => `${x.satir_id || x.ek_ad}:${x.alan}:${x.oneri_id || "-"}`).join(" "));
  ok("D2 belirsizlik: «RS boya» iki proses ve «Lacivert» iki renk → öneri YOK (belirsiz), adaylar (hammaddenin bütün renk kayıtları, iki Lacivert dahil) listelenir; mamul bedeni boş → Tüm Bedenler adayı",
    !h("prosesId", "e-2").oneri_id && /belirsiz/.test(h("prosesId", "e-2").ileti) && !h("renkId", "e-2").oneri_id && h("renkId", "e-2").adaylar.filter((x) => x.ad === "Lacivert").length === 2
      && h("mamulBeden", "e-2").adaylar[0].id === "Tüm Bedenler" && h("ekProses").oneri_id === PR.kontrol,
    `${h("prosesId", "e-2").ileti} · ${JSON.stringify(h("renkId", "e-2").adaylar)}`);
  const iz0 = await urunIz(U.m3);
  const r0 = await dogrula(U.m3);
  ok("D3 atamasız doğrulama → M2280 (hatalar listelenir), öneriler KENDİLİĞİNDEN yazılmadı (ürün aynı)", r0.kod === "M2280" && (await urunIz(U.m3)) === iz0, kisa(r0.ileti, 200));
  const r1 = await dogrula(U.m3, { atamalar: [{ satir_id: "e-2", alan: "birimId", deger: F.cm }] });
  ok("D4 dolu kimliğin üstüne yazma → M2281 (birimId zaten yazılı), hiçbir şey yazılmadı", r1.kod === "M2281" && /üstüne yazılmaz/.test(r1.ileti) && (await urunIz(U.m3)) === iz0, kisa(r1.ileti, 200));
  const r2 = await dogrula(U.m3, { atamalar: [{ satir_id: "e-1", alan: "renkId", deger: R.beyaz }] });
  ok("D5 başka ürünün rengi (deride Beyaz yok) → M2281", r2.kod === "M2281" && /geçerli bir kayıt değil/.test(r2.ileti), kisa(r2.ileti, 200));
  const r3 = await dogrula(U.m3, { atamalar: [] }, "0".repeat(32));
  ok("D6 ekran açıldıktan sonra reçete değişti (recete_iz farklı) → M2282, hiçbir şey yazılmadı", r3.kod === "M2282" && (await urunIz(U.m3)) === iz0, kisa(r3.ileti, 160));
  const ata = [
    { satir_id: "e-1", alan: "prosesId", deger: PR.kesim }, { satir_id: "e-1", alan: "birimId", deger: F.m }, { satir_id: "e-1", alan: "renkId", deger: R.siyah },
    { satir_id: "e-1", alan: "mamulRenkId", deger: R.siyah }, { satir_id: "e-2", alan: "prosesId", deger: PR.boya2 }, { satir_id: "e-2", alan: "renkId", deger: R.lac2 },
    { satir_id: "e-2", alan: "mamulBeden", deger: "Tüm Bedenler" }];
  const r4 = await dogrula(U.m3, { atamalar: ata.slice(0, 4) });
  ok("D7 kısmi atama (e-2 açık kaldı) → M2280, ilk atamalar da YAZILMADI (ya hep ya hiç)", r4.kod === "M2280" && (await urunIz(U.m3)) === iz0, kisa(r4.ileti, 200));
  const r5 = await dogrula(U.m3, { atamalar: ata, ek_prosesler: [{ ad: "RS kontrol", proses_id: PR.kontrol }] });
  const rec = await d1("select recete from urunler where id = $1", [U.m3]);
  ok("D8 kullanıcının seçtiği kimliklerle doğrulandı: yalnız boş alanlar yazıldı (e-2 belirsiz renk → seçilen Lacivert-2, proses → RS boya 2. kayıt)",
    r5.ok && rec[0].prosesId === PR.kesim && rec[1].renkId === R.lac2 && rec[1].prosesId === PR.boya2 && rec[1].birimId === F.m && rec[1].mamulBeden === "Tüm Bedenler",
    r5.ok ? JSON.stringify(rec.map((x) => [x.prosesId, x.birimId, x.renkId])) : r5.ileti);
  F.dogM3 = r5.ok && r5.s.dogrulama_id;
  const r6 = await dogrula(U.m3);
  ok("D9 aynı sürümü yeniden doğrulamak yeni kayıt açmaz (aynı dogrulama_id; tabloda 1 kayıt)", r6.ok && r6.s.dogrulama_id === F.dogM3
    && (await d1("select count(*)::int from stk2_recete_dogrulama where urun_id = $1", [U.m3])) === 1, r6.ok ? r6.s.dogrulama_id : r6.ileti);
  // Ad değişikliği (hammadde adı, proses adı gösterimi) özeti bozmaz; katsayı değişikliği bozar; birim dönüşüm katsayısı değişikliği bozar.
  const st = await durum(U.m3);
  const rec2 = rec.map((x) => ({ ...x, hammaddeAd: x.hammaddeAd + " (yeni ad)" }));
  await receteYaz(U.m3, rec2, { receteEkProsesler: ["RS kontrol"], receteEkProsesKimlik: { "RS kontrol": PR.kontrol } });
  const st2 = await durum(U.m3);
  ok("D10 yalnız ad değişti → özet aynı, doğrulama geçerli (yeniden onay istenmez)", st2.ozet === st.ozet && st2.dogrulandi === true, `${st.ozet} → ${st2.ozet}`);
  await receteYaz(U.m3, rec2.map((x, i) => (i === 0 ? { ...x, miktar: 0.3 } : x)), { receteEkProsesler: ["RS kontrol"], receteEkProsesKimlik: { "RS kontrol": PR.kontrol } });
  const st3 = await durum(U.m3);
  ok("D11 katsayı değişti → yeni özet, DOĞRULANMAMIŞ", st3.ozet !== st.ozet && st3.dogrulandi === false, `${st3.ozet}`);
  const r7 = await dogrula(U.m3);
  ok("D12 yeni sürüm doğrulandı → ikinci kayıt (eski kayıt değişmedi, silinmedi)", r7.ok && r7.s.dogrulama_id !== F.dogM3
    && (await d1("select count(*)::int from stk2_recete_dogrulama where urun_id = $1", [U.m3])) === 2, r7.ok ? r7.s.dogrulama_id : r7.ileti);
  await q("select stk2_urun_birim_tanimla($1, $2, 0.0101, '{giris,cikis,uretim}')", [U.deri, F.cm]);
  const stm = await durum(U.mamul);
  ok("D13 ürüne özgü birim dönüşüm katsayısı değişti (cm 0,01 → 0,0101) → o birimi kullanan reçetenin sürümü DOĞRULANMAMIŞ olur", stm.dogrulandi === false, stm.ozet);
  await q("select stk2_urun_birim_tanimla($1, $2, 0.01, '{giris,cikis,uretim}')", [U.deri, F.cm]);
  const stm2 = await durum(U.mamul);
  ok("D14 katsayı geri 0,01 → aynı özet, önceki doğrulama yeniden geçerli (yeni kayıt yok)", stm2.dogrulandi === true && stm2.dogrulama_id === F.dog1, stm2.dogrulama_id);
}

// ════════ B — başlatma kapıları ════════
async function grupB() {
  bolum("B — başlatma: doğrulanmış sürüm, ekranın gördüğü hesap, eski yük");
  // Reçeteyi değiştir (doğrulanmamış yeni sürüm) → M2276; sonra eski sürüme dön (doğrulanmış).
  await receteYaz(U.mamul, TAM().map((x) => (x.id === "rs-1" ? { ...x, miktar: 26 } : x)), TAM_EK);
  const b1 = await baslat("ur-r1");
  ok("B1 reçetenin bu sürümü doğrulanmamış → M2276 (Reçete doğrulama ekranına yönlendirir), hiçbir şey yazılmadı", b1.kod === "M2276" && /Reçete doğrulama/.test(b1.ileti)
    && !(await d1("select count(*)::int from stk2_uretim where uretim_id = 'ur-r1'")), `${kodu(b1)} ${kisa(b1.ileti, 160)}`);
  await receteYaz(U.mamul, TAM(), TAM_EK);
  const hEski = await ihtiyac("ur-r1");
  const b2 = await cagir("stk2_uretim_baslat", { istek: ist("bas"), uretim_id: "ur-r1", hesap_iz: "0".repeat(32) });
  ok("B2 ekranın gördüğü hesap (hesap_iz) farklı → M2277", b2.kod === "M2277", `${kodu(b2)} ${kisa(b2.ileti, 160)}`);
  const b3 = await cagir("stk2_uretim_baslat", { istek: ist("bas"), uretim_id: "ur-r1", hesap_iz: hEski.hesap_iz, adimlar: [{ sira: 1, proses_id: PR.kesim }],
    ihtiyaclar: [{ adim_sira: 1, varyant_id: V.deriS, girilen_miktar: 9 }] });
  ok("B3 eski yük (adimlar / ihtiyaclar elle) → tanınmayan alan reddi; miktar elle verilemez", !b3.ok && /adimlar|ihtiyaclar/.test(b3.ileti), `${kodu(b3)} ${kisa(b3.ileti, 160)}`);
  const b4 = await baslat("ur-r3");
  ok("B4 hesapta hata (kutu seçilmemiş) → M2275, hata listelenir", b4.kod === "M2275" && /kutu seçilmemiş/.test(b4.ileti), `${kodu(b4)} ${kisa(b4.ileti, 160)}`);
  // Ara proses: yeni modelde yok → başlatma durur.
  await receteYaz(U.m4, [sat("n-1", { pad: "RS kesim", pid: PR.kesim, h: U.deri, had: "RS Deri", renk: "Siyah", renkId: R.siyah, birim: "Metre", birimId: F.m, m: 0.5 })],
    { araProsesEklentileri: { [ARA.nakis]: ["n-1"] } });
  const dn = await dogrula(U.m4);
  const b5 = await baslat("ur-n1");
  ok("B5 GEÇERSİZ ara bağı (ara proses kimliği Tanımlar'da yok, asıl kimliği yok): doğrulanamaz (M2280) ve başlatılamaz (M2275 «ara proses»)", dn.kod === "M2280" && b5.kod === "M2275" && /ara proses/.test(b5.ileti), `${kodu(dn)} · ${kodu(b5)}`);
  // Doğru başlatma: ayırma (proses, varyant) ile.
  const b6 = await cagir("stk2_uretim_baslat", { istek: ist("bas"), uretim_id: "ur-r1", hesap_iz: hEski.hesap_iz,
    ayirma: [{ proses_id: PR.kesim, varyant_id: V.deriS, depo_id: F.A, girilen_miktar: 0.75 }, { proses_id: PR.saya, varyant_id: V.t40, depo_id: F.A, girilen_miktar: 2 },
      { proses_id: PR.saya, varyant_id: V.t41, depo_id: F.A, girilen_miktar: 1 }] });
  F.basR1 = b6.s;
  const ih = await q(`select a.sira, i.varyant_id, trim_scale(i.miktar)::text m from stk2_ihtiyac i join stk2_uretim_adim a on a.id = i.adim_id where i.sahip_id = 'ur-r1' order by 1, 2`);
  ok("B6 başlatma: adımlar + ihtiyaçlar reçeteden (0,75 / 2 / 1 / 3), ayırma yalnız girilen üç satır", b6.ok && ih.map((x) => `${x.sira}:${x.varyant_id.replace("vry-rs-", "")}=${x.m}`).join(" ")
    === "1:deri-S=0.75 2:taban-40=2 2:taban-41=1 3:kutu-B=3" && b6.s.dogrulama_id === F.dog1, b6.ok ? JSON.stringify(ih) : b6.ileti);
  const k = await q("select durum, dogrulama_id, jsonb_array_length(bedenler) nb from stk2_uretim_recete where uretim_id = 'ur-r1'");
  const ks = await d1("select count(*)::int from stk2_uretim_recete_satir where uretim_id = 'ur-r1'");
  ok("B7 sabit kopya yazıldı: durum geçerli, doğrulama kaydı, 2 beden, 4 satır (kullanılmaz / Taba satırları yok)", k[0] && k[0].durum === "gecerli" && k[0].nb === 2 && ks === 4, JSON.stringify(k) + ` satır ${ks}`);
  ok("B8 denetimler temiz", (await denetim()).length === 0, (await denetim()).join(" "));
}

// ════════ E — eski istemci ve kimlik koruması (D1) ════════
async function grupE() {
  bolum("E — eski istemcide reçete düzenlemesi sunucuda reddedilir (M2283), yeni istemcide kimlik zorunlu (M2284)");
  const iz0 = await urunIz(U.mamul);
  const yeni = TAM().map((x) => (x.id === "rs-1" ? { ...x, miktar: 27 } : x));
  const e1 = await urunYazOt(KUL.yon, U.mamul, yeni, {}, ESKI);
  ok("E1 eski istemci (1.744.900) reçete değişikliği → M2283; ileti güncel Reçete ekranına yönlendirir, ürün adı ve gereken sürümü verir; kayıt yok",
    e1.kod === "M2283" && /Stok › ürün kartı › Reçete/.test(e1.ileti) && /1\.744\.904/.test(e1.ileti) && /RS Bot/.test(e1.ileti) && (await urunIz(U.mamul)) === iz0, kisa(e1.ileti, 400));
  const e2 = await urunYazOt(KUL.yon, U.mamul, yeni, {}, null);
  ok("E2 sürüm başlığı yok → M2283", e2.kod === "M2283", kodu(e2));
  const e3 = await oturumla(KUL.yon, "update urunler set ad = ad where id = $1", [U.mamul], ESKI);
  ok("E3 eski istemcinin reçeteye dokunmayan yazması (ad) etkilenmez", e3.ok, kodu(e3) + " " + kisa(e3.ileti, 160));
  const e4 = await urunYazOt(KUL.yon, U.mamul, yeni, {}, YENI);
  ok("E4 yeni istemci (1.744.905) kimlikli satırla → KABUL; sürüm doğrulanmamış hâle gelir", e4.ok && (await durum(U.mamul)).dogrulandi === false, kodu(e4) + " " + kisa(e4.ileti, 200));
  const bozuk = (f) => TAM().map((x) => (x.id === "rs-1" ? f({ ...x, miktar: 28 }) : x));
  const e6 = await urunYazOt(KUL.yon, U.mamul, bozuk((x) => ({ ...x, prosesId: PR.saya })), {}, YENI);
  const e8 = await urunYazOt(KUL.yon, U.mamul, TAM(), { receteEkProsesler: ["RS kontrol", "RS paket"], receteEkProsesKimlik: { "RS kontrol": PR.kontrol, "RS paket": PR.kontrol } }, YENI);
  const e9 = await urunYazOt(KUL.yon, U.mamul, bozuk((x) => ({ ...x, birimId: F.m })), {}, YENI);
  ok("E5 yeni istemci: YAZILMIŞ ama çelişkili kimlik → M2284 (ad + kayıt yapılmadı): prosesId adıyla çelişen (RS saya ↔ «RS kesim»), birimId adıyla çelişen (Metre ↔ «Santimetre»), hammaddesiz proses kimliği adıyla çelişen",
    [e6, e9, e8].every((r) => r.kod === "M2284") && /RS kesim/.test(e6.ileti) && /RS paket/.test(e8.ileti) && /Santimetre/.test(e9.ileti),
    [e6, e9, e8].map((r) => `${kodu(r)} ${kisa(r.ileti, 90)}`).join(" | "));
  // TASLAK: eksik kimlik kaydı durdurmaz; durum 'taslak', doğrulanmış görünmez, üretimde kullanılamaz.
  const taslak = async (yaz, alan) => { const r = await yaz(); const d = r.ok && await durum(U.mamul); const h = d && await ihtiyac("ur-r3");
    return { r, d, h, var: !!(d && d.hatalar.some((x) => x.alan === alan && (x.adaylar || []).length > 0)) }; };
  const t5 = await taslak(() => urunYazOt(KUL.yon, U.mamul, bozuk((x) => { delete x.prosesId; return x; }), {}, YENI), "prosesId");
  const t7 = await taslak(() => urunYazOt(KUL.yon, U.mamul, bozuk((x) => { delete x.birimId; return x; }), {}, YENI), "birimId");
  const t8 = await taslak(() => urunYazOt(KUL.yon, U.mamul, TAM(), { receteEkProsesler: ["RS kontrol", "RS paket"], receteEkProsesKimlik: { "RS kontrol": PR.kontrol } }, YENI), "ekProses");
  ok("E5b TASLAK: prosesId / birimId / hammaddesiz proses kimliği EKSİK kayıt durdurmaz; durum «taslak» (doğrulanmış değil), eksik alan adaylarıyla listelenir",
    [t5, t7, t8].every((t) => t.r.ok && t.d.durum === "taslak" && t.d.dogrulandi === false && t.var),
    [t5, t7, t8].map((t) => `${kodu(t.r)} ${t.d && t.d.durum}:${t.var}`).join(" | "));
  ok("E5c taslak reçete üretimde kullanılamaz: ihtiyaç hesabı eksik kimliği hata olarak verir (başlatma M2275 / M2276 ile durur)",
    [t5, t7, t8].every((t) => t.h && t.h.hatalar.length > 0 && t.h.dogrulandi === false), [t5, t7, t8].map((t) => t.h && hataSinif(t.h)).join(" | "));
  await receteYaz(U.mamul, TAM(), TAM_EK);
  ok("E6 eski sürüme dönünce önceki doğrulama yeniden geçerli (aynı özet)", (await durum(U.mamul)).dogrulama_id === F.dog1, "");
}

// ════════ T — sabit kopya ve teslim ════════
async function grupT() {
  bolum("T — teslim sabit reçeteyi okur; canlı reçete değişikliği başlamış üretimi etkilemez");
  const adim = async (u, p) => d1("select id from stk2_uretim_adim where uretim_id = $1 and proses_id = $2", [u, p]);
  const ihId = async (u, v) => d1("select id from stk2_ihtiyac where sahip_id = $1 and varyant_id = $2", [u, v]);
  const A1 = await adim("ur-r1", PR.kesim), A2 = await adim("ur-r1", PR.saya);
  const I1 = await ihId("ur-r1", V.deriS), I40 = await ihId("ur-r1", V.t40), I41 = await ihId("ur-r1", V.t41);
  // Canlı reçete değişti + yeni sürüm doğrulandı (katsayı 40 cm).
  await receteYaz(U.mamul, TAM().map((x) => (x.id === "rs-1" ? { ...x, miktar: 40 } : x)), TAM_EK);
  const dy = await dogrula(U.mamul);
  ok("T0 canlı reçete değişti (25 → 40 cm) ve yeni sürüm doğrulandı", dy.ok && dy.s.dogrulama_id !== F.dog1, dy.ok ? dy.s.dogrulama_id : dy.ileti);
  const v1 = await cagir("stk2_is_ver", { istek: ist("ver"), adim_id: A1, personel_id: PER, adet: 3, satirlar: [{ ihtiyac_id: I1, depo_id: F.A, girilen_miktar: 0.75 }] });
  const at1 = v1.ok && v1.s.atama_id;
  ok("T1 kesim işi verildi (3 adet, 0,75 m)", v1.ok, kodu(v1) + " " + kisa(v1.ileti, 200));
  const on = await d1("select stk2_teslim_tuketim($1, 2, null)", [at1]);
  ok("T2 teslim önizlemesi 2 adet için SABİT reçeteden 0,5 m (canlı 40 cm DEĞİL)", on.satirlar.length === 1 && String(on.satirlar[0].beklenen) === "0.5", JSON.stringify(on.satirlar));
  const TES = (at, adet, satirlar, ek = {}) => cagir("stk2_teslim_al", { istek: ist("tes"), atama_id: at, adet, satirlar, ...ek });
  const t1 = await TES(at1, 2, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 0.8 }]);
  ok("T3 canlı reçeteye göre tüketim (40 cm × 2 = 0,8) → M2278 (sabit 0,5); teslim yapılmadı", t1.kod === "M2278" && /sabit reçeteye göre 0.5, girilen 0.8/.test(t1.ileti), kisa(t1.ileti, 300));
  // A3 15. tur: fire satırı Tanımlar'dan kimlikli FIRE nedeni ister (M2280); konu burada neden değil, ortak bir neden açılır.
  const ffN = await d1("select stk2_neden_ekle('Kesim firesi', '{FIRE}')");
  const t2 = await TES(at1, 2, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 0.5 }, { ihtiyac_id: I1, tur: "fire", girilen_miktar: 0.05, neden_id: ffN }]);
  ok("T4 sabit reçeteyle 0,5 + ayrıca fire 0,05 → KABUL", t2.ok, kodu(t2) + " " + kisa(t2.ileti, 200));
  const t3 = await TES(at1, 1, []);
  ok("T5 A3-R2: MALZEMELİ adımda tüketim satırı hiç yazılmayan teslim → M2278 «tüketim satırı yok … tüketimsiz teslim yalnız malzemesiz adımda» (unutulmuş satır kabul edilmez)",
    t3.kod === "M2278" && /tüketim satırı yok/.test(t3.ileti) && /malzemesiz adımda/.test(t3.ileti), kodu(t3) + " " + kisa(t3.ileti, 260));
  const t3b = await TES(at1, 1, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 0.25 }]);
  ok("T5b aynı teslim sabit tüketimle (0,25) yazılınca ustada kalan 0,2 m yetmez → M2220 (eksi kırpılmaz; tüketimsiz geçiş yolu yok)",
    t3b.kod === "M2220" && /yeterli malzeme yok/.test(t3b.ileti), kodu(t3b) + " " + kisa(t3b.ileti, 200));
  // Saya: bedene özel satırlar.
  const v2 = await cagir("stk2_is_ver", { istek: ist("ver"), adim_id: A2, personel_id: PER, adet: 3,
    satirlar: [{ ihtiyac_id: I40, depo_id: F.A, girilen_miktar: 2 }, { ihtiyac_id: I41, depo_id: F.A, girilen_miktar: 1 }] });
  const at2 = v2.ok && v2.s.atama_id;
  const s1 = await TES(at2, 2, [{ ihtiyac_id: I40, tur: "tuketim", girilen_miktar: 2 }]);
  ok("T6 bedene özel adımda beden dağılımı verilmedi (emir iki bedenli) → M2279 (tahmin edilmez)", s1.kod === "M2279" && /beden dağılımı/.test(s1.ileti), kisa(s1.ileti, 200));
  const s2 = await TES(at2, 2, [{ ihtiyac_id: I40, tur: "tuketim", girilen_miktar: 2 }], { bedenler: [{ olcu_id: O.b40, adet: 1 }, { olcu_id: O.b41, adet: 0 }] });
  ok("T7 beden toplamı işlenen adede eşit değil → M2279", s2.kod === "M2279" && /eşit olmalı/.test(s2.ileti), kisa(s2.ileti, 200));
  const s3 = await TES(at2, 1, [{ ihtiyac_id: I41, tur: "tuketim", girilen_miktar: 1 }], { bedenler: [{ olcu_id: O.b40, adet: 1 }] });
  ok("T8 40 bedeni teslimde 41 tabanı tüketmek → M2278 (beklenen 41: 0, 40: 1)", s3.kod === "M2278", kisa(s3.ileti, 300));
  const s4 = await TES(at2, 2, [{ ihtiyac_id: I40, tur: "tuketim", girilen_miktar: 2 }], { bedenler: [{ olcu_id: O.b40, adet: 2 }] });
  ok("T9 40 × 2, taban 40 × 2 → KABUL; beden dağılımı kaydedildi", s4.ok && (await d1("select string_agg(olcu_id || ':' || trim_scale(adet), ',') from stk2_uretim_teslim_beden where adim_id = $1", [A2])) === "b-40:2",
    kodu(s4) + " " + kisa(s4.ileti, 200));
  const s5 = await TES(at2, 1, [{ ihtiyac_id: I40, tur: "tuketim", girilen_miktar: 1 }], { bedenler: [{ olcu_id: O.b40, adet: 1 }] });
  ok("T10 40 bedeninde emir aşılıyor (emir 2, önce 2, bu 1) → M2279", s5.kod === "M2279" && /emri aşıyor/.test(s5.ileti), kisa(s5.ileti, 200));
  const sb = await TES(at2, 1, [], { bedenler: [{ olcu_id: "b-99", adet: 1 }] });
  ok("T11a emirde olmayan beden → M2279", sb.kod === "M2279", kisa(sb.ileti, 160));
  const s6 = await TES(at2, 1, [{ ihtiyac_id: I41, tur: "tuketim", girilen_miktar: 1 }], { bedenler: [{ olcu_id: O.b41, adet: 1 }] });
  ok("T11 41 × 1 → KABUL", s6.ok, kodu(s6) + " " + kisa(s6.ileti, 200));
  ok("T13 denetimler temiz", (await denetim()).length === 0, (await denetim()).join(" "));
}

// ════════ G — geri alma: kopya silinmez ════════
async function grupG() {
  bolum("G — başlatma geri alınınca reçete kopyası silinmez, 'geri_alindi' işaretlenir");
  const h = await ihtiyac("ur-r2");
  const b = await cagir("stk2_uretim_baslat", { istek: ist("bas"), uretim_id: "ur-r2", hesap_iz: h.hesap_iz });
  ok("G1 Taba emri başlatıldı (kopya geçerli)", b.ok && (await d1("select durum from stk2_uretim_recete where uretim_id = 'ur-r2'")) === "gecerli", kodu(b) + " " + kisa(b.ileti, 200));
  const n0 = await d1("select count(*)::int from stk2_uretim_recete_satir where uretim_id = 'ur-r2'");
  const g = await cagir("stk2_uretim_geri_al", { istek: ist("ugr"), islem_id: b.s.islem_id });
  const k = (await q("select durum, geri_alma_zamani is not null z, geri_istek, dogrulama_id from stk2_uretim_recete where uretim_id = 'ur-r2'"))[0];
  const n1 = await d1("select count(*)::int from stk2_uretim_recete_satir where uretim_id = 'ur-r2'");
  ok("G2 geri alındı: kopya ve satırları DURUYOR, durum 'geri_alindi' + zaman + geri alma isteği", g.ok && k && k.durum === "geri_alindi" && k.z && k.geri_istek === g.s.istek && n1 === n0 && n0 > 0,
    `${kodu(g)} ${JSON.stringify(k)} satır ${n0}→${n1}`);
  const v = await d1("select count(*)::int from stk2_uretim_recete_v where uretim_id = 'ur-r2' and durum = 'geri_alindi'");
  ok("G3 görünümde izlenebilir (stk2_uretim_recete_v)", v === n1, `${v}`);
  const s = await M.dene(c, "delete from stk2_uretim_recete where uretim_id = 'ur-r2'");
  ok("G4 kopya doğrudan silinemez (defter koruması)", !s.ok, kodu(s));
  ok("G5 denetimler temiz (U17: geri alınan üretimin kopyası geçerli değil)", (await denetim()).length === 0, (await denetim()).join(" "));
}

// ════════ U — denetim ════════
async function grupU() {
  bolum("U — denetim U17 / U18 (bozulma işlem içinde, geri alınır)");
  const bak = async (sql) => {
    await c.query("begin"); await c.query("set local session_replication_role = replica");
    await c.query(sql);
    const r = Object.fromEntries((await q("select kod, sayi from stk2_a3_denetim_v where kod in ('U17', 'U18')")).map((x) => [x.kod, Number(x.sayi)]));
    await c.query("rollback"); return r;
  };
  const u17 = await bak("update stk2_uretim_recete set durum = 'geri_alindi', geri_alma_zamani = now(), geri_istek = (select istek from stk2_istek limit 1) where uretim_id = 'ur-r1'");
  ok("U1 geçerli üretimin kopyası geçerli değilse U17 > 0", u17.U17 > 0, JSON.stringify(u17));
  const u18 = await bak("update stk2_uretim_recete_satir set ana_miktar = ana_miktar + 1 where uretim_id = 'ur-r1' and varyant_id = 'vry-rs-deri-S'");
  ok("U2 kopya satırı toplamı ihtiyaçtan farklıysa U18 > 0", u18.U18 > 0, JSON.stringify(u18));
  ok("U3 geri alındıktan sonra temiz", (await denetim()).length === 0, (await denetim()).join(" "));
}

// ════════ Y — yetki ════════
async function grupY() {
  bolum("Y — yetki ve erişim");
  const iz = (await durum(U.m2)).recete_iz;
  const y1 = await rpcOt(KUL.gor, "stk2_recete_dogrula", { istek: ist("y"), urun_id: U.m2, recete_iz: iz });
  const y2 = await rpcOt(KUL.urt, "stk2_recete_dogrula", { istek: ist("y"), urun_id: U.m2, recete_iz: iz });
  ok("Y1 yalnız görüntüleme / üretim başlatma yetkisi doğrulayamaz (uretim.recete_dogrula gerekir) → 42501", y1.kod === "42501" && y2.kod === "42501", `${kodu(y1)} · ${kodu(y2)}`);
  // Terlik reçetesini düzgün yap, yetkili doğrulasın.
  await receteYaz(U.m2, [sat("t-1", { pad: "RS kesim", pid: PR.kesim, h: U.taban, had: "RS Taban", beden: "40", olcuId: O.b40, birim: "Çift", birimId: F.cf, m: 1 })]);
  const y3 = await rpcOt(KUL.dog, "stk2_recete_dogrula", { istek: ist("y"), urun_id: U.m2, recete_iz: (await durum(U.m2)).recete_iz });
  ok("Y2 uretim.recete_dogrula yetkilisi doğrular (Yönetici değil)", y3.ok, kodu(y3) + " " + kisa(y3.ileti, 200));
  const y4 = await oturumla(KUL.gor, "select stk2_recete_durum($1) a, stk2_recete_ihtiyac('ur-t4') b", [U.m2]);
  ok("Y3 okuma işlevleri oturumlu kullanıcıya açık (salt okur)", y4.ok, kodu(y4) + " " + kisa(y4.ileti, 160));
  const y5 = await oturumla(KUL.dog, "insert into stk2_recete_dogrulama (donem_id, urun_id, ozet, icerik, istek) values ('D1', $1, $2, '{}'::jsonb, 'x')", [U.m2, "a".repeat(32)]);
  const y6 = await oturumla(KUL.dog, "update stk2_uretim_recete set durum = 'geri_alindi'", []);
  ok("Y4 tablolara doğrudan yazma reddedilir", !y5.ok && !y6.ok, `${kodu(y5)} · ${kodu(y6)}`);
  const mali = await d1(`select count(*)::int from information_schema.columns where table_name in ('stk2_uretim_recete_v', 'stk2_recete_dogrulama', 'stk2_uretim_recete', 'stk2_uretim_recete_satir')
    and column_name ~ '(ucret|tutar|fiyat|maliyet|bedel|kur|eposta|ad_soyad|kullanici)'`);
  ok("Y5 yeni tablo / görünümde mali alan ve kişi alanı yok", mali === 0, `${mali}`);
  const anon = await M.dene(c, "select has_function_privilege('anon', 'stk2_recete_dogrula(jsonb)', 'execute') a, has_function_privilege('anon', 'stk2_recete_durum(text)', 'execute') b");
  ok("Y6 anonim rol çağıramaz", anon.ok && !anon.rows[0].a && !anon.rows[0].b, JSON.stringify(anon.rows));
}

// ════════ A — ara proses: asıl prosese KİMLİKLE bağ, adım sırası (A3-R2) ════════
const ARA_R = () => [
  sat("n-1", { pad: "RS kesim", pid: PR.kesim, h: U.deri, had: "RS Deri", renk: "Siyah", renkId: R.siyah, birim: "Metre", birimId: F.m, m: 0.5 }),
  sat("n-2", { pad: "RS nakış", pid: ARA.nakis, h: U.ip, had: "RS İp", renk: "Taba", renkId: R.taba, birim: "Metre", birimId: F.m, m: 1 }),
];
// A3-E3 netleştirmesi: satırı olmayan ara proses (baskı) ancak «malzeme gerektirmez» AÇIKÇA işaretliyse malzemesizdir (varsayılan işaret baskıda).
const ARA_EK = (bag, asil, mz = [ARA.baski]) => ({ receteEkProsesler: ["RS kontrol"], receteEkProsesKimlik: { "RS kontrol": PR.kontrol }, araProsesEklentileri: bag,
  ...(asil ? { araProsesAsilKimlik: asil } : {}), ...(mz ? { araProsesMalzemesiz: mz } : {}) });
async function grupA() {
  bolum("A — ara proses: asıl prosese kimlikle bağlı; model 1 sırası (asıl → ara prosesleri → sonraki asıl)");
  await receteYaz(U.m4, ARA_R(), ARA_EK({ "RS kesim": [ARA.nakis, ARA.baski] }));
  const d0 = await durum(U.m4);
  const ha = d0.hatalar.find((x) => x.alan === "araProsesAsil");
  ok("A1 bağın asıl kimliği yok → taslak; hata «araProsesAsil», öneri «RS kesim» (reçetede adı aynı tek proses), adaylar yalnız reçetenin asıl adımları",
    d0.durum === "taslak" && ha && ha.oneri_id === PR.kesim && ha.adaylar.map((x) => x.id).sort().join(",") === [PR.kesim, PR.kontrol].sort().join(","),
    `${d0.durum} ${ha && ha.ileti} ${ha && JSON.stringify(ha.adaylar)}`);
  ok("A2 ara prosese bağlı hammadde satırı (n-2, prosesId = ara proses kimliği) hata DEĞİL", !d0.hatalar.some((x) => x.satir_id === "n-2"),
    d0.hatalar.map((x) => `${x.satir_id || x.ek_ad}:${x.alan}`).join(" "));
  const dg = await dogrula(U.m4, { ara_baglar: [{ asil_ad: "RS kesim", proses_id: PR.kesim }] });
  const ekA = await d1("select ek -> 'araProsesAsilKimlik' from urunler where id = $1", [U.m4]);
  ok("A3 doğrulama ekranında asıl seçildi → yazıldı (ek.araProsesAsilKimlik), sürüm doğrulandı", dg.ok && ekA && ekA["RS kesim"] === PR.kesim, dg.ok ? JSON.stringify(ekA) : dg.ileti);
  const h = await ihtiyac("ur-n1");
  ok("A4 adımlar: RS kesim → RS nakış (ara) → RS baskı (ara) → RS kontrol; ara adımlar asılın hemen ardından, bağdaki sırayla",
    h.adimlar.map((x) => `${x.proses_id}${x.ara ? "*" : ""}`).join(",") === [PR.kesim, ARA.nakis + "*", ARA.baski + "*", PR.kontrol].join(","),
    h.adimlar.map((x) => `${x.sira}:${x.proses_ad}${x.ara ? "(ara)" : ""}`).join(" "));
  ok("A5 ihtiyaçlar: kesim deri 0,5 × 2 = 1; nakış (ara) ip Taba 1 × 2 = 2; hata yok", ihOzet(h) === "1:deri-S=1 2:ip-T=2" && h.hatalar.length === 0, `${ihOzet(h)} ${hataSinif(h)}`);
  ok("A6 malzemesiz adımlar AÇIKÇA işaretli: RS baskı «ara_proses», RS kontrol «hammaddesiz»; kesim ve nakış malzemeli",
    h.adimlar.map((x) => (x.malzemesiz ? x.malzemesiz_neden : "-")).join(",") === "-,-,ara_proses,hammaddesiz", h.adimlar.map((x) => `${x.proses_ad}:${x.malzemesiz_neden || "-"}`).join(" "));
  // Bozuk bağlar (yönetim bağlantısıyla yazılıp durum okunur).
  const bak = async (bag, asil, recete = ARA_R(), mz) => { await receteYaz(U.m4, recete, ARA_EK(bag, asil, mz)); return (await durum(U.m4)).hatalar.map((x) => x.ileti).join(" | "); };
  const b1 = await bak({ "RS kesim": [ARA.nakis], "RS kontrol": [ARA.nakis] }, { "RS kesim": PR.kesim, "RS kontrol": PR.kontrol });
  const b2 = await bak({ "RS kesim": [ARA.baski] }, { "RS kesim": PR.kesim });
  const b3 = await bak({ "RS saya": [ARA.nakis] }, { "RS saya": PR.saya });
  ok("A7 belirsiz / eksik bağ durur: aynı ara proses iki asılın altında → «birden çok kez»; nakış satırı var ama nakış bağlı değil → «hiçbir asıl prosesine bağlı değil»; asıl reçetede adım değil → «adım değil»",
    /birden çok kez/.test(b1) && /hiçbir asıl prosesine bağlı değil/.test(b2) && /adım değil/.test(b3), `${kisa(b1, 120)} ‖ ${kisa(b2, 120)} ‖ ${kisa(b3, 120)}`);
  // A3-E3 netleştirmesi: «malzeme gerektirmez» açık tanımı.
  const KS = { "RS kesim": [ARA.nakis, ARA.baski] }, KA = { "RS kesim": PR.kesim };
  const m1 = await bak(KS, KA, ARA_R(), null);
  const m1d = await durum(U.m4);
  ok("A11 satırı OLMAYAN ara proses (baskı) işaretsiz → malzemesiz SAYILMAZ: «malzeme tanımı yok» hatası (ad), reçete doğrulanamaz",
    /RS baskı.*malzeme tanımı yok/.test(m1) && m1d.durum !== "dogrulandi" && m1d.hatalar.some((x) => x.alan === "araProsesMalzemesiz" && x.ara_proses_id === ARA.baski), `${m1d.durum} ${kisa(m1, 200)}`);
  const m2 = await bak(KS, KA, ARA_R(), [ARA.baski, ARA.nakis]);
  ok("A12 satırı OLAN ara proses (nakış) «malzeme gerektirmez» işaretli → çelişki hatası (ikisinden biri kalmalı)", /RS nakış.*işaretli ama reçete satırı var/.test(m2), kisa(m2, 200));
  // Renge bağlı: nakış satırı yalnız Siyah mamul renginde; renksiz emirde nakış adımının satırı yok ve işaretsiz → ihtiyaç hesabı DURUR.
  await q("begin");
  await q(`insert into stk_varyant (id, urun_id, renk_id, olcu_id) values ('vry-rs-m4S', '${U.m4}', '${R.siyah}', null)`);
  await receteYaz(U.m4, ARA_R().map((x) => (x.id === "n-2" ? { ...x, mamulRenk: "Siyah", mamulRenkId: R.siyah } : x)), ARA_EK(KS, KA));
  const m3 = await ihtiyac("ur-n1");
  await q("rollback");
  const m3a = (m3.adimlar || []).find((x) => x.proses_id === ARA.nakis);
  ok("A13 ara prosesin satırı başka renkte (Siyah) var, bu emirde yok, işaretsiz → adım «tanimsiz», hata: «bu emrin renginde reçete satırı yok … işaretli değil» (başlatma durur)",
    m3a && m3a.malzemesiz_neden === "tanimsiz" && (m3.hatalar || []).some((x) => /RS nakış.*bu emrin renginde reçete satırı yok.*işaretli değil/.test(x.ileti)),
    `${m3a && m3a.malzemesiz_neden} ${(m3.hatalar || []).map((x) => kisa(x.ileti, 120)).join(" | ")}`);
  await receteYaz(U.m4, ARA_R(), ARA_EK(KS, KA));
  const m4w = await urunYazOt(KUL.yon, U.m4, ARA_R(), { araProsesMalzemesiz: [PR.kesim] }, YENI);
  ok("A14 uygulama «malzeme gerektirmez» listesine ara proses OLMAYAN kimlik (asıl RS kesim) yazarsa → M2284 (kayıt yapılmadı)", m4w.kod === "M2284" && /malzeme gerektirmez/.test(m4w.ileti), `${kodu(m4w)} ${kisa(m4w.ileti, 160)}`);
  const m5w = await urunYazOt(KUL.yon, U.m4, ARA_R(), { araProsesMalzemesiz: [] }, ESKI);
  ok("A15 eski istemci (1.744.904) işareti değiştiremez → M2283", m5w.kod === "M2283", kodu(m5w));
  await receteYaz(U.m4, ARA_R(), ARA_EK({ "RS kesim": [ARA.nakis, ARA.baski] }, { "RS kesim": PR.kesim }));
  const w1 = await urunYazOt(KUL.yon, U.m4, ARA_R(), { araProsesAsilKimlik: { "RS kesim": PR.saya } }, YENI);
  ok("A8 yeni istemci asıl kimliği adıyla çelişen bağ yazarsa → M2284 (ad + kayıt yapılmadı)", w1.kod === "M2284" && /RS kesim/.test(w1.ileti), `${kodu(w1)} ${kisa(w1.ileti, 200)}`);
  const w2 = await urunYazOt(KUL.yon, U.m4, ARA_R().map((x) => (x.id === "n-1" ? (({ prosesId, ...y }) => y)(x) : x)), {}, YENI);
  const dg2 = await dogrula(U.m4, { atamalar: [{ satir_id: "n-1", alan: "prosesId", deger: PR.saya }] });
  ok("A9 doğrulamada satır adıyla çelişen proses kimliği (RS saya ↔ «RS kesim») atanamaz → M2281", w2.ok && dg2.kod === "M2281", `${kodu(w2)} · ${kodu(dg2)} ${kisa(dg2.ileti, 160)}`);
  await receteYaz(U.m4, ARA_R(), ARA_EK({ "RS kesim": [ARA.nakis, ARA.baski] }, { "RS kesim": PR.kesim }));
  const h2 = await ihtiyac("ur-n1");
  await cagir("stk2_fis_yaz", { istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: V.ipT, depo_id: F.A, girilen_miktar: 10 }] });
  // Ayırma (proses, varyant) — ara adımın ihtiyacı ara proses kimliğiyle ayrılır.
  const bs = await cagir("stk2_uretim_baslat", { istek: ist("bas"), uretim_id: "ur-n1", hesap_iz: h2.hesap_iz,
    ayirma: [{ proses_id: PR.kesim, varyant_id: V.deriS, depo_id: F.A, girilen_miktar: 1 }, { proses_id: ARA.nakis, varyant_id: V.ipT, depo_id: F.A, girilen_miktar: 2 }] });
  const ad = await q("select a.sira, a.proses_id, a.ara_proses_id, v.ara_proses, v.malzemesiz from stk2_uretim_adim a join stk2_uretim_adim_v v on v.adim_id = a.id where a.uretim_id = 'ur-n1' order by 1");
  ok("A10 başlatıldı (ara adımın ihtiyacı ara proses kimliğiyle ayrıldı): adım kayıtları sırayla, ara adımlar ara_proses_id ile işaretli, görünümde malzemesiz = baskı + kontrol",
    bs.ok && ad.map((x) => `${x.sira}:${x.proses_id}:${x.ara_proses_id ? "ara" : "-"}:${x.malzemesiz ? "M" : "-"}`).join(" ")
      === `1:${PR.kesim}:-:- 2:${ARA.nakis}:ara:- 3:${ARA.baski}:ara:M 4:${PR.kontrol}:-:M`, bs.ok ? JSON.stringify(ad) : bs.ileti);
}

// ════════ M — malzemesiz adım tüketimsiz; malzemeli adımda eksik tüketim RET (A3-R2) ════════
async function grupM() {
  bolum("M — malzemesiz proses tüketimsiz teslim edilir; malzemeli adımda unutulan tüketim reddedilir");
  const adim = (p) => d1("select id from stk2_uretim_adim where uretim_id = 'ur-n1' and proses_id = $1", [p]);
  const ih = (v) => d1("select id from stk2_ihtiyac where sahip_id = 'ur-n1' and varyant_id = $1", [v]);
  const Ik = await ih(V.deriS), In = await ih(V.ipT);
  const TES = (at, adet, satirlar, ek = {}) => cagir("stk2_teslim_al", { istek: ist("tes"), atama_id: at, adet, satirlar, ...ek });
  const VER = async (p, satirlar) => { const r = await cagir("stk2_is_ver", { istek: ist("ver"), adim_id: await adim(p), personel_id: PER, adet: 2, satirlar }); return r; };
  const k = await VER(PR.kesim, [{ ihtiyac_id: Ik, depo_id: F.A, girilen_miktar: 1 }]);
  const k1 = await TES(k.s && k.s.atama_id, 2, []);
  ok("M1 malzemeli adım (kesim) tüketimsiz teslim → M2278 «tüketim satırı yok»", k.ok && k1.kod === "M2278" && /tüketim satırı yok/.test(k1.ileti), `${kodu(k)} · ${kodu(k1)} ${kisa(k1.ileti, 200)}`);
  const k2 = await TES(k.s.atama_id, 2, [{ ihtiyac_id: Ik, tur: "tuketim", girilen_miktar: 1 }]);
  ok("M2 aynı teslim sabit tüketimle → KABUL", k2.ok, kodu(k2) + " " + kisa(k2.ileti, 200));
  const n = await VER(ARA.nakis, [{ ihtiyac_id: In, depo_id: F.A, girilen_miktar: 2 }]);
  const n1 = await TES(n.s && n.s.atama_id, 2, []);
  const n2 = n.ok && await TES(n.s.atama_id, 2, [{ ihtiyac_id: In, tur: "tuketim", girilen_miktar: 2 }]);
  ok("M3 hammaddeli ARA proses (nakış) normal proses gibi: tüketimsiz → M2278, tüketimle → KABUL", n.ok && n1.kod === "M2278" && n2.ok, `${kodu(n)} · ${kodu(n1)} · ${n2 && kodu(n2)}`);
  const b = await VER(ARA.baski, []);
  const b1 = b.ok && await TES(b.s.atama_id, 2, []);
  ok("M4 malzemesiz ARA proses (baskı, satırı yok) tüketimsiz teslim → KABUL", b.ok && b1 && b1.ok, `${kodu(b)} · ${b1 && kodu(b1)} ${b1 && kisa(b1.ileti, 200)}`);
  const c0 = await VER(PR.kontrol, []);
  const MAM = (a) => ({ mamul: [{ varyant_id: V.m4, depo_id: F.A, girilen_miktar: a }] });   // kontrol son adım: mamul girişi zorunlu
  const c1 = c0.ok && await TES(c0.s.atama_id, 1, [{ ihtiyac_id: Ik, tur: "tuketim", girilen_miktar: 0.5 }], MAM(1));
  const c2 = c0.ok && await TES(c0.s.atama_id, 2, [], MAM(2));
  ok("M5 hammaddesiz proses (kontrol, son adım): başka adımın ihtiyacından tüketim → M2278 «sabit reçetesinde yok»; tüketimsiz (mamul girişiyle) → KABUL",
    c0.ok && c1.kod === "M2278" && /sabit reçetesinde yok/.test(c1.ileti) && c2.ok, `${kodu(c0)} · ${c1 && kodu(c1)} · ${c2 && kodu(c2)}`);
  ok("M6 denetimler temiz", (await denetim()).length === 0, (await denetim()).join(" "));
}

// ════════ K — kutu rengi kimlikle (A3-R2) ════════
async function grupK() {
  bolum("K — değişken ambalajda kutu rengi emirdeki KİMLİKLE; ad yalnız gösterim, çelişkide durur");
  await q("insert into stk_renk (id, ad, tur) values ('rs-beyaz2', 'Beyaz', 'serbest')");
  await q(`insert into stk_varyant (id, urun_id, renk_id, olcu_id) values ('vry-rs-kutu-B2', '${U.kutu}', 'rs-beyaz2', null)`);
  const ek = JSON.stringify({ renkId: R.siyah, olcuIdleri: { 40: O.b40, 41: O.b41 } }), bm = JSON.stringify([{ beden: "40", miktar: 1 }]);
  await q(`insert into uretim (id, siparis_no, urun_id, adet, renk, ek, beden_miktarlari, ambalaj) values
    ('ur-k1', 'SNM-K1', '${U.mamul}', 1, 'Siyah', $1::jsonb, $2::jsonb, '{"renk": "Beyaz"}'::jsonb),
    ('ur-k2', 'SNM-K2', '${U.mamul}', 1, 'Siyah', $1::jsonb, $2::jsonb, '{"renk": "Beyaz", "renkId": "rs-beyaz2"}'::jsonb),
    ('ur-k3', 'SNM-K3', '${U.mamul}', 1, 'Siyah', $1::jsonb, $2::jsonb, '{"renk": "Kahve", "renkId": "rs-beyaz2"}'::jsonb),
    ('ur-k4', 'SNM-K4', '${U.mamul}', 1, 'Siyah', $1::jsonb, $2::jsonb, '{"renk": "Beyaz", "renkId": "${R.beyaz}"}'::jsonb)`, [ek, bm]);
  const k1 = await ihtiyac("ur-k1"), k2 = await ihtiyac("ur-k2"), k3 = await ihtiyac("ur-k3"), k4 = await ihtiyac("ur-k4");
  ok("K1 aynı adlı iki «Beyaz» kutu kaydı, emirde yalnız ad → «2 etkin kayda çıkıyor» (tahmin edilmez)", k1.hatalar.some((x) => x.sinif === "kutu" && /2 etkin kayda/.test(x.ileti)), hataSinif(k1));
  ok("K2 emirde kutu rengi kimliği (2. Beyaz) → o kayıt: kutu-B2 = 1, hata yok", /kutu-B2=1/.test(ihOzet(k2)) && k2.hatalar.length === 0, `${ihOzet(k2)} ${hataSinif(k2)}`);
  ok("K3 kimliğin adı emirdeki adla uyuşmuyor («Kahve» ↔ Beyaz kaydı) → durur, hiçbir kutu seçilmez", k3.hatalar.some((x) => x.sinif === "kutu" && /uyuşmuyor/.test(x.ileti)) && !/kutu/.test(ihOzet(k3)),
    `${ihOzet(k3)} ${(k3.hatalar.find((x) => x.sinif === "kutu") || {}).ileti}`);
  ok("K4 kimlik 1. Beyaz → kutu-B (aynı ad, farklı kayıt ayrı tutulur)", /kutu-B=1/.test(ihOzet(k4)) && !/kutu-B2/.test(ihOzet(k4)) && k4.hatalar.length === 0, `${ihOzet(k4)} ${hataSinif(k4)}`);
}

// ════════ O — model 1 planlama onayı: yalnız kimlik eki bayatlatmaz, gerçek değişiklik bayatlatır (A3-R2) ════════
async function grupO() {
  bolum("O — doğrulamanın kimlik ekleri model 1 onayını bayatlatmaz; onaydan sonra gerçek değişiklik bayatlatır");
  const U5 = "rs-mamul5";
  await q(`insert into urunler (id, ad, kategori, birim) values ('${U5}', 'RS Onay', 'Mamul', 'çift')`);
  const satO = (o = {}) => [{ id: "o-1", proses: "RS kesim", hammaddeUrunId: o.h || U.deri, hammaddeAd: "RS Deri", renk: o.renk || "Siyah", beden: "", birim: "Metre",
    miktar: o.m || 0.2, mamulRenk: "", mamulBeden: o.mb == null ? "Tüm Bedenler" : o.mb }];
  const onayla = async (imza) => q(`update urunler set ek = coalesce(ek, '{}'::jsonb) || jsonb_build_object('receteOnay', jsonb_build_object('imza', $2::text)) where id = $1`, [U5, imza]);
  const oku = async () => (await q("select ek -> 'receteOnay' o, (ek -> 'receteOnay' ->> 'sunucuOzet') = pln_recete_ozet(recete, ek) taze from urunler where id = $1", [U5]))[0];
  const ata = (renk) => [{ satir_id: "o-1", alan: "prosesId", deger: PR.kesim }, { satir_id: "o-1", alan: "birimId", deger: F.m }, { satir_id: "o-1", alan: "renkId", deger: renk }];
  // 1) Taze onay + yalnız kimlik ekleri.
  await receteYaz(U5, satO()); await onayla("i-1");
  const o0 = await oku();
  const r1 = await dogrula(U5, { atamalar: ata(R.siyah) });
  const o1 = await oku();
  ok("O1 onay doğrulamadan önce taze (174 damgası = reçete özeti); doğrulama prosesId + birimId + renkId (tek «Siyah») ekledi → onay TAZE kalır, eklenenler receteOnay.kimlikEkleri'nde",
    o0.taze === true && r1.ok && o1.taze === true && (o1.o.kimlikEkleri || []).map((x) => x.alan).sort().join(",") === "birimId,prosesId,renkId" && o1.o.imza === "i-1",
    `${o0.taze} → ${r1.ok ? o1.taze : r1.ileti} ${JSON.stringify(o1.o && o1.o.kimlikEkleri)}`);
  // 2) Onaydan sonra gerçek değişiklik → bayat; sonra doğrulama bunu aklamaz.
  await receteYaz(U5, satO()); await onayla("i-2");
  await receteYaz(U5, satO({ m: 0.3 }));
  const o2a = await oku();
  const r2 = await dogrula(U5, { atamalar: ata(R.siyah) });
  const o2 = await oku();
  ok("O2 onaydan sonra katsayı değişti (bayat) → doğrulama kimlik ekleri yazsa da onay BAYAT kalır (taşıma yok, damga aklanmaz)",
    o2a.taze === false && r2.ok && o2.taze === false && !o2.o.kimlikEkleri, `${o2a.taze} → ${o2.taze} ${JSON.stringify(o2.o)}`);
  // 3) Belirsiz ad (ip «Lacivert» iki kayıt) → seçilen kimlik model 1'in adla bulacağıyla aynı gösterilemez → taşınmaz.
  await receteYaz(U5, satO({ h: U.ip, renk: "Lacivert" })); await onayla("i-3");
  const r3 = await dogrula(U5, { atamalar: ata(R.lac2) });
  const o3 = await oku();
  ok("O3 aynı adlı iki renk kaydından biri seçildi → model 1 davranışı aynı kalacağı gösterilemez: hiçbir ek taşınmaz, onay yenilenmeli (bayat)",
    r3.ok && o3.taze === false && !o3.o.kimlikEkleri, `${kodu(r3)} ${o3.taze} ${JSON.stringify(o3.o)}`);
  // 4) Boş mamul bedeni → «Tüm Bedenler» içerik değişikliği → taşınmaz.
  await receteYaz(U5, satO({ mb: "" })); await onayla("i-4");
  const r4 = await dogrula(U5, { atamalar: [...ata(R.siyah), { satir_id: "o-1", alan: "mamulBeden", deger: "Tüm Bedenler" }] });
  const o4 = await oku();
  ok("O4 boş mamul bedenine «Tüm Bedenler» (kapsam değişikliği) → taşınmaz, onay bayat", r4.ok && o4.taze === false && !o4.o.kimlikEkleri, `${kodu(r4)} ${o4.taze}`);
  // A3-E3 netleştirmesi: istisna yalnız ANLAMI DEĞİŞTİRMEYEN eşleme.
  // 5) Proses adı Tanımlar'da iki kayda çıkıyor («RS boya» × 2) → seçilen kimliğin model 1'in adla okuduğuyla aynı olduğu gösterilemez.
  await receteYaz(U5, satO().map((x) => ({ ...x, proses: "RS boya" }))); await onayla("i-5");
  const r5 = await dogrula(U5, { atamalar: [{ satir_id: "o-1", alan: "prosesId", deger: PR.boya1 }, { satir_id: "o-1", alan: "birimId", deger: F.m }, { satir_id: "o-1", alan: "renkId", deger: R.siyah }] });
  const o5 = await oku();
  ok("O5 proses adı iki Tanımlar kaydına çıkıyor («RS boya»), biri seçildi → ek taşınmaz, onay bayat", r5.ok && o5.taze === false && !o5.o.kimlikEkleri, `${kodu(r5)} ${o5.taze} ${JSON.stringify(o5.o)}`);
  // 6) Uygulama onaya kendisi kimlik eki yazamaz (başka varyanta yönlendiren kimlik «ek» diye eski onayı korumasın).
  await receteYaz(U5, satO({ h: U.ip, renk: "Lacivert" })); await onayla("i-6");
  const w6 = await urunYazOt(KUL.yon, U5, satO({ h: U.ip, renk: "Lacivert" }).map((x) => ({ ...x, prosesId: PR.kesim, birimId: F.m, renkId: R.lac2 })),
    { receteOnay: { imza: "i-6", kimlikEkleri: [{ satir_id: "o-1", alan: "renkId", deger: R.lac2 }] } }, YENI);
  const o6 = await oku();
  ok("O6 uygulama receteOnay.kimlikEkleri'ne YENİ kayıt yazarsa → M2284 (kayıt yapılmadı), onay eski hâliyle", w6.kod === "M2284" && /kimlik eki/.test(w6.ileti) && !o6.o.kimlikEkleri,
    `${kodu(w6)} ${kisa(w6.ileti, 160)}`);
  const w7 = await urunYazOt(KUL.yon, U5, satO({ h: U.ip, renk: "Lacivert" }), { receteOnay: { imza: "i-7" } }, YENI);
  ok("O7 onayı yenilemek / eki çıkarmak serbest (kimlikEkleri'siz yeni onay) → KABUL", w7.ok, kodu(w7) + " " + kisa(w7.ileti, 160));
  // 8) Varyant düzeyi eşdeğerlik (doğrulamanın taşıma koşulu).
  const es = async (h, r, b, ri, oi) => d1("select stk2_a3r_varyant_esdeger($1, $2, $3, $4, $5)", [h, r, b, ri, oi]);
  const e8 = [await es(U.deri, "Siyah", "", R.siyah, null), await es(U.ip, "Lacivert", "", R.lac2, null), await es(U.ip, "Taba", "", R.lac1, null), await es(U.ip, "Taba", "", R.taba, null)];
  ok("O8 varyant eşdeğerliği: deri Siyah→siyah DOĞRU; ip «Lacivert» (iki kayıt) YANLIŞ; ip «Taba» adı + Lacivert kimliği (başka varyanta yönlendirme) YANLIŞ; ip Taba→taba DOĞRU",
    e8.join(",") === "true,false,false,true", e8.join(","));
}

// ════════ N — Modelhane ön denetimi (A3-R2) ════════
async function grupN() {
  bolum("N — Modelhane: henüz ürün olmayan modelin reçetesi aynı çekirdekten (salt okur) denetlenir");
  const eksik = [{ id: "mr-1", proses: "RS kesim", hammaddeUrunId: U.deri, hammaddeAd: "RS Deri", renk: "Siyah", beden: "", birim: "Metre", miktar: 0.3, mamulRenk: "", mamulBeden: "" }];
  const n1 = await d1("select stk2_recete_on_denetim($1::jsonb, '{}'::jsonb)", [JSON.stringify(eksik)]);
  const al = n1.hatalar.map((x) => x.alan).sort().join(",");
  ok("N1 kimliksiz model satırı → «taslak»: prosesId / birimId / renkId eksik (öneri + adaylar); mamul bedeni / rengi denetlenmez (mamulün kaydı yok)",
    n1.durum === "taslak" && al === "birimId,prosesId,renkId" && n1.hatalar.every((x) => x.adaylar.length > 0) && n1.hatalar.find((x) => x.alan === "prosesId").oneri_id === PR.kesim,
    `${n1.durum} ${n1.hatalar.map((x) => `${x.alan}:${x.oneri_id || "-"}`).join(" ")}`);
  const tam = [{ ...eksik[0], prosesId: PR.kesim, birimId: F.m, renkId: R.siyah }];
  const n2 = await d1("select stk2_recete_on_denetim($1::jsonb, '{}'::jsonb)", [JSON.stringify(tam)]);
  ok("N2 kimlikli model satırı → «kimlikler_tam», hata yok (doğrulama DEĞİL: ürün kendi kartında doğrulanır)", n2.durum === "kimlikler_tam" && n2.hatalar.length === 0, JSON.stringify(n2.hatalar));
  const n3 = await oturumla(KUL.gor, "select stk2_recete_on_denetim($1::jsonb, '{}'::jsonb) r", [JSON.stringify(tam)]);
  const an = await d1("select has_function_privilege('anon', 'stk2_recete_on_denetim(jsonb,jsonb)', 'execute')");
  ok("N3 oturumlu kullanıcı çağırır (salt okur), anonim çağıramaz", n3.ok && an === false, `${kodu(n3)} anon ${an}`);
}

(async () => {
  const bas = Date.now();
  let hata = null;
  try {
    await kur();
    if (SECIM.includes("P")) await grupP();
    await kurD1();
    const G = { H: grupH, D: grupD, B: grupB, E: grupE, T: grupT, G: grupG, U: grupU, Y: grupY, A: grupA, M: grupM, K: grupK, O: grupO, N: grupN };
    // B, T, G, U sıralı bağımlı (H reçeteyi kurar). Seçimden bağımsız olarak H önce koşar.
    if (!SECIM.includes("H")) await grupH();
    for (const g of ["H", "D", "B", "E", "T", "G", "U", "Y", "A", "M", "K", "O", "N"]) if (SECIM.includes(g)) await G[g]();
  } catch (e) { hata = e; kal++; kalanlar.push("BEKLENMEYEN"); console.log(`✗ BEKLENMEYEN HATA — ${e.stack || e}`); }
  finally {
    if (c) await c.end().catch(() => {});
    if (!process.env.RCT_TUT) { try { M.dbSil(DB); } catch (e) { /* yok */ } }
  }
  console.log(`\nÖZET: ${gec} ✓ / ${kal} ✗ (${Math.round((Date.now() - bas) / 1000)} sn)${kalanlar.length ? " — kalanlar: " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
