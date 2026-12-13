// A4 DİLİM 0 — SALT OKUR ÖLÇÜM (229 §8 dilim 0): eski istemci (1.744.485 yükleri) model 2 (sürüm 2) üretime işçilik yazabilir mi?
// YALNIZ YEREL PostgreSQL. Canlıya bağlanmaz; ürün kodu (src / SQL) DEĞİŞMEZ. Kaynak veritabanı: a3-sinama E grubunun A3_TUT=1 ile tutulan
// kopyası (ur-1 = yeni modelde başlatılmış ve iş verilmiş sürüm 2 üretim; ur-eski = sürüm 1 üretim, denetim satırı). Her ölçüm o kaynağın
// AYRI kopyasında yapılır, sonda silinir.
// Yükler istemcinin kendi saf işlevleriyle (test/erp.cjs: uretimTeslimSunucuYuku, paraFisiYuku) üretilir; yalnız ÜRT teslim yükündeki
// atama farkı (alt.uretim_atamalari) eski istemcinin göndereceği biçimde elle kurulur — sürüm 2 üretimde eski istemcinin göreceği atama
// zaten yok (stk2_atama'da), bu satır "bayat / kurgulanmış istek" denemesidir.
// Kullanım: node a4d0-olcum.js <kaynak_db>
const path = require("path");
const E = require(path.join(__dirname, "../erp.cjs"));
const { dbAc, dbSil, baglan, dene } = require("./ortak");

const KAYNAK = process.argv[2];
if (!KAYNAK) { console.error("kaynak veritabanı gerekli"); process.exit(2); }
const FASON = "per-a3-fp", USTA = "per-a3-1";
const yaz = (s) => console.log(s);
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
let no = 0;
const olusan = [];
const kopya = (ad) => { const db = `a4d0_${process.pid}_${ad}`.toLowerCase(); dbAc(db, KAYNAK); olusan.push(db); return db; };

function iscilikHareketi(uretimId, siparisNo, cariId, adet, ucret) {
  return { id: `hrk-a4d0-${++no}`, tarih: "2026-12-13", zaman: "2026-12-13T10:00:00.000Z", islemTipi: "İşçilik", yon: E.hareketYonu("İşçilik"),
    tutar: adet * ucret, odemeSekli: "Nakit", vade: "", defter: "Genel", siparisNo, fisNo: E.FIS_YER, uretimFisAdi: `${siparisNo}-Sınama kesim-İşçilik`,
    uretimId, urunAd: "ekr", renk: "Siyah", miktar: adet, birimFiyat: ucret, birim: "adet", aciklama: `Sınama kesim işçilik ücreti — ${adet} adet × ${ucret} ₺` };
}
// Eski istemcinin teslim yükü (079 uretimTeslimSunucuYuku): stok satırı yok, işçilik carisi var.
function urtYuku(uretimId, siparisNo, cariId, { alt = false, urunsuz = false } = {}) {
  const h = iscilikHareketi(uretimId, siparisNo, cariId, 4, 15);
  // urunsuz: 485 istemcisi bunu ÜRETMEZ (079:947 ve 080:515 urunAd'ı hep doldurur); yalnız elle kurulmuş yükün kapıdan geçip
  // geçmediğini görmek için ürün adı / renk / miktar boşaltılır.
  if (urunsuz) { delete h.urunAd; delete h.renk; delete h.miktar; delete h.birimFiyat; delete h.birim; }
  const { yuk } = E.uretimTeslimSunucuYuku({ siparis: { id: uretimId, siparisNo, model: "ekr", renk: "Siyah" }, prosesAdi: "Sınama kesim",
    atamaFisAdi: `${siparisNo}-Sınama kesim`, eskiStok: [], yeniStok: [], eskiCariler: [{ id: cariId, hareketler: [] }],
    yeniCariler: [{ id: cariId, hareketler: [h] }], eskiUretim: [], yeniUretim: [], eskiSiparisler: [], yeniSiparisler: [],
    kullaniciAd: "x", istek: `a4d0-urt-${process.pid}-${++no}` });
  if (alt) yuk.alt = { uretim_atamalari: { satirlar: [{ id: `ua-a4d0-${no}`, uretim_id: uretimId, proses: "Sınama kesim", miktar: 4 }], sil: [] } };
  yuk.istemci = { surum: "1.744.485" };
  return yuk;
}
// Elle İşçilik para fişi (Fişler / cari kartı yolu: 078 PARA_FIS_ONEKLERI "İşçilik" → "İŞ"), üretim bağıyla.
function isYuku(uretimId, cariId) {
  const yuk = E.paraFisiYuku({ fis: { tur: "İşçilik", onek: "İŞ", kaynak: "Cari" }, cariId, hareketler: [{ tarih: "2026-12-13", yon: E.hareketYonu("İşçilik"),
    tutar: 60, paraBirimi: "TRY", defter: "Genel", aciklama: "A4 dilim 0 ölçümü", islemTipi: "İşçilik", uretimId }],
    istek: `a4d0-is-${process.pid}-${++no}`, zaman: "2026-12-13T10:00:00.000Z", kullaniciAd: "x" }).yuk;
  yuk.istemci = { surum: "1.744.485" };
  return yuk;
}

async function oturum(c, eposta) {
  await c.query(`select set_config('request.jwt.claims', $1, true), set_config('request.headers', '{"x-atolye-surum":"1.744.485"}', true)`,
    [JSON.stringify({ role: "authenticated", email: eposta, sub: "00000000-0000-0000-0000-0000000000d0" })]);
  await c.query("set local role authenticated");
}
const say = async (c, sql) => (await c.query(sql)).rows[0].n;
const durum = async (c) => ({
  car: await say(c, "select count(*)::int n from car_hareket"),
  carUr1: await say(c, "select count(*)::int n from car_hareket where uretim_id = 'ur-1'"),
  fis: await say(c, "select count(*)::int n from stk_fis"),
  ata: await say(c, "select count(*)::int n from uretim_atamalari where uretim_id = 'ur-1'"),
});

async function olc(ad, eposta, govde) {
  const db = kopya(ad), c = await baglan(db);
  try {
    const once = await durum(c);
    await c.query("begin");
    if (eposta) await oturum(c, eposta);
    const r = await govde(c);
    await c.query(r.ok ? "commit" : "rollback");
    const sonra = await durum(c);
    const sonuc = r.ok ? "KABUL" : `RET ${r.kod || ""}`.trim();
    yaz(`${ad.padEnd(4)} ${sonuc.padEnd(12)} car_hareket ${once.car}→${sonra.car} (ur-1: ${once.carUr1}→${sonra.carUr1}) stk_fis ${once.fis}→${sonra.fis} uretim_atamalari(ur-1) ${once.ata}→${sonra.ata}`
      + (r.ok ? "" : ` — ${kisa(r.ileti, 220)}`));
    return { r, once, sonra };
  } finally { await c.end(); }
}

(async () => {
  yaz(`A4 dilim 0 — eski yolun model 2 üretime işçilik yazma ölçümü (kaynak ${KAYNAK}; istemci yükleri 1.744.485 biçiminde)`);
  const Y = "m3yonetici@atolye.local", U = "m3uretim@atolye.local";
  try {
    const kes = (y) => (c) => dene(c, "select fis_kes($1::jsonb) r", [JSON.stringify(y)]);
    await olc("Y1", Y, kes(urtYuku("ur-1", "SNM-1", FASON, { alt: true })));
    await olc("Y2", Y, kes(urtYuku("ur-1", "SNM-1", FASON)));
    await olc("Y2b", Y, kes(urtYuku("ur-1", "SNM-1", FASON, { urunsuz: true })));
    await olc("Y2bu", U, kes(urtYuku("ur-1", "SNM-1", USTA, { urunsuz: true })));
    await olc("Y2u", U, kes(urtYuku("ur-1", "SNM-1", USTA)));
    await olc("Y3", Y, kes(isYuku("ur-1", FASON)));
    await olc("Y3u", U, kes(isYuku("ur-1", USTA)));
    await olc("Y4", Y, kes(urtYuku("ur-eski", "SNM-E1", FASON)));
    await olc("Y4b", Y, kes(urtYuku("ur-eski", "SNM-E1", FASON, { urunsuz: true })));
    // Y6: atölye içi bölüm tahakkuku (079:913-917, 080:487) cariye değil üretim satırının ek.bolumTahakkuklari alanına yazılır;
    // 485 bunu fiş dışında, üretim ana satırı güncellemesiyle gönderir. Model 2 üretime bu alan yazılabiliyor mu?
    const tah = (ur) => (c) => dene(c, `update uretim set ek = coalesce(ek, '{}'::jsonb) || '{"bolumTahakkuklari":[{"atamaId":"a4d0","proses":"Sınama kesim","adet":4,"ucret":15,"tutar":60}]}'::jsonb where id = '${ur}' returning id`);
    await olc("Y6", Y, tah("ur-1"));
    await olc("Y6u", U, tah("ur-1"));
    await olc("Y5", Y, (c) => dene(c, `insert into car_hareket (id, cari_id, tarih, yon, tutar, para_birimi, defter, fis_no, uretim_id, aciklama, ek)
      values ('hrk-a4d0-dogrudan', '${FASON}', '2026-12-13', 'Alacak', 60, 'TRY', 'Genel', 'ÜRT-x', 'ur-1', 'doğrudan', '{"islemTipi":"İşçilik"}')`));
    await olc("Y5s", null, (c) => dene(c, `insert into car_hareket (id, cari_id, tarih, yon, tutar, para_birimi, defter, fis_no, uretim_id, aciklama, ek)
      values ('hrk-a4d0-sahip', '${FASON}', '2026-12-13', 'Alacak', 60, 'TRY', 'Genel', 'ÜRT-x', 'ur-1', 'sahip bağlantısı', '{"islemTipi":"İşçilik"}')`));
  } catch (e) {
    yaz(`BEKLENMEYEN HATA — ${e.stack || e}`);
  } finally {
    for (const db of olusan.reverse()) { try { dbSil(db); } catch (e) { yaz(`(silinemedi ${db})`); } }
  }
})();
