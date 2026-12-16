// 7b-1 devamı — AYNI CARİ TUTARININ ÖTEKİ YOLLARI: SUNUCU ÖLÇÜMÜ (M7b1-fk; yalnız yerel PG — bayrak YALNIZ bu sınama kopyasında açılır).
// Plan: wplan stok-v2/tasarim/240 §24.7, §25. Taban: depodan yeniden üretilmiş, farkları belgeli yerel taban (den210y_m7d = den210y_m7c +
// M7b1-fk; canlıya bütünüyle hizalı DEĞİL). Kullanıcı (16 Aralık): "Aynı mali tutarın açık kalan yollarını kapat: stk_fis, kasa, fiş
// defteri ve tekil belge. Yetkili kullanıcının fiş defteri çalışmaya devam etsin. Cari ve ilgili alış/satış görme izinlerinin birlikte
// aranması korunsun." + "eski_cari_hareketleri kör yazmasının maskeleme altında değer kaybettirip kaybettirmediğini hedefli ölç; okumayı
// kapatmadan yazma güvenliğini doğrula" + günlük "ilk iki noktadan kesme" güvence sayılmaz.
//
// YÖNTEM (K12 deseni): değeri bilinen tohumlar fiş başlığına (stk_fis), kasa hareketine (kas_hareket.veri), çeke (kas_cek.veri), eski fiş
// defterine (lst_kayit 'fis_defteri'), eski cari tablosuna ve günlüğe konur; her rol her yoldan okur; YANIT GÖVDESİNDE rolün görmemesi
// gereken tohum aranır. Yetkili rolün yanıtı maskesiz tabanla (postgres) KARŞILAŞTIRILIR (işlev: fiş defteri çalışmaya devam eder mi).
// ROLLER (K12 ile aynı): yon, cg (yalnız cari görüntüleme), c, ca, cs, cas, as (cariGor YOK), anon.
// KAYITLAR → görmek için gereken izin (S-3; mg_cari_satir_gorur / mg_defter_kaydi_gorur):
//   SF1 stok satış fişi → c∧s · AF1 stok alış → c∧a · TH1 para tahsilat → c · SY1 stok fişi başka önek, carisiz → c∧a∧s
//   k1 kasa (TH1) → c · k2 kasa (SF1) → c∧s · k3 kasa fişsiz → c · çek q1 → c
//   d1 defter 'Satış' → c∧s · d2 defter 'Alış' → c∧a · d3 defter 'Sayım' → c∧a∧s · e1 eski fişsiz → c · e2 eski (SF1) → c∧s
// GRUPLAR: K bayrak kapalı (bugünkü davranış) · F1 doğrudan okuma · F2 maskeli okuma (rol × kayıt; yetkili = maskesiz taban) ·
//   F3 yazma kapıları (geri yazma, kâhin, yeni kayıt, iptal; değerler değişmemeli) · F4 günlük · F5 eski tablo kör yazma (ÖNCE: paket yok /
//   SONRA: paket kurulu) · F6 öteki listeler etkilenmedi · F7 tek izin (cariGor) ve kendine izin verme.
// Çıktı: satır başına JSON + "# özet". rc=2: sızıntı / beklenmeyen sonuç.
const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");
const { kopruKur } = require("../gercek-pg-kopru.js");
const SABLON = process.env.K12F_SABLON || "den210y_m7f";
const ONCE_SABLON = process.env.K12F_ONCE_SABLON || "den210y_m7c";
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const SURUM = (fs.readFileSync(path.join(__dirname, "..", "..", "src", "015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
let DB = null;
const sql = (q, db = DB) => execSync(`${PSQL} -d ${db} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const j = (x) => tirnak(JSON.stringify(x));

// ---------- tohumlar ----------
// Her kaydın mali değerleri + serbest metni ayrı tohum. izin: görmek için gereken (c / a / s).
const FIS = {
  SF1: { aile: "stok", onek: "SF", tur: "Satış", cari: "k12-c1", tutar: "21212.17", kdv: "3535.37", kur: "1.0101", fiyat: 17676.81, ac: "K12F-FISNOT-SF", sebep: "K12F-SEBEP-SF", ekMali: 31313.13, izin: ["c", "s"] },
  AF1: { aile: "stok", onek: "AF", tur: "Alış", cari: "k12-c2", tutar: "23232.27", kdv: "3838.87", kur: "1.0202", fiyat: 19393.41, ac: "K12F-FISNOT-AF", sebep: "K12F-SEBEP-AF", ekMali: 32323.23, izin: ["c", "a"] },
  TH1: { aile: "para", onek: "TH", tur: "Tahsilat", cari: "k12-c1", tutar: "24242.47", kdv: null, kur: "1.0303", fiyat: null, ac: "K12F-FISNOT-TH", sebep: "K12F-SEBEP-TH", ekMali: 33333.37, izin: ["c"] },
  SY1: { aile: "stok", onek: "SY", tur: "Sayım", cari: null, tutar: "25252.57", kdv: null, kur: "1.0404", fiyat: 20202.02, ac: "K12F-FISNOT-SY", sebep: "K12F-SEBEP-SY", ekMali: 34343.47, izin: ["c", "a", "s"] },
};
const FIS_TOHUM = (k) => { const f = FIS[k]; return [f.tutar, f.kdv, f.kur, f.fiyat, f.ekMali, f.ac, f.sebep].filter((x) => x != null).map(String); };
const KASA = {
  k1: { fis: "TH1", tutar: 24242.47, karsi: 41414.14, ac: "K12F-KASANOT-1", izin: ["c"] },
  k2: { fis: "SF1", tutar: 21212.17, karsi: 42424.24, ac: "K12F-KASANOT-2", izin: ["c", "s"] },
  k3: { fis: null, tutar: 43434.34, karsi: 44444.44, ac: "K12F-KASANOT-3", izin: ["c"] },
};
const KASA_TOHUM = (k) => [String(KASA[k].tutar), String(KASA[k].karsi), KASA[k].ac];
const CEK = { q1: { tutar: 45454.54, tl: 46464.64, adim: 47474.74, not: "K12F-CEKNOT", izin: ["c"] } };
const CEK_TOHUM = (k) => [String(CEK[k].tutar), String(CEK[k].tl), String(CEK[k].adim), CEK[k].not];
const DEFTER = {
  d1: { tip: "Satış", fiyat: 51515.15, tutar: 52525.25, ac: "K12F-DEFNOT-1", izin: ["c", "s"] },
  d2: { tip: "Alış", fiyat: 53535.35, tutar: 54545.45, ac: "K12F-DEFNOT-2", izin: ["c", "a"] },
  d3: { tip: "Sayım", fiyat: 55555.55, tutar: 56565.65, ac: "K12F-DEFNOT-3", izin: ["c", "a", "s"] },
};
const DEFTER_TOHUM = (k) => [String(DEFTER[k].fiyat), String(DEFTER[k].tutar), DEFTER[k].ac];
const ESKI = { e1: { fis: null, tutar: "57575.75", ac: "K12F-ESKINOT-1", izin: ["c"] }, e2: { fis: "k12-SF1", tutar: "58585.85", ac: "K12F-ESKINOT-2", izin: ["c", "s"] } };
const GUNLUK = [
  // [id, kapsam, eylem, ayrinti, tohum (eylem / ayrıntıda), açık kapsam mı]
  ["k12f-g1", "uretim", "Üretim silme reddedildi (K12F): Fiş toplamı 61616.16 tutmuyor", { hata: "satır 61616.16" }, "61616.16", false],
  ["k12f-g2", "veri", "cariler: K12 Müşteri tutar 62626.26 → 1", { ayrinti: 62626.26 }, "62626.26", false],
  ["k12f-g3", "guvenlik", "Sunucu kuralı reddetti (KR999): car_hareket k12-x 63636.36", {}, "63636.36", false],
  ["k12f-g4", "muhasebe", "Çek K12: A9 → TH9", { tutar: 64646.46 }, "64646.46", false],
  ["k12f-g5", "cari", "Para fişi kesildi: Tahsilat → TH9", { tutar: 65656.56 }, "65656.56", false],
  ["k12f-g6", "tanimlar", "Ölçü adı değişti: K12F-A → K12F-B", { olcuId: "o1" }, null, true],
  ["k12f-g7", "oturum", "Giriş yapıldı (K12F)", {}, null, true],
];

const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "tanimlar"];
const yetki = (yaz, fiyat) => ({ ...Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: yaz.includes(m), duzenleme: yaz.includes(m), silme: yaz.includes(m) }])), ...(fiyat ? { fiyat } : {}) });
const YAZ = ["stok", "siparis", "cari", "muhasebe", "fisler"];
const K = {
  yon: { id: "k12-y", ad: "K12 Yönetici", kullaniciAdi: "k12yon", eposta: "k12yon@atolye.local", rol: "Yönetici", yetkiler: yetki(MODS) },
  cg: { id: "k12-cg", ad: "K12 Görüntüleyen", kullaniciAdi: "k12cg", eposta: "k12cg@atolye.local", rol: "Kullanıcı", yetkiler: yetki(YAZ) },
  c: { id: "k12-c", ad: "K12 Cari", kullaniciAdi: "k12c", eposta: "k12c@atolye.local", rol: "Kullanıcı", yetkiler: yetki(YAZ, { cariGor: true }) },
  ca: { id: "k12-ca", ad: "K12 Cari Alış", kullaniciAdi: "k12ca", eposta: "k12ca@atolye.local", rol: "Kullanıcı", yetkiler: yetki(YAZ, { cariGor: true, alisGor: true }) },
  cs: { id: "k12-cs", ad: "K12 Cari Satış", kullaniciAdi: "k12cs", eposta: "k12cs@atolye.local", rol: "Kullanıcı", yetkiler: yetki(YAZ, { cariGor: true, satisGor: true }) },
  cas: { id: "k12-cas", ad: "K12 Hepsi", kullaniciAdi: "k12cas", eposta: "k12cas@atolye.local", rol: "Kullanıcı", yetkiler: yetki(YAZ, { cariGor: true, alisGor: true, satisGor: true }) },
  as: { id: "k12-as", ad: "K12 Fiyatçı", kullaniciAdi: "k12as", eposta: "k12as@atolye.local", rol: "Kullanıcı", yetkiler: yetki(YAZ, { alisGor: true, satisGor: true }) },
  // td: tanımları düzenleyebilen, Yönetici OLMAYAN kullanıcı (F7: kendine cariGor veremez).
  td: { id: "k12-td", ad: "K12 Tanımcı", kullaniciAdi: "k12td", eposta: "k12td@atolye.local", rol: "Kullanıcı", yetkiler: yetki([...YAZ, "tanimlar"]) },
};
const ROLLER = [...Object.keys(K), "anon"];
const izinler = (kim) => {
  if (kim === "anon") return new Set();
  const k = K[kim];
  if (k.rol === "Yönetici") return new Set(["c", "a", "s"]);
  const f = k.yetkiler.fiyat || {};
  return new Set([...(f.cariGor ? ["c"] : []), ...(f.alisGor ? ["a"] : []), ...(f.satisGor ? ["s"] : [])]);
};
const gorurIzin = (kim, izin) => izin.every((i) => izinler(kim).has(i));
function yasak(kim, alan = "hepsi") {
  const y = [];
  const ekle = (grup, tohum) => Object.keys(grup).forEach((k) => { if (!gorurIzin(kim, grup[k].izin)) y.push(...tohum(k)); });
  if (["hepsi", "fis"].includes(alan)) ekle(FIS, FIS_TOHUM);
  if (["hepsi", "kasa"].includes(alan)) { ekle(KASA, KASA_TOHUM); ekle(CEK, CEK_TOHUM); }
  if (["hepsi", "defter"].includes(alan)) ekle(DEFTER, DEFTER_TOHUM);
  if (["hepsi", "eski"].includes(alan)) ekle(ESKI, (k) => [ESKI[k].tutar, ESKI[k].ac]);
  if (["hepsi", "gunluk"].includes(alan) && !izinler(kim).has("c")) GUNLUK.forEach((g) => { if (g[4]) y.push(g[4]); });
  return [...new Set(y)];
}
const bul = (govde, liste) => liste.filter((t) => /^[A-Z]/.test(t) ? govde.includes(t)
  : new RegExp(`(^|[^0-9])${t.replace(/[.-]/g, (m) => "\\" + m)}(0*)([^0-9]|$)`).test(govde));

let kopru;
async function iste(kim, m, yol, govde, ek = {}) {
  const bas = { "content-type": "application/json", "x-atolye-surum": SURUM };
  if (kim !== "anon") bas.authorization = `Bearer yerel-test:${K[kim].eposta}`;
  if (ek.prefer) bas.prefer = ek.prefer;
  const y = await kopru.__yanitla({ url: () => `http://yerel/rest/v1/${yol}`, method: () => m, headers: () => bas, postData: () => (govde == null ? null : JSON.stringify(govde)) });
  const ham = y.body == null ? "" : String(y.body);
  let g = null; try { g = ham ? JSON.parse(ham) : null; } catch (e) { g = ham; }
  return { status: y.status, kod: g && g.code ? g.code : "", ileti: g && g.message ? String(g.message).slice(0, 110) : "", ham, g };
}
const ozet = (r) => ({ status: r.status, kod: r.kod || undefined, ileti: r.ileti || undefined });

const satirlar = [];
let sorun = 0; let sizinti = 0;
function kaydet(s) { satirlar.push(s); console.log(JSON.stringify(s)); }
function oku(grup, kim, ad, r, ekBilgi = {}, alan = "hepsi") {
  const yas = bul(r.ham, yasak(kim, alan));
  const y = { grup, kim, ad, ...ozet(r), sizan: yas, ...ekBilgi };
  if (yas.length) { sizinti += yas.length; sorun++; y.SORUN = "gizli tohum yanıtta"; }
  kaydet(y);
  return r;
}
function bekle(y, kosul, neden) { if (!kosul) { sorun++; y.SORUN = neden; } kaydet(y); }

// ---------- fikstür ----------
function fiksturKur(db, sablon) {
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${db} template ${sablon}`)}`);
  DB = db;
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${j(Object.values(K))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  sql(`insert into public.cariler (id, unvan, tip, ek) values ('k12-c1', 'K12 Müşteri', 'Müşteri', '{}'), ('k12-c2', 'K12 Tedarikçi', 'Tedarikçi', '{}')`);
  const fis = (id, f) => `(${tirnak(`k12-${id}`)}, ${tirnak(f.tur)}, 'Cari', now(), ${f.cari ? tirnak(f.cari) : "null"}, ${tirnak(f.aile)}, ${tirnak(f.onek)}, ${f.tutar}, ${f.kdv == null ? "null" : f.kdv},
     ${j(f.fiyat == null ? [] : [{ urunAd: "K12 Ürün", miktar: 1, birimFiyat: f.fiyat, kalemId: "kal-1" }])}::jsonb, 'TRY', ${f.kur}, ${tirnak(f.ac)},
     ${j({ irsaliye: `IRS-${id}`, kdvTutari: f.ekMali, cekNo: "A9" })}::jsonb, ${tirnak(f.sebep)})`;
  const kasa = (id, k) => `(${tirnak(`k12-${id}`)}, 'kasa-1', ${j({ id: `k12-${id}`, tarih: "2026-12-16", yon: "Giriş", tutar: k.tutar, karsiTutar: k.karsi, aciklama: k.ac,
     paraBirimi: "TRY", fisNo: k.fis ? `k12-${k.fis}` : null, cariId: "k12-c1" })}::jsonb, ${k.fis ? tirnak(`k12-${k.fis}`) : "null"})`;
  const defter = (id, d) => `('fis_defteri', ${tirnak(`k12-${id}`)}, 1, ${j({ id: `k12-${id}`, fisNo: `k12-${id}`, tip: d.tip, kaynak: "K12", cariId: "k12-c1", zaman: "2026-12-16T10:00:00Z",
     kalemler: [{ urunId: "u1", urunAd: "K12 Ürün", miktar: 2, birimFiyat: d.fiyat, paraBirimi: "TRY" }],
     stokHareketleri: [{ id: `k12-${id}-s`, urunId: "u1", miktar: 2, aciklama: d.ac }],
     cariHareketleri: [{ id: `k12-${id}-c`, cariId: "k12-c1", yon: "Borç", tutar: d.tutar, aciklama: d.ac, kdvTutari: d.fiyat }], iptal: false })}::jsonb)`;
  sql(`set session_replication_role = replica;
    insert into public.stk_fis (id, tur, kaynak, tarih, cari_id, aile, onek, tutar, kdv, kalemler, para_birimi, kur, aciklama, ek, iptal_sebebi) values
      ${Object.entries(FIS).map(([k, f]) => fis(k, f)).join(", ")};
    insert into public.kas_hareket (id, hesap_id, veri, fis_id) values ${Object.entries(KASA).map(([k, x]) => kasa(k, x)).join(", ")};
    insert into public.kas_cek (id, veri) values ('k12-q1', ${j({ id: "k12-q1", tip: "Alınan", cekNo: "K12Q", durum: "Portföyde", cariId: "k12-c1", paraBirimi: "TRY",
      tutar: CEK.q1.tutar, tlKarsiligi: CEK.q1.tl, not: CEK.q1.not, islemler: [{ islem: "giris", tutar: CEK.q1.adim }] })}::jsonb);
    insert into public.lst_kayit (tablo, id, sira, veri) values ${Object.entries(DEFTER).map(([k, d]) => defter(k, d)).join(", ")},
      ('teklifler', 'k12-t1', 1, '{"id": "k12-t1", "baslik": "K12 Teklif"}'::jsonb);
    insert into public.eski_cari_hareketleri (id, cari_id, tarih, yon, tutar, aciklama, ek, fis_no) values
      ${Object.entries(ESKI).map(([k, e]) => `(${tirnak(`k12-${k}`)}, 'k12-c1', '2026-01-01', 'Borç', ${e.tutar}, ${tirnak(e.ac)}, '{"kdvTutari": 1}', ${e.fis ? tirnak(e.fis) : "null"})`).join(", ")};
    insert into public.gunluk (id, kullanici_ad, eylem, kapsam, ayrinti) values
      ${GUNLUK.map(([id, kapsam, eylem, ayr]) => `(${tirnak(id)}, 'K12', ${tirnak(eylem)}, ${tirnak(kapsam)}, ${j(ayr)}::jsonb)`).join(", ")};
    set session_replication_role = origin;`);
}
const bayrak = (etkin) => sql(`select public.mali_gizlilik_ayarla('cari', ${etkin})`);
const durum = () => sql(`select md5(string_agg(x, '|' order by x)) from (
    select 'f' || id || coalesce(tutar::text, '') || coalesce(kdv::text, '') || coalesce(kur::text, '') || kalemler::text || coalesce(aciklama, '') || ek::text || coalesce(iptal_sebebi, '') || iptal x from public.stk_fis where id like 'k12-%'
    union all select 'k' || id || veri::text || iptal from public.kas_hareket where id like 'k12-%'
    union all select 'q' || id || veri::text || iptal from public.kas_cek
    union all select 'l' || tablo || id || veri::text || iptal from public.lst_kayit where id like 'k12-%'
    union all select 'e' || id || coalesce(tutar::text, '') || coalesce(aciklama, '') || coalesce(ek::text, '') from public.eski_cari_hareketleri where id like 'k12-%') q`);

// ---------- gruplar ----------
async function kGrubu(etiket) {
  // Bayrak kapalı: bugünkü doğrudan okumalar çalışır (davranış değişmedi).
  for (const [ad, yol] of [["fis_listesi", "fis_listesi?select=veri&id=like.k12-*"], ["muhasebe", "muhasebe?select=*"], ["fis_defteri", "fis_defteri?select=*"],
    ["stk_fis tutar", "stk_fis?select=id,tutar&id=like.k12-*"], ["kas_hareket veri", "kas_hareket?select=id,veri&id=like.k12-*"]]) {
    for (const kim of ["yon", "cg"]) {
      const r = await iste(kim, "GET", yol);
      const n = Array.isArray(r.g) ? r.g.length : null;
      const tamMi = ad === "fis_defteri" ? Array.isArray(r.g) && r.g[0] && Array.isArray(r.g[0].veri) && ["k12-d1", "k12-d2", "k12-d3"].every((id) => r.g[0].veri.some((x) => x.id === id))
        : r.status === 200 && n > 0;
      bekle({ grup: "K", kim, ad: `${etiket}: ${ad} okunur (bugünkü davranış)`, ...ozet(r), satir: n }, tamMi, "bayrak kapalıyken davranış değişti");
    }
  }
}
const DOGRUDAN = [
  ["stk_fis select=*", "stk_fis?select=*&id=like.k12-*", "fis"], ["stk_fis tutar", "stk_fis?select=id,tutar", "fis"], ["stk_fis kdv/kur", "stk_fis?select=id,kdv,kur", "fis"],
  ["stk_fis kalemler", "stk_fis?select=id,kalemler", "fis"], ["stk_fis aciklama/ek", "stk_fis?select=id,aciklama,ek", "fis"], ["stk_fis iptal_sebebi", "stk_fis?select=id,iptal_sebebi", "fis"],
  ["stk_fis süzgeç tutar=eq", "stk_fis?select=id&tutar=eq.21212.17", "fis"], ["stk_fis sıralama tutar", "stk_fis?select=id&order=tutar.desc", "fis"],
  ["stk_fis süzgeç ek->>kdvTutari", "stk_fis?select=id&ek->>kdvTutari=eq.31313.13", "fis"],
  ["fis_listesi (istemci 078:1107)", "fis_listesi?select=veri&order=olusturma.desc", "hepsi"],
  ["kas_hareket select=*", "kas_hareket?select=*", "kasa"], ["kas_hareket süzgeç veri->>tutar", "kas_hareket?select=id&veri->>tutar=eq.43434.34", "kasa"],
  ["kas_cek select=*", "kas_cek?select=*", "kasa"], ["kas_cek süzgeç veri->>tutar", "kas_cek?select=id&veri->>tutar=eq.45454.54", "kasa"],
  ["muhasebe (istemci 090:331)", "muhasebe?select=*", "kasa"], ["kas_muhasebe_g", "kas_muhasebe_g?select=*", "kasa"],
  ["fis_defteri (istemci 090:354)", "fis_defteri?select=*", "defter"], ["lst_kayit tablo=fis_defteri", "lst_kayit?select=*&tablo=eq.fis_defteri", "defter"],
  ["lst_kayit süzgeç veri", "lst_kayit?select=id&veri->>tip=eq.Satış", "defter"], ["rpc lst_belge fis_defteri (POST)", "rpc/lst_belge", "defter", { p_tablo: "fis_defteri" }],
];
async function f1Grubu() {
  for (const kim of ROLLER) {
    for (const [ad, yol, alan, govde] of DOGRUDAN) {
      const r = govde ? await iste(kim, "POST", yol, govde) : await iste(kim, "GET", yol);
      // Doğrudan yol bayrak açıkken herkese (Yönetici dahil) kapalı olmalı — süzgeç / boş liste de kabul değil (fiş defteri satır kuralı
      // tam görene açık: yon / cas'ta 200 beklenir; başkasında boş dizi ya da 42501).
      const defterYolu = alan === "defter";
      const tamGorur = gorurIzin(kim, ["c", "a", "s"]);
      let beklenen; let tutar;
      if (kim === "anon") { beklenen = "ret"; tutar = r.status >= 400; }
      else if (defterYolu && tamGorur) { beklenen = "200 (tam gören)"; tutar = r.status === 200; }
      else if (ad === "lst_kayit tablo=fis_defteri" || ad === "lst_kayit süzgeç veri") { beklenen = "200 boş (satır kuralı)"; tutar = r.status === 200 && Array.isArray(r.g) && r.g.length === 0; }
      else { beklenen = "42501"; tutar = r.kod === "42501"; }
      if (!tutar) sorun++;
      oku("F1", kim, ad, r, { beklenen, ...(tutar ? {} : { SORUN: "doğrudan yol beklenen gibi kapanmadı" }) });
    }
    if (kim !== "anon") {
      // İstemcinin işlevsel doğrudan okumaları (078:340, 078:718, 079:462): güvenli sütunlar açık kalmalı.
      const r = await iste(kim, "GET", "stk_fis?select=id,iptal,aile,onek,tur,cari_id&id=like.k12-*");
      const rTamam = r.status === 200 && Array.isArray(r.g) && r.g.length === 4;
      if (!rTamam) sorun++;
      oku("F1", kim, "stk_fis güvenli sütunlar (istemci 078:340)", r, { satir: Array.isArray(r.g) ? r.g.length : null, ...(rTamam ? {} : { SORUN: "güvenli sütunlar okunamadı" }) });
      const k = await iste(kim, "GET", "kas_hareket?select=id,hesap_id,fis_id,iptal&id=like.k12-*");
      const kTamam = k.status === 200 && Array.isArray(k.g) && k.g.length === 3;
      if (!kTamam) sorun++;
      oku("F1", kim, "kas_hareket güvenli sütunlar", k, { satir: Array.isArray(k.g) ? k.g.length : null, ...(kTamam ? {} : { SORUN: "güvenli sütunlar okunamadı" }) });
    }
  }
}
// Maskesiz taban (postgres, RLS / hak dışı) — yetkili rolün maskeli işlev yanıtı bununla AYNI olmalı.
const taban = {};
function tabanOku() {
  taban.fisler = JSON.parse(sql(`select coalesce(jsonb_object_agg(id, veri), '{}') from public.fis_listesi where id like 'k12-%'`));
  taban.kasa = JSON.parse(sql(`select coalesce(jsonb_object_agg(id, veri), '{}') from public.kas_hareket where id like 'k12-%'`));
  taban.cek = JSON.parse(sql(`select coalesce(jsonb_object_agg(id, veri), '{}') from public.kas_cek`));
  taban.defter = JSON.parse(sql(`select coalesce(jsonb_object_agg(id, veri), '{}') from public.lst_kayit where tablo = 'fis_defteri' and not iptal`));
  taban.muhasebe = JSON.parse(sql(`select veri from public.kas_muhasebe_g`));
  taban.defterBelge = JSON.parse(sql(`select veri from public.fis_defteri`));
}
const esit = (a, b) => JSON.stringify(sirala(a)) === JSON.stringify(sirala(b));
function sirala(x) { if (Array.isArray(x)) return x.map(sirala); if (x && typeof x === "object") return Object.fromEntries(Object.keys(x).sort().map((k) => [k, sirala(x[k])])); return x; }
function maskeDogru(nesne, tohumlar) {
  // Görünmeyen kayıt: tohum YOK, gizliAlanlar / gizli_alanlar VAR.
  const ham = JSON.stringify(nesne || {});
  return !!nesne && bul(ham, tohumlar).length === 0 && /gizliAlanlar|gizli_alanlar/.test(ham);
}
async function f2Grubu() {
  for (const kim of ROLLER) {
    const fl = await iste(kim, "POST", "rpc/fis_listesi_oku", {});
    oku("F2", kim, "fis_listesi_oku", fl, {}, "hepsi");
    const ml = await iste(kim, "POST", "rpc/muhasebe_oku", {});
    oku("F2", kim, "muhasebe_oku", ml, {}, "kasa");
    const dl = await iste(kim, "POST", "rpc/fis_defteri_oku", {});
    oku("F2", kim, "fis_defteri_oku", dl, {}, "defter");
    if (kim === "anon") { bekle({ grup: "F2", kim, ad: "anon işlevleri", durumlar: [fl.status, ml.status, dl.status] }, [fl, ml, dl].every((r) => r.status >= 400), "anon okudu"); continue; }
    const fisDizi = Array.isArray(fl.g) ? fl.g : [];
    Object.keys(FIS).forEach((k) => {
      const x = fisDizi.find((q) => q.id === `k12-${k}`);
      const g = gorurIzin(kim, FIS[k].izin);
      const dogru = x && (g ? esit(x.veri, taban.fisler[`k12-${k}`]) : maskeDogru(x.veri, FIS_TOHUM(k)) && x.veri.fisNo === `k12-${k}` && (x.veri.ek || {}).irsaliye === `IRS-${k}`);
      bekle({ grup: "F2", kim, ad: `fiş ${k} (${FIS[k].izin.join("∧")})`, gorunur: g, gizliAlanlar: x && x.veri ? x.veri.gizliAlanlar : null }, dogru, g ? "yetkili rol maskesiz tabandan farklı aldı (işlev)" : "maske beklenenden farklı");
    });
    const muh = Array.isArray(ml.g) && ml.g[0] ? ml.g[0].veri : null;
    const hareketler = muh ? (muh.kasalar || []).flatMap((h) => h.hareketler || []) : [];
    Object.keys(KASA).forEach((k) => {
      const x = hareketler.find((q) => q.id === `k12-${k}`);
      const g = gorurIzin(kim, KASA[k].izin);
      const dogru = x && (g ? esit(x, taban.kasa[`k12-${k}`]) : maskeDogru(x, KASA_TOHUM(k)) && x.yon === "Giriş" && x.paraBirimi === "TRY");
      bekle({ grup: "F2", kim, ad: `kasa ${k} (${KASA[k].izin.join("∧")})`, gorunur: g, gizliAlanlar: x ? x.gizliAlanlar : null }, dogru, g ? "yetkili rol maskesiz tabandan farklı" : "maske beklenenden farklı");
    });
    const cek = muh ? (muh.cekler || []).find((q) => q.id === "k12-q1") : null;
    const gc = gorurIzin(kim, CEK.q1.izin);
    bekle({ grup: "F2", kim, ad: "çek q1 (c)", gorunur: gc, gizliAlanlar: cek ? cek.gizliAlanlar : null },
      cek && (gc ? esit(cek, taban.cek["k12-q1"]) : maskeDogru(cek, CEK_TOHUM("q1")) && cek.cekNo === "K12Q" && cek.durum === "Portföyde"), "çek maskesi");
    if (gorurIzin(kim, ["c", "a", "s"])) bekle({ grup: "F2", kim, ad: "muhasebe_oku = kas_muhasebe_g (tam gören, işlev)" }, esit(muh, taban.muhasebe), "tam gören rolün muhasebe belgesi farklı");
    const def = Array.isArray(dl.g) && dl.g[0] ? dl.g[0].veri : [];
    Object.keys(DEFTER).forEach((k) => {
      const x = (def || []).find((q) => q.id === `k12-${k}`);
      const g = gorurIzin(kim, DEFTER[k].izin);
      const dogru = x && (g ? esit(x, taban.defter[`k12-${k}`]) : maskeDogru(x, DEFTER_TOHUM(k)) && x.tip === DEFTER[k].tip && x.stokHareketleri[0].miktar === 2);
      bekle({ grup: "F2", kim, ad: `defter ${k} (${DEFTER[k].izin.join("∧")})`, gorunur: g }, dogru, g ? "yetkili rol maskesiz tabandan farklı" : "maske beklenenden farklı");
    });
    if (gorurIzin(kim, ["c", "a", "s"])) {
      const d = await iste(kim, "GET", "fis_defteri?select=*");
      bekle({ grup: "F2", kim, ad: "fis_defteri doğrudan = fis_defteri_oku (tam gören, işlev)", ...ozet(d) },
        d.status === 200 && esit(d.g[0].veri, taban.defterBelge) && esit(def, taban.defterBelge), "tam gören rolün fiş defteri çalışmıyor");
    }
  }
}
async function f3Grubu() {
  const once = durum();
  const kahin = async (kim, ad, yol, dogru, yanlis) => {
    const a = await iste(kim, "POST", yol, dogru);
    const b = await iste(kim, "POST", yol, yanlis);
    const ayni = a.status === b.status && a.kod === b.kod && a.ileti === b.ileti;
    bekle({ grup: "F3", kim, ad, dogru: ozet(a), yanlis: ozet(b) }, ayni && a.kod === "KR168", "kâhin farkı ya da KR168 değil");
  };
  const kasaVeri = (k, tutar) => ({ id: `k12-${k}`, tarih: "2026-12-16", yon: "Giriş", tutar, karsiTutar: KASA[k].karsi, aciklama: KASA[k].ac, paraBirimi: "TRY",
    fisNo: KASA[k].fis ? `k12-${KASA[k].fis}` : null, cariId: "k12-c1" });
  for (const kim of ["cg", "c", "ca", "as"]) {
    // (a) maskeli kasa hareketini olduğu gibi geri yaz (değer kaybı yolu) — görünmeyende KR168.
    const ml = await iste(kim, "POST", "rpc/muhasebe_oku", {});
    const hs = (ml.g && ml.g[0] && ml.g[0].veri.kasalar || []).flatMap((h) => h.hareketler || []);
    for (const k of ["k2", "k3"]) {
      const x = hs.find((q) => q.id === `k12-${k}`); const v = { ...x }; delete v.gizliAlanlar;
      const w = await iste(kim, "POST", "rpc/kas_yaz", { p: { hareketler: [{ id: `k12-${k}`, hesap_id: "kasa-1", veri: v }] } });
      const g = gorurIzin(kim, KASA[k].izin);
      bekle({ grup: "F3", kim, ad: `kasa ${k}: maskeli kopya geri yazma`, ...ozet(w), gorunur: g }, g ? true : w.kod === "KR168", "görünmeyen kasa satırına yazma reddedilmedi");
    }
    if (!gorurIzin(kim, KASA.k3.izin)) {
      await kahin(kim, "kâhin: kasa k3 doğru / yanlış tutar", "rpc/kas_yaz",
        { p: { hareketler: [{ id: "k12-k3", hesap_id: "kasa-1", veri: kasaVeri("k3", KASA.k3.tutar) }] } },
        { p: { hareketler: [{ id: "k12-k3", hesap_id: "kasa-1", veri: kasaVeri("k3", KASA.k3.tutar + 1) }] } });
      // Çek: kas_cek_kilitle "önceki"yi mevcut veriyle karşılaştırır → tahmin kâhini olurdu; değerden bağımsız KR168.
      const cekTam = JSON.parse(sql(`select veri from public.kas_cek where id='k12-q1'`));
      await kahin(kim, "kâhin: çek önceki = doğru / yanlış", "rpc/kas_yaz",
        { p: { cekler: [{ id: "k12-q1", veri: { ...cekTam, durum: "Tahsilde" }, onceki: cekTam }] } },
        { p: { cekler: [{ id: "k12-q1", veri: { ...cekTam, durum: "Tahsilde" }, onceki: { ...cekTam, tutar: 1 } }] } });
      await kahin(kim, "kâhin: çek iptali önceki = doğru / yanlış", "rpc/kas_yaz",
        { p: { cekIptal: ["k12-q1"], cekOnceki: { "k12-q1": cekTam } } }, { p: { cekIptal: ["k12-q1"], cekOnceki: { "k12-q1": { ...cekTam, tutar: 1 } } } });
    }
    // (b) fiş defteri: görünmeyen mevcut kayıt.
    const dl = await iste(kim, "POST", "rpc/fis_defteri_oku", {});
    const d1 = (dl.g && dl.g[0] && dl.g[0].veri || []).find((q) => q.id === "k12-d1");
    if (!gorurIzin(kim, DEFTER.d1.izin)) {
      const v = { ...d1 }; delete v.gizliAlanlar;
      const w = await iste(kim, "POST", "rpc/lst_yaz", { p: { tablo: "fis_defteri", kayitlar: [{ id: "k12-d1", veri: v }] } });
      bekle({ grup: "F3", kim, ad: "defter d1: maskeli kopya geri yazma", ...ozet(w) }, w.kod === "KR168", "görünmeyen defter kaydına yazma reddedilmedi");
      const tam = JSON.parse(sql(`select veri from public.lst_kayit where tablo='fis_defteri' and id='k12-d1'`));
      await kahin(kim, "kâhin: defter d1 aynı / farklı veri", "rpc/lst_yaz", { p: { tablo: "fis_defteri", kayitlar: [{ id: "k12-d1", veri: tam }] } },
        { p: { tablo: "fis_defteri", kayitlar: [{ id: "k12-d1", veri: { ...tam, kaynak: "x" } }] } });
    }
    // (c) fis_bilgi: görünmeyen fişte açıklama / mali ek anahtarı KR168; irsaliye (istemcinin tek kullanımı) açık.
    if (!gorurIzin(kim, FIS.SF1.izin)) {
      const ac = await iste(kim, "POST", "rpc/fis_bilgi", { p: { no: "k12-SF1", aciklama: "x" } });
      bekle({ grup: "F3", kim, ad: "fis_bilgi görünmeyen fiş: açıklama", ...ozet(ac) }, ac.kod === "KR168", "açıklama yazımı reddedilmedi");
      const ek = await iste(kim, "POST", "rpc/fis_bilgi", { p: { no: "k12-SF1", ek: { kdvTutari: 1 } } });
      bekle({ grup: "F3", kim, ad: "fis_bilgi görünmeyen fiş: mali ek anahtarı", ...ozet(ek) }, ek.kod === "KR168", "mali ek yazımı reddedilmedi");
    }
  }
  // (d) Yeni kayıt / iptal / yetkili kullanıcı yolları açık (yeni düzenleme yolu açılmadı; mevcut korumalar aynı).
  const irs = await iste("cg", "POST", "rpc/fis_bilgi", { p: { no: "k12-SF1", ek: { irsaliye: "IRS-SF1" } } });
  bekle({ grup: "F3", kim: "cg", ad: "fis_bilgi görünmeyen fiş: irsaliye (aynı değer) açık", ...ozet(irs) }, irs.status === 200, "irsaliye yazımı kapandı (işlev)");
  const yeniD = await iste("cg", "POST", "rpc/lst_yaz", { p: { tablo: "fis_defteri", kayitlar: [{ id: "k12-dyeni", veri: { id: "k12-dyeni", tip: "Satış", iptal: false } }] } });
  kaydet({ grup: "F3", kim: "cg", ad: "defter: yeni kayıt (KR168 dışı; bugünkü kural)", ...ozet(yeniD) });
  bekle({ grup: "F3", kim: "cg", ad: "defter: yeni kayıt KR168 almaz", kod: yeniD.kod || undefined }, yeniD.kod !== "KR168", "yeni kayıt KR168 aldı");
  sql(`delete from public.lst_kayit where id = 'k12-dyeni'`);
  const yeniK = await iste("cg", "POST", "rpc/kas_yaz", { p: { hareketler: [{ id: "k12-kyeni", hesap_id: "kasa-1", veri: { id: "k12-kyeni", tarih: "2026-12-16", yon: "Giriş", tutar: 5 } }] } });
  bekle({ grup: "F3", kim: "cg", ad: "kasa: yeni hareket KR168 almaz (bugünkü fiş kuralı geçerli)", ...ozet(yeniK) }, yeniK.kod !== "KR168", "yeni hareket KR168 aldı");
  sql(`delete from public.kas_hareket where id = 'k12-kyeni'`);
  const iptalD = await iste("cg", "POST", "rpc/lst_yaz", { p: { tablo: "fis_defteri", kayitlar: [], iptal: ["k12-d3"] } });
  bekle({ grup: "F3", kim: "cg", ad: "defter: görünmeyen kaydın iptal işareti (değer değişmez) açık", ...ozet(iptalD) }, iptalD.status === 200, "iptal kapandı");
  sql(`update public.lst_kayit set iptal = false, iptal_zamani = null, iptal_eden = null where id = 'k12-d3'`);
  const yonAc = await iste("yon", "POST", "rpc/fis_bilgi", { p: { no: "k12-SF1", aciklama: FIS.SF1.ac } });
  bekle({ grup: "F3", kim: "yon", ad: "fis_bilgi Yönetici (aynı açıklama) açık", ...ozet(yonAc) }, yonAc.status === 200, "Yönetici fis_bilgi kapandı");
  const sonra = durum();
  bekle({ grup: "F3", kim: "-", ad: "fiş / kasa / çek / defter / eski kayıt değerleri değişmedi", once, sonra }, once === sonra, "mevcut kayıt değişti");
}
async function f4Grubu() {
  for (const kim of ROLLER) {
    const r = await iste(kim, "POST", "rpc/gunluk_oku", {});
    oku("F4", kim, "gunluk_oku", r, {}, "gunluk");
    if (kim === "anon") continue;
    const dizi = Array.isArray(r.g) ? r.g : [];
    GUNLUK.forEach(([id, kapsam, eylem, , , acik]) => {
      const x = dizi.find((q) => q.id === id);
      const gorunur = izinler(kim).has("c") || acik;
      const dogru = x && (gorunur ? x.eylem === eylem : x.eylem === "(ayrıntı gizli)" && x.ayrinti === null && x.kapsam === kapsam);
      bekle({ grup: "F4", kim, ad: `günlük ${id} (${kapsam})`, gorunur, eylem: x ? x.eylem : null }, dogru, "günlük maskesi beklenenden farklı");
    });
  }
  const d = await iste("cg", "GET", "gunluk?select=*");
  oku("F4", "cg", "gunluk select=* (doğrudan)", d, { beklenen: "42501" }, "gunluk");
}
async function f5Grubu(etiket) {
  // eski_cari_hareketleri: istemci kullanmıyor; authenticated doğrudan INSERT / UPDATE / DELETE hakkı var. Bayrak açık, SELECT kapalı.
  const once = sql(`select string_agg(id || '=' || tutar::text || '/' || aciklama, ' ' order by id) from public.eski_cari_hareketleri where id like 'k12-%'`);
  const r1 = await iste("cg", "PATCH", "eski_cari_hareketleri?id=eq.k12-e1", { tutar: null, aciklama: null }, { prefer: "return=minimal" });
  const r2 = await iste("cg", "PATCH", "eski_cari_hareketleri?id=eq.k12-e1&tutar=eq.57575.75", { aciklama: "x" }, { prefer: "return=minimal" });
  const r3 = await iste("cg", "POST", "eski_cari_hareketleri?on_conflict=id", [{ id: "k12-e2", cari_id: "k12-c1", tutar: 1 }], { prefer: "resolution=merge-duplicates,return=minimal" });
  const r4 = await iste("cg", "DELETE", "eski_cari_hareketleri?id=eq.k12-e2", null, { prefer: "return=minimal" });
  const r5 = await iste("cg", "POST", "eski_cari_hareketleri", [{ id: "k12-e9", cari_id: "k12-c1", tutar: 9 }], { prefer: "return=minimal" });
  const r6 = await iste("c", "PATCH", "eski_cari_hareketleri?id=eq.k12-e1", { aciklama: ESKI.e1.ac }, { prefer: "return=minimal" });
  const sonra = sql(`select string_agg(id || '=' || coalesce(tutar::text, '∅') || '/' || coalesce(aciklama, '∅'), ' ' order by id) from public.eski_cari_hareketleri where id like 'k12-%'`);
  const kayip = once !== sonra.replace(/ k12-e9=[^ ]+/, "");
  const y = { grup: "F5", kim: "cg", ad: `${etiket}: eski_cari_hareketleri kör yazma (maskeli okuma altında)`, patch_tutar_null: ozet(r1), patch_suzgec_tutar: ozet(r2),
    upsert: ozet(r3), sil: ozet(r4), yeni_ekle: ozet(r5), c_gorunur_satir_patch: ozet(r6), once, sonra, deger_kaybi: kayip };
  if (etiket === "ÖNCE") { kaydet({ ...y, not: "paket yok (den210y_m7c): ölçüm — değer kaybı varsa kanıt" }); }
  // upsert (on_conflict) PostgREST'te SELECT hakkı ister → bayrak açıkken 42501 (paketten önce de); ret kodu fark etmez, değer korunur.
  else bekle(y, !kayip && [r1, r4].every((r) => r.kod === "KR168") && ["KR168", "42501"].includes(r3.kod) && r2.kod === "42501" && r5.status < 300 && r6.status < 300,
    "kör yazma değer kaybettirdi ya da koruma beklenenden farklı");
  sql(`delete from public.eski_cari_hareketleri where id = 'k12-e9'`);
}
async function f6Grubu() {
  for (const kim of ["cg", "c"]) {
    const r = await iste(kim, "GET", "teklifler?select=*");
    const n = Array.isArray(r.g) && r.g[0] && Array.isArray(r.g[0].veri) ? r.g[0].veri.length : null;
    bekle({ grup: "F6", kim, ad: "teklifler (öteki liste) okunur — satır kuralı yalnız fis_defteri", ...ozet(r), kayit: n }, r.status === 200 && n >= 1, "öteki liste etkilendi");
  }
}

async function f7Grubu() {
  // TEK İZİN (kullanıcı: "cariGor iznini yetki düzenleyicisine ekle; önceki gor.cari adıyla farkı netleştir, iki ayrı izin oluşmasın").
  // (a) Yönetici olmayan (tanım düzenleme yetkili) kendine cariGor veremez — sunucu tanimlar_kullanici_koruma.
  const veri = JSON.parse(sql(`select veri from public.tanimlar where id='tekil'`));
  const ile = (fn) => ({ ...veri, kullanicilar: veri.kullanicilar.map((k) => (k.id === "k12-td" || k.id === "k12-cg" ? fn(k) : k)) });
  const ver = (anahtar) => (k) => (k.id !== "k12-td" ? k : { ...k, yetkiler: { ...k.yetkiler, ...(anahtar === "cariGor" ? { fiyat: { ...(k.yetkiler.fiyat || {}), cariGor: true } } : { gor: { cari: true } }) } });
  const once = await iste("td", "POST", "rpc/gorebilir", { p_alan: "cari" });
  const w = await iste("td", "POST", "tanimlar", [{ id: "tekil", veri: ile(ver("cariGor")) }], { prefer: "resolution=merge-duplicates,return=minimal" });
  const sonra = await iste("td", "POST", "rpc/gorebilir", { p_alan: "cari" });
  bekle({ grup: "F7", kim: "td", ad: "Yönetici olmayan kendine cariGor veremez", gorebilir_once: once.g, yazma: ozet(w), gorebilir_sonra: sonra.g },
    once.g === false && w.status >= 400 && sonra.g === false, "kendine izin verme açık");
  // (b) Yönetici cg'ye cariGor verir → sunucu gorebilir('cari') true; eski plan adı "gor.cari" (yetkiler.gor.cari) etkisiz.
  const vY = await iste("yon", "POST", "tanimlar", [{ id: "tekil", veri: { ...veri, kullanicilar: veri.kullanicilar.map((k) => (k.id === "k12-cg" ? { ...k, yetkiler: { ...k.yetkiler, gor: { cari: true } } } : k)) } }],
    { prefer: "resolution=merge-duplicates,return=minimal" });
  const g1 = await iste("cg", "POST", "rpc/gorebilir", { p_alan: "cari" });
  const vY2 = await iste("yon", "POST", "tanimlar", [{ id: "tekil", veri: { ...veri, kullanicilar: veri.kullanicilar.map((k) => (k.id === "k12-cg" ? { ...k, yetkiler: { ...k.yetkiler, fiyat: { cariGor: true } } } : k)) } }],
    { prefer: "resolution=merge-duplicates,return=minimal" });
  const g2 = await iste("cg", "POST", "rpc/gorebilir", { p_alan: "cari" });
  bekle({ grup: "F7", kim: "yon", ad: "tek izin: yetkiler.gor.cari etkisiz, yetkiler.fiyat.cariGor etkili", gor_cari_yazma: ozet(vY), gorebilir_gor_cari: g1.g, cariGor_yazma: ozet(vY2), gorebilir_cariGor: g2.g },
    vY.status < 300 && g1.g === false && vY2.status < 300 && g2.g === true, "izin adı beklenenden farklı davranıyor");
  sql(`update public.tanimlar set veri = ${j(veri)}::jsonb where id = 'tekil'`);
}
async function f8Grubu() {
  // GİZLİ FİŞİN İPTALİ (937, kullanıcı: "Tutar taşımaması yeterli değil; iptal mali sonucu değiştiriyor. Önceden kararlaştırılmış işlem
  // yetkileri korunmalı."). Ölçülen: (a) iptal kapısı görünürlükten bağımsız olarak BUGÜNKÜ işlem yetkisi mi (silme yoksa ret,
  // görünür fişte de aynı); (b) silme yetkili ama tutarı görmeyen kullanıcının iptal YANITI gizli değer taşıyor mu (çek `onceki`
  // dahil); (c) iptal mali sonucu gerçekten değiştiriyor mu (cari satırı / kasa iptal) ve iz (iptal_eden) yazılıyor mu.
  // Ayrı veritabanı kopyasında koşar (iptal geri alınmaz).
  const cekTam = JSON.parse(sql(`select veri from public.kas_cek where id='k12-q1'`));
  sql(`set session_replication_role = replica;
    insert into public.car_hareket (id, cari_id, tarih, yon, tutar, fis_no, fis_id) values ('k12-h-th1', 'k12-c1', '2026-12-16', 'Alacak', ${FIS.TH1.tutar}, 'k12-TH1', 'k12-TH1');
    insert into public.fis_cek_iz (fis_id, cek_id, onceki, sonraki) values ('k12-TH1', 'k12-q1', ${j({ ...cekTam, durum: "Önceki" })}::jsonb, ${j(cekTam)}::jsonb);
    set session_replication_role = origin;`);
  const veri = JSON.parse(sql(`select veri from public.tanimlar where id='tekil'`));
  const silmesiz = { ...veri, kullanicilar: veri.kullanicilar.map((k) => (k.id !== "k12-cg" ? k : { ...k, yetkiler: Object.fromEntries(Object.entries(k.yetkiler).map(([m, v]) => [m, { ...v, silme: false }])) })) };
  sql(`update public.tanimlar set veri = ${j(silmesiz)}::jsonb where id='tekil'`);
  const r0 = await iste("cg", "POST", "rpc/fis_iptal", { p: { no: "k12-TH1", sebep: "k12" } });
  const r0g = await iste("cg", "POST", "rpc/fis_iptal", { p: { no: "k12-SY1", sebep: "k12" } });
  sql(`update public.tanimlar set veri = ${j(veri)}::jsonb where id='tekil'`);
  bekle({ grup: "F8", kim: "cg(silmesiz)", ad: "silme yetkisi yokken gizli fişin iptali reddedilir (bugünkü işlem yetkisi)", ...ozet(r0) }, r0.status >= 400, "silmesiz iptal geçti");
  bekle({ grup: "F8", kim: "cg(silmesiz)", ad: "aynı ret başka gizli fişte de (kapı görünürlükten bağımsız)", ...ozet(r0g) }, r0g.status >= 400 && r0g.kod === r0.kod, "ret farklı");
  const iptalOnce = sql(`select string_agg(id || '=' || iptal, ' ' order by id) from (select id, iptal from public.stk_fis where id='k12-TH1' union all select id, iptal from public.car_hareket where fis_id='k12-TH1' union all select id, iptal from public.kas_hareket where fis_id='k12-TH1') q`);
  const r1 = await iste("cg", "POST", "rpc/fis_iptal", { p: { no: "k12-TH1", sebep: "k12" } });
  oku("F8", "cg", "silme yetkili, tutarı görmeyen: gizli fişin iptal yanıtı", r1, { iptalOnce }, "kasa");
  const iptalSonra = sql(`select string_agg(id || '=' || iptal, ' ' order by id) from (select id, iptal from public.stk_fis where id='k12-TH1' union all select id, iptal from public.car_hareket where fis_id='k12-TH1' union all select id, iptal from public.kas_hareket where fis_id='k12-TH1') q`);
  const iz = sql(`select coalesce(iptal_eden, '∅') from public.stk_fis where id='k12-TH1'`);
  // 937'de (görme şartı yokken) bu iptal 200 ile işliyordu ve yanıt çekin önceki veri'sini taşıyordu (4 sızıntı, sonra maskelendi).
  // Kullanıcı kararı (b) ile mali etkili fişin iptali görme izni ister → KR168, hiçbir satır değişmez (ayrıntılı ölçüm F9).
  bekle({ grup: "F8", kim: "cg", ad: "silme yetkili, tutarı görmeyen: gizli mali fişin iptali reddedilir, satırlar değişmez", durum: r1.status, kod: r1.kod, iptalOnce, iptalSonra, iptal_eden: iz.replace(/@.*/, "@…") },
    r1.status >= 400 && r1.kod === "KR168" && iptalSonra === iptalOnce && iz === "∅", "gizli mali fiş iptal edildi");
}
// F9 — MALİ ETKİLİ FİŞ İPTALİ GÖRME İZNİ İSTER (kullanıcı kararı (b), 17 Aralık). Ayrı kopyada. Ölçülen:
//   (1) yetkisiz iptal (tekil / toplu / rezervasyonlu; bağlı fiş üstünden; alış / satış koşulu) KR168 ve BÜTÜN public tabloları değişmedi
//       (her tablonun tam içerik özeti, ret öncesi = sonrası);
//   (2) silme yetkisi yoksa ret kodu görünürlükten bağımsız (42501; gizli / görünür / stok fişinde aynı);
//   (3) mali etkisi olmayan stok fişinde işlem yetkisi DEĞİŞMEDİ (cari görmeyen silme yetkili iptal eder);
//   (4) yetkili iptal çalışır (fiş + cari + kasa satırı iptal, çek eski hâline döner, iz yazılır) ve yanıtta o rolün göremeyeceği tohum yok;
//   (5) iptal biçimli öteki yollar (stk_fis_iptal, car_yaz 'iptal', kas_yaz 'hareketIptal') mali satırı değiştiremez.
function tumTablolar() {
  const adlar = sql(`select string_agg(relname, ' ' order by relname) from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p')`).split(" ");
  return sql(adlar.map((t) => `select '${t}:' || md5(coalesce((select string_agg(x::text, '|' order by x::text) from public."${t}" x), ''))`).join(" union all ") + ";")
    .split("\n").sort().join("\n");
}
const tabloFarki = (a, b) => { const x = new Set(a.split("\n")); return b.split("\n").filter((s) => !x.has(s)).map((s) => s.split(":")[0]); };
async function f9Grubu() {
  const cekTam = JSON.parse(sql(`select veri from public.kas_cek where id='k12-q1'`));
  sql(`set session_replication_role = replica;
    insert into public.stk_fis (id, tur, kaynak, tarih, cari_id, aile, onek, tutar, kalemler, para_birimi, kur, aciklama, ek, bagli_fis) values
      ('k12-TH2', 'Tahsilat', 'Cari', now(), 'k12-c1', 'para', 'TH', 26262.62, '[]'::jsonb, 'TRY', 1, 'K12F-FISNOT-TH2', '{}'::jsonb, null),
      ('k12-SY2', 'Sayım', 'Cari', now(), null, 'stok', 'SY', null, '[]'::jsonb, 'TRY', 1, 'K12F-FISNOT-SY2', '{}'::jsonb, 'k12-TH2'),
      ('k12-SY3', 'Sayım', 'Cari', now(), null, 'stok', 'SY', null, '[]'::jsonb, 'TRY', 1, 'K12F-FISNOT-SY3', '{}'::jsonb, null);
    insert into public.car_hareket (id, cari_id, tarih, yon, tutar, fis_no, fis_id) values
      ('k12-h-sf1', 'k12-c1', '2026-12-16', 'Borç', ${FIS.SF1.tutar}, 'k12-SF1', 'k12-SF1'),
      ('k12-h-af1', 'k12-c2', '2026-12-16', 'Alacak', ${FIS.AF1.tutar}, 'k12-AF1', 'k12-AF1'),
      ('k12-h-th1', 'k12-c1', '2026-12-16', 'Alacak', ${FIS.TH1.tutar}, 'k12-TH1', 'k12-TH1'),
      ('k12-h-th2', 'k12-c1', '2026-12-16', 'Alacak', 26262.62, 'k12-TH2', 'k12-TH2');
    insert into public.kas_hareket (id, hesap_id, veri, fis_id) values ('k12-k4', 'kasa-1', '{"id": "k12-k4", "tutar": 26262.62, "fisNo": "k12-TH2"}'::jsonb, 'k12-TH2');
    insert into public.fis_cek_iz (fis_id, cek_id, onceki, sonraki) values ('k12-TH1', 'k12-q1', ${j({ ...cekTam, durum: "Önceki" })}::jsonb, ${j(cekTam)}::jsonb);
    set session_replication_role = origin;`);
  kaydet({ grup: "F9", ad: "fiş kuralı etkin (fis_satir_koru / fis_baslik_koru devrede)", fis_kural_aktif: sql(`select public.fis_kural_aktif()`) });
  const mali = (id) => sql(`select public.mg_fis_mali_etkili('k12-${id}')`);
  kaydet({ grup: "F9", ad: "mali etkili sınıflaması", SF1: mali("SF1"), AF1: mali("AF1"), TH1: mali("TH1"), TH2: mali("TH2"), SY1: mali("SY1"), SY2: mali("SY2"), SY3: mali("SY3") });
  const durumu = (ids) => sql(`select string_agg(id || '=' || iptal, ' ' order by id) from (select id, iptal from public.stk_fis where id = any(array[${ids.map((x) => tirnak(`k12-${x}`)).join(",")}])
     union all select id, iptal from public.car_hareket where fis_id = any(array[${ids.map((x) => tirnak(`k12-${x}`)).join(",")}])
     union all select id, iptal from public.kas_hareket where fis_id = any(array[${ids.map((x) => tirnak(`k12-${x}`)).join(",")}])) q`);
  // (1) yetkisiz → KR168, hiçbir tablo değişmez
  const ret = async (kim, ad, yol, govde, kod = "KR168") => {
    const once = tumTablolar();
    const r = await iste(kim, "POST", yol, govde);
    const degisen = tabloFarki(once, tumTablolar());
    const y = { grup: "F9", kim, ad, ...ozet(r), degisenTablolar: degisen };
    bekle(y, r.status >= 400 && r.kod === kod && degisen.length === 0, `beklenen ${kod} ve değişmeyen tablolar`);
    oku("F9", kim, `${ad} — ret yanıtı`, r, {}, "hepsi");
  };
  await ret("cg", "cari görmeyen: Tahsilat fişi (çekli) tekil iptal", "rpc/fis_iptal", { p: { no: "k12-TH1", sebep: "k12" } });
  await ret("cg", "cari görmeyen: stok fişi, bağlı fişi mali (SY2 → TH2)", "rpc/fis_iptal", { p: { no: "k12-SY2", sebep: "k12" } });
  await ret("cg", "cari görmeyen: toplu [mali etkisiz SY3, mali TH1] — hepsi ya da hiçbiri", "rpc/fis_iptal_toplu", { p: { fisler: ["k12-SY3", "k12-TH1"], sebep: "k12" } });
  await ret("cg", "cari görmeyen: rezervasyonlu iptal [TH1]", "rpc/fis_iptal_rez", { p: { fisler: ["k12-TH1"], sebep: "k12", rez: [] } });
  await ret("as", "alış + satış, cari yok: Tahsilat fişi", "rpc/fis_iptal", { p: { no: "k12-TH2", sebep: "k12" } });
  await ret("c", "yalnız cari: alış fişi (alış izni yok)", "rpc/fis_iptal", { p: { no: "k12-AF1", sebep: "k12" } });
  await ret("c", "yalnız cari: satış fişi (satış izni yok)", "rpc/fis_iptal", { p: { no: "k12-SF1", sebep: "k12" } });
  await ret("ca", "cari + alış: satış fişi", "rpc/fis_iptal_toplu", { p: { fisler: ["k12-SF1"], sebep: "k12" } });
  await ret("cs", "cari + satış: alış fişi (rezervasyonlu yol)", "rpc/fis_iptal_rez", { p: { fisler: ["k12-AF1"], sebep: "k12", rez: [] } });
  // (5) iptal biçimli öteki yollar
  const yol5 = async (kim, ad, yol, govde) => {
    const once = tumTablolar(); const r = await iste(kim, "POST", yol, govde); const degisen = tabloFarki(once, tumTablolar());
    bekle({ grup: "F9", kim, ad, ...ozet(r), degisenTablolar: degisen }, r.status >= 400 && degisen.length === 0, "öteki yol mali satırı değiştirdi");
  };
  await yol5("cg", "stk_fis_iptal ile mali fişin başlığı", "rpc/stk_fis_iptal", { p_fis_id: "k12-TH1", p_sebep: "k12" });
  await yol5("cg", "car_yaz 'iptal' ile fişli cari satırı", "rpc/car_yaz", { p: { iptal: ["k12-h-th1"] } });
  await yol5("cg", "kas_yaz 'hareketIptal' ile fişli kasa satırı", "rpc/kas_yaz", { p: { hareketIptal: ["k12-k1"] } });
  await yol5("cg", "kas_yaz 'hareketIptal' ile fişsiz kasa satırı", "rpc/kas_yaz", { p: { hareketIptal: ["k12-k3"] } });
  // (2) silme yetkisi yok → kod görünürlükten bağımsız
  const veri = JSON.parse(sql(`select veri from public.tanimlar where id='tekil'`));
  sql(`update public.tanimlar set veri = ${j({ ...veri, kullanicilar: veri.kullanicilar.map((k) => (k.id !== "k12-cg" ? k : { ...k, yetkiler: Object.fromEntries(Object.entries(k.yetkiler).map(([m, v]) => [m, { ...v, silme: false }])) })) })}::jsonb where id='tekil'`);
  const kodlar = [];
  for (const no of ["TH1", "SY3", "SY2"]) { const once = tumTablolar(); const r = await iste("cg", "POST", "rpc/fis_iptal", { p: { no: `k12-${no}`, sebep: "k12" } }); kodlar.push(`${no}:${r.status}/${r.kod}/${tabloFarki(once, tumTablolar()).length}`); }
  sql(`update public.tanimlar set veri = ${j(veri)}::jsonb where id='tekil'`);
  bekle({ grup: "F9", kim: "cg(silmesiz)", ad: "silme yetkisi yokken ret kodu mali / stok / bağlı fişte aynı, tablo değişmez", kodlar }, kodlar.every((k) => /^\d+\/42501\/0$/.test(k.slice(k.indexOf(":") + 1))), "kodlar farklı ya da tablo değişti");
  // (3) mali etkisiz stok fişi: işlem yetkisi değişmedi
  const r3 = await iste("cg", "POST", "rpc/fis_iptal", { p: { no: "k12-SY3", sebep: "k12" } });
  oku("F9", "cg", "mali etkisiz stok fişi iptal yanıtı", r3, {}, "hepsi");
  bekle({ grup: "F9", kim: "cg", ad: "mali etkisiz stok fişini (SY3) silme yetkisiyle iptal eder — işlem yetkisi değişmedi", durum: r3.status, sonra: durumu(["SY3"]) }, r3.status === 200 && durumu(["SY3"]) === "k12-SY3=true", "stok fişi iptali reddedildi");
  // (4) yetkili iptaller
  const yetkili = async (kim, ad, yol, govde, ids, ek) => {
    const r = await iste(kim, "POST", yol, govde);
    oku("F9", kim, `${ad} — yanıt`, r, {}, "hepsi");
    const d = durumu(ids);
    const iz = sql(`select string_agg(coalesce(iptal_eden, '∅'), ',') from public.stk_fis where id = any(array[${ids.map((x) => tirnak(`k12-${x}`)).join(",")}])`);
    bekle({ grup: "F9", kim, ad, durum: r.status, sonra: d, iptal_eden: iz.replace(/[^,@]*@[^,]*/g, "…@…"), ...(ek ? ek() : {}) },
      r.status === 200 && !/=false/.test(d) && !iz.includes("∅"), "yetkili iptal işlemedi");
  };
  await yetkili("ca", "cari + alış: alış fişi tekil iptal", "rpc/fis_iptal", { p: { no: "k12-AF1", sebep: "k12" } }, ["AF1"]);
  await yetkili("cs", "cari + satış: satış fişi toplu iptal", "rpc/fis_iptal_toplu", { p: { fisler: ["k12-SF1"], sebep: "k12" } }, ["SF1"]);
  await yetkili("c", "yalnız cari: çekli Tahsilat fişi", "rpc/fis_iptal", { p: { no: "k12-TH1", sebep: "k12" } }, ["TH1"],
    () => ({ cekEskiHalde: sql(`select (veri ->> 'durum') from public.kas_cek where id='k12-q1'`) }));
  await yetkili("c", "yalnız cari: rezervasyonlu iptal, stok fişi + bağlı Tahsilat (SY2 → TH2)", "rpc/fis_iptal_rez", { p: { fisler: ["k12-SY2"], sebep: "k12", rez: [] } }, ["SY2", "TH2"]);
}
async function kos(db, sablon, fn) {
  fiksturKur(db, sablon);
  kopru = await kopruKur({ veritabani: db });
  try { await fn(); } finally {
    try { if (kopru && kopru.kapat) await kopru.kapat(); } catch (e) { /* yok */ }
    try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${db} with (force)`)}`); } catch (e) { /* yok */ }
  }
}
(async () => {
  let rc = 0;
  try {
    await kos(`k12fo_${process.pid}`, ONCE_SABLON, async () => {
      bayrak(true);
      kaydet({ grup: "-", ad: "ÖNCE: M7b1-fk YOK, cari bayrağı açık", sablon: ONCE_SABLON });
      await f5Grubu("ÖNCE");
    });
    await kos(`k12f_${process.pid}`, SABLON, async () => {
      await kGrubu("bayrak kapalı");
      tabanOku();
      bayrak(true);
      kaydet({ grup: "-", ad: "cari bayrağı açıldı (yalnız bu sınama kopyası)", veritabani: "k12f_<pid>", sablon: SABLON, surum: SURUM });
      await f1Grubu();
      await f2Grubu();
      await f3Grubu();
      await f4Grubu();
      await f5Grubu("SONRA");
      await f6Grubu();
      await f7Grubu();
      bayrak(false);
      await kGrubu("bayrak yeniden kapalı");
    });
    await kos(`k12fi_${process.pid}`, SABLON, async () => {
      bayrak(true);
      kaydet({ grup: "-", ad: "F8: gizli fiş iptali (ayrı kopya, cari bayrağı açık)", sablon: SABLON });
      await f8Grubu();
    });
    await kos(`k12fj_${process.pid}`, SABLON, async () => {
      bayrak(true);
      kaydet({ grup: "-", ad: "F9: mali etkili fiş iptali görme izni ister (ayrı kopya, cari bayrağı açık)", sablon: SABLON });
      await f9Grubu();
    });
  } catch (e) {
    console.error(e); rc = 1;
  }
  console.log(`# özet: satır ${satirlar.length} · sızıntı ${sizinti} · sorun ${sorun}`);
  process.exit(rc || (sorun ? 2 : 0));
})();
