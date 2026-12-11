#!/usr/bin/env node
// 208 (11 Aralık): AYNI ÜRETİME dokunan yolların kilit sırası — GENİŞLETİLMİŞ PENCERELİ yarış. Yeniden deneme YOK: her işlem bir kez
// gönderilir, sonucu olduğu gibi ölçülür (hata gizlenmez).
//
// Pencere nasıl genişletilir (YALNIZ sınama kopyasında): public.zz_uyu() yalnız oturum ayarı zz.uyu = '1' olan işlemde 1,5 sn uyur;
// bu ayarı yalnız BİRİNCİ işlem kurar. Böylece birinci işlem kilitlerinin bir kısmını tutarken durur, ikinci işlem (300 ms sonra) tam
// bu aralıkta başlar. Uyku noktaları gövdedeki metne göre eklenir; her çapa TAM BİR KEZ bulunmalı, yoksa sınama durur (sessiz kayma yok):
//   teslim            : stk_fis BEFORE INSERT 'aa_zz_uyu' (ad sırası rez_sunucu_kilit'ten önce) → b4 üretim kilidi tutulur, rezervasyon henüz değil
//   uretim_plan_geri_al: 'v_sil_sonuc := public.uretim_sil(' satırından önce → kalem + rezervasyon (+208'de üretim) tutulur
//   uretim_sil        : stk_fis FOR UPDATE satırından sonra → eski: fiş tutulur, üretim değil / 208: üretim + fiş tutulur
//   fis_iptal         : 'update public.stk_fis set iptal = true' satırından önce → üretim (b4_iptal_denetle) + fiş tutulur, rezervasyon (tetik) değil
// Çiftler, iki sırayla (birinci = uyuyan):
//   T [s1: planlandı, rez 3 m, iş yok]: teslim {sade fis_kes, fis_kes_rez} × {uretim_plan_geri_al, uretim_sil}
//   İ [s3: 4 çift teslimli, açık işler kaldırılmış]: iptal {fis_iptal_rez (istemci teslim geri alma), fis_iptal (istemci tek fiş geri
//     alma: 076 üretim silme, 080 iş verme geri alma, 100 fiş geri al), fis_iptal_toplu (tek başına; istemcide
//     yalnız fis_iptal_rez yoksa kullanılan yedek)} × {uretim_plan_geri_al, uretim_sil}
//   B [s1 / s3]: sipariş iptali fis_bag_coz × {teslim sade, teslim rez, fis_iptal_rez, fis_iptal}
// Beklenti (her taban için aynı, katı): 40P01 yok · birinci sıradaki işlem kazanır, ikincisi bekler ve ardından kurala göre sonuçlanır
// · sahipsiz kayıt yok · rezervasyon tüketileni = iz toplamı, açık 'kes' izi ≤ 1 (çift etki yok) · teslim kabulse tüketilen 3.
// Kullanım: KOPRU_PG=… TABANLAR=zincir_9206,zincir_9208 node sunucu-208-kilit-sirasi-yaris.js   (taban_g_s1 / taban_g_s3 şablonları)
"use strict";
const { execFileSync } = require("child_process");
const { Client } = require(process.env.KOPRU_PG || "pg");
const TABANLAR = (process.env.TABANLAR || "zincir_9206,zincir_9208").split(",").filter(Boolean);
const EMIR = process.env.EMIR || "uretim-mxiirh8r-5483";
const REZ = process.env.REZ || "srez-mxiirh8r-vxtr";
const FIS3 = process.env.FIS3 || "ÜRT-261211001";
const YONETICI = "ali@atolye.local";
const UYKU = 1.5, GECIKME = 300;
const psql = (db, sql) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db], { input: sql, encoding: "utf8" }).trim();
const sonuc = {};   // taban → {gecen, kalan}
let sayac = 0;
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const sil = (ad) => psql("postgres", `drop database if exists ${ad} with (force)`);
async function baglan(db) { const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect(); return c; }

// Sınama kopyası: şablondan kopya + zz_uyu + çapalara uyku. Çapa bulunamazsa / birden çoksa DURUR.
const CAPALAR = [
  ["uretim_plan_geri_al", "  v_sil_sonuc := public.uretim_sil(", "önce"],
  ["uretim_sil", "  perform 1 from public.stk_fis where id = any(v_kilitli) order by id for update;", "sonra"],
  ["fis_iptal", "    update public.stk_fis set iptal = true", "önce"],
  ["fis_bag_coz", "    order by ff.id for update;", "sonra"],
];
async function kopya(taban, s, ek = "") {
  const ad = `yt8_${process.pid}_${++sayac}`;
  psql("postgres", `drop database if exists ${ad}; create database ${ad} template ${taban}_g_${s};`);
  const c = await baglan(ad);
  await c.query(`create function public.zz_uyu() returns void language plpgsql as $$ begin
      if current_setting('zz.uyu', true) = '1' then perform pg_sleep(${UYKU}); end if; end $$;
    create function public.zz_uyu_tetik() returns trigger language plpgsql as $$ begin
      if new.uretim_id is not null then perform public.zz_uyu(); end if; return new; end $$;
    create trigger aa_zz_uyu before insert on public.stk_fis for each row execute function public.zz_uyu_tetik();`);
  for (const [fn, capa, yer] of CAPALAR) {
    const def = (await c.query("select pg_get_functiondef(p.oid) d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = $1", [fn])).rows;
    if (def.length !== 1) throw new Error(`${fn}: ${def.length} tanım`);
    const g = def[0].d, adet = g.split(capa).length - 1;
    if (adet !== 1) throw new Error(`${fn}: çapa ${adet} kez bulundu — sınama durduruldu`);
    await c.query(g.replace(capa, yer === "önce" ? `  perform public.zz_uyu();\n${capa}` : `${capa}\n  perform public.zz_uyu();`));
  }
  if (ek) await c.query(ek);
  await c.end();
  return ad;
}

// Oturum: Yönetici; birinci işlem zz.uyu = '1' (yalnız kendi işleminde). Tek gönderim, sonra commit; hata → rollback, {kod}.
async function calistir(c, [sql, deg], uyu) {
  const t0 = Date.now();
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true), set_config('zz.uyu', $3, true)",
    [JSON.stringify({ email: YONETICI, role: "authenticated" }), JSON.stringify({ "x-atolye-surum": "9.999.999" }), uyu ? "1" : "0"]);
  try { await c.query(sql, deg); await c.query("commit"); return { ok: true, ms: Date.now() - t0 }; }
  catch (e) {
    await c.query("rollback").catch(() => {});
    // AYRINTI=1: kilitlenme döngüsünü (hangi süreç hangi kilidi bekliyor) ve sunucudaki çağrı yerini yaz — teşhis için, sonucu değiştirmez.
    if (e.code === "40P01" && process.env.AYRINTI) console.log(`      [40P01] ${String(e.detail).replace(/\n/g, " ¦ ")} ¦ yer: ${String(e.where || "").split("\n").slice(0, 4).join(" ← ")}`);
    return { ok: false, kod: e.code, ileti: String(e.message).slice(0, 110), ms: Date.now() - t0 };
  }
}
const yaz_ = (s) => (s.ok ? "TAMAM" : `RET ${s.kod}${s.ileti ? " " + s.ileti.split(" — ")[0].slice(0, 60) : ""}`);

const teslimYuk = (ek, rez) => [JSON.stringify(Object.assign(rez ? { rez: [{ id: REZ, once: 0, sonra: 3 }], rezFisler: [] } : {}, {
  istek: `ist-y8-${ek}`, fis: { aile: "stok", onek: "ÜRT", tur: "Üretim", kaynak: "Üretim", uretimId: EMIR, cariId: "zc-usta", tutar: 20,
    ek: { proses: "Üretim", uretimFisAdi: "10001-Üretim", receteTuketimi: true } },
  stok: { satirlar: [
    { id: `hrk8-${ek}-t`, urunId: "zc-deri", renkId: "r-siyah", miktar: -3, kaynak: "Üretim", uretimId: EMIR,
      ek: { receteMiktar: 0.5, receteProses: "Üretim", receteUrunId: "inc-bot", uretimFisAdi: "10001-Üretim", receteSatirId: "rs-zc-1" } },
    { id: `hrk8-${ek}-g`, urunId: "inc-bot", renkId: "k-1054", olcuId: "b-40", miktar: 4, kaynak: "Üretim", uretimId: EMIR, ek: { uretimFisAdi: "10001-Üretim-Giriş" } }] },
  cari: { satirlar: [{ id: `hrk8-${ek}-c`, cari_id: "zc-usta", yon: "Alacak", tutar: 20, tarih: "2026-12-07", defter: "Genel", uretim_id: EMIR,
    aciklama: "işçilik", ek: { islemTipi: "İşçilik", uretimFisAdi: "10001-Üretim-İşçilik" } }] } }))];
const TESLIM = { "sade fis_kes": (ek) => ["select public.fis_kes($1::jsonb)", teslimYuk(ek, false)],
                 "fis_kes_rez": (ek) => ["select public.fis_kes_rez($1::jsonb)", teslimYuk(ek, true)] };
async function planYuk(c, ek) {
  const k = (await c.query("select jsonb_build_object('id', id, 'miktar', miktar, 'karsilanan', karsilanan, 'referansNo', planlama ->> 'referansNo') once,"
    + " to_jsonb(s) || '{\"planlama\": null}'::jsonb satir from public.siparis_kalemleri s where planlama ->> 'referansNo' = '10001'")).rows;
  return [JSON.stringify({ istek: `ist-p8-${ek}`, id: EMIR, uretimNo: "10001", sebep: "yarış", kalemOnce: k.map((x) => x.once), kalemSatirlari: k.map((x) => x.satir), kalemSil: [] })];
}
const SILME = { uretim_plan_geri_al: async (c, ek) => ["select public.uretim_plan_geri_al($1::jsonb)", await planYuk(c, ek)],
                uretim_sil: async () => ["select public.uretim_sil($1::jsonb)", [JSON.stringify({ id: EMIR, sebep: "yarış" })]] };
const IPTAL = { fis_iptal_rez: () => ["select public.fis_iptal_rez($1::jsonb)", [JSON.stringify({ fisler: [FIS3], sebep: "yarış" })]],
                fis_iptal: () => ["select public.fis_iptal($1::jsonb)", [JSON.stringify({ no: FIS3, sebep: "yarış" })]],
                fis_iptal_toplu: () => ["select public.fis_iptal_toplu($1::jsonb)", [JSON.stringify({ fisler: [FIS3], sebep: "yarış" })]] };
// Sipariş iptali (087 silme zinciri → fis_bag_coz): rezervasyon siparişinin bağlarını çözer; üretim fişi bu fiş kümesine girer
// (fiş satırı rezervasyon_siparis_id = sipariş) ve üretim satırı da (uretim.rezervasyon_siparis_id). Silme değil (sil: false).
const BAG = () => ["select public.fis_bag_coz($1::jsonb)", [JSON.stringify({ siparisId: process.env.SIPARIS || "sp-inc-1", siparisNo: process.env.SIPARIS_NO || "SAT-9001", sil: false })]];
const IPTAL_SUZ = (process.env.IPTAL || "").split(",").filter(Boolean);

const DURUM = `select (select count(*)::int from public.uretim where id = '${EMIR}') uretim,
  (select count(*)::int from public.stk_fis where uretim_id = '${EMIR}' and not iptal) fis,
  (select count(*)::int from public.stok_rezervasyonlari where id = '${REZ}') rez_var,
  (select coalesce(tuketilen, 0)::float from public.stok_rezervasyonlari where id = '${REZ}') tuk,
  (select coalesce(sum(artis), 0)::float from public.rez_tuketim_iz where rez_id = '${REZ}') iz_top,
  (select count(*)::int from public.rez_tuketim_iz where rez_id = '${REZ}' and yon = 'kes' and not geri_alindi) kes_acik,
  (select count(*)::int from public.uretim_atamalari a where not exists (select 1 from public.uretim u where u.id = a.uretim_id))
  + (select count(*)::int from public.stk_fis f where f.uretim_id is not null and not f.iptal and not exists (select 1 from public.uretim u where u.id::text = f.uretim_id))
  + (select count(*)::int from public.stk_hareket h where h.uretim_id is not null and not h.iptal and not exists (select 1 from public.uretim u where u.id::text = h.uretim_id))
  + (select count(*)::int from public.car_hareket h where h.uretim_id is not null and not h.iptal and not exists (select 1 from public.uretim u where u.id::text = h.uretim_id))
  + (select count(*)::int from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where f.iptal <> h.iptal) sahipsiz`;
const kisa = (d) => `üretim ${d.uretim} · fiş ${d.fis} · rez ${d.rez_var ? `tük ${d.tuk} / iz ${d.iz_top} / açık kes ${d.kes_acik}` : "yok"} · sahipsiz/yarım ${d.sahipsiz}`;
const tutarli = (d) => d.sahipsiz === 0 && (!d.rez_var || (Math.abs(d.tuk - d.iz_top) < 1e-6 && d.kes_acik <= 1)) && (d.uretim === 1 || d.fis === 0);

// Birinci başlar (uyur), GECIKME sonra ikinci başlar; ikisi de kendiliğinden biter. İkinci, birincinin uykusu süresince beklediyse
// süresi ≥ (UYKU·1000 − GECIKME − pay) olur.
async function yaris(db, birinci, ikinci) {
  const a = await baglan(db), b = await baglan(db);
  const y1 = await birinci(a), pa = calistir(a, y1, true);
  await bekle(GECIKME);
  const y2 = await ikinci(b), r2 = await calistir(b, y2, false), r1 = await pa;
  const d = (await a.query(DURUM)).rows[0];
  await a.end(); await b.end();
  return { r1, r2, d, bekledi: r2.ms >= UYKU * 1000 - GECIKME - 250 };
}

(async () => {
  for (const t of TABANLAR) for (const s of ["s1", "s3"]) psql(`${t}_g_${s}`, "select 1");
  console.log(`sunucu-208-kilit-sirasi-yaris · uyku ${UYKU} sn · gecikme ${GECIKME} ms · tabanlar ${TABANLAR.join(", ")}`);
  const TEMIZLE = `delete from public.uretim_atamalari where uretim_id = '${EMIR}';
    update public.uretim set proses_ilerleme = (select jsonb_agg(e - 'atamalar' || jsonb_build_object('verildiMi', false, 'tamamlandiMi', false)) from jsonb_array_elements(proses_ilerleme) e) where id = '${EMIR}';`;
  for (const taban of TABANLAR) {
    const st = sonuc[taban] = { gecen: 0, kalan: 0, kalanlar: [] };
    const denetle = (k, metin) => { if (k) st.gecen += 1; else { st.kalan += 1; st.kalanlar.push(metin); } console.log(`    ${k ? "✓" : "✗"} ${metin}`); };
    const md = psql(`${taban}_g_s1`, "select string_agg(proname || ' ' || left(md5(prosrc), 8), ' · ' order by proname) from pg_proc where proname in ('uretim_plan_geri_al', 'uretim_sil', 'fis_iptal_toplu', 'fis_iptal_rez')");
    console.log(`\n══ TABAN ${taban} · ${md}`);

    console.log("■ T — teslim ↔ silme (s1)");
    for (const tm of Object.keys(TESLIM)) for (const sm of Object.keys(SILME)) for (const sira of ["teslim önce", "silme önce"]) {
      if (process.env.YALNIZ_IPTAL) continue;   // teşhis: yalnız iptal çiftleri (kopya açılmadan atlanır)
      const db = await kopya(taban, "s1"); const ek = `${taban}-${++sayac}`;
      const T = async () => TESLIM[tm](ek), Sx = async (c) => SILME[sm](c, ek);
      const r = sira === "teslim önce" ? await yaris(db, T, Sx) : await yaris(db, Sx, T);
      const [rt, rs] = sira === "teslim önce" ? [r.r1, r.r2] : [r.r2, r.r1];
      console.log(`  ${tm} × ${sm} · ${sira}: teslim ${yaz_(rt)} (${rt.ms} ms) · silme ${yaz_(rs)} (${rs.ms} ms) · ${kisa(r.d)}`);
      const kilitlenme = rt.kod === "40P01" || rs.kod === "40P01";
      const beklenen = sira === "teslim önce" ? (rt.ok && !rs.ok && r.d.uretim === 1 && r.d.fis === 1 && r.d.tuk === 3 && r.d.kes_acik === 1)
                                              : (rs.ok && !rt.ok && r.d.uretim === 0 && r.d.fis === 0);
      denetle(!kilitlenme && r.bekledi && beklenen && tutarli(r.d),
        `${tm} × ${sm} · ${sira}: kilitlenme yok, ikinci bekledi, yalnız birinci işlendi, yarım kayıt / çift etki yok`);
      sil(db);
    }

    console.log("■ İ — teslim iptali ↔ silme (s3, açık işler kaldırılmış)");
    for (const im of Object.keys(IPTAL).filter((x) => !IPTAL_SUZ.length || IPTAL_SUZ.includes(x))) for (const sm of Object.keys(SILME)) for (const sira of ["iptal önce", "silme önce"]) {
      const db = await kopya(taban, "s3", TEMIZLE); const ek = `${taban}-${++sayac}`;
      const I = async () => IPTAL[im](), Sx = async (c) => SILME[sm](c, ek);
      const r = sira === "iptal önce" ? await yaris(db, I, Sx) : await yaris(db, Sx, I);
      const [ri, rs] = sira === "iptal önce" ? [r.r1, r.r2] : [r.r2, r.r1];
      console.log(`  ${im} × ${sm} · ${sira}: iptal ${yaz_(ri)} (${ri.ms} ms) · silme ${yaz_(rs)} (${rs.ms} ms) · ${kisa(r.d)}`);
      const kilitlenme = ri.kod === "40P01" || rs.kod === "40P01";
      // İptal önce: iptal işlenir, silme bekler ve fişi iptal görüp üretimi siler. Silme önce: geçerli fiş var → silme reddedilir,
      // iptal bekler ve ardından işlenir (üretim kalır, fiş iptal).
      const beklenen = sira === "iptal önce" ? (ri.ok && rs.ok && r.d.uretim === 0 && r.d.fis === 0)
                                             : (!rs.ok && ri.ok && r.d.uretim === 1 && r.d.fis === 0);
      denetle(!kilitlenme && r.bekledi && beklenen && tutarli(r.d),
        `${im} × ${sm} · ${sira}: kilitlenme yok, ikinci bekledi, beklenen taraf işlendi, yarım kayıt / çift etki yok`);
      sil(db);
    }

    // B — sipariş iptali (fis_bag_coz) ↔ teslim / teslim iptali. Beklenti: kilitlenme yok, son durum tutarlı ve sonuç iki işlemin SIRALI
    // çalıştırılmasıyla alınan sonuçlardan biri (ölçüldü: önce fis_bag_coz sonra fis_kes_rez → KR147; tersi → ikisi de TAMAM): ikisi de işlenir; YALNIZ sipariş iptali önce biter ve teslim
    // rezervasyonlu gelirse teslim KR147 ile durur (rezervasyon silindi, "Hiçbir kayıt değişmedi") — sıralı çalıştırmanın aynısı.
    // İlk sürüm bu durumu "ikisi de işlenir" diye bekliyordu (yaris208-2 çıktısında 1 kaldı olarak duruyor); 206'da teslim, uyuyan
    // sipariş iptalinin üretimi henüz kilitlememesi sayesinde araya girip önce bitiyordu — o da sıralı sonuçlardan biri.
    // (Bekleme şartı yok: eski sırada bag_coz uyurken üretimi henüz tutmaz.)
    console.log("■ B — sipariş iptali (fis_bag_coz) ↔ teslim (s1) / teslim iptali (s3)");
    const KARSI_B = [["sade fis_kes", "s1", "", (ek) => TESLIM["sade fis_kes"](ek)], ["fis_kes_rez", "s1", "", (ek) => TESLIM["fis_kes_rez"](ek)],
      ["fis_iptal_rez", "s3", TEMIZLE, () => IPTAL.fis_iptal_rez()], ["fis_iptal", "s3", TEMIZLE, () => IPTAL.fis_iptal()]];
    for (const [km, s, ekSql, yuk] of KARSI_B) for (const sira of ["karşı önce", "sipariş iptali önce"]) {
      if (process.env.YALNIZ_IPTAL && s === "s1") continue;
      const db = await kopya(taban, s, ekSql); const ek = `${taban}-${++sayac}`;
      const K = async () => yuk(ek), Bx = async () => BAG();
      const r = sira === "karşı önce" ? await yaris(db, K, Bx) : await yaris(db, Bx, K);
      const [rk, rb] = sira === "karşı önce" ? [r.r1, r.r2] : [r.r2, r.r1];
      console.log(`  ${km} × fis_bag_coz · ${sira}: ${km} ${yaz_(rk)} (${rk.ms} ms) · sipariş iptali ${yaz_(rb)} (${rb.ms} ms) · ${kisa(r.d)}`);
      const kilitlenme = rk.kod === "40P01" || rb.kod === "40P01";
      const siraliSonuc = (rk.ok && rb.ok) || (km === "fis_kes_rez" && rb.ok && rk.kod === "KR147" && r.d.fis === 0);
      denetle(!kilitlenme && siraliSonuc && tutarli(r.d), `${km} × fis_bag_coz · ${sira}: kilitlenme yok, sonuç sıralı çalıştırmanınkiyle aynı, yarım kayıt / çift etki yok`);
      sil(db);
    }
  }
  console.log("\nSONUÇ");
  for (const t of TABANLAR) console.log(`  ${t}: ${sonuc[t].gecen} geçti, ${sonuc[t].kalan} kaldı${sonuc[t].kalan ? " — " + sonuc[t].kalanlar.map((x) => x.split(":")[0]).join(" | ") : ""}`);
  process.exit(TABANLAR.some((t) => sonuc[t].kalan) ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
