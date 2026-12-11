#!/usr/bin/env node
// 206 K1 (11 Aralık): TESLİM / TESLİM İPTALİ ↔ ÜRETİM SİLME yarışı, iki başlangıç sırasıyla, gerçek sunucu işlevleriyle. Yeniden deneme YOK:
// her işlem bir kez gönderilir, sonucu olduğu gibi ölçülür (hata gizlenmez).
// Taban: dört bölüm zincirinin anlık görüntüleri (ZINCIR_ONCEKI_g_s1 = planlandı, rezervasyon 3 m, iş verilmedi; _g_s3 = 4 çift teslimli).
//   T: teslim (sade fis_kes | fis_kes_rez) × silme (uretim_plan_geri_al | uretim_sil) × sıra (teslim önce açık | silme önce açık)  [s1]
//   İ: teslim iptali (fis_iptal_rez | fis_iptal_toplu) × silme × sıra  [s3; açık işler kaldırılmış — silmeyi yalnız geçerli fiş durdurur]
//   G: PENCERE SONDASI — yalnız sınama kopyasında stk_fis'e BEFORE INSERT pg_sleep tetikleyicisi: teslimin üretim kilidi (b4) ile fiş
//      satırı arasındaki gerçek pencereyi 1,5 sn'ye genişletir; silme bu pencerede başlar. Kilit SIRASI çelişkisi varsa kilitlenme görünür.
// Her durumda değişmezler: 40P01 yok · sahipsiz atama / fiş / stok / cari hareketi yok · rezervasyonun tüketileni = iz toplamı (çift etki yok)
// · teslim kabul edildiyse tüketilen 3 ve tek 'kes' izi · üretim silindiyse fişi de geçerli değil.
// Kullanım: KOPRU_PG=… ZINCIR_ONCEKI=zincir_9206 [KARSI=zincir_9205] node sunucu-206-teslim-silme-yaris.js
"use strict";
const { execFileSync } = require("child_process");
const { Client } = require(process.env.KOPRU_PG || "pg");
const ONCEKI = process.env.ZINCIR_ONCEKI || "zincir_9206";
const KARSI = process.env.KARSI || "";   // pencere sondası için karşılaştırma tabanı (ör. 206 geri alınmış = 205)
const EMIR = process.env.EMIR || "uretim-mxiirh8r-5483";
const REZ = process.env.REZ || "srez-mxiirh8r-vxtr";
const FIS3 = process.env.FIS3 || "ÜRT-261211001";   // s3'teki teslim fişi
const YONETICI = "ali@atolye.local";
const psql = (db, sql) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db], { input: sql, encoding: "utf8" }).trim();
let gecen = 0, kalan = 0, sayac = 0;
const denetle = (k, metin) => { if (k) gecen += 1; else kalan += 1; console.log(`  ${k ? "✓" : "✗"} ${metin}`); };
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const kopya = (taban, s, ek = "") => { const ad = `yts_${process.pid}_${++sayac}`;
  psql("postgres", `drop database if exists ${ad}; create database ${ad} template ${taban}_g_${s};`); if (ek) psql(ad, ek); return ad; };
const sil = (ad) => psql("postgres", `drop database if exists ${ad} with (force)`);
async function baglan(db) { const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect(); return c; }
// İşlem açılır, oturum kurulur, SQL çalışır; commit ayrıca (kapat). Hata → rollback, {kod}.
async function ac(c, sql, deg) {
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)",
    [JSON.stringify({ email: YONETICI, role: "authenticated" }), JSON.stringify({ "x-atolye-surum": "9.999.999" })]);
  try { await c.query(sql, deg); return { ok: true }; } catch (e) { await c.query("rollback").catch(() => {}); return { ok: false, kod: e.code, ileti: String(e.message).slice(0, 110) }; }
}
async function kapat(c, s) { if (!s.ok) return s; try { await c.query("commit"); return s; } catch (e) { return { ok: false, kod: e.code, ileti: String(e.message).slice(0, 110) }; } }
const yaz_ = (s) => (s.ok ? "TAMAM" : `RET ${s.kod}${s.ileti ? " " + s.ileti.split(" — ")[0].slice(0, 70) : ""}`);

const teslimYuk = (ek, rez) => [JSON.stringify(Object.assign(rez ? { rez: [{ id: REZ, once: 0, sonra: 3 }], rezFisler: [] } : {}, {
  istek: `ist-y-${ek}`, fis: { aile: "stok", onek: "ÜRT", tur: "Üretim", kaynak: "Üretim", uretimId: EMIR, cariId: "zc-usta", tutar: 20,
    ek: { proses: "Üretim", uretimFisAdi: "10001-Üretim", receteTuketimi: true } },
  stok: { satirlar: [
    { id: `hrk-${ek}-t`, urunId: "zc-deri", renkId: "r-siyah", miktar: -3, kaynak: "Üretim", uretimId: EMIR,
      ek: { receteMiktar: 0.5, receteProses: "Üretim", receteUrunId: "inc-bot", uretimFisAdi: "10001-Üretim", receteSatirId: "rs-zc-1" } },
    { id: `hrk-${ek}-g`, urunId: "inc-bot", renkId: "k-1054", olcuId: "b-40", miktar: 4, kaynak: "Üretim", uretimId: EMIR, ek: { uretimFisAdi: "10001-Üretim-Giriş" } }] },
  cari: { satirlar: [{ id: `hrk-${ek}-c`, cari_id: "zc-usta", yon: "Alacak", tutar: 20, tarih: "2026-12-07", defter: "Genel", uretim_id: EMIR,
    aciklama: "işçilik", ek: { islemTipi: "İşçilik", uretimFisAdi: "10001-Üretim-İşçilik" } }] } }))];
const TESLIM = { "sade fis_kes": (ek) => ["select public.fis_kes($1::jsonb)", teslimYuk(ek, false)],
                 "fis_kes_rez": (ek) => ["select public.fis_kes_rez($1::jsonb)", teslimYuk(ek, true)] };
async function planYuk(c, ek) {
  const k = (await c.query("select jsonb_build_object('id', id, 'miktar', miktar, 'karsilanan', karsilanan, 'referansNo', planlama ->> 'referansNo') once,"
    + " to_jsonb(s) || '{\"planlama\": null}'::jsonb satir from public.siparis_kalemleri s where planlama ->> 'referansNo' = '10001'")).rows;
  return [JSON.stringify({ istek: `ist-p-${ek}`, id: EMIR, uretimNo: "10001", sebep: "yarış", kalemOnce: k.map((x) => x.once), kalemSatirlari: k.map((x) => x.satir), kalemSil: [] })];
}
const SILME = { uretim_plan_geri_al: async (c, ek) => ["select public.uretim_plan_geri_al($1::jsonb)", await planYuk(c, ek)],
                uretim_sil: async () => ["select public.uretim_sil($1::jsonb)", [JSON.stringify({ id: EMIR, sebep: "yarış" })]] };
const IPTAL = { fis_iptal_rez: () => ["select public.fis_iptal_rez($1::jsonb)", [JSON.stringify({ fisler: [FIS3], sebep: "yarış" })]],
                fis_iptal_toplu: () => ["select public.fis_iptal_toplu($1::jsonb)", [JSON.stringify({ fisler: [FIS3], sebep: "yarış" })]] };

const DURUM = `select (select count(*)::int from public.uretim where id = '${EMIR}') uretim,
  (select count(*)::int from public.stk_fis where uretim_id = '${EMIR}' and not iptal) fis,
  (select count(*)::int from public.stok_rezervasyonlari where id = '${REZ}') rez_var,
  (select coalesce(tuketilen, 0)::float from public.stok_rezervasyonlari where id = '${REZ}') tuk,
  (select coalesce(sum(artis), 0)::float from public.rez_tuketim_iz where rez_id = '${REZ}') iz_top,
  (select count(*)::int from public.rez_tuketim_iz where rez_id = '${REZ}' and yon = 'kes' and not geri_alindi) kes_acik,
  (select count(*)::int from public.uretim_atamalari a where not exists (select 1 from public.uretim u where u.id = a.uretim_id))
  + (select count(*)::int from public.stk_fis f where f.uretim_id is not null and not f.iptal and not exists (select 1 from public.uretim u where u.id::text = f.uretim_id))
  + (select count(*)::int from public.stk_hareket h where h.uretim_id is not null and not h.iptal and not exists (select 1 from public.uretim u where u.id::text = h.uretim_id))
  + (select count(*)::int from public.car_hareket h where h.uretim_id is not null and not h.iptal and not exists (select 1 from public.uretim u where u.id::text = h.uretim_id)) sahipsiz`;
const durum = async (c) => (await c.query(DURUM)).rows[0];
const kisa = (d) => `üretim ${d.uretim} · fiş ${d.fis} · rez ${d.rez_var ? `tük ${d.tuk} / iz ${d.iz_top} / açık kes ${d.kes_acik}` : "yok"} · sahipsiz ${d.sahipsiz}`;
const tutarli = (d) => d.sahipsiz === 0 && (!d.rez_var || Math.abs(d.tuk - d.iz_top) < 1e-6) && (d.uretim === 1 || d.fis === 0);

// Birinci işlem açık (commit edilmemiş) iken ikinci başlar; ikinci beklemeli; birinci commit; ikincinin sonucu.
async function yaris(db, birinci, ikinci) {
  const a = await baglan(db), b = await baglan(db);
  const [s1, d1] = await birinci.hazirla(a); const r1 = await ac(a, s1, d1);
  const [s2, d2] = await ikinci.hazirla(b);
  let bitti = false; const soz = ac(b, s2, d2).then(async (r) => { bitti = true; return kapat(b, r); });
  await bekle(700); const bekledi = !bitti;
  const k1 = await kapat(a, r1); const k2 = await soz; const d = await durum(a);
  await a.end(); await b.end();
  return { k1, k2, bekledi, d };
}

(async () => {
  for (const s of ["s1", "s3"]) psql(`${ONCEKI}_g_${s}`, "select 1");
  console.log(`sunucu-206-teslim-silme-yaris · taban ${ONCEKI} · rez_sunucu_kilit ${psql(`${ONCEKI}_g_s1`, "select count(*) from pg_trigger where tgname = 'rez_sunucu_kilit'")} · rez_tuketim_uygula ${psql(`${ONCEKI}_g_s1`, "select left(md5(prosrc), 8) from pg_proc where proname = 'rez_tuketim_uygula'")}`);

  console.log("\n■ T — teslim ↔ silme (s1: planlandı, rezervasyon 3 m, iş verilmedi)");
  for (const tm of Object.keys(TESLIM)) for (const sm of Object.keys(SILME)) for (const sira of ["teslim önce", "silme önce"]) {
    const db = kopya(ONCEKI, "s1"); const ek = `${++sayac}`;
    const T = { hazirla: async () => TESLIM[tm](ek) }, Sx = { hazirla: async (c) => SILME[sm](c, ek) };
    const r = sira === "teslim önce" ? await yaris(db, T, Sx) : await yaris(db, Sx, T);
    const [rt, rs] = sira === "teslim önce" ? [r.k1, r.k2] : [r.k2, r.k1];
    console.log(`  ${tm} × ${sm} · ${sira}: ikinci bekledi ${r.bekledi} · teslim ${yaz_(rt)} · silme ${yaz_(rs)} · ${kisa(r.d)}`);
    const kilitlenme = rt.kod === "40P01" || rs.kod === "40P01";
    const teslimOk = rt.ok ? (r.d.fis === 1 && r.d.uretim === 1 && r.d.tuk === 3 && r.d.kes_acik === 1) : true;
    const birBasarili = rt.ok !== rs.ok;   // ikisi birden başarılı olamaz (silinmiş üretime teslim / teslimli üretim silme)
    denetle(!kilitlenme && r.bekledi && birBasarili && teslimOk && tutarli(r.d),
      `${tm} × ${sm} · ${sira}: kilitlenme yok, ikinci bekledi, tek taraf işlendi, yarım kayıt / çift rezervasyon etkisi yok`);
    sil(db);
  }

  console.log("\n■ İ — teslim iptali ↔ silme (s3: 4 çift teslimli; açık işler ve adım işaretleri kaldırılmış — silmeyi yalnız geçerli fiş durdurur)");
  const TEMIZLE = `delete from public.uretim_atamalari where uretim_id = '${EMIR}';
    update public.uretim set proses_ilerleme = (select jsonb_agg(e - 'atamalar' || jsonb_build_object('verildiMi', false, 'tamamlandiMi', false)) from jsonb_array_elements(proses_ilerleme) e) where id = '${EMIR}';`;
  for (const im of Object.keys(IPTAL)) for (const sm of Object.keys(SILME)) for (const sira of ["iptal önce", "silme önce"]) {
    const db = kopya(ONCEKI, "s3", TEMIZLE); const ek = `${++sayac}`;
    const I = { hazirla: async () => IPTAL[im]() }, Sx = { hazirla: async (c) => SILME[sm](c, ek) };
    const r = sira === "iptal önce" ? await yaris(db, I, Sx) : await yaris(db, Sx, I);
    const [ri, rs] = sira === "iptal önce" ? [r.k1, r.k2] : [r.k2, r.k1];
    console.log(`  ${im} × ${sm} · ${sira}: ikinci bekledi ${r.bekledi} · iptal ${yaz_(ri)} · silme ${yaz_(rs)} · ${kisa(r.d)}`);
    const kilitlenme = ri.kod === "40P01" || rs.kod === "40P01";
    // Silme önce açıkken fiş geçerli → silme hemen reddedilir (bekleme yok); iptal önce → silme bekler, iptal commit'inden sonra
    // fişi iptal görüp sürer. Beklenti iki sırada da: kilitlenme yok, tutarlı son durum; iptal önce ise silme bekledi ve işlendi.
    const sirayaGore = sira === "iptal önce" ? (r.bekledi && ri.ok && rs.ok && r.d.uretim === 0) : (!rs.ok && ri.ok && r.d.uretim === 1 && r.d.fis === 0);
    denetle(!kilitlenme && sirayaGore && tutarli(r.d), `${im} × ${sm} · ${sira}: kilitlenme yok, beklenen taraf işlendi, yarım kayıt yok`);
    sil(db);
  }

  // G — pencere sondası (yalnız sınama kopyası): BEFORE INSERT pg_sleep, b4'ün üretim kilidinden SONRA, fiş satırından ve
  // rez_sunucu_kilit'ten ÖNCE çalışır. Silme 300 ms sonra başlar → pencerenin içinde. Kilit sırası çelişiyorsa 40P01 görünür.
  const UYUT = `create function public.zz_sinama_uyut() returns trigger language plpgsql as $$ begin if new.uretim_id is not null then perform pg_sleep(1.5); end if; return new; end $$;
    create trigger zz_sinama_uyut before insert on public.stk_fis for each row execute function public.zz_sinama_uyut();`;
  console.log("\n■ G — pencere sondası: teslimin üretim kilidi ile fiş satırı arasındaki pencere 1,5 sn'ye genişletildi (yalnız sınama kopyası)");
  for (const taban of [ONCEKI, KARSI].filter(Boolean)) for (const tm of Object.keys(TESLIM)) for (const sm of Object.keys(SILME)) {
    const db = kopya(taban, "s1", UYUT); const ek = `${++sayac}`;
    const a = await baglan(db), b = await baglan(db);
    const [s1, d1] = TESLIM[tm](ek); const pa = ac(a, s1, d1).then((r) => kapat(a, r));
    await bekle(300); const [s2, d2] = await SILME[sm](b, ek); const rs = await kapat(b, await ac(b, s2, d2)); const rt = await pa;
    const d = await durum(a); await a.end(); await b.end();
    console.log(`  [${taban}] ${tm} × ${sm}: teslim ${yaz_(rt)} · silme ${yaz_(rs)} · ${kisa(d)}`);
    const kilitlenme = rt.kod === "40P01" || rs.kod === "40P01";
    denetle(!kilitlenme && tutarli(d), `[${taban}] ${tm} × ${sm}: pencere içinde başlayan silme — kilitlenme yok, tutarlı`);
    sil(db);
  }
  console.log(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
