// K23 — DİLİM 6 İŞLEM İZİ GERÇEK YAZMA YOLLARIYLA (948; kullanıcı, 17 Aralık: "tablo adına dayalı tahmini iz eşlemesini gerçek yazma
// yollarıyla doğrula. Mevcut sunucu izlerini çoğaltma. Zorunlu izlerde başarılı işlemde tek kayıt, işlem reddedildiğinde / geri
// alındığında sıfır kayıt ve aynı istek tekrarında ikinci iz oluşmamasını hedefli ölç.")
//
// Taze temiz kurulum (kur.sh; M7b4 948 dahil) üstünde, oturumlu (PostgREST benzetimi: JWT iddiası + `set local role authenticated`,
// her çağrı = bir işlem, tıpkı bir REST isteği gibi). Ölçülen giriş noktaları istemcinin GERÇEKTE kullandığı yollar (030 / 038 / 040 /
// 078): REST ekle / sürüm koşullu güncelle, korumali_yaz, Tanımlar PATCH (yönetici + maskeli listeyle personel), lst_yaz, stk_yaz,
// alt_yaz; kapalı yollar (ret → 0 iz): car_yaz (KR009), siparişe bağlı uretim_planla (D1, M2130); kendi izini yazan yollar (islem_izi
// YOK, mevcut iz var): uretim_sil, tanim_renk_ad_degistir, stk2_fis_yaz, fis_kes, fis_iptal. Ölçülmeyen: kas_yaz, fis_bag_coz,
// stk_renk_tasi, uretim_plan_geri_al, teklif_siparise_cevir (bunlarda iz davranışı yukarıdaki iki sınıftan birine düşer; ayrı ölçüm yok).
// Her ölçüm: işlem başına islem_izi satır farkı (önce / sonra), satırın kullanıcısı ve tabloları.
//
// Yalnız yerel: kendi tabanını (K23_DB, varsayılan k23_taze) siler ve kurar. Çıktı: k23-iz-yollari-sonuc.txt (kullanıcılar @atolye.local).
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");

const KOK = path.resolve(__dirname, "../..");
const KUR = path.join(KOK, "stok-v2/temiz-kurulum/kur.sh");
const CIKTI = process.env.K23_CIKTI || path.join(__dirname, "k23-iz-yollari-sonuc.txt");
const DB = process.env.K23_DB || "k23_taze";
const PG = ["-U", "postgres", "-h", "localhost", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const psql = (db, sql) => execFileSync("psql", [...PG, "-d", db, "-c", sql], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const SURUM = (fs.readFileSync(path.join(KOK, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([0-9.]+)"/) || [])[1];

const satirlar = [];
const yaz = (s) => { satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const ok = (ad, kosul, ayrinti = "") => { if (kosul) gecen++; else kalan++; yaz(`${kosul ? "GEÇTİ" : "KALDI"} ${ad}${ayrinti ? " — " + ayrinti : ""}`); };
const bilgi = (ad, ayrinti) => yaz(`BİLGİ ${ad}${ayrinti ? " — " + ayrinti : ""}`);
const kisa = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 160);

const KUL = { yon: "tk-yonetici@atolye.local", per: "k23-per@atolye.local", dar: "k23-dar@atolye.local" };
const sub = (e) => `00000000-0000-4000-8000-${crypto.createHash("md5").update(e).digest("hex").slice(0, 12)}`;
const iddia = (e) => JSON.stringify({ role: "authenticated", email: e, sub: sub(e) });

let c;
async function oturum(eposta, sql, p = [], { geriAl = false } = {}) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)", [iddia(eposta), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    const r = await c.query(sql, p);
    await c.query(geriAl ? "rollback" : "commit");
    return { ok: true, rows: r.rows, n: r.rowCount, d: r.rows[0] ? Object.values(r.rows[0])[0] : null };
  } catch (e) {
    await c.query("rollback");
    return { ok: false, kod: e.code, ileti: e.message };
  }
}
// Bir işlemde birden çok deyim (REST'te tek istek değil; çok deyimli tek sunucu işleminin iz birleşmesini ölçmek için).
async function oturumCok(eposta, deyimler, { geriAl = false } = {}) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)", [iddia(eposta), JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    for (const [sql, p] of deyimler) await c.query(sql, p || []);
    await c.query(geriAl ? "rollback" : "commit");
    return { ok: true };
  } catch (e) { await c.query("rollback"); return { ok: false, kod: e.code, ileti: e.message }; }
}
const sonuc = (r) => (r.ok ? "kabul" : `ret ${r.kod} ${kisa(r.ileti)}`);
const deger = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const izSay = () => deger("select count(*)::int from islem_izi");
const izSon = async () => (await c.query("select kullanici_id, kullanici_ad, sayi, tablolar from islem_izi order by id desc limit 1")).rows[0] || {};
const tablolar = (iz) => Object.keys(iz.tablolar || {}).sort();
const izOzet = (iz) => Object.entries(iz.tablolar || {}).map(([t, o]) => `${t}{${Object.entries(o).map(([k, v]) => `${k}:${v.length}`).join(",")}}`).join(" ");

// Ölçüm: başarı → tam 1 satır, doğru kullanıcı, beklenen tablolar (tam küme); tekrar → 0; geri alınan → 0; reddedilen → 0.
const OLCUM = [];
async function olc(kod, ad, { e, sql, p, tablo, kisi, tekrar = true, geri, ret }) {
  const n0 = await izSay();
  const r = await oturum(e, sql, p);
  const n1 = await izSay();
  const iz = n1 > n0 ? await izSon() : {};
  const t = tablolar(iz);
  const tamam = r.ok && n1 - n0 === 1 && iz.kullanici_ad === kisi && JSON.stringify(t) === JSON.stringify([...tablo].sort());
  ok(`${kod} ${ad}: başarı → 1 iz (kişi, tablolar)`, tamam, `${sonuc(r)} · +${n1 - n0} · kişi ${iz.kullanici_ad || "-"} · ${izOzet(iz) || "-"}`);
  const o = { kod, ad, basari: n1 - n0, tablolar: t.join("+") };
  if (tekrar) {
    const r2 = await oturum(e, sql, typeof tekrar === "function" ? await tekrar() : p);
    const n2 = await izSay();
    ok(`${kod} ${ad}: aynı istek tekrarı → 0 iz`, n2 === n1, `${sonuc(r2)} · +${n2 - n1}`);
    o.tekrar = n2 - n1;
  }
  if (geri) {
    const r3 = await oturum(e, geri.sql || sql, geri.p, { geriAl: true });
    const n3 = await izSay();
    ok(`${kod} ${ad}: geri alınan işlem → 0 iz`, r3.ok && n3 === n1 + (o.tekrar || 0), `${sonuc(r3)} (rollback) · +${n3 - n1 - (o.tekrar || 0)}`);
    o.geri = n3 - n1 - (o.tekrar || 0);
  }
  if (ret) {
    const na = await izSay();
    const r4 = await oturum(ret.e || e, ret.sql || sql, ret.p);
    const nb = await izSay();
    ok(`${kod} ${ad}: reddedilen işlem → 0 iz`, !r4.ok && nb === na, `${sonuc(r4)} · +${nb - na}`);
    o.ret = nb - na;
  }
  OLCUM.push(o);
  return r;
}

async function main() {
  yaz(`# K23 — dilim 6 işlem izi gerçek yazma yollarıyla; uygulama sürümü ${SURUM}; zincir stok-v2/temiz-kurulum/kur.sh (M7b4 dahil)`);
  yaz(`# Ölçü birimi: SUNUCU İŞLEMİ (bir REST isteği / bir RPC çağrısı = bir işlem). İstemcinin bir ekran işlemini birden çok isteğe bölmesi`);
  yaz(`# istek başına ayrı iz satırı üretir (sınır; aşağıda S-1).`);
  psql("postgres", `drop database if exists ${DB}`); // yalnız bu sınamanın kendi tabanı
  execFileSync(KUR, [DB], { env: { ...process.env, YONETICI_EPOSTA: KUL.yon }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 });
  yaz(`# taban: taze kurulum (kur.sh)`);
  c = new Client({ host: "127.0.0.1", database: DB, user: "postgres" });
  await c.connect();
  let r;

  // ── HAZIRLIK (yönetici) ──
  const kullanicilar = [
    { id: "u-k23per", kullaniciAdi: "k23per", ad: "Personel Bir", eposta: KUL.per, rol: "Personel",
      yetkiler: { tanimlar: { goruntuleme: true, duzenleme: true }, siparis: { goruntuleme: true, kaydetme: true }, stok: { goruntuleme: true, kaydetme: true } } },
    { id: "u-k23dar", kullaniciAdi: "k23dar", ad: "Dar Kullanıcı", eposta: KUL.dar, rol: "Personel", yetkiler: { stok: { goruntuleme: true } } },
  ];
  const hz = [];
  const adim = async (ad, e, sql, p) => { const y = await oturum(e, sql, p); hz.push(`${ad}:${y.ok ? "ok" : sonuc(y)}`); return y; };
  await adim("kullanıcılar", KUL.yon, "update tanimlar set veri = jsonb_set((public.tanimlar_oku() -> 0 -> 'veri'), '{kullanicilar}', ((public.tanimlar_oku() -> 0 -> 'veri') -> 'kullanicilar') || $1::jsonb) where id = 'tekil'", [JSON.stringify(kullanicilar)]);
  await adim("renk/beden", KUL.yon, "update tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || $1::jsonb where id = 'tekil'", [JSON.stringify({ renkler: [{ id: "r-siyah", ad: "Siyah" }], bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }, { id: "b-41", ad: "41", tip: "Beden" }, { id: "b-42", ad: "42", tip: "Beden" }] })]);
  await adim("hammadde", KUL.yon, "insert into urunler (id, ad, kategori, birim, olcu_tipi) values ('u-ham', 'Sınama Deri', 'Hammadde', 'Adet', null)");
  await adim("mamul", KUL.yon, `insert into urunler (id, ad, kategori, birim, olcu_tipi, recete) values ('u-mamul', 'Sınama Ayakkabı', 'Mamul', 'Çift', 'Beden',
      '[{"id":"rk-1","hammaddeUrunId":"u-ham","hammaddeAd":"Sınama Deri","mamulRenk":"Siyah","mamulBeden":"","renk":"","beden":"","miktar":1}]'::jsonb)`);
  // Reçete onayı (planlama ön koşulu) hazırlıkta oturumsuz yazılır — ölçülen yol değil; oturumsuz yazma iz üretmez (tasarım).
  await c.query(`update urunler set ek = coalesce(ek, '{}'::jsonb) || '{"receteOnay":{"imza":"k23"}}'::jsonb where id = 'u-mamul'`);
  await adim("varyant", KUL.yon, "select stk_yaz($1::jsonb) r", [JSON.stringify({ varyantAc: [{ urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: "b-40", olcu: "40" }] })]);
  const D = (await adim("depo", KUL.yon, "select stk2_depo_ekle('Mamul Depo') id")).d;
  const BCF = (await adim("birim çift", KUL.yon, "select stk2_birim_ekle('Çift', 'çf') id")).d;
  await adim("stok ayarı", KUL.yon, "select stk2_urun_stok_ayar('u-mamul', $1, $2, 0, null)", [BCF, D]);
  await adim("cari", KUL.yon, "insert into cariler (id, unvan, tip, ek) values ('c-mus', 'Sınama Müşteri', 'Müşteri', '{}'::jsonb)");
  const hzKotu = hz.filter((y) => !y.endsWith(":ok"));
  ok("H-0 hazırlık", hzKotu.length === 0, hzKotu.length ? hzKotu.join(" · ") : `${hz.length} adım`);
  const V40 = await deger("select id from stk_varyant where aktif and urun_id = 'u-mamul' and olcu_id = 'b-40'");
  // iz_kisi authenticated'a açık değil (iç işlev) → ad, kimlik iddiasıyla postgres bağlantısında okunur (rol değiştirilmeden).
  const kisiAd = async (e) => { await c.query("begin"); await c.query("select set_config('request.jwt.claims', $1, true)", [iddia(e)]);
    const a = await deger("select public.iz_kisi() ->> 'ad'"); await c.query("commit"); return a; };
  const AD = { yon: await kisiAd(KUL.yon), per: await kisiAd(KUL.per), dar: await kisiAd(KUL.dar) };
  bilgi("H-1 iz_kisi adları (oturumdan)", `yönetici ${AD.yon} · personel ${AD.per} · dar ${AD.dar}`);

  // ── A. GENEL YAZICILAR (iz bu katmanda yazılır) ──
  const sipEkle = (id, no) => [`insert into siparisler (id, siparis_no, tip, cari_id, durum) values ($1, $2, 'Satış', 'c-mus', 'Taslak')
    on conflict (id) do update set siparis_no = excluded.siparis_no, tip = excluded.tip, cari_id = excluded.cari_id, durum = excluded.durum`, [id, no]];
  // A1 REST POST merge-duplicates (040 supabasePostParcali) — siparisler
  await olc("A1", "REST ekle (upsert) siparisler", { e: KUL.yon, sql: sipEkle("ss-1", "SS-1")[0], p: sipEkle("ss-1", "SS-1")[1], tablo: ["siparisler"], kisi: AD.yon,
    geri: { p: sipEkle("ss-geri", "SS-G")[1] }, ret: { e: KUL.dar, p: sipEkle("ss-dar", "SS-D")[1] } });
  // A2 REST PATCH sürüm koşullu (040 _anaKayitlariYaz) — siparisler; tekrar: aynı istek (aynı sürüm koşulu) artık 0 satır günceller
  const s1 = await deger("select surum from siparisler where id = 'ss-1'");
  await olc("A2", "REST sürüm koşullu güncelle siparisler", { e: KUL.per, sql: "update siparisler set durum = $1 where id = 'ss-1' and surum = $2 returning id", p: ["Onaylandı", s1],
    tablo: ["siparisler"], kisi: AD.per, geri: { p: ["Taslak", Number(s1) + 1] }, ret: { e: KUL.dar, p: ["Taslak", Number(s1) + 1] } });
  // A2b aynı içerikli güncelleme (sürüm artar, içerik aynı) → iz yok
  {
    const n0 = await izSay();
    const sx = await deger("select surum from siparisler where id = 'ss-1'");
    const r2 = await oturum(KUL.per, "update siparisler set durum = 'Onaylandı' where id = 'ss-1' and surum = $1 returning id", [sx]);
    const n1 = await izSay();
    ok("A2b içeriği aynı güncelleme (yalnız sürüm damgası) → 0 iz", r2.ok && r2.n === 1 && n1 === n0, `${sonuc(r2)} · ${r2.n} satır · +${n1 - n0}`);
  }
  // A3 korumali_yaz (040 korumaliYazCagir) — urunler
  const ky = (ad) => [JSON.stringify([{ alanlar: { id: "u-ham", ad } }])];
  await olc("A3", "korumali_yaz urunler", { e: KUL.yon, sql: "select korumali_yaz('urunler', $1::jsonb) r", p: ky("Sınama Deri 2"), tablo: ["urunler"], kisi: AD.yon,
    geri: { p: ky("Sınama Deri G") }, ret: { e: KUL.dar, p: ky("Sınama Deri D") } });
  // A4 Tanımlar PATCH (030 tanimSurumlu) — yönetici
  const tan = async (e) => (await oturum(e, "select (tanimlar_oku() -> 0 -> 'veri') v")).d;
  const tsur = () => deger("select surum from tanimlar where id = 'tekil'");
  const tY = await tan(KUL.yon);
  const tY2 = { ...tY, renkler: [...(tY.renkler || []), { id: "r-kahve", ad: "Kahve" }] };
  const t0 = await tsur();
  await olc("A4", "Tanımlar PATCH (yönetici)", { e: KUL.yon, sql: "update tanimlar set veri = $1::jsonb where id = 'tekil' and surum = $2 returning id, surum", p: [JSON.stringify(tY2), t0],
    tablo: ["tanimlar"], kisi: AD.yon, geri: { p: [JSON.stringify({ ...tY2, renkler: [...tY2.renkler, { id: "r-g", ad: "G" }] }), Number(t0) + 1] } });
  // A5 Tanımlar PATCH personel — MASKELİ listeyle (048 istemcisinin gönderdiği hâl); saklı e-postalar korunmalı
  const tP = await tan(KUL.per);
  const tP2 = { ...tP, renkler: [...(tP.renkler || []), { id: "r-lacivert", ad: "Lacivert" }] };
  const t1 = await tsur();
  const epOnce = await deger("select (select count(*) from jsonb_array_elements(veri -> 'kullanicilar') k where k ? 'eposta')::int from tanimlar where id = 'tekil'");
  const degisik = { ...tP, kullanicilar: (tP.kullanicilar || []).map((k) => (k.id === "u-k23dar" ? { ...k, rol: "Yönetici" } : k)) };
  await olc("A5", "Tanımlar PATCH (personel, maskeli liste)", { e: KUL.per, sql: "update tanimlar set veri = $1::jsonb where id = 'tekil' and surum = $2 returning id, surum", p: [JSON.stringify(tP2), t1],
    tablo: ["tanimlar"], kisi: AD.per, ret: { p: [JSON.stringify(degisik), Number(t1) + 1] } });
  const epSonra = await deger("select (select count(*) from jsonb_array_elements(veri -> 'kullanicilar') k where k ? 'eposta')::int from tanimlar where id = 'tekil'");
  const renkVar = await deger("select veri -> 'renkler' @> '[{\"id\":\"r-lacivert\"}]' from tanimlar where id = 'tekil'");
  ok("A5b maskeli listeyle kayıt: saklı e-postalar korundu, değişiklik (renk) yazıldı", epOnce === epSonra && epOnce >= 3 && renkVar === true, `e-postalı kayıt ${epOnce} → ${epSonra} · renk ${renkVar}`);
  // A6 lst_yaz (038) — ekleme: olusturan varsayılanı iz (islem_izi YOK); güncelleme: islem_izi lst_kayit
  const lst = (aciklama) => [JSON.stringify({ tablo: "koliler", kayitlar: [{ id: "kl-k23", veri: { id: "kl-k23", aciklama } }] })];
  {
    const n0 = await izSay();
    const r1 = await oturum(KUL.yon, "select lst_yaz($1::jsonb) r", lst("ilk"));
    const n1 = await izSay();
    const ol = await deger("select olusturan is not null from lst_kayit where tablo = 'koliler' and id = 'kl-k23'");
    ok("A6a lst_yaz yeni kayıt → islem_izi 0 (mevcut iz: lst_kayit.olusturan)", r1.ok && n1 === n0 && ol === true, `${sonuc(r1)} · +${n1 - n0} · olusturan dolu ${ol}`);
  }
  await olc("A6", "lst_yaz güncelleme", { e: KUL.yon, sql: "select lst_yaz($1::jsonb) r", p: lst("ikinci"), tablo: ["lst_kayit"], kisi: AD.yon, geri: { p: lst("geri") } });
  // A7 stk_yaz varyantAc (038) — yeni varyant
  const va = (olcu) => [JSON.stringify({ varyantAc: [{ urunId: "u-mamul", renkId: "r-siyah", renk: "Siyah", olcuId: olcu, olcu: olcu.slice(2) }] })];
  await olc("A7", "stk_yaz varyantAc", { e: KUL.yon, sql: "select stk_yaz($1::jsonb) r", p: va("b-41"), tablo: ["stk_varyant"], kisi: AD.yon, geri: { p: va("b-42") } });
  // A8 cari: yeni hareket yalnız fiş kesilerek (fis_kes — kendi izli: stk_fis / car_hareket.olusturan) → islem_izi YOK. Ardından car_yaz
  // ile o hareketin açıklaması (038 cari parçaları; fişli satırın fiş dışı alanı) → islem_izi car_hareket. Doğrudan car_yaz eklemesi kapalı (KR009).
  const HID = "k23-car-1";
  let thNo = null;
  {
    const n0 = await izSay();
    const r0 = await oturum(KUL.yon, "select car_yaz($1::jsonb) r", [JSON.stringify({ satirlar: [{ id: "k23-car-x", cari_id: "c-mus", tarih: "2026-12-17", yon: "Alacak", tutar: 10, para_birimi: "TRY", defter: "Genel", aciklama: "x" }], iptal: [] })]);
    const th = await oturum(KUL.yon, "select fis_kes($1::jsonb) r", [JSON.stringify({ istek: "k23-th-1",
      fis: { aile: "para", tarih: "2026-12-17T10:00:00.000Z", defter: "Genel", cariId: "c-mus", kasaHesapId: null, paraBirimi: "TRY", tutar: 10, aciklama: "K23 tahsilat",
        kullanici: "x", kalemler: [], tur: "Tahsilat", onek: "TH", kaynak: "Cari" },
      cari: { satirlar: [{ id: HID, cari_id: "c-mus", tarih: "2026-12-17", zaman: "2026-12-17T10:00:00.000Z", yon: "Alacak", tutar: 10, para_birimi: "TRY", odeme_sekli: "Nakit",
        vade: null, defter: "Genel", fis_no: "«FIS»", siparis_no: null, uretim_id: null, urun_ad: null, renk: null, aciklama: "K23 tahsilat", ek: {} }] } })]);
    const n1 = await izSay();
    thNo = th.ok ? th.d.fisNo : null;
    const ol = await deger("select count(*)::int from car_hareket where id = $1 and olusturan is not null", [HID]);
    ok("B4 fis_kes (para fişi) → islem_izi 0, mevcut iz (car_hareket / stk_fis olusturan); doğrudan car_yaz eklemesi kapalı",
      th.ok && n1 === n0 && ol === 1 && !r0.ok, `car_yaz ekleme ${sonuc(r0)} · fis_kes ${sonuc(th)} · islem_izi +${n1 - n0} · olusturanlı ${ol}`);
  }
  const car = (aciklama) => [JSON.stringify({ satirlar: [{ id: HID, cari_id: "c-mus", tarih: "2026-12-17", zaman: "2026-12-17T10:00:00.000Z", yon: "Alacak", tutar: 10, para_birimi: "TRY",
    odeme_sekli: "Nakit", vade: null, defter: "Genel", fis_no: thNo, aciklama, ek: {} }], iptal: [] })];
  // ÖLÇÜM: car_yaz ile fişli hareketin güncellenmesi de KAPALI (KR009) → car_hareket'te genel yazıcı güncellemesi yok; ret → 0 iz.
  if (thNo) {
    const n0 = await izSay();
    const r1 = await oturum(KUL.yon, "select car_yaz($1::jsonb) r", car("K23 tahsilat — düzeltildi"));
    const n1 = await izSay();
    ok("A8 car_yaz ile fişli hareketi güncelleme kapalı (ret) → 0 iz", !r1.ok && n1 === n0, `${sonuc(r1)} · +${n1 - n0}`);
    OLCUM.push({ kod: "A8", ad: "car_yaz güncelleme (kapalı yol)", basari: "ret", ret: n1 - n0, tablolar: "-" });
  } else bilgi("A8 car_yaz güncelleme", "ölçülmedi (fiş kesilemedi)");
  if (thNo) {
    const n0 = await izSay();
    const ip = await oturum(KUL.yon, "select fis_iptal($1::jsonb) r", [JSON.stringify({ no: thNo, sebep: "K23" })]);
    const n1 = await izSay();
    const ie = await deger("select count(*)::int from stk_fis where id = $1 and iptal_eden is not null", [thNo]);
    ok("B5 fis_iptal → islem_izi 0, mevcut iz (stk_fis.iptal_eden)", ip.ok && n1 === n0 && ie === 1, `${sonuc(ip)} · islem_izi +${n1 - n0} · iptal_eden dolu ${ie}`);
  }
  // A9 alt_yaz (038) — siparis_kalemleri
  const kal = (id, miktar) => [JSON.stringify({ siparis_kalemleri: { satirlar: [{ id, siparis_id: "ss-1", urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı", renk: "Siyah", beden: "40",
    miktar, birim: "Çift", ek: { stk2: { varyant_id: V40, birim_id: BCF } } }] } })];
  await olc("A9", "alt_yaz siparis_kalemleri", { e: KUL.yon, sql: "select alt_yaz($1::jsonb) r", p: kal("sk-1", 4), tablo: ["siparis_kalemleri"], kisi: AD.yon, geri: { p: kal("sk-geri", 1) } });
  // A10 uretim_planla (078) — tek işlemde pln_istek + siparis_kalemleri + uretim (+ rezervasyon yok)
  const yer = "«URT1»";
  const plan = (istek) => [JSON.stringify({ istek, siparisId: "ss-1", noTaban: 10000, kalemOnce: [{ id: "sk-1", miktar: 4, karsilanan: 0, referansNo: null }],
    kalemSatirlari: [{ id: "sk-1", siparis_id: "ss-1", urun_id: "u-mamul", urun_ad: "Sınama Ayakkabı", renk: "Siyah", beden: "40", miktar: 4, karsilanan: 0,
      planlama: { tip: "Üretim", referansNo: yer }, sira: 0 }], kalemKaynak: {},
    uretim: [{ id: "uretim-k23", siparis_no: yer, takip_kodu: yer, urun_id: "u-mamul", model: "Sınama Ayakkabı", renk: "Siyah", adet: 4,
      beden_miktarlari: [{ beden: "40", miktar: 4 }], proses_ilerleme: [], rezervasyon_siparis_id: null, asama: "Planlandı", stoga_eklendi_mi: false,
      hurda_telafisi_mi: false, not_metni: "K23" }], rezervasyonlar: [], istemci: { surum: SURUM } })];
  // ÖLÇÜM: D1'de siparişe bağlı planlama bu yoldan KAPALI (M2130: üretimin rezervasyon bağı eski yoldan eklenemez) → ret, 0 iz.
  {
    const p0 = JSON.parse(plan("k23-pln-1")[0]); p0.uretim[0].rezervasyon_siparis_id = "ss-1";
    const n0 = await izSay();
    const r1 = await oturum(KUL.yon, "select uretim_planla($1::jsonb) r", [JSON.stringify(p0)]);
    const n1 = await izSay();
    ok("A10 uretim_planla (siparişe bağlı) D1'de kapalı (ret) → 0 iz", !r1.ok && n1 === n0, `${sonuc(r1)} · +${n1 - n0}`);
    OLCUM.push({ kod: "A10", ad: "uretim_planla (D1'de kapalı)", basari: "ret", ret: n1 - n0, tablolar: "-" });
  }

  // ── B. KENDİ İZİNİ YAZAN YOLLAR (islem_izi YAZILMAZ; mevcut iz var) ──
  {
    // Fikstür (sunucu rolüyle, k208 gibi): bir üretim satırı; ölçülen yol uretim_sil (oturumlu, kendi izli: silinen_arsiv).
    await c.query("insert into public.uretim (id) values ('u-k23')");
    const n0 = await izSay(); const a0 = await deger("select count(*)::int from silinen_arsiv");
    const r1 = await oturum(KUL.yon, "select uretim_sil($1::jsonb) r", [JSON.stringify({ id: "u-k23", istek: "k23-us-1", sebep: "K23", istemci: { surum: SURUM } })]);
    const n1 = await izSay(); const a1 = await deger("select count(*)::int from silinen_arsiv");
    ok("B1 uretim_sil → islem_izi 0, mevcut iz (silinen_arsiv) yazıldı", r1.ok && n1 === n0 && a1 > a0, `${sonuc(r1)} · islem_izi +${n1 - n0} · silinen_arsiv +${a1 - a0}`);
  }
  {
    const n0 = await izSay(); const g0 = await deger("select count(*)::int from tanim_ad_gecmisi");
    const r1 = await oturum(KUL.yon, "select tanim_renk_ad_degistir($1::jsonb) r", [JSON.stringify({ renk_id: "r-siyah", yeni_ad: "Siyah Mat", eski_ad: "Siyah" })]);
    const n1 = await izSay(); const g1 = await deger("select count(*)::int from tanim_ad_gecmisi");
    ok("B2 tanim_renk_ad_degistir → islem_izi 0, mevcut iz (tanim_ad_gecmisi) yazıldı", r1.ok && n1 === n0 && g1 > g0, `${sonuc(r1)} · islem_izi +${n1 - n0} · tanim_ad_gecmisi +${g1 - g0}`);
  }
  {
    const n0 = await izSay();
    const r1 = await oturum(KUL.yon, "select stk2_fis_yaz($1::jsonb) r", [JSON.stringify({ istek: "k23-gir-1", tur: "GIR", satirlar: [{ varyant_id: V40, depo_id: D, girilen_miktar: 5 }] })]);
    const n1 = await izSay();
    const ol = await deger("select count(*)::int from stk_fis where olusturan is not null");
    ok("B3 stk2_fis_yaz (giriş fişi) → islem_izi 0, mevcut iz (stk_fis.olusturan)", r1.ok && n1 === n0 && ol > 0, `${sonuc(r1)} · islem_izi +${n1 - n0} · olusturanlı fiş ${ol}`);
  }

  // ── C. TEK İŞLEMDE ÇOK DEYİM / ÇOK TABLO → TEK SATIR ──
  {
    const n0 = await izSay();
    const r1 = await oturumCok(KUL.yon, [sipEkle("ss-c1", "SS-C1"), ["update urunler set ad = 'Sınama Deri C' where id = 'u-ham'"], sipEkle("ss-c2", "SS-C2")]);
    const n1 = await izSay(); const iz = await izSon();
    ok("C1 tek işlemde 3 deyim / 2 tablo → 1 iz satırı (tablolar birleşti, anahtarlar tekil)", r1.ok && n1 - n0 === 1 && JSON.stringify(tablolar(iz)) === '["siparisler","urunler"]' && iz.sayi === 3,
      `+${n1 - n0} · ${izOzet(iz)} · sayı ${iz.sayi}`);
    const r2 = await oturumCok(KUL.yon, [sipEkle("ss-c3", "SS-C3"), ["update urunler set ad = 'Sınama Deri X' where id = 'u-ham'"]], { geriAl: true });
    const n2 = await izSay();
    ok("C2 aynı çok deyimli işlem geri alındı → 0 iz", r2.ok && n2 === n1, `+${n2 - n1}`);
    const r3 = await oturumCok(KUL.yon, [sipEkle("ss-c4", "SS-C4"), ["select 1/0"]]);
    const n3 = await izSay();
    ok("C3 ilk deyimi yazıp sonra hata veren işlem → 0 iz", !r3.ok && n3 === n2, `${sonuc(r3)} · +${n3 - n2}`);
  }

  // ── D. TABLO HAKLARI ──
  for (const [k, e] of [["yönetici", KUL.yon], ["personel", KUL.per]]) {
    const a = await oturum(e, "select count(*) from islem_izi");
    const b = await oturum(e, "insert into islem_izi (sayi, tablolar) values (1, '{}'::jsonb)");
    ok(`D-${k} islem_izi okunamaz ve elle yazılamaz (42501)`, !a.ok && a.kod === "42501" && !b.ok && b.kod === "42501", `okuma ${sonuc(a)} · yazma ${sonuc(b)}`);
  }
  {
    const n = await deger("select count(*)::int from islem_izi where kullanici_ad is null or kullanici_id is null");
    const ep = await deger("select count(*)::int from islem_izi where tablolar::text ~ '@' or coalesce(kullanici_ad,'') ~ '@'");
    ok("D-3 bütün iz satırlarında kişi dolu, e-posta yok", n === 0 && ep === 0, `kişisiz ${n} · e-postalı ${ep}`);
  }

  // ── ÖZET ──
  yaz("");
  yaz("# ÖLÇÜM TABLOSU (kod · giriş noktası · başarı +iz · tekrar +iz · geri alınan +iz · reddedilen +iz · tablolar)");
  OLCUM.forEach((o) => yaz(`#  ${o.kod}\t${o.ad}\t${o.basari}\t${o.tekrar ?? "-"}\t${o.geri ?? "-"}\t${o.ret ?? "-"}\t${o.tablolar}`));
  yaz(`# S-1 SINIR: istemcinin tek ekran işlemi birden çok isteğe bölündüğünde (ör. 040 tablo başına ayrı istek) iz istek başına ayrı satırdır.`);
  yaz(`# Toplam: ${gecen} geçti, ${kalan} kaldı`);
  await c.end();
  fs.writeFileSync(CIKTI, satirlar.join("\n") + "\n");
  process.exit(kalan ? 1 : 0);
}
main().catch(async (e) => { console.error("HATA", e); try { await c.end(); } catch (x) { /* */ } process.exit(2); });
