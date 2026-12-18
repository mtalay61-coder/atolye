#!/usr/bin/env node
// K16 — SİPARİŞ KALEM FİYATI: SUNUCU YAZMA VE OKUMA YOLLARI (7b-2; YALNIZ YEREL PG). Plan: wplan stok-v2/tasarim/240 §28.2, §29.
// Kullanıcı (17 Aralık): "'Sipariş yazma koruması hazır' ifadesini yalnız istemci korumasına dayandırma. Doğrudan sunucu çağrısı,
// eksik/gizli fiyat, açık sıfır ve bekleyen yeniden gönderim yollarını ölç; okumayı kapatmadan veri kaybı olmadığını doğrula." +
// "Satış siparişinde satış, alış siparişinde alış fiyatı izni ... Türü belirsiz veya 'Her İkisi' kayıtlarda iki izin." + "Fiziksel
// sipariş/üretim işlemleri gizli fiyat yüzünden durmasın. Mali işlem için gereken yetki ve fiyat denetimleri korunsun."
// YÖNTEM: her deneme kendi işleminde, hesap JWT'siyle (`authenticated`), sonra GERİ ALINIR; sonuç işlemin içinde ölçülür. Doğrudan REST
// yolu = aynı rolün tabloya doğrudan SQL'i (PostgREST'in yaptığı). İstemci yükleri `test/erp.cjs`'ten (uygulamanın kendi kodu): kalem satırı
// `TABLO_SEMA.siparisler.cocuklar` (035 `cikar` → 036 `korunanAltSutun`), teslim cari satırı `paraFisiYuku` / `fisKesCariSatiri`.
// İKİ TABAN: K16_DB_ONCE (paket yok — bugünkü davranış) ve K16_DB (M7b2 kurulu; bayrak bu kopyada açılır / kapanır).
// Taban: depodan yeniden üretilmiş, farkları belgeli yerel taban; canlıya hizalı SAYILMAZ.
// Kullanım: cd test && node derle.js && node inceleme/k16-siparis-fiyat-sunucu.js [once|sonra]
const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");
const { Client } = require("pg");
const E = require("../erp.cjs");

const KIP = process.argv[2] || "once";
const SABLON = process.env.K16_SABLON || (KIP === "once" ? "den210y_m7f" : "den210y_m7g");
const PSQL = `psql -U ${process.env.PGUSER || "postgres"} -h ${process.env.PGHOST || "localhost"} -X -q`;
const SURUM = (fs.readFileSync(path.join(__dirname, "..", "..", "src", "015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const DB = `k16_${KIP}_${process.pid}`;
const sql = (q) => execSync(`${PSQL} -d ${DB} -At -v ON_ERROR_STOP=1`, { input: q, encoding: "utf8" }).trim();
const tirnak = (s) => `'${String(s).replace(/'/g, "''")}'`;
const j = (x) => tirnak(JSON.stringify(x));

// Tohum fiyatlar (yanıtta aranır). izin: görmek / yazmak için gereken fiyat izni.
const KALEM = {
  "k16-ks1": { sip: "k16-sat", fiyat: 81818.18, izin: ["s"] },
  "k16-ks2": { sip: "k16-sat", fiyat: 82828.28, izin: ["s"] },
  "k16-ka1": { sip: "k16-als", fiyat: 83838.38, izin: ["a"] },
  "k16-kx1": { sip: "k16-her", fiyat: 84848.48, izin: ["a", "s"] },   // tür "Her İkisi" (belirsiz) → iki izin
  "k16-kn1": { sip: "k16-bos", fiyat: 85858.58, izin: ["a", "s"] },   // tür boş → iki izin
};
const SIPARIS = { "k16-sat": "Satış", "k16-als": "Alış", "k16-her": "Her İkisi", "k16-bos": null };
const MODS = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo"];
const yetki = (fiyat) => ({ ...Object.fromEntries(MODS.map((m) => [m, { goruntuleme: true, kaydetme: true, duzenleme: true, silme: true }])), ...(fiyat ? { fiyat } : {}) });
const K = {
  yon: { id: "k16-y", ad: "K16 Yönetici", kullaniciAdi: "k16yon", eposta: "k16yon@atolye.local", rol: "Yönetici", yetkiler: yetki() },
  cg: { id: "k16-cg", ad: "K16 Depo", kullaniciAdi: "k16cg", eposta: "k16cg@atolye.local", rol: "Kullanıcı", yetkiler: yetki() },
  c: { id: "k16-c", ad: "K16 Cari", kullaniciAdi: "k16c", eposta: "k16c@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ cariGor: true }) },
  s: { id: "k16-s", ad: "K16 Satış", kullaniciAdi: "k16s", eposta: "k16s@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ satisGor: true }) },
  a: { id: "k16-a", ad: "K16 Alış", kullaniciAdi: "k16a", eposta: "k16a@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ alisGor: true }) },
  cs: { id: "k16-cs", ad: "K16 Cari Satış", kullaniciAdi: "k16cs", eposta: "k16cs@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ cariGor: true, satisGor: true }) },
  as: { id: "k16-as", ad: "K16 Fiyatçı", kullaniciAdi: "k16as", eposta: "k16as@atolye.local", rol: "Kullanıcı", yetkiler: yetki({ alisGor: true, satisGor: true }) },
};
const izinler = (kim) => (K[kim].rol === "Yönetici" ? new Set(["c", "a", "s"]) : new Set(Object.entries(K[kim].yetkiler.fiyat || {}).filter(([, v]) => v).map(([k]) => k[0])));
const gorur = (kim, kalem) => KALEM[kalem].izin.every((i) => izinler(kim).has(i));

let gecen = 0; let kalan = 0;
const satirlar = [];
function kayit(s, ok) { if (ok === true) gecen += 1; else if (ok === false) { kalan += 1; s.SORUN = s.SORUN || "beklenmeyen sonuç"; } satirlar.push(s); console.log(JSON.stringify(s)); }

function kur() {
  execSync(`${PSQL} -d postgres -c ${JSON.stringify(`create database ${DB} template ${SABLON}`)}`);
  // TABAN FARKI (belgeli): den210y soyunda `pln_bag_koru` B1'in renk-adı defterine (`tanim_ad_gecmisi`) başvuruyor ama tablo kurulu
  // değil; plpgsql koşulu tek sorgu olarak hazırladığı için `to_regclass` korumasına rağmen HER kalem güncellemesi 42P01 ile düşüyor
  // (K16 ilk koşusu). Yalnız bu kopyada tablo 26-b1-uygula.sql tanımıyla kurulur; B1'in geri kalanı kurulmaz.
  sql(`create table if not exists public.tanim_ad_gecmisi (id bigserial primary key, renk_id text not null, eski_ad text not null,
    eski_nrm text not null, yeni_ad text not null, zaman timestamptz not null default now(), eposta text)`);
  sql(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{kullanicilar}', ${j(Object.values(K))}::jsonb), '{girisAktifMi}', 'true') where id = 'tekil'`);
  sql(`set session_replication_role = replica;
    insert into public.cariler (id, unvan, tip, ek) values ('k16-ted', 'K16 Tedarikçi', 'Tedarikçi', '{}') on conflict do nothing;
    insert into public.siparisler (id, siparis_no, tip, cari_id, durum, tarih) values
      ${Object.entries(SIPARIS).map(([id, tip]) => `(${tirnak(id)}, ${tirnak(id.toUpperCase())}, ${tip ? tirnak(tip) : "null"}, ${tip === "Alış" ? "'k16-ted'" : "'inc-musteri'"}, 'Bekliyor', '2026-12-17')`).join(", ")};
    insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, fiyat, para_birimi, sira, ek) values
      ${Object.entries(KALEM).map(([id, k], i) => `(${tirnak(id)}, ${tirnak(k.sip)}, 'inc-bot', 'İnceleme Bot', '1054 - Siyah/Vizon Yılan', '40', 10, 0, ${k.fiyat}, 'TRY', ${i}, '{"kdvOrani": 10}')`).join(", ")};
    set session_replication_role = origin;`);
}

let pg;
// Bir deneme: kendi işleminde, rolün JWT'siyle; `olc` işlemin içinde (postgres olarak değil — aynı bağlantı, rol geri alınarak) ölçer.
async function dene(kim, fn, olc) {
  await pg.query("begin");
  let sonuc; let olcum = null;
  try {
    if (kim) {
      await pg.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
        [JSON.stringify({ role: "authenticated", email: K[kim].eposta, sub: `00000000-0000-0000-0000-0000000016${String(Object.keys(K).indexOf(kim)).padStart(2, "0")}` }), JSON.stringify({ "x-atolye-surum": SURUM })]);
      await pg.query("set local role authenticated");
    }
    const r = await fn();
    await pg.query("set constraints all immediate");
    sonuc = { tamam: true, r };
  } catch (e) { sonuc = { tamam: false, kod: e.code, ileti: String(e.message).slice(0, 160) }; }
  try {
    if (sonuc.tamam) { await pg.query("reset role"); await pg.query("select set_config('request.jwt.claims', '', true)"); olcum = olc ? await olc() : null; }
  } catch (e) { olcum = { olcumHatasi: String(e.message).slice(0, 120) }; }
  await pg.query("rollback");
  return { ...sonuc, olcum };
}
// Elle oturum (yan kanal / geri alma / tür adımları önce postgres olarak hazırlık yapar): JWT + sürüm başlığı (stk_istemci_koru AT001).
const oturum = (kim, rolGec) => pg.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
  [JSON.stringify({ role: "authenticated", email: K[kim].eposta, sub: "00000000-0000-0000-0000-000000001690" }), JSON.stringify({ "x-atolye-surum": SURUM })])
  .then(() => (rolGec === false ? null : pg.query("set local role authenticated")));
const kalemDurum = async (id) => (await pg.query("select fiyat::text, miktar::text, para_birimi from public.siparis_kalemleri where id = $1", [id])).rows[0] || null;
const altYaz = (satirlar, sil) => pg.query("select public.alt_yaz($1::jsonb) r", [JSON.stringify({ siparis_kalemleri: { satirlar, sil: sil || [] } })]).then((x) => x.rows[0].r);
const ham = (id) => ({ id, siparis_id: KALEM[id].sip, urun_id: "inc-bot", urun_ad: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan", beden: "40", miktar: 10, karsilanan: 0, para_birimi: "TRY", sira: 0 });

// İstemcinin kendi satır çıkarıcısı (035 → 036): fiyatı görünmeyen (okunmamış / gizli) kalemde `fiyat` HİÇ gitmez.
const cocuk = E.TABLO_SEMA.siparisler.cocuklar.find((c) => c.tablo === "siparis_kalemleri");
const istemciSatiri = (kalem) => cocuk.cikar({ id: KALEM[kalem.id].sip, kalemler: [kalem] })[0];

async function main() {
  console.log(`# K16 — sipariş kalem fiyatı, sunucu yolları; kip ${KIP}; şablon ${SABLON}; istemci ${SURUM}`);
  kur();
  pg = new Client({ host: process.env.PGHOST || "localhost", user: process.env.PGUSER || "postgres", database: DB });
  await pg.connect();
  const paketVar = (await pg.query("select to_regprocedure('public.siparis_kalemleri_oku(integer, integer, text[])') is not null v")).rows[0].v;
  const bayrakAyarla = async (etkin) => { if (paketVar) await pg.query("select public.mali_gizlilik_ayarla('siparis', $1)", [etkin]); };
  // D1 (957): son zincirde (taze kur.sh: M7b2 + M10 + M11) açık dönem D1 — D0 yolları (174 `uretim_planla`, eski `fis_kes` stok teslimi)
  // kapalı; planlama M10 `siparis_uretim_planla` / `siparis_uretim_plan_geri_al` ile. P ve T dalları döneme göre seçilir.
  const D1 = (await pg.query("select to_regclass('public.stk2_ayar') is not null and coalesce((select acik_donem from public.stk2_ayar where id = 'tekil'), 'D0') <> 'D0' v")).rows[0].v;
  console.log(`# açık dönem ${D1 ? "D1 (yeni model; P = M10 siparis_uretim_planla, T = eski teslim yolunun kapalı olduğu)" : "D0"}`);
  const ACIK = paketVar;   // SONRA kipinde bayrak açık ölçülür; ÖNCE kipinde paket yok
  if (ACIK) await bayrakAyarla(true);
  console.log(`# paket ${paketVar ? "VAR (M7b2), bayrak AÇIK" : "YOK (bugünkü davranış)"}`);
  // SIRA (kullanıcı: "önce veriyi koruyup sonra görünürlüğü kapatma" / "okumayı kapatmadan veri kaybı olmadığını doğrula"): bayrak açık,
  // ama okuma bu kopyada AÇIK bırakılır (tablo hakkı geri verilir) → yazma yolları okuma kapanmadan ölçülür; okuma sonra kapatılır.
  let OKUMA_KAPALI = false;
  if (ACIK) await pg.query("grant select on public.siparis_kalemleri to authenticated");
  console.log(`# aşama 1: yazma yolları — okuma ${ACIK ? "AÇIK (bayrak açık, tablo hakkı geri verildi)" : "açık (paket yok)"}`);
  const korur = (kim, kalem) => ACIK && !gorur(kim, kalem);   // SONRA beklentisi: korunan (rol fiyatı görmüyor)
  // İstemci kuralı (036): eksik fiyat "gönderilmez" → ÖNCE de güvenli. Ölçülen: sunucu kendi başına koruyor mu?

  // ---- D: DOĞRUDAN TABLO YAZMASI (PostgREST PATCH / POST / DELETE) ----
  for (const kim of ["cg", "s", "yon"]) {
    const u = await dene(kim, () => pg.query("update public.siparis_kalemleri set fiyat = 1 where id = 'k16-ks1'"), () => kalemDurum("k16-ks1"));
    kayit({ grup: "D1", kim, ad: "PATCH fiyat", tamam: u.tamam, kod: u.kod, sonra: u.olcum }, !u.tamam && u.kod === "42501");
    const i = await dene(kim, () => pg.query("insert into public.siparis_kalemleri (id, siparis_id, miktar, fiyat) values ('k16-yeni-d', 'k16-sat', 1, 5)"));
    kayit({ grup: "D2", kim, ad: "POST yeni kalem", tamam: i.tamam, kod: i.kod }, !i.tamam && i.kod === "42501");
  }

  // ---- A: alt_yaz (bütün istemci yazma yolları bundan geçer: REST alt, fis_kes alt, plan, teslim, bekleyen defter) ----
  const VAKA = [
    // [kod, ad, satır üretici, korumalıda beklenen: "ok" (fiyat aynı) | "ret"]
    ["A1", "eksik fiyat (yalnız miktar; fiyat anahtarı yok)", (id) => ({ ...ham(id), miktar: 12 }), "ok"],
    ["A2", "açık null fiyat", (id) => ({ ...ham(id), fiyat: null }), "ret"],
    ["A3", "açık sıfır fiyat", (id) => ({ ...ham(id), fiyat: 0 }), "ret"],
    ["A4", "kâhin: doğru tahmin (aynı değer)", (id) => ({ ...ham(id), fiyat: KALEM[id].fiyat }), "ret"],
    ["A5", "kâhin: yanlış tahmin", (id) => ({ ...ham(id), fiyat: 1 }), "ret"],
    ["A6", "istemci satırı: fiyatı okunmamış kalem (birimFiyat yok)", (id) => istemciSatiri({ id, urunId: "inc-bot", urunAd: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan", beden: "40", miktar: 11, paraBirimi: "TRY" }), "ok"],
    ["A7", "istemci satırı: sunucu gizli dedi (gizliAlanlar)", (id) => istemciSatiri({ id, urunId: "inc-bot", urunAd: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan", beden: "40", miktar: 11, paraBirimi: "TRY", birimFiyat: 0, gizliAlanlar: ["fiyat"] }), "ok"],
  ];
  for (const kim of ["cg", "c", "s", "a", "as", "yon"]) for (const id of ["k16-ks1", "k16-ka1", "k16-kx1", "k16-kn1"]) for (const [kod, ad, yap, korunurken] of VAKA) {
    const satir = yap(id);
    const d = await dene(kim, () => altYaz([satir]), () => kalemDurum(id));
    const fiyatGitti = Object.prototype.hasOwnProperty.call(satir, "fiyat");
    const kor = korur(kim, id);
    let ok;
    if (!d.tamam) ok = kor && korunurken === "ret" && d.kod === "KR168";
    else if (kor) ok = korunurken === "ok" && d.olcum && d.olcum.fiyat === String(KALEM[id].fiyat);
    else ok = d.olcum && d.olcum.fiyat === (fiyatGitti ? (satir.fiyat == null ? null : String(satir.fiyat)) : String(KALEM[id].fiyat));
    // ÖNCE kipinde "veri kaybı" = görmeyen rolün yazması fiyatı DEĞİŞTİRDİ (sunucu korumuyor).
    const kayip = d.tamam && !gorur(kim, id) && d.olcum && d.olcum.fiyat !== String(KALEM[id].fiyat);
    kayit({ grup: kod, kim, kalem: id, ad, fiyatGonderildi: fiyatGitti, tamam: d.tamam, kod: d.kod, ileti: d.tamam ? undefined : d.ileti, sonraFiyat: d.olcum && d.olcum.fiyat, gorur: gorur(kim, id), kayip: kayip || undefined },
      ACIK ? ok : (kayip ? false : true));
  }
  // A8 bekleyen yeniden gönderim: aynı yük iki kez (Jut tekrarı) — fiyat değişmez, miktar bir kez uygulanmış hâlde.
  for (const kim of ["cg", "s"]) {
    const satir = istemciSatiri({ id: "k16-ks2", urunId: "inc-bot", urunAd: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan", beden: "40", miktar: 13, paraBirimi: "TRY" });
    const d = await dene(kim, async () => { await altYaz([satir]); return altYaz([satir]); }, () => kalemDurum("k16-ks2"));
    kayit({ grup: "A8", kim, ad: "bekleyen yeniden gönderim (aynı yük iki kez)", tamam: d.tamam, kod: d.kod, sonra: d.olcum },
      d.tamam && d.olcum.fiyat === String(KALEM["k16-ks2"].fiyat) && d.olcum.miktar === "13");
  }
  // A11 kâhin — gerçek fiyatı 0 / boş olan kalem: açık 0 / boş göndermek değer AYNI olduğundan tablo kuralı (değer farkı) görmez; yanıtın
  // başarı / ret olması "fiyat 0 mı" sorusunu yanıtlardı. Beklenen (paket): anahtar gönderildiği için değerden bağımsız KR168.
  for (const kim of ["cg", "s"]) for (const [ad, gercek, giden] of [["gerçek 0, açık 0", 0, 0], ["gerçek boş, açık boş", null, null]]) {
    const d = await dene(null, async () => {
      await pg.query("insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, fiyat, para_birimi, sira) values ('k16-ks0', 'k16-sat', 'inc-bot', 'İnceleme Bot', '1054 - Siyah/Vizon Yılan', '42', 1, 0, $1, 'TRY', 7)", [gercek]);
      await oturum(kim);
      return altYaz([{ id: "k16-ks0", siparis_id: "k16-sat", miktar: 1, fiyat: giden }]);
    }, () => kalemDurum("k16-ks0"));
    const kor = ACIK && !izinler(kim).has("s");
    kayit({ grup: "A11", kim, ad: `kâhin: ${ad}`, tamam: d.tamam, kod: d.kod, sonra: d.olcum }, kor ? (!d.tamam && d.kod === "KR168") : d.tamam);
  }
  // A9 yeni kalem: fiyat 0 (form varsayılanı) / dolu fiyat / fiyatsız.
  for (const kim of ["cg", "s"]) for (const [ad, fiyat] of [["yeni kalem fiyat 0", 0], ["yeni kalem dolu fiyat", 5000], ["yeni kalem fiyatsız", undefined]]) {
    const satir = { id: `k16-yeni-${kim}`, siparis_id: "k16-sat", urun_id: "inc-bot", urun_ad: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan", beden: "41", miktar: 1, karsilanan: 0, para_birimi: "TRY", sira: 9, ...(fiyat === undefined ? {} : { fiyat }) };
    const d = await dene(kim, () => altYaz([satir]), () => kalemDurum(`k16-yeni-${kim}`));
    const kor = ACIK && !izinler(kim).has("s");
    const ok = kor && fiyat ? (!d.tamam && d.kod === "KR168") : d.tamam;
    kayit({ grup: "A9", kim, ad, tamam: d.tamam, kod: d.kod, sonra: d.olcum }, ok);
  }
  // A10 silme: kalem silmek fiziksel işlemdir — reddedilmez; arşive fiyatıyla düşer (okuması kısıtlı, S1).
  for (const kim of ["cg"]) {
    const d = await dene(kim, () => altYaz([], ["k16-ks2"]), async () => (await pg.query("select count(*)::int n from public.silinen_arsiv where tablo = 'siparis_kalemleri' and satir_id = 'k16-ks2'")).rows[0].n);
    kayit({ grup: "A10", kim, ad: "kalem silme (fiziksel)", tamam: d.tamam, kod: d.kod, arsivde: d.olcum }, d.tamam && d.olcum === 1);
  }

  // ---- G: ÇÖPTEN GERİ ALMA — maskeli kopyadan (fiyatsız) geri yazılan kalem fiyatını kaybetmemeli (arşivden doldurma) ----
  for (const kim of ["cg", "s"]) {
    const d = await dene(null, async () => {
      await pg.query("delete from public.siparis_kalemleri where id = 'k16-ks2'");
      await oturum(kim);
      return altYaz([istemciSatiri({ id: "k16-ks2", urunId: "inc-bot", urunAd: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan", beden: "40", miktar: 10, paraBirimi: "TRY",
        // İstemcinin elindeki kopya: maskeli okumada (bayrak açık, izinsiz) fiyatsız + gizliAlanlar; aksi hâlde fiyatıyla.
        ...(ACIK && !gorur(kim, "k16-ks2") ? { gizliAlanlar: ["birimFiyat"] } : { birimFiyat: KALEM["k16-ks2"].fiyat }) })]);
    }, () => kalemDurum("k16-ks2"));
    kayit({ grup: "G1", kim, ad: "çöpten geri alma: fiyatsız kopya geri yazıldı", tamam: d.tamam, kod: d.kod, sonra: d.olcum },
      d.tamam && d.olcum && d.olcum.fiyat === String(KALEM["k16-ks2"].fiyat));
  }
  // ---- Y: İZİN YÜKSELTME — tür değiştirme / kalemi başka türde siparişe taşıma (fiyatı alış izniyle görmek için) ----
  for (const kim of ["a", "as"]) {
    const y1 = await dene(null, async () => {
      await oturum(kim, false);
      await pg.query("update public.siparisler set tip = 'Alış' where id = 'k16-sat'");
    });
    kayit({ grup: "Y1", kim, ad: "fiyatlı Satış siparişinin türünü Alış yapma (yazar: sunucu işlevi, oturum JWT'si)", tamam: y1.tamam, kod: y1.kod },
      ACIK && kim === "a" ? (!y1.tamam && y1.kod === "KR168") : y1.tamam);
    const y2 = await dene(kim, () => altYaz([{ ...ham("k16-ks1"), siparis_id: "k16-als" }]), () => kalemDurum("k16-ks1"));
    kayit({ grup: "Y2", kim, ad: "Satış kalemini Alış siparişine taşıma (fiyat anahtarı yok)", tamam: y2.tamam, kod: y2.kod },
      ACIK && kim === "a" ? (!y2.tamam && y2.kod === "KR168") : y2.tamam);
  }
  // ---- P: FİZİKSEL — fiyatı görmeyen kullanıcı üretim planlar (kısmi: bölünen yeni kalem kaynağın sunucu fiyatını taşır) ----
  for (const kim of ["cg", "s"]) {
    const yer = "«URT1»";
    const y = { istek: `k16-pln-${kim}`, siparisId: "sp-inc-1", noTaban: 10000,
      kalemOnce: [{ id: "kl-inc-41", miktar: 6, karsilanan: 0, referansNo: null }],
      kalemSatirlari: [
        { id: "kl-inc-41", siparis_id: "sp-inc-1", urun_id: "inc-bot", urun_ad: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan", beden: "41", miktar: 1, karsilanan: 0, planlama: { tip: "Üretim", referansNo: yer }, sira: 1 },
        { id: "k16-kl-yeni", siparis_id: "sp-inc-1", urun_id: "inc-bot", urun_ad: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan", beden: "41", miktar: 5, karsilanan: 0, planlama: null, sira: 2 }],
      kalemKaynak: { "k16-kl-yeni": "kl-inc-41" },
      uretim: [{ id: "k16-uretim", siparis_no: yer, takip_kodu: yer, urun_id: "inc-bot", model: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan", adet: 1,
        beden_miktarlari: [{ beden: "41", miktar: 1 }], proses_ilerleme: [], rezervasyon_siparis_id: "sp-inc-1", asama: "Planlandı", stoga_eklendi_mi: false,
        hurda_telafisi_mi: false, not_metni: "Kaynak: SAT-9001" }],
      rezervasyonlar: [{ id: "k16-srez", urun_id: "zc-deri", urun_ad: "ZC Deri", renk: "Siyah", beden: "Standart", birim: "Adet", siparis_id: "sp-inc-1",
        siparis_no: "SAT-9001", uretim_no: yer, miktar: 0.5, tuketilen: 0, tarih: "2026-12-17T10:00:00Z" }] };
    if (D1) {
      // D1: M10 yükü (rezervasyon alanı yok — D1'de açık ret KR132); bölünen kalem kaynağın SUNUCU satırının kopyası.
      const yD1 = { ...y }; delete yD1.rezervasyonlar;
      yD1.uretim = y.uretim.map((u) => { const k = { ...u }; delete k.rezervasyon_siparis_id; return k; });
      const kahin = (fiyat) => ({ ...yD1, istek: `${yD1.istek}-k${fiyat}`, kalemSatirlari: yD1.kalemSatirlari.map((x) => ({ ...x, fiyat })) });
      const olc = async () => (await pg.query("select id, fiyat::text, miktar::text from public.siparis_kalemleri where id in ('kl-inc-41', 'k16-kl-yeni') order by id")).rows;
      const d = await dene(kim, () => pg.query("select public.siparis_uretim_planla($1::jsonb) r", [JSON.stringify(yD1)]), olc);
      const tam = (o) => o && o.length === 2 && o.every((r) => r.fiyat === "100");
      kayit({ grup: "P1", kim, ad: "D1 üretim planlama (M10; kısmi, kalem bölünür) — bölünen kalem fiyatı sunucudan, kaynak fiyatı aynı", tamam: d.tamam, kod: d.kod, ileti: d.tamam ? undefined : d.ileti, sonra: d.olcum },
        d.tamam && tam(d.olcum));
      // P2 kâhin: fiyatı görmeyen yük kalem satırlarına fiyat koyar (1 / 0 / null) → M10 yalnız miktar + plan bağı yazar; fiyat 100 kalır.
      for (const f of [1, 0, null]) {
        const k = await dene(kim, () => pg.query("select public.siparis_uretim_planla($1::jsonb) r", [JSON.stringify(kahin(f))]), olc);
        kayit({ grup: "P2", kim, ad: `D1 planlama yükünde kalem fiyatı ${f} (kâhin / ezme) — fiyat değişmez`, tamam: k.tamam, kod: k.kod, ileti: k.tamam ? undefined : k.ileti, sonra: k.olcum },
          (k.tamam && tam(k.olcum)) || (!k.tamam && (k.kod === "KR168" || k.kod === "KR132")));
      }
      // P3 geri alma (aynı işlemde planla + geri al): kalem fiyatları değişmez (geri alma yalnız plan bağını boşaltır).
      const g = await dene(kim, async () => {
        await pg.query("select public.siparis_uretim_planla($1::jsonb) r", [JSON.stringify({ ...yD1, istek: `${yD1.istek}-g` })]);
        return pg.query("select public.siparis_uretim_plan_geri_al($1::jsonb) r", [JSON.stringify({ istek: `k16-pga-${kim}`, uretimId: "k16-uretim" })]);
      }, olc);
      kayit({ grup: "P3", kim, ad: "D1 plan geri alma (M10) — kalem fiyatları aynı", tamam: g.tamam, kod: g.kod, ileti: g.tamam ? undefined : g.ileti, sonra: g.olcum },
        g.tamam && g.olcum && g.olcum.every((r) => r.fiyat === "100"));
      continue;
    }
    const d = await dene(kim, () => pg.query("select public.uretim_planla($1::jsonb) r", [JSON.stringify(y)]),
      async () => (await pg.query("select id, fiyat::text, miktar::text from public.siparis_kalemleri where id in ('kl-inc-41', 'k16-kl-yeni') order by id")).rows);
    const tamFiyat = d.olcum && d.olcum.length === 2 && d.olcum.every((r) => r.fiyat === "100");
    kayit({ grup: "P1", kim, ad: "üretim planlama (kısmi, kalem bölünür)", tamam: d.tamam, kod: d.kod, ileti: d.tamam ? undefined : d.ileti, sonra: d.olcum },
      d.tamam && tamFiyat);
  }

  // ---- T: TESLİM / MALİ İŞLEM (fis_kes; cari satırı kalem bağlı) ----
  const teslim = (kalemId, sip, tur) => {
    const y = E.paraFisiYuku({ fis: { tur, onek: tur === "Alış" ? "AF" : "SF", kaynak: "Sipariş", aile: "stok", siparisId: sip, siparisNo: sip.toUpperCase() },
      cariId: tur === "Alış" ? "k16-ted" : "inc-musteri",
      hareketler: [{ tarih: "2026-12-17", yon: tur === "Alış" ? "Alacak" : "Borç", tutar: 123.45, paraBirimi: "TRY", defter: "Genel", siparisId: sip, siparisNo: sip.toUpperCase(), kalemId, miktar: 1, birimFiyat: 123.45, urunId: "inc-bot", urunAd: "İnceleme Bot", aciklama: "K16 teslim" }],
      istek: `k16-${Math.random()}`, zaman: new Date().toISOString(), kullaniciAd: "K16" }).yuk;
    y.stok = { satirlar: [{ id: `k16-sh-${Math.random()}`, fisId: E.FIS_YER, urunId: "inc-bot", renk: "1054 - Siyah/Vizon Yılan", beden: "40", miktar: tur === "Alış" ? 1 : -1, kaynak: "K16", tarih: "2026-12-17T10:00:00Z", cariId: y.fis.cariId, siparisId: sip, siparisNo: sip.toUpperCase(), kalemId }] };
    return { ...y, istemci: { surum: SURUM } };
  };
  for (const kim of ["cg", "c", "s", "cs", "a", "yon"]) for (const [kalemId, sip, tur] of [["k16-ks1", "k16-sat", "Satış"], ["k16-ka1", "k16-als", "Alış"]]) {
    const d = await dene(kim, () => pg.query("select public.fis_kes($1::jsonb) r", [JSON.stringify(teslim(kalemId, sip, tur))]));
    const kor = korur(kim, kalemId);
    kayit({ grup: "T1", kim, ad: `${tur} siparişi teslimi (cari satırı kalem bağlı, tutar istemciden)`, tamam: d.tamam, kod: d.kod, ileti: d.tamam ? undefined : d.ileti, fiyatGorur: gorur(kim, kalemId) },
      // D1: eski `fis_kes` stok teslimi herkese kapalı (M2003, yazma yok) — fiyat bilgisi de dönmez; D1 teslimi / faturalı sevk A1 yollarında.
      D1 ? (!d.tamam && d.kod === "M2003") : kor ? (!d.tamam && d.kod === "KR168") : (ACIK ? d.tamam : null));
  }

  if (ACIK) { await pg.query("select public.mg__siparis_haklari_uygula(true)"); OKUMA_KAPALI = true; }
  console.log(`# aşama 2: okuma yolları — okuma ${OKUMA_KAPALI ? "KAPALI (paketin bayrak hâli)" : "açık (paket yok)"}`);
  // ---- R: OKUMA ----
  for (const kim of Object.keys(K)) {
    const d = await dene(kim, async () => (await pg.query("select coalesce(jsonb_agg(to_jsonb(k)), '[]') v from public.siparis_kalemleri k where id like 'k16-%'")).rows[0].v);
    const gorunen = d.tamam ? Object.keys(KALEM).filter((id) => JSON.stringify(d.r).includes(String(KALEM[id].fiyat))) : [];
        kayit({ grup: "R1", kim, ad: "doğrudan okuma select=* (PostgREST)", tamam: d.tamam, kod: d.kod, gorunen }, ACIK ? (!d.tamam && d.kod === "42501") : d.tamam && gorunen.length === 5);
    if (paketVar) {
      const m = await dene(kim, async () => (await pg.query("select public.siparis_kalemleri_oku(5000, 0, null) v")).rows[0].v);
      const g = m.tamam ? Object.keys(KALEM).filter((id) => JSON.stringify(m.r).includes(String(KALEM[id].fiyat))) : [];
      const beklenen = Object.keys(KALEM).filter((id) => gorur(kim, id));
      const gizliIsaret = m.tamam ? (m.r || []).filter((x) => String(x.id).startsWith("k16-") && Array.isArray(x.gizli_alanlar) && x.gizli_alanlar.includes("fiyat")).map((x) => x.id).sort() : [];
      kayit({ grup: "R2", kim, ad: "maskeli okuma siparis_kalemleri_oku", tamam: m.tamam, kod: m.kod, gorunen: g, gizliIsaret },
        m.tamam && JSON.stringify(g) === JSON.stringify(beklenen) && JSON.stringify(gizliIsaret) === JSON.stringify(Object.keys(KALEM).filter((id) => !gorur(kim, id)).sort()));
      // Fiyat dışı sütunlar doğrudan okunabilir (159 stk2 ihtiyaç: açık sütun listesi; fiziksel işler durmasın).
      const k2 = await dene(kim, async () => (await pg.query("select id, siparis_id, miktar, karsilanan, birim, planlama from public.siparis_kalemleri where id like 'k16-%'")).rows.length);
      kayit({ grup: "R3", kim, ad: "fiyatsız sütun listesiyle doğrudan okuma", tamam: k2.tamam, kod: k2.kod, satir: k2.r }, k2.tamam && k2.r === 5);
    }
  }

  // ---- S: YAN KANALLAR ----
  for (const kim of ["cg", "s"]) {
    const d = await dene(null, async () => {
      await pg.query("delete from public.siparis_kalemleri where id = 'k16-ks1'");
      await pg.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: K[kim].eposta, sub: "00000000-0000-0000-0000-000000001699" })]);
      await pg.query("set local role authenticated");
      const v = (await pg.query("select public.arsiv_oku('siparis_kalemleri') v")).rows[0].v;
      return v;
    });
    const sizdi = d.tamam && JSON.stringify(d.r).includes(String(KALEM["k16-ks1"].fiyat));
    kayit({ grup: "S1", kim, ad: "arsiv_oku: silinen sipariş kalemi", tamam: d.tamam, kod: d.kod, fiyatGorundu: sizdi },
      d.tamam && (ACIK && !gorur(kim, "k16-ks1") ? !sizdi : true) && (!ACIK && !gorur(kim, "k16-ks1") && sizdi ? false : true));
  }
  for (const kim of ["cg", "s"]) {
    const d = await dene(null, async () => {
      await pg.query("insert into public.cop (id, tur, veri) values ('k16-cop', 'siparis', $1::jsonb)", [JSON.stringify({ id: "k16-sat", siparisNo: "K16-SAT", tip: "Satış", kalemler: [{ id: "k16-ks1", miktar: 10, birimFiyat: KALEM["k16-ks1"].fiyat, paraBirimi: "TRY" }] })]);
      await pg.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: K[kim].eposta, sub: "00000000-0000-0000-0000-000000001698" })]);
      await pg.query("set local role authenticated");
      return (await pg.query("select public.cop_oku() v")).rows[0].v;
    });
    const sizdi = d.tamam && JSON.stringify(d.r).includes(String(KALEM["k16-ks1"].fiyat));
    kayit({ grup: "S2", kim, ad: "cop_oku: çöpteki satış siparişi", tamam: d.tamam, kod: d.kod, ileti: d.tamam ? undefined : d.ileti, fiyatGorundu: sizdi },
      d.tamam && !((ACIK || !ACIK) && !gorur(kim, "k16-ks1") && sizdi));
  }

  // ---- TF: TEKLİF / FATURA İÇERİĞİ (7b-3 girdisi; M7b2 bunları KAPATMAZ — yalnız ölçülür, hüküm yok) ----
  // Teklif kaydı 326 yazıcısının alanlarıyla (kalemler = sipariş kalem kopyası; birimFiyat, kdvOrani, paraBirimi; kayıt kuru; serbest
  // not / redSebebi). Fatura kaydı 277 yazıcısının alanlarıyla (tutar SAKLANMAZ; kur + serbest not). Aranan izler ayrı ayrı sayılır.
  const TEKLIF = { id: "k16-tkl", teklifNo: "TKL-K16", cariId: "inc-musteri", tarih: "2026-12-17", durum: "Reddedildi", kayitParaBirimi: "USD",
    kayitKurlari: { USD: 36.1616 }, not: "özel fiyat 87878.78 verildi", redSebebi: "rakip 88888.88 dedi",
    kalemler: [{ id: "k16-tk1", urunId: "inc-bot", urunAd: "İnceleme Bot", renk: "1054 - Siyah/Vizon Yılan", beden: "40", miktar: 3, birimFiyat: 86868.68, paraBirimi: "USD", kdvOrani: 18 }] };
  const FATURA = { id: "k16-fat", fisNo: "SF-K16", cariId: "inc-musteri", durum: "Taslak", tarih: "2026-12-17", kur: 36.2727, not: "iskonto 89898.98 uygulandı" };
  const IZ = { kalemFiyati: "86868.68", kdv: "\"kdvOrani\":18", tkur: "36.1616", tnot: "87878.78", red: "88888.88", fkur: "36.2727", fnot: "89898.98" };
  const izler = (v) => Object.entries(IZ).filter(([, x]) => JSON.stringify(v).includes(x)).map(([k]) => k);
  for (const kim of ["cg", "c", "s", "cs", "yon"]) {
    const kurTF = async () => {
      await pg.query("insert into public.lst_kayit (tablo, id, sira, veri) values ('teklifler', 'k16-tkl', 900, $1::jsonb), ('faturalar', 'k16-fat', 900, $2::jsonb)", [JSON.stringify(TEKLIF), JSON.stringify(FATURA)]);
    };
    const rol = async () => { await pg.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: K[kim].eposta, sub: "00000000-0000-0000-0000-000000001697" })]); await pg.query("set local role authenticated"); };
    const yollar = {
      "lst_belge(teklifler)": async () => { await kurTF(); await rol(); return (await pg.query("select public.lst_belge('teklifler') v")).rows[0].v; },
      "lst_belge(faturalar)": async () => { await kurTF(); await rol(); return (await pg.query("select public.lst_belge('faturalar') v")).rows[0].v; },
      "doğrudan lst_kayit select=*": async () => { await kurTF(); await rol(); return (await pg.query("select veri from public.lst_kayit where id like 'k16-%'")).rows; },
      "arsiv_oku (silinen teklif + fatura)": async () => { await kurTF(); await pg.query("delete from public.lst_kayit where id like 'k16-%'"); await rol(); return (await pg.query("select public.arsiv_oku(null, 50) v")).rows[0].v; },
      "cop_oku (çöpteki teklif)": async () => { await pg.query("insert into public.cop (id, tur, veri) values ('k16-cop-t', 'teklif', $1::jsonb)", [JSON.stringify(TEKLIF)]); await rol(); return (await pg.query("select public.cop_oku() v")).rows[0].v; },
    };
    for (const [yol, fn] of Object.entries(yollar)) {
      const d = await dene(null, fn);
      kayit({ grup: "TF", kim, ad: yol, tamam: d.tamam, kod: d.kod, ileti: d.tamam ? undefined : d.ileti, gorunenIzler: d.tamam ? izler(d.r) : [] }, null);
    }
  }

  // ---- B: BAYRAK KAPALI (paket kurulu) = bugünkü davranış ----
  if (paketVar) {
    await bayrakAyarla(false);
    const d = await dene("cg", async () => (await pg.query("select count(*)::int n from public.siparis_kalemleri where id like 'k16-%' and fiyat is not null")).rows[0].n);
    kayit({ grup: "B1", kim: "cg", ad: "bayrak kapalı: doğrudan okuma bugünkü gibi", tamam: d.tamam, satir: d.r }, d.tamam && d.r === 5);
    const a = await dene("cg", () => altYaz([{ ...ham("k16-ks1"), fiyat: 7 }]), () => kalemDurum("k16-ks1"));
    kayit({ grup: "B2", kim: "cg", ad: "bayrak kapalı: alt_yaz fiyat yazar (bugünkü kural)", tamam: a.tamam, sonra: a.olcum }, a.tamam && a.olcum.fiyat === "7");
    await bayrakAyarla(true);
  }
  await pg.end();
}

main().catch((e) => { console.error(e); kalan += 1; }).finally(() => {
  try { execSync(`${PSQL} -d postgres -c ${JSON.stringify(`drop database if exists ${DB} with (force)`)}`); } catch (e) { /* yok */ }
  const kayiplar = satirlar.filter((s) => s.kayip).length;
  console.log(`\n# özet: geçen ${gecen} · kalan ${kalan} · görmeyen rolün değiştirdiği fiyat (veri kaybı / yetkisiz değişiklik) ${kayiplar}`);
  process.exit(kalan ? 2 : 0);
});
