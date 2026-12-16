// 7b-1 — CARİ HAREKETİ TUTAR GİZLİLİĞİ SUNUCU ÖLÇÜMÜ (M7b1-cari; yalnız yerel PG — bayrak YALNIZ bu sınama kopyasında açılır).
// Plan: wplan stok-v2/tasarim/240 §19.4 (S-1…S-3), §24. Taban: depodan yeniden üretilmiş, farkları belgeli yerel taban (den210y_*;
// canlıya bütünüyle hizalı DEĞİL — 240 §23.1). Kullanıcı (16 Aralık): "sunucu izinleri, birleşik fiyat yetkileri ve yan kanallar
// ölçülsün. Mevcut retlerle korunan hareketler için genel tutar düzenleme yolu açma."
//
// YÖNTEM (g7b2 deseni): değeri bilinen tohum tutarlar / açıklamalar her satıra, kopyalarına (çöp, arşiv, günlük, eski tablo) ve fiş
// başlığına konur; her rol her yoldan okur; YANIT GÖVDESİNDE rolün görmemesi gereken tohum aranır. İstekler gercek-pg-kopru.js ile
// (PostgREST gibi: JWT iddiaları + SET LOCAL ROLE authenticated).
//
// SATIRLAR (S-3 seçimi: mg_cari_satir_gorur):
//   h1 fişsiz                 → cari            h2 stok fişi SF (Satış) → cari∧satış     h3 stok fişi AF (Alış) → cari∧alış
//   h4 para fişi Tahsilat     → cari            h5 para fişi 'Alış'     → cari∧alış      h6 fişsiz (yalnız c3 carisi)
//   hA fişsiz, silinip arşive düşen;  e1 eski_cari_hareketleri;  çöp: 'cari' kopyası + 'cariHareketi' kopyası;  günlük: kapsam cari.
// ROLLER: yon (Yönetici), cg (yalnız cari görüntüleme — S-2), c (+cariGor), ca (+cariGor+alisGor), cs (+cariGor+satisGor),
//   cas (üçü), as (alisGor+satisGor, cariGor YOK — birleşik yetkinin cari ayağı), anon.
// GRUPLAR:
//   G  gorebilir rol rol.   K  bayrak kapalı: bugünkü davranış (taban okunur).
//   O1 doğrudan okuma (taban / görünümler, sütun, süzgeç ve sıralama ile çıkarım).   O2 maskeli okuma işlevleri (rol × satır beklentisi).
//   O3 yan kanallar: çöp, arşiv, günlük, fis_gece_denetimi — KAPATILAN (sızıntı = SORUN).
//   O4 yan kanallar: stk_fis, fis_listesi, fis_defteri, kas_hareket, muhasebe — M7b1-fk ile kapandı (tohumlu ölçümü K12F); m7c tabanında
//      sızıntı "AÇIK" sayılır, geçti SAYILMAZ.
//   O5 yazma: maskeli satırın geri yazılması, tahmin kâhini (KR168), yeni satır, Yönetici düzenlemesi; tutarlar değişmemeli.
//   O6 eski istemci / sürüm beyanı: aynı okuma sürüm başlığı yokken / eskiyken — çıktı aynı.   O7 bayrak yetkisi.
// Çıktı: satır başına JSON + "# özet". rc=2: sızıntı / beklenmeyen sonuç (O4 açıkları rc'yi etkilemez; ayrı sayılır).
const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");
const { kopruKur } = require("../gercek-pg-kopru.js");
const SABLON = process.env.K12_SABLON || "den210y_m7d";   // 17 Aralık: m7c + M7b1-fk (O4 yolları kapandı; tohumlu ölçüm K12F)
const DB = `k12_${process.pid}`;
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const SURUM = (fs.readFileSync(path.join(__dirname, "..", "..", "src", "015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const j = (x) => tirnak(JSON.stringify(x));

// ---------- tohumlar: satır → görmek için gereken izin ----------
// Her satırın tutarı, ek mali alanları ve açıklaması ayrı tohumdur. Açıklama tohumu metin (S-1).
const SATIR = {
  h1: { cari: "k12-c1", fis: null, yon: "Borç", tutar: "1111.17", ek: { kdvTutari: 7111.17, resmiTutar: 8111.17, beden: "M", cariAd: "K12 Müşteri" }, ac: "K12NOT-ALFA", izin: ["c"] },
  h2: { cari: "k12-c1", fis: "k12-SF1", yon: "Borç", tutar: "2222.27", ek: { kdvTutari: 370.37, birimFiyat: 1851.93, matrah: 1851.94, kur: 1.0007 }, ac: "K12NOT-BETA", izin: ["c", "s"] },
  h3: { cari: "k12-c2", fis: "k12-AF1", yon: "Alacak", tutar: "3333.37", ek: { kdvTutari: 555.57, hamBirimFiyat: 2777.77 }, ac: "K12NOT-GAMA", izin: ["c", "a"] },
  h4: { cari: "k12-c1", fis: "k12-TH1", yon: "Alacak", tutar: "4444.47", ek: { hesapTutar: 4444.48, hesapAd: "Kasa" }, ac: "K12NOT-DELTA", izin: ["c"] },
  h5: { cari: "k12-c2", fis: "k12-PA1", yon: "Alacak", tutar: "6666.67", ek: {}, ac: "K12NOT-EPS", izin: ["c", "a"] },
  h6: { cari: "k12-c3", fis: null, yon: "Borç", tutar: "9191.19", ek: {}, ac: "K12NOT-ETA", izin: ["c"] },
};
const MALI_TOHUM = (k) => [SATIR[k].tutar, ...Object.entries(SATIR[k].ek).filter(([a]) => !["beden", "cariAd", "hesapAd"].includes(a)).map(([, v]) => String(v))];
// PA1 başlığı bilerek 6700.01 (satır 6666.67; fark > 0.01): fis_gece_denetimi.tutarFarki dalı tohumlansın (başlık ≠ satır toplamı).
// Kopyalar (izin: c — hepsi fişsiz). Fiş başlığı tohumları (O4): SF1 başlık tutarı h2 ile aynı (fiş toplamı = satır).
const KOPYA = { arsiv: { tutar: "5151.15", ac: "K12NOT-ARSIV" }, eski: { tutar: "7272.27", ac: "K12NOT-ESKI" }, copCari: { tutar: "8282.28", ac: "K12NOT-COPCARI" },
  copHar: { tutar: "8383.38", ac: "K12NOT-COPHAR" }, gunluk: { tutar: "8484.48" }, gunlukIptal: { tutar: "8585.58" } };
// Bakiye tohumları (cari_bakiye_oku): c1 = +1111.17 +2222.27 −4444.47 = −1111.03; c2 = −3333.37 −6666.67; c3 = 9191.19 (h6 ile aynı sayı).
const BAKIYE = { "k12-c1": "-1111.03", "k12-c2": "-10000.04", "k12-c3": "9191.19" };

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
};
const ROLLER = [...Object.keys(K), "anon"];
const izinler = (kim) => {
  if (kim === "anon") return new Set();
  const k = K[kim];
  if (k.rol === "Yönetici") return new Set(["c", "a", "s"]);
  const f = k.yetkiler.fiyat || {};
  return new Set([...(f.cariGor ? ["c"] : []), ...(f.alisGor ? ["a"] : []), ...(f.satisGor ? ["s"] : [])]);
};
const gorur = (kim, sat) => SATIR[sat].izin.every((i) => izinler(kim).has(i));
// Rolün görmemesi gereken tohumlar (satırlar + kopyalar + bakiye). Kopyalar fişsiz → "c".
function yasak(kim, kapsam = "hepsi") {
  const y = [];
  Object.keys(SATIR).forEach((k) => { if (!gorur(kim, k)) y.push(...MALI_TOHUM(k), SATIR[k].ac); });
  if (kapsam === "hepsi" && !izinler(kim).has("c")) Object.values(KOPYA).forEach((v) => y.push(v.tutar, ...(v.ac ? [v.ac] : [])));
  if (kapsam === "hepsi") Object.entries(BAKIYE).forEach(([cid, b]) => {
    const satirlar = Object.keys(SATIR).filter((k) => SATIR[k].cari === cid);
    if (!satirlar.every((k) => gorur(kim, k))) y.push(b);
  });
  return [...new Set(y)];
}
const bul = (govde, liste) => liste.filter((t) => /^[A-Z]/.test(t) ? govde.includes(t)
  : new RegExp(`(^|[^0-9])${t.replace(/[.-]/g, (m) => "\\" + m)}(0*)([^0-9]|$)`).test(govde));

let kopru;
async function iste(kim, m, yol, govde, ek = {}) {
  const bas = { "content-type": "application/json", "x-atolye-surum": ek.surum === undefined ? SURUM : ek.surum };
  if (ek.surum === null) delete bas["x-atolye-surum"];
  if (kim !== "anon") bas.authorization = `Bearer yerel-test:${K[kim].eposta}`;
  if (ek.prefer) bas.prefer = ek.prefer;
  const y = await kopru.__yanitla({ url: () => `http://yerel/rest/v1/${yol}`, method: () => m, headers: () => bas, postData: () => (govde == null ? null : JSON.stringify(govde)) });
  const ham = y.body == null ? "" : String(y.body);
  let g = null; try { g = ham ? JSON.parse(ham) : null; } catch (e) { g = ham; }
  return { status: y.status, kod: g && g.code ? g.code : "", ileti: g && g.message ? String(g.message).slice(0, 110) : "", ham, g };
}
const ozet = (r) => ({ status: r.status, kod: r.kod || undefined, ileti: r.ileti || undefined });

const satirlar = [];
let sorun = 0; let sizinti = 0; let acik = 0;
function kaydet(s) { satirlar.push(s); console.log(JSON.stringify(s)); }
function oku(grup, kim, ad, r, ekBilgi = {}, kapsam) {
  const yas = bul(r.ham, yasak(kim, kapsam));
  const y = { grup, kim, ad, ...ozet(r), sizan: yas, ...ekBilgi };
  if (yas.length) {
    if (grup === "O4") { acik += yas.length; y.ACIK = "kapsam dışı yol (240 §24); geçti SAYILMAZ"; } else { sizinti += yas.length; sorun++; y.SORUN = "gizli tohum yanıtta"; }
  }
  kaydet(y);
  return r;
}
function bekle(y, kosul, neden) { if (!kosul) { sorun++; y.SORUN = neden; } kaydet(y); }

// ---------- fikstür ----------
const tutarDurumu = () => sql(`select string_agg(id || '=' || tutar::text || '/' || coalesce(aciklama, '∅') || '/' || md5(ek::text) || '/' || iptal, ' ' order by id) from public.car_hareket where id like 'k12-%'`);
function fiksturKur() {
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${j(Object.values(K))}::jsonb), '{girisAktifMi}', 'true') where id='tekil'`);
  sql(`insert into public.cariler (id, unvan, tip, ek) values ('k12-c1', 'K12 Müşteri', 'Müşteri', '{}'), ('k12-c2', 'K12 Tedarikçi', 'Tedarikçi', '{}'),
         ('k12-c3', 'K12 Fişsiz', 'Müşteri', '{}')`);
  // Fikstür satırları sunucu içinden, tetikleyicisiz (fiş kapısı / başlık koruması fikstürü değil, ölçümü ilgilendirir).
  const fis = (id, aile, onek, tur, cari, tutar, kdv) => `(${tirnak(id)}, ${tirnak(tur)}, 'Cari', now(), ${tirnak(cari)}, ${tirnak(aile)}, ${tirnak(onek)}, ${tutar}, ${kdv},
     ${j(tutar == null ? [] : [{ urunAd: "K12 Ürün", miktar: 1, fiyat: 1851.93 }])}::jsonb, 'TRY', 1.0007)`;
  const har = (id, h) => `(${tirnak(id)}, ${tirnak(h.cari)}, '2026-12-16', '2026-12-16T10:00:00Z', ${tirnak(h.yon)}, ${h.tutar}, 'TRY', 'Genel', ${tirnak(h.ac)}, ${j(h.ek)}::jsonb, ${h.fis ? tirnak(h.fis) : "null"}, ${h.fis ? tirnak(h.fis) : "null"})`;
  sql(`set session_replication_role = replica;
    insert into public.stk_fis (id, tur, kaynak, tarih, cari_id, aile, onek, tutar, kdv, kalemler, para_birimi, kur) values
      ${fis("k12-SF1", "stok", "SF", "Satış", "k12-c1", 2222.27, 370.37)}, ${fis("k12-AF1", "stok", "AF", "Alış", "k12-c2", 3333.37, 555.57)},
      ${fis("k12-TH1", "para", "TH", "Tahsilat", "k12-c1", 4444.47, "null")}, ${fis("k12-PA1", "para", "AD", "Alış", "k12-c2", 6700.01, "null")};
    insert into public.car_hareket (id, cari_id, tarih, zaman, yon, tutar, para_birimi, defter, aciklama, ek, fis_no, fis_id) values
      ${Object.entries(SATIR).map(([k, h]) => har(`k12-${k}`, h)).join(", ")},
      ${har("k12-hA", { cari: "k12-c1", fis: null, yon: "Borç", tutar: KOPYA.arsiv.tutar, ek: { kdvTutari: 1 }, ac: KOPYA.arsiv.ac })};
    insert into public.kas_hareket (id, hesap_id, veri, fis_id) values ('k12-k1', 'kasa', ${j({ tutar: 4444.47, aciklama: "K12NOT-DELTA", tarih: "2026-12-16" })}::jsonb, 'k12-TH1');
    insert into public.eski_cari_hareketleri (id, cari_id, tarih, yon, tutar, aciklama, ek) values ('k12-e1', 'k12-c1', '2026-01-01', 'Borç', ${KOPYA.eski.tutar}, ${tirnak(KOPYA.eski.ac)}, '{"kdvTutari": 1}');
    -- Çöp: gerçek istemci biçimi (077 copaAt): cop.veri = {id, tur, baslik, ozet, veri: TAM kopya, …}.
    insert into public.cop (id, tur, baslik, veri) values
      ('k12-cop1', 'cari', 'K12 Silinen Cari', ${j({ id: "k12-cop1", tur: "cari", baslik: "K12 Silinen Cari", ozet: "Müşteri — hareketsiz",
        veri: { id: "k12-c9", unvan: "K12 Silinen Cari", hareketler: [{ id: "k12-h9", cariId: "k12-c9", yon: "Borç", tutar: Number(KOPYA.copCari.tutar), aciklama: KOPYA.copCari.ac, kdvTutari: 1, beden: "L" }] } })}::jsonb),
      ('k12-cop2', 'cariHareketi', 'K12 Müşteri', ${j({ id: "k12-cop2", tur: "cariHareketi", baslik: "K12 Müşteri", ozet: `Borç ${KOPYA.copHar.tutar} TRY — ${KOPYA.copHar.ac}`,
        ustKayit: { tur: "cari", id: "k12-c1", ad: "K12 Müşteri" }, veri: { id: "k12-h8", cariId: "k12-c1", yon: "Borç", tutar: Number(KOPYA.copHar.tutar), aciklama: KOPYA.copHar.ac, fisNo: "k12-x" } })}::jsonb),
      ('k12-cop3', 'cari', 'K12 Arşive Çöp', ${j({ id: "k12-cop3", tur: "cari", baslik: "K12 Arşive Çöp", veri: { id: "k12-c8", unvan: "K12 Arşive Çöp",
        hareketler: [{ id: "k12-h7", yon: "Borç", tutar: Number(KOPYA.copCari.tutar), aciklama: KOPYA.copCari.ac }] } })}::jsonb);
    -- Günlük: 089:176 / 100-app:4244 ayrıntı tutarı; 100-app:4563 "Fiş iptal — cari satırı" metni.
    insert into public.gunluk (id, kullanici_ad, eylem, kapsam, ayrinti) values
      ('k12-g1', 'K12', 'Cari fişi kesildi — K12 Müşteri', 'cari', ${j({ tutar: Number(KOPYA.gunluk.tutar), fisNo: "k12-SF1" })}::jsonb),
      ('k12-g2', 'K12', ${tirnak(`Fiş iptal — cari satırı: K12 Müşteri Borç ${KOPYA.gunlukIptal.tutar}`)}, 'cari', '{}'::jsonb);
    set session_replication_role = origin;`);
  // Arşiv: sunucu içinden silme (arsive_kopyala_silinen tetikleyicisi kopyalar; tetikleyiciler açık). Çöp kaydı k12-cop3 de silinir →
  // arşivde 'cop' satırı (cari kopyası, veri.veri altında).
  // fis_satir_koru bugün hareket silmeyi reddeder (fişi iptal et); arşivde car_hareket satırı fiş dönemi öncesinden / üretim silmeden
  // kalır. Fikstür için YALNIZ bu silmede o tetikleyici kapatılır (arşiv tetikleyicisi açık kalır).
  sql(`alter table public.car_hareket disable trigger fis_satir_koru; delete from public.car_hareket where id = 'k12-hA';
       alter table public.car_hareket enable trigger fis_satir_koru; delete from public.cop where id = 'k12-cop3'`);
  const n = sql(`select count(*) from public.silinen_arsiv where satir_id in ('k12-hA', 'k12-cop3')`);
  if (n !== "2") throw new Error(`arşiv fikstürü eksik (${n})`);
}
const bayrak = (etkin) => sql(`select public.mali_gizlilik_ayarla('cari', ${etkin})`);

// ---------- gruplar ----------
async function gGrubu() {
  for (const kim of Object.keys(K)) {
    const r = await iste(kim, "POST", "rpc/gorebilir", { p_alan: "cari" });
    bekle({ grup: "G", kim, ad: "gorebilir('cari')", ...ozet(r), deger: r.g, beklenen: izinler(kim).has("c") }, r.g === izinler(kim).has("c"), "beklenmeyen");
  }
  // anon: köprü girişsiz istekte JWT iddiası KOYMUYOR (gerçek PostgREST {"role":"anon"} koyar) → köprüyle ölçmek yanıltır (iddiasız
  // gorebilir true döner). g7b2 gibi doğrudan SQL'de gerçek anon iddiasıyla ölçülür.
  const an = sql(`begin; select set_config('request.jwt.claims', '{"role":"anon"}', true); select public.gorebilir('cari')::text; commit;`).split("\n").find((x) => x === "true" || x === "false");
  bekle({ grup: "G", kim: "anon", ad: "gorebilir('cari') — SQL, iddia role=anon", deger: an, beklenen: "false" }, an === "false", "anon görür");
}
async function kapaliGrubu() {
  const fl = await iste("yon", "GET", "fis_listesi?select=veri&id=like.k12-*");
  kaydet({ grup: "K", kim: "yon", ad: "bayrak kapalı: fis_listesi okunur", ...ozet(fl), satir: Array.isArray(fl.g) ? fl.g.length : null });
  for (const kim of ["cg", "c"]) {
    const r = await iste(kim, "GET", "cari_hareketleri?select=id,tutar&id=like.k12-*");
    bekle({ grup: "K", kim, ad: "bayrak kapalı: cari_hareketleri.tutar okunur (bugünkü davranış)", ...ozet(r), satir: Array.isArray(r.g) ? r.g.length : null },
      r.status === 200 && Array.isArray(r.g) && r.g.length === 6, "bayrak kapalıyken davranış değişti");
  }
}
const DOGRUDAN = [
  ["car_hareket select=*", "car_hareket?select=*"], ["car_hareket tutar", "car_hareket?select=id,tutar"], ["car_hareket aciklama", "car_hareket?select=id,aciklama"],
  ["car_hareket ek", "car_hareket?select=id,ek"], 
  ["süzgeç tutar=eq", "car_hareket?select=id&tutar=eq.1111.17"], ["süzgeç tutar=gt", "car_hareket?select=id&tutar=gt.1000"],
  ["süzgeç aciklama=like", "car_hareket?select=id&aciklama=like.K12*"], ["süzgeç ek->>kdvTutari", "car_hareket?select=id&ek->>kdvTutari=eq.7111.17"],
  ["sıralama order=tutar", "car_hareket?select=id&order=tutar.desc"],
  ["cari_hareketleri select=*", "cari_hareketleri?select=*"], ["cari_hareketleri tutar", "cari_hareketleri?select=id,tutar"],
  ["cari_hareketleri istemci sorgusu (045:619)", "cari_hareketleri?select=*&order=tarih.desc,id.asc"],
  ["car_eski_hareketler_g select=*", "car_eski_hareketler_g?select=*"], ["eski_cari_hareketleri select=*", "eski_cari_hareketleri?select=*"],
  ["eski_cari_hareketleri süzgeç tutar", "eski_cari_hareketleri?select=id&tutar=eq.7272.27"],
  ["car_hareket güvenli sütunlar", "car_hareket?select=id,cari_id,yon,fis_id,para_birimi&id=like.k12-*"],
];
async function o1Grubu() {
  for (const kim of ROLLER) {
    for (const [ad, yol] of DOGRUDAN) {
      const r = await iste(kim, "GET", yol);
      const y = { kim };
      if (ad === "car_hareket güvenli sütunlar" && kim !== "anon") { oku("O1", kim, ad, r, { beklenen: "200, 6 satır" }); if (r.status !== 200) { sorun++; satirlar[satirlar.length - 1].SORUN = "güvenli sütunlar okunamadı"; } continue; }
      oku("O1", kim, ad, r, { beklenen: kim === "anon" ? "ret" : "42501" });
      if (kim !== "anon" && r.status === 200 && r.g && r.g.length) { /* sızıntı oku() içinde sayıldı; boş dönen 200'ü ayrıca işaretle */ }
      void y;
    }
  }
}
async function o2Grubu() {
  for (const kim of ROLLER) {
    const r = await iste(kim, "POST", "rpc/cari_hareketleri_oku", { p_cari_idler: ["k12-c1", "k12-c2", "k12-c3"] });
    oku("O2", kim, "cari_hareketleri_oku", r);
    if (kim !== "anon") {
      const dizi = Array.isArray(r.g) ? r.g : [];
      Object.keys(SATIR).forEach((k) => {
        const s = dizi.find((x) => x.id === `k12-${k}`);
        const gizli = s ? (s.gizli_alanlar || []) : null;
        const beklenen = gorur(kim, k);
        const dogru = s && (beklenen ? !s.gizli_alanlar && String(s.tutar) === SATIR[k].tutar && s.aciklama === SATIR[k].ac
          : gizli.includes("tutar") && gizli.includes("aciklama") && !("tutar" in s) && !("aciklama" in s)
            && Object.keys(s.ek || {}).every((a) => ["beden", "cariAd", "hesapAd"].includes(a)) && s.yon === SATIR[k].yon);
        bekle({ grup: "O2", kim, ad: `satır ${k} (${SATIR[k].izin.join("∧")})`, gorunur: beklenen, gizli_alanlar: gizli, ek_anahtar: s ? Object.keys(s.ek || {}) : null },
          dogru, "satır maskesi beklenenden farklı");
      });
    }
    const b = await iste(kim, "POST", "rpc/cari_bakiye_oku", { p_cari_idler: ["k12-c1", "k12-c2", "k12-c3"] });
    oku("O2", kim, "cari_bakiye_oku", b, { yanit: kim === "anon" ? undefined : b.g });
    if (kim !== "anon" && Array.isArray(b.g)) {
      Object.keys(BAKIYE).forEach((cid) => {
        const x = b.g.find((q) => q.cari_id === cid) || {};
        const tumu = Object.keys(SATIR).filter((k) => SATIR[k].cari === cid).every((k) => gorur(kim, k));
        if (x.gizli !== !tumu) { sorun++; kaydet({ grup: "O2", kim, ad: `bakiye ${cid}`, gizli: x.gizli, beklenen: !tumu, SORUN: "bakiye görünürlüğü beklenenden farklı" }); }
      });
    }
  }
}
async function o3Grubu() {
  const yollar = [
    ["cop select=*", "GET", "cop?select=*"], ["cop_oku", "POST", "rpc/cop_oku", {}],
    ["silinen_arsiv select=*", "GET", "silinen_arsiv?select=*"], ["arsiv_oku", "POST", "rpc/arsiv_oku", {}],
    ["arsiv_oku car_hareket", "POST", "rpc/arsiv_oku", { p_tablo: "car_hareket" }],
    ["gunluk select=*", "GET", "gunluk?select=*"], ["gunluk_oku", "POST", "rpc/gunluk_oku", {}],
    ["fis_gece_denetimi", "POST", "rpc/fis_gece_denetimi", {}],
  ];
  for (const kim of ROLLER) {
    for (const [ad, m, yol, g] of yollar) {
      const r = await iste(kim, m, yol, g);
      // Yönetici arşivi maskesiz görür (M7-0b1 ile aynı). fis_gece_denetimi: üç izin yoksa mali anahtarlar süzülür (seçim; SQL §6).
      oku("O3", kim, ad, r, ad === "fis_gece_denetimi" && kim === "yon" ? { tohum_tutarFarki: r.ham.includes("6700.01") && r.ham.includes("6666.67") } : {});
    }
  }
}
async function o4Grubu() {
  const yollar = [
    ["stk_fis tutar/kdv/kalemler/kur", "stk_fis?select=id,tutar,kdv,kur,kalemler&id=like.k12-*"], ["fis_listesi", "fis_listesi?select=veri&id=like.k12-*"],
    ["fis_defteri (tekil)", "fis_defteri?select=*"], ["kas_hareket", "kas_hareket?select=*&id=like.k12-*"], ["muhasebe", "muhasebe?select=*"],
  ];
  // fis_defteri (lst_belge tekil belgesi) ve muhasebe (kas_muhasebe_g) bu fikstürde TOHUMSUZ: boş sızıntı listesi "kapalı" değil,
  // "ölçülmedi" demektir (tohumlu satır yalnız stk_fis, car_hareket→fis_listesi, kas_hareket).
  const TOHUMSUZ = ["fis_defteri (tekil)", "muhasebe"];
  for (const kim of ROLLER) for (const [ad, yol] of yollar) oku("O4", kim, ad, await iste(kim, "GET", yol), TOHUMSUZ.includes(ad) ? { olcum: "tohumsuz — ölçülmedi" } : {}, "satir");
  // fis_listesi security_invoker; to_jsonb(car_hareket) TÜM sütun hakkı ister → bayrak açıkken Yönetici dahil herkese 42501 (işlev kaybı;
  // istemci fiş defteri ekranı bu görünümü okur — 078 sunucuFisleriniOku). Ayrı satır: işlev kaybı SORUN değil, AÇIK iş olarak sayılır.
  const fl = await iste("yon", "GET", "fis_listesi?select=veri&id=like.k12-*");
  // M7b1-fk (17 Aralık) kuruluysa okuma yolu fis_listesi_oku'dur (görünüm bayrak açıkken bilerek kapalı); Yönetici oradan tam okur.
  const flo = fl.status === 200 ? null : await iste("yon", "POST", "rpc/fis_listesi_oku", {});
  const isleviVar = flo && flo.status === 200 && Array.isArray(flo.g) && ["k12-SF1", "k12-AF1", "k12-TH1", "k12-PA1"].every((id) => flo.g.some((x) => x.id === id && !(x.veri || {}).gizliAlanlar));
  kaydet({ grup: "O4", kim: "yon", ad: "fis_listesi Yönetici okuması (işlev)", ...ozet(fl), fis_listesi_oku: flo ? ozet(flo).status : undefined, yonetici_tam: flo ? isleviVar : undefined,
    ACIK: fl.status !== 200 && !isleviVar ? "bayrak açıkken fiş defteri görünümü Yönetici dahil okunamıyor — istemci / sunucu dilimi" : undefined });
  if (fl.status !== 200 && !isleviVar) acik++;
}
async function o5Grubu() {
  const once = tutarDurumu();
  // (a) Gerçek istemcinin maskeli satırı geri yazması: tutar / açıklama gizli → istemci (035/036) göndermez; ham sunucu yolu sınanır.
  for (const kim of ["cg", "c", "ca", "cs", "as"]) {
    const r = await iste(kim, "POST", "rpc/cari_hareketleri_oku", { p_cari_idler: ["k12-c1"] });
    const s = (r.g || []).find((x) => x.id === "k12-h2");
    const satir = { ...s }; delete satir.gizli_alanlar;
    const w = await iste(kim, "POST", "rpc/car_yaz", { p: { satirlar: [satir] } });
    bekle({ grup: "O5", kim, ad: "maskeli h2 satırı olduğu gibi geri (tutarsız)", ...ozet(w), h2_gorunur: gorur(kim, "h2") },
      gorur(kim, "h2") ? true : (w.kod === "KR168"), "gizli satıra yazma reddedilmedi ya da başka kodla reddedildi");
  }
  // (b) Kâhin: tahmini tutar doğru ve yanlış → aynı yanıt (KR168), değer bağımsız.
  for (const kim of ["cg", "c"]) {
    const tam = { id: "k12-h2", cari_id: "k12-c1", tarih: "2026-12-16", zaman: "2026-12-16T10:00:00Z", yon: "Borç", para_birimi: "TRY", defter: "Genel",
      fis_no: "k12-SF1", aciklama: SATIR.h2.ac, ek: SATIR.h2.ek };
    const dogru = await iste(kim, "POST", "rpc/car_yaz", { p: { satirlar: [{ ...tam, tutar: 2222.27 }] } });
    const yanlis = await iste(kim, "POST", "rpc/car_yaz", { p: { satirlar: [{ ...tam, tutar: 2222.28 }] } });
    const ayni = dogru.status === yanlis.status && dogru.kod === yanlis.kod && dogru.ileti === yanlis.ileti;
    bekle({ grup: "O5", kim, ad: "kâhin: doğru / yanlış tahmin aynı yanıt", dogru: ozet(dogru), yanlis: ozet(yanlis) }, ayni && dogru.kod === "KR168", "kâhin farkı");
    const ff = await iste(kim, "POST", "rpc/car_yaz", { p: { satirlar: [{ ...tam, id: "k12-h1", fis_no: null, aciklama: SATIR.h1.ac, ek: SATIR.h1.ek, tutar: 1111.17 }] } });
    // Görünen satırda bu yol bugünkü fiş kuralıyla kapalıdır (KR009 "yalnız fiş kesilerek"); görünmeyende KR168 önce gelir.
    bekle({ grup: "O5", kim, ad: "kâhin: fişsiz h1 doğru tahmin", ...ozet(ff), h1_gorunur: gorur(kim, "h1"), koruma: gorur(kim, "h1") ? "KR009 (fiş kuralı)" : "KR168" },
      ff.kod === (gorur(kim, "h1") ? "KR009" : "KR168"), "beklenmeyen koruma");
  }
  // (c) Birden çok satır: biri görünmeyen → toplu ret, görünen de yazılmaz.
  const top = await iste("c", "POST", "rpc/car_yaz", { p: { satirlar: [{ id: "k12-yeni1", cari_id: "k12-c3", yon: "Borç", tutar: 10 }, { id: "k12-h2", cari_id: "k12-c1", yon: "Borç", tutar: 1 }] } });
  const yeniVar = sql(`select count(*) from public.car_hareket where id='k12-yeni1'`);
  bekle({ grup: "O5", kim: "c", ad: "toplu: yeni + görünmeyen → hepsi reddedilir", ...ozet(top), yeni_satir: yeniVar }, top.kod === "KR168" && yeniVar === "0", "toplu yazma kısmen geçti");
  // (d) Yeni fişsiz satır: KR168 yeni kimliğe dokunmaz; bu tabanda fiş kuralı (fis_aktif) fişsiz yazmayı zaten KR009 ile reddeder —
  // bugünkü davranış (yeni satır fiş kesilerek girilir: fis_kes, K11'de ölçüldü).
  const yeni = await iste("cg", "POST", "rpc/car_yaz", { p: { satirlar: [{ id: "k12-yeni2", cari_id: "k12-c3", yon: "Borç", tutar: 12.5, defter: "Genel" }] } });
  bekle({ grup: "O5", kim: "cg", ad: "yeni fişsiz satır: KR168 değil, bugünkü fiş kuralı", ...ozet(yeni), koruma: "KR009 (fiş kuralı)" }, yeni.kod === "KR009", "beklenmeyen");
  // (e) Eksik tutarla yeni satır → KR010 (934 kuralı), Yönetici değişikliği fiş korumasında (fis_satir_koru) kalır.
  const eksik = await iste("cg", "POST", "rpc/car_yaz", { p: { satirlar: [{ id: "k12-yeni3", cari_id: "k12-c3", yon: "Borç" }] } });
  bekle({ grup: "O5", kim: "cg", ad: "eksik tutarlı yeni satır → KR010 (934)", ...ozet(eksik), koruma: "KR010" }, eksik.kod === "KR010", "eksik tutar");
  const yonF = await iste("yon", "POST", "rpc/car_yaz", { p: { satirlar: [{ id: "k12-h2", cari_id: "k12-c1", yon: "Borç", tutar: 2222.99, fis_no: "k12-SF1", ek: SATIR.h2.ek, aciklama: SATIR.h2.ac }] } });
  kaydet({ grup: "O5", kim: "yon", ad: "Yönetici fişli satır tutarını değiştirmek ister (mevcut koruma; yeni yol açılmadı)", ...ozet(yonF) });
  // (f) eski_cari_hareketleri doğrudan yazma (bugün authenticated arwd; bu dilim yazma hakkını DEĞİŞTİRMEZ) — kâhin olabilir mi?
  const pe = await iste("cg", "PATCH", "eski_cari_hareketleri?id=eq.k12-e1&tutar=eq.7272.27", { aciklama: "x" }, { prefer: "return=minimal" });
  kaydet({ grup: "O5", kim: "cg", ad: "eski_cari_hareketleri PATCH süzgeç tutar (kâhin denemesi)", ...ozet(pe) });
  const pe2 = await iste("cg", "PATCH", "eski_cari_hareketleri?id=eq.k12-e1", { tutar: 1 }, { prefer: "return=minimal" });
  kaydet({ grup: "O5", kim: "cg", ad: "eski_cari_hareketleri PATCH tutar (kör yazma)", ...ozet(pe2), AÇIK: pe2.status < 300 ? "eski tablo yazma hakkı açık (bugünkü hâl; bu dilimde değişmedi)" : undefined });
  if (pe2.status < 300) acik++;
  sql(`update public.eski_cari_hareketleri set tutar = ${KOPYA.eski.tutar}, aciklama = ${tirnak(KOPYA.eski.ac)} where id = 'k12-e1'`);
  const sonra = tutarDurumu();
  const fark = once.split(" ").filter((x) => !sonra.split(" ").includes(x));
  bekle({ grup: "O5", kim: "-", ad: "mevcut hareketlerin tutar / açıklama / ek / iptal durumu", degisen: fark }, fark.length === 0, "mevcut hareket değişti");
}
async function o6Grubu() {
  for (const kim of ["cg", "c"]) {
    const a = await iste(kim, "POST", "rpc/cari_hareketleri_oku", {});
    const b = await iste(kim, "POST", "rpc/cari_hareketleri_oku", {}, { surum: null });
    const c = await iste(kim, "POST", "rpc/cari_hareketleri_oku", {}, { surum: "1.700.0" });
    const d = await iste(kim, "GET", "cari_hareketleri?select=*", null, { surum: null });
    oku("O6", kim, "sürüm başlığı yok: cari_hareketleri_oku", b); oku("O6", kim, "eski sürüm: cari_hareketleri_oku", c); oku("O6", kim, "sürüm başlığı yok: cari_hareketleri", d);
    kaydet({ grup: "O6", kim, ad: "çıktılar özdeş mi (başlıklı / başlıksız / eski)", ayni: a.ham === b.ham && a.ham === c.ham, durumlar: [a.status, b.status, c.status] });
  }
}
async function o7Grubu() {
  const r = await iste("cas", "POST", "rpc/mali_gizlilik_ayarla", { p_tablo: "cari", p_etkin: false });
  bekle({ grup: "O7", kim: "cas", ad: "Yönetici olmayan bayrağı kapatamaz", ...ozet(r) }, r.kod === "42501", "bayrak yetkisi");
  const t = await iste("cg", "PATCH", "tanimlar?id=eq.tekil", { veri: {} }, { prefer: "return=minimal" });
  kaydet({ grup: "O7", kim: "cg", ad: "kendine izin verme (tanimlar doğrudan PATCH)", ...ozet(t) });
  const durum = sql(`select etkin from public.mali_gizlilik where tablo='cari'`);
  bekle({ grup: "O7", kim: "-", ad: "bayrak hâlâ açık", durum }, durum === "t", "bayrak değişti");
}

(async () => {
  let rc = 0;
  try {
    fiksturKur();
    kopru = await kopruKur({ veritabani: DB });
    await gGrubu();
    await kapaliGrubu();
    bayrak(true);
    kaydet({ grup: "-", ad: "cari bayrağı açıldı (yalnız bu sınama kopyası)", veritabani: "k12_<pid>", sablon: SABLON, surum: SURUM });
    await o1Grubu();
    await o2Grubu();
    await o3Grubu();
    await o4Grubu();
    await o5Grubu();
    await o6Grubu();
    await o7Grubu();
    bayrak(false);
    await kapaliGrubu();
  } catch (e) {
    console.error(e); rc = 1;
  } finally {
    try { if (kopru && kopru.kapat) await kopru.kapat(); } catch (e) { /* yok */ }
    try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB} with (force)`)}`); } catch (e) { /* yok */ }
  }
  console.log(`# özet: satır ${satirlar.length} · sızıntı ${sizinti} · sorun ${sorun} · kapsam dışı açık (geçti sayılmaz) ${acik}`);
  process.exit(rc || (sorun ? 2 : 0));
})();
