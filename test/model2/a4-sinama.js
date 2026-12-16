// A4 DİLİM 1 SINAMALARI (229 3. sürüm §8 dilim 1; M4-mali.sql) — YALNIZ YEREL PostgreSQL. Canlıya / deneme projesine bağlanmaz.
// Fikstür A3'ünkidir (a3-sinama.js modül olarak yüklenir; A3_M4=1 ile fikstür D1 açıldıktan sonra M4'ü kurar). Kişi adı yok: kullanıcılar
// uydurma e-postalar, ustalar "Sınama usta N" cari kayıtları.
// Gruplar: K (kurulum / geri alma / erişim), G (G-A4-2 D1 geçiş önkoşulu), E (eski yol işçilik engeli — dilim 0 Y2b/Y3/Y6 artık ret),
//          T (teslimde sabitleme: öncelik, ücretsiz, tanımsız, tamir, telafi, hurda, geri alma, değişiklik geçmişi), Y (yetki + gizlilik,
//          dar yetkili gerçek oturumlar), D (A1–A3 denetimleri temiz).
// Tek tek seçilir: node a4-sinama.js K,G
process.env.A3_M4 = "1";
const path = require("path");
const fs = require("fs");
const E = require(path.join(__dirname, "../erp.cjs"));
const O = require("./ortak");
const A3 = require("./a3-sinama");
const { psql, psqlDene, semaOzet, baglan, dene, deneTx } = O;
const { F_, BAS, VER, TES, GERI, HURDA, TLF, malzemeVer, cagir, deger, tek, kodu, ist, adimlar, PER, KUL, UE, V, subOf } = A3;
const UI = "inc-bot";

const KOK = path.join(__dirname, "../..");
const M4 = process.env.M4_YOL || path.join(KOK, "stok-v2/model2/M4-mali.sql"); // M4_YOL: önce kanıtı (eski paket) için
const M4G = path.join(KOK, "stok-v2/model2/M4-mali-geri-al.sql");
const G2 = path.join(KOK, "stok-v2/model2/G2-eski-uretim-onkosul.sql");
const SECIM = (process.argv[2] || "K,G,E,B,T,A,S,R,Y,O,N,P,D").split(",");
const M3_IZ = "0e67d43b6730eeedcaf36f4b3140d31d";

let gec = 0, kal = 0;
const kalanlar = [];
const yaz = (s) => console.log(s);
function ok(kod, kosul, ayrinti = "") {
  if (kosul) gec++; else { kal++; kalanlar.push(kod.split(" ")[0]); }
  yaz(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + ayrinti : ""}`);
}
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/psql:[^ ]*: /g, "").replace(/\s+/g, " ").slice(0, n);
const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Anahtar sırasından bağımsız karşılaştırma (jsonb nesnelerinin anahtar sırası PostgreSQL'e göredir).
const sirala = (x) => Array.isArray(x) ? x.map(sirala) : (x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sirala(x[k])])) : x);
const esitJ = (a, b) => JSON.stringify(sirala(a)) === JSON.stringify(sirala(b));

// A4 kullanıcıları (A3 kullanıcılarına eklenir). Her biri ucret modülünde TEK anahtar; Yönetici rolü hepsine sahip (yetki_var_mi).
const K4 = { tan: "m4tanim@atolye.local", ucz: "m4ucretsiz@atolye.local", tam: "m4tamamla@atolye.local", gor: "m4gor@atolye.local", car: "m4cari@atolye.local",
  // Çakışma çözümü görme yetkisi de ister (kullanıcı, A4/1 kabul turu): iki tamamlayıcı (eşzamanlılık için iki kişi) + bir ücretsiz doğrulayıcı.
  tamg: "m4tamgor@atolye.local", tamg2: "m4tamgor2@atolye.local", uczg: "m4uczgor@atolye.local",
  // 1-E turu (kullanıcı kararı Q1 / Q2): tanım yazma ve öneri onayı görme yetkisi de ister — iki tanımlayıcı (eşzamanlı onay için iki kişi).
  // m4tanim (tanimla, gor YOK) artık yazamaz: ret sınaması için korunur.
  tang: "m4tangor@atolye.local", tang2: "m4tangor2@atolye.local",
  // 1-E kapanış turu (kullanıcı: "Ücret görme tek başına bütün belgelerin geçmişini açmasın; ilgili belgeyi görme hakkı da aransın"):
  // geçmiş matrisi için görücü + modül görüntüleme bileşimleri. Ücret anahtarları aynı (yalnız gor), fark yalnız ilgili belge yetkisi.
  gTn: "m4gortan@atolye.local", gTs: "m4gortst@atolye.local", gTsc: "m4gortsc@atolye.local", gUc: "m4goruc@atolye.local", gU: "m4goru@atolye.local",
  belge: "m4belge@atolye.local",
  // E2–E4 turu (kullanıcı: işçilik listesi ücret yetkisi + Üretim ve Cari görüntüleme birlikte): tamamlama yetkisi var, belge yetkisi YOK.
  tamy: "m4tamyal@atolye.local" };
// E2–E4 turu: işçilik kaydını okuyan / yazan ücret kullanıcıları ayrıca Üretim + Cari görüntüler (sunucu stk2_a4_iscilik_belge).
const ISC = GOR_(["uretim", "cari"]);
function GOR_(m) { return Object.fromEntries(m.map((x) => [x, { goruntuleme: true }])); }
const GOR = (m) => Object.fromEntries(m.map((x) => [x, { goruntuleme: true }]));
async function a4Kullanicilar(c) {
  const k = [
    { id: "m4-t", kullaniciAdi: "m4tanim", eposta: K4.tan, rol: "Personel", yetkiler: { ucret: { tanimla: true } } },
    { id: "m4-z", kullaniciAdi: "m4ucretsiz", eposta: K4.ucz, rol: "Personel", yetkiler: { ucret: { ucretsiz_dogrula: true }, ...ISC } },
    { id: "m4-m", kullaniciAdi: "m4tamamla", eposta: K4.tam, rol: "Personel", yetkiler: { ucret: { tamamla: true }, ...ISC } },
    { id: "m4-my", kullaniciAdi: "m4tamyal", eposta: K4.tamy, rol: "Personel", yetkiler: { ucret: { tamamla: true } } },
    { id: "m4-g", kullaniciAdi: "m4gor", eposta: K4.gor, rol: "Personel", yetkiler: { ucret: { gor: true } } },
    { id: "m4-mg", kullaniciAdi: "m4tamgor", eposta: K4.tamg, rol: "Personel", yetkiler: { ucret: { tamamla: true, gor: true }, ...ISC } },
    { id: "m4-mg2", kullaniciAdi: "m4tamgor2", eposta: K4.tamg2, rol: "Personel", yetkiler: { ucret: { tamamla: true, gor: true }, ...ISC } },
    { id: "m4-zg", kullaniciAdi: "m4uczgor", eposta: K4.uczg, rol: "Personel", yetkiler: { ucret: { ucretsiz_dogrula: true, gor: true }, ...ISC } },
    // Tanımlayıcılar ayrıca Tanımlar + Stok görüntüler: N12 ürüne özel (öneriden doğan) tanımın geçmişini okur (1-E kapanış turu kuralı).
    { id: "m4-tg", kullaniciAdi: "m4tangor", eposta: K4.tang, rol: "Personel", yetkiler: { ucret: { tanimla: true, gor: true }, ...GOR(["tanimlar", "stok"]) } },
    { id: "m4-tg2", kullaniciAdi: "m4tangor2", eposta: K4.tang2, rol: "Personel", yetkiler: { ucret: { tanimla: true, gor: true }, ...GOR(["tanimlar", "stok"]) } },
    { id: "m4-gtn", kullaniciAdi: "m4gortan", eposta: K4.gTn, rol: "Personel", yetkiler: { ucret: { gor: true }, ...GOR(["tanimlar"]) } },
    { id: "m4-gts", kullaniciAdi: "m4gortst", eposta: K4.gTs, rol: "Personel", yetkiler: { ucret: { gor: true }, ...GOR(["tanimlar", "stok"]) } },
    { id: "m4-gtsc", kullaniciAdi: "m4gortsc", eposta: K4.gTsc, rol: "Personel", yetkiler: { ucret: { gor: true }, ...GOR(["tanimlar", "stok", "cari"]) } },
    { id: "m4-guc", kullaniciAdi: "m4goruc", eposta: K4.gUc, rol: "Personel", yetkiler: { ucret: { gor: true }, ...GOR(["uretim", "cari"]) } },
    { id: "m4-gu", kullaniciAdi: "m4goru", eposta: K4.gU, rol: "Personel", yetkiler: { ucret: { gor: true }, ...GOR(["uretim"]) } },
    // Bütün ilgili belgeleri görür, ücret anahtarı YOK: belge yetkisi ücret görmenin yerine geçmez.
    { id: "m4-blg", kullaniciAdi: "m4belge", eposta: K4.belge, rol: "Personel", yetkiler: { ...GOR(["tanimlar", "stok", "cari", "uretim"]) } },
    // Eski fiş yolunun dar yetkili gerçek oturumu: car_yaz stk_yetki(cari/fisler/…, kaydetme) ister; ucret modülünde hiçbir anahtarı yok.
    { id: "m4-c", kullaniciAdi: "m4cari", eposta: K4.car, rol: "Personel", yetkiler: { cari: { kaydetme: true, duzenleme: true }, fisler: { kaydetme: true } } },
  ];
  await c.query("update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(k)]);
}
// Gerçek oturum: authenticated rolü + jwt (e-posta) + sürüm başlığı. Sorgu kayıt noktasıyla; kesinleştir ya da geri sar.
async function oturumSql(c, eposta, sql, p = [], { kesinlestir = true } = {}) {
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
  await c.query("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-atolye-surum": "1.744.485" })]);
  await c.query("set local role authenticated");
  const r = await deneTx(c, sql, p);
  await c.query(r.ok && kesinlestir ? "commit" : "rollback");
  return r;
}
const fn = (c, eposta, ad, yuk, o) => oturumSql(c, eposta, `select ${ad}($1::jsonb) r`, [JSON.stringify(yuk)], o).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; });
const tutarYok = (s) => s && typeof s === "object" && !Object.keys(s).some((k) => /ucret|tutar|birim/i.test(k));
const UT = (ek) => ({ istek: ist("uct"), kapsam: "genel", adim_turu: "proses", durum: "ucretli", ...ek });

// 485 istemcisinin yükleri (A4 dilim 0 ölçümüyle aynı; test/erp.cjs saf işlevleri).
let no = 0;
function iscilikHareketi(uretimId, siparisNo, adet, ucret) {
  return { id: `hrk-a4-${process.pid}-${++no}`, tarih: "2026-12-13", zaman: "2026-12-13T10:00:00.000Z", islemTipi: "İşçilik", yon: E.hareketYonu("İşçilik"),
    tutar: adet * ucret, odemeSekli: "Nakit", vade: "", defter: "Genel", siparisNo, fisNo: E.FIS_YER, uretimFisAdi: `${siparisNo}-Sınama kesim-İşçilik`,
    uretimId, urunAd: "ekr", renk: "Siyah", miktar: adet, birimFiyat: ucret, birim: "adet", aciklama: `Sınama kesim işçilik ücreti — ${adet} adet × ${ucret} ₺` };
}
function urtYuku(uretimId, siparisNo, cariId, { urunsuz = false } = {}) {
  const h = iscilikHareketi(uretimId, siparisNo, 4, 15);
  if (urunsuz) { delete h.urunAd; delete h.renk; delete h.miktar; delete h.birimFiyat; delete h.birim; }
  const { yuk } = E.uretimTeslimSunucuYuku({ siparis: { id: uretimId, siparisNo, model: "ekr", renk: "Siyah" }, prosesAdi: "Sınama kesim",
    atamaFisAdi: `${siparisNo}-Sınama kesim`, eskiStok: [], yeniStok: [], eskiCariler: [{ id: cariId, hareketler: [] }],
    yeniCariler: [{ id: cariId, hareketler: [h] }], eskiUretim: [], yeniUretim: [], eskiSiparisler: [], yeniSiparisler: [],
    kullaniciAd: "x", istek: `a4-urt-${process.pid}-${++no}` });
  yuk.istemci = { surum: "1.744.485" };
  return yuk;
}
function paraYuku(cariId, h) {
  const yuk = E.paraFisiYuku({ fis: { tur: h.islemTipi, onek: h.islemTipi === "İşçilik" ? "İŞ" : "OD", kaynak: "Cari" }, cariId,
    hareketler: [{ tarih: "2026-12-13", yon: E.hareketYonu(h.islemTipi), tutar: 60, paraBirimi: "TRY", defter: "Genel", aciklama: "A4 sınaması", ...h }],
    istek: `a4-para-${process.pid}-${++no}`, zaman: "2026-12-13T10:00:00.000Z", kullaniciAd: "x" }).yuk;
  yuk.istemci = { surum: "1.744.485" };
  return yuk;
}
const fisKes = (c, eposta, yuk) => oturumSql(c, eposta, "select fis_kes($1::jsonb) r", [JSON.stringify(yuk)]);
const sayim = async (c) => (await c.query(`select (select count(*) from car_hareket)::int car, (select count(*) from stk_fis)::int fis,
  (select md5(coalesce(string_agg(u::text, ',' order by u.id), '')) from uretim u) ur`)).rows[0];

// Fikstür kopyası (D1; M4 kurulu): A4 kullanıcıları eklenmiş, ur-1 yeni modelde başlatılmış.
async function kopya4(ad) {
  const k = await A3.kopya(ad);
  await a4Kullanicilar(k.c);
  return k;
}
const atm = async (c, r) => (r && r.ok ? deger(c, "select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]) : null);
const kayit = async (c, islem) => tek(c, `select durum, kaynak, trim_scale(birim_ucret)::text b, trim_scale(tutar)::text t, trim_scale(adet)::text n, oncelik, iptal, telafi,
  atama_tur, adim_turu, tanim_id from stk2_iscilik_kayit where islem_id = $1`, [islem]);

// ════════════════ K — kurulum, geri alma, erişim ════════════════
async function grupK() {
  yaz("\n── K — kurulum önkoşulu, geri alma gidiş-dönüşü, veri varken geri alma, erişim");
  // A4_K_TABAN (17 Aralık, E-10): K1 yalnız "A3 (M3) kurulu olmayan taban" ister. Eski varsayılan den_canli485 (canlıya hizalı) bu ortamda yok;
  // birleşik temiz kurulum şablonu (M3'süz) verilebilir — ölçülen kural aynı (önkoşul iletisi), taban farkı çıktıda yazılır.
  const d0 = A3.yeniDb("k0", process.env.A4_K_TABAN || "den_canli485");
  const t0 = psqlDene(d0, ["-f", M4]);
  ok("A4-K1 A3 kurulu değilken (canlıya hizalı taban) M4 kurulmaz", !t0.ok && /A3 \(M3-uretim.sql\) kurulu değil/.test(t0.hata), kisa(t0.hata, 120));
  const d1 = A3.yeniDb("k1", A3.KURULU);
  const s0 = semaOzet(d1).ozet;
  const t1 = psqlDene(d1, ["-f", M4]);
  const t2 = psqlDene(d1, ["-f", M4]);
  ok("A4-K2 kurulum geçer; ikinci kurulum reddedilir (A4 nesnesi zaten var)", t1.ok && !t2.ok && /zaten var/.test(t2.hata), kisa(t1.hata || t2.hata, 120));
  const g = psqlDene(d1, ["-f", M4G]);
  const iz = psql(d1, ["-At", "-c", "select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text)) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%'"]).trim();
  ok("A4-K3 boş kurulumda geri al: şema dökümü M4 öncesiyle birebir aynı (sahiplik / yetki dahil), stk2 parmak izi M3 hâlinde", g.ok && semaOzet(d1).ozet === s0 && iz === M3_IZ,
    `${g.ok ? "" : kisa(g.hata, 120)} iz ${iz}`);
  // Veri varken: bir ücret tanımı yaz, geri al durmalı.
  psql(d1, ["-f", M4]);
  psql(d1, ["-c", `update tanimlar set veri = jsonb_set(coalesce(veri, '{}'::jsonb), '{prosesler}', '[{"id":"prs-a3-kesim","ad":"Sınama kesim"}]') where id = 'tekil'`]);
  psql(d1, ["-c", `select stk2_ucret_tanimla('{"istek":"k4","kapsam":"genel","adim_turu":"proses","proses_id":"prs-a3-kesim","durum":"ucretli","birim_ucret":10}')`]);
  const s1 = semaOzet(d1).ozet;
  const g2 = psqlDene(d1, ["-f", M4G]);
  ok("A4-K4 A4 kaydı varken geri al YAPILMAZ (stk2_ucret_tanim 1 satır), şema aynı", !g2.ok && /stk2_ucret_tanim 1 satır/.test(g2.hata) && semaOzet(d1).ozet === s1, kisa(g2.hata, 160));
  // Erişim: uygulama rolü tablolara / görünüme / iç işlevlere doğrudan ulaşamaz.
  const { c } = await kopya4("k5");
  try {
    const r = [];
    for (const sql of ["select * from stk2_ucret_tanim", "select * from stk2_iscilik_kayit", "select * from stk2_iscilik_iz", "select * from stk2_ucret_istek",
      "select * from stk2_a4_acik_eski_uretim_v", "select * from stk2_a4_ucret_bul('ekr-bot','proses','prs-a3-kesim',null)",
      "select stk2_a4_hakedise_uygun('isk-yok')"]) {
      r.push(await oturumSql(c, KUL.yon, sql, [], { kesinlestir: false }));
    }
    ok("A4-K5 Yönetici oturumu bile ücret tablolarını, açık eski üretim görünümünü ve iç ücret arama işlevini doğrudan okuyamaz; iç arama ve hakedişe uygunluk işlevleri kapalı (42501) — yalnız yetkili okuma işlevleri",
      r.every((x) => kodu(x) === "42501"), r.map(kodu).join(" "));
  } finally { await c.end(); }
}

// ════════════════ G — G-A4-2: D1 geçiş önkoşulu ════════════════
async function grupG() {
  yaz("\n── G — G-A4-2: açık eski üretim varken D1'e geçilemez; liste; kapatılınca geçilir");
  const db = A3.yeniDb("g", A3.KURULU);
  psql(db, ["-f", M4]);
  const c = await baglan(db);
  try {
    await c.query(`insert into uretim (id, siparis_no, urun_id, asama) values ('ur-g1', 'SNM-G1', '${UE}', 'Kesimde'), ('ur-g2', 'SNM-G2', '${UE}', 'Tamamlandı'),
      ('ur-g3', 'SNM-G3', '${UE}', 'Tamamlandı'), ('ur-g4', 'SNM-G4', '${UE}', 'Planlandı')`);
    await c.query(`insert into uretim_atamalari (id, uretim_id, proses, miktar, verildi_mi, tamamlandi_mi) values ('ua-g2', 'ur-g2', 'Sınama kesim', 3, true, false),
      ('ua-g3', 'ur-g3', 'Sınama kesim', 3, true, true)`);
    const liste = (await c.query("select uretim_id, neden from stk2_a4_acik_eski_uretim_v order by uretim_id")).rows;
    ok("A4-G1 açık eski üretim listesi: aşaması Tamamlandı olmayan (Kesimde, Planlandı) + Tamamlandı ama tamamlanmamış eski işi olan; kapalı olan (Tamamlandı, işleri bitmiş) yok",
      JSON.stringify(liste.map((x) => x.uretim_id)) === JSON.stringify(["ur-g1", "ur-g2", "ur-g4"]) && /tamamlanmamış eski iş/.test(liste[1].neden) && /aşama «Kesimde»/.test(liste[0].neden),
      JSON.stringify(liste));
    const g2 = psql(db, ["-At", "-F", "|", "-f", G2]).trim().split("\n");
    ok("A4-G2 salt okur G2 sorgusu aynı listeyi verir (özet GEÇMEZ / 3; üretim satırları ur-g1, ur-g2, ur-g4)",
      /^0\|ÖZET\|GEÇMEZ\|.*\|3$/.test(g2[0]) && g2.length === 4 && ["ur-g1", "ur-g2", "ur-g4"].every((u, i) => g2[i + 1].split("|")[3] === u), g2.join(" ; ").slice(0, 300));
    const y = await oturumSql(c, KUL.yon, "select stk2_donem_ac('D1')");
    const r = await dene(c, "select stk2_donem_ac('D1')");
    const donem = await deger(c, "select acik_donem from stk2_ayar");
    // stk2_donem_ac authenticated'a hiç açık değil (A1 kararı: dönem açma yalnız sahibi / bakım); Yönetici oturumu 42501 alır — önkoşul sahibi yolunda sınanır.
    ok("A4-G3 açık eski üretim varken D1'e geçilemez — sahibi: M2410 (Yönetici oturumu zaten 42501: dönem açma uygulamaya kapalı), iletide sayı ve sipariş numaraları + nedenleri; dönem D0 kalır",
      kodu(y) === "42501" && kodu(r) === "M2410" && /3 açık eski üretim/.test(r.ileti) && /SNM-G1 \(aşama «Kesimde»\)/.test(r.ileti) && /SNM-G2/.test(r.ileti)
      && /SNM-G4/.test(r.ileti) && !/SNM-G3/.test(r.ileti) && donem === "D0", `${kodu(y)} ${kodu(r)} ${kisa(r.ileti, 260)} dönem ${donem}`);
    const r2 = await dene(c, "update stk2_ayar set acik_donem = 'D1' where id = 'tekil'");
    ok("A4-G4 önkoşul ortak satırdadır: dönemi elle değiştirmek de durur (M2410)", kodu(r2) === "M2410", kodu(r2));
    await c.query("update uretim set asama = 'Tamamlandı', stoga_eklendi_mi = true where id = 'ur-g1'");
    await c.query("update uretim_atamalari set tamamlandi_mi = true where id = 'ua-g2'");
    const r3 = await dene(c, "select stk2_donem_ac('D1')");
    ok("A4-G5 tek açık kalan (Planlandı ur-g4) yine durdurur: M2410, 1 üretim", kodu(r3) === "M2410" && /1 açık eski üretim/.test(r3.ileti) && /SNM-G4/.test(r3.ileti), kisa(r3.ileti, 160));
    await c.query("delete from uretim where id = 'ur-g4'");
    const r4 = await dene(c, "select stk2_donem_ac('D1')");
    ok("A4-G6 eski üretimler D0'da kapatılınca (ya da kaldırılınca) D1'e geçilir", r4.ok && (await deger(c, "select acik_donem from stk2_ayar")) === "D1", r4.ok ? "" : kisa(r4.ileti, 160));
  } finally { await c.end(); }
}

// ════════════════ E — eski yol işçilik engeli ════════════════
async function grupE() {
  yaz("\n── E — eski yoldan model 2'ye işçilik / mali satır (dilim 0 Y2b, Y3, Y6) artık ret; bağımsız mali işlemler açık; S-3 aynen");
  const { c } = await kopya4("e");
  try {
    const b = await F_.bas(c, BAS("ur-1"));
    if (!b.ok) throw new Error("ur-1 başlatılamadı: " + b.ileti);
    const ret = async (kod, eposta, yuk, beklenen) => {
      const once = await sayim(c);
      const r = await fisKes(c, eposta, yuk);
      const sonra = await sayim(c);
      return { r, degismedi: JSON.stringify(once) === JSON.stringify(sonra), kod: kodu(r) };
    };
    const y2b = await ret("Y2b", KUL.yon, urtYuku("ur-1", "SNM-1", PER.fasonP, { urunsuz: true }));
    ok("A4-E1 (dilim 0 Y2b) Yönetici: ürünsüz kurgulanmış ÜRT teslim yükü sürüm 2 üretime → M2401, cari / fiş yazılmaz",
      y2b.kod === "M2401" && y2b.degismedi && /yeni modelde \(sürüm 2\)/.test(y2b.r.ileti), `${y2b.kod} ${kisa(y2b.r.ileti, 160)}`);
    const y2 = await ret("Y2", KUL.yon, urtYuku("ur-1", "SNM-1", PER.fasonP));
    ok("A4-E2 (Y2) mal taşıyan ÜRT yükü sürüm 2 üretime → M2401 (S-3'ten önce, açık iletiyle); hiçbir şey yazılmaz", y2.kod === "M2401" && y2.degismedi, y2.kod);
    const y3 = await ret("Y3", KUL.yon, paraYuku(PER.fasonP, { islemTipi: "İşçilik", uretimId: "ur-1" }));
    const y3c = await ret("Y3c", K4.car, paraYuku(PER.fasonP, { islemTipi: "İşçilik", uretimId: "ur-1" }));
    ok("A4-E3 (Y3) elle İşçilik para fişi, üretim bağlı: Yönetici M2401; cari yazma yetkili dar oturum M2401 — hiçbiri yazmaz",
      y3.kod === "M2401" && y3.degismedi && y3c.kod === "M2401" && y3c.degismedi, `${y3.kod} ${y3c.kod}`);
    const y3s = await ret("Y3s", KUL.yon, paraYuku(PER.fasonP, { islemTipi: "İşçilik", siparisNo: "SNM-1" }));
    ok("A4-E4 bağı düşürülmüş işçilik (üretim kimliği boş, sipariş no sürüm 2 üretimin) → M2401", y3s.kod === "M2401" && y3s.degismedi, `${y3s.kod} ${kisa(y3s.r.ileti, 120)}`);
    const bag1 = await ret("B1", KUL.yon, paraYuku(PER.fasonP, { islemTipi: "Ödeme" }));
    const bag2 = await ret("B2", K4.car, paraYuku(PER.u1, { islemTipi: "İşçilik" }));
    const bag3 = await ret("B3", KUL.yon, paraYuku(PER.fasonP, { islemTipi: "Ödeme", siparisNo: "SNM-1" }));
    ok("A4-E5 bağımsız mali işlemler KAPANMADI: üretimsiz ödeme (Yönetici), üretimsiz işçilik (dar cari yetkili), sürüm 2 siparişin no'lu ama işçilik olmayan ödeme → kabul",
      bag1.r.ok && bag2.r.ok && bag3.r.ok && !bag1.degismedi, [bag1, bag2, bag3].map((x) => x.kod + (x.r.ok ? "" : " " + kisa(x.r.ileti, 80))).join(" | "));
    const s3 = await ret("S3", KUL.yon, paraYuku(PER.fasonP, { islemTipi: "Tahsilat", urunAd: "ekr" }));
    ok("A4-E6 S-3 aynen: üretimsiz mal taşıyan para satırı D1'de M2080 (S-3'ün kendi iletisi)", s3.kod === "M2080" && /Eski yol kapalı/.test(s3.r.ileti) && s3.degismedi,
      `${s3.kod} ${kisa(s3.r.ileti, 120)}`);
    // Eski (sürüm 1) üretim D1'de: açık ileti, S-3 ile aynı kod (mal) / ayrı kod (ürünsüz işçilik).
    const y4 = await ret("Y4", KUL.yon, urtYuku("ur-eski", "SNM-E1", PER.fasonP));
    const y4b = await ret("Y4b", KUL.yon, urtYuku("ur-eski", "SNM-E1", PER.fasonP, { urunsuz: true }));
    ok("A4-E7 (G-A4-2) D1'de eski üretimin mal taşıyan teslimi M2080 + açık ileti (D0'da kapatılmalı); ürünsüz işçilik (dilim 0 Y4b KABUL'dü) M2402 — yeni geçiş yolu yok",
      y4.kod === "M2080" && /Eski üretim SNM-E1 \(sürüm 1\)/.test(y4.r.ileti) && /D0'da kapatılmalıdır/.test(y4.r.ileti) && y4.degismedi
      && y4b.kod === "M2402" && /D0'da kapatılmalıdır/.test(y4b.r.ileti) && y4b.degismedi, `${y4.kod} ${y4b.kod} ${kisa(y4.r.ileti, 160)}`);
    // Üretim satırının mali alanları (Y6).
    const tah = (ur) => `update uretim set ek = coalesce(ek, '{}'::jsonb) || '{"bolumTahakkuklari":[{"atamaId":"a4","proses":"Sınama kesim","adet":4,"ucret":15,"tutar":60}]}'::jsonb where id = '${ur}' returning id`;
    const y6 = await oturumSql(c, KUL.yon, tah("ur-1"));
    const y6u = await oturumSql(c, KUL.urt, tah("ur-1"));
    const y6p = await oturumSql(c, KUL.urt, `update uretim set ek = coalesce(ek, '{}'::jsonb) || '{"prosesUcretleri":{"Sınama kesim":15}}'::jsonb where id = 'ur-1'`);
    const not = await oturumSql(c, KUL.urt, "update uretim set not_metni = 'A4 sınama notu', ek = coalesce(ek, '{}'::jsonb) || '{\"not2\":\"x\"}'::jsonb where id = 'ur-1' returning id");
    ok("A4-E8 (Y6) sürüm 2 üretim kaydına bölüm tahakkuku / ücret kopyası yazılamaz: Yönetici M2403, dar üretim yetkilisi M2403 (iki anahtar); mali olmayan not / ek alanı serbest",
      kodu(y6) === "M2403" && kodu(y6u) === "M2403" && kodu(y6p) === "M2403" && /bolumTahakkuklari/.test(y6.ileti) && not.ok,
      `${kodu(y6)} ${kodu(y6u)} ${kodu(y6p)} not ${kodu(not)} ${kisa(y6.ileti, 140)}`);
    const y6e = await oturumSql(c, KUL.urt, tah("ur-eski"));
    const yeni = await oturumSql(c, KUL.urt, `insert into uretim (id, siparis_no, urun_id, ek) values ('ur-a4-y', 'SNM-A4Y', '${UE}', '{"bolumTahakkuklari":[]}')`);
    const yeni2 = await oturumSql(c, KUL.urt, `insert into uretim (id, siparis_no, urun_id, ek) values ('ur-a4-z', 'SNM-A4Z', '${UE}', '{"not2":"x"}')`);
    ok("A4-E9 D1'de eski üretime ve yeni açılan üretim satırına mali alan yazılamaz (M2403); mali alansız yeni üretim açılır",
      kodu(y6e) === "M2403" && /D0'da kapatılmalıdır/.test(y6e.ileti) && kodu(yeni) === "M2403" && yeni2.ok, `${kodu(y6e)} ${kodu(yeni)} ${kodu(yeni2)}`);
    // Doğrudan yazma (sahibi, oturumsuz) — kural her rol için.
    const dog = await dene(c, `update car_hareket set uretim_id = 'ur-1' where id = (select id from car_hareket where ek ->> 'islemTipi' = 'Ödeme' limit 1)`);
    ok("A4-E10 var olan bağımsız satırı sürüm 2 üretime bağlamak (sahibi, oturumsuz) da M2401", kodu(dog) === "M2401", `${kodu(dog)} ${kisa(dog.ileti, 100)}`);
  } finally { await c.end(); }
}

// ════════════════ T — teslimde sabitleme ════════════════
async function grupT() {
  yaz("\n── T — Teslim Al aynı işlemde ücreti sabitler: öncelik, ücretsiz, tanımsız, tamir, telafi, hurda, geri alma, değişiklik geçmişi");
  const { c } = await kopya4("t");
  try {
    const cariIz = async () => deger(c, "select (select count(*) from car_hareket)::text || '/' || (select md5(coalesce(string_agg(x::text, ',' order by x.id), '')) from car_hareket x) || '/' || (select md5(coalesce(string_agg(x::text, ',' order by x.id), '')) from cariler x)");
    const cari0 = await cariIz();
    const b = await F_.bas(c, BAS("ur-1"));
    if (!b.ok) throw new Error("ur-1 başlatılamadı: " + b.ileti);
    const [A1, A2] = await adimlar(c, "ur-1");
    const ver = async (adim, kisi, n, ek) => { const r = await F_.ver(c, VER(adim, kisi, n, null, ek)); if (!r.ok) throw new Error(`İşi Ver: ${r.kod} ${r.ileti}`); return atm(c, r); };
    // T1 tanımsız
    const at1 = await ver(A1, PER.u1, 6); await malzemeVer(c, at1, 6);
    const t1 = await F_.tes(c, TES(at1, 2));
    const k1 = await kayit(c, t1.s.islem_id);
    const anahtar = Object.keys(t1.s).sort().join(",");
    ok("A4-T1 tanım yokken teslim durmaz: kayıt 'tanimsiz' (0 değil — birim ücret / tutar boş); teslim dönüşü değişmedi (tutar anahtarı yok)",
      t1.ok && k1 && k1.durum === "tanimsiz" && k1.b === null && k1.t === null && k1.n === "2" && anahtar === "fis_id,fisler,islem_id,istek,no,tur,uretim_id",
      `${JSON.stringify(k1)} dönüş ${anahtar}`);
    // T2 öncelik
    const tn = async (ek) => { const r = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT(ek)); if (!r.ok) throw new Error(`tanım: ${r.kod} ${r.ileti}`); return r.s.id; };
    const gK = await tn({ proses_id: "prs-a3-kesim", birim_ucret: 10 });
    const uK = await tn({ kapsam: "urun", urun_id: UE, proses_id: "prs-a3-kesim", birim_ucret: 15 });
    const gKu2 = await tn({ proses_id: "prs-a3-kesim", cari_id: PER.u2, birim_ucret: 12 });
    const uKfp = await tn({ kapsam: "urun", urun_id: UE, proses_id: "prs-a3-kesim", cari_id: PER.fasonP, birim_ucret: 18 });
    const at2 = await ver(A1, PER.u2, 3); await malzemeVer(c, at2, 3);
    const at3 = await ver(A1, PER.fasonP, 3); await malzemeVer(c, at3, 3);
    const t2a = await F_.tes(c, TES(at1, 2)); const t2b = await F_.tes(c, TES(at2, 2)); const t2c = await F_.tes(c, TES(at3, 2));
    const [ka, kb, kc] = [await kayit(c, t2a.s.islem_id), await kayit(c, t2b.s.islem_id), await kayit(c, t2c.s.islem_id)];
    ok("A4-T2 öncelik: ürün+adım+kişi (18, 1) > ürün+adım (15, 2) > genel+adım+kişi > genel+adım — usta 1 ürün ücreti 15, usta 2 de 15 (ürüne özel genel-kişiden önce), fason kişiye özel 18; tutar = adet × ücret sunucuda",
      ka.durum === "sabit" && ka.b === "15" && ka.t === "30" && ka.oncelik === 2 && ka.tanim_id === uK && kb.b === "15" && kb.oncelik === 2
      && kc.b === "18" && kc.t === "36" && kc.oncelik === 1 && kc.tanim_id === uKfp && ka.kaynak === "tanim", JSON.stringify([ka, kb, kc]));
    const kald = await fn(c, KUL.yon, "stk2_ucret_tanim_kaldir", { istek: ist("kld"), tanim_id: uK, gerekce: "ürüne özel ücret kalktı" });
    const t2d = await F_.tes(c, TES(at1, 1)); const t2e = await F_.tes(c, TES(at2, 1));
    const [kd, ke] = [await kayit(c, t2d.s.islem_id), await kayit(c, t2e.s.islem_id)];
    ok("A4-T3 ürüne özel tanım kaldırılınca: usta 1 genel 10 (4. basamak), usta 2 genel kişiye özel 12 (3. basamak); önceki sabit kayıtlar DEĞİŞMEDİ (15)",
      kald.ok && kd.b === "10" && kd.oncelik === 4 && kd.tanim_id === gK && ke.b === "12" && ke.oncelik === 3 && ke.tanim_id === gKu2
      && (await kayit(c, t2a.s.islem_id)).b === "15", JSON.stringify([kd, ke]));
    // T4 değişiklik geçmişi
    const d1 = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-kesim", birim_ucret: 11 }));
    const d2 = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-kesim", birim_ucret: 11, onceki_id: gK }));
    const d3 = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-kesim", birim_ucret: 11, onceki_id: gK, gerekce: "zam" }));
    const d4 = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-kesim", birim_ucret: 12, onceki_id: gK, gerekce: "bayat ekran" }));
    const gec2 = (await c.query("select id, onceki_id, trim_scale(birim_ucret)::text b, gecersiz_zamani is null gecerli, gecersiz_gerekce g from stk2_ucret_tanim where id in ($1, $2) order by olusturma", [gK, d3.ok ? d3.s.id : "-"])).rows;
    ok("A4-T4 ücret değişikliği: geçerli tanım varken onceki_id'siz M2422, gerekçesiz M2424; doğru onceki_id + gerekçe → yeni satır (onceki_id zinciri), eski satır geçersiz (silinmez); bayat onceki_id M2422",
      kodu(d1) === "M2422" && kodu(d2) === "M2424" && d3.ok && kodu(d4) === "M2422" && gec2.length === 2 && gec2[0].gecerli === false && /zam/.test(gec2[0].g)
      && gec2[1].onceki_id === gK && gec2[1].b === "11", `${kodu(d1)} ${kodu(d2)} ${kodu(d3)} ${kodu(d4)} ${JSON.stringify(gec2)}`);
    // T5 ücretsiz tanım (dikim) → teslim 'ucretsiz'
    const zt = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-dikim", durum: "ucretsiz", gerekce: "dikim atölye içi, ücretsiz" }));
    const atD = await ver(A2, PER.u1, 3); await malzemeVer(c, atD, 3);
    // Dikim son adım: kabul edilen adet için mamul satırı zorunlu (M2216) — A3 kuralı; ücret sabitleme bundan bağımsız.
    const depoA = await deger(c, "select id from stk_depo where ad = 'Depo A'");
    const t5 = await F_.tes(c, TES(atD, 2, null, { mamul: [{ varyant_id: V.S40, depo_id: depoA, girilen_miktar: 2 }] }));
    if (!t5.ok) throw new Error(`dikim teslimi: ${kodu(t5)} ${kisa(t5.ileti, 300)}`);
    const k5 = await kayit(c, t5.s.islem_id);
    ok("A4-T5 açık 'ücretsiz' tanımı: teslim kaydı 'ucretsiz' (kaynak ucretsiz_tanim), birim ücret / tutar YOK (0 tutarlı satır değil)",
      zt.ok && k5.durum === "ucretsiz" && k5.kaynak === "ucretsiz_tanim" && k5.b === null && k5.t === null, JSON.stringify(k5));
    // T6 hurda: ücret yalnız sağlam adede; yalnız hurda → kayıt yok
    const atH = await ver(A1, PER.u1, 4); await malzemeVer(c, atH, 4);
    const t6 = await F_.tes(c, TES(atH, 2, null, HURDA(1)));
    const k6 = await kayit(c, t6.s.islem_id);
    const t6b = await F_.tes(c, TES(atH, 0, null, HURDA(1)));
    const k6b = t6b.ok ? await kayit(c, t6b.s.islem_id) : "teslim olmadı";
    ok("A4-T6 hurdaya ücret yok: 2 sağlam + 1 hurda teslimde kayıt adedi 2 (tutar 2 × 11); yalnız hurda teslimde işçilik kaydı yazılmaz",
      t6.ok && k6.n === "2" && k6.t === "22" && t6b.ok && k6b === undefined, `${JSON.stringify(k6)} | yalnız hurda: ${kodu(t6b)} ${JSON.stringify(k6b)}`);
    // T7 telafi: normal proses ücreti
    const tl = await cagir(c, "stk2_uretim_telafi", TLF(t6.s.islem_id, 1, { baslangic_adim_id: A1 }));
    const atT = tl.ok ? await ver(A1, PER.u2, 1, { telafi_islem_id: tl.s.telafi_islem_id }) : null;
    if (atT) await malzemeVer(c, atT, 1);
    const t7 = atT ? await F_.tes(c, TES(atT, 1)) : { ok: false };
    const k7 = t7.ok ? await kayit(c, t7.s.islem_id) : null;
    ok("A4-T7 telafi işi normal proses ücretini alır (usta 2 → genel kişiye özel 12), kayıtta telafi işaretli",
      k7 && k7.telafi === true && k7.durum === "sabit" && k7.b === "12", `${kodu(tl)} ${kodu(t7)} ${JSON.stringify(k7)}`);
    // T8 tamir: tanım olsa da tanımsız
    const atR = await ver(A1, PER.u2, 1, { tamir_kaynak_atama_id: at1 });
    const t8 = await F_.tes(c, TES(atR, 1));
    const k8 = t8.ok ? await kayit(c, t8.s.islem_id) : null;
    ok("A4-T8 tamir işi ücreti tanımdan ALMAZ: kayıt 'tanimsiz' (atama türü tamir) — sonradan tamamlanır ya da ücretsiz doğrulanır",
      k8 && k8.durum === "tanimsiz" && k8.atama_tur === "tamir" && k8.b === null, `${kodu(t8)} ${JSON.stringify(k8)}`);
    // T9 geri alma → kayıt iptal + iz
    const g = await F_.geri(c, GERI(t2d.s.islem_id));
    const k9 = await kayit(c, t2d.s.islem_id);
    const iz = await deger(c, "select count(*)::int from stk2_iscilik_iz i join stk2_iscilik_kayit k on k.id = i.kayit_id where k.islem_id = $1 and i.olay = 'iptal'", [t2d.s.islem_id]);
    ok("A4-T9 teslim geri alınınca işçilik kaydı aynı işlemde iptal (silinmez; ücret alanları değişmez), iz yazılır",
      g.ok && k9.iptal === true && k9.b === "10" && iz === 1, `${kodu(g)} ${JSON.stringify(k9)} iz ${iz}`);
    // T10 ara proses: kimlik doğru listede olmalı; ana / ara karışmaz (fikstür reçetesinde ara adım yok — teslim akışı bu dilimde sınanmadı)
    await c.query(`update tanimlar set veri = jsonb_set(veri, '{araProsesler}', '[{"id":"ara-a4-1","ad":"Sınama baskı","cariId":"${PER.fasonT}"}]') where id = 'tekil'`);
    const a1 = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ adim_turu: "ara_proses", proses_id: "ara-a4-1", birim_ucret: 3 }));
    const a2 = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ adim_turu: "proses", proses_id: "ara-a4-1", birim_ucret: 3 }));
    const a3 = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ adim_turu: "ara_proses", proses_id: "prs-a3-kesim", birim_ucret: 3 }));
    const a4 = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ proses_id: "Sınama kesim", birim_ucret: 3 }));
    const bul = (await c.query("select (select tanim_id from stk2_a4_ucret_bul($1, 'ara_proses', 'ara-a4-1', null)) a, (select tanim_id from stk2_a4_ucret_bul($1, 'proses', 'ara-a4-1', null)) p", [UE])).rows[0];
    ok("A4-T10 ara proses ücreti ara proses KİMLİĞİYLE (kabul); ara kimliği ana proses diye, ana kimliği ara diye, proses ADI kimlik yerine → M2420; arama ana / ara karıştırmaz",
      a1.ok && kodu(a2) === "M2420" && kodu(a3) === "M2420" && kodu(a4) === "M2420" && /kimlikle tanımlanır/.test(a4.ileti) && bul.a === a1.s.id && bul.p === null,
      `${kodu(a1)} ${kodu(a2)} ${kodu(a3)} ${kodu(a4)} ${JSON.stringify(bul)}`);
    // T11 doğrudan yazma / değişmezlik (sahibi)
    const w1 = await dene(c, "insert into stk2_ucret_tanim (istek, kapsam, adim_turu, proses_id, durum, birim_ucret) values ('x', 'genel', 'proses', 'prs-a3-kesim', 'ucretli', 1)");
    await c.query("begin"); await c.query("select set_config('stk2.a4', '1', true)");
    const w2 = await deneTx(c, "update stk2_iscilik_kayit set birim_ucret = 99, tutar = round(adet * 99, 2) where islem_id = $1", [t2a.s.islem_id]);
    const w3 = await deneTx(c, "update stk2_ucret_tanim set birim_ucret = 99 where id = $1", [gKu2]);
    const w4 = await deneTx(c, "delete from stk2_iscilik_iz");
    await c.query("rollback");
    ok("A4-T11 ücret tabloları değişmez: doğrudan ekleme (bayraksız) M2425; bayrakla bile sabit kaydın ücretini değiştirme, tanımın ücretini değiştirme, iz silme M2425",
      [w1, w2, w3, w4].every((x) => kodu(x) === "M2425"), [w1, w2, w3, w4].map(kodu).join(" "));
    const cari1 = await cariIz();
    ok("A4-T1b grup boyunca (kısmi, son adım + mamul, hurdalı, telafi, tamir teslimleri ve geri alma) car_hareket ve cariler DEĞİŞMEDİ — teslim cariye yazmaz",
      cari0 === cari1, `${cari0.slice(0, 40)} → ${cari1.slice(0, 40)}`);
    const tz = await A3.temizMi(c);
    ok("A4-T12 A1–A3 denetimleri temiz (sabitleme stok / üretim defterlerini bozmaz)", tz.temiz, tz.d);
  } finally { await c.end(); }
}

// ════════════════ Y — yetki ve gizlilik (dar yetkili gerçek oturumlar) ════════════════
async function grupY() {
  yaz("\n── Y — üç ayrı yazma yetkisi + görme yetkisi; dönüşler ve iletiler tutar taşımaz; yanıt kaybı / tekrar");
  const { c } = await kopya4("y");
  try {
    const b = await F_.bas(c, BAS("ur-1"));
    if (!b.ok) throw new Error("ur-1 başlatılamadı: " + b.ileti);
    const [A1] = await adimlar(c, "ur-1");
    const ucr = UT({ proses_id: "prs-a3-kesim", birim_ucret: 17.5 });
    const ucz = UT({ proses_id: "prs-a3-dikim", durum: "ucretsiz", gerekce: "ücretsiz iş" });
    const r1 = [await fn(c, KUL.urt, "stk2_ucret_tanimla", ucr), await fn(c, K4.ucz, "stk2_ucret_tanimla", ucr), await fn(c, K4.tam, "stk2_ucret_tanimla", ucr),
      await fn(c, K4.gor, "stk2_ucret_tanimla", ucr), await fn(c, K4.tan, "stk2_ucret_tanimla", ucz)];
    // Q2 (1-E turu): kendi yazma yetkisi olup ücret görme yetkisi olmayan tanımlayıcı / ücretsiz doğrulayıcı tanım YAZAMAZ.
    const r1g = [await fn(c, K4.tan, "stk2_ucret_tanimla", ucr), await fn(c, K4.ucz, "stk2_ucret_tanimla", ucz)];
    const r1ok = await fn(c, K4.tang, "stk2_ucret_tanimla", ucr);
    const r1z = await fn(c, K4.uczg, "stk2_ucret_tanimla", ucz);
    ok("A4-Y1 ücretli tanım yalnız ucret.tanimla (üretim yetkilisi, ücretsiz doğrulayıcı, tamamlayıcı, görücü 42501); 'ücretsiz' tanımı tanımlayıcı yapamaz (42501); Q2: görme yetkisi olmayan tanımlayıcı / ücretsiz doğrulayıcı 42501, görme yetkisiyle yazar",
      r1.every((x) => kodu(x) === "42501") && r1g.every((x) => kodu(x) === "42501") && /gor/.test(r1g[0].ileti || "") && r1ok.ok && r1z.ok,
      r1.map(kodu).join(" ") + ` | gorsuz ${r1g.map(kodu).join(" ")} | ${kodu(r1ok)} ${kodu(r1z)}`);
    ok("A4-Y2 yazma dönüşleri tutar taşımaz (yalnız kimlik + istek)", tutarYok(r1ok.s) && tutarYok(r1z.s) && Object.keys(r1ok.s).sort().join(",") === "id,istek",
      JSON.stringify(r1ok.s));
    // FİKSTÜR (17 Aralık, 241 YÖ-2): iletideki istek kimliği rastgele sayı taşır (ör. uct-30618-131) — "18" araması ona takılıp ücretsiz
    // iletiyi de reddediyordu. Kimlik çıkarılıp AYNI denetim yapılır (ücret 17,5 / 18 iletinin geri kalanında olmamalı; 874. satırdaki gibi).
    const tekrar = await fn(c, K4.tang, "stk2_ucret_tanimla", ucr);
    const farkli = await fn(c, K4.tang, "stk2_ucret_tanimla", { ...ucr, birim_ucret: 18 });
    ok("A4-Y3 yanıt kaybı: aynı istek aynı içerikle → ilk sonuç (ikinci tanım yok); aynı istek farklı içerikle → M2426, ileti ücret taşımaz",
      tekrar.ok && tekrar.s.id === r1ok.s.id && kodu(farkli) === "M2426" && !/17[.,]5|18/.test(String(farkli.ileti).split(ucr.istek).join(""))
      && (await deger(c, "select count(*)::int from stk2_ucret_tanim where proses_id = 'prs-a3-kesim'")) === 1, `${kodu(tekrar)} ${kodu(farkli)} ${kisa(farkli.ileti, 100)}`);
    const cak = await fn(c, K4.tang, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-kesim", birim_ucret: 99 }));
    ok("A4-Y4 ret iletileri ücret sızdırmaz: geçerli tanım varken yeni tanım M2422 — iletide yalnız tanım kimliği, mevcut ücret (17,5) yok",
      kodu(cak) === "M2422" && !/17[.,]5/.test(cak.ileti) && cak.ileti.includes(r1ok.s.id), kisa(cak.ileti, 160));
    // Teslim (yalnız teslim yetkili) → kayıt; dönüş tutarsız; teslim yetkilisi kaydı okuyamaz.
    const r = await F_.ver(c, VER(A1, PER.u1, 6)); const at = await atm(c, r); await malzemeVer(c, at, 6);
    const ts = await A3.oturumla(c, KUL.tes, "stk2_teslim_al", TES(at, 2));
    const kTs = ts.ok ? await kayit(c, ts.s.islem_id) : null;
    const okuTes = await oturumSql(c, KUL.tes, "select * from stk2_iscilik_kayitlari()", [], { kesinlestir: false });
    ok("A4-Y5 yalnız 'teslim al' yetkili oturum teslim alır → ücret aynı işlemde sabitlenir (17,5 × 2 = 35); dönüş tutarsız; bu oturum işçilik kayıtlarını OKUYAMAZ (42501)",
      ts.ok && kTs.durum === "sabit" && kTs.t === "35" && tutarYok(ts.s) && kodu(okuTes) === "42501", `${kodu(ts)} ${JSON.stringify(kTs)} ${kodu(okuTes)}`);
    // Tanımsız iki kayıt: tamir (A1) — biri tamamlanacak, biri ücretsiz doğrulanacak.
    const atR1 = await atm(c, await F_.ver(c, VER(A1, PER.u2, 1, null, { tamir_kaynak_atama_id: at })));
    const tR1 = await F_.tes(c, TES(atR1, 1));
    const atR2 = await atm(c, await F_.ver(c, VER(A1, PER.u2, 1, null, { tamir_kaynak_atama_id: at })));
    const tR2 = await F_.tes(c, TES(atR2, 1));
    const kid1 = await deger(c, "select id from stk2_iscilik_kayit where islem_id = $1", [tR1.s.islem_id]);
    const kid2 = await deger(c, "select id from stk2_iscilik_kayit where islem_id = $1", [tR2.s.islem_id]);
    const TAM = (k, ek = {}) => ({ istek: ist("tam"), kayit_id: k, birim_ucret: 6, gerekce: "tamir ücreti usta ile konuşuldu", ...ek });
    const DOG = (k, ek = {}) => ({ istek: ist("dog"), kayit_id: k, gerekce: "kendi hatası, ücretsiz", ...ek });
    const y6 = [await fn(c, K4.tan, "stk2_iscilik_tamamla", TAM(kid1)), await fn(c, K4.ucz, "stk2_iscilik_tamamla", TAM(kid1)), await fn(c, K4.gor, "stk2_iscilik_tamamla", TAM(kid1)),
      await fn(c, KUL.urt, "stk2_iscilik_tamamla", TAM(kid1)), await fn(c, K4.tam, "stk2_iscilik_ucretsiz_dogrula", DOG(kid2)), await fn(c, K4.tan, "stk2_iscilik_ucretsiz_dogrula", DOG(kid2))];
    ok("A4-Y6 tamamlama yalnız ucret.tamamla, ücretsiz doğrulama yalnız ucret.ucretsiz_dogrula — çapraz yetkiler 42501", y6.every((x) => kodu(x) === "42501"), y6.map(kodu).join(" "));
    const e1 = await fn(c, K4.tam, "stk2_iscilik_tamamla", TAM(kid1, { gerekce: "  " }));
    const e2 = await fn(c, K4.tam, "stk2_iscilik_tamamla", TAM(kid1, { birim_ucret: 0 }));
    const e3 = await fn(c, K4.tam, "stk2_iscilik_tamamla", TAM(kid1, { tutar: 6 }));
    const tm = await fn(c, K4.tam, "stk2_iscilik_tamamla", TAM(kid1));
    const tm2 = await fn(c, K4.tam, "stk2_iscilik_tamamla", TAM(kid1));
    const dg = await fn(c, K4.ucz, "stk2_iscilik_ucretsiz_dogrula", DOG(kid2));
    const dg2 = await fn(c, K4.ucz, "stk2_iscilik_ucretsiz_dogrula", DOG(kid1));
    const kT = await kayit(c, tR1.s.islem_id), kD = await kayit(c, tR2.s.islem_id);
    const izS = await deger(c, "select count(*)::int from stk2_iscilik_iz where olay in ('tamamla', 'ucretsiz_dogrula') and gerekce is not null and yapan is not null");
    ok("A4-Y7 tamamla: gerekçesiz M2424, ücret 0 M2420, istemci tutarı (tanınmayan alan) M2420; geçerli → 'sabit' (kaynak tamamlama, tutar sunucuda 1 × 6); ikinci kez M2423; ücretsiz doğrula → 'ucretsiz' (kaynak ucretsiz_dogrulama), sabit kayda M2423; iki izde gerekçe + yapan",
      kodu(e1) === "M2424" && kodu(e2) === "M2420" && kodu(e3) === "M2420" && tm.ok && kodu(tm2) === "M2423" && dg.ok && kodu(dg2) === "M2423"
      && kT.durum === "sabit" && kT.kaynak === "tamamlama" && kT.t === "6" && kD.durum === "ucretsiz" && kD.kaynak === "ucretsiz_dogrulama" && kD.t === null && izS === 2
      && tutarYok(tm.s) && tutarYok(dg.s), [e1, e2, e3, tm, tm2, dg, dg2].map(kodu).join(" ") + ` iz ${izS}`);
    // Okuma: görücü tutarı görür; tamamlayıcı listeyi görür ama tutarsız; tanımlar yalnız görücüye.
    const gTan = await oturumSql(c, K4.gor, "select * from stk2_ucret_tanimlari()", [], { kesinlestir: false });
    const tTan = await oturumSql(c, K4.tam, "select * from stk2_ucret_tanimlari()", [], { kesinlestir: false });
    const nTan = await oturumSql(c, K4.tan, "select * from stk2_ucret_tanimlari()", [], { kesinlestir: false });
    const gKay = await oturumSql(c, K4.gUc, "select * from stk2_iscilik_kayitlari()", [], { kesinlestir: false });
    const gKayB = await oturumSql(c, K4.gor, "select * from stk2_iscilik_kayitlari()", [], { kesinlestir: false });
    const tKay = await oturumSql(c, K4.tam, "select * from stk2_iscilik_kayitlari('tanimsiz')", [], { kesinlestir: false });
    const tKayH = await oturumSql(c, K4.tam, "select * from stk2_iscilik_kayitlari()", [], { kesinlestir: false });
    const uKay = await oturumSql(c, KUL.urt, "select * from stk2_iscilik_kayitlari()", [], { kesinlestir: false });
    const gTab = await oturumSql(c, K4.gor, "select * from stk2_iscilik_kayit", [], { kesinlestir: false });
    ok("A4-Y8 okuma: ucret.gor tanımları görür; kayıt tutarlarını ucret.gor + Üretim + Cari görüntüleme ile görür (yalnız ucret.gor → 42501, E2–E4 turu); tamamlayıcı / tanımlayıcı tanım listesini göremez (42501); tamamlayıcı kayıt listesini görür ama birim ücret / tutar / tanım BOŞ; üretim yetkilisi 42501; görücü de tabloyu doğrudan okuyamaz (42501)",
      gTan.ok && gTan.rows.some((x) => Number(x.birim_ucret) === 17.5) && kodu(tTan) === "42501" && kodu(nTan) === "42501"
      && gKay.ok && gKay.rows.some((x) => Number(x.tutar) === 35) && tKay.ok && tKay.rows.length === 0 && tKayH.ok && tKayH.rows.length >= 3
      && tKayH.rows.every((x) => x.birim_ucret === null && x.tutar === null && x.tanim_id === null) && kodu(uKay) === "42501" && kodu(gTab) === "42501" && kodu(gKayB) === "42501",
      `${kodu(gTan)} ${kodu(tTan)} ${kodu(nTan)} ${kodu(gKay)} tanımsız ${tKay.ok ? tKay.rows.length : kodu(tKay)} hepsi ${tKayH.ok ? tKayH.rows.length : ""} ${kodu(uKay)} ${kodu(gTab)}`);
    const yon = await oturumSql(c, KUL.yon, "select * from stk2_iscilik_kayitlari()", [], { kesinlestir: false });
    ok("A4-Y9 Yönetici rolü (yetki_var_mi kuralı) bütün ücret yetkilerine sahip: kayıtları tutarlarıyla okur", yon.ok && yon.rows.some((x) => Number(x.tutar) === 35), kodu(yon));
    // 1-E turu S-1E-1: geçmiş okuma işlevi — belge (işçilik kaydı okuma) + ücret görme yetkisi; tablo yine kapalı.
    const gc = (e, tur, kim) => oturumSql(c, e, "select * from stk2_ucret_gecmisi($1, $2)", [tur, kim], { kesinlestir: false });
    const hG = await gc(K4.gUc, "iscilik", kid1), hG2 = await gc(K4.gUc, "iscilik", kid2);
    const hRet = [await gc(K4.tam, "iscilik", kid1), await gc(K4.ucz, "iscilik", kid1), await gc(KUL.urt, "iscilik", kid1), await gc(KUL.tes, "iscilik", kid1),
      await gc(K4.tan, "tanim", r1ok.s.id)];
    const hYok = [await gc(K4.gor, "iscilik", "isk-yok"), await gc(K4.tam, "iscilik", "isk-yok"), await gc(K4.gor, "tanim", "uct-yok")];
    const hTan = await gc(K4.gTn, "tanim", r1ok.s.id);
    const hTab = await oturumSql(c, K4.gor, "select * from stk2_iscilik_iz", [], { kesinlestir: false });
    ok("A4-Y10 geçmiş (S-1E-1): görücü (+ üretim ve cari görüntüleme) işçilik kaydının izini okur (tamamla 6, gerekçe, kendisi yapmadı; ücretsiz doğrulama); tamamlayıcı / ücretsiz doğrulayıcı (belge okuyabilir ama görme yok), üretim, teslim, görmesiz tanımlayıcı 42501; olmayan kimlik görücüye M2421, yetkisize 42501 (var olup olmadığı sızmaz); tanım geçmişi 'tanimlandi'; iz tablosu doğrudan okunmaz",
      hG.ok && hG.rows.length === 1 && hG.rows[0].olay === "tamamla" && Number(hG.rows[0].birim_ucret) === 6 && /tamir/.test(hG.rows[0].gerekce) && hG.rows[0].yapan_ben === false
      && !("yapan" in hG.rows[0]) && hG2.ok && hG2.rows[0].olay === "ucretsiz_dogrula" && hRet.every((x) => kodu(x) === "42501")
      && kodu(hYok[0]) === "M2421" && kodu(hYok[1]) === "42501" && kodu(hYok[2]) === "M2421"
      && hTan.ok && hTan.rows.length === 1 && hTan.rows[0].olay === "tanimlandi" && hTan.rows[0].kaynak === "elle" && hTan.rows[0].yapan_ben === false && kodu(hTab) === "42501",
      `${kodu(hG)} ${hG.ok ? JSON.stringify(hG.rows[0]).slice(0, 160) : hG.ileti} | ret ${hRet.map(kodu).join(" ")} | yok ${hYok.map(kodu).join(" ")} | tanım ${kodu(hTan)} | tablo ${kodu(hTab)}`);
    // 1-E kapanış turu: geçmiş yetkisi belge türüne göre (230 §3a). Ücret görme TEK BAŞINA geçmiş açmaz; ilgili belgeyi görme hakkı da aranır,
    // belge yetkisi de ücret görmenin yerine geçmez. Ürüne özel + kişiye özel tanım ve geçersiz kılınmış (geçmiş) tanım Yönetici ile kurulur.
    const tnY = async (ek) => { const x = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT(ek)); if (!x.ok) throw new Error(`tanım: ${x.kod} ${x.ileti}`); return x.s.id; };
    const tUrn = await tnY({ kapsam: "urun", urun_id: UE, proses_id: "prs-a3-kesim", birim_ucret: 21 });
    const tKis = await tnY({ proses_id: "prs-a3-kesim", cari_id: PER.u2, birim_ucret: 13 });
    const tEsk = r1z.s.id;   // genel kişisiz 'ücretsiz' dikim tanımı (Y1); Y'nin kalanında kullanılmaz → geçersiz kılınıp geçmiş olur
    const kldY = await fn(c, KUL.yon, "stk2_ucret_tanim_kaldir", { istek: ist("kld"), tanim_id: tEsk, gerekce: "dikim ücretsiz tanımı kalktı" });
    const kldU = await fn(c, KUL.yon, "stk2_ucret_tanim_kaldir", { istek: ist("kld"), tanim_id: tUrn, gerekce: "ürüne özel kalktı" });
    if (!kldY.ok || !kldU.ok) throw new Error(`kaldır: ${kodu(kldY)} ${kodu(kldU)}`);
    const M = {   // [kullanıcı, tür, kimlik] → beklenen
      gor_genel: [K4.gor, "tanim", r1ok.s.id, "42501"], gTn_genel: [K4.gTn, "tanim", r1ok.s.id, "ok"],
      gTn_urun: [K4.gTn, "tanim", tUrn, "42501"], gTs_urun: [K4.gTs, "tanim", tUrn, "ok"],
      gTs_kisi: [K4.gTs, "tanim", tKis, "42501"], gTsc_kisi: [K4.gTsc, "tanim", tKis, "ok"], gTsc_urun: [K4.gTsc, "tanim", tUrn, "ok"],
      gUc_tanim: [K4.gUc, "tanim", r1ok.s.id, "42501"],
      gor_isc: [K4.gor, "iscilik", kid1, "42501"], gTsc_isc: [K4.gTsc, "iscilik", kid1, "42501"], gU_isc: [K4.gU, "iscilik", kid1, "42501"], gUc_isc: [K4.gUc, "iscilik", kid1, "ok"],
      blg_tanim: [K4.belge, "tanim", r1ok.s.id, "42501"], blg_isc: [K4.belge, "iscilik", kid1, "42501"], yon_urun: [KUL.yon, "tanim", tUrn, "ok"],
    };
    const mS = {};
    for (const [ad, [e, tur, kim, bek]] of Object.entries(M)) { const x = await gc(e, tur, kim); mS[ad] = { bek, cik: x.ok ? "ok" : kodu(x), ileti: x.ileti }; }
    const mYanlis = Object.entries(mS).filter(([, v]) => v.bek !== v.cik);
    const ileti42 = mS.gTs_kisi.ileti || "";
    ok("A4-Y11 geçmiş belge türü tablosu: ücret görme tek başına ne tanım ne işçilik geçmişi açar; tanım → Tanımlar görüntüleme (+ ürüne özel Stok, + kişiye özel Cari); işçilik → Üretim + Cari görüntüleme; bütün belgeleri görüp ücret görmeyen 42501; Yönetici hepsi; ret iletisi eksik belge yetkisini adlandırır, ücret taşımaz",
      mYanlis.length === 0 && /cari görüntüleme/.test(ileti42) && !/13/.test(ileti42),
      mYanlis.length ? mYanlis.map(([a, v]) => `${a}: beklenen ${v.bek} çıkan ${v.cik}`).join(" · ") : `${Object.keys(M).length} hücre doğru · ${kisa(ileti42, 120)}`);
    // Aynı kural tanım listesinin geçmiş yolunda (stk2_ucret_tanimlari(true)): geçersiz kılınmış satır ilgili belge yetkisi olmadan dönmez.
    const lst = async (e) => { const x = await oturumSql(c, e, "select id, gecerli from stk2_ucret_tanimlari(true)", [], { kesinlestir: false }); return x.ok ? x.rows : kodu(x); };
    const [lG, lTn, lTs, lYon] = [await lst(K4.gor), await lst(K4.gTn), await lst(K4.gTs), await lst(KUL.yon)];
    const has = (l, id) => Array.isArray(l) && l.some((x) => x.id === id);
    ok("A4-Y12 tanım listesinin geçmiş satırları aynı kuralla: yalnız görücü geçerli tanımları görür ama geçersiz kılınmış genel (dikim) ve ürüne özel tanımı GÖRMEZ; Tanımlar görüntüleyen genel geçmişi görür, ürüne özeli görmez; + Stok ikisini de; Yönetici hepsini",
      Array.isArray(lG) && has(lG, r1ok.s.id) && !has(lG, tEsk) && !has(lG, tUrn) && has(lTn, tEsk) && !has(lTn, tUrn) && has(lTs, tEsk) && has(lTs, tUrn)
      && has(lYon, tEsk) && has(lYon, tUrn),
      `görücü ${Array.isArray(lG) ? lG.length : lG} · tanimlar ${Array.isArray(lTn) ? lTn.length : lTn} · +stok ${Array.isArray(lTs) ? lTs.length : lTs} · yön ${Array.isArray(lYon) ? lYon.length : lYon}`);
    // E2–E4 turu: adlar listenin kendi yetkisiyle (S-1E-4; ekran ürün / Tanımlar / cari tablosu indirmez). Ad yalnız gösterim.
    // Ad her biri ilgili modülün görüntülemesiyle dolar (proses → Tanımlar, ürün → Stok, kişi → Cari): gTsc üçünü de görür, yalnız görücü hiçbirini.
    const adT = await oturumSql(c, K4.gTsc, "select id, proses_ad, urun_ad, cari_ad from stk2_ucret_tanimlari()", [], { kesinlestir: false });
    const adG = await oturumSql(c, K4.gor, "select id, proses_ad, urun_ad, cari_ad from stk2_ucret_tanimlari()", [], { kesinlestir: false });
    const adK = await oturumSql(c, K4.tam, "select proses_ad, personel_ad, siparis_no, urun_ad, birim_ucret, tutar from stk2_iscilik_kayitlari()", [], { kesinlestir: false });
    const tKisAd = adT.ok && adT.rows.find((x) => x.id === tKis);
    ok("A4-Y13 adlar listelerden: Tanımlar + Stok + Cari görüntüleyen görücü tanım listesinde proses adını ve kişiye özel tanımda kişi adını görür; yalnız görücüde adlar BOŞ (kimlikler durur); tamamlayıcının işçilik listesinde proses / usta / ürün adı dolu, ücret ve tutar yine BOŞ",
      adT.ok && adT.rows.every((x) => x.proses_ad) && tKisAd && tKisAd.cari_ad && adG.ok && adG.rows.length > 0
      && adG.rows.every((x) => x.proses_ad === null && x.urun_ad === null && x.cari_ad === null) && adK.ok && adK.rows.length > 0
      && adK.rows.every((x) => x.proses_ad && x.personel_ad && x.urun_ad && x.birim_ucret === null && x.tutar === null),
      `${kodu(adT)} ${tKisAd ? tKisAd.cari_ad ? "kişi adı var" : "kişi adı YOK" : "tKis yok"} · görücü ${kodu(adG)} ${adG.ok ? adG.rows.filter((x) => x.proses_ad || x.cari_ad || x.urun_ad).length + " adlı" : ""} · ${kodu(adK)} ${adK.ok ? adK.rows.length : ""}`);
    // E2–E4 turu: kaldırma yetkisi tanımın türüne göre (230 §3: ücretli → tanimla + gor; ücretsiz → ucretsiz_dogrula + gor). Önceki gövde
    // ücretsizde de tanimla istiyordu (dar). Ücretsiz ürüne özel kesim tanımı Yönetici ile kurulur.
    const tUz = await tnY({ kapsam: "urun", urun_id: UE, proses_id: "prs-a3-kesim", durum: "ucretsiz", birim_ucret: null, gerekce: "kesim bu üründe ücretsiz" });
    const kd = (e, id) => fn(c, e, "stk2_ucret_tanim_kaldir", { istek: ist("kld"), tanim_id: id, gerekce: "sınama: kaldırma yetkisi" });
    const k1 = await kd(K4.uczg, tKis), k2 = await kd(K4.tang, tUz), k3 = await kd(K4.ucz, tUz), k4 = await kd(K4.uczg, tUz), k5 = await kd(K4.tang, tKis);
    const gecerli = async (id) => (await deger(c, "select (gecersiz_zamani is null) from stk2_ucret_tanim where id = $1", [id]));
    ok("A4-Y14 kaldırma yetkisi türe göre: ücretsiz doğrulayıcı (+gor) ücretliyi kaldıramaz 42501; tanımlayıcı (+gor) ücretsizi kaldıramaz 42501; görmesiz ücretsiz doğrulayıcı 42501; ücretsiz doğrulayıcı (+gor) ücretsizi kaldırır; tanımlayıcı (+gor) ücretliyi kaldırır",
      kodu(k1) === "42501" && kodu(k2) === "42501" && kodu(k3) === "42501" && k4.ok && k5.ok && (await gecerli(tUz)) === false && (await gecerli(tKis)) === false,
      [k1, k2, k3, k4, k5].map((x) => (x.ok ? "ok" : kodu(x))).join(" "));
    // Kaldırma gerekçeli pasifleştirmedir: satır silinmez, gerekçe ve zaman yazılır; gerekçesiz kaldırma M2424.
    const tUz2 = await tnY({ kapsam: "urun", urun_id: UE, proses_id: "prs-a3-kesim", durum: "ucretsiz", birim_ucret: null, gerekce: "yeniden ücretsiz" });
    const k6 = await fn(c, K4.uczg, "stk2_ucret_tanim_kaldir", { istek: ist("kld"), tanim_id: tUz2, gerekce: "  " });
    const pas = (await c.query("select gecersiz_zamani is not null p, gecersiz_gerekce g from stk2_ucret_tanim where id = $1", [tUz])).rows[0];
    ok("A4-Y14b kaldırma = gerekçeli pasifleştirme: kaldırılan tanım satırı DURUR (silinmez), geçersiz zamanı + gerekçe yazılı; boş gerekçe M2424, tanım geçerli kalır",
      pas && pas.p === true && /kaldırma yetkisi/.test(pas.g) && kodu(k6) === "M2424" && (await gecerli(tUz2)) === true, `${JSON.stringify(pas)} · ${kodu(k6)}`);
    // E2–E4 turu: değiştirmek eskisini kaldırmaktır — eski tanımın türünün yetkisi de gerekir (kaldırma kuralı değiştirerek dolanılamaz).
    const tUcr = await tnY({ proses_id: "prs-a3-kesim", cari_id: PER.u2, birim_ucret: 14 });
    const d1 = await fn(c, K4.tang, "stk2_ucret_tanimla", UT({ kapsam: "urun", urun_id: UE, proses_id: "prs-a3-kesim", birim_ucret: 5, onceki_id: tUz2, gerekce: "ücretsizi ücretliyle değiştir" }));
    const d2 = await fn(c, K4.uczg, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-kesim", cari_id: PER.u2, durum: "ucretsiz", birim_ucret: null, onceki_id: tUcr, gerekce: "ücretliyi ücretsizle değiştir" }));
    const ara = [await gecerli(tUz2), await gecerli(tUcr)];
    const d3 = await fn(c, K4.uczg, "stk2_ucret_tanimla", UT({ kapsam: "urun", urun_id: UE, proses_id: "prs-a3-kesim", durum: "ucretsiz", birim_ucret: null, onceki_id: tUz2, gerekce: "ücretsiz kalır, gerekçe yenilendi" }));
    ok("A4-Y16 değiştirme = eskisini kaldırma: tanımlayıcı (+gor) ücretsiz tanımı ücretliyle değiştiremez 42501; ücretsiz doğrulayıcı (+gor) ücretli tanımı ücretsizle değiştiremez 42501 (ikisi de geçerli kalır); ücretsiz doğrulayıcı ücretsizi ücretsizle değiştirir",
      kodu(d1) === "42501" && kodu(d2) === "42501" && ara[0] === true && ara[1] === true && d3.ok && (await gecerli(tUz2)) === false,
      `${kodu(d1)} ${kodu(d2)} ${d3.ok ? "ok" : kodu(d3)}`);
    // E2–E4 turu: işçilik listesi ve kayda dokunan yazma — ücret yetkisi + Üretim + Cari görüntüleme birlikte; eksikse HİÇ satır yok.
    const L = async (e) => { const x = await oturumSql(c, e, "select * from stk2_iscilik_kayitlari()", [], { kesinlestir: false }); return x.ok ? x.rows : kodu(x); };
    const [l1, l2, l3, l4, l5, l6] = [await L(K4.gor), await L(K4.gU), await L(K4.belge), await L(K4.tamy), await L(K4.gUc), await L(K4.tam)];
    const iz0 = await deger(c, "select count(*)::int from stk2_iscilik_iz");
    const yz = await fn(c, K4.tamy, "stk2_iscilik_tamamla", { istek: ist("tmy"), kayit_id: kid1, birim_ucret: 5, gerekce: "belge yetkisiz deneme" });
    const yz2 = await fn(c, K4.tamy, "stk2_iscilik_tamamla", { istek: ist("tmy"), kayit_id: "isk-yok", birim_ucret: 5, gerekce: "olmayan kayıt" });
    ok("A4-Y15 işçilik listesi belge kuralı: yalnız ücret görme 42501; ücret görme + Üretim 42501; bütün belgeler ama ücret yok 42501; tamamlama (belgesiz) 42501; ücret görme + Üretim + Cari → satırlar tutarlı; tamamlama + Üretim + Cari → satırlar, tutar / tanım / adaylar BOŞ; belgesiz tamamlayıcının yazması 42501 (olmayan kimlikte de 42501 — varlık sızmaz), iz değişmedi",
      [l1, l2, l3, l4].every((x) => x === "42501") && Array.isArray(l5) && l5.some((x) => x.tutar !== null) && Array.isArray(l6) && l6.length > 0
      && l6.every((x) => x.tutar === null && x.birim_ucret === null && x.tanim_id === null && x.cakisma_adaylar === null)
      && kodu(yz) === "42501" && kodu(yz2) === "42501" && (await deger(c, "select count(*)::int from stk2_iscilik_iz")) === iz0,
      `${[l1, l2, l3, l4].join(" ")} · gUc ${Array.isArray(l5) ? l5.length : l5} · tam ${Array.isArray(l6) ? l6.length : l6} · yazma ${kodu(yz)} ${kodu(yz2)}`);
  } finally { await c.end(); }
}

// ════════════════ O — 229 §5 ölçütlerinin kalanları (A4-T1, T3, T4b, T4c, T5, T6, O3, MB-2, MB-9) ════════════════
async function grupO() {
  yaz("\n── O — 229 §5 ölçüt kalanları: teslimde cari yok, ad değişince aynı ücret, geçersiz / kaldırılmış tanım, D0 eski yol aynı, politika / görünüm taraması");
  // A4-T6: D0'da (model 1 dönemi) sürüm 1 üretimin 485 teslim yükü M4 öncesi ve sonrası AYNI sonucu verir; bölüm tahakkuku da yazılır.
  const d0 = async (m4) => {
    const db = A3.yeniDb(m4 ? "od0m4" : "od0", A3.KURULU);
    if (m4) psql(db, ["-f", M4]);
    const c = await baglan(db);
    try {
      await c.query(`insert into cariler (id, unvan, tip) values ('${PER.fasonP}', 'Sınama fason', 'Personel') on conflict (id) do nothing`);
      await c.query(`insert into uretim (id, siparis_no, urun_id, asama) values ('ur-o1', 'SNM-O1', '${UE}', 'Kesimde')`);
      const once = await sayim(c);
      const r = await dene(c, "select fis_kes($1::jsonb) r", [JSON.stringify(urtYuku("ur-o1", "SNM-O1", PER.fasonP))]);
      const sonra = await sayim(c);
      const tah = await dene(c, `update uretim set ek = coalesce(ek, '{}'::jsonb) || '{"bolumTahakkuklari":[{"atamaId":"a","adet":1,"tutar":15}]}'::jsonb where id = 'ur-o1'`);
      const isc = await deger(c, "select count(*)::int from car_hareket where uretim_id = 'ur-o1' and ek ->> 'islemTipi' = 'İşçilik'");
      return { kod: kodu(r), car: sonra.car - once.car, fis: sonra.fis - once.fis, tah: kodu(tah), isc, donem: await deger(c, "select acik_donem from stk2_ayar") };
    } finally { await c.end(); }
  };
  const [o0, o1] = [await d0(false), await d0(true)];
  ok("A4-T6 model 1 üretimin teslimi (D0, 485 ÜRT yükü) M4 öncesi / sonrası aynı: fiş kabul, aynı cari / fiş satır farkı, İşçilik satırı yazılır; bölüm tahakkuku yazılır",
    o0.donem === "D0" && JSON.stringify(o0) === JSON.stringify(o1) && o1.kod === "KABUL" && o1.isc === 1 && o1.tah === "KABUL", `${JSON.stringify(o0)} ↔ ${JSON.stringify(o1)}`);

  const { c } = await kopya4("o");
  try {
    // A4-O3 / A4-O1: politika yok, RLS açık, authenticated'a tablo / görünüm hakkı yok.
    const pol = (await c.query(`select (select count(*) from pg_policies where tablename ~ '^stk2_(ucret|iscilik)')::int pol,
      (select count(*) from pg_class where relname in ('stk2_ucret_tanim','stk2_ucret_istek','stk2_iscilik_kayit','stk2_iscilik_iz') and not relrowsecurity)::int rlsiz,
      (select count(*) from pg_class k, unnest(array['select','insert','update','delete']) h where k.relname in ('stk2_ucret_tanim','stk2_ucret_istek','stk2_iscilik_kayit','stk2_iscilik_iz','stk2_a4_acik_eski_uretim_v')
        and has_table_privilege('authenticated', k.oid, h))::int hak`)).rows[0];
    ok("A4-O3 yeni mali tablolarda politika 0 (using(true) yok), RLS açık, authenticated'a tablo / görünüm hakkı 0", pol.pol === 0 && pol.rlsiz === 0 && pol.hak === 0, JSON.stringify(pol));
    const b = await F_.bas(c, BAS("ur-1"));
    if (!b.ok) throw new Error("ur-1 başlatılamadı: " + b.ileti);
    const [A1] = await adimlar(c, "ur-1");
    const ver = async (adim, kisi, n) => { const r = await F_.ver(c, VER(adim, kisi, n)); if (!r.ok) throw new Error(`İşi Ver: ${r.kod} ${r.ileti}`); return atm(c, r); };
    const tn = async (ek) => fn(c, KUL.yon, "stk2_ucret_tanimla", UT(ek));
    // A4-T4b: geçersiz tanım biçimleri reddedilir — sıfır, boş, ücretsizde ücret.
    const v0 = await tn({ proses_id: "prs-a3-kesim", birim_ucret: 0 });
    const vb = await tn({ proses_id: "prs-a3-kesim" });
    const vz = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-kesim", durum: "ucretsiz", birim_ucret: 5, gerekce: "x" }));
    const vzg = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-kesim", durum: "ucretsiz" }));
    ok("A4-T4b tanımda ücret 0 / boş (ücretli) M2420; ücretsizde ücret M2420; gerekçesiz ücretsiz M2424 — 0 tutarlı 'ücretli' tanım doğamaz",
      kodu(v0) === "M2420" && kodu(vb) === "M2420" && kodu(vz) === "M2420" && kodu(vzg) === "M2424", [v0, vb, vz, vzg].map(kodu).join(" "));
    // A4-T1: teslim cariye yazmaz (car_hareket satırı ve cari tablosu aynı).
    const cari = async () => (await c.query("select (select count(*) from car_hareket)::int n, (select md5(coalesce(string_agg(x::text, ',' order by x.id), '')) from car_hareket x) h, (select md5(coalesce(string_agg(x::text, ',' order by x.id), '')) from cariler x) ca")).rows[0];
    const k0 = await tn({ proses_id: "prs-a3-kesim", birim_ucret: 9 });
    const at = await ver(A1, PER.fasonP, 6); await malzemeVer(c, at, 6);
    const c0 = await cari();
    const t1 = await F_.tes(c, TES(at, 2));
    const c1 = await cari();
    ok("A4-T1 ücretli teslim (fason, sabit 9 × 2) cariye YAZMAZ: car_hareket sayısı / içeriği ve cariler tablosu aynı", t1.ok && JSON.stringify(c0) === JSON.stringify(c1)
      && (await kayit(c, t1.s.islem_id)).t === "18", `${kodu(t1)} ${JSON.stringify(c0)} → ${JSON.stringify(c1)}`);
    // A4-T5: teslim yükünde ücret alanı.
    const isl0 = await deger(c, "select count(*)::int from stk2_uretim_islem");
    const t5 = await F_.tes(c, TES(at, 1, null, { birim_ucret: 99, tutar: 99 }));
    const isl1 = await deger(c, "select count(*)::int from stk2_uretim_islem");
    ok("A4-T5 teslim yükünde ücret / tutar alanı (tanınmayan alan) reddedilir; işlem yazılmaz", !t5.ok && isl0 === isl1, `${kodu(t5)} ${kisa(t5.ileti, 140)} işlem ${isl0}→${isl1}`);
    // A4-T3: proses adı Tanımlar'da değişince sonraki teslim aynı tanımı bulur (kimlikle bağ).
    await c.query(`update tanimlar set veri = jsonb_set(veri, '{prosesler}', (select jsonb_agg(case when e ->> 'id' = 'prs-a3-kesim' then e || '{"ad":"Sınama kesim (yeni ad)"}' else e end)
      from jsonb_array_elements(veri -> 'prosesler') e)) where id = 'tekil'`);
    const t3 = await F_.tes(c, TES(at, 1));
    const k3 = t3.ok ? await kayit(c, t3.s.islem_id) : null;
    ok("A4-T3 proses adı Tanımlar'da değişti: sonraki teslim aynı tanımı (kimlikle) bulur, ücret 9", k3 && k3.tanim_id === k0.s.id && k3.b === "9", `${kodu(t3)} ${JSON.stringify(k3)}`);
    // A4-T4b (kaldırılmış tanım) + A4-T4c (sonradan eklenen tanım eski tanımsızı değiştirmez; tamamlama yinelenen isteği).
    const kl = await fn(c, KUL.yon, "stk2_ucret_tanim_kaldir", { istek: ist("kld"), tanim_id: k0.s.id, gerekce: "sınama: ücret kaldırıldı" });
    const t4 = await F_.tes(c, TES(at, 1));
    const k4 = await kayit(c, t4.s.islem_id);
    const yeniT = await tn({ proses_id: "prs-a3-kesim", birim_ucret: 8 });
    const k4b = await kayit(c, t4.s.islem_id);
    const kid = await deger(c, "select id from stk2_iscilik_kayit where islem_id = $1", [t4.s.islem_id]);
    const TY = { istek: ist("tmm"), kayit_id: kid, birim_ucret: 8, gerekce: "sonradan tanımlanan ücret" };
    const m1 = await fn(c, KUL.yon, "stk2_iscilik_tamamla", TY);
    const m2 = await fn(c, KUL.yon, "stk2_iscilik_tamamla", TY);
    const izn = await deger(c, "select count(*)::int from stk2_iscilik_iz where kayit_id = $1 and olay = 'tamamla'", [kid]);
    ok("A4-T4b/T4c tanımı kaldırılmış adımda teslim 'tanimsiz'; sonradan tanım eklenince eski kayıt KENDİLİĞİNDEN değişmez; tamamlama aynı istekle tekrar → aynı sonuç, tek iz satırı",
      kl.ok && k4.durum === "tanimsiz" && yeniT.ok && k4b.durum === "tanimsiz" && m1.ok && m2.ok && JSON.stringify(m1.s) === JSON.stringify(m2.s) && izn === 1,
      `${k4.durum} ${k4b.durum} ${kodu(m1)} ${kodu(m2)} iz ${izn}`);
    // MB-2: geçerli her model 2 teslim satırının (adet > 0) tam bir işçilik kaydı var; geri alınmışınki iptal.
    const g = await F_.geri(c, GERI(t3.s.islem_id));
    const mb2 = (await c.query(`select count(*) filter (where k.id is null)::int eksik, count(*) filter (where k.iptal is distinct from i.iptal)::int uyumsuz, count(*)::int n
      from stk2_uretim_islem i left join stk2_iscilik_kayit k on k.islem_id = i.id where i.tur = 'teslim_al' and i.adet > 0`)).rows[0];
    ok("A4-MB2 her model 2 teslim satırının (adet > 0; bu kopyada 3, biri geri alınmış) bir işçilik kaydı var, iptal durumu teslimle aynı", g.ok && mb2.n === 3 && mb2.eksik === 0 && mb2.uyumsuz === 0, JSON.stringify(mb2));
    // MB-9: model 2 görünümlerinde ücret / tutar / fiyat sütunu yok.
    const mb9 = (await c.query(`select table_name || '.' || column_name s from information_schema.columns c join information_schema.views v using (table_schema, table_name)
      where c.table_schema = 'public' and c.table_name like 'stk2%' and c.column_name ~* 'ucret|tutar|fiyat|maliyet'`)).rows.map((x) => x.s);
    ok("A4-MB9 model 2 görünümlerinin sütun listesinde ücret / tutar / fiyat / maliyet sütunu yok", mb9.length === 0, mb9.join(" "));
  } finally { await c.end(); }
}

// ════════════════ B — D1'de eski (sürüm 1) mali kayıtların iptali topluca kilitli DEĞİL; yeni kayıt / tutar değişikliği kilitli ════════════════
// Kullanıcı (4. tur): "Eski mali kayıtların D1'de iptalini topluca kilitleme. Yeni kayıt ve tutar değiştirme engelini koru; geçmiş kayıtların
// iptal/düzeltme yolunu 4. dilimde açıkça çöz." Fikstür GERÇEK yoldan: D0'da 485 ÜRT yükleri (ürünsüz işçilik + mal taşıyan) fis_kes ile
// yazılır, bölüm tahakkuku eski istemci gibi uretim.ek'e yazılır, üretim D0'da kapatılır (G-A4-2), sonra D1 açılır.
async function grupB() {
  yaz("\n── B — D1: eski kaydın iptali (fis_iptal) açık; yeni satır, tutar / bağ değişikliği, iptali geri çevirme kapalı; tahakkukta yalnız çıkarma; S-3 aynen");
  const db = A3.yeniDb("b", A3.KURULU);
  psql(db, ["-f", M4]);
  const c = await baglan(db);
  try {
    await c.query(`insert into cariler (id, unvan, tip) values ('${PER.fasonP}', 'Sınama fason', 'Personel') on conflict (id) do nothing`);
    await c.query(`insert into uretim (id, siparis_no, urun_id, asama) values ('ur-b1', 'SNM-B1', '${UE}', 'Kesimde')`);
    await c.query(`update tanimlar set veri = jsonb_set(coalesce(veri, '{}'::jsonb), '{kullanicilar}', coalesce(veri -> 'kullanicilar', '[]'::jsonb)
      || '[{"id":"m3-y","kullaniciAdi":"m3yonetici","eposta":"${KUL.yon}","rol":"Yönetici"}]'::jsonb) where id = 'tekil'`);
    const r1 = await dene(c, "select fis_kes($1::jsonb) r", [JSON.stringify(urtYuku("ur-b1", "SNM-B1", PER.fasonP, { urunsuz: true }))]);
    // Mal taşıyan geçmiş satır: aynı üretime ikinci ÜRT yükü KR032 ile durur (485 kuralı); mal taşıyan para satırı (ürün adı + miktar) D0'da yazılır.
    const r2 = await dene(c, "select fis_kes($1::jsonb) r", [JSON.stringify(paraYuku(PER.fasonP, { islemTipi: "İşçilik", uretimId: "ur-b1", urunAd: "ekr", miktar: 4 }))]);
    await c.query(`update uretim set ek = coalesce(ek, '{}'::jsonb) || '{"bolumTahakkuklari":[{"atamaId":"b1","adet":4,"tutar":60},{"atamaId":"b2","adet":2,"tutar":30}],"prosesUcretleri":{"Sınama kesim":15,"Sınama dikim":10}}'::jsonb where id = 'ur-b1'`);
    await c.query("update uretim set asama = 'Tamamlandı', stoga_eklendi_mi = true where id = 'ur-b1'");
    await c.query("update uretim_atamalari set tamamlandi_mi = true where uretim_id = 'ur-b1'");
    const d1 = await dene(c, "select stk2_donem_ac('D1')");
    const satir = (await c.query(`select id, fis_id, (urun_ad is not null or ek ->> 'miktar' is not null) mal from car_hareket where uretim_id = 'ur-b1' order by mal, id`)).rows;
    const isc = satir.find((x) => !x.mal), mal = satir.find((x) => x.mal);
    ok("A4-B0 fikstür: D0'da ürünsüz işçilik ÜRT fişi + mal taşıyan işçilik fişi yazıldı, tahakkuk yazıldı, üretim D0'da kapatıldı, D1 açıldı",
      r1.ok && r2.ok && d1.ok && isc && mal && isc.fis_id && mal.fis_id, `${kodu(r1)} ${kodu(r2)} ${kodu(d1)} ${JSON.stringify(satir)}`);
    // B1: eski istemcinin fiş iptali (Yönetici oturumu, fis_iptal) — ürünsüz işçilik fişi.
    const ip = await oturumSql(c, KUL.yon, "select fis_iptal($1::jsonb) r", [JSON.stringify({ no: isc.fis_id, sebep: "A4 sınaması: geçmiş işçilik iptali" })]);
    const sonra = await tek(c, "select iptal, iptal_eden is not null eden, trim_scale(tutar)::text t from car_hareket where id = $1", [isc.id]);
    ok("A4-B1 D1'de eski üretimin geçmiş işçilik fişi eski iptal yoluyla (fis_iptal, Yönetici) İPTAL EDİLEBİLİR — satır silinmez, tutarı değişmez, iptal işaretlenir",
      ip.ok && sonra.iptal === true && sonra.eden === true && sonra.t === "60", `${kodu(ip)} ${kisa(ip.ileti, 160)} ${JSON.stringify(sonra)}`);
    // B2–B4: tutar / bağ değişikliği, iptali geri çevirme (sahibi, oturumsuz — kural her rol için).
    const b2 = await dene(c, "update car_hareket set tutar = tutar + 1 where id = $1", [isc.id]);
    const b2c = await dene(c, "update car_hareket set cari_id = cari_id, ek = ek || '{\"birimFiyat\": 16}'::jsonb where id = $1", [isc.id]);
    const b3 = await dene(c, "update car_hareket set uretim_id = null where id = $1", [isc.id]);
    const b4 = await dene(c, "update car_hareket set iptal = false, iptal_zamani = null, iptal_eden = null where id = $1", [isc.id]);
    ok("A4-B2 D1'de eski işçilik satırında tutar değişikliği, ek (birim fiyat) değişikliği, üretim bağını düşürme, iptali geri çevirme → M2402 (açık ileti: yalnız iptal; düzeltme 4. dilim)",
      [b2, b2c, b3, b4].every((x) => kodu(x) === "M2402") && /yalnız iptal edilebilir/.test(b2.ileti), [b2, b2c, b3, b4].map(kodu).join(" ") + " " + kisa(b2.ileti, 140));
    const b5 = await fisKes(c, KUL.yon, paraYuku(PER.fasonP, { islemTipi: "İşçilik", uretimId: "ur-b1" }));
    const b5b = await fisKes(c, KUL.yon, urtYuku("ur-b1", "SNM-B1", PER.fasonP, { urunsuz: true }));
    ok("A4-B3 D1'de eski üretime YENİ işçilik (elle İşçilik fişi ve ürünsüz ÜRT yükü) → M2402 — yeni kayıt engeli korunur", kodu(b5) === "M2402" && kodu(b5b) === "M2402",
      `${kodu(b5)} ${kodu(b5b)}`);
    // B4: mal taşıyan eski satır — S-3 GEVŞEMEDİ: iptal de M2080 (S-3'ün kendi iletisi); dilim 4'ün açık işi.
    const ipm = await oturumSql(c, KUL.yon, "select fis_iptal($1::jsonb) r", [JSON.stringify({ no: mal.fis_id, sebep: "A4 sınaması: mal taşıyan" })]);
    const malSon = await deger(c, "select iptal from car_hareket where id = $1", [mal.id]);
    ok("A4-B4 mal taşıyan eski satırın iptali D1'de S-3 ile M2080 (S-3 gevşetilmedi; bu tetikleyici istisna eklemedi) — dilim 4'te açık yol gerekir",
      kodu(ipm) === "M2080" && malSon === false, `${kodu(ipm)} ${kisa(ipm.ileti, 160)}`);
    // B5: geçmiş (fişsiz) işçilik satırının kaldırılması bu tetikleyicide engellenmez.
    await c.query("set session_replication_role = replica");
    await c.query(`insert into car_hareket (id, cari_id, tutar, uretim_id, ek) values ('hrk-b-eski', '${PER.fasonP}', 45, 'ur-b1', '{"islemTipi":"İşçilik"}')`);
    await c.query("set session_replication_role = origin");
    const b6 = await dene(c, "delete from car_hareket where id = 'hrk-b-eski'");
    // A4 silmeyi engellemez; ama mevcut fiş kuralı (fis_satir_koru, KR009 "Hareket silinmez — fişi iptal edin") silmeyi zaten kapatır ve
    // iptal yoluna yönlendirir — bu kural A4'ten önce vardır, gevşetilmedi. Ret A4 kodlarından (M2401 / M2402) değil.
    ok("A4-B5 geçmiş işçilik satırının silinmesi: A4 kodu YOK; mevcut KR009 kuralı silmeyi kapatır ve fiş iptaline yönlendirir (kural aynen, gevşetilmedi)",
      kodu(b6) === "KR009" && /fişi iptal edin/.test(b6.ileti), `${kodu(b6)} ${kisa(b6.ileti, 140)}`);
    // B6: üretim satırının mali alanları — yalnız çıkarma.
    const ek = (j) => oturumSql(c, KUL.yon, `update uretim set ek = ${j} where id = 'ur-b1' returning id`);
    const c1 = await ek(`jsonb_set(ek, '{bolumTahakkuklari}', '[{"atamaId":"b1","adet":4,"tutar":60}]')`);
    const c2 = await ek(`jsonb_set(ek, '{bolumTahakkuklari}', '[{"atamaId":"b1","adet":4,"tutar":61}]')`);
    const c3 = await ek(`jsonb_set(ek, '{bolumTahakkuklari}', '[{"atamaId":"b1","adet":4,"tutar":60},{"atamaId":"b3","adet":1,"tutar":15}]')`);
    const c4 = await ek(`jsonb_set(ek, '{bolumTahakkuklari}', '[{"atamaId":"b1","adet":4}]')`);
    const c5 = await ek(`jsonb_set(ek, '{prosesUcretleri}', '{"Sınama kesim":15}')`);
    const c6 = await ek(`jsonb_set(ek, '{prosesUcretleri}', '{"Sınama kesim":16}')`);
    const c7 = await ek(`ek - 'prosesUcretleri'`);
    const c8 = await ek(`jsonb_set(ek, '{bolumTahakkuklari}', '[{"atamaId":"b1","adet":4,"tutar":60},{"atamaId":"b1","adet":4,"tutar":60}]')`);
    const kalan = await deger(c, "select ek -> 'bolumTahakkuklari' from uretim where id = 'ur-b1'");
    ok("A4-B6 D1'de eski üretimin tahakkuk / ücret kopyasında yalnız ÇIKARMA: öğe çıkarma ✓, anahtarı tamamen kaldırma ✓; öğe değeri değişikliği, öğe ekleme, öğe içinden alan düşürme, ücret değişikliği, aynı öğeyi çoğaltma M2403",
      c1.ok && kodu(c2) === "M2403" && kodu(c3) === "M2403" && kodu(c4) === "M2403" && c5.ok && kodu(c6) === "M2403" && c7.ok && kodu(c8) === "M2403"
      && Array.isArray(kalan) && kalan.length === 1 && kalan[0].atamaId === "b1" && kalan[0].tutar === 60 && kalan[0].adet === 4, [c1, c2, c3, c4, c5, c6, c7, c8].map(kodu).join(" ") + " " + JSON.stringify(kalan));
  } finally { await c.end(); }
}

// ════════════════ A — ara proses uçtan uca: kişiye bağlı ücret, teslimde sabitleme, tanım değişince eski teslim korunur, geri alma ════════════════
async function grupA() {
  yaz("\n── A — ara proses (reçetede kimlikle bağlı, malzemesiz) uçtan uca: İşi Ver → Teslim Al → sabit ücret (kişiye özel / genel) → tanım değişikliği → geri alma");
  const { c } = await kopya4("a");
  try {
    const ARA = "ara-a4-1";
    await c.query(`update tanimlar set veri = jsonb_set(veri, '{araProsesler}', '[{"id":"${ARA}","ad":"Sınama baskı","cariId":"${PER.fasonT}"}]') where id = 'tekil'`);
    // Reçete: A3 fikstürünün kesim + dikim reçetesi; kesimin ARDINDAN ara proses (kimlikle bağ + açık "malzeme gerektirmez").
    const RY = require("./recete-yardim");
    const yap = await RY.receteYap(c, { urun: UE, adet: 20, adimlar: RY.BAS_ON, ihtiyaclar: RY.IH_ON });
    yap.ek = { ...yap.ek, araProsesEklentileri: { "Sınama kesim": [ARA] }, araProsesAsilKimlik: { "Sınama kesim": "prs-a3-kesim" }, araProsesMalzemesiz: [ARA] };
    await c.query(`update urunler set recete = $2::jsonb, ek = coalesce(ek, '{}'::jsonb) - 'receteEkProsesler' - 'receteEkProsesKimlik' - 'araProsesEklentileri'
      - 'araProsesAsilKimlik' - 'araProsesMalzemesiz' || $3::jsonb where id = $1`, [UE, JSON.stringify(yap.recete), JSON.stringify(yap.ek)]);
    const dg = await RY.dogrula(c, UE);
    const h = await deger(c, "select stk2_recete_ihtiyac('ur-2')");
    const b = await cagir(c, "stk2_uretim_baslat", { istek: ist("bas"), uretim_id: "ur-2", hesap_iz: h.hesap_iz });
    const ad = (await c.query("select id, sira, proses_id, ara_proses_id from stk2_uretim_adim where uretim_id = 'ur-2' order by sira")).rows;
    ok("A4-A0 reçetede kesime kimlikle bağlı ara proses: doğrulandı, üretim başladı, adımlar kesim → ara (ara_proses_id dolu) → dikim",
      dg.ok && b.ok && ad.length === 3 && ad[1].ara_proses_id === ARA && ad[1].proses_id === ARA && ad[0].proses_id === "prs-a3-kesim",
      `${kodu(dg)} ${kodu(b)} ${kisa(b.ileti, 160)} ${JSON.stringify(ad.map((x) => [x.sira, x.proses_id, x.ara_proses_id]))}`);
    const [K, AR] = [ad[0].id, ad[1].id];
    // Ücretler: ara proses genel 3 (4. basamak), ara proses genel + usta 2 için 5 (3. basamak); ANA proses (kesim) için ara tanımı YOK.
    const tn = async (ek) => { const r = await fn(c, K4.tang, "stk2_ucret_tanimla", UT(ek)); if (!r.ok) throw new Error(`tanım: ${r.kod} ${r.ileti}`); return r.s.id; };
    const gA = await tn({ adim_turu: "ara_proses", proses_id: ARA, birim_ucret: 3 });
    const kA = await tn({ adim_turu: "ara_proses", proses_id: ARA, cari_id: PER.u2, birim_ucret: 5 });
    const ver = async (adim, kisi, n) => { const r = await F_.ver(c, VER(adim, kisi, n)); if (!r.ok) throw new Error(`İşi Ver: ${r.kod} ${r.ileti}`); return atm(c, r); };
    const atK = await ver(K, PER.u1, 8); await malzemeVer(c, atK, 8);
    const tK = await F_.tes(c, TES(atK, 8));
    const kK = await kayit(c, tK.s.islem_id);
    ok("A4-A1 kesim (ana proses) teslimi: kayıt 'proses' türünde, ara proses tanımı ana adıma SIZMAZ (kesimde tanım yok → tanımsız)",
      tK.ok && kK.adim_turu === "proses" && kK.durum === "tanimsiz", `${kodu(tK)} ${JSON.stringify(kK)}`);
    // Ara adım: iki usta. Malzemesiz adım — malzeme verilmeden teslim.
    const at1 = await ver(AR, PER.u1, 3), at2 = await ver(AR, PER.u2, 3);
    const t1 = await A3.oturumla(c, KUL.tes, "stk2_teslim_al", TES(at1, 2));
    const t2 = await A3.oturumla(c, KUL.tes, "stk2_teslim_al", TES(at2, 2));
    const [k1, k2] = [t1.ok ? await kayit(c, t1.s.islem_id) : null, t2.ok ? await kayit(c, t2.s.islem_id) : null];
    const per = t2.ok ? await deger(c, "select personel_id from stk2_iscilik_kayit where islem_id = $1", [t2.s.islem_id]) : null;
    ok("A4-A2 ara adım teslimi (yalnız teslim yetkili gerçek oturum, malzemesiz): usta 1 → genel ara ücreti 3 (4. basamak), usta 2 → kişiye özel 5 (3. basamak); tür 'ara_proses', kişi kayıtta; tutar sunucuda; dönüş tutarsız",
      k1 && k1.adim_turu === "ara_proses" && k1.durum === "sabit" && k1.b === "3" && k1.t === "6" && k1.oncelik === 4 && k1.tanim_id === gA
      && k2 && k2.b === "5" && k2.t === "10" && k2.oncelik === 3 && k2.tanim_id === kA && per === PER.u2 && tutarYok(t1.s) && tutarYok(t2.s),
      `${kodu(t1)} ${kodu(t2)} ${JSON.stringify([k1, k2])}`);
    // Tanım sonradan değişir: usta 2'nin ara ücreti 5 → 7 (gerekçeli, onceki_id ile).
    const dg2 = await fn(c, K4.tang, "stk2_ucret_tanimla", UT({ adim_turu: "ara_proses", proses_id: ARA, cari_id: PER.u2, birim_ucret: 7, onceki_id: kA, gerekce: "ara proses zammı" }));
    const k2b = await kayit(c, t2.s.islem_id);
    const t3 = await F_.tes(c, TES(at2, 1));
    const k3 = await kayit(c, t3.s.islem_id);
    const t4 = await F_.tes(c, TES(at1, 1));
    const k4 = await kayit(c, t4.s.islem_id);
    ok("A4-A3 tanım değişti (usta 2: 5 → 7): ÖNCEKİ teslim aynen 5 / 10 (aynı tanım kimliği); sonraki teslim yeni tanımla 7; usta 1 etkilenmez (3)",
      dg2.ok && k2b.b === "5" && k2b.t === "10" && k2b.tanim_id === kA && k3.b === "7" && k3.tanim_id === dg2.s.id && k3.oncelik === 3 && k4.b === "3",
      `${kodu(dg2)} önceki ${JSON.stringify(k2b)} sonraki ${JSON.stringify(k3)} usta1 ${JSON.stringify(k4)}`);
    // Kişiye özel tanım kaldırılınca usta 2 genele düşer (ara), eski kayıtlar yine değişmez.
    const kl = await fn(c, K4.tang, "stk2_ucret_tanim_kaldir", { istek: ist("kld"), tanim_id: dg2.s.id, gerekce: "kişiye özel ücret kalktı" });
    const at2b = await ver(AR, PER.u2, 1);
    const t6 = await F_.tes(c, TES(at2b, 1));
    const k6 = await kayit(c, t6.s.islem_id);
    ok("A4-A4 kişiye özel tanım kaldırılınca usta 2'nin SONRAKİ ara teslimi genel ara ücretine (3, 4. basamak) düşer; önceki iki kaydı (5 ve 7) değişmez",
      kl.ok && k6.b === "3" && k6.oncelik === 4 && (await kayit(c, t2.s.islem_id)).b === "5" && (await kayit(c, t3.s.islem_id)).b === "7", `${kodu(kl)} ${JSON.stringify(k6)}`);
    // Geri alma: ara adımın usta 2 teslimi (5 / 10) geri alınır → kayıt iptal, ücret alanları değişmez, iz.
    const g = await F_.geri(c, GERI(t2.s.islem_id));
    const kg = await kayit(c, t2.s.islem_id);
    const iz = await deger(c, "select count(*)::int from stk2_iscilik_iz i join stk2_iscilik_kayit k on k.id = i.kayit_id where k.islem_id = $1 and i.olay = 'iptal'", [t2.s.islem_id]);
    const tekrar = await F_.tes(c, TES(at2, 2));
    const kt = tekrar.ok ? await kayit(c, tekrar.s.islem_id) : null;
    ok("A4-A5 ara teslimi geri alındı: kayıt aynı işlemde iptal (5 / 10 korunur, silinmez), iz 1; aynı işin yeniden teslimi GÜNCEL tanımla (genel 3) yeni kayıt — eski iptal kaydı dirilmez",
      g.ok && kg.iptal === true && kg.b === "5" && kg.t === "10" && iz === 1 && kt && kt.b === "3" && kt.iptal === false,
      `${kodu(g)} ${JSON.stringify(kg)} iz ${iz} yeniden ${kodu(tekrar)} ${JSON.stringify(kt)}`);
    const mb = (await c.query(`select count(*) filter (where k.id is null)::int eksik, count(*) filter (where k.iptal is distinct from i.iptal)::int uyumsuz,
      count(*) filter (where k.adim_turu = 'ara_proses')::int ara from stk2_uretim_islem i left join stk2_iscilik_kayit k on k.islem_id = i.id
      where i.tur = 'teslim_al' and i.adet > 0 and i.uretim_id = 'ur-2'`)).rows[0];
    const tz = await A3.temizMi(c);
    ok("A4-A6 ur-2'nin her geçerli teslimine bir kayıt, iptal durumu teslimle aynı; ara kayıt sayısı 6; A1–A3 denetimleri temiz",
      mb.eksik === 0 && mb.uyumsuz === 0 && mb.ara === 6 && tz.temiz, `${JSON.stringify(mb)} ${tz.d || ""}`);
  } finally { await c.end(); }
}

// ════════════════ S — aynı öncelikte birden fazla geçerli tanım: teslim DURMAZ, ücret 'çakışmalı', seçim yetkiliye ════════════════
// Kullanıcı (A4/1 3. tur): "Aynı öncelikte iki ücret tanımı varsa fiziksel teslimi durdurma. Teslim ve stok işlemleri kaydedilsin; ücret
// 'çakışmalı' olarak işaretlensin, tutar seçilmesin ve hakedişe alınamasın. Yetkili çözüm, gerekçe ve eski/yeni değer geçmişiyle yapılsın."
// "Bu durumu dar yetkili teslim kullanıcısıyla, yanıt kaybı ve yeniden denemeyle sına."
async function grupS() {
  yaz("\n── S — aynı basamakta iki geçerli tanım: teslim ve stok yazılır, ücret 'cakismali' (tutar yok, hakedişe giremez); çözüm yetkiyle, gerekçeyle, eski / yeni iziyle");
  const { c } = await kopya4("s");
  try {
    const b = await F_.bas(c, BAS("ur-1"));
    if (!b.ok) throw new Error("ur-1 başlatılamadı: " + b.ileti);
    const [A1] = await adimlar(c, "ur-1");
    const g1 = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-kesim", birim_ucret: 10 }));
    const baska = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-dikim", birim_ucret: 4 }));
    // Dizin: genel (ürün NULL) + kişisiz (cari NULL) ikinci geçerli tanım doğrudan (bayrakla, sahibi) bile yazılamaz.
    await c.query("begin"); await c.query("select set_config('stk2.a4', '1', true)");
    const dz = await deneTx(c, "insert into stk2_ucret_tanim (istek, kapsam, adim_turu, proses_id, durum, birim_ucret) values ('s-cift', 'genel', 'proses', 'prs-a3-kesim', 'ucretli', 11)");
    await c.query("rollback");
    ok("A4-S1 tekil dizin NULL ürün / NULL kişiyi aynı anahtar sayar: genel kişisiz ikinci geçerli tanım (sahibi, bayrakla) 23505", g1.ok && kodu(dz) === "23505", `${kodu(g1)} ${kodu(dz)}`);
    // Bozulmuş veri: dizin kaldırılır, aynı basamağa ikinci (ÜCRETSİZ) tanım girer → iki aday: ücretli 10 + ücretsiz.
    await c.query("drop index stk2_ucret_tanim_tek");
    await c.query("begin"); await c.query("select set_config('stk2.a4', '1', true)");
    const z = (await c.query("insert into stk2_ucret_tanim (istek, kapsam, adim_turu, proses_id, durum, gerekce) values ('s-cift', 'genel', 'proses', 'prs-a3-kesim', 'ucretsiz', 'bozuk veri sınaması') returning id")).rows[0].id;
    await c.query("commit");
    const adaylar = [g1.s.id, z].sort();
    const bul = await dene(c, "select durum, oncelik, adaylar, tanim_id, birim_ucret from stk2_a4_ucret_bul($1, 'proses', 'prs-a3-kesim', null)", [UE]);
    const br = bul.ok ? bul.rows[0] : {};
    ok("A4-S2 arama aynı basamakta iki geçerli tanımda SEÇMEZ ve durmaz: durum 'cakisma', basamak dolu, iki aday kimliği; tanım / ücret boş",
      bul.ok && br.durum === "cakisma" && br.oncelik != null && esit(br.adaylar, adaylar) && br.tanim_id == null && br.birim_ucret == null, bul.ok ? JSON.stringify(br) : kisa(bul.ileti));
    const at = await atm(c, await F_.ver(c, VER(A1, PER.u1, 8))); await malzemeVer(c, at, 8);
    const say = async () => (await c.query(`select (select count(*) from stk2_uretim_islem)::int isl, (select count(*) from stk2_iscilik_kayit)::int kay,
      (select count(*) from stk2_fis where tur = 'TUK')::int tuk, (select coalesce(trim_scale(sum(miktar))::text, '0') from stk2_usta_bakiye where atama_id = $1) usta,
      (select teslim_adet from stk2_atama where id = $1)::int tes`, [at])).rows[0];
    // Teslim 1 — yalnız «teslim al» yetkili oturum. Yanıt kaybı (a): işlem kesinleşmeden bağlantı düşer → hiçbir şey yazılmaz; aynı yük yeniden.
    const s0 = await say();
    const y1 = TES(at, 2);
    const kayip = await A3.oturumla(c, KUL.tes, "stk2_teslim_al", y1, { kesinlestir: false });
    const s0b = await say();
    const t1 = await A3.oturumla(c, KUL.tes, "stk2_teslim_al", y1);
    const s1 = await say();
    // Yanıt kaybı (b): işlem kesinleşti, yanıt istemciye ulaşmadı → aynı yük yeniden: aynı sonuç, ikinci işlem / fiş / kayıt yok.
    const t1b = await A3.oturumla(c, KUL.tes, "stk2_teslim_al", y1);
    const s1b = await say();
    const t1c = await A3.oturumla(c, KUL.tes, "stk2_teslim_al", { ...y1, adet: 1 });
    ok("A4-S3 dar yetkili teslim kullanıcısı (yalnız «teslim al»), çakışmalı ücret: TESLİM DURMAZ — işlem +1, tüketim fişi +1, ustadaki malzeme düşer, teslim adedi 2",
      kayip.ok && t1.ok && s1.isl === s0.isl + 1 && s1.kay === s0.kay + 1 && s1.tuk === s0.tuk + 1 && Number(s1.usta) < Number(s0.usta) && s1.tes === 2 && tutarYok(t1.s),
      `${kodu(t1)} ${kisa(t1.ileti)} ${JSON.stringify(s0)} → ${JSON.stringify(s1)}`);
    ok("A4-S4 yanıt kaybı: kesinleşmeden düşen deneme hiçbir şey bırakmaz; kesinleşmiş isteğin tekrarı aynı sonucu döndürür, ikinci işlem / fiş / kayıt yok; aynı istek farklı içerikle A3 kodu (M2013)",
      esit(s0b, s0) && t1b.ok && esit(t1b.s, t1.s) && esit(s1b, s1) && kodu(t1c) === "M2013", `${JSON.stringify(s0b)} ${kodu(t1b)} ${JSON.stringify(s1b)} ${kodu(t1c)}`);
    const k1 = await kayit(c, t1.s.islem_id);
    const kid1 = await deger(c, "select id from stk2_iscilik_kayit where islem_id = $1", [t1.s.islem_id]);
    const ct1 = await deger(c, "select cakisma_tanimlar from stk2_iscilik_kayit where id = $1", [kid1]);
    const cd1 = await deger(c, "select cakisma_degerler from stk2_iscilik_kayit where id = $1", [kid1]);
    const cdBek = [{ tanim_id: g1.s.id, durum: "ucretli", birim_ucret: 10 }, { tanim_id: z, durum: "ucretsiz", birim_ucret: null }].sort((a, b) => (a.tanim_id < b.tanim_id ? -1 : 1));
    const hu = async (k) => deger(c, "select stk2_a4_hakedise_uygun($1)", [k]);
    const hu1 = await hu(kid1);
    ok("A4-S5 kayıt 'cakismali': kaynak / tanım / birim ücret / tutar BOŞ, basamak dolu, iki aday kimliği ve TESLİM ANINDAKİ değerleri (ücretli 10, ücretsiz) kayıtta; hakedişe uygun DEĞİL",
      k1.durum === "cakismali" && k1.kaynak == null && k1.tanim_id == null && k1.b == null && k1.t == null && k1.oncelik != null && k1.n === "2" && esit(ct1, adaylar) && hu1 === false
      && esitJ(cd1, cdBek), `${JSON.stringify(k1)} ${JSON.stringify(ct1)} ${JSON.stringify(cd1)} hakediş ${hu1}`);
    // E2–E4 turu: işçilik listesi Üretim + Cari görüntülemesi de ister; görücü olarak gUc (gor + uretim + cari) okur.
    const lg = await oturumSql(c, K4.gUc, "select id, durum, cakisma_tanimlar, cakisma_adaylar, hakedise_uygun, tutar from stk2_iscilik_kayitlari() where id = $1", [kid1], { kesinlestir: false });
    const lt = await oturumSql(c, K4.tam, "select id, durum, cakisma_tanimlar, cakisma_adaylar, hakedise_uygun from stk2_iscilik_kayitlari() where id = $1", [kid1], { kesinlestir: false });
    const lgr = lg.ok && lg.rows[0], ltr = lt.ok && lt.rows[0];
    ok("A4-S6 liste: görücü kaydı 'cakismali', aday kimlikleri ve teslim anındaki değerleriyle, hakedişe uygun değil (tutar boş) görür; tamamlayıcı (görme yetkisiz) durum + uygunluk görür, adayları / değerleri görmez",
      lgr && lgr.durum === "cakismali" && esit(lgr.cakisma_tanimlar, adaylar) && esitJ(lgr.cakisma_adaylar, cdBek) && lgr.hakedise_uygun === false && lgr.tutar == null
      && ltr && ltr.durum === "cakismali" && ltr.cakisma_tanimlar == null && ltr.cakisma_adaylar == null && ltr.hakedise_uygun === false,
      `${lg.ok ? JSON.stringify(lgr) : kisa(lg.ileti)} | ${lt.ok ? JSON.stringify(ltr) : kisa(lt.ileti)}`);
    const tm = await fn(c, K4.tam, "stk2_iscilik_tamamla", { istek: ist("tam"), kayit_id: kid1, birim_ucret: 10, gerekce: "elle ücret" });
    const dg = await fn(c, K4.ucz, "stk2_iscilik_ucretsiz_dogrula", { istek: ist("dog"), kayit_id: kid1, gerekce: "ücretsiz say" });
    ok("A4-S7 çakışmalı kayıt elle ücretle tamamlanamaz, ücretsiz doğrulanamaz (M2423 — yalnız çakışma çözümü, adaylardan seçimle)",
      kodu(tm) === "M2423" && kodu(dg) === "M2423" && /çakışma/.test(tm.ileti), `${kodu(tm)} ${kodu(dg)} ${kisa(tm.ileti, 120)}`);
    // Teslim 2 (ücretsiz aday çözümü için) ve teslim 3 (çakışmalıyken geri alınacak) — yine dar yetkili teslim oturumu.
    const t2 = await A3.oturumla(c, KUL.tes, "stk2_teslim_al", TES(at, 2));
    const t3 = await A3.oturumla(c, KUL.tes, "stk2_teslim_al", TES(at, 1));
    const kid2 = await deger(c, "select id from stk2_iscilik_kayit where islem_id = $1", [t2.s.islem_id]);
    const kid3 = await deger(c, "select id from stk2_iscilik_kayit where islem_id = $1", [t3.s.islem_id]);
    const C = (k, tid, ek = {}) => ({ istek: ist("coz"), kayit_id: k, tanim_id: tid, birim_ucret: 10, gerekce: "usta ile konuşuldu, ücretli tanım geçerli", ...ek });
    const yk = [await fn(c, K4.tan, "stk2_iscilik_cakisma_coz", C(kid1, g1.s.id)), await fn(c, K4.gor, "stk2_iscilik_cakisma_coz", C(kid1, g1.s.id)),
      await fn(c, KUL.tes, "stk2_iscilik_cakisma_coz", C(kid1, g1.s.id)), await fn(c, KUL.urt, "stk2_iscilik_cakisma_coz", C(kid1, g1.s.id)),
      await fn(c, K4.uczg, "stk2_iscilik_cakisma_coz", C(kid1, g1.s.id)), await fn(c, K4.tamg, "stk2_iscilik_cakisma_coz", C(kid2, z, { birim_ucret: null })),
      await fn(c, K4.tam, "stk2_iscilik_cakisma_coz", C(kid1, g1.s.id)), await fn(c, K4.ucz, "stk2_iscilik_cakisma_coz", C(kid2, z, { birim_ucret: null }))];
    ok("A4-S8 çözüm yetkisi: tanımlayıcı, görücü, teslim ve üretim yetkilisi 42501; ücretli adayı ücretsiz doğrulayıcı, ücretsiz adayı tamamlayıcı seçemez (görme yetkisi olsa da); GÖRME YETKİSİZ tamamlayıcı / ücretsiz doğrulayıcı kendi aday türünü de seçemez (görmediği adayı onaylamaz) — hepsi 42501",
      yk.every((x) => kodu(x) === "42501"), yk.map(kodu).join(" "));
    const e1 = await fn(c, K4.tamg, "stk2_iscilik_cakisma_coz", C(kid1, g1.s.id, { gerekce: "  " }));
    const e2 = await fn(c, K4.tamg, "stk2_iscilik_cakisma_coz", C(kid1, baska.s.id, { birim_ucret: 4 }));
    const e3 = await fn(c, K4.tamg, "stk2_iscilik_cakisma_coz", C(kid1, g1.s.id, { birim_ucret: 11 }));
    const e4 = await fn(c, K4.tamg, "stk2_iscilik_cakisma_coz", C(kid1, g1.s.id, { tutar: 20 }));
    const izYok = await deger(c, "select count(*)::int from stk2_iscilik_iz where olay = 'cakisma_coz'");
    ok("A4-S9 çözüm retleri: gerekçesiz M2424, aday olmayan tanım M2420, ekrandakinden farklı ücret M2422, istemci tutarı (tanınmayan alan) M2420; iletiler ücret taşımaz; iz yazılmadı",
      kodu(e1) === "M2424" && kodu(e2) === "M2420" && kodu(e3) === "M2422" && kodu(e4) === "M2420" && izYok === 0
      && [e2, e3].every((x) => !/\b1[01]\b|\b4\b/.test(String(x.ileti).replace(/uct-[0-9a-f]+/g, ""))), [e1, e2, e3, e4].map(kodu).join(" ") + ` iz ${izYok} · ${kisa(e3.ileti, 100)}`);
    // Teslimden SONRA ücretli aday değişir (zam: 10 → 12; eski tanım geçersiz, yenisi onceki_id ile). Kayıttaki adaylar ve değerleri
    // değişmez; yeni tanım aday değildir; geçersiz kılınmış eski aday teslim anındaki ücretiyle (10) seçilebilir; 12 yankısı bayat sayılır.
    const zam = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-kesim", birim_ucret: 12, onceki_id: g1.s.id, gerekce: "zam" }));
    const cdZam = await deger(c, "select cakisma_degerler from stk2_iscilik_kayit where id = $1", [kid1]);
    const g1Gecersiz = await deger(c, "select gecersiz_zamani is not null from stk2_ucret_tanim where id = $1", [g1.s.id]);
    const yZ = await fn(c, K4.tamg, "stk2_iscilik_cakisma_coz", C(kid1, zam.ok ? zam.s.id : "yok", { birim_ucret: 12 }));
    const yB = await fn(c, K4.tamg, "stk2_iscilik_cakisma_coz", C(kid1, g1.s.id, { birim_ucret: 12 }));
    ok("A4-S9b teslimden sonra aday değişti (10 → 12, eski tanım geçersiz): kayıttaki adaylar / değerler AYNI; yeni tanım aday değil (M2420); güncel ücret (12) yankısı M2422 — mevcut aday sessizce değişmez, elle ücret yolu yok",
      zam.ok && g1Gecersiz === true && esitJ(cdZam, cdBek) && kodu(yZ) === "M2420" && kodu(yB) === "M2422", `${kodu(zam)} ${kisa(zam.ileti)} geçersiz ${g1Gecersiz} ${kodu(yZ)} ${kodu(yB)}`);
    // S9c (E2–E4 son tamamlama): adayın BUGÜNKÜ durumu ayrı alanda (cakisma_bugun), teslim anındaki değer (cakisma_adaylar) aynen.
    const bugunOku = async (kul) => { const r = await oturumSql(c, kul, "select cakisma_adaylar, cakisma_bugun from stk2_iscilik_kayitlari() where id = $1", [kid1], { kesinlestir: false }); return r.ok ? r.rows[0] : { hata: kodu(r) }; };
    const bg1 = await bugunOku(K4.gUc), bgT = await bugunOku(K4.tam);
    const bgA = (bg1.cakisma_bugun || []).find((x) => x.tanim_id === g1.s.id) || {}, bgZ = (bg1.cakisma_bugun || []).find((x) => x.tanim_id === z) || {};
    ok("A4-S9c adayın bugünkü durumu AYRI alanda: zamlanan aday 'degistirildi' (yerine yeni tanım, ücretli 12, geçerli), öteki 'gecerli'; teslim anındaki değerler (10 / ücretsiz) aynen; görme yetkisiz tamamlayıcıya alan BOŞ",
      bgA.durum === "degistirildi" && zam.ok && bgA.yerine_id === zam.s.id && Number(bgA.yerine_birim_ucret) === 12 && bgA.yerine_gecerli === true && bgZ.durum === "gecerli"
      && esitJ(bg1.cakisma_adaylar, cdBek) && bgT.cakisma_bugun == null && bgT.cakisma_adaylar == null, `${JSON.stringify(bg1.cakisma_bugun)} | tam ${JSON.stringify(bgT)}`);
    // Başarılı çözüm (ücretli aday, artık geçersiz; teslim anındaki ücret 10) — yanıt kaybıyla: aynı yük yeniden.
    const cy = C(kid1, g1.s.id);
    const cz = await fn(c, K4.tamg, "stk2_iscilik_cakisma_coz", cy);
    const cz2 = await fn(c, K4.tamg, "stk2_iscilik_cakisma_coz", cy);
    const cz3 = await fn(c, K4.tamg, "stk2_iscilik_cakisma_coz", { ...cy, gerekce: "başka gerekçe" });
    const cz4 = await fn(c, K4.tamg, "stk2_iscilik_cakisma_coz", C(kid1, g1.s.id));
    const kc = await kayit(c, t1.s.islem_id);
    const izc = (await c.query("select eski, yeni, gerekce, yapan, eski_durum, yeni_durum from stk2_iscilik_iz where kayit_id = $1 and olay = 'cakisma_coz'", [kid1])).rows;
    const iz0 = izc[0] || {};
    ok("A4-S10 ücretli aday seçimi (tamamlayıcı + görme): sonradan geçersiz kılınmış aday TESLİM ANINDAKİ ücretiyle — 'sabit', kaynak cakisma_cozum, seçilen tanım, birim 10, tutar sunucuda 2 × 10 = 20 (güncel 12 değil), basamak korunur; dönüş tutarsız",
      cz.ok && kc.durum === "sabit" && kc.kaynak === "cakisma_cozum" && kc.tanim_id === g1.s.id && kc.b === "10" && kc.t === "20" && kc.oncelik === k1.oncelik && tutarYok(cz.s),
      `${kodu(cz)} ${kisa(cz.ileti)} ${JSON.stringify(kc)} ${JSON.stringify(cz.s)}`);
    ok("A4-S11 iz: tek satır, gerekçe + yapan; ESKİ (cakismali, tanım / ücret / tutar boş, iki aday) ve YENİ (sabit, tanım, 10, 20, aynı adaylar) değerler",
      izc.length === 1 && iz0.gerekce && iz0.yapan && iz0.eski_durum === "cakismali" && iz0.yeni_durum === "sabit"
      && iz0.eski.durum === "cakismali" && iz0.eski.tanim_id == null && iz0.eski.tutar == null && esitJ(iz0.eski.adaylar, cdBek)
      && iz0.yeni.durum === "sabit" && iz0.yeni.tanim_id === g1.s.id && Number(iz0.yeni.birim_ucret) === 10 && Number(iz0.yeni.tutar) === 20 && esitJ(iz0.yeni.adaylar, cdBek),
      JSON.stringify(izc));
    ok("A4-S12 çözümde yanıt kaybı: aynı istek aynı içerikle → ilk sonuç, ikinci iz yok; aynı istek farklı içerikle M2426; çözülmüş kayda yeni çözüm M2423; artık hakedişe uygun",
      cz2.ok && esit(cz2.s, cz.s) && izc.length === 1 && kodu(cz3) === "M2426" && kodu(cz4) === "M2423" && (await hu(kid1)) === true,
      `${kodu(cz2)} ${kodu(cz3)} ${kodu(cz4)} hakediş ${await hu(kid1)}`);
    // Ücretsiz aday seçimi (ücretsiz doğrulayıcı).
    const u1 = await fn(c, K4.uczg, "stk2_iscilik_cakisma_coz", C(kid2, z, { birim_ucret: 10, gerekce: "ücretsiz tanım geçerli" }));
    const u2 = await fn(c, K4.uczg, "stk2_iscilik_cakisma_coz", C(kid2, z, { birim_ucret: null, gerekce: "ücretsiz tanım geçerli" }));
    const ku = await kayit(c, t2.s.islem_id);
    ok("A4-S13 ücretsiz aday seçimi (ücretsiz doğrulayıcı): ücret gönderilirse M2422; geçerli → 'ucretsiz', kaynak cakisma_cozum, ücret / tutar boş; hakedişe uygun DEĞİL",
      kodu(u1) === "M2422" && u2.ok && ku.durum === "ucretsiz" && ku.kaynak === "cakisma_cozum" && ku.tanim_id === z && ku.b == null && ku.t == null && (await hu(kid2)) === false,
      `${kodu(u1)} ${kodu(u2)} ${JSON.stringify(ku)}`);
    // Çakışmalıyken geri alınan teslim: kayıt iptal (durum korunur), iz; sonra çözülemez.
    const g = await F_.geri(c, GERI(t3.s.islem_id));
    const k3 = await kayit(c, t3.s.islem_id);
    const iz3 = await deger(c, "select count(*)::int from stk2_iscilik_iz where kayit_id = $1 and olay = 'iptal'", [kid3]);
    const c3 = await fn(c, K4.tamg, "stk2_iscilik_cakisma_coz", C(kid3, g1.s.id));
    ok("A4-S14 çakışmalı teslim geri alındı: kayıt aynı işlemde iptal (durum 'cakismali' kalır, silinmez), iptal izi 1; iptal kayıt çözülemez (M2423), hakedişe uygun değil",
      g.ok && k3.iptal === true && k3.durum === "cakismali" && iz3 === 1 && kodu(c3) === "M2423" && (await hu(kid3)) === false, `${kodu(g)} ${JSON.stringify(k3)} iz ${iz3} ${kodu(c3)}`);
    // Doğrudan yazma koruması: sahibi bile bayraksız çözemez; bayrakla bile çözülmüş (sabit) kaydın tanımı değiştirilemez.
    const dy1 = await dene(c, "update stk2_iscilik_kayit set durum = 'ucretsiz', kaynak = 'cakisma_cozum', tanim_id = $2 where id = $1", [kid3, z]);
    await c.query("begin"); await c.query("select set_config('stk2.a4', '1', true)");
    const dy2 = await deneTx(c, "update stk2_iscilik_kayit set tanim_id = $2, birim_ucret = null, tutar = null, durum = 'ucretsiz' where id = $1", [kid1, z]);
    await c.query("rollback");
    ok("A4-S15 yazma koruması: bayraksız doğrudan çözüm reddedilir; bayrakla bile çözülmüş kaydın tanımı / durumu değiştirilemez", !dy1.ok && !dy2.ok, `${kodu(dy1)} ${kisa(dy1.ileti, 90)} | ${kodu(dy2)} ${kisa(dy2.ileti, 90)}`);
    // Üst basamakta tek tanım varsa alt basamaktaki çift karar vermez (ilk dolu basamak karar verir).
    const u = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ kapsam: "urun", urun_id: UE, proses_id: "prs-a3-kesim", birim_ucret: 15 }));
    const t4 = await A3.oturumla(c, KUL.tes, "stk2_teslim_al", TES(at, 2));
    const k4 = t4.ok ? await kayit(c, t4.s.islem_id) : null;
    ok("A4-S16 üst basamakta (ürün + adım) tek tanım varsa karar odur (15, 2. basamak, 'sabit'); alttaki çift kullanılmaz", u.ok && k4 && k4.durum === "sabit" && k4.b === "15" && k4.oncelik === 2,
      `${kodu(u)} ${kodu(t4)} ${JSON.stringify(k4)}`);
    // (Bu kopyada aynı anahtarda bilerek iki geçerli tanım var; ikinci zam stk2_ucret_tanimla'da bayat sayılır — yazmaz. Değişiklik bu yüzden
    // kaldırma yoluyla: güncel 12'lik tanım geçersiz kılınır.)
    const zam2 = await fn(c, KUL.yon, "stk2_ucret_tanim_kaldir", { istek: ist("kld"), tanim_id: zam.s.id, gerekce: "zamlı tanım kalktı" });
    const kcSon = await kayit(c, t1.s.islem_id);
    ok("A4-S16b çözülmüş kaydın tutarı sonraki tanım değişikliklerinden etkilenmez (12'lik tanım da kaldırıldıktan sonra hâlâ 10 / 20, tanım aynı)",
      zam2.ok && kcSon.b === "10" && kcSon.t === "20" && kcSon.tanim_id === g1.s.id, `${kodu(zam2)} ${JSON.stringify(kcSon)}`);
    // S16c: ücretsiz aday da kaldırılır → bugünkü durum 'kaldirildi'; zamlı tanım kaldırıldığı için 'degistirildi' adayın yerine geçen artık
    // geçerli değil. Çözülmüş kaydın teslim anı değerleri ve tutarı değişmez (bugünkü durum yalnız bilgi).
    const kz = await fn(c, KUL.yon, "stk2_ucret_tanim_kaldir", { istek: ist("kld"), tanim_id: z, gerekce: "ücretsiz aday kalktı" });
    const bg2 = await bugunOku(K4.gUc);
    const bA2 = (bg2.cakisma_bugun || []).find((x) => x.tanim_id === g1.s.id) || {}, bZ2 = (bg2.cakisma_bugun || []).find((x) => x.tanim_id === z) || {};
    const kcSon2 = await kayit(c, t1.s.islem_id);
    ok("A4-S16c bugünkü durum: ücretsiz aday 'kaldirildi' (gerekçesiyle), zamlanan aday 'degistirildi' + yerine geçen artık geçerli değil; teslim anındaki değerler ve çözülmüş tutar (10 / 20) AYNI",
      kz.ok && bZ2.durum === "kaldirildi" && /kalktı/.test(bZ2.gecersiz_gerekce || "") && bA2.durum === "degistirildi" && bA2.yerine_gecerli === false
      && esitJ(bg2.cakisma_adaylar, cdBek) && kcSon2.b === "10" && kcSon2.t === "20", `${kodu(kz)} ${JSON.stringify(bg2.cakisma_bugun)} ${JSON.stringify(kcSon2)}`);
    const tz = await A3.temizMi(c);
    ok("A4-S17 A1–A3 denetimleri temiz (çakışmalı teslimler, geri alma ve çözümler sonrası)", tz.temiz, tz.d);
  } finally { await c.end(); }
}

// ════════════════ R — aynı çakışmanın EŞZAMANLI çözümü (iki oturum, iki kişi) ════════════════
// Kullanıcı (A4/1 kabul turu): "iki kişinin aynı çakışmayı eşzamanlı çözmesini sına: aynı ve farklı aday seçimlerinde tek çözüm, tek geçmiş
// kaydı oluşmalı; ikinci işlem açık sonuç almalı." Yöntem: oturum A çözümü yapar ve işlemini AÇIK tutar (kayıt satırı kilitli); oturum B aynı
// kayda çözüm gönderir — pg_stat_activity'de kilit beklediği DOĞRULANIR (gerçekten aynı anda); sonra A kesinleşir (ya da geri sarılır), B'nin
// sonucu ve kalıcı durum ölçülür.
async function grupR() {
  yaz("\n── R — iki kişi aynı çakışmayı aynı anda çözer: aynı / farklı aday, ters sıra, ilk işlem düşerse, aynı isteğin eşzamanlı tekrarı");
  const k = await kopya4("r");
  const c = k.c, c2 = await baglan(k.db), g = await baglan(k.db);
  try {
    const b = await F_.bas(c, BAS("ur-1"));
    if (!b.ok) throw new Error("ur-1 başlatılamadı: " + b.ileti);
    const [A1] = await adimlar(c, "ur-1");
    const g1 = await fn(c, KUL.yon, "stk2_ucret_tanimla", UT({ proses_id: "prs-a3-kesim", birim_ucret: 10 }));
    await c.query("drop index stk2_ucret_tanim_tek");
    await c.query("begin"); await c.query("select set_config('stk2.a4', '1', true)");
    const z = (await c.query("insert into stk2_ucret_tanim (istek, kapsam, adim_turu, proses_id, durum, gerekce) values ('r-cift', 'genel', 'proses', 'prs-a3-kesim', 'ucretsiz', 'bozuk veri sınaması') returning id")).rows[0].id;
    await c.query("commit");
    const at = await atm(c, await F_.ver(c, VER(A1, PER.u1, 9))); await malzemeVer(c, at, 9);
    const kid = [];
    for (let i = 0; i < 5; i++) {
      const t = await A3.oturumla(c, KUL.tes, "stk2_teslim_al", TES(at, i < 4 ? 2 : 1));
      if (!t.ok) throw new Error("teslim: " + t.ileti);
      kid.push(await deger(c, "select id from stk2_iscilik_kayit where islem_id = $1 and durum = 'cakismali'", [t.s.islem_id]));
    }
    const C = (kayit, tid, ek = {}) => ({ istek: ist("rcz"), kayit_id: kayit, tanim_id: tid, ...(tid === g1.s.id ? { birim_ucret: 10 } : {}), gerekce: "eşzamanlı çözüm sınaması", ...ek });
    const ac = async (cl, eposta) => {
      await cl.query("begin");
      await cl.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
      await cl.query("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-atolye-surum": "1.744.485" })]);
      await cl.query("set local lock_timeout = '15s'");
      await cl.query("set local role authenticated");
    };
    const coz = (cl, yuk) => deneTx(cl, "select stk2_iscilik_cakisma_coz($1::jsonb) r", [JSON.stringify(yuk)]).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; });
    const bekliyorMu = async (cl) => {
      for (let i = 0; i < 40; i++) {
        const w = await deger(g, "select wait_event_type from pg_stat_activity where pid = $1", [cl.processID]);
        if (w === "Lock") return true;
        await new Promise((r) => setTimeout(r, 50));
      }
      return false;
    };
    const durum = async (kayit) => (await g.query(`select k.durum, k.kaynak, k.tanim_id, trim_scale(k.tutar)::text t,
      (select count(*)::int from stk2_iscilik_iz i where i.kayit_id = k.id and i.olay = 'cakisma_coz') iz,
      (select count(*)::int from stk2_ucret_istek u where u.islem = 'iscilik_cakisma_coz' and u.sonuc ->> 'kayit_id' = k.id) istek
      from stk2_iscilik_kayit k where k.id = $1`, [kayit])).rows[0];
    // Yarış: A (c) önce çözer ve açık tutar, B (c2) bekler; A kesinleşir ya da geri sarılır; B'nin işlemi kendi sonucuyla kapanır.
    async function yaris(kayit, ea, ya, eb, yb, { aSonu = "commit" } = {}) {
      await ac(c, ea); const ra = await coz(c, ya);
      await ac(c2, eb); const pb = coz(c2, yb);
      const bekledi = await bekliyorMu(c2);
      await c.query(ra.ok && aSonu === "commit" ? "commit" : "rollback");
      const rb = await pb;
      await c2.query(rb.ok ? "commit" : "rollback");
      return { ra, rb, bekledi, d: await durum(kayit) };
    }
    const acik = (r) => kodu(r) === "M2423" && /zaten çözülmüş/.test(r.ileti) && !/\b1[02]\b/.test(String(r.ileti).replace(/(isk|uct)-[0-9a-f]+/g, ""));
    const ozet = (y) => `A ${kodu(y.ra)} · B ${kodu(y.rb)} ${kisa(y.rb.ileti, 90)} · bekledi ${y.bekledi} · ${JSON.stringify(y.d)}`;

    const y1 = await yaris(kid[0], K4.tamg, C(kid[0], g1.s.id), K4.tamg2, C(kid[0], g1.s.id));
    ok("A4-R1 iki tamamlayıcı AYNI adayı aynı anda seçer: B kilit bekler; A kazanır (sabit, 2 × 10 = 20); B açık sonuç alır (M2423 «zaten çözülmüş», ücret yok); tek çözüm, tek iz, tek istek kaydı",
      y1.bekledi && y1.ra.ok && acik(y1.rb) && y1.d.durum === "sabit" && y1.d.tanim_id === g1.s.id && y1.d.t === "20" && y1.d.iz === 1 && y1.d.istek === 1, ozet(y1));
    const y2 = await yaris(kid[1], K4.tamg, C(kid[1], g1.s.id), K4.uczg, C(kid[1], z));
    ok("A4-R2 FARKLI aday (A ücretli, B ücretsiz) aynı anda: B bekler; A'nın seçimi kalır (sabit, ücretli aday); B açık sonuç (M2423); tek çözüm, tek iz",
      y2.bekledi && y2.ra.ok && acik(y2.rb) && y2.d.durum === "sabit" && y2.d.tanim_id === g1.s.id && y2.d.iz === 1 && y2.d.istek === 1, ozet(y2));
    const y3 = await yaris(kid[2], K4.uczg, C(kid[2], z), K4.tamg, C(kid[2], g1.s.id));
    ok("A4-R3 ters sıra (önce ücretsiz, sonra ücretli): ilk gelenin seçimi kalır (ucretsiz, tutar yok); ikinci açık sonuç (M2423); tek çözüm, tek iz",
      y3.bekledi && y3.ra.ok && acik(y3.rb) && y3.d.durum === "ucretsiz" && y3.d.tanim_id === z && y3.d.t === null && y3.d.iz === 1 && y3.d.istek === 1, ozet(y3));
    const y4 = await yaris(kid[3], K4.tamg, C(kid[3], g1.s.id), K4.uczg, C(kid[3], z), { aSonu: "rollback" });
    ok("A4-R4 ilk işlem kesinleşmeden düşerse (geri sarılır) bekleyen ikinci çözüm geçer: B'nin seçimi kalır (ucretsiz); A'dan iz / istek kalmaz; tek çözüm, tek iz",
      y4.bekledi && y4.ra.ok && y4.rb.ok && y4.d.durum === "ucretsiz" && y4.d.tanim_id === z && y4.d.iz === 1 && y4.d.istek === 1, ozet(y4));
    // Aynı kişinin aynı isteği iki kez (ilki yanıt beklerken yeniden gönderim): istek kimliği danışma kilidiyle sıralanır; ikinci ilk sonucu alır.
    const ayni = C(kid[4], g1.s.id);
    const y5 = await yaris(kid[4], K4.tamg, ayni, K4.tamg, ayni);
    ok("A4-R5 aynı istek (yanıt kaybında yeniden gönderim) ilki sürerken gelir: ikinci bekler ve İLK SONUCU alır (hata değil); tek çözüm, tek iz, tek istek kaydı",
      y5.bekledi && y5.ra.ok && y5.rb.ok && esit(y5.ra.s, y5.rb.s) && y5.d.durum === "sabit" && y5.d.iz === 1 && y5.d.istek === 1, ozet(y5));
    const tz = await A3.temizMi(c);
    ok("A4-R6 yarışlardan sonra A1–A3 denetimleri temiz; çakışmalı kayıt kalmadı", tz.temiz
      && (await deger(c, "select count(*)::int from stk2_iscilik_kayit where durum = 'cakismali' and not iptal")) === 0, tz.d);
  } finally { await c2.end().catch(() => {}); await g.end().catch(() => {}); await c.end(); }
}

// ════════════════ N — eski ücretlerden kimlikli öneri + tek tek kullanıcı doğrulaması (taşıma YOK) ════════════════
// 1-E turu: onay yükü {istek, oneri_anahtari, gorulen (listedeki icerik, DEĞİŞTİRİLMEDEN), bicim_farki_onay?, gerekce}; onay tanimla + gor ister;
// biçim farkıyla tek aday açık doğrulamayla onaylanır; ad / birim / ücret değişince görülen içerik bayat (M2422).
async function grupN() {
  yaz("\n── N — öneri listesi salt okur, içerik (ad / birim / para birimi / kapsam) sunucudan; onay görülen içerikle sunucuda karşılaştırılır, tek tek, gerekçeyle; biçim farkı açık doğrulamayla; yanıt kaybı ve iki kişi aynı anda");
  const k = await kopya4("n");
  const c = k.c;
  try {
    // Eski ücret verisi (485 biçimi; sınama değerleri): ürün proses ücretleri (ADLA), ürüne özel ara ücretleri (kimlikle), ara tanım ücretleri.
    await c.query(`update tanimlar set veri = jsonb_set(veri, '{araProsesler}', '[{"id":"ara-n1","ad":"Sınama baskı","ucret":3},{"id":"ara-n2","ad":"Sınama nakış","ucret":4},
      {"id":"ara-n2","ad":"Sınama nakış (eski kopya)","ucret":5},{"id":"ara-n3","ad":"Sınama kesim","ucret":0}]') where id = 'tekil'`);
    await c.query(`update urunler set proses_ucretleri = '{"Sınama kesim": 12, "Sınama dikim": 0, "Silinmiş proses": 5, "sınama  KESİM": 9}'::jsonb,
      ek = coalesce(ek, '{}'::jsonb) || '{"araProsesUcretleri": {"ara-n1": 2.5, "ara-yok": 1}}'::jsonb where id = '${UE}'`);
    await c.query(`update urunler set proses_ucretleri = '{" Sınama  Dikim ": 7}'::jsonb where id = 'inc-bot'`);
    const sayi = () => deger(c, "select count(*)::int from stk2_ucret_tanim");
    const tanim0 = await sayi();
    const liste = async (e = K4.gor) => oturumSql(c, e, "select * from stk2_ucret_tasima_onerileri()", [], { kesinlestir: false });
    let L = await liste();
    const bul = (LL, kaynak, anahtar, urun) => LL.rows.find((x) => x.kaynak === kaynak && x.kaynak_anahtar === anahtar && (urun === undefined || x.urun_id === urun));
    const by = (kaynak, anahtar, urun) => bul(L, kaynak, anahtar, urun);
    const sn = (o) => (o ? `${o.sinif}${o.onaylanabilir ? "+" : ""}` : "yok");
    const bek = [
      [by("urun.proses_ucretleri", "Sınama kesim", UE), "belirsiz"],   // ara proses "Sınama kesim" (ara-n3) aynı adda → proses + ara
      [by("urun.proses_ucretleri", "sınama  KESİM", UE), "belirsiz"],  // biçimde de proses + ara (iki aday) → DURUR (Q3: birden çok aday)
      [by("urun.proses_ucretleri", "Sınama dikim", UE), "gecersiz_deger"],
      [by("urun.proses_ucretleri", "Silinmiş proses", UE), "adaysiz"],
      [by("urun.proses_ucretleri", " Sınama  Dikim ", "inc-bot"), "tek_aday_bicim+"],   // Q3: biçim farkıyla tek aday artık onaylanabilir (açık doğrulamayla)
      [by("urun.ek.araProsesUcretleri", "ara-n1", UE), "tek_aday+"],
      [by("urun.ek.araProsesUcretleri", "ara-yok", UE), "adaysiz"],
      [by("tanimlar.araProsesler.ucret", "ara-n1"), "tek_aday+"],
      [by("tanimlar.araProsesler.ucret", "ara-n2"), "belirsiz"],
      [by("tanimlar.araProsesler.ucret", "ara-n3"), "gecersiz_deger"],
    ];
    ok("A4-N1 öneri sınıfları: aynı adda proses + ara → belirsiz; biçimde proses + ara (iki aday) → belirsiz (durur); 0 → gecersiz_deger (0 ≠ ücretsiz); silinmiş ad → adaysiz; yalnız boşluk / büyük-küçük harf farkıyla tek proses → tek_aday_bicim ONAYLANABİLİR (Q3); kimlikle tek ara → tek_aday; aynı kimlikte iki ara kaydı → belirsiz",
      L.ok && bek.every(([o, s]) => sn(o) === s), L.ok ? bek.map(([o, s]) => `${sn(o)}${sn(o) === s ? "" : "≠" + s}`).join(" ") : kodu(L));
    // İçerik: adlar, birim, para birimi, kapsam, geçerlilik — sunucudan (ekran ürün / Tanımlar tablosu indirmez).
    const o1 = by("urun.ek.araProsesUcretleri", "ara-n1", UE);
    const urunAd = await deger(c, "select ad from urunler where id = $1", [UE]);
    const urunBirim = await deger(c, "select birim from urunler where id = $1", [UE]);
    const ic = o1 && o1.icerik;
    ok("A4-N2 öneri içeriği açık: eski kaynak + ham anahtar + eski değer, hedef ürün (kimlik + ad + birim), adım türü + proses kimliği + adı, birim ücret, para birimi TRY, kapsam ürüne özel + kişiden bağımsız, geçerlilik «sonraki teslimler», öneri anahtarı ve sınıf — hepsi tek nesnede; ayrı sütunlarla aynı",
      ic && ic.kaynak === "urun.ek.araProsesUcretleri" && ic.kaynak_anahtar === "ara-n1" && Number(ic.eski_deger) === 2.5 && ic.urun_id === UE && ic.urun_ad === urunAd
      && ic.urun_birim === urunBirim && ic.adim_turu === "ara_proses" && ic.proses_id === "ara-n1" && ic.proses_ad === "Sınama baskı" && Number(ic.birim_ucret) === 2.5
      && ic.para_birimi === "TRY" && ic.kapsam === "urun" && ic.kisi === "kisiden_bagimsiz" && ic.gecerlilik === "sonraki_teslimler" && ic.oneri_anahtari === o1.oneri_anahtari
      && ic.sinif === "tek_aday" && ic.eslesme === "tam" && o1.urun_ad === urunAd && o1.proses_ad === "Sınama baskı" && o1.para_birimi === "TRY",
      JSON.stringify(ic).slice(0, 400));
    const okuma = [await liste(K4.tan), await liste(K4.tam), await liste(KUL.urt), await liste(KUL.tes)];
    ok("A4-N3 öneri listesi (ücret + ad taşır) yalnız ucret.gor: görmesiz tanımlayıcı / tamamlayıcı / üretim / teslim 42501; liste hiçbir tanım YAZMAZ",
      okuma.every((x) => kodu(x) === "42501") && (await sayi()) === tanim0, okuma.map(kodu).join(" "));
    const ON = (o, ek = {}) => ({ istek: ist("onr"), oneri_anahtari: o.oneri_anahtari, gorulen: o.icerik, gerekce: "eski ürün kartındaki ara proses ücreti doğrulandı", ...ek });
    const yy = [await fn(c, K4.gor, "stk2_ucret_oneri_onayla", ON(o1)), await fn(c, K4.tam, "stk2_ucret_oneri_onayla", ON(o1)), await fn(c, KUL.urt, "stk2_ucret_oneri_onayla", ON(o1)),
      await fn(c, K4.tan, "stk2_ucret_oneri_onayla", ON(o1))];
    const e1 = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", ON(o1, { gorulen: { ...o1.icerik, birim_ucret: 2.6 } }));
    const e2 = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", ON(o1, { gorulen: { ...o1.icerik, kapsam: "genel", urun_id: null } }));
    const e2b = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", ON(o1, { gorulen: { ...o1.icerik, proses_ad: "Başka ad" } }));
    const e2c = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", ON(o1, { gorulen: { birim_ucret: 2.5 } }));
    const e3 = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", ON(o1, { gerekce: " " }));
    const e4 = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", { ...ON(o1), oneriler: [o1.oneri_anahtari] });
    const e5 = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", { istek: ist("onr"), oneri_anahtari: o1.oneri_anahtari, gerekce: "görülen yok" });
    const e6 = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", ON(o1, { kapsam: "urun", birim_ucret: 2.5 }));
    ok("A4-N4 onay yalnız ucret.tanimla + ucret.gor (Q1: görmesiz tanımlayıcı da 42501; görücü / tamamlayıcı / üretim 42501); görülen içerikte tek alan farklıysa (ücret, kapsam, proses adı) ya da içerik eksikse M2422; içerik hiç yoksa M2420; gerekçesiz M2424; toplu / eski tek tek alanlar (tanınmayan alan) M2420 — hiçbiri yazmaz",
      yy.every((x) => kodu(x) === "42501") && kodu(e1) === "M2422" && kodu(e2) === "M2422" && kodu(e2b) === "M2422" && kodu(e2c) === "M2422" && kodu(e3) === "M2424"
      && kodu(e4) === "M2420" && kodu(e5) === "M2420" && kodu(e6) === "M2420" && (await sayi()) === tanim0,
      [...yy, e1, e2, e2b, e2c, e3, e4, e5, e6].map(kodu).join(" "));
    // Yanıt kaybı: istek gider, kesinleşir, yanıt kaybolur → aynı istek + aynı yük yeniden: ilk sonuç; çift tanım yok.
    const y1 = ON(o1);
    const ok1 = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", y1);
    const tekrar = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", y1);
    const farkliIcerik = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", { ...y1, gerekce: "başka gerekçe" });
    const yeniIstek = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", { ...y1, istek: ist("onr") });
    const t1 = ok1.ok ? await tek(c, "select kapsam, urun_id, adim_turu, proses_id, trim_scale(birim_ucret)::text b, cari_id, para_birimi, oneri_anahtari, oneri_kaynak from stk2_ucret_tanim where id = $1", [ok1.s.id]) : null;
    const n1 = await deger(c, "select count(*)::int from stk2_ucret_tanim where oneri_anahtari = $1", [o1.oneri_anahtari]);
    L = await liste();
    const o1b = by("urun.ek.araProsesUcretleri", "ara-n1", UE);
    ok("A4-N5 onaylanan öneri → ürüne özel, kişisiz ara tanımı 2,5 TRY (kaynağı öneri anahtarıyla izli); dönüş tutarsız; yanıt kaybında AYNI istek + aynı yük → ilk sonuç (aynı kimlik); aynı istek farklı içerik M2426; YENİ istekle yeniden onay M2422 (tanım zaten var) — öneriden tek tanım; listede artık tanim_var_ayni",
      ok1.ok && tutarYok(ok1.s) && t1 && t1.kapsam === "urun" && t1.urun_id === UE && t1.adim_turu === "ara_proses" && t1.proses_id === "ara-n1" && t1.b === "2.5"
      && t1.cari_id === null && t1.para_birimi === "TRY" && /araProsesUcretleri:ara-n1$/.test(t1.oneri_kaynak) && tekrar.ok && tekrar.s.id === ok1.s.id
      && kodu(farkliIcerik) === "M2426" && kodu(yeniIstek) === "M2422" && n1 === 1 && o1b && o1b.sinif === "tanim_var_ayni" && !o1b.onaylanabilir,
      `${kodu(ok1)} ${JSON.stringify(t1)} tekrar ${kodu(tekrar)} ${kodu(farkliIcerik)} ${kodu(yeniIstek)} tanım ${n1} ${sn(o1b)}`);
    // Bayat: liste görüldükten SONRA değişen ad / birim / değer — onay yazmaz.
    const oG = by("tanimlar.araProsesler.ucret", "ara-n1");
    await c.query(`update urunler set birim = 'paket' where id = 'inc-bot'`);
    const oB = by("urun.proses_ucretleri", " Sınama  Dikim ", "inc-bot");
    const bBirim = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", ON(oB, { bicim_farki_onay: true }));
    await c.query(`update tanimlar set veri = jsonb_set(veri, '{araProsesler,0,ad}', '"Sınama baskı (yeni ad)"') where id = 'tekil'`);
    const bAd = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", ON(oG));
    await c.query(`update tanimlar set veri = jsonb_set(veri, '{araProsesler,0,ucret}', '3.5') where id = 'tekil'`);
    L = await liste();
    const oGad = by("tanimlar.araProsesler.ucret", "ara-n1");
    const bDeger = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", ON(oG));
    ok("A4-N6 onay anında bayatlık yeniden denetlenir: liste görüldükten sonra ürün birimi değişti → M2422; proses adı değişti → M2422 (öneri anahtarı aynı, içerik farklı); eski ücret değişti → M2422 (öneri bayat); hiçbiri yazmaz; yenilenen listede yeni ad ve değer görünür",
      kodu(bBirim) === "M2422" && kodu(bAd) === "M2422" && /görülen|güncel içerik/.test(bAd.ileti) && kodu(bDeger) === "M2422" && (await sayi()) === tanim0 + 1
      && oGad && oGad.proses_ad === "Sınama baskı (yeni ad)" && Number(oGad.birim_ucret) === 3.5,
      `${kodu(bBirim)} ${kodu(bAd)} ${kisa(bAd.ileti, 100)} ${kodu(bDeger)} | yeni ${oGad && oGad.proses_ad} ${oGad && oGad.birim_ucret}`);
    // Q3: biçim farkı — açık doğrulama olmadan onaylanmaz; tam eşlemede biçim onayı gönderilemez; açık doğrulamayla onaylanır.
    const oB2 = by("urun.proses_ucretleri", " Sınama  Dikim ", "inc-bot");
    const q1 = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", ON(oB2));
    const q2 = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", ON(oB2, { bicim_farki_onay: false }));
    const q3 = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", ON(oGad, { bicim_farki_onay: true }));
    const q4 = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", ON(oB2, { bicim_farki_onay: "evet" }));
    const qOk = await fn(c, K4.tang, "stk2_ucret_oneri_onayla", ON(oB2, { bicim_farki_onay: true, gerekce: "eski ad yalnız boşluk / harf farkı; dikim ücreti doğrulandı" }));
    const tq = qOk.ok ? await tek(c, "select kapsam, urun_id, adim_turu, proses_id, trim_scale(birim_ucret)::text b, oneri_kaynak from stk2_ucret_tanim where id = $1", [qOk.s.id]) : null;
    ok("A4-N7 (Q3) biçim farkıyla tek aday: açık doğrulama yoksa ya da false ise M2420 (sessiz eşleme yok); tam eşlemede biçim onayı M2420; biçim onayı boolean değilse M2420; açık doğrulamayla → ürüne özel dikim tanımı 7, kaynakta «biçim farkı kullanıcıca doğrulandı»",
      kodu(q1) === "M2420" && /biçim farkı/.test(q1.ileti) && kodu(q2) === "M2420" && kodu(q3) === "M2420" && kodu(q4) === "M2420"
      && qOk.ok && tq && tq.urun_id === "inc-bot" && tq.adim_turu === "proses" && tq.proses_id === "prs-a3-dikim" && tq.b === "7" && /biçim farkı kullanıcıca doğrulandı/.test(tq.oneri_kaynak),
      `${[q1, q2, q3, q4, qOk].map(kodu).join(" ")} ${JSON.stringify(tq)}`);
    // Q3: aynı ürün + hedefe iki öneri (tam ve biçim) → ikisi de belirsiz (durur).
    await c.query(`update urunler set proses_ucretleri = '{"Sınama kesim": 4, "sınama kesim ": 4}'::jsonb where id = '${UI}'`);
    await c.query(`update tanimlar set veri = jsonb_set(veri, '{araProsesler}', (veri -> 'araProsesler') - 3) where id = 'tekil'`);
    L = await liste();
    const ikiA = [by("urun.proses_ucretleri", "Sınama kesim", UI), by("urun.proses_ucretleri", "sınama kesim ", UI)];
    ok("A4-N8 (Q3) aynı ürün + aynı hedef prosese iki eski anahtar (tam «Sınama kesim» ve biçim «sınama kesim ») → ikisi de belirsiz, onaylanamaz (hangisinin doğru olduğu seçilmez)",
      ikiA.every((o) => o && o.sinif === "belirsiz" && !o.onaylanabilir), ikiA.map(sn).join(" "));
    // Onaylanamaz sınıflar: belirsiz / adaysız / geçersiz değer → M2420 (görülen içerik aynı olsa da).
    const yasak = [by("urun.proses_ucretleri", "Sınama kesim", UI), by("urun.proses_ucretleri", "Silinmiş proses", UE), by("urun.proses_ucretleri", "Sınama dikim", UE)];
    const ry = [];
    for (const o of yasak) ry.push(await fn(c, K4.tang, "stk2_ucret_oneri_onayla", ON(o)));
    ok("A4-N9 belirsiz / adaysız / geçersiz değer onaylanmaz: M2420 (sınıf iletide) — hiçbiri yazmaz",
      ry.every((x) => kodu(x) === "M2420") && /sınıf: belirsiz/.test(ry[0].ileti) && (await sayi()) === tanim0 + 2, `${ry.map(kodu).join(" ")} ${kisa(ry[0].ileti, 120)}`);
    // İki kullanıcı aynı öneriyi aynı anda onaylar (iki bağlantı; danışma kilidi). A açık tutar, B bekler; A kesinleşir → B M2422; A düşerse B yazar.
    const c2 = await baglan(k.db), g = await baglan(k.db);
    try {
      const ac = async (cl, eposta) => {
        await cl.query("begin");
        await cl.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
        await cl.query("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-atolye-surum": "1.744.485" })]);
        await cl.query("set local lock_timeout = '15s'");
        await cl.query("set local role authenticated");
      };
      const onay = (cl, yuk) => deneTx(cl, "select stk2_ucret_oneri_onayla($1::jsonb) r", [JSON.stringify(yuk)]).then((r) => { if (r.ok) r.s = r.rows[0].r; return r; });
      const bekliyorMu = async (cl) => {
        for (let i = 0; i < 40; i++) {
          if ((await deger(g, "select wait_event_type from pg_stat_activity where pid = $1", [cl.processID])) === "Lock") return true;
          await new Promise((r) => setTimeout(r, 50));
        }
        return false;
      };
      async function yaris(o, aSonu) {
        await ac(c, K4.tang); const ra = await onay(c, ON(o));
        await ac(c2, K4.tang2); const pb = onay(c2, ON(o));
        const bekledi = await bekliyorMu(c2);
        await c.query(ra.ok && aSonu === "commit" ? "commit" : "rollback");
        const rb = await pb;
        await c2.query(rb.ok ? "commit" : "rollback");
        const n = await deger(g, "select count(*)::int from stk2_ucret_tanim where oneri_anahtari = $1", [o.oneri_anahtari]);
        const ist2 = await deger(g, "select count(*)::int from stk2_ucret_istek where islem = 'ucret_oneri_onay' and sonuc ->> 'id' in (select id from stk2_ucret_tanim where oneri_anahtari = $1)", [o.oneri_anahtari]);
        return { ra, rb, bekledi, n, ist2 };
      }
      const ozet = (y) => `A ${kodu(y.ra)} · B ${kodu(y.rb)} ${kisa(y.rb.ileti, 90)} · bekledi ${y.bekledi} · tanım ${y.n} · istek ${y.ist2}`;
      const y1r = await yaris(oGad, "commit");
      ok("A4-N10 iki tanımlayıcı AYNI öneriyi aynı anda onaylar: B kilit bekler; A yazar; B açık ret (M2422 «tanım zaten var … başka bir kullanıcı az önce onaylamış olabilir», ücret yok); tek tanım, tek istek kaydı",
        y1r.bekledi && y1r.ra.ok && kodu(y1r.rb) === "M2422" && /zaten var/.test(y1r.rb.ileti) && !/3[.,]5/.test(y1r.rb.ileti) && y1r.n === 1 && y1r.ist2 === 1, ozet(y1r));
      const oX = by("urun.proses_ucretleri", "sınama  KESİM", UE);   // belirsiz → onaylanamaz; yarış için onaylanabilir başka öneri gerekir
      await c.query(`update urunler set ek = ek || '{"araProsesUcretleri": {"ara-n1": 2.5, "ara-yok": 1}}'::jsonb where id = '${UI}'`);
      L = await liste();
      const oY = by("urun.ek.araProsesUcretleri", "ara-n1", UI);
      const y2r = await yaris(oY, "rollback");
      ok("A4-N11 ilk onay kesinleşmeden düşerse (geri sarılır) bekleyen ikinci onay yazar: tek tanım, A'dan iz / istek kalmaz",
        oX && !oX.onaylanabilir && oY && oY.onaylanabilir && y2r.bekledi && y2r.ra.ok && y2r.rb.ok && y2r.n === 1 && y2r.ist2 === 1, ozet(y2r));
    } finally { await c2.end().catch(() => {}); await g.end().catch(() => {}); }
    // Geçmiş: öneriden doğan tanımın geçmişi (kim değil "ben miyim", gerekçe, kaynak).
    const hg = await oturumSql(c, K4.tang, "select * from stk2_ucret_gecmisi('tanim', $1)", [ok1.s.id], { kesinlestir: false });
    ok("A4-N12 öneriden doğan tanımın geçmişi stk2_ucret_gecmisi ile: tek 'tanimlandi' olayı, kaynak öneri anahtarı, gerekçe, yapan_ben (onaylayan kendisi)",
      hg.ok && hg.rows.length === 1 && hg.rows[0].olay === "tanimlandi" && /araProsesUcretleri:ara-n1/.test(hg.rows[0].kaynak) && /doğrulandı/.test(hg.rows[0].gerekce) && hg.rows[0].yapan_ben === true,
      hg.ok ? JSON.stringify(hg.rows).slice(0, 240) : kodu(hg));
    const tutarSiz = await oturumSql(c, K4.tang, "select stk2_ucret_oneri_onayla($1::jsonb) r", [JSON.stringify(ON(o1))], { kesinlestir: false });
    ok("A4-N13 ret iletileri ücret taşımaz (tanim_var iletisinde yalnız tanım kimliği)", kodu(tutarSiz) === "M2422" && !/2[.,]5|3[.,]5/.test(tutarSiz.ileti || ""), kisa(tutarSiz.ileti, 140));
  } finally { await c.end(); }
}

// ════════════════ D — iletiler: tutar sızdırmaz ════════════════
// ════════════════ P — yetki istek defterinden ÖNCE + sahiplik (A4/2 kabul öncesi tur) ════════════════
// Kullanıcı: "1. dilimin yazma ve sonuç okuma uçlarını da incele. Kayıtlı istek sonucu döndürülmeden önce güncel yetki, işlem türü ve gerekiyorsa
// sahiplik denetlensin. Başkasının istek kimliğini bilen ve yetkisi sonradan kaldırılmış kullanıcılarla sına." Dilim 1'in ayrı bir sonuç okuma
// ucu yoktur: "Sonucu doğrula" aynı istek + aynı gövdeyi yazma ucuna yeniden gönderir; yani sonuç okuma = yazma ucunun tekrar yolu.
async function grupP() {
  yaz("\n── P — altı yazma ucu: güncel yetki ve sahiplik kayıtlı sonuçtan önce; başkasının istek kimliği; yetkisi sonradan (kısmen / tamamen) kaldırılan kullanıcı");
  const { c } = await kopya4("p");
  try {
    const TAM = { ucret: { tanimla: true, ucretsiz_dogrula: true, tamamla: true, gor: true }, ...GOR(["tanimlar", "stok", "uretim", "cari"]) };
    const PA = "m4pa@atolye.local", PB = "m4pb@atolye.local";
    await c.query("update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'",
      [JSON.stringify([{ id: "m4-pa", kullaniciAdi: "m4pa", eposta: PA, rol: "Personel", yetkiler: TAM },
        { id: "m4-pb", kullaniciAdi: "m4pb", eposta: PB, rol: "Personel", yetkiler: TAM }])]);
    const yetki = (id, y) => c.query(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when e ->> 'id' = $1
      then jsonb_set(e, '{yetkiler}', $2::jsonb) else e end) from jsonb_array_elements(veri -> 'kullanicilar') e)) where id = 'tekil'`, [id, JSON.stringify(y)]);
    // Tek adaylı eski ücret (öneri onayı için).
    await c.query(`update tanimlar set veri = jsonb_set(veri, '{araProsesler}', '[{"id":"ara-p1","ad":"Sınama baskı P","ucret":3}]') where id = 'tekil'`);
    const b = await F_.bas(c, BAS("ur-1"));
    if (!b.ok) throw new Error("ur-1 başlatılamadı: " + b.ileti);
    const [A1] = await adimlar(c, "ur-1");
    const at = await atm(c, await F_.ver(c, VER(A1, PER.u1, 9))); await malzemeVer(c, at, 9);
    const tes = async () => {
      const t = await A3.oturumla(c, KUL.tes, "stk2_teslim_al", TES(at, 1));
      if (!t.ok) throw new Error("teslim: " + t.ileti);
      return deger(c, "select id from stk2_iscilik_kayit where islem_id = $1", [t.s.islem_id]);
    };
    const kT = await tes(), kZ = await tes();   // kesim adımında tanım yok → tanımsız
    const islem = {};
    const yap = async (ad, uc, yuk) => {
      const r = await fn(c, PA, uc, yuk);
      if (!r.ok) throw new Error(`${ad}: ${kodu(r)} ${r.ileti}`);
      islem[ad] = { uc, yuk, s: r.s };
      return r.s;
    };
    const tn = await yap("tanimla", "stk2_ucret_tanimla", { istek: ist("ptn"), kapsam: "genel", adim_turu: "proses", proses_id: "prs-a3-dikim", durum: "ucretli", birim_ucret: 7 });
    await yap("kaldir", "stk2_ucret_tanim_kaldir", { istek: ist("pkd"), tanim_id: tn.id, gerekce: "kabul öncesi yetki sınaması" });
    await yap("tamamla", "stk2_iscilik_tamamla", { istek: ist("ptm"), kayit_id: kT, birim_ucret: 5, gerekce: "kabul öncesi yetki sınaması" });
    await yap("ucretsiz", "stk2_iscilik_ucretsiz_dogrula", { istek: ist("puz"), kayit_id: kZ, gerekce: "kabul öncesi yetki sınaması" });
    // Çakışmalı kayıt (bozuk veri: tekil dizin kaldırılıp aynı anahtara ikinci tanım).
    const g1 = await fn(c, PA, "stk2_ucret_tanimla", { istek: ist("pg1"), kapsam: "genel", adim_turu: "proses", proses_id: "prs-a3-kesim", durum: "ucretli", birim_ucret: 10 });
    await c.query("drop index stk2_ucret_tanim_tek");
    await c.query("begin"); await c.query("select set_config('stk2.a4', '1', true)");
    await c.query("insert into stk2_ucret_tanim (istek, kapsam, adim_turu, proses_id, durum, gerekce) values ('p-cift', 'genel', 'proses', 'prs-a3-kesim', 'ucretsiz', 'bozuk veri sınaması')");
    await c.query("commit");
    const kC = await tes();
    if ((await deger(c, "select durum from stk2_iscilik_kayit where id = $1", [kC])) !== "cakismali") throw new Error("çakışmalı kayıt doğmadı");
    await yap("cakisma", "stk2_iscilik_cakisma_coz", { istek: ist("pcz"), kayit_id: kC, tanim_id: g1.s.id, birim_ucret: 10, gerekce: "kabul öncesi yetki sınaması" });
    const L = await oturumSql(c, PA, "select * from stk2_ucret_tasima_onerileri()", [], { kesinlestir: false });
    const o = L.ok && L.rows.find((x) => x.kaynak === "tanimlar.araProsesler.ucret" && x.kaynak_anahtar === "ara-p1" && x.onaylanabilir);
    if (!o) throw new Error("öneri bulunamadı: " + kodu(L));
    await yap("oneri", "stk2_ucret_oneri_onayla", { istek: ist("pon"), oneri_anahtari: o.oneri_anahtari, gorulen: o.icerik, gerekce: "kabul öncesi yetki sınaması" });
    const AD = Object.keys(islem);
    const tekrar = async (e) => { const o2 = {}; for (const ad of AD) o2[ad] = await fn(c, e, islem[ad].uc, islem[ad].yuk); return o2; };
    const durum = () => deger(c, `select (select count(*) from stk2_ucret_tanim)::text || '/' || (select count(*) from stk2_ucret_istek)::text || '/' ||
      (select count(*) from stk2_iscilik_iz)::text || '/' || (select md5(string_agg(k::text, ',' order by k.id)) from stk2_iscilik_kayit k)`);
    const kodlar = (o2) => AD.map((ad) => `${ad}:${kodu(o2[ad])}`).join(" ");
    const hepsi = (o2, f) => AD.every((ad) => f(o2[ad], ad));
    const d0 = await durum();
    // P1 — sahibi, yetkisi yerindeyken aynı sonucu alır (ilk sonuç; yeni kayıt yok).
    const rA = await tekrar(PA);
    // P2 — başkası (aynı tam yetkiyle) aynı istek + aynı gövde: sonuç dönmez, M2426, kayıt yok.
    const rB = await tekrar(PB);
    // P3 — ücret yetkisi olmayan kullanıcı (bütün belgeleri görür): yetki defterden önce → 42501.
    const rC = await tekrar(K4.belge);
    const d1 = await durum();
    ok("A4-P1 sahibi, yetkisi yerindeyken aynı istek + gövdeyi yeniden gönderince altı uçta da İLK sonucu alır (yeni kayıt yok)",
      hepsi(rA, (r, ad) => r.ok && esitJ(r.s, islem[ad].s)), kodlar(rA));
    ok("A4-P2 başkasının istek kimliği (aynı tam yetki, aynı gövde): altı uçta da M2426 «başka bir kullanıcıya ait», sonuç dönmez",
      hepsi(rB, (r) => kodu(r) === "M2426" && /başka bir kullanıcıya ait/.test(r.ileti || "") && !r.s), kodlar(rB));
    ok("A4-P3 ücret yetkisi olmayan kullanıcı başkasının istek kimliğiyle: altı uçta da 42501 (defter okunmadan)", hepsi(rC, (r) => kodu(r) === "42501"), kodlar(rC));
    // P4 — sahibinin yetkisi KISMEN kaldırılır (yalnız tanimla + gor): tamamla / ücretsiz / çözüm (sonucu sabit → tamamla) tekrarı 42501;
    // tanımla, kaldır (ücretli tanım → tanimla), öneri onayı hâlâ ilk sonucu alır.
    await yetki("m4-pa", { ucret: { tanimla: true, gor: true }, ...GOR(["tanimlar", "stok", "uretim", "cari"]) });
    const rK = await tekrar(PA);
    // P5 — ücret görme kaldırılır (tanimla, tamamla, ucretsiz_dogrula kalır): görme şartı olan uçlar 42501.
    await yetki("m4-pa", { ucret: { tanimla: true, ucretsiz_dogrula: true, tamamla: true }, ...GOR(["tanimlar", "stok", "uretim", "cari"]) });
    const rG = await tekrar(PA);
    // P6 — ücret yetkileri tamamen kaldırılır: altı uçta 42501.
    await yetki("m4-pa", GOR(["tanimlar", "stok", "uretim", "cari"]));
    const rS = await tekrar(PA);
    // P7 — belge (Üretim / Cari görüntüleme) kaldırılır, ücret yetkileri tam: işçilik uçları (tamamla / ücretsiz / çözüm) 42501.
    await yetki("m4-pa", { ucret: TAM.ucret });
    const rBl = await tekrar(PA);
    await yetki("m4-pa", TAM);
    const rGeri = await tekrar(PA);
    const d2 = await durum();
    const bekK = { tanimla: "ok", kaldir: "ok", tamamla: "42501", ucretsiz: "42501", cakisma: "42501", oneri: "ok" };
    const bekG = { tanimla: "42501", kaldir: "42501", tamamla: "ok", ucretsiz: "ok", cakisma: "42501", oneri: "42501" };
    const bekB = { tanimla: "ok", kaldir: "ok", tamamla: "42501", ucretsiz: "42501", cakisma: "42501", oneri: "ok" };
    const uy = (o2, bek) => hepsi(o2, (r, ad) => (bek[ad] === "ok" ? r.ok && esitJ(r.s, islem[ad].s) : kodu(r) === bek[ad]));
    ok("A4-P4 sahibinin yetkisi kısmen kaldırıldı (yalnız tanimla + gor): tamamla / ücretsiz / çözüm tekrarı 42501; tanımla, kaldır (ücretli tanım), öneri onayı ilk sonucu alır",
      uy(rK, bekK), kodlar(rK));
    ok("A4-P5 ücret görme kaldırıldı: görme şartı olan uçlar (tanımla, kaldır, çözüm, öneri) 42501; tamamla / ücretsiz (görme istemez) ilk sonucu alır", uy(rG, bekG), kodlar(rG));
    ok("A4-P6 ücret yetkileri tamamen kaldırıldı: altı uçta 42501 — eski sonucunu da alamaz", hepsi(rS, (r) => kodu(r) === "42501"), kodlar(rS));
    ok("A4-P7 Üretim / Cari görüntüleme kaldırıldı (ücret tam): işçilik uçları 42501, tanım uçları ilk sonucu alır; yetki geri verilince altı uç yine ilk sonucu alır",
      uy(rBl, bekB) && hepsi(rGeri, (r, ad) => r.ok && esitJ(r.s, islem[ad].s)), `${kodlar(rBl)} | geri: ${kodlar(rGeri)}`);
    ok("A4-P8 bütün tekrar / ret denemelerinden sonra tanım, istek defteri, işçilik izi ve kayıt içeriği AYNI (hiçbir denemede yeni kayıt yok)", d0 === d1 && d1 === d2, `${d0} | ${d1} | ${d2}`);
    // P9 — gövde sırası: altı yazma ucunda her yetki çağrısı defter okumasından önce (pg_get_functiondef).
    const sira = (await c.query(`select p.proname, strpos(pg_get_functiondef(p.oid), 'stk2_a4_istek(p') i, strpos(pg_get_functiondef(p.oid), 'public.stk2_yetki(') y
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f'
        and pg_get_functiondef(p.oid) like '%stk2_a4_istek(p%' and p.proname <> 'stk2_a4_istek' order by 1`)).rows;
    ok("A4-P9 gövde sırası: altı yazma ucunun hepsinde ilk yetki çağrısı istek defteri okumasından önce", sira.length === 6 && sira.every((x) => x.y > 0 && x.y < x.i),
      JSON.stringify(sira));
  } finally { await c.end(); }
}

async function grupD() {
  yaz("\n── D — A4 hata iletileri ücret / tutar taşımaz (kaynak taraması)");
  const sql = fs.readFileSync(M4, "utf8");
  const iletiler = [...sql.matchAll(/raise exception '([^']*(?:''[^']*)*)'([^;]*);/g)].map((m) => ({ metin: m[1], arg: m[2] }));
  const sizan = iletiler.filter((x) => /birim_ucret|tutar|v_ucret|\.b\b/.test(x.arg));
  ok("A4-D1 M4'teki hiçbir hata iletisinin argümanı ücret / tutar değeri değildir", iletiler.length > 20 && sizan.length === 0,
    `${iletiler.length} ileti; sızan ${JSON.stringify(sizan).slice(0, 200)}`);
}

(async () => {
  const bas = Date.now();
  yaz(`A4 dilim 1 sınaması — gruplar ${SECIM.join(",")} (A3 fikstürü + M4)`);
  try {
    await A3.hazirla();
    // A4 dilim 2 regresyonu: A4_M42=1 ile fikstüre M4-2 (hakediş taslağı) de kurulur — dilim 1 davranışı M4-2 kuruluyken aynı mı.
    if (process.env.A4_M42 || process.env.A4_M44) psql(A3.FIKS, ["-f", path.join(KOK, "stok-v2/model2/M4-2-hakedis-taslak.sql")]);
    // A4 dilim 4 regresyonu: A4_M44=1 ile M4-2 + M4-3 + M4-4 de kurulur — dilim 1 davranışı düzeltme paketi kuruluyken aynı mı.
    if (process.env.A4_M44) for (const f of ["M4-3-hakedis-onay.sql", "M4-4-hakedis-duzeltme.sql"]) psql(A3.FIKS, ["-f", path.join(KOK, "stok-v2/model2", f)]);
    const G = { K: grupK, G: grupG, E: grupE, B: grupB, T: grupT, A: grupA, S: grupS, R: grupR, Y: grupY, O: grupO, N: grupN, P: grupP, D: grupD };
    for (const g of SECIM) if (G[g]) await G[g]();
  } catch (e) {
    kal++; kalanlar.push("BEKLENMEYEN HATA");
    yaz(`✗ BEKLENMEYEN HATA — ${e.stack || e}`);
  } finally {
    if (!process.env.A4_TUT) A3.temizle();
  }
  yaz(`\nSONUÇ: ${gec} ✓ / ${kal} ✗ (${Math.round((Date.now() - bas) / 1000)} sn)`);
  if (kalanlar.length) yaz(`Kalanlar: ${kalanlar.join(", ")}`);
  process.exit(kal ? 1 : 0);
})();
