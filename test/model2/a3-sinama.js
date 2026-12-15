// A3 SINAMALARI (225 2. sürüm, K-A3-1..5) — YALNIZ YEREL PostgreSQL. Canlıya / deneme projesine bağlanmaz; şablondan (den210) türetilen
// ayrı veritabanları açılır, sonunda silinir. Gruplar: S (Ş), A (akış), B (K-A3-1 ayırma depo depo), F (K-A3-2 fazla verme),
// E (K-A3-3 eski / yeni yol ayrımı + A3-R), G (geri alma), I (İ: belirsiz sonuç / tekrar), Y (yetki), K (eşzamanlılık).
// Tek tek seçilir: node a3-sinama.js A,G
// Ortam: KOPRU_PG (pg modülü), PGHOST/PGUSER. Kişi adı yok: kullanıcılar uydurma e-postalar, ustalar "Sınama usta N" cari kayıtları.
const path = require("path");
const fs = require("fs");
const O = require("./ortak");
const { psql, psqlDene, dbAc, dbSil, semaOzet, tablolar, degismezlik, farklar, baglan, dene, deneTx, ikili } = O;
// A3-R: başlatma yükü artık adım / ihtiyaç taşımaz; BAS(...) eski biçimli tarifi tutar, çağrıdan önce recete-yardim reçeteyi ürüne yazıp
// doğrular ve yeni yükü (hesap_iz + (proses, varyant) ile ayırma) üretir.
const { basCoz } = require("./recete-yardim");

const KOK = path.join(__dirname, "../..");
const M1 = path.join(KOK, "stok-v2/model2/M1-temel.sql");
const M2 = path.join(KOK, "stok-v2/model2/M2-ayirma.sql");
const M3 = path.join(KOK, "stok-v2/model2/M3-uretim.sql");
const M3G = path.join(KOK, "stok-v2/model2/M3-uretim-geri-al.sql");
// A4 dilim 1: A3_M4=1 ile fikstür (D1 açıldıktan SONRA) M4-mali.sql'i de kurar — A3 regresyonunun M4 kuruluyken aynı kalıp kalmadığını
// görmek ve a4-sinama.js'in A3 fikstürünü kullanabilmesi için. (M4'ün D1 geçiş önkoşulu fikstürün açık eski üretimleri yüzünden D1'den
// ÖNCE kurulumda dönem açmayı durdururdu; S-3 sınamaları D1'de açık eski üretim ister.)
const M4 = process.env.M4_YOL || path.join(KOK, "stok-v2/model2/M4-mali.sql"); // M4_YOL: önce kanıtı (eski paket) için
const SABLON = process.env.M2_SABLON || "den210";
const ONEK = `a3s${process.pid}`;
const SECIM = (process.argv[2] || "S,A,B,F,E,G,T,U,R,Z,H,D,C,P,Q,L,W,X,N,V,J,I,Y,K").split(",");
const A2_IZ = "45454d8e00c4ac6aaea1ad75eb87d886";

let gec = 0, kal = 0, risk = 0;
const kalanlar = [];
const yaz = (s) => console.log(s);
function ok(kod, kosul, ayrinti = "") {
  if (kosul) gec++; else { kal++; kalanlar.push(kod.split(" ")[0]); }
  yaz(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + ayrinti : ""}`);
}
const RISK = (kod, ayrinti) => { risk++; yaz(`⚠ ${kod} — ${ayrinti}`); };
const kisa = (s, n = 220) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const kodu = (r) => (r.ok ? "KABUL" : r.kod);
const olusan = [];
const yeniDb = (ad, kaynak) => { const db = `${ONEK}_${ad}`; dbAc(db, kaynak); olusan.push(db); return db; };
const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ───── sabitler (den210) ─────
const V = { S40: "vry-ekr-Siyah-40", S41: "vry-ekr-Siyah-41", I40: "vry-inc-40" };
const UE = "ekr-bot", UI = "inc-bot";
const PR = { kesim: "prs-a3-kesim", dikim: "prs-a3-dikim" };
const PER = { u1: "per-a3-1", u2: "per-a3-2", pasif: "per-a3-p", tedarikci: "per-a3-t",
  // A3 11. tur (usta rolü): fason = ek.altTip "Fasoncu" (temel tip Personel ya da Tedarikçi); Her İkisi / Müşteri / Tedarikçi tek başına iş almaz.
  fasonP: "per-a3-fp", fasonT: "per-a3-ft", fasonPasif: "per-a3-fpp", ikisi: "per-a3-hi", musteri: "per-a3-m", etiketP: "per-a3-ep" };
const KUL = {
  yon: "m3yonetici@atolye.local",
  urt: "m3uretim@atolye.local", // uretim: uretim_baslat + malzeme_ver + teslim_al; stok: ayirma + silme + devir
  ver: "m3veren@atolye.local", // uretim: malzeme_ver (ustaya teslim yetkisi) — stok yetkisi YOK
  gor: "m3gorur@atolye.local", // stok: goruntuleme — üretim yetkisi yok
  tes: "m3teslim@atolye.local", // uretim: YALNIZ teslim_al ("Üretim teslim al") — başka hiçbir modülde kaydetme / düzenleme / silme yok
  kap: "m3kapat@atolye.local", // uretim: YALNIZ eksikle_kapat ("Üretimi eksikle kapat") — başka hiçbir modülde yazma yok
  kgs: "m3kapatgeri@atolye.local", // uretim: eksikle_kapat + stok: silme (kapanışın geri alınması: geri almanın genel stok.silme şartı + ayrı yetki)
  htf: "m3telafi@atolye.local", // uretim: YALNIZ hurda_telafi ("Hurda telafisi aç") — başka hiçbir yazma yok
  car: "m3cari@atolye.local", // cari: YALNIZ duzenleme (A3 12. tur: fason rol kaydı cari düzenleme yetkisiyle) — üretim / stok yetkisi yok
  stk: "m3stok@atolye.local", // stok: goruntuleme + duzenleme — tanımlar yetkisi YOK (A3 13. tur: hurda durumu yönetemez)
};

let istekNo = 0;
const ist = (on = "i") => `${on}-${process.pid}-${++istekNo}`;
const cagir = async (c, fn, yuk) => { if (yuk && yuk.__bas) yuk = await basCoz(c, yuk); if (fn === "stk2_teslim_al") yuk = await tukEkle(c, yuk); yuk = await yukCoz(c, fn, yuk); const r = await dene(c, `select ${fn}($1::jsonb) r`, [JSON.stringify(yuk)]); if (r.ok) r.s = r.rows[0].r; return r; };
const cagirTx = async (c, fn, yuk) => { if (fn === "stk2_teslim_al") yuk = await tukEkle(c, yuk); yuk = await yukCoz(c, fn, yuk); const r = await deneTx(c, `select ${fn}($1::jsonb) r`, [JSON.stringify(yuk)]); if (r.ok) r.s = r.rows[0].r; return r; };
const tek = async (c, sql, p) => (await c.query(sql, p)).rows[0];
// A3 12. tur yük tamamlayıcısı (yalnız ESKİ sınamaların kısa çağrıları için; yeni kuralları sınayan çağrılar alanları açıkça yazar):
//   * stk2_uretim_telafi: baslangic_adim_id verilmediyse hurdanın kendi adımı (telafi hurda adımında başlar — önceki davranış);
//   * stk2_is_iptal: kalan_adet verilmediyse işin GÜNCEL kalanı (ekranın gördüğü), gerekce verilmediyse açıklama ya da sabit metin.
const yukCoz = async (c, fn, y) => {
  if (!y || typeof y !== "object") return y;
  if (fn === "stk2_uretim_telafi" && !("baslangic_adim_id" in y)) {
    const a = (await c.query("select adim_id from stk2_uretim_hurda where islem_id = $1", [y.hurda_islem_id])).rows[0];
    return { ...y, baslangic_adim_id: a ? a.adim_id : "adim-yok" };
  }
  if (fn === "stk2_is_iptal") {
    const z = { ...y };
    if (!("kalan_adet" in z)) {
      const a = (await c.query("select (adet - teslim_adet - iptal_adet - hurda_adet)::float8 k from stk2_atama where id = $1", [z.atama_id])).rows[0];
      z.kalan_adet = a ? Number(a.k) : 0;
    }
    if (!("gerekce" in z)) z.gerekce = z.aciklama || "sınama: kalan yapılmayacak";
    return z;
  }
  return y;
};
const deger = async (c, sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const subOf = (eposta) => `00000000-0000-4000-8000-${require("crypto").createHash("md5").update(eposta || "-").digest("hex").slice(0, 12)}`;
async function oturumla(c, eposta, fn, yuk, { kesinlestir = true, surumBasligi = true } = {}) {
  if (yuk && yuk.__bas) yuk = await basCoz(c, yuk);
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
  if (surumBasligi) await c.query("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-atolye-surum": "1.744.900" })]);
  await c.query("set local role authenticated");
  const r = await cagirTx(c, fn, yuk);
  await c.query(r.ok && kesinlestir ? "commit" : "rollback");
  return r;
}
async function rolle(c, eposta, sql, p = []) {
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
  await c.query("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-atolye-surum": "1.744.900" })]);
  await c.query("set local role authenticated");
  const r = await deneTx(c, sql, p);
  await c.query("rollback");
  return r;
}

// Yük yapıcılar
const BAS = (uretim, { adimlar, ihtiyaclar, ayirma, ...ek } = {}) => ({ __bas: true, istek: ist("bas"), uretim_id: uretim,
  adimlar: adimlar || [{ sira: 1, proses_id: PR.kesim }, { sira: 2, proses_id: PR.dikim }],
  ihtiyaclar: ihtiyaclar || [{ adim_sira: 1, varyant_id: V.S40, girilen_miktar: 40 }, { adim_sira: 2, varyant_id: V.I40, girilen_miktar: 30 }],
  ...(ayirma ? { ayirma } : {}), ...ek });
const VER = (adim, personel, adet, satirlar, ek = {}) => ({ istek: ist("ver"), adim_id: adim, personel_id: personel, adet, ...(satirlar ? { satirlar } : {}), ...ek });
const VER_EK = (atama, satirlar, ek = {}) => ({ istek: ist("vek"), atama_id: atama, satirlar, ...ek });
// A3 15. tur: fire satırı kimlikli neden (Tanımlar'da FIRE türlü) ister (M2280). Fikstürün fire satırları sınadıkları konu neden olmadığı
// için ortak «Kesim firesi» nedenini alır — yalnız satırda neden_id ANAHTARI hiç yoksa. J grubu nedensizi `neden_id: undefined` ile sınar
// (anahtar var, JSON'a yazılmaz → sunucu nedensiz görür).
const fireN = (satirlar) => Array.isArray(satirlar) ? satirlar.map((s) => (s && s.tur === "fire" && !("neden_id" in s) && FX && FX.N.ff) ? { ...s, neden_id: FX.N.ff } : s) : satirlar;
const TES = (atama, adet, satirlar, ek = {}) => ({ istek: ist("tes"), atama_id: atama, adet, ...(satirlar ? { satirlar: fireN(satirlar) } : {}), ...ek });
const IAD = (atama, satirlar) => ({ istek: ist("iad"), atama_id: atama, satirlar });
// A3-R2 ek malzeme: ayrılan varsa ondan (gerekçesiz), yoksa fazla serbest stoktan gerekçeyle (M2210 kuralı).
async function ekMalzeme(c, at, ih, m, depo = FX.D.A) {
  const sat = [{ ihtiyac_id: ih, depo_id: depo, girilen_miktar: m }];
  let r = await F_.ver(c, VER_EK(at, sat));
  if (kodu(r) === "M2210") r = await F_.ver(c, VER_EK(at, sat, { gerekce: "sınama: ek malzeme" }));
  return r;
}
// A3-R (8. tur): malzemeli adımda tüketimsiz teslim yok (M2278). Bu dosyanın fikstürleri teslimi çoğunlukla satırsız yazar (sınadıkları konu
// tüketim değil: tamir, hurda, kapanış, yetki…). Satırsız teslime sabit reçetenin beklediği tüketim (stk2_teslim_tuketim) eklenir; satır
// veren teslim OLDUĞU GİBİ gider (tüketim / fire / iade kurallarını sınayanlar kendi satırlarını yazar). Malzemesiz adımda (beklenen 0)
// satır eklenmez — tüketimsiz teslim orada geçerli. Tamir işine de eklenmez (denetim dışı).
async function tukEkle(c, y) {
  const isl = Number(y && y.adet || 0) + Number(y && y.hurda_adet || 0);
  if (!y || y.satirlar || !y.atama_id || !(isl > 0)) return y;
  // Tamir işi tüketim denetiminin dışında (M3: yalnız a.tur = 'normal') — ona satır eklenmez.
  const r = await c.query("select case when a.tur = 'normal' then public.stk2_teslim_tuketim($1, $2, $3::jsonb) end j from public.stk2_atama a where a.id = $1",
    [y.atama_id, isl, y.bedenler ? JSON.stringify(y.bedenler) : null]);
  if (!r.rows.length) return y;
  const sat = ((r && r.rows[0].j && r.rows[0].j.satirlar) || []).filter((x) => Number(x.beklenen) > 0)
    .map((x) => ({ ihtiyac_id: x.ihtiyac_id, tur: "tuketim", girilen_miktar: Number(x.beklenen) }));
  return sat.length ? { ...y, satirlar: sat } : y;
}
// Fikstür işine n adetlik sabit reçete tüketimi kadar malzeme ver (İşi Ver satırsız verildiğinde ustada malzeme yoktur; malzemeli adımın
// teslimi artık tüketim ister). Sınadığı konu malzeme olmayan gruplar (tamir, yetki) bunu işi verdikten hemen sonra, anlık görüntüden önce çağırır.
async function malzemeVer(c, at, n) {
  const j = (await c.query("select public.stk2_teslim_tuketim($1, $2, null) j", [at, n])).rows[0].j;
  for (const x of (j && j.satirlar) || []) {
    if (!(Number(x.beklenen) > 0)) continue;
    let r = await ekMalzeme(c, at, x.ihtiyac_id, Number(x.beklenen));
    if (kodu(r) === "M2211") r = await ekMalzeme(c, at, x.ihtiyac_id, Number(x.beklenen), FX.D.B); // A'da serbest kalmadıysa B'den
    if (!r.ok) throw new Error(`fikstür malzemesi verilemedi (${at}): ${r.kod} ${r.ileti}`);
  }
}
const AKT = (k, h, satirlar) => ({ istek: ist("akt"), kaynak_atama_id: k, hedef_atama_id: h, satirlar });
const KAP = (duzey, id, ek = {}) => ({ istek: ist("kap"), duzey, id, ...ek, ...(ek.satirlar ? { satirlar: fireN(ek.satirlar) } : {}) });
const GERI = (islem) => ({ istek: ist("ugr"), islem_id: islem });
const GIR = (varyant, depo, m) => ({ istek: ist("gir"), tur: "GIR", satirlar: [{ varyant_id: varyant, depo_id: depo, girilen_miktar: m }] });
const CIK = (varyant, depo, m, neden) => ({ istek: ist("cik"), tur: "CIK", neden_id: neden, satirlar: [{ varyant_id: varyant, depo_id: depo, girilen_miktar: m }] });
const TRF = (k, h, varyant, m) => ({ istek: ist("trf"), tur: "TRF", kaynak_depo_id: k, hedef_depo_id: h, satirlar: [{ varyant_id: varyant, girilen_miktar: m }] });
const AYR = (ih, depo, m) => ({ istek: ist("ayr"), tur: "AYR", satirlar: [{ ihtiyac_id: ih, depo_id: depo, girilen_miktar: m }] });
const COZ = (ih, depo, m) => ({ istek: ist("coz"), tur: "COZ", satirlar: [{ ihtiyac_id: ih, depo_id: depo, girilen_miktar: m }] });
const DEV = (ih, hedef, depo, m, neden) => ({ istek: ist("dev"), tur: "DEV", neden_id: neden, satirlar: [{ ihtiyac_id: ih, hedef_ihtiyac_id: hedef, depo_id: depo, girilen_miktar: m }] });
const fis = (c, yuk) => cagir(c, "stk2_fis_yaz", yuk);
const tah = (c, yuk) => cagir(c, "stk2_tahsis_yaz", yuk);
const F_ = {
  bas: (c, y) => cagir(c, "stk2_uretim_baslat", y), ver: (c, y) => cagir(c, "stk2_is_ver", y), tes: (c, y) => cagir(c, "stk2_teslim_al", y),
  iad: (c, y) => cagir(c, "stk2_iade_al", y), akt: (c, y) => cagir(c, "stk2_aktar", y), kap: (c, y) => cagir(c, "stk2_malzeme_kapat", y),
  geri: (c, y) => cagir(c, "stk2_uretim_geri_al", y), ipt: (c, y) => cagir(c, "stk2_is_iptal", y),
  ek: (c, y) => cagir(c, "stk2_uretim_eksikle_kapat", y),
};
const EK = (uretim, saglam, hurda, eksik, ek = {}) => ({ istek: ist("eks"), uretim_id: uretim, gerekce: "kumaş bitti, kalan yapılmayacak",
  saglam_adet: saglam, hurda_adet: hurda, eksik_adet: eksik, ...ek });
// A3 11. tur: serbest metin akıbet yerine durum TANIMI kimliği + (durum gerektiriyorsa) konum = depo kimliği; ilk hareket Teslim Al'da yazılır.
// A3 12. tur: hurda beden + MAMUL VARYANTI dağılımı (fikstür emri bedensiz: tek beden olcu null; varyant kimlikle S40).
const HURDA = (n, ek = {}) => ({ hurda_adet: n, hurda_gerekce: "dikiş kayması", hurda_durum_id: FX.HD.ayr, hurda_konum_depo_id: FX.D.C,
  hurda_aciklama: "atölyede bekliyor", ...(n > 0 ? { hurda_bedenler: [{ olcu_id: null, varyant_id: V.S40, adet: n }] } : {}), ...ek });
const TLF = (hurda, adet, ek = {}) => ({ istek: ist("tlf"), hurda_islem_id: hurda, adet, gerekce: "hurdanın yerine yeniden yapılacak", ...ek });
const AKB = (hurda, onceki, durum, konum, ek = {}) => ({ istek: ist("akb"), hurda_islem_id: hurda, onceki_hareket_id: onceki, durum_id: durum,
  ...(konum ? { konum_depo_id: konum } : {}), ...ek });
const HDK = (ek) => ({ istek: ist("hdk"), ...ek });

async function kullanicilar(c) {
  const k = [
    { id: "m3-y", kullaniciAdi: "m3yonetici", eposta: KUL.yon, rol: "Yönetici" },
    { id: "m3-u", kullaniciAdi: "m3uretim", eposta: KUL.urt, rol: "Personel",
      yetkiler: { uretim: { uretim_baslat: true, malzeme_ver: true, teslim_al: true }, stok: { ayirma: true, silme: true, devir: true } } },
    { id: "m3-v", kullaniciAdi: "m3veren", eposta: KUL.ver, rol: "Personel", yetkiler: { uretim: { malzeme_ver: true } } },
    { id: "m3-g", kullaniciAdi: "m3gorur", eposta: KUL.gor, rol: "Personel", yetkiler: { stok: { goruntuleme: true } } },
    { id: "m3-t", kullaniciAdi: "m3teslim", eposta: KUL.tes, rol: "Personel", yetkiler: { uretim: { teslim_al: true } } },
    { id: "m3-k", kullaniciAdi: "m3kapat", eposta: KUL.kap, rol: "Personel", yetkiler: { uretim: { eksikle_kapat: true } } },
    { id: "m3-kg", kullaniciAdi: "m3kapatgeri", eposta: KUL.kgs, rol: "Personel", yetkiler: { uretim: { eksikle_kapat: true }, stok: { silme: true } } },
    { id: "m3-h", kullaniciAdi: "m3telafi", eposta: KUL.htf, rol: "Personel", yetkiler: { uretim: { hurda_telafi: true } } },
    { id: "m3-c", kullaniciAdi: "m3cari", eposta: KUL.car, rol: "Personel", yetkiler: { cari: { duzenleme: true } } },
    { id: "m3-s", kullaniciAdi: "m3stok", eposta: KUL.stk, rol: "Personel", yetkiler: { stok: { goruntuleme: true, duzenleme: true } } },
  ];
  await c.query(`update tanimlar set veri = jsonb_set(jsonb_set(jsonb_set(coalesce(veri, '{}'::jsonb), '{kullanicilar}', $1::jsonb), '{girisAktifMi}', 'true'),
    '{prosesler}', $2::jsonb) where id = 'tekil'`,
  [JSON.stringify(k), JSON.stringify([{ id: PR.kesim, ad: "Sınama kesim", sira: 1 }, { id: PR.dikim, ad: "Sınama dikim", sira: 2 }])]);
}

// ───── fikstür: D0'da eski (sürüm 1) üretimler; D1; depolar; ürün ayarları; ustalar; D1'de yeni üretimler; stok ─────
async function fikstur(c) {
  // D0 — eski yolun üretimleri (biri eski rezervasyon bağlı, biri eski atamalı).
  await c.query(`insert into uretim (id, siparis_no, urun_id) values ('ur-eski', 'SNM-E1', '${UE}'), ('ur-eski-rez', 'SNM-E2', '${UE}')`);
  await c.query("insert into siparisler (id, tip, siparis_no, cari_id, durum) values ('ss-a3', 'Satış', 'SS-A3-1', 'inc-musteri', 'Onaylandı') on conflict (id) do nothing");
  await c.query("update uretim set rezervasyon_siparis_id = 'ss-a3' where id = 'ur-eski-rez'");
  await c.query("insert into uretim_atamalari (id, uretim_id, proses, miktar) values ('ua-eski-1', 'ur-eski', 'Sınama kesim', 5)");
  await c.query("select pg_sleep(0.01)");
  await c.query("select stk2_donem_ac('D1')");
  await c.query("select pg_sleep(0.01)");
  const D = {}, B = {}, N = {};
  for (const [k, ad] of [["A", "Depo A"], ["B", "Depo B"], ["C", "Depo C"]]) D[k] = await deger(c, "select stk2_depo_ekle($1)", [ad]);
  for (const [k, ad, ks] of [["cf", "Çift", "cf"], ["kl", "Koli", "kl"], ["m", "Metre", "mt"]]) B[k] = await deger(c, "select stk2_birim_ekle($1, $2)", [ad, ks]);
  await c.query("select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UE, B.cf, D.A]);
  await c.query("select stk2_urun_birim_tanimla($1, $2, 25, '{giris,cikis,transfer,alis,uretim,satis}')", [UE, B.kl]);
  await c.query("select stk2_urun_stok_ayar($1, $2, $3, 2, null)", [UI, B.m, D.A]);
  N.fire = await deger(c, "select stk2_neden_ekle('Fire', '{CIK}')");
  N.devir = await deger(c, "select stk2_neden_ekle('Öncelik değişti', '{DEV}')");
  N.ff = await deger(c, "select stk2_neden_ekle('Kesim firesi', '{FIRE}')"); // A3 15. tur: fire satırının kimlikli nedeni
  await c.query(`insert into cariler (id, unvan, tip) values ('${PER.u1}', 'Sınama usta 1', 'Personel'), ('${PER.u2}', 'Sınama usta 2', 'Personel'),
    ('${PER.pasif}', 'Sınama usta P', 'Personel'), ('${PER.tedarikci}', 'Sınama tedarikçi', 'Tedarikçi')`);
  await c.query(`update cariler set pasif = true where id = '${PER.pasif}'`);
  // Usta rolü fikstürü (A3 11. tur): iki fason (Personel- ve Tedarikçi-temelli), pasif fason, Her İkisi, Müşteri, başka etiketli Personel.
  await c.query(`insert into cariler (id, unvan, tip, ek) values
    ('${PER.fasonP}', 'Sınama fason P', 'Personel', '{"altTip": "Fasoncu"}'), ('${PER.fasonT}', 'Sınama fason T', 'Tedarikçi', '{"altTip": "Fasoncu"}'),
    ('${PER.fasonPasif}', 'Sınama fason pasif', 'Tedarikçi', '{"altTip": "Fasoncu"}'), ('${PER.ikisi}', 'Sınama her ikisi', 'Her İkisi', null),
    ('${PER.musteri}', 'Sınama müşteri', 'Müşteri', null), ('${PER.etiketP}', 'Sınama etiketli personel', 'Personel', '{"altTip": "Ustabaşı"}')`);
  await c.query(`update cariler set pasif = true where id = '${PER.fasonPasif}'`);
  // D1 — yeni üretimler (yeni modelde başlatılabilir).
  await c.query(`insert into uretim (id, siparis_no, urun_id) values ('ur-1', 'SNM-1', '${UE}'), ('ur-2', 'SNM-2', '${UE}'), ('ur-3', 'SNM-3', '${UE}'),
    ('ur-4', 'SNM-4', '${UE}'), ('ur-yeni-ata', 'SNM-6', '${UE}'), ('ur-kesimde', 'SNM-7', '${UE}')`);
  // Üretim adedi (hedef): iş adedi sınırı (M2217) ve tamamlanma bu adede göre hesaplanır.
  await c.query("update uretim set adet = 20 where id in ('ur-1', 'ur-2', 'ur-3', 'ur-4', 'ur-yeni-ata', 'ur-kesimde')");
  await c.query("insert into uretim_atamalari (id, uretim_id, proses, miktar) values ('ua-yeni-1', 'ur-yeni-ata', 'Sınama kesim', 5)");
  await c.query("update uretim set asama = 'Kesimde' where id = 'ur-kesimde'");
  await kullanicilar(c);
  await fis(c, GIR(V.S40, D.A, 100));
  await fis(c, GIR(V.S40, D.B, 50));
  await fis(c, GIR(V.I40, D.A, 200));
  // Hurda durum tanımları (A3 11. tur): öntanımlı durum YOK; fikstür iki etkin + bir pasif durum açar (Tanımlar yolu, yönetici bağlantısı).
  const HD = {};
  HD.ayr = (await cagir(c, "stk2_hurda_durum_kaydet", HDK({ ad: "Ayrıldı, depoda bekliyor", konum_gerekli: true, sira: 1 }))).s.id;
  HD.imha = (await cagir(c, "stk2_hurda_durum_kaydet", HDK({ ad: "İmha edildi", konum_gerekli: false, sira: 2 }))).s.id;
  HD.pasif = (await cagir(c, "stk2_hurda_durum_kaydet", HDK({ ad: "Eski durum", konum_gerekli: false, aktif: false, sira: 9 }))).s.id;
  if (!HD.ayr || !HD.imha || !HD.pasif) throw new Error("fikstür: hurda durum tanımı açılamadı");
  // A3 12. tur: fason rolü KİMLİKLE — «Fasoncu» etiketli üç fikstür carisi kontrollü ilk eşlemeyle fason kaydına alınır (etiket bundan
  // sonra karar vermez). Eşlenmemiş etiketli cari iş alamaz (Q grubu).
  const fe = await cagir(c, "stk2_usta_fason_ilk_esleme", { istek: ist("fe"), cari_ids: [PER.fasonP, PER.fasonT, PER.fasonPasif] });
  if (!fe.ok) throw new Error("fikstür: fason ilk eşleme: " + fe.ileti);
  return { D, B, N, HD };
}

const ih = async (c, ihtiyac) => {
  const r = await tek(c, `select trim_scale(ihtiyac)::text i, trim_scale(ayrilan)::text a, trim_scale(tahsisten_verilen)::text t, trim_scale(fazla_verilen)::text f,
    trim_scale(ustada)::text u, trim_scale(tuketilen)::text k, trim_scale(fire)::text r, trim_scale(iade_edilen)::text d, trim_scale(eksik)::text e
    from stk2_uretim_ihtiyac_v where ihtiyac_id = $1`, [ihtiyac]);
  return r ? `ih ${r.i} ay ${r.a} tv ${r.t} fz ${r.f} us ${r.u} tk ${r.k} fr ${r.r} id ${r.d} ek ${r.e}` : "yok";
};
const depo = async (c, varyant, d) => {
  const r = await tek(c, "select trim_scale(depoda)::text d, trim_scale(ayrilan)::text a, trim_scale(serbest)::text s from stk2_ayirma_oneri_v where varyant_id = $1 and depo_id = $2", [varyant, d]);
  return r ? `${r.d}/${r.a}/${r.s}` : "yok";
};
const usta = async (c, atama) => (await deger(c, "select coalesce(trim_scale(sum(miktar))::text, '0') from stk2_usta_bakiye where atama_id = $1", [atama]));
const ihler = async (c, uretim) => (await c.query("select i.id from stk2_ihtiyac i join stk2_uretim_adim d on d.id = i.adim_id where i.sahip_id = $1 order by d.sira, i.varyant_id", [uretim])).rows.map((x) => x.id);
const adimlar = async (c, uretim) => (await c.query("select id from stk2_uretim_adim where uretim_id = $1 order by sira", [uretim])).rows.map((x) => x.id);
const denetim = async (c) => (await c.query(`select 'A1:' || kod k, sayi from stk2_denetim_v where sayi <> 0 union all select 'A2:' || kod, sayi from stk2_a2_denetim_v
  where sayi <> 0 union all select 'A3:' || kod, sayi from stk2_a3_denetim_v where sayi <> 0 order by 1`)).rows;
const temizMi = async (c) => { const d = await denetim(c); return { temiz: d.length === 0, d: JSON.stringify(d) }; };
const adliMi = (r, ...adlar) => !r.ok && adlar.every((a) => String(r.ileti).includes(a));
const izA = (db) => psql(db, ["-At", "-c", "select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text)) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%'"]).trim();
const eskiIz = (db) => psql(db, ["-At", "-c", `select md5(coalesce(string_agg(x::text, chr(10) order by x::text), '')) from (
  select u::text x from uretim u where id in ('ur-eski', 'ur-eski-rez', 'ur-yeni-rez', 'ur-yeni-ata', 'ur-kesimde')
  union all select a::text from uretim_atamalari a where uretim_id in ('ur-eski', 'ur-eski-rez', 'ur-yeni-rez', 'ur-yeni-ata', 'ur-kesimde')) q`]).trim();

// ════════════════ taban / kurulu ════════════════
let TABAN, A2DB, KURULU, FIKS, FX;
async function hazirla(secenek = {}) {
  TABAN = yeniDb("taban", SABLON);
  const m1 = yeniDb("m1", TABAN);
  psql(m1, ["-f", M1]);
  A2DB = yeniDb("a2", m1);
  psql(A2DB, ["-f", M2]);
  KURULU = yeniDb("kurulu", A2DB);
  psql(KURULU, ["-f", M3]);
  FIKS = yeniDb("fiks", KURULU);
  const c = await baglan(FIKS);
  try { FX = await fikstur(c); } finally { await c.end(); }
  if (process.env.A3_M4) psql(FIKS, ["-f", M4]);
  // A4 dilim 4 regresyonu: A3_M44=1 (A3_M4 ile birlikte) M4-2 + M4-3 + M4-4'ü de kurar — A3 davranışı düzeltme paketi kuruluyken aynı mı.
  if (process.env.A3_M4 && process.env.A3_M44) for (const f of ["M4-2-hakedis-taslak.sql", "M4-3-hakedis-onay.sql", "M4-4-hakedis-duzeltme.sql"])
    psql(FIKS, ["-f", path.join(KOK, "stok-v2/model2", f)]);
  // A4 dilim 5 regresyonu: A3_M45=1 (A3_M44 ile birlikte) M4-5'i (S-3 bağ defteri + stk2_hareket geri alma tetikleyicisi) de kurar.
  if (process.env.A3_M4 && process.env.A3_M44 && process.env.A3_M45) psql(FIKS, ["-f", path.join(KOK, "stok-v2/model2/M4-5-s3-butunluk.sql")]);
  // Pasif varyant kuralı regresyonu: A3_M45B=1 (A3_M45 ile) M4-5b'yi de kurar — etkin varyantta A3 davranışı tetikleyicilerle aynı mı.
  if (process.env.A3_M4 && process.env.A3_M44 && process.env.A3_M45 && process.env.A3_M45B) psql(FIKS, ["-f", path.join(KOK, "stok-v2/model2/M4-5b-pasif-varyant.sql")]);
  // 7-0b-1 paketli regresyon (ortak.js m7Kur): M7_EK=1 ise M7-0b1 EN SON kurulur, M7_BAYRAK=1 ise bayrak açılır.
  // a4* sınamaları hazirla()'dan SONRA kendi paketlerini kurar: onlar m7Kur'u kendileri, en sonda çağırır (secenek.m7Ertele).
  if (!secenek.m7Ertele) { const n = O.m7Kur(FIKS); if (n) yaz(`#${n}`); }
}
async function kopya(ad) { const db = yeniDb(ad, FIKS); return { db, c: await baglan(db) }; }

// ════════════════ Ş — şema, kurulum, geri alma, erişim ════════════════
async function grupS() {
  yaz("\n── Ş — şema, kurulum önkoşulu, geri alma, istek defteri erişimi");
  const t1 = psqlDene(yeniDb("s1", TABAN), ["-f", M3]);
  ok("A3-Ş1a A2 kurulu değilken M3 kurulmaz (hiçbir şey değişmez)", !t1.ok && /A2 \(M2-ayirma.sql\) kurulu değil/.test(t1.hata), kisa(t1.hata, 120));
  const t2 = psqlDene(yeniDb("s2", KURULU), ["-f", M3]);
  ok("A3-Ş1b ikinci kurulum reddedilir (A3 nesnesi zaten var)", !t2.ok && /zaten var/.test(t2.hata), kisa(t2.hata, 120));
  const s3 = yeniDb("s3", A2DB);
  psql(s3, ["-c", "create or replace function public.stk2_a2_ihtiyac_ad(p_id text) returns text language sql as $$ select p_id $$"]);
  const sh3 = semaOzet(s3).ozet;
  const t3 = psqlDene(s3, ["-f", M3]);
  ok("A3-Ş1c A1 + A2 işlevleri değişmişse (parmak izi) kurulmaz, şema aynı kalır", !t3.ok && /parmak izi/.test(t3.hata) && semaOzet(s3).ozet === sh3, kisa(t3.hata, 120));
  ok("A3-Ş1d kurulumdan sonra A1 + A2 + A3 denetimi temiz (boş kopya)", (await (async () => {
    const c = await baglan(KURULU); try { return (await temizMi(c)).temiz; } finally { await c.end(); } })()));
  // Ş2a: boş kurulumda geri al → A2 hâli birebir.
  const s0 = semaOzet(A2DB);
  const bos = yeniDb("s4", KURULU);
  const g = psqlDene(bos, ["-f", M3G]);
  ok("A3-Ş2a boş kopyada geri al: şema dökümü A3 öncesiyle (A2 kurulu) birebir aynı (sahiplik / yetki dahil)", g.ok && semaOzet(bos).ozet === s0.ozet,
    `${g.ok ? "" : kisa(g.hata)} ${s0.ozet.slice(0, 12)} / ${semaOzet(bos).ozet.slice(0, 12)}`);
  ok("A3-Ş2b geri alma sonrası A1 + A2 işlev parmak izi M2 kurulumundakiyle aynı", izA(bos) === A2_IZ, izA(bos));
  const kapali = (db) => psql(db, ["-At", "-c", `select has_table_privilege('authenticated', 'public.stk2_istek', 'select')::text || '|' ||
    has_table_privilege('anon', 'public.stk2_istek', 'select')::text || '|' || (select count(*) from pg_policies where tablename = 'stk2_istek')`]).trim();
  ok("A3-Ş2c istek defteri (stk2_istek) M3 kuruluyken ve geri alındıktan sonra uygulama rollerine kapalı (hak yok, ilke yok)",
    kapali(KURULU) === "false|false|0" && kapali(bos) === "false|false|0", `${kapali(KURULU)} / ${kapali(bos)}`);
  const t5 = psqlDene(bos, ["-f", M3]);
  ok("A3-Ş2d geri alınmış kopyaya yeniden kurulum yapılabilir", t5.ok, kisa(t5.hata, 120));
  // Ş3: veri varken geri al durur, hiçbir şey değişmez.
  const { db, c } = await kopya("s5");
  try {
    const r = await F_.bas(c, BAS("ur-1"));
    const sh = semaOzet(db).ozet;
    const t6 = psqlDene(db, ["-f", M3G]);
    ok("A3-Ş3 A3 kaydı varken geri al YAPILMAZ (kayıtları sayar, onay yolu yok), şema aynı", r.ok && !t6.ok && /A3 kayıtları var/.test(t6.hata) &&
      /stk2_uretim 1 satır/.test(t6.hata) && semaOzet(db).ozet === sh, kisa(t6.hata, 160));
  } finally { await c.end(); }
  // Ş4: istemcinin çağırdığı A3 yazma işlevleri yalnız yazılmış ekranlarınki.
  const src = fs.readdirSync(path.join(KOK, "src")).filter((f) => f.endsWith(".jsx")).map((f) => fs.readFileSync(path.join(KOK, "src", f), "utf8")).join("\n");
  // A3-E2 "Üretime başlat", A3-R reçete doğrulama ve A3-E3 "İşi Ver" (stk2_is_ver, 13 Aralık) ekranları yazıldı; Teslim Al / İade / Aktar /
  // Kapat / geri alma ekranları (A3-E4..E5) yazılmadı — istemci bu işlevleri çağırmamalı. 11. tur (13 Aralık): kullanıcı kararıyla iş verme
  // iptali (stk2_is_iptal, A3-E3'ün parçası) ile "Üretim tanımları" (hurda durumu + fason kimlik eşlemesi) ekranları eklendi — bunlar artık
  // istemcide BULUNMALI. 13. tur (13 Aralık): A3-E4 Teslim Al ekranı (stk2_teslim_al + salt okur önizleme stk2_teslim_tuketim + mamul
  // aday görünümü) yazıldı — bunlar da BULUNMALI. 14. tur (13 Aralık): A3-E5 «Malzeme hesabı» ekranı (bağımsız İade al, Aktar, malzeme
  // hesabını Kapat, Eksikle kapat) ve İşi Ver'i geri al (stk2_uretim_geri_al; engeller stk2_uretim_geri_v görünümünden) yazıldı — bunlar
  // da BULUNMALI. 15. tur (13 Aralık): telafi açma (stk2_uretim_telafi) ve hurda akıbet hareketi (stk2_hurda_akibet) «Malzeme hesabı › Hurda /
  // telafi» bölümünde yazıldı — artık bunlar da BULUNMALI.
  ok("A3-Ş4 istemci (src) A3-E2 / A3-R / A3-E3 (+ iş verme iptali, üretim tanımları), A3-E4 Teslim Al ve A3-E5 (İade al, Aktar, Kapat, Eksikle kapat, İşi Ver'i geri al) işlevlerini çağırır; 15. turdan beri telafi açma ve hurda akıbet hareketi de ekrandan çağrılır",
    ["stk2_uretim_telafi", "stk2_hurda_akibet", "stk2_is_ver", "stk2_is_iptal", "stk2_hurda_durum_kaydet", "stk2_usta_fason_ilk_esleme", "stk2_usta_fason_kaydet", "stk2_teslim_al", "stk2_teslim_tuketim",
      "stk2_iade_al", "stk2_aktar", "stk2_malzeme_kapat", "stk2_uretim_eksikle_kapat", "stk2_uretim_geri_al"].every((f) => src.includes(`"${f}"`))
    && src.includes("stk2_uretim_mamul_aday_v?") && src.includes("stk2_uretim_geri_v?"));
}

// ════════════════ A — uçtan uca akış ════════════════
async function grupA() {
  yaz("\n── A — Üretime başlat → İşi Ver → Teslim Al → İade → Aktar → Kapat (Yönetici; her adımda denetim)");
  const { db, c } = await kopya("a");
  const { D } = FX;
  try {
    const d0 = eskiIz(db);
    const b = await F_.bas(c, BAS("ur-1", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 30 }] }));
    const [I1, I2] = await ihler(c, "ur-1");
    const [A1, A2] = await adimlar(c, "ur-1");
    ok("A3-A1 başlat: iki adım (kimlikli proses), iki ihtiyaç, yalnız seçilen satırla AYR (A 30); kalan eksik görünür",
      b.ok && b.s.tur === "AYR" && (await ih(c, I1)) === "ih 40 ay 30 tv 0 fz 0 us 0 tk 0 fr 0 id 0 ek 10" && (await ih(c, I2)) === "ih 30 ay 0 tv 0 fz 0 us 0 tk 0 fr 0 id 0 ek 30"
      && (await depo(c, V.S40, D.A)) === "100/30/70", `${b.ok ? b.s.tur : kisa(b.ileti)} · ${await ih(c, I1)} · ${await ih(c, I2)}`);
    ok("A3-A1b sürüm 2 kaydı + proses kimliği", (await deger(c, "select string_agg(proses_id, ',' order by sira) from stk2_uretim_adim where uretim_id = 'ur-1'")) === `${PR.kesim},${PR.dikim}`
      && (await deger(c, "select malzeme_modeli from stk2_uretim where uretim_id = 'ur-1'")) === 2);
    const v = await F_.ver(c, VER(A1, PER.u1, 10, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 35 }], { gerekce: "kesim payı" }));
    const at1 = v.ok && (await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [v.s.islem_id]));
    ok("A3-A2 İşi Ver: 35 = bu işin tahsisi 30 + aynı deponun serbestinden gerekçeli fazla 5; tahsis 0, depo 65, ustada 35",
      v.ok && v.s.tur === "UST" && (await ih(c, I1)) === "ih 40 ay 0 tv 30 fz 5 us 35 tk 0 fr 0 id 0 ek 5" && (await depo(c, V.S40, D.A)) === "65/0/65",
      `${v.ok ? "" : kisa(v.ileti)} ${await ih(c, I1)} · ${await depo(c, V.S40, D.A)}`);
    // A3-R: tüketim sabit reçeteden (S40 katsayı 2 × 6 adet = 12) — başka miktar M2278.
    const t = await F_.tes(c, TES(at1, 6, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 12 }, { ihtiyac_id: I1, tur: "fire", girilen_miktar: 2 }],
      { iade_geldi: true, iade_satirlar: [{ ihtiyac_id: I1, girilen_miktar: 3, depo_id: D.A, hedef: "ihtiyac" }] }));
    ok("A3-A3 Teslim Al (6 adet): tüketim 12 (sabit reçete 2 × 6), fire 2 + «fiziksel geri geldi» seçilmiş iade 3 aynı ihtiyaca (A'da yeniden ayrılır) — TUK + ayrı İAD, tek işlem",
      t.ok && t.s.tur === "TUK" && esit(t.s.fisler.map((f) => f.tur), ["TUK", "IAD"]) && (await ih(c, I1)) === "ih 40 ay 3 tv 30 fz 5 us 18 tk 12 fr 2 id 3 ek 5" && (await depo(c, V.S40, D.A)) === "68/3/65"
      && (await deger(c, "select teslim_adet from stk2_atama where id = $1", [at1])) == 6, `${t.ok ? "" : kisa(t.ileti)} ${await ih(c, I1)} · ${await depo(c, V.S40, D.A)}`);
    const i = await F_.iad(c, IAD(at1, [{ ihtiyac_id: I1, girilen_miktar: 2, depo_id: D.B, hedef: "serbest", geldi: true }]));
    ok("A3-A4 İade al: 2 B deposuna serbest (ayrılmaz); ustada 16", i.ok && i.s.tur === "IAD" && (await usta(c, at1)) === "16" && (await depo(c, V.S40, D.B)) === "52/0/52",
      `${i.ok ? "" : kisa(i.ileti)} us ${await usta(c, at1)} B ${await depo(c, V.S40, D.B)}`);
    const v2 = await F_.ver(c, VER(A1, PER.u2, 4, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 3 }]));
    const at2 = v2.ok && (await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [v2.s.islem_id]));
    ok("A3-A5 ikinci iş (usta 2): tahsisteki 3 verilir, gerekçe gerekmez", v2.ok && (await usta(c, at2)) === "3" && (await depo(c, V.S40, D.A)) === "65/0/65",
      v2.ok ? "" : kisa(v2.ileti));
    const a = await F_.akt(c, AKT(at1, at2, [{ ihtiyac_id: I1, hedef_ihtiyac_id: I1, girilen_miktar: 5 }]));
    ok("A3-A6 Aktar 5 (usta 1 → usta 2): AKT fişi, fiziksel toplam değişmez, usta 11 / 8", a.ok && a.s.tur === "AKT" && (await usta(c, at1)) === "11" && (await usta(c, at2)) === "8",
      a.ok ? "" : kisa(a.ileti));
    const tz1 = await temizMi(c);
    ok("A3-A7 ara denetim temiz (A1 + A2 + A3; kural 3, 4, 7, 8)", tz1.temiz, tz1.d);
    const k0 = await F_.kap(c, KAP("adim", A1));
    ok("A3-A8 adım kapanışı ustada kalan varken ret (M2242), kalanlar adla sayılır, hiçbir şey yazılmaz", kodu(k0) === "M2242" && /ustada kalan/.test(k0.ileti), kisa(k0.ileti, 160));
    const t2 = await F_.tes(c, TES(at1, 4, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 8 }, { ihtiyac_id: I1, tur: "fire", girilen_miktar: 3 }]));
    const k1 = await F_.kap(c, KAP("atama", at1));
    ok("A3-A9 iş 1 tamam (10/10 teslim alındı) + iş düzeyinde kapanış", t2.ok && k1.ok && (await deger(c, "select durum || '/' || malzeme_hesabi from stk2_atama where id = $1", [at1])) === "teslim_alindi/kapali",
      `${t2.ok ? "" : kisa(t2.ileti)} ${k1.ok ? "" : kisa(k1.ileti)}`);
    const v3 = await F_.ver(c, VER_EK(at1, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 1 }], { gerekce: "x" }));
    ok("A3-A10 kapalı hesaplı işe malzeme verilemez (M2240)", kodu(v3) === "M2240", kisa(v3.ileti, 120));
    await tah(c, AYR(I1, D.A, 2));
    const k2 = await F_.kap(c, KAP("adim", A1, { satirlar: [{ atama_id: at2, ihtiyac_id: I1, tur: "fire", girilen_miktar: 1 },
      { atama_id: at2, ihtiyac_id: I1, tur: "iade", girilen_miktar: 7, depo_id: D.A, hedef: "serbest", geldi: true }] }));
    ok("A3-A11 adım kapanışı kalan tahsis varken ÇÖZ seçilmeden ret (M2243)", kodu(k2) === "M2243" && /ayrılmış/.test(k2.ileti), kisa(k2.ileti, 160));
    const k3 = await F_.kap(c, KAP("adim", A1, { coz: true, satirlar: [{ atama_id: at2, ihtiyac_id: I1, tur: "fire", girilen_miktar: 1 },
      { atama_id: at2, ihtiyac_id: I1, tur: "iade", girilen_miktar: 7, depo_id: D.A, hedef: "serbest", geldi: true }] }));
    ok("A3-A12 adım kapanışı: kalan fire 1 + iade 7 (serbest) + kalan tahsis 2 ÇÖZ, tek KAP fişi; adım ve işleri kapalı",
      k3.ok && k3.s.tur === "KAP" && (await deger(c, "select malzeme_hesabi from stk2_uretim_adim where id = $1", [A1])) === "kapali"
      && (await ih(c, I1)) === "ih 40 ay 0 tv 33 fz 5 us 0 tk 20 fr 6 id 12 ek 14" && (await depo(c, V.S40, D.A)) === "72/0/72",
      `${k3.ok ? "" : kisa(k3.ileti)} ${await ih(c, I1)} · ${await depo(c, V.S40, D.A)}`);
    const r7 = await tah(c, AYR(I1, D.A, 1));
    ok("A3-A13 kapalı adımın ihtiyacına artış yok (kural 7 geçişi, M2241)", kodu(r7) === "M2241", kisa(r7.ileti, 120));
    const k4 = await F_.kap(c, KAP("uretim", "ur-1", { coz: true }));
    ok("A3-A14 üretim kapanışı (adım 2'nin ihtiyacı açık, iş yok) → üretim malzeme hesabı kapalı", k4.ok
      && (await deger(c, "select malzeme_hesabi from stk2_uretim where uretim_id = 'ur-1'")) === "kapali", k4.ok ? "" : kisa(k4.ileti));
    const k5 = await F_.kap(c, KAP("uretim", "ur-1"));
    ok("A3-A15 kapalı üretimi ikinci kez kapatma M2244", kodu(k5) === "M2244");
    const tz = await temizMi(c);
    ok("A3-A16 son denetim temiz; toplam fiziksel = Σ depo + Σ usta (kural 8): S40 = 150 + 0 giriş − 26 tüketim/fire = 124",
      tz.temiz && (await deger(c, "select trim_scale(sum(miktar))::text from stk_bakiye where varyant_id = $1", [V.S40])) === "124", tz.d);
    ok("A3-A17 eski üretim satırları ve eski atamalar akış boyunca aynı (md5)", eskiIz(db) === d0);
    const islem = (await c.query("select tur from stk2_uretim_islem_v where uretim_id = 'ur-1' order by olusturma")).rows.map((x) => x.tur).join(",");
    ok("A3-A18 işlem listesi (geri alma birimi) sırayla", islem === "baslat,is_ver,teslim_al,iade_al,is_ver,aktar,teslim_al,kapat,kapat,kapat", islem);
  } finally { await c.end(); }
}

// ════════════════ B — K-A3-1: ayırma depo depo, sessiz ayırma yok ════════════════
async function grupB() {
  yaz("\n── B — K-A3-1: ayırma depo depo; varsayılan depo önerilir; başka depodan sessiz ayırma yok");
  const { c } = await kopya("b");
  const { D } = FX;
  try {
    const o = (await c.query("select depo_ad, trim_scale(serbest)::text s, varsayilan from stk2_ayirma_oneri_v where varyant_id = $1 order by depo_ad", [V.S40])).rows;
    ok("A3-B1 öneri görünümü depo depo serbest + varsayılan işareti (A varsayılan)", esit(o, [{ depo_ad: "Depo A", s: "100", varsayilan: true }, { depo_ad: "Depo B", s: "50", varsayilan: false }]), JSON.stringify(o));
    const r1 = await F_.bas(c, BAS("ur-1", { ayirma: [{ ihtiyac_sira: 1, girilen_miktar: 10 }] }));
    ok("A3-B2 depo seçilmeden ayırma satırı ret (M2036) — sunucu varsayılan depoyu kendisi seçmez", kodu(r1) === "M2036", kisa(r1.ileti, 120));
    const r2 = await F_.bas(c, BAS("ur-1", { ihtiyaclar: [{ adim_sira: 1, varyant_id: V.S40, girilen_miktar: 140 }], ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 120 }] }));
    ok("A3-B3 seçilen depoda serbest yetmezse ret (M2101); ileti diğer depoyu gösterir, oradan kendiliğinden almaz",
      kodu(r2) === "M2101" && adliMi(r2, "Depo A", "Depo B", "kendiliğinden") && (await depo(c, V.S40, D.B)) === "50/0/50", kisa(r2.ileti, 200));
    const r3 = await F_.bas(c, BAS("ur-1", { ihtiyaclar: [{ adim_sira: 1, varyant_id: V.S40, girilen_miktar: 140 }],
      ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 100 }, { ihtiyac_sira: 1, depo_id: D.B, girilen_miktar: 30 }] }));
    const [I1] = await ihler(c, "ur-1");
    ok("A3-B4 diğer depodan alınacak miktar AÇIKÇA ayrı satırla: A 100 + B 30; eksik 10 görünür",
      r3.ok && (await ih(c, I1)) === "ih 140 ay 130 tv 0 fz 0 us 0 tk 0 fr 0 id 0 ek 10" && (await depo(c, V.S40, D.B)) === "50/30/20", r3.ok ? await ih(c, I1) : kisa(r3.ileti));
    const r4 = await F_.bas(c, BAS("ur-2"));
    const [J1] = await ihler(c, "ur-2");
    ok("A3-B5 ayırma satırı olmadan başlat: fiş yok, tahsis 0, stok aynı (ayırma kullanıcı seçmedikçe yapılmaz)",
      r4.ok && r4.s.fis_id == null && (await ih(c, J1)) === "ih 40 ay 0 tv 0 fz 0 us 0 tk 0 fr 0 id 0 ek 40" && (await depo(c, V.S40, D.A)) === "100/100/0", r4.ok ? "" : kisa(r4.ileti));
    // Aynı başlatmada iki ihtiyaç aynı depodan: önceki satırın ayırdığı da serbestten düşülür.
    await fis(c, GIR(V.S41, D.A, 50));
    const r5 = await F_.bas(c, BAS("ur-3", { ihtiyaclar: [{ adim_sira: 1, varyant_id: V.S41, girilen_miktar: 30 }, { adim_sira: 2, varyant_id: V.S41, girilen_miktar: 30 }],
      ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 30 }, { ihtiyac_sira: 2, depo_id: D.A, girilen_miktar: 30 }] }));
    ok("A3-B6 aynı başlatmada iki satır aynı depodan (30 + 30, serbest 50) → M2101; hiçbir şey yazılmaz", kodu(r5) === "M2101"
      && Number(await deger(c, "select count(*) from stk2_uretim where uretim_id = 'ur-3'")) === 0 && (await depo(c, V.S41, D.A)) === "50/0/50", kisa(r5.ileti, 160));
    const r6 = await F_.bas(c, BAS("ur-3", { adimlar: [{ sira: 1, proses_id: "prs-yok" }] }));
    ok("A3-B7 (A3-R) reçetede Tanımlar'da olmayan proses kimliği: başlatma reçeteden hesaplanamaz (M2275, kimlik iletide) — adla eşleme yok",
      kodu(r6) === "M2275" && /prs-yok/.test(r6.ileti) && /Tanımlar/.test(r6.ileti), kisa(r6.ileti, 160));
    const tz = await temizMi(c);
    ok("A3-B8 denetim temiz", tz.temiz, tz.d);
  } finally { await c.end(); }
}

// ════════════════ F — K-A3-2: fazla verme ════════════════
async function grupF() {
  yaz("\n── F — K-A3-2: ustaya teslim yetkisiyle aynı deponun serbestinden gerekçeli fazla; başka işin ayrılmışı yalnız DEV ile");
  const { c } = await kopya("f");
  const { D, N } = FX;
  try {
    await fis(c, CIK(V.S40, D.A, 90, N.fire)); // A'da 10 kalsın
    const b1 = await F_.bas(c, BAS("ur-1", { ihtiyaclar: [{ adim_sira: 1, varyant_id: V.S40, girilen_miktar: 10 }], adimlar: [{ sira: 1, proses_id: PR.kesim }],
      ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 4 }] }));
    const b2 = await F_.bas(c, BAS("ur-2", { ihtiyaclar: [{ adim_sira: 1, varyant_id: V.S40, girilen_miktar: 10 }], adimlar: [{ sira: 1, proses_id: PR.kesim }],
      ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 6 }] }));
    const [I1] = await ihler(c, "ur-1"), [J1] = await ihler(c, "ur-2");
    const [A1] = await adimlar(c, "ur-1");
    ok("A3-F0 hazırlık: A'da 10, ur-1'e 4, ur-2'ye 6 ayrılmış, serbest 0", b1.ok && b2.ok && (await depo(c, V.S40, D.A)) === "10/10/0");
    const r1 = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, PER.u1, 5, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 6 }]));
    ok("A3-F1 fazla (ayrılan 4, verilen 6) gerekçesiz ret (M2210); ileti ayrılan / verilen / fazlayı yazar", kodu(r1) === "M2210" && adliMi(r1, "ayrılan 4", "verilen 6", "fazla 2"), kisa(r1.ileti, 200));
    const r2 = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, PER.u1, 5, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 6 }], { gerekce: "kesimde fire payı" }));
    ok("A3-F2 serbest 0 iken gerekçeli fazla da ret (M2211): başka işin (ur-2) ayrılmışı UST içinde kullanılmaz; ileti DEV'i söyler, ur-2 tahsisi 6 kalır",
      kodu(r2) === "M2211" && adliMi(r2, "DEV") && (await ih(c, J1)).startsWith("ih 10 ay 6"), kisa(r2.ileti, 220));
    await fis(c, GIR(V.S40, D.A, 2));
    const r3 = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, PER.u1, 5, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 6 }], { gerekce: "kesimde fire payı" }));
    ok("A3-F3 serbest 2 olunca: ustaya teslim yetkisi (uretim.malzeme_ver) olan, ayrı onay olmadan fazla verir; reçete / ayrılan / fazla ayrı sütun",
      r3.ok && (await ih(c, I1)) === "ih 10 ay 0 tv 4 fz 2 us 6 tk 0 fr 0 id 0 ek 4" && (await ih(c, J1)).startsWith("ih 10 ay 6"), r3.ok ? await ih(c, I1) : kisa(r3.ileti));
    const g = await tek(c, "select fazla_gerekce, kaynak_depo_id from stk2_usta_hareket where satir_turu = 'ust_fazla'");
    ok("A3-F4 fazla satırı ayrı tür (ust_fazla), gerekçe ve kaynak depo kayıtlı", g && g.fazla_gerekce === "kesimde fire payı" && g.kaynak_depo_id === D.A);
    const at1 = r3.ok && (await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r3.s.islem_id]));
    const r4 = await oturumla(c, KUL.ver, "stk2_is_ver", VER_EK(at1, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 1 }], { gerekce: "x" }));
    ok("A3-F5 serbest bitince başka işin ayrılmışına dokunulmaz (M2211)", kodu(r4) === "M2211");
    const r5 = await oturumla(c, KUL.ver, "stk2_tahsis_yaz", DEV(J1, I1, D.A, 3, N.devir));
    ok("A3-F6 devir (DEV) üretim yetkisiyle yapılamaz (stok.devir gerekir, 42501)", kodu(r5) === "42501", kisa(r5.ileti, 100));
    const r6 = await oturumla(c, KUL.urt, "stk2_tahsis_yaz", DEV(J1, I1, D.A, 3, N.devir));
    const r7 = await oturumla(c, KUL.ver, "stk2_is_ver", VER_EK(at1, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 3 }]));
    ok("A3-F7 yetkili devirle ur-2'den 3 → ur-1; sonra bu işin tahsisinden gerekçesiz verilir", r6.ok && r7.ok && (await ih(c, I1)) === "ih 10 ay 0 tv 7 fz 2 us 9 tk 0 fr 0 id 0 ek 1"
      && (await ih(c, J1)).startsWith("ih 10 ay 3"), `${r6.ok ? "" : kisa(r6.ileti)} ${r7.ok ? "" : kisa(r7.ileti)} ${await ih(c, I1)}`);
    const r8 = await oturumla(c, KUL.ver, "stk2_is_ver", VER_EK(at1, [{ ihtiyac_id: I1, depo_id: D.B, girilen_miktar: 1 }], { gerekce: "yanlış" }));
    const r8b = await oturumla(c, KUL.ver, "stk2_is_ver", VER_EK(at1, [], { gerekce: "y" }));
    ok("A3-F8 başka depodan (B) fazla: yalnız SEÇİLEN deponun serbesti (B serbest 50) — kabul; satırsız işlem ret", r8.ok && kodu(r8b) === "M2015", `${kisa(r8.ileti)} ${kodu(r8b)}`);
    const r9 = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, PER.u2, 1, [], { gerekce: "boş" }));
    ok("A3-F9 fazla yokken gerekçe yazılmaz (M2012)", kodu(r9) === "M2012", kisa(r9.ileti, 100));
    const r10 = await tah(c, AYR(I1, D.B, 2));
    ok("A3-F10 kural 7 usta terimi: ihtiyaç 10, ustada 10 → ek AYR ret (M2203)", kodu(r10) === "M2203", kisa(r10.ileti, 160));
    const tz = await temizMi(c);
    ok("A3-F11 denetim temiz (fazla satırı kural 4'e takılmaz, kural 8 tutar)", tz.temiz, tz.d);
  } finally { await c.end(); }
}

// ════════════════ E — K-A3-3: eski / yeni yol ayrımı + A3-R ════════════════
async function grupE() {
  yaz("\n── E — K-A3-3: yalnız yeni üretim yeni modelde; eski yol sürüm 2'yi değiştiremez; eski üretim değişmez; A3-R");
  const { db, c } = await kopya("e");
  const { D } = FX;
  try {
    const d0 = eskiIz(db);
    for (const [u, neden, kod] of [["ur-eski", "açık dönemden", "E1"], ["ur-eski-rez", "rezervasyon", "E2"], ["ur-yeni-ata", "eski ataması", "E4"], ["ur-kesimde", "aşama", "E5"], ["ur-yok", "bulunamadı", "E6"]]) {
      const r = await F_.bas(c, BAS(u));
      ok(`A3-${kod} ${u}: yeni modelde başlatılamaz (${neden})`, ["M2204", "M2202"].includes(kodu(r)) && String(r.ileti).includes(neden === "rezervasyon" ? "açık dönemden" : neden), kisa(r.ileti, 160));
    }
    const e3 = await dene(c, `insert into uretim (id, siparis_no, urun_id, rezervasyon_siparis_id) values ('ur-yeni-rez', 'SNM-5', '${UE}', 'ss-a3')`);
    ok("A3-E3 (A3-R) yeni dönemde eski rezervasyon bağıyla üretim açılamaz (A2 koruması) — yeni modelde bağ yalnız tahsisle", !e3.ok, kisa(e3.ileti, 120));
    ok("A3-E7 reddedilen başlatmalar eski üretim / atama satırlarına dokunmadı (md5)", eskiIz(db) === d0);
    const b = await F_.bas(c, BAS("ur-1", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 10 }] }));
    const [A1] = await adimlar(c, "ur-1");
    const v = await F_.ver(c, VER(A1, PER.u1, 4, [{ ihtiyac_id: (await ihler(c, "ur-1"))[0], depo_id: D.A, girilen_miktar: 10 }]));
    const b2 = await F_.bas(c, BAS("ur-1"));
    ok("A3-E8 aynı üretim ikinci kez başlatılamaz (M2204)", b.ok && v.ok && kodu(b2) === "M2204");
    const eski = async (sql) => kodu(await dene(c, sql));
    ok("A3-E9 eski yol sürüm 2 üretimin aşamasını / adedini / proses ilerlemesini / stoğa eklendi işaretini değiştiremez (M2201)",
      (await eski("update uretim set asama = 'Kesimde' where id = 'ur-1'")) === "M2201" && (await eski("update uretim set adet = 99 where id = 'ur-1'")) === "M2201"
      && (await eski("update uretim set proses_ilerleme = '[{\"x\":1}]' where id = 'ur-1'")) === "M2201" && (await eski("update uretim set stoga_eklendi_mi = true where id = 'ur-1'")) === "M2201");
    ok("A3-E10 eski yol sürüm 2 üretime atama ekleyemez, satırı silemez (M2201)",
      (await eski("insert into uretim_atamalari (id, uretim_id, proses, miktar) values ('ua-x', 'ur-1', 'Sınama kesim', 1)")) === "M2201"
      && (await eski("delete from uretim where id = 'ur-1'")) === "M2201");
    const rz = await eski("update uretim set rezervasyon_siparis_id = 'ss-a3' where id = 'ur-1'");
    ok("A3-E11 (A3-R) sürüm 2 üretime eski rezervasyon bağı kurulamaz — bağ yalnız tahsisle", rz !== "KABUL"
      && (await deger(c, "select rezervasyon_siparis_id from uretim where id = 'ur-1'")) == null, rz);
    ok("A3-E12 eski yol sürüm 2 üretimde malzeme dışı alanı (not) değiştirebilir", (await eski("update uretim set not_metni = 'not' where id = 'ur-1'")) === "KABUL");
    ok("A3-E13 sürüm 1 üretimde eski yol aynen çalışır: aşama, atama, rezervasyon bağı (A3 tetikleyicisi bir şey yapmaz)",
      (await eski("update uretim set asama = 'Kesimde' where id = 'ur-eski'")) === "KABUL"
      && (await eski("insert into uretim_atamalari (id, uretim_id, proses, miktar) values ('ua-eski-2', 'ur-eski', 'Sınama kesim', 1)")) === "KABUL"
      && (await eski("update uretim_atamalari set miktar = 2 where id = 'ua-eski-2'")) === "KABUL");
    const r1 = await F_.ver(c, VER("ua-eski-1", PER.u1, 1));
    const r2 = await F_.tes(c, TES("ua-eski-1", 1));
    const r3 = await F_.kap(c, KAP("uretim", "ur-eski"));
    ok("A3-E14 yeni işlevler sürüm 1 kayıtlarını kabul etmez (adım / iş / üretim bulunamadı)", kodu(r1) === "M2205" && kodu(r2) === "M2207" && kodu(r3) !== "KABUL",
      `${kodu(r1)} ${kodu(r2)} ${kodu(r3)}`);
    const u7 = await deger(c, "select sayi from stk2_a3_denetim_v where kod = 'U7'");
    ok("A3-E15 U7 (sürüm 2 üretimde eski yol izi) 0; v2 üretimin rezervasyon_siparis_id boş", Number(u7) === 0);
    const v1sayi = await deger(c, "select count(*) from uretim u where not exists (select 1 from stk2_uretim s where s.uretim_id = u.id)");
    ok("A3-E16 başlatılmamış bütün üretimler sürüm 1 kalır (stk2_uretim satırı yok)", Number(v1sayi) === 7, String(v1sayi));
    const tz = await temizMi(c);
    ok("A3-E17 denetim temiz", tz.temiz, tz.d);
  } finally { await c.end(); }
}

// ════════════════ G — geri alma ════════════════
async function grupG() {
  yaz("\n── G — işlem birimiyle geri alma: bağ, sıra, başlatma geri = üretim iptali");
  const { c } = await kopya("g");
  const { D } = FX;
  try {
    const b = await F_.bas(c, BAS("ur-1", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 20 }] }));
    const [I1] = await ihler(c, "ur-1");
    const [A1] = await adimlar(c, "ur-1");
    const v = await F_.ver(c, VER(A1, PER.u1, 5, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 15 }]));
    const at1 = await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [v.s.islem_id]);
    const t = await F_.tes(c, TES(at1, 2, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 4 }, { ihtiyac_id: I1, tur: "fire", girilen_miktar: 2 }]));
    const g0 = await F_.bas(c, BAS("ur-2"));
    const gb = await F_.geri(c, GERI(b.s.islem_id));
    ok("A3-G1 başlatma, verilmiş iş varken geri alınamaz (M2253)", kodu(gb) === "M2253", kisa(gb.ileti, 120));
    const gv = await F_.geri(c, GERI(v.s.islem_id));
    ok("A3-G2 İşi Ver, sonraki Teslim Al varken geri alınamaz (M2252 / M2250); engelleyen sayılır", ["M2252", "M2250"].includes(kodu(gv)), kisa(gv.ileti, 160));
    const ufis = await deger(c, "select fis_id from stk2_uretim_islem where id = $1", [v.s.islem_id]);
    const a2 = await cagir(c, "stk2_geri_al", { istek: ist("a2g"), fis_id: ufis });
    ok("A3-G3 A3 fişi A2 / A1 geri almasıyla alınamaz (M2230) — fiş dışı durum (iş, adet) yarım kalmasın", kodu(a2) === "M2230", kisa(a2.ileti, 120));
    const gt = await F_.geri(c, GERI(t.s.islem_id));
    ok("A3-G4 Teslim Al geri: tüketim usta bakiyesine döner, teslim adedi geri", gt.ok && (await usta(c, at1)) === "15" && (await deger(c, "select teslim_adet from stk2_atama where id = $1", [at1])) == 0,
      gt.ok ? "" : kisa(gt.ileti));
    const gt2 = await F_.geri(c, GERI(t.s.islem_id));
    ok("A3-G5 aynı işlem ikinci kez geri alınamaz (M2251)", kodu(gt2) === "M2251");
    const gv2 = await F_.geri(c, GERI(v.s.islem_id));
    ok("A3-G6 İşi Ver geri: malzeme bu işin tahsisine döner (A 20 ayrılmış), iş iptal", gv2.ok && (await depo(c, V.S40, D.A)) === "100/20/80"
      && (await deger(c, "select durum from stk2_atama where id = $1", [at1])) === "iptal", gv2.ok ? await depo(c, V.S40, D.A) : kisa(gv2.ileti));
    const t3 = await F_.tes(c, TES(at1, 1));
    ok("A3-G7 iptal işe teslim yazılamaz", kodu(t3) !== "KABUL", kodu(t3));
    await tah(c, AYR(I1, D.B, 5));
    const gb2 = await F_.geri(c, GERI(b.s.islem_id));
    ok("A3-G8 başlatma geri: başlatma dışı ayırma (B 5) kalmışken ret (M2254), önce ÇÖZ", kodu(gb2) === "M2254" && adliMi(gb2, "ayrılmış 5"), kisa(gb2.ileti, 160));
    await tah(c, COZ(I1, D.B, 5));
    const gb3 = await F_.geri(c, GERI(b.s.islem_id));
    ok("A3-G9 başlatma geri = üretim iptali: AYR geri, ihtiyaçlar iptal, üretim iptal; A serbest 100",
      gb3.ok && (await depo(c, V.S40, D.A)) === "100/0/100" && (await deger(c, "select durum from stk2_uretim where uretim_id = 'ur-1'")) === "iptal"
      && Number(await deger(c, "select count(*) from stk2_ihtiyac where sahip_id = 'ur-1' and not iptal")) === 0, gb3.ok ? "" : kisa(gb3.ileti));
    const yb = await F_.bas(c, BAS("ur-1"));
    const yv = await F_.ver(c, VER(A1, PER.u1, 1));
    ok("A3-G10 iptal üretim yeniden başlatılamaz / iş verilemez", kodu(yb) === "M2204" && kodu(yv) !== "KABUL", `${kodu(yb)} ${kodu(yv)}`);
    // Kapanış geri alma.
    const [B1] = await adimlar(c, "ur-2");
    const k = await F_.kap(c, KAP("adim", B1));
    const kv = await F_.ver(c, VER(B1, PER.u1, 1));
    const kg = await F_.geri(c, GERI(k.s.islem_id));
    const kv2 = await F_.ver(c, VER(B1, PER.u1, 1));
    ok("A3-G11 kapanış geri alınınca adım açılır, iş verilebilir", g0.ok && k.ok && kodu(kv) === "M2240" && kg.ok && kv2.ok, `${kodu(k)} ${kodu(kv)} ${kodu(kg)} ${kodu(kv2)}`);
    // Aktarım bağı: alınan malzeme aktarılmışsa İşi Ver geri alınamaz.
    const [J1] = await ihler(c, "ur-2");
    const w1 = await F_.ver(c, VER(B1, PER.u2, 2, [{ ihtiyac_id: J1, depo_id: D.A, girilen_miktar: 4 }], { gerekce: "g" }));
    const wa = await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [w1.s.islem_id]);
    const wb = await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [kv2.s.islem_id]);
    const ak = await F_.akt(c, AKT(wa, wb, [{ ihtiyac_id: J1, hedef_ihtiyac_id: J1, girilen_miktar: 4 }]));
    const wg = await F_.geri(c, GERI(w1.s.islem_id));
    ok("A3-G12 İşi Ver'in verdiği malzeme aktarılmışsa geri alınamaz (M2252 / M2250)", ak.ok && ["M2252", "M2250"].includes(kodu(wg)), `${kodu(ak)} ${kodu(wg)} ${kisa(wg.ileti, 120)}`);
    await c.query("select stk2_depo_aktif($1, false)", [D.C]);
    const ip = await F_.iad(c, IAD(wb, [{ ihtiyac_id: J1, girilen_miktar: 1, depo_id: D.C, hedef: "serbest", geldi: true }]));
    const ig = await F_.iad(c, IAD(wb, [{ ihtiyac_id: J1, girilen_miktar: 1, depo_id: D.A, hedef: "serbest" }]));
    ok("A3-G12b iade yalnız aktif depoya (pasif C → M2030) ve yalnız «geldi» işaretliyse (M2212)", kodu(ip) === "M2030" && kodu(ig) === "M2212", `${kodu(ip)} ${kodu(ig)}`);
    const tz = await temizMi(c);
    ok("A3-G13 denetim temiz", tz.temiz, tz.d);
  } finally { await c.end(); }
}

// ════════════════ İ — belirsiz sonuç, tekrar ════════════════
async function grupI() {
  yaz("\n── İ — aynı istek tek işlem; sonuç yalnız isteği yazana, dar alanla");
  const { c } = await kopya("i");
  const { D } = FX;
  try {
    const y = BAS("ur-1", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 10 }] });
    const r1 = await oturumla(c, KUL.urt, "stk2_uretim_baslat", y);
    const r2 = await oturumla(c, KUL.urt, "stk2_uretim_baslat", y);
    ok("A3-İ1 aynı istek iki kez: aynı sonuç, tek AYR fişi, tek işlem", r1.ok && r2.ok && esit(r1.s, r2.s)
      && Number(await deger(c, "select count(*) from stk2_fis where tur = 'AYR'")) === 1 && Number(await deger(c, "select count(*) from stk2_uretim_islem")) === 1);
    const r3 = await oturumla(c, KUL.urt, "stk2_uretim_baslat", { ...y, aciklama: "farklı" });
    ok("A3-İ2 aynı istek farklı içerikle ret (M2013)", kodu(r3) === "M2013");
    const [A1] = await adimlar(c, "ur-1");
    const [I1] = await ihler(c, "ur-1");
    const vy = VER(A1, PER.u1, 2, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 5 }]);
    const v1 = await oturumla(c, KUL.urt, "stk2_is_ver", vy);
    const v2 = await oturumla(c, KUL.urt, "stk2_is_ver", vy);
    ok("A3-İ3 İşi Ver tekrarında ikinci iş / fiş açılmaz", v1.ok && v2.ok && esit(v1.s, v2.s) && Number(await deger(c, "select count(*) from stk2_atama")) === 1
      && Number(await deger(c, "select count(*) from stk2_fis where tur = 'UST'")) === 1);
    const s1 = await oturumla(c, KUL.urt, "stk2_istek_sonuc", vy.istek).catch(() => null);
    const son = await (async () => { await c.query("begin"); await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: KUL.urt, sub: subOf(KUL.urt) })]);
      await c.query("set local role authenticated"); const r = await deneTx(c, "select stk2_istek_sonuc($1) r", [vy.istek]); await c.query("rollback"); return r; })();
    const anah = son.ok && son.rows[0].r ? Object.keys(son.rows[0].r.sonuc).sort() : [];
    ok("A3-İ4 belirsiz sonuç: isteği yazan (üretim yetkili) okur; yalnız beyaz liste (islem_id, uretim_id, fis_id, no, tur, istek) — iş / usta kimliği yok",
      son.ok && esit(anah, ["fis_id", "islem_id", "istek", "no", "tur", "uretim_id"]), `${son.ok ? JSON.stringify(anah) : kisa(son.ileti)}`);
    const baska = await (async () => { await c.query("begin"); await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: KUL.ver, sub: subOf(KUL.ver) })]);
      await c.query("set local role authenticated"); const r = await deneTx(c, "select stk2_istek_sonuc($1) r", [vy.istek]); await c.query("rollback"); return r; })();
    ok("A3-İ5 başka kullanıcı (yetkili de olsa) aynı isteğin sonucunu göremez (null)", baska.ok && baska.rows[0].r == null, baska.ok ? JSON.stringify(baska.rows[0].r) : kisa(baska.ileti));
    void s1;
  } finally { await c.end(); }
}

// ════════════════ Y — yetki ════════════════
async function grupY() {
  yaz("\n── Y — yetki: yeni anahtarlar, ayırma / geri alma ek yetkisi, tablolar salt okur, iç işlevler kapalı");
  const { c } = await kopya("y");
  const { D } = FX;
  try {
    const hazir = await F_.bas(c, BAS("ur-2"));
    const [A2] = await adimlar(c, "ur-2");
    const [J1] = await ihler(c, "ur-2");
    const sonuc = [];
    for (const [fn, y] of [["stk2_uretim_baslat", BAS("ur-1")], ["stk2_is_ver", VER(A2, PER.u1, 1)], ["stk2_teslim_al", TES("x", 1)], ["stk2_iade_al", IAD("x", [])],
      ["stk2_aktar", AKT("x", "y", [])], ["stk2_malzeme_kapat", KAP("uretim", "ur-2")], ["stk2_uretim_geri_al", GERI("x")]]) {
      sonuc.push(`${fn.replace("stk2_", "")}:${kodu(await oturumla(c, KUL.gor, fn, y))}`);
    }
    ok("A3-Y1 üretim yetkisi olmayan (yalnız stok görüntüleme) yedi işlevin hiçbirini çalıştıramaz (42501)", hazir.ok && sonuc.every((x) => x.endsWith(":42501")), sonuc.join(" "));
    const r1 = await oturumla(c, KUL.ver, "stk2_uretim_baslat", BAS("ur-1"));
    ok("A3-Y2 uretim.malzeme_ver yetkisi başlatmaya yetmez (uretim.uretim_baslat gerekir)", kodu(r1) === "42501");
    const r2 = await oturumla(c, KUL.urt, "stk2_uretim_baslat", BAS("ur-1"));
    const r3 = await oturumla(c, KUL.urt, "stk2_uretim_geri_al", GERI(r2.s && r2.s.islem_id));
    ok("A3-Y3 Yönetici olmayan üretim yetkilisi başlatır ve (stok.silme ile) geri alır", r2.ok && r3.ok, `${kisa(r2.ileti)} ${kisa(r3.ileti)}`);
    const r4 = await oturumla(c, KUL.ver, "stk2_malzeme_kapat", KAP("adim", A2, { coz: true }));
    ok("A3-Y4 ayırma çözen kapanış stok.ayirma ister (malzeme_ver yetmez)", kodu(r4) === "42501");
    const r5 = await oturumla(c, KUL.ver, "stk2_uretim_geri_al", GERI(hazir.s.islem_id));
    ok("A3-Y5 geri alma stok.silme ister", kodu(r5) === "42501");
    const w = await Promise.all([]);
    void w;
    const yaz1 = await rolle(c, KUL.urt, "insert into stk2_atama (donem_id, uretim_id, adim_id, personel_id, adet) values ('D1', 'ur-2', $1, $2, 1)", [A2, PER.u1]);
    const yaz2 = await rolle(c, KUL.urt, "update stk2_usta_bakiye set miktar = 1");
    const yaz3 = await rolle(c, KUL.urt, "select public.stk2_a3_fis_yaz('UST', 'D1', 'x', null)");
    const oku = await rolle(c, KUL.urt, "select count(*) from stk2_uretim_ihtiyac_v union all select count(*) from stk2_ayirma_oneri_v union all select count(*) from stk2_usta_v");
    const ist_ = await rolle(c, KUL.urt, "select count(*) from stk2_istek");
    ok("A3-Y6 uygulama rolü A3 tablolarına yazamaz, iç işlevi çalıştıramaz, istek defterini okuyamaz; görünümleri okur",
      kodu(yaz1) === "42501" && kodu(yaz2) === "42501" && kodu(yaz3) === "42501" && oku.ok && kodu(ist_) === "42501",
      `${kodu(yaz1)} ${kodu(yaz2)} ${kodu(yaz3)} ${kodu(oku)} ${kodu(ist_)}`);
    const sut = (await c.query(`select string_agg(table_name || '.' || column_name, ',') s from information_schema.columns where table_schema = 'public'
      and table_name in ('stk2_uretim_ihtiyac_v','stk2_usta_v','stk2_atama_v','stk2_uretim_v','stk2_uretim_islem_v','stk2_ayirma_oneri_v','stk2_atama','stk2_usta_hareket')
      and (column_name ~ '(ucret|tutar|fiyat|maliyet|bedel|kur)' or column_name in ('olusturan','kullanici','personel_ad','ad_soyad'))`)).rows[0].s;
    ok("A3-Y7 A3 görünüm / tablolarında mali alan (ücret / tutar / fiyat / maliyet) ve kişi adı sütunu yok", sut == null, sut || "");
    const per = await oturumla(c, KUL.urt, "stk2_is_ver", VER(A2, PER.pasif, 1));
    ok("A3-Y8 pasif / olmayan usta kimliği ret (M2206) — usta adla seçilmez", kodu(per) === "M2206");
    // A3-E3: usta Personel (ya da Her İkisi) carisidir; etkin ama tedarikçi carisine iş verilmez (adla + kimlikle ret).
    const ted = await oturumla(c, KUL.urt, "stk2_is_ver", VER(A2, PER.tedarikci, 1));
    ok("A3-Y8b Personel olmayan cari usta seçilemez (M2206, ad + kimlik)", kodu(ted) === "M2206" && /Sınama tedarikçi/.test(ted.mesaj || ted.message || JSON.stringify(ted)) && /per-a3-t/.test(JSON.stringify(ted)), JSON.stringify(ted).slice(0, 200));
    void D; void J1;
  } finally { await c.end(); }
}

// ════════════════ K — eşzamanlılık ════════════════
async function grupK() {
  yaz("\n── K — eşzamanlılık: her çift iki sırada, her koşu taze kopyada; kilitlenme (40P01) yok, denetim temiz");
  const { D, N } = FX;
  const F = (fn, yuk) => (yuk && yuk.__bas ? { fn, bas: yuk } : [`select ${fn}($1::jsonb)`, [JSON.stringify(yuk)]]);
  // Satırsız teslim yükü yarıştan ÖNCE (hazırlık bağlantısında) sabit reçetenin tüketimiyle tamamlanır (tukEkle; A3-R2 8. tur).
  const cozF = async (c, x) => {
    if (x && x.bas) return F(x.fn, await basCoz(c, x.bas));
    if (Array.isArray(x) && /stk2_teslim_al\(/.test(x[0])) return [x[0], [JSON.stringify(await tukEkle(c, JSON.parse(x[1][0])))]];
    return x;
  };
  let no = 0;
  async function cift(ad, { hazir, a, b, sina }) {
    const sonuc = [];
    for (const sira of ["AB", "BA"]) {
      const db = yeniDb(`k${++no}`, FIKS);
      const c = await baglan(db);
      try {
        const ctx = hazir ? (await hazir(c)) || {} : {};
        const [qa, pa] = await cozF(c, (sira === "AB" ? a : b)(ctx)), [qb, pb] = await cozF(c, (sira === "AB" ? b : a)(ctx));
        const r = await ikili(db, qa, pa, qb, pb);
        const [ra, rb] = sira === "AB" ? [r.a, r.b] : [r.b, r.a];
        const kilit = [ra, rb].some((x) => kodu(x) === "40P01");
        const tz = await temizMi(c);
        const [gecti, ayr] = await sina(c, ra, rb, ctx);
        sonuc.push({ ok: !kilit && tz.temiz && gecti, d: `${sira}: ${kodu(ra)}/${kodu(rb)} bekledi=${r.bekledi} ${ayr}${tz.temiz ? "" : " denetim " + tz.d}` });
      } finally { await c.end(); }
    }
    ok(ad, sonuc.every((x) => x.ok), sonuc.map((x) => x.d).join(" · "));
  }
  const birKabul = (ra, rb, ...kodlar) => [ra, rb].filter((x) => x.ok).length === 1 && [ra, rb].some((x) => kodlar.includes(kodu(x)));
  // Ortak hazırlık: A'da S40 10 (serbest), ur-1 başlatılmış (ihtiyaç 40, ayrılmış 0), ur-2 başlatılmış.
  const ortak = async (c, { ayr1 = 0, ver = 0 } = {}) => {
    await fis(c, CIK(V.S40, D.A, 90, N.fire));
    await F_.bas(c, BAS("ur-1", { ayirma: ayr1 ? [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: ayr1 }] : undefined }));
    await F_.bas(c, BAS("ur-2"));
    const [I1] = await ihler(c, "ur-1"), [J1] = await ihler(c, "ur-2");
    const [A1] = await adimlar(c, "ur-1"), [B1] = await adimlar(c, "ur-2");
    let at1 = null, at2 = null, v1 = null;
    if (ver) {
      v1 = await F_.ver(c, VER(A1, PER.u1, 5, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: ver }], ver > ayr1 ? { gerekce: "g" } : {}));
      at1 = await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [v1.s.islem_id]);
      const v2 = await F_.ver(c, VER(A1, PER.u2, 5));
      at2 = await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [v2.s.islem_id]);
    }
    return { I1, J1, A1, B1, at1, at2, v1 };
  };
  await cift("A3-K1 UST fazla ↔ AYR (A serbest 10; fazla 8 ↔ başka işe AYR 8) → biri kabul, biri M2211 / M2101; serbest ≥ 0", {
    hazir: (c) => ortak(c), a: (x) => F("stk2_is_ver", VER(x.A1, PER.u1, 1, [{ ihtiyac_id: x.I1, depo_id: D.A, girilen_miktar: 8 }], { gerekce: "g" })),
    b: (x) => F("stk2_tahsis_yaz", AYR(x.J1, D.A, 8)), sina: async (c, ra, rb) => [birKabul(ra, rb, "M2211", "M2101"), await depo(c, V.S40, D.A)],
  });
  await cift("A3-K2 UST fazla ↔ ÇIK (aynı depo serbesti 10; 8 ↔ 8) → biri kabul, biri ret", {
    hazir: (c) => ortak(c), a: (x) => F("stk2_is_ver", VER(x.A1, PER.u1, 1, [{ ihtiyac_id: x.I1, depo_id: D.A, girilen_miktar: 8 }], { gerekce: "g" })),
    b: () => F("stk2_fis_yaz", CIK(V.S40, D.A, 8, N.fire)), sina: async (c, ra, rb) => [birKabul(ra, rb, "M2211", "M2101", "M2060"), await depo(c, V.S40, D.A)],
  });
  await cift("A3-K3 Teslim Al (3 adet, tüketim 6 = sabit reçete) ↔ Aktar (6) aynı ustadan (ustada 6) → biri kabul, biri M2220", {
    hazir: (c) => ortak(c, { ayr1: 6, ver: 6 }),
    a: (x) => F("stk2_teslim_al", TES(x.at1, 3, [{ ihtiyac_id: x.I1, tur: "tuketim", girilen_miktar: 6 }])),
    b: (x) => F("stk2_aktar", AKT(x.at1, x.at2, [{ ihtiyac_id: x.I1, hedef_ihtiyac_id: x.I1, girilen_miktar: 6 }])),
    sina: async (c, ra, rb, x) => [birKabul(ra, rb, "M2220"), `us ${await usta(c, x.at1)}/${await usta(c, x.at2)}`],
  });
  await cift("A3-K4 TRF serbest (A→B 8) ↔ UST fazla (8) → biri kabul, biri ret", {
    hazir: (c) => ortak(c), a: () => F("stk2_fis_yaz", TRF(D.A, D.B, V.S40, 8)),
    b: (x) => F("stk2_is_ver", VER(x.A1, PER.u1, 1, [{ ihtiyac_id: x.I1, depo_id: D.A, girilen_miktar: 8 }], { gerekce: "g" })),
    sina: async (c, ra, rb) => [birKabul(ra, rb, "M2211", "M2101", "M2060"), await depo(c, V.S40, D.A)],
  });
  await cift("A3-K5 İade al ↔ İşi Ver geri alma (aynı iş) → biri kabul; iade önce: geri M2252/M2250; geri önce: iade ret", {
    hazir: (c) => ortak(c, { ayr1: 6, ver: 6 }),
    a: (x) => F("stk2_iade_al", IAD(x.at1, [{ ihtiyac_id: x.I1, girilen_miktar: 2, depo_id: D.A, hedef: "serbest", geldi: true }])),
    b: (x) => F("stk2_uretim_geri_al", GERI(x.v1.s.islem_id)), sina: async (c, ra, rb) => [[ra, rb].filter((y) => y.ok).length === 1, ""],
  });
  await cift("A3-K6 ÇÖZ (A2) ↔ UST (aynı işin tahsisi 6; ÇÖZ 4 ↔ ver 6 gerekçesiz) → biri kabul, diğeri ret; tahsis ≥ 0", {
    hazir: (c) => ortak(c, { ayr1: 6 }), a: (x) => F("stk2_tahsis_yaz", COZ(x.I1, D.A, 4)),
    b: (x) => F("stk2_is_ver", VER(x.A1, PER.u1, 1, [{ ihtiyac_id: x.I1, depo_id: D.A, girilen_miktar: 6 }])),
    sina: async (c, ra, rb) => [birKabul(ra, rb, "M2103", "M2210"), await depo(c, V.S40, D.A)],
  });
  await cift("A3-K7 başlatma geri ↔ İşi Ver (aynı üretim) → biri kabul; geri önce: İşi Ver ret; iş önce: geri M2253", {
    hazir: async (c) => { const x = await ortak(c, { ayr1: 4 }); x.bi = await deger(c, "select id from stk2_uretim_islem where uretim_id = 'ur-1' and tur = 'baslat'"); return x; },
    a: (x) => F("stk2_uretim_geri_al", GERI(x.bi)), b: (x) => F("stk2_is_ver", VER(x.A1, PER.u1, 1)),
    sina: async (c, ra, rb) => [[ra, rb].filter((y) => y.ok).length === 1, ""],
  });
  await cift("A3-K8 eski yol güncellemesi (aşama) ↔ başlat (aynı üretim) → biri kabul; güncelleme önce: başlat M2204; başlat önce: güncelleme M2201", {
    a: () => ["update uretim set asama = 'Kesimde' where id = 'ur-3'", []], b: () => F("stk2_uretim_baslat", BAS("ur-3")),
    sina: async (c, ra, rb) => [[ra, rb].filter((y) => y.ok).length === 1 && [ra, rb].some((y) => ["M2204", "M2201"].includes(kodu(y))), ""],
  });
  await cift("A3-K9 Teslim Al ↔ Teslim Al aynı iş (ustada 6; 4 + 4) → biri kabul, biri M2220", {
    hazir: (c) => ortak(c, { ayr1: 6, ver: 6 }),
    a: (x) => F("stk2_teslim_al", TES(x.at1, 2, [{ ihtiyac_id: x.I1, tur: "tuketim", girilen_miktar: 4 }])),
    // A3-R2: malzemeli adımda tüketimsiz teslim yok — ikinci teslim de tüketim satırı taşır (1 × 2) + fire 2 = ustadan 4.
    b: (x) => F("stk2_teslim_al", TES(x.at1, 1, [{ ihtiyac_id: x.I1, tur: "tuketim", girilen_miktar: 2 }, { ihtiyac_id: x.I1, tur: "fire", girilen_miktar: 2 }])),
    sina: async (c, ra, rb, x) => [birKabul(ra, rb, "M2220"), `us ${await usta(c, x.at1)}`],
  });
  // ALG ↔ UST: alış kabulü yolda bağını bu işe tahsise çevirir ↔ aynı ihtiyaçtan UST (gerekçesiz).
  await cift("A3-K10 ALG (yolda 10 → bu işe tahsis) ↔ UST 10 gerekçesiz → ALG önce: ikisi kabul; UST önce: UST M2210, ALG kabul", {
    hazir: async (c) => {
      const x = await ortak(c);
      await c.query(`insert into siparisler (id, tip, siparis_no, cari_id, durum) values ('as-a3', 'Alış', 'AS-A3-1', 'inc-musteri', 'Onaylandı') on conflict (id) do nothing`);
      await c.query(`insert into siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, birim, ek) values ('kk-a3', 'as-a3', '${UE}', 'Ekran Bot', 'Siyah', '40', 10, 'Çift', $1::jsonb)`,
        [JSON.stringify({ stk2: { varyant_id: V.S40, birim_id: FX.B.cf } })]);
      const y = await cagir(c, "stk2_yolda_yaz", { istek: ist("yol"), satirlar: [{ alis_kalem_id: "kk-a3", ihtiyac_id: x.I1, yon: "bagla", girilen_miktar: 10 }] });
      if (!y.ok) throw new Error("K10 hazırlık YOL: " + y.ileti);
      return x;
    },
    a: () => F("stk2_kabul_yaz", { istek: ist("kbl"), tur: "siparisli", siparis_id: "as-a3", cari_id: "inc-musteri", depo_id: D.A,
      satirlar: [{ alis_kalem_id: "kk-a3", varyant_id: V.S40, kaynak: "sayim", kabul: { girilen_miktar: 10 } }] }),
    b: (x) => F("stk2_is_ver", VER(x.A1, PER.u1, 1, [{ ihtiyac_id: x.I1, depo_id: D.A, girilen_miktar: 10 }])),
    sina: async (c, ra, rb, x) => [ra.ok && (rb.ok || kodu(rb) === "M2210"), `${await ih(c, x.I1)}`],
  });
  await cift("A3-K11 İşi Ver geri alma ↔ Teslim Al (aynı iş) → biri kabul; geri önce: teslim M2207; teslim önce: geri M2252", {
    hazir: (c) => ortak(c, { ayr1: 6, ver: 6 }),
    a: (x) => F("stk2_uretim_geri_al", GERI(x.v1.s.islem_id)), b: (x) => F("stk2_teslim_al", TES(x.at1, 1, [{ ihtiyac_id: x.I1, tur: "tuketim", girilen_miktar: 2 }])),
    sina: async (c, ra, rb) => [[ra, rb].filter((y) => y.ok).length === 1 && [ra, rb].some((y) => ["M2207", "M2252", "M2250"].includes(kodu(y))), ""],
  });
  await cift("A3-K12 iş adedi: aynı adıma 15 ↔ 15 (üretim 20) → biri kabul, diğeri M2217; adımda verilmiş 15", {
    hazir: (c) => ortak(c), a: (x) => F("stk2_is_ver", VER(x.A1, PER.u1, 15)), b: (x) => F("stk2_is_ver", VER(x.A1, PER.u2, 15)),
    sina: async (c, ra, rb, x) => { const v = await deger(c, "select trim_scale(verilen)::text from stk2_uretim_adim_v where adim_id = $1", [x.A1]); return [birKabul(ra, rb, "M2217") && v === "15", `verilen ${v}`]; },
  });
  await cift("A3-K14 Teslim Al (kalan 5'in tamamı) ↔ iş verme iptali (aynı iş) → biri kabul, diğeri M2213 / M2219; teslim + iptal ≤ iş adedi", {
    hazir: (c) => ortak(c, { ayr1: 10, ver: 10 }), // A3-R2: 5'in teslimi tüketim 10 ister (sabit reçete 2)
    a: (x) => F("stk2_teslim_al", TES(x.at1, 5)), b: (x) => F("stk2_is_iptal", { istek: ist("ipt"), atama_id: x.at1, kalan_adet: 5, gerekce: "sınama: yarış" }),
    sina: async (c, ra, rb, x) => {
      const t = await tek(c, "select trim_scale(teslim_adet)::text t, trim_scale(iptal_adet)::text i, durum from stk2_atama where id = $1", [x.at1]);
      return [birKabul(ra, rb, "M2213", "M2219") && Number(t.t) + Number(t.i) === 5, `${t.t}+${t.i} ${t.durum}`];
    },
  });
  await cift("A3-K15 tamir verme (kesim kaynaklı 4) ↔ son adım teslimi (1, mamul) — stoğa girmemiş 4 → biri kabul, diğeri M2221; sonra tamirdeki ≤ stoğa girmemiş", {
    hazir: async (c) => {
      const x = await ortak(c);
      const [, A2] = await adimlar(c, "ur-1");
      const vk = await F_.ver(c, VER(x.A1, PER.u1, 10)), vd = await F_.ver(c, VER(A2, PER.u1, 10));
      x.atK = await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [vk.s.islem_id]);
      x.atD = await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [vd.s.islem_id]);
      await malzemeVer(c, x.atK, 10); await malzemeVer(c, x.atD, 10);
      const tk = await F_.tes(c, TES(x.atK, 10)), td = await F_.tes(c, TES(x.atD, 6, null, { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 6 }] }));
      if (!tk.ok || !td.ok) throw new Error("K15 hazırlık: " + (tk.ileti || td.ileti));
      return x;
    },
    a: (x) => F("stk2_is_ver", VER(x.A1, PER.u2, 4, null, { tamir_kaynak_atama_id: x.atK })),
    b: (x) => F("stk2_teslim_al", TES(x.atD, 1, null, { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 1 }] })),
    sina: async (c, ra, rb, x) => {
      const t = await tek(c, `select (select sum(teslim_adet) from stk2_atama where id = $1) k, (select sum(teslim_adet) from stk2_atama where id = $2) s,
        (select coalesce(sum(adet - iptal_adet - teslim_adet), 0) from stk2_atama where kaynak_atama_id = $1 and durum <> 'iptal') a`, [x.atK, x.atD]);
      return [birKabul(ra, rb, "M2221") && Number(t.a) <= Number(t.k) - Number(t.s), `kesim ${t.k} stok ${t.s} tamirde ${t.a}`];
    },
  });
  await cift("A3-K13 son adım Teslim Al geri alma ↔ mamulü kullanan ÇIK → biri kabul; ÇIK önce: geri M2250 (hiçbir fiş değişmez); geri önce: ÇIK ret", {
    hazir: async (c) => {
      const x = await ortak(c);
      const [, A2] = await adimlar(c, "ur-1"), [, I2] = await ihler(c, "ur-1");
      const w = await F_.ver(c, VER(A2, PER.u1, 5, [{ ihtiyac_id: I2, depo_id: D.A, girilen_miktar: 7.5 }], { gerekce: "g" }));
      if (!w.ok) throw new Error("K13 hazırlık VER: " + w.ileti);
      const at = await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [w.s.islem_id]);
      const t = await F_.tes(c, TES(at, 5, [{ ihtiyac_id: I2, tur: "tuketim", girilen_miktar: 7.5 }], { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 5 }] }));
      if (!t.ok) throw new Error("K13 hazırlık TES: " + t.ileti);
      x.ti = t.s.islem_id;
      return x;
    },
    a: (x) => F("stk2_uretim_geri_al", GERI(x.ti)), b: () => F("stk2_fis_yaz", CIK(V.S40, D.A, 15, N.fire)),
    sina: async (c, ra, rb, x) => {
      const ip = await deger(c, "select bool_and(f.iptal) = bool_or(f.iptal) from stk2_uretim_islem_fis x join stk2_fis f on f.id = x.fis_id where x.islem_id = $1", [x.ti]);
      return [[ra, rb].filter((y) => y.ok).length === 1 && [ra, rb].some((y) => ["M2250", "M2060", "M2101"].includes(kodu(y))) && ip === true, await depo(c, V.S40, D.A)];
    },
  });
}

// ════════════════ T — kısmi teslim: ustada kalan korunur, depoya yalnız gerçek iade döner ════════════════
async function grupT() {
  yaz("\n── T — kısmi teslim: her teslimden sonra ustada kalan = verilen − tüketim − fire; depo yalnız «geldi» işaretli iadeyle artar");
  const { c } = await kopya("t");
  const { D } = FX;
  // Depo hareketi sayısı + bakiye birlikte: teslimlerde depo satırı yazılmadığını ayrıca kanıtlar.
  const dz = async () => `${await depo(c, V.S40, D.A)} h${await deger(c, "select count(*)::int from stk2_hareket h join stk2_fis f on f.id = h.fis_id where h.varyant_id = $1 and h.depo_id = $2 and not f.iptal", [V.S40, D.A])}`;
  try {
    await F_.bas(c, BAS("ur-1", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 30 }] }));
    const [I1] = await ihler(c, "ur-1");
    const [A1] = await adimlar(c, "ur-1");
    const v = await F_.ver(c, VER(A1, PER.u1, 10, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 30 }]));
    const at = await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [v.s.islem_id]);
    const d0 = await dz();
    // A3-R: tüketim sabit reçeteden (S40 katsayı 2): 4 adet → 8; ustadan çıkan geri kalan fire.
    const t1 = await F_.tes(c, TES(at, 4, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 8 }, { ihtiyac_id: I1, tur: "fire", girilen_miktar: 4 }]));
    const d1 = await dz();
    const a1 = await tek(c, "select trim_scale(teslim_adet)::text t, durum from stk2_atama where id = $1", [at]);
    ok("A3-T1 kısmi teslim (4 / 10, tüketim 8 = sabit reçete 2 × 4, fire 4): ustada 30 − 12 = 18 kalır; depo bakiyesi ve depo hareketi değişmez; iş açık",
      t1.ok && (await usta(c, at)) === "18" && d1 === d0 && a1.t === "4" && a1.durum === "verildi", `${t1.ok ? "" : kisa(t1.ileti)} us ${await usta(c, at)} · ${d0} → ${d1} · ${a1.t} ${a1.durum}`);
    const t2 = await F_.tes(c, TES(at, 3, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 6 }, { ihtiyac_id: I1, tur: "fire", girilen_miktar: 1 }]));
    const d2 = await dz();
    ok("A3-T2 ikinci kısmi teslim (3, tüketim 6 + fire 1): ustada 11; fire depoya dönmez, depo yine değişmez",
      t2.ok && (await usta(c, at)) === "11" && d2 === d0, `${t2.ok ? "" : kisa(t2.ileti)} us ${await usta(c, at)} · ${d2}`);
    const ig = await F_.iad(c, IAD(at, [{ ihtiyac_id: I1, girilen_miktar: 5, depo_id: D.A, hedef: "serbest" }]));
    const d3 = await dz();
    ok("A3-T3 «geldi» işaretsiz iade ret (M2212): ustada 11, depo değişmez", kodu(ig) === "M2212" && (await usta(c, at)) === "11" && d3 === d0, `${kodu(ig)} ${d3}`);
    const ia = await F_.iad(c, IAD(at, [{ ihtiyac_id: I1, girilen_miktar: 5, depo_id: D.A, hedef: "serbest", geldi: true }]));
    const d4 = await dz();
    ok("A3-T4 gerçek iade 5 (geldi): ustada 6; depo tam 5 artar (bir hareket), ayrılmaz", ia.ok && (await usta(c, at)) === "6" && d4 === "75/0/75 h" + (Number(d0.split(" h")[1]) + 1),
      `${ia.ok ? "" : kisa(ia.ileti)} us ${await usta(c, at)} · ${d0} → ${d4}`);
    // A3-R2: malzemeli adımda tüketim satırı zorunlu (tüketimsiz teslim yalnız malzemesiz adımda). Ustada 6; sabit reçete 3 × 2 = 6.
    const t3 = await F_.tes(c, TES(at, 3, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 6 }]));
    const a3 = await tek(c, "select trim_scale(teslim_adet)::text t, durum, malzeme_hesabi m from stk2_atama where id = $1", [at]);
    ok("A3-T5 son teslim (3): ustada 0, iş teslim alındı; malzeme hesabı AYRI — kendiliğinden kapanmaz",
      t3.ok && (await usta(c, at)) === "0" && a3.t === "10" && a3.durum === "teslim_alindi" && a3.m === "acik" && (await dz()) === d4,
      `${t3.ok ? "" : kisa(t3.ileti)} ${a3.t} ${a3.durum} ${a3.m}`);
    ok("A3-T6 ihtiyaç satırı: tüketim 20, fire 5, iade 5, ustada 0; denetim temiz",
      (await ih(c, I1)) === "ih 40 ay 0 tv 30 fz 0 us 0 tk 20 fr 5 id 5 ek 15" && (await temizMi(c)).temiz, `${await ih(c, I1)} ${(await temizMi(c)).d}`);
  } finally { await c.end(); }
}

// ════════════════ R — tamir ↔ stoktaki mamul (kullanıcı kararı 12 Aralık): stoğa girmiş mamul tamire verilemez; dönüş ikinci giriş değil ════════════════
async function grupR() {
  yaz("\n── R — tamir yalnız stoğa girmemiş adetle; tamirdeki adet stoğa giremez; tamir dönüşü mamul girişi yazmaz; Σ MAM ≤ üretim adedi; engel M2257 = sonuç");
  const { c } = await kopya("r");
  const { D } = FX;
  const atm = async (r) => (r.ok ? deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]) : null);
  const mam = async () => Number(await deger(c, "select coalesce(sum(h.miktar), 0) from stk2_hareket h join stk2_fis f on f.id = h.fis_id where f.tur = 'MAM' and not f.iptal"));
  const mamFis = async () => Number(await deger(c, "select count(*) from stk2_fis where tur = 'MAM' and not iptal"));
  const anlik = async () => JSON.stringify((await c.query(`select (select count(*) from stk2_fis) f, (select count(*) from stk2_uretim_islem) i,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_atama t) a,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk_bakiye t) b,
    (select asama || proses_ilerleme::text || stoga_eklendi_mi from uretim where id = 'ur-1') e`)).rows[0]);
  const TESM = (at, n) => TES(at, n, null, { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: n }] });
  try {
    const b = await F_.bas(c, BAS("ur-1"));
    const [A1, A2] = await adimlar(c, "ur-1");
    const atK = await atm(await F_.ver(c, VER(A1, PER.u1, 20)));
    const atD = await atm(await F_.ver(c, VER(A2, PER.u1, 20)));
    await malzemeVer(c, atK, 20); await malzemeVer(c, atD, 20);
    const k1 = await F_.tes(c, TES(atK, 10));
    const d1 = await F_.tes(c, TESM(atD, 10));
    const s0 = await anlik();
    const r1 = await F_.ver(c, VER(A1, PER.u2, 1, null, { tamir_kaynak_atama_id: atK }));
    const r1b = await F_.ver(c, VER(A2, PER.u2, 1, null, { tamir_kaynak_atama_id: atD }));
    ok("A3-R1 kesim 10 teslim, dikim (son) 10 teslim = 10 mamul stokta: kesimden geçen her adet stokta → kesime tamir M2221 (stoğa girmemiş 0); son adım işine tamir M2221; hiçbir şey değişmez",
      b.ok && k1.ok && d1.ok && (await mam()) === 10 && kodu(r1) === "M2221" && /stoğa girmemiş 0/.test(r1.ileti) && kodu(r1b) === "M2221" && (await anlik()) === s0,
      `${kodu(r1)} ${kodu(r1b)} ${kisa(r1.ileti, 160)}`);
    const k2 = await F_.tes(c, TES(atK, 6));
    const r2 = await F_.ver(c, VER(A1, PER.u2, 4, null, { tamir_kaynak_atama_id: atK }));
    const atT = await atm(r2);
    const r2b = await F_.ver(c, VER(A1, PER.u2, 3, null, { tamir_kaynak_atama_id: atK }));
    ok("A3-R2 kesim 16, stokta 10 → stoğa girmemiş 6: tamir 4 kabul; üstüne 3 daha (7 > 6) M2221",
      k2.ok && r2.ok && kodu(r2b) === "M2221" && /açık tamir 7/.test(r2b.ileti), `${kodu(r2)} ${kodu(r2b)} ${kisa(r2b.ileti, 160)}`);
    const s1 = await anlik(), m1 = await mam();
    const d2 = await F_.tes(c, TESM(atD, 3));
    ok("A3-R3 tamirdeki adet stoğa giremez: açık tamir 4 iken son adım teslimi 3 (stoğa girmemiş 6 − 3 = 3 < 4) M2221 — mamul girişi dahil hiçbir şey kalmaz",
      kodu(d2) === "M2221" && (await anlik()) === s1 && (await mam()) === m1, `${kodu(d2)} ${kisa(d2.ileti, 160)}`);
    const d3 = await F_.tes(c, TESM(atD, 2));
    const mf0 = await mamFis(), m2 = await mam();
    const t1 = await F_.tes(c, TES(atT, 4, null, { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 4 }] }));
    const t2 = await F_.tes(c, TES(atT, 4));
    const kT = await deger(c, "select trim_scale(teslim_alinan)::text from stk2_uretim_adim_v where adim_id = $1", [A1]);
    ok("A3-R4 sınırda son adım teslimi 2 kabul (stoğa girmemiş 4 = açık tamir 4); tamir dönüşü mamul satırıyla M2216, satırsız kabul: MAM fişi / Σ MAM değişmez, kesimin teslim alınanı değişmez (16) — dönüş ikinci üretim girişi değil",
      d3.ok && kodu(t1) === "M2216" && t2.ok && esit(t2.s.fisler || [], []) && (await mamFis()) === mf0 && (await mam()) === m2 && m2 === 12 && kT === "16",
      `${kodu(d3)} ${kodu(t1)} ${kodu(t2)} MAM ${m2} kesim ${kT}`);
    const d4 = await F_.tes(c, TESM(atD, 4));
    const s2 = await anlik();
    const gv = await tek(c, "select geri_alinabilir g, engeller e from stk2_uretim_geri_v where islem_id = $1", [t2.s.islem_id]);
    const g1 = await F_.geri(c, GERI(t2.s.islem_id));
    const sonNo = d4.ok ? d4.s.fisler.find((f) => f.tur === "MAM").no : "?";
    ok("A3-R5 tamir dönüşünden sonra 4 adet daha stoğa girdi (16): tamir dönüşünün geri alınması tamiri yeniden açar, tamirde 4 > stoğa girmemiş 0 → M2257; görünüm aynı engeli ve stoğa sokan son teslimin MAM fişini gösterir; hiçbir şey değişmez",
      d4.ok && kodu(g1) === "M2257" && gv.g === false && gv.e[0].kod === "M2257" && gv.e.some((x) => x.belge === sonNo) && String(g1.ileti).includes(sonNo) && (await anlik()) === s2,
      `${kodu(d4)} ${kodu(g1)} ${JSON.stringify(gv && gv.e).slice(0, 200)}`);
    // Kesim teslimi geri alınırsa (T(k) düşer) açık tamir stoğa girmiş adede taşar → M2257.
    const r3 = await F_.ver(c, VER(A1, PER.u2, 1, null, { tamir_kaynak_atama_id: atK }));
    const k3 = await F_.tes(c, TES(atK, 4));
    const r4 = await F_.ver(c, VER(A1, PER.u2, 3, null, { tamir_kaynak_atama_id: atK }));
    const gk = await F_.geri(c, GERI(k3.s.islem_id));
    ok("A3-R6 kesim 16 = stokta 16: tamir 1 ret M2221; kesim +4 (20) → tamir 3 kabul (stoğa girmemiş 4); kesimin bu teslimi geri alınırsa tamirdeki 3 > stoğa girmemiş 0 → M2257",
      kodu(r3) === "M2221" && k3.ok && r4.ok && kodu(gk) === "M2257", `${kodu(r3)} ${kodu(k3)} ${kodu(r4)} ${kodu(gk)} ${kisa(gk.ileti, 160)}`);
    const atT2 = await atm(r4);
    const ip = await F_.ipt(c, { istek: ist("ipt"), atama_id: atT2, aciklama: "tamire gerek kalmadı" });
    const d5 = await F_.tes(c, TESM(atD, 2));
    const gi = await F_.geri(c, GERI(ip.s.islem_id));
    ok("A3-R7 tamirin kalanı (3) iş verme iptaliyle kapanınca yer açılır, son adım 2 adet daha stoğa alır (stoğa girmemiş 2); iptalin geri alınması tamiri yeniden açar, 3 > 2 → M2257",
      ip.ok && d5.ok && kodu(gi) === "M2257", `${kodu(ip)} ${kodu(d5)} ${kodu(gi)} ${kisa(gi.ileti, 160)}`);
    const d6 = await F_.tes(c, TESM(atD, 2));
    const d7 = await F_.tes(c, TESM(atD, 1));
    const r5 = await F_.ver(c, VER(A1, PER.u2, 1, null, { tamir_kaynak_atama_id: atK }));
    ok("A3-R8 Σ MAM üretim adedini (20) aşamaz: son adımın 20'si teslim, fazlası ret; tüm adet stokta → kesime tamir M2221",
      d6.ok && kodu(d7) !== "KABUL" && (await mam()) === 20 && kodu(r5) === "M2221", `${kodu(d6)} ${kodu(d7)} MAM ${await mam()} ${kodu(r5)}`);
    const isl = (await c.query("select islem_id, geri_alinabilir g, engeller e from stk2_uretim_geri_v where uretim_id = 'ur-1' and not iptal order by olusturma")).rows;
    const uyusmaz = [];
    for (const x of isl) {
      await c.query("begin");
      const r = await cagirTx(c, "stk2_uretim_geri_al", GERI(x.islem_id));
      await c.query("rollback");
      if (r.ok !== x.g || (!r.ok && (x.e.length === 0 || x.e[0].kod !== r.kod))) uyusmaz.push(`${x.islem_id}:${x.g}/${kodu(r)}`);
    }
    const tz = await temizMi(c);
    ok(`A3-R9 engel görünümü gerçek geri alma sonucuyla birebir (${isl.length} işlem; M2257 dahil); denetim temiz`,
      isl.length >= 10 && uyusmaz.length === 0 && isl.some((x) => x.e.some((y) => y.kod === "M2257")) && tz.temiz, `${uyusmaz.join(" ")} ${tz.d}`);
  } finally { await c.end(); }
}

// ════════════════ Z — kaynak bağı: mamul girişini kullanan fiş, sonradan yeni mal gelse de girişin geri alınmasını engeller ════════════════
async function grupZ() {
  yaz("\n── Z — kaynak bağı (kullanıcı kararı 12 Aralık): karar toplam bakiye yeterliliğiyle değil, girişi tüketen fişin bağıyla verilir");
  const { c } = await kopya("z");
  const { D, N } = FX;
  const atm = async (r) => (r.ok ? deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]) : null);
  const dq = async (d) => Number(await deger(c, "select coalesce(sum(miktar), 0) from stk_bakiye where varyant_id = $1 and depo_id = $2", [V.S40, d]));
  const serbest = async (d) => Number(await deger(c, "select coalesce(sum(serbest), 0) from stk2_ayirma_oneri_v where varyant_id = $1 and depo_id = $2", [V.S40, d]));
  const anlik = async () => JSON.stringify((await c.query(`select (select count(*) from stk2_fis where iptal) fi, (select count(*) from stk2_uretim_islem where iptal) ii,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk_bakiye t) b,
    (select count(*) from stk_kaynak_bag where cozuldu) kb`)).rows[0]);
  // Bir MAM fişinin girişini besleyen bağlar: hangi fiş, ne kadar (açık bağlar).
  const baglar = async (mamFis) => (await c.query(`select fc.no, fc.tur, trim_scale(sum(k.miktar))::text m from stk_kaynak_bag k
    join stk2_hareket hg on hg.id = k.giris_hareket_id join stk2_hareket hc on hc.id = k.cikis_hareket_id join stk2_fis fc on fc.id = hc.fis_id
    where hg.fis_id = $1 and not k.cozuldu group by 1, 2 order by 1`, [mamFis])).rows;
  try {
    // Hazırlık: Depo C'de S40 hiç yok. ur-1: kesim 5 → dikim (son) 5 teslim, mamul 5 Depo C'ye.
    await F_.bas(c, BAS("ur-1"));
    const [A1, A2] = await adimlar(c, "ur-1");
    const atK = await atm(await F_.ver(c, VER(A1, PER.u1, 10))); await malzemeVer(c, atK, 10);
    const atD = await atm(await F_.ver(c, VER(A2, PER.u1, 10))); await malzemeVer(c, atD, 10);
    await F_.tes(c, TES(atK, 10));
    const c0 = await dq(D.C);
    const t1 = await F_.tes(c, TES(atD, 5, null, { mamul: [{ varyant_id: V.S40, depo_id: D.C, girilen_miktar: 5 }] }));
    const mf1 = t1.ok ? t1.s.fisler.find((f) => f.tur === "MAM") : {};
    const ck = await fis(c, CIK(V.S40, D.C, 5, N.fire));
    const gr = await fis(c, GIR(V.S40, D.C, 5));
    const s0 = await anlik();
    const bag = await baglar(mf1.fis_id);
    const gv = await tek(c, "select geri_alinabilir g, engeller e from stk2_uretim_geri_v where islem_id = $1", [t1.s.islem_id]);
    const g1 = await F_.geri(c, GERI(t1.s.islem_id));
    ok("A3-Z1 MAM 5 → ÇIK 5 onu tüketir → sonra GİR 5 gelir: depoda 5 ve serbest 5 (toplam bakiye geri almaya YETERLİ) ama geri alma M2250 — engel ÇIK fişinin bağı, GİR fişi engel değil; hiçbir şey değişmez",
      c0 === 0 && t1.ok && ck.ok && gr.ok && (await dq(D.C)) === 5 && (await serbest(D.C)) === 5
      && bag.length === 1 && bag[0].no === ck.s.no && bag[0].m === "5"
      && kodu(g1) === "M2250" && String(g1.ileti).includes(ck.s.no) && !String(g1.ileti).includes(gr.s.no)
      && gv.g === false && gv.e.every((x) => x.kod === "M2250" && x.belge === ck.s.no) && /fişinde kullanıldı/.test(gv.e[0].aciklama)
      && (await anlik()) === s0,
      `depo ${await dq(D.C)} serbest ${await serbest(D.C)} bağ ${JSON.stringify(bag)} · ${kodu(g1)} ${kisa(g1.ileti, 160)} · ${JSON.stringify(gv && gv.e)}`);
    // Kısmi FIFO: eski stok 3 + MAM 5; ÇIK 5 önce eski 3'ü, sonra MAM'dan 2'yi bağlar. Sonra GİR 10 → toplam bol, yine engel.
    const ckB = await fis(c, CIK(V.S40, D.B, await dq(D.B), N.fire));
    const g3a = await fis(c, GIR(V.S40, D.B, 3));
    const t2 = await F_.tes(c, TES(atD, 5, null, { mamul: [{ varyant_id: V.S40, depo_id: D.B, girilen_miktar: 5 }] }));
    const mf2 = t2.ok ? t2.s.fisler.find((f) => f.tur === "MAM") : {};
    const ck2 = await fis(c, CIK(V.S40, D.B, 5, N.fire));
    const gr2 = await fis(c, GIR(V.S40, D.B, 10));
    const bag2 = await baglar(mf2.fis_id);
    const g2 = await F_.geri(c, GERI(t2.s.islem_id));
    ok("A3-Z2 kısmi: Depo B'de eski 3 + MAM 5; ÇIK 5 en eski girişten (3) başlar, MAM'dan 2 bağlar; sonra GİR 10 (depoda 13): MAM teslimi yine geri alınamaz (M2250, ÇIK fişi)",
      ckB.ok && g3a.ok && t2.ok && ck2.ok && gr2.ok && (await dq(D.B)) === 13 && bag2.length === 1 && bag2[0].no === ck2.s.no && bag2[0].m === "2"
      && kodu(g2) === "M2250" && String(g2.ileti).includes(ck2.s.no), `${JSON.stringify(bag2)} ${kodu(g2)} ${kisa(g2.ileti, 160)}`);
    // Tüketen fiş geri alınınca bağ çözülür → mamul girişi geri alınabilir (engel tek nedeni bağdı).
    const cg = await cagir(c, "stk2_geri_al", { istek: ist("a1g"), fis_id: ck.s.fis_id });
    const gv2 = await tek(c, "select geri_alinabilir g from stk2_uretim_geri_v where islem_id = $1", [t1.s.islem_id]);
    const g4 = await F_.geri(c, GERI(t1.s.islem_id));
    ok("A3-Z3 tüketen ÇIK geri alınınca bağ çözülür: görünüm «alınabilir», MAM teslimi geri alınır; Depo C'de yalnız sonradan gelen GİR 5 kalır",
      cg.ok && gv2.g === true && g4.ok && (await dq(D.C)) === 5 && (await baglar(mf1.fis_id)).length === 0, `${kodu(cg)} ${gv2.g} ${kodu(g4)} depo ${await dq(D.C)}`);
    const tz = await temizMi(c);
    ok("A3-Z4 denetim temiz (A1 kaynak bağı denetimleri D3–D6 dahil)", tz.temiz, tz.d);
  } finally { await c.end(); }
}

// ════════════════ H — sağlam / iptal / açık / eksik ayrı; eksik sessizce tamamlanmış sayılmaz ════════════════
async function grupH() {
  yaz("\n── H — sağlam, iptal edilen, açık kalan ve eksik ayrı sayılar; iş verme iptali eksiği kapatmaz; tamamlanma yalnız sağlam ≥ üretim adedi");
  const { c } = await kopya("h");
  const { D } = FX;
  const atm = async (r) => (r.ok ? deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]) : null);
  const av = async (a) => tek(c, `select trim_scale(verilen)::text v, trim_scale(teslim_alinan)::text t, trim_scale(iptal_edilen)::text i,
    trim_scale(acik_kalan)::text a, trim_scale(eksik)::text e, trim_scale(verilebilir)::text k, tamamlanma is not null tm from stk2_uretim_adim_v where adim_id = $1`, [a]);
  const uv = async () => tek(c, `select uretim_durumu d, trim_scale(saglam)::text s, trim_scale(son_adim_acik)::text a, trim_scale(eksik)::text e
    from stk2_uretim_v where uretim_id = 'ur-1'`);
  const eski = async () => tek(c, "select asama, stoga_eklendi_mi s from uretim where id = 'ur-1'");
  const TESM = (at, n) => TES(at, n, null, { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: n }] });
  try {
    await F_.bas(c, BAS("ur-1"));
    const [A1, A2] = await adimlar(c, "ur-1");
    const k1 = await atm(await F_.ver(c, VER(A1, PER.u1, 20))); await malzemeVer(c, k1, 20);
    await F_.tes(c, TES(k1, 12));
    const a0 = await av(A1);
    ok("A3-H1 kesim iş 20, teslim 12: sağlam 12, açık 8, iptal 0, eksik 8 — ayrı sütunlar", a0.t === "12" && a0.a === "8" && a0.i === "0" && a0.e === "8" && !a0.tm, JSON.stringify(a0));
    const ip = await F_.ipt(c, { istek: ist("ipt"), atama_id: k1, aciklama: "kalan yapılmayacak" });
    const a1 = await av(A1);
    ok("A3-H2 kalan 8 iş verme iptaliyle kapanır: sağlam 12, iptal 8, açık 0, eksik 8 (iptal eksiği KAPATMAZ), verilebilir 8, adım TAMAMLANMADI",
      ip.ok && a1.t === "12" && a1.i === "8" && a1.a === "0" && a1.e === "8" && a1.k === "8" && !a1.tm, JSON.stringify(a1));
    const d1 = await atm(await F_.ver(c, VER(A2, PER.u1, 12))); await malzemeVer(c, d1, 12);
    const t1 = await F_.tes(c, TESM(d1, 12));
    const u1 = await uv(), e1 = await eski();
    ok("A3-H3 son adım 12'nin hepsi teslim: üretim sağlam 12, son adım açık 0, eksik 8 → «suruyor», eski aşama Tamamlandı DEĞİL, stoğa eklendi işareti yok",
      t1.ok && u1.s === "12" && u1.a === "0" && u1.e === "8" && u1.d === "suruyor" && e1.asama !== "Tamamlandı" && e1.s === false, `${JSON.stringify(u1)} ${JSON.stringify(e1)}`);
    const k2 = await atm(await F_.ver(c, VER(A1, PER.u2, 8))); await malzemeVer(c, k2, 8);
    await F_.tes(c, TES(k2, 8));
    const d2 = await atm(await F_.ver(c, VER(A2, PER.u2, 8))); await malzemeVer(c, d2, 8);
    const t2 = await F_.tes(c, TESM(d2, 8));
    const u2 = await uv(), a2 = await av(A1), e2 = await eski();
    ok("A3-H4 eksik 8 yeni işle üretilince tamamlanır: sağlam 20, eksik 0, «tamamlandi», eski aşama Tamamlandı; kesimde iptal 8 ayrı sayı olarak kalır (sağlama karışmaz)",
      t2.ok && u2.s === "20" && u2.e === "0" && u2.d === "tamamlandi" && e2.asama === "Tamamlandı" && a2.t === "20" && a2.i === "8" && a2.e === "0" && a2.tm,
      `${JSON.stringify(u2)} ${JSON.stringify(a2)}`);
    const tz = await temizMi(c);
    ok("A3-H5 denetim temiz", tz.temiz, tz.d);
  } finally { await c.end(); }
}

// ════════════════ D — hurda: sağlamdan ayrı, gerekçe + fiziksel akıbet, hammadde ikinci kez düşmez, kapasite açmaz ════════════════
async function grupD() {
  yaz("\n── D — hurda (Teslim Al): sağlam / hurda / açık ayrı; gerekçe + akıbet zorunlu; stok / usta satırı ve mamul girişi yok (hammadde yalnız TÜK ile bir kez); kapasite açmaz; geri alma");
  const { c } = await kopya("d");
  const { D } = FX;
  const atm = async (r) => (r.ok ? deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]) : null);
  const fiz = async () => Number(await deger(c, `select (select coalesce(sum(miktar), 0) from stk_bakiye where varyant_id = $1)
    + (select coalesce(sum(miktar), 0) from stk2_usta_bakiye where varyant_id = $1)`, [V.S40]));
  const satirSay = async () => (await tek(c, "select (select count(*) from stk2_hareket) h, (select count(*) from stk2_usta_hareket) u, (select count(*) from stk_tahsis) t, (select count(*) from stk2_fis) f"));
  const atv = async (a) => tek(c, "select trim_scale(teslim_adet)::text t, trim_scale(hurda_adet)::text h, trim_scale(iptal_adet)::text i, trim_scale(acik_kalan)::text a, durum from stk2_atama_v where atama_id = $1", [a]);
  const av = async (a) => tek(c, `select trim_scale(teslim_alinan)::text t, trim_scale(hurda)::text h, trim_scale(iptal_edilen)::text i, trim_scale(acik_kalan)::text a,
    trim_scale(eksik)::text e, trim_scale(verilebilir)::text k from stk2_uretim_adim_v where adim_id = $1`, [a]);
  const uv = async () => tek(c, `select uretim_durumu d, trim_scale(planlanan)::text p, trim_scale(saglam)::text s, trim_scale(hurda)::text h, trim_scale(eksik)::text e,
    trim_scale(uretilmeyen)::text n, trim_scale(son_adim_acik)::text a from stk2_uretim_v where uretim_id = 'ur-1'`);
  const mam = async () => Number(await deger(c, "select coalesce(sum(h.miktar), 0) from stk2_hareket h join stk2_fis f on f.id = h.fis_id where f.tur = 'MAM' and not f.iptal"));
  const anlik = async () => JSON.stringify((await c.query(`select (select count(*) from stk2_fis) f, (select count(*) from stk2_uretim_islem) i, (select count(*) from stk2_uretim_hurda) hr,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_atama t) a, (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk_bakiye t) b`)).rows[0]);
  try {
    await F_.bas(c, BAS("ur-1", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 40 }] }));
    const [I1] = await ihler(c, "ur-1");
    const [A1, A2] = await adimlar(c, "ur-1");
    const k1 = await atm(await F_.ver(c, VER(A1, PER.u1, 20, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 40 }])));
    const f0 = await fiz(), dp0 = await depo(c, V.S40, D.A);
    // A3-R: işlenen 17 (sağlam 15 + hurda 2) × sabit reçete 2 = tüketim 34.
    const t1 = await F_.tes(c, TES(k1, 15, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 34 }], HURDA(2)));
    const h1 = t1.ok ? await tek(c, `select trim_scale(h.adet)::text n, h.gerekce g, v.durum_id || '@' || v.konum_depo_id || ':' || v.son_aciklama || '#' || v.hareket_sayisi k,
      h.atama_id a, h.adim_id d from stk2_uretim_hurda h join stk2_hurda_v v on v.hurda_islem_id = h.islem_id where h.islem_id = $1`, [t1.s.islem_id]) : {};
    const a1 = await atv(k1);
    ok("A3-D1 Teslim Al kesim: sağlam 15 + hurda 2 (gerekçe + durum tanımı + konum deposu: ilk akıbet hareketi) + tüketim 34 (sabit reçete: işlenen 17 × 2) — yalnız TÜK fişi (MAM yok, hurda için stok satırı yok); fiziksel toplam yalnız TÜK kadar (34) azalır, depo değişmez; iş açık 3",
      t1.ok && esit(t1.s.fisler.map((f) => f.tur), ["TUK"]) && f0 - (await fiz()) === 34 && (await depo(c, V.S40, D.A)) === dp0
      && h1.n === "2" && h1.g === "dikiş kayması" && h1.k === `${FX.HD.ayr}@${D.C}:atölyede bekliyor#1` && h1.a === k1 && h1.d === A1
      && a1.t === "15" && a1.h === "2" && a1.a === "3" && (await ih(c, I1)) === "ih 40 ay 0 tv 40 fz 0 us 6 tk 34 fr 0 id 0 ek 0",
      `${t1.ok ? "" : kisa(t1.ileti)} ${JSON.stringify(a1)} fiz ${f0}→${await fiz()} ${await ih(c, I1)}`);
    const s0 = await satirSay(), f1 = await fiz();
    const t2 = await F_.tes(c, TES(k1, 0, null, HURDA(1)));
    const s1 = await satirSay(), a2 = await av(A1);
    // A3-R2 (8. tur): hurda adedi de işlenendir; malzemeli adımda yalnız-hurda teslimi de sabit reçetenin tüketimini ister (1 × 2 = 2).
    // Eskiden bu teslim satırsız geçiyordu ("unutulmuş satır" açığı). Hurda için AYRICA stok satırı yazılmaz: tek fiş TÜK, düşen yalnız 2.
    ok("A3-D2 yalnız hurda (sağlam 0, hurda 1): malzemeli adımda tüketim 2 (işlenen 1 × 2) — tek TÜK fişi, hurda için ayrıca stok / tahsis satırı YOK, fiziksel toplam yalnız 2 azalır; adım: sağlam 15, hurda 3, açık 2, eksik 5",
      t2.ok && esit(t2.s.fisler.map((f) => f.tur), ["TUK"]) && Number(s1.f) === Number(s0.f) + 1 && Number(s1.t) === Number(s0.t) && f1 - (await fiz()) === 2
      && a2.t === "15" && a2.h === "3" && a2.a === "2" && a2.e === "5",
      `${t2.ok ? "" : kisa(t2.ileti)} ${JSON.stringify(s0)} ${JSON.stringify(s1)} ${JSON.stringify(a2)}`);
    const x0 = await anlik();
    const e1 = await F_.tes(c, TES(k1, 1, null, { hurda_adet: 1 }));
    const e2 = await F_.tes(c, TES(k1, 1, null, { hurda_adet: 1, hurda_gerekce: "kırık" })); // durum tanımı yok
    const e3 = await F_.tes(c, TES(k1, 1, null, { hurda_gerekce: "kırık" }));
    const e4 = await F_.tes(c, TES(k1, 2, null, HURDA(1)));
    ok("A3-D3 hurda gerekçesiz / durumsuz M2223; hurda 0 iken gerekçe M2223; sağlam + hurda işin açık kalanını aşarsa M2213 — hiçbir şey değişmez",
      kodu(e1) === "M2223" && kodu(e2) === "M2223" && kodu(e3) === "M2223" && kodu(e4) === "M2213" && (await anlik()) === x0,
      `${kodu(e1)} ${kodu(e2)} ${kodu(e3)} ${kodu(e4)} ${kisa(e4.ileti, 120)}`);
    const v1 = await F_.ver(c, VER(A1, PER.u2, 1));
    const ip = await F_.ipt(c, { istek: ist("ipt"), atama_id: k1, aciklama: "kalan yapılmayacak" });
    const a3 = await av(A1);
    ok("A3-D4 hurda kapasite AÇMAZ: adımda 20 verilmiş (15 sağlam + 3 hurda + 2 açık) → yeni iş 1 M2217; kalan 2 iş verme iptaliyle kapanınca verilebilir 2 (yalnız iptal açar), hurda 3 ayrı kalır",
      kodu(v1) === "M2217" && ip.ok && a3.k === "2" && a3.h === "3" && a3.i === "2" && a3.a === "0", `${kodu(v1)} ${kodu(ip)} ${JSON.stringify(a3)}`);
    const tm = await atm(await F_.ver(c, VER(A1, PER.u2, 1, null, { tamir_kaynak_atama_id: k1 })));
    const e5 = await F_.tes(c, TES(tm, 0, null, HURDA(1)));
    const t5 = await F_.tes(c, TES(tm, 1));
    ok("A3-D5 tamir işinde hurda kaydı M2222 (kaynak adımın sağlam sayısını bozar; yol tasarlanmadı); tamir normal teslimle kapanır",
      !!tm && kodu(e5) === "M2222" && t5.ok, `${kodu(e5)} ${kodu(t5)}`);
    const d1 = await atm(await F_.ver(c, VER(A2, PER.u1, 15))); await malzemeVer(c, d1, 15);
    const e6 = await F_.tes(c, TES(d1, 12, null, { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 13 }], ...HURDA(1) }));
    const t6 = await F_.tes(c, TES(d1, 12, null, { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 12 }], ...HURDA(1) }));
    const u6 = await uv(), es6 = await tek(c, "select asama, stoga_eklendi_mi s from uretim where id = 'ur-1'");
    ok("A3-D6 son adım: sağlam 12 + hurda 1 → mamul girişi yalnız sağlam kadar (13 girilirse M2216; 12 kabul, Σ MAM 12); üretim: planlanan 20, sağlam 12, hurda 4, eksik 8, üretilmeyen 4, son adım açık 2 — «suruyor», eski aşama Tamamlandı DEĞİL",
      kodu(e6) === "M2216" && t6.ok && esit(t6.s.fisler.map((f) => f.tur), ["TUK", "MAM"]) && (await mam()) === 12
      && u6.p === "20" && u6.s === "12" && u6.h === "4" && u6.e === "8" && u6.n === "4" && u6.a === "2" && u6.d === "suruyor" && es6.asama !== "Tamamlandı" && es6.s === false,
      `${kodu(e6)} ${kodu(t6)} ${JSON.stringify(u6)} ${JSON.stringify(es6)}`);
    const g6 = await F_.geri(c, GERI(t6.s.islem_id));
    const ad1 = await atv(d1);
    const g2 = await F_.geri(c, GERI(t2.s.islem_id));
    const ak1 = await atv(k1), u7 = await uv();
    const hk = await tek(c, "select count(*)::int n, count(*) filter (where not e.iptal)::int g from stk2_uretim_hurda h join stk2_uretim_islem e on e.id = h.islem_id");
    ok("A3-D7 geri alma sağlamı ve hurdayı BİRLİKTE geri alır: son adım (12 + 1) → MAM 0, iş açık 15; yalnız hurda teslimi → kesim hurda 2; hurda kaydı satırı kalır ama işlemle geçersiz (3 kayıt, 1 geçerli); üretim hurda 2",
      g6.ok && (await mam()) === 0 && ad1.t === "0" && ad1.h === "0" && ad1.a === "15" && g2.ok && ak1.h === "2" && hk.n === 3 && hk.g === 1 && u7.h === "2",
      `${kodu(g6)} ${kodu(g2)} ${JSON.stringify(ad1)} ${JSON.stringify(ak1)} ${JSON.stringify(hk)} ${JSON.stringify(u7)}`);
    const isl = (await c.query("select islem_id, geri_alinabilir g, engeller e from stk2_uretim_geri_v where uretim_id = 'ur-1' and not iptal order by olusturma")).rows;
    const uyusmaz = [];
    for (const x of isl) {
      await c.query("begin");
      const r = await cagirTx(c, "stk2_uretim_geri_al", GERI(x.islem_id));
      await c.query("rollback");
      if (r.ok !== x.g || (!r.ok && (x.e.length === 0 || x.e[0].kod !== r.kod))) uyusmaz.push(`${x.islem_id}:${x.g}/${kodu(r)}`);
    }
    const tz = await temizMi(c);
    const kodlar = (await c.query("select string_agg(kod, ',' order by kod) s from stk2_a3_denetim_v where kod in ('U9', 'U14')")).rows[0].s;
    ok(`A3-D8 engel görünümü gerçek geri alma sonucuyla birebir (${isl.length} işlem); denetim temiz (U9 teslim + hurda + iptal ≤ iş, U14 hurda kaydı = iş sayacı dahil)`,
      isl.length >= 6 && uyusmaz.length === 0 && tz.temiz && kodlar === "U14,U9", `${uyusmaz.join(" ")} ${kodlar} ${tz.d}`);
  } finally { await c.end(); }
}

// ════════════════ C — üretimi eksikle kapat: ayrı yetki, gerekçe, sayılar, "Tamamlandı" değil, malzeme hesabı ayrı, uyumluluk görünümü ════════════════
async function grupC() {
  yaz("\n── C — eksikle kapat: ayrı yetki (teslim_al yetmez), gerekçe + kullanıcı + sunucu zamanı + sayılar; açık iş varken ret; bayat ekran reddi; «Eksikle kapandı» ≠ Tamamlandı; malzeme hesabı kapanmaz; uyumluluk görünümü; geri alma");
  const { db, c } = await kopya("c");
  const { D } = FX;
  const atm = async (r) => (r.ok ? deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]) : null);
  const uv = async () => tek(c, `select uretim_durumu d, tamamlanma is not null tm, eksikle_kapanma is not null ek, trim_scale(planlanan)::text p, trim_scale(saglam)::text s,
    trim_scale(hurda)::text h, trim_scale(eksik)::text e, trim_scale(uretilmeyen)::text n, trim_scale(son_adim_acik)::text a, malzeme_hesabi m from stk2_uretim_v where uretim_id = 'ur-1'`);
  const lv = async () => tek(c, "select liste_asama l, kapali k, aktif a, tamamlandi t from stk2_uretim_liste_v where uretim_id = 'ur-1'");
  const eski = async () => tek(c, "select asama, stoga_eklendi_mi s, proses_ilerleme p from uretim where id = 'ur-1'");
  const anlik = async () => JSON.stringify((await c.query(`select (select count(*) from stk2_fis) f, (select count(*) from stk2_uretim_islem) i, (select count(*) from stk2_uretim_kapanis) k,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_atama t) a, (select asama || stoga_eklendi_mi from uretim where id = 'ur-1') u`)).rows[0]);
  const stok = async () => JSON.stringify((await c.query(`select (select count(*) from stk2_fis) f, (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk_bakiye t) b,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_usta_bakiye t) u, (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_tahsis_bakiye t) t,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from siparisler t) s`)).rows[0]);
  try {
    await F_.bas(c, BAS("ur-1", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 40 }] }));
    const [I1] = await ihler(c, "ur-1");
    const [A1, A2] = await adimlar(c, "ur-1");
    const k1 = await atm(await F_.ver(c, VER(A1, PER.u1, 20, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 40 }])));
    // A3-R2 (8. tur): sabit reçete işlenen 20 (18 + hurda 2) için tüketim TAM 40 ister (eskiden satırsız + fire 36 geçiyordu — malzemeli
    // adımda tüketimsiz teslim artık yok). Senaryo ustada 4 kalmasını ister: işe 4 ek malzeme (fazla, gerekçeli) verilir, tüketim 40.
    const ek4 = await ekMalzeme(c, k1, I1, 4);
    if (!ek4.ok) throw new Error(`C fikstürü: ek malzeme ${ek4.kod} ${ek4.ileti}`);
    await F_.tes(c, TES(k1, 18, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 40 }], HURDA(2)));
    const d1 = await atm(await F_.ver(c, VER(A2, PER.u1, 18))); await malzemeVer(c, d1, 18);
    const td = await F_.tes(c, TES(d1, 15, null, { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 15 }], ...HURDA(1) }));
    const x0 = await anlik();
    const c1 = await F_.ek(c, EK("ur-1", 15, 3, 2));
    ok("A3-C1 dikimde açık iş (2) varken eksikle kapat M2261 — açık iş adım + kimlikle sayılır, hiçbir şey değişmez",
      td.ok && kodu(c1) === "M2261" && String(c1.ileti).includes("adım 2") && String(c1.ileti).includes(d1) && (await anlik()) === x0, `${kodu(c1)} ${kisa(c1.ileti, 160)}`);
    const ip = await F_.ipt(c, { istek: ist("ipt"), atama_id: d1, aciklama: "kalan 2 yapılmayacak" });
    const u2 = await uv();
    ok("A3-C2 kalan 2 iptal: planlanan 20, sağlam 15, hurda 3 (kesim 2 + dikim 1), eksik 5, üretilmeyen 2, açık 0 — «suruyor» (iptal ve hurda eksiği kapatmaz)",
      ip.ok && u2.p === "20" && u2.s === "15" && u2.h === "3" && u2.e === "5" && u2.n === "2" && u2.a === "0" && u2.d === "suruyor", JSON.stringify(u2));
    const s0 = await stok(), x1 = await anlik();
    const y1 = await oturumla(c, KUL.urt, "stk2_uretim_eksikle_kapat", EK("ur-1", 15, 3, 2));
    const y2 = await oturumla(c, KUL.tes, "stk2_uretim_eksikle_kapat", EK("ur-1", 15, 3, 2));
    const y3 = await oturumla(c, KUL.kap, "stk2_uretim_eksikle_kapat", EK("ur-1", 15, 3, 2), { surumBasligi: false });
    ok("A3-C3 yetki: başlat + malzeme ver + teslim al yetkili kullanıcı 42501, yalnız teslim al yetkili 42501 (Teslim Al eksikle kapatmayı SAĞLAMAZ); ayrı yetkili ama sürüm başlıksız istemci AT001 — hiçbir şey değişmez",
      kodu(y1) === "42501" && kodu(y2) === "42501" && kodu(y3) === "AT001" && (await anlik()) === x1, `${kodu(y1)} ${kodu(y2)} ${kodu(y3)} ${kisa(y3.ileti, 100)}`);
    const z1 = await oturumla(c, KUL.kap, "stk2_uretim_eksikle_kapat", EK("ur-1", 15, 3, 2, { gerekce: "  " }));
    const z2 = await oturumla(c, KUL.kap, "stk2_uretim_eksikle_kapat", EK("ur-1", 14, 3, 3));
    const z3 = await oturumla(c, KUL.kap, "stk2_uretim_eksikle_kapat", { istek: ist("eks"), uretim_id: "ur-1", gerekce: "x", saglam_adet: 15, hurda_adet: 3 });
    ok("A3-C4 gerekçesiz M2015; ekranın sayıları sunucununkinden farklı (bayat ekran) M2263 — ileti ekran ve sunucu sayılarını birlikte verir; sayı eksik M2015 — hiçbir şey değişmez",
      kodu(z1) === "M2015" && kodu(z2) === "M2263" && /sunucu: sağlam 15, hurda 3, üretilmeyen 2/.test(z2.ileti) && kodu(z3) === "M2015" && (await anlik()) === x1,
      `${kodu(z1)} ${kodu(z2)} ${kodu(z3)} ${kisa(z2.ileti, 200)}`);
    const k5 = await oturumla(c, KUL.kap, "stk2_uretim_eksikle_kapat", EK("ur-1", 15, 3, 2));
    const u5 = await uv(), e5 = await eski();
    const kr = k5.ok ? await tek(c, `select trim_scale(planlanan)::text p, trim_scale(saglam)::text s, trim_scale(hurda)::text h, trim_scale(uretilmeyen)::text n, gerekce g,
      olusturan::text o, olusturma <= now() and olusturma > now() - interval '1 minute' z from stk2_uretim_kapanis where islem_id = $1`, [k5.s.islem_id]) : {};
    const pi = e5.p || [];
    ok("A3-C5 ayrı yetkili kullanıcı (yalnız «eksikle kapat»; başka modülde yazma yok) kapatır: durum «eksikle_kapandi» (tamamlanma BOŞ), eski aşama «Eksikle kapandı», stoğa eklendi false, tamamlanmayan adımlar tamamlandiMi false; kayıt: planlanan 20 / sağlam 15 / hurda 3 / üretilmeyen 2 + gerekçe + kullanıcı kimliği + sunucu zamanı",
      k5.ok && u5.d === "eksikle_kapandi" && !u5.tm && u5.ek && e5.asama === "Eksikle kapandı" && e5.s === false && pi.length === 2 && pi.every((x) => x.tamamlandiMi === false)
      && kr.p === "20" && kr.s === "15" && kr.h === "3" && kr.n === "2" && kr.g === "kumaş bitti, kalan yapılmayacak" && kr.o === subOf(KUL.kap) && kr.z,
      `${k5.ok ? "" : kisa(k5.ileti)} ${JSON.stringify(u5)} ${e5.asama} ${JSON.stringify(kr)}`);
    // Eski istemcinin üretim listesi aşamayı proses_ilerleme'nin ilk tamamlanmamış adımından türetir (src/300-uretim.jsx mevcutAsama);
    // aktif üretim süzgeci asama !== "Tamamlandı" && !stogaEklendiMi (src/110-navigasyon.jsx). İkisi de bu üretimi AÇIK sayar.
    const eskiAsama = (pi.find((x) => !x.tamamlandiMi) || {}).proses || "Tamamlandı";
    const eskiAktif = e5.asama !== "Tamamlandı" && !e5.s;
    const l5 = await lv();
    ok("A3-C6 uyumluluk: eski liste mantığı bu üretimi açık sayardı (aşama «" + eskiAsama + "», aktif " + eskiAktif + ") — eski alan Tamamlandı'ya ÇEVRİLMEDİ; uyumluluk görünümü: liste aşaması «Eksikle kapandı», kapalı, aktif değil, tamamlandı değil",
      eskiAsama === "Sınama kesim" && eskiAktif === true && l5.l === "Eksikle kapandı" && l5.k === true && l5.a === false && l5.t === false, JSON.stringify(l5));
    ok("A3-C7 kapanış stok / usta / tahsis / sipariş kaydına dokunmaz (fiş yok): malzeme hesabı AÇIK kalır, ustada kesim işinin 4'ü durur; sipariş tablosu aynı (karşılanmayan miktar açık)",
      (await stok()) === s0 && u5.m === "acik" && (await usta(c, k1)) === "4", `${(await stok()) === s0} ${u5.m} us ${await usta(c, k1)}`);
    const x2 = await anlik();
    const r1 = await F_.ver(c, VER(A2, PER.u2, 1));
    const r2 = await F_.tes(c, TES(k1, 0, null, HURDA(0 + 1)));
    const r3 = await F_.ver(c, VER(A1, PER.u2, 1, null, { tamir_kaynak_atama_id: k1 }));
    const r4 = await F_.ver(c, VER_EK(k1, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 1 }]));
    const r5 = await F_.ek(c, EK("ur-1", 15, 3, 2));
    ok("A3-C8 eksikle kapanmış üretimde yeni iş, Teslim Al, tamir, var olan işe ek malzeme ve ikinci kapanış M2262 — hiçbir şey değişmez",
      [r1, r2, r3, r4, r5].every((r) => kodu(r) === "M2262") && (await anlik()) === x2, [r1, r2, r3, r4, r5].map(kodu).join(" "));
    const m1 = await F_.iad(c, IAD(k1, [{ ihtiyac_id: I1, girilen_miktar: 2, depo_id: D.A, hedef: "serbest", geldi: true }]));
    const m2 = await F_.kap(c, KAP("atama", k1, { satirlar: [{ atama_id: k1, ihtiyac_id: I1, tur: "fire", girilen_miktar: 2 }] }));
    const m3 = await F_.kap(c, KAP("atama", k1, { aciklama: "kalan 2 kesim artığı, kullanılamaz", satirlar: [{ atama_id: k1, ihtiyac_id: I1, tur: "fire", girilen_miktar: 2 }] }));
    ok("A3-C9 ustadaki malzeme kapanıştan sonra ayrıca sonuçlanır: İade al 2 kabul; Kapat'ta fire (gerekçeli tüketim) açıklamasız M2264, açıklamayla kabul — usta 0, işin malzeme hesabı kapalı, üretim durumu yine «eksikle_kapandi»",
      m1.ok && kodu(m2) === "M2264" && m3.ok && (await usta(c, k1)) === "0" && (await deger(c, "select malzeme_hesabi from stk2_atama where id = $1", [k1])) === "kapali"
      && (await uv()).d === "eksikle_kapandi", `${kodu(m1)} ${kodu(m2)} ${kodu(m3)}`);
    const g1 = await F_.geri(c, GERI(td.s.islem_id));
    const g2 = await F_.geri(c, GERI(ip.s.islem_id));
    const gv = await tek(c, "select geri_alinabilir g, engeller e from stk2_uretim_geri_v where islem_id = $1", [ip.s.islem_id]);
    ok("A3-C10 kapanış dururken sayıyı değiştiren geri alma (son adım teslimi, iş verme iptali) M2258 — belge kapanış işlemi; görünüm aynı engeli gösterir",
      kodu(g1) === "M2258" && kodu(g2) === "M2258" && String(g2.ileti).includes(k5.s.islem_id) && gv.g === false && gv.e.some((x) => x.kod === "M2258" && x.belge === k5.s.islem_id),
      `${kodu(g1)} ${kodu(g2)} ${kisa(g2.ileti, 160)}`);
    const q1 = await oturumla(c, KUL.tes, "stk2_uretim_geri_al", GERI(k5.s.islem_id));
    const q2 = await oturumla(c, KUL.urt, "stk2_uretim_geri_al", GERI(k5.s.islem_id));
    const q3 = await oturumla(c, KUL.kgs, "stk2_uretim_geri_al", GERI(k5.s.islem_id));
    const u11 = await uv(), e11 = await eski(), l11 = await lv();
    ok("A3-C11 kapanışın geri alınması ayrı yetki ister: teslim al yetkili 42501, stok.silme + üretim yetkili ama eksikle kapat yetkisiz 42501, eksikle kapat + stok.silme kabul → «suruyor», eski aşama son teslimin prosesi, uyumluluk görünümü aktif",
      kodu(q1) === "42501" && kodu(q2) === "42501" && q3.ok && u11.d === "suruyor" && !u11.ek && e11.asama === "Sınama dikim" && l11.a === true && l11.k === false,
      `${kodu(q1)} ${kodu(q2)} ${kodu(q3)} ${JSON.stringify(u11)} ${e11.asama} ${JSON.stringify(l11)}`);
    const d2 = await atm(await F_.ver(c, VER(A2, PER.u2, 2))); await malzemeVer(c, d2, 2);
    const yar = await ikili(db, "select stk2_teslim_al($1::jsonb) r", [JSON.stringify(await tukEkle(c, TES(d2, 2, null, { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 2 }] })))],
      "select stk2_uretim_eksikle_kapat($1::jsonb) r", [JSON.stringify(EK("ur-1", 15, 3, 2))]);
    const u12 = await uv();
    const son = await F_.ek(c, EK("ur-1", 17, 3, 0));
    const u12b = await uv();
    ok("A3-C12 yarış: Teslim Al (son adım 2) işlemdeyken eksikle kapat bekler; teslim kesinleşince eski sayılarla gelen kapanış M2263 (sessiz kapanış yok); güncel sayılarla (sağlam 17, hurda 3, üretilmeyen 0) kabul",
      yar.a.ok && yar.bekledi && kodu(yar.b) === "M2263" && u12.s === "17" && son.ok && u12b.d === "eksikle_kapandi" && u12b.n === "0" && u12b.e === "3",
      `${kodu(yar.a)} ${kodu(yar.b)} bekledi=${yar.bekledi} ${JSON.stringify(u12b)}`);
    const isl = (await c.query("select islem_id, geri_alinabilir g, engeller e from stk2_uretim_geri_v where uretim_id = 'ur-1' and not iptal order by olusturma")).rows;
    const uyusmaz = [];
    for (const x of isl) {
      await c.query("begin");
      const r = await cagirTx(c, "stk2_uretim_geri_al", GERI(x.islem_id));
      await c.query("rollback");
      if (r.ok !== x.g || (!r.ok && (x.e.length === 0 || x.e[0].kod !== r.kod))) uyusmaz.push(`${x.islem_id}:${x.g}/${kodu(r)}`);
    }
    const tz = await temizMi(c);
    const kodlar = (await c.query("select string_agg(kod, ',' order by kod) s from stk2_a3_denetim_v where kod in ('U12', 'U14', 'U15')")).rows[0].s;
    ok(`A3-C13 engel görünümü gerçek geri alma sonucuyla birebir (${isl.length} işlem; M2258 dahil); denetim temiz (U12 durum, U14 hurda, U15 kapanış tutarlılığı)`,
      isl.length >= 8 && uyusmaz.length === 0 && isl.some((x) => x.e.some((y) => y.kod === "M2258")) && tz.temiz && kodlar === "U12,U14,U15", `${uyusmaz.join(" ")} ${kodlar} ${tz.d}`);
  } finally { await c.end(); }
}

// ════════════════ U — beş açık (225 3. tur): durum, iş adedi / tamir / kalan iptali, Teslim Al içinde açık iade, çok fiş tek işlem, bağlı geri alma ════════════════
async function grupU() {
  yaz("\n── U — durum tek hesap; iş adedi ≤ üretim adedi; kısmi teslim kalanı serbest bırakmaz, yalnız iş verme iptali; tamir ayrı bağlı iş; Teslim Al içinde «fiziksel geri geldi» ile ayrı İAD; TUK + İAD + MAM tek işlem; geri alma hepsini birlikte; engel = sonuç");
  const { c } = await kopya("u");
  const { D, N } = FX;
  const atm = async (r) => (r.ok ? deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]) : null);
  const eski = async (u = "ur-1") => tek(c, "select asama, proses_ilerleme p, stoga_eklendi_mi s from uretim where id = $1", [u]);
  const adimv = async (a) => tek(c, `select trim_scale(verilen)::text v, trim_scale(teslim_alinan)::text t, trim_scale(verilebilir)::text k, acik_tamir::int at,
    tamamlanma is not null tm from stk2_uretim_adim_v where adim_id = $1`, [a]);
  const dq = async (v, d) => Number((await deger(c, "select coalesce(sum(miktar), 0) from stk_bakiye where varyant_id = $1 and depo_id = $2", [v, d])));
  const ifs = async (islem) => (await c.query("select f.tur, f.iptal from stk2_uretim_islem_fis x join stk2_fis f on f.id = x.fis_id where x.islem_id = $1 order by x.sira", [islem])).rows;
  // Değişmezlik anlık görüntüsü: fiş, işlem, iş, depo / usta / tahsis bakiyeleri ve eski alanlar — ret sonrası birebir aynı olmalı.
  const anlik = async () => JSON.stringify((await c.query(`select (select count(*) from stk2_fis) f, (select count(*) from stk2_fis where iptal) fi,
    (select count(*) from stk2_uretim_islem) i, (select count(*) from stk2_uretim_islem where iptal) ii,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_atama t) a,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk_bakiye t) b,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_usta_bakiye t) us,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_tahsis_bakiye t) th,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_uretim_adim t) ad,
    (select asama || proses_ilerleme::text || stoga_eklendi_mi || surum from uretim where id = 'ur-1') e`)).rows[0]);
  // Yalnız miktarlar (geri almada satır sürümü / zaman damgası değişir, miktar birebir dönmeli).
  const bakiyeler = async () => JSON.stringify((await c.query(`select
    (select string_agg(varyant_id || '/' || depo_id || '=' || trim_scale(miktar), ',' order by varyant_id, depo_id) from stk_bakiye where miktar <> 0) b,
    (select string_agg(ihtiyac_id || '/' || depo_id || '=' || trim_scale(miktar), ',' order by ihtiyac_id, depo_id) from stk2_tahsis_bakiye where miktar <> 0) t,
    (select string_agg(atama_id || '/' || ihtiyac_id || '=' || trim_scale(miktar), ',' order by atama_id, ihtiyac_id) from stk2_usta_bakiye where miktar <> 0) u,
    (select string_agg(id || '=' || trim_scale(teslim_adet) || '/' || trim_scale(iptal_adet) || '/' || durum, ',' order by id) from stk2_atama) a,
    (select string_agg(id || '=' || coalesce(tamamlanma::text, '-'), ',' order by id) from stk2_uretim_adim) d`)).rows[0]);
  try {
    const b = await F_.bas(c, BAS("ur-1", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 40 }, { ihtiyac_sira: 2, depo_id: D.A, girilen_miktar: 30 }] }));
    const [I1, I2] = await ihler(c, "ur-1");
    const [A1, A2] = await adimlar(c, "ur-1");
    const e0 = await eski();
    ok("A3-U1 başlatma: eski liste alanları sunucuda aynı işlemde yazılır — Planlandı, iki adım (ad + kimlik) tamamlanmadı, stoğa eklenmedi",
      b.ok && e0.asama === "Planlandı" && e0.s === false && e0.p.length === 2 && e0.p.every((x) => x.tamamlandiMi === false)
      && esit(e0.p.map((x) => x.proses), ["Sınama kesim", "Sınama dikim"]) && esit(e0.p.map((x) => x.stk2AdimId), [A1, A2]), JSON.stringify(e0));

    // ── iş adedi
    const v1 = await F_.ver(c, VER(A1, PER.u1, 15, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 30 }]));
    const at1 = await atm(v1);
    const v2 = await F_.ver(c, VER(A1, PER.u2, 6));
    ok("A3-U2 normal iş toplamı üretim adedini (20) aşamaz: 15 verilmiş, 6 ret (M2217); ileti kalan 5'i ve tamir / iptal yolunu söyler",
      v1.ok && kodu(v2) === "M2217" && /verilebilecek kalan 5/.test(v2.ileti) && /iş verme iptali/.test(v2.ileti), kisa(v2.ileti, 200));
    const v3 = await F_.ver(c, VER(A1, PER.u2, 5));
    const at2 = await atm(v3);
    const t1 = await F_.tes(c, TES(at1, 5, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 10 }]));
    const v4 = await F_.ver(c, VER(A1, PER.u1, 1));
    const av1 = await adimv(A1);
    ok("A3-U3 kısmi teslim (5 / 15) kalan işi yeniden dağıtılabilir yapmaz: adımda verilmiş 20, verilebilir 0, yeni iş 1 ret (M2217)",
      v3.ok && t1.ok && kodu(v4) === "M2217" && av1.v === "20" && av1.k === "0" && av1.t === "5", `${kodu(v4)} ${JSON.stringify(av1)}`);
    const ip = await F_.ipt(c, { istek: ist("ipt"), atama_id: at2, aciklama: "usta gelmedi" });
    const a2 = await tek(c, "select trim_scale(iptal_adet)::text ia, durum from stk2_atama where id = $1", [at2]);
    const av2 = await adimv(A1);
    const v5 = await F_.ver(c, VER(A1, PER.u2, 5));
    const at3 = await atm(v5);
    ok("A3-U4 iş verme iptali kalanı (5) serbest bırakır: iş kapandı, iptal 5, verilebilir 5 → yeni iş 5 kabul",
      ip.ok && a2.ia === "5" && a2.durum === "kapandi" && av2.k === "5" && v5.ok, `${ip.ok ? "" : kisa(ip.ileti)} ${JSON.stringify(a2)} ${JSON.stringify(av2)} ${kodu(v5)}`);
    const ip2 = await F_.ipt(c, { istek: ist("ipt"), atama_id: at2 });
    const ip3 = await oturumla(c, KUL.gor, "stk2_is_iptal", { istek: ist("ipt"), atama_id: at1 });
    ok("A3-U5 iptal edilecek kalan yoksa ret (M2219); yetkisiz iptal 42501", kodu(ip2) === "M2219" && kodu(ip3) === "42501", `${kodu(ip2)} ${kodu(ip3)}`);

    // ── Teslim Al içinde iade: açık seçim + açık miktar, ayrı İAD
    const s0 = await anlik();
    const r1 = await F_.tes(c, TES(at1, 1, [{ ihtiyac_id: I1, tur: "iade", girilen_miktar: 2, depo_id: D.A, hedef: "serbest", geldi: true }]));
    const r2 = await F_.tes(c, TES(at1, 1, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 2 }], { iade_satirlar: [{ ihtiyac_id: I1, girilen_miktar: 2, depo_id: D.A, hedef: "serbest" }] }));
    const r2b = await F_.tes(c, TES(at1, 1, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 2 }], { iade_geldi: false, iade_satirlar: [{ ihtiyac_id: I1, girilen_miktar: 2, depo_id: D.A, hedef: "serbest" }] }));
    const r3 = await F_.tes(c, TES(at1, 1, null, { iade_geldi: true }));
    const r4 = await F_.tes(c, TES(at1, 1, null, { iade_geldi: "evet" }));
    const r4b = await F_.tes(c, TES(at1, 1, null, { iade_geldi: true, iade_satirlar: [{ ihtiyac_id: I1, depo_id: D.A, hedef: "serbest" }] }));
    ok("A3-U6 iade yalnız «Malzeme fiziksel olarak geri geldi» açıkça seçilince: tüketim satırında iade M2212; seçim yok / hayır iken iade satırı M2212; seçili ama satır yok M2015; seçim evet/hayır dışı M2012; miktarsız iade ret — hiçbiri iz bırakmaz",
      kodu(r1) === "M2212" && kodu(r2) === "M2212" && kodu(r2b) === "M2212" && kodu(r3) === "M2015" && kodu(r4) === "M2012" && kodu(r4b) !== "KABUL" && (await anlik()) === s0,
      `${kodu(r1)} ${kodu(r2)} ${kodu(r2b)} ${kodu(r3)} ${kodu(r4)} ${kodu(r4b)}`);
    const dA0 = await dq(V.S40, D.A);
    const r5 = await F_.tes(c, TES(at1, 1, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 2 }], { iade_geldi: false }));
    ok("A3-U7 iade seçilmeden teslim: malzeme ustada kalır (20 − 2 = 18), depo değişmez, yalnız TUK fişi",
      r5.ok && (await usta(c, at1)) === "18" && (await dq(V.S40, D.A)) === dA0 && esit(r5.s.fisler.map((f) => f.tur), ["TUK"]), r5.ok ? JSON.stringify(r5.s.fisler) : kisa(r5.ileti));
    const r6 = await F_.tes(c, TES(at1, 2, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 4 }],
      { iade_geldi: true, iade_satirlar: [{ ihtiyac_id: I1, girilen_miktar: 3, depo_id: D.A, hedef: "serbest" }] }));
    const f6 = r6.ok ? await ifs(r6.s.islem_id) : [];
    ok("A3-U8 «geri geldi» + açık miktar 3: aynı işlemde TUK + ayrı İAD (bağlı, sıralı); ustada 18 − 4 − 3 = 11; depo A tam 3 artar",
      r6.ok && esit(f6.map((x) => x.tur), ["TUK", "IAD"]) && esit(r6.s.fisler.map((f) => f.tur), ["TUK", "IAD"]) && r6.s.fis_id === r6.s.fisler[0].fis_id
      && (await usta(c, at1)) === "11" && (await dq(V.S40, D.A)) === dA0 + 3, `${r6.ok ? JSON.stringify(f6) : kisa(r6.ileti)} us ${await usta(c, at1)}`);

    // ── son adım: mamul girişi, atomiklik
    const w = await F_.ver(c, VER(A2, PER.u1, 20, [{ ihtiyac_id: I2, depo_id: D.A, girilen_miktar: 30 }]));
    const at4 = await atm(w);
    const s1 = await anlik();
    const m0 = await F_.tes(c, TES(at4, 5, [{ ihtiyac_id: I2, tur: "tuketim", girilen_miktar: 5 }]));
    const m1 = await F_.tes(c, TES(at4, 5, null, { mamul: [{ varyant_id: V.I40, depo_id: D.A, girilen_miktar: 5 }] }));
    // A3-R: I40 sabit reçete katsayısı 1,5 → 5 adet için tüketim 7,5 (başka miktar M2278'e takılır, mamul denetimine varmaz).
    const m2 = await F_.tes(c, TES(at4, 5, [{ ihtiyac_id: I2, tur: "tuketim", girilen_miktar: 7.5 }],
      { iade_geldi: true, iade_satirlar: [{ ihtiyac_id: I2, girilen_miktar: 1, depo_id: D.A, hedef: "serbest" }], mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 4 }] }));
    const m3 = await F_.tes(c, TES(at1, 1, null, { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 1 }] }));
    const m4 = await F_.tes(c, TES(at4, 5, null, { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 3 }, { varyant_id: V.S40, depo_id: D.A, girilen_miktar: 2 }] }));
    const m5 = await F_.tes(c, TES(at4, 5, null, { mamul: [{ varyant_id: V.S40, girilen_miktar: 5 }] }));
    ok("A3-U9 son adımda mamul zorunlu (M2216); başka ürünün varyantı M2216; Σ mamul ≠ kabul adedi M2216 — tüketim + iade + mamul birlikte reddedilir, hiçbiri kalmaz; ara adımda mamul M2216; aynı varyant + depo iki satır M2012; depo yok M2036",
      kodu(m0) === "M2216" && kodu(m1) === "M2216" && kodu(m2) === "M2216" && kodu(m3) === "M2216" && kodu(m4) === "M2012" && kodu(m5) === "M2036" && (await anlik()) === s1,
      `${kodu(m0)} ${kodu(m1)} ${kodu(m2)} ${kodu(m3)} ${kodu(m4)} ${kodu(m5)}`);
    const dB0 = await dq(V.S40, D.B), dA1 = await dq(V.S40, D.A), dI = await dq(V.I40, D.A);
    const m6 = await F_.tes(c, TES(at4, 5, [{ ihtiyac_id: I2, tur: "tuketim", girilen_miktar: 7.5 }],
      { iade_geldi: true, iade_satirlar: [{ ihtiyac_id: I2, girilen_miktar: 1, depo_id: D.A, hedef: "serbest" }],
        mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 3 }, { varyant_id: V.S40, depo_id: D.B, girilen_miktar: 2 }] }));
    const f7 = m6.ok ? await ifs(m6.s.islem_id) : [];
    ok("A3-U10 son adım kısmi teslim 5: tek işlemde TUK + İAD + MAM (üç bağlı fiş); yalnız kabul edilen 5 mamul stoğa girer (A 3 + B 2); iade 1 depoya; ustada 30 − 7,5 (sabit reçete 1,5 × 5) − 1 = 21,5",
      m6.ok && esit(f7.map((x) => x.tur), ["TUK", "IAD", "MAM"]) && (await dq(V.S40, D.A)) === dA1 + 3 && (await dq(V.S40, D.B)) === dB0 + 2
      && (await dq(V.I40, D.A)) === dI + 1 && (await usta(c, at4)) === "21.5", `${m6.ok ? JSON.stringify(f7) : kisa(m6.ileti)}`);
    const e1 = await eski();
    const av3 = await adimv(A2);
    ok("A3-U11 kısmi son adım: aşama = son teslimin prosesi (Sınama dikim), stoğa eklenmedi, adım tamamlanmadı (5 / 20)",
      e1.asama === "Sınama dikim" && e1.s === false && e1.p.every((x) => !x.tamamlandiMi) && av3.t === "5" && !av3.tm, `${JSON.stringify(e1)} ${JSON.stringify(av3)}`);

    // ── tamir: ayrı, bağlı iş
    // A3-R2: at3 malzemesiz verilmişti; malzemeli adımda tüketim zorunlu → önce ek malzeme (gerekçeli, serbest stoktan), sonra sabit tüketim 10.
    const ek3 = await ekMalzeme(c, at3, I1, 10);
    const t3 = ek3.ok ? await F_.tes(c, TES(at3, 5, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 10 }])) : ek3;
    const tr0 = await F_.ver(c, VER(A1, PER.u2, 6, null, { tamir_kaynak_atama_id: at3 }));
    const tr1 = await F_.ver(c, VER(A2, PER.u2, 1, null, { tamir_kaynak_atama_id: at3 }));
    const tr2 = await F_.ver(c, VER(A1, PER.u2, 1, null, { tamir_kaynak_atama_id: at2 }));
    const avt0 = await adimv(A1);
    const tr = await F_.ver(c, VER(A1, PER.u2, 4, null, { tamir_kaynak_atama_id: at3 }));
    const atT = await atm(tr);
    const avt1 = await adimv(A1);
    ok("A3-U12 tamir ayrı ve bağlı iş: kaynak teslimini (5) aşamaz M2218; kaynaktan sonraki adımda M2218; kapanmış / iptal işe bağlanmaz M2218; tamir 4 kabul, normal sayıma girmez (verilen 20 aynı), açık tamir 1",
      t3.ok && kodu(tr0) === "M2218" && kodu(tr1) === "M2218" && kodu(tr2) === "M2218" && tr.ok && avt1.v === avt0.v && avt1.at === 1
      && (await deger(c, "select tur || '/' || kaynak_atama_id from stk2_atama where id = $1", [atT])) === `tamir/${at3}`,
      `${kodu(tr0)} ${kodu(tr1)} ${kodu(tr2)} ${kodu(tr)} ${JSON.stringify(avt0)} → ${JSON.stringify(avt1)}`);
    // A3-R2: 7 adet için sabit reçete 14 ister, ustada 11 → eksik 3 gerekçeli ek malzemeyle verilir, tüketim 14 (tüketimsiz teslim yok).
    const ek1 = await ekMalzeme(c, at1, I1, 3);
    const t4 = ek1.ok ? await F_.tes(c, TES(at1, 7, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 14 }])) : ek1;
    const av4 = await adimv(A1);
    ok("A3-U13 normal teslim 20 / 20 olsa da açık tamir varken adım tamamlanmaz", t4.ok && av4.t === "20" && !av4.tm && !(await eski()).p[0].tamamlandiMi,
      `${t4.ok ? "" : kisa(t4.ileti)} ${JSON.stringify(av4)}`);
    const s2 = await anlik();
    const g3 = await F_.geri(c, GERI(t3.s.islem_id));
    ok("A3-U14 kaynak işin teslimi, bağlı tamirin altına düşecekse geri alınamaz (M2256); hiçbir şey değişmez",
      kodu(g3) === "M2256" && (await anlik()) === s2, kisa(g3.ileti, 200));
    const tt = await F_.tes(c, TES(atT, 4));
    const av5 = await adimv(A1);
    const e2 = await eski();
    ok("A3-U15 tamir teslim alınınca adım 1 tamamlanır (tarih yazılır); eski ilerlemede adım 1 tamam, üretim sürüyor; tamir teslimi mamul girişi yapmaz",
      tt.ok && av5.tm && e2.p[0].tamamlandiMi === true && /Z$/.test(e2.p[0].tamamlanmaTarihi || "") && !e2.p[1].tamamlandiMi && e2.s === false
      && esit(tt.s.fisler || [], []), `${tt.ok ? JSON.stringify(tt.s.fisler) : kisa(tt.ileti)} ${JSON.stringify(e2.p[0])}`);
    // Son adımda tamir: kaynak son adımın işi = stoğa girmiş mamul (MAM) → bağlı çıkış / dönüş yolu yokken açık ret (kullanıcı kararı).
    const sT = await anlik();
    const trs = await F_.ver(c, VER(A2, PER.u2, 1, null, { tamir_kaynak_atama_id: at4 }));
    const trs2 = await F_.ver(c, VER(A1, PER.u2, 1, null, { tamir_kaynak_atama_id: at4 }));
    ok("A3-U15b kaynak iş son adımda (teslimi stoğa girmiş mamul): tamir hangi adıma verilirse verilsin açık ret M2221 — ileti stoktaki mamulü ve eksik bağlı çıkış yolunu söyler; hiçbir şey değişmez",
      kodu(trs) === "M2221" && kodu(trs2) === "M2221" && /stoğa girmiş mamul/.test(trs.ileti) && /bağlı çıkış/.test(trs.ileti) && (await anlik()) === sT,
      `${kodu(trs)} ${kodu(trs2)} ${kisa(trs.ileti, 160)}`);

    // ── tamamlanma: yalnız gerekli toplam karşılanınca
    const m7 = await F_.tes(c, TES(at4, 10, [{ ihtiyac_id: I2, tur: "tuketim", girilen_miktar: 15 }], { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 10 }] }));
    const e3 = await eski();
    // A3-R2: ustada 6,5 (sabit reçete 7,5 ister) → eksik 1 ek malzeme ÖNCE (geri alma ölçüsünün dışında), tüketim 7,5 (tüketimsiz teslim yok).
    const ek4 = await ekMalzeme(c, at4, I2, 1);
    const once = await eski(), sOnce = await bakiyeler(), dA2 = await dq(V.S40, D.A);
    const m8 = ek4.ok ? await F_.tes(c, TES(at4, 5, [{ ihtiyac_id: I2, tur: "tuketim", girilen_miktar: 7.5 }], { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 5 }] })) : ek4;
    const e4 = await eski();
    const uv = await tek(c, "select uretim_durumu d, tamamlanma is not null t from stk2_uretim_v where uretim_id = 'ur-1'");
    ok("A3-U16 15 / 20'de üretim sürer (Sınama dikim, stoğa eklenmedi); son 5 ile tamamlanır: Tamamlandı, iki adım tamam, stoğa eklendi işareti, görünüm «tamamlandi»; Σ MAM = 20",
      m7.ok && e3.asama === "Sınama dikim" && e3.s === false && m8.ok && e4.asama === "Tamamlandı" && e4.s === true && e4.p.every((x) => x.tamamlandiMi)
      && uv.d === "tamamlandi" && uv.t && (await dq(V.S40, D.A)) === dA2 + 5
      && Number(await deger(c, "select sum(h.miktar) from stk2_hareket h join stk2_fis f on f.id = h.fis_id where f.tur = 'MAM' and not f.iptal")) === 20,
      `${kodu(m7)} ${e3.asama} ${kodu(m8)} ${e4.asama}/${e4.s} ${JSON.stringify(uv)}`);
    const g8 = await F_.geri(c, GERI(m8.s.islem_id));
    const e5 = await eski();
    ok("A3-U17 son teslimi geri al: TUK + MAM birlikte iptal, mamul depodan çıkar; durum da geri döner (aşama / ilerleme / stoğa eklendi birebir öncekiyle aynı), görünüm «suruyor»",
      g8.ok && (await ifs(m8.s.islem_id)).every((x) => x.iptal) && esit(e5, once) && (await bakiyeler()) === sOnce
      && (await deger(c, "select uretim_durumu from stk2_uretim_v where uretim_id = 'ur-1'")) === "suruyor",
      `${g8.ok ? "" : kisa(g8.ileti)} ${esit(e5, once)} ${await (async () => { const o = JSON.parse(sOnce), n = JSON.parse(await bakiyeler()); return Object.keys(o).filter((k) => o[k] !== n[k]).join(","); })()}`);

    // ── engel: sonraki kullanım varsa hiçbiri değişmez, engelleyen belge gösterilir
    const m9 = await F_.tes(c, TES(at4, 5, [{ ihtiyac_id: I2, tur: "tuketim", girilen_miktar: 7.5 }], { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 5 }] }));
    const serbest = Number(await deger(c, "select serbest from stk2_ayirma_oneri_v where varyant_id = $1 and depo_id = $2", [V.S40, D.A]));
    const ck = await fis(c, CIK(V.S40, D.A, serbest, N.fire));
    const s3 = await anlik();
    const gv = await tek(c, "select geri_alinabilir g, engeller e from stk2_uretim_geri_v where islem_id = $1", [m9.s.islem_id]);
    const g9 = await F_.geri(c, GERI(m9.s.islem_id));
    ok("A3-U18 mamul sonra ÇIK ile kullanılmışsa son teslim geri alınamaz (M2250): ileti ve görünüm engelleyen ÇIK fişini numarasıyla gösterir; hiçbir fiş / bakiye / durum değişmez",
      m9.ok && ck.ok && kodu(g9) === "M2250" && String(g9.ileti).includes(ck.s.no) && gv.g === false && gv.e[0].kod === "M2250" && gv.e.some((x) => x.belge === ck.s.no)
      && (await anlik()) === s3 && (await eski()).asama === "Tamamlandı", `${kodu(g9)} ${kisa(g9.ileti, 160)} · ${JSON.stringify(gv && gv.e).slice(0, 160)}`);
    const gi = await F_.geri(c, GERI(ip.s.islem_id));
    ok("A3-U19 iş verme iptalinin geri alınması adım kapasitesini aşacaksa ret (M2255) — kalan yeniden başka işe verilmiş",
      kodu(gi) === "M2255", kisa(gi.ileti, 160));
    // Engel görünümü ↔ gerçek sonuç: her açık işlem için geri alma işlem içinde denenir, geri sarılır.
    const isl = (await c.query("select islem_id, geri_alinabilir g, engeller e from stk2_uretim_geri_v where uretim_id = 'ur-1' and not iptal order by olusturma")).rows;
    const uyusmaz = [];
    for (const x of isl) {
      await c.query("begin");
      const r = await cagirTx(c, "stk2_uretim_geri_al", GERI(x.islem_id));
      await c.query("rollback");
      if (r.ok !== x.g || (!r.ok && (x.e.length === 0 || x.e[0].kod !== r.kod))) uyusmaz.push(`${x.islem_id}:${x.g}/${kodu(r)}`);
    }
    ok(`A3-U20 engel görünümü gerçek geri alma sonucuyla birebir (${isl.length} işlem; alınabilir ↔ kabul, ilk engel kodu ↔ ret kodu)`,
      isl.length >= 10 && uyusmaz.length === 0 && isl.some((x) => x.g) && isl.some((x) => !x.g), uyusmaz.join(" "));

    // ── okuma yetkisi: bağlı fiş ve engel sorguları okuyucunun haklarıyla
    const oku = await rolle(c, KUL.gor, `select (select count(*) from stk2_uretim_geri_v) + (select count(*) from stk2_uretim_islem_fis_v)
      + (select count(*) from stk2_ihtiyac_fis_v) + (select count(*) from stk2_uretim_adim_v) n,
      (select engeller::text from stk2_uretim_geri_v where islem_id = $1) e`, [m9.s.islem_id]);
    const anon = await (async () => { await c.query("begin"); await c.query("set local role anon");
      const r = [await deneTx(c, "select count(*) from stk2_uretim_geri_v"), await deneTx(c, "select count(*) from stk2_uretim_islem_fis_v"),
        await deneTx(c, "select * from stk2_uretim_geri_engel($1)", [m9.s.islem_id])]; await c.query("rollback"); return r; })();
    const fn = await tek(c, "select prosecdef d, provolatile v, prosrc s from pg_proc where proname = 'stk2_uretim_geri_engel'");
    // A3 12. tur: engel işlevi telafi kapasitesini SAF okuma yardımcısıyla hesaplar (stk2_a3_telafi_kapasite). İzinli okuma yardımcıları
    // ayrıca invoker + stable olmalı; bunlar dışında hiçbir stk2_a3_ / stk2_a2_ yardımcısı ve istek defteri çağrılmaz.
    const OKUMA = ["stk2_a3_telafi_kapasite"];
    const okY = (await c.query("select proname n, prosecdef d, provolatile v from pg_proc where proname = any($1)", [OKUMA])).rows;
    fn.s = fn.s.replace(new RegExp(OKUMA.join("|"), "g"), "OKUMA_YARDIMCISI");
    const vw = (await c.query("select relname, reloptions::text o from pg_class where relname in ('stk2_uretim_geri_v', 'stk2_uretim_islem_fis_v', 'stk2_ihtiyac_fis_v') order by 1")).rows;
    ok("A3-U21 engel / bağlı fiş görünümleri okuyucunun haklarıyla: stok görüntüleyen okur (aynı engeller), anon okuyamaz (42501); engel işlevi security invoker + stable, istek defterine ve iç yazma yardımcılarına dokunmaz (yalnız invoker + stable telafi kapasitesi okuma yardımcısı)",
      oku.ok && Number(oku.rows[0].n) > 0 && esit(JSON.parse(oku.rows[0].e), gv.e)
      && anon.every((x) => kodu(x) === "42501") && fn.d === false && fn.v === "s" && !/stk2_istek|stk2_a3_|stk2_a2_/.test(fn.s)
      && vw.length === 3 && vw.every((x) => /security_invoker=true/.test(x.o || ""))
      && okY.length === OKUMA.length && okY.every((x) => x.d === false && x.v === "s"),
      `${kodu(oku)} ${anon.map(kodu).join(",")} ${fn.d}/${fn.v} ${JSON.stringify(vw)}`);
    // A3 13. tur: stk2_a3_denetim_v İÇ DENETİMDİR (hiçbir ekran okumaz) — uygulama rollerine hak yok; yönetici bağlantısı okur.
    const dn1 = await rolle(c, KUL.yon, "select count(*) from stk2_a3_denetim_v");
    const dn2 = await rolle(c, KUL.gor, "select count(*) from stk2_a3_denetim_v");
    const dn3 = await (async () => { await c.query("begin"); await c.query("set local role anon"); const r = await deneTx(c, "select count(*) from stk2_a3_denetim_v"); await c.query("rollback"); return r; })();
    const dnHak = await tek(c, "select has_table_privilege('authenticated', 'public.stk2_a3_denetim_v', 'select') a, has_table_privilege('anon', 'public.stk2_a3_denetim_v', 'select') n");
    const dn4 = await tek(c, "select count(*)::int n from stk2_a3_denetim_v");
    ok("A3-U25 A3 denetim görünümü iç denetim: uygulama rolleri (Yönetici dahil) ve anon okuyamaz (42501, hak yok); yönetici (veritabanı) bağlantısı okur; hiçbir ekran okumaz (istemci kaynağında yok)",
      kodu(dn1) === "42501" && kodu(dn2) === "42501" && kodu(dn3) === "42501" && dnHak.a === false && dnHak.n === false && dn4.n > 0
      && !fs.readdirSync(path.join(KOK, "src")).filter((f) => f.endsWith(".jsx")).some((f) => fs.readFileSync(path.join(KOK, "src", f), "utf8").includes("stk2_a3_denetim_v")),
      `${[dn1, dn2, dn3].map(kodu).join(",")} ${JSON.stringify(dnHak)} ${dn4.n}`);
    // A3-E4 (13. tur): Teslim Al ekranının mamul varyant adayları — kural stk2_a3_hurda_bedenleri ile AYNI (ürün + beden ölçüsü + emrin renk
    // KİMLİĞİ; emir renksizse renk süzülmez). Görünüm emrin ek alanını vermez; okuyucu (stok görüntüleyen) okur, anon okuyamaz.
    const mu = await tek(c, "select uretim_id u from stk2_uretim_recete where durum = 'gecerli' order by uretim_id limit 1");
    const beklenenAday = async () => (await c.query(`select coalesce(json_agg(json_build_object('o', nullif(b ->> 'olcu_id', ''), 'v', v.id, 'k', (r.rid is not null or r.rad is null))
        order by nullif(b ->> 'olcu_id', ''), v.id), '[]')::text j
      from stk2_uretim_recete k cross join lateral jsonb_array_elements(k.bedenler) b
      cross join lateral (select x.urun_id, nullif(btrim(coalesce(x.ek ->> 'renkId', '')), '') rid, nullif(btrim(coalesce(x.renk, '')), '') rad from uretim x where x.id = k.uretim_id) r
      join stk_varyant v on v.urun_id = r.urun_id and (nullif(b ->> 'olcu_id', '') is null or v.olcu_id = nullif(b ->> 'olcu_id', '')) and (r.rid is null or v.renk_id = r.rid)
      where k.uretim_id = $1 and k.durum = 'gecerli'`, [mu.u])).rows[0].j;
    const gorAday = async () => (await c.query(`select coalesce(json_agg(json_build_object('o', olcu_id, 'v', varyant_id, 'k', kimlikli) order by olcu_id, varyant_id), '[]')::text j
      from stk2_uretim_mamul_aday_v where uretim_id = $1`, [mu.u])).rows[0].j;
    const ma1 = { b: await beklenenAday(), g: await gorAday() };
    const maKol = (await c.query("select attname from pg_attribute where attrelid = 'public.stk2_uretim_mamul_aday_v'::regclass and attnum > 0 order by attnum")).rows.map((x) => x.attname);
    // Okur rolüyle AD sütunu da okunur (13. tur ekran sınamasında yakalanan hata: görünümdeki stk2_ad çağrısının EXECUTE hakkı çağırana
    // bakılır → 42501). Ad, stk2_ad('varyant') biçimiyle aynı olmalı.
    const maOku = await rolle(c, KUL.gor, "select count(*)::int n, bool_and(varyant_ad is not null) a from stk2_uretim_mamul_aday_v where uretim_id = $1", [mu.u]);
    const maAd = await tek(c, "select bool_and(varyant_ad = stk2_ad('varyant', varyant_id)) e from stk2_uretim_mamul_aday_v where uretim_id = $1", [mu.u]);
    const maAnon = await (async () => { await c.query("begin"); await c.query("set local role anon"); const r = await deneTx(c, "select count(*) from stk2_uretim_mamul_aday_v"); await c.query("rollback"); return r; })();
    // Rengi yalnız ADLA yazılmış emir (kimliksiz): adaylar kimlikli = false (ekran kendiliğinden seçmez).
    await c.query("begin");
    await c.query(`update uretim set renk = 'Kayıtsız renk', ek = coalesce(ek, '{}'::jsonb) - 'renkId' where id = $1`, [mu.u]);
    const ma2 = { b: await beklenenAday(), g: await gorAday() };
    await c.query("rollback");
    ok("A3-U24 mamul varyant aday görünümü (Teslim Al ekranı) sunucu hurda kuralıyla aynı kapsam: renk kimlikli emirde kimlikli adaylar, rengi yalnız adla yazılı emirde kimlikli = false; emrin ek alanı / mali alan yok; stok görüntüleyen ADLARIYLA okur (ad stk2_ad biçiminde), anon okuyamaz",
      ma1.b === ma1.g && JSON.parse(ma1.g).length > 0 && JSON.parse(ma1.g).every((x) => x.k === true)
      && ma2.b === ma2.g && JSON.parse(ma2.g).length > 0 && JSON.parse(ma2.g).every((x) => x.k === false)
      && esit(maKol, ["uretim_id", "olcu_id", "olcu_ad", "varyant_id", "varyant_ad", "aktif", "kimlikli"])
      && maOku.ok && maOku.rows[0].n > 0 && maOku.rows[0].a === true && maAd.e === true && kodu(maAnon) === "42501",
      `${mu.u} ${ma1.g.slice(0, 160)} · ${ma2.g.slice(0, 120)} · ${maKol.join(",")} · ${maOku.ok ? maOku.rows[0].n : kodu(maOku)} ${kodu(maAnon)}`);

    // ── yetki ayrımı + canlı korumalar uygulama rolünde: b3a dar izni (yalnız durum yazımı) ve istemci sürüm kapısı
    await F_.bas(c, BAS("ur-2"));
    const [B1] = await adimlar(c, "ur-2");
    const atB = await atm(await F_.ver(c, VER(B1, PER.u1, 5)));
    await malzemeVer(c, atB, 5);
    const k1 = await oturumla(c, KUL.ver, "stk2_teslim_al", TES(atB, 1));
    const k2 = await oturumla(c, KUL.tes, "stk2_teslim_al", TES(atB, 1), { surumBasligi: false });
    const k3 = await oturumla(c, KUL.tes, "stk2_teslim_al", TES(atB, 1));
    ok("A3-U22 yetki ayrımı: yalnız malzeme_ver teslim alamaz (42501); yalnız teslim_al (başka hiçbir yazma yetkisi yok) teslim alır ve durum aynı sunucu işleminde yazılır (aşama Sınama kesim); sürüm başlığı yoksa canlı kapı AT001",
      kodu(k1) === "42501" && kodu(k2) === "AT001" && k3.ok && (await eski("ur-2")).asama === "Sınama kesim", `${kodu(k1)} ${kodu(k2)} ${kodu(k3)} ${kisa(k3.ileti, 120)}`);
    const d1 = await rolle(c, KUL.tes, "update uretim set asama = 'Elle' where id = 'ur-2'");
    const d2 = await rolle(c, KUL.tes, "update uretim set not_metni = 'elle' where id = 'ur-2'");
    const d3 = await rolle(c, KUL.tes, "update uretim set not_metni = 'elle' where id = 'ur-1'");
    const d4 = await oturumla(c, KUL.tes, "stk2_is_ver", VER(B1, PER.u1, 1));
    const d5 = await rolle(c, KUL.tes, "select count(*) from stk2_a3_durum_izin");
    const d6 = await rolle(c, KUL.tes, "insert into stk2_a3_durum_izin (pid, xact, uretim_id) values (pg_backend_pid(), pg_current_xact_id(), 'ur-2')");
    const d7 = await rolle(c, KUL.tes, "select count(*) from stk2_a3_b3a_yedek");
    // Aynı işlem içinde: önce meşru teslim (izin satırı açılıp kapanır), sonra doğrudan yazma — izin artık yok → b3a reddeder.
    const d8 = await (async () => {
      await c.query("begin");
      await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: KUL.tes, sub: subOf(KUL.tes) })]);
      await c.query("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-atolye-surum": "1.744.900" })]);
      await c.query("set local role authenticated");
      const t = await cagirTx(c, "stk2_teslim_al", TES(atB, 1));
      const u = await deneTx(c, "update uretim set asama = 'Elle' where id = 'ur-2'");
      await c.query("rollback");
      return { t, u };
    })();
    ok("A3-U22b teslim_al genel düzenleme yetkisi VERMEZ: aynı hesap üretim satırını doğrudan değiştiremez (aşama / not, bu ve başka üretim: 42501), İşi Ver çalıştıramaz (42501), izin / yedek tablosunu okuyamaz ve izin yazamaz (42501); aynı işlemde meşru teslimden SONRA doğrudan yazma da 42501",
      [d1, d2, d3, d4, d5, d6, d7].every((x) => kodu(x) === "42501") && d8.t.ok && kodu(d8.u) === "42501",
      `${[d1, d2, d3, d4, d5, d6, d7].map(kodu).join(" ")} | ${kodu(d8.t)} ${kodu(d8.u)}`);
    // İzin varken satır koruması daha dar: yalnız izindeki üretimin üç durum alanı. (İzin satırı burada yönetici bağlantısıyla elle
    // açılır — uygulama rolü açamaz, d6 — ki izinli deyimin sınırı ayrıca ölçülsün.)
    const izinli = async (sql) => {
      await c.query("begin");
      await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: KUL.tes, sub: subOf(KUL.tes) })]);
      await c.query("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-atolye-surum": "1.744.900" })]);
      await c.query("insert into stk2_a3_durum_izin (pid, xact, uretim_id) values (pg_backend_pid(), pg_current_xact_id(), 'ur-2')");
      const r = await deneTx(c, sql);
      await c.query("rollback");
      return r;
    };
    const z1 = await izinli("update uretim set not_metni = 'izinle' where id = 'ur-2'");
    const z2 = await izinli("update uretim set asama = 'izinle' where id = 'ur-1'");
    const z3 = await izinli("update uretim set asama = 'izinle', adet = 21 where id = 'ur-2'");
    const z4 = await izinli("delete from uretim where id = 'ur-2'");
    const z5 = await izinli("update uretim set asama = 'izinle' where id = 'ur-2'");
    const z6 = await izinli("update uretim_atamalari set uretim_id = uretim_id where false");
    ok("A3-U22c dar izin yalnız izindeki üretimin aşama / ilerleme / stoğa ekleme alanlarını kapsar: başka alan, başka üretim, alan karışımı, silme M2201; yalnız durum alanı geçer; öteki tablolar izinden yararlanmaz (b3a istisnası yalnız uretim + UPDATE)",
      kodu(z1) === "M2201" && kodu(z2) === "M2201" && kodu(z3) === "M2201" && kodu(z4) === "42501" && z5.ok && kodu(z6) === "42501",
      `${kodu(z1)} ${kodu(z2)} ${kodu(z3)} ${kodu(z4)} ${kodu(z5)} ${kodu(z6)}`);
    const b3a = await tek(c, "select prosrc s from pg_proc where oid = 'public.b3a_yazma_koru()'::regprocedure");
    const yed = await tek(c, "select iz from stk2_a3_b3a_yedek");
    ok("A3-U22d b3a'da tek istisna: yetki denetimi ve 42501 iletisi aynen duruyor, istisna uretim + UPDATE + izin satırına bağlı; özgün gövdenin parmak izi yedekte (e415abc3…)",
      /yetki_var_mi\(v_mod, 'kaydetme'\)/.test(b3a.s) && /tg_table_name = 'uretim' and tg_op = 'UPDATE'/.test(b3a.s) && /stk2_a3_durum_izin/.test(b3a.s)
      && (b3a.s.match(/return null;/g) || []).length === 3 && yed.iz === "e415abc32780664b561bfd48a14d7f6c", yed.iz);

    const kodlar = (await c.query("select string_agg(kod, ',' order by kod) s from stk2_a3_denetim_v where kod in ('U10', 'U11', 'U12', 'U13')")).rows[0].s;
    const tz = await temizMi(c);
    ok("A3-U23 denetim temiz (U10 MAM tutarlılığı, U11 kapasite, U12 durum = tek hesap, U13 fiş ↔ işlem bağı dahil)", tz.temiz && kodlar === "U10,U11,U12,U13", `${kodlar} ${tz.d}`);
  } finally { await c.end(); }
}

// ════════════════ P — usta rolü (A3 11. tur): etkin Personel + Fason iş alır; rol kimlikle (cari tipi + fason etiketi) ════════════════
async function grupP() {
  yaz("\n── P — usta rolü: etkin Personel ve Fason (Personel- ya da Tedarikçi-temelli) iş alır; Müşteri / Tedarikçi / Her İkisi tek başına almaz; pasif almaz; dar yetkili kullanıcıyla; rol işe yazılır");
  const { db, c } = await kopya("p");
  const { D } = FX;
  const atm = async (r) => (r.ok ? deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]) : null);
  const rol = async (a) => deger(c, "select usta_rol from stk2_atama_v where atama_id = $1", [a]);
  const anlik = async () => JSON.stringify((await c.query(`select (select count(*) from stk2_atama) a, (select count(*) from stk2_uretim_islem) i,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_usta_bakiye t) u`)).rows[0]);
  try {
    await F_.bas(c, BAS("ur-1", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 40 }] }));
    const [I1] = await ihler(c, "ur-1");
    const [A1, A2] = await adimlar(c, "ur-1");
    const sat = [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 6 }];
    // KUL.ver: YALNIZ uretim.malzeme_ver (stok yetkisi yok) — ayrılan malzemeyle iş verir.
    const r1 = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, PER.u1, 3, sat));
    const r2 = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, PER.fasonP, 3, sat));
    const r3 = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, PER.fasonT, 3, sat));
    const r4 = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A2, PER.etiketP, 2));
    const [a1, a2, a3, a4] = [await atm(r1), await atm(r2), await atm(r3), await atm(r4)];
    const roller = [await rol(a1), await rol(a2), await rol(a3), await rol(a4)];
    ok("A3-P1 dar yetkili (yalnız «malzeme ver») kullanıcı iş verir: Personel usta, Personel-temelli Fasoncu, Tedarikçi-temelli Fasoncu, başka etiketli Personel — rol işe kimlikle yazılır (personel / fason / fason / personel); fason ustaya malzeme gider (6)",
      r1.ok && r2.ok && r3.ok && r4.ok && esit(roller, ["personel", "fason", "fason", "personel"]) && (await usta(c, a2)) === "6" && (await usta(c, a3)) === "6",
      `${[r1, r2, r3, r4].map((r) => (r.ok ? "KABUL" : `${r.kod} ${kisa(r.ileti, 80)}`)).join(" | ")} ${roller.join(",")}`);
    const x0 = await anlik();
    const ret = {};
    for (const [k, id] of [["ikisi", PER.ikisi], ["musteri", PER.musteri], ["tedarikci", PER.tedarikci], ["fasonPasif", PER.fasonPasif], ["pasif", PER.pasif], ["yok", "per-yok"]]) {
      ret[k] = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, id, 1));
    }
    ok("A3-P2 Her İkisi, Müşteri, (fason etiketsiz) Tedarikçi, pasif fason, pasif personel, olmayan cari M2206; rol reddi iletisi ad + kimlik + cari tipini verir — hiçbir şey değişmez",
      Object.values(ret).every((r) => kodu(r) === "M2206") && adliMi(ret.ikisi, "Sınama her ikisi", PER.ikisi, "Her İkisi") && adliMi(ret.musteri, "Sınama müşteri", PER.musteri, "Müşteri")
      && adliMi(ret.tedarikci, "Sınama tedarikçi", PER.tedarikci, "Tedarikçi") && adliMi(ret.fasonPasif, "Sınama fason pasif", PER.fasonPasif) && (await anlik()) === x0,
      Object.entries(ret).map(([k, r]) => `${k}:${kodu(r)}`).join(" ") + " | " + kisa(ret.ikisi.ileti, 200));
    const lv = await rolle(c, KUL.ver, "select * from stk2_usta_aday_v where id like 'per-a3-%' order by id");
    const lg = await rolle(c, KUL.gor, "select count(*)::int n from stk2_usta_aday_v");
    // A3 12. tur: kural kimlikle — aktif fason kaydı ya da (fason kaydı aktif değilken) Personel; etiketli ama eşlenmemiş cari hariç.
    const tutar = Number(await deger(c, `select count(*) from cariler c left join stk2_usta_fason f on f.cari_id = c.id where not coalesce(c.pasif, false)
      and (coalesce(f.aktif, false) or (c.tip = 'Personel' and not (f.cari_id is null and coalesce(c.ek ->> 'altTip', '') = 'Fasoncu')))`));
    const lyon = Number(await deger(c, "select count(*) from stk2_usta_aday_v"));
    ok("A3-P3 ekran listesi (stk2_usta_aday_v) sunucu kuralının aynısı: per-a3 carilerinden yalnız iki personel + etiketli personel + iki fason; pasif / Müşteri / Tedarikçi / Her İkisi yok; sütunlar yalnız kimlik + ünvan + rol; bütün carilerde sayı model 1 kuralıyla eşit; okuma yetkili kullanıcı da okur",
      lv.ok && esit(lv.rows.map((x) => `${x.id}:${x.rol}`), [`${PER.u1}:personel`, `${PER.u2}:personel`, `${PER.etiketP}:personel`, `${PER.fasonP}:fason`, `${PER.fasonT}:fason`])
      && esit(Object.keys(lv.rows[0] || {}), ["id", "unvan", "rol"]) && lyon === tutar && lg.ok && lg.rows[0].n === lyon,
      `${lv.ok ? lv.rows.map((x) => `${x.id}:${x.rol}`).join(",") : kisa(lv.ileti)} | ${lyon}/${tutar} gor:${lg.ok ? lg.rows[0].n : kodu(lg)}`);
    // Teslim Al yalnız teslim_al yetkili kullanıcıyla: personel ve fason işi.
    const t1 = await oturumla(c, KUL.tes, "stk2_teslim_al", TES(a1, 3));
    const t2 = await oturumla(c, KUL.tes, "stk2_teslim_al", TES(a2, 3));
    ok("A3-P4 dar yetkili (yalnız «teslim al») kullanıcı personel ve fason işini teslim alır (tüketim 6, ustada 0)",
      t1.ok && t2.ok && (await usta(c, a1)) === "0" && (await usta(c, a2)) === "0", `${kodu(t1)} ${kodu(t2)} ${t1.ok ? "" : kisa(t1.ileti)} ${t2.ok ? "" : kisa(t2.ileti)}`);
    // A3 12. tur (kullanıcı kuralı): fason rolü KİMLİKLE — cari etiketini kaybetse de kayıtlı fason iş almaya devam eder (önceki turda
    // etiket kaybı M2206 veriyordu; o davranış bilerek değişti). Rol işe yazıldığı anın değeridir.
    await c.query("update cariler set ek = null where id = $1", [PER.fasonT]);
    const r5 = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, PER.fasonT, 1));
    const a5 = await atm(r5);
    ok("A3-P5 cari «Fasoncu» etiketini kaybedince: kimlikli fason kaydı sürer — verilmiş iş fason, YENİ iş de kabul ve rolü fason",
      (await rol(a3)) === "fason" && r5.ok && (await rol(a5)) === "fason", `${await rol(a3)} ${kodu(r5)} ${r5.ok ? await rol(a5) : kisa(r5.ileti)}`);
    // Yarış: cari pasife alınırken İşi Ver — cari satırı paylaşımlı kilitli; pasif kesinleşince İşi Ver eski durumla yazmaz.
    const yar = await ikili(db, "update cariler set pasif = true where id = $1", [PER.fasonP], "select stk2_is_ver($1::jsonb) r", [JSON.stringify(VER(A1, PER.fasonP, 1))]);
    ok("A3-P6 yarış: fason cari pasife alınırken İşi Ver bekler, pasif kesinleşince M2206 (pasif ustaya iş yazılmaz)",
      yar.a.ok && yar.bekledi && kodu(yar.b) === "M2206", `${kodu(yar.a)} ${kodu(yar.b)} bekledi=${yar.bekledi}`);
    const tz = await temizMi(c);
    ok("A3-P7 denetim temiz", tz.temiz, tz.d);
  } finally { await c.end(); }
}

// ════════════════ L — hurda telafisi (A3 11. tur): kaynak hurdaya bağlı, tek kez kapasite, kova, adım sınırı, stok yok, engeller ════════════════
async function grupL() {
  yaz("\n── L — hurda telafisi: kaynak hurda kimliğine bağlı; aynı hurda bir kez kapasite açar (eşzamanlı dahil); plan / telafi kovası ayrı; hurda adımından sonraki adıma telafi yok; stok satırı yok; geri alma engelleri; kapanış ve üretilmeyen");
  const { db, c } = await kopya("l");
  const { D } = FX;
  const atm = async (r) => (r.ok ? deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]) : null);
  const tlf = (y) => cagir(c, "stk2_uretim_telafi", y);
  const stok = async () => JSON.stringify((await c.query(`select (select count(*) from stk2_fis) f, (select count(*) from stk2_hareket) h,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk_bakiye t) b,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_usta_bakiye t) u,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_tahsis_bakiye t) t`)).rows[0]);
  const av = async (a) => tek(c, `select trim_scale(verilebilir)::text k, trim_scale(telafi_kapasite)::text tk, trim_scale(telafi_verilebilir)::text tv,
    trim_scale(hurda)::text h, trim_scale(teslim_alinan)::text t from stk2_uretim_adim_v where adim_id = $1`, [a]);
  const hv = async (h) => tek(c, "select trim_scale(telafi_edilen)::text e, trim_scale(telafi_kalan)::text k from stk2_hurda_v where hurda_islem_id = $1", [h]);
  const uv = async (u) => tek(c, `select uretim_durumu d, trim_scale(planlanan)::text p, trim_scale(saglam)::text s, trim_scale(hurda)::text h, trim_scale(telafi)::text tf,
    trim_scale(telafi_tamamlanan)::text tt, trim_scale(telafi_bekleyen)::text tb, trim_scale(eksik)::text e, trim_scale(uretilmeyen)::text n
    from stk2_uretim_v where uretim_id = $1`, [u]);
  const engelEsit = async (u) => {
    const isl = (await c.query("select islem_id, geri_alinabilir g, engeller e from stk2_uretim_geri_v where uretim_id = $1 and not iptal order by olusturma", [u])).rows;
    const uy = [];
    for (const x of isl) {
      await c.query("begin");
      const r = await cagirTx(c, "stk2_uretim_geri_al", GERI(x.islem_id));
      await c.query("rollback");
      if (r.ok !== x.g || (!r.ok && (x.e.length === 0 || x.e[0].kod !== r.kod))) uy.push(`${x.islem_id}:${x.g}/${kodu(r)}`);
    }
    return { n: isl.length, uy, kodlar: isl.flatMap((x) => x.e.map((y) => y.kod)) };
  };
  try {
    await F_.bas(c, BAS("ur-1", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 40 }] }));
    const [I1] = await ihler(c, "ur-1");
    const [A1, A2] = await adimlar(c, "ur-1");
    const k1 = await atm(await F_.ver(c, VER(A1, PER.u1, 20, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 40 }])));
    const t1 = await F_.tes(c, TES(k1, 15, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 34 }], HURDA(2)));
    const t1b = await F_.tes(c, TES(k1, 3));
    const H1 = t1.ok ? t1.s.islem_id : null;
    const v0 = await F_.ver(c, VER(A1, PER.u2, 1));
    const a0 = await av(A1);
    ok("A3-L1 hurda tek başına kapasite açmaz: kesimde 20 verildi (18 sağlam + 2 hurda) → yeni iş M2217; telafi kapasitesi 0",
      t1.ok && t1b.ok && kodu(v0) === "M2217" && a0.k === "0" && a0.tk === "0" && a0.h === "2", `${kodu(t1)} ${kodu(t1b)} ${kodu(v0)} ${JSON.stringify(a0)}`);
    const x0 = await stok();
    const n0 = await deger(c, "select count(*)::int from stk2_uretim_telafi");
    const e1 = await tlf(TLF(H1, 1, { gerekce: " " }));
    const e2 = await tlf(TLF(H1, 0));
    const e3 = await tlf(TLF("ugi-yok", 1));
    const e4 = await tlf(TLF(t1b.s.islem_id, 1));
    const e5 = await tlf(TLF(H1, 3));
    ok("A3-L2 telafi kaynak hurda kimliğiyle açılır: gerekçesiz M2015, adet 0 M2213, olmayan işlem / hurdasız teslim M2226, hurda adedini aşan (3 > 2) M2225 — hiçbir şey değişmez",
      kodu(e1) === "M2015" && kodu(e2) === "M2213" && kodu(e3) === "M2226" && kodu(e4) === "M2226" && kodu(e5) === "M2225"
      && (await deger(c, "select count(*)::int from stk2_uretim_telafi")) === n0, [e1, e2, e3, e4, e5].map(kodu).join(" ") + " | " + kisa(e5.ileti, 160));
    const y1 = await oturumla(c, KUL.urt, "stk2_uretim_telafi", TLF(H1, 1));
    const y2 = await oturumla(c, KUL.tes, "stk2_uretim_telafi", TLF(H1, 1));
    const y3 = await oturumla(c, KUL.kap, "stk2_uretim_telafi", TLF(H1, 1));
    const y4 = await oturumla(c, KUL.htf, "stk2_uretim_telafi", TLF(H1, 1), { kesinlestir: false });
    const y5 = await oturumla(c, KUL.htf, "stk2_is_ver", VER(A1, PER.u2, 1));
    ok("A3-L3 yetki ayrı anahtar (uretim.hurda_telafi): başlat + ver + teslim yetkili 42501, yalnız teslim al 42501, yalnız eksikle kapat 42501; yalnız «hurda telafisi» yetkili kabul (geri sarıldı) ama İşi Ver çalıştıramaz (42501)",
      kodu(y1) === "42501" && kodu(y2) === "42501" && kodu(y3) === "42501" && y4.ok && kodu(y5) === "42501", [y1, y2, y3, y4, y5].map(kodu).join(" "));
    const yar = await ikili(db, "select stk2_uretim_telafi($1::jsonb) r", [JSON.stringify(TLF(H1, 2, { baslangic_adim_id: A1 }))],
      "select stk2_uretim_telafi($1::jsonb) r", [JSON.stringify(TLF(H1, 2, { baslangic_adim_id: A1 }))]);
    const T1 = yar.a.ok ? yar.a.rows[0].r.telafi_islem_id : null;
    const e6 = await tlf(TLF(H1, 1));
    const h3 = await hv(H1), a3 = await av(A1), a3b = await av(A2);
    const tr = await tek(c, "select hurda_islem_id h, hurda_adim_id d, trim_scale(adet)::text n, gecerli g from stk2_uretim_telafi_v where telafi_islem_id = $1", [T1]);
    ok("A3-L4 aynı hurdaya eşzamanlı iki telafi (2 + 2, hurda 2): ikincisi bekler ve M2225; ardından 1 daha M2225 — hurda bir kez kapasite açar; telafi kaynak hurdaya ve adımına bağlı; stok / usta / tahsis / fiş satırı YOK; kesim telafi kapasitesi 2 (plan kovası 0), dikim (hurdadan sonraki adım) 0",
      yar.a.ok && yar.bekledi && kodu(yar.b) === "M2225" && kodu(e6) === "M2225" && h3.e === "2" && h3.k === "0" && tr && tr.h === H1 && tr.d === A1 && tr.n === "2" && tr.g
      && (await stok()) === x0 && a3.k === "0" && a3.tk === "2" && a3.tv === "2" && a3b.tk === "0",
      `${kodu(yar.a)} ${kodu(yar.b)} bekledi=${yar.bekledi} ${kodu(e6)} ${JSON.stringify(h3)} ${JSON.stringify(a3)} dikim ${JSON.stringify(a3b)}`);
    const w1 = await F_.ver(c, VER(A1, PER.u2, 3, null, { telafi_islem_id: T1 }));
    const w2 = await F_.ver(c, VER(A2, PER.u2, 1, null, { telafi_islem_id: T1 }));
    const w3 = await F_.ver(c, VER(A1, PER.u2, 1, null, { telafi_islem_id: "ugi-yok" }));
    const w4 = await F_.ver(c, VER(A1, PER.u2, 1, null, { telafi_islem_id: T1, tamir_kaynak_atama_id: k1 }));
    const w5 = await F_.ver(c, VER_EK(k1, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 1 }], { telafi_islem_id: T1 }));
    const w6 = await F_.ver(c, VER(A1, PER.u2, 1));
    ok("A3-L5 kova: telafiyle 3 (kova 2) M2217; hurdadan sonraki adıma (dikim) telafi M2224; olmayan telafi M2224; tamir + telafi M2012; var olan işe telafi bağı M2012; telafisiz yeni iş (plan kovası dolu) M2217",
      kodu(w1) === "M2217" && kodu(w2) === "M2224" && kodu(w3) === "M2224" && kodu(w4) === "M2012" && kodu(w5) === "M2012" && kodu(w6) === "M2217",
      [w1, w2, w3, w4, w5, w6].map(kodu).join(" "));
    const yar2 = await ikili(db, "select stk2_is_ver($1::jsonb) r", [JSON.stringify(VER(A1, PER.u2, 2, null, { telafi_islem_id: T1 }))],
      "select stk2_is_ver($1::jsonb) r", [JSON.stringify(VER(A1, PER.fasonP, 2, null, { telafi_islem_id: T1 }))]);
    const kt = yar2.a.ok ? await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [yar2.a.rows[0].r.islem_id]) : null;
    const a5 = await av(A1);
    const kb = await tek(c, "select telafi_islem_id t, usta_rol r from stk2_atama_v where atama_id = $1", [kt]);
    ok("A3-L6 eşzamanlı iki telafi işi (2 + 2, kova 2): ikincisi bekler, M2217; verilen iş telafiye bağlı (stk2_atama_v.telafi_islem_id); telafi kovası 0",
      yar2.a.ok && yar2.bekledi && kodu(yar2.b) === "M2217" && kb && kb.t === T1 && a5.tv === "0" && a5.k === "0",
      `${kodu(yar2.a)} ${kodu(yar2.b)} bekledi=${yar2.bekledi} ${JSON.stringify(kb)} ${JSON.stringify(a5)}`);
    const g1 = await F_.geri(c, GERI(T1));
    const gb = await F_.geri(c, GERI(t1b.s.islem_id)); // aynı işin sonraki teslimi (M2252 sırası) önce geri alınır
    const g2 = await F_.geri(c, GERI(H1));
    const ee = await engelEsit("ur-1");
    ok("A3-L7 geri alma: telafiyle verilmiş iş dururken telafi M2259; hurdalı teslim (telafisi dururken) M2259 — önce telafi işi, sonra telafi; engel görünümü gerçek sonuçla birebir",
      kodu(g1) === "M2259" && gb.ok && kodu(g2) === "M2259" && ee.uy.length === 0 && ee.kodlar.includes("M2259"),
      `${kodu(g1)} ${kodu(gb)} ${kodu(g2)} ${ee.n} işlem ${ee.uy.join(" ")}`);
    // Tamamlanma: telafi işi 2 sağlam → kesim 20; dikim 20 → üretim tamamlandı; tamamlanmış üretimde telafi M2262.
    await malzemeVer(c, kt, 2);
    const tk = await F_.tes(c, TES(kt, 2));
    const tk2 = await F_.tes(c, TES(k1, 3));
    const d1 = await atm(await F_.ver(c, VER(A2, PER.u1, 20))); await malzemeVer(c, d1, 20);
    const td = await F_.tes(c, TES(d1, 20, null, { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 20 }] }));
    const u8 = await uv("ur-1");
    const z1 = await tlf(TLF(H1, 1));
    ok("A3-L8 telafi işi teslim alınır (beden tavanı emir + telafi: 18 + 2 hurda + 2 telafi = 22 işlenen kabul); kesim 20 sağlam, dikim 20 → üretim tamamlandı (planlanan 20, sağlam 20, hurda 2, telafi 2, üretilmeyen 0); tamamlanmış üretimde telafi M2262",
      tk.ok && tk2.ok && td.ok && u8.d === "tamamlandi" && u8.s === "20" && u8.h === "2" && u8.tf === "2" && u8.n === "0" && kodu(z1) === "M2262",
      `${kodu(tk)} ${kodu(tk2)} ${kodu(td)} ${JSON.stringify(u8)} ${kodu(z1)}`);
    // Üretilmeyen: telafisi açılmış ama yapılmamış birim eksiği AÇIKLAMAZ (ur-2).
    await F_.bas(c, BAS("ur-2", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 40 }] }));
    const [J1] = await ihler(c, "ur-2");
    const [B1, B2] = await adimlar(c, "ur-2");
    const m1 = await atm(await F_.ver(c, VER(B1, PER.u1, 20, [{ ihtiyac_id: J1, depo_id: D.A, girilen_miktar: 40 }])));
    const s1 = await F_.tes(c, TES(m1, 18, null, HURDA(2)));
    const T2r = await tlf(TLF(s1.s.islem_id, 2));
    const m2 = await atm(await F_.ver(c, VER(B1, PER.fasonP, 2, null, { telafi_islem_id: T2r.s.telafi_islem_id }))); await malzemeVer(c, m2, 2);
    const s2 = await F_.tes(c, TES(m2, 1));
    const ip = await F_.ipt(c, { istek: ist("ipt"), atama_id: m2, aciklama: "telafinin kalanı yapılmayacak" });
    const m3 = await atm(await F_.ver(c, VER(B2, PER.u1, 19))); await malzemeVer(c, m3, 19);
    const s3 = await F_.tes(c, TES(m3, 19, null, { mamul: [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: 19 }] }));
    const u9 = await uv("ur-2");
    const k9a = await F_.ek(c, EK("ur-2", 19, 2, 1));
    const k9 = await F_.ek(c, EK("ur-2", 19, 2, 0));
    const kr = k9.ok ? await tek(c, `select trim_scale(telafi)::text tf, trim_scale(telafi_tamamlanan)::text tt, trim_scale(telafi_bekleyen)::text tb,
      trim_scale(uretilmeyen)::text n from stk2_uretim_kapanis where islem_id = $1`, [k9.s.islem_id]) : {};
    const z2 = await tlf(TLF(s1.s.islem_id, 1));
    const z3 = await F_.geri(c, GERI(T2r.s.telafi_islem_id));
    // A3 12. tur (kullanıcı kuralı: açılmış telafi işi tamamlanmış telafiyle karıştırılmaz): 11. turdaki "üretilmeyen 1" açılan telafiyi
    // (2) iki hurdanın da yerini almış saydığı için çıkıyordu; gerçekte yalnız 1 telafi birimi üretime girdi ve sağlam çıktı. Doğru
    // döküm: eksik 1 = hurda 2 − tamamlanan telafi 1 + üretilmeyen 0; telafinin 1'i açık bekliyor (telafi_bekleyen 1).
    ok("A3-L9 ÖRNEK (planlanan 20): kesimde 18 sağlam + 2 hurda; telafi 2 açıldı, telafi işinin 1'i sağlam teslim, 1'i iptal; dikim 19 → sağlam 19, hurda 2, telafi açılan 2 / tamamlanan 1 / bekleyen 1, eksik 1, üretilmeyen 0 (eksik = hurda − tamamlanan + üretilmeyen); kapanış aynı sayıları kaydeder (üretilmeyen 1 gönderen bayat M2263); kapalı üretimde telafi M2262, telafinin geri alınması reddedilir",
      s1.ok && T2r.ok && s2.ok && ip.ok && s3.ok && u9.s === "19" && u9.h === "2" && u9.tf === "2" && u9.tt === "1" && u9.tb === "1" && u9.e === "1" && u9.n === "0"
      && kodu(k9a) === "M2263" && k9.ok && kr.tf === "2" && kr.tt === "1" && kr.tb === "1" && kr.n === "0" && kodu(z2) === "M2262" && ["M2258", "M2259"].includes(kodu(z3)),
      `${JSON.stringify(u9)} ${kodu(k9a)} ${kodu(k9)} ${JSON.stringify(kr)} ${kodu(z2)} ${kodu(z3)}`);
    // Telafi işi olmayan telafi geri alınabilir; geri alınan telafi kapasiteyi bırakır (aynı hurdaya yeniden açılabilir, iki kez sayılmaz).
    await F_.bas(c, BAS("ur-3", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.B, girilen_miktar: 40 }] }));
    const [L1] = await ihler(c, "ur-3");
    const [C1] = await adimlar(c, "ur-3");
    const n1 = await atm(await F_.ver(c, VER(C1, PER.u2, 20, [{ ihtiyac_id: L1, depo_id: D.B, girilen_miktar: 40 }])));
    const q1 = await F_.tes(c, TES(n1, 17, null, HURDA(3)));
    const T3 = await tlf(TLF(q1.s.islem_id, 3));
    const gq = await F_.geri(c, GERI(T3.s.telafi_islem_id));
    const hq = await hv(q1.s.islem_id), cq = await av(C1);
    const T4 = await tlf(TLF(q1.s.islem_id, 3));
    const T5 = await tlf(TLF(q1.s.islem_id, 1));
    ok("A3-L10 telafi işi olmayan telafi geri alınır: kapasite kapanır (telafi edilen 0, kapasite 0); aynı hurdaya yeniden 3 açılır, fazlası M2225 (geri alınan iki kez sayılmaz)",
      q1.ok && T3.ok && gq.ok && hq.e === "0" && cq.tk === "0" && T4.ok && kodu(T5) === "M2225", `${kodu(gq)} ${JSON.stringify(hq)} ${JSON.stringify(cq)} ${kodu(T4)} ${kodu(T5)}`);
    const tz = await temizMi(c);
    const kodlar = (await c.query("select string_agg(kod, ',' order by kod) s from stk2_a3_denetim_v where kod in ('U11', 'U15', 'U19')")).rows[0].s;
    ok("A3-L11 denetim temiz (U11 kapasite iki kova, U15 kapanış telafi dahil, U19 telafi ≤ hurda ve telafi işi ≤ telafi)", tz.temiz && kodlar === "U11,U15,U19", `${kodlar} ${tz.d}`);
  } finally { await c.end(); }
}

// ════════════════ Q — fason rolü KİMLİKLE (A3 12. tur): kontrollü ilk eşleme, elle kayıt (bayat ret), etiket adı karar vermez ════════════════
async function grupQ() {
  yaz("\n── Q — fason rolü kimlikle: etiket değişse de iş alma hakkı değişmez; eşlenmemiş «Fasoncu» etiketli cari iş almaz (açık yönlendirme); ilk eşleme ve elle kayıt yalnız cari düzenleme yetkisiyle; bayat ekran reddi; geçmiş; doğrudan yazma kapalı");
  const { db, c } = await kopya("q");
  const atm = async (r) => (r.ok ? deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]) : null);
  const rol = async (a) => deger(c, "select usta_rol from stk2_atama_v where atama_id = $1", [a]);
  const FY = "per-a3-fy";
  const esl = (ids, ek = {}) => ({ istek: ist("fe"), cari_ids: ids, ...ek });
  const kay = (id, fason, onceki, ek = {}) => ({ istek: ist("fk"), cari_id: id, fason, onceki, ...ek });
  const fv = async (id) => tek(c, "select fason, kaynak, esleme_bekliyor e, rol, etiket from stk2_usta_fason_v where cari_id = $1", [id]);
  const gsay = async (id) => Number(await deger(c, "select count(*) from stk2_usta_fason_gecmis where cari_id = $1", [id]));
  try {
    await F_.bas(c, BAS("ur-1", { ihtiyaclar: [] }));
    const [A1] = await adimlar(c, "ur-1");
    // Etiket ADI değişir («Fasoncu» → «Dış atölye»): kimlikli fason kaydı iş alma hakkını korur.
    await c.query(`update cariler set ek = jsonb_set(coalesce(ek, '{}'::jsonb), '{altTip}', '"Dış atölye"') where id = $1`, [PER.fasonT]);
    const r1 = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, PER.fasonT, 1));
    ok("A3-Q1 «Fasoncu» etiketinin adı değişince (Dış atölye) Tedarikçi-temelli fason YİNE iş alır, rol fason (etiket adı karar vermez)",
      r1.ok && (await rol(await atm(r1))) === "fason", `${kodu(r1)} ${r1.ok ? await rol(await atm(r1)) : kisa(r1.ileti)}`);
    // Eşlenmemiş yeni «Fasoncu» etiketli cari: iş almaz (açık yönlendirme), aday listesinde yok, fason listesinde «eşleme bekliyor».
    await c.query("insert into cariler (id, unvan, tip, ek) values ($1, 'Sınama fason yeni', 'Tedarikçi', '{\"altTip\": \"Fasoncu\"}')", [FY]);
    const r2 = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, FY, 1));
    const ad2 = Number(await deger(c, "select count(*) from stk2_usta_aday_v where id = $1", [FY]));
    const f2 = await fv(FY);
    ok("A3-Q2 eşlenmemiş «Fasoncu» etiketli cari: İşi Ver M2206 (ad + kimlik + «Fason ustalar'dan eşleyin»), usta aday listesinde yok, fason listesinde «eşleme bekliyor»",
      kodu(r2) === "M2206" && adliMi(r2, "Sınama fason yeni", FY, "Fason ustalar") && ad2 === 0 && f2 && f2.e === true && f2.fason === null,
      `${kodu(r2)} ${kisa(r2.ileti, 160)} aday:${ad2} ${JSON.stringify(f2)}`);
    // İlk eşleme yetkisi: yalnız cari düzenleme.
    const y1 = await oturumla(c, KUL.ver, "stk2_usta_fason_ilk_esleme", esl([FY]));
    const y2 = await oturumla(c, KUL.gor, "stk2_usta_fason_ilk_esleme", esl([FY]));
    const y3 = await oturumla(c, KUL.urt, "stk2_usta_fason_kaydet", kay(FY, true, null));
    const e1 = await oturumla(c, KUL.car, "stk2_usta_fason_ilk_esleme", esl([]));
    const e2 = await oturumla(c, KUL.car, "stk2_usta_fason_ilk_esleme", esl([FY, FY]));
    const e3 = await oturumla(c, KUL.car, "stk2_usta_fason_ilk_esleme", esl([PER.u1]));
    const e4 = await oturumla(c, KUL.car, "stk2_usta_fason_ilk_esleme", esl([PER.fasonP]));
    const e5 = await oturumla(c, KUL.car, "stk2_usta_fason_ilk_esleme", esl(["per-yok"]));
    const e6 = await oturumla(c, KUL.car, "stk2_usta_fason_ilk_esleme", esl([FY, PER.u1])); // biri uygun değilse HİÇBİRİ eşlenmez
    ok("A3-Q3 ilk eşleme / elle kayıt yalnız cari düzenleme yetkisiyle: malzeme ver, görüntüleme, üretim yetkilisi 42501; boş liste, aynı cari iki kez, etiketsiz cari, zaten kayıtlı cari, olmayan cari M2268; karışık listede biri uygunsuzsa hiçbiri eşlenmez",
      [y1, y2, y3].every((r) => kodu(r) === "42501") && [e1, e2, e3, e4, e5, e6].every((r) => kodu(r) === "M2268") && adliMi(e4, "zaten") && (await fv(FY)).fason === null,
      [y1, y2, y3, e1, e2, e3, e4, e5, e6].map(kodu).join(" ") + " | " + kisa(e3.ileti, 120));
    const istekQ = ist("fe");
    const m1 = await oturumla(c, KUL.car, "stk2_usta_fason_ilk_esleme", { istek: istekQ, cari_ids: [FY] });
    const m2 = await oturumla(c, KUL.car, "stk2_usta_fason_ilk_esleme", { istek: istekQ, cari_ids: [FY] });
    const f4 = await fv(FY), g4 = await gsay(FY);
    const gs = await tek(c, "select eski, yeni, kaynak, etiket, olusturan is not null o from stk2_usta_fason_gecmis where cari_id = $1", [FY]);
    const r4 = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, FY, 1));
    ok("A3-Q4 cari düzenleme yetkilisi eşler: fason kaydı (ilk_esleme), geçmiş 1 satır (önceki yok → fason, etiket «Fasoncu», yazan oturum kimliği); aynı istekle tekrar aynı sonuç (ikinci kayıt yok); artık iş alır, rol fason",
      m1.ok && m2.ok && esit(m1.s, m2.s) && f4.fason === true && f4.kaynak === "ilk_esleme" && f4.e === false && g4 === 1 && gs.eski === null && gs.yeni === true
      && gs.etiket === "Fasoncu" && gs.o && r4.ok && (await rol(await atm(r4))) === "fason",
      `${kodu(m1)} ${kodu(m2)} ${JSON.stringify(f4)} geçmiş ${g4} ${JSON.stringify(gs)} ${kodu(r4)}`);
    // Elle kayıt: bayat ekran reddi; geçerli önceki durumla kabul; fason çıkarılınca rol temel tipten (Tedarikçi → iş almaz).
    const k1 = await oturumla(c, KUL.car, "stk2_usta_fason_kaydet", kay(FY, false, false));
    const k2 = await oturumla(c, KUL.car, "stk2_usta_fason_kaydet", kay(FY, false, null));
    const k3 = await oturumla(c, KUL.car, "stk2_usta_fason_kaydet", (({ onceki, ...y }) => y)(kay(FY, false, true)));
    const k4 = await oturumla(c, KUL.car, "stk2_usta_fason_kaydet", kay(FY, true, true));
    const k5 = await oturumla(c, KUL.car, "stk2_usta_fason_kaydet", kay(FY, false, true));
    const r5 = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, FY, 1));
    const f5 = await fv(FY);
    ok("A3-Q5 elle kayıt: ekranın gördüğü önceki durum yanlışsa (false / kayıt yok) M2267 bayat; önceki durum verilmezse M2268; değişiklik yoksa M2268; doğru önceki durumla fason çıkarılır (elle) → Tedarikçi temel tipi tek başına iş almaz (M2206); geçmiş 2 satır",
      kodu(k1) === "M2267" && kodu(k2) === "M2267" && kodu(k3) === "M2268" && kodu(k4) === "M2268" && k5.ok && f5.fason === false && f5.kaynak === "elle"
      && kodu(r5) === "M2206" && (await gsay(FY)) === 2 && adliMi(k1, "Sınama fason yeni"),
      `${[k1, k2, k3, k4, k5, r5].map(kodu).join(" ")} ${JSON.stringify(f5)} | ${kisa(k1.ileti, 140)}`);
    // Elle ekleme: Personel-temelli etiketsiz cari fason yapılır; pasif cari reddedilir. A3 13. tur (kullanıcı): Müşteri temel tipi tek
    // başına engel değil — açıkça verilen fason rolü esas; cari kartı (tip / etiket) değişmez, müşteri rolü korunur.
    const mk0 = JSON.stringify((await c.query("select tip, ek from cariler where id = $1", [PER.musteri])).rows[0]);
    const k6 = await oturumla(c, KUL.car, "stk2_usta_fason_kaydet", kay(PER.u2, true, null));
    const k7 = await oturumla(c, KUL.car, "stk2_usta_fason_kaydet", kay(PER.musteri, true, null));
    const k8 = await oturumla(c, KUL.car, "stk2_usta_fason_kaydet", kay(PER.pasif, true, null));
    const k9 = await oturumla(c, KUL.car, "stk2_usta_fason_kaydet", kay(FY, true, false));
    const r6 = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, PER.u2, 1));
    const r7 = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, FY, 1));
    const rm = await oturumla(c, KUL.ver, "stk2_is_ver", VER(A1, PER.musteri, 1));
    const mk1 = JSON.stringify((await c.query("select tip, ek from cariler where id = $1", [PER.musteri])).rows[0]);
    ok("A3-Q6 elle ekleme: etiketsiz Personel cari fason yapılır (iş rolü fason); Müşteri temel tipli cari AÇIKÇA fason yapılır (A3 13. tur) ve fason rolüyle iş alır, cari kartı aynen (müşteri rolü korunur); pasif cari M2268; çıkarılmış fason yeniden eklenir (önceki false) ve iş alır",
      k6.ok && k7.ok && kodu(k8) === "M2268" && k9.ok && r6.ok && (await rol(await atm(r6))) === "fason" && r7.ok && rm.ok && (await rol(await atm(rm))) === "fason" && mk0 === mk1 && /Müşteri/.test(mk1),
      [k6, k7, k8, k9, r6, r7, rm].map(kodu).join(" ") + " " + mk1);
    // Eşzamanlı iki ekran aynı önceki durumla: ikincisi bekler ve bayat (M2267) — sessiz üzerine yazma yok.
    const yar = await ikili(db, "select stk2_usta_fason_kaydet($1::jsonb) r", [JSON.stringify(kay(PER.u2, false, true))],
      "select stk2_usta_fason_kaydet($1::jsonb) r", [JSON.stringify(kay(PER.u2, false, true))]);
    ok("A3-Q7 aynı önceki durumu gören iki ekran eşzamanlı: ikincisi bekler ve M2267 (bayat)", yar.a.ok && yar.bekledi && kodu(yar.b) === "M2267",
      `${kodu(yar.a)} ${kodu(yar.b)} bekledi=${yar.bekledi}`);
    // Doğrudan yazma kapalı; görünümde mali / kişi alanı yok; okuma yetkili okur.
    const d1 = await rolle(c, KUL.car, "insert into stk2_usta_fason (cari_id, aktif, kaynak) values ($1, true, 'elle')", [PER.u1]);
    const d2 = await rolle(c, KUL.car, "update stk2_usta_fason set aktif = false where cari_id = $1", [PER.fasonP]);
    const d3 = await dene(c, "insert into stk2_usta_fason (cari_id, aktif, kaynak) values ($1, true, 'elle')", [PER.u1]);
    const d4 = await dene(c, "update stk2_usta_fason set aktif = false where cari_id = $1", [PER.fasonP]);
    const okv = await rolle(c, KUL.gor, "select * from stk2_usta_fason_v where cari_id = $1", [PER.fasonP]);
    const okg = await rolle(c, KUL.gor, "select * from stk2_usta_fason_gecmis_v where cari_id = $1", [FY]);
    const sut = [...Object.keys((okv.rows || [])[0] || {}), ...Object.keys((okg.rows || [])[0] || {})];
    ok("A3-Q8 fason tablosuna doğrudan yazma: uygulama rolü 42501, yönetici bağlantısı (işlev dışı) M2010; görünümler okuma yetkilisine açık, sütunlarda tutar / bakiye / ücret / kişi (olusturan / e-posta) yok",
      kodu(d1) === "42501" && kodu(d2) === "42501" && kodu(d3) === "M2010" && kodu(d4) === "M2010" && okv.ok && okg.ok && okv.rows.length === 1 && okg.rows.length === 3
      && !sut.some((s) => /tutar|bakiye|ucret|maliyet|borc|alacak|olusturan|eposta/.test(s)),
      `${[d1, d2, d3, d4].map(kodu).join(" ")} okuma ${kodu(okv)}/${kodu(okg)} ${okg.rows ? okg.rows.length : ""} [${sut.join(",")}]`);
    const tz = await temizMi(c);
    ok("A3-Q9 denetim temiz", tz.temiz, tz.d);
  } finally { await c.end(); }
}

// ════════════════ W — telafi beden / varyant bağı, başlangıç adımı, akış sırası, örnek sayım (A3 12. tur) ════════════════
async function grupW() {
  yaz("\n── W — telafi kaynak hurdanın bedenine ve mamul varyantına bağlı; bir bedenin hurdası başka bedenin tavanını artırmaz; telafi önceki adımdan başlar, aynı hurdaya adım başına ayrı hak doğmaz; sonraki adım önceki adımın telafi teslimiyle açılır; hurda stok / serbest stoğa karışmaz; ÖRNEK: planlanan / sağlam / hurda / telafi bekleyen / üretilmeyen");
  const { db, c } = await kopya("w");
  const { D } = FX;
  const atm = async (r) => (r.ok ? deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]) : null);
  const tlf = (y) => cagir(c, "stk2_uretim_telafi", y);
  const uv = async (u) => tek(c, `select uretim_durumu d, trim_scale(planlanan)::text p, trim_scale(saglam)::text s, trim_scale(hurda)::text h, trim_scale(telafi)::text tf,
    trim_scale(telafi_tamamlanan)::text tt, trim_scale(telafi_bekleyen)::text tb, trim_scale(eksik)::text e, trim_scale(uretilmeyen)::text n
    from stk2_uretim_v where uretim_id = $1`, [u]);
  const av = async (a) => tek(c, `select trim_scale(verilebilir)::text k, trim_scale(telafi_kapasite)::text tk, trim_scale(telafi_verilebilir)::text tv
    from stk2_uretim_adim_v where adim_id = $1`, [a]);
  const stok = async () => JSON.stringify((await c.query(`select (select count(*) from stk2_fis) f, (select count(*) from stk2_hareket) h,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk_bakiye t) b,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_ayirma_oneri_v t) s`)).rows[0]);
  const B40 = "b-40", B41 = "b-41";
  // Son adım (dikim) teslimi mamul girişi ister (M2216): sağlam adet varyant varyant Depo A'ya; hurda mamul girişine KATILMAZ.
  const MAM = (n40, n41) => ({ mamul: [...(n40 ? [{ varyant_id: V.S40, depo_id: D.A, girilen_miktar: n40 }] : []), ...(n41 ? [{ varyant_id: V.S41, depo_id: D.A, girilen_miktar: n41 }] : [])] });
  const depoC = async () => JSON.stringify((await c.query(`select (select count(*) from stk2_hareket where depo_id = $1) h,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk_bakiye t where depo_id = $1) b,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_ayirma_oneri_v t where depo_id = $1) s`, [D.C])).rows[0]);
  const bak = async (v) => deger(c, "select coalesce(trim_scale(sum(miktar))::text, '0') from stk_bakiye where varyant_id = $1", [v]);
  try {
    // Bedenli emir: Siyah, 40 × 12 + 41 × 8 = 20; malzemesiz iki adım (konu tüketim değil).
    await c.query(`insert into uretim (id, siparis_no, urun_id, adet, renk, ek, beden_miktarlari) values ('ur-5', 'SNM-5', '${UE}', 20, 'Siyah',
      '{"renkId": "r-siyah", "olcuIdleri": {"40": "b-40", "41": "b-41"}}'::jsonb, '[{"beden": "40", "miktar": 12}, {"beden": "41", "miktar": 8}]'::jsonb)`);
    const b0 = await F_.bas(c, BAS("ur-5", { ihtiyaclar: [] }));
    const [A1, A2] = await adimlar(c, "ur-5");
    const k1 = await atm(await F_.ver(c, VER(A1, PER.u1, 20)));
    const kt = await F_.tes(c, TES(k1, 20, null, { bedenler: [{ olcu_id: B40, adet: 12 }, { olcu_id: B41, adet: 8 }] }));
    const d1 = await atm(await F_.ver(c, VER(A2, PER.u2, 20)));
    const BED = [{ olcu_id: B40, adet: 12 }, { olcu_id: B41, adet: 8 }];
    const HB = (ek = {}) => HURDA(3, { hurda_bedenler: [{ olcu_id: B40, adet: 3 }], ...ek });
    const h0 = await F_.tes(c, TES(d1, 17, null, { bedenler: BED, ...MAM(9, 8), ...HURDA(3, { hurda_bedenler: undefined }) }));
    const h0b = await F_.tes(c, TES(d1, 17, null, { ...MAM(9, 8), ...HB() }));
    const h0c = await F_.tes(c, TES(d1, 17, null, { bedenler: [{ olcu_id: B40, adet: 9 }, { olcu_id: B41, adet: 11 }], ...MAM(9, 8), ...HB({ hurda_bedenler: [{ olcu_id: B41, adet: 3 }] }) }));
    const h0d = await F_.tes(c, TES(d1, 17, null, { bedenler: BED, ...MAM(9, 8), ...HB({ hurda_bedenler: [{ olcu_id: B40, varyant_id: "vry-ekr-Taba-40", adet: 3 }] }) }));
    // A3 13. tur: emrin rengi yalnız ADLA yazılıysa (renkId yok) kendiliğinden varyant seçilmez — ad eşleşmesine dayanılmaz (M2279).
    // (Model 1 kaydı renk ADINDAN kimliği kendiliğinden damgalar; kimliksiz durum, kaydı olmayan bir renk adıyla oluşur.)
    await c.query(`update uretim set renk = 'Kayıtsız renk', ek = ek - 'renkId' where id = 'ur-5'`);
    const ekK = await tek(c, "select renk, ek ->> 'renkId' r from uretim where id = 'ur-5'");
    const h0e = await F_.tes(c, TES(d1, 17, null, { bedenler: BED, ...MAM(9, 8), ...HB() }));
    await c.query(`update uretim set renk = 'Siyah', ek = ek || '{"renkId": "r-siyah"}'::jsonb where id = 'ur-5'`);
    const x0 = await depoC(), s40 = await bak(V.S40), s41 = await bak(V.S41);
    const h1 = await F_.tes(c, TES(d1, 16, null, { bedenler: [{ olcu_id: B40, adet: 12 }, { olcu_id: B41, adet: 7 }], ...MAM(9, 7), ...HB() }));
    const H = h1.ok ? h1.s.islem_id : null;
    const hb = await tek(c, "select olcu_id o, varyant_id v, trim_scale(adet)::text n from stk2_hurda_beden_v where hurda_islem_id = $1", [H]);
    ok("A3-W1 çok bedenli emirde hurda: beden verilmezse M2279 (tahmin yok), teslimin işlenen beden dağılımı verilmezse M2279, bedende işlenenden fazla hurda (41'de 3 > 0) M2279, başka renk varyantı M2279; emrin rengi yalnız adla yazılıysa (renk kimliği yok) varyant kendiliğinden SEÇİLMEZ — M2279 «kimliksiz» (ad eşleşmesine dayanılmaz, A3 13. tur); doğru kayıtta hurda 40 bedenine ve mamul varyantına (Siyah 40, kimlikli kapsamdan kesin tek aday) bağlanır",
      b0.ok && kt.ok && [h0, h0b, h0c, h0d, h0e].every((r) => kodu(r) === "M2279") && ekK.r === null && /kimliksiz/.test(h0e.ileti || "") && h1.ok && hb && hb.o === B40 && hb.v === V.S40 && hb.n === "3",
      `${kodu(b0)} ${kodu(kt)} ${[h0, h0b, h0c, h0d, h0e].map(kodu).join(" ")} ${JSON.stringify(ekK)} ${kodu(h1)} ${JSON.stringify(hb)} | ${kisa(h0.ileti, 100)} | ${kisa(h0c.ileti, 100)}`);
    const s40b = await bak(V.S40), s41b = await bak(V.S41);
    ok("A3-W2 hurda konumu (Depo C) yalnız yer bilgisi: hurdalı teslim Depo C'ye hareket yazmaz, Depo C bakiyesi ve serbest stoğu (ayırma önerisi) değişmez; mamul stoğu yalnız SAĞLAM kadar artar (Siyah 40 +9, Siyah 41 +7 — 3 hurda serbest / satılabilir stoğa girmez)",
      (await depoC()) === x0 && Number(s40b) - Number(s40) === 9 && Number(s41b) - Number(s41) === 7, `${x0} S40 ${s40}→${s40b} S41 ${s41}→${s41b}`);
    // Beden tavanı: 40'ın hurdası/telafisi ne 40'ın emir tavanını ne 41'inkini artırır.
    const n1 = await F_.tes(c, TES(d1, 1, null, { bedenler: [{ olcu_id: B40, adet: 1 }], ...MAM(1, 0) }));
    const n2 = await F_.tes(c, TES(d1, 1, null, { bedenler: [{ olcu_id: B41, adet: 1 }], ...MAM(0, 1) }));
    ok("A3-W3 normal işte beden tavanı emirdendir: 40'ta 12 işlendi (9 sağlam + 3 hurda), işin kalan 1'i 40'a M2279 (hurda / telafi 40'ın emir tavanını artırmaz; ileti beden adını verir), 41'e kabul (41'de 8)",
      kodu(n1) === "M2279" && adliMi(n1, "«40»") && n2.ok, `${kodu(n1)} ${kodu(n2)} | ${kisa(n1.ileti, 160)}`);
    // Telafi bağları.
    const t1 = await tlf(TLF(H, 1, { baslangic_adim_id: A1, olcu_id: B41 }));
    const t2 = await tlf(TLF(H, 1, { baslangic_adim_id: "adim-yok" }));
    const t3 = await dene(c, "select stk2_uretim_telafi($1::jsonb) r", [JSON.stringify(TLF(H, 1))]);
    const ad5 = await adimlar(c, "ur-1"); // başka üretimin adımı (ur-1 başlatılmadı → boş): olmayan kimlik yerine başka üretim
    const t4 = await tlf(TLF(H, 4, { baslangic_adim_id: A1 }));
    const T = await tlf(TLF(H, 3, { baslangic_adim_id: A1 }));
    const TI = T.ok ? T.s.telafi_islem_id : null;
    const tr = await tek(c, "select olcu_id o, varyant_id v, baslangic_adim_id b, hurda_adim_id h from stk2_uretim_telafi_v where telafi_islem_id = $1", [TI]);
    const t5 = await tlf(TLF(H, 1, { baslangic_adim_id: A2 }));
    const t6 = await tlf(TLF(H, 1, { baslangic_adim_id: A1 }));
    ok("A3-W4 telafi: 41 bedenine (hurda 40'ta) M2224; olmayan / verilmeyen başlangıç adımı M2224; hurdayı aşan (4 > 3) M2225; kesimden başlayan telafi 3 → bedeni 40, varyantı Siyah 40 (hurdadan), başlangıç kesim, hurda adımı dikim; aynı hurdaya dikimden ya da kesimden İKİNCİ telafi M2225 (adım başına ayrı hak doğmaz)",
      kodu(t1) === "M2224" && kodu(t2) === "M2224" && kodu(t3) === "M2224" && kodu(t4) === "M2225" && T.ok && tr && tr.o === B40 && tr.v === V.S40 && tr.b === A1 && tr.h === A2
      && kodu(t5) === "M2225" && kodu(t6) === "M2225" && adliMi(t1, "«41» bedeninde değil"),
      `${[t1, t2, t3, t4, T, t5, t6].map(kodu).join(" ")} ${JSON.stringify(tr)} ${ad5.length} | ${kisa(t1.ileti, 140)}`);
    // Akış sırası: telafi kesimde başlar; dikimdeki telafi işi kesimin telafi teslimi kadar açılır.
    const v1 = await F_.ver(c, VER(A2, PER.u1, 1, null, { telafi_islem_id: TI }));
    const a1 = await av(A1), a2 = await av(A2);
    const tk = await atm(await F_.ver(c, VER(A1, PER.fasonP, 3, null, { telafi_islem_id: TI })));
    const v2 = await F_.tes(c, TES(tk, 3, null, { bedenler: [{ olcu_id: B41, adet: 3 }] }));
    const v3 = await F_.tes(c, TES(tk, 2));
    const a2b = await av(A2);
    const td = await atm(await F_.ver(c, VER(A2, PER.u1, 2, null, { telafi_islem_id: TI })));
    const v4 = await F_.ver(c, VER(A2, PER.u2, 1, null, { telafi_islem_id: TI }));
    const g1 = await F_.geri(c, GERI(v3.ok ? v3.s.islem_id : "yok"));
    ok("A3-W5 akış: kesim teslimi olmadan dikimde telafi işi M2217 (kesim telafi kapasitesi 3, dikim 0); kesim telafi işinin teslimi başka bedende M2279; kesimde 2 sağlam teslim → dikim telafi kapasitesi 2 (fazlası M2217); dikim telafi işi dururken kesim telafi teslimi geri alınamaz (M2259)",
      kodu(v1) === "M2217" && a1.tk === "3" && a2.tk === "0" && kodu(v2) === "M2279" && v3.ok && a2b.tk === "2" && td && kodu(v4) === "M2217" && kodu(g1) === "M2259",
      `${kodu(v1)} k:${JSON.stringify(a1)} d:${JSON.stringify(a2)} ${kodu(v2)} ${kodu(v3)} ${JSON.stringify(a2b)} ${kodu(v4)} ${kodu(g1)} | ${kisa(v2.ileti, 120)}`);
    // ÖRNEK (kullanıcının istediği döküm): planlanan 20; dikimde 17 sağlam + 3 hurda (40 bedeni); telafi 3 kesimden başladı;
    // kesimde 2 sağlam geçti, dikimde 2 sağlam → sağlam 19; tamamlanan telafi 2; kesimde 1 telafi birimi hâlâ bekliyor (telafi bekleyen 1);
    // eksik 1 = hurda 3 − tamamlanan telafi 2; üretilmeyen 0 (bekleyen telafi birimi üretilmeyen sayılmaz, iki kez sayılmaz).
    const w1 = await F_.tes(c, TES(td, 2, null, MAM(2, 0)));
    const u1 = await uv("ur-5");
    const hbt = await tek(c, "select trim_scale(telafi_edilen)::text e from stk2_hurda_beden_v where hurda_islem_id = $1", [H]);
    ok("A3-W6 ÖRNEK (planlanan 20 = 40×12 + 41×8): dikimde 17 sağlam + 3 hurda (40); telafi 3 kesimden; kesim telafisi 2 sağlam, dikim telafisi 2 sağlam → planlanan 20, sağlam 19, hurda 3, telafi açılan 3 / tamamlanan 2 / bekleyen 1, eksik 1, üretilmeyen 0; durum sürüyor; 40 bedeninin hurdasında telafi edilen 3",
      w1.ok && u1.d === "suruyor" && u1.p === "20" && u1.s === "19" && u1.h === "3" && u1.tf === "3" && u1.tt === "2" && u1.tb === "1" && u1.e === "1" && u1.n === "0" && hbt.e === "3",
      `${kodu(w1)} ${JSON.stringify(u1)} ${JSON.stringify(hbt)}`);
    // Bekleyen telafi birimi kesimde tamamlanır, dikimden geçer → sağlam 20, bekleyen 0, tamamlandı.
    const w2 = await F_.tes(c, TES(tk, 1));
    const td2 = await atm(await F_.ver(c, VER(A2, PER.u1, 1, null, { telafi_islem_id: TI })));
    const w3 = await F_.tes(c, TES(td2, 1, null, MAM(1, 0)));
    const u2 = await uv("ur-5");
    ok("A3-W7 bekleyen telafi birimi kesim → dikim normal sırayla tamamlanınca: sağlam 20, hurda 3, telafi 3 / tamamlanan 3 / bekleyen 0, eksik 0, üretilmeyen 0 → tamamlandı",
      w2.ok && td2 && w3.ok && u2.d === "tamamlandi" && u2.s === "20" && u2.tt === "3" && u2.tb === "0" && u2.e === "0" && u2.n === "0",
      `${kodu(w2)} ${kodu(w3)} ${JSON.stringify(u2)}`);
    // Eksikle kapatılan ikinci örnek: üretilmeyen = gerçekten başlatılmamış birim (telafi açılmamış hurda), bekleyen telafi ayrı.
    await c.query(`insert into uretim (id, siparis_no, urun_id, adet, renk, ek, beden_miktarlari) values ('ur-6', 'SNM-6b', '${UE}', 20, 'Siyah',
      '{"renkId": "r-siyah", "olcuIdleri": {"40": "b-40", "41": "b-41"}}'::jsonb, '[{"beden": "40", "miktar": 12}, {"beden": "41", "miktar": 8}]'::jsonb)`);
    await F_.bas(c, BAS("ur-6", { ihtiyaclar: [] }));
    const [C1, C2] = await adimlar(c, "ur-6");
    const m1 = await atm(await F_.ver(c, VER(C1, PER.u1, 20)));
    await F_.tes(c, TES(m1, 20, null, { bedenler: BED }));
    const m2 = await atm(await F_.ver(c, VER(C2, PER.u2, 20)));
    const s1 = await F_.tes(c, TES(m2, 15, null, { bedenler: BED, ...MAM(9, 6), ...HURDA(5, { hurda_bedenler: [{ olcu_id: B40, adet: 3 }, { olcu_id: B41, adet: 2 }] }) }));
    const S1 = s1.ok ? s1.s.islem_id : null;
    const T6 = await tlf(TLF(S1, 2, { baslangic_adim_id: C1, olcu_id: B40 }));
    const T6b = await tlf(TLF(S1, 1, { baslangic_adim_id: C2, olcu_id: B41 }));
    const T6c = await tlf(TLF(S1, 2, { baslangic_adim_id: C2, olcu_id: B41 }));
    const p1 = await atm(await F_.ver(c, VER(C1, PER.u1, 2, null, { telafi_islem_id: T6.s.telafi_islem_id })));
    await F_.tes(c, TES(p1, 2));
    const p2 = await atm(await F_.ver(c, VER(C2, PER.u1, 2, null, { telafi_islem_id: T6.s.telafi_islem_id })));
    await F_.tes(c, TES(p2, 1, null, MAM(1, 0)));
    const u3 = await uv("ur-6");
    const ip6 = await F_.ipt(c, { istek: ist("ipt"), atama_id: p2, kalan_adet: 1, gerekce: "telafinin kalanı yapılmayacak" });
    const u3b = await uv("ur-6");
    const k6a = await F_.ek(c, EK("ur-6", 16, 5, 1));
    const k6 = await F_.ek(c, EK("ur-6", 16, 5, 0));
    const kr = k6.ok ? await tek(c, `select trim_scale(telafi)::text tf, trim_scale(telafi_tamamlanan)::text tt, trim_scale(telafi_bekleyen)::text tb,
      trim_scale(uretilmeyen)::text n from stk2_uretim_kapanis where islem_id = $1`, [k6.s.islem_id]) : {};
    ok("A3-W8 ÖRNEK 2 (planlanan 20): dikimde 15 sağlam + 5 hurda (40'ta 3, 41'de 2); telafi 40 için 2 (kesimden) + 41 için 1 (dikimden); 41'e ikinci telafi 2 > kalan 1 M2225 (beden başına); 40 telafisinin 1'i dikimde sağlam, 1'i dikimde açık iş → sağlam 16, hurda 5, telafi açılan 3 / tamamlanan 1 / bekleyen 2, eksik 4 = hurda 5 − tamamlanan telafi 1 (bunun 2'si telafi bekliyor, 2'sinin — 40'ta 1, 41'de 1 — telafisi açılmadı), üretilmeyen 0 (20 birimin hepsi işlendi; hurda ve bekleyen telafi üretilmeyene karışmaz); açık telafi işinin kalanı iptal edilince sayılar aynı (iptal edilen telafi birimi bekleyende kalır); eksikle kapanışta üretilmeyen 1 gönderen M2263, 0 kabul — kapanış kaydı açılan 3 / tamamlanan 1 / bekleyen 2 / üretilmeyen 0",
      s1.ok && T6.ok && T6b.ok && kodu(T6c) === "M2225" && u3.s === "16" && u3.h === "5" && u3.tf === "3" && u3.tt === "1" && u3.tb === "2" && u3.e === "4" && u3.n === "0"
      && ip6.ok && esit(u3b, u3) && kodu(k6a) === "M2263" && k6.ok && kr.tf === "3" && kr.tt === "1" && kr.tb === "2" && kr.n === "0",
      `${kodu(s1)} ${kodu(T6)} ${kodu(T6b)} ${kodu(T6c)} ${JSON.stringify(u3)} iptal ${kodu(ip6)} ${JSON.stringify(u3b)} kapanış ${kodu(k6a)} ${kodu(k6)} ${JSON.stringify(kr)}`);
    const tz = await temizMi(c);
    ok("A3-W9 denetim temiz (U19 telafi beden / başlangıç / kapasite dahil)", tz.temiz, tz.d);
  } finally { await c.end(); }
}

// ════════════════ X — iş verme iptali (A3 12. tur): görülen kalan kilit altında doğrulanır, gerekçe zorunlu, malzeme ustada kalır ════════════════
async function grupX() {
  yaz("\n── X — iş verme iptali: ekranın gördüğü kalan sunucuda kilit altında doğrulanır (bayatsa ret); gerekçe zorunlu; iptal ustadaki malzemeyi depoya döndürmez; eşzamanlı teslim");
  const { db, c } = await kopya("x");
  const { D } = FX;
  const atm = async (r) => (r.ok ? deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]) : null);
  const ipt = async (y) => { const r = await dene(c, "select stk2_is_iptal($1::jsonb) r", [JSON.stringify(y)]); if (r.ok) r.s = r.rows[0].r; return r; };
  const IPT = (at, kalan, ek = {}) => ({ istek: ist("ipt"), atama_id: at, kalan_adet: kalan, gerekce: "müşteri adedi düşürdü", ...ek });
  const durum = async () => JSON.stringify((await c.query(`select (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_usta_bakiye t) u,
    (select count(*) from stk2_hareket) h, (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk_bakiye t) b,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_tahsis_bakiye t) t`)).rows[0]);
  try {
    await F_.bas(c, BAS("ur-3", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 40 }] }));
    const [I1] = await ihler(c, "ur-3");
    const [A1] = await adimlar(c, "ur-3");
    const k1 = await atm(await F_.ver(c, VER(A1, PER.u1, 10, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 20 }])));
    const t1 = await F_.tes(c, TES(k1, 4));
    const u0 = await usta(c, k1), x0 = await durum();
    const e1 = await ipt(IPT(k1, 6, { gerekce: "  " }));
    const e2 = await ipt((({ gerekce, ...y }) => y)(IPT(k1, 6)));
    const e3 = await ipt((({ kalan_adet, ...y }) => y)(IPT(k1, 6)));
    const e4 = await ipt(IPT(k1, "6"));
    const e5 = await ipt(IPT(k1, 10));
    const e6 = await oturumla(c, KUL.gor, "stk2_is_iptal", IPT(k1, 6));
    ok("A3-X1 ret: boş gerekçe / gerekçesiz M2266, görülen kalan verilmezse ya da sayı değilse M2266, bayat kalan (ekran 10 gördü, sunucuda 6) M2266 — ileti ekranın gördüğünü ve güncel kalanı verir; yetkisiz 42501 — hiçbir şey değişmez",
      t1.ok && [e1, e2, e3, e4, e5].every((r) => kodu(r) === "M2266") && kodu(e6) === "42501" && adliMi(e5, "10", "6") && (await durum()) === x0,
      `${[t1, e1, e2, e3, e4, e5, e6].map(kodu).join(" ")} | ${kisa(e5.ileti, 160)}`);
    const r1 = await ipt(IPT(k1, 6, { aciklama: "kalan yapılmayacak" }));
    const ik = r1.ok ? await tek(c, "select gerekce g, trim_scale(adet)::text n from stk2_uretim_islem where id = $1", [r1.s.islem_id]) : {};
    const ak = await tek(c, "select trim_scale(iptal_adet)::text i, durum from stk2_atama where id = $1", [k1]);
    ok("A3-X2 doğru kalan + gerekçeyle iptal: işlem gerekçeyi taşır, iş iptal adedi 6; ustadaki malzeme (" + u0 + ") ustada KALIR — usta bakiyesi, stok hareketi, depo bakiyesi, tahsis değişmez (dönüş ayrı İade işlemiyle)",
      r1.ok && ik.g === "müşteri adedi düşürdü" && ak.i === "6" && (await usta(c, k1)) === u0 && Number(u0) > 0 && (await durum()) === x0,
      `${kodu(r1)} ${JSON.stringify(ik)} ${JSON.stringify(ak)} usta ${u0}→${await usta(c, k1)}`);
    const r2 = await ipt(IPT(k1, 0));
    ok("A3-X3 kalanı olmayan işe ikinci iptal M2219", kodu(r2) === "M2219", kodu(r2));
    // Eşzamanlı: ekran kalanı 6 gördü; aynı anda 2 teslim alınıyor → iptal bekler, teslim kesinleşince kalan 4 → M2266 (bayat).
    const k2 = await atm(await F_.ver(c, VER(A1, PER.u2, 6, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 12 }])));
    const ty = await tukEkle(c, TES(k2, 2));
    const yar = await ikili(db, "select stk2_teslim_al($1::jsonb) r", [JSON.stringify(ty)], "select stk2_is_iptal($1::jsonb) r", [JSON.stringify(IPT(k2, 6))]);
    const yar2 = await ikili(db, "select stk2_is_iptal($1::jsonb) r", [JSON.stringify(IPT(k2, 4))], "select stk2_teslim_al($1::jsonb) r",
      [JSON.stringify(await tukEkle(c, TES(k2, 1)))]);
    ok("A3-X4 eşzamanlı: teslim (2) sürerken kalan 6 gören iptal bekler ve M2266 (bayat, sessiz iptal yok); güncel kalanla (4) iptal sürerken teslim bekler ve kalan kalmadığı için reddedilir",
      yar.a.ok && yar.bekledi && kodu(yar.b) === "M2266" && yar2.a.ok && yar2.bekledi && !yar2.b.ok,
      `${kodu(yar.a)} ${kodu(yar.b)} bekledi=${yar.bekledi} | ${kodu(yar2.a)} ${kodu(yar2.b)} bekledi=${yar2.bekledi}`);
    const tz = await temizMi(c);
    ok("A3-X5 denetim temiz", tz.temiz, tz.d);
  } finally { await c.end(); }
}

// ════════════════ N — hurda akıbeti (A3 11. tur): durum tanımı, konum, eklenen hareket zinciri, bayat ekran, stok yok ════════════════
async function grupN() {
  yaz("\n── N — hurda akıbeti: durum tanımı (geçmişli, silinmez); konum kuralı; hareketler eklenir (önceki değişmez); bayat ekran / eşzamanlı ret; yalnız son hareket geri alınır; stok ve tüketim değişmez; kapanıştan sonra da izlenir");
  const { db, c } = await kopya("n");
  const { D, HD } = FX;
  const atm = async (r) => (r.ok ? deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]) : null);
  const akb = (y) => cagir(c, "stk2_hurda_akibet", y);
  const stok = async () => JSON.stringify((await c.query(`select (select count(*) from stk2_fis) f, (select count(*) from stk2_hareket) h,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk_bakiye t) b,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_usta_bakiye t) u,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_tahsis_bakiye t) t,
    (select md5(coalesce(string_agg(t::text, ',' order by t::text), '')) from stk2_atama t) a`)).rows[0]);
  const hv = async (h) => tek(c, "select son_hareket_id s, durum_id d, konum_depo_id k, hareket_sayisi::int n, trim_scale(adet)::text a from stk2_hurda_v where hurda_islem_id = $1", [h]);
  const hkt = async () => JSON.stringify((await c.query("select count(*) n from stk2_hurda_hareket")).rows[0]);
  const kaydet = (kul, y) => oturumla(c, kul, "stk2_hurda_durum_kaydet", HDK(y));
  try {
    const d1 = await kaydet(KUL.gor, { ad: "Tamire gönderildi", konum_gerekli: true });
    const d2 = await kaydet(KUL.tes, { ad: "Tamire gönderildi", konum_gerekli: true });
    const d2s = await kaydet(KUL.stk, { ad: "Tamire gönderildi", konum_gerekli: true }); // A3 13. tur: stok düzenleme tek başına yetmez
    const d3 = await kaydet(KUL.yon, { ad: "Tamire gönderildi" });
    const d4 = await kaydet(KUL.yon, { ad: "  ayrıldı, DEPODA bekliyor ", konum_gerekli: false });
    const d5 = await kaydet(KUL.yon, { id: HD.imha, ad: "İmha edildi", konum_gerekli: false, sira: 2 });
    const d6 = await kaydet(KUL.yon, { ad: "Eski durum", konum_gerekli: false });
    const d7 = await kaydet(KUL.yon, { id: HD.pasif, ad: "Eski durum", konum_gerekli: false, aktif: true, sira: 9 });
    const d8 = await kaydet(KUL.yon, { id: HD.imha, ad: "İmha edildi (yakıldı)", konum_gerekli: false, sira: 2 });
    const gc = (await c.query("select alan, eski, yeni, olusturan::text o from stk2_hurda_durum_gecmis where durum_id = $1 order by id", [HD.imha])).rows;
    const w1 = await rolle(c, KUL.yon, "update stk2_hurda_durum set ad = 'x' where id = $1", [HD.imha]);
    const w2 = await dene(c, "update stk2_hurda_durum set ad = 'x' where id = $1", [HD.imha]);
    const w3 = await dene(c, "delete from stk2_hurda_durum where id = $1", [HD.imha]);
    const w4 = await dene(c, "update stk2_hurda_durum_gecmis set yeni = 'x'");
    ok("A3-N1 hurda durum tanımı: okuma / teslim al / STOK DÜZENLEME yetkisi tanım yazamaz (42501 — yalnız Tanımlar düzenleme, A3 13. tur); «konum gerekir mi» açık seçilmezse M2265; etkin durumlar arasında aynı ad (büyük-küçük / boşluk farkıyla) M2265; değişiklik yoksa M2265; pasif durumun adı yeniden kullanılabilir, ama pasif olan o adla etkinleşemez (M2265); ad değişikliği geçmişe eski / yeni + oturum kimliğiyle eklenir; doğrudan yazma / silme / geçmiş değiştirme reddedilir",
      kodu(d1) === "42501" && kodu(d2) === "42501" && kodu(d2s) === "42501" && kodu(d3) === "M2265" && kodu(d4) === "M2265" && kodu(d5) === "M2265" && d6.ok && kodu(d7) === "M2265" && d8.ok
      && esit(gc.map((x) => x.alan), ["olusturma", "ad"]) && gc[1].eski === "İmha edildi" && gc[1].yeni === "İmha edildi (yakıldı)" && gc[1].o === subOf(KUL.yon)
      && kodu(w1) === "42501" && kodu(w2) === "M2010" && kodu(w3) === "M2010" && kodu(w4) === "M2010",
      [d1, d2, d2s, d3, d4, d5, d6, d7, d8, w1, w2, w3, w4].map(kodu).join(" ") + " " + JSON.stringify(gc.map((x) => x.alan)));
    await F_.bas(c, BAS("ur-1", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 40 }] }));
    const [I1] = await ihler(c, "ur-1");
    const [A1] = await adimlar(c, "ur-1");
    const k1 = await atm(await F_.ver(c, VER(A1, PER.fasonP, 20, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 40 }])));
    const x0 = await stok();
    const e1 = await F_.tes(c, TES(k1, 1, null, HURDA(1, { hurda_durum_id: HD.pasif, hurda_konum_depo_id: undefined })));
    const e2 = await F_.tes(c, TES(k1, 1, null, HURDA(1, { hurda_konum_depo_id: undefined })));
    const e3 = await F_.tes(c, TES(k1, 1, null, HURDA(1, { hurda_durum_id: HD.imha })));
    const e4 = await F_.tes(c, TES(k1, 1, null, HURDA(1, { hurda_konum_depo_id: "dep-yok" })));
    const e5 = await F_.tes(c, TES(k1, 1, null, HURDA(1, { hurda_durum_id: "hd-yok", hurda_konum_depo_id: undefined })));
    const e6 = await F_.tes(c, TES(k1, 1, null, { hurda_durum_id: HD.imha }));
    ok("A3-N2 Teslim Al hurda akıbeti: pasif durum M2227, konum gereken durumda konumsuz M2228, konum istemeyen durumda konum M2228, olmayan depo M2228, olmayan durum M2227, hurda 0 iken durum M2223 — hiçbir şey değişmez",
      kodu(e1) === "M2227" && kodu(e2) === "M2228" && kodu(e3) === "M2228" && kodu(e4) === "M2228" && kodu(e5) === "M2227" && kodu(e6) === "M2223" && (await stok()) === x0,
      [e1, e2, e3, e4, e5, e6].map(kodu).join(" "));
    const t1 = await oturumla(c, KUL.tes, "stk2_teslim_al", TES(k1, 15, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 34 }], HURDA(2)));
    const H = t1.ok ? t1.s.islem_id : null;
    const h0 = await hv(H);
    const r0 = await tek(c, "select islem_id i, onceki_hareket_id o, olusturan::text u from stk2_hurda_hareket where id = $1", [h0 && h0.s]);
    ok("A3-N3 hurdalı teslim (yalnız «teslim al» yetkili) ilk akıbet hareketini yazar: durum «Ayrıldı», konum Depo C, hareket 1 (yazan işlem = hurda işlemi, önceki yok, oturum kimliği)",
      t1.ok && h0.d === HD.ayr && h0.k === D.C && h0.n === 1 && r0.i === H && r0.o === null && r0.u === subOf(KUL.tes), `${kodu(t1)} ${JSON.stringify(h0)} ${JSON.stringify(r0)}`);
    const s0 = await stok(), i0 = await ih(c, I1), u0 = await tek(c, "select trim_scale(hurda)::text h from stk2_uretim_v where uretim_id = 'ur-1'");
    const a1 = await oturumla(c, KUL.tes, "stk2_hurda_akibet", AKB(H, h0.s, HD.imha, null, { aciklama: "bertaraf firmasına verildi" }));
    const h1 = await hv(H);
    const r1 = a1.ok ? await tek(c, `select x.onceki_hareket_id o, x.olusturan::text u, e.tur t, trim_scale(e.adet)::text n from stk2_hurda_hareket x
      join stk2_uretim_islem e on e.id = x.islem_id where x.id = $1`, [a1.s.hareket_id]) : {};
    ok("A3-N4 akıbet hareketi (yalnız «teslim al» yetkili): durum «İmha», konum boş, hareket 2, önceki hareket bağlı, yazan oturum kimliği; işlem «hurda_akibet» adet 0 — stok / usta / tahsis / iş / fiş DEĞİŞMEZ, ihtiyaç tüketimi aynı (tüketilmiş malzeme ikinci kez düşmez), üretim hurdası aynı",
      a1.ok && h1.d === HD.imha && h1.k === null && h1.n === 2 && h1.s === a1.s.hareket_id && r1.o === h0.s && r1.u === subOf(KUL.tes) && r1.t === "hurda_akibet" && r1.n === "0"
      && (await stok()) === s0 && (await ih(c, I1)) === i0 && (await tek(c, "select trim_scale(hurda)::text h from stk2_uretim_v where uretim_id = 'ur-1'")).h === u0.h,
      `${a1.ok ? "" : kisa(a1.ileti)} ${JSON.stringify(h1)} ${JSON.stringify(r1)} ${i0}`);
    const y0 = await hkt();
    const b1 = await akb(AKB(H, h0.s, HD.ayr, D.C));
    const b2 = await akb(AKB(H, h1.s, HD.imha));
    const b3 = await akb({ istek: ist("akb"), hurda_islem_id: H, durum_id: HD.ayr, konum_depo_id: D.C });
    const b4 = await akb(AKB(H, h1.s, HD.imha, D.C));
    const b5 = await akb(AKB(H, h1.s, HD.ayr));
    const b6 = await akb(AKB(H, h1.s, HD.pasif));
    const b7 = await akb(AKB("ugi-yok", null, HD.imha));
    const b8 = await oturumla(c, KUL.ver, "stk2_hurda_akibet", AKB(H, h1.s, HD.ayr, D.B));
    const b9 = await oturumla(c, KUL.gor, "stk2_hurda_akibet", AKB(H, h1.s, HD.ayr, D.B));
    ok("A3-N5 ret: bayat ekran (eski son hareket) M2229, değişiklik yok M2229, son hareket bildirilmezse M2015, konum istemeyen durumda konum M2228, gereken durumda konumsuz M2228, pasif durum M2227, olmayan hurda M2226, yalnız malzeme ver / yalnız görüntüleme 42501 — hareket eklenmez",
      kodu(b1) === "M2229" && kodu(b2) === "M2229" && kodu(b3) === "M2015" && kodu(b4) === "M2228" && kodu(b5) === "M2228" && kodu(b6) === "M2227" && kodu(b7) === "M2226"
      && kodu(b8) === "42501" && kodu(b9) === "42501" && (await hkt()) === y0, [b1, b2, b3, b4, b5, b6, b7, b8, b9].map(kodu).join(" "));
    const yar = await ikili(db, "select stk2_hurda_akibet($1::jsonb) r", [JSON.stringify(AKB(H, h1.s, HD.ayr, D.A))],
      "select stk2_hurda_akibet($1::jsonb) r", [JSON.stringify(AKB(H, h1.s, HD.ayr, D.B))]);
    const h2 = await hv(H);
    ok("A3-N6 aynı ekrandan eşzamanlı iki akıbet: ikincisi bekler ve M2229 (sessiz üzerine yazma yok); güncel konum Depo A, hareket 3",
      yar.a.ok && yar.bekledi && kodu(yar.b) === "M2229" && h2.d === HD.ayr && h2.k === D.A && h2.n === 3, `${kodu(yar.a)} ${kodu(yar.b)} bekledi=${yar.bekledi} ${JSON.stringify(h2)}`);
    const hz = await rolle(c, KUL.gor, "select * from stk2_hurda_hareket_v where hurda_islem_id = $1 order by olusturma", [H]);
    ok("A3-N7 hareket izi (okuma yetkili): 3 hareket sırayla, her biri öncekine bağlı (zincir), önceki satırlar değişmedi; görünümde oturum kimliği / kişi yok",
      hz.ok && hz.rows.length === 3 && esit(hz.rows.map((x) => x.onceki_hareket_id), [null, h0.s, h1.s]) && esit(hz.rows.map((x) => x.durum_id), [HD.ayr, HD.imha, HD.ayr])
      && hz.rows.every((x) => x.gecerli) && !Object.keys(hz.rows[0]).some((k) => /olusturan|kullanici|personel/.test(k)),
      hz.ok ? JSON.stringify(hz.rows.map((x) => [x.onceki_hareket_id, x.durum_id, x.konum_depo_id])) : kisa(hz.ileti));
    const g1 = await F_.geri(c, GERI(a1.s.islem_id));
    const g2 = await F_.geri(c, GERI(H));
    const sonIs = await deger(c, "select islem_id from stk2_hurda_hareket where id = $1", [h2.s]);
    const g3 = await F_.geri(c, GERI(sonIs));
    const h3 = await hv(H);
    const b10 = await akb(AKB(H, h2.s, HD.ayr, D.B));
    const a4 = await akb(AKB(H, h1.s, HD.ayr, D.B));
    const h4 = await hv(H);
    ok("A3-N8 geri alma yalnız son hareket: aradaki hareket M2252, hurdalı teslim (sonraki hareket dururken) M2252; son hareket geri alınınca güncel akıbet bir önceki (İmha), geri alınan hareketle bayat ekran M2229, güncel hareketle yeni hareket kabul (Depo B)",
      kodu(g1) === "M2252" && kodu(g2) === "M2252" && g3.ok && h3.s === h1.s && h3.d === HD.imha && h3.n === 2 && kodu(b10) === "M2229" && a4.ok && h4.k === D.B && h4.n === 3,
      `${kodu(g1)} ${kodu(g2)} ${kodu(g3)} ${JSON.stringify(h3)} ${kodu(b10)} ${kodu(a4)}`);
    const ip = await F_.ipt(c, { istek: ist("ipt"), atama_id: k1, aciklama: "kalan yapılmayacak" });
    const kp = await F_.ek(c, EK("ur-1", 0, 2, 18));
    const a5 = await akb(AKB(H, h4.s, HD.imha));
    const z5 = await cagir(c, "stk2_uretim_telafi", TLF(H, 1));
    ok("A3-N9 eksikle kapanmış üretimde hurda akıbeti izlenmeye devam eder (İmha hareketi kabul); telafi M2262",
      ip.ok && kp.ok && a5.ok && kodu(z5) === "M2262" && (await hv(H)).d === HD.imha, `${kodu(ip)} ${kodu(kp)} ${kp.ok ? "" : kisa(kp.ileti)} ${kodu(a5)} ${kodu(z5)}`);
    const isl = (await c.query("select islem_id, geri_alinabilir g, engeller e from stk2_uretim_geri_v where uretim_id = 'ur-1' and not iptal order by olusturma")).rows;
    const uy = [];
    for (const x of isl) {
      await c.query("begin");
      const r = await cagirTx(c, "stk2_uretim_geri_al", GERI(x.islem_id));
      await c.query("rollback");
      if (r.ok !== x.g || (!r.ok && (x.e.length === 0 || x.e[0].kod !== r.kod))) uy.push(`${x.islem_id}:${x.g}/${kodu(r)}`);
    }
    const tz = await temizMi(c);
    const kodlar = (await c.query("select string_agg(kod, ',' order by kod) s from stk2_a3_denetim_v where kod in ('U14', 'U20')")).rows[0].s;
    ok(`A3-N10 engel görünümü gerçek geri alma sonucuyla birebir (${isl.length} işlem); denetim temiz (U14 hurda, U20 akıbet zinciri: her geçerli hurdada tek geçerli baş, bağlar geçerli)`,
      uy.length === 0 && tz.temiz && kodlar === "U14,U20", `${uy.join(" ")} ${kodlar} ${tz.d}`);
  } finally { await c.end(); }
}

// ════════════════ V — A3 14. tur: tüketim ÖNERİSİ ↔ FİİLÎ tüketim ↔ fire ayrı; fark gerekçeyle; üst sınır ustadaki ════════════════
// 220 §1588: "reçete önerir, kullanıcı düzeltir; fire ayrı satır; ustadakini aşamaz". 8. turdan 13. tura kadar sunucu tüketimin öneriye TAM
// eşit olmasını istiyordu (kullanıcı kararı değildi). Bu grup yeni kuralı ve korunan kuralları sınar.
async function grupV() {
  yaz("\n── V — tüketim önerisi ≠ fiilî tüketim (gerekçeli), fire ayrı, tüketim + fire + iade ≤ ustadaki");
  const { c } = await kopya("v");
  const { D } = FX;
  const TK = (at, adet, satirlar, farklar, ek = {}) => TES(at, adet, satirlar, { ...(farklar ? { tuketim_farklari: farklar } : {}), ...ek });
  const kayit = async (isl) => (await c.query("select trim_scale(oneri)::text o, trim_scale(tuketim)::text t, trim_scale(fire)::text f, gerekce g from stk2_uretim_tuketim where islem_id = $1 order by ihtiyac_id", [isl])).rows;
  try {
    await F_.bas(c, BAS("ur-1", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 30 }] }));
    const [I1, I2] = await ihler(c, "ur-1");
    const [A1] = await adimlar(c, "ur-1");
    const v = await F_.ver(c, VER(A1, PER.u1, 10, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 35 }], { gerekce: "kesim payı" }));
    const at = await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [v.s.islem_id]);
    const ih0 = await ih(c, I1);
    // Öneri: S40 katsayı 2 × işlenen.
    const r1 = await F_.tes(c, TK(at, 6, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 10 }]));
    ok("A3-V1 öneriden AZ tüketim (öneri 12, fiilî 10) gerekçesiz → M2278 «sabit reçeteye göre 12, girilen 10 (gerekçe yok)»; hiçbir şey yazılmaz",
      kodu(r1) === "M2278" && /sabit reçeteye göre 12, girilen 10 \(gerekçe yok\)/.test(r1.ileti) && (await ih(c, I1)) === ih0, kisa(r1.ileti, 260));
    const r2 = await F_.tes(c, TK(at, 6, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 10 }], [{ ihtiyac_id: I1, gerekce: "kalıp sıkı yerleşti, 2 m arttı" }]));
    ok("A3-V2 aynı teslim gerekçeyle KABUL: fiilî 10 tüketildi, fark 2 USTADA kalır (35 − 10 = 25), fire YOK; öneri / fiilî / gerekçe ayrı kayıt",
      r2.ok && (await usta(c, at)) === "25" && (await ih(c, I1)) === "ih 40 ay 0 tv 30 fz 5 us 25 tk 10 fr 0 id 0 ek 5"
      && esit(await kayit(r2.s.islem_id), [{ o: "12", t: "10", f: "0", g: "kalıp sıkı yerleşti, 2 m arttı" }]),
      `${r2.ok ? "" : kisa(r2.ileti)} ${await ih(c, I1)} ${JSON.stringify(r2.ok && await kayit(r2.s.islem_id))}`);
    const r3 = await F_.tes(c, TK(at, 2, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 6 }], [{ ihtiyac_id: I1, gerekce: "desen eşleştirme" }]));
    ok("A3-V3 öneriden FAZLA tüketim (öneri 4, fiilî 6) gerekçeyle KABUL; fazla fire SAYILMAZ (fire 0), ustada 19",
      r3.ok && (await usta(c, at)) === "19" && /tk 16 fr 0/.test(await ih(c, I1)) && esit(await kayit(r3.s.islem_id), [{ o: "4", t: "6", f: "0", g: "desen eşleştirme" }]),
      `${r3.ok ? "" : kisa(r3.ileti)} ${await ih(c, I1)}`);
    const ih1 = await ih(c, I1);
    const r5 = await F_.tes(c, TK(at, 1, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 2 }], [{ ihtiyac_id: I1, gerekce: "eski gerekçe" }]));
    ok("A3-V4 fark YOKKEN gerekçe → M2278 «fark yokken gerekçe yazılmaz» (eski önizlemede kalmış gerekçe sessiz kaydedilmez)",
      kodu(r5) === "M2278" && /fark yokken gerekçe yazılmaz/.test(r5.ileti) && (await ih(c, I1)) === ih1, kisa(r5.ileti, 200));
    const r7 = await F_.tes(c, TK(at, 1, []));
    ok("A3-V5 malzemeli adımda tüketim satırı hiç yok, gerekçe yok → M2278 «tüketim satırı yok» (unutulmuş satır kabul edilmez)",
      kodu(r7) === "M2278" && /tüketim satırı yok/.test(r7.ileti) && (await ih(c, I1)) === ih1, kisa(r7.ileti, 200));
    const r8 = await F_.tes(c, TK(at, 1, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 1 }], [{ ihtiyac_id: I1, gerekce: "  " }]));
    ok("A3-V6 boş gerekçe → M2278 «gerekçe zorunlu»", kodu(r8) === "M2278" && /gerekçe zorunlu/.test(r8.ileti), kisa(r8.ileti, 160));
    const r9 = await F_.tes(c, TK(at, 1, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 2 }], [{ ihtiyac_id: I2, gerekce: "başka adım" }]));
    ok("A3-V7 başka adımın ihtiyacına fark gerekçesi → M2278 «sabit reçetesinde yok» (gerekçe kimlik kapsamını açmaz)",
      kodu(r9) === "M2278" && /sabit reçetesinde yok/.test(r9.ileti), kisa(r9.ileti, 200));
    const r11 = await F_.tes(c, TK(at, 1, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 1 }], [{ ihtiyac_id: I1, gerekce: "a" }, { ihtiyac_id: I1, gerekce: "b" }]));
    ok("A3-V8 aynı ihtiyaca iki fark gerekçesi → M2012", kodu(r11) === "M2012", kisa(r11.ileti, 120));
    // Üst sınır: her satır tek başına ≤ ustadaki (19), toplamı aşar (2 + 10 + 8 = 20).
    const r10 = await F_.tes(c, TK(at, 1, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 2 }, { ihtiyac_id: I1, tur: "fire", girilen_miktar: 10 }],
      null, { iade_geldi: true, iade_satirlar: [{ ihtiyac_id: I1, girilen_miktar: 8, depo_id: D.A, hedef: "serbest" }] }));
    ok("A3-V9 tüketim 2 + fire 10 + iade 8 = 20 > ustadaki 19 (her satır tek başına sığar) → M2220; TÜK + İAD hiçbiri yazılmaz (ihtiyaç, usta aynı)",
      kodu(r10) === "M2220" && (await ih(c, I1)) === ih1 && (await usta(c, at)) === "19", `${kodu(r10)} ${kisa(r10.ileti, 160)} ${await ih(c, I1)}`);
    const r4 = await F_.tes(c, TK(at, 1, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 2 }, { ihtiyac_id: I1, tur: "fire", girilen_miktar: 1 }]));
    ok("A3-V10 tüketim = öneri (2) + ayrı fire 1 gerekçesiz KABUL; kayıtta fire ayrı, gerekçe yok",
      r4.ok && esit(await kayit(r4.s.islem_id), [{ o: "2", t: "2", f: "1", g: null }]) && (await usta(c, at)) === "16", `${r4.ok ? "" : kisa(r4.ileti)}`);
    const y6 = TK(at, 1, [], [{ ihtiyac_id: I1, gerekce: "bu adet için kalan kesimden çıktı, yeni malzeme kullanılmadı" }]);
    const r6 = await F_.tes(c, y6);
    const r6b = await F_.tes(c, y6);
    ok("A3-V11 tüketimsiz teslim YALNIZ açık fark gerekçesiyle KABUL (fiilî 0, öneri 2 kayıtlı); aynı istek ikinci kez (yanıt kaybı) aynı sonucu döner, ikinci kayıt yok",
      r6.ok && r6b.ok && r6b.s.islem_id === r6.s.islem_id && esit(await kayit(r6.s.islem_id), [{ o: "2", t: "0", f: "0", g: "bu adet için kalan kesimden çıktı, yeni malzeme kullanılmadı" }])
      && (await deger(c, "select count(*)::int from stk2_uretim_tuketim where islem_id = $1", [r6.s.islem_id])) === 1 && (await usta(c, at)) === "16",
      `${r6.ok ? "" : kisa(r6.ileti)} ${r6b.ok ? r6b.s.islem_id : kisa(r6b.ileti)}`);
    // Uygulama rolü (yalnız stok görüntüleme) görünümü okur: ad alanları JOIN'le (stk2_ad iç işlevine hak yok — 42501 olmamalı).
    const gr = await rolle(c, KUL.gor, "select count(*)::int n, bool_and(urun_ad is not null and renk_ad is not null and olcu_ad is not null) a, sum(fark)::text f from stk2_uretim_tuketim_v where atama_id = $1", [at]);
    const alan = (await c.query("select string_agg(column_name, ',' order by ordinal_position) s from information_schema.columns where table_name = 'stk2_uretim_tuketim_v'")).rows[0].s;
    ok("A3-V12 stk2_uretim_tuketim_v uygulama rolüyle (stok görüntüleme) okunur: 4 kayıt, adlar dolu, toplam fark (−2 + 2 + 0 − 2 = −2); mali / kişi alanı yok",
      gr.ok && gr.rows[0].n === 4 && gr.rows[0].a && gr.rows[0].f === "-2" && !/ucret|maliyet|tutar|fiyat|eposta|olusturan|kullanici/.test(alan), `${gr.ok ? JSON.stringify(gr.rows[0]) : gr.kod + " " + kisa(gr.ileti)} ${alan}`);
    const yz = await rolle(c, KUL.urt, "update stk2_uretim_tuketim set gerekce = 'x' where atama_id = $1", [at]);
    ok("A3-V13 tablo uygulama rolüne yazılamaz (yalnız stk2_teslim_al yazar)", !yz.ok, `${yz.ok ? "YAZDI" : yz.kod}`);
    const tz = await temizMi(c);
    await c.query("begin");
    await c.query("set local session_replication_role = replica"); // defter koruma tetikleyicisi yalnız bu deneme işleminde devre dışı
    const boz = await deneTx(c, "update stk2_uretim_tuketim set tuketim = tuketim + 1, gerekce = coalesce(gerekce, 'boz') where islem_id = $1", [r4.s.islem_id]);
    const u21 = boz.ok ? await deger(c, "select sayi::int from stk2_a3_denetim_v where kod = 'U21'") : null;
    await c.query("rollback");
    ok("A3-V14 denetim temiz; kaydı fişten ayrıştıran bozma (defter koruması bunu zaten reddeder — M2010; tetikleyici yalnız deneme işleminde kapatılıp geri alınır) U21'e düşer",
      tz.temiz && u21 === 1, `${tz.d} boz ${boz.ok ? "" : boz.kod + " " + kisa(boz.ileti)} U21 ${u21}`);
    const g = await F_.geri(c, GERI(r6.s.islem_id));
    const gv = (await c.query("select gecerli from stk2_uretim_tuketim_v where islem_id = $1", [r6.s.islem_id])).rows;
    ok("A3-V15 teslim geri alınınca kayıt silinmez, geçersiz görünür (gecerli = false); denetim temiz",
      g.ok && gv.length === 1 && gv[0].gecerli === false && (await temizMi(c)).temiz, `${g.ok ? "" : g.kod + " " + kisa(g.ileti)} ${JSON.stringify(gv)}`);
    // A3 14. tur: uygulama rolüne açık TÜM stk2 görünümleri gerçek uygulama rolüyle (stok görüntüleme) SATIR ÜRETEREK okunur — iç işlev
    // (stk2_ad vb.) çağıran görünüm, sütun seçilmese / tablo boş olsa da 42501 ile düşer (planlamada hak denetimi). count(*) bunu
    // GÖRMEZ (sütunlar budanır); md5(satır) bütün sütunları hesaplatır.
    const gor = (await c.query("select c.relname r from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'v' and c.relname like 'stk2%' and has_table_privilege('authenticated', c.oid, 'select') order by 1")).rows.map((x) => x.r);
    const dusen = [];
    for (const g0 of gor) { const r = await rolle(c, KUL.gor, `select count(*)::int n from (select md5(z::text) m from public.${g0} z) y where m is not null`); if (!r.ok) dusen.push(`${g0}:${r.kod}`); }
    const adUyar = await deger(c, `select count(*)::int from (select varyant_ad, varyant_id from stk2_uretim_recete_v union all select varyant_ad, varyant_id from stk2_hurda_beden_v
      union all select varyant_ad, varyant_id from stk2_uretim_telafi_v union all select varyant_ad, varyant_id from stk2_uretim_mamul_aday_v) z where varyant_ad is distinct from stk2_ad('varyant', varyant_id)`);
    const satir = await deger(c, "select count(*)::int from stk2_uretim_recete_v");
    const ic = await deger(c, "select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('stk2_ad', 'stk2_a3_atama_ad', 'stk2_a2_ihtiyac_ad', 'stk2_a3_uretim_ad') and has_function_privilege('authenticated', p.oid, 'execute')");
    ok(`A3-V16 uygulama rolüne açık ${gor.length} stk2 görünümünün HEPSİ uygulama rolüyle satır üreterek okunur (stk2_uretim_telafi_v, stk2_hurda_beden_v, stk2_uretim_recete_v artık 42501 vermez); ad sütunları stk2_ad ile birebir (${satir} reçete satırı); iç ad işlevlerine uygulama rolü hakkı YOK (toplu hak verilmedi)`,
      gor.length >= 30 && dusen.length === 0 && adUyar === 0 && satir > 0 && ic === 0, `${dusen.join(" ")} uyumsuz ${adUyar} iç hak ${ic}`);
  } finally { await c.end(); }
}

// ════════════════ J — A3 15. tur: fire nedeni Tanımlar'dan KİMLİKLE (FIRE türlü neden), ek açıklama serbest ════════════════
// Kullanıcı (15. tur): "Fire nedenlerini Tanımlar'dan kimlikle seçtir; ek açıklama serbest kalsın." Fire satırı neden kimliği taşır (M2285),
// kayıt stk2_uretim_fire'a (işlem / iş / ihtiyaç / ana miktar / neden / açıklama) yazılır; U22 kaydı usta hareketiyle eşler.
async function grupJ() {
  yaz("\n── J — fire nedeni kimlikle (Tanımlar FIRE türü), açıklama serbest; kayıt + denetim U22 + görünüm + geri alma");
  const { c } = await kopya("j");
  const { D, N } = FX;
  const kayit = async (isl) => (await c.query("select trim_scale(miktar)::text m, neden_id n, neden_ad a, aciklama x, islem_tur t, gecerli g from stk2_uretim_fire_v where islem_id = $1 order by id", [isl])).rows;
  try {
    await F_.bas(c, BAS("ur-1", { ayirma: [{ ihtiyac_sira: 1, depo_id: D.A, girilen_miktar: 30 }] }));
    const [I1] = await ihler(c, "ur-1");
    const [A1] = await adimlar(c, "ur-1");
    const v = await F_.ver(c, VER(A1, PER.u1, 10, [{ ihtiyac_id: I1, depo_id: D.A, girilen_miktar: 35 }], { gerekce: "kesim payı" }));
    const at = await deger(c, "select atama_id from stk2_uretim_islem where id = $1", [v.s.islem_id]);
    const ih0 = await ih(c, I1);
    const T = (fire) => TES(at, 1, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 2 }, { ihtiyac_id: I1, tur: "fire", girilen_miktar: 1, ...fire }]);
    const r1 = await F_.tes(c, T({ neden_id: undefined }));
    ok("A3-J1 fire satırı nedensiz → M2285 «fire nedeni zorunlu … kimlikle seçilir» + ihtiyaç adı; hiçbir şey yazılmaz",
      kodu(r1) === "M2285" && /fire nedeni zorunlu/.test(r1.ileti) && (await ih(c, I1)) === ih0, kisa(r1.ileti, 220));
    const r2 = await F_.tes(c, T({ neden_id: N.fire }));
    ok("A3-J2 fire türlü OLMAYAN neden (CIK «Fire») → M2285, ileti adı + kimliği taşır «Fire» (id)",
      kodu(r2) === "M2285" && r2.ileti.includes(`«Fire» (${N.fire})`) && (await ih(c, I1)) === ih0, kisa(r2.ileti, 220));
    const pas = await deger(c, "select stk2_neden_ekle('Eski fire', '{FIRE}')");
    await c.query("update stk2_neden set aktif = false where id = $1", [pas]);
    const r3 = await F_.tes(c, T({ neden_id: pas }));
    const r3b = await F_.tes(c, T({ neden_id: "yok-boyle-neden" }));
    ok("A3-J3 PASİF fire nedeni ve var olmayan kimlik → M2285 (ad ile seçim yok, kimlik zorunlu)",
      kodu(r3) === "M2285" && r3.ileti.includes("«Eski fire»") && kodu(r3b) === "M2285" && (await ih(c, I1)) === ih0, `${kisa(r3.ileti, 160)} / ${kisa(r3b.ileti, 120)}`);
    const r4 = await F_.tes(c, TES(at, 1, [{ ihtiyac_id: I1, tur: "tuketim", girilen_miktar: 2, neden_id: N.ff }]));
    const r4b = await F_.tes(c, T({ aciklama: 12 }));
    ok("A3-J4 tüketim satırında neden → M2012 «yalnız fire satırında»; fire açıklaması metin değilse M2012",
      kodu(r4) === "M2012" && /yalnız fire satırında/.test(r4.ileti) && kodu(r4b) === "M2012", `${kisa(r4.ileti, 140)} / ${kisa(r4b.ileti, 100)}`);
    const t1 = await F_.tes(c, T({ aciklama: "  kalıp kenarı yırtıldı  " }));
    const t2 = await F_.tes(c, T({}));
    ok("A3-J5 Teslim Al: fire neden kimliğiyle KABUL; kayıt ana birimde (1), neden adı JOIN'le, açıklama kırpılır; açıklamasız fire de KABUL (açıklama isteğe bağlı)",
      t1.ok && t2.ok && esit(await kayit(t1.s.islem_id), [{ m: "1", n: N.ff, a: "Kesim firesi", x: "kalıp kenarı yırtıldı", t: "teslim_al", g: true }])
      && esit(await kayit(t2.s.islem_id), [{ m: "1", n: N.ff, a: "Kesim firesi", x: null, t: "teslim_al", g: true }]),
      `${t1.ok ? "" : kodu(t1) + " " + kisa(t1.ileti)} ${t2.ok ? "" : kodu(t2) + " " + kisa(t2.ileti)} ${JSON.stringify(t1.ok && await kayit(t1.s.islem_id))}`);
    const u0 = Number(await usta(c, at));
    const k1 = await F_.kap(c, KAP("atama", at, { aciklama: "kalan kesim artığı", satirlar: [{ atama_id: at, ihtiyac_id: I1, tur: "fire", girilen_miktar: 2, aciklama: "kullanılamaz parça" },
      { atama_id: at, ihtiyac_id: I1, tur: "iade", girilen_miktar: u0 - 2, depo_id: D.A, hedef: "serbest", geldi: true }] }));
    ok("A3-J6 iş düzeyinde Kapat'taki fire de neden kimliğiyle kayda girer (işlem türü kapat, iş bağı satırdan)",
      k1.ok && esit((await kayit(k1.s.islem_id)).map((x) => [x.m, x.n, x.x, x.t]), [["2", N.ff, "kullanılamaz parça", "kapat"]])
      && (await deger(c, "select atama_id from stk2_uretim_fire where islem_id = $1", [k1.s.islem_id])) === at,
      `${k1.ok ? "" : kodu(k1) + " " + kisa(k1.ileti, 200)}`);
    const gr = await rolle(c, KUL.gor, "select count(*)::int n, bool_and(neden_ad is not null and urun_ad is not null) a from stk2_uretim_fire_v where uretim_id = 'ur-1'");
    const yz = await rolle(c, KUL.urt, "update stk2_uretim_fire set aciklama = 'x' where uretim_id = 'ur-1'");
    const ek = await rolle(c, KUL.urt, "insert into stk2_uretim_fire (islem_id, donem_id, uretim_id, ihtiyac_id, miktar, neden_id) select islem_id, donem_id, uretim_id, ihtiyac_id, 1, neden_id from stk2_uretim_fire limit 1");
    const alan = (await c.query("select string_agg(column_name, ',' order by ordinal_position) s from information_schema.columns where table_name = 'stk2_uretim_fire_v'")).rows[0].s;
    ok("A3-J7 stk2_uretim_fire_v uygulama rolüyle (stok görüntüleme) okunur (3 kayıt, adlar dolu); tablo uygulama rolüne yazılamaz (güncelleme / ekleme ret); kişi / mali alan yok",
      gr.ok && gr.rows[0].n === 3 && gr.rows[0].a && !yz.ok && !ek.ok && !/ucret|maliyet|tutar|fiyat|eposta|olusturan|kullanici/.test(alan),
      `${gr.ok ? JSON.stringify(gr.rows[0]) : gr.kod} ${yz.ok ? "GÜNCELLEDİ" : yz.kod} ${ek.ok ? "EKLEDİ" : ek.kod} ${alan}`);
    const tz = await temizMi(c);
    await c.query("begin");
    await c.query("set local session_replication_role = replica"); // defter koruma tetikleyicisi yalnız bu deneme işleminde devre dışı
    const boz = await deneTx(c, "update stk2_uretim_fire set miktar = miktar + 1 where islem_id = $1", [t1.s.islem_id]);
    const u22 = boz.ok ? await deger(c, "select sayi::int from stk2_a3_denetim_v where kod = 'U22'") : null;
    await c.query("rollback");
    await c.query("begin");
    await c.query("set local session_replication_role = replica");
    const boz2 = await deneTx(c, "update stk2_uretim_fire set neden_id = $2 where islem_id = $1", [t2.s.islem_id, N.fire]);
    const u22b = boz2.ok ? await deger(c, "select sayi::int from stk2_a3_denetim_v where kod = 'U22'") : null;
    await c.query("rollback");
    const yasak = await dene(c, "update stk2_uretim_fire set aciklama = 'x' where islem_id = $1", [t1.s.islem_id]);
    ok("A3-J8 denetim temiz; kaydı usta hareketinden ayıran miktar bozması ve fire olmayan neden bozması U22'ye düşer; defter koruması güncellemeyi reddeder",
      tz.temiz && u22 === 1 && u22b === 1 && !yasak.ok, `${tz.d} U22 ${u22}/${u22b} koruma ${yasak.ok ? "GEÇTİ" : yasak.kod}`);
    const g = await F_.geri(c, GERI(k1.s.islem_id));
    const g2 = await F_.geri(c, GERI(t2.s.islem_id));
    ok("A3-J9 Kapat ve Teslim Al geri alınınca fire kaydı SİLİNMEZ, geçersiz görünür (gecerli = false); denetim temiz",
      g.ok && g2.ok && (await kayit(k1.s.islem_id))[0].g === false && (await kayit(t2.s.islem_id))[0].g === false && (await kayit(t1.s.islem_id))[0].g === true && (await temizMi(c)).temiz,
      `${g.ok ? "" : g.kod + " " + kisa(g.ileti)} ${g2.ok ? "" : g2.kod + " " + kisa(g2.ileti)}`);
  } finally { await c.end(); }
  // M3 geri alma: FIRE türlü neden A3 tanımıdır; varken geri al durur (neden kısıtı A2 hâline dönemez), şema değişmez.
  const db = yeniDb("j2", KURULU);
  psql(db, ["-c", "select stk2_neden_ekle('Kesim firesi', '{FIRE}')"]);
  const sh = semaOzet(db).ozet;
  const t = psqlDene(db, ["-f", M3G]);
  ok("A3-J10 FIRE türlü neden varken M3 geri al YAPILMAZ («stk2_neden FIRE türlü 1 neden»), şema aynı; boş kurulumda geri al neden kısıtını A2 listesine döndürür (Ş2a)",
    !t.ok && /stk2_neden FIRE türlü 1 neden/.test(t.hata) && semaOzet(db).ozet === sh, kisa(t.hata, 200));
}

// ════════════════ ANA ════════════════
// A4 dilim 1: dosya modül olarak da yüklenir (a4-sinama.js fikstürü ve yardımcıları paylaşır); doğrudan çalıştırılınca davranış aynı.
module.exports = { hazirla, kopya, yeniDb, temizle: () => { for (const db of olusan.reverse()) { try { dbSil(db); } catch (e) { /* yok */ } } olusan.length = 0; },
  get FX() { return FX; }, get KURULU() { return KURULU; }, get FIKS() { return FIKS; },
  F_, BAS, VER, VER_EK, TES, GERI, HURDA, TLF, malzemeVer, oturumla, rolle, cagir, cagirTx, deger, tek, kodu, ist, adimlar, ihler, temizMi,
  PER, KUL, PR, V, UE, subOf };
if (require.main === module) (async () => {
  const bas = Date.now();
  yaz(`A3 sınaması — şablon ${SABLON}, gruplar ${SECIM.join(",")}`);
  try {
    await hazirla();
    const G = { S: grupS, A: grupA, B: grupB, F: grupF, E: grupE, G: grupG, I: grupI, Y: grupY, K: grupK, T: grupT, U: grupU, R: grupR, Z: grupZ, H: grupH, D: grupD, C: grupC, P: grupP, Q: grupQ, L: grupL, W: grupW, X: grupX, N: grupN, V: grupV, J: grupJ };
    for (const g of SECIM) if (G[g]) await G[g]();
  } catch (e) {
    kal++; kalanlar.push("BEKLENMEYEN HATA");
    yaz(`✗ BEKLENMEYEN HATA — ${e.stack || e}`);
  } finally {
    if (!process.env.A3_TUT) for (const db of olusan.reverse()) { try { dbSil(db); } catch (e) { yaz(`(silinemedi ${db}: ${kisa(e.message, 80)})`); } }
  }
  yaz(`\nSONUÇ: ${gec} ✓ / ${kal} ✗ / ${risk} ⚠ (${Math.round((Date.now() - bas) / 1000)} sn)`);
  if (kalanlar.length) yaz(`Kalanlar: ${kalanlar.join(", ")}`);
  process.exit(kal ? 1 : 0);
})();
