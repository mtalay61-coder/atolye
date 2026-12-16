// 7b-1 İLK YAZMA ÖLÇÜMÜ — `car_hareket` tutar / ek tutar anahtarları (240 §19.3 madde 1; 238 §2.2 (i)–(v)) — YALNIZ YEREL PostgreSQL.
// Kullanıcı (16 Aralık): "240'ta kararlaştırılan 7b-1'in ilk yazma ölçümüne geç: cari hareketindeki eksik/null tutar ve ek alanların eski fiş,
// bekleyen tekrar, hakediş ve düzeltme yollarındaki etkisini ölç. Henüz mali okumayı kapatma."
// Bu betik HİÇBİR şeyi değiştirmez / düzeltmez: yalnız ölçer. Okuma kapanmadı; yazma bekçisi yok (7b-1 sonraki adımı). Canlıya bağlanmaz.
// Fikstür: a4d-sinama (A3 + M4 + M4-2 + M4-3 + M4-4) + M4-5 + M4-5b + M7-0b1 (şablon M2_SABLON, varsayılan den210_m70a: M7-0a içinde).
// Üç kaynak satır (her biri gerçek sunucu yolundan doğar):
//   R1 ESKİ FİŞ   : model 1 `fis_kes` (aile para; istemcinin üretilmiş yükü test/model2/eski-yol-yuk.json `para`, ek'e resmiTutar / matrah / kdvTutari konur)
//   R2 HAKEDİŞ    : M4-3 `stk2_hakedis_onayla` (teslim → taslak → onay) — cari satırı sunucu yazar
//   R3 DÜZELTME   : M4-4 `stk2_hakedis_duzeltme_kesinlestir` (miktar_eksi) — cari satırı sunucu yazar
// Her satıra iki kullanıcıyla (Yönetici; cari kaydetme yetkili Personel) aynı denemeler:
//   W1 car_yaz tam satır, `tutar` ANAHTARI YOK          W2 car_yaz `tutar: null`          W3 car_yaz `tutar` aynı, `ek: {}` (ek tutar anahtarları yok)
//   W4 car_yaz farklı tutar                             W5 car_yaz satırın BUGÜNKÜ hâli aynen (bekleyen tekrar — değişiklik yok)
//   W6 doğrudan REST benzeri UPDATE car_hareket (authenticated rolüyle) `tutar = null` / `ek = '{}'`
// Ek: R1 için `fis_kes` BEKLEYEN TEKRARI (aynı istek, tutar anahtarı silinmiş) ve aynı satır kimliğiyle YENİ istek; R2 / R3 için aynı istekle
// onay / kesinleştirme tekrarı (yüke `tutar: 0` eklenmiş). Her denemede satırın (tutar, ek, aciklama, iptal, defter, yon) önce / sonra hâli
// ve car_hareket + stk_fis + kas_hareket tablolarının md5'i karşılaştırılır.
process.env.A3_M4 = "1";
if (!process.env.M2_SABLON) process.env.M2_SABLON = "den210_m70a";
const path = require("path");
const fs = require("fs");
const O = require("./ortak");
const A3 = require("./a3-sinama");
const D = require("./a4d-sinama");
const { psql } = O;
const { ist, kodu, deger, tek, KUL, subOf } = A3;
const KOK = path.join(__dirname, "../..");

const satirlar = [];
const yaz = (s) => console.log(s);
let gec = 0, kal = 0;
function ok(kod, kosul, ayrinti = "") { if (kosul) gec++; else kal++; yaz(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + ayrinti : ""}`); }
const kisa = (s, n = 140) => String(s == null ? "" : s).replace(/psql:[^ ]*: /g, "").replace(/\s+/g, " ").slice(0, n);

// Ölçüm kullanıcısı: Yönetici değil, cari kaydetme yetkili (car_yaz'ın `stk_yetki(... 'kaydetme')` kapısını geçer). Uydurma e-posta.
const CK = "m7b1cari@atolye.local";
async function kullaniciEkle(c) {
  const k = [{ id: "m7b1-cari", kullaniciAdi: "m7b1cari", eposta: CK, rol: "Personel", yetkiler: { cari: { goruntuleme: true, kaydetme: true } } }];
  await c.query("update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(k)]);
}
const SATIR_SQL = "select jsonb_build_object('tutar', trim_scale(tutar)::text, 'ek', ek, 'aciklama', aciklama, 'iptal', iptal, 'defter', defter, 'yon', yon, 'fis_id', fis_id) j from car_hareket where id = $1";
const TAB_SQL = `select md5(coalesce((select string_agg(to_jsonb(x)::text, chr(10) order by x.id) from car_hareket x), '')) || md5(coalesce((select string_agg(to_jsonb(x)::text, chr(10) order by x.id) from stk_fis x), ''))
  || md5(coalesce((select string_agg(to_jsonb(x)::text, chr(10) order by x.id) from kas_hareket x), '')) m`;

// car_yaz satırı: car_hareket satırını car_yaz'ın okuduğu biçime çevirir (038 cariV2Yuku ile aynı sütun adları).
async function carSatiri(c, id) {
  const r = (await c.query("select id, cari_id, tarih, zaman, yon, tutar::float8 tutar, para_birimi, odeme_sekli, vade, defter, fis_no, siparis_no, uretim_id, urun_ad, renk, aciklama, ek from car_hareket where id = $1", [id])).rows[0];
  if (!r) throw new Error("satır yok: " + id);
  return r;
}

async function dene(X, etiket, kaynakId, eposta, f) {
  const c = X.c;
  const once = await tek(c, SATIR_SQL, [kaynakId]); const tOnce = await deger(c, TAB_SQL);
  let r;
  try { r = await f(); } catch (e) { r = { ok: false, kod: "THROW", ileti: e.message }; }
  const sonra = await tek(c, SATIR_SQL, [kaynakId]); const tSonra = await deger(c, TAB_SQL);
  const satirAyni = JSON.stringify(once.j) === JSON.stringify(sonra.j);
  const kayip = [];
  if (once.j.tutar !== sonra.j.tutar) kayip.push(`tutar ${once.j.tutar}→${sonra.j.tutar}`);
  for (const a of Object.keys(once.j.ek || {})) if (JSON.stringify((once.j.ek || {})[a]) !== JSON.stringify((sonra.j.ek || {})[a])) kayip.push(`ek.${a} ${JSON.stringify(once.j.ek[a])}→${JSON.stringify((sonra.j.ek || {})[a])}`);
  if (once.j.iptal !== sonra.j.iptal) kayip.push(`iptal ${once.j.iptal}→${sonra.j.iptal}`);
  const sonuc = r.ok ? "kabul" : `ret ${kodu(r)}`;
  satirlar.push({ etiket, kullanici: eposta === KUL.yon ? "Yönetici" : "cari kaydetme", sonuc, ileti: r.ok ? "" : kisa(r.ileti, 110), satirAyni, tabloAyni: tOnce === tSonra, kayip });
  yaz(`  · ${etiket} [${eposta === KUL.yon ? "Yönetici" : "cari kaydetme"}]: ${sonuc}${r.ok ? "" : " «" + kisa(r.ileti, 110) + "»"} · satır ${satirAyni ? "AYNI" : "DEĞİŞTİ (" + kayip.join(", ") + ")"} · tablolar ${tOnce === tSonra ? "aynı" : "değişti"}`);
  return { r, satirAyni, tabloAyni: tOnce === tSonra, kayip };
}

// Doğrudan UPDATE (REST PATCH benzeri): authenticated rolü + jwt, oturumSql ile.
const guncelle = (c, eposta, id, set) => D.oturumSql(c, eposta, `update car_hareket set ${set} where id = $1`, [id]);

async function wSerisi(X, ad, id, eposta) {
  const c = X.c;
  const tam = await carSatiri(c, id);
  const kopya = () => JSON.parse(JSON.stringify(tam));
  const cy = (s) => D.fn(c, eposta, "car_yaz", { satirlar: [s], iptal: [] });
  const R = {};
  { const s = kopya(); delete s.tutar; R.W1 = await dene(X, `${ad} W1 car_yaz tutar anahtarı yok`, id, eposta, () => cy(s)); }
  { const s = kopya(); s.tutar = null; R.W2 = await dene(X, `${ad} W2 car_yaz tutar null`, id, eposta, () => cy(s)); }
  { const s = kopya(); s.ek = {}; R.W3 = await dene(X, `${ad} W3 car_yaz ek {} (tutar aynı)`, id, eposta, () => cy(s)); }
  { const s = kopya(); s.tutar = Number(tam.tutar) + 1; R.W4 = await dene(X, `${ad} W4 car_yaz farklı tutar`, id, eposta, () => cy(s)); }
  { const s = kopya(); R.W5 = await dene(X, `${ad} W5 car_yaz aynı satır (bekleyen tekrar, değişiklik yok)`, id, eposta, () => cy(s)); }
  R.W6a = await dene(X, `${ad} W6a doğrudan UPDATE tutar = null`, id, eposta, () => guncelle(c, eposta, id, "tutar = null"));
  R.W6b = await dene(X, `${ad} W6b doğrudan UPDATE ek = '{}'`, id, eposta, () => guncelle(c, eposta, id, "ek = '{}'::jsonb"));
  return R;
}

if (require.main === module) (async () => {
  const bas = Date.now();
  yaz(`7b-1 ilk yazma ölçümü — car_hareket tutar / ek (şablon ${process.env.M2_SABLON}; A3 fikstürü + M4 + M4-2 + M4-3 + M4-4 + M4-5 + M4-5b + M7-0b1)`);
  let X;
  try {
    await A3.hazirla({ m7Ertele: true });
    for (const f of [D.M42, D.M43, D.M44, path.join(KOK, "stok-v2/model2/M4-5-s3-butunluk.sql"), path.join(KOK, "stok-v2/model2/M4-5b-pasif-varyant.sql")]) psql(A3.FIKS, ["-f", f]);
    process.env.M7_EK = "1";
    { const n = O.m7Kur(A3.FIKS); yaz(`#${n}`); }
    // M7B1_SATIR=1: fis_satir_koru tablo ayrımı (M7b1) fikstüre kurulur — aynı ölçüm "sonra" hâliyle (önkoşul: den210 gövdesi).
    if (process.env.M7B1_SATIR) { psql(A3.FIKS, ["-f", path.join(KOK, "stok-v2/model2/M7b1-fis-satir-koru.sql")]); yaz("# [M7b1 fis_satir_koru tablo ayrımı KURULU]"); }
    X = await D.kopyaH("m7b1");
    const c = X.c;
    await kullaniciEkle(c);
    const ayar = await tek(c, "select fis_aktif, min_istemci_surum, public.fis_kural_aktif() kural from stk_ayar where id = 'tekil'");
    yaz(`# stk_ayar: fis_aktif ${ayar.fis_aktif} · min_istemci_surum ${ayar.min_istemci_surum} · fis_kural_aktif ${ayar.kural}`);
    const haklar = (await c.query("select privilege_type p from information_schema.role_table_grants where table_schema = 'public' and table_name = 'car_hareket' and grantee = 'authenticated' order by 1")).rows.map((x) => x.p);
    yaz(`# authenticated rolünün car_hareket tablo hakları: ${JSON.stringify(haklar)}`);

    // ── R1 ESKİ FİŞ (model 1 fis_kes, aile para) ──
    const YUK = JSON.parse(fs.readFileSync(path.join(__dirname, "eski-yol-yuk.json"), "utf8"));
    const paraYuk = (n, satirId) => {
      const y = JSON.parse(JSON.stringify(YUK.para).split("«N»").join(String(n)));
      y.cari.satirlar[0].id = satirId;
      // Seçim: miktar / birimFiyat konunca satır "mal taşıyan cari satırı" sayılır ve D1'de eski yol reddeder (M2080, ilk koşu) — R1 bağımsız
      // mali işlemdir; ek'e tutar taşıyan mali anahtarlar konur (resmiTutar / matrah / kdvTutari).
      Object.assign(y.cari.satirlar[0].ek, { resmiTutar: 10, matrah: 10, kdvOrani: 0, kdvTutari: 0 });
      return y;
    };
    const r1id = `hrk-m7b1-${ist("r1")}`;
    const y1 = paraYuk(`m7b1-${ist("n")}`, r1id);
    const k1 = await D.fn(c, KUL.yon, "fis_kes", y1);
    yaz(`# R1 eski fiş: fis_kes ${k1.ok ? "kabul" : "ret " + kodu(k1) + " " + kisa(k1.ileti)} · satır ${JSON.stringify((await tek(c, SATIR_SQL, [r1id])) || null).slice(0, 300)}`);
    if (!k1.ok) throw new Error("R1 kurulamadı");

    // ── R2 HAKEDİŞ ──
    const T = await X.kesinTeslim(2);
    const r2 = await tek(c, "select m.car_hareket_id id from stk2_hakedis h join stk2_mali_fis m on m.id = h.mali_fis_id where h.id = $1", [T.H[0].h]);
    yaz(`# R2 hakediş: ${r2.id} · ${JSON.stringify((await tek(c, SATIR_SQL, [r2.id])).j).slice(0, 300)}`);

    // ── R3 DÜZELTME ──
    const T3 = await X.kesinTeslim(2);
    const dz = await X.hzOk({ tur: "miktar_eksi", kalemler: [{ kaynak_satir_id: T3.H[0].satir, miktar: 1 }] });
    const ky = await X.kYuk(dz); const kk = await D.fn(c, D.K.on, "stk2_hakedis_duzeltme_kesinlestir", ky);
    if (!kk.ok) throw new Error("R3 kesinleştirme: " + kodu(kk) + " " + kk.ileti);
    const r3 = (await X.mdf(dz))[0];
    yaz(`# R3 düzeltme: ${r3.car_hareket_id} · ${JSON.stringify((await tek(c, SATIR_SQL, [r3.car_hareket_id])).j).slice(0, 300)}`);

    // ── R0 FİŞSİZ ESKİ SATIR (fiş defteri öncesinden kalan / göç; fis_id boş). Uydurma kurulum: tetikleyiciler kapalı (a4d `cariSatir` ile
    // aynı yöntem) — yalnız ölçüm için; gerçek kurulumda bu satırlar eski istemcinin yazdığı hâlleriyle durur.
    const r0id = `car-m7b1-eski-${ist("r0")}`;
    await c.query("begin"); await c.query("set local session_replication_role = replica");
    await c.query(`insert into car_hareket (id, cari_id, tarih, zaman, yon, tutar, para_birimi, defter, aciklama, ek) values ($1, 'inc-musteri', $2, '09:00', 'Borç', 10, 'TRY', 'Genel', 'm7b1 eski satır', $3)`,
      [r0id, X.bugun, { resmiTutar: 10, birimFiyat: 5, miktar: 2, kdvTutari: 0 }]);
    await c.query("commit");
    yaz(`# R0 fişsiz eski satır: ${r0id} · ${JSON.stringify((await tek(c, SATIR_SQL, [r0id])).j)}`);
    const kaynak = { R0: r0id, R1: r1id, R2: r2.id, R3: r3.car_hareket_id };
    for (const [ad, id] of Object.entries(kaynak)) {
      yaz(`\n■ ${ad} ${ad === "R0" ? "FİŞSİZ ESKİ SATIR" : ad === "R1" ? "ESKİ FİŞ" : ad === "R2" ? "HAKEDİŞ" : "DÜZELTME"}`);
      for (const e of [KUL.yon, CK]) await wSerisi(X, ad, id, e);
    }

    // ── Yol tekrarları ──
    yaz("\n■ Yol tekrarları (bekleyen defter / yanıt kaybı tekrarı)");
    { const y = JSON.parse(JSON.stringify(y1)); delete y.cari.satirlar[0].tutar; delete y.fis.tutar;
      await dene(X, "R1 fis_kes AYNI istek tekrarı, satır + fiş tutarı anahtarı silinmiş", r1id, KUL.yon, () => D.fn(c, KUL.yon, "fis_kes", y)); }
    { const y = JSON.parse(JSON.stringify(y1)); y.cari.satirlar[0].tutar = null;
      await dene(X, "R1 fis_kes AYNI istek tekrarı, satır tutarı null", r1id, KUL.yon, () => D.fn(c, KUL.yon, "fis_kes", y)); }
    { const y = paraYuk(`m7b1-${ist("n2")}`, r1id); delete y.cari.satirlar[0].tutar; y.cari.satirlar[0].ek = {};
      await dene(X, "R1 fis_kes YENİ istek, AYNI satır kimliği, tutar anahtarı yok + ek {}", r1id, KUL.yon, () => D.fn(c, KUL.yon, "fis_kes", y)); }
    { const y = paraYuk(`m7b1-${ist("n3")}`, r1id); y.cari.satirlar[0].tutar = 0;
      await dene(X, "R1 fis_kes YENİ istek, AYNI satır kimliği, tutar 0", r1id, CK, () => D.fn(c, CK, "fis_kes", y)); }
    { const y = JSON.parse(JSON.stringify(await X.hOnayYuk(T.H[0].h).catch(() => ({ hakedis_id: T.H[0].h, surum: 1 })))); y.tutar = 0;
      await dene(X, "R2 stk2_hakedis_onayla (onaylanmış hakediş) yeniden, yükte tutar 0", r2.id, D.K.on, () => D.fn(c, D.K.on, "stk2_hakedis_onayla", y)); }
    { const y = { ...ky, tutar: 0 };
      await dene(X, "R3 stk2_hakedis_duzeltme_kesinlestir AYNI istek tekrarı, yükte tutar 0", r3.car_hareket_id, D.K.on, () => D.fn(c, D.K.on, "stk2_hakedis_duzeltme_kesinlestir", y)); }

    const kuralAcikSay = satirlar.length;
    // ── KURAL KAPALI evresi (yalnız gözlem; Ö-K1 / Ö-K2'ye girmez): fiş kuralı (`fis_kural_aktif`) min_istemci_surum boşken ve fis_aktif
    // false iken kapalıdır — eski yol açık. Kurulumların hepsinde sürüm kapısının dolu olduğu bu betikte ölçülmez; bu evre o durumda
    // car_yaz'ın aynı denemelere ne yaptığını gösterir (sınama kopyasında stk_ayar değiştirilir).
    await c.query("update stk_ayar set min_istemci_surum = null where id = 'tekil'");
    yaz(`\n■ KURAL KAPALI (min_istemci_surum boş; fis_kural_aktif ${await deger(c, "select public.fis_kural_aktif()")}) — R0 / R1 / R2 / R3, Yönetici`);
    for (const [ad, id] of Object.entries(kaynak)) await wSerisi(X, `KK-${ad}`, id, KUL.yon);
    await c.query("update stk_ayar set min_istemci_surum = $1 where id = 'tekil'", [ayar.min_istemci_surum]);
    const kkSatir = satirlar.splice(kuralAcikSay);

    // ── Özet ölçütler (yalnız ölçüm; düzeltme yapılmadı) ──
    yaz("");
    const kayipli = satirlar.filter((s) => s.kayip.length);
    ok("Ö-K1 hiçbir denemede car_hareket tutarı / ek tutar anahtarı / iptal durumu DEĞİŞMEDİ (veri kaybı = 0)", kayipli.length === 0,
      kayipli.map((s) => `${s.etiket} [${s.kullanici}]: ${s.kayip.join(", ")}`).join(" | "));
    const yarim = satirlar.filter((s) => !s.r && false);
    const tabloDegisen = satirlar.filter((s) => !s.tabloAyni && s.sonuc !== "kabul");
    ok("Ö-K2 reddedilen her denemede car_hareket + stk_fis + kas_hareket aynı (yarım kayıt yok)", tabloDegisen.length === 0, tabloDegisen.map((s) => s.etiket).join(" | "));
    const kabulDegisen = satirlar.filter((s) => s.sonuc === "kabul" && !s.satirAyni);
    yaz(`# kabul edilip kaynak satırı DEĞİŞTİREN denemeler: ${kabulDegisen.length ? kabulDegisen.map((s) => `${s.etiket} [${s.kullanici}]`).join(" | ") : "yok"}`);
    yaz(`# kabul edilen denemeler (satır aynı): ${satirlar.filter((s) => s.sonuc === "kabul" && s.satirAyni).map((s) => `${s.etiket} [${s.kullanici}]`).join(" | ") || "yok"}`);
    yaz(`# KURAL KAPALI evresi: ${kkSatir.length} deneme; satırı DEĞİŞTİREN: ${kkSatir.filter((s) => !s.satirAyni).map((s) => `${s.etiket}: ${s.kayip.join(", ")}`).join(" | ") || "yok"}`);
    yaz("\nÖZET TABLO (etiket · kullanıcı · sonuç · satır · tablolar)");
    for (const s of satirlar) yaz(`  ${s.etiket} · ${s.kullanici} · ${s.sonuc} · ${s.satirAyni ? "satır aynı" : "satır DEĞİŞTİ " + s.kayip.join(", ")} · ${s.tabloAyni ? "tablolar aynı" : "tablolar değişti"}${s.ileti ? " · «" + s.ileti + "»" : ""}`);
  } catch (e) {
    kal++; yaz(`✗ BEKLENMEYEN HATA — ${e.stack || e}`);
  } finally {
    if (X) await X.c.end().catch(() => {});
    if (!process.env.A4_TUT) A3.temizle();
  }
  yaz(`\nSONUÇ: ${gec} ✓ / ${kal} ✗ (${Math.round((Date.now() - bas) / 1000)} sn)`);
  process.exit(kal ? 1 : 0);
})();
