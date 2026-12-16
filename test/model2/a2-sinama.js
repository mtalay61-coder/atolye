// A2 SINAMALARI (223 §3) — YALNIZ YEREL PostgreSQL. Canlıya / deneme projesine bağlanmaz; şablondan (den210) türetilen ayrı veritabanları
// açılır, sonunda silinir. Gruplar: S (Ş), A, Y, T, G, R, K, I (İ), V — tek tek seçilir: node a2-sinama.js A,Y
// Ortam: KOPRU_PG (pg modülü), PGHOST/PGUSER. Ham çıktı: test/model2/cikti/a2-sinama.txt (koşturan yönlendirir).
// Kişi adı yok: sınama kullanıcıları uydurma e-postalar (m2yonetici / m2personel / m2onayci @atolye.local).
const path = require("path");
const fs = require("fs");
const O = require("./ortak");
const { psql, psqlDene, dbAc, dbSil, semaOzet, tablolar, degismezlik, farklar, baglan, dene, deneTx, ikili } = O;

const KOK = path.join(__dirname, "../..");
const M1 = path.join(KOK, "stok-v2/model2/M1-temel.sql");
// A2_SQL: başka bir M2 dosyasıyla koşmak için (ör. düzeltme ÖNCESİ sürümle "önce" ölçümü). Verilmezse depodaki dosya.
const M2 = process.env.A2_SQL || path.join(KOK, "stok-v2/model2/M2-ayirma.sql");
const M2G = path.join(KOK, "stok-v2/model2/M2-ayirma-geri-al.sql");
const G1 = path.join(KOK, "stok-v2/model2/G1-onkosul.sql");
const SABLON = process.env.M2_SABLON || "den210";
const ONEK = `a2s${process.pid}`;
const SECIM = (process.argv[2] || "S,A,Y,T,G,R,K,I,V").split(",");

let gec = 0, kal = 0, risk = 0;
const kalanlar = [];
const yaz = (s) => console.log(s);
function ok(kod, kosul, ayrinti = "") {
  if (kosul) gec++; else { kal++; kalanlar.push(kod); }
  yaz(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + ayrinti : ""}`);
}
const RISK = (kod, ayrinti) => { risk++; yaz(`⚠ ${kod} — ${ayrinti}`); };
const kisa = (s, n = 220) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const kodu = (r) => (r.ok ? "KABUL" : r.kod);
const olusan = [];
const yeniDb = (ad, kaynak) => { const db = `${ONEK}_${ad}`; dbAc(db, kaynak); olusan.push(db); return db; };
const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const n = (x) => (x == null ? null : Number(x));

// ───── sabitler (den210 şablonu) ─────
const V = { S40: "vry-ekr-Siyah-40", S41: "vry-ekr-Siyah-41", T40: "vry-ekr-Taba-40", T41: "vry-ekr-Taba-41", I40: "vry-inc-40", I41: "vry-inc-41" };
const UE = "ekr-bot", UI = "inc-bot", CARI = "ekr-musteri";
const KUL = {
  yon: "m2yonetici@atolye.local",
  per: "m2personel@atolye.local", // stok: ayirma, mal_kabul (devir / sapma onayı / silme YOK)
  ony: "m2onayci@atolye.local", // stok: ayirma, devir, mal_kabul, tartim_sapma_onay, silme
  duz: "m2duzenleyici@atolye.local", // stok: duzenleme (sapma onayı YOK) — tartım tanımı yetki sınaması (T10)
  trt: "m2tartimci@atolye.local", // stok: duzenleme + tartim_sapma_onay — tartım tanımını yazabilen
};

let istekNo = 0;
const ist = (on = "i") => `${on}-${process.pid}-${++istekNo}`;
const cagir = async (c, fn, yuk) => { const r = await dene(c, `select ${fn}($1::jsonb) r`, [JSON.stringify(yuk)]); if (r.ok) r.s = r.rows[0].r; return r; };
const cagirTx = async (c, fn, yuk) => { const r = await deneTx(c, `select ${fn}($1::jsonb) r`, [JSON.stringify(yuk)]); if (r.ok) r.s = r.rows[0].r; return r; };
const tek = async (c, sql, p) => (await c.query(sql, p)).rows[0];
const deger = async (c, sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };

// Yük yapıcılar
const AYR = (ih, depo, m, ek = {}) => ({ istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: ih, depo_id: depo, girilen_miktar: m, ...ek }] });
const COZ = (ih, depo, m) => ({ istek: ist("coz"), tur: "COZ", satirlar: [{ ihtiyac_id: ih, depo_id: depo, girilen_miktar: m }] });
const DEV = (ih, hedef, depo, m, neden) => ({ istek: ist("dev"), tur: "DEV", ...(neden ? { neden_id: neden } : {}),
  satirlar: [{ ihtiyac_id: ih, hedef_ihtiyac_id: hedef, depo_id: depo, girilen_miktar: m }] });
const ATRF = (k, h, ih, m) => ({ istek: ist("atrf"), kaynak_depo_id: k, hedef_depo_id: h, satirlar: [{ ihtiyac_id: ih, girilen_miktar: m }] });
const YOL = (kalem, ih, m, yon = "bagla", ek = {}) => ({ istek: ist("yol"), satirlar: [{ alis_kalem_id: kalem, ihtiyac_id: ih, yon, girilen_miktar: m, ...ek }] });
const ESLE = (kalem, varyant, birim, kalem_miktar, dogrulama) => ({ istek: ist("esle"), kalem_id: kalem, varyant_id: varyant, birim_id: birim,
  kalem_miktar, ...(dogrulama === undefined ? {} : { dogrulama }) });
const KBL = (siparis, depo, satirlar, ek = {}) => ({ istek: ist("kbl"), tur: siparis ? "siparisli" : "siparissiz", ...(siparis ? { siparis_id: siparis } : {}),
  cari_id: CARI, depo_id: depo, satirlar, ...ek });
const say = (varyant, m, kalem) => ({ ...(kalem ? { alis_kalem_id: kalem } : {}), varyant_id: varyant, kaynak: "sayim", kabul: { girilen_miktar: m } });
const fis = (c, yuk) => cagir(c, "stk2_fis_yaz", yuk);
const geri = (c, fisId, istek = ist("g")) => cagir(c, "stk2_geri_al", { istek, fis_id: fisId });
const GIR = (varyant, depo, m) => ({ istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: varyant, depo_id: depo, girilen_miktar: m }] });
const CIK = (varyant, depo, m, neden) => ({ istek: ist("cik"), tur: "CIK", neden_id: neden, satirlar: [{ varyant_id: varyant, depo_id: depo, girilen_miktar: m }] });
const TRF = (k, h, varyant, m) => ({ istek: ist("trf"), tur: "TRF", kaynak_depo_id: k, hedef_depo_id: h, satirlar: [{ varyant_id: varyant, girilen_miktar: m }] });

// Oturum (JWT benzetimi): işlem içinde authenticated rolüyle çağrı; sonuç döner, işlem kesinleşir ya da geri alınır.
// Oturum kimliği (JWT sub) KULLANICIYA ÖZGÜ (A2-E kapanışı): `stk2_istek_sonuc` sonucu yalnız isteği yazan oturuma verir; tek ortak sub
// bu sınırı ölçülemez kılardı. Kimlik e-postadan türetilir (aynı kullanıcı her çağrıda aynı); e-postasız çağrı eski ortak değeri taşır.
const subOf = (eposta) => (eposta ? `00000000-0000-4000-8000-${require("crypto").createHash("md5").update(eposta).digest("hex").slice(0, 12)}` : "00000000-0000-0000-0000-0000000000a2");
async function oturumla(c, eposta, fn, yuk, { kesinlestir = true } = {}) {
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
  await c.query("set local role authenticated");
  const r = await cagirTx(c, fn, yuk);
  await c.query(r.ok && kesinlestir ? "commit" : "rollback");
  return r;
}
// Düz SQL'i bir uygulama rolüyle (JWT benzetimi) çalıştırır; işlem her durumda geri alınır (yalnız ret / kabul ölçülür) ya da istenirse kesinleşir.
async function rolle(c, rol, eposta, sql, p = [], { kesinlestir = false } = {}) {
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: rol, ...(eposta ? { email: eposta } : {}), sub: subOf(eposta) })]);
  await c.query(`set local role ${rol}`);
  const r = await deneTx(c, sql, p);
  await c.query(r.ok && kesinlestir ? "commit" : "rollback");
  return r;
}
async function kullanicilar(c) {
  const k = [
    { id: "m2-y", kullaniciAdi: "m2yonetici", eposta: KUL.yon, rol: "Yönetici" },
    { id: "m2-p", kullaniciAdi: "m2personel", eposta: KUL.per, rol: "Personel", yetkiler: { stok: { ayirma: true, mal_kabul: true, kaydetme: true } } },
    { id: "m2-o", kullaniciAdi: "m2onayci", eposta: KUL.ony, rol: "Personel",
      yetkiler: { stok: { ayirma: true, devir: true, mal_kabul: true, tartim_sapma_onay: true, silme: true, kaydetme: true } } },
    { id: "m2-d", kullaniciAdi: "m2duzenleyici", eposta: KUL.duz, rol: "Personel", yetkiler: { stok: { duzenleme: true, kaydetme: true } } },
    { id: "m2-t", kullaniciAdi: "m2tartimci", eposta: KUL.trt, rol: "Personel", yetkiler: { stok: { duzenleme: true, tartim_sapma_onay: true, kaydetme: true } } },
  ];
  await c.query(`update tanimlar set veri = jsonb_set(jsonb_set(coalesce(veri, '{}'::jsonb), '{kullanicilar}', $1::jsonb), '{girisAktifMi}', 'true') where id = 'tekil'`, [JSON.stringify(k)]);
}

// ───── ortak fikstür: D1, iki depo (A, B) + boş depo C, birimler, ürün ayarları, nedenler, sınama üretimleri, ihtiyaçlar, sipariş ─────
// Ürün ekr-bot: ana birim Çift (0 ondalık), Koli = 25 çift. Ürün inc-bot: ana birim Metre (2 ondalık), Top = 50 m.
async function fikstur(c, { d0Once } = {}) {
  if (d0Once) await d0Once(c);
  await c.query("select stk2_donem_ac('D1')");
  const D = {}, B = {}, N = {}, I = {};
  for (const [k, ad] of [["A", "Depo A"], ["B", "Depo B"], ["C", "Depo C"]]) D[k] = await deger(c, "select stk2_depo_ekle($1)", [ad]);
  for (const [k, ad, ks] of [["cf", "Çift", "cf"], ["kl", "Koli", "kl"], ["m", "Metre", "mt"], ["top", "Top", "top"]]) B[k] = await deger(c, "select stk2_birim_ekle($1, $2)", [ad, ks]);
  await c.query("select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UE, B.cf, D.A]);
  await c.query("select stk2_urun_birim_tanimla($1, $2, 25, '{giris,cikis,transfer,alis,uretim,satis}')", [UE, B.kl]);
  await c.query("select stk2_urun_stok_ayar($1, $2, $3, 2, null)", [UI, B.m, D.A]);
  await c.query("select stk2_urun_birim_tanimla($1, $2, 50, '{giris,alis,uretim,satis}')", [UI, B.top]);
  N.fire = await deger(c, "select stk2_neden_ekle('Fire', '{CIK}')");
  N.devir = await deger(c, "select stk2_neden_ekle('Öncelik değişti', '{DEV}')");
  N.geri = await deger(c, "select stk2_neden_ekle('Hatalı kayıt', '{GERI}')");
  await c.query(`insert into uretim (id, siparis_no, urun_id) values ('ur-x', 'SNM-X', '${UE}'), ('ur-y', 'SNM-Y', '${UE}'), ('ur-z', 'SNM-Z', '${UI}')
    on conflict (id) do nothing`);
  const ihtiyac = (sahip_tur, sahip_id, varyant_id, miktar) => deger(c, "select stk2_ihtiyac_ac($1::jsonb)", [JSON.stringify({ sahip_tur, sahip_id, varyant_id, miktar })]);
  I.X = await ihtiyac("uretim", "ur-x", V.S40, 100);
  I.Y = await ihtiyac("uretim", "ur-y", V.S40, 100);
  await c.query(`insert into siparisler (id, tip, siparis_no, cari_id, durum) values ('as-1', 'Alış', 'AS-SNM-1', '${CARI}', 'Onaylandı'),
    ('ss-1', 'Satış', 'SS-SNM-1', 'inc-musteri', 'Onaylandı') on conflict (id) do nothing`);
  await c.query(`insert into siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, birim, ek) values ('sk-1', 'ss-1', '${UI}', 'İnceleme Bot', '1054', '40', 10, 'Metre', null)
    on conflict (id) do nothing`);
  await kullanicilar(c);
  return { D, B, N, I, ihtiyac };
}
// Alış kalemi ekle (eski yol gibi doğrudan): kimlik: {varyant, birim} verilirse ek.stk2 ile.
async function kalem(c, id, { miktar, birim = "Koli", karsilanan = 0, kimlik, ek = {}, renk = "Siyah", beden = "40", urun = UE }) {
  const e = { ...ek, ...(kimlik ? { stk2: { varyant_id: kimlik.varyant, birim_id: kimlik.birim } } : {}) };
  await c.query(`insert into siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, birim, ek) values ($1, 'as-1', $2, 'Ekran Bot', $3, $4, $5, $6, $7, $8::jsonb)`,
    [id, urun, renk, beden, miktar, karsilanan, birim, JSON.stringify(e)]);
}
const durum = async (c, varyant, depo) => {
  const r = await tek(c, "select trim_scale(depoda)::text d, trim_scale(ayrilan)::text a, trim_scale(serbest)::text s from stk2_depo_durum_v where varyant_id = $1 and depo_id = $2", [varyant, depo]);
  return r ? `${r.d}/${r.a}/${r.s}` : "yok";
};
const ihDurum = async (c, ih) => {
  const r = await tek(c, "select trim_scale(miktar)::text m, trim_scale(ayrilan)::text a, trim_scale(yolda)::text y, trim_scale(eksik)::text e from stk2_ihtiyac_v where id = $1", [ih]);
  return r ? `${r.m}/${r.a}/${r.y}/${r.e}` : "yok";
};
const tahsis = async (c, ih, depo) => (await deger(c, "select coalesce(trim_scale(sum(miktar))::text, '0') from stk2_tahsis_bakiye where ihtiyac_id = $1 and ($2::text is null or depo_id = $2)", [ih, depo || null]));
const yolda = async (c, ih, kalem_) => (await deger(c, "select coalesce(trim_scale(sum(miktar))::text, '0') from stk2_yolda_bakiye where ($1::text is null or ihtiyac_id = $1) and ($2::text is null or alis_kalem_id = $2)", [ih || null, kalem_ || null]));
const denetim = async (c) => (await c.query("select 'A1:' || kod k, sayi from stk2_denetim_v where sayi <> 0 union all select 'A2:' || kod, sayi from stk2_a2_denetim_v where sayi <> 0 order by 1")).rows;
const temizMi = async (c) => { const d = await denetim(c); return { temiz: d.length === 0, d: JSON.stringify(d) }; };
const adliMi = (r, ...adlar) => !r.ok && adlar.every((a) => String(r.ileti).includes(a));

// ════════════════ taban / kurulu ════════════════
let TABAN, M1DB, KURULU, DOKUNULMAZ;
function hazirla() {
  TABAN = yeniDb("taban", SABLON);
  DOKUNULMAZ = tablolar(TABAN);
  M1DB = yeniDb("m1", TABAN);
  psql(M1DB, ["-f", M1]);
  KURULU = yeniDb("kurulu", M1DB);
  psql(KURULU, ["-f", M2]);
  // Regresyon (A3 sonrası): M3_EK verilirse A3 paketi M2'nin üstüne kurulur; A2 davranış grupları (Ş dışında) aynı sonucu vermeli.
  // Ş grubu M2'nin kendi kurulum / geri alma ölçümüdür (A3 kuruluyken M2 tek başına geri alınamaz) — M3_EK ile seçilmez.
  if (process.env.M3_EK) psql(KURULU, ["-f", process.env.M3_EK]);
  // A4 regresyonu: M4_EK (boşlukla ayrılmış dosya listesi) M3_EK'in üstüne kurulur.
  if (process.env.M3_EK && process.env.M4_EK) for (const f of process.env.M4_EK.split(" ").filter(Boolean)) psql(KURULU, ["-f", f]);
  // 7-0b-1 paketli regresyon (ortak.js m7Kur): M7_EK=1 ise M7-0b1 EN SON kurulur, M7_BAYRAK=1 ise bayrak açılır.
  { const M7_NOT = O.m7Kur(KURULU); if (M7_NOT) yaz(`#${M7_NOT}`); }
}

// ════════════════ Ş — şema ve kurulum ════════════════
async function grupS() {
  yaz("\n── Ş — şema, kurulum, geri alma, erişim");
  // Ş1: önkoşul.
  const t = psqlDene(yeniDb("s1taban", TABAN), ["-f", M2]);
  ok("A2-Ş1a A1 kurulu değilken kurulmaz (önkoşul iletisi)", !t.ok && /M1-temel.sql\) kurulu değil/.test(t.hata), kisa(t.hata, 160));
  const bozuk = yeniDb("s1bozuk", M1DB);
  psql(bozuk, ["-c", "create or replace function public.stk2_ad(p_tur text, p_id text) returns text language sql stable as $$ select p_id $$"]);
  const b = psqlDene(bozuk, ["-f", M2]);
  const bTablo = psql(bozuk, ["-c", "select to_regclass('public.stk_tahsis') is null"]).trim();
  ok("A2-Ş1b A1 işlevi değişmiş kopyada kurulmaz (parmak izi), hiçbir A2 nesnesi oluşmaz", !b.ok && /parmak izi/.test(b.hata) && bTablo === "t", kisa(b.hata, 160));
  const iki = psqlDene(yeniDb("s1iki", KURULU), ["-f", M2]);
  ok("A2-Ş1c A2 kurulu kopyaya ikinci kez kurulmaz", !iki.ok && /zaten var/.test(iki.hata), kisa(iki.hata, 120));
  const ac = psql(KURULU, ["-c", "select count(*) from pg_proc where proname like 'stk2%'"]).trim();
  ok("A2-Ş1d A1 kurulu kopyaya hatasız kurulur", Number(ac) > 28, `stk2 işlev sayısı ${ac}`);

  // Ş2: geri alma.
  const s0 = semaOzet(M1DB);
  const bos = yeniDb("s2bos", KURULU);
  const g = psqlDene(bos, ["-f", M2G]);
  ok("A2-Ş2a boş kopyada geri al: şema dökümü A2 öncesiyle (A1 kurulu) birebir aynı (sahiplik / yetki dahil)", g.ok && semaOzet(bos).ozet === s0.ozet,
    `${g.ok ? "" : kisa(g.hata)} ${s0.ozet.slice(0, 12)} / ${semaOzet(bos).ozet.slice(0, 12)}`);
  // Geri alma güvenli A1 durumuna döner: istek defteri uygulama rollerine yine kapalı (okuma hakkı ve m1_okuma ilkesi geri AÇILMAZ).
  const istHak = (db) => psql(db, ["-c", `select (select count(*) from pg_policies where schemaname = 'public' and tablename = 'stk2_istek') || '/' ||
    (has_table_privilege('authenticated', 'public.stk2_istek', 'select') or has_table_privilege('anon', 'public.stk2_istek', 'select')
     or has_table_privilege('service_role', 'public.stk2_istek', 'select'))::text`]).trim();
  ok("A2-Ş2a' geri alma sonrası istek defteri (stk2_istek) uygulama rollerine kapalı: ilke yok, SELECT hakkı yok (A1 kurulumuyla aynı güvenli hâl)",
    istHak(bos) === "0/false" && istHak(M1DB) === "0/false", `geri alınmış ${istHak(bos)} · A1 ${istHak(M1DB)}`);
  const yeniden = psqlDene(bos, ["-f", M2]);
  ok("A2-Ş2b geri alınmış kopyaya yeniden kurulur", yeniden.ok, kisa(yeniden.hata));
  // Yalnız A2 tablosunda veri (tartım ayarı): onaysız ret + sayım; onaylı geçer; eski tabloların içeriği aynı.
  const v = yeniDb("s2veri", KURULU);
  psql(v, ["-c", "select stk2_donem_ac('D1')"]);
  const birim = psql(v, ["-c", "select stk2_birim_ekle('Çift', 'cf')"]).trim();
  const depo = psql(v, ["-c", "select stk2_depo_ekle('Depo A')"]).trim();
  psql(v, ["-c", `select stk2_urun_stok_ayar('${UE}', '${birim}', '${depo}', 0, null)`]);
  psql(v, ["-c", `select stk2_tartim_ayar_yaz('${UE}', null, 200, 1)`]);
  const sV = semaOzet(v).ozet, dV = degismezlik(v, DOKUNULMAZ);
  const r1 = psqlDene(v, ["-f", M2G]);
  ok("A2-Ş2c A2 tablosunda kayıt varken onaysız geri alma reddedilir, kaybolacak satırları sayar, hiçbir şey değişmez",
    !r1.ok && /stk2_tartim_ayar 1 satır/.test(r1.hata) && semaOzet(v).ozet === sV, kisa(r1.hata, 200));
  const r2 = psqlDene(v, ["-c", "set stk2.geri_al_onay = 'VERILER-SILINSIN'", "-f", M2G]);
  // A1 tabloları (stk_depo, birim, urun_stok_ayar) A1'in kendi kayıtlarıdır; şema A1 hâline döner, eski tablolar aynı kalır.
  const dV2 = degismezlik(v, DOKUNULMAZ);
  const sema1 = semaOzet(v).ozet;
  ok("A2-Ş2d onaylı geri alma çalışır: şema A1 hâli, eski tabloların içeriği aynı", r2.ok && sema1 === s0.ozet && farklar(dV, dV2).length === 0,
    `${r2.ok ? "" : kisa(r2.hata)} fark: ${farklar(dV, dV2).join(",")}`);
  // A2 kaydı A1 defterine de işlenmişse onayla bile ret.
  const w = yeniDb("s2a1", KURULU), cw = await baglan(w);
  try {
    const { D, I } = await fikstur(cw);
    await fis(cw, GIR(V.S40, D.A, 10));
    await cagir(cw, "stk2_tahsis_yaz", AYR(I.X, D.A, 2));
  } finally { await cw.end(); }
  const sW = semaOzet(w).ozet;
  const r3 = psqlDene(w, ["-c", "set stk2.geri_al_onay = 'VERILER-SILINSIN'", "-f", M2G]);
  ok("A2-Ş2e A2 fişi A1 defterine işlenmişse onayla bile geri alınmaz; ileti sayar; hiçbir şey değişmez",
    !r3.ok && /A2 türünde 1 fiş/.test(r3.hata) && /A2 işleminde 1 kayıt/.test(r3.hata) && semaOzet(w).ozet === sW, kisa(r3.hata, 220));

  // Ş3: statik tarama + tetikleyici listesi.
  const metin = fs.readFileSync(M2, "utf8") + fs.readFileSync(M2G, "utf8");
  const yeniTablolar = new Set(psql(KURULU, ["-c", "select tablename from pg_tables where schemaname = 'public'"]).trim().split("\n").filter((x) => !DOKUNULMAZ.includes(x)));
  const hedefler = [...metin.matchAll(/\b(insert\s+into|update|delete\s+from|truncate)\s+(public\.)?([a-z_0-9]+)/gi)].map((m) => m[3].toLowerCase())
    .filter((x) => !["set", "of", "or", "on", "pg_temp", "stk2_a2_anahtar", "stk2_a2_tsatir", "stk2_a2_kesin"].includes(x));
  const eskiye = [...new Set(hedefler.filter((x) => DOKUNULMAZ.includes(x)))];
  ok("A2-Ş3a SQL dosyaları eski (canlıdaki) tablolara veri yazan deyim içermez", eskiye.length === 0, `eski tablo hedefi: [${eskiye.join(",")}] · yeni hedefler ${[...new Set(hedefler)].filter((x) => yeniTablolar.has(x)).length}`);
  const etiketli = metin.match(/\$[A-Za-z_][A-Za-z_0-9]*\$/g) || [];
  ok("A2-Ş3b yalnız düz $$ (etiketli dolar sınırlayıcı yok)", etiketli.length === 0, etiketli.join(","));
  const tet = (db) => psql(db, ["-c", `select tgrelid::regclass || '.' || tgname from pg_trigger where not tgisinternal and tgrelid::regclass::text = any (string_to_array('${DOKUNULMAZ.join(",")}', ',')) order by 1`]).trim().split("\n");
  const t0 = tet(M1DB), t1 = tet(KURULU);
  const eklenen = t1.filter((x) => !t0.includes(x)).sort(), silinen = t0.filter((x) => !t1.includes(x));
  ok("A2-Ş3c eski tablolara yalnız iki tetikleyici eklenir (uretim A2-R, siparis_kalemleri eşleme silme koruması)",
    silinen.length === 0 && esit(eklenen, ["siparis_kalemleri.ab_stk2_kalem_esleme_koru", "uretim.a0_stk2_uretim_rez_koru"]), eklenen.join(", "));
  const sut = (db) => psql(db, ["-c", `select md5(string_agg(table_name || '.' || column_name || ':' || data_type || ':' || coalesce(column_default, '') || ':' || is_nullable, ',' order by table_name, ordinal_position))
    from information_schema.columns where table_schema = 'public' and table_name = any (string_to_array('${DOKUNULMAZ.join(",")}', ','))`]).trim();
  ok("A2-Ş3d eski tabloların sütunları ve içeriği kurulumdan sonra aynı", sut(M1DB) === sut(KURULU) && farklar(degismezlik(M1DB, DOKUNULMAZ), degismezlik(KURULU, DOKUNULMAZ)).length === 0);

  // Ş4: erişim.
  const A2T = ["stk2_ihtiyac", "stk_tahsis", "stk2_tahsis_bakiye", "stk2_tahsis_kaynak_bag", "stk_yolda_bag", "stk2_yolda_bakiye", "stk2_yolda_kaynak_bag",
    "stk2_kalem_esleme", "stk2_kabul", "stk2_kabul_satir", "stk_tartim", "stk2_tartim_ayar", "stk2_ambalaj_dara",
    "stk2_ihtiyac_v", "stk2_tahsis_v", "stk2_yolda_v", "stk2_depo_durum_v", "stk2_kalem_esleme_v", "stk2_kabul_v", "stk2_tartim_v", "stk2_a2_denetim_v"];
  const liste = A2T.map((x) => `'${x}'`).join(",");
  const yazma = psql(KURULU, ["-c", `select coalesce(string_agg(r || ':' || c.relname || ':' || h, ','), '') from pg_class c join pg_namespace s on s.oid = c.relnamespace
    cross join unnest(array['anon','authenticated','service_role']) r cross join unnest(array['insert','update','delete','truncate','references','trigger']) h
    where s.nspname = 'public' and c.relname in (${liste}) and has_table_privilege(r, c.oid, h)`]).trim();
  const okuma = psql(KURULU, ["-c", `select coalesce(string_agg(r || ':' || c.relname, ','), '') from pg_class c join pg_namespace s on s.oid = c.relnamespace
    cross join unnest(array['anon','service_role']) r where s.nspname = 'public' and c.relname in (${liste}) and has_table_privilege(r, c.oid, 'select')`]).trim();
  const authOku = psql(KURULU, ["-c", `select count(*) from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relname in (${liste}) and has_table_privilege('authenticated', c.oid, 'select')`]).trim();
  ok("A2-Ş4a A2 tablo / görünümlerinde hiçbir uygulama rolünün yazma hakkı yok; anon / service_role okuyamaz; authenticated okur",
    yazma === "" && okuma === "" && authOku === String(A2T.length), `yazma [${kisa(yazma)}] okuma [${kisa(okuma)}] auth okur ${authOku}/${A2T.length}`);
  const gHak = psql(KURULU, ["-c", `select coalesce(string_agg(r || ':' || h, ','), '') from unnest(array['anon','authenticated','service_role','public']) r
    cross join unnest(array['select','insert','update','delete','truncate','references','trigger']) h
    where case when r = 'public' then exists (select 1 from aclexplode(coalesce((select relacl from pg_class where oid = 'public.stk2_tartim_gecmis'::regclass), '{}')) a where a.grantee = 0)
          else has_table_privilege(r, 'public.stk2_tartim_gecmis', h) end`]).trim();
  ok("A2-Ş4a' tartım tanımı geçmişi (stk2_tartim_gecmis): hiçbir uygulama rolü okuyamaz / yazamaz (authenticated dahil; okuma yalnız yetkili işlevle)",
    gHak === "", gHak || "hak yok");
  const yetkili = (rol) => psql(KURULU, ["-c", `select coalesce(string_agg(p.proname, ',' order by p.proname), '') from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public' and p.proname like 'stk2%' and has_function_privilege('${rol}', p.oid, 'execute')`]).trim();
  const A1K = ["stk2_depo_ekle", "stk2_depo_guncelle", "stk2_depo_aktif", "stk2_depo_sil", "stk2_birim_ekle", "stk2_birim_guncelle", "stk2_birim_aktif",
    "stk2_birim_donusum_tanimla", "stk2_urun_stok_ayar", "stk2_urun_birim_tanimla", "stk2_neden_ekle", "stk2_durdurma", "stk2_fis_yaz", "stk2_geri_al"];
  const A2K = ["stk2_tahsis_yaz", "stk2_tahsis_transfer", "stk2_kalem_esle", "stk2_yolda_yaz", "stk2_kabul_yaz", "stk2_kabul_tartim", "stk2_kabul_sayim",
    "stk2_kabul_onay", "stk2_tartim_ayar_yaz", "stk2_ambalaj_dara_yaz", "stk2_tartim_gecmis_oku", "stk2_istek_sonuc"];
  const beklenen = [...A1K, ...A2K].sort().join(",");
  ok("A2-Ş4b authenticated yalnız 14 A1 + 12 A2 kullanıcı işlevini çağırır; iç işlevler (stk2_a2_*, stk2_ihtiyac_ac) kapalı; anon / service_role hiçbirini",
    yetkili("authenticated") === beklenen && yetkili("anon") === "" && yetkili("service_role") === "", kisa(yetkili("authenticated"), 300));
  const sira = psql(KURULU, ["-c", "select coalesce(string_agg(r || ':' || q || ':' || h, ','), '') from unnest(array['anon','authenticated','service_role']) r cross join unnest(array['stk2_kabul_no_seq','stk2_yolda_sira_seq','stk2_tartim_gecmis_id_seq']) q cross join unnest(array['usage','select','update']) h where has_sequence_privilege(r, q, h)"]).trim();
  ok("A2-Ş4c A2 sıraları uygulama rollerine kapalı", sira === "", sira);
  const mali = psql(KURULU, ["-c", `select coalesce(string_agg(table_name || '.' || column_name, ','), '') from information_schema.columns where table_schema = 'public' and table_name in (${liste})
    and column_name ~ '(fiyat|tutar|maliyet|ucret|ücret|kur|para|kdv|iskonto|bedel)'`]).trim();
  ok("A2-Ş4d A2 tablo / görünümlerinde mali alan yok", mali === "", mali);
  const c = await baglan(yeniDb("s4oturum", KURULU));
  try {
    const { D, I } = await fikstur(c);
    await c.query("begin");
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: KUL.yon, sub: subOf(KUL.yon) })]);
    await c.query("set local role authenticated");
    const e1 = await deneTx(c, `insert into stk_tahsis (fis_id, donem_id, satir_no, ihtiyac_id, varyant_id, urun_id, depo_id, girilen_miktar, girilen_birim_id, katsayi, miktar)
      values ('x', 'D1', 1, '${I.X}', '${V.S40}', '${UE}', '${D.A}', 1, 'x', 1, 1)`);
    const e2 = await deneTx(c, "update stk2_tahsis_bakiye set miktar = 99");
    const e3 = await deneTx(c, "select stk2_ihtiyac_ac('{}'::jsonb)");
    const e4 = await deneTx(c, "select stk2_a2_alg('D1', 'x', 'x')");
    const e5 = await deneTx(c, "select count(*) from stk2_tahsis_v");
    await c.query("rollback");
    ok("A2-Ş4e Yönetici oturumuyla bile tabloya doğrudan yazma ve iç işlev çağrısı 42501; görünüm okunur",
      [e1, e2, e3, e4].every((x) => kodu(x) === "42501") && e5.ok, [e1, e2, e3, e4, e5].map(kodu).join(","));
  } finally { await c.end(); }
}


// ════════════════ A — ayırma (AYR / ÇÖZ / DEV / ayrılmış transfer) ════════════════
async function grupA() {
  yaz("\n── A — ayırma: yalnız seçilen deponun serbesti, aynı stok iki işe ayrılmaz, ÇÖZ / DEV, serbestten çıkış, ayrılmış mal transferi");
  const db = yeniDb("a", KURULU), c = await baglan(db);
  try {
    const { D, N, I, ihtiyac } = await fikstur(c);
    const deg0 = degismezlik(db, DOKUNULMAZ);
    await fis(c, GIR(V.S40, D.A, 10));
    await fis(c, GIR(V.S40, D.B, 5));
    // A1
    let r = await cagir(c, "stk2_tahsis_yaz", AYR(I.X, D.A, 12));
    ok("A2-A1 A'da 10 serbest, B'de 5 → A'dan 12 ayırma ret (M2101); B'ye bakılmaz, ileti iki deponun durumunu adla söyler",
      kodu(r) === "M2101" && adliMi(r, "«Depo A»", "Depo B: depoda 5", "«Ekran Bot / Siyah / 40»") && await tahsis(c, I.X) === "0", kisa(r.ileti, 260));
    // A2
    const a8 = await cagir(c, "stk2_tahsis_yaz", AYR(I.X, D.A, 8));
    const y3 = await cagir(c, "stk2_tahsis_yaz", AYR(I.Y, D.A, 3));
    const y2 = await cagir(c, "stk2_tahsis_yaz", AYR(I.Y, D.A, 2));
    ok("A2-A2 aynı stok iki işe ayrılamaz: X'e 8 ayrıldı → Y'ye 3 ret (M2101), 2 kabul; A: depoda/ayrılmış/serbest 10/10/0",
      a8.ok && kodu(y3) === "M2101" && y2.ok && await durum(c, V.S40, D.A) === "10/10/0", `${kodu(a8)} ${kodu(y3)} ${kodu(y2)} ${await durum(c, V.S40, D.A)}`);
    // A3
    const Z = await ihtiyac("uretim", "ur-x", V.S41, 5);
    await fis(c, GIR(V.S41, D.A, 20));
    const z6 = await cagir(c, "stk2_tahsis_yaz", AYR(Z, D.A, 6));
    const z5 = await cagir(c, "stk2_tahsis_yaz", AYR(Z, D.A, 5));
    ok("A2-A3 aşırı ayırma yok: ihtiyaç 5 → 6 ret (M2102), 5 kabul; serbest 15", kodu(z6) === "M2102" && z5.ok && await durum(c, V.S41, D.A) === "20/5/15",
      `${kodu(z6)} ${kisa(z6.ileti, 140)} · ${kodu(z5)} ${await durum(c, V.S41, D.A)}`);
    // A4
    const c9 = await cagir(c, "stk2_tahsis_yaz", COZ(I.X, D.A, 9));
    const c3 = await cagir(c, "stk2_tahsis_yaz", COZ(I.X, D.A, 3));
    const fiz = await deger(c, "select trim_scale(sum(miktar))::text from stk_bakiye where varyant_id = $1", [V.S40]);
    ok("A2-A4 ÇÖZ tahsisten fazla ret (M2103); ÇÖZ 3 → serbest 3 artar, fiziksel toplam değişmez (15)",
      kodu(c9) === "M2103" && c3.ok && await durum(c, V.S40, D.A) === "10/7/3" && fiz === "15", `${kodu(c9)} ${kodu(c3)} ${await durum(c, V.S40, D.A)} fiz ${fiz}`);
    // A5
    const dPer = await oturumla(c, KUL.per, "stk2_tahsis_yaz", DEV(I.X, I.Y, D.A, 2, N.devir));
    const dNed = await cagir(c, "stk2_tahsis_yaz", DEV(I.X, I.Y, D.A, 2));
    const toplam0 = await deger(c, "select trim_scale(sum(miktar))::text from stk2_tahsis_bakiye where varyant_id = $1", [V.S40]);
    const dOk = await oturumla(c, KUL.ony, "stk2_tahsis_yaz", DEV(I.X, I.Y, D.A, 2, N.devir));
    const toplam1 = await deger(c, "select trim_scale(sum(miktar))::text from stk2_tahsis_bakiye where varyant_id = $1", [V.S40]);
    const dB = await oturumla(c, KUL.ony, "stk2_tahsis_yaz", DEV(I.X, I.Y, D.B, 1, N.devir));
    ok("A2-A5 DEV: izinsiz 42501 (gereken izin 'devir' adıyla), nedensiz M2104; izinli + nedenli: X 5→3, Y 2→4 aynı depoda, toplam tahsis (7) ve fiziksel aynı; başka depodan (B) devir ret",
      kodu(dPer) === "42501" && /devir/.test(dPer.ileti) && kodu(dNed) === "M2104" && dOk.ok && await tahsis(c, I.X, D.A) === "3" && await tahsis(c, I.Y, D.A) === "4"
        && toplam0 === toplam1 && kodu(dB) === "M2103" && await durum(c, V.S40, D.A) === "10/7/3",
      `${kodu(dPer)} ${kisa(dPer.ileti, 80)} · ${kodu(dNed)} · ${kodu(dOk)} ${toplam0}→${toplam1} · B ${kodu(dB)}`);
    // A6 (220 örneğinin sayıları ayrı varyantta: depoda 10, ayrılmış 8)
    const W = await ihtiyac("uretim", "ur-y", V.T40, 50);
    await fis(c, GIR(V.T40, D.A, 10));
    await cagir(c, "stk2_tahsis_yaz", AYR(W, D.A, 8));
    const k3 = await fis(c, CIK(V.T40, D.A, 3, N.fire));
    const k2 = await fis(c, CIK(V.T40, D.A, 2, N.fire));
    ok("A2-A6 serbestten çıkış: depoda 10, ayrılmış 8 → A1 ÇIK 3 ret (M2101, ileti ayrı işlemi adlandırır), 2 kabul; sonra 8/8/0",
      kodu(k3) === "M2101" && /ayrılmış mal transferi/.test(k3.ileti) && k2.ok && await durum(c, V.T40, D.A) === "8/8/0", `${kodu(k3)} ${kisa(k3.ileti, 200)} · ${kodu(k2)}`);
    // A9 (transfer ayrımı) — A7'den önce: depoda 8, ayrılmış 8.
    const t1 = await fis(c, TRF(D.A, D.B, V.T40, 1));
    const t2 = await cagir(c, "stk2_tahsis_transfer", ATRF(D.A, D.B, W, 9)); // W'nin A'daki tahsisi 8
    const t3 = await cagir(c, "stk2_tahsis_transfer", ATRF(D.B, D.A, W, 1)); // W'nin B'de tahsisi yok
    const t4 = await cagir(c, "stk2_tahsis_transfer", { istek: ist(), kaynak_depo_id: D.A, hedef_depo_id: D.B, satirlar: [{ varyant_id: V.T40, girilen_miktar: 1 }] });
    ok("A2-A9 normal TRF ayrılmış malı taşıyamaz (M2101); ayrılmış transfer tahsisten fazlasını (9 > 8) ve tahsisi olmayan kaynaktan taşıyamaz (M2103); ihtiyaçsız (serbest) satır ret",
      kodu(t1) === "M2101" && kodu(t2) === "M2103" && kodu(t3) === "M2103" && !t4.ok && ["M2100", "M2106"].includes(t4.kod),
      `TRF ${kodu(t1)} · W(A→B) 9 ${kodu(t2)} · W(B→A) ${kodu(t3)} ${kisa(t3.ileti, 100)} · serbest satır ${kodu(t4)} ${kisa(t4.ileti, 100)}`);
    // A7
    const fizT0 = await deger(c, "select trim_scale(sum(miktar))::text from stk_bakiye where varyant_id = $1", [V.T40]);
    const tr = await cagir(c, "stk2_tahsis_transfer", ATRF(D.A, D.B, W, 4));
    const fizT1 = await deger(c, "select trim_scale(sum(miktar))::text from stk_bakiye where varyant_id = $1", [V.T40]);
    const trSatir = tr.ok ? await tek(c, `select f.tur, (select count(*) from stk_tahsis t where t.fis_id = f.id) ts, (select count(*) from stk_tahsis t where t.fis_id = f.id and t.ihtiyac_id is null) bos,
      (select count(*) from stk2_hareket h where h.fis_id = f.id) hs from stk2_fis f where f.id = $1`, [tr.s.fis_id]) : {};
    ok("A2-A7 ayrılmış mal transferi: (W, A) 8→4, (W, B) 0→4; W toplamı 8 aynı; fiziksel toplam aynı; fiş TRF, 2 tahsis + 2 fiziksel satır, hepsi ihtiyaç kaynaklı",
      tr.ok && await tahsis(c, W, D.A) === "4" && await tahsis(c, W, D.B) === "4" && await tahsis(c, W) === "8" && fizT0 === fizT1
        && trSatir.tur === "TRF" && trSatir.ts === "2" && trSatir.bos === "0" && trSatir.hs === "2" && await durum(c, V.T40, D.B) === "4/4/0",
      `${kodu(tr)} ${kisa(tr.ileti)} ${JSON.stringify(trSatir)} B ${await durum(c, V.T40, D.B)}`);
    // A8 (S-A2-2): satış kalemi ihtiyacı aynı altyapıyı kullanır.
    await fis(c, GIR(V.I40, D.A, 10));
    const P = await ihtiyac("uretim", "ur-z", V.I40, 10), S = await ihtiyac("satis_kalem", "sk-1", V.I40, 10);
    const s6 = await cagir(c, "stk2_tahsis_yaz", AYR(S, D.A, 6));
    const p5 = await cagir(c, "stk2_tahsis_yaz", AYR(P, D.A, 5));
    const p4 = await cagir(c, "stk2_tahsis_yaz", AYR(P, D.A, 4));
    const s1 = await cagir(c, "stk2_tahsis_yaz", COZ(S, D.A, 1));
    const st = await cagir(c, "stk2_tahsis_transfer", ATRF(D.A, D.B, S, 2));
    const yanlis = await dene(c, "select stk2_ihtiyac_ac($1::jsonb)", [JSON.stringify({ sahip_tur: "satis_kalem", sahip_id: "nokta-yok", varyant_id: V.I40, miktar: 1 })]);
    ok("A2-A8 satış kalemi ihtiyacı (iç işlevle): AYR / ÇÖZ / ayrılmış transfer üretimle aynı; iki sahip türü aynı serbesti paylaşır (S 6 ayırınca P'ye 5 ret, 4 kabul); geçersiz satış kalemi ret",
      s6.ok && kodu(p5) === "M2101" && p4.ok && s1.ok && st.ok && await tahsis(c, S, D.A) === "3" && await tahsis(c, S, D.B) === "2" && await durum(c, V.I40, D.A) === "8/7/1" && kodu(yanlis) === "M2100",
      `${[s6, p5, p4, s1, st, yanlis].map(kodu).join(",")} · A ${await durum(c, V.I40, D.A)}`);
    const tz = await temizMi(c);
    ok("A-son denetim temiz (Σ satır = bakiye, kural 2, kural 7, bağlar)", tz.temiz, tz.d);
    ok("A2-V2(A) A grubunun işlemleri eski tabloların içeriğini değiştirmedi", farklar(deg0, degismezlik(db, DOKUNULMAZ)).length === 0, farklar(deg0, degismezlik(db, DOKUNULMAZ)).join(","));
  } finally { await c.end(); }
}

// ════════════════ Y — yolda bağı, eşleme (S-A2-1), mal kabulü ════════════════
async function grupY() {
  yaz("\n── Y — yolda bağı, kalem eşlemesi (S-A2-1), mal kabulü (YOL / ALG), siparişsiz kabul (S3)");
  const db = yeniDb("y", KURULU), c = await baglan(db);
  try {
    // Y8 için: D0'da rezervasyonlu eski alış kalemi (jsonb) — A2 hesaplarına girmemeli.
    const { D, B, N, I, ihtiyac } = await fikstur(c, { d0Once: async (c0) => {
      await c0.query(`insert into siparisler (id, tip, siparis_no, cari_id, durum) values ('as-1', 'Alış', 'AS-SNM-1', '${CARI}', 'Onaylandı')`);
      await c0.query(`insert into siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, birim, rezervasyonlar) values
        ('k8', 'as-1', '${UE}', 'Ekran Bot', 'Siyah', '40', 4, 'Koli', '[{"siparisId":"sp-inc-1","siparisNo":"SAT-9001","miktar":3}]')`);
    } });
    const mali = () => psql(db, ["-c", "select (select count(*) from car_hareket) || '/' || (select count(*) from stk_fis) || '/' || (select count(*) from kas_hareket)"]).trim();
    const mali0 = mali();
    await kalem(c, "k1", { miktar: 4, kimlik: { varyant: V.S40, birim: B.kl } });
    await kalem(c, "k2", { miktar: 10 });
    await kalem(c, "k3", { miktar: 10, karsilanan: 2, beden: "41" });
    await kalem(c, "k4", { miktar: 4, kimlik: { varyant: V.S41, birim: B.kl }, beden: "41" });
    await kalem(c, "k5", { miktar: 2, kimlik: { varyant: V.T41, birim: B.kl }, renk: "Taba", beden: "41" });
    await kalem(c, "k6", { miktar: 2.5 });
    await kalem(c, "k7", { miktar: 3 });
    await kalem(c, "k9", { miktar: 1 });
    await kalem(c, "k10", { miktar: 1, ek: { renkId: "r-siyah" } });

    // Y10 — kimlikli kalem eşlemeyi kendisi kurar.
    let r = await cagir(c, "stk2_yolda_yaz", YOL("k1", I.X, 60));
    const e1 = await tek(c, "select kaynak, trim_scale(ana_miktar)::text ana, trim_scale(katsayi)::text k from stk2_kalem_esleme where kalem_id = 'k1' and gecerli");
    const r2 = await cagir(c, "stk2_kalem_esle", ESLE("k1", V.S41, B.kl, 4, true));
    const r3 = await cagir(c, "stk2_kalem_esle", ESLE("sk-1", V.I40, B.top, 10, true));
    ok("A2-Y10 kimlikli kalem (ek.stk2) ilk YOL'da eşlemeyi kendisi kurar (kaynak kimlik, 4 koli × 25 = 100); başka kimlikle eşleme ret (M2112); satış kalemi eşlenemez (M2110)",
      r.ok && e1 && e1.kaynak === "kimlik" && e1.ana === "100" && kodu(r2) === "M2112" && kodu(r3) === "M2110", `${kodu(r)} ${JSON.stringify(e1)} ${kodu(r2)} ${kodu(r3)}`);
    // Y1
    const y41 = await cagir(c, "stk2_yolda_yaz", YOL("k1", I.Y, 41));
    const yEs = await cagir(c, "stk2_yolda_yaz", YOL("k2", I.Y, 1));
    ok("A2-Y1 YOL: Σ bağ (60 + 41) kabul edilmemişi (100) aşarsa ret (M2115); eşlemesiz eski kalem ret (M2111)",
      kodu(y41) === "M2115" && kodu(yEs) === "M2111" && await yolda(c, null, "k1") === "60", `${kodu(y41)} ${kisa(y41.ileti, 120)} · ${kodu(yEs)}`);
    // Y3
    const ser0 = await durum(c, V.S40, D.A);
    const kb = await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.A, [say(V.S40, 70, "k1")]));
    const algSatir = kb.ok ? await tek(c, `select (select count(*) from stk2_hareket h where h.fis_id = f.id) h, (select string_agg(trim_scale(miktar)::text, ',' order by satir_no) from stk_tahsis t where t.fis_id = f.id) t,
      (select string_agg(trim_scale(miktar)::text, ',' order by satir_no) from stk_yolda_bag y where y.fis_id = f.id) y, f.tur from stk2_fis f where f.id = $1`, [kb.s.alg_fis_id]) : {};
    ok("A2-Y3 ALG bağlı payı aynı fişte: kalem 100, X'e 60 bağlı, 70 kabul → depo +70, tahsis(X, A) +60, yolda(X) −60, serbest +10 (tek ALG fişi)",
      kb.ok && algSatir.tur === "ALG" && algSatir.h === "1" && algSatir.t === "60" && algSatir.y === "-60" && await durum(c, V.S40, D.A) === "70/60/10"
        && await tahsis(c, I.X, D.A) === "60" && await yolda(c, I.X) === "0", `${ser0} → ${await durum(c, V.S40, D.A)} ${JSON.stringify(algSatir)} ${kisa(kb.ileti)}`);
    // Y6
    ok("A2-Y6 siparişli kabul cari / kasa / eski fiş yazmaz (car_hareket / stk_fis / kas_hareket sayıları aynı)", mali() === mali0, `${mali0} → ${mali()}`);
    // Y4
    const X2 = await ihtiyac("uretim", "ur-x", V.S41, 100), Y2 = await ihtiyac("uretim", "ur-y", V.S41, 100);
    await cagir(c, "stk2_yolda_yaz", YOL("k4", X2, 40));
    await cagir(c, "stk2_yolda_yaz", YOL("k4", Y2, 40));
    const sira = (await c.query("select ihtiyac_id from stk2_yolda_v where alis_kalem_id = 'k4' order by sira")).rows.map((x) => x.ihtiyac_id);
    const kb4 = await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.A, [say(V.S41, 50, "k4")]));
    ok("A2-Y4 çok ihtiyaçlı kalem: bağ X 40 (önce), Y 40; 50 kabul → X 40, Y 10 tahsis; Y'nin 30 yolda bağı açık; sıra görünümde aynı (X, Y)",
      kb4.ok && esit(sira, [X2, Y2]) && await tahsis(c, X2) === "40" && await tahsis(c, Y2) === "10" && await yolda(c, Y2) === "30" && await yolda(c, X2) === "0",
      `${kodu(kb4)} X ${await tahsis(c, X2)} Y ${await tahsis(c, Y2)} Y-yolda ${await yolda(c, Y2)}`);
    // Y9
    const Q = await ihtiyac("uretim", "ur-x", V.T41, 100);
    await fis(c, GIR(V.T41, D.A, 30));
    await cagir(c, "stk2_tahsis_yaz", AYR(Q, D.A, 30));
    await cagir(c, "stk2_yolda_yaz", YOL("k5", Q, 50));
    const q0 = await ihDurum(c, Q);
    const kb5 = await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.A, [say(V.T41, 50, "k5")]));
    const q1 = await ihDurum(c, Q);
    ok("A2-Y9 eksik (kural 7): ihtiyaç 100, tahsis 30, yolda 50 → eksik 20; kalem 50 tam geldi → tahsis 80, yolda 0, eksik 20 (aynı mal iki terimde sayılmaz)",
      q0 === "100/30/50/20" && kb5.ok && q1 === "100/80/0/20", `${q0} → ${q1}`);
    // Y11 — eski kalem
    const d1 = await cagir(c, "stk2_kalem_esle", ESLE("k2", V.S40, B.kl, 10));
    const d2 = await cagir(c, "stk2_kalem_esle", ESLE("k2", V.S40, B.kl, 9, true));
    const kbE = await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.A, [say(V.S40, 5, "k2")]));
    // Eski kalemin kimlik izi (ek.renkId / olcuId) bugünkü tanim_kimlik_koru tetikleyicisinden gelir; A2 adı okumaz, bu kimliğe bakar:
    // Siyah izli kaleme Taba varyantı → ret; kalemin rengi bugünkü yoldan Taba yapılınca iz de değişir → kabul.
    const d3 = await cagir(c, "stk2_kalem_esle", ESLE("k9", V.T40, B.kl, 1, true));
    await c.query("update siparis_kalemleri set renk = 'Taba' where id = 'k7'");
    const d4 = await cagir(c, "stk2_kalem_esle", ESLE("k7", V.T40, B.kl, 3, true));
    const d5 = await cagir(c, "stk2_kalem_esle", ESLE("k2", V.S40, B.kl, 10, true));
    const ek2 = await tek(c, "select kaynak, trim_scale(ana_miktar)::text ana from stk2_kalem_esleme where kalem_id = 'k2' and gecerli");
    ok("A2-Y11 eski kalem: doğrulama işaretsiz eşleme ret (M2117); ekrandaki miktar farklıysa ret (M2118); eşlemesiz kabul ret (M2111); kalemin kimlik izi (renkId) seçimle çelişirse ret (M2112), iz uyunca kabul; doğrulamalı eşleme kaynak 'dogrulama'",
      kodu(d1) === "M2117" && kodu(d2) === "M2118" && kodu(kbE) === "M2111" && kodu(d3) === "M2112" && d4.ok && d5.ok && ek2.kaynak === "dogrulama" && ek2.ana === "250",
      [d1, d2, kbE, d3, d4, d5].map(kodu).join(",") + ` ${JSON.stringify(ek2)}`);
    // Y2 — kimlik çelişkisi
    const c1 = await cagir(c, "stk2_kalem_esle", ESLE("k10", V.T40, B.kl, 1, true));
    const c2 = await cagir(c, "stk2_kalem_esle", ESLE("k10", V.S40, B.kl, 1, true));
    const c3 = await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.A, [say(V.T40, 5, "k2")]));
    ok("A2-Y2 kalemin ek.renkId'si seçilen varyantla çelişirse ret (M2112), uyan kabul; kabul satırı eşlemenin varyantıyla çelişirse ret (M2112)",
      kodu(c1) === "M2112" && c2.ok && kodu(c3) === "M2112", [c1, c2, c3].map(kodu).join(","));
    // Y12 — eşleme değişmezliği
    await cagir(c, "stk2_yolda_yaz", YOL("k2", I.Y, 10));
    const kb2 = await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.A, [say(V.S40, 5, "k2")]));
    const m1 = await cagir(c, "stk2_kalem_esle", ESLE("k2", V.S40, B.cf, 10, true));
    const g2 = await geri(c, kb2.s.alg_fis_id);
    const m2 = await cagir(c, "stk2_kalem_esle", ESLE("k2", V.S40, B.cf, 10, true));
    await cagir(c, "stk2_yolda_yaz", YOL("k2", I.Y, 10, "coz"));
    const m3 = await cagir(c, "stk2_kalem_esle", ESLE("k2", V.S40, B.cf, 10, true));
    const eski = await deger(c, "select count(*) from stk2_kalem_esleme where kalem_id = 'k2' and not gecerli and birim_id = $1", [B.kl]);
    ok("A2-Y12 ALG sonrası farklı eşleme (aynı varyant, birim Koli → Çift) ret (M2113, ALG no listelenir); ALG geri alınınca açık YOL bağı varken yine ret (M2113); bağ çözülünce değişir; eski eşleme geçersiz olarak durur",
      kb2.ok && kodu(m1) === "M2113" && m1.ileti.includes(kb2.s.alg_no) && g2.ok && kodu(m2) === "M2113" && /yolda/.test(m2.ileti) && m3.ok && eski === "1",
      `${kodu(m1)} ${kisa(m1.ileti, 120)} · geri ${kodu(g2)} · ${kodu(m2)} · ${kodu(m3)} eski ${eski}`);
    // Y13 — miktar · katsayı · kabul
    const e3 = await cagir(c, "stk2_kalem_esle", ESLE("k3", V.S41, B.kl, 10, true));
    const ev = await tek(c, "select trim_scale(ana_miktar)::text a, trim_scale(d0_karsilanan_ana)::text d, trim_scale(kabul_edilmemis)::text k from stk2_kalem_esleme_v where kalem_id = 'k3' and gecerli");
    const a201 = await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.B, [say(V.S41, 201, "k3")]));
    const a200 = await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.B, [say(V.S41, 200, "k3")]));
    const e6 = await cagir(c, "stk2_kalem_esle", ESLE("k6", V.S40, B.kl, 2.5, true));
    ok("A2-Y13 kalem 10 koli × 25 = 250; D0'da 2 koli karşılanmış → kabul edilmemiş 200; 201 kabul ret (M2115), 200 kabul; 2,5 koli = 62,5 çift hassasiyete oturmaz → eşleme ret (M2054)",
      e3.ok && ev && ev.a === "250" && ev.d === "50" && ev.k === "200" && kodu(a201) === "M2115" && a200.ok && kodu(e6) === "M2054",
      `${kodu(e3)} ${kisa(e3.ileti, 100)} ${JSON.stringify(ev)} ${kodu(a201)} ${kodu(a200)} ${kodu(e6)}`);
    // Y7 — bayat eşleme
    await cagir(c, "stk2_kalem_esle", ESLE("k9", V.S40, B.kl, 1, true)); // Siyah izli k9: değişmedi
    await c.query("update siparis_kalemleri set miktar = 2 where id = 'k9'");
    const b1 = await cagir(c, "stk2_yolda_yaz", YOL("k9", I.Y, 1));
    const b2 = await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.A, [say(V.S40, 1, "k9")]));
    const bv = await deger(c, "select bayat from stk2_kalem_esleme_v where kalem_id = 'k9' and gecerli");
    const b3 = await cagir(c, "stk2_kalem_esle", ESLE("k9", V.S40, B.kl, 2, true));
    const b4 = await cagir(c, "stk2_yolda_yaz", YOL("k9", I.Y, 1));
    ok("A2-Y7 kalem miktarı eşlemeden sonra değişti → YOL ve ALG ret (M2114 eşleme bayat), görünüm bayat=true; açık yeni eşlemeyle sürer",
      kodu(b1) === "M2114" && kodu(b2) === "M2114" && bv === true && b3.ok && b4.ok, [b1, b2, b3, b4].map(kodu).join(",") + ` bayat ${bv}`);
    // Y5 — siparişsiz kabul
    const ss0 = await durum(c, V.T40, D.B);
    const s1 = await cagir(c, "stk2_kabul_yaz", { ...KBL(null, D.B, [say(V.T40, 7)]), cari_id: undefined });
    const s2 = await cagir(c, "stk2_kabul_yaz", { ...KBL(null, null, [say(V.T40, 7)]) });
    const s3 = await cagir(c, "stk2_kabul_yaz", KBL(null, D.B, [{ varyant_id: V.T40, kaynak: "sayim" }]));
    const s4 = await cagir(c, "stk2_kabul_yaz", KBL(null, D.B, [{ ...say(V.T40, 7), fiyat: 5 }]));
    const s5 = await cagir(c, "stk2_kabul_yaz", KBL(null, D.B, [say(V.T40, 7)]));
    const sv = await deger(c, "select count(*) from stk2_kabul_v where tur = 'siparissiz' and alg_fis_id is not null");
    const yo = await deger(c, "select count(*) from stk_yolda_bag where fis_id = $1", [s5.s && s5.s.alg_fis_id]);
    ok("A2-Y5 siparişsiz kabul: tedarikçi / depo / miktar zorunlu (M2120 / M2036 / M2123), fiyat alanı ret (M2012); stok aynı işlemde artar, yolda bağı yok, cari / kasa / eski fiş yazılmaz, 'siparissiz' süzgecinde",
      kodu(s1) === "M2120" && kodu(s2) === "M2036" && kodu(s3) === "M2123" && kodu(s4) === "M2012" && s5.ok && await durum(c, V.T40, D.B) === "7/0/7"
        && sv === "1" && yo === "0" && mali() === mali0, `${[s1, s2, s3, s4, s5].map(kodu).join(",")} ${ss0}→${await durum(c, V.T40, D.B)} süzgeç ${sv} yolda ${yo} mali ${mali()}`);
    // Y8 — eski jsonb rezervasyonu A2 hesabına girmez.
    const jsonb = await deger(c, "select jsonb_array_length(rezervasyonlar) from siparis_kalemleri where id = 'k8'");
    const e8 = await cagir(c, "stk2_kalem_esle", ESLE("k8", V.S40, B.kl, 4, true));
    const ka8 = await deger(c, "select trim_scale(kabul_edilmemis)::text from stk2_kalem_esleme_v where kalem_id = 'k8' and gecerli");
    const tahsisK8 = await deger(c, "select count(*) from stk_tahsis t join stk2_fis f on f.id = t.fis_id where f.aciklama like '%k8%'");
    ok("A2-Y8 eski kalemin rezervasyonlar jsonb'si (3 birim) tahsise çevrilmez, kabul edilmemiş miktarı (100) değiştirmez; A2 SQL'i bu alanı hiç okumaz",
      jsonb === 1 && e8.ok && ka8 === "100" && tahsisK8 === "0" && !/rezervasyonlar/.test(fs.readFileSync(M2, "utf8").replace(/--.*$/gm, "")),
      `jsonb ${jsonb} · ${kodu(e8)} kalan ${ka8}`);
    // Y14 — silme koruması.
    const sil1 = await dene(c, "delete from siparis_kalemleri where id = 'k1'");
    const sil2 = await dene(c, "delete from siparis_kalemleri where id = 'k6'");
    const sil3 = await dene(c, "delete from siparisler where id = 'as-1'");
    ok("A2-Y14 D1: eşlemesi olan alış kalemi (ve siparişi) eski yoldan silinemez (M2119, kalem kimliğiyle); eşlemesiz kalem silinir",
      kodu(sil1) === "M2119" && /k1/.test(sil1.ileti) && sil2.ok && !sil3.ok, `${kodu(sil1)} ${kisa(sil1.ileti, 100)} · ${kodu(sil2)} · sipariş ${kodu(sil3)}`);
    const tz = await temizMi(c);
    ok("Y-son denetim temiz", tz.temiz, tz.d);
  } finally { await c.end(); }
  // Y14 (D0): tetikleyici hiçbir şey yapmaz.
  const d0 = yeniDb("y14d0", KURULU), c0 = await baglan(d0);
  try {
    await c0.query(`insert into siparisler (id, tip, siparis_no, cari_id, durum) values ('as-9', 'Alış', 'AS-9', '${CARI}', 'Onaylandı')`);
    await c0.query(`insert into siparis_kalemleri (id, siparis_id, urun_id, miktar) values ('k-d0', 'as-9', '${UE}', 1)`);
    const r = await dene(c0, "delete from siparis_kalemleri where id = 'k-d0'");
    ok("A2-Y14 D0: alış kalemi silme bugünkü gibi serbest", r.ok, kodu(r));
  } finally { await c0.end(); }
}

// ════════════════ T — tartım, sapma, sayım, onay (220 §3.5) ════════════════
// T11 — tartım tanımı DEĞİŞİKLİK GEÇMİŞİ (kullanıcı kararı 12 Aralık): kim (uid + e-posta) / sunucu zamanı / eski / yeni aynı işlemde;
// geçmiş yazılamazsa tanım değişmez; geçmiş uygulama rollerince değiştirilemez / silinemez / okunamaz; okuma yalnız sapma onayı yetkisiyle.
async function t11(c, db, B) {
  const SUB = subOf(KUL.trt); // rolle()'nin tartımcı için JWT'deki kimliği
  const gec = async () => (await c.query(`select id, tanim, coalesce(varyant_id, '') v, coalesce(birim_id, '') b, eski::text eski, yeni::text yeni,
    degistiren::text kim, degistiren_eposta ep, rol, zaman from stk2_tartim_gecmis order by id`)).rows;
  const kartAyar = async () => (await tek(c, "select trim_scale(net_agirlik_g)::text n, trim_scale(sapma_yuzde)::text s, guncelleme from stk2_tartim_ayar where urun_id = $1 and varyant_id is null", [UE]));
  const kartDara = async () => (await tek(c, "select trim_scale(dara_g)::text d, guncelleme from stk2_ambalaj_dara where urun_id = $1 and birim_id = $2", [UE, B.kl]));
  // a) yetkili kullanıcı değiştirir (kesinleşir): ayar 200/1 → 210/1,5; dara 500 → 520.
  const g0 = await gec();
  const once = await tek(c, "select now() t");
  const a1 = await rolle(c, "authenticated", KUL.trt, "select stk2_tartim_ayar_yaz($1, null, 210, 1.5)", [UE], { kesinlestir: true });
  const a2 = await rolle(c, "authenticated", KUL.trt, "select stk2_ambalaj_dara_yaz($1, $2, 520)", [UE, B.kl], { kesinlestir: true });
  const sonra = await tek(c, "select now() t");
  const g1 = await gec();
  const yeni = g1.slice(g0.length);
  const [ga, gd] = yeni;
  const zamanOk = yeni.every((r) => r.zaman >= once.t && r.zaman <= sonra.t);
  ok("A2-T11a değişiklik geçmişi: yetkili kullanıcının ayar ve dara değişikliği aynı işlemde birer geçmiş satırı yazar — oturum kimliği (uid) + oturum e-postası, rol, SUNUCU zamanı, eski ve yeni değer",
    a1.ok && a2.ok && yeni.length === 2 && ga.tanim === "ayar" && ga.v === "" && JSON.parse(ga.eski).net_agirlik_g === 200 && JSON.parse(ga.eski).sapma_yuzde === 1
      && JSON.parse(ga.yeni).net_agirlik_g === 210 && JSON.parse(ga.yeni).sapma_yuzde === 1.5 && gd.tanim === "dara" && gd.b === B.kl
      && JSON.parse(gd.eski).dara_g === 500 && JSON.parse(gd.yeni).dara_g === 520 && yeni.every((r) => r.kim === SUB && r.ep === KUL.trt && r.rol === "authenticated") && zamanOk,
    `${kodu(a1)}/${kodu(a2)} ${yeni.map((r) => `${r.tanim} ${r.eski}→${r.yeni} ${r.rol} kim=${r.kim === SUB ? "uid" : r.kim} ep=${r.ep === KUL.trt ? "trt" : r.ep}`).join(" · ")} zaman işlem içinde: ${zamanOk}`);
  // b) aynı değerle yazma: değişiklik sayılmaz — tanım (guncelleme dahil) ve geçmiş aynı.
  const k0 = await kartAyar(), d0 = await kartDara();
  const b1 = await rolle(c, "authenticated", KUL.trt, "select stk2_tartim_ayar_yaz($1, null, 210, 1.5)", [UE], { kesinlestir: true });
  const b2 = await rolle(c, "authenticated", KUL.trt, "select stk2_ambalaj_dara_yaz($1, $2, 520)", [UE, B.kl], { kesinlestir: true });
  ok("A2-T11b aynı değerle yazma değişiklik sayılmaz: geçmiş satırı yazılmaz, tanımın son değişiklik zamanı da değişmez",
    b1.ok && b2.ok && (await gec()).length === g1.length && esit(await kartAyar(), k0) && esit(await kartDara(), d0), `${kodu(b1)}/${kodu(b2)} geçmiş ${(await gec()).length}`);
  // c) yetkisiz deneme geçmişe de tanıma da iz bırakmaz.
  const c1 = await rolle(c, "authenticated", KUL.duz, "select stk2_tartim_ayar_yaz($1, null, 200, 90)", [UE], { kesinlestir: true });
  ok("A2-T11c yetkisiz değiştirme (42501) ne tanımı ne geçmişi değiştirir", kodu(c1) === "42501" && (await gec()).length === g1.length && esit(await kartAyar(), k0), kodu(c1));
  // d) geçmiş yazılamazsa tanım değişmez: (1) geçmişe eklemeyi bozan sınama tetikleyicisi; (2) oturumlu ama kimliksiz (sub yok) çağrı.
  psql(db, ["-c", `create function public.zz_sinama_gecmis_boz() returns trigger language plpgsql as $$ begin raise exception 'sınama: geçmiş yazılamıyor' using errcode = 'P0001'; end $$;
    create trigger zz_sinama_boz before insert on public.stk2_tartim_gecmis for each row execute function public.zz_sinama_gecmis_boz();`]);
  const d1 = await rolle(c, "authenticated", KUL.trt, "select stk2_tartim_ayar_yaz($1, null, 230, 5)", [UE], { kesinlestir: true });
  const d2 = await rolle(c, "authenticated", KUL.trt, "select stk2_ambalaj_dara_yaz($1, $2, 1)", [UE, B.kl], { kesinlestir: true });
  psql(db, ["-c", "drop trigger zz_sinama_boz on public.stk2_tartim_gecmis; drop function public.zz_sinama_gecmis_boz();"]);
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: KUL.trt })]);
  await c.query("set local role authenticated");
  const d3 = await deneTx(c, "select stk2_tartim_ayar_yaz($1, null, 230, 5)", [UE]);
  await c.query(d3.ok ? "commit" : "rollback");
  ok("A2-T11d geçmiş satırı yazılamazsa tanım değişikliği de olmaz (tek işlem): bozulmuş geçmiş → ayar ve dara aynı; oturum kimliği okunamayan çağrı 42501, tanım aynı",
    kodu(d1) === "P0001" && kodu(d2) === "P0001" && kodu(d3) === "42501" && esit(await kartAyar(), k0) && esit(await kartDara(), d0) && (await gec()).length === g1.length,
    `${kodu(d1)}/${kodu(d2)} kimliksiz ${kodu(d3)} ${kisa(d3.ileti, 80)}`);
  // e) uygulama rolleri geçmişi okuyamaz, değiştiremez, silemez, ekleyemez, boşaltamaz.
  const e = [];
  for (const rol of ["anon", "authenticated", "service_role"]) {
    for (const q of ["select count(*) from stk2_tartim_gecmis", "update stk2_tartim_gecmis set yeni = '{}'", "delete from stk2_tartim_gecmis",
      `insert into stk2_tartim_gecmis (tanim, urun_id, yeni, rol) values ('ayar', '${UE}', '{}', 'yerel')`, "truncate stk2_tartim_gecmis"]) {
      e.push(`${rol}:${kodu(await rolle(c, rol, rol === "authenticated" ? KUL.yon : null, q))}`);
    }
  }
  ok("A2-T11e geçmiş tablosu üç uygulama rolüne (Yönetici oturumu dahil) kapalı: okuma / değiştirme / silme / ekleme / boşaltma 15 denemenin hepsi 42501; geçmiş aynı",
    e.length === 15 && e.every((x) => /:42501$/.test(x)) && (await gec()).length === g1.length, e.filter((x) => !/:42501$/.test(x)).join(" ") || "15 × 42501");
  // f) tablo sahibi de (tetikleyici açıkken) işlev dışından tanımı ya da geçmişi değiştiremez; tetikleyiciyi kapatabilmesi güvence sınırı.
  const f = [];
  for (const q of ["update stk2_tartim_ayar set sapma_yuzde = 90", "delete from stk2_tartim_ayar", `insert into stk2_tartim_ayar (urun_id, varyant_id, net_agirlik_g, sapma_yuzde) values ('${UE}', '${V.S41}', 1, 90)`,
    "truncate stk2_tartim_ayar", "update stk2_ambalaj_dara set dara_g = 0", "delete from stk2_ambalaj_dara", "truncate stk2_ambalaj_dara",
    "update stk2_tartim_gecmis set yeni = '{}'", "delete from stk2_tartim_gecmis", `insert into stk2_tartim_gecmis (tanim, urun_id, yeni, rol) values ('ayar', '${UE}', '{}', 'yerel')`,
    "truncate stk2_tartim_gecmis"]) {
    await c.query("begin"); const r = await deneTx(c, q); await c.query("rollback"); f.push(kodu(r));
  }
  ok("A2-T11f tablo sahibi bağlantısında da (tetikleyici açık) tanım ve geçmiş işlev dışından yazılamaz / silinemez / boşaltılamaz: 11 deneme M2010",
    f.every((x) => x === "M2010") && esit(await kartAyar(), k0) && (await gec()).length === g1.length, f.join(","));
  // g) okuma yetkisi: yalnız sapma onayı yetkisi (onaycı, tartımcı, Yönetici); düzenleyici ve personel 42501.
  const OKU = ["select count(*)::int n, bool_and(degistiren is not null or rol <> 'authenticated') kimli from stk2_tartim_gecmis_oku($1)", [UE]];
  const g = {};
  for (const [ad, ep] of [["per", KUL.per], ["duz", KUL.duz], ["ony", KUL.ony], ["trt", KUL.trt], ["yon", KUL.yon]]) {
    const r = await rolle(c, "authenticated", ep, ...OKU); g[ad] = r.ok ? `${r.rows[0].n}` : r.kod;
  }
  const anon = kodu(await rolle(c, "anon", null, ...OKU));
  const tum = String(await deger(c, "select count(*) from stk2_tartim_gecmis where urun_id = $1", [UE])); // işlev ürüne göre süzer
  ok("A2-T11g geçmişi okuma yalnız sapma onayı yetkisiyle: onaycı / tartımcı / Yönetici bütün satırları okur; düzenleyici, personel ve anon 42501",
    g.per === "42501" && g.duz === "42501" && anon === "42501" && g.ony === tum && g.trt === tum && g.yon === tum, `${JSON.stringify(g)} anon ${anon} toplam ${tum}`);
  // h) eşzamanlı iki değişiklik: ikincisi birincinin değerini "eski" görür (geçmiş zinciri kesintisiz).
  const AYR_ = (v) => [`select stk2_tartim_ayar_yaz('${UE}', null, ${v}, 1.5)`, []];
  const x = await ikili(db, ...AYR_(240), ...AYR_(250));
  const son2 = (await gec()).slice(-2);
  ok("A2-T11h eşzamanlı iki değişiklik sıraya girer: ikincisinin eskisi birincinin yenisi (zincir kesintisiz: 210 → 240 → 250)",
    x.a.ok && x.b.ok && x.bekledi && JSON.parse(son2[0].eski).net_agirlik_g === 210 && JSON.parse(son2[0].yeni).net_agirlik_g === 240
      && JSON.parse(son2[1].eski).net_agirlik_g === 240 && JSON.parse(son2[1].yeni).net_agirlik_g === 250,
    `bekledi ${x.bekledi} ${son2.map((r) => `${r.eski}→${r.yeni}`).join(" · ")}`);
  // Sonraki sınamalar (T-son, R5) için kart değerleri başa (200 / 1, dara 500) — bunlar da geçmişe düşer.
  await c.query("select stk2_tartim_ayar_yaz($1, null, 200, 1)", [UE]);
  await c.query("select stk2_ambalaj_dara_yaz($1, $2, 500)", [UE, B.kl]);
  const sonSatirlar = (await gec()).slice(-2);
  ok("A2-T11i oturumsuz (yerel / SQL) yazma da geçmişe düşer: rol 'yerel', kimlik boş (uygulamadan ulaşılamaz)",
    sonSatirlar.every((r) => r.rol === "yerel" && r.kim === null && r.ep === null), sonSatirlar.map((r) => `${r.tanim}:${r.rol}`).join(","));
}

async function grupT() {
  yaz("\n── T — tartımlı kabul: kopya kart değerleri, sapma sınırı, bekleyen satır, yeniden tartım, sayım, ayrı izinli onay");
  const db = yeniDb("t", KURULU), c = await baglan(db);
  try {
    const { D, B, I } = await fikstur(c);
    await kullanicilar(c);
    await c.query("select stk2_tartim_ayar_yaz($1, null, 200, 1)", [UE]);
    await c.query("select stk2_ambalaj_dara_yaz($1, $2, 500)", [UE, B.kl]);
    const TRT = (varyant, adet, brut, kabul, ek = {}) => ({ varyant_id: varyant, kaynak: "tartim", ambalaj: { birim_id: B.kl, adet },
      tartim: { brut_g: brut, ...(ek.tartim || {}) }, ...(kabul ? { kabul } : {}), ...(ek.sayilan ? { sayilan: ek.sayilan } : {}) });
    const satir = (sid) => tek(c, `select durum, trim_scale(kesin)::text kesin, trim_scale(onerilen)::text onerilen, isaret, alg_fis_id,
      trim_scale(net_agirlik_g)::text net, net_kaynak, trim_scale(dara_g)::text dara, trim_scale(sapma_sinir_yuzde)::text sinir, trim_scale(beklenen)::text beklenen
      from stk2_kabul_satir where id = $1`, [sid]);
    const tartimlar = async (sid) => (await c.query(`select sira, trim_scale(tahmini)::text tahmini, trim_scale(round(sapma_yuzde, 4))::text sapma, asildi, kullanildi,
      trim_scale(net_agirlik_g)::text net from stk_tartim where kabul_satir_id = $1 order by sira`, [sid])).rows;
    const algSay = async () => deger(c, "select count(*) from stk2_fis where tur = 'ALG'");

    // T1 / T2 — Örnek 1
    const s0 = await durum(c, V.S40, D.A), alg0 = await algSay();
    const k1 = await cagir(c, "stk2_kabul_yaz", KBL(null, D.A, [TRT(V.S40, 10, 54300, { girilen_miktar: 10, birim_id: B.kl })]));
    const sid1 = k1.ok && k1.s.satirlar[0].satir_id;
    const st1 = k1.ok ? await satir(sid1) : {};
    const t1 = k1.ok ? await tartimlar(sid1) : [];
    ok("A2-T1 Örnek 1: net 200 g, sınır %1, koli darası 500 g, 10 koli (beklenen 250), brüt 54 300 g → tahmini 246,5, sapma −%1,4, sınır aşıldı; kart değerleri satıra ve tartıma kopya",
      k1.ok && st1.beklenen === "250" && st1.net === "200" && st1.net_kaynak === "urun" && st1.dara === "500" && st1.sinir === "1"
        && t1.length === 1 && t1[0].tahmini === "246.5" && t1[0].sapma === "-1.4" && t1[0].asildi === true && t1[0].net === "200",
      `${kodu(k1)} ${JSON.stringify(st1)} ${JSON.stringify(t1)}`);
    ok("A2-T2 sınır aşılan satır 'bekliyor': ALG yok, stok / yolda değişmez, önerilen (250) saklı, kesin boş",
      st1.durum === "bekliyor" && st1.alg_fis_id === null && st1.kesin === null && st1.onerilen === "250" && k1.s.alg_fis_id === null
        && await algSay() === alg0 && await durum(c, V.S40, D.A) === s0, `${st1.durum} ALG ${alg0}→${await algSay()} stok ${s0}→${await durum(c, V.S40, D.A)}`);
    // T3 — sayımla doğrulama
    const sy = await cagir(c, "stk2_kabul_sayim", { istek: ist("say"), satir_id: sid1, sayilan: 247 });
    const st3 = await satir(sid1);
    ok("A2-T3 sayımla doğrulama: sayılan 247 = kesin; stok +247 (ALG); işaret 'sayimla_dogrulandi' kalıcı; önerilen 250 ayrı durur",
      sy.ok && st3.durum === "kesin" && st3.kesin === "247" && st3.onerilen === "250" && esit(st3.isaret, ["sayimla_dogrulandi"]) && await durum(c, V.S40, D.A) === "247/0/247",
      `${kodu(sy)} ${JSON.stringify(st3)} stok ${await durum(c, V.S40, D.A)}`);
    // T4 — yeniden tartım
    const k4 = await cagir(c, "stk2_kabul_yaz", KBL(null, D.A, [TRT(V.S40, 10, 54300, { girilen_miktar: 250 })]));
    const sid4 = k4.s.satirlar[0].satir_id;
    const yt0 = await cagir(c, "stk2_kabul_tartim", { istek: ist("tar"), satir_id: sid4, tartim: { brut_g: 54600 } });
    const yt = await cagir(c, "stk2_kabul_tartim", { istek: ist("tar"), satir_id: sid4, tartim: { brut_g: 54600 }, kabul: { girilen_miktar: 248 } });
    const st4 = await satir(sid4), t4 = await tartimlar(sid4);
    ok("A2-T4 yeniden tartım: 54 600 g → 248, −%0,8 sınır içi; kabul miktarı verilmeden kesinleşmez (M2123, tahmini kendiliğinden yazılmaz); verilince kesin 248; ilk tartım belgede durur (kullanılmadı), ikincisi kullanıldı; işaret 'yeniden_tartildi'",
      kodu(yt0) === "M2123" && yt.ok && st4.kesin === "248" && st4.durum === "kesin" && esit(st4.isaret, ["yeniden_tartildi"])
        && t4.length === 2 && t4[0].kullanildi === false && t4[0].tahmini === "246.5" && t4[1].kullanildi === true && t4[1].tahmini === "248" && t4[1].sapma === "-0.8",
      `${kodu(yt0)} ${kodu(yt)} ${JSON.stringify(st4)} ${JSON.stringify(t4)}`);
    // T5 — onay (ayrı izin, gerekçe)
    const k5 = await cagir(c, "stk2_kabul_yaz", KBL(null, D.A, [TRT(V.S40, 10, 54300, { girilen_miktar: 250 })]));
    const sid5 = k5.s.satirlar[0].satir_id;
    const o1 = await oturumla(c, KUL.per, "stk2_kabul_onay", { istek: ist("ony"), satir_id: sid5, karar: "onay", gerekce: "tamam" });
    const o2 = await oturumla(c, KUL.ony, "stk2_kabul_onay", { istek: ist("ony"), satir_id: sid5, karar: "onay", gerekce: "  " });
    const s5a = await durum(c, V.S40, D.A);
    const o3 = await oturumla(c, KUL.ony, "stk2_kabul_onay", { istek: ist("ony"), satir_id: sid5, karar: "onay", gerekce: "koli tek tek sayıldı", kabul: { girilen_miktar: 246 } });
    const st5 = await satir(sid5), t5 = await tartimlar(sid5);
    const k5r = await cagir(c, "stk2_kabul_yaz", KBL(null, D.A, [TRT(V.S40, 10, 54300, { girilen_miktar: 250 })]));
    const sid5r = k5r.s.satirlar[0].satir_id;
    const s5b = await durum(c, V.S40, D.A);
    const o4 = await oturumla(c, KUL.ony, "stk2_kabul_onay", { istek: ist("ony"), satir_id: sid5r, karar: "red", gerekce: "tedarikçiye iade" });
    const st5r = await satir(sid5r);
    const o5 = await oturumla(c, KUL.ony, "stk2_kabul_onay", { istek: ist("ony"), satir_id: sid5r, karar: "onay", gerekce: "x" });
    ok("A2-T5 sapma onayı ayrı izin: mal_kabul izni yetmez (42501); gerekçesiz ret (M2124); onaycı 246 ile onaylar → kesin 246 ≠ önerilen 250, işaret 'sapmali_onayli', stok +246; red → 'reddedildi', stok değişmez; reddedilen yeniden onaylanamaz (M2122)",
      kodu(o1) === "42501" && kodu(o2) === "M2124" && o3.ok && st5.kesin === "246" && st5.onerilen === "250" && esit(st5.isaret, ["sapmali_onayli"])
        && t5[0].kullanildi === true && Number(s5a.split("/")[0]) + 246 === Number(s5b.split("/")[0])
        && o4.ok && st5r.durum === "reddedildi" && st5r.alg_fis_id === null && await durum(c, V.S40, D.A) === s5b && kodu(o5) === "M2122",
      `${kodu(o1)} ${kodu(o2)} ${kodu(o3)} ${JSON.stringify(st5)} · ${s5a}→${s5b} · red ${kodu(o4)} ${st5r.durum} · ${kodu(o5)}`);
    // T6 — metre ürünü
    await c.query("select stk2_tartim_ayar_yaz($1, null, 200, 10)", [UI]);
    await c.query("select stk2_ambalaj_dara_yaz($1, $2, 600)", [UI, B.top]);
    const k6 = await cagir(c, "stk2_kabul_yaz", KBL(null, D.A, [{ varyant_id: V.I40, kaynak: "tartim", ambalaj: { birim_id: B.top, adet: 1 },
      tartim: { brut_g: 10000 }, kabul: { girilen_miktar: 47 } }]));
    const st6 = k6.ok ? await satir(k6.s.satirlar[0].satir_id) : {}, t6 = k6.ok ? await tartimlar(k6.s.satirlar[0].satir_id) : [];
    ok("A2-T6 metre ürünü: 1 top (50 m), dara 600 g, net 200 g/m, brüt 10 000 g → tahmini 47 m, −%6, sınır %10 içinde → kesin 47 m",
      k6.ok && st6.durum === "kesin" && st6.kesin === "47" && st6.beklenen === "50" && t6[0].tahmini === "47" && t6[0].sapma === "-6" && t6[0].asildi === false
        && await durum(c, V.I40, D.A) === "47/0/47", `${kodu(k6)} ${kisa(k6.ileti)} ${JSON.stringify(st6)} ${JSON.stringify(t6)}`);
    // T7 — bayat ekran değeri; kart değişikliği eski kopyaları bozmaz
    const b1 = await cagir(c, "stk2_kabul_yaz", KBL(null, D.A, [TRT(V.S40, 10, 54300, { girilen_miktar: 250 }, { tartim: { beklenen: 240 } })]));
    const b2 = await cagir(c, "stk2_kabul_yaz", KBL(null, D.A, [TRT(V.S40, 10, 54300, { girilen_miktar: 250 }, { tartim: { tahmini: 246 } })]));
    await c.query("select stk2_tartim_ayar_yaz($1, null, 210, 2)", [UE]);
    await c.query("select stk2_ambalaj_dara_yaz($1, $2, 450)", [UE, B.kl]);
    const st7 = await satir(sid1), t7 = await tartimlar(sid1);
    const b3 = await cagir(c, "stk2_kabul_tartim", { istek: ist("tar"), satir_id: sid5r, tartim: { brut_g: 54300 } });
    ok("A2-T7 ekrandaki beklenen / tahmini sunucuyla uyuşmazsa ret (M2121, kart değişmiş olabilir); kart (net / dara / sınır) sonradan değişince eski satır ve tartım kopyaları aynı kalır",
      kodu(b1) === "M2121" && kodu(b2) === "M2121" && st7.net === "200" && st7.dara === "500" && st7.sinir === "1" && t7[0].net === "200" && t7[0].tahmini === "246.5"
        && kodu(b3) === "M2122", `${kodu(b1)} ${kodu(b2)} ${JSON.stringify(st7)} · reddedilene tartım ${kodu(b3)}`);
    await c.query("select stk2_tartim_ayar_yaz($1, null, 200, 1)", [UE]);
    await c.query("select stk2_ambalaj_dara_yaz($1, $2, 500)", [UE, B.kl]);
    // T8 — karışık satırlar
    const s8 = await durum(c, V.S41, D.B);
    const k8 = await cagir(c, "stk2_kabul_yaz", KBL(null, D.B, [say(V.S41, 30), TRT(V.S41, 10, 54300, { girilen_miktar: 250 }), { varyant_id: V.S41, kaynak: "ambalaj", ambalaj: { birim_id: B.kl, adet: 2 } }]));
    const h8 = k8.ok ? await deger(c, "select count(*) from stk2_hareket where fis_id = $1", [k8.s.alg_fis_id]) : null;
    const s8a = await durum(c, V.S41, D.B);
    const o8 = await cagir(c, "stk2_kabul_onay", { istek: ist("ony"), satir_id: k8.s.satirlar[1].satir_id, karar: "onay", gerekce: "kabul" });
    const fisler8 = await deger(c, "select count(distinct alg_fis_id) from stk2_kabul_satir where kabul_id = $1", [k8.s.kabul_id]);
    ok("A2-T8 karışık satırlar: sayım 30 + ambalaj 2 koli (50) kesin, tartım satırı bekliyor → ilk ALG 2 hareket (+80); onay ikinci ALG (+250); kabulde iki ayrı ALG fişi",
      k8.ok && h8 === "2" && s8a === "80/0/80" && o8.ok && o8.s.alg_fis_id !== k8.s.alg_fis_id && fisler8 === "2" && await durum(c, V.S41, D.B) === "330/0/330",
      `${kodu(k8)} ${kisa(k8.ileti)} hareket ${h8} ${s8}→${s8a}→${await durum(c, V.S41, D.B)} fiş ${fisler8}`);
    // T9 — hassasiyet; tanımsız kart
    const h9 = await cagir(c, "stk2_kabul_yaz", KBL(null, D.A, [TRT(V.S40, 10, 50300, { girilen_miktar: 246.5 })]));
    // Tanım satırı silinmez (A2-T11); "tanımsız" net ağırlık işlevle boşaltılır, "tanımsız" dara için darası hiç yazılmamış ikinci ambalaj.
    await c.query("select stk2_tartim_ayar_yaz($1, null, null, 1)", [UE]);
    const h10 = await cagir(c, "stk2_kabul_yaz", KBL(null, D.A, [TRT(V.S40, 10, 50300, { girilen_miktar: 250 })]));
    await c.query("select stk2_tartim_ayar_yaz($1, null, 200, 1)", [UE]);
    const kl2 = await deger(c, "select stk2_birim_ekle('Kasa', 'ks')");
    await c.query("select stk2_urun_birim_tanimla($1, $2, 25, '{giris,alis}')", [UE, kl2]);
    const h11 = await cagir(c, "stk2_kabul_yaz", KBL(null, D.A, [{ ...TRT(V.S40, 10, 50300, { girilen_miktar: 250 }), ambalaj: { birim_id: kl2, adet: 10 } }]));
    ok("A2-T9 kabul 246,5 çift hassasiyete oturmaz → ret (M2054, sessiz yuvarlama yok); net ağırlık ya da dara tanımsızsa tartım ret (M2121)",
      kodu(h9) === "M2054" && kodu(h10) === "M2121" && kodu(h11) === "M2121", [h9, h10, h11].map(kodu).join(","));
    // T10 — tartım tanımlarının yetkisi (A2 ek düzeltme). Kart değerleri tartım kapısının girdisi: sınırı genişletmek = onaysız kesinleştirmek.
    const kart = async () => JSON.stringify((await c.query(`select coalesce(varyant_id, '-') v, trim_scale(net_agirlik_g)::text n, trim_scale(sapma_yuzde)::text s, guncelleme::text g
      from stk2_tartim_ayar union all select birim_id, trim_scale(dara_g)::text, '', guncelleme::text from stk2_ambalaj_dara order by 1`)).rows);
    const kart0 = await kart();
    const AYAR = ["select stk2_tartim_ayar_yaz($1, null, 200, 90)", [UE]], DARA = ["select stk2_ambalaj_dara_yaz($1, $2, 0)", [UE, B.kl]];
    const y = {};
    for (const [ad, e] of [["per", KUL.per], ["ony", KUL.ony], ["duz", KUL.duz]]) {
      y[ad] = [await rolle(c, "authenticated", e, ...AYAR), await rolle(c, "authenticated", e, ...DARA)].map(kodu).join("/");
    }
    const kart1 = await kart();
    ok("A2-T10a tartım ayarı / dara yazma: yalnız düzenleme (sapma onayı yok), yalnız sapma onayı (düzenleme yok) ya da ikisi de yok → 42501; kart değişmez",
      Object.values(y).every((x) => x === "42501/42501") && kart1 === kart0, JSON.stringify(y));
    const yz = [await rolle(c, "authenticated", KUL.trt, ...AYAR), await rolle(c, "authenticated", KUL.trt, ...DARA),
      await rolle(c, "authenticated", KUL.yon, ...AYAR), await rolle(c, "authenticated", KUL.yon, ...DARA)];
    ok("A2-T10b düzenleme + sapma onayı birlikte olan kullanıcı ve Yönetici yazabilir (sınamada geri alındı)", yz.every((x) => x.ok), yz.map(kodu).join(","));
    // Doğrudan tablo yazması: üç uygulama rolü, iki tablo, üç işlem → hepsi 42501 (GRANT yok; RLS'de yazma politikası yok).
    const dog = [];
    for (const rol of ["anon", "authenticated", "service_role"]) {
      for (const q of [`update stk2_tartim_ayar set sapma_yuzde = 90`, `delete from stk2_tartim_ayar`,
        `insert into stk2_tartim_ayar (urun_id, net_agirlik_g, sapma_yuzde) values ('${UI}', 1, 90)`,
        `update stk2_ambalaj_dara set dara_g = 0`, `delete from stk2_ambalaj_dara`, `insert into stk2_ambalaj_dara (urun_id, birim_id, dara_g) values ('${UI}', '${B.kl}', 0)`]) {
        dog.push(`${rol}:${kodu(await rolle(c, rol, rol === "authenticated" ? KUL.yon : null, q))}`);
      }
    }
    ok("A2-T10c tanım tablolarına doğrudan yazma anon / authenticated (Yönetici dahil) / service_role için kapalı: 18 denemenin hepsi 42501; kart değişmez",
      dog.length === 18 && dog.every((x) => /:42501$/.test(x)) && await kart() === kart0, dog.filter((x) => !/:42501$/.test(x)).join(" ") || "18 × 42501");
    await t11(c, db, B);
    // T12 — belirsiz sonuç doğrulaması (A2-E): stk2_istek_sonuc salt okur; işlenen A2 isteğinin türü + saklı sonucu, işlenmeyende null.
    const kb = KBL(null, D.B, [say(V.S41, 3)]);
    const kr = await oturumla(c, KUL.per, "stk2_kabul_yaz", kb);
    const SON = (ist_) => ["select stk2_istek_sonuc($1) r", [ist_]];
    const s1 = await rolle(c, "authenticated", KUL.per, ...SON(kb.istek));
    const s2 = await rolle(c, "authenticated", KUL.per, ...SON("yok-" + kb.istek));
    const gA1 = GIR(V.S41, D.B, 1); const fA1 = await fis(c, gA1);
    const s3 = await rolle(c, "authenticated", KUL.yon, ...SON(gA1.istek));
    const s4 = await rolle(c, "authenticated", KUL.duz, ...SON(kb.istek));
    const s5 = await rolle(c, "anon", null, ...SON(kb.istek));
    const yuk1 = s1.ok && s1.rows[0].r;
    // T12b — okuma sınırı: başka kullanıcı (Yönetici, onaycı, yalnız görüntüleyen dahil) aynı istek kimliğiyle null alır; sahibi yalnız
    // beyaz listedeki alanları alır (miktar / satır dökümü / tahsis yok); hiçbir dönüşte fiyat, tutar, cari, e-posta, kişi izi yok.
    const BEYAZ = ["kabul_id", "no", "tur", "fis_id", "alg_fis_id", "alg_no", "satir_id", "durum", "esleme_id", "kalem_id", "istek"];
    const yasakIz = (o) => /fiyat|tutar|para|cari|unvan|eposta|@|kullanici|olusturan|esleyen|onaylayan|kdv|maliyet/i.test(JSON.stringify(o));
    const kbC = KBL(null, D.B, [say(V.S41, 2)]);
    const krC = await oturumla(c, KUL.per, "stk2_kabul_yaz", kbC);
    const dig = {};
    for (const [ad, ep] of [["yon", KUL.yon], ["ony", KUL.ony], ["trt", KUL.trt]]) {
      const x = await rolle(c, "authenticated", ep, ...SON(kb.istek)); const y = await rolle(c, "authenticated", ep, ...SON(kbC.istek));
      dig[ad] = `${x.ok ? JSON.stringify(x.rows[0].r) : x.kod}/${y.ok ? JSON.stringify(y.rows[0].r) : y.kod}`;
    }
    const sC = await rolle(c, "authenticated", KUL.per, ...SON(kbC.istek));
    const yC = sC.ok && sC.rows[0].r;
    const ham = (await c.query("select sonuc from stk2_istek where istek = $1", [kbC.istek])).rows[0];
    const sahip = (await c.query("select kullanici::text k from stk2_istek where istek = $1", [kbC.istek])).rows[0];
    // Tablonun kendisi uygulama rollerine kapalı (sonuç yalnız işlevden): doğrudan SELECT 42501.
    const tbl = await rolle(c, "authenticated", KUL.yon, "select count(*) from stk2_istek");
    ok("A2-T12b okuma sınırı: istek kimliğini bilen BAŞKA kullanıcı (Yönetici, onaycı, tartımcı) null alır; sahibi yalnız beyaz listedeki belge alanlarını alır (ham sonuçtaki satır dökümü dönmez); dönüşte fiyat / cari / kişi izi yok; tablo doğrudan okunamaz; istek satırı yazan oturumun kimliğini taşır",
      Object.values(dig).every((v) => v === "null/null") && krC.ok && yC && yC.islem === "kabul" && Object.keys(yC.sonuc).every((k) => BEYAZ.includes(k))
        && yC.sonuc.kabul_id === krC.s.kabul_id && ham && ham.sonuc.satirlar && !("satirlar" in yC.sonuc) && !yasakIz(yC) && !yasakIz(yuk1)
        && krC.s && JSON.stringify(Object.keys(yC.sonuc).sort()) !== JSON.stringify(Object.keys(ham.sonuc).sort()) && sahip && sahip.k === subOf(KUL.per) && kodu(tbl) === "42501",
      `${JSON.stringify(dig)} · sahip ${yC ? Object.keys(yC.sonuc).join(",") : sC.kod} · ham ${ham ? Object.keys(ham.sonuc).join(",") : "-"} · sahip ${sahip && sahip.k === subOf(KUL.per) ? "yazan" : sahip && sahip.k} · tablo ${kodu(tbl)}`);
    // T12d — eşleme, tahsis (AYR), ayrılmış transfer ve yolda istekleri de oturumlu kullanıcıyla üretilir: sahibi dışındaki herkes null
    // alır, sahibi yalnız beyaz liste alır. (Kullanıcı: "Eşleme ve tahsis türleri de sonuç sorgusunun sahiplik / alan sınırları sınamasına eklenmeli".)
    await fis(c, GIR(V.S40, D.A, 20));
    await kalem(c, "k-t12", { miktar: 2 });
    const tur12 = [
      ["esleme", "stk2_kalem_esle", ESLE("k-t12", V.S40, B.kl, 2, true)],
      ["tahsis", "stk2_tahsis_yaz", AYR(I.X, D.A, 4)],
      ["tahsis_transfer", "stk2_tahsis_transfer", ATRF(D.A, D.B, I.X, 1)],
      ["yolda", "stk2_yolda_yaz", YOL("k-t12", I.X, 10)],
    ];
    const t12d = [];
    for (const [tur, fn, yuk] of tur12) {
      const w = await oturumla(c, KUL.per, fn, yuk);
      const sah = await rolle(c, "authenticated", KUL.per, ...SON(yuk.istek));
      const sv = sah.ok && sah.rows[0].r;
      const baska = [];
      for (const ep of [KUL.yon, KUL.ony, KUL.trt]) { const x = await rolle(c, "authenticated", ep, ...SON(yuk.istek)); baska.push(x.ok ? JSON.stringify(x.rows[0].r) : x.kod); }
      const yaz_ = await tek(c, "select islem, kullanici::text k from stk2_istek where istek = $1", [yuk.istek]);
      const dogru = w.ok && sv && sv.islem === tur && Object.keys(sv.sonuc || {}).length > 0 && Object.keys(sv.sonuc).every((k) => BEYAZ.includes(k)) && !yasakIz(sv)
        && baska.every((b) => b === "null") && yaz_ && yaz_.islem === tur && yaz_.k === subOf(KUL.per);
      t12d.push(`${tur}:${dogru ? "ok" : `HATA(${kodu(w)} ${w.ok ? "" : kisa(w.ileti, 80)} sahip=${sv ? Object.keys(sv.sonuc || {}).join("+") : sah.kod} başka=${baska.join("/")})`}`);
    }
    ok("A2-T12d eşleme / tahsis (AYR) / ayrılmış transfer / yolda isteği: oturumlu yazanın kimliğini taşır; sahibi yalnız beyaz listedeki belge alanlarını alır; Yönetici, onaycı, tartımcı null alır; fiyat / cari / kişi izi yok",
      t12d.every((x) => x.endsWith(":ok")), t12d.join(" · "));
    // T12c — defterdeki BÜTÜN A2 istek türleri (kabul, eşleme, tahsis, yolda, onay, tartım…) için dönüş dar listede kalır.
    const turler = {}; let tasan = [];
    for (const row of (await c.query("select istek, islem, sonuc from stk2_istek where islem not in ('fis','geri_al')")).rows) {
      const d = await dene(c, "select stk2_istek_sonuc($1) r", [row.istek]);
      const v = d.ok && d.rows[0].r;
      turler[row.islem] = (turler[row.islem] || 0) + 1;
      if (!v || !Object.keys(v.sonuc || {}).every((k) => BEYAZ.includes(k)) || yasakIz(v)) tasan.push(`${row.islem}:${v ? Object.keys(v.sonuc || {}).join("+") : d.kod}`);
    }
    ok("A2-T12c defterdeki her A2 istek türünde (oturumsuz yerel okuma, sahip süzgeci yok) dönüş yalnız beyaz listedeki belge alanları; fiyat / cari / kişi izi yok",
      tasan.length === 0 && ["kabul", "esleme", "tahsis", "tahsis_transfer", "yolda"].every((t) => turler[t] > 0), `${JSON.stringify(turler)}${tasan.length ? " · taşan " + tasan.slice(0, 5).join(",") : ""}`);
    ok("A2-T12 belirsiz sonuç doğrulaması: işlenen kabul isteği → tür 'kabul' + saklı sonuç (aynı kabul); işlenmeyen istek ve A1 fiş isteği → boş; yetkisiz (yalnız düzenleme) ve anon 42501; yazma yok",
      kr.ok && yuk1 && yuk1.islem === "kabul" && yuk1.sonuc.kabul_id === kr.s.kabul_id && s2.ok && s2.rows[0].r === null && fA1.ok && s3.ok && s3.rows[0].r === null
        && kodu(s4) === "42501" && kodu(s5) === "42501",
      `${kodu(kr)} ${yuk1 ? yuk1.islem : "-"} · yok ${s2.ok ? JSON.stringify(s2.rows[0].r) : s2.kod} · A1 ${s3.ok ? JSON.stringify(s3.rows[0].r) : s3.kod} · duz ${kodu(s4)} anon ${kodu(s5)}`);
    const tz = await temizMi(c);
    ok("T-son denetim temiz", tz.temiz, tz.d);
  } finally { await c.end(); }
}

// ════════════════ G — geri alma ════════════════
async function grupG() {
  yaz("\n── G — geri alma: ALG (depo + tahsis + yolda birlikte), sonradan kullanılan tahsis, AYR, istek kimliğiyle tekrar");
  const db = yeniDb("g", KURULU), c = await baglan(db);
  try {
    const { D, B, I } = await fikstur(c);
    await c.query("select stk2_tartim_ayar_yaz($1, null, 200, 2)", [UE]);
    await c.query("select stk2_ambalaj_dara_yaz($1, $2, 500)", [UE, B.kl]);
    await kalem(c, "g1", { miktar: 20, kimlik: { varyant: V.S40, birim: B.kl } }); // 500 çift
    await cagir(c, "stk2_yolda_yaz", YOL("g1", I.X, 60));
    const foto = async () => JSON.stringify([(await durum(c, V.S40, D.A)).replace("yok", "0/0/0"), // bakiye satırı yok ≡ 0/0/0 await tahsis(c, I.X), await yolda(c, I.X, "g1"), await ihDurum(c, I.X),
      await deger(c, "select trim_scale(kabul_edilmemis)::text from stk2_kalem_esleme_v where kalem_id = 'g1' and gecerli")]);
    const f0 = await foto();
    const kb = await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.A, [say(V.S40, 70, "g1"),
      { alis_kalem_id: "g1", varyant_id: V.S40, kaynak: "tartim", ambalaj: { birim_id: B.kl, adet: 10 }, tartim: { brut_g: 54300 }, kabul: { girilen_miktar: 246 } }]));
    const f1 = await foto();
    const tar0 = await deger(c, "select count(*) from stk_tartim");
    const g = await geri(c, kb.s.alg_fis_id);
    const f2 = await foto();
    const sd = (await c.query("select durum from stk2_kabul_satir where kabul_id = $1 order by satir_no", [kb.s.kabul_id])).rows.map((r) => r.durum);
    const tar1 = await deger(c, "select count(*) from stk_tartim");
    ok("A2-G1 ALG geri alma: depo, tahsis, yolda, ihtiyaç ve kalemin kabul edilmemiş miktarı birlikte önceki hâline döner (yolda bağı yeniden açık); iki kabul satırı 'geri_alindi'; tartım kaydı kalır",
      kb.ok && g.ok && f2 === f0 && f1 !== f0 && esit(sd, ["geri_alindi", "geri_alindi"]) && tar0 === "1" && tar1 === "1",
      `önce ${f0} · kabul ${f1} · geri ${f2} · ${sd} · tartım ${tar0}/${tar1}`);
    // G2 — ALG'nin tahsise dönen payı ÇÖZ ile kullanıldı.
    const kb2 = await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.A, [say(V.S40, 70, "g1")]));
    const cz = await cagir(c, "stk2_tahsis_yaz", COZ(I.X, D.A, 10));
    await fis(c, GIR(V.S40, D.A, 500));
    await cagir(c, "stk2_tahsis_yaz", AYR(I.X, D.A, 10));
    const g2 = await geri(c, kb2.s.alg_fis_id);
    const czNo = cz.s && cz.s.no;
    const g2b = await geri(c, cz.s.fis_id);
    // ÇÖZ geri alınınca X'in tahsisi 70 olur (> ihtiyaç kalanı yoksa); sonra ALG geri alınabilir mi? Sonradan AYR 10 da ALG payını değil ayrı tahsisi kullanır.
    const g2c = await geri(c, kb2.s.alg_fis_id);
    ok("A2-G2 ALG'nin tahsise dönen payı ÇÖZ ile kullanıldıysa ALG geri alınamaz (M2140, ÇÖZ fiş no iletide) — X'in toplam tahsisi (60) ALG payını karşılasa bile; ÇÖZ geri alınınca ALG geri alınır",
      kb2.ok && cz.ok && kodu(g2) === "M2140" && g2.ileti.includes(czNo) && g2b.ok && g2c.ok,
      `${kodu(g2)} ${kisa(g2.ileti, 160)} · ÇÖZ geri ${kodu(g2b)} ${kisa(g2b.ileti)} · ALG geri ${kodu(g2c)} ${kisa(g2c.ileti)}`);
    // G3 — AYR geri alma
    const ay = await cagir(c, "stk2_tahsis_yaz", AYR(I.Y, D.A, 20));
    const cy = await cagir(c, "stk2_tahsis_yaz", COZ(I.Y, D.A, 5));
    const g3a = await geri(c, ay.s.fis_id);
    const ay2 = await cagir(c, "stk2_tahsis_yaz", AYR(I.Y, D.A, 7));
    const s3 = await durum(c, V.S40, D.A);
    const g3b = await geri(c, ay2.s.fis_id);
    const s3b = await durum(c, V.S40, D.A);
    const [d3, a3, f3] = s3.split("/").map(Number), [d3b, a3b, f3b] = s3b.split("/").map(Number);
    ok("A2-G3 AYR geri alma: tahsisi sonradan ÇÖZ ile kullanıldıysa ret (M2140, ÇÖZ no); kullanılmamış AYR geri alınınca ayrılmış −7, serbest +7, depoda aynı",
      ay.ok && cy.ok && kodu(g3a) === "M2140" && g3a.ileti.includes(cy.s.no) && g3b.ok && d3b === d3 && a3b === a3 - 7 && f3b === f3 + 7,
      `${kodu(g3a)} ${kisa(g3a.ileti, 120)} · ${s3} → ${s3b}`);
    // G4 — istek kimliğiyle tekrar
    const ay4 = await cagir(c, "stk2_tahsis_yaz", AYR(I.Y, D.A, 3));
    const ik = ist("g4");
    const r1 = await geri(c, ay4.s.fis_id, ik);
    const s4 = await durum(c, V.S40, D.A);
    const r2 = await geri(c, ay4.s.fis_id, ik);
    const r3 = await cagir(c, "stk2_geri_al", { istek: ik, fis_id: ay.s.fis_id });
    const r4 = await geri(c, ay4.s.fis_id);
    ok("A2-G4 geri alma istek kimliğiyle tekrar güvenli: aynı istek → aynı sonuç, bakiye bir kez değişir; aynı kimlik başka fişle M2013; yeni kimlikle ikinci geri alma M2072",
      r1.ok && r2.ok && esit(r1.s, r2.s) && await durum(c, V.S40, D.A) === s4 && kodu(r3) === "M2013" && kodu(r4) === "M2072",
      `${kodu(r1)} ${kodu(r2)} ${kodu(r3)} ${kodu(r4)}`);
    const tz = await temizMi(c);
    ok("G-son denetim temiz", tz.temiz, tz.d);
  } finally { await c.end(); }
}

// ════════════════ R — üretim rezervasyon bağı, eski yol ↔ yeni yol ════════════════
async function grupR() {
  yaz("\n── R — eski üretim rezervasyon bağı (A2-R), eski alış rezervasyonu (REZ), eski yol ↔ A2 tabloları");
  // R1 / R2
  const db = yeniDb("r", KURULU), c = await baglan(db);
  try {
    // FİKSTÜR (17 Aralık, YÖ-2): D0'da açılan eski üretimler aşama «Tamamlandı». M4-mali D1'e geçişi açık eski üretim varken bilerek
    // reddeder (G-2 önkoşulu, stk2_a4_acik_eski_uretim_v); aşamasız (= «Planlandı») fikstürle A4 kurulu kopyada D1 hiç açılmıyor, grup
    // BEKLENMEYEN HATA ile duruyordu. Ölçülen kural (eski üretimin rezervasyon bağı D1'de değişmez) aşamaya bağlı değil; beklentiler aynı.
    await c.query(`insert into uretim (id, siparis_no, urun_id, asama) values ('ur-r0', 'SNM-R0', '${UE}', 'Tamamlandı')`);
    const z1 = await dene(c, `insert into uretim (id, siparis_no, urun_id, rezervasyon_siparis_id, asama) values ('ur-r1', 'SNM-R1', '${UE}', 'sp-inc-1', 'Tamamlandı')`);
    const z2 = await dene(c, "update uretim set rezervasyon_siparis_id = 'sp-inc-1' where id = 'ur-r0'");
    const z3 = await dene(c, "update uretim set rezervasyon_siparis_id = null where id = 'ur-r0'");
    const z4 = await dene(c, "update uretim set rezervasyon_siparis_id = 'sp-inc-1' where id = 'ur-r0'");
    ok("A2-R1 D0: üretimin rezervasyon bağı eklenir / değişir / kaldırılır (bugünkü davranış, A2 kurulu)", [z1, z2, z3, z4].every((x) => x.ok), [z1, z2, z3, z4].map(kodu).join(","));
    const { D } = await fikstur(c);
    const deg0 = degismezlik(db, DOKUNULMAZ);
    const u1 = await dene(c, `insert into uretim (id, siparis_no, urun_id, rezervasyon_siparis_id) values ('ur-r2', 'SNM-R2', '${UE}', 'sp-inc-1')`);
    const u2 = await dene(c, "update uretim set rezervasyon_siparis_id = 'ss-1' where id = 'ur-r1'");
    const u3 = await dene(c, "update uretim set rezervasyon_siparis_id = null where id = 'ur-r1'");
    const u4 = await dene(c, "update uretim set rezervasyon_siparis_id = 'sp-inc-1' where id = 'ur-x'");
    const u5 = await dene(c, "delete from uretim where id = 'ur-r1'");
    const fark = farklar(deg0, degismezlik(db, DOKUNULMAZ));
    ok("A2-R1 D1: eski yol üretim rezervasyon bağını ekleyemez / değiştiremez / kaldıramaz, bağlı üretimi silemez (M2130, adlı ileti)",
      [u1, u2, u3, u4, u5].every((x) => kodu(x) === "M2130") && /eklenemez/.test(u1.ileti) && /değiştirilemez/.test(u2.ileti) && /kaldırılamaz/.test(u5.ileti),
      [u1, u2, u3, u4, u5].map(kodu).join(",") + " · " + kisa(u2.ileti, 140));
    ok("A2-R2 retlerden sonra eski tabloların içerik md5'i aynı (bağ 'sp-inc-1' yerinde)", fark.length === 0
      && await deger(c, "select rezervasyon_siparis_id from uretim where id = 'ur-r1'") === "sp-inc-1", fark.join(", "));
    const o1 = await dene(c, "update uretim set not_metni = 'A2 sınaması', adet = 12 where id = 'ur-r1'");
    const o2 = await dene(c, "update uretim set rezervasyon_siparis_id = rezervasyon_siparis_id where id = 'ur-r1'");
    const o3 = await dene(c, `insert into uretim (id, siparis_no, urun_id) values ('ur-r3', 'SNM-R3', '${UE}')`);
    const o4 = await dene(c, "delete from uretim where id = 'ur-r3'");
    ok("A2-R1 D1: bağa dokunmayan güncelleme (not / adet), bağı aynı bırakan güncelleme, bağsız üretim ekle / sil serbest", [o1, o2, o3, o4].every((x) => x.ok),
      [o1, o2, o3, o4].map(kodu).join(","));
    // R5 — eski yol A2 tablolarına doğrudan yazamaz. Önce 13 tablonun hepsi gerçek işlevlerle doldurulur (satır tetikleyicisi boş tabloda çalışmaz).
    const { B: BB, I: II } = await (async () => ({ B: Object.fromEntries((await c.query("select ad, id from birim where ad in ('Koli')")).rows.map((r) => ["kl", r.id])),
      I: { X: await deger(c, "select id from stk2_ihtiyac where sahip_id = 'ur-x' limit 1") } }))();
    await c.query("select stk2_tartim_ayar_yaz($1, null, 200, 1)", [UE]);
    await c.query("select stk2_ambalaj_dara_yaz($1, $2, 500)", [UE, BB.kl]);
    await fis(c, GIR(V.S40, D.A, 100));
    const hz = [await cagir(c, "stk2_tahsis_yaz", AYR(II.X, D.A, 5)), await cagir(c, "stk2_tahsis_yaz", COZ(II.X, D.A, 1))];
    await kalem(c, "r-k", { miktar: 4, kimlik: { varyant: V.S40, birim: BB.kl } });
    hz.push(await cagir(c, "stk2_yolda_yaz", YOL("r-k", II.X, 10)), await cagir(c, "stk2_yolda_yaz", YOL("r-k", II.X, 1, "coz")),
      await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.A, [say(V.S40, 20, "r-k"), { alis_kalem_id: "r-k", varyant_id: V.S40, kaynak: "tartim",
        ambalaj: { birim_id: BB.kl, adet: 2 }, tartim: { brut_g: 11000 }, kabul: { girilen_miktar: 50 } }])));
    const A2T = ["stk2_ihtiyac", "stk_tahsis", "stk2_tahsis_bakiye", "stk2_tahsis_kaynak_bag", "stk2_kalem_esleme", "stk_yolda_bag", "stk2_yolda_bakiye",
      "stk2_yolda_kaynak_bag", "stk2_kabul", "stk2_kabul_satir", "stk_tartim"];
    const doluluk = [], w = [];
    for (const t of A2T) {
      doluluk.push(`${t}:${await deger(c, `select count(*) from ${t}`)}`);
      const md0 = psql(db, ["-At", "-c", `select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) from ${t} x`]).trim();
      const r1 = await dene(c, `delete from ${t}`);
      const kol = (await c.query("select column_name from information_schema.columns where table_schema = 'public' and table_name = $1 and data_type in ('numeric', 'text') and column_name not like '%id' order by ordinal_position limit 1", [t])).rows[0];
      const r2 = kol ? await dene(c, `update ${t} set ${kol.column_name} = ${kol.column_name}`) : { ok: false, kod: "yok" };
      const r3 = await dene(c, `insert into ${t} overriding system value select * from ${t} limit 1`); // kimlik sütunu atlatılır: tetikleyiciye ulaşsın
      const md1 = psql(db, ["-At", "-c", `select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) from ${t} x`]).trim();
      w.push(`${t}:${kodu(r1)}/${kodu(r2)}/${kodu(r3)}${md0 === md1 ? "" : " DEĞİŞTİ"}`);
    }
    const hepsiDolu = doluluk.every((x) => !/:0$/.test(x)) && hz.every((x) => x.ok);
    const yasak = w.every((x) => /:M2010\/M2010\/M2010$/.test(x));
    ok("A2-R5 D1: 11 A2 defter tablosu (hepsi dolu) işlev dışından silinemez, değiştirilemez, eklenemez (M2010; eklemede kimlik sütunu OVERRIDING ile atlatılır ki tetikleyiciye ulaşsın); içerik md5 aynı",
      hepsiDolu && yasak, `${doluluk.join(" ")} · ${w.join(" ")}`);
    const tn = [await dene(c, "update stk2_tartim_ayar set sapma_yuzde = 9"), await dene(c, "delete from stk2_ambalaj_dara")];
    ok("A2-R5 tanım: tartım tanımı tabloları işlev dışından (tablo sahibi bağlantısı dahil, tetikleyici açıkken) değiştirilemez / silinemez (M2010)",
      tn.every((x) => kodu(x) === "M2010"), tn.map(kodu).join(","));
    RISK("A2-R5 SINIR", `GÜVENCE SINIRI — uygulama rolleri (anon / authenticated / service_role) engelleniyor (T10c, T11e); veritabanı yönetici erişimi (tablo sahibi, SQL düzenleyicisi) bu korumanın dışında: tetikleyiciyi kapatıp tanımı ya da geçmişi doğrudan değiştirebilir. Bu bir sınamayla kapatılamaz; geçilmiş ölçüt değildir. Kabul satırı ve tartım kart değerlerini KOPYA olarak sakladığı için kart değişikliği geçmiş kabulü bozmaz (T7)`);
  } finally { await c.end(); }
  // R5 (D0): A2 işlevleri D0'da yazamaz.
  const d0 = yeniDb("r5d0", KURULU), c0 = await baglan(d0);
  try {
    const q = [await cagir(c0, "stk2_tahsis_yaz", AYR("ih-yok", "dp-yok", 1)), await cagir(c0, "stk2_yolda_yaz", YOL("k", "ih", 1)),
      await cagir(c0, "stk2_kalem_esle", ESLE("k", V.S40, "b", 1, true)), await cagir(c0, "stk2_kabul_yaz", KBL(null, "dp", [say(V.S40, 1)])),
      await cagir(c0, "stk2_tahsis_transfer", ATRF("a", "b", "ih", 1))];
    const ih = await dene(c0, "select stk2_ihtiyac_ac($1::jsonb)", [JSON.stringify({ sahip_tur: "uretim", sahip_id: "x", varyant_id: V.S40, miktar: 1 })]);
    ok("A2-R5 D0: A2 yazma işlevleri (AYR, YOL, eşleme, kabul, ayrılmış transfer, ihtiyaç açma) yazamaz (M2001)", [...q, ih].every((x) => kodu(x) === "M2001"),
      [...q, ih].map(kodu).join(","));
  } finally { await c0.end(); }
  // R3 — çift sayılmama: eski bağı dolu / boş iki kopya.
  const sonuc = [];
  for (const bagli of [true, false]) {
    const dbx = yeniDb(`r3${bagli ? "a" : "b"}`, KURULU), cx = await baglan(dbx);
    try {
      const { D, ihtiyac } = await fikstur(cx, { d0Once: async (k) => k.query(`insert into uretim (id, siparis_no, urun_id, rezervasyon_siparis_id, asama) values ('ur-r3', 'SNM-R3', '${UE}', ${bagli ? "'sp-inc-1'" : "null"}, 'Tamamlandı')`) }); // aşama: yukarıdaki FİKSTÜR notu
      await fis(cx, GIR(V.T41, D.A, 30));
      const ih = await ihtiyac("uretim", "ur-r3", V.T41, 50);
      await cagir(cx, "stk2_tahsis_yaz", AYR(ih, D.A, 20));
      sonuc.push(JSON.stringify([await ihDurum(cx, ih), await durum(cx, V.T41, D.A), await deger(cx, "select rezervasyon_siparis_id from uretim where id = 'ur-r3'")]));
    } finally { await cx.end(); }
  }
  ok("A2-R3 çift sayılmama: eski bağı dolu üretim + yeni tahsis olan kopyada ihtiyaç (50/20/0/30) ve depo (30/20/10) sayıları eski bağı boş kopyadakiyle aynı; eski bağ A2 hesabına girmez",
    JSON.parse(sonuc[0]).slice(0, 2).join() === JSON.parse(sonuc[1]).slice(0, 2).join() && JSON.parse(sonuc[0])[0] === "50/20/0/30" && JSON.parse(sonuc[0])[2] === "sp-inc-1",
    sonuc.join(" ↔ "));
  // R4 — eski alış rezervasyonu A1 REZ altında; G-1 önkoşulu.
  const d4 = yeniDb("r4", KURULU), c4 = await baglan(d4);
  try {
    const rez = JSON.stringify([{ siparisId: "sp-inc-1", siparisNo: "SAT-9001", miktar: 3 }]);
    const g1d0 = psql(d4, ["-At", "-f", G1]).split("\n")[0];
    await c4.query("insert into siparisler (id, tip, siparis_no, cari_id, durum) values ('as-m1', 'Alış', 'AS-M1', 'ekr-musteri', 'Onaylandı')");
    await c4.query(`insert into siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, rezervasyonlar) values
      ('ask-1', 'as-m1', 'ekr-bot', 'Ekran Bot', 'Siyah', '40', 10, 4, $1::jsonb), ('ask-2', 'as-m1', 'ekr-bot', 'Ekran Bot', 'Siyah', '41', 4, 4, $1::jsonb),
      ('ask-3', 'as-m1', 'ekr-bot', 'Ekran Bot', 'Taba', '40', 4, 0, '[]')`, [rez]);
    const g1 = psql(d4, ["-At", "-f", G1]).trim().split("\n");
    await c4.query("select stk2_donem_ac('D1')");
    const u = [await dene(c4, "update siparis_kalemleri set rezervasyonlar = '[]' where id = 'ask-1'"),
      await dene(c4, "update siparis_kalemleri set rezervasyonlar = $1::jsonb where id = 'ask-3'", [rez]),
      await dene(c4, "delete from siparis_kalemleri where id = 'ask-1'"), await dene(c4, "delete from siparisler where id = 'as-m1'")];
    ok("A2-R4 A2 kurulu kopyada A1 REZ-1 retleri aynı (M2003); G-1 önkoşulu boş kopyada GEÇER, rezervasyonlu karşılanmamış alış kalemli kopyada GEÇMEZ ve yalnız o kalemi (ask-1; tam karşılanan ask-2 ve rezervasyonsuz ask-3 değil) listeler",
      u.every((x) => kodu(x) === "M2003") && /^GEÇER\|0$/.test(g1d0) && /^GEÇMEZ\|1$/.test(g1[0]) && g1.length === 2 && /\|ask-1\|/.test(g1[1]),
      `${u.map(kodu).join(",")} · D0 boş: ${g1d0} · ${g1.join(" / ")}`);
  } finally { await c4.end(); }
}

// ════════════════ K — eşzamanlılık (iki bağlantı, iki sıra) ════════════════
async function grupK() {
  yaz("\n── K — eşzamanlılık: her çift iki sırada, her koşu taze kopyada; kilitlenme (40P01) yok, denetim temiz, sonuç tutarlı");
  const taban = yeniDb("ktaban", KURULU);
  let D, B, I, N;
  {
    const c = await baglan(taban);
    try {
      ({ D, B, I, N } = await fikstur(c));
      await c.query("select stk2_tartim_ayar_yaz($1, null, 200, 1)", [UE]);
      await c.query("select stk2_ambalaj_dara_yaz($1, $2, 500)", [UE, B.kl]);
      await fis(c, GIR(V.S40, D.A, 10));
      await fis(c, GIR(V.S40, D.B, 10));
      await kalem(c, "kk1", { miktar: 4, kimlik: { varyant: V.S40, birim: B.kl } });
      await cagir(c, "stk2_yolda_yaz", YOL("kk1", I.X, 60));
    } finally { await c.end(); }
  }
  const F = (fn, yuk) => [`select ${fn}($1::jsonb)`, [JSON.stringify(yuk)]];
  let no = 0;
  // hazir: kopyada ön adımlar; a / b: (ctx) => [sql, params]; sina: (c, ra, rb, ctx) => [geçti, ayrıntı]
  async function cift(ad, { hazir, a, b, sina }) {
    const sonuc = [];
    for (const sira of ["AB", "BA"]) {
      const db = yeniDb(`k${++no}`, taban);
      const c = await baglan(db);
      try {
        const ctx = hazir ? (await hazir(c)) || {} : {};
        const [qa, pa] = (sira === "AB" ? a : b)(ctx), [qb, pb] = (sira === "AB" ? b : a)(ctx);
        const r = await ikili(db, qa, pa, qb, pb);
        const [ra, rb] = sira === "AB" ? [r.a, r.b] : [r.b, r.a];
        const kilit = [ra, rb].some((x) => kodu(x) === "40P01");
        const tz = await temizMi(c);
        const [gecti, ayr] = await sina(c, ra, rb, ctx);
        sonuc.push({ sira, ok: !kilit && tz.temiz && gecti, d: `${sira}: ${kodu(ra)}/${kodu(rb)} bekledi=${r.bekledi} ${ayr}${tz.temiz ? "" : " denetim " + tz.d}` });
      } finally { await c.end(); }
    }
    ok(ad, sonuc.every((x) => x.ok), sonuc.map((x) => x.d).join(" · "));
  }
  const birKabul = (ra, rb, kod) => [ra, rb].filter((x) => x.ok).length === 1 && [ra, rb].some((x) => kodu(x) === kod);

  await cift("A2-K1 AYR ↔ AYR (A'da serbest 10; X 8, Y 8) → biri kabul, biri M2101; serbest ≥ 0", {
    a: () => F("stk2_tahsis_yaz", AYR(I.X, D.A, 8)), b: () => F("stk2_tahsis_yaz", AYR(I.Y, D.A, 8)),
    sina: async (c, ra, rb) => { const d = await durum(c, V.S40, D.A); return [birKabul(ra, rb, "M2101") && d === "10/8/2", d]; } });
  await cift("A2-K2 AYR ↔ ÇIK (aynı depo serbesti 10; AYR 8, ÇIK 8) → biri kabul, biri M2101", {
    a: () => F("stk2_tahsis_yaz", AYR(I.X, D.A, 8)), b: () => F("stk2_fis_yaz", CIK(V.S40, D.A, 8, N.fire)),
    sina: async (c, ra, rb) => { const d = await durum(c, V.S40, D.A); return [birKabul(ra, rb, "M2101") && Number(d.split("/")[2]) >= 0, d]; } });
  await cift("A2-K3 ALG ↔ YOL çözme (aynı kalem; bağ X 60, kabul 70 ↔ bağdan 60 çöz) → ikisi de tutarlı: tahsis + yolda + serbest = 70 + kalan bağ", {
    a: () => F("stk2_kabul_yaz", KBL("as-1", D.C, [say(V.S40, 70, "kk1")])), b: () => F("stk2_yolda_yaz", YOL("kk1", I.X, 60, "coz")),
    sina: async (c, ra, rb) => {
      const t = Number(await tahsis(c, I.X, D.C)), y = Number(await yolda(c, I.X)), d = await durum(c, V.S40, D.C);
      const tutarli = ra.ok && y === 0 && (rb.ok ? (t === 0 || t === 60) : t === 60) && d === `70/${t}/${70 - t}`;
      return [tutarli, `tahsis ${t} yolda ${y} C ${d}`];
    } });
  await cift("A2-K4 ALG ↔ ALG (aynı kalem 100; iki kabul 60) → biri kabul, biri M2115", {
    a: () => F("stk2_kabul_yaz", KBL("as-1", D.A, [say(V.S40, 60, "kk1")])), b: () => F("stk2_kabul_yaz", KBL("as-1", D.B, [say(V.S40, 60, "kk1")])),
    sina: async (c, ra, rb) => [birKabul(ra, rb, "M2115") && (await deger(c, "select count(*) from stk2_fis where tur = 'ALG'")) === "1", ""] });
  await cift("A2-K5 ayrılmış transfer A → B (X) ↔ B → A (Y) ters yön → ikisi de kabul, kilitlenme yok", {
    hazir: async (c) => { await cagir(c, "stk2_tahsis_yaz", AYR(I.X, D.A, 5)); await cagir(c, "stk2_tahsis_yaz", AYR(I.Y, D.B, 5)); },
    a: () => F("stk2_tahsis_transfer", ATRF(D.A, D.B, I.X, 4)), b: () => F("stk2_tahsis_transfer", ATRF(D.B, D.A, I.Y, 4)),
    sina: async (c, ra, rb) => [ra.ok && rb.ok && await tahsis(c, I.X, D.B) === "4" && await tahsis(c, I.Y, D.A) === "4", `${await durum(c, V.S40, D.A)} ${await durum(c, V.S40, D.B)}`] });
  await cift("A2-K6 DEV ↔ ÇÖZ (X'in A'daki tahsisi 5; DEV 3, ÇÖZ 3) → biri kabul, biri M2103", {
    hazir: async (c) => { await cagir(c, "stk2_tahsis_yaz", AYR(I.X, D.A, 5)); },
    a: () => F("stk2_tahsis_yaz", DEV(I.X, I.Y, D.A, 3, N.devir)), b: () => F("stk2_tahsis_yaz", COZ(I.X, D.A, 3)),
    sina: async (c, ra, rb) => [birKabul(ra, rb, "M2103") && await tahsis(c, I.X, D.A) === "2", `X ${await tahsis(c, I.X, D.A)}`] });
  // K7: stoklu depoya AYR ile yarış yapısal olarak yok — A1 fiziksel bakiyeli depoyu zaten pasife aldırmaz (M2033), tahsis ≤ fiziksel.
  // Gerçek yarış boş depoya ALG (siparişsiz kabul) ↔ pasife alma.
  await cift("A2-K7 depo pasife alma ↔ boş depoya ALG → biri kabul; pasif önce: kabul ret (pasif depo); kabul önce: pasif ret (fiziksel bakiye, A1 M2033)", {
    a: () => ["select stk2_depo_aktif($1, false)", [D.C]], b: () => F("stk2_kabul_yaz", KBL(null, D.C, [say(V.S40, 5)])),
    sina: async (c, ra, rb) => {
      const aktif = await deger(c, "select aktif from stk_depo where id = $1", [D.C]), d = await durum(c, V.S40, D.C);
      return [[ra, rb].filter((x) => x.ok).length === 1 && (ra.ok ? aktif === false && d === "yok" : kodu(ra) === "M2033" && aktif === true && d === "5/0/5"),
        `aktif ${aktif} C ${d} · ${kisa(ra.ok ? rb.ileti : ra.ileti, 90)}`];
    } });
  {
    const db = yeniDb(`k${++no}`, taban), c = await baglan(db);
    try {
      const kb = await cagir(c, "stk2_kabul_yaz", KBL(null, D.C, [{ varyant_id: V.S40, kaynak: "tartim", ambalaj: { birim_id: B.kl, adet: 10 },
        tartim: { brut_g: 54300 }, kabul: { girilen_miktar: 250 } }]));
      const p1 = await dene(c, "select stk2_depo_aktif($1, false)", [D.C]);
      await cagir(c, "stk2_kabul_onay", { istek: ist("ko"), satir_id: kb.s.satirlar[0].satir_id, karar: "red", gerekce: "iade" });
      const p2 = await dene(c, "select stk2_depo_aktif($1, false)", [D.C]);
      ok("A2-K7b fiziksel bakiyesi 0 ama bekleyen (tartım sapmalı) kabul satırı olan depo pasife alınamaz (M2141, nedeni adlı); satır reddedilince alınır",
        kb.ok && kodu(p1) === "M2141" && /bekleyen/.test(p1.ileti) && p2.ok, `${kodu(p1)} ${kisa(p1.ileti, 120)} · ${kodu(p2)}`);
    } finally { await c.end(); }
  }
  await cift("A2-K8 ALG geri alma ↔ ALG payından ÇÖZ → biri kabul; geri önce: ÇÖZ M2103; ÇÖZ önce: geri M2140", {
    hazir: async (c) => ({ alg: (await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.A, [say(V.S40, 70, "kk1")]))).s.alg_fis_id }),
    a: (x) => F("stk2_geri_al", { istek: ist("kg"), fis_id: x.alg }), b: () => F("stk2_tahsis_yaz", COZ(I.X, D.A, 60)),
    sina: async (c, ra, rb) => [[ra, rb].filter((x) => x.ok).length === 1 && (ra.ok ? kodu(rb) === "M2103" : kodu(ra) === "M2140"), `${await durum(c, V.S40, D.A)}`] });
  await cift("A2-K9 sapma onayı ↔ aynı satırın yeniden tartımı → biri kabul, diğeri M2122; tek ALG", {
    hazir: async (c) => ({ sid: (await cagir(c, "stk2_kabul_yaz", KBL(null, D.A, [{ varyant_id: V.S40, kaynak: "tartim", ambalaj: { birim_id: B.kl, adet: 10 },
      tartim: { brut_g: 54300 }, kabul: { girilen_miktar: 250 } }]))).s.satirlar[0].satir_id }),
    a: (x) => F("stk2_kabul_onay", { istek: ist("ko"), satir_id: x.sid, karar: "onay", gerekce: "sayıldı" }),
    b: (x) => F("stk2_kabul_tartim", { istek: ist("kt"), satir_id: x.sid, tartim: { brut_g: 54600 }, kabul: { girilen_miktar: 248 } }),
    sina: async (c, ra, rb, x) => [birKabul(ra, rb, "M2122") && (await deger(c, "select count(*) from stk2_fis where tur = 'ALG'")) === "1"
      && (await deger(c, "select durum from stk2_kabul_satir where id = $1", [x.sid])) === "kesin", ""] });
  await cift("A2-K10 eski yol ↔ yeni yol: D1'de eski üretim güncellemesi (not) ↔ aynı üretimin ihtiyacına AYR → ikisi de kabul, kilitlenme yok", {
    a: () => ["update uretim set not_metni = 'eşzamanlı' where id = 'ur-x'", []], b: () => F("stk2_tahsis_yaz", AYR(I.X, D.A, 5)),
    sina: async (c, ra, rb) => [ra.ok && rb.ok && await tahsis(c, I.X, D.A) === "5", ""] });
  // İstek tekrarı: yarışı kaybeden istek aynı kimlikle yeniden gelince (önceki işlem geri alındığı için) kural yeniden işletilir, çift yazma olmaz.
  {
    const db = yeniDb(`k${++no}`, taban), c = await baglan(db);
    try {
      const ya = AYR(I.X, D.A, 8), yb = AYR(I.Y, D.A, 8);
      const r = await ikili(db, ...F("stk2_tahsis_yaz", ya), ...F("stk2_tahsis_yaz", yb));
      const r2 = await cagir(c, "stk2_tahsis_yaz", yb), r3 = await cagir(c, "stk2_tahsis_yaz", ya);
      ok("A2-K istek tekrarı: kaybeden (M2101) aynı istekle yeniden → yine M2101 (yazılmamıştı); kazanan aynı istekle → önceki sonuç, ikinci tahsis yok",
        r.a.ok && kodu(r.b) === "M2101" && kodu(r2) === "M2101" && r3.ok && esit(r3.s, r.a.rows[0].stk2_tahsis_yaz) && await durum(c, V.S40, D.A) === "10/8/2",
        `${kodu(r.a)}/${kodu(r.b)} → ${kodu(r2)} ${kodu(r3)} ${await durum(c, V.S40, D.A)}`);
    } finally { await c.end(); }
  }
}

// ════════════════ İ — iletiler, ad değişikliği ════════════════
async function grupI() {
  yaz("\n── İ — ret iletileri kodlu ve adlı (kişi adı yok); ad değişikliği kimlikleri değiştirmez");
  const db = yeniDb("i", KURULU), c = await baglan(db);
  try {
    const { D, B, I, N, ihtiyac } = await fikstur(c);
    await c.query("select stk2_tartim_ayar_yaz($1, null, 200, 1)", [UE]);
    await fis(c, GIR(V.S40, D.A, 10));
    await kalem(c, "i1", { miktar: 4, kimlik: { varyant: V.S40, birim: B.kl } });
    await kalem(c, "i2", { miktar: 1 });
    await cagir(c, "stk2_yolda_yaz", YOL("i1", I.X, 60));
    const kb = await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.A, [say(V.S40, 70, "i1")]));
    const cz = await cagir(c, "stk2_tahsis_yaz", COZ(I.X, D.A, 5));
    const retler = {
      M2101: await cagir(c, "stk2_tahsis_yaz", AYR(I.Y, D.A, 50)),
      M2102: await cagir(c, "stk2_tahsis_yaz", AYR(await ihtiyac("uretim", "ur-y", V.S40, 2), D.A, 3)),
      M2103: await cagir(c, "stk2_tahsis_yaz", COZ(I.Y, D.A, 1)),
      M2104: await cagir(c, "stk2_tahsis_yaz", DEV(I.X, I.Y, D.A, 1)),
      M2111: await cagir(c, "stk2_yolda_yaz", YOL("i2", I.X, 1)),
      M2112: await cagir(c, "stk2_kalem_esle", ESLE("i1", V.S41, B.kl, 4, true)),
      M2115: await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.A, [say(V.S40, 31, "i1")])),
      M2116: await cagir(c, "stk2_yolda_yaz", YOL("i1", I.Y, 1, "coz")),
      M2119: await dene(c, "delete from siparis_kalemleri where id = 'i1'"),
      M2121: await cagir(c, "stk2_kabul_yaz", KBL(null, D.A, [{ varyant_id: V.T40, kaynak: "tartim", ambalaj: { birim_id: B.kl, adet: 1 }, tartim: { brut_g: 5000 }, kabul: { girilen_miktar: 25 } }])),
      M2140: await geri(c, kb.s.alg_fis_id),
      M2141: await dene(c, "select stk2_depo_aktif($1, false)", [D.A]),
      42501: await oturumla(c, KUL.per, "stk2_tahsis_yaz", DEV(I.X, I.Y, D.A, 1, N.devir)),
    };
    const depoA = await deger(c, "select ad from stk_depo where id = $1", [D.A]);
    // Her ret, konusu olan nesnenin ADINI taşır (kimlik ayrıca). M2104 (devir nedeni eksik) bir nesne değil, eksik alan bildirir: ad beklenmez.
    const adBek = { M2101: [depoA, "Ekran Bot / Siyah / 40"], M2102: ["Ekran Bot / Siyah / 40", "ur-y"], M2103: ["Ekran Bot / Siyah / 40"], M2104: [],
      M2111: ["AS-SNM-1 / Ekran Bot"], M2112: ["AS-SNM-1 / Ekran Bot", "Ekran Bot / Siyah / 41"], M2115: ["AS-SNM-1 / Ekran Bot"], M2116: ["AS-SNM-1 / Ekran Bot"],
      M2119: ["AS-SNM-1 / Ekran Bot"], M2121: ["«Ekran Bot»", "«Koli»"], M2140: [cz.s && cz.s.no], M2141: [depoA], 42501: ["devir"] };
    const yasakAd = [KUL.yon, KUL.per, KUL.ony, "m2yonetici", "m2personel", "m2onayci", "@", CARI, "inc-musteri"];
    const bad = [];
    for (const [k, r] of Object.entries(retler)) {
      const m = String(r.ileti || "");
      if (r.ok || kodu(r) !== k) bad.push(`${k}: beklenmedik ${kodu(r)}`);
      for (const x of adBek[k]) if (!m.includes(x)) bad.push(`${k}: «${x}» yok`);
      if (yasakAd.some((y) => m.includes(y))) bad.push(`${k}: kişi / cari izi`);
    }
    ok("A2-İ1 13 ret yolu: her biri beklenen kodla; iletide konu nesnenin adı (depo / varyant / ihtiyaç sahibi / sipariş no + ürün / engelleyen fiş no / izin adı) var; kişi adı, e-posta, cari kimliği yok",
      bad.length === 0, bad.join("; ") || Object.entries(retler).map(([k, r]) => `${k}: ${kisa(r.ileti, 70)}`).join(" | "));
    // İ2 — ad değişikliği
    const iz = () => psql(db, ["-At", "-c", "select md5(string_agg(x, '|' order by x)) from (select 't' || id || fis_id || ihtiyac_id || varyant_id || depo_id x from stk_tahsis union all select 'y' || id || alis_kalem_id || ihtiyac_id || varyant_id from stk_yolda_bag union all select 'k' || id || coalesce(alis_kalem_id, '') || varyant_id || urun_id from stk2_kabul_satir union all select 'e' || id || kalem_id || varyant_id from stk2_kalem_esleme) z"]).trim();
    const iz0 = iz();
    await c.query("select stk2_depo_guncelle($1, 'Ana Depo Yeni')", [D.A]);
    await c.query("update urunler set ad = 'Ekran Bot Yeni' where id = $1", [UE]);
    const iz1 = iz();
    const dv = await deger(c, "select string_agg(distinct depo_ad, ',') from stk2_tahsis_v where depo_id = $1", [D.A]);
    const kv = await deger(c, "select string_agg(distinct depo_ad, ',') from stk2_kabul_v where depo_id = $1", [D.A]);
    const r2 = await cagir(c, "stk2_tahsis_yaz", AYR(I.Y, D.A, 50));
    const r3 = await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.A, [say(V.S40, 31, "i1")]));
    ok("A2-İ2 depo ve ürün adı değişince tahsis / yolda / kabul / eşleme kayıtları aynı kimliklerle kalır (iz md5 aynı); görünümler ve ret iletileri yeni adı gösterir",
      iz0 === iz1 && dv === "Ana Depo Yeni" && kv === "Ana Depo Yeni" && r2.ileti.includes("Ana Depo Yeni") && r2.ileti.includes("Ekran Bot Yeni") && r3.ileti.includes("Ekran Bot Yeni"),
      `${iz0 === iz1 ? "iz aynı" : "İZ DEĞİŞTİ"} · ${dv} · ${kisa(r2.ileti, 110)} · ${kisa(r3.ileti, 110)}`);
  } finally { await c.end(); }
}

// ════════════════ V — satır satır beklenen değerler, dokunulmazlar ════════════════
async function grupV() {
  yaz("\n── V — her işlemin yazdığı satırlar elle yazılmış beklenen değerlerle; eski tabloların içeriği bütün akışta aynı");
  const db = yeniDb("v", KURULU), c = await baglan(db);
  try {
    const { D, B, I } = await fikstur(c);
    await c.query("select stk2_tartim_ayar_yaz($1, null, 200, 1)", [UE]);
    await c.query("select stk2_ambalaj_dara_yaz($1, $2, 500)", [UE, B.kl]);
    const g = await fis(c, GIR(V.S40, D.A, 20));
    await kalem(c, "v1", { miktar: 4, kimlik: { varyant: V.S40, birim: B.kl } });
    const deg0 = degismezlik(db, DOKUNULMAZ);
    const ad = { [D.A]: "A", [D.B]: "B", [D.C]: "C", [I.X]: "X", [I.Y]: "Y", [V.S40]: "S40", [B.cf]: "cf", [B.kl]: "kl" };
    const a = (x) => (x == null ? "-" : ad[x] || x);
    const n2 = (x) => String(Number(x));
    const fisOku = async (fid) => {
      const f = await tek(c, "select tur, kaynak_depo_id k, hedef_depo_id h, neden_id n from stk2_fis where id = $1", [fid]);
      const h = (await c.query("select varyant_id, depo_id, girilen_miktar g, girilen_birim_id b, miktar from stk2_hareket where fis_id = $1 order by miktar, satir_no", [fid])).rows
        .map((r) => `${a(r.varyant_id)}|${a(r.depo_id)}|${n2(r.g)} ${a(r.b)}|${n2(r.miktar)}`);
      const t = (await c.query("select ihtiyac_id, varyant_id, depo_id, girilen_miktar g, girilen_birim_id b, miktar from stk_tahsis where fis_id = $1 order by miktar, satir_no", [fid])).rows
        .map((r) => `${a(r.ihtiyac_id)}|${a(r.varyant_id)}|${a(r.depo_id)}|${n2(r.g)} ${a(r.b)}|${n2(r.miktar)}`);
      const y = (await c.query("select alis_kalem_id, ihtiyac_id, varyant_id, miktar from stk_yolda_bag where fis_id = $1 order by miktar, satir_no", [fid])).rows
        .map((r) => `${r.alis_kalem_id}|${a(r.ihtiyac_id)}|${a(r.varyant_id)}|${n2(r.miktar)}`);
      const kb = (await c.query(`select 'fiz ' || trim_scale(k.miktar) x from stk_kaynak_bag k join stk2_hareket h on h.id = k.cikis_hareket_id where h.fis_id = $1
        union all select 'tah ' || trim_scale(k.miktar) from stk2_tahsis_kaynak_bag k join stk_tahsis t on t.id = k.azaltan_id where t.fis_id = $1
        union all select 'yol ' || trim_scale(k.miktar) from stk2_yolda_kaynak_bag k join stk_yolda_bag y on y.id = k.azaltan_id where y.fis_id = $1 order by 1`, [fid])).rows.map((r) => r.x);
      return { fis: `${f.tur}|${a(f.k)}|${a(f.h)}|${a(f.n)}`, h, t, y, kb };
    };
    const bakiye = async () => ({
      fiz: (await c.query("select varyant_id, depo_id, miktar from stk_bakiye where donem_id = 'D1' and miktar <> 0 order by depo_id")).rows.map((r) => `${a(r.varyant_id)}|${a(r.depo_id)}|${n2(r.miktar)}`).sort(),
      tah: (await c.query("select ihtiyac_id, depo_id, miktar from stk2_tahsis_bakiye where miktar <> 0 order by ihtiyac_id, depo_id")).rows.map((r) => `${a(r.ihtiyac_id)}|${a(r.depo_id)}|${n2(r.miktar)}`).sort(),
      yol: (await c.query("select ihtiyac_id, alis_kalem_id, miktar from stk2_yolda_bakiye where miktar <> 0")).rows.map((r) => `${a(r.ihtiyac_id)}|${r.alis_kalem_id}|${n2(r.miktar)}`).sort(),
    });
    const sinaV = async (ad_, fid, bek, bekB) => {
      const o = await fisOku(fid), b = await bakiye();
      const gecti = esit(o, bek) && esit(b, bekB);
      ok(ad_, gecti, gecti ? "" : `GERÇEK ${JSON.stringify(o)} ${JSON.stringify(b)} · BEKLENEN ${JSON.stringify(bek)} ${JSON.stringify(bekB)}`);
    };
    const ayr = await cagir(c, "stk2_tahsis_yaz", AYR(I.X, D.A, 8));
    await sinaV("A2-V1 AYR X ← A 8: fiş başlığı AYR (depo / neden başlıkta yok); fiziksel satır yok; tahsis +8; bağ yok; bakiye A 20, X/A 8", ayr.s.fis_id,
      { fis: "AYR|-|-|-", h: [], t: ["X|S40|A|8 cf|8"], y: [], kb: [] }, { fiz: ["S40|A|20"], tah: ["X|A|8"], yol: [] });
    const trf = await cagir(c, "stk2_tahsis_transfer", ATRF(D.A, D.B, I.X, 5));
    await sinaV("A2-V1 ayrılmış TRF X A → B 5: fiş TRF A → B; fiziksel −5 A / +5 B; tahsis −5 A / +5 B; kaynak bağları fiziksel 5 + tahsis 5; bakiye A 15, B 5; X/A 3, X/B 5", trf.s.fis_id,
      { fis: "TRF|A|B|-", h: ["S40|A|5 cf|-5", "S40|B|5 cf|5"], t: ["X|S40|A|5 cf|-5", "X|S40|B|5 cf|5"], y: [], kb: ["fiz 5", "tah 5"] },
      { fiz: ["S40|A|15", "S40|B|5"], tah: ["X|A|3", "X|B|5"], yol: [] });
    const yol = await cagir(c, "stk2_yolda_yaz", YOL("v1", I.X, 60));
    await sinaV("A2-V1 YOL v1 → X 60: fiş YOL; yalnız yolda +60 (stok / tahsis yok)", yol.s.fis_id,
      { fis: "YOL|-|-|-", h: [], t: [], y: ["v1|X|S40|60"], kb: [] }, { fiz: ["S40|A|15", "S40|B|5"], tah: ["X|A|3", "X|B|5"], yol: ["X|v1|60"] });
    const kb = await cagir(c, "stk2_kabul_yaz", KBL("as-1", D.A, [{ alis_kalem_id: "v1", varyant_id: V.S40, kaynak: "sayim", kabul: { girilen_miktar: 70 }, sayilan: 70 }]));
    await sinaV("A2-V1 ALG v1 70 → A: fiş ALG hedef A; fiziksel +70; tahsis X/A +60; yolda −60 (bağ 60); bakiye A 85, X/A 63, yolda 0", kb.s.alg_fis_id,
      { fis: "ALG|-|A|-", h: ["S40|A|70 cf|70"], t: ["X|S40|A|60 cf|60"], y: ["v1|X|S40|-60"], kb: ["yol 60"] },
      { fiz: ["S40|A|85", "S40|B|5"], tah: ["X|A|63", "X|B|5"], yol: [] });
    const ks = await tek(c, `select s.satir_no, s.kaynak, trim_scale(s.onerilen)::text onerilen, trim_scale(s.sayilan)::text sayilan, trim_scale(s.kesin)::text kesin,
      trim_scale(s.kesin_girilen)::text kg, s.kesin_birim_id = $2 kb, trim_scale(s.kesin_katsayi)::text kk, s.durum, s.isaret, s.alg_hareket_id = (select id from stk2_hareket where fis_id = s.alg_fis_id) hb,
      s.esleme_id = (select id from stk2_kalem_esleme where kalem_id = 'v1' and gecerli) eb from stk2_kabul_satir s where s.kabul_id = $1`, [kb.s.kabul_id, B.cf]);
    const bekS = { satir_no: 1, kaynak: "sayim", onerilen: "70", sayilan: "70", kesin: "70", kg: "70", kb: true, kk: "1", durum: "kesin", isaret: [], hb: true, eb: true };
    ok("A2-V1 kabul satırı alanları (önerilen = sayılan = kesin 70 çift, katsayı 1, durum kesin, işaretsiz, ALG hareketine ve geçerli eşlemeye bağlı)", esit(ks, bekS), JSON.stringify(ks));
    // V2 — akışın geri kalanı: tartım, onay, geri alma, siparişsiz kabul.
    const t1 = await cagir(c, "stk2_kabul_yaz", KBL(null, D.B, [{ varyant_id: V.S40, kaynak: "tartim", ambalaj: { birim_id: B.kl, adet: 10 }, tartim: { brut_g: 54300 }, kabul: { girilen_miktar: 250 } }]));
    await cagir(c, "stk2_kabul_onay", { istek: ist("o"), satir_id: t1.s.satirlar[0].satir_id, karar: "onay", gerekce: "sayıldı" });
    await geri(c, kb.s.alg_fis_id);
    await geri(c, yol.s.fis_id);
    const fark = farklar(deg0, degismezlik(db, DOKUNULMAZ));
    ok("A2-V2 AYR → TRF → YOL → ALG → tartımlı kabul → onay → iki geri alma boyunca eski tabloların (sipariş, kalem, üretim, cari, kasa, eski stok …) içeriği aynı (md5)",
      fark.length === 0, fark.join(", "));
    const tz = await temizMi(c);
    ok("V-son denetim temiz", tz.temiz, tz.d);
  } finally { await c.end(); }
}

// ════════════════ ANA ════════════════
(async () => {
  const bas = Date.now();
  yaz(`A2 sınaması — şablon ${SABLON}, gruplar ${SECIM.join(",")}${process.env.M3_EK ? " · A3 (M3) de kurulu" : ""}`);
  if (process.env.M3_EK && SECIM.includes("S")) { yaz("✗ M3_EK ile Ş grubu seçilmez (M2 kurulum / geri alma ölçümü)"); process.exit(1); }
  try {
    hazirla();
    if (SECIM.includes("S")) await grupS();
    if (SECIM.includes("A")) await grupA();
    if (typeof grupY === "function" && SECIM.includes("Y")) await grupY();
    if (typeof grupT === "function" && SECIM.includes("T")) await grupT();
    if (typeof grupG === "function" && SECIM.includes("G")) await grupG();
    if (typeof grupR === "function" && SECIM.includes("R")) await grupR();
    if (typeof grupK === "function" && SECIM.includes("K")) await grupK();
    if (typeof grupI === "function" && SECIM.includes("I")) await grupI();
    if (typeof grupV === "function" && SECIM.includes("V")) await grupV();
  } catch (e) {
    kal++; kalanlar.push("BEKLENMEYEN HATA");
    yaz(`✗ BEKLENMEYEN HATA — ${e.stack || e}`);
  } finally {
    if (!process.env.A2_TUT) for (const db of olusan.reverse()) { try { dbSil(db); } catch (e) { yaz(`(silinemedi ${db}: ${kisa(e.message, 80)})`); } }
  }
  yaz(`\nSONUÇ: ${gec} ✓ / ${kal} ✗ / ${risk} ⚠ (${Math.round((Date.now() - bas) / 1000)} sn)`);
  if (kalanlar.length) yaz(`Kalanlar: ${kalanlar.join(", ")}`);
  process.exit(kal ? 1 : 0);
})();
