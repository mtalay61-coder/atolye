#!/usr/bin/env node
// İNCELEME · I3 ATAMA KAYBI YEREL YENİDEN ÜRETİM (7 Aralık 2026; canlı bakım penceresi F/I3 bulgusu, 193-F-I3-ATAMA-KAYBI-KANIT.md).
// zincir-dort-bolum.js'in kopyası + I3R / I3K senaryoları (ANA'nın S4 görüntüsünden: iki teslim, kısmi 4 + kalan 2). Ölçer; src/'ye dokunmaz.
//   I3K (kontrol): her atamada YALNIZ teslim "Geri Al"ı → beklenen ustada 6 (iki atama verildi, teslim alınmadı).
//   I3R (aday): her atamada teslim "Geri Al"ından sonra AYNI satırda beliren ikinci "Geri Al"a basılır (işi geri al, 100 uretimProsesVerGeriAl).
// Her tıklamada: düğmenin ekran konumu (önce/sonra), açılan onay penceresi, giden yazma istekleri (yöntem, yol, gövde), sunucudaki atama satırları,
// silinen_arsiv satırları ve emir adımı. Canlıyla karşılaştırma: arşiv kopyası "verildi, teslim alınmadı", adım verildiMi false, günlük yok.
// İNCELEME · DÖRT BÖLÜM AYNI ZİNCİRDE — GERÇEK POSTGRESQL + EKRAN (6 Aralık, 1.744.197 istemci + R18 + 174; şablon pk174d).
// Kullanıcı: "stok, üretim, sipariş ve carinin aynı işlemde birbirini tuttuğunu kanıtlamak" — satış siparişi → KISMİ planlama → rezervasyon →
// İşi Ver → KISMİ teslim → son teslim (mamul girişi) → kısmi sevk → kısmi tahsilat; her adımdan sonra sunucudan (SQL) sipariş / üretim / stok /
// cari / kasa değerleri TEK SATIRDA ve kendi içinde tutarlılıkları (✓/✗). Ardından aynı zincir bozulmalarla (her biri ayrı veritabanı kopyası).
// Yeni özellik / düzeltme YOK: yalnız ölçer. src/ ve SQL paketlerine dokunmaz; fikstür yalnız sınama kopyasına (zincir-fikstur.sql).
//
// BEKLENEN DEĞERLER ELLE (reçeteden; istemci kodundan bağımsız): SAT-9001 = 40:10 + 41:6 çift × 100 TRY · reçete çift başı 0,5 metre ZC Deri
// (Tüm Bedenler, proses Üretim) · işçilik Üretim 5 TRY/çift · ZC Deri açılış 20 metre. Zincir: 40'ın 6'sı planlanır (kalem 6 + 4 bölünür;
// rezervasyon 3 m) → 6 çift ZC Usta'ya → 4 teslim (2 m tüketim, +4 mamul, 20 TRY) → 2 teslim (1 m, +2 mamul, 10 TRY; emir tamam) →
// 40'tan 4 çift sevk (−4 mamul, karşılanan 4, müşteri borcu 400) → 300 TRY nakit tahsilat (Merkez Kasa; bakiye 100).
//
// HER ADIMDAKİ ÖLÇÜM (`olc`): sipariş miktarı / planlanan (planlama tip Üretim bağlı kalemler) / karşılanan · emir adedi / tamamlanan (tamamlanmış
// atamalar) / kalan · rezervasyon miktar / tüketilen / kalan ihtiyaç · ZC Deri ve mamul fiziksel (stk_stok) / ayrılmış / serbest · hareketler:
// tüketim, mamul girişi, sevk çıkışı, stk_stok = hareket toplamı (kırpma yok), fişsiz hareket, eksi varyant · işçilik (ZC Usta cari) / müşteri
// bakiyesi / kasa · fişsiz cari ve kasa · çift kayıt (aynı istek iki fiş, aynı fiş + kalem iki satır) · 175 bütünlük sınıfları (P1–P7, S1–S3,
// C1–C5; dosya salt okur çalıştırılır) + fis_gece_denetimi() · istemcinin yerel stoğu (ekrandaki uygulamanın bildiği) ↔ sunucu.
//
// SENARYOLAR (virgülle; boşsa hepsi): ANA zincir (anlık görüntüleri sonrakiler kullanır) · A1 planlama geri alma (emir sil, teslimsiz) ·
// A2 kısmi teslimden sonra emir sil · B1 sevk iptali (fiş sil) · B2 sipariş iptali (sevkten sonra) · C müşteri iadesi · D teslimde yanıt kaybı ·
// E1 teslim sunucuda işlendi, yanıt asılı, tarayıcı kapandı → yeniden açılış · E2 teslim isteği sunucuya ulaşmadı, tarayıcı kapandı → yeniden
// açılış · F iki cihaz aynı atamayı aynı anda teslim alır.
// Koşu: NODE_PATH=… PW_CHROMIUM=… KOPRU_PG=… node test/inceleme/zincir-dort-bolum.js [ANA,A1,…]   (TESLIM_KAPISI=1 kendisi kurar: teslim
// yalnız fiş defteri yolundan — canlıdaki kapı.) Veritabanları `zincir_` önekli; şablon pk174d'ye yazılmaz.
const path = require("path"), fs = require("fs"), { execFileSync } = require("child_process");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "../..");
process.env.ISTEMCI_DIZIN = ISTEMCI; process.env.TESLIM_KAPISI = "1";
const { ekranAc, toastlar, yenile, girisYap, O } = require(path.join(ISTEMCI, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const SABLON = process.env.ZINCIR_SABLON || "pk174d";
const SECIM = (process.argv[2] || "ANA,A1,A2,B1,B2,C,D,E1,E2,F,Z1A,Z1B,Z1C").split(",");
const ONEK = `zincir_${process.pid}`;
const SQL175 = path.join(ISTEMCI, "stok-v2/guvenlik/175-canli-durum-butunluk-salt-okur.sql");
const FIKSTUR = path.join(__dirname, "zincir-fikstur.sql");
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const psql = (db, args) => execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-d", db, ...args], { stdio: "pipe" }).toString();
const yaz = (...x) => console.log(...x);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
let gecen = 0, kalan = 0;
// ÖLÇÜLEMEYEN (283 kapanışı, kullanıcı: "okunamayan kontrol 'geçti' sayılmasın"): istemci stoğu okunamazsa denetim ne geçti ne kaldı —
// ayrı sayılır, SONUÇ satırında ve özette görünür. Eskiden yalnız "not:" satırı yazılıyor, toplamda hiç görünmüyordu.
let olculemeyen = 0;
const SONUC = [];   // özet tablo: [senaryo, adım, durum]

// ── VERİTABANI ──
const dbKur = (ad, kaynak = null) => {
  const db = `${ONEK}_${ad}`.toLowerCase();
  psql("postgres", ["-qc", `drop database if exists ${db}`]); psql("postgres", ["-qc", `create database ${db} template ${kaynak || SABLON}`]);
  // ZINCIR_FIKSTUR_HAZIR=1: şablon fikstürü zaten içerir (191 bakım penceresi provası: fikstür kurulumdan ÖNCE yazıldı, canlıdaki sıra).
  if (!kaynak && !process.env.ZINCIR_FIKSTUR_HAZIR) psql(db, ["-v", "ON_ERROR_STOP=1", "-q", "-f", FIKSTUR]);
  return db;
};
const q = async (db, sql, deg) => { const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect();
  try { return (await c.query(sql, deg)).rows; } finally { await c.end(); } };

// ── SUNUCU ÖLÇÜMÜ ──
const OLCUM_SQL = `
with k as (select * from public.siparis_kalemleri where siparis_id = 'sp-inc-1'),
 u as (select * from public.uretim),   -- sınama kopyasında tek sipariş: emir, sipariş iptalinde bağı çözülse de sayılır
 h as (select h.*, f.tur ftur from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where not coalesce(h.iptal, false) and not coalesce(f.iptal, false)),
 c as (select * from public.car_hareket where not coalesce(iptal, false))
select
 (select coalesce(sum(miktar), 0) from k)::float sip,
 (select coalesce(sum(miktar) filter (where planlama ->> 'tip' = 'Üretim' and coalesce(planlama ->> 'referansNo', '') <> ''), 0) from k)::float plan,
 (select coalesce(sum(karsilanan), 0) from k)::float kars,
 (select count(*) from k)::int kalem_say,
 (select string_agg(id || ':' || miktar::float || '/' || karsilanan::float || coalesce('→' || (planlama ->> 'referansNo'), ''), ' ' order by sira, id) from k) kalemler,
 (select count(*) from u)::int emir_say,
 (select coalesce(sum(adet), 0) from u)::float emir,
 (select coalesce(sum(a.miktar), 0) from public.uretim_atamalari a join u on u.id = a.uretim_id where a.tamamlandi_mi)::float tamam,
 (select coalesce(sum(a.miktar), 0) from public.uretim_atamalari a join u on u.id = a.uretim_id where a.verildi_mi and not coalesce(a.tamamlandi_mi, false))::float ustada,
 (select string_agg(siparis_no || ':' || asama, ',') from u) emir_durum,
 (select count(*) from public.uretim)::int tum_emir,
 (select coalesce(sum(miktar), 0) from public.stok_rezervasyonlari where siparis_id = 'sp-inc-1')::float rez,
 (select coalesce(sum(tuketilen), 0) from public.stok_rezervasyonlari where siparis_id = 'sp-inc-1')::float rez_tuk,
 (select count(*) from public.stok_rezervasyonlari)::int rez_say,
 (select coalesce(sum(miktar), 0) from public.stk_stok where urun_id = 'zc-deri')::float deri,
 (select coalesce(sum(miktar), 0) from public.stk_stok where urun_id = 'inc-bot')::float mamul,
 (select coalesce(string_agg(olcu_ad || ':' || miktar::float, ' ' order by olcu_ad), '') from public.stk_stok where urun_id = 'inc-bot') mamul_beden,
 (select coalesce(sum(miktar - tuketilen), 0) from public.stok_rezervasyonlari where urun_id = 'zc-deri')::float deri_ayr,
 (select coalesce(sum(miktar - tuketilen), 0) from public.stok_rezervasyonlari where urun_id = 'inc-bot')::float mamul_ayr,
 (select coalesce(sum(miktar), 0) from h where urun_id = 'zc-deri' and ftur = 'Sayım')::float deri_acilis,
 (select coalesce(sum(miktar), 0) from h where urun_id = 'zc-deri' and uretim_id is not null)::float tuketim,
 (select coalesce(sum(miktar), 0) from h where urun_id = 'zc-deri' and ftur not in ('Sayım') and uretim_id is null)::float deri_diger,
 (select coalesce(sum(miktar), 0) from h where urun_id = 'inc-bot' and uretim_id is not null)::float giris,
 (select coalesce(sum(miktar), 0) from h where urun_id = 'inc-bot' and ftur = 'Satış')::float sevk,
 (select coalesce(sum(miktar), 0) from h where urun_id = 'inc-bot' and uretim_id is null and ftur <> 'Satış')::float mamul_diger,
 (select coalesce(-sum(miktar), 0) from h where urun_id = 'inc-bot' and siparis_id = 'sp-inc-1')::float sevk_bagli,
 (select count(*) from public.stk_hareket where fis_id is null)::int fissiz_stok,
 (select count(*) from public.stk_hareket x where not exists (select 1 from public.stk_fis f where f.id = x.fis_id))::int fis_yok_stok,
 (select count(*) from public.stk_stok where miktar < 0)::int eksi,
 (select count(*) from public.stk_stok s where s.miktar <> (select coalesce(sum(h2.miktar), 0) from h h2 where h2.varyant_id = s.varyant_id))::int kirpma,
 (select coalesce(sum(case when yon = 'Alacak' then tutar else -tutar end), 0) from c where cari_id = 'zc-usta')::float iscilik,
 (select count(*) from c where cari_id = 'zc-usta')::int iscilik_say,
 (select coalesce(sum(case when yon = 'Borç' then tutar else -tutar end), 0) from c where cari_id = 'inc-musteri')::float musteri,
 (select coalesce(sum(case when yon = 'Borç' then tutar else 0 end), 0) from c where cari_id = 'inc-musteri')::float musteri_borc,
 (select coalesce(sum(case when yon = 'Alacak' then tutar else 0 end), 0) from c where cari_id = 'inc-musteri')::float musteri_alacak,
 (select coalesce(sum(tutar), 0) from c where cari_id = 'inc-musteri' and yon = 'Alacak' and fis_id in (select fis_id from public.kas_hareket where not coalesce(iptal, false)))::float tahsilat,
 (select count(*) from public.car_hareket where fis_id is null and not coalesce(iptal, false))::int fissiz_cari,
 (select count(*) from public.kas_hareket where fis_id is null and not coalesce(iptal, false))::int fissiz_kasa,
 (select coalesce(sum(case when veri ->> 'yon' in ('Giriş', 'giris', 'Gelir', 'Tahsilat') then (veri ->> 'tutar')::numeric else -(veri ->> 'tutar')::numeric end), 0)
    from public.kas_hareket where not coalesce(iptal, false))::float kasa,
 (select count(*) from public.kas_hareket where not coalesce(iptal, false))::int kasa_say,
 (select string_agg(distinct veri ->> 'yon', ',') from public.kas_hareket) kasa_yon,
 (select coalesce(sum(n - 1), 0) from (select count(*) n from public.stk_fis where istek is not null and not coalesce(iptal, false) group by istek having count(*) > 1) x)::int cift_istek,
 -- ÇİFT: aynı fiş + varyant + kalem (bağ çözülmüşse geçmiş kalem) iki hareket; fişin stok satırı fişin kalem listesinden fazla; cari satırı fazla
 -- (üretim fişi 1 işçilik satırı, satış / alış fişi kalem başına 1, para fişi 1).
 (select coalesce(sum(n - 1), 0) from (select count(*) n from public.stk_hareket where not coalesce(iptal, false) and fis_id is not null
    group by fis_id, varyant_id, coalesce(kalem_id, gecmis_kalem_id, ''), coalesce(uretim_id, ''), coalesce(ek ->> 'uretimFisAdi', '') having count(*) > 1) x)::int
  + (select coalesce(sum(greatest(0, (select count(*) from public.stk_hareket h2 where h2.fis_id = f.id and not coalesce(h2.iptal, false)) - jsonb_array_length(f.kalemler))), 0)
       from public.stk_fis f where not coalesce(f.iptal, false) and jsonb_typeof(f.kalemler) = 'array' and jsonb_array_length(f.kalemler) > 0)::int cift_stok,
 (select coalesce(sum(greatest(0, (select count(*) from public.car_hareket c2 where c2.fis_id = f.id and not coalesce(c2.iptal, false))
       - case when f.tur in ('Satış', 'Alış') then jsonb_array_length(coalesce(f.kalemler, '[]'::jsonb)) else 1 end)), 0)
    from public.stk_fis f where not coalesce(f.iptal, false))::int cift_cari,
 (select coalesce(sum(n - 1), 0) from (select count(*) n from public.kas_hareket where not coalesce(iptal, false) group by fis_id, hesap_id, veri ->> 'tutar' having count(*) > 1) x)::int cift_kasa,
 (select count(*) from public.stk_fis where not coalesce(iptal, false))::int fis_say,
 (select count(*) from public.stk_fis where coalesce(iptal, false))::int fis_iptal,
 (select string_agg(id || '(' || tur || coalesce(',' || tutar::float, '') || case when coalesce(iptal, false) then ',iptal' else '' end || ')', ' ' order by id) from public.stk_fis where id <> 'f-zc-acilis') fisler,
 (select coalesce(sum(tutar), 0) from public.stk_fis where tur = 'Satış' and not coalesce(iptal, false))::float sf_tutar,
 (select coalesce(sum(tutar), 0) from c where fis_id in (select id from public.stk_fis where tur = 'Satış'))::float sf_cari,
 (select durum from public.siparisler where id = 'sp-inc-1') sip_durum,
 (select count(*) from public.cop where tur = 'siparis' and veri -> 'veri' ->> 'id' = 'sp-inc-1')::int cop_kaydi`;

// 175 bütünlük + gece denetimi: sıfır olmayan sınıflar (kesin / karar) ve gece denetiminin "temiz" bayrağı ile sıfır olmayan sayıları.
function butunluk(db) {
  const satir = psql(db, ["-At", "-F", "\t", "-v", "ON_ERROR_STOP=1", "-f", SQL175]).split("\n").filter(Boolean).map((x) => x.split("\t"));
  const sorun = satir.filter((r) => /— ÖZET$/.test(r[1]) && !/kesin 0 · karar 0/.test(r[4])).map((r) => `${r[1].replace(/ — ÖZET$/, "").split(" ")[0]}(${r[4]})`);
  const ornek = satir.filter((r) => r[5] === "30").map((r) => `${r[1].split(" ")[0]} ${r[3]}: ${kisa(r[4], 140)}`);
  const g = JSON.parse(psql(db, ["-Atc", "select public.fis_gece_denetimi()::text"]).trim());
  const gs = [];
  for (const k of ["fissizCari", "fissizKasa"]) if (g[k] && g[k].sayi) gs.push(`${k} ${g[k].sayi}`);
  for (const k of ["tutarFarki", "satirsizFis", "iptalTutarsiz"]) if ((g[k] || []).length) gs.push(`${k} ${g[k].length}`);
  for (const k of ["fark", "hayalet", "duzeltme"]) if (g.karsilanan && g.karsilanan[k] && g.karsilanan[k].sayi) gs.push(`karsilanan.${k} ${g.karsilanan[k].sayi}`);
  return { siniflar: sorun, ornek, gece: g.temiz === true && !gs.length ? "temiz" : `KİRLİ ${gs.join(", ") || `temiz=${g.temiz}`}`, geceHam: g };
}

// İstemcinin bildiği stok — sunucuyla karşılaştırılır. NEDEN EKRAN DURUMU (283 kapanışı): eskiden yalnız yerel depo `stok:items` okunuyordu;
// o anahtar ancak cihaz KENDİSİ stok yazınca dolar (078 fisKesYerelYaz), buluttan gelen stok yalnız ekran durumundadır. Bu yüzden 274
// koşularında ölçümlerin bir kısmında (G 14/39, 178'siz 9/24, c180 10/24) ve iki cihaz yarışını KAYBEDEN cihazda karşılaştırma atlanıyordu.
// Önce ekranın React durumundaki stok listesi (useState / useReducer kuyruğu olan kancalar; zc-deri kartını içeren dizi) okunur; birden
// çok aday farklı değer verirse çelişki ölçülemedi sayılır. Ekran durumu bulunamazsa yerel depo denenir. Hiçbiri yoksa {hata}.
const istemciStok = async (sayfa) => { if (!sayfa) return null; return sayfa.evaluate(async () => {
  const top = (st, id) => { const p = st.find((x) => x && x.id === id); return p ? (p.variants || []).reduce((t, x) => t + (Number(x.miktar) || 0), 0) : null; };
  let hataEkran = "";
  try {
    const fiberAnahtari = (el) => Object.keys(el).find((k) => k.startsWith("__reactFiber$") || k.startsWith("__reactContainer$"));
    let f = null; for (const el of [document.getElementById("root"), ...document.querySelectorAll("body *")]) { const k = el && fiberAnahtari(el); if (k) { f = el[k]; break; } }
    if (f && f.stateNode && f.stateNode.current) f = f.stateNode.current;
    while (f && f.return) f = f.return;
    const adaylar = new Set(); const yigin = [f]; let say = 0;
    while (yigin.length && say < 300000) { const x = yigin.pop(); say++; if (!x) continue;
      let h = x.memoizedState, g = 0;
      while (h && typeof h === "object" && "next" in h && g < 1000) { g++;
        const v = h.memoizedState; if (h.queue && Array.isArray(v) && v.some((u) => u && u.id === "zc-deri" && Array.isArray(u.variants))) adaylar.add(v);
        h = h.next; }
      if (x.child) yigin.push(x.child); if (x.sibling) yigin.push(x.sibling); }
    const degerler = [...new Set([...adaylar].map((st) => JSON.stringify([top(st, "zc-deri"), top(st, "inc-bot")])))];
    if (degerler.length === 1) { const [deri, mamul] = JSON.parse(degerler[0]); return { deri, mamul, kaynak: "ekran durumu" }; }
    hataEkran = degerler.length ? `ekran durumunda çelişkili stok listeleri ${degerler.join(" / ")}` : "ekran durumunda stok listesi yok";
  } catch (e) { hataEkran = `ekran durumu: ${String(e.message).slice(0, 60)}`; }
  try { const v = await window.storage.get("stok:items"); const st = JSON.parse(v.value);
    return { deri: top(st, "zc-deri"), mamul: top(st, "inc-bot"), kaynak: "yerel depo" }; }
  catch (e) { return { hata: `${hataEkran} · yerel depo: ${String(e.message).slice(0, 60)}` }; } }).catch((e) => ({ hata: String(e.message).slice(0, 80) })); };

const r2 = (x) => Math.round(x * 1e6) / 1e6;
// bek: beklenen değerler (elle hesap). Anahtarlar OLCUM alanlarıyla aynı; yalnız verilenler karşılaştırılır.
async function olc(db, senaryo, etiket, bek = {}, sayfa = null, notlar = [], atla = {}) {
  const o = (await q(db, OLCUM_SQL))[0];
  const b = butunluk(db);
  // sayfa: tek sayfa ya da [{ ad, sayfa }] — iki cihazlı senaryoda HER cihaz ayrı karşılaştırılır (yarışı kim kazanırsa kazansın).
  const cihazlar = Array.isArray(sayfa) ? sayfa : [{ ad: "", sayfa }];
  const istler = []; for (const c of cihazlar) istler.push({ ad: c.ad, ist: await istemciStok(c.sayfa) });
  const istYaz = istler.filter((x) => x.ist).map(({ ad, ist }) => ` │ İSTEMCİ${ad ? " " + ad : ""} ${ist.hata ? `OKUNAMADI ${ist.hata}` : `deri ${ist.deri} mamul ${ist.mamul} (${ist.kaynak})`}`).join("");
  const kalanUretim = r2(o.emir - o.tamam), kalanIht = r2(o.rez - o.rez_tuk);
  yaz(`  ▸ [${senaryo} · ${etiket}] SİPARİŞ ${o.sip}/plan ${o.plan}/karş ${o.kars} (${o.sip_durum}) │ EMİR ${o.emir_say}×${o.emir} tamam ${o.tamam} ustada ${o.ustada} kalan ${kalanUretim} │ REZ ${o.rez} tük ${o.rez_tuk} kalanİht ${kalanIht} │ DERİ fiz ${o.deri} ayr ${o.deri_ayr} serb ${r2(o.deri - o.deri_ayr)} · MAMUL fiz ${o.mamul} [${o.mamul_beden}] ayr ${o.mamul_ayr} serb ${r2(o.mamul - o.mamul_ayr)} │ HAREKET tük ${o.tuketim} giriş ${o.giris} sevk ${o.sevk} fişsiz ${o.fissiz_stok} eksi ${o.eksi} kırpma ${o.kirpma} │ CARİ işçilik ${o.iscilik} (${o.iscilik_say} satır) müşteri ${o.musteri} (borç ${o.musteri_borc}/alacak ${o.musteri_alacak}) fişsiz ${o.fissiz_cari} │ KASA ${o.kasa} (${o.kasa_say} satır) fişsiz ${o.fissiz_kasa} │ ÇİFT istek ${o.cift_istek} stok ${o.cift_stok} cari ${o.cift_cari} kasa ${o.cift_kasa} │ 175 ${b.siniflar.length ? b.siniflar.join(" ") : "0 sınıf"} · gece ${b.gece}${istYaz}`);
  yaz(`      kalemler: ${o.kalemler} · fişler: ${o.fisler || "yok"}`);
  const sonuc = [];
  const atlanan = [];
  const olculemedi = [];
  const k_ = (ad, g, e) => { const neden = Object.entries(atla).find(([on]) => ad.includes(on)); if (neden) { atlanan.push(`${ad} = ${JSON.stringify(g)} (beklenmez: ${neden[1]})`); return; }
    const ok = typeof g === "number" && typeof e === "number" ? Math.abs(g - e) < 1e-6 : JSON.stringify(g) === JSON.stringify(e); sonuc.push([ad, ok, g, e]); };
  // BEKLENEN (elle, reçeteden)
  for (const [a, e] of Object.entries(bek)) {
    const g = a === "kalanUretim" ? kalanUretim : a === "kalanIht" ? kalanIht : a === "deriSerbest" ? r2(o.deri - o.deri_ayr) : o[a];
    k_(`beklenen ${a}`, g, e);
  }
  // İÇ TUTARLILIK (kendi içinde; elle beklentiden bağımsız)
  k_("iç: deri fiziksel = açılış + tüketim + diğer hareket", o.deri, r2(o.deri_acilis + o.tuketim + o.deri_diger));
  k_("iç: mamul fiziksel = giriş + sevk + diğer hareket", o.mamul, r2(o.giris + o.sevk + o.mamul_diger));
  k_("iç: stk_stok = geçerli hareket toplamı (kırpma yok)", o.kirpma, 0);
  k_("iç: fişsiz / fişi olmayan stok hareketi yok", [o.fissiz_stok, o.fis_yok_stok], [0, 0]);
  k_("iç: fişsiz cari / kasa hareketi yok", [o.fissiz_cari, o.fissiz_kasa], [0, 0]);
  k_("iç: çift kayıt yok (istek / stok / cari / kasa)", [o.cift_istek, o.cift_stok, o.cift_cari, o.cift_kasa], [0, 0, 0, 0]);
  k_("iç: mamul girişi = tamamlanan teslim", o.giris, o.tamam);
  k_("iç: işçilik = tamamlanan × 5 TRY", o.iscilik, r2(o.tamam * 5));
  k_("iç: karşılanan = siparişe bağlı sevk çıkışı", o.kars, o.sevk_bagli);
  k_("iç: müşteri borcu = satış fişleri tutarı = satış fişlerinin cari satırları", [o.musteri_borc, o.sf_cari], [o.sf_tutar, o.sf_tutar]);
  k_("iç: kasa = kasalı fişlerin müşteri alacağı (tahsilat)", o.kasa, o.tahsilat);
  k_("iç: emir adedi = planlanan", o.emir, o.plan);
  k_("iç: rezervasyonun tüketileni = emrin hammadde tüketimi (hayalet ayrılmış yok)", o.rez_tuk, r2(-o.tuketim));
  k_("iç: rezervasyon = planlanan × 0,5", o.rez, r2(o.plan * 0.5));
  k_("iç: ayrılmış ≤ fiziksel (serbest ≥ 0)", o.deri - o.deri_ayr >= -1e-9, true);
  k_("175 sınıfları 0 · gece denetimi temiz", [b.siniflar.length, b.gece], [0, "temiz"]);
  for (const { ad, ist } of istler) { const adi = `istemci${ad ? " " + ad : ""} stoğu = sunucu (deri, mamul)`;
    if (!ist) continue;   // sayfa yok (tarayıcı kapalı adımı) — ölçülecek istemci yok
    if (ist.hata) olculemedi.push(`${adi}: OKUNAMADI (${ist.hata})`); else k_(adi, [ist.deri, ist.mamul], [o.deri, o.mamul]); }
  olculemeyen += olculemedi.length;
  const kotu = sonuc.filter((x) => !x[1]);
  gecen += sonuc.length - kotu.length; kalan += kotu.length;
  yaz(`      ${kotu.length ? "✗" : "✓"} ${sonuc.length - kotu.length}/${sonuc.length}${kotu.length ? " — " + kotu.map((x) => `✗ ${x[0]}: görülen ${JSON.stringify(x[2])} · beklenen ${JSON.stringify(x[3])}`).join(" ‖ ") : ""}`);
  if (b.ornek.length) yaz(`      175 örnek satırlar: ${b.ornek.slice(0, 6).join(" ‖ ")}`);
  for (const n of atlanan) yaz(`      — denetlenmedi: ${n}`);
  for (const n of olculemedi) yaz(`      ? ÖLÇÜLEMEDİ (geçti sayılmadı): ${n}`);
  for (const n of notlar) yaz(`      not: ${n}`);
  SONUC.push([senaryo, etiket, (kotu.length ? `✗ ${kotu.map((x) => x[0].replace(/^(beklenen|iç): /, "")).join("; ")}` : `✓ ${sonuc.length}/${sonuc.length}`) + (olculemedi.length ? ` · ? ${olculemedi.length} ölçülemedi` : "")]);
  return { o, b, kotu };
}

// ── EKRAN ──
// Ağ müdahalesi `d` (durum) üzerinden: fis_kes için kayip (sunucu işler, yanıt bağlantı sıfırlamasıyla kaybolur), asili (sunucu işler, yanıt hiç
// dönmez), dus (istek sunucuya ulaşmaz, asılı kalır), kapi (söz verilene kadar bekletilir; iki cihaz aynı anda bırakılır).
const yeniDurum = () => ({ iz: [], yazmalar: [], fisKes: null, kapi: null, kayipSay: 0 });
const ACIK = new Set();   // hata olursa kapatılacak tarayıcı / köprü havuzları
async function ac(db, d, geriYukle = null, kullanici = "Ali") {
  // 178 kurulu değilse (1.744.238 istemci + eski sunucu) fis_kes_rez 404 PGRST202 döner ve istemci aynı isteği fis_kes ile yineler; o 404'e
  // müdahale edilmez (sunucuya hiçbir şey yazılmadı) — senaryonun müdahalesi asıl yazan isteğe (fis_kes) uygulanır.
  const rezVar = (await q(db, "select to_regprocedure('public.fis_kes_rez(jsonb)') is not null v"))[0].v;
  const a = await ekranAc(db, { kullanici, mudahale: async (s, k) => {
    if (d.konsol) await s.addInitScript(() => { window.__konsol = []; for (const t of ["log", "warn", "error", "info"]) { const o = console[t].bind(console);
      console[t] = (...a) => { try { window.__konsol.push(`${t}: ${a.map((x) => (typeof x === "string" ? x : (x && x.message) || JSON.stringify(x))).join(" ").slice(0, 300)}`); } catch (e) { /* */ } o(...a); }; } });
    if (d.kilitAcik) await s.addInitScript(() => { Object.defineProperty(window, "__cevrimdisiSerbest", { configurable: true, get() { return false; }, set() {} }); });
    await s.addInitScript(() => { window.__receteOnaySerbest = true;
      window.__iletiler = []; const gor = () => document.querySelectorAll("[data-toast]").forEach((x) => { const t = x.innerText.replace(/\s+/g, " ").trim();
        if (t && !window.__iletiler.includes(t)) window.__iletiler.push(t); });
      document.addEventListener("DOMContentLoaded", () => new MutationObserver(gor).observe(document.body, { childList: true, subtree: true, characterData: true })); });
    // YENİDEN AÇILIŞ (E): kapanan tarayıcının kalıcı depoları (localStorage + yerel depo; gerçekte IndexedDB) yeni açılışa BİR KEZ geri konur
    // (ekran-yanit-kaybi.js K ile aynı düzen).
    if (geriYukle) await s.addInitScript((g) => { if (sessionStorage.getItem("__geriYuklendi")) return; sessionStorage.setItem("__geriYuklendi", "1");
      for (const [kk, v] of Object.entries(g.ls)) if (kk !== "atolye:oturum") localStorage.setItem(kk, v);
      sessionStorage.setItem("__depoYedek", JSON.stringify(g.depo)); }, geriYukle);
    await s.addInitScript(() => { const y = sessionStorage.getItem("__depoYedek"); if (!y) return; const ek = JSON.parse(y);
      if (window.__depo) { Object.assign(window.__depo, ek); return; }
      let dd; Object.defineProperty(window, "__depo", { configurable: true, get() { return dd; }, set(v) { dd = v; if (v) Object.assign(v, ek); } }); });
    await s.route(/\/rest\/v1\//, async (r) => {
      const istek = r.request(); const yol = istek.url().replace(/^.*\/rest\/v1\//, "").replace(/\?.*$/, "");
      if (istek.method() !== "GET" && istek.method() !== "HEAD" && !/gunluk|site_kayit|degisiklik/.test(yol)) d.yazmalar.push(`${istek.method()} ${yol}`);
      // BAYAT CİHAZ (196 N6T): başka cihazın değişikliğini haber veren yoklama (100 `degisiklik?id=eq.tekil`, 8 sn) asılı kalır — yoklama
      // meşgulken yenisi başlamaz, ekran sunucudan güncellenmez (telefon arka planda / yoklama arasında kalmış cihaz).
      if (d.bayat && /^degisiklik/.test(yol) && istek.method() === "GET") { d.iz.push("[YOKLAMA ASILI] degisiklik"); return new Promise(() => {}); }
      // KAPI SINAMASI (K): uygulamanın rezervasyon REST yazması yola çıkınca kanca çalışır (kapıyı yükseltir); "kes" dönerse istek düşürülür.
      if (d.rezKanca && /^stok_rezervasyonlari/.test(yol) && istek.method() !== "GET" && istek.method() !== "HEAD") {
        const kanca = d.rezKanca; d.rezKanca = null; const sonuc = await kanca(istek);
        if (sonuc === "kes") { d.iz.push(`[REZ YAZMASI DÜŞTÜ] ${istek.method()} ${yol}`); return r.abort("connectionreset"); }
        const y = await k.__yanitla(istek); d.iz.push(`[REZ YAZMASI] ${istek.method()} ${yol} → ${y.status} ${kisa(y.body, 140)}`);
        return r.fulfill({ status: y.status, headers: y.headers, body: y.body });
      }
      // BAŞKA CİHAZ: yeni açılan tarayıcının sunucudan ALDIĞI rezervasyon satırları (yerel depoya yazılmadan önce de görülür)
      if (d.rezGet && /^stok_rezervasyonlari/.test(yol) && istek.method() === "GET") {
        const y = await k.__yanitla(istek); try { d.rezGet.push(JSON.parse(y.body)); } catch (e) { /* gövde json değil */ }
        return r.fulfill({ status: y.status, headers: y.headers, body: y.body });
      }
      // İPTAL YANIT KAYBI (G6 / G7b, yayın öncesi madde 1): toplu iptal sunucuda İŞLENİR, yanıt bağlantı sıfırlamasıyla kaybolur (bir kez).
      // Sunucu 404 / hata dönerse (işlev yok) müdahale edilmez — o çağrı hiçbir şey yazmadı, istemci kendi yoluna döner.
      if (/^rpc\/fis_iptal_(rez|toplu)$/.test(yol) && d.iptalKayip > 0) {
        const y = await k.__yanitla(istek);
        if (y.status < 300) { d.iptalKayip -= 1; d.iz.push(`[YANIT KAYBI] ${yol} sunucuda ${y.status} ${kisa(y.body, 120)}`); return r.abort("connectionreset"); }
        d.iz.push(`${yol} → ${y.status} ${kisa(y.body, 140)}`); return r.fulfill({ status: y.status, headers: y.headers, body: y.body });
      }
      if (/^rpc\/fis_iptal_(rez|toplu)$/.test(yol) && d.iptalIzle) {
        const y = await k.__yanitla(istek); d.iz.push(`${yol} → ${y.status} ${kisa(y.body, 160)}`); return r.fulfill({ status: y.status, headers: y.headers, body: y.body });
      }
      if (/^rpc\/fis_kes(_rez)?$/.test(yol) && d.fisKes && ((d.rezVar ?? rezVar) || yol === "rpc/fis_kes")) {   // 1.744.238: teslim 178 varsa fis_kes_rez
        let govde = ""; try { govde = JSON.parse(istek.postData() || "{}").p || {}; } catch (e) { /* gövdesiz yoklama */ }
        const tur = govde.fis ? govde.fis.tur : "yoklama";
        if (tur === "yoklama" || !govde.fis) return r.fallback();
        if (d.fisKes === "kayip" && d.kayipSay > 0) { d.kayipSay -= 1; const y = await k.__yanitla(istek); d.iz.push(`[YANIT KAYBI] fis_kes ${tur} sunucuda ${y.status} ${kisa(y.body, 90)}`); return r.abort("connectionreset"); }
        if (d.fisKes === "asili") { const y = await k.__yanitla(istek); d.iz.push(`[ASILI] fis_kes ${tur} sunucuda ${y.status} ${kisa(y.body, 90)}; yanıt dönmüyor`); return new Promise(() => {}); }
        if (d.fisKes === "dus") { d.iz.push(`[ULAŞMADI] fis_kes ${tur} — istek asılı, sunucuya iletilmedi`); return new Promise(() => {}); }
        if (d.fisKes === "kapi" && d.kapi) { d.iz.push(`[KAPI] fis_kes ${tur} bekletiliyor`); await d.kapi; }
        const y = await k.__yanitla(istek); d.iz.push(`fis_kes ${tur} → ${y.status} ${kisa(y.body, 120)}`);
        return r.fulfill({ status: y.status, headers: y.headers, body: y.body });
      }
      // I3 SINAMASI (195): belirli yazma isteğine bir kez müdahale — kes: sunucuya ULAŞMAZ; ret: sunucu kalıcı kuralla reddeder (KR999, ulaşmaz);
      // kayip: sunucu İŞLER, yanıt bağlantı sıfırlamasıyla kaybolur.
      // ÇEVRİMDIŞI (I3Y5/I3Y6): setOffline yönlendirilen istekleri durdurmaz (köprü cevaplar) — bağlantı yokken HER istek düşürülür.
      if (d.cevrimdisi) { d.iz.push(`[BAĞLANTI YOK] ${istek.method()} ${yol}`); return r.abort("internetdisconnected"); }
      if (d.mud && istek.method() !== "GET" && istek.method() !== "HEAD") {
        const m = d.mud.find((x) => x.say > 0 && x.re.test(yol));
        if (m) {
          m.say -= 1;
          if (m.tip === "kes") { d.iz.push(`[ULAŞMADI] ${istek.method()} ${yol}`); return r.abort("connectionreset"); }
          if (m.tip === "ret") { d.iz.push(`[RET KR999] ${istek.method()} ${yol}`); return r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ code: "KR999", message: "KR999: yerel sınama reddi" }) }); }
          // kopus: istek ulaşmaz VE bağlantı o anda tümden kesilir (işlem ortasında internet gitti)
          if (m.tip === "kopus") { d.iz.push(`[KOPUŞ] ${istek.method()} ${yol} ulaşmadı; bağlantı kesildi`); d.cevrimdisi = true; if (d.kopusFn) await d.kopusFn(); return r.abort("internetdisconnected"); }
          if (m.tip === "asili") { const y = await k.__yanitla(istek); d.iz.push(`[ASILI] ${istek.method()} ${yol} sunucuda ${y.status} ${kisa(y.body, 100)}; yanıt dönmüyor`); return new Promise(() => {}); }
          if (m.tip === "dus") { d.iz.push(`[ULAŞMADI, ASILI] ${istek.method()} ${yol}`); return new Promise(() => {}); }
          if (m.tip === "kayip") { const y = await k.__yanitla(istek); d.iz.push(`[YANIT KAYBI] ${istek.method()} ${yol} sunucuda ${y.status} ${kisa(y.body, 100)}`); return r.abort("connectionreset"); }
        }
      }
      return r.fallback();
    });
  } });
  ACIK.add(a); const kap = a.tarayici.close.bind(a.tarayici), kk = a.k.kapat; let kapandi = false;
  a.tarayici.close = async () => { ACIK.delete(a); return kap(); }; a.k.kapat = async () => { if (kapandi) return; kapandi = true; return kk(); };
  await a.sayfa.setViewportSize({ width: 1300, height: 1100 });
  a.sayfa.on("dialog", (x) => x.accept().catch(() => {}));
  return a;
}
const iletiler = (s) => s.evaluate(() => (window.__iletiler || []).map((t) => t.slice(0, 220)).join(" ‖ ")).catch(() => "");
const iletiSifirla = (s) => s.evaluate(() => { window.__iletiler = []; }).catch(() => {});
const defterler = (s) => s.evaluate(() => { const o = (k) => { try { return Object.keys(JSON.parse(localStorage.getItem(k) || "{}")); } catch (e) { return ["?"]; } };
  // bekleyen: yazma defteri anahtarları; kalıcı ret işaretlileri "(inceleme KOD)" ile (030 `bekleyenYazmaEkle` ek.inceleme). inceleme: satır
  // düzeyi inceleme (030 INCELEME_ANAHTAR) — tablo → satır → kod.
  let y = {}; try { y = JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}"); } catch (e) { y = {}; }
  let inc = {}; try { inc = JSON.parse(localStorage.getItem("bekleyen:inceleme") || "{}"); } catch (e) { inc = {}; }
  return { bekleyen: Object.entries(y).map(([k, v]) => (v && v.inceleme ? `${k} (inceleme ${v.kod || "?"})` : k)), kayitlar: o("bekleyen:kayitlar"),
    inceleme: Object.entries(inc).flatMap(([t, r]) => Object.entries(r || {}).map(([id, v]) => `${t}/${id} ${(v && v.kod) || "?"}${v && v.kayit ? " (yerel hâl saklı)" : ""}`)),
    ucusta: localStorage.getItem("bekleyen:ucusta") || "" }; }).catch((e) => ({ hata: e.message }));

async function siparisKartiAc(s) {
  await O.modulAc(s, "Sipariş"); await s.waitForTimeout(700);
  const cip = s.locator('[data-durum-cip="Tümü"]:visible'); if (await cip.count()) { await cip.first().click(); await s.waitForTimeout(400); }
  await s.locator('[data-siparis-tam-ekran="SAT-9001"]').first().click(); await s.waitForTimeout(1200);
}
// KISMİ PLANLAMA: Tedarik Planlama › satırın Tip'i "Üretilecek" › beden kutuları (40, 41) › Onayla.
async function planla(s, miktarlar) {
  await siparisKartiAc(s);
  const sel = () => s.locator("select:visible", { has: s.locator('option[value="Uretim"]') });
  if (!(await sel().count())) { await s.locator('[data-kart-bolum="planlama"]:visible').first().click().catch(() => {}); await s.waitForTimeout(600); }
  if (!(await sel().count())) return "tip seçici yok";
  await sel().first().selectOption("Uretim"); await s.waitForTimeout(400);
  const kutular = sel().first().locator("xpath=ancestor::tr[1]").locator('input[type="number"]');
  const n = await kutular.count();
  for (let i = 0; i < n; i++) await kutular.nth(i).fill(String(miktarlar[i] ?? 0));
  await s.waitForTimeout(200);
  await s.locator("button:visible", { hasText: /^Onayla$/ }).first().click(); await s.waitForTimeout(3500);
  return `${n} beden kutusu dolduruldu (${miktarlar.join("/")}), Onayla`;
}
// Yenilemeden sonra menü bir an çizilip giriş ekranı gelebilir (ortak-ekran.js uretimMenusuHazir notu): menü görünene dek giriş yinelenir.
async function yenileHazir(s) {
  await yenile(s); await s.waitForTimeout(1200);
  for (let i = 0; i < 10 && !(await s.locator('[data-nav="Üretim"]').count()); i++) { await girisYap(s).catch(() => {}); await s.waitForTimeout(1500); }
}
async function uretimKartiAc(s, no) {
  await yenileHazir(s);
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
  await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
  await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300);
}
async function isiVer(s, no, personel = "zc-usta") {
  await uretimKartiAc(s, no);
  const sec = s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) });
  if (!(await sec.count())) return "personel seçici yok";
  await sec.last().selectOption(personel); await s.waitForTimeout(300);
  await s.locator('button:has-text("İşi Ver"):visible').last().click(); await s.waitForTimeout(3000);
  return "İşi Ver tıklandı";
}
// Teslim formu kartta açık olmalı (uretimKartiAc). `tikla=false`: yalnız doldur, düğmeyi döndür (iki cihazda aynı anda tıklamak için).
async function teslimHazirla(s, no, adet) {
  await uretimKartiAc(s, no);
  const dug = s.locator("[data-teslim-al]:visible").first(); if (!(await dug.count())) return null;
  const f = dug.locator("xpath=ancestor::div[.//table][1]");
  const kutu = f.locator("tr", { hasText: "SAĞLAM" }).locator("input").first();
  await kutu.fill(String(adet)); await kutu.blur().catch(() => {}); await s.waitForTimeout(300);
  return dug;
}
async function teslim(s, no, adet, bekleMs = 5000) {
  const dug = await teslimHazirla(s, no, adet); if (!dug) return "teslim formu yok";
  await dug.click(); await s.waitForTimeout(bekleMs); return "Teslim Al tıklandı";
}
// KISMİ SEVK: sipariş kartı › Satış Fişi Oluştur › Siparişten seç › SAT-9001 Ekle › 40 kutusu = adet, 41 bedeni fişten çıkar (×) › Kaydet › Evet.
async function sevk(s, adet40) {
  await siparisKartiAc(s);
  await s.locator("[data-fis-olustur]:visible").first().click(); await s.waitForTimeout(900);
  await s.locator("[data-siparisten-sec]:visible").first().click(); await s.waitForTimeout(800);
  await s.locator('[data-siparisten-ekle="SAT-9001"]:visible').first().click(); await s.waitForTimeout(900);
  const kutu40 = s.locator('[data-fis-miktar$="|40"]:visible'); const kutu41 = s.locator('[data-fis-miktar$="|41"]:visible');
  const once = await s.locator("[data-fis-miktar]:visible").evaluateAll((x) => x.map((e) => `${e.getAttribute("data-fis-miktar").split("|")[1]}=${e.value}`).join(" "));
  const toplamOnce = await s.evaluate(() => (document.body.innerText.match(/(\d+) çift\s/g) || []).join(","));
  if (await kutu40.count()) { await kutu40.first().fill(String(adet40)); await kutu40.first().blur(); await s.waitForTimeout(300); }
  const cikar41 = await s.evaluate(() => { const i = [...document.querySelectorAll("[data-fis-miktar]")].find((x) => x.offsetParent && /\|41$/.test(x.getAttribute("data-fis-miktar")));
    const b = i && i.closest("td") && i.closest("td").querySelector('button[title="Bu bedeni fişten çıkar"]'); if (b) b.click(); return !!b; });
  await s.waitForTimeout(500);
  const sonra = await s.locator("[data-fis-miktar]:visible").evaluateAll((x) => x.map((e) => `${e.getAttribute("data-fis-miktar").split("|")[1]}=${e.value}`).join(" "));
  const toplam = await s.evaluate(() => (document.body.innerText.match(/(\d+) çift\s/g) || []).join(",").trim());
  const kalemSayaci = await s.locator("[data-fis-kalem-sayaci]:visible").first().innerText().catch(() => "?");
  await s.locator("[data-fis-kaydet]:visible").first().click(); await s.waitForTimeout(900);
  const ev = s.locator("[data-fis-onay-evet]"); if (await ev.count()) await ev.first().click();
  await s.waitForTimeout(4000);
  return `fiş eklenince kutular [${once}] toplam ${kisa(toplamOnce)} → girildi 40=${adet40}, 41 çıkar (×): ${cikar41} → kutular [${sonra}] · ekranda toplam "${kisa(toplam)}" · sayaç "${kisa(kalemSayaci)}"`;
}
async function tahsilat(s, tutar) {
  await siparisKartiAc(s);
  await s.locator("[data-siparis-odeme-gir]:visible").first().click(); await s.waitForTimeout(900);
  await s.locator("[data-siparis-odeme-tutar]:visible").first().fill(String(tutar));
  const hs = s.locator("[data-siparis-odeme-hesap]:visible").first();
  const deger = await hs.evaluate((x) => { const o = [...x.options].find((y) => /Merkez Kasa/.test(y.textContent)); return o ? o.value : null; });
  if (deger) await hs.selectOption(deger);
  await s.waitForTimeout(300);
  await s.locator("[data-siparis-odeme-kaydet]:visible").first().click(); await s.waitForTimeout(4000);
  return `tutar ${tutar}, hesap ${deger || "bulunamadı"}, Kaydet`;
}
async function emirSil(s, no) {
  await uretimKartiAc(s, no);
  const m = await O.sagTikSec(s, "[data-uretim-kart-serit]", "sil");
  await s.waitForTimeout(500);
  const onayMetni = kisa(await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Evet, Sil/.test(x.textContent.trim()) && x.offsetParent);
    const kutu = b ? b.closest("div[style]") : null; return kutu ? kutu.innerText : ""; }), 260);
  const tik = await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Evet, Sil/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); return !!b; });
  await s.waitForTimeout(5000);
  return `sağ tık sil: ${m} · onay "${onayMetni}" · Evet, Sil: ${tik}`;
}
async function fisSil(s, fisNo) {
  await yenileHazir(s);
  await O.modulAc(s, "Fişler"); await s.waitForTimeout(1200);
  const m = await O.sagTikSec(s, `[data-fis-kart="${fisNo}"]`, "sil");
  await s.waitForTimeout(600);
  const onay = kisa(await s.evaluate(() => document.body.innerText.match(/[^\n]*(iptal|sil)[^\n]*\?[^\n]*/i)?.[0] || ""), 200);
  const ev = s.getByRole("button", { name: /^(Evet|Evet, Sil|Evet, İptal Et|Sil|Fişi Sil|Evet, sil)/ }).filter({ visible: true });
  const n = await ev.count(); if (n) await ev.first().click();
  await s.waitForTimeout(5000);
  return `Fişler › ${fisNo} sağ tık sil: ${m} · onay düğmesi ${n} · "${onay}"`;
}
async function siparisIptal(s) {
  await siparisKartiAc(s);
  await s.locator("[data-siparis-ust-serit]:visible").first().click({ button: "right", position: { x: 6, y: 6 } }); await s.waitForTimeout(300);
  await s.locator('[data-siparis-islem="sil"]').first().click().catch(() => {}); await s.waitForTimeout(500);
  const sil = s.getByRole("button", { name: "Sil", exact: true }).filter({ visible: true });
  if (await sil.count()) { await sil.first().click(); await s.waitForTimeout(600); }
  const onay = await s.evaluate(() => { const k = [...document.querySelectorAll("[data-siparis-kapat-onayi]")].find((x) => x.getBoundingClientRect().width > 0);
    return k ? `${k.getAttribute("data-siparis-kapat-onayi")}: ${k.innerText.replace(/\s+/g, " ").slice(0, 300)}` : "onay kutusu yok"; });
  const evet = s.getByRole("button", { name: /^Evet, (İptal Et|Sil)$/ }).filter({ visible: true });
  const n = await evet.count(); if (n) await evet.first().click();
  await s.waitForTimeout(5000);
  return `onay: ${onay} · Evet: ${n}`;
}

// ── ANLIK GÖRÜNTÜ: tarayıcı + köprü havuzu kapanır (kaynak veritabanında bağlantı kalmamalı), kopya alınır, yeniden açılır ──
async function goruntu(a, db, ad) {
  await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {});
  await bekle(500);
  const hedef = `${ONEK}_g_${ad}`;
  psql("postgres", ["-qc", `drop database if exists ${hedef}`]); psql("postgres", ["-qc", `create database ${hedef} template ${db}`]);
  return hedef;
}
const GORUNTU = {}; let S5O = null;
const BEK = {   // elle hesaplanan beklenen değerler (adım adım)
  S0: { sip: 16, plan: 0, kars: 0, emir: 0, rez: 0, deri: 20, deri_ayr: 0, mamul: 0, tuketim: 0, giris: 0, sevk: 0, iscilik: 0, musteri: 0, kasa: 0, kalem_say: 2 },
  S1: { sip: 16, plan: 6, kars: 0, emir: 6, kalanUretim: 6, rez: 3, rez_tuk: 0, kalanIht: 3, deri: 20, deri_ayr: 3, deriSerbest: 17, mamul: 0, kalem_say: 3, iscilik: 0 },
  S2: { sip: 16, plan: 6, emir: 6, ustada: 6, tamam: 0, kalanUretim: 6, rez: 3, rez_tuk: 0, kalanIht: 3, deri: 20, deri_ayr: 3, deriSerbest: 17, mamul: 0, iscilik: 0 },
  // Kısmi teslim 4: reçeteden 4 × 0,5 = 2 m tüketim, 1 m rezervasyon kalır (2 çift daha üretilecek).
  // S3 BEKLENTİSİ DÜZELTİLDİ (dört bölüm kapanışı, Z2): ilk yazımda reçete oranıyla (4 çift × 0,5 = 2 m) beklenmişti; oysa İşi Ver'de malzeme
  // ELLE 3 m verildi ve kullanıcı kuralı (DEVAM-NOTU "Elle verilen anahtar": toplamın TAMAMI işin ilk tesliminde, kalan teslimde düşülmez)
  // ilk teslimde 3 m düşer. Emir sonunda toplam yine 3 m (S4 değişmedi). 20 denetimlik fark (S3, D, E2, F ×5; E1 ilk iki ölçüm) veri hatası
  // değil, beklentinin kurala aykırı yazılmasıydı.
  S3: { sip: 16, plan: 6, emir: 6, tamam: 4, ustada: 2, kalanUretim: 2, rez: 3, rez_tuk: 3, kalanIht: 0, deri: 17, deri_ayr: 0, deriSerbest: 17, tuketim: -3, giris: 4, mamul: 4, iscilik: 20, kars: 0 },
  S4: { sip: 16, plan: 6, emir: 6, tamam: 6, ustada: 0, kalanUretim: 0, rez: 3, rez_tuk: 3, kalanIht: 0, deri: 17, deri_ayr: 0, deriSerbest: 17, tuketim: -3, giris: 6, mamul: 6, iscilik: 30, kars: 0 },
  S5: { sip: 16, kars: 4, sevk: -4, mamul: 2, musteri: 400, musteri_borc: 400, deri: 17, iscilik: 30, kasa: 0 },
  S6: { sip: 16, kars: 4, mamul: 2, musteri: 100, musteri_borc: 400, musteri_alacak: 300, kasa: 300, deri: 17, iscilik: 30 },
};

// ── ANA ZİNCİR ──
async function ana() {
  yaz("\n══ ANA ZİNCİR ══");
  const db = dbKur("ana"); let d = yeniDurum(); let a = await ac(db, d); const s = () => a.sayfa;
  await olc(db, "ANA", "S0 başlangıç", BEK.S0, s());
  yaz(`  S1 kısmi planlama (40: 6 / 10, 41: 0): ${await planla(s(), [6, 0])} · ileti: ${kisa(await iletiler(s()), 200)}`);
  const no = ((await q(db, "select siparis_no from public.uretim order by siparis_no limit 1"))[0] || {}).siparis_no;
  await olc(db, "ANA", "S1 planlandı + rezervasyon", BEK.S1, s());
  GORUNTU.s1 = await goruntu(a, db, "s1"); d = yeniDurum(); a = await ac(db, d);
  yaz(`  S2 İşi Ver (${no}, 6 çift → ZC Usta): ${await isiVer(s(), no)} · ileti: ${kisa(await iletiler(s()), 200)}`);
  const ver = await q(db, "select ek -> 'verilenHammaddeler' v from public.uretim_atamalari order by id limit 1");
  await olc(db, "ANA", "S2 iş verildi", BEK.S2, s(), [`işe yazılan verilen hammadde: ${kisa(JSON.stringify((ver[0] || {}).v), 200)}`]);
  GORUNTU.s2 = await goruntu(a, db, "s2"); d = yeniDurum(); a = await ac(db, d);
  await iletiSifirla(s());
  yaz(`  S3 kısmi teslim (4 / 6): ${await teslim(s(), no, 4)} · istekler: ${d.iz.join(" | ") || "-"} · ileti: ${kisa(await iletiler(s()), 400)}`);
  await olc(db, "ANA", "S3 kısmi teslim 4", BEK.S3, s());
  GORUNTU.s3 = await goruntu(a, db, "s3"); d = yeniDurum(); a = await ac(db, d);
  await iletiSifirla(s());
  yaz(`  S4 son teslim (kalan 2): ${await teslim(s(), no, 2)} · ileti: ${kisa(await iletiler(s()), 300)}`);
  await olc(db, "ANA", "S4 üretim tamam (mamul girişi)", BEK.S4, s(), [`emir durumu: ${JSON.stringify(await q(db, "select asama, stoga_eklendi_mi from public.uretim"))}`]);
  GORUNTU.s4 = await goruntu(a, db, "s4"); d = yeniDurum(); a = await ac(db, d);
  // "Hazır ürünler › Fişe koy" (sipariş kartı): satış siparişinde bu düğmenin bir etkisi var mı?
  await siparisKartiAc(s());
  const fk = s().getByRole("button", { name: "Fişe koy" });
  const fkSay = await fk.count(); if (fkSay) { await fk.first().click(); await s().waitForTimeout(1200); }
  const fkSonuc = `"Fişe koy" düğmesi ${fkSay} · tıklandıktan sonra görünen fiş miktar kutusu ${await s().locator("[data-fis-miktar]:visible").count()} · ekranda açılan form: ${await s().locator("[data-fis-kaydet]:visible").count()}`;
  await iletiSifirla(s());
  yaz(`  S5 kısmi sevk (40'tan 4 çift): ${await sevk(s(), 4)} · ileti: ${kisa(await iletiler(s()), 300)}`);
  const s5 = await olc(db, "ANA", "S5 kısmi sevk", BEK.S5, s(), [`sipariş kartı Hazır ürünler: ${fkSonuc}`,
    `sevk hareketleri (kalem: miktar): ${(await q(db, "select coalesce(kalem_id,'-') || ':' || miktar::float k from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where f.tur = 'Satış' order by h.id")).map((x) => x.k).join(" ")}`]);
  S5O = s5.o;
  GORUNTU.s5 = await goruntu(a, db, "s5"); d = yeniDurum(); a = await ac(db, d);
  await iletiSifirla(s());
  yaz(`  S6 kısmi tahsilat (300 TRY nakit, Merkez Kasa): ${await tahsilat(s(), 300)} · ileti: ${kisa(await iletiler(s()), 300)}`);
  const ks = await q(db, "select id, hesap_id, fis_id, veri ->> 'yon' yon, veri ->> 'tutar' tutar from public.kas_hareket");
  // S5 ekranda girilenden fazla sevk ettiyse (gizli ikinci 40 satırı) tahsilatın kendi beklentisi gerçekleşen sevk üzerinden: borç − 300.
  await olc(db, "ANA", "S6 kısmi tahsilat", { ...BEK.S6, kars: S5O.kars, mamul: S5O.mamul, musteri_borc: S5O.musteri_borc, musteri: r2(S5O.musteri_borc - 300) }, s(),
    [`kasa satırları: ${JSON.stringify(ks)}`, `beklenen S5'in GERÇEKLEŞEN sevkine göre (borç ${S5O.musteri_borc}); elle beklenen 400 − 300 = 100 idi`]);
  if (a.hatalar.length) yaz(`  sayfa hataları: ${a.hatalar.slice(0, 3).join(" | ")}`);
  await a.tarayici.close(); await a.k.kapat();
  GORUNTU.s6 = db;   // IPT (iptal zinciri) bu son durumun kopyasından başlar; tarayıcı ve köprü kapalı
}

// ── BOZULMALAR (her biri ANA'nın anlık görüntüsünden ayrı kopyada) ──
async function bozulma(ad, kaynak, govde) {
  yaz(`\n══ ${ad} ══`);
  if (!GORUNTU[kaynak]) { yaz(`  ÖLÇÜLEMEDİ: ${kaynak} anlık görüntüsü yok (ANA koşulmadı ya da yarıda kaldı)`); SONUC.push([ad, "-", "ölçülemedi: görüntü yok"]); return; }
  const db = dbKur(ad.toLowerCase(), GORUNTU[kaynak]);
  try { await govde(db); } catch (e) { for (const a of [...ACIK]) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); } yaz(`  HATA: ${e.message.split("\n")[0]}`); SONUC.push([ad, "-", `HATA ${kisa(e.message, 120)}`]); }
}
// Z1 yardımcıları: 40 bedenine Sayım fişiyle 4 çift mamul (kopyada; fişli hareket — fişsiz hareket kuralı korunur).
const mamulAcilis = (db) => psql(db, ["-v", "ON_ERROR_STOP=1", "-qc",
  `begin; set local fis.kapi = 'acik';   -- sürüm kapısı kurulu şablonda (pk178) doğrudan fiş yazımı kapalı; kopyanın kendi açılış verisi
   insert into public.stk_fis (id, tur, tarih) values ('f-z1-acilis', 'Sayım', now());
   insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('h-z1-acilis', 'f-z1-acilis', 'vry-inc-40', 'inc-bot', 4, 'Sayım', now()); commit;`]);
// Kalem başına karşılanan + satış fişi sayısı / satırı / adedi (sunucudan). "bolunen" = kl-inc-40'tan bölünen bağsız parça.
async function kalemDenet(db, ad, bekKalem, bekFis) {
  const ks = await q(db, "select id, beden, miktar::float, karsilanan::float, planlama ->> 'referansNo' ref from public.siparis_kalemleri where siparis_id = 'sp-inc-1' order by beden, id");
  const g = {}; for (const k of ks) g[k.id === "kl-inc-40" || k.id === "kl-inc-41" ? k.id : (k.beden === "40" ? "bolunen" : k.id)] = k.karsilanan;
  const f = (await q(db, `select count(distinct f.id)::int fis, count(h.id)::int satir, coalesce(-sum(h.miktar), 0)::float adet
    from public.stk_fis f left join public.stk_hareket h on h.fis_id = f.id and not coalesce(h.iptal, false) where f.tur = 'Satış' and not coalesce(f.iptal, false)`))[0];
  const sonuc = [...Object.entries(bekKalem).map(([k, e]) => [`kalem ${k} karşılanan`, g[k] == null ? null : g[k], e]), ...Object.entries(bekFis).map(([k, e]) => [`satış fişi ${k}`, f[k], e])];
  const kotu = sonuc.filter(([, x, e]) => x !== e); gecen += sonuc.length - kotu.length; kalan += kotu.length;
  yaz(`      kalem / fiş: ${JSON.stringify(ks)} · satış ${JSON.stringify(f)}`);
  yaz(`      ${kotu.length ? "✗" : "✓"} ${sonuc.length - kotu.length}/${sonuc.length}${kotu.length ? " — " + kotu.map(([n, x, e]) => `✗ ${n}: görülen ${JSON.stringify(x)} · beklenen ${JSON.stringify(e)}`).join(" ‖ ") : ""}`);
  SONUC.push([ad, "kalem başına karşılanan + fiş", kotu.length ? `✗ ${kotu.map((x) => x[0]).join("; ")}` : `✓ ${sonuc.length}/${sonuc.length}`]);
}
const emirNo = async (db) => ((await q(db, "select siparis_no from public.uretim order by siparis_no limit 1"))[0] || {}).siparis_no || "10001";

// ── 178 GEÇİŞİ (G1–G3, 1.744.247 düzeltmesi B-178): paket uygulama AÇIKKEN kurulur / geri alınır; aynı oturumda (sayfa yenilenmeden) yeniden
// teslim. İstemcinin 178 yokluğunu oturum boyunca önbellekte tutması (1.744.238) ancak yenilemeden görülür: bu yüzden ikinci teslim sekme
// yenilenmeden, modüller arası geçişle açılan karttan yapılır. Kopyada işin elle verilen malzemesi boşaltılır (reçete oranı: çift başı 0,5 m)
// — böylece her teslim kendi tüketimini yazar (2 çift = 1 m) ve hem kayıp (1 kalır) hem çift tüketim (3 olur) miktar sınırına (3) çarpmadan
// görünür. Paket dosyası ve kapı eşiği istemcinin kendi dizininden / sürümünden: "önce" koşusu (ISTEMCI_DIZIN=1.744.238) kendi 178'ini
// (eşik 1.744.238), "sonra" koşusu 1.744.247'nin 178'ini (eşik 1.744.247) kurar.
const ISTEMCI_SURUM = (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const P178 = (ad) => path.join(ISTEMCI, `stok-v2/guvenlik/178-rezervasyon-tuketim-${ad}.sql`);
const kur178 = (db) => { psql(db, ["-qc", `update public.stk_ayar set min_istemci_surum = '${ISTEMCI_SURUM}' where id = 'tekil'`]);
  psql(db, ["-v", "ON_ERROR_STOP=1", "-q", "-f", P178("uygula")]); };
const geriAl178 = (db) => psql(db, ["-v", "ON_ERROR_STOP=1", "-q", "-f", P178("geri-al")]);
const elleVerileniBosalt = (db) => psql(db, ["-qc", "update public.uretim_atamalari set ek = ek - 'verilenHammaddeler'"]);
// Sayfa YENİLENMEDEN kart: başka modüle geç, Üretim'e dön, emri aç, teslim formunu doldur, Teslim Al.
async function teslimAyniOturum(s, no, adet, bekleMs = 6000) {
  await O.modulAc(s, "Sipariş"); await s.waitForTimeout(600);
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
  await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
  await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300);
  const dug = s.locator("[data-teslim-al]:visible").first(); if (!(await dug.count())) return "teslim formu yok";
  const f = dug.locator("xpath=ancestor::div[.//table][1]");
  const kutu = f.locator("tr", { hasText: "SAĞLAM" }).locator("input").first();
  await kutu.fill(String(adet)); await kutu.blur().catch(() => {}); await s.waitForTimeout(300);
  await dug.click(); await s.waitForTimeout(bekleMs); return "Teslim Al tıklandı (sayfa yenilenmedi)";
}
// Oturumun JS durumu gerçekten sürüyor mu: açılışta konan işaret yenilemede kaybolur.
const oturumIsaretle = (s) => s.evaluate(() => { window.__oturumIsareti = "ayni-oturum"; });
const oturumAyniMi = (s) => s.evaluate(() => window.__oturumIsareti === "ayni-oturum").catch(() => false);
// Tüketim onarım defteri: 025 REZ_ONARIM_ANAHTAR = "bekleyen:rezTuketim" (dizi; her girdi bir fişin farkı). (İlk yazımda yanlışlıkla
// bekleyen:kayitlar'da aranıyordu — G4 "0" gösterdi oysa yeniden açılış kaydı tamamladı; düzeltildi.)
const rezDefteri = (s) => s.evaluate(() => { try { const b = JSON.parse(localStorage.getItem("bekleyen:rezTuketim") || "[]");
  return Array.isArray(b) ? b.length : "?"; } catch (e) { return "?"; } }).catch(() => "?");
// BAŞKA CİHAZ: kalıcı deposu boş yeni tarayıcı. Sunucu ölçümü + o cihazın kendi yüklediği rezervasyonun tüketileni.
async function baskaCihaz(db, ad, etiket, bek) {
  const d = yeniDurum(); d.rezGet = []; const b = await ac(db, d);   // yenileme yok: file:// yeniden yüklemede yerel depo düşebiliyor (ortak-ekran notu)
  // Yeni cihaz sunucudan çektiğini yerel depoya açılış yüklemesi bitince yazar; 4 sn yetmiyordu ("bulunamadı: stokrez:data") — 30 sn'ye kadar yokla.
  let yerel = { hata: "okunmadı" };
  for (let i = 0; i < 30; i++) {
    await b.sayfa.waitForTimeout(1000);
    yerel = await b.sayfa.evaluate(async () => { try { const v = await window.storage.get("stokrez:data"); const r = JSON.parse(v.value || "[]");
      const x = r.filter((y) => y.urunId === "zc-deri"); if (!x.length) return { hata: "zc-deri satırı yok" };
      return { miktar: x.reduce((t, y) => t + (Number(y.miktar) || 0), 0), tuketilen: x.reduce((t, y) => t + (Number(y.tuketilen) || 0), 0) }; }
      catch (e) { return { hata: String(e.message).slice(0, 80) }; } });
    if (!yerel.hata) break;
  }
  if (yerel.hata && d.rezGet.length) {   // yerel depoda yoksa: cihazın sunucudan aldığı son liste (uygulamanın belleğine yüklenen)
    const x = (d.rezGet[d.rezGet.length - 1] || []).filter((y) => (y.urun_id || (y.veri && y.veri.urunId) || y.urunId) === "zc-deri");
    const sayi = (y, a) => Number(y[a] ?? (y.veri && y.veri[a])) || 0;
    if (x.length) yerel = { kaynak: `sunucudan alınan (${d.rezGet.length} GET; depo: ${yerel.hata})`, miktar: x.reduce((t, y) => t + sayi(y, "miktar"), 0), tuketilen: x.reduce((t, y) => t + sayi(y, "tuketilen"), 0) };
    else yerel.hata += ` · GET ${d.rezGet.length}, alan: ${Object.keys((d.rezGet[0] || [])[0] || {}).join(",").slice(0, 120)}`;
  }
  const m = await olc(db, ad, `${etiket} — BAŞKA CİHAZ`, bek, b.sayfa, [`başka cihazın yüklediği rezervasyon (ZC Deri): ${JSON.stringify(yerel)}`]);
  const ok = !yerel.hata && Math.abs(yerel.tuketilen - m.o.rez_tuk) < 1e-6 && Math.abs(yerel.miktar - m.o.rez) < 1e-6;
  if (ok) gecen += 1; else kalan += 1;
  yaz(`      ${ok ? "✓" : "✗"} başka cihazın gördüğü rezervasyon = sunucu: miktar ${yerel.miktar}/${m.o.rez} · tüketilen ${yerel.tuketilen}/${m.o.rez_tuk} · kalan ihtiyaç ${r2((yerel.miktar || 0) - (yerel.tuketilen || 0))}`);
  SONUC.push([ad, `${etiket} — başka cihazın rezervasyonu`, ok ? "✓ 1/1" : "✗ başka cihaz ≠ sunucu"]);
  await b.tarayici.close(); await b.k.kapat();
}
// S2 (iş verildi, 6 çift ustada) + elle verilen boş: 2 çift teslim = 1 m.
const G = {
  T1: { tamam: 2, ustada: 4, kalanUretim: 4, rez: 3, rez_tuk: 1, kalanIht: 2, deri: 19, deri_ayr: 2, deriSerbest: 17, tuketim: -1, giris: 2, mamul: 2, iscilik: 10 },
  T2: { tamam: 4, ustada: 2, kalanUretim: 2, rez: 3, rez_tuk: 2, kalanIht: 1, deri: 18, deri_ayr: 1, deriSerbest: 17, tuketim: -2, giris: 4, mamul: 4, iscilik: 20 },
  T3: { tamam: 6, ustada: 0, kalanUretim: 0, rez: 3, rez_tuk: 3, kalanIht: 0, deri: 17, deri_ayr: 0, deriSerbest: 17, tuketim: -3, giris: 6, mamul: 6, iscilik: 30 },
};
async function gecis(db, ad, { kayip = false, geriAl = false, semaBayat = false } = {}) {
  elleVerileniBosalt(db);
  if (geriAl) kur178(db);   // G3: uygulama açılırken 178 KURULU
  // G4: API şeması yenilenmez (KOPRU_SEMA_BAYAT — PostgREST önbelleği işlevi henüz görmüyor; veritabanında 178 ve koruması etkin)
  if (semaBayat) process.env.KOPRU_SEMA_BAYAT = "1";
  const d = yeniDurum(); let a; try { a = await ac(db, d); } finally { delete process.env.KOPRU_SEMA_BAYAT; }
  const no = await emirNo(db); const s = a.sayfa;
  yaz(`  istemci ${ISTEMCI_SURUM} · açılışta 178 ${geriAl ? "KURULU" : "YOK"} · teslim 2: ${await teslim(s, no, 2, 6000)} · istekler: ${d.iz.join(" | ") || "-"}`);
  await olc(db, ad, `teslim 2 (178 ${geriAl ? "kurulu" : "yok"})`, G.T1, s);
  await oturumIsaretle(s); d.iz.length = 0; d.yazmalar.length = 0;
  if (geriAl) { geriAl178(db); d.rezVar = false; } else { kur178(db); d.rezVar = true; }
  yaz(`  OTURUM AÇIKKEN 178 ${geriAl ? "GERİ ALINDI (kapı aynı kalır)" : `KURULDU (kapı ${ISTEMCI_SURUM})`}`);
  if (kayip) { d.fisKes = "kayip"; d.kayipSay = 1; }
  await iletiSifirla(s);
  yaz(`  aynı oturumda teslim 2${kayip ? " (fiş yanıtı kaybolur)" : ""}: ${await teslimAyniOturum(s, no, 2)} · aynı JS oturumu ${await oturumAyniMi(s)}`);
  await s.waitForTimeout(kayip ? 20000 : 12000);   // istemcinin yeniden deneme / onarım döngüsü
  yaz(`  istekler: ${d.iz.join(" | ") || "-"} · yazmalar: ${d.yazmalar.filter((x) => !/rpc\/(fis_bilgi|rct_surum)/.test(x)).join(", ") || "-"} · onarım kaydı ${await rezDefteri(s)} · defterler ${JSON.stringify(await defterler(s))} · ileti: ${kisa(await iletiler(s), 300)}`);
  if (semaBayat) {   // G4: yazma iner ama koruma yok sayar — onarım kaydı KALMALI; şema yenilenince (yeniden açılış) tamamlanmalı
    const kayit = await rezDefteri(s);
    const m = await olc(db, ad, "aynı oturumda ikinci teslim (178 kuruldu, API şeması BAYAT)", { tamam: 4, giris: 4, tuketim: -2, rez_tuk: 1 }, s,
      [`onarım kaydı ${kayit} (1 olmalı: tüketim henüz sunucuda değil, kayıt bekliyor)`], { "rezervasyonun tüketileni": "şema yenilenene kadar bekleyen kayıtta" });
    const ok = kayit === 1; if (ok) gecen += 1; else kalan += 1;
    yaz(`      ${ok ? "✓" : "✗"} onarım kaydı korunuyor: ${kayit}`); SONUC.push([ad, "şema bayatken onarım kaydı korunur", ok ? "✓ 1/1" : `✗ kayıt ${kayit}`]);
    const g = await s.evaluate(() => { const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
      return { ls, depo: { ...(window.__depo || {}) } }; });
    await a.tarayici.close(); await a.k.kapat(); void m;
    const d2 = yeniDurum(); d2.konsol = !!process.env.K_TANI; const b = await ac(db, d2, g); await b.sayfa.waitForTimeout(20000);
    yaz(`  aynı cihaz yeniden açıldı (API şeması yenilendi) · 20 sn: yazmalar ${d2.yazmalar.filter((x) => !/rpc\/(fis_bilgi|rct_surum)/.test(x)).join(", ") || "yok"} · onarım kaydı ${await rezDefteri(b.sayfa)}`);
    await olc(db, ad, "yeniden açılış sonrası (şema yenilendi)", G.T2, b.sayfa, [`iz: ${JSON.stringify(await q(db, "select fis_id, yon, artis::float from public.rez_tuketim_iz order by id"))}`]);
    await b.tarayici.close(); await b.k.kapat();
    await baskaCihaz(db, ad, "şema yenilendikten sonra", G.T2);
    return;
  }
  await olc(db, ad, `aynı oturumda ikinci teslim (178 ${geriAl ? "geri alındı" : "kuruldu"})`, G.T2, s, [`rezervasyon satırı: ${JSON.stringify(await q(db, "select miktar::float, tuketilen::float from public.stok_rezervasyonlari"))}`,
    `iz: ${JSON.stringify(await q(db, "select fis_id, yon, artis::float from public.rez_tuketim_iz order by id").catch(() => "tablo yok"))}`]);
  await baskaCihaz(db, ad, "ikinci teslimden sonra", G.T2);
  if (geriAl) {   // G3 devamı: aynı oturumda 178 YENİDEN kurulur, kalan 2 çift teslim
    kur178(db); d.rezVar = true; d.fisKes = null; d.iz.length = 0; await iletiSifirla(s);
    yaz(`  OTURUM AÇIKKEN 178 YENİDEN KURULDU · kalan 2 teslim: ${await teslimAyniOturum(s, no, 2)} · aynı JS oturumu ${await oturumAyniMi(s)}`);
    await s.waitForTimeout(12000);
    yaz(`  istekler: ${d.iz.join(" | ") || "-"} · onarım kaydı ${await rezDefteri(s)} · ileti: ${kisa(await iletiler(s), 300)}`);
    await olc(db, ad, "178 yeniden kuruldu, kalan 2 teslim (emir tamam)", G.T3, s);
    await baskaCihaz(db, ad, "yeniden kurulumdan sonra", G.T3);
  }
  await a.tarayici.close(); await a.k.kapat();
}

// ── 178 GEÇİŞİNDE GERİ AL (G5–G8, yayın öncesi madde 1–2; 6 Aralık) — kullanıcı: "178 kurulurken / geri alınırken iptal + yanıt kaybı" ve
// "iç yardımcı işlevden gelen 42883'ün yanlışlıkla 'paket yok' sayılıp eski yola düşmesi". G1–G4 yalnız TESLİMİ sınıyordu (182 "iptal
// yolunda kurulum + yanıt kaybı (sınanmadı)"). Her senaryo S2'den (6 çift ustada, elle verilen boşaltılmış: 2 çift = 1 m):
//   G5 açılışta 178 YOK, API şeması BAYAT (KOPRU_SEMA_BAYAT: köprü, bir kez "yok" gördüğü işlevi oturum boyunca yok sayar — PostgREST'in
//      yenilenmediği pencere) → iki teslim (2 + 2, izsiz, tük 2) → ilk teslim 178 kurulmadan geri alınır (`fis_iptal_rez` 404 → köprü "yok"u
//      önbelleğe alır; eski yol doğru: tük 1) → oturum açıkken 178 kurulur → ikinci teslim Geri Al: `fis_iptal_rez` hâlâ 404 PGRST202,
//      veritabanında koruma ETKİN. Eski yol (fis_iptal_toplu + REST iade) iadeyi sessizce kaybeder (fiş iptal, tük 1 kalır). Doğru: geri alma
//      YAPILMAZ ("birkaç saniye sonra yeniden deneyin"), sonra şema yenilenince (yeniden açılış) Geri Al tam.
//   G6 açılışta 178 YOK → iki teslim (2 + 2, izsiz, tük 2) → 178 kurulur (şema güncel) → Geri Al, `fis_iptal_rez` yanıtı kaybolur (sunucu
//      işledi) → istemci yineler → iade BİR kez (tük 1; iki kez olsaydı 0).
//   G7 açılışta 178 KURULU → teslim 2 (izli) → oturum açıkken 178 GERİ ALINIR → Geri Al: `fis_iptal_rez(p => jsonb)` 42883 (gerçek PG; köprü
//      PostgREST gibi 404) → eski yol, koruma yok → iade REST'le → tük 0. G7b aynısı, `fis_iptal_toplu` yanıtı kaybolur.
//   G8 açılışta 178 YOK → teslim 2 (izsiz) → 178 kurulur → İÇ yardımcı `rez_satirlari(text[])` düşürülür (gerçek PG 42883 "function
//      public.rez_satirlari(text[]) does not exist" — üst işlev VAR) → Geri Al. Eski istemci bunu "paket yok" sayıp eski yola düşer (iade
//      koruma yüzünden kaybolur). Doğru: "Geri alınamadı — hiçbir değişiklik yapılmadı", sunucu T1'de kalır.
G.T0 = { tamam: 0, ustada: 6, kalanUretim: 6, rez: 3, rez_tuk: 0, kalanIht: 3, deri: 20, deri_ayr: 3, deriSerbest: 17, tuketim: 0, giris: 0, mamul: 0, iscilik: 0 };
// Sayfa YENİLENMEDEN kartı aç ve tamamlanmış atamanın "Geri Al"ına bas (ekran-geri-al-ileti.js ile aynı seçiciler).
async function geriAlAyniOturum(s, no, bekleMs = 7000) {
  const GERI = 'span:has-text("Teslim Alındı") >> button:has-text("Geri Al")', TAM = 'div:has-text("Atamalar:") >> button:has-text("Geri Al")';
  const kartAc = async () => { await O.modulAc(s, "Sipariş"); await s.waitForTimeout(600); await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
    await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
    await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); };
  await kartAc();
  for (let tur = 0; tur < 3; tur++) {
    for (const sec of [GERI, TAM]) if (await s.locator(sec + ":visible").count()) { await s.locator(sec + ":visible").first().click(); await s.waitForTimeout(bekleMs); return "Geri Al tıklandı"; }
    const detay = s.getByText("detay / geri al");
    if ((await detay.count()) && (await detay.last().isVisible())) { await detay.last().click(); await s.waitForTimeout(900); continue; }
    await kartAc();
  }
  return "Geri Al düğmesi bulunamadı";
}
const fisDurumu = async (db) => (await q(db, "select count(*) filter (where not iptal)::int || ' geçerli / ' || count(*) filter (where iptal)::int || ' iptal' x from public.stk_fis where tur = 'Üretim'"))[0].x;
const izDurumu = async (db) => q(db, "select fis_id, yon, artis::float, geri_alindi from public.rez_tuketim_iz order by id").then((r) => JSON.stringify(r)).catch(() => "tablo yok");
async function iptalGecis(db, ad, { kurulu = false, semaBayat = false, ikiTeslim = false, kayip = false, toplaKayip = false, icHata = false } = {}) {
  elleVerileniBosalt(db);
  if (kurulu) kur178(db);
  if (semaBayat) process.env.KOPRU_SEMA_BAYAT = "1";
  const d = yeniDurum(); d.iptalIzle = true; let a; try { a = await ac(db, d); } finally { delete process.env.KOPRU_SEMA_BAYAT; }
  const no = await emirNo(db); const s = a.sayfa;
  yaz(`  istemci ${ISTEMCI_SURUM} · açılışta 178 ${kurulu ? "KURULU" : "YOK"}${semaBayat ? " · API şeması BAYAT" : ""} · teslim 2: ${await teslim(s, no, 2, 6000)}`);
  if (ikiTeslim || semaBayat) yaz(`  ikinci teslim 2 (aynı oturum): ${await teslimAyniOturum(s, no, 2)}`);
  const T = ikiTeslim || semaBayat ? G.T2 : G.T1;
  await olc(db, ad, `teslim${ikiTeslim || semaBayat ? " 2 + 2" : " 2"} (178 ${kurulu ? "kurulu" : "yok"})`, T, s, [`iz: ${await izDurumu(db)}`]);
  if (semaBayat) {   // ilk teslim 178 YOKKEN geri alınır: köprü `fis_iptal_rez` yokluğunu önbelleğe alır (bayat şema penceresinin ön koşulu)
    await iletiSifirla(s);
    yaz(`  178 yokken ilk Geri Al: ${await geriAlAyniOturum(s, no)} · istekler: ${d.iz.join(" | ") || "-"} · ileti: ${kisa(await iletiler(s), 200)}`);
    await olc(db, ad, "178 yokken bir teslim geri alındı (eski yol doğru)", G.T1, s, [`fişler: ${await fisDurumu(db)}`]);
  }
  await oturumIsaretle(s); d.iz.length = 0; d.yazmalar.length = 0;
  if (kurulu) { geriAl178(db); d.rezVar = false; yaz("  OTURUM AÇIKKEN 178 GERİ ALINDI"); }
  else { kur178(db); d.rezVar = true; yaz(`  OTURUM AÇIKKEN 178 KURULDU (kapı ${ISTEMCI_SURUM})${semaBayat ? " — API şeması yenilenmedi" : ""}`); }
  if (icHata) { psql(db, ["-v", "ON_ERROR_STOP=1", "-qc", "drop function public.rez_satirlari(text[])"]); yaz("  İÇ YARDIMCI DÜŞÜRÜLDÜ: rez_satirlari(text[]) (üst işlev fis_iptal_rez kurulu)"); }
  if (kayip || toplaKayip) d.iptalKayip = 1;
  await iletiSifirla(s);
  yaz(`  aynı oturumda Geri Al${kayip || toplaKayip ? " (iptal yanıtı kaybolur, sunucu işler)" : ""}: ${await geriAlAyniOturum(s, no)} · aynı JS oturumu ${await oturumAyniMi(s)}`);
  await s.waitForTimeout(kayip || toplaKayip ? 12000 : 6000);
  const ileti = await iletiler(s);
  yaz(`  istekler: ${d.iz.join(" | ") || "-"} · yazmalar: ${d.yazmalar.filter((x) => !/rpc\/(fis_bilgi|rct_surum)/.test(x)).join(", ") || "-"} · defterler ${JSON.stringify(await defterler(s))}`);
  yaz(`  ileti: ${kisa(ileti, 400)}`);
  if (process.env.ZINCIR_HATA_AYIKLA) yaz(`  [hata ayıklama] köprü: ${JSON.stringify((a.k.gunluk || []).filter((x) => /stk_ayar|fis_iptal|stok_rezervasyon/.test(x.yol || "")).slice(-12))}`);
  const rezSatiri = JSON.stringify(await q(db, "select miktar::float, tuketilen::float from public.stok_rezervasyonlari"));
  if (semaBayat || icHata) {
    // Doğru sonuç: geri alma YAPILMADI (sunucu teslim hâlinde), kullanıcıya açık ret; iade kaybı yok.
    await olc(db, ad, `Geri Al (${icHata ? "iç 42883" : "178 kuruldu, API şeması bayat"}) → yapılmamalı`, G.T1, s, [`fişler: ${await fisDurumu(db)}`, `rezervasyon satırı: ${rezSatiri}`, `iz: ${await izDurumu(db)}`]);
    const beklenen = icHata ? /Geri alınamadı/ : /yeniden deneyin/;
    const ok = beklenen.test(ileti) && (await fisDurumu(db)) === (semaBayat ? "1 geçerli / 1 iptal" : "1 geçerli / 0 iptal"); if (ok) gecen += 1; else kalan += 1;
    yaz(`      ${ok ? "✓" : "✗"} açık ret iletisi (${beklenen}) ve fiş geçerli: ${await fisDurumu(db)}`);
    SONUC.push([ad, "Geri Al yapılmadı + açık ret", ok ? "✓ 1/1" : "✗ sessiz geri alma / ileti yok"]);
    if (semaBayat) {   // şema yenilendi (yeniden açılış, köprü önbelleksiz) → kullanıcı Geri Al'ı yeniden dener → tam
      const g = await s.evaluate(() => { const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
        return { ls, depo: { ...(window.__depo || {}) } }; });
      await a.tarayici.close(); await a.k.kapat();
      const d2 = yeniDurum(); d2.iptalIzle = true; const b = await ac(db, d2, g); await b.sayfa.waitForTimeout(4000); await iletiSifirla(b.sayfa);
      yaz(`  şema yenilendi (yeniden açılış) · Geri Al yeniden: ${await geriAlAyniOturum(b.sayfa, no)} · istekler: ${d2.iz.join(" | ") || "-"} · ileti: ${kisa(await iletiler(b.sayfa), 300)}`);
      await olc(db, ad, "şema yenilendikten sonra Geri Al", G.T0, b.sayfa, [`fişler: ${await fisDurumu(db)}`, `iz: ${await izDurumu(db)}`]);
      await b.tarayici.close(); await b.k.kapat();
      await baskaCihaz(db, ad, "Geri Al tamamlandıktan sonra", G.T0);
      return;
    }
    await a.tarayici.close(); await a.k.kapat();
    await baskaCihaz(db, ad, "reddedilen Geri Al'dan sonra", G.T1);
    return;
  }
  const H = ikiTeslim ? G.T1 : G.T0;   // iki teslimden biri geri alındı → 2 çift / 1 m kalır
  await olc(db, ad, `Geri Al (178 ${kurulu ? "geri alındı" : "kuruldu"}${kayip || toplaKayip ? ", yanıt kaybı" : ""})`, H, s, [`fişler: ${await fisDurumu(db)}`, `rezervasyon satırı: ${rezSatiri}`, `iz: ${await izDurumu(db)}`]);
  await a.tarayici.close(); await a.k.kapat();
  await baskaCihaz(db, ad, "Geri Al'dan sonra", H);
}

// ── KAPIYA TAKILAN BEKLEYEN KAYIT (K1–K4) — eski cihaz (1.744.221, ESKI_DIZIN) teslim yapar; rezervasyon REST yazması yoldayken sunucu
// kapısı 1.744.247'ye yükseltilir. K1/K2: yazma kapıya çarpar (AT001 → kalıcı ret, inceleme). K3/K4: yazma ağda düşer (bekleyen defter),
// kapı yükselir, cihaz kapanır. Sonra AYNI cihaz güncellenir: 1.744.247 kapanan tarayıcının kalıcı depolarıyla (localStorage + yerel depo)
// açılır. K2/K4'te güncellemeden ÖNCE 178 kurulur. Ölçülen: rezervasyon tüketimi kayboldu mu, çift yazıldı mı, kayıt nerede kaldı.
const ESKI_HTML = process.env.ESKI_DIZIN ? path.join(process.env.ESKI_DIZIN, "test/test.html") : null;
async function kapiBekleyen(db, ad, { kes = false, kur178sonra = false } = {}) {
  if (!ESKI_HTML) { yaz("  ESKI_DIZIN verilmedi — ölçülemedi"); SONUC.push([ad, "-", "ölçülemedi: ESKI_DIZIN yok"]); return; }
  elleVerileniBosalt(db);
  const kapiYukselt = () => psql(db, ["-qc", "update public.stk_ayar set min_istemci_surum = '1.744.247' where id = 'tekil'"]);
  process.env.TEST_HTML_ZORLA = ESKI_HTML;
  const d = yeniDurum(); let a;
  try { a = await ac(db, d); } finally { delete process.env.TEST_HTML_ZORLA; }
  const surumEski = await a.sayfa.evaluate(() => (document.title.match(/[\d.]+$/) || [""])[0]).catch(() => "?");
  d.rezKanca = async () => { kapiYukselt(); return kes ? "kes" : "gec"; };
  const no = await emirNo(db);
  yaz(`  ESKİ cihaz ${surumEski} · teslim 2 (rezervasyon yazması yoldayken kapı 1.744.247${kes ? ", yazma ağda düşer" : ""}): ${await teslim(a.sayfa, no, 2, kes ? 3000 : 7000)}`);
  yaz(`  istekler: ${d.iz.join(" | ") || "-"} · yazmalar: ${d.yazmalar.filter((x) => !/rpc\/(fis_bilgi|rct_surum)/.test(x)).join(", ")} · defterler ${JSON.stringify(await defterler(a.sayfa))} · ileti: ${kisa(await iletiler(a.sayfa), 260)}`);
  const g = await a.sayfa.evaluate(() => { const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
    return { ls, depo: { ...(window.__depo || {}) } }; });
  await a.tarayici.close(); await a.k.kapat();
  const { rez_tuk: tukOnce } = (await q(db, OLCUM_SQL))[0];
  await olc(db, ad, "eski cihaz kapandı (kapı 1.744.247)", { tamam: 2, giris: 2, tuketim: -1, deri: 19, iscilik: 10 }, null, [`rezervasyon tüketileni şu an ${tukOnce} (doğrusu 1)`],
    { "rezervasyonun tüketileni": "yazma kapıda / yolda", "ayrılmış ≤": "" });
  if (kur178sonra) { kur178(db); yaz("  güncellemeden ÖNCE 178 kuruldu"); }
  const d2 = yeniDurum(); const b = await ac(db, d2, g);
  // Bekleyen yazma defteri dakikada bir yeniden denenir (100-app `yenidenGonderRef`, 60 sn) — 25 sn yetmiyordu (ilk koşu: "yazmalar yok");
  // 75 sn beklenir (en az bir deneme).
  await b.sayfa.waitForTimeout(75000);
  yaz(`  AYNI cihaz 1.744.247'ye güncellendi (kalıcı depolar taşındı) · 75 sn: istekler ${d2.iz.join(" | ") || "-"} · yazmalar ${d2.yazmalar.filter((x) => !/rpc\/(fis_bilgi|rct_surum)/.test(x)).join(", ") || "yok"} · defterler ${JSON.stringify(await defterler(b.sayfa))} · ileti: ${kisa(await iletiler(b.sayfa), 300)}`);
  if (process.env.K_TANI) yaz(`  TANI: ${JSON.stringify(await b.sayfa.evaluate(() => ({ yazma: (localStorage.getItem("bekleyen:yazma") || "").slice(0, 700),
    kayitlar: (localStorage.getItem("bekleyen:kayitlar") || "").slice(0, 900), oturum: Object.keys(localStorage).filter((k) => /oturum/.test(k)),
    konsol: (window.__konsol || []).filter((x) => !/Download the React DevTools/.test(x)).slice(-40) })))}`);
  const satir = await q(db, "select miktar::float, tuketilen::float, surum from public.stok_rezervasyonlari");
  if (!kur178sonra) {
    // 178 yokken: eski sürümün AT001'i güncellemeden sonra kendiliğinden denenir (030 `eskiSurumKapisiReddiMi`) → tüketim yerinde, tek kez.
    await olc(db, ad, "güncelleme sonrası", G.T1, b.sayfa, [`rezervasyon satırı: ${JSON.stringify(satir)}`]);
  } else {
    // 178 kurulu: REST tüketimi koruma yok sayar — sunucuya işlenemez (fişsiz tüketim yolu yok). Beklenen: tüketim ÇİFT YAZILMAZ (0 kalır),
    // satır İNCELEME'de (REZ178, yerel hâl saklı), defter temiz değil sessiz de değil.
    const df = await defterler(b.sayfa);
    await olc(db, ad, "güncelleme sonrası (178 kurulu)", { tamam: 2, giris: 2, tuketim: -1, deri: 19, rez: 3, rez_tuk: 0, mamul: 2, iscilik: 10 }, b.sayfa,
      [`rezervasyon satırı: ${JSON.stringify(satir)}`, `inceleme: ${JSON.stringify(df.inceleme)}`], { "rezervasyonun tüketileni": "178 REST tüketimini yok sayar — insan incelemesi" });
    const ok = (df.inceleme || []).some((x) => /^stok_rezervasyonlari\/.+ REZ178 \(yerel hâl saklı\)$/.test(x));
    if (ok) gecen += 1; else kalan += 1;
    yaz(`      ${ok ? "✓" : "✗"} 178'in yok saydığı tüketim inceleme şeridinde (REZ178, yerel hâl saklı): ${JSON.stringify(df.inceleme)}`);
    SONUC.push([ad, "yok sayılan tüketim incelemede", ok ? "✓ 1/1" : "✗ incelemede yok"]);
  }
  await b.tarayici.close(); await b.k.kapat();
}

// ── I3: teslim Geri Al → (isteğe bağlı) aynı satırdaki ikinci Geri Al ──
const atamalarSql = "select id, miktar::float m, verildi_mi v, tamamlandi_mi t, coalesce(ek ->> 'kismiKalanKaynak', '-') kaynak from public.uretim_atamalari order by id";
const adimSql = "select jsonb_path_query_array(proses_ilerleme, '$[*].verildiMi') verildi, jsonb_path_query_array(proses_ilerleme, '$[*].tamamlandiMi') tamam, jsonb_path_query_array(proses_ilerleme, '$[*].atamalar.size()') jsonatama from public.uretim";
const arsivSql = "select to_char(zaman at time zone 'UTC', 'HH24:MI:SS.MS') z, tablo, islem, satir_id, veri ->> 'verildi_mi' v, veri ->> 'tamamlandi_mi' t from public.silinen_arsiv where tablo in ('uretim_atamalari', 'uretim') and islem = 'DELETE' order by id";
// CİHAZ ÖYKÜNMESİ (195): Chromium CDP ile mobil ölçü (mobile: true, ölçek 2) + dokunmatik; dokunuş touchStart/touchEnd (tarayıcı tıklamaya çevirir).
// Gerçek cihaz değildir: yerleşim ve dokunma olayı öykünülür; parmak hassasiyeti, ekran yenileme hızı ölçülmez.
const CIHAZ = { tablet: { width: 800, height: 1280 }, telefon: { width: 390, height: 844 } };
async function cihazOykunle(s, ad) {
  const c = await s.context().newCDPSession(s); const o = CIHAZ[ad];
  await c.send("Emulation.setDeviceMetricsOverride", { width: o.width, height: o.height, deviceScaleFactor: 2, mobile: true });
  await c.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  s.__cdp = c; await s.waitForTimeout(800);
}
async function bas(s, x, y) {
  if (s.__cdp) { await s.__cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); await s.__cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); }
  else await s.mouse.click(x, y);
}
async function i3(db, ad, ikinciTik, sec = {}) {
  if (process.env.PAKET196) p196(db);   // geri dönüş istemcisi (283 kodu) 196 kuruluyken / olağan geri almadan sonra
  const d = yeniDurum(); const a = await ac(db, d); const s = a.sayfa; const no = await emirNo(db);
  if (sec.cihaz) { await cihazOykunle(s, sec.cihaz); yaz(`  cihaz öykünmesi: ${sec.cihaz} ${JSON.stringify(CIHAZ[sec.cihaz])}, dokunmatik`); }
  const istek = []; const pencere = [];
  s.on("request", (r) => { if (!/\/rest\/v1\//.test(r.url()) || r.method() === "GET" || r.method() === "HEAD") return;
    const yol = decodeURIComponent(r.url().replace(/^.*\/rest\/v1\//, "")); if (/^(gunluk|degisiklik|site_kayit)/.test(yol)) return;
    istek.push(`${new Date().toISOString().slice(11, 23)} ${r.method()} ${kisa(yol, 140)} gövde=${kisa(r.postData() || "", 700)}`); });
  s.on("dialog", (x) => pencere.push(`${x.type()}: ${kisa(x.message(), 200)}`));
  const tablo = async (et) => yaz(`    [${et}] atamalar ${JSON.stringify(await q(db, atamalarSql))} · adım ${JSON.stringify(await q(db, adimSql))} · arşiv ${JSON.stringify(await q(db, arsivSql))} · ÜRT fiş ${await fisDurumu(db)}`);
  await tablo("başlangıç (S4)");
  await uretimKartiAc(s, no);
  const TESLIM_GERI = 'span:has-text("Teslim Alındı") >> button:has-text("Geri Al")';
  const VER_GERI = 'button[title^="Yanlış personele/miktarla verildiyse"]';
  const TAM_GERI = 'div:has-text("Atamalar:") >> button:has-text("Geri Al")';
  for (let tur = 1; tur <= 2; tur++) {
    // Teslim Geri Al iki görünümde: etkin adım ("Teslim Alındı" yanında) ya da tamamlanmış emir ("Atamalar:" listesi, "detay / geri al" ile açılır).
    let dg = null, gorunum = "";
    for (let d2 = 0; d2 < 3 && !dg; d2++) {
      for (const [ad2, sec] of [["Teslim Alındı satırı", TESLIM_GERI], ["Atamalar listesi", TAM_GERI]]) {
        if (await s.locator(sec + ":visible").count()) { dg = s.locator(sec + ":visible"); gorunum = ad2; break; } }
      if (!dg) { const det = s.getByText("detay / geri al"); if ((await det.count()) && (await det.last().isVisible())) { await det.last().click(); await s.waitForTimeout(900); } else { await uretimKartiAc(s, no); } }
    }
    if (!dg) { yaz(`  tur ${tur}: teslim Geri Al düğmesi yok`); break; }
    const n = await dg.count(); const hedef = dg.last(); await hedef.scrollIntoViewIfNeeded().catch(() => {}); await s.waitForTimeout(300); const kutu1 = await hedef.boundingBox();
    istek.length = 0; pencere.length = 0; await iletiSifirla(s);
    const t0 = Date.now();
    if (typeof ikinciTik === "number") {
      // I3C: aynı noktaya iki dokunuş (çift dokunma / geciken ekran). İkinci dokunuş, ilk dokunuştan ikinciTik ms sonra AYNI koordinata gider;
      // o anda orada hangi öğenin durduğu ve hangi isteklerin çıktığı kaydedilir. Düğme seçilmez — kullanıcının parmağı gibi konuma basılır.
      const cx = kutu1.x + kutu1.width / 2, cy = kutu1.y + kutu1.height / 2;
      const noktada = () => s.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y); const b = e && e.closest("button");
        return b ? `BUTTON "${b.innerText.trim().slice(0, 20)}" title="${(b.getAttribute("title") || "").slice(0, 50)}"` : (e ? `${e.tagName} "${(e.innerText || "").trim().slice(0, 20)}"` : "-"); }, { x: cx, y: cy });
      const once = await noktada(); await bas(s, cx, cy);
      await s.waitForTimeout(ikinciTik); const ara = await noktada(); const t2 = Date.now(); await bas(s, cx, cy);
      await s.waitForTimeout(7000);
      yaz(`  tur ${tur} · ÇİFT DOKUNUŞ aynı noktaya, ara ${ikinciTik} ms (gerçek ${t2 - t0} ms) · 1. dokunuşta noktada: ${once} · 2. dokunuşta noktada: ${ara} · 7 s sonra noktada: ${await noktada()}`);
    } else { await hedef.click(); await s.waitForTimeout(7000); }
    yaz(`  tur ${tur} · 1. tık TESLİM Geri Al [${gorunum}] (görünen ${n} düğmeden sonuncusu; konum ${JSON.stringify(kutu1 && { x: Math.round(kutu1.x), y: Math.round(kutu1.y) })})`);
    yaz(`    onay penceresi: ${pencere.join(" | ") || "YOK"} · ileti: ${kisa(await iletiler(s), 260)}`);
    for (const x of istek) yaz(`    istek: ${x}`);
    yaz(`    düğme metinleri: ${JSON.stringify(await s.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /geri al|iptal et/i.test(b.innerText) && b.offsetParent).map((b) => `${b.innerText.trim()}${b.disabled ? ' (kapalı)' : ''}`)))} · onay paneli: ${await s.locator('[data-is-verme-iptal-onay]').count()}`);
    await tablo(`tur ${tur} teslim geri alındı`);
    if (ikinciTik !== true) continue;
    // Aynı konumda ne var? (kullanıcı aynı yere ikinci kez dokunursa ne olur)
    const ust = kutu1 ? await s.evaluate(({ x, y }) => { const e = document.elementFromPoint(x + 5, y + 5); return e ? `${e.tagName} "${(e.innerText || "").trim().slice(0, 30)}" title="${(e.getAttribute("title") || "").slice(0, 60)}"` : "-"; }, kutu1) : "-";
    const vg = s.locator(VER_GERI + ":visible"); const vn = await vg.count();
    const kutu2 = vn ? await vg.last().boundingBox() : null;
    yaz(`    1. tıkın konumunda şimdi duran öğe: ${ust} · "işi geri al" düğmesi ${vn} adet, sonuncusunun konumu ${JSON.stringify(kutu2 && { x: Math.round(kutu2.x), y: Math.round(kutu2.y) })}`);
    if (!vn) continue;
    istek.length = 0; pencere.length = 0; await iletiSifirla(s);
    await vg.last().click(); await s.waitForTimeout(6000);
    yaz(`  tur ${tur} · 2. tık aynı satırdaki Geri Al (işi geri al) · +${((Date.now() - t0) / 1000).toFixed(1)} s`);
    yaz(`    onay penceresi: ${pencere.join(" | ") || "YOK"} · ileti: ${kisa(await iletiler(s), 260)}`);
    for (const x of istek) yaz(`    istek: ${x}`);
    await tablo(`tur ${tur} işi geri alındı`);
  }
  const gun = await q(db, "select to_char(zaman, 'HH24:MI:SS.MS') z, kapsam, left(eylem, 100) m, ayrinti ->> 'atamaId' atama from public.gunluk where kapsam <> 'oturum' order by zaman desc limit 10").catch(() => []);
  yaz(`  son günlük satırları (oturum hariç, yeniden eskiye): ${JSON.stringify(gun)}`);
  // Canlı arşivle karşılaştırma için silinen satırın TAM kopyası (sunucunun DELETE anında arşive yazdığı veri).
  const ars = await q(db, "select to_char(zaman, 'HH24:MI:SS.MS') z, satir_id, veri ->> 'miktar' miktar, veri ->> 'verildi_mi' v, veri ->> 'tamamlandi_mi' t, veri ->> 'tamamlanma_tarihi' tt, veri -> 'sonuc' sonuc, veri -> 'ek' ek from public.silinen_arsiv where tablo = 'uretim_atamalari' order by zaman").catch((e) => [String(e)]);
  for (const x of ars) yaz(`  arşiv tam: ${kisa(JSON.stringify(x), 900)}`);
  const son = await q(db, "select count(*)::int n, coalesce(sum(miktar) filter (where verildi_mi and not tamamlandi_mi), 0)::float ustada from public.uretim_atamalari");
  const sonuc = son[0];
  if (typeof ikinciTik === "number") SONUC.push([ad, `aynı noktaya çift dokunuş, ara ${ikinciTik} ms${sec.cihaz ? ` · ${sec.cihaz} dokunmatik` : ""}`, `atama ${sonuc.n} · ustada ${sonuc.ustada} (yanlışlıkla silinmezse 2 · 6)`]);
  else if (ikinciTik) SONUC.push([ad, "teslim Geri Al + aynı satırda ikinci Geri Al", `atama ${sonuc.n} · ustada ${sonuc.ustada} (canlı I3: atama 0 · ustada 0)`]);
  else SONUC.push([ad, "yalnız teslim Geri Al ×2", `atama ${sonuc.n} · ustada ${sonuc.ustada} (beklenen ustada 6)`]);
  await a.tarayici.close(); await a.k.kapat();
}

// I3Y (195): KISMİ atamanın teslimini geri al → iş vermeyi iptal et (onaylı yol varsa onaylı), iptal yazmasına müdahale ile. Önce (283) ve
// sonra (292) aynı senaryo: 283'te düğme "Geri Al" (title "Yanlış personele/miktarla verildiyse"), 292'de [data-is-verme-iptal] + onay.
//   sec.mud: [{ re, tip: kes|ret|kayip, say }]  sec.offline: iptal öncesi bağlantı kesilir  sec.vazgec: onayda Vazgeç  sec.hemenEvet: onay açılır açılmaz Evet
const KISMI = "atama-mxdp0rdz-n60z";
const B_ATAMA = "atama-mxdp06px-b1r2";   // teslimli 4 (S3 / S4)
async function i3y(db, ad, sec = {}) {
  const d = yeniDurum(); const a = await ac(db, d); const s = a.sayfa; const no = await emirNo(db);
  const istek = [];
  s.on("request", (r) => { if (!/\/rest\/v1\//.test(r.url()) || r.method() === "GET" || r.method() === "HEAD") return;
    const yol = decodeURIComponent(r.url().replace(/^.*\/rest\/v1\//, "")); if (/^(gunluk|degisiklik|site_kayit)/.test(yol)) return;
    istek.push(`${new Date().toISOString().slice(11, 23)} ${r.method()} ${kisa(yol, 90)} ${/alt_yaz/.test(yol) ? kisa(r.postData() || "", 160) : ""}`); });
  const durum = async () => `atamalar ${JSON.stringify(await q(db, atamalarSql))} · adım ${JSON.stringify(await q(db, adimSql))} · arşiv ${(await q(db, arsivSql)).length}`;
  const gunluk = async () => JSON.stringify(await q(db, "select left(eylem, 120) e, ayrinti ->> 'atamaId' atama, ayrinti ->> 'uretimId' emir, ayrinti ->> 'sonuc' sonuc from public.gunluk where kapsam = 'uretim' and eylem ilike '%iş verme%' order by zaman"));
  await uretimKartiAc(s, no);
  // 1) kısmi atamanın teslimini geri al (283: Atamalar listesinin son Geri Al'ı; 292: data-teslim-geri-al)
  const yeniT = s.locator(`[data-teslim-geri-al="${KISMI}"]:visible`);
  if (!(await yeniT.count()) && !(await s.locator('div:has-text("Atamalar:") >> button:has-text("Geri Al"):visible').count())) { const det = s.getByText("detay / geri al"); if (await det.count()) { await det.last().click(); await s.waitForTimeout(900); } }
  if (await yeniT.count()) await yeniT.first().click(); else await s.locator('div:has-text("Atamalar:") >> button:has-text("Geri Al"):visible').last().click();
  await s.waitForTimeout(7000);
  yaz(`  teslim geri alındı: ${await durum()} · ileti: ${kisa(await iletiler(s), 160)}`);
  // 2) müdahale + iş verme iptali
  istek.length = 0; await iletiSifirla(s); d.iz.length = 0;
  if (sec.mud) d.mud = sec.mud.map((m) => ({ ...m }));
  d.kopusFn = () => s.context().setOffline(true);
  const kilitVar = () => s.evaluate(() => document.body.innerText.includes("İnternet bağlantısı yok"));
  if (sec.offline) { d.cevrimdisi = true; await s.context().setOffline(true); await s.waitForTimeout(sec.offlineBekle || 1500); yaz(`  bağlantı kesildi (${sec.offlineBekle || 1500} ms bekledi) · ekranda kilit: ${await kilitVar()}`); }
  let yol = "yok", onay = "-";
  const yeniD = s.locator(`[data-is-verme-iptal="${KISMI}"]:visible`);
  if (await yeniD.count()) {
    yol = "yeni"; await yeniD.first().click({ timeout: 4000 }).catch((e) => { yol = `yeni (tıklanamadı: ${kisa(e.message, 80)})`; });
    await s.waitForTimeout(150);
    const evet = s.locator(`[data-is-verme-iptal-evet="${KISMI}"]`);
    const panel = s.locator(`[data-is-verme-iptal-onay="${KISMI}"]`);
    onay = (await panel.count()) ? `panel: "${(await panel.innerText()).replace(/\s+/g, " ").slice(0, 600)}" · Evet açılışta ${(await evet.isDisabled()) ? "KAPALI" : "açık"}` : "panel AÇILMADI";
    if (sec.hemenEvet && (await evet.count())) { await evet.click({ force: true, timeout: 1000 }).catch(() => {}); await s.waitForTimeout(300); onay += ` · hemen Evet → panel ${(await panel.count()) ? "açık kaldı" : "kapandı"}`; }
    if (sec.vazgec) { await s.locator(`[data-is-verme-iptal-vazgec="${KISMI}"]`).click(); onay += " · Vazgeç"; }
    else if (await evet.count()) { await s.waitForTimeout(900); await evet.click({ timeout: 4000 }).catch((e) => { onay += ` · Evet tıklanamadı (${kisa(e.message, 80)})`; }); }
  } else {
    const eski = s.locator('button[title^="Yanlış personele/miktarla verildiyse"]:visible');
    if (await eski.count()) { yol = "eski (onaysız)"; await eski.last().click({ timeout: 4000 }).catch((e) => { yol += ` tıklanamadı ${kisa(e.message, 80)}`; }); }
  }
  await s.waitForTimeout(8000);
  yaz(`  iş verme iptali [${yol}] ${onay}`);
  yaz(`    ileti: ${kisa(await iletiler(s), 500)}`);
  for (const x of istek) yaz(`    istek: ${x}`);
  for (const x of d.iz) yaz(`    müdahale: ${x}`);
  yaz(`    hemen sonra sunucu: ${await durum()}${d.cevrimdisi ? ` · ekranda kilit: ${await kilitVar()}` : ""}`);
  yaz(`    defter: ${kisa(JSON.stringify(await defterler(s)), 300)}`);
  yaz(`    günlük: ${await gunluk()}`);
  if (sec.mud || sec.offline) {
    if (d.cevrimdisi) { d.cevrimdisi = false; await s.context().setOffline(false); }
    d.mud = null; istek.length = 0; await iletiSifirla(s);
    await s.waitForTimeout(sec.sonraBekle || 75000);
    yaz(`  ${Math.round((sec.sonraBekle || 75000) / 1000)} sn sonra (müdahale kalktı, bağlantı var): ${await durum()}`);
    yaz(`    ileti: ${kisa(await iletiler(s), 400)}`);
    for (const x of istek) yaz(`    istek: ${x}`);
    yaz(`    defter: ${kisa(JSON.stringify(await defterler(s)), 300)}`);
    yaz(`    günlük: ${await gunluk()}`);
  }
  const son = (await q(db, `select count(*)::int n from public.uretim_atamalari where id = '${KISMI}'`))[0].n;
  const adim = (await q(db, "select (proses_ilerleme -> 0 ->> 'verildiMi') v from public.uretim"))[0].v;
  SONUC.push([ad, sec.ad || "iş verme iptali", `kısmi atama sunucuda ${son ? "DURUYOR" : "silindi"} · adım verildiMi ${adim}`]);
  await a.tarayici.close(); await a.k.kapat();
}


// ── 196 TEK İŞLEM SINAMASI (N*) — önce 1.744.292 (ISTEMCI_DIZIN=292 ağacı, 196 yok), sonra 1.744.293 + 196 (PAKET196=1) ──
// Her adımda ölçülen (196 sunucu sınamasıyla aynı): atamalar, adım işaretleri, aşama / stoğa, sürüm, kalan (adet − olağan atama), ustadaki iş
// (zc-usta, verilmiş + teslimsiz), stok hareketi toplamı, işçilik (zc-usta cari), açık rezervasyon (planlama ihtiyacı), üretim fişi durumu.
const P196 = path.join(__dirname, "../../stok-v2/guvenlik/196-is-verme-iptal-uygula.sql");
// GERIAL196=1: kurulumdan hemen sonra OLAĞAN geri dönüş dosyası da çalışır (işlev kalkar, KR156 + istek defteri kalır) — geri dönüş
// istemcisinin (1.744.294 = 283 kodu) bu durumda çalıştığını ölçmek için.
const G196 = path.join(__dirname, "../../stok-v2/guvenlik/196-is-verme-iptal-geri-al.sql");
const p196 = (db) => { if (process.env.PAKET196) { psql(db, ["-v", "ON_ERROR_STOP=1", "-q", "-f", P196]); yaz("  sunucu paketi 196 kuruldu");
  // KAPI: sürüm kapısı (stk_ayar.min_istemci_surum) bu değere çekilir — 197 §2 adım 4 (normal kullanım öncesi zorunlu kapı 293) provası.
  if (process.env.KAPI) { psql(db, ["-v", "ON_ERROR_STOP=1", "-qc", `update public.stk_ayar set min_istemci_surum = '${process.env.KAPI}' where id = 'tekil'`]); yaz(`  sürüm kapısı min_istemci_surum = ${process.env.KAPI}`); }
  if (process.env.GERIAL196) { psql(db, ["-v", "ON_ERROR_STOP=1", "-q", "-f", G196]); yaz("  196 OLAĞAN GERİ ALMA çalıştı (işlev kalktı; KR156 + uis_istek kaldı)"); } } else yaz("  sunucu paketi 196 YOK"); };
const N_OLCU = `with u as (select * from public.uretim order by siparis_no limit 1), a as (select x.* from public.uretim_atamalari x, u where x.uretim_id = u.id)
select (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'm', miktar, 'v', verildi_mi, 't', tamamlandi_mi, 'tamir', tamir_mi) order by id), '[]') from a) atamalar,
  (select jsonb_agg(jsonb_build_object('v', e -> 'verildiMi', 't', e -> 'tamamlandiMi')) from u, jsonb_array_elements(u.proses_ilerleme) e) adim,
  (select asama from u) asama, (select stoga_eklendi_mi from u) stoga, (select surum from u) surum,
  (select adet from u) - (select coalesce(sum(miktar), 0) from a where not coalesce(tamir_mi, false)) kalan,
  (select coalesce(sum(miktar), 0) from a where personel_id = 'zc-usta' and verildi_mi and not tamamlandi_mi) ustada,
  (select coalesce(sum(miktar), 0) from public.stk_hareket where not iptal) stok,
  (select coalesce(sum(tutar), 0) from public.car_hareket where not iptal and cari_id = 'zc-usta') iscilik,
  (select coalesce(sum(miktar - coalesce(tuketilen, 0)), 0) from public.stok_rezervasyonlari) acik_rez,
  (select count(*) filter (where not coalesce(iptal, false)) || ' geçerli / ' || count(*) filter (where iptal) || ' iptal' from public.stk_fis where tur = 'Üretim') urt_fis`;
const nOlc = async (db) => { const r = (await q(db, N_OLCU))[0];
  return `atamalar ${JSON.stringify(r.atamalar)} · adım ${JSON.stringify(r.adim)} · aşama ${r.asama} · stoğa ${r.stoga} · sürüm ${r.surum} · kalan ${Number(r.kalan)} · ustada ${Number(r.ustada)} · stok Σ ${Number(r.stok)} · işçilik Σ ${Number(r.iscilik)} · açık rez ${Number(r.acik_rez)} · ÜRT fiş ${r.urt_fis}`; };
const nGunluk = async (db) => JSON.stringify(await q(db, "select left(eylem, 110) e, ayrinti ->> 'atamaId' atama, ayrinti ->> 'sonuc' sonuc, ayrinti ->> 'kod' kod from public.gunluk where kapsam = 'uretim' and (eylem ilike '%verme%' or eylem ilike '%tamir%') order by zaman"));
const nIstek = (s, liste) => s.on("request", (r) => { if (!/\/rest\/v1\//.test(r.url()) || r.method() === "GET" || r.method() === "HEAD") return;
  const yol = decodeURIComponent(r.url().replace(/^.*\/rest\/v1\//, "")); if (/^(gunluk|degisiklik|site_kayit)/.test(yol)) return;
  liste.push(`${new Date().toISOString().slice(11, 23)} ${r.method()} ${kisa(yol, 90)} ${/alt_yaz|is_verme_iptal/.test(yol) ? kisa(r.postData() || "", 220) : ""}`); });
async function teslimGeriAlKismi(s, no) {
  await uretimKartiAc(s, no);
  const t = s.locator(`[data-teslim-geri-al="${KISMI}"]:visible`);
  if (!(await t.count())) { const det = s.getByText("detay / geri al"); if (await det.count()) { await det.last().click(); await s.waitForTimeout(900); } }
  if (await t.count()) await t.first().click(); else await s.locator('div:has-text("Atamalar:") >> button:has-text("Geri Al"):visible').last().click();
  await s.waitForTimeout(7000);
}
// İş vermeyi iptal et: 292/293'te [data-is-verme-iptal] → onay paneli → Evet. `evet: false` paneli açık bırakır.
async function iptalAc(s, atamaId = KISMI) {
  const d = s.locator(`[data-is-verme-iptal="${atamaId}"]:visible`);
  if (!(await d.count())) return "düğme yok";
  await d.first().click({ timeout: 4000 }).catch(() => {}); await s.waitForTimeout(900);
  return (await s.locator(`[data-is-verme-iptal-onay="${atamaId}"]`).count()) ? "onay açık" : "onay açılmadı";
}
const iptalEvet = (s, atamaId = KISMI, timeout = 4000) => s.locator(`[data-is-verme-iptal-evet="${atamaId}"]`).click({ timeout }).then(() => "Evet basıldı", (e) => `Evet basılamadı (${kisa(e.message.split("\n")[0], 120)})`);
const kilitVarMi = (s) => s.evaluate(() => document.body.innerText.includes("İnternet bağlantısı yok")).catch(() => "?");
// EKRAN ve TEK İPTAL: kartta iş görünüyor mu (iptal / teslim düğmesi), sunucu istek defterinde kaç iptal (196), arşivde kaç atama silmesi.
const nEkran = async (s, db, no) => { await uretimKartiAc(s, no).catch(() => {});
  const iptalD = await s.locator(`[data-is-verme-iptal="${KISMI}"]`).count(); const teslimD = await s.locator("[data-teslim-al]:visible").count();
  const defter = (await q(db, "select to_regclass('public.uis_istek') is not null v"))[0].v ? (await q(db, `select count(*)::int n from public.uis_istek where atama_id = '${KISMI}'`))[0].n : "tablo yok";
  const arsiv = (await q(db, `select count(*)::int n from public.silinen_arsiv where tablo = 'uretim_atamalari' and satir_id = '${KISMI}'`))[0].n;
  const iz = typeof defter === "number" ? JSON.stringify(await q(db, `select kullanici, to_char(olusturma at time zone 'UTC', 'HH24:MI:SS') zaman_utc, atama_id, uretim_id, sonuc ->> 'miktar' miktar from public.uis_istek where atama_id = '${KISMI}'`)) : "-";
  return `ekranda iş: iptal düğmesi ${iptalD} · teslim formu ${teslimD} · sunucu istek defterinde iptal ${defter} ${iz} · arşivde atama silmesi ${arsiv}`; };
const nSonuc = async (db, ad, adim) => { const r = (await q(db, `select count(*)::int n from public.uretim_atamalari where id = '${KISMI}'`))[0].n;
  const v = (await q(db, "select (proses_ilerleme -> 0 ->> 'verildiMi') v from public.uretim order by siparis_no limit 1"))[0].v;
  SONUC.push([ad, adim, `kısmi atama ${r ? "DURUYOR" : "yok"} · adım verildiMi ${v} · ${r && v === "false" ? "KAYIK (yarım)" : (!r && v === "true" ? "KAYIK (atamasız verildi)" : "tutarlı")}`]); };

// KP — CANLI KABUL TESTİNİN YEREL PROVASI (8 Aralık; kullanıcı: "teslimi geri alma → atamanın korunması → açık onayla iş vermeyi iptal →
// kalan iş ve Planlama ekranının sunucuyla eşleşmesi"). Her adımda sunucu ölçümü + Proses Planlama sekmesinde bu emrin satırı
// (data-proses-kalan / data-proses-acik-is) okunur; ekran ile sunucu AYNI sayıyı göstermeli.
async function kpPlanlama(s, no, proses = "Üretim") {
  await s.getByRole("button", { name: "Planlama", exact: true }).first().click().catch(() => {}); await s.waitForTimeout(700);
  await s.locator('[data-planlama-alt="proses"]:visible').first().click().catch(() => {}); await s.waitForTimeout(500);
  await s.locator(`[data-proses-sekme="${proses}"]:visible`).first().click().catch(() => {}); await s.waitForTimeout(700);
  return s.evaluate((no) => {
    const gor = (e) => e.getBoundingClientRect().width > 0;
    const satir = [...document.querySelectorAll(`[data-bekleyen-is="${no}"], [data-planlanan-is="${no}"]`)].filter(gor)[0];
    if (!satir) return `Proses Planlama (Üretim): emir ${no} listede YOK (kalan 0 → kuyrukta değil)`;
    const k = satir.querySelector("[data-proses-kalan]"), a = satir.querySelector("[data-proses-acik-is]");
    return `Proses Planlama (Üretim): emir ${no} kalan ${k ? k.getAttribute("data-proses-kalan") : "?"} · açık iş ${a ? a.getAttribute("data-proses-acik-is") : 0}${satir.querySelector("[data-proses-kesin-degil]") ? " · KESİN DEĞİL" : ""}`;
  }, String(no));
}

// 197 KABUL SORGUSU — canlıda çalıştırılacak `197-kabul-testi-salt-okur.sql` BİREBİR (yalnız emir no / proses yerine konur) bu kopyada
// çalıştırılır; çıktısı ayrıştırılıp senaryonun TANIMINDAN gelen bağımsız beklentilerle karşılaştırılır (ölçüm sorgusu nOlc'tan değil).
const K197 = path.join(__dirname, "../../stok-v2/guvenlik/197-kabul-testi-salt-okur.sql");
function k197(db, no, proses = "Üretim") {
  const sql = fs.readFileSync(K197, "utf8").replace("'<YENİ-TEST-EMİR>'::text", `'${no}'::text`).replace("'Üretim'::text as proses", `'${proses}'::text as proses`);
  const satir = psql(db, ["-v", "ON_ERROR_STOP=1", "-At", "-F", "\t", "-c", sql]).split("\n").filter(Boolean).map((x) => x.split("\t"));
  const b = (ad) => satir.filter((x) => x[1] === ad).map((x) => x[2]);
  const sayi = (m) => (m ? Number(m[1]) : null);
  const kon = b("kontrol")[0] || "", emir = b("emir")[0] || "", adim = b("adım")[0] || "", kal = b("kalan (sunucu)")[0] || "";
  const atamalar = {};
  for (const x of b("atama")) { const m = x.match(/^(\S+) · .* · miktar (\S+) · verildi (\S+) · teslim (\S+) · tamir (\S+)/); if (m) atamalar[m[1]] = `${Number(m[2])}${m[3] === "true" ? "v" : "-"}${m[4] === "true" ? "t" : "-"}${m[5] === "true" ? "T" : ""}`; }
  const fis = b("fiş");
  return {
    satir, emirSay: sayi(kon.match(/emir bulundu: (\d+)/)), islev: (kon.match(/is_verme_iptal işlevi: (\S+)/) || [])[1], kr156: (kon.match(/KR156 tetikleyicisi: (\S+)/) || [])[1],
    asama: (emir.match(/aşama (\S+)/) || [])[1], stoga: (emir.match(/stoğa (\S+)/) || [])[1],
    adimVerildi: (adim.match(/verildiMi (\S+)/) || [])[1], adimTamam: (adim.match(/tamamlandiMi (\S+)/) || [])[1],
    atamalar: JSON.stringify(Object.keys(atamalar).sort().reduce((o, k) => ({ ...o, [k]: atamalar[k] }), {})),
    basitKalan: sayi(kal.match(/basit kalan (\S+)/)), acikIs: sayi(kal.match(/açık iş \(verildi, teslimsiz\) (\S+)/)), teslimAlinan: sayi(kal.match(/teslim alınan (\S+)/)),
    defter: JSON.stringify(b("istek defteri (196)").map((x) => (x.match(/atama (\S+)/) || [])[1]).sort()),
    arsivAtama: JSON.stringify(b("silinen arşivi").filter((x) => / uretim_atamalari DELETE · /.test(x)).map((x) => x.match(/DELETE · (\S+)/)[1]).sort()),
    fis: `${fis.filter((x) => /iptal false/.test(x)).length} geçerli / ${fis.filter((x) => /iptal true/.test(x)).length} iptal`,
    acikRez: b("rezervasyon").reduce((t, x) => t + Number((x.match(/açık (\S+)$/) || [])[1] || 0), 0),
  };
}
// Beklenen ile 197 çıktısını alan alan karşılaştır; her alan bir denetim. Planlama kalanı (ekrandan, kpPlanlama) sorgunun basit kalanıyla.
function k197Denet(ad, adim, r, bek, planlama) {
  // Atama listesi kimliğe göre sıralı karşılaştırılır (beklenen nesnenin yazılış sırası önemsiz).
  const sirala = (j) => { try { const o = JSON.parse(j); return JSON.stringify(Object.keys(o).sort().reduce((x, k) => ({ ...x, [k]: o[k] }), {})); } catch { return j; } };
  const sonuc = Object.entries(bek).map(([k, e]) => (k === "atamalar" ? [k, sirala(r[k]), sirala(e)] : [k, r[k], e]));
  if (planlama != null) { const m = planlama.match(/kalan (\d+)/); sonuc.push(["Planlama kalanı = 197 basit kalan", m ? Number(m[1]) : (/listede YOK/.test(planlama) ? 0 : "?"), r.basitKalan]); }
  const kotu = sonuc.filter(([, x, e]) => x !== e); gecen += sonuc.length - kotu.length; kalan += kotu.length;
  yaz(`    197 sorgusu ${adim}: ${sonuc.length - kotu.length}/${sonuc.length}${kotu.length ? " ✗ " + kotu.map(([k, x, e]) => `${k}: ${x} (beklenen ${e})`).join(" · ") : " ✓"}`);
  for (const x of r.satir) yaz(`      | ${x[0]} ${x[1]} | ${kisa(x[2].replace(/zaman \(UTC\): .*$/, "zaman …"), 200)}`);
  SONUC.push([ad, `197 sorgusu: ${adim}`, kotu.length ? `✗ ${kotu.map((x) => x[0]).join("; ")}` : `✓ ${sonuc.length}/${sonuc.length}`]);
}
// Senaryonun TANIMINDAN beklentiler (S4: emir 6 adet, tek proses Üretim; B = 4 teslimli, KISMI = 2 teslimli; iki ÜRT fişi; rezervasyon tüketilmiş).
const BEK_ORTAK = { emirSay: 1, islev: "var", kr156: "var", acikRez: 0 };
const BEK_A0 = { ...BEK_ORTAK, asama: "Tamamlandı", adimVerildi: "true", adimTamam: "true", atamalar: JSON.stringify({ [B_ATAMA]: "4vt", [KISMI]: "2vt" }),
  basitKalan: 0, acikIs: 0, teslimAlinan: 6, defter: "[]", arsivAtama: "[]", fis: "2 geçerli / 0 iptal" };
const BEK_A1 = { ...BEK_A0, asama: "Üretim", adimTamam: "false", atamalar: JSON.stringify({ [B_ATAMA]: "4vt", [KISMI]: "2v-" }), acikIs: 2, teslimAlinan: 4, fis: "1 geçerli / 1 iptal" };
const BEK_A3 = { ...BEK_A1, adimVerildi: "false", atamalar: JSON.stringify({ [B_ATAMA]: "4vt" }), basitKalan: 2, acikIs: 0,
  defter: JSON.stringify([KISMI]), arsivAtama: JSON.stringify([KISMI]) };

async function kpKabul(db, ad) {
  p196(db);
  const d = yeniDurum(); const a = await ac(db, d); const s = a.sayfa; const no = await emirNo(db); const istek = []; nIstek(s, istek);
  yaz(`  0 başlangıç (S4, iki atama teslimli): ${await nOlc(db)}`);
  { const pl = await kpPlanlama(s, no); yaz(`    ${pl}`); k197Denet(ad, "A0 başlangıç", k197(db, no), BEK_A0, pl); }
  await teslimGeriAlKismi(s, no);
  const kalanAtama = (await q(db, `select count(*)::int n from public.uretim_atamalari where id = '${KISMI}'`))[0].n;
  yaz(`  1 teslimi geri al: ${await nOlc(db)}`);
  yaz(`    atama korunuyor mu: ${kalanAtama ? "EVET (atama sunucuda, teslimsiz)" : "HAYIR — atama silindi"} · iletisi: ${kisa(await iletiler(s), 400)}`);
  { const pl = await kpPlanlama(s, no); yaz(`    ${pl}`); k197Denet(ad, "A1 teslim geri alındı", k197(db, no), BEK_A1, pl); }
  istek.length = 0; await iletiSifirla(s);
  await uretimKartiAc(s, no);
  const ac1 = await iptalAc(s);
  const panel = ac1 === "onay açık" ? kisa(await s.locator(`[data-is-verme-iptal-onay="${KISMI}"]`).innerText(), 400).replace(/\s+/g, " ") : "-";
  yaz(`  2 iş vermeyi iptal et: ${ac1} · panel: "${panel}" → ${await iptalEvet(s)}`);
  await s.waitForTimeout(6000);
  yaz(`    ileti: ${kisa(await iletiler(s), 400)}`); istek.forEach((x) => yaz(`    istek: ${x}`));
  yaz(`  3 sonra sunucu: ${await nOlc(db)}`);
  { const pl = await kpPlanlama(s, no); yaz(`    ${pl}`); k197Denet(ad, "A3 iş verme iptal edildi", k197(db, no), BEK_A3, pl); }
  yaz(`    ${await nEkran(s, db, no)}`);
  yaz(`    günlük: ${await nGunluk(db)}`);
  await nSonuc(db, ad, "kabul provası: teslim geri al → iptal → Planlama");
  await a.tarayici.close(); await a.k.kapat();
}

// KPT: TAMİR İŞİ İPTALİ kabul denetimi (N7 kurulumu). Beklenen (tanımdan): tamir işi kalkar; adım ve emir tamamlanır (Tamamlandı, stoğa
// true); olağan atamalar ve fişler değişmez; dağıtılacak kalan 0 kalır (tamir kalanı saymaz); açık iş 1 → 0; defter + arşivde tamir ataması.
async function kpTamir(db, ad) {
  p196(db);
  psql(db, ["-v", "ON_ERROR_STOP=1", "-qc", `update public.uretim set asama = 'Üretim', stoga_eklendi_mi = false, proses_ilerleme = jsonb_set(proses_ilerleme, '{0}',
    (proses_ilerleme -> 0) || '{"tamamlandiMi": false, "tamamlanmaTarihi": null}');
    insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamir_mi, tamir_kaynak_proses, tamir_sebep)
    select 'atama-tamir-1', id, 'Üretim', 'zc-usta', '{"40": 1}', 1, true, now(), true, 'Üretim', 'sınama' from public.uretim order by siparis_no limit 1`]);
  const d = yeniDurum(); const a = await ac(db, d); const s = a.sayfa; const no = await emirNo(db); const istek = []; nIstek(s, istek);
  const T0 = { ...BEK_ORTAK, asama: "Üretim", stoga: "false", adimVerildi: "true", adimTamam: "false",
    atamalar: JSON.stringify({ [B_ATAMA]: "4vt", "atama-tamir-1": "1v-T", [KISMI]: "2vt" }), basitKalan: 0, acikIs: 1, teslimAlinan: 6, defter: "[]", arsivAtama: "[]", fis: "2 geçerli / 0 iptal" };
  yaz(`  başlangıç (açık tamir işi): ${await nOlc(db)}`);
  { const pl = await kpPlanlama(s, no); yaz(`    ${pl}`); k197Denet(ad, "T0 açık tamir işi", k197(db, no), T0, pl); }
  await uretimKartiAc(s, no);
  const panel = await iptalAc(s, "atama-tamir-1");
  yaz(`  tamir işi iptali: ${panel} → ${await iptalEvet(s, "atama-tamir-1")}`);
  await s.waitForTimeout(9000);
  yaz(`    ileti: ${kisa(await iletiler(s), 400)}`); istek.forEach((x) => yaz(`    istek: ${x}`));
  yaz(`  sonra: ${await nOlc(db)}`);
  // adimVerildi "false": tamir işi iptali adımın verildiMi'sini false yazar — 283 istemcisinin yerel kuralıyla AYNI (src/100-app.jsx iptal yolu
  // `{ ...p, atamalar, verildiMi: false }`, sonra 079 tamirGeriAlinincaDurum yalnız tamamlandiMi'yi işaretler; 196 bu kuralı sunucuda uygular).
  // İlk koşuda beklenti "true" yazılmıştı ve KALDI (8 Aralık); kod taraması: adım düzeyinde verildiMi okuyan her yer (080, 090, 100, 300, 310)
  // önce tamamlandiMi'ye bakıyor → tamamlanmış adımda etkisiz. Beklenti bu kurala göre düzeltildi; davranış değiştirilmedi (197 §6).
  const T1 = { ...T0, asama: "Tamamlandı", stoga: "true", adimTamam: "true", adimVerildi: "false", atamalar: JSON.stringify({ [B_ATAMA]: "4vt", [KISMI]: "2vt" }), acikIs: 0,
    defter: JSON.stringify(["atama-tamir-1"]), arsivAtama: JSON.stringify(["atama-tamir-1"]) };
  { const pl = await kpPlanlama(s, no); yaz(`    ${pl}`); k197Denet(ad, "T1 tamir işi iptal edildi", k197(db, no), T1, pl); }
  await a.tarayici.close(); await a.k.kapat();
}

// N1–N5: tek cihaz, iptal yazmasına müdahale. sec.mud: [{tip}] iptal isteğine (292: alt_yaz, 293: is_verme_iptal) · sec.kapat: müdahaleden 3 s sonra
// tarayıcı kapanır, kalıcı depolar yeni açılışa geri konur (gerçek cihazda IndexedDB + localStorage kalır).
const IPTAL_RE = /^rpc\/(alt_yaz|is_verme_iptal)$/;
async function nTek(db, ad, sec = {}) {
  p196(db);
  const d = yeniDurum(); let a = await ac(db, d); let s = a.sayfa; const no = await emirNo(db); const istek = []; nIstek(s, istek);
  await teslimGeriAlKismi(s, no);
  yaz(`  teslim geri alındı: ${await nOlc(db)}`);
  istek.length = 0; await iletiSifirla(s); d.iz.length = 0;
  if (sec.mud) d.mud = sec.mud.map((m) => ({ re: IPTAL_RE, say: 1, ...m }));
  yaz(`  iş vermeyi iptal et: ${await iptalAc(s)} → ${await iptalEvet(s)}`);
  await s.waitForTimeout(sec.kapat ? 3000 : 9000);
  yaz(`    ileti: ${kisa(await iletiler(s), 600)}`);
  for (const x of istek) yaz(`    istek: ${x}`);
  for (const x of d.iz) yaz(`    müdahale: ${x}`);
  yaz(`    hemen sonra sunucu: ${await nOlc(db)}`);
  yaz(`    defter: ${kisa(JSON.stringify(await defterler(s)), 300)} · günlük: ${await nGunluk(db)}`);
  if (sec.kapat) {
    const g = await s.evaluate(() => { const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); } return { ls, depo: { ...(window.__depo || {}) } }; });
    await a.tarayici.close(); await a.k.kapat();
    yaz(`  TARAYICI KAPANDI · sunucu: ${await nOlc(db)}`);
    const d2 = yeniDurum(); a = await ac(db, d2, g); s = a.sayfa; istek.length = 0; nIstek(s, istek);
    await s.waitForTimeout(sec.sonraBekle || 75000);
    yaz(`  yeniden açıldı, ${Math.round((sec.sonraBekle || 75000) / 1000)} sn sonra: ${await nOlc(db)}`);
  } else if (sec.mud) {
    d.mud = null; istek.length = 0; await iletiSifirla(s);
    await s.waitForTimeout(sec.sonraBekle || 75000);
    yaz(`  ${Math.round((sec.sonraBekle || 75000) / 1000)} sn sonra (müdahale kalktı): ${await nOlc(db)}`);
  }
  yaz(`  ${await nEkran(s, db, no)}`);
  if (sec.kapat || sec.mud) {
    yaz(`    ileti: ${kisa(await iletiler(s), 500)}`);
    for (const x of istek) yaz(`    istek: ${x}`);
    yaz(`    defter: ${kisa(JSON.stringify(await defterler(s)), 300)} · günlük: ${await nGunluk(db)}`);
  }
  await nSonuc(db, ad, sec.ad);
  await a.tarayici.close(); await a.k.kapat();
}

// N6: İKİ CİHAZ. A teslimi geri alır; B (aynı emir) açılır. mod "iptal-teslim": B teslim formunu hazırlar, A iptal eder, B ~0,5 s sonra Teslim Al'a
// basar (bayat ekran). mod "iptal-iptal": iki cihaz da onay panelini açar, A Evet, B 0,3 s sonra Evet.
async function nIkiCihaz(db, ad, mod) {
  p196(db);
  const dA = yeniDurum(), dB = yeniDurum(); const A = await ac(db, dA); const no = await emirNo(db); const iA = [], iB = [];
  await teslimGeriAlKismi(A.sayfa, no);
  const B = await ac(db, dB); nIstek(A.sayfa, iA); nIstek(B.sayfa, iB);
  await uretimKartiAc(B.sayfa, no);
  yaz(`  başlangıç (teslim geri alındı, B açık): ${await nOlc(db)}`);
  await iletiSifirla(A.sayfa); await iletiSifirla(B.sayfa);
  if (mod === "iptal-teslim") {
    const dug = await teslimHazirla(B.sayfa, no, 2); yaz(`  B teslim formu (2 sağlam): ${dug ? "hazır" : "YOK"}`);
    dB.bayat = true; await bekle(9000);   // B'nin süren yoklaması biter, sonraki asılı kalır
    yaz(`  A iş vermeyi iptal et: ${await iptalAc(A.sayfa)} → ${await iptalEvet(A.sayfa)}`);
    await bekle(500);
    if (dug) { await dug.click().catch((e) => yaz(`  B Teslim Al basılamadı: ${kisa(e.message, 100)}`)); yaz("  B (bayat ekran) Teslim Al'a bastı"); }
  } else {
    yaz(`  A: ${await iptalAc(A.sayfa)} · B: ${await iptalAc(B.sayfa)}`);
    const ea = iptalEvet(A.sayfa); await bekle(300); const eb = iptalEvet(B.sayfa);
    yaz(`  A ${await ea} · B ${await eb}`);
  }
  await bekle(10000);
  yaz(`  10 sn sonra sunucu: ${await nOlc(db)}`);
  yaz(`  A ileti: ${kisa(await iletiler(A.sayfa), 400)}`); yaz(`  B ileti: ${kisa(await iletiler(B.sayfa), 500)}`);
  for (const x of iA) yaz(`    A istek: ${x}`);
  for (const x of iB) yaz(`    B istek: ${x}`);
  await bekle(60000);
  yaz(`  70 sn sonra sunucu: ${await nOlc(db)}`);
  yaz(`  B ileti (sonra): ${kisa(await iletiler(B.sayfa), 400)} · defter A ${kisa(JSON.stringify(await defterler(A.sayfa)), 200)} · B ${kisa(JSON.stringify(await defterler(B.sayfa)), 200)}`);
  yaz(`  günlük: ${await nGunluk(db)}`);
  const arsiv = await q(db, "select satir_id, veri ->> 'tamamlandi_mi' t from public.silinen_arsiv where tablo = 'uretim_atamalari' order by id");
  yaz(`  arşivde silinen atamalar: ${JSON.stringify(arsiv)}`);
  yaz(`  üretim fişleri: ${JSON.stringify(await q(db, "select id, iptal, tutar::float, jsonb_array_length(coalesce(kalemler, '[]'::jsonb)) kalem from public.stk_fis where tur = 'Üretim' order by olusturma"))}`);
  yaz(`  B ${await nEkran(B.sayfa, db, no)} · A ${await nEkran(A.sayfa, db, no)}`);
  await nSonuc(db, ad, mod === "iptal-teslim" ? "iki cihaz: A iptal, B bayat ekrandan teslim" : "iki cihaz: ikisi de iptal");
  await A.tarayici.close(); await B.tarayici.close(); await A.k.kapat(); await B.k.kapat();
}

// N7: TAMİR İŞİ İPTALİ. S4 kopyası: emir açık (Üretim, adım tamamlanmamış, stoğa false), bütün olağan atamalar teslimli + 1 adet verilmiş tamir işi.
// Beklenen: tamir işi kalkar, adım ve emir tamamlanır (Tamamlandı + stoğa), stok / işçilik / fiş değişmez.
async function nTamir(db, ad) {
  p196(db);
  psql(db, ["-v", "ON_ERROR_STOP=1", "-qc", `update public.uretim set asama = 'Üretim', stoga_eklendi_mi = false, proses_ilerleme = jsonb_set(proses_ilerleme, '{0}',
    (proses_ilerleme -> 0) || '{"tamamlandiMi": false, "tamamlanmaTarihi": null}');
    insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamir_mi, tamir_kaynak_proses, tamir_sebep)
    select 'atama-tamir-1', id, 'Üretim', 'zc-usta', '{"40": 1}', 1, true, now(), true, 'Üretim', 'sınama' from public.uretim order by siparis_no limit 1`]);
  const d = yeniDurum(); const a = await ac(db, d); const s = a.sayfa; const no = await emirNo(db); const istek = []; nIstek(s, istek);
  yaz(`  başlangıç (açık tamir işi): ${await nOlc(db)}`);
  await uretimKartiAc(s, no);
  const panel = await iptalAc(s, "atama-tamir-1");
  const metin = await s.locator('[data-is-verme-iptal-onay="atama-tamir-1"]').innerText().catch(() => "-");
  yaz(`  tamir işi iptali: ${panel} · panel: "${kisa(metin, 300)}" → ${await iptalEvet(s, "atama-tamir-1")}`);
  await s.waitForTimeout(9000);
  yaz(`    ileti: ${kisa(await iletiler(s), 400)}`);
  for (const x of istek) yaz(`    istek: ${x}`);
  yaz(`  sonra: ${await nOlc(db)}`);
  yaz(`  ekranda emir aşaması: ${kisa(await s.evaluate(() => { const e = [...document.querySelectorAll("*")].find((x) => x.children.length === 0 && /Tamamlandı/.test(x.textContent || "")); return e ? e.textContent : "Tamamlandı yazısı yok"; }), 80)}`);
  yaz(`  günlük: ${await nGunluk(db)}`);
  const r = (await q(db, "select asama, stoga_eklendi_mi s, (select count(*) from public.uretim_atamalari where id = 'atama-tamir-1')::int n from public.uretim order by siparis_no limit 1"))[0];
  SONUC.push([ad, "tamir işi iptali (son açık iş)", `tamir ataması ${r.n ? "DURUYOR" : "yok"} · aşama ${r.asama} · stoğa ${r.s}`]);
  await a.tarayici.close(); await a.k.kapat();
}

// N8: GERÇEK ÇEVRİMDIŞI KİLİT (test sayfasının __cevrimdisiSerbest işareti kaldırılır). (a) bağlantı gider → kilit iner mi, iptal düğmesine
// basılabilir mi; (b) onay paneli açıkken bağlantı gider → Evet'e basılabilir mi. Bağlantı gelince kendiliğinden bir şey gönderiliyor mu.
async function nKilit(db, ad, panelAcik) {
  p196(db);
  const d = yeniDurum(); d.kilitAcik = true; const a = await ac(db, d); const s = a.sayfa; const no = await emirNo(db); const istek = []; nIstek(s, istek);
  await teslimGeriAlKismi(s, no);
  yaz(`  teslim geri alındı (kilit açık değil: ${!(await kilitVarMi(s))}): ${await nOlc(db)}`);
  if (panelAcik) yaz(`  onay paneli: ${await iptalAc(s)}`);
  istek.length = 0; d.cevrimdisi = true; await s.context().setOffline(true); await s.waitForTimeout(2500);
  yaz(`  bağlantı kesildi · 2,5 sn sonra ekranda kilit: ${await kilitVarMi(s)}`);
  const sonucB = panelAcik ? await iptalEvet(s, KISMI, 3000) : `${await s.locator(`[data-is-verme-iptal="${KISMI}"]`).first().click({ timeout: 3000 }).then(() => "düğmeye basıldı", (e) => `düğmeye basılamadı (${kisa(e.message.split("\n")[0], 100)})`)}`;
  yaz(`  ${panelAcik ? "Evet" : "İş vermeyi iptal et"}: ${sonucB}`);
  await s.waitForTimeout(3000);
  yaz(`  çevrimdışında istek: ${istek.join(" | ") || "yok"} · müdahale: ${d.iz.filter((x) => !/GET/.test(x)).slice(0, 4).join(" | ") || "-"}`);
  d.cevrimdisi = false; await s.context().setOffline(false); await s.waitForTimeout(15000);
  yaz(`  bağlantı geldi, 15 sn sonra: kilit ${await kilitVarMi(s)} · sunucu: ${await nOlc(db)}`);
  yaz(`  bağlantı gelince yazma isteği: ${istek.join(" | ") || "yok"} · onay paneli ${await s.locator(`[data-is-verme-iptal-onay="${KISMI}"]`).count() ? "açık" : "kapalı"} · ileti: ${kisa(await iletiler(s), 300)}`);
  await nSonuc(db, ad, panelAcik ? "çevrimdışı kilit: onay açıkken bağlantı gitti" : "çevrimdışı kilit: iptal düğmesi");
  await a.tarayici.close(); await a.k.kapat();
}


// N9: YETKİSİZ KULLANICI DÜĞMEYE ULAŞIR. S3 kopyası (kısmi iş verilmiş, teslimsiz). Ayşe'ye (yalnız stok kaydetme) üretim GÖRÜNTÜLEME verilir —
// Üretim sekmesini açar, "İş vermeyi iptal et"i görür; üretim kaydetmesi yok. Beklenen (293+196): sunucu 42501, hiçbir şey değişmez.
async function nYetkisiz(db, ad) {
  p196(db);
  psql(db, ["-v", "ON_ERROR_STOP=1", "-qc", `update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when k ->> 'id' = 'u-ayse'
    then jsonb_set(k, '{yetkiler,uretim}', '{"goruntuleme": true}') else k end) from jsonb_array_elements(veri -> 'kullanicilar') k)) where id = 'tekil'`]);
  const once = await nOlc(db); yaz(`  önce: ${once}`);
  const d = yeniDurum(); const a = await ac(db, d, null, "Ayşe"); const s = a.sayfa; const no = await emirNo(db); const istek = []; nIstek(s, istek);
  await uretimKartiAc(s, no);
  yaz(`  Ayşe (stok kaydetme + üretim görüntüleme) iş vermeyi iptal et: ${await iptalAc(s)} → ${await iptalEvet(s)}`);
  await s.waitForTimeout(8000);
  yaz(`    ileti: ${kisa(await iletiler(s), 400)}`);
  for (const x of istek) yaz(`    istek: ${x}`);
  const son = await nOlc(db); yaz(`  sonra: ${son}`);
  yaz(`  günlük: ${await nGunluk(db)}`);
  SONUC.push([ad, "yetkisiz kullanıcı (üretim kaydetmesi yok) iptale bastı", once === son ? "sunucuda HİÇBİR ŞEY değişmedi" : "DEĞİŞTİ"]);
  await a.tarayici.close(); await a.k.kapat();
}

const SENARYO = {
  ANA: ana,
  // ── 196 tek işlem (N*): önce 292 (196 yok) / sonra 293 + PAKET196=1 ──
  N1: () => bozulma("N1", "s4", async (db) => nTek(db, "N1", { ad: "bilinçli iptal (olağan)" })),
  N2: () => bozulma("N2", "s4", async (db) => nTek(db, "N2", { ad: "kalıcı ret (iptal isteği KR999)", mud: [{ tip: "ret" }] })),
  N3: () => bozulma("N3", "s4", async (db) => nTek(db, "N3", { ad: "yanıt kaybı (sunucu işledi)", mud: [{ tip: "kayip" }] })),
  N4: () => bozulma("N4", "s4", async (db) => nTek(db, "N4", { ad: "iptal anında bağlantı koptu", mud: [{ tip: "kopus" }] })),
  N5A: () => bozulma("N5A", "s4", async (db) => nTek(db, "N5A", { ad: "tarayıcı kapandı: iptal sunucuda işlendi, yanıt yolda", mud: [{ tip: "asili" }], kapat: true })),
  N5D: () => bozulma("N5D", "s4", async (db) => nTek(db, "N5D", { ad: "tarayıcı kapandı: iptal isteği sunucuya ulaşmadı", mud: [{ tip: "dus" }], kapat: true })),
  N6T: () => bozulma("N6T", "s4", async (db) => nIkiCihaz(db, "N6T", "iptal-teslim")),
  N6I: () => bozulma("N6I", "s4", async (db) => nIkiCihaz(db, "N6I", "iptal-iptal")),
  N7: () => bozulma("N7", "s4", async (db) => nTamir(db, "N7")),
  N8A: () => bozulma("N8A", "s4", async (db) => nKilit(db, "N8A", false)),
  N8B: () => bozulma("N8B", "s4", async (db) => nKilit(db, "N8B", true)),
  N9: () => bozulma("N9", "s3", async (db) => nYetkisiz(db, "N9")),
  KP: () => bozulma("KP", "s4", async (db) => kpKabul(db, "KP")),
  KPT: () => bozulma("KPT", "s4", async (db) => kpTamir(db, "KPT")),
  // (a) PLAN GERİ ALMA, teslimsiz: emir silinir; bölünen kalem birleşir, bağ boşalır, rezervasyon kalkar.
  A1: () => bozulma("A1", "s1", async (db) => {
    const d = yeniDurum(); const a = await ac(db, d); const no = await emirNo(db);
    yaz(`  emir ${no} sil: ${await emirSil(a.sayfa, no)} · ileti: ${kisa(await iletiler(a.sayfa), 300)}`);
    await olc(db, "A1", "planlama geri alındı (S1'den)", { ...BEK.S0, kalem_say: 2, emir_say: 0, rez_say: 0 }, a.sayfa);
    yaz(`  yeniden planlama (40: 6): ${await planla(a.sayfa, [6, 0])} · ileti: ${kisa(await iletiler(a.sayfa), 200)}`);
    await olc(db, "A1", "geri alma sonrası yeniden planlama", { ...BEK.S1, emir_say: 1, rez_say: 1 }, a.sayfa,
      [`emir numaraları (silinen dahil): ${JSON.stringify(await q(db, "select siparis_no, id from public.uretim union all select 'silinen', id from public.uretim_silinen"))}`]);
    await a.tarayici.close(); await a.k.kapat(); }),
  // (a) PLAN GERİ ALMA kısmi teslimden sonra: üretim fişi iptal edilmeli (tüketim, mamul girişi, işçilik geri döner), bağ / rezervasyon temizlenir.
  A2: () => bozulma("A2", "s3", async (db) => {
    const d = yeniDurum(); const a = await ac(db, d); const no = await emirNo(db);
    yaz(`  emir ${no} sil (4 çift teslim edilmişken): ${await emirSil(a.sayfa, no)} · ileti: ${kisa(await iletiler(a.sayfa), 400)}`);
    const m = await olc(db, "A2", "kısmi teslimden sonra emir silme", { ...BEK.S0, kalem_say: 2, emir_say: 0, rez_say: 0 }, a.sayfa);
    yaz(`  kalan kayıt sayımı: üretim fişi geçerli ${(await q(db, "select count(*)::int n from public.stk_fis where tur = 'Üretim' and not coalesce(iptal,false)"))[0].n} · iptal ${(await q(db, "select count(*)::int n from public.stk_fis where tur = 'Üretim' and coalesce(iptal,false)"))[0].n} · atama ${(await q(db, "select count(*)::int n from public.uretim_atamalari"))[0].n} · rezervasyon ${m.o.rez_say} · işçilik net ${m.o.iscilik}`);
    await a.tarayici.close(); await a.k.kapat(); }),
  // (b) SEVK İPTALİ: satış fişi Fişler'den silinir (fiş iptali): mamul geri girer, karşılanan ve müşteri borcu sıfırlanır.
  B1: () => bozulma("B1", "s5", async (db) => {
    const d = yeniDurum(); const a = await ac(db, d);
    const sf = ((await q(db, "select id from public.stk_fis where tur = 'Satış' order by id limit 1"))[0] || {}).id;
    yaz(`  ${await fisSil(a.sayfa, sf)} · ileti: ${kisa(await iletiler(a.sayfa), 300)}`);
    await olc(db, "B1", `sevk fişi ${sf} iptal`, { ...BEK.S4, kars: 0, sevk: 0, musteri: 0, musteri_borc: 0 }, a.sayfa);
    await a.tarayici.close(); await a.k.kapat(); }),
  // (b) SİPARİŞ İPTALİ sevkten sonra: kullanıcı kuralı "fişler bağımsız kalır, stok serbest stoğa düşer" — sevk ve borç durur, rezervasyon kalkar.
  B2: () => bozulma("B2", "s5", async (db) => {
    const d = yeniDurum(); const a = await ac(db, d);
    yaz(`  sipariş iptali: ${await siparisIptal(a.sayfa)} · ileti: ${kisa(await iletiler(a.sayfa), 300)}`);
    await olc(db, "B2", "sipariş iptal (sevkten sonra)", { mamul: S5O ? S5O.mamul : 2, deri: 17, iscilik: 30, musteri_borc: S5O ? S5O.musteri_borc : 400, rez: 0, sip_durum: "İptal" }, a.sayfa,
      [`emir / bağ durumu: ${JSON.stringify(await q(db, "select siparis_no, asama, rezervasyon_siparis_id from public.uretim"))}`,
       `kalem bağları: ${JSON.stringify(await q(db, "select id, karsilanan::float, planlama from public.siparis_kalemleri order by id"))}`],
      { "karşılanan = siparişe bağlı sevk": "iptalde fişin sipariş bağı çözülür (gecmis_*), kalemin karşılananı kalır", "rezervasyon = planlanan": "iptal rezervasyonu kaldırır, kalem planlama bağı kalır",
        "rezervasyonun tüketileni": "iptal rezervasyon satırını siler; tüketim fişte kalır" });
    await a.tarayici.close(); await a.k.kapat(); }),
  // ── I3 ATAMA KAYBI (193) ──
  I3K: () => bozulma("I3K", "s4", async (db) => i3(db, "I3K", false)),
  I3R: () => bozulma("I3R", "s4", async (db) => i3(db, "I3R", true)),
  // I3C: çift dokunma / geciken ekran güncellemesi — ikinci dokunuş ilkinden 150 ms (çift dokunma), 900 ms (yanıt gelmeden/hemen ardından), 3000 ms sonra.
  I3C150: () => bozulma("I3C150", "s4", async (db) => i3(db, "I3C150", 150)),
  I3C900: () => bozulma("I3C900", "s4", async (db) => i3(db, "I3C900", 900)),
  I3C3000: () => bozulma("I3C3000", "s4", async (db) => i3(db, "I3C3000", 3000)),
  // 195 — cihaz yerleşimi (öykünme): aynı noktaya 150 ms çift dokunuş.
  I3MT: () => bozulma("I3MT", "s4", async (db) => i3(db, "I3MT", 150, { cihaz: "tablet" })),
  I3MP: () => bozulma("I3MP", "s4", async (db) => i3(db, "I3MP", 150, { cihaz: "telefon" })),
  I3MT900: () => bozulma("I3MT900", "s4", async (db) => i3(db, "I3MT900", 900, { cihaz: "tablet" })),
  // 195 — iş verme iptali: bilinçli iptal, vazgeç, ret, kesinti, yanıt kaybı, yarım kayıt.
  I3B: () => bozulma("I3B", "s4", async (db) => i3y(db, "I3B", { ad: "bilinçli iptal (onay → Evet)", hemenEvet: true })),
  I3V: () => bozulma("I3V", "s4", async (db) => i3y(db, "I3V", { ad: "onayda Vazgeç", vazgec: true })),
  I3Y1: () => bozulma("I3Y1", "s4", async (db) => i3y(db, "I3Y1", { ad: "alt_yaz ULAŞMADI (emir yazıldı)", mud: [{ re: /^rpc\/alt_yaz$/, tip: "kes", say: 1 }] })),
  I3Y2: () => bozulma("I3Y2", "s4", async (db) => i3y(db, "I3Y2", { ad: "alt_yaz RET KR999 (emir yazıldı)", mud: [{ re: /^rpc\/alt_yaz$/, tip: "ret", say: 1 }] })),
  I3Y3: () => bozulma("I3Y3", "s4", async (db) => i3y(db, "I3Y3", { ad: "emir PATCH ULAŞMADI", mud: [{ re: /^uretim$/, tip: "kes", say: 1 }] })),
  I3Y4: () => bozulma("I3Y4", "s4", async (db) => i3y(db, "I3Y4", { ad: "alt_yaz YANIT KAYBI (sunucu işledi)", mud: [{ re: /^rpc\/alt_yaz$/, tip: "kayip", say: 1 }] })),
  I3Y5: () => bozulma("I3Y5", "s4", async (db) => i3y(db, "I3Y5", { ad: "emir yazıldı, alt_yaz anında bağlantı koptu", mud: [{ re: /^rpc\/alt_yaz$/, tip: "kopus", say: 1 }] })),
  I3Y6: () => bozulma("I3Y6", "s4", async (db) => i3y(db, "I3Y6", { ad: "iptalden önce bağlantı yok (çevrimdışı)", offline: true, offlineBekle: 4000 })),
  C: () => bozulma("C", "s5", async (db) => musteriIadesi(db)),
  // ── IPT · 188 §6 İPTAL ZİNCİRİ (canlı mutabakat sorgusu 189'un yerel sınaması için) ──
  // S6'dan sırayla: tahsilat fişi iptal → sevk fişi iptal → iki teslimin geri alınması → plan geri alma (emir sil) → sipariş iptali. Her adımdan
  // sonra ölçülür ve ANLIK GÖRÜNTÜ alınır (ZINCIR_TUT=1 ile saklanır; 189 her aşamada bu kopyalarda koşulur). Beklenen elle: her iptal kendi
  // katkısını geri alır, iptal edilen fiş ve satırları silinmez (iptal işaretli kalır).
  IPT: () => bozulma("IPT", "s6", async (db) => {
    let d = yeniDurum(); let a = await ac(db, d);
    const fisNo = async (tur) => ((await q(db, "select id from public.stk_fis where tur = $1 and not coalesce(iptal, false) order by id limit 1", [tur]))[0] || {}).id;
    const S6B = { kars: S5O ? S5O.kars : 4, mamul: 2, musteri_borc: S5O ? S5O.musteri_borc : 400, deri: 17, iscilik: 30 };
    const th = await fisNo("Tahsilat");
    yaz(`  I1 tahsilat iptal: ${await fisSil(a.sayfa, th)} · ileti: ${kisa(await iletiler(a.sayfa), 300)}`);
    await olc(db, "IPT", `I1 tahsilat fişi ${th} iptal`, { ...S6B, musteri: S6B.musteri_borc, musteri_alacak: 0, kasa: 0 }, a.sayfa);
    GORUNTU.i1 = await goruntu(a, db, "i1"); d = yeniDurum(); a = await ac(db, d);
    const sf = await fisNo("Satış");
    yaz(`  I2 sevk iptal: ${await fisSil(a.sayfa, sf)} · ileti: ${kisa(await iletiler(a.sayfa), 300)}`);
    await olc(db, "IPT", `I2 sevk fişi ${sf} iptal`, { ...BEK.S4, kars: 0, sevk: 0, musteri: 0, musteri_borc: 0, kasa: 0 }, a.sayfa);
    GORUNTU.i2 = await goruntu(a, db, "i2"); d = yeniDurum(); a = await ac(db, d);
    const no = await emirNo(db);
    for (let i = 1; i <= 2; i++) { await iletiSifirla(a.sayfa); yaz(`  I3 teslim geri al ${i}: ${await geriAlAyniOturum(a.sayfa, no)} · ileti: ${kisa(await iletiler(a.sayfa), 300)} · üretim fişi ${await fisDurumu(db)}`); }
    await olc(db, "IPT", "I3 iki teslim geri alındı", { ...BEK.S2, kars: 0, sevk: 0, giris: 0, tuketim: 0, musteri: 0, kasa: 0 }, a.sayfa);
    GORUNTU.i3 = await goruntu(a, db, "i3"); d = yeniDurum(); a = await ac(db, d);
    yaz(`  I4 plan geri al: emir ${no} sil: ${await emirSil(a.sayfa, no)} · ileti: ${kisa(await iletiler(a.sayfa), 300)}`);
    await olc(db, "IPT", "I4 plan geri alındı (emir silindi)", { ...BEK.S0, kalem_say: 2, emir_say: 0, rez_say: 0 }, a.sayfa);
    GORUNTU.i4 = await goruntu(a, db, "i4"); d = yeniDurum(); a = await ac(db, d);
    yaz(`  I5 sipariş iptal: ${await siparisIptal(a.sayfa)} · ileti: ${kisa(await iletiler(a.sayfa), 300)}`);
    // I5 BEKLENTİSİ (ilk koşuda "durum İptal" yazılmıştı, 3 kalan): bütün fişleri iptal edilmiş siparişte uygulama İptal değil SİL sunar
    // ("Bu siparişin fiş girişi yok … Çöp Kutusu'ndan geri alınabilir"); sipariş ve kalem satırları tablodan çıkar, kayıt cop'ta kalır.
    const cop = (await q(db, "select count(*)::int n from public.cop where tur = 'siparis' and veri -> 'veri' ->> 'id' = 'sp-inc-1'"))[0].n;
    await olc(db, "IPT", "I5 sipariş iptal (fişsiz → Çöp Kutusu)", { ...BEK.S0, sip: 0, kalem_say: 0, emir_say: 0, rez_say: 0, cop_kaydi: 1 }, a.sayfa,
      [`çöpteki sipariş kaydı: ${cop}`]);
    await a.tarayici.close(); await a.k.kapat(); }),
  // ── Z1 · BÖLÜNMÜŞ SİPARİŞ KALEMİ SATIŞ FİŞİNDE (dört bölüm kapanışı) ──
  // S4'te 40 bedeni iki kalem: kl-inc-40 (6, Üretim 10001) + bölünen bağsız parça (4). "Siparişten ekle" ikisini ayrı kalem getirir.
  // Eski matris hücrede yalnız ilkini gösteriyordu; ikincisi görünmeden kaydediliyordu (ANA S5: 4 girildi, 8 çıktı). Beklenen: fiş YALNIZ
  // girilen miktarı çıkarır; miktar sipariş kalemlerine sırayla (her biri en çok kendi kalanı) işlenir, aynı ürün iki kez düşmez.
  // Z1A/Z1B ilk kalemin kalanını aşar; eksi stok gürültüsü olmasın diye kopyaya 40 bedenine 4 çiftlik Sayım fişi eklenir (mamul 10).
  Z1A: () => bozulma("Z1A", "s4", async (db) => {
    mamulAcilis(db);
    const d = yeniDurum(); const a = await ac(db, d);
    yaz(`  sevk 40'tan 8 (ilk kalemin kalanı 6'yı aşar): ${await sevk(a.sayfa, 8)} · ileti: ${kisa(await iletiler(a.sayfa), 300)}`);
    await olc(db, "Z1A", "8 çift (6 + 2) tek fiş", { kars: 8, sevk: -8, mamul: 2, musteri: 800, musteri_borc: 800 }, a.sayfa);
    await kalemDenet(db, "Z1A", { "kl-inc-40": 6, bolunen: 2, "kl-inc-41": 0 }, { fis: 1, satir: 2, adet: 8 });
    await a.tarayici.close(); await a.k.kapat(); }),
  Z1B: () => bozulma("Z1B", "s4", async (db) => {
    mamulAcilis(db);
    const d = yeniDurum(); const a = await ac(db, d);
    yaz(`  1. sevk 40'tan 4: ${await sevk(a.sayfa, 4)}`);
    await iletiSifirla(a.sayfa);
    yaz(`  2. sevk 40'tan 3 (kalan: ilk kalem 2 + bölünen 4 = 6): ${await sevk(a.sayfa, 3)} · ileti: ${kisa(await iletiler(a.sayfa), 300)}`);
    await olc(db, "Z1B", "iki kısmi sevk 4 + 3", { kars: 7, sevk: -7, mamul: 3, musteri: 700, musteri_borc: 700 }, a.sayfa);
    await kalemDenet(db, "Z1B", { "kl-inc-40": 6, bolunen: 1, "kl-inc-41": 0 }, { fis: 2, satir: 3, adet: 7 });
    await a.tarayici.close(); await a.k.kapat(); }),
  // Z1C · YANIT KAYBI + YENİDEN DENEME: fis_kes sunucuda işlenir, yanıt bağlantı sıfırlamasıyla kaybolur; form hâlâ açıksa kullanıcı Kaydet'e
  // yeniden basar. Beklenen: tek satış fişi, 4 çift, karşılanan 4 (ikinci fiş / ikinci düşüm yok).
  Z1C: () => bozulma("Z1C", "s4", async (db) => {
    const d = yeniDurum(); d.fisKes = "kayip"; d.kayipSay = 1; const a = await ac(db, d);
    yaz(`  sevk 40'tan 4 (fis_kes yanıtı kaybolur): ${await sevk(a.sayfa, 4)}`);
    const formAcik = await a.sayfa.locator("[data-fis-kaydet]:visible").count();
    let tekrar = "form kapandı — kullanıcı yeniden denemedi";
    if (formAcik) { await a.sayfa.locator("[data-fis-kaydet]:visible").first().click().catch(() => {}); await a.sayfa.waitForTimeout(900);
      const ev = a.sayfa.locator("[data-fis-onay-evet]"); if (await ev.count()) await ev.first().click().catch(() => {}); await a.sayfa.waitForTimeout(5000);
      tekrar = "form açık kaldı — kullanıcı Kaydet'e yeniden bastı"; }
    yaz(`  ${tekrar} · istekler: ${d.iz.join(" | ")}`); yaz(`  ileti: ${kisa(await iletiler(a.sayfa), 400)} · defterler ${JSON.stringify(await defterler(a.sayfa))}`);
    await yenile(a.sayfa).catch(() => {}); await a.sayfa.waitForTimeout(4000);
    await olc(db, "Z1C", "yanıt kaybı + yeniden deneme (yenileme sonrası)", BEK.S5, a.sayfa);
    await kalemDenet(db, "Z1C", { "kl-inc-40": 4, bolunen: 0, "kl-inc-41": 0 }, { fis: 1, satir: 1, adet: 4 });
    await a.tarayici.close(); await a.k.kapat(); }),
  // (d) TESLİMDE YANIT KAYBI: fis_kes sunucuda işlenir, yanıt bağlantı sıfırlamasıyla kaybolur (bir kez). Beklenen: tek fiş, S3 ile aynı durum.
  D: () => bozulma("D", "s2", async (db) => {
    const d = yeniDurum(); d.fisKes = "kayip"; d.kayipSay = 1; const a = await ac(db, d); const no = await emirNo(db);
    yaz(`  teslim 4 (fis_kes yanıtı kaybolur): ${await teslim(a.sayfa, no, 4, 8000)}`);
    yaz(`  istekler: ${d.iz.join(" | ")}`); yaz(`  ileti: ${kisa(await iletiler(a.sayfa), 400)} · defterler ${JSON.stringify(await defterler(a.sayfa))}`);
    await olc(db, "D", "yanıt kaybı sonrası", BEK.S3, a.sayfa);
    // Kullanıcı sonucu görmediyse aynı teslimi yeniden dener: ikinci fiş oluşmamalı.
    const dug = await teslimHazirla(a.sayfa, no, 4);
    yaz(`  kullanıcı yeniden deniyor: teslim formu ${dug ? "var (2 çiftlik kalan atama)" : "yok"}`);
    await a.tarayici.close(); await a.k.kapat(); }),
  // (e) YAZMA SIRASINDA TARAYICI KAPANIR: E1 fis_kes sunucuda işlendi, yanıt asılı · E2 fis_kes sunucuya ulaşmadı. Yeniden açılışta kalıcı depolar
  // geri konur (bekleyen kayıt defteri). Beklenen: E1 → tek fiş, eksik yok; E2 → hiç yazılmadı ya da açılışta tam bir kez yazıldı; çift yok.
  E1: () => bozulma("E1", "s2", async (db) => kapanis(db, "E1", "asili")),
  E2: () => bozulma("E2", "s2", async (db) => kapanis(db, "E2", "dus")),
  // (f) İKİ CİHAZ: A ve B aynı emri açar, aynı atamayı (6 çift) aynı anda 4 olarak teslim alır; fis_kes istekleri bekletilip birlikte bırakılır.
  F: () => bozulma("F", "s2", async (db) => {
    const dA = yeniDurum(), dB = yeniDurum(); let birak; dA.kapi = dB.kapi = new Promise((r) => { birak = r; }); dA.fisKes = dB.fisKes = "kapi";
    const A = await ac(db, dA), B = await ac(db, dB); const no = await emirNo(db);
    const da = await teslimHazirla(A.sayfa, no, 4), dbb = await teslimHazirla(B.sayfa, no, 4);
    yaz(`  iki cihazda teslim formu: A ${!!da} · B ${!!dbb}`);
    if (da && dbb) { await Promise.all([da.click(), dbb.click()]); await bekle(2500); birak(); await bekle(9000); }
    yaz(`  istekler A: ${dA.iz.join(" | ")}`); yaz(`  istekler B: ${dB.iz.join(" | ")}`);
    yaz(`  A iletileri: ${kisa(await iletiler(A.sayfa), 400)}`); yaz(`  B iletileri: ${kisa(await iletiler(B.sayfa), 400)}`);
    yaz(`  defterler A ${JSON.stringify(await defterler(A.sayfa))} · B ${JSON.stringify(await defterler(B.sayfa))}`);
    await olc(db, "F", "iki cihaz aynı anda teslim (4 + 4 istendi)", BEK.S3, [{ ad: "A", sayfa: A.sayfa }, { ad: "B", sayfa: B.sayfa }]);
    await A.tarayici.close(); await B.tarayici.close(); await A.k.kapat(); await B.k.kapat(); }),
  // 178 GEÇİŞİ (oturum açıkken): G1 kurulur → aynı oturumda teslim · G2 aynısı, ikinci teslimin yanıtı kaybolur · G3 açıkken geri alınır, sonra
  // yeniden kurulur. Şablon 178'siz olmalı (ZINCIR_SABLON=pk174k).
  G1: () => bozulma("G1", "s2", async (db) => gecis(db, "G1")),
  G2: () => bozulma("G2", "s2", async (db) => gecis(db, "G2", { kayip: true })),
  G3: () => bozulma("G3", "s2", async (db) => gecis(db, "G3", { geriAl: true })),
  G4: () => bozulma("G4", "s2", async (db) => gecis(db, "G4", { semaBayat: true })),
  G5: () => bozulma("G5", "s2", async (db) => iptalGecis(db, "G5", { semaBayat: true })),
  G6: () => bozulma("G6", "s2", async (db) => iptalGecis(db, "G6", { ikiTeslim: true, kayip: true })),
  G7: () => bozulma("G7", "s2", async (db) => iptalGecis(db, "G7", { kurulu: true })),
  G7b: () => bozulma("G7b", "s2", async (db) => iptalGecis(db, "G7b", { kurulu: true, toplaKayip: true })),
  G8: () => bozulma("G8", "s2", async (db) => iptalGecis(db, "G8", { icHata: true })),
  K1: () => bozulma("K1", "s2", async (db) => kapiBekleyen(db, "K1")),
  K2: () => bozulma("K2", "s2", async (db) => kapiBekleyen(db, "K2", { kur178sonra: true })),
  K3: () => bozulma("K3", "s2", async (db) => kapiBekleyen(db, "K3", { kes: true })),
  K4: () => bozulma("K4", "s2", async (db) => kapiBekleyen(db, "K4", { kes: true, kur178sonra: true })),
};

async function kapanis(db, ad, kip) {
  const d = yeniDurum(); d.fisKes = kip; const a = await ac(db, d); const no = await emirNo(db);
  yaz(`  teslim 4 (fis_kes ${kip === "asili" ? "sunucuda işlenir, yanıt dönmez" : "sunucuya ulaşmaz"}): ${await teslim(a.sayfa, no, 4, 4000)}`);
  yaz(`  istekler: ${d.iz.join(" | ")}`);
  const g = await a.sayfa.evaluate(() => { const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
    return { ls, depo: { ...(window.__depo || {}) } }; });
  yaz(`  kapanış anı: defterler ${JSON.stringify(await defterler(a.sayfa))} · ileti: ${kisa(await iletiler(a.sayfa), 200)}`);
  await a.tarayici.close(); await a.k.kapat();
  await olc(db, ad, "tarayıcı kapandı (yazma yolda)", kip === "asili" ? BEK.S3 : BEK.S2, null,
    [`rezervasyon satırı: ${JSON.stringify(await q(db, "select id, uretim_no, miktar::float, tuketilen::float from public.stok_rezervasyonlari"))}`]);
  const d2 = yeniDurum(); const b = await ac(db, d2, g);
  await b.sayfa.waitForTimeout(15000);
  yaz(`  yeniden açılış (15 sn): defterler ${JSON.stringify(await defterler(b.sayfa))} · istekler ${d2.iz.join(" | ") || "-"} · yazmalar ${d2.yazmalar.filter((x) => !/rpc\/(fis_bilgi|rct_surum)/.test(x)).slice(0, 12).join(", ") || "yok"} · ileti: ${kisa(await iletiler(b.sayfa), 300)}`);
  await olc(db, ad, "yeniden açılış sonrası", kip === "asili" ? BEK.S3 : BEK.S2, b.sayfa);
  // Kullanıcı ekranda gördüğüne göre teslimi (yeniden) yapar: E1'de kalan 2 çiftlik atama görünmeli; E2'de 6 çiftlik atama hâlâ ustada.
  const dug = await teslimHazirla(b.sayfa, no, 4);
  const formMetni = dug ? kisa(await dug.locator("xpath=ancestor::div[.//table][1]").innerText(), 120) : "teslim formu yok";
  yaz(`  açılıştan sonra kartta teslim formu: ${formMetni}`);
  if (kip === "asili" && dug) { // E1: kullanıcı kalan 2 çifti teslim alır — açık kalan rezervasyon bu teslimde kapanıyor mu?
    const f = dug.locator("xpath=ancestor::div[.//table][1]"); const kutu = f.locator("tr", { hasText: "SAĞLAM" }).locator("input").first();
    await kutu.fill("2"); await kutu.blur().catch(() => {}); await b.sayfa.waitForTimeout(300); await iletiSifirla(b.sayfa); await dug.click(); await b.sayfa.waitForTimeout(6000);
    yaz(`  kullanıcı kalan 2 çifti teslim aldı: istekler ${d2.iz.join(" | ") || "-"} · ileti ${kisa(await iletiler(b.sayfa), 300)}`);
    await olc(db, ad, "kalan 2 teslim sonrası (emir tamam)", BEK.S4, b.sayfa,
      [`rezervasyon satırı: ${JSON.stringify(await q(db, "select id, uretim_no, miktar::float, tuketilen::float from public.stok_rezervasyonlari"))}`]); }
  if (kip === "dus" && dug) { await dug.click(); await b.sayfa.waitForTimeout(6000);
    yaz(`  kullanıcı teslimi yeniden yaptı: istekler ${d2.iz.join(" | ")} · ileti ${kisa(await iletiler(b.sayfa), 300)}`);
    await olc(db, ad, "yeniden teslim sonrası", BEK.S3, b.sayfa); }
  await b.tarayici.close(); await b.k.kapat();
}

// (c) MÜŞTERİ İADESİ — uygulamada satış iadesi için ayrı fiş türü yok (Cari kartında yalnız "Alış Fişi" / "Satış Fişi"); doldurulmuş görüntüde
// ölçülür: ekranda iade yolu aranır, bulunamazsa nedeni yazılır.
async function musteriIadesi(db) {
  const d = yeniDurum(); const a = await ac(db, d); const s = a.sayfa;
  await O.modulAc(s, "Cari"); await s.waitForTimeout(900);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Müşteri\s*\(/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
  await s.waitForTimeout(500);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /İnceleme Müşteri/.test(x.textContent) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
  await s.waitForTimeout(1200);
  const fisTurleri = await s.locator("[data-cari-fis-ac]:visible").evaluateAll((x) => x.map((e) => e.getAttribute("data-cari-fis-ac")));
  const iadeMetni = await s.evaluate(() => [...document.querySelectorAll("button, [data-sag-tik]")].filter((x) => x.offsetParent && /iade/i.test(x.textContent)).map((x) => x.textContent.trim().slice(0, 40)));
  yaz(`  müşteri kartında fiş türleri: ${JSON.stringify(fisTurleri)} · "iade" geçen düğme: ${JSON.stringify(iadeMetni)}`);
  // Satış fişinin sağ tık menüsünde iade var mı (Fişler)?
  await O.modulAc(s, "Fişler"); await s.waitForTimeout(1200);
  const sf = ((await q(db, "select id from public.stk_fis where tur = 'Satış' order by id limit 1"))[0] || {}).id;
  await O.sagTikAc(s, `[data-fis-kart="${sf}"]`); await s.waitForTimeout(400);
  const menu = await s.locator("[data-sag-tik-menusu] [data-sag-tik]").evaluateAll((x) => x.map((e) => `${e.getAttribute("data-sag-tik")}:${e.textContent.trim().slice(0, 30)}`));
  await s.keyboard.press("Escape");
  yaz(`  Fişler › ${sf} sağ tık menüsü: ${JSON.stringify(menu)}`);
  await iadeAlis(s, db);
  await a.tarayici.close(); await a.k.kapat();
}
// İade yerine geçen ekran yolu: müşteri kartından "Alış Fişi" (müşteriden 1 çift 40 geri alınır, 100 TRY) — sipariş bağı olmadan.
async function iadeAlis(s, db) {
  await O.modulAc(s, "Cari"); await s.waitForTimeout(900);
  for (let i = 0; i < 3 && !(await s.locator('[data-cari-fis-ac="Alış"]:visible').count()); i++) {
    await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /İnceleme Müşteri/.test(x.textContent) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await s.waitForTimeout(1000); }
  const ac_ = s.locator('[data-cari-fis-ac="Alış"]:visible'); if (!(await ac_.count())) { yaz("  iade (alış fişi): düğme yok"); return; }
  await ac_.first().click(); await s.waitForTimeout(1200);
  const urun = s.locator("[data-urun-arama]:visible").first(); await urun.click(); await urun.fill("İnceleme Bot"); await s.waitForTimeout(600);
  const oneri = s.locator('[data-urun-secenek], [data-aramali-oneri]').filter({ hasText: "İnceleme Bot" });
  const on = await oneri.count(); if (on) await oneri.first().dispatchEvent("mousedown"); else await urun.press("Enter");
  await s.waitForTimeout(800);
  const alanlar = await s.evaluate(() => [...document.querySelectorAll("input, select")].filter((x) => x.offsetParent).map((x) => [...x.attributes].map((a) => a.name).filter((n) => n.startsWith("data-")).join(",")).filter(Boolean));
  yaz(`  iade (alış fişi) formu: ürün önerisi ${on} · görünen veri alanları ${JSON.stringify([...new Set(alanlar)]).slice(0, 400)}`);
  // Renk / beden matrisi: 40 kutusuna 1, birim fiyat 100.
  // Renk kutusu datalist'li: tam ad yazılır (seçenek etiketi).
  const renk = s.locator("[data-renk-arama]:visible").first();
  if (await renk.count()) { await renk.fill("1054 - Siyah/Vizon Yılan"); await s.waitForTimeout(500); }
  const m40 = s.locator('[data-kalem-miktar="40"]:visible'); if (await m40.count()) await m40.first().fill("1");
  const fiyat = s.locator("[data-kalem-fiyat]:visible"); if (await fiyat.count()) await fiyat.first().fill("100");
  const ekle = s.locator("[data-kalem-grup] button:visible", { hasText: "Ekle" }); if (await ekle.count()) { await ekle.first().click(); await s.waitForTimeout(600); }
  const satir = await s.locator("[data-fis-miktar]:visible").evaluateAll((x) => x.map((e) => `${e.getAttribute("data-fis-miktar")}=${e.value}`));
  yaz(`  iade (alış fişi) satırları: ${JSON.stringify(satir)}`);
  if (satir.length) { await s.locator("[data-fis-kaydet]:visible").first().click(); await s.waitForTimeout(900);
    const ev = s.locator("[data-fis-onay-evet]"); if (await ev.count()) await ev.first().click(); await s.waitForTimeout(4000); }
  yaz(`  ileti: ${kisa(await iletiler(s), 300)}`);
  await olc(db, "C", "müşteri iadesi (alış fişi, 1 çift × 100)", { mamul: r2((S5O ? S5O.mamul : 2) + 1), kars: S5O ? S5O.kars : 4, musteri: r2((S5O ? S5O.musteri_borc : 400) - 100), musteri_borc: S5O ? S5O.musteri_borc : 400, musteri_alacak: 100, deri: 17 }, s,
    ["alış fişi siparişe bağlı değil: karşılanan değişmez (iade siparişi açmaz) — beklenen bu varsayımla; S5'in gerçekleşen değerlerinden"]);
}

(async () => {
  yaz(`zincir-dort-bolum · istemci ${(fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1]} · şablon ${SABLON} · R ${psql(SABLON, ["-Atc", "select public.rct_surum()"]).trim()} · teslim kapısı açık değil (TESLIM_KAPISI=1: yalnız fiş defteri yolu)`);
  const sira = SECIM.includes("ANA") ? ["ANA", ...SECIM.filter((x) => x !== "ANA")] : SECIM;
  // Geliştirme / yeniden koşu: ANA seçilmezse ZINCIR_ONCEKI=<önceki koşunun öneki> (ZINCIR_TUT=1 ile saklanmış) anlık görüntüleri kullanılır.
  if (!SECIM.includes("ANA") && process.env.ZINCIR_ONCEKI) { for (const g of ["s1", "s2", "s3", "s4", "s5"]) GORUNTU[g] = `${process.env.ZINCIR_ONCEKI}_g_${g}`;
    GORUNTU.s6 = `${process.env.ZINCIR_ONCEKI}_ana`;
    S5O = (await q(GORUNTU.s5, OLCUM_SQL))[0]; }
  for (const S of sira) {
    if (!SENARYO[S]) { yaz(`bilinmeyen senaryo ${S}`); continue; }
    try { await SENARYO[S](); } catch (e) { yaz(`  ${S} HATA: ${e.message.split("\n")[0]}`); SONUC.push([S, "-", `HATA ${kisa(e.message, 120)}`]); }
    for (const a of [...ACIK]) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); }
  }
  yaz("\n══ ÖZET ══");
  for (const [s1, s2, s3] of SONUC) yaz(`  ${s1.padEnd(4)} │ ${s2.padEnd(52)} │ ${s3}`);
  yaz(`\nSONUÇ: ${gecen} denetim geçti · ${kalan} kaldı · ${olculemeyen} ölçülemedi (geçti sayılmadı)`);
  if (!process.env.ZINCIR_TUT) { const dbs = psql("postgres", ["-Atc", `select datname from pg_database where datname like '${ONEK}%'`]).split("\n").filter(Boolean);
    for (const x of dbs) { try { psql("postgres", ["-qc", `drop database if exists ${x} with (force)`]); } catch (e) { yaz(`  silinemedi: ${x}`); } } }
  process.exit(0);
})();
