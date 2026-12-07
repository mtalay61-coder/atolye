// 190 bakım penceresi yazma denetiminin YEREL sınaması (`191` planı). Canlıda çalıştırılmaz.
//
// NE: `stok-v2/guvenlik/190-bakim-penceresi-yazma-denetimi-salt-okur.sql` OLDUĞU GİBİ okunur; yalnız `girdi` bölümü (>>> GİRDİ … <<< GİRDİ)
// değiştirilir ve her koşu `begin transaction read only` içinde yapılır (sorgu yazmaya kalkarsa hata verir).
//  1. BAŞLANGIÇ: pencere öncesi taban (174 + kapı + 178 + 180 kurulu, uygulama bir kez açılmış — canlıda 186 haftalardır açık olduğu için
//     ilk açılış göçleri yapılmış hâl) üzerinde başlangıç koşusu → yalnız görüntü satırı döner; görüntü saklanır.
//  2. TEMİZ BİTİŞ: o tabandan ekranla kurulmuş zincirin 11 aşaması (S1–S6, I1–I5) — FARK 0 beklenir. Zincir yalnız test siparişi, test
//     müşterisi, test ürünü, reçetedeki hammadde ve işi alan personelle çalışır; başka kayda dokunmaz.
//  3. KURULUM ÖNCESİ BAŞLANGIÇ: kurulumdan önceki tabandan görüntü → kurulum sonrası (uygulama açılmadan): yalnız kapı + kurulum damgaları
//     + iki yeni boş tablo değişmiş olmalı, FARK 0.
//  4. BOZUK: ayrı kopyalara tek bir test DIŞI yazma (tetikleyiciler kapalı: session_replication_role = replica — uygulamanın yapacağı
//     yazmanın ham taklidi) — beklenen satır(lar) FARK olmalı. Fiş açan da açmayan da var: "yalnız fiş sayımı yetmez" bunu gösterir.
//  5. SINIR (bilerek gösterilir): aynı değere geri yazılan satır içerik olarak görünmez — yalnız pg_stat ipucu.
//
// PENCERE BAŞI ZAMANI: yerelde görüntü zincirden SONRA alınabildiği için (taban veritabanı değişmeden kalır) görüntünün `zaman` alanı
// tabanın son yazmasından 1 sn sonrasına çekilir — canlıda başlangıç koşusu iş durduktan hemen sonra yapılır, aynı anlama gelir.
//
// Koşu: ZINCIR_TUT=1 ZINCIR_FIKSTUR_HAZIR=1 ZINCIR_SABLON=pnc_taban node test/inceleme/zincir-dort-bolum.js ANA,IPT
//       PNC_ONEK=zincir_<pid> PNC_TABAN=pnc_taban PNC_ONCE=pnc_once PNC_KURULU=pnc_kurulu node test/inceleme/claude-pencere-190.js
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const ONEK = process.env.PNC_ONEK, TABAN = process.env.PNC_TABAN, ONCE = process.env.PNC_ONCE, KURULU = process.env.PNC_KURULU;
if (!ONEK || !TABAN) { console.error("PNC_ONEK ve PNC_TABAN gerekli"); process.exit(2); }
const SQL_YOL = path.join(__dirname, "../../stok-v2/guvenlik/190-bakim-penceresi-yazma-denetimi-salt-okur.sql");
const SQL = fs.readFileSync(SQL_YOL, "utf8");
const psql = (db, args, girdi) => execFileSync("psql", ["-X", "-h", "localhost", "-U", "postgres", "-d", db, ...args], { encoding: "utf8", input: girdi, stdio: ["pipe", "pipe", "pipe"] });
const yaz = (s) => process.stdout.write(s + "\n");
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const dizi = (a) => `array[${a.map(q).join(",")}]::text[]`;

const SIPARIS = "SAT-9001";
const DOKUNULAN = ["inc-musteri", "inc-bot", "zc-deri", "zc-usta"];   // fikstürde pencereden önce var olan, testin değiştirdiği kartlar
const DB = { S1: `${ONEK}_g_s1`, S2: `${ONEK}_g_s2`, S3: `${ONEK}_g_s3`, S4: `${ONEK}_g_s4`, S5: `${ONEK}_g_s5`, S6: `${ONEK}_ana`,
  I1: `${ONEK}_g_i1`, I2: `${ONEK}_g_i2`, I3: `${ONEK}_g_i3`, I4: `${ONEK}_g_i4`, I5: `${ONEK}_ipt` };

function sorgu({ siparis = SIPARIS, dokunulan = DOKUNULAN, cihazlar = [], baslangic = null }) {
  const bas = SQL.indexOf("-- >>> GİRDİ"), son = SQL.indexOf("-- <<< GİRDİ");
  if (bas < 0 || son < 0) throw new Error("GİRDİ işaretleri bulunamadı");
  const g = `-- >>> GİRDİ\n  select ${q(siparis)}::text as siparis, ${dizi(dokunulan)} as dokunulan, ${dizi(cihazlar)} as test_cihazlar, ${baslangic === null ? "null" : q(baslangic)}::text as baslangic\n),                 `;
  return SQL.slice(0, bas) + g + SQL.slice(son);
}
function kos(db, sql) {
  const cikti = psql(db, ["-At", "-F", "\t", "-v", "ON_ERROR_STOP=1"], `begin transaction read only;\n${sql}\nrollback;\n`);
  return cikti.split("\n").filter((x) => /^\d+\t/.test(x)).map((x) => { const [sira, bolum, denetim, bas, simdi, durum, aciklama] = x.split("\t"); return { sira: +sira, bolum, denetim, bas, simdi, durum, aciklama }; });
}
function goruntu(db, girdi = {}) {
  const r = kos(db, sorgu(girdi));
  if (r.length !== 1 || r[0].sira !== 0) throw new Error(`başlangıç koşusu tek görüntü satırı döndürmedi (${r.length})`);
  const j = JSON.parse(r[0].simdi);
  const son = psql(db, ["-Atc", `select greatest((select max(zaman) from public.gunluk), (select max(zaman) from public.silinen_arsiv), (select max(olusturma) from public.stk_fis), (select max(iptal_zamani) from public.stk_fis)) + interval '1 second'`]).trim();
  j.zaman = son.replace(" ", "T");
  return JSON.stringify(j);
}
const ozet = (r) => { const s = {}; for (const x of r) s[x.durum] = (s[x.durum] || 0) + 1; return Object.entries(s).map(([k, v]) => `${k} ${v}`).join(" · "); };
const kotu = (r) => r.filter((x) => x.durum === "FARK" || (x.durum === "ÖLÇÜLEMEDİ" && x.sira !== 53));   // 53 storage: yerelde yok
const goster = (x) => `${x.sira} ${x.denetim} (${x.bas ?? ""}→${x.simdi ?? ""})`;
let gecen = 0, kalan = 0;
const sonuc = (ok, metin) => { if (ok) gecen++; else kalan++; yaz(`  ${ok ? "✓" : "✗"} ${metin}`); };

yaz(`claude-pencere-190 · sorgu sha256 ${require("crypto").createHash("sha256").update(SQL).digest("hex")} · zincir öneki <ÖNEK>`);
// ── 0. dosyanın kendisi ──
const govde = SQL.replace(/--[^\n]*/g, "").replace(/'[^']*'/g, "''");
sonuc(!/\b(insert|update|delete|truncate|alter|create|drop|grant|revoke|perform|copy)\b/i.test(govde), "sorgu gövdesinde yazma / DDL sözcüğü yok");
sonuc(!/\$/.test(SQL), "dosyada $ yok (SQL Editor kuralı)");
sonuc((govde.match(/;/g) || []).length === 1, "tek deyim (tek ;)");
{ const r = kos(TABAN, SQL); sonuc(r.length === 1 && r[0].sira === 0 && r[0].durum === "BİLGİ", `depodaki hâli (girdi boş) = başlangıç koşusu: yalnız görüntü satırı (${r.length} satır)`); }

// ── 1–2. BAŞLANGIÇ (taban) → TEMİZ BİTİŞ (11 aşama) ──
yaz("\n══ 1–2. Taban görüntüsü → zincirin 11 aşaması (FARK 0 beklenir) ══");
const BAS = goruntu(TABAN);
yaz(`      görüntü: ${Object.keys(JSON.parse(BAS).t).length} tablo · ${BAS.length} karakter`);
let cihazlar = [];
for (const a of Object.keys(DB)) {
  const r = kos(DB[a], sorgu({ baslangic: BAS }));
  const k = kotu(r);
  sonuc(r.length > 40 && !k.length, `${a}: ${ozet(r)}${k.length ? " · " + k.map(goster).join(" | ") : ""}`);
  if (a === "I5") {
    yaz(`      fiş: ${["50", "51", "52"].map((s) => { const x = r.find((y) => y.sira === +s); return `${s} ${x.denetim}: ${x.simdi} ${x.durum}`; }).join(" · ")}`);
    yaz(`      günlük (pencerede): ${r.filter((x) => x.sira === 21).length} kullanıcı/cihaz/sürüm grubu · yazılan tablolar (degisiklik): ${r.filter((x) => x.sira === 31).map((x) => x.denetim.split(": ")[1]).join(", ")}`);
    yaz(`      içeriği aynı ama yazılmış (pg_stat ipucu): ${r.filter((x) => x.sira === 10 && /pg_stat/.test(x.aciklama)).map((x) => x.denetim).join(", ")}`);
    cihazlar = [...new Set(r.filter((x) => x.sira === 21).map((x) => x.denetim.match(/cihaz (\S+)/)[1]))];
  }
}
{ const r = kos(DB.I5, sorgu({ baslangic: BAS, cihazlar }));
  const s21 = r.filter((x) => x.sira === 21);
  sonuc(s21.length && s21.every((x) => x.durum === "TAMAM") && !kotu(r).length, `test cihazları girilince (${cihazlar.length} cihaz): günlük grupları ${s21.length}/${s21.length} TAMAM`); }

// ── 3. Kurulum öncesi görüntü → kurulum sonrası ──
if (ONCE && KURULU) {
  yaz("\n══ 3. Kurulumdan önceki görüntü → 174 + kapı + 178 + 180 kurulduktan sonra (uygulama açılmadan) ══");
  const B0 = goruntu(ONCE);
  const r = kos(KURULU, sorgu({ baslangic: B0 }));
  const yeni = r.filter((x) => x.sira === 10 && /yeni tablo/.test(x.bas));
  const ayar = r.filter((x) => x.sira === 40);
  sonuc(!kotu(r).length && yeni.length === 2 && yeni.every((x) => x.durum === "TAMAM") && ayar.length === 3 && ayar.every((x) => x.durum === "TAMAM"),
    `${ozet(r)} · yeni tablo: ${yeni.map((x) => x.denetim + " " + x.durum).join(", ")} · ayar: ${ayar.map((x) => x.denetim.replace("stk_ayar.", "") + " " + x.durum).join(", ")}`);
}

// ── 4. BOZUK ──
yaz("\n══ 4. BOZUK — her biri ayrı kopyada tek test DIŞI yazma; beklenen satır(lar) FARK ══");
const IPT = "I5", ANA = "S6";
const BOZ = [
  // [ad, kaynak, yazma, beklenen FARK sıraları, girdi değişikliği]
  ["N01 test dışı yeni fiş (sayım)", ANA, `insert into public.stk_fis (id, tur, tarih) values ('f-boz', 'Sayım', now())`, [10, 50]],
  ["N02 pencereden önceki fiş iptal edildi", ANA, `update public.stk_fis set iptal = true, iptal_zamani = now() where id = 'f-zc-acilis'`, [10, 51]],
  ["N03 fişsiz yeni sipariş", IPT, `insert into public.siparisler (id, siparis_no, tip, cari_id) values ('sp-boz', 'SAT-BOZ', 'Satış', 'ekr-musteri')`, [10]],
  ["N04 test dışı cari kartı (telefon) — fiş yok", IPT, `update public.cariler set telefon = '0' where id = 'ekr-musteri'`, [10]],
  ["N05 test dışı ürün kartı (fiyat) — fiş yok", IPT, `update public.urunler set satis_fiyati = coalesce(satis_fiyati, 0) + 1 where id = 'ekr-bot'`, [10]],
  ["N06 Tanımlar değişti", IPT, `update public.tanimlar set veri = veri || '{"boz": 1}'::jsonb`, [10]],
  ["N07 dokunulan kartın iş alanı (test ürününün adı)", IPT, `update public.urunler set ad = ad || ' X' where id = 'inc-bot'`, [10]],
  ["N08 dokunulan kartın ek'i DIŞINDA alan (usta vergi no)", IPT, `update public.cariler set vergi_no = '1' where id = 'zc-usta'`, [10]],
  ["N09 varyant eklendi", IPT, `insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('vry-boz', 'ekr-bot', null, null)`, [10]],
  ["N10 kasa hesabı ayarı", IPT, `update public.kas_hesap set veri = coalesce(veri, '{}'::jsonb) || '{"boz": 1}'::jsonb where id = (select min(id) from public.kas_hesap)`, [10]],
  ["N11 başka cihazdan günlük (test cihazları girili)", IPT, `insert into public.gunluk (id, zaman, kullanici_ad, eylem, kapsam, ayrinti) values ('g-boz', now(), 'Veli', 'Sipariş güncellendi', 'siparis', '{"cihaz": "cihaz-yabanci", "surum": "1.744.186"}'::jsonb)`, [21], { cihazlar: true }],
  ["N12 eski tarihli geç günlük kaydı", IPT, `insert into public.gunluk (id, zaman, kullanici_ad, eylem, kapsam, ayrinti) values ('g-boz-eski', now() - interval '3 days', 'Veli', 'Eski kayıt', 'veri', '{}'::jsonb)`, [20]],
  ["N13 test dışı silinme arşivi satırı", IPT, `insert into public.silinen_arsiv (tablo, islem, satir_id, veri, zaman) values ('cariler', 'DELETE', 'ekr-musteri', '{}'::jsonb, now())`, [22]],
  ["N14 stk_ayar başka alan", IPT, `update public.stk_ayar set siparis_durum_sunucu = not coalesce(siparis_durum_sunucu, false)`, [40]],
  ["N15 kapı yanlış sürüm", IPT, `update public.stk_ayar set min_istemci_surum = '1.744.282'`, [40]],
  ["N16 174 tablosunda test dışı plan kaydı", IPT, `insert into public.pln_istek (istek, islem, sonuc, olusturma) values ('pln-boz', 'planla', '{"kalemler": ["kl-baska"]}'::jsonb, now())`, [10]],
  ["N17 178 tablosunda test dışı iz", IPT, `insert into public.rez_tuketim_iz (fis_id, rez_id, yon, artis) values ('f-zc-acilis', 'srez-baska', 'kes', 1)`, [10]],
  ["N18 eski günün fiş sayacı", IPT, `insert into public.fis_sayac (onek, gun, son) values ('SF', '261201', 9)`, [30]],
  ["N19 dokunulan listesi eksik (usta yok) — yazma yok", IPT, null, [60, 62], { dokunulan: DOKUNULAN.filter((x) => x !== "zc-usta") }],
  ["N13b aynı değere yazma ama tetikleyici açık (cari sürümü artar)", IPT, `update public.cariler set telefon = telefon where id = 'ekr-musteri'`, [10], { tetik: true }],
  ["N20 test dışı varyant silindi (fiş yok)", ANA, `delete from public.stk_varyant where id = (select min(id) from public.stk_varyant where urun_id = 'ekr-bot')`, [10]],
];
const kopyalar = [];
const cihazSet = cihazlar;
for (const [ad, kaynak, govdeSql, bekSira, ek] of BOZ) {
  const db = `pnc190_${ad.slice(0, 3).toLowerCase()}`; kopyalar.push(db);
  psql("postgres", ["-qc", `drop database if exists ${db}`]); psql("postgres", ["-qc", `create database ${db} template ${DB[kaynak]}`]);
  if (govdeSql) {
    try { psql(db, ["-v", "ON_ERROR_STOP=1", "-q"], `begin; ${ek && ek.tetik ? "" : "set local session_replication_role = replica;"}\n${govdeSql};\ncommit;\n`); }
    catch (e) { sonuc(false, `${ad}: bozulma yazılamadı — ${(e.stderr || e.message).split("\n")[0]}`); continue; }
  }
  const girdi = { baslangic: BAS };
  if (ek && ek.cihazlar) girdi.cihazlar = cihazSet;
  if (ek && ek.dokunulan) girdi.dokunulan = ek.dokunulan;
  const r = kos(db, sorgu(girdi));
  const fark = r.filter((x) => x.durum === "FARK");
  const yakalanan = bekSira.filter((s) => fark.some((x) => x.sira === s));
  sonuc(yakalanan.length === bekSira.length, `${ad} (${kaynak}): beklenen FARK [${bekSira.join(",")}] yakalanan [${yakalanan.join(",")}] · tüm FARK: ${fark.map(goster).join(" | ")}`);
}

// ── 5. SINIR: aynı değere geri yazma ──
yaz("\n══ 5. SINIR — aynı değere geri yazılan satır (içerik değişmez) ══");
{ const db = "pnc190_ayni"; kopyalar.push(db);
  psql("postgres", ["-qc", `drop database if exists ${db}`]); psql("postgres", ["-qc", `create database ${db} template ${DB.I5}`]);
  const r0 = kos(db, sorgu({ baslangic: BAS })).find((x) => x.sira === 10 && x.denetim === "cariler");
  // Tetikleyiciler açıkken aynı değere yazma bile `surum`u artırır (cariler_surum) → FARK olur; burada tetikleyiciler kapalı: içerik birebir aynı kalır.
  psql(db, ["-v", "ON_ERROR_STOP=1", "-q"], `begin; set local session_replication_role = replica; update public.cariler set telefon = telefon where id = 'ekr-musteri'; commit;`);
  const r = kos(db, sorgu({ baslangic: BAS })); const c = r.find((x) => x.sira === 10 && x.denetim === "cariler");
  sonuc(c.durum === "TAMAM" && c.aciklama !== r0.aciklama, `cariler ${c.durum} (içerik aynı) · ipucu önce "${r0.aciklama}" → sonra "${c.aciklama}" — FARK VERMEZ, yalnız pg_stat sayısı artar (sınır olarak belgelendi)`); }

// ── 6. salt okur kanıtı ──
{ const say = () => psql(DB.I5, ["-Atc", "select string_agg(relname || ':' || n_tup_ins || '/' || n_tup_upd || '/' || n_tup_del, ' ' order by relname) from pg_stat_user_tables"]).trim();
  const once = say(); kos(DB.I5, sorgu({ baslangic: BAS })); const sonra = say();
  sonuc(once === sonra, "sorgu koşusu tablo istatistiklerinde ekleme / güncelleme / silme sayısını değiştirmedi"); }

for (const db of kopyalar) psql("postgres", ["-qc", `drop database if exists ${db}`]);
yaz(`\nSONUÇ: ${gecen} denetim geçti · ${kalan} kaldı`);
process.exit(kalan ? 1 : 0);
