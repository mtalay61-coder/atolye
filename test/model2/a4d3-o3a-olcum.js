// A4 DİLİM 3 — Ö-3a ÖLÇÜMÜ (233 §1, K3-6): bugünkü İşçilik cari satırı sunucuda TAM OLARAK nasıl duruyor (defter, KDV, yön, tutar,
// ödeme şekli, fiş başlığı)? Karar "eski davranış otomatik doğru kabul edilmez" (kullanıcı, K3-6) — bu betik yalnız ÖLÇER, öneri yazmaz.
// YALNIZ YEREL PostgreSQL; canlıya bağlanmaz; ürün kodu değişmez. Her ölçüm şablonun AYRI kopyasında, sonda silinir.
// Yükler istemcinin kendi saf işlevleriyle (test/erp.cjs) kurulur:
//   V1/V2 — teslimin ÜRT fişi (079 `uretimTeslimSunucuYuku`; İşçilik satırı fişin cari ayağı). V1 satır defteri Genel, V2 Resmi
//           (Tanımlar `iscilikDefteri` = Resmi seçilmiş firma; 079:942 `iscilikDefteri`). Fiş başlığı 079:55'te sabit "Genel".
//   V3/V4 — elle "İŞ" para fişi (078 `paraFisiYuku`, önek `PARA_FIS_ONEKLERI.İşçilik`). Bugünkü istemcide bu yükü kuran ekran YOK
//           (cari kartı yalnız Alış / Satış / Ödeme / Tahsilat / Ürünsüz kayıt sunar; 265:1505-1540); 1.744.485'in yükünü elle kurmak gerekir.
//           V4 satıra `kdvOrani: 20` koyar: sunucunun KDV'yi kendisi hesaplayıp hesaplamadığı görülsün.
// Üretim bağı YOK (uretimId boş): model 2 üretime eski yoldan işçilik zaten M2401–M2403 ile kapalı (dilim 1); burada yalnız yazıcının
// satırı nasıl sakladığı ölçülür. İstemci sürümü 1.744.485 (canlı istemci; sürüm kapısı AT001 için başlık + yük). Oturum: şablondaki Yönetici kullanıcısı (e-posta yazdırılmaz).
// Kullanım: node a4d3-o3a-olcum.js [şablon=den210_208]
const path = require("path");
const E = require(path.join(__dirname, "../erp.cjs"));
const { dbAc, dbSil, baglan } = require("./ortak");

const SABLON = process.argv[2] || "den210_208";
const yaz = (s) => console.log(s);
let no = 0;

function iscilikSatiri(cariId, defter, ek = {}) {
  return { id: `hrk-o3a-${process.pid}-${++no}`, tarih: "2026-12-14", zaman: "2026-12-14T10:00:00.000Z", islemTipi: "İşçilik",
    yon: E.hareketYonu("İşçilik"), tutar: 60, odemeSekli: "Nakit", vade: "", defter, siparisNo: "O3A-1", fisNo: E.FIS_YER,
    uretimFisAdi: "O3A-1-Sınama kesim-İşçilik", urunAd: "o3a", renk: "Siyah", miktar: 4, birimFiyat: 15, birim: "adet",
    aciklama: "Sınama kesim işçilik ücreti — 4 adet × 15 ₺", ...ek };
}
function urtYuku(cariId, defter) {
  const h = iscilikSatiri(cariId, defter);
  const { yuk } = E.uretimTeslimSunucuYuku({ siparis: { id: null, siparisNo: "O3A-1", model: "o3a", renk: "Siyah" }, prosesAdi: "Sınama kesim",
    atamaFisAdi: "O3A-1-Sınama kesim", eskiStok: [], yeniStok: [], eskiCariler: [{ id: cariId, hareketler: [] }],
    yeniCariler: [{ id: cariId, hareketler: [h] }], eskiUretim: [], yeniUretim: [], eskiSiparisler: [], yeniSiparisler: [],
    kullaniciAd: "x", istek: `o3a-urt-${process.pid}-${++no}` });
  yuk.istemci = { surum: "1.744.485" };
  return yuk;
}
function isYuku(cariId, defter, ek = {}) {
  const yuk = E.paraFisiYuku({ fis: { tur: "İşçilik", onek: E.paraFisOneki("İşçilik"), kaynak: "Cari kartı" }, cariId,
    hareketler: [{ tarih: "2026-12-14", yon: E.hareketYonu("İşçilik"), tutar: 60, paraBirimi: "TRY", defter, odemeSekli: "Nakit",
      aciklama: "Ö-3a ölçümü", islemTipi: "İşçilik", ...ek }],
    istek: `o3a-is-${process.pid}-${++no}`, zaman: "2026-12-14T10:00:00.000Z", kullaniciAd: "x" }).yuk;
  return { ...yuk, istemci: { surum: "1.744.485" } };
}

async function olc(ad, kur) {
  const db = `o3a_${process.pid}_${ad}`.toLowerCase();
  dbAc(db, SABLON);
  const c = await baglan(db);
  try {
    const eposta = (await c.query(`select x->>'eposta' e from tanimlar, jsonb_array_elements(veri->'kullanicilar') x where x->>'rol' = 'Yönetici' limit 1`)).rows[0].e;
    const cariId = (await c.query("select id from cariler order by id limit 1")).rows[0].id;
    const yuk = kur(cariId);
    await c.query("begin");
    await c.query(`select set_config('request.jwt.claims', $1, true), set_config('request.headers', '{"x-atolye-surum":"1.744.485"}', true)`, [JSON.stringify({ role: "authenticated", email: eposta, sub: "00000000-0000-0000-0000-0000000003a0" })]);
    await c.query("set local role authenticated");
    let r;
    try { r = (await c.query("select public.fis_kes($1::jsonb) r", [JSON.stringify(yuk)])).rows[0].r; await c.query("commit"); }
    catch (e) { await c.query("rollback"); yaz(`${ad} RET ${e.code} — ${String(e.message).slice(0, 200)}`); return; }
    const f = (await c.query(`select onek, tur, aile, defter, kdv, tutar, kur, para_birimi, (olusturan is not null) olusturan_var from stk_fis where id = $1`, [r.fisNo])).rows[0];
    const h = (await c.query(`select yon, tutar, defter, odeme_sekli, para_birimi, (fis_no = $1) fisno_fis, (fis_id = $1) fisid_fis, tarih,
        ek->>'islemTipi' islem, ek->>'kdvOrani' kdv_orani, ek->>'kdvTutari' kdv_tutari, ek->>'matrah' matrah, ek->>'miktar' miktar, ek->>'birimFiyat' bf
        from car_hareket where cari_id = $2`, [r.fisNo, cariId])).rows;
    yaz(`${ad} KABUL fiş önek=${f.onek} tür=${f.tur} aile=${f.aile} başlık.defter=${f.defter} başlık.kdv=${f.kdv} başlık.tutar=${f.tutar} kur=${f.kur} pb=${f.para_birimi} oluşturan=${f.olusturan_var ? "var" : "YOK"}`);
    h.forEach((x, i) => yaz(`${ad}   satır${i + 1} yön=${x.yon} tutar=${x.tutar} defter=${x.defter} ödeme=${x.odeme_sekli} pb=${x.para_birimi} fis_no=fiş:${x.fisno_fis} fis_id=fiş:${x.fisid_fis}`
      + ` tarih=${x.tarih} işlem=${x.islem} kdvOrani=${x.kdv_orani} kdvTutarı=${x.kdv_tutari} matrah=${x.matrah} miktar=${x.miktar} birimFiyat=${x.bf}`));
    if (!h.length) yaz(`${ad}   cari satırı YOK`);
  } finally { await c.end(); dbSil(db); }
}

(async () => {
  yaz(`A4 dilim 3 — Ö-3a: İşçilik cari satırının sunucudaki biçimi (şablon ${SABLON}; yükler istemci işlevleriyle)`);
  await olc("V1", (cari) => urtYuku(cari, "Genel"));
  await olc("V2", (cari) => urtYuku(cari, "Resmi"));
  await olc("V3", (cari) => isYuku(cari, "Genel"));
  await olc("V4", (cari) => isYuku(cari, "Genel", { kdvOrani: 20 }));
  yaz("BITTI");
})().catch((e) => { console.error(e); process.exit(1); });
