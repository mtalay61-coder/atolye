// 189 canlı mutabakat sorgusunun YEREL sınaması (adım F, `188` Ö7). Canlıda çalıştırılmaz.
//
// NE: `stok-v2/guvenlik/189-canli-mutabakat-salt-okur.sql` dosyası OLDUĞU GİBİ okunur, yalnız `girdi` bölümü (>>> GİRDİ … <<< GİRDİ)
// her aşama için elle yazılmış test girdileriyle değiştirilir ve sorgu `begin transaction read only` içinde koşulur (yazarsa hata verir).
//  1. TEMİZ: ekranla kurulmuş yerel zincirin 11 aşaması (S1–S6 ANA, I1–I5 iptal zinciri) — 0 FARK, 0 ÖLÇÜLEMEDİ beklenir.
//  2. BOZUK: aşama kopyalarına bilerek tek bir bozulma yazılır (tetikleyiciler kapalı: session_replication_role = replica — uygulamanın
//     asla yapmayacağı ham yazma, sorgunun yakalayıp yakalamadığını görmek için) — beklenen denetim(ler) FARK olmalı.
//  3. GİRDİSİZ dosya (depodaki hâli) ve bulunmayan sipariş: hiçbir satır TAMAM demez (ÖLÇÜLEMEDİ).
//
// NEDEN BEKLENENLER BURADA ELLE: zincirin test girdileri (fikstür + ekranda girilen): sipariş 10 + 6 = 16 çift, 100 TRY/çift, reçete 0,5 m
// ZC Deri/çift, işçilik 5 TRY/çift; S1 40 bedeninden 6 çift planlama; S2 İşi Ver (malzeme ELLE 3 m); S3 teslim 4; S4 teslim 2; S5 sevk 4;
// S6 tahsilat 300 nakit; I1 tahsilat iptal; I2 sevk iptal; I3 iki teslim geri; I4 emir sil; I5 sipariş iptal. Girdi tablosuna yalnız
// bunlar yazılır; beklenen değerleri sorgunun kendisi bu girdilerden türetir.
//
// Koşu: önce zincir anlık görüntüleriyle: ZINCIR_TUT=1 ZINCIR_SABLON=pk247c180 node test/inceleme/zincir-dort-bolum.js ANA,IPT
//       sonra: MTB_ONEK=zincir_<pid> node test/inceleme/claude-mutabakat-189.js
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const ONEK = process.env.MTB_ONEK; if (!ONEK) { console.error("MTB_ONEK gerekli (ZINCIR_TUT=1 ile saklanmış zincir öneki)"); process.exit(2); }
const SQL_YOL = path.join(__dirname, "../../stok-v2/guvenlik/189-canli-mutabakat-salt-okur.sql");
const SQL = fs.readFileSync(SQL_YOL, "utf8");
const psql = (db, args, girdi) => execFileSync("psql", ["-X", "-h", "localhost", "-U", "postgres", "-d", db, ...args], { encoding: "utf8", input: girdi, stdio: ["pipe", "pipe", "pipe"] });
const yaz = (s) => process.stdout.write(s + "\n");

const TABAN = { siparis: "SAT-9001", siparis_adet: 16, birim_fiyat: 100, kdv_orani: 0, recete_m_cift: 0.5, iscilik_cift: 5, mamul_acilis: 0,
  planlanan: 0, is_verildi: false, verilen_malzeme_m: null, teslim_edilen: 0, teslim_islem: 0, sevk_edilen: 0, sevk_islem: 0, tahsil_edilen: 0,
  tahsilat_islem: 0, tahsilat_iptal: false, sevk_iptal: false, teslim_geri: false, plan_geri: false, siparis_iptal: false };
const G = {};
G.S1 = { ...TABAN, planlanan: 6 };
G.S2 = { ...G.S1, is_verildi: true, verilen_malzeme_m: 3 };
G.S3 = { ...G.S2, teslim_edilen: 4, teslim_islem: 1 };
G.S4 = { ...G.S3, teslim_edilen: 6, teslim_islem: 2 };
G.S5 = { ...G.S4, sevk_edilen: 4, sevk_islem: 1 };
G.S6 = { ...G.S5, tahsil_edilen: 300, tahsilat_islem: 1 };
G.I1 = { ...G.S6, tahsilat_iptal: true };
G.I2 = { ...G.I1, sevk_iptal: true };
G.I3 = { ...G.I2, teslim_geri: true };
G.I4 = { ...G.I3, plan_geri: true };
G.I5 = { ...G.I4, siparis_iptal: true };
const DB = { S1: `${ONEK}_g_s1`, S2: `${ONEK}_g_s2`, S3: `${ONEK}_g_s3`, S4: `${ONEK}_g_s4`, S5: `${ONEK}_g_s5`, S6: `${ONEK}_ana`,
  I1: `${ONEK}_g_i1`, I2: `${ONEK}_g_i2`, I3: `${ONEK}_g_i3`, I4: `${ONEK}_g_i4`, I5: `${ONEK}_ipt` };

const deger = (v) => v === null ? "null" : typeof v === "string" ? `'${v.replace(/'/g, "''")}'` : String(v);
const TUR = { siparis: "text", is_verildi: "boolean", tahsilat_iptal: "boolean", sevk_iptal: "boolean", teslim_geri: "boolean", plan_geri: "boolean",
  siparis_iptal: "boolean", teslim_islem: "int", sevk_islem: "int", tahsilat_islem: "int" };
function sorgu(g) {
  const sec = Object.entries(g).map(([k, v]) => `${deger(v)}::${TUR[k] || "numeric"} as ${k}`)
    .concat(["null::bigint as taban_fissiz_stok", "null::bigint as taban_fissiz_cari", "null::bigint as taban_fissiz_kasa"]).join(", ");
  const bas = SQL.indexOf("with girdi as ("), son = SQL.indexOf("-- <<< GİRDİ");
  if (bas < 0 || son < 0) throw new Error("GİRDİ işaretleri bulunamadı");
  const satirSonu = SQL.indexOf("\n", son);
  return SQL.slice(0, bas) + `with girdi as (select ${sec}),` + SQL.slice(satirSonu);
}
function kos(db, sql) {
  const cikti = psql(db, ["-At", "-F", "\t", "-v", "ON_ERROR_STOP=1"], `begin transaction read only;\n${sql}\nrollback;\n`);
  return cikti.split("\n").filter((x) => /^\d+\t/.test(x)).map((x) => { const [sira, bolum, denetim, bek, gor, durum] = x.split("\t"); return { sira: +sira, bolum, denetim, bek, gor, durum }; });
}
const ozet = (r) => { const s = {}; for (const x of r) s[x.durum] = (s[x.durum] || 0) + 1; return Object.entries(s).map(([k, v]) => `${k} ${v}`).join(" · "); };
let gecen = 0, kalan = 0;
const sonuc = (ok, metin) => { if (ok) gecen++; else kalan++; yaz(`  ${ok ? "✓" : "✗"} ${metin}`); };

yaz(`claude-mutabakat-189 · sorgu sha256 ${require("crypto").createHash("sha256").update(SQL).digest("hex")} · zincir öneki <ÖNEK>`);
// ── 0. dosyanın kendisi: tek SELECT, yazma sözcüğü yok, tek $ yok ──
const govde = SQL.replace(/--[^\n]*/g, "").replace(/'[^']*'/g, "''");   // yorum ve metin sabitleri dışında
sonuc(!/\b(insert|update|delete|truncate|alter|create|drop|grant|revoke|perform|copy)\b/i.test(govde), "sorgu gövdesinde yazma / DDL sözcüğü yok");
sonuc(!/\$/.test(SQL), "dosyada $ yok (SQL Editor kuralı: yalnız $$; bu dosyada hiç gerekmiyor)");
sonuc((govde.match(/;/g) || []).length === 1, "tek deyim (tek ;)");

// ── 1. TEMİZ ──
yaz("\n══ 1. TEMİZ — yerel zincirin 11 aşaması ══");
for (const a of Object.keys(G)) {
  const r = kos(DB[a], sorgu(G[a]));
  const kotu = r.filter((x) => x.durum === "FARK" || x.durum === "ÖLÇÜLEMEDİ");
  sonuc(r.length > 50 && !kotu.length, `${a}: ${r.length} satır · ${ozet(r)}${kotu.length ? " · " + kotu.map((x) => `[${x.sira} ${x.denetim}: beklenen ${x.bek} görülen ${x.gor} ${x.durum}]`).join(" ") : ""}`);
  if (a === "S6" || a === "I5") yaz(`      fişler: ${(r.find((x) => x.sira === 95) || {}).gor} · sipariş yeri ${(r.find((x) => x.sira === 4) || {}).gor}`);
}

// ── 2. BOZUK ──
yaz("\n══ 2. BOZUK — her biri ayrı kopyada tek bozulma; beklenen denetim(ler) FARK ══");
const SF = (db) => psql(db, ["-Atc", "select id from public.stk_fis where tur = 'Satış' order by id limit 1"]).trim();
const TH = (db) => psql(db, ["-Atc", "select id from public.stk_fis where tur = 'Tahsilat' order by id limit 1"]).trim();
const BOZ = [
  ["B01 mamul giriş hareketi silindi", "S6", () => `delete from public.stk_hareket where id = (select id from public.stk_hareket where urun_id = 'inc-bot' and miktar = 2 limit 1)`, [15, 33]],   // stk_stok görünüm: hareket silinince stok da düşer (kırpma yapısal olarak yok)
  ["B02 satış fişinin cari satırı çift", "S6", (db) => `insert into public.car_hareket (id, cari_id, tarih, yon, tutar, para_birimi, fis_id, siparis_no)
      select id || '-cift', cari_id, tarih, yon, tutar, para_birimi, fis_id, siparis_no from public.car_hareket where fis_id = '${SF(db)}'`, [41, 44, 82]],
  ["B03 fişsiz kasa satırı (test müşterisi)", "S6", () => `insert into public.kas_hareket (id, hesap_id, sira, veri) values ('mhrk-boz', 'K1', 99,
      '{"yon":"Giriş","tutar":50,"cariId":"inc-musteri"}'::jsonb)`, [72]],
  ["B04 rezervasyonun tüketileni yanlış", "S6", () => `update public.stok_rezervasyonlari set tuketilen = 2 where siparis_id = 'sp-inc-1'`, [22]],
  ["B05 iptal sevk fişinde geçerli stok satırı", "I2", (db) => `update public.stk_hareket set iptal = false where fis_id = '${SF(db)}'`, [90]],   // toplamlar iptal fişini zaten saymaz; yakalayan satır 90
  // Aynı istekle ikinci fiş YAPISAL OLARAK yazılamıyor (stk_fis_istek tekil kısıtı); çift sevk istek kimliksiz ikinci fişle denenir.
  ["B06 istek kimliksiz ikinci satış fişi", "S5", (db) => `insert into public.stk_fis (id, tur, tarih, cari_id, istek, tutar, kalemler)
      select id || '-2', tur, tarih, cari_id, null, tutar, kalemler from public.stk_fis where id = '${SF(db)}';
    insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih, siparis_id, kalem_id)
      select id || '-2', fis_id || '-2', varyant_id, urun_id, miktar, kaynak, tarih, siparis_id, kalem_id from public.stk_hareket where fis_id = '${SF(db)}'`, [30, 31, 43, 62]],
  // Fişsiz stok hareketi YAPISAL OLARAK yazılamıyor (stk_hareket.fis_id NOT NULL + yabancı anahtar); car_hareket.fis_id boş olabilir.
  ["B07 fişsiz cari satırı (test müşterisi)", "S6", () => `insert into public.car_hareket (id, cari_id, tarih, yon, tutar, para_birimi) values ('c-boz', 'inc-musteri', current_date, 'Borç', 50, 'TRY')`, [71]],
  ["B08 tahsilatın kasa satırı silindi", "S6", () => `delete from public.kas_hareket where fis_id like 'TH-%'`, [50, 51]],
  ["B09 iptal tahsilat fişinin satırları silindi", "I1", (db) => `delete from public.kas_hareket where fis_id = '${TH(db)}'; delete from public.car_hareket where fis_id = '${TH(db)}'`, [92]],
  ["B10 karşılanan yanlış", "S5", () => `update public.siparis_kalemleri set karsilanan = 5 where id = 'kl-inc-40'`, [32]],
  // stk_stok bir GÖRÜNÜM (geçerli hareket toplamı) — doğrudan kırpılamaz; test mamulüne test dışı bir fişle giriş denenir.
  ["B11 test mamulüne test dışı fişle giriş", "S6", () => `insert into public.stk_fis (id, tur, tarih) values ('f-boz-sayim', 'Sayım', now());
    insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('h-boz-sayim', 'f-boz-sayim', 'vry-inc-40', 'inc-bot', 5, 'Sayım', now())`, [33]],
  ["B12 bir işçilik cari satırı silindi", "S4", () => `delete from public.car_hareket where id = (select id from public.car_hareket where cari_id = 'zc-usta' and tutar = 10 limit 1)`, [40]],
  ["B13 iptal tahsilatın kasa satırı geçerli kaldı", "I1", () => `update public.kas_hareket set iptal = false`, [90]],
  ["B14 iptal üretim fişinin iz geri alması kayıp", "I3", () => `delete from public.rez_tuketim_iz where yon = 'iptal'`, [24]],
  ["B15 üretim fişinde çift hammadde satırı", "S4", () => `insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih, uretim_id)
      select id || '-2', fis_id, varyant_id, urun_id, miktar, kaynak, tarih, uretim_id from public.stk_hareket where urun_id = 'zc-deri' and miktar < 0`, [20, 81]],
  ["B16 silinmiş emrin rezervasyonu kaldı", "I4", () => `insert into public.stok_rezervasyonlari (id, siparis_id, miktar, tuketilen, urun_id) values ('srez-boz', 'sp-inc-1', 3, 0, 'zc-deri')`, [21]],
];
const kopyalar = [];
for (const [ad, kaynak, govdeF, bekSira] of BOZ) {
  const db = `mtb189_${ad.slice(0, 3).toLowerCase()}`; kopyalar.push(db);
  psql("postgres", ["-qc", `drop database if exists ${db}`]); psql("postgres", ["-qc", `create database ${db} template ${DB[kaynak]}`]);
  try { psql(db, ["-v", "ON_ERROR_STOP=1", "-q"], `begin; set local session_replication_role = replica;\n${govdeF(db)};\ncommit;\n`); }
  catch (e) { sonuc(false, `${ad}: bozulma yazılamadı — ${(e.stderr || e.message).split("\n")[0]}`); continue; }
  const r = kos(db, sorgu(G[kaynak]));
  const fark = r.filter((x) => x.durum === "FARK");
  const yakalanan = bekSira.filter((s) => fark.some((x) => x.sira === s));
  const olcmedi = r.filter((x) => x.durum === "ÖLÇÜLEMEDİ");
  sonuc(yakalanan.length === bekSira.length && !olcmedi.length, `${ad} (${kaynak}): beklenen FARK [${bekSira.join(",")}] yakalanan [${yakalanan.join(",")}] · tüm FARK: ${fark.map((x) => `${x.sira} ${x.denetim} (${x.bek}→${x.gor})`).join(" | ")}`);
}

// ── 3. GİRDİSİZ / BULUNAMAYAN ──
yaz("\n══ 3. GİRDİSİZ dosya ve bulunamayan sipariş — hiçbir satır TAMAM / FARK demez ══");
{ const r = kos(DB.S6, SQL); const yanlis = r.filter((x) => x.sira > 0 && x.durum !== "ÖLÇÜLEMEDİ" && x.durum !== "BİLGİ");
  sonuc(!yanlis.length && r.length > 50, `depodaki hâli (girdi doldurulmamış) S6'da: ${ozet(r)}${yanlis.length ? " · " + yanlis.map((x) => x.sira + " " + x.durum).join(", ") : ""}`); }
{ const r = kos(DB.S6, sorgu({ ...G.S6, siparis: "SAT-YOK-0000" })); const yanlis = r.filter((x) => x.sira > 1 && x.durum !== "ÖLÇÜLEMEDİ" && x.durum !== "BİLGİ");
  const s1 = r.find((x) => x.sira === 1);
  sonuc(!yanlis.length && s1 && s1.durum === "FARK", `olmayan sipariş no: satır 1 ${s1 && s1.durum} (bulunan ${s1 && s1.gor}) · ${ozet(r)}`); }
{ // Aynı numaralı iki sipariş (kopyada): tek kayıt şartı bozulur → ölçülemedi
  const db = "mtb189_iki"; kopyalar.push(db);
  psql("postgres", ["-qc", `drop database if exists ${db}`]); psql("postgres", ["-qc", `create database ${db} template ${DB.S6}`]);
  psql(db, ["-v", "ON_ERROR_STOP=1", "-q"], `begin; set local session_replication_role = replica;
    insert into public.siparisler (id, siparis_no, tip, cari_id, tarih, durum) select 'sp-boz-2', siparis_no, 'Alış', cari_id, tarih, durum from public.siparisler where id = 'sp-inc-1'; commit;`);
  const r = kos(db, sorgu(G.S6)); const yanlis = r.filter((x) => x.sira > 1 && x.durum !== "ÖLÇÜLEMEDİ" && x.durum !== "BİLGİ");
  sonuc(!yanlis.length, `aynı sipariş no iki kayıt: satır 1 ${(r.find((x) => x.sira === 1) || {}).durum} · ${ozet(r)}`); }

// ── 4. salt okur kanıtı: sorgudan önce / sonra veritabanının satır sayıları aynı (read only işlem zaten yazmayı reddeder) ──
{ const say = () => psql(DB.S6, ["-Atc", "select string_agg(relname || ':' || n_tup_ins || '/' || n_tup_upd || '/' || n_tup_del, ' ' order by relname) from pg_stat_user_tables"]).trim();
  const once = say(); kos(DB.S6, sorgu(G.S6)); const sonra = say();
  sonuc(once === sonra, "sorgu koşusu tablo istatistiklerinde ekleme / güncelleme / silme sayısını değiştirmedi"); }

for (const db of kopyalar) psql("postgres", ["-qc", `drop database if exists ${db}`]);
yaz(`\nSONUÇ: ${gecen} denetim geçti · ${kalan} kaldı`);
process.exit(kalan ? 1 : 0);
