#!/usr/bin/env node
// M20 HEDEFLİ SINAMASI — GERÇEK PostgREST üstünden (20 Aralık 2026; 249 §16.17).
// Kullanıcı: "Tablodaki dar seçenekleri tek pakette uygula. … G-2…G-5 için önerdiğin modül/bağlantı kuralları uygulansın. Yetkili kullanıcının
// gerekli işini engellemediğini olumlu kontrollerle göster. Tablo, görünüm ve RPC yollarını birlikte sına; birini kapatırken diğerinden aynı veri
// okunamasın." + S-4 (sipariş defter / para birimi / kur = S-5 kümesi), S-6 (Üretim / Sipariş / Stok yalnız kendi işine bağlı cari hareketi),
// S-8 (fiş listesinde ilgisiz hareket kapalı), G-1 (istemcinin okumadığı yollar kapalı), üretim geri alma engel önizlemesi.
// Düzenek: tk_su (K1_KAYNAK; siparis-uretim.js'in GERÇEK iş akışıyla ürettiği taban: üretim başlat / İş Ver / Teslim Al / ayırma / eşleme)
// kopyası + M12 … M19 + fikstür + M20. Fikstür yalnız tk_su'da OLMAYAN sınıflar için (mal kabul, yolda, üretim tahsisi, sevk fişi, para fişi /
// cari / kasa hareketi, sipariş defter alanı): bakım bağlantısıyla `session_replication_role = replica` (tetik / dış anahtar ATLANIR; CHECK
// geçerli) — okuma kuralını ölçmek için en küçük satır, gerçek iş akışı DEĞİL. Kullanıcı listesi Yönetici rol taklidiyle eklenir.
// "Sahip" sayıları bakım bağlantısıyla (JWT'siz → kural süzmez) aynı görünümden okunur; beklenen KATEGORİ (hepsi / yok / üretim / satış kalemi /
// üretime bağlı fiş / sevk fişi) aşağıdaki tablolarda AÇIKÇA yazılı.
// JWT HS256 yerel sırla — gerçek Supabase GoTrue DEĞİL.  K1M_M20=0 → ters kontrol (M20'siz taban; FARKLI çıkmalı).
"use strict";
const { execFileSync, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const KOK = path.resolve(__dirname, "../..");
const MD = path.join(KOK, "stok-v2/model2");
const PAKET = ["M12-mali-fis-yetkisi", "M13-okuma-yetkisi", "M14-cop-yazma", "M15-onay-cek-erisim", "M16-tanim-silme-hakki", "M17-eski-tablo-haklari",
  "M18-onay-uygula", "M19-belge-bagli-okuma"].map((a) => path.join(MD, `${a}.sql`));
const M20 = path.join(MD, "M20-stok-okuma-daralt.sql");
const M20_KUR = process.env.K1M_M20 !== "0";
const CIKTI = process.env.TK_CIKTI || path.join(__dirname, M20_KUR ? "cikti/k1-stok-okuma-m20.txt" : "cikti/k1-stok-okuma-m20-ters.txt");
const KAYNAK = process.env.K1_KAYNAK || "tk_su";
const DB = "k1m_m20";
const ROL = "k1m20_authenticator";
const BIN = process.env.PGRST_BIN || path.join(process.env.PGRST_DIZIN || "", "postgrest");
const PORT = Number(process.env.K1M_PORT || 3920);
const SIR = crypto.randomBytes(32).toString("hex");
const SURUM = "1.744.975";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, args) => execFileSync("psql", [...PG, "-d", db, ...args], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const satirlar = []; const yaz = (s) => { satirlar.push(s); console.log(s); };
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 170);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
function jwt(claims) {
  const h = b64({ alg: "HS256", typ: "JWT" }); const p = b64({ ...claims, exp: Math.floor(Date.now() / 1000) + 3600 });
  return `${h}.${p}.${crypto.createHmac("sha256", SIR).update(`${h}.${p}`).digest("base64url")}`;
}
const g = { goruntuleme: true };
const K = (e, y) => [e, y];
const KUL = {
  yon: K("tk-yonetici@atolye.local"),                       // tk_su Yönetici
  geri: K("tk-geri-al@atolye.local"),
  urt: K("tk-uretim-teslim@atolye.local"),                  // tk_su "UretimTeslim": stok görüntüleme, üretim teslim_al / malzeme_ver / baslat                       // tk_su "GeriAl": stok silme+görüntüleme+ayırma, üretim teslim_al+görüntüleme
  stokgor: K("k20-stokgor@atolye.local", { stok: g }),
  uretgor: K("k20-uretgor@atolye.local", { uretim: g }),
  sipgor: K("k20-sipgor@atolye.local", { siparis: g }),
  fisgor: K("k20-fisgor@atolye.local", { fisler: g }),
  carigor: K("k20-carigor@atolye.local", { cari: g }),
  tanimci: K("k20-tanimci@atolye.local", { tanimlar: g }),
  stoksil: K("k20-stoksil@atolye.local", { stok: { silme: true } }),               // görüntülemesiz Stok silme (geri almanın ilk denetimi)
  sipkay0: K("k20-sipkay0@atolye.local", { siparis: { kaydetme: true, duzenleme: true } }),            // S-5 kümesinde görüntüleme YOK
  sipur: K("k20-sipur@atolye.local", { siparis: { kaydetme: true, duzenleme: true }, uretim: g }),     // Sipariş yazar + Üretim görür
};
const OKUR = ["yon", "stokgor", "uretgor", "sipgor", "fisgor", "carigor", "tanimci", "stoksil"];
// ── BEKLENEN görünüm / tablo satırları (kategori). T = sahip satırlarının HEPSİ, 0 = hiç, U = sahip_tur 'uretim', S = sahip_tur 'satis_kalem',
//    FU = üretime bağlı stk2 fişleri (stk2_uretim_islem_fis / stk2_uretim_islem / stk2_usta_hareket), FS = sevk fişleri (stk2_sevk / satırı).
const sat = (o) => Object.fromEntries(OKUR.map((k) => [k, o[k] || "0"]));
const G2 = sat({ yon: "T", stokgor: "T" });
const G3 = sat({ yon: "T", stokgor: "T", uretgor: "T" });
const G4 = sat({ yon: "T", stokgor: "T", uretgor: "U", sipgor: "S" });
const GE = sat({ yon: "T", stokgor: "T", sipgor: "T" });
const G5 = sat({ yon: "T", stokgor: "T", uretgor: "FU", sipgor: "FS" });
const GORUNUM = [
  ["stk2_bakiye_v", G2], ["stk2_depo_durum_v", G2], ["stk2_ayirma_oneri_v", G2], ["stk2_kabul_v", G2],
  ["stk2_usta_v", G3], ["stk2_uretim_ihtiyac_v", G3], ["stk2_uretim_tuketim_v", G3], ["stk2_usta_hareket", G3],
  ["stk2_ihtiyac_v", G4], ["stk2_tahsis_v", G4], ["stk2_yolda_v", G4], ["stk2_ihtiyac_fis_v", G4],
  ["stk2_kalem_esleme_v", GE], ["stk2_fis_v", G5], ["stk2_fis?select=id,no,tur", G5], ["stk2_uretim_islem_fis_v", sat({ yon: "T", stokgor: "T", uretgor: "T" })],
];
// ── G-1: istemcinin doğrudan okumadığı yollar (herkese, Yönetici dahil, 42501) + M20 iç adları + S-4 sütunları.
const KAPALI = ["stk_bakiye", "stk2_tahsis_bakiye", "stk2_tahsis_kaynak_bag", "stk2_yolda_bakiye", "stk2_yolda_kaynak_bag", "stk2_yolda_coz_belge?select=fis_id",
  "stk_tahsis", "stk_yolda_bag", "stk2_usta_bakiye", "stk2_usta_kaynak_bag", "stk2_uretim_fire", "stk2_ihtiyac", "stk2_kalem_esleme", "stk_kaynak_bag",
  "stk2_uretim_fire_v", "stk2_denetim_v", "stk2_a2_denetim_v", "stk2_a5_denetim_v",
  ...["stk2_bakiye_v", "stk2_depo_durum_v", "stk2_ayirma_oneri_v", "stk2_kabul_v", "stk2_usta_v", "stk2_uretim_ihtiyac_v", "stk2_uretim_tuketim_v",
    "stk2_ihtiyac_v", "stk2_tahsis_v", "stk2_yolda_v", "stk2_ihtiyac_fis_v", "stk2_kalem_esleme_v", "stk2_fis_v"].map((v) => `m20__${v}_ic`),
  "siparisler?select=id,defter_tercihi", "siparisler?select=id,kayit_para_birimi", "siparisler?select=id,kayit_kurlari"];
// ── S-6 / S-8 fikstür kayıtları: F20-UR (para, uretim_id ur-1) h20-ur (uretim_id) + h20-urx (bağsız) + k20-ur; F20-SP (para, siparis_id ss-1)
//    h20-sp (siparis_no SS-1); F20-GN (para, bağsız) h20-gn + k20-gn.
// §16.19 (sipariş bağı): h20-is (işçilik, gerçek istemci biçimi), h20-cak / h20-cak-sp / h20-cak-x (numara çakışması), h20-ikisi (iki alan
//    birlikte), h20-yok (sipariş kaydı olmayan numara). Sipariş görüntüleyen YALNIZ gerçek sipariş hareketini (h20-sp, h20-cak-sp) görür.
const HEPSI = ["h20-bos", "h20-cak", "h20-cak-sp", "h20-cak-x", "h20-gn", "h20-ikisi", "h20-is", "h20-sp", "h20-ur", "h20-urx", "h20-yok"];
const CAR = { yon: HEPSI, carigor: HEPSI, fisgor: HEPSI,
  uretgor: ["h20-cak", "h20-ikisi", "h20-is", "h20-ur"], sipgor: ["h20-cak-sp", "h20-sp"], stokgor: [], tanimci: [] };
// fis_listesi_oku: görünen başlık → içindeki cari / kasa hareket kimlikleri (el ile).
const FL = {
  yon: { "F20-CI": [["h20-cak"], []], "F20-CS": [["h20-cak-sp"], []], "F20-GN": [["h20-gn"], ["k20-gn"]], "F20-IS": [["h20-is"], []],
         "F20-SP": [["h20-ikisi", "h20-sp"], []], "F20-UR": [["h20-bos", "h20-ur", "h20-urx"], ["k20-ur"]] },
  fisgor: { "F20-CI": [["h20-cak"], []], "F20-CS": [["h20-cak-sp"], []], "F20-GN": [["h20-gn"], ["k20-gn"]], "F20-IS": [["h20-is"], []],
            "F20-SP": [["h20-ikisi", "h20-sp"], []], "F20-UR": [["h20-bos", "h20-ur", "h20-urx"], ["k20-ur"]] },
  uretgor: { "F20-CI": [["h20-cak"], []], "F20-IS": [["h20-is"], []], "F20-UR": [["h20-ur"], ["k20-ur"]] },
  // F20-IS stok ailesi: başlık Sipariş / Stok görüntüleyene açık (m13_fis_gorur), içindeki işçilik cari satırı KAPALI
  sipgor: { "F20-CS": [["h20-cak-sp"], []], "F20-IS": [[], []], "F20-SP": [["h20-sp"], []] },
  stokgor: { "F20-IS": [[], []] }, tanimci: {},
};

let c, sunucu;
async function istek(kim, yol, govde, yontem = "POST", ekBaslik = {}) {
  const e = KUL[kim][0];
  const r = await fetch(`http://127.0.0.1:${PORT}/${yol}`, { method: yontem, headers: { "Content-Type": "application/json", "x-atolye-surum": SURUM,
    Authorization: `Bearer ${jwt({ role: "authenticated", email: e, sub: sub(e) })}`, ...ekBaslik }, body: yontem === "GET" ? undefined : JSON.stringify(govde) });
  const metin = await r.text(); let j = null; try { j = JSON.parse(metin); } catch (_) { /* düz metin */ }
  return { durum: r.status, kod: j && !Array.isArray(j) && j.code, ileti: (j && !Array.isArray(j) && j.message) || metin, j, metin };
}

function fikstur(db) {
  psql(db, ["-c", `
set session_replication_role = replica;
-- mal kabul (stk2_kabul_v için; tk_su'da yok)
insert into stk2_kabul (id, no, donem_id, tur, siparis_id, cari_id, depo_id, istek) values
  ('kb-m20', 'KAB-M20', 'D1', 'siparissiz', null, 'c-ted', 'dep-bf98bcc0fa5b4fb3bedef9f4cac3cd36', 'i-kb-m20');
insert into stk2_kabul_satir (id, kabul_id, donem_id, satir_no, varyant_id, urun_id, kaynak, durum, olusturma, guncelleme) overriding system value values
  (920001, 'kb-m20', 'D1', 1, 'vry-453e398a824540928ce97db118343bbb', 'u-deri', 'sayim', 'bekliyor', now(), now());
-- yolda (iki ihtiyaç türü) + üretim ihtiyacına tahsis (tk_su'daki 0'dır; görünüm 0'ı göstermez)
insert into stk2_yolda_bakiye (donem_id, ihtiyac_id, alis_kalem_id, varyant_id, urun_id, miktar, sira) values
  ('D1', 'ihy-a42c188bfd554b1fa9823bc0d24db625', 'ak-m20-u', 'vry-453e398a824540928ce97db118343bbb', 'u-deri', 4, 920101),
  ('D1', 'ihy-0084b23744c44ff78c9efc7f63815232', 'ak-m20-s', 'vry-485b8a91811a41509737fcd4a30b5473', 'u-mamul', 3, 920102);
insert into stk2_tahsis_bakiye (donem_id, ihtiyac_id, depo_id, varyant_id, urun_id, miktar) values
  ('D1', 'ihy-a42c188bfd554b1fa9823bc0d24db625', 'dep-9f347499efcd4edabd21545765006954', 'vry-453e398a824540928ce97db118343bbb', 'u-deri', 2);
-- sevk fişi (stk2_fis_v Sipariş kategorisi)
insert into stk2_fis (id, no, tur, donem_id, istek) values ('F20-SV', 'SEV-M20', 'SEV', 'D1', 'i-sv-m20');
insert into stk2_sevk (fis_id, donem_id, siparis_id, cari_id) values ('F20-SV', 'D1', 'ss-1', 'c-mus');
-- para fişleri + cari / kasa hareketleri (S-6 / S-8)
insert into cariler (id, unvan, tip, kod) values ('c-m20', 'M20 Cari', 'Müşteri', 2020);
insert into stk_fis (id, tur, aile, cari_id, siparis_id, siparis_no, uretim_id, tarih) values
  ('F20-UR', 'Ödeme', 'para', 'c-m20', null, null, 'ur-1', '2026-12-20'),
  ('F20-SP', 'Tahsilat', 'para', 'c-m20', 'ss-1', 'SS-1', null, '2026-12-20'),
  ('F20-GN', 'Tahsilat', 'para', 'c-m20', null, null, null, '2026-12-20'),
  -- S-6 sipariş bağı (§16.19): GERÇEK istemci biçimi — üretim teslim fişi (079:55) uretimId + siparisNo = ÜRETİM numarası taşır;
  -- hammadde satırı varsa aile 'stok' (başlığı Sipariş görüntüleyen de görür), yalnız işçilikse 'para'.
  ('F20-IS', 'Üretim', 'stok', null, null, '1', 'ur-1', '2026-12-20'),
  ('F20-CI', 'Üretim', 'para', null, null, '4', 'ur-g', '2026-12-20'),
  ('F20-CS', 'Tahsilat', 'para', 'c-m20', 'ss-cak', '4', null, '2026-12-20');
-- numara çakışması: üretim ur-g'nin numarası '4'; aynı numaralı bir SİPARİŞ (yalnız okuma kuralını ölçmek için)
insert into siparisler (id, siparis_no, cari_id, tip, durum) values ('ss-cak', '4', 'c-mus', 'Satış', 'Onaylandı');
insert into car_hareket (id, cari_id, fis_id, yon, tutar, para_birimi, siparis_no, uretim_id, aciklama, ek) values
  ('h20-ur', 'c-m20', 'F20-UR', 'Borç', 11, 'TRY', null, 'ur-1', 'M20 uretim', '{}'),
  ('h20-urx', 'c-m20', 'F20-UR', 'Borç', 12, 'TRY', null, null, 'M20 baglantisiz', '{}'),
  ('h20-sp', 'c-m20', 'F20-SP', 'Alacak', 13, 'TRY', 'SS-1', null, 'M20 siparis', '{}'),
  ('h20-gn', 'c-m20', 'F20-GN', 'Alacak', 14, 'TRY', null, null, 'M20 genel', '{}'),
  -- 079:946 / 080:525 işçilik satırı: siparis_no = üretim no, uretim_id dolu, ek.uretimFisAdi
  ('h20-is', 'c-m20', 'F20-IS', 'Alacak', 15, 'TRY', '1', 'ur-1', 'M20 iscilik', '{"uretimFisAdi": "1-Kesim-İşçilik"}'),
  -- çakışan numara: işçilik (üretim 4) ile gerçek sipariş (sipariş 4; 078-fisyaz ek.siparisId taşır)
  ('h20-cak', 'c-m20', 'F20-CI', 'Alacak', 16, 'TRY', '4', 'ur-g', 'M20 cakisan iscilik', '{"uretimFisAdi": "4-Kesim-İşçilik"}'),
  ('h20-cak-sp', 'c-m20', 'F20-CS', 'Borç', 17, 'TRY', '4', null, 'M20 cakisan siparis', '{"siparisId": "ss-cak"}'),
  -- iki alan birlikte: gerçek sipariş numarası + üretim kimliği → üretim işi (Sipariş'e kapalı)
  ('h20-ikisi', 'c-m20', 'F20-SP', 'Alacak', 18, 'TRY', 'SS-1', 'ur-1', 'M20 iki alan', '{}'),
  -- belirsiz (eski taşınmış kayıt biçimi): numara hem üretimde hem siparişte, sipariş kimliği yok → kapalı (seçim)
  ('h20-cak-x', 'c-m20', null, 'Alacak', 19, 'TRY', '4', null, 'M20 belirsiz', '{}'),
  -- sipariş kaydı olmayan numara → sipariş bağı değil
  ('h20-yok', 'c-m20', null, 'Alacak', 19, 'TRY', 'YOK-9', null, 'M20 sipariskaydiyok', '{}'),
  -- §16.22: uretim_id BOŞ DİZE (car_goc eski veriyi aynen taşır) → üç yolda da "boş": Üretim görüntüleyene KAPALI
  ('h20-bos', 'c-m20', 'F20-UR', 'Borç', 19, 'TRY', null, '', 'M20 bos uretim', '{}');
insert into kas_hesap (id, tur, veri) values ('kh-m20', 'kasa', '{"ad": "M20 Kasa"}');
insert into kas_hareket (id, hesap_id, veri, fis_id) values ('k20-ur', 'kh-m20', '{"tutar": 11}', 'F20-UR'), ('k20-gn', 'kh-m20', '{"tutar": 14}', 'F20-GN');
-- S-4 sipariş defter alanları
update siparisler set defter_tercihi = 'M20Defter', kayit_para_birimi = 'EUR', kayit_kurlari = '{"EUR": 20.2}' where id = 'ss-1';
`]);
}

async function kur() {
  psql("postgres", ["-c", `drop database if exists ${DB} with (force)`]);
  psql("postgres", ["-c", `create database ${DB} template ${KAYNAK}`]);
  for (const f of PAKET) psql(DB, ["-f", f]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  psql("postgres", ["-c", `create role ${ROL} login noinherit; grant anon, authenticated to ${ROL}`]);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  const yeni = Object.entries(KUL).filter(([, v]) => v[1]).map(([k, v]) => ({ id: `u-k20-${k}`, kullaniciAdi: `k20-${k}`, eposta: v[0], rol: "Personel", yetkiler: v[1] }));
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
    [JSON.stringify({ role: "authenticated", email: KUL.yon[0], sub: sub(KUL.yon[0]) }), JSON.stringify({ "x-atolye-surum": SURUM })]);
  await c.query("set local role authenticated");
  await c.query("update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(yeni)]);
  await c.query("commit");
  fikstur(DB);
  if (M20_KUR) psql(DB, ["-f", M20]);
  const ayar = path.join(process.env.TMPDIR || "/tmp", `k20-${process.pid}.conf`);
  fs.writeFileSync(ayar, [`db-uri = "postgres://${ROL}@127.0.0.1:5432/${DB}"`, `db-schemas = "public"`, `db-anon-role = "anon"`,
    `jwt-secret = "${SIR}"`, `server-host = "127.0.0.1"`, `server-port = ${PORT}`, `db-pool = 2`].join("\n") + "\n");
  sunucu = spawn(BIN, [ayar], { stdio: ["ignore", "pipe", "pipe"] });
  let gunluk = ""; sunucu.stdout.on("data", (d) => { gunluk += d; }); sunucu.stderr.on("data", (d) => { gunluk += d; });
  for (let n = 0; n < 50; n++) {
    await new Promise((r) => setTimeout(r, 200));
    try { const r = await fetch(`http://127.0.0.1:${PORT}/`); if (r.status < 500) return; } catch (_) { /* henüz açılmadı */ }
  }
  throw new Error(`PostgREST açılmadı: ${kisa(gunluk)}`);
}

(async () => {
  fs.mkdirSync(path.dirname(CIKTI), { recursive: true });
  if (!fs.existsSync(BIN)) { console.error(`PostgREST ikili dosyası yok: ${BIN} (PGRST_BIN)`); process.exit(3); }
  yaz(`# M20 stok okuma daraltma — ${execFileSync(BIN, ["--version"]).toString().trim()} (gerçek PostgREST; JWT yerel HS256, GoTrue DEĞİL); taban ${KAYNAK} + M12 … M19 + fikstür${M20_KUR ? " + M20" : " (M20 YOK — ters kontrol)"}`);
  await kur();
  let uygun = 0, fark = 0;
  const olc = (ad, beklenen, iyi, gorulen) => { iyi ? uygun++ : fark++; yaz(`  ${iyi ? "UYGUN " : "FARKLI"} ${ad} — beklenen: ${beklenen} · görülen: ${gorulen}`); };
  const ret = (r) => r.durum >= 400 && /42501/.test(String(r.kod));
  const say = (r) => (Array.isArray(r.j) ? r.j.length : -1);
  const kume = (a) => JSON.stringify([...a].sort());
  const sahip = async (sql) => (await c.query(sql)).rows.map((x) => String(x.k));

  // ── A: görünüm / tablo satırları kullanıcı × kategori (sahip satırları > 0 olmalı; kategori sahip kümesinden ayrışmalı) ──
  yaz("── A görünüm / tablo satırları (kategori: T hepsi, 0 yok, U üretim ihtiyacı, S satış kalemi ihtiyacı, FU üretime bağlı fiş, FS sevk fişi)");
  const FU_SQL = `(select f.id from stk2_fis f where exists (select 1 from stk2_uretim_islem_fis x where x.fis_id = f.id)
     or exists (select 1 from stk2_uretim_islem i where i.fis_id = f.id) or exists (select 1 from stk2_usta_hareket u where u.fis_id = f.id))`;
  const FS_SQL = `(select f.id from stk2_fis f where exists (select 1 from stk2_sevk s where s.fis_id = f.id)
     or exists (select 1 from stk2_sevk_satir s where s.fis_id = f.id))`;
  for (const [adSec, bek] of GORUNUM) {
    const [ad, secim] = adSec.split("?");
    const sut = (await c.query("select array_agg(column_name::text) a from information_schema.columns where table_schema = 'public' and table_name = $1", [ad])).rows[0].a || [];
    const anahtar = ["ihtiyac_id", "satir_id", "islem_id", "id", "fis_id"].find((k) => sut.includes(k)) || null;
    const ifade = anahtar ? `${anahtar}::text` : "row_number() over ()::text";
    const kat = {
      T: await sahip(`select ${ifade} k from public.${ad}`),
      U: sut.includes("sahip_tur") ? await sahip(`select ${ifade} k from public.${ad} where sahip_tur = 'uretim'`) : null,
      S: sut.includes("sahip_tur") ? await sahip(`select ${ifade} k from public.${ad} where sahip_tur = 'satis_kalem'`) : null,
      FU: ad.startsWith("stk2_fis") ? await sahip(`select id::text k from public.${ad} where id in ${FU_SQL}`) : null,
      FS: ad.startsWith("stk2_fis") ? await sahip(`select id::text k from public.${ad} where id in ${FS_SQL}`) : null,
      0: [],
    };
    const kullanilan = [...new Set(Object.values(bek))].filter((x) => x !== "0");
    const ayrisir = kullanilan.every((x) => kat[x] && kat[x].length > 0) && kullanilan.filter((x) => x !== "T").every((x) => kat[x].length < kat.T.length);
    olc(`A ${ad} sahip satırları`, `her kategori > 0, alt kategori < hepsi (${kullanilan.join("/")})`, ayrisir,
      kullanilan.map((x) => `${x}=${kat[x] ? kat[x].length : "yok"}`).join(" "));
    for (const kim of OKUR) {
      const r = await istek(kim, secim ? adSec : `${ad}?select=*`, null, "GET");
      const gorulen = Array.isArray(r.j) ? r.j.map((x, i) => (anahtar ? String(x[anahtar]) : String(i + 1))) : null;
      const b = kat[bek[kim]];
      const iyi = r.durum === 200 && gorulen && (anahtar ? kume(gorulen) === kume(b) : gorulen.length === b.length);
      olc(`A ${ad} ${kim}`, `${bek[kim]} (${b.length} satır)`, iyi, `HTTP ${r.durum}${r.kod ? " " + r.kod : ""} · ${gorulen ? gorulen.length + " satır" : kisa(r.ileti)}`);
    }
  }

  // ── B: G-1 kapalı yollar (Yönetici dahil herkese 42501) ──
  yaz("── B kapalı yollar (istemcinin doğrudan okumadığı tablo / görünüm, M20 iç adları, S-4 sütunları): 42501");
  for (const kim of ["yon", "stokgor", "uretgor"]) {
    const acik = [];
    for (const y of KAPALI) { const r = await istek(kim, y.includes("?") ? y : `${y}?select=*&limit=1`, null, "GET"); if (!ret(r)) acik.push(`${y.split("?")[0]}=${r.durum}${r.kod ? "/" + r.kod : ""}`); }
    { const r = await istek(kim, "rpc/m20__stk2_uretim_geri_engel_ic", { p_islem: "uis-804e88822f8b4f8b84a93ce74095eea4" }); if (!ret(r)) acik.push(`rpc engel_ic=${r.durum}${r.kod ? "/" + r.kod : ""}`); }
    olc(`B ${kim}: ${KAPALI.length + 1} yol`, "hepsi 42501", acik.length === 0, acik.length ? `açık: ${acik.join(", ")}` : "hepsi 42501");
  }

  // ── C: yetkisiz kullanıcıya aynı veri başka yoldan da yok (stok miktarı / usta / ihtiyaç / fiş başlığı / iz / engel) ──
  yaz("── C yetkisiz kullanıcı: aynı veri sınıfı tablo, görünüm ve RPC yollarının HİÇBİRİNDEN gelmez");
  for (const kim of ["tanimci", "fisgor", "carigor", "sipgor"]) {
    const yollar = ["stk2_hareket", "stk2_hareket_v", "stk2_usta_hareket", "stk2_usta_v", "stk2_bakiye_v", "stk2_depo_durum_v", "stk2_uretim_ihtiyac_v",
      "stk2_uretim_tuketim_v", "stk2_kabul_v", ...(kim === "sipgor" ? [] : ["stk2_satis_kalem_v", "stk2_kalem_esleme_v", "stk2_ihtiyac_v", "stk2_tahsis_v",
      "stk2_yolda_v", "stk2_ihtiyac_fis_v", "stk2_fis_v", "stk2_fis?select=id,no,tur", "stk2_uretim_islem_fis_v"])];
    const dolu = [];
    for (const y of yollar) {
      const r = await istek(kim, y.includes("?") ? y : `${y}?select=*`, null, "GET");
      // sipgor: Sipariş'e açık kategoriler (satış kalemi ihtiyacı, sevk fişi) A'da ayrıca ölçüldü; burada yalnız Stok / Üretim yolları
      if (!(r.durum === 200 && say(r) === 0) && !ret(r)) dolu.push(`${y}=${r.durum}/${say(r)}`);
    }
    const iz = await istek(kim, "rpc/stk2_iz", { p_tur: "fis", p_id: "f2-346c2abf345445dfb8b86f0bec13aa54" });
    const izBos = iz.durum === 200 && !/olusturan|00000000|[0-9a-f]{8}-[0-9a-f]{4}/.test(JSON.stringify(iz.j && iz.j.olusturan ? iz.j : {})) ;
    const kb = await istek(kim, "rpc/stk2_iz", { p_tur: "kabul", p_id: "kb-m20" });
    olc(`C ${kim}: ${yollar.length} yol + stk2_iz(fis / kabul)`, "her yol 0 satır ya da 42501; iz görünmez",
      dolu.length === 0 && izBos && kb.durum < 500, `${dolu.length ? "dolu: " + dolu.join(", ") : "boş"} · iz(fis) ${iz.durum} ${kisa(JSON.stringify(iz.j))} · iz(kabul) ${kb.durum} ${kisa(JSON.stringify(kb.j))}`);
  }

  // ── D: S-4 sipariş defter / para birimi / kur ──
  yaz("── D S-4 sipariş defter / para birimi / kur (Sipariş / Üretim / Stok / Fişler görüntüleme)");
  const DEF = ["defter_tercihi", "kayit_para_birimi", "kayit_kurlari"];
  const DB4 = { yon: true, sipgor: true, uretgor: true, stokgor: true, fisgor: true, carigor: false, tanimci: false, sipkay0: false };
  for (const [kim, gorur] of Object.entries(DB4)) {
    const r = await istek(kim, "rpc/siparisler_oku", { p_idler: ["ss-1"] });
    const s = Array.isArray(r.j) && r.j[0];
    const var_ = s ? DEF.filter((k) => k in s) : [];
    const gizli = s && Array.isArray(s.gizli_alanlar) ? DEF.filter((k) => s.gizli_alanlar.includes(k)) : [];
    const iyi = r.durum === 200 && s && (gorur ? var_.length === 3 && s.defter_tercihi === "M20Defter" && gizli.length === 0
      : var_.length === 0 && gizli.length === 3 && !r.metin.includes("M20Defter") && !r.metin.includes("20.2"));
    olc(`D ${kim} siparisler_oku`, gorur ? "3 alan görünür" : "3 alan yok + gizli_alanlar'da", iyi, `HTTP ${r.durum} · alan [${var_.join(",")}] · gizli [${gizli.join(",")}]`);
  }
  const sip = async () => (await c.query("select defter_tercihi, kayit_para_birimi, kayit_kurlari, durum, surum from siparisler where id = 'ss-1'")).rows[0];
  { const once = await sip(); const r = await istek("sipkay0", `siparisler?id=eq.ss-1&surum=eq.${once.surum}&select=id`, { defter_tercihi: "Genel", surum: once.surum + 1 }, "PATCH", { Prefer: "return=representation" }); const sonra = await sip();
    olc("D sipkay0 PATCH defter_tercihi (görmediği alan)", "42501 M1302, satır aynı", ret(r) && /M1302/.test(r.ileti) && JSON.stringify(once) === JSON.stringify(sonra), `HTTP ${r.durum} ${r.kod || ""} · ${kisa(r.ileti)}`); }
  { const once = await sip(); const r = await istek("sipkay0", `siparisler?id=eq.ss-1&surum=eq.${once.surum}&select=id`, { kayit_kurlari: null, surum: once.surum + 1 }, "PATCH", { Prefer: "return=representation" }); const sonra = await sip();
    olc("D sipkay0 PATCH kayit_kurlari=null", "42501 M1302, satır aynı", ret(r) && /M1302/.test(r.ileti) && JSON.stringify(once) === JSON.stringify(sonra), `HTTP ${r.durum} ${r.kod || ""} · ${kisa(r.ileti)}`); }
  { const once = await sip(); const r = await istek("sipkay0", `siparisler?id=eq.ss-1&surum=eq.${once.surum}&select=id`, { durum: "Hazırlanıyor", surum: once.surum + 1 }, "PATCH", { Prefer: "return=representation" }); const sonra = await sip();
    olc("D olumlu: sipkay0 PATCH yalnız durum (defter gönderilmez)", "200 1 satır; defter / kur aynı",
      r.durum === 200 && say(r) === 1 && sonra.durum === "Hazırlanıyor" && sonra.defter_tercihi === once.defter_tercihi && sonra.kayit_kurlari === once.kayit_kurlari,
      `HTTP ${r.durum} · ${say(r)} satır · durum ${sonra.durum} · ${kisa(r.ileti)}`); }
  { const once = await sip(); const r = await istek("sipur", `siparisler?id=eq.ss-1&surum=eq.${once.surum}&select=id`, { kayit_para_birimi: "USD", surum: once.surum + 1 }, "PATCH", { Prefer: "return=representation" }); const sonra = await sip();
    olc("D olumlu: sipur (Sipariş yazar + Üretim görür) PATCH kayit_para_birimi", "200, USD", r.durum === 200 && sonra.kayit_para_birimi === "USD", `HTTP ${r.durum} · ${sonra.kayit_para_birimi} · ${kisa(r.ileti)}`); }

  // ── E: S-6 cari hareketi (tablo / eski görünüm / okuma işlevi birlikte) ──
  yaz("── E S-6 cari hareketi: Üretim / Sipariş yalnız kendi işine bağlı satır; Stok hiçbir satır; genel erişim yok");
  for (const [kim, bek] of Object.entries(CAR)) {
    const r1 = await istek(kim, "rpc/cari_hareketleri_oku", { p_cari_idler: ["c-m20"] });
    const r2 = await istek(kim, "cari_hareketleri?select=id&cari_id=eq.c-m20", null, "GET");
    const r3 = await istek(kim, "car_eski_hareketler_g?select=id&cari_id=eq.c-m20", null, "GET");
    const r4 = await istek(kim, "car_hareket?select=id&cari_id=eq.c-m20", null, "GET");
    const k = (r) => (Array.isArray(r.j) ? kume(r.j.map((x) => x.id)) : `${r.durum}/${r.kod || ""}`);
    const tamam = (r) => r.durum === 200 && k(r) === kume(bek);
    // cari_hareketleri / car_eski_hareketler_g çağıran-haklı görünüm: tutar sütununda hak yok → 42501 (istemci 935'ten beri okuma işlevine geçer)
    olc(`E ${kim}`, `okuma işlevi ${kume(bek)} · cari_hareketleri / eski görünüm 42501 ya da ${kume(bek)} · tablo (sütun hakkı) 42501 ya da ${kume(bek)}`,
      tamam(r1) && (ret(r2) || tamam(r2)) && (ret(r3) || tamam(r3)) && (ret(r4) || tamam(r4)), `${k(r1)} · ${k(r2)} · ${k(r3)} · tablo ${k(r4)}`);
    // §16.19: modül yoluyla açılan satırda tutar / açıklama gizli kalır (Cari / Muhasebe / Fişler görmeyen kullanıcı)
    if (["uretgor", "sipgor"].includes(kim) && Array.isArray(r1.j)) {
      const acik = r1.j.filter((x) => (x.tutar !== undefined && x.tutar !== null) || (x.aciklama !== undefined && x.aciklama !== null)
        || !Array.isArray(x.gizli_alanlar) || !x.gizli_alanlar.includes("tutar"));
      olc(`E maske ${kim}`, "okuma işlevindeki her satırda tutar ve açıklama yok, gizli_alanlar'da tutar", r1.j.length > 0 && acik.length === 0,
        `${r1.j.length} satır · açık ${acik.map((x) => x.id).join(",") || "yok"}`);
    }
  }

  // §16.22: m20__car_siparis_bagli PostgREST RPC olarak çağrılabilir → yalnız Sipariş görüntüleyene gerçek sonuç; öteki herkese false
  //   (kimliği bilinen satırın varlığı / sipariş bağı öğrenilemez). Olumlu: sipgor gerçek sipariş satırında true, işçilikte false.
  { const BEK = { sipgor: [true, false, false], stokgor: [false, false, false], uretgor: [false, false, false], carigor: [false, false, false], tanimci: [false, false, false] };
    for (const [kim, bek] of Object.entries(BEK)) {
      const g = [];
      for (const id of ["h20-sp", "h20-is", "h20-yok-kimlik"]) { const r = await istek(kim, "rpc/m20__car_siparis_bagli", { p_car_id: id }); g.push(r.durum === 200 ? r.j : `${r.durum}/${r.kod || ""}`); }
      olc(`E işlev ${kim}`, `rpc m20__car_siparis_bagli h20-sp / h20-is / olmayan = ${JSON.stringify(bek)}`, JSON.stringify(g) === JSON.stringify(bek), JSON.stringify(g));
    } }

  // ── F: S-8 fiş listesi ──
  yaz("── F S-8 fis_listesi_oku: hareket kopyaları yalnız kullanıcının modülüne bağlı; ilgisiz satır yok");
  for (const [kim, bek] of Object.entries(FL)) {
    const r = await istek(kim, "rpc/fis_listesi_oku", {});
    const l = Array.isArray(r.j) ? r.j.filter((x) => /^F20-/.test(x.id)) : [];
    const gor = Object.fromEntries(l.map((x) => [x.id, [(x.veri.cariHareketleri || []).map((h) => h.id).sort(), (x.veri.kasaHareketleri || []).map((h) => h.id).sort()]]));
    const tutarSizmaz = ["yon", "fisgor"].includes(kim) || !l.some((x) => [...(x.veri.cariHareketleri || []), ...(x.veri.kasaHareketleri || [])]
      .some((h) => ["tutar", "aciklama", "hesapId", "yon", "para_birimi"].some((a) => a in h)) || /M20 baglantisiz|M20 iscilik|M20 cakisan|M20 bos uretim|"tutar": ?1[1-9]/.test(JSON.stringify(x.veri)));
    olc(`F ${kim}`, JSON.stringify(bek), r.durum === 200 && JSON.stringify(Object.fromEntries(Object.entries(gor).sort())) === JSON.stringify(Object.fromEntries(Object.entries(bek).sort())) && tutarSizmaz,
      `HTTP ${r.durum} · ${JSON.stringify(Object.fromEntries(Object.entries(gor).sort()))}${tutarSizmaz ? "" : " · TUTAR/HESAP SIZDI: " + kisa(JSON.stringify(l.map((x) => [x.veri.cariHareketleri, x.veri.kasaHareketleri])))}`);
  }
  { const r = await istek("uretgor", "fis_listesi?select=id,veri&id=eq.F20-UR", null, "GET");
    const v = Array.isArray(r.j) && r.j[0] ? JSON.stringify(r.j[0].veri) : "";
    olc("F doğrudan fis_listesi görünümü (uretgor, F20-UR)", "42501 ya da h20-urx / tutar yok", ret(r) || (r.durum === 200 && !v.includes("h20-urx") && !v.includes("M20 baglantisiz")),
      `HTTP ${r.durum} ${r.kod || ""} · ${v.includes("h20-urx") ? "h20-urx VAR" : "h20-urx yok"}`); }

  // ── G: üretim geri alma engel önizlemesi ──
  yaz("── G geri alma engeli: yetkiliye TAM hesap (sahip ile aynı); yetkisize yalnız M2090; geri alma işlevi yetkilide çalışır");
  const islemler = (await c.query("select id from stk2_uretim_islem order by olusturma, id")).rows.map((x) => x.id);
  const satir = (x) => `${x.sira}|${x.kod}|${x.belge}|${x.aciklama}`;
  const SAHIP = {};
  for (const id of islemler) SAHIP[id] = (await c.query("select * from public.stk2_uretim_geri_engel($1)", [id])).rows.map(satir).sort();
  olc("G sahip engelleri", "en az bir işlemde engel var, en az birinde yok", islemler.some((i) => SAHIP[i].length) && islemler.some((i) => !SAHIP[i].length),
    islemler.map((i) => `${i.slice(0, 8)}=${SAHIP[i].length}`).join(" "));
  for (const kim of ["yon", "geri", "stokgor", "uretgor", "stoksil", "tanimci", "sipgor"]) {
    const yetkili = ["yon", "geri", "stokgor", "uretgor", "stoksil"].includes(kim);
    const farklar = [];
    for (const id of islemler) {
      const r = await istek(kim, "rpc/stk2_uretim_geri_engel", { p_islem: id });
      const gs = Array.isArray(r.j) ? r.j.map(satir).sort() : [`HTTP ${r.durum}`];
      const bek = yetkili ? SAHIP[id] : [`0|M2090|${id}|geri alma bilgisi için Stok ya da Üretim görüntüleme gerekir`];
      if (JSON.stringify(gs) !== JSON.stringify(bek)) farklar.push(`${id.slice(0, 8)}: ${kisa(gs.join(" ; "))}`);
    }
    const v = await istek(kim, "stk2_uretim_geri_v?select=islem_id,geri_alinabilir,engeller", null, "GET");
    const vfark = Array.isArray(v.j) ? v.j.filter((x) => (yetkili ? (x.geri_alinabilir !== (SAHIP[x.islem_id].length === 0)
      || kume(x.engeller.map((e) => e.kod)) !== kume(SAHIP[x.islem_id].map((s) => s.split("|")[1])))
      : (x.geri_alinabilir !== false || x.engeller.length !== 1 || x.engeller[0].kod !== "M2090"))).map((x) => x.islem_id.slice(0, 8)) : ["HTTP " + v.durum];
    olc(`G ${kim}`, yetkili ? "rpc + görünüm = sahip hesabı" : "rpc + görünüm yalnız M2090, geri alınamaz",
      farklar.length === 0 && vfark.length === 0 && say(v) === islemler.length, `${farklar.length ? "rpc farkı: " + farklar.join(" | ") : "rpc aynı"} · görünüm ${say(v)} satır${vfark.length ? ", fark " + vfark.join(",") : ""}`);
  }
  { const hedef = islemler.find((i) => SAHIP[i].length === 0);
    const r0 = await istek("stoksil", "rpc/stk2_uretim_geri_al", { p: { istek: `k20-ga0-${process.pid}`, islem_id: hedef } });
    const ipt0 = (await c.query("select iptal from stk2_uretim_islem where id = $1", [hedef])).rows[0].iptal;
    olc("G stoksil (Stok silme, Üretim teslim yetkisi yok) stk2_uretim_geri_al", "ret (üretim işlem yetkisi), işlem iptal değil", r0.durum >= 400 && ipt0 === false, `HTTP ${r0.durum} ${r0.kod || ""} · ${kisa(r0.ileti)} · iptal ${ipt0}`);
    const r = await istek("geri", "rpc/stk2_uretim_geri_al", { p: { istek: `k20-ga-${process.pid}`, islem_id: hedef } });
    const ipt = (await c.query("select iptal from stk2_uretim_islem where id = $1", [hedef])).rows[0].iptal;
    olc(`G olumlu: geri (tk_su GeriAl) engelsiz teslimi geri alır (${hedef.slice(0, 8)})`, "200, işlem iptal", r.durum === 200 && ipt === true, `HTTP ${r.durum} · ${kisa(r.metin)} · iptal ${ipt}`); }

  // ── P: yetkili kullanıcının EKRAN okumaları (istemcinin gerçek sorguları; hepsi 200, hata yok) ──
  yaz("── P olumlu: stk2 ekranlarının okumaları (159 Malzeme / İş Ver / Teslim Al / Kabul, 325 sipariş formu) yetkili kullanıcıda 200");
  { const UR = "ur-1";
    const adim = (await c.query("select id from stk2_uretim_adim where uretim_id = $1 order by sira limit 1", [UR])).rows[0].id;
    const atama = "atm-bb1250d9d10b453b8d8dff0844b78046"; const ustaFis = "f2-346c2abf345445dfb8b86f0bec13aa54";
    const vry = "vry-453e398a824540928ce97db118343bbb";
    const OKUMA = [
      // 159-stk2-malzeme uretimOku (Promise.all — biri düşerse ekran "malzeme hesabı okunamadı")
      `stk2_uretim_adim_v?uretim_id=eq.${UR}&select=adim_id,sira,proses_id,malzeme_hesabi,acik_kalan,tamamlanma&order=sira`,
      `stk2_atama_v?uretim_id=eq.${UR}&select=atama_id,adim_id,adim_sira,proses_id,personel_id,tur,adet,teslim_adet,iptal_adet,hurda_adet,acik_kalan,durum,malzeme_hesabi,olusturma&order=olusturma`,
      `stk2_usta_v?uretim_id=eq.${UR}&select=atama_id,adim_id,ihtiyac_id,varyant_id,alinan,fazla_alinan,aktarim_giris,tuketim,fire,iade,aktarim_cikis,kalan,malzeme_hesabi`,
      `stk2_uretim_ihtiyac_v?uretim_id=eq.${UR}&select=ihtiyac_id,adim_id,adim_sira,varyant_id,urun_id,urun_ad,renk_ad,olcu_ad,ihtiyac,ayrilan,yolda,ustada,iptal&order=adim_sira,ihtiyac_id`,
      `stk2_uretim_islem_v?uretim_id=eq.${UR}&select=islem_id,tur,atama_id,fis_id,fis_no,fis_tur,fis_sayisi,adet,olusturma,iptal&order=olusturma`,
      `stk2_uretim_geri_v?uretim_id=eq.${UR}&select=islem_id,geri_alinabilir,engeller`,
      `stk2_uretim_tuketim_v?uretim_id=eq.${UR}&select=islem_id,atama_id,ihtiyac_id,urun_ad,renk_ad,olcu_ad,oneri,tuketim,fire,fark,gerekce,gecerli,olusturma&order=olusturma`,
      `stk2_uretim_islem_fis_v?uretim_id=eq.${UR}&select=islem_id,sira,fis_id,fis_no,fis_tur,fis_iptal&order=islem_id,sira`,
      // 159 İş Ver / Teslim Al
      `stk2_usta_hareket?fis_id=eq.${ustaFis}&select=satir_no,atama_id,ihtiyac_id,varyant_id,urun_id,satir_turu,kaynak_depo_id,fazla_gerekce,miktar,iptal&order=satir_no`,
      `stk2_usta_v?atama_id=eq.${atama}&select=ihtiyac_id,alinan,fazla_alinan,aktarim_giris,tuketim,fire,iade,aktarim_cikis,kalan`,
      `stk2_usta_v?adim_id=eq.${adim}&select=atama_id,ihtiyac_id,alinan,fazla_alinan,tuketim,fire,iade,aktarim_giris,aktarim_cikis,kalan`,
      `stk2_uretim_ihtiyac_v?adim_id=eq.${adim}&select=ihtiyac_id,varyant_id,urun_id,urun_ad,renk_ad,olcu_ad,ihtiyac,ayrilan,yolda,tahsisten_verilen,fazla_verilen,ustada,tuketilen,fire,iade_edilen,eksik,iptal&order=ihtiyac_id`,
      `stk2_tahsis_v?ihtiyac_id=in.(ihy-a42c188bfd554b1fa9823bc0d24db625)&select=ihtiyac_id,depo_id,depo_ad,ayrilan`,
      `stk2_ayirma_oneri_v?varyant_id=eq.${vry}&select=depo_id,depo_ad,depoda,ayrilan,serbest,varsayilan&order=depo_ad`,
      `stk2_hareket_v?fis_id=eq.${ustaFis}&select=satir_no,urun_ad,renk_ad,olcu_ad,depo_ad,girilen_miktar,miktar,ana_birim_ad,iptal&order=satir_no`,
      // 159 Kabul + 325 sipariş formu
      "stk2_kabul_v?durum=eq.bekliyor&select=*&order=olusturma.desc,satir_no", "stk2_kabul_v?select=satir_id&limit=1",
      "stk2_acik_donem_v?select=acik_donem", `stk2_kalem_esleme_v?siparis_id=eq.ss-1&gecerli=is.true&select=esleme_id,kalem_id,varyant_id,birim_id,kalem_miktar,ana_miktar,kabul_edilen,yolda,bayat`,
      `stk2_ihtiyac_v?sahip_tur=eq.satis_kalem&sahip_id=in.(sk-7,sk-8,sk-1)&iptal=is.false&select=id,sahip_id,varyant_id,miktar,ayrilan,eksik`,
    ];
    for (const kim of ["stokgor", "urt", "geri", "yon"]) {
      const kotu = []; let dolu = 0;
      for (const y of OKUMA) { const r = await istek(kim, y, null, "GET"); if (r.durum !== 200) kotu.push(`${y.split("?")[0]}=${r.durum}${r.kod ? "/" + r.kod : ""}`); else if (say(r) > 0) dolu++; }
      olc(`P ${kim}: ${OKUMA.length} ekran okuması`, "hepsi 200 (bu tabanda 15+ okuma dolu)", kotu.length === 0 && dolu >= 15, `${kotu.length ? "hata: " + kotu.join(", ") : "hepsi 200"} · ${dolu} dolu`);
    }
  }

  // ── I: 088 sipariş silme yolu (yeni model izi) ──
  yaz("── I 088 siparisYeniModelIziVarMi (stk2_kalem_esleme_v?siparis_id): Sipariş görüntüleyen izi görür");
  const espSip = (await c.query("select siparis_id k from public.stk2_kalem_esleme_v where siparis_id is not null and gecerli limit 1")).rows[0];
  for (const [kim, bek] of [["sipgor", ">0"], ["stokgor", ">0"], ["tanimci", "0"], ["uretgor", "0"]]) {
    const r = await istek(kim, `stk2_kalem_esleme_v?siparis_id=eq.${encodeURIComponent(espSip ? espSip.k : "yok")}&gecerli=is.true&select=kalem_id&limit=1`, null, "GET");
    olc(`I ${kim}`, bek === "0" ? "0 satır (sunucu silmeyi ayrıca reddeder — M2119)" : "1 satır", r.durum === 200 && (bek === "0" ? say(r) === 0 : say(r) === 1), `HTTP ${r.durum} · ${say(r)} satır`);
  }

  yaz(`M20 STOK OKUMA DARALTMA: ${uygun}/${uygun + fark} uygun${fark ? " — FARK VAR" : " — TEMİZ"}`);
  yaz("# ÖLÇÜLMEDİ: gerçek GoTrue jetonu; Supabase pg_graphql; Realtime (uygulama kullanmıyor). Fikstür satırları replica kipinde en küçük satır (iş akışı DEĞİL).");
  yaz("# KAPSAM DIŞI (bu pakette değişmedi): üretim kayıtları (stk2_uretim_islem / _v fis_no, stk2_a3_uretim_sayim), reçete (stk2_recete_ihtiyac, stk2_teslim_tuketim), tartım, hurda, fatura / sevk görünümlerinin kendi modül kuralları.");
  sunucu.kill("SIGTERM"); await c.end();
  await new Promise((r) => setTimeout(r, 500));
  psql("postgres", ["-c", `drop database if exists ${DB} with (force)`]);
  psql("postgres", ["-c", `drop role if exists ${ROL}`]);
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  process.exit(fark ? 1 : 0);
})().catch((e) => { console.error(e); if (sunucu) sunucu.kill("SIGTERM"); process.exit(2); });
