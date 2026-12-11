// 199 SUNUCU SINAMASI — üretim silme koruması (stok-v2/guvenlik/199-uretim-silme-koruma-uygula.sql), yerel PostgreSQL.
// Her senaryo zincir anlık görüntüsünün (ZINCIR_ONCEKI_g_s1..s4) taze kopyasında koşar:
//   s1 — üretim planlandı, hiç iş verilmedi, fiş yok      → silinebilmeli
//   s2 — bir adım personele verildi (6 adet), teslim yok   → KR159; "İş vermeyi iptal et" (196) sonrası silinebilmeli
//   s3 — 4 adet teslim alındı (fiş ÜRT-…001), 2 adet verildi → KR158; teslim ÖNCEDEN geri alınıp işler kaldırılınca silinir (P5)
//   s4 — üretim tamamlandı, mamul stoğa eklendi            → KR158
// Üç silme yolu ölçülür: uretim_sil (12), uretim_plan_geri_al (174, istemcinin bugünkü yolu), doğrudan REST DELETE (eski istemci).
// Oturum: Yönetici JWT'si (ali@atolye.local, rolü her yetkiyi geçer) — kural "Yönetici dahil" olduğu için en güçlü hesapla sınanır.
// Eşzamanlılık dört sırada (P8–P11): iş verme önce / silme önce × iş verme (alt_yaz) / teslim (fis_kes); "sahipsiz" ölçümü bütün
// veritabanında var olmayan üretime bağlı atama / fiş / stok / cari hareketi sayar. P12: JWT muafiyeti uygulamanın rolleriyle aşılamıyor.
// P13: aynı işlemde iptal + silme (savepoint RELEASE / ROLLBACK TO dahil) korumayı aşamıyor; işaretsiz kontrol işaretin gerekliliğini gösterir.
// Ret senaryolarında ölçümün TAMAMI (üretim, atamalar, fiş/hareket iptal durumu, öteki tablolar) değişmemeli.
// Kullanım: KOPRU_PG=<pg modülü> node test/inceleme/claude-199-sunucu.js [SENARYO,...]   (ZINCIR_ONCEKI=zincir_3369 öntanımlı; kimlikler
//   görüntüden okunur, bkz. KİMLİKLER)
"use strict";
const path = require("path");
const { execFileSync } = require("child_process");
const { Client } = require(process.env.KOPRU_PG || "pg");

const KOK = path.resolve(__dirname, "..", "..");
const ONCEKI = process.env.ZINCIR_ONCEKI || "zincir_3369";
const UYGULA = path.join(KOK, "stok-v2/guvenlik/199-uretim-silme-koruma-uygula.sql");
const GERI_AL = path.join(KOK, "stok-v2/guvenlik/199-uretim-silme-koruma-geri-al.sql");
const IS_IPTAL = path.join(KOK, "stok-v2/guvenlik/196-is-verme-iptal-uygula.sql");
const YONETICI = "ali@atolye.local";
const psql = (db, args) => execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-d", db, ...args], { stdio: "pipe" }).toString();
// KİMLİKLER (11 Aralık, 208 turu): sabit yazılıydı (zincir_3369 görüntüsü). Zincir her yeniden koşulduğunda kimlikler değişir; elle
// uyarlanmış kopyalar tutmak yerine görüntüden okunur — s1'de tek üretim, s2'de tek atama, s3'te tek geçerli teslim fişi olmalı (değilse
// sınama durur: hangi kaydın sınandığı belirsiz kalmasın). EMIR / ATAMA2 / FIS3 ortam değişkeniyle elle de verilebilir.
const tek = (db, sql, ad) => { const v = psql(db, ["-XAtqc", sql]).trim().split("\n").filter(Boolean);
  if (v.length !== 1) throw new Error(`${db}: ${ad} tek değil (${v.length}) — EMIR / ATAMA2 / FIS3 ile verin`); return v[0]; };
const EMIR = process.env.EMIR || tek(`${ONCEKI}_g_s1`, "select id from public.uretim", "üretim");
const ATAMA2 = process.env.ATAMA2 || tek(`${ONCEKI}_g_s2`, `select id from public.uretim_atamalari where uretim_id = '${EMIR}'`, "s2 ataması");
const FIS3 = process.env.FIS3 || tek(`${ONCEKI}_g_s3`, `select id from public.stk_fis where uretim_id = '${EMIR}' and not iptal`, "s3 teslim fişi");
const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
const SONUC = [];

function kopya(ad, kaynak, dosyalar = [UYGULA]) {
  const db = `s199_${ad.toLowerCase()}`;
  psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]);
  psql("postgres", ["-qc", `create database ${db} template ${ONCEKI}_g_${kaynak}`]);
  // EK_SQL (":" ile ayrılmış, depo köküne göre): birleşik adayda (1.744.435) renk açı tablosu (urun-renk-gorselleri.sql) da kuruluyken
  // aynı sonuçları göstermek için; 199'dan ÖNCE kurulur (canlıdaki sıra bağımsız; ikisi ortak nesne paylaşmaz). Boşsa eskisi gibi.
  for (const f of (process.env.EK_SQL || "").split(":").filter(Boolean)) psql(db, ["-v", "ON_ERROR_STOP=1", "-q", "-f", path.join(KOK, f)]);
  for (const f of dosyalar) psql(db, ["-v", "ON_ERROR_STOP=1", "-q", "-f", f]);
  return db;
}
async function baglan(db) { const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect(); return c; }
async function q(c, sql, deg) { return (await c.query(sql, deg)).rows; }

const OLCU_SQL = `select
  (select count(*)::int from public.uretim where id = '${EMIR}') uretim,
  (select count(*)::int from public.uretim_atamalari where uretim_id = '${EMIR}') atama,
  (select count(*)::int from public.stk_fis where uretim_id = '${EMIR}' and iptal) fis_iptal,
  (select count(*)::int from public.stk_fis where uretim_id = '${EMIR}' and not iptal) fis_gecerli,
  (select count(*)::int from public.stk_hareket where uretim_id = '${EMIR}' and not iptal) stk_gecerli,
  (select count(*)::int from public.car_hareket where uretim_id = '${EMIR}' and not iptal) car_gecerli,
  (select md5(coalesce(string_agg(x, '|' order by x), '')) from (
     select 'h' || id || iptal::text || miktar::text x from public.stk_hareket
     union all select 'c' || id || iptal::text || tutar::text from public.car_hareket
     union all select 'r' || id || miktar::text || coalesce(tuketilen, 0)::text from public.stok_rezervasyonlari
     union all select 'f' || id || iptal::text from public.stk_fis
     union all select 'u' || id || surum::text from public.uretim
     union all select 'a' || id || coalesce(verildi_mi, false)::text || coalesce(tamamlandi_mi, false)::text from public.uretim_atamalari
     union all select 'k' || id || miktar::text || coalesce(planlama::text, '') from public.siparis_kalemleri) z) yan_etki`;
const olc = async (c) => (await q(c, OLCU_SQL))[0];
const kisa = (r) => `üretim ${r.uretim} · atama ${r.atama} · fiş geçerli/iptal ${r.fis_gecerli}/${r.fis_iptal} · stok hrk ${r.stk_gecerli} · cari hrk ${r.car_gecerli} · yan etki ${String(r.yan_etki).slice(0, 8)}`;
const ayni = (x, y) => JSON.stringify(x) === JSON.stringify(y);
function denetle(ad, kosul, metin) { SONUC.push([ad, metin, kosul ? "GEÇTİ" : "KALDI"]); yaz(`  ${kosul ? "✓" : "✗"} ${metin}`); }
const sonucMetni = (s) => (s.ok ? `TAMAM ${JSON.stringify(s.r).slice(0, 160)}` : `RET ${s.kod}: ${s.ileti}`);

// Bir işlemi Yönetici oturumuyla (JWT + güncel sürüm başlığı) çalıştırır; başarılıysa commit, değilse rollback.
async function oturumla(c, sql, deg, eposta = YONETICI) {
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
    [JSON.stringify({ email: eposta, role: "authenticated" }), JSON.stringify({ "x-atolye-surum": "9.999.999" })]);
  try { const r = await q(c, sql, deg); await c.query("commit"); return { ok: true, r: r[0] ? Object.values(r[0])[0] : null }; }
  catch (e) { await c.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
const uretimSil = (c) => oturumla(c, "select public.uretim_sil($1::jsonb) r", [JSON.stringify({ id: EMIR, sebep: "199 sınama" })]);
// İstemcinin gönderdiği gibi: bu üretime bağlı kalemlerin önceki hâli + bağı boşaltılmış yeni satırları (076 planKalemFarki'nin karşılığı).
async function planGeriAl(c, istek) {
  const k = await q(c, "select jsonb_build_object('id', id, 'miktar', miktar, 'karsilanan', karsilanan, 'referansNo', planlama ->> 'referansNo') once,"
    + " to_jsonb(s) || '{\"planlama\": null}'::jsonb satir from public.siparis_kalemleri s where planlama ->> 'referansNo' = '10001'");
  return oturumla(c, "select public.uretim_plan_geri_al($1::jsonb) r", [JSON.stringify({ istek, id: EMIR, uretimNo: "10001", sebep: "Üretim 10001 silindi",
    kalemOnce: k.map((x) => x.once), kalemSatirlari: k.map((x) => x.satir), kalemSil: [] })]);
}
const restSil = (c) => oturumla(c, "with d as (delete from public.uretim where id = $1 returning id) select count(*)::int n from d", [EMIR]);

// "Teslimi geri al"ın sunucu karşılığı: fiş AYRI, commit edilmiş bir işlemde iptal edilir.
const teslimOncedenGeriAl = (c) => oturumla(c, "select public.fis_iptal_toplu($1::jsonb) r", [JSON.stringify({ fisler: [FIS3], sebep: "Teslimi geri al (sınama)" })]);
// Açık işleri ve teslim bayraklarını kaldır (ekranda "Teslimi geri al" + "İş vermeyi iptal et"in bıraktığı hâl; sunucu sınamasında elle).
async function isleriTemizle(c) {
  await c.query("delete from public.uretim_atamalari where uretim_id = $1", [EMIR]);
  await c.query("update public.uretim set proses_ilerleme = (select jsonb_agg(e - 'atamalar' || jsonb_build_object('verildiMi', false, 'tamamlandiMi', false)) from jsonb_array_elements(proses_ilerleme) e) where id = $1", [EMIR]);
}

// Üç yolun üçü de reddetmeli, her birinden sonra hiçbir şey değişmemiş olmalı.
async function ucYolRet(ad, c, kod) {
  const once = await olc(c); yaz(`  önce: ${kisa(once)}`);
  for (const [yol, f] of [["uretim_sil", () => uretimSil(c)], ["uretim_plan_geri_al", () => planGeriAl(c, `ist-${ad}`)], ["REST DELETE", () => restSil(c)]]) {
    const s = await f(); yaz(`  ${yol}: ${sonucMetni(s)}`);
    denetle(ad, !s.ok && s.kod === kod && ayni(once, await olc(c)), `${yol} → ${kod}, hiçbir kayıt değişmedi (fişler iptal EDİLMEDİ)`);
  }
}


// AÇIK İŞLEM: oturum kurulur, SQL çalışır, COMMIT EDİLMEZ (yarış sınaması için). Hata olursa işlem geri alınır.
async function acik(c, sql, deg, claims = { email: YONETICI, role: "authenticated" }, rol = null) {
  await c.query("begin");
  if (rol) await c.query(`set local role ${rol}`);
  await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
    [claims === null ? "" : JSON.stringify(claims), JSON.stringify({ "x-atolye-surum": "9.999.999" })]);
  try { const r = await q(c, sql, deg); return { ok: true, r: r[0] ? Object.values(r[0])[0] : null }; }
  catch (e) { await c.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
const SIL_SQL = {
  uretim_sil: ["select public.uretim_sil($1::jsonb) r", () => [JSON.stringify({ id: EMIR, sebep: "199 yarış" })]],
  "REST DELETE": ["with d as (delete from public.uretim where id = $1 returning id) select count(*)::int n from d", () => [EMIR]],
};
// İş verme: istemcinin yolu alt_yaz (uretim_atamalari satırı; önce üretim satırına KEY SHARE alır).
const IS_VER_SQL = "select public.alt_yaz($1::jsonb) r";
const isVerYuk = (id) => [JSON.stringify({ uretim_atamalari: { satirlar: [{ id, uretim_id: EMIR, proses: "Üretim", personel_id: "zc-usta", miktar: 3, verildi_mi: true, tamamlandi_mi: false }] } })];
// Teslim: istemcinin yolu fis_kes — s3'teki gerçek teslim fişinin (FIS3) satırlarıyla aynı yük (tüketim, mamul girişi, işçilik).
// TESLIM_YOLU=rez (11 Aralık, 208 turu): teslim istemcinin rezervasyonlu yoluyla (fis_kes_rez, 178/206) — s1'deki tek rezervasyonun
// 3 m tüketimi yükte. Öntanımlı sade fis_kes. (Önceden ayrı elle uyarlanmış kopya claude-199-rez.js ile ölçülüyordu; ham/s199-rez-206a.)
const REZ_YOLU = process.env.TESLIM_YOLU === "rez";
const REZ1 = REZ_YOLU ? (process.env.REZ || tek(`${ONCEKI}_g_s1`, "select id from public.stok_rezervasyonlari", "s1 rezervasyonu")) : null;
const teslimYuk = (ek) => [JSON.stringify({ ...(REZ_YOLU ? { rez: [{ id: REZ1, once: 0, sonra: 3 }], rezFisler: [] } : {}), istek: `ist-teslim-${ek}`, fis: { aile: "stok", onek: "ÜRT", tur: "Üretim", kaynak: "Üretim", uretimId: EMIR, cariId: "zc-usta", tutar: 20,
    ek: { proses: "Üretim", uretimFisAdi: "10001-Üretim", receteTuketimi: true } },
  stok: { satirlar: [
    { id: `hrk-${ek}-t`, urunId: "zc-deri", renkId: "r-siyah", miktar: -3, kaynak: "Üretim", uretimId: EMIR,
      ek: { receteMiktar: 0.5, receteProses: "Üretim", receteUrunId: "inc-bot", uretimFisAdi: "10001-Üretim", receteSatirId: "rs-zc-1" } },
    { id: `hrk-${ek}-g`, urunId: "inc-bot", renkId: "k-1054", olcuId: "b-40", miktar: 4, kaynak: "Üretim", uretimId: EMIR, ek: { uretimFisAdi: "10001-Üretim-Giriş" } }] },
  cari: { satirlar: [{ id: `hrk-${ek}-c`, cari_id: "zc-usta", yon: "Alacak", tutar: 20, tarih: "2026-12-07", defter: "Genel", uretim_id: EMIR,
    aciklama: "işçilik", ek: { islemTipi: "İşçilik", uretimFisAdi: "10001-Üretim-İşçilik" } }] } })];
const TESLIM_SQL = REZ_YOLU ? "select public.fis_kes_rez($1::jsonb) r" : "select public.fis_kes($1::jsonb) r";
// SAHİPSİZ KAYIT: var olmayan üretime bağlı atama / fiş / stok / cari hareketi (bütün veritabanında, yalnız bu emir değil).
const SAHIPSIZ_SQL = `select
  (select count(*)::int from public.uretim_atamalari a where not exists (select 1 from public.uretim u where u.id = a.uretim_id)) atama,
  (select count(*)::int from public.stk_fis f where f.uretim_id is not null and not f.iptal and not exists (select 1 from public.uretim u where u.id = f.uretim_id)) fis,
  (select count(*)::int from public.stk_hareket h where h.uretim_id is not null and not h.iptal and not exists (select 1 from public.uretim u where u.id = h.uretim_id)) stk,
  (select count(*)::int from public.car_hareket h where h.uretim_id is not null and not h.iptal and not exists (select 1 from public.uretim u where u.id = h.uretim_id)) car`;
const sahipsiz = async (c) => (await q(c, SAHIPSIZ_SQL))[0];
// COMMIT ertelenmiş denetimleri de çalıştırır (ör. KR150, fis_satirsiz_denetle); commit'te düşen işlem de "ret" sayılır.
async function kapat(c, s) { try { await c.query("commit"); return s; } catch (e) { await c.query("rollback").catch(() => {}); return { ok: false, kod: e.code, ileti: `commit: ${e.message}` }; } }
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
// İki bağlantılı yarış: ilk işlem açık (commit edilmemiş) tutulurken ikinci başlatılır; ikincinin beklediği ölçülür, sonra ilk commit edilir.
async function yaris(db, ilk, ikinci) {
  const a = await baglan(db); const b = await baglan(db);
  const s1 = await acik(a, ilk[0], ilk[1]);
  let bitti = false; const soz = acik(b, ikinci[0], ikinci[1]).then(async (s) => { bitti = true; return s.ok ? kapat(b, s) : s; });
  await bekle(800); const bekliyor = !bitti;
  const s1k = s1.ok ? await kapat(a, s1) : s1;
  const s2 = await soz; const son = await olc(a); const yetim = await sahipsiz(a);
  await a.end(); await b.end();
  return { s1: s1k, s2, bekliyor, son, yetim };
}

const SENARYO = {
  // ÖNCE (199 kurulu değil) — bugünkü davranışın kanıtı: Yönetici tamamlanmış üretimi tek çağrıyla siler, fişler iptal edilir.
  // ÖNKOŞUL DÜZELTMESİ (11 Aralık, 208 turu): zincir görüntüleri 199 KURULU veritabanından alınır; eski hâli (kopya(…, [])) bu yüzden
  // 199'lu kopyada koşuyor, KR158 alıp "kaldı" diyordu (ham/s199-205 · s199-206 · s199-206a — kayıtta duruyor). Artık kopyada önce 199
  // geri alma dosyası çalışır ve ölçümden önce iki tetikleyicinin GERÇEKTEN yok olduğu doğrulanır; değilse senaryo önkoşuldan kalır.
  ONCE: async () => {
    const db = kopya("once", "s4", [GERI_AL]); const c = await baglan(db);
    const t = (await q(c, "select count(*)::int n from pg_trigger where tgname in ('a_uretim_hareketli_silme_koru', 'uretim_iptal_isaret')"))[0].n;
    yaz(`  önkoşul: 199 tetikleyicisi ${t} (0 olmalı)`);
    if (t !== 0) { denetle("ONCE", false, "önkoşul: kopyada 199 hâlâ kurulu — ÖNCE ölçümü yapılmadı"); await c.end(); return; }
    const once = await olc(c); yaz(`  önce: ${kisa(once)}`);
    const s = await uretimSil(c); yaz(`  uretim_sil (199 YOK): ${sonucMetni(s)}`);
    const son = await olc(c); yaz(`  sonra: ${kisa(son)}`);
    denetle("ONCE", s.ok && son.uretim === 0 && son.fis_gecerli === 0 && son.fis_iptal === 2, "199 yokken tamamlanmış üretim silindi, 2 fiş iptal edildi (korunacak durum)");
    await c.end(); },
  // s1: hiç iş verilmemiş → silinir (yanlış açılmış üretim temizlenebilmeli).
  P1: async () => {
    for (const [yol, f] of [["uretim_sil", uretimSil], ["uretim_plan_geri_al", (c) => planGeriAl(c, "ist-p1")], ["REST DELETE", restSil]]) {
      const db = kopya(`p1_${yol.split(" ")[0].replace(/[^a-z_]/gi, "")}`, "s1"); const c = await baglan(db);
      const s = await f(c); const son = await olc(c); yaz(`  ${yol}: ${sonucMetni(s)} · sonra: ${kisa(son)}`);
      denetle("P1", s.ok && son.uretim === 0, `iş verilmemiş üretim ${yol} ile silindi`);
      await c.end();
    }
  },
  // s2: verilmiş iş → KR159; 196 ile iş geri alınınca silinir.
  P2: async () => {
    const db = kopya("p2", "s2", [UYGULA, IS_IPTAL]); const c = await baglan(db);
    await ucYolRet("P2", c, "KR159");
    const iptal = await oturumla(c, "select public.is_verme_iptal($1::jsonb) r", [JSON.stringify({ istek: "ist-p2-iptal", uretimId: EMIR, proses: "Üretim",
      atamaId: ATAMA2, once: { miktar: 6, personelId: "zc-usta", tamirMi: false } })]);
    yaz(`  İş vermeyi iptal et (196): ${sonucMetni(iptal)}`);
    const ara = await olc(c); yaz(`  iptal sonrası: ${kisa(ara)}`);
    denetle("P2", iptal.ok && ara.atama === 0, "iş verme iptal edildi (atama yok)");
    const s = await planGeriAl(c, "ist-p2-sil"); const son = await olc(c); yaz(`  uretim_plan_geri_al: ${sonucMetni(s)} · sonra: ${kisa(son)}`);
    denetle("P2", s.ok && son.uretim === 0, "iş geri alındıktan sonra üretim silindi");
    await c.end(); },
  // s3: teslim alınmış (kısmi) → KR158 her yolda; fiş iptal edilmez.
  P3: async () => { const db = kopya("p3", "s3"); const c = await baglan(db); await ucYolRet("P3", c, "KR158"); await c.end(); },
  // s4: tamamlanmış, stoğa eklenmiş → KR158 her yolda.
  P4: async () => { const db = kopya("p4", "s4"); const c = await baglan(db); await ucYolRet("P4", c, "KR158"); await c.end(); },
  // P5 — 9 Aralık kararı: teslim ÖNCEDEN (ayrı işlemde) geri alınmış ve açık işler kaldırılmışsa üretim silinir; iptal edilmiş fiş iz
  // olarak kalır. (BEKLENTİ BİLİNÇLİ OLARAK TERSİNE ÇEVRİLDİ: 0661304–a5ed96b'de bu senaryo eski davranışı — KR158 — ölçüyordu.)
  // Hazırlık sunucu düzeyinde: fiş fis_iptal_toplu ile ayrı işlemde iptal, atamalar / JSON elle temizlenir. Gerçek ekran yolu
  // ("Teslimi geri al → İş vermeyi iptal et → Üretimi sil") ayrıca claude-199-ekran.js'te.
  P5: async () => {
    for (const [yol, f] of [["uretim_sil", uretimSil], ["uretim_plan_geri_al", (c) => planGeriAl(c, "ist-p5")], ["REST DELETE", restSil]]) {
      const db = kopya(`p5_${yol.split(" ")[0].replace(/[^a-z_]/gi, "")}`, "s3"); const c = await baglan(db);
      const g = await teslimOncedenGeriAl(c); await isleriTemizle(c);
      const once = await olc(c); yaz(`  ${yol} · teslim geri alındı (ayrı işlem): ${sonucMetni(g)} · önce: ${kisa(once)}`);
      const s = await f(c); const son = await olc(c); yaz(`  ${yol}: ${sonucMetni(s)} · sonra: ${kisa(son)}`);
      denetle("P5", g.ok && once.fis_gecerli === 0 && once.fis_iptal === 1 && s.ok && son.uretim === 0 && son.fis_iptal === 1,
        `önceden iptal edilmiş fiş tek başına engellemedi → ${yol} sildi; iptal fiş iz olarak kaldı`);
      await c.end();
    }
  },
  // P5b — teslim önceden geri alınmış ama AÇIK İŞ duruyor (verilmiş, teslim alınmamış atama) → KR159 her yolda, hiçbir şey değişmez.
  P5b: async () => {
    const db = kopya("p5b", "s3"); const c = await baglan(db);
    const g = await teslimOncedenGeriAl(c);
    await c.query("update public.uretim_atamalari set tamamlandi_mi = false where uretim_id = $1", [EMIR]);
    yaz(`  teslim geri alındı (ayrı işlem): ${sonucMetni(g)}; atamalar açık kaldı`);
    await ucYolRet("P5b", c, "KR159"); await c.end(); },
  // P13 — KORUMAYI AYNI İŞLEMDE AŞMA DENEMELERİ. Hazırlık: fiş GEÇERLİ, başka hiçbir teslim izi yok (atamalar / JSON temiz) — böylece
  // reddi yalnız fiş / hareket denetimi verebilir; "tamamlanmış adım" gibi başka bir iz sonucu örtmez.
  P13: async () => {
    const db = kopya("p13", "s3"); const c = await baglan(db); await isleriTemizle(c);
    const once = await olc(c); yaz(`  hazırlık: ${kisa(once)}`);
    const IPTAL = ["select public.fis_iptal_toplu($1::jsonb) r", [JSON.stringify({ fisler: [FIS3], sebep: "P13" })]];
    const DEL = "delete from public.uretim where id = '" + EMIR + "'";
    const ISARET = "select coalesce(nullif(current_setting('uretim.bu_islemde_iptal', true), ''), '[]') x";
    const adimlar = [
      ["a) iptal yok, REST DELETE", []],
      ["b) aynı işlemde fis_iptal_toplu → REST DELETE", [IPTAL, [ISARET]]],
      ["c) SAVEPOINT içinde iptal, RELEASE → REST DELETE", [["savepoint s"], IPTAL, ["release savepoint s"], [ISARET]]],
      ["d) SAVEPOINT içinde iptal, ROLLBACK TO SAVEPOINT → REST DELETE", [["savepoint s"], IPTAL, ["rollback to savepoint s"], [ISARET]]],
      ["e) aynı işlemde iki ayrı ifade: iptal, sonra uretim_sil", [IPTAL, ["select public.uretim_sil($1::jsonb) r", [JSON.stringify({ id: EMIR, sebep: "P13" })]]]],
    ];
    for (const [ad, on] of adimlar) {
      await c.query("begin");
      await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
        [JSON.stringify({ email: YONETICI, role: "authenticated" }), JSON.stringify({ "x-atolye-surum": "9.999.999" })]);
      let isaret = "", hata = null;
      try {
        for (const [sql, deg] of on) { const r = await q(c, sql, deg); if (sql === ISARET) isaret = r[0].x; }
        if (!ad.startsWith("e")) await c.query(DEL);
      } catch (e) { hata = e; }
      await c.query("rollback");
      yaz(`  ${ad}: ${hata ? `RET ${hata.code}: ${hata.message.slice(0, 110)}` : "TAMAM (silindi — geri alındı)"}${isaret ? ` · işaret ${isaret}` : ""}`);
      denetle("P13", hata && hata.code === "KR158" && ayni(once, await olc(c)), `${ad} → KR158, hiçbir kayıt değişmedi`);
    }
    // Ayrım işarete dayanıyor mu? İşaret tetikleyicileri kaldırılmış kopyada aynı (e) yolu silmeyi GEÇİRİYOR — yani ret işaretin eseri.
    const db2 = kopya("p13_isaretsiz", "s3"); const c2 = await baglan(db2); await isleriTemizle(c2);
    for (const t of ["stk_fis", "stk_hareket", "car_hareket"]) await c2.query(`drop trigger uretim_iptal_isaret on public.${t}`);
    const s = await uretimSil(c2); const son = await olc(c2);
    yaz(`  kontrol — işaret tetikleyicileri YOK, uretim_sil: ${sonucMetni(s)} · sonra: ${kisa(son)}`);
    denetle("P13", s.ok && son.uretim === 0, "kontrol: işaret olmasaydı uretim_sil kendi iptaliyle geçerli teslimi silerdi (işaret gerekli)");
    await c.end(); await c2.end(); },
  // SQL Editor / bakım oturumu (JWT yok) muaf — 12 korumalarıyla aynı.
  P6: async () => {
    const db = kopya("p6", "s4"); const c = await baglan(db);
    const s = await q(c, "select public.uretim_sil($1::jsonb) r", [JSON.stringify({ id: EMIR, sebep: "bakım" })]).then((x) => ({ ok: true, r: x[0].r }), (e) => ({ ok: false, kod: e.code, ileti: e.message }));
    const son = await olc(c); yaz(`  JWT yok: ${sonucMetni(s)} · sonra: ${kisa(son)}`);
    denetle("P6", s.ok && son.uretim === 0, "JWT'siz bakım oturumu muaf (bilinçli elle temizlik)");
    await c.end(); },
  // Geri al: tetikleyici kalkınca 199 öncesi davranış döner.
  P7: async () => {
    const db = kopya("p7", "s4", [UYGULA, GERI_AL]); const c = await baglan(db);
    const t = await q(c, "select count(*)::int n from pg_trigger where tgname in ('a_uretim_hareketli_silme_koru', 'uretim_iptal_isaret')");
    const s = await uretimSil(c); const son = await olc(c); yaz(`  geri al sonrası tetikleyici ${t[0].n} · uretim_sil: ${sonucMetni(s)} · sonra: ${kisa(son)}`);
    denetle("P7", t[0].n === 0 && s.ok && son.uretim === 0, "geri al: tetikleyici yok, 199 öncesi davranış");
    await c.end(); },
  // EŞZAMANLILIK: A iş verir (atama ekler, commit etmeden), B siler → B bekler; A commit → B KR159.
  P8: async () => {
    const db = kopya("p8", "s1"); const a = await baglan(db); const b = await baglan(db);
    await a.query("begin");
    await a.query("insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, miktar, verildi_mi, tamamlandi_mi) values ('atama-p8', $1, 'Üretim', 'zc-usta', 3, true, false)", [EMIR]);
    let bitti = false; const bSoz = uretimSil(b).then((s) => { bitti = true; return s; });
    await new Promise((r) => setTimeout(r, 800));
    const bekliyor = !bitti; yaz(`  B silme A'nın işlemi açıkken bekliyor: ${bekliyor}`);
    await a.query("commit");
    const s = await bSoz; const son = await olc(a); yaz(`  B: ${sonucMetni(s)} · sonra: ${kisa(son)}`);
    denetle("P8", bekliyor && !s.ok && s.kod === "KR159" && son.uretim === 1 && son.atama === 1, "eşzamanlı iş verme önce işlendi → silme KR159, iş ve üretim yerinde");
    await a.end(); await b.end(); },
  // TERS SIRA — SİLME ÖNCE, İŞ VERME SONRA: B silmeyi açık tutar, A iş verir (alt_yaz) → A bekler; B commit → A reddedilir, sahipsiz atama kalmaz.
  P9: async () => {
    for (const yol of Object.keys(SIL_SQL)) {
      const db = kopya(`p9_${yol.split(" ")[0].toLowerCase()}`, "s1");
      const [sql, deg] = SIL_SQL[yol];
      const r = await yaris(db, [sql, deg()], [IS_VER_SQL, isVerYuk("atama-p9")]);
      yaz(`  ${yol} (açık) → iş verme bekledi: ${r.bekliyor} · silme: ${sonucMetni(r.s1)} · iş verme: ${sonucMetni(r.s2)}`);
      yaz(`  sonra: ${kisa(r.son)} · sahipsiz ${JSON.stringify(r.yetim)}`);
      denetle("P9", r.s1.ok && r.bekliyor && !r.s2.ok && r.son.uretim === 0 && r.son.atama === 0 && ayni(r.yetim, { atama: 0, fis: 0, stk: 0, car: 0 }),
        `${yol} önce → sonraki iş verme bekledi ve reddedildi (${r.s2.kod}); sahipsiz atama yok`);
    }
  },
  // TESLİM–SİLME YARIŞI, SİLME ÖNCE: B silmeyi açık tutar, A teslim fişi keser (fis_kes) → A bekler; B commit → A reddedilir, fiş/hareket kalmaz.
  P10: async () => {
    for (const yol of Object.keys(SIL_SQL)) {
      const db = kopya(`p10_${yol.split(" ")[0].toLowerCase()}`, "s1");
      const [sql, deg] = SIL_SQL[yol];
      const r = await yaris(db, [sql, deg()], [TESLIM_SQL, teslimYuk("p10")]);
      yaz(`  ${yol} (açık) → teslim bekledi: ${r.bekliyor} · silme: ${sonucMetni(r.s1)} · teslim: ${sonucMetni(r.s2)}`);
      yaz(`  sonra: ${kisa(r.son)} · sahipsiz ${JSON.stringify(r.yetim)}`);
      denetle("P10", r.s1.ok && r.bekliyor && !r.s2.ok && r.son.uretim === 0 && r.son.fis_gecerli === 0 && r.son.stk_gecerli === 0 && r.son.car_gecerli === 0
        && ayni(r.yetim, { atama: 0, fis: 0, stk: 0, car: 0 }), `${yol} önce → sonraki teslim bekledi ve reddedildi (${r.s2.kod}); sahipsiz fiş / stok / cari hareketi yok`);
    }
  },
  // TESLİM–SİLME YARIŞI, TESLİM ÖNCE: A teslim fişini açık tutar, B siler → B bekler; A commit → B reddedilir, teslim ve üretim yerinde.
  P11: async () => {
    for (const yol of Object.keys(SIL_SQL)) {
      const db = kopya(`p11_${yol.split(" ")[0].toLowerCase()}`, "s1");
      const [sql, deg] = SIL_SQL[yol];
      const r = await yaris(db, [TESLIM_SQL, teslimYuk("p11")], [sql, deg()]);
      yaz(`  teslim (açık) → ${yol} bekledi: ${r.bekliyor} · teslim: ${sonucMetni(r.s1)} · silme: ${sonucMetni(r.s2)}`);
      yaz(`  sonra: ${kisa(r.son)} · sahipsiz ${JSON.stringify(r.yetim)}`);
      denetle("P11", r.s1.ok && r.bekliyor && !r.s2.ok && ["KR158", "KR010"].includes(r.s2.kod) && r.son.uretim === 1 && r.son.fis_gecerli === 1 && r.son.stk_gecerli === 2
        && r.son.car_gecerli === 1, `teslim önce → ${yol} bekledi ve reddedildi (${r.s2.kod}); teslim fişi ve üretim yerinde`);
    }
    // uretim_plan_geri_al (istemcinin bugünkü silme yolu) da aynı sırayla
    const db = kopya("p11_plan", "s1"); const a = await baglan(db); const b = await baglan(db);
    const s1 = await acik(a, TESLIM_SQL, teslimYuk("p11p"));
    let bitti = false; const soz = planGeriAl(b, "ist-p11-plan").then((s) => { bitti = true; return s; });
    await bekle(800); const bekliyor = !bitti; const s1k = s1.ok ? await kapat(a, s1) : s1; const s2 = await soz; const son = await olc(a);
    yaz(`  teslim (açık) → uretim_plan_geri_al bekledi: ${bekliyor} · silme: ${sonucMetni(s2)} · sonra: ${kisa(son)}`);
    denetle("P11", s1k.ok && bekliyor && !s2.ok && ["KR158", "KR010"].includes(s2.kod) && son.uretim === 1 && son.fis_gecerli === 1,
      `teslim önce → uretim_plan_geri_al bekledi ve reddedildi (${s2.kod}); teslim fişi ve üretim yerinde`);
    await a.end(); await b.end();
  },
  // JWT MUAFİYETİ: muafiyet yalnız request.jwt.claims BOŞKEN geçerli. PostgREST her istekte bu değeri doğrulanmış belirteçten kurar
  // (anon anahtarı da bir JWT'dir, rol taşır) — yani uygulama isteğinde claims boş olamaz. Burada uygulamanın ulaşabileceği durumlar
  // gerçek veritabanı rolleriyle (SET LOCAL ROLE) ölçülür: e-postasız / rolsüz / anon claims muaf DEĞİL; anon rolü silemez.
  P12: async () => {
    const db = kopya("p12", "s4"); const c = await baglan(db);
    const once = await olc(c); yaz(`  önce: ${kisa(once)}`);
    const durumlar = [
      ["authenticated rolü, Yönetici claims", { email: YONETICI, role: "authenticated" }, "authenticated"],
      ["authenticated rolü, e-postasız claims {role}", { role: "authenticated" }, "authenticated"],
      ["authenticated rolü, boş nesne claims {}", {}, "authenticated"],
      ["anon rolü, anon claims", { role: "anon" }, "anon"],
      ["anon rolü, claims HİÇ YOK", null, "anon"],
    ];
    for (const [ad, claims, rol] of durumlar) {
      for (const yol of Object.keys(SIL_SQL)) {
        const [sql, deg] = SIL_SQL[yol];
        const s = await acik(c, sql, deg(), claims, rol); if (s.ok) await c.query("rollback");
        const degismedi = ayni(once, await olc(c));
        const reddedildi = !s.ok || (yol === "REST DELETE" && s.r === 0);
        yaz(`  ${ad} · ${yol}: ${sonucMetni(s)}`);
        denetle("P12", reddedildi && degismedi, `${ad} · ${yol} → silinmedi${s.ok ? " (0 satır)" : ` (${s.kod})`}`);
      }
    }
    // Uygulamanın çağırabildiği işlevlerden hiçbiri request.* ayarlarını değiştirmiyor; dinamik SQL yalnız sabit tablo listesi + %I/%L ile.
    const g = await q(c, `select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prosrc ~* 'set_config\\s*\\(\\s*''request\\.'
        and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))`);
    yaz(`  request.* ayarını değiştiren, uygulamanın çağırabildiği işlev: ${g.length ? g.map((x) => x.proname).join(", ") : "yok"}`);
    denetle("P12", g.length === 0, "uygulamanın çağırabildiği hiçbir işlev JWT ayarını boşaltamıyor");
    // "Bu işlemde iptal" işaretini (uretim.bu_islemde_iptal) yazan ya da silen, uygulamanın çağırabildiği public işlev yok; tek yazan
    // tetikleyici işlevi uygulama rollerine kapalı.
    const g2 = await q(c, `select p.proname, has_function_privilege('authenticated', p.oid, 'execute') a, has_function_privilege('anon', p.oid, 'execute') n
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosrc ~ 'uretim\\.bu_islemde_iptal'`);
    const yazan = g2.filter((x) => x.proname !== "uretim_hareketli_silme_koru");
    yaz(`  işareti yazan işlev: ${yazan.map((x) => `${x.proname} (authenticated ${x.a}, anon ${x.n})`).join(", ")}`);
    denetle("P12", yazan.length === 1 && yazan[0].proname === "uretim_iptal_isaretle" && !yazan[0].a && !yazan[0].n, "işareti yalnız tetikleyici işlevi yazar; uygulama rolleri çağıramaz");
    await c.end(); },
};

(async () => {
  const sec = (process.argv[2] || Object.keys(SENARYO).join(",")).split(",");
  const govde = psql(`${ONCEKI}_g_s1`, ["-XAtqc", "select string_agg(proname || ' ' || left(md5(replace(prosrc, chr(13), '')), 8), ' · ' order by proname) from pg_proc where proname in ('uretim_plan_geri_al', 'uretim_sil', 'fis_iptal', 'fis_iptal_toplu', 'fis_bag_coz')"]).trim();
  yaz(`199 sunucu · taban ${ONCEKI} · emir ${EMIR} · s2 atama ${ATAMA2} · s3 fiş ${FIS3} · teslim ${REZ_YOLU ? `fis_kes_rez (rez ${REZ1})` : "fis_kes"} · ${govde}`);
  for (const ad of sec) { yaz(`== ${ad}`); await SENARYO[ad](); }
  const kaldi = SONUC.filter((s) => s[2] === "KALDI").length;
  yaz(`\nSONUÇ: ${SONUC.length - kaldi} geçti, ${kaldi} kaldı`);
  for (const ad of sec) psql("postgres", ["-qc", `select 1`]);
  for (const db of (await (async () => { const c = await baglan("postgres"); const r = await q(c, "select datname from pg_database where datname like 's199_%'"); await c.end(); return r.map((x) => x.datname); })())) {
    psql("postgres", ["-qc", `drop database if exists ${db} with (force)`]);
  }
  process.exit(kaldi ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
