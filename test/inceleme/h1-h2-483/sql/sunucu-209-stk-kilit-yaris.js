#!/usr/bin/env node
// 209 (11 Aralık): stk_yaz, stk_renk_tasi, stk_fis_iptal — ortak kilitlerle (kalem → üretim → fiş → rezervasyon → ilk yazma
// `degisiklik`) TERS SIRA var mı? Hedefli, GENİŞLETİLMİŞ PENCERELİ yarış. Yeni özellik değil, ürün kodu DEĞİŞMEZ; yalnız ölçer.
// Yeniden deneme YOK: her işlem bir kez gönderilir, sonucu olduğu gibi yazılır (hata gizlenmez).
//
// Statik okuma (pg_get_functiondef + tetikleyiciler, canlıya hizalı kopya):
//   stk_fis_iptal : fiş FOR UPDATE → UPDATE stk_fis iptal → BEFORE tetikleyici fis_baslik_koru: fiş kuralı etkinken (fis_aktif ya da
//                   min_istemci_surum dolu) ya da fiş istek kimlikliyse kapı kapalı → RET. Yani yalnız fiş satırını tutup düşer.
//                   Kural kapalı + istek kimliksiz (eski) fişte geçerdi: fiş → (rez_fis_iptal_tetik) ÜRETİM → rezervasyon — 208'in
//                   üretim → fiş sırasına TERS. Bu yüzden R1K karşı-olgusu.
//   stk_yaz       : varyantAc (stk_varyant UPDATE → satır kilidi; ifade sonunda degisiklik_bump → `degisiklik` satırı) → satirlar:
//                   stk_fis FOR UPDATE → hareket → fis_satir_koru (kapı kapalıysa RET). fis_kes içinden çağrıldığında fiş YENİ (kendi
//                   satırı). Doğrudan çağrıda: varyant → degisiklik → fiş.
//   stk_renk_tasi : kalem → fiş FOR UPDATE → stk_hareket UPDATE (→ degisiklik) → hedef varyant UPDATE + kaynak varyant DELETE.
//                   Ortak sırayla aynı yönde; ama degisiklik'i varyanttan ÖNCE alır → stk_yaz'ın varyant → degisiklik sırasına TERS.
// Bölümler (s3 anlık görüntüsü: 4 çift teslimli, açık işler kaldırılmış; zc-deri Siyah → Taba, hedef varyant kurulumda eklenir):
//   R1  stk_fis_iptal(ÜRT fişi) × uretim_plan_geri_al, iki sıra — kural etkin (canlı durumu)              → kilitlenme OLMAMALI
//   R1K aynısı, kural kapalı + fişin istek kimliği boş (KARŞI-OLGU, canlıda bu durum yok sayılmaz; yalnız gösterir)
//   R2a stk_yaz {varyantAc başka varyant + satirlar(ÜRT fişi)} × stk_renk_tasi, iki sıra (istemci bu yükü GÖNDERMEZ: fiş defteri
//       kuruluyken hareketli stk_yaz 038'de yerelde durur; elle REST çağrısıyla ulaşılır)
//   R2b stk_yaz {varyantAc: renk_tasi'nin KAYNAK varyantı, minStok} × stk_renk_tasi, iki sıra (istemcinin GERÇEK yükü: ürün kartı)
//   R3  stk_renk_tasi × {fis_iptal_rez, fis_iptal, uretim_plan_geri_al, uretim_sil, fis_bag_coz}, iki sıra → kilitlenme OLMAMALI
// Kullanım: KOPRU_PG=… TABANLAR=zincir_9206,zincir_9208 node sunucu-209-stk-kilit-yaris.js   (taban_g_s3 şablonu)
"use strict";
const { execFileSync } = require("child_process");
const { Client } = require(process.env.KOPRU_PG || "pg");
const TABANLAR = (process.env.TABANLAR || "zincir_9206,zincir_9208").split(",").filter(Boolean);
const EMIR = process.env.EMIR || "uretim-mxiirh8r-5483";
const REZ = process.env.REZ || "srez-mxiirh8r-vxtr";
const FIS3 = process.env.FIS3 || "ÜRT-261211001";
const KAYNAK_V = "v-zc-deri", HEDEF_V = "v-zc-deri-zz-taba", HEDEF_RENK = "srenk-b0f70f1be079", BASKA_V = "vry-inc-40";
const YONETICI = "ali@atolye.local";
const UYKU = 1.5, GECIKME = 300;
const psql = (db, sql) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db], { input: sql, encoding: "utf8" }).trim();
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
let sayac = 0;
async function baglan(db) { const c = new Client({ host: "localhost", database: db, user: "postgres" }); await c.connect(); return c; }

// Uyku noktaları: çapa TAM BİR KEZ bulunmalı, yoksa sınama durur.
const GOVDE_CAPA = {
  plan: ["uretim_plan_geri_al", "  v_sil_sonuc := public.uretim_sil(", "önce"],          // kalem + (208'de üretim) + rezervasyon tutulur, fiş değil
  sil: ["uretim_sil", "  perform 1 from public.stk_fis where id = any(v_kilitli) order by id for update;", "sonra"],
  iptal: ["fis_iptal", "    update public.stk_fis set iptal = true", "önce"],
  bag: ["fis_bag_coz", "    order by ff.id for update;", "sonra"],
  renk_fis: ["stk_renk_tasi", "    order by f.id for update;", "sonra"],                     // kalem + fiş tutulur, degisiklik değil
  renk_yaz: ["stk_renk_tasi", "        get diagnostics n = row_count; n_tasinan := n_tasinan + n;", "sonra"],   // fiş + hareket + degisiklik tutulur, varyant değil
  yaz_satir: ["stk_yaz", "  for s in select * from jsonb_array_elements(coalesce(p -> 'satirlar', '[]'::jsonb)) loop", "önce"], // varyant + degisiklik tutulur, fiş değil
};
// Tetikleyiciyle uyku (gövdeye çapa konamayan noktalar): ad sırası 'aa_' → koruma tetikleyicilerinden ÖNCE.
const TETIK = {
  iptal_once: `create trigger aa_zz_iptal_uyu before update of iptal on public.stk_fis for each row execute function public.zz_uyu_tetik();`, // fiş tutulur
  varyant_sonra: `create trigger aa_zz_varyant_uyu after update on public.stk_varyant for each row execute function public.zz_uyu_tetik();`, // varyant tutulur, degisiklik (ifade sonu) değil
};
async function kopya(taban, noktalar, ek) {
  const ad = `yt9_${process.pid}_${++sayac}`;
  psql("postgres", `drop database if exists ${ad}; create database ${ad} template ${taban}_g_s3;`);
  const c = await baglan(ad);
  try {
  await c.query(`create function public.zz_uyu() returns void language plpgsql as $$ begin
      if current_setting('zz.uyu', true) = '1' then perform pg_sleep(${UYKU}); end if; end $$;
    create function public.zz_uyu_tetik() returns trigger language plpgsql as $$ begin perform public.zz_uyu(); return new; end $$;`);
  for (const n of noktalar) {
    if (TETIK[n]) { await c.query(TETIK[n]); continue; }
    const [fn, capa, yer] = GOVDE_CAPA[n];
    const def = (await c.query("select pg_get_functiondef(p.oid) d from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = $1", [fn])).rows;
    if (def.length !== 1) throw new Error(`${fn}: ${def.length} tanım`);
    const g = def[0].d, adet = g.split(capa).length - 1;
    if (adet !== 1) throw new Error(`${fn}: çapa ${adet} kez bulundu — sınama durduruldu`);
    await c.query(g.replace(capa, yer === "önce" ? `  perform public.zz_uyu();\n${capa}` : `${capa}\n  perform public.zz_uyu();`));
  }
  // Ortak hazırlık (postgres, jwt yok → istemci korumaları devre dışı DEĞİL, yalnız oturumsuz yazma yolu): açık işler kaldırılır
  // (208 İ bölümüyle aynı), renk taşıma hedefi zc-deri / Taba varyantı eklenir (hareketsiz).
  await c.query(`delete from public.uretim_atamalari where uretim_id = '${EMIR}';
    update public.uretim set proses_ilerleme = (select jsonb_agg(e - 'atamalar' || jsonb_build_object('verildiMi', false, 'tamamlandiMi', false)) from jsonb_array_elements(proses_ilerleme) e) where id = '${EMIR}';
    insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('${HEDEF_V}', 'zc-deri', '${HEDEF_RENK}', null);`);
  if (ek) await c.query(ek);
  } catch (e) { await c.end(); psql("postgres", `drop database if exists ${ad} with (force)`); throw e; }
  await c.end();
  return ad;
}

async function calistir(c, [sql, deg], uyu) {
  const t0 = Date.now();
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true), set_config('zz.uyu', $3, true)",
    [JSON.stringify({ email: YONETICI, role: "authenticated" }), JSON.stringify({ "x-atolye-surum": "9.999.999" }), uyu ? "1" : "0"]);
  try { await c.query(sql, deg); await c.query("commit"); return { ok: true, ms: Date.now() - t0 }; }
  catch (e) {
    await c.query("rollback").catch(() => {});
    if (e.code === "40P01" && process.env.AYRINTI) console.log(`      [40P01] ${String(e.detail).replace(/\n/g, " ¦ ")} ¦ yer: ${String(e.where || "").split("\n").slice(0, 3).join(" ← ")}`);
    return { ok: false, kod: e.code, ileti: String(e.message).slice(0, 90), ms: Date.now() - t0 };
  }
}
const yaz_ = (s) => (s.ok ? "TAMAM" : `RET ${s.kod} ${String(s.ileti || "").split(" — ")[0].slice(0, 55)}`);

const IS = {
  stk_fis_iptal: () => ["select public.stk_fis_iptal($1, $2)", [FIS3, "yarış"]],
  plan: async (c) => {
    const k = (await c.query("select jsonb_build_object('id', id, 'miktar', miktar, 'karsilanan', karsilanan, 'referansNo', planlama ->> 'referansNo') once,"
      + " to_jsonb(s) || '{\"planlama\": null}'::jsonb satir from public.siparis_kalemleri s where planlama ->> 'referansNo' = '10001'")).rows;
    return ["select public.uretim_plan_geri_al($1::jsonb)", [JSON.stringify({ istek: `ist-p9-${Date.now()}`, id: EMIR, uretimNo: "10001", sebep: "yarış", kalemOnce: k.map((x) => x.once), kalemSatirlari: k.map((x) => x.satir), kalemSil: [] })]];
  },
  sil: () => ["select public.uretim_sil($1::jsonb)", [JSON.stringify({ id: EMIR, sebep: "yarış" })]],
  fis_iptal_rez: () => ["select public.fis_iptal_rez($1::jsonb)", [JSON.stringify({ fisler: [FIS3], sebep: "yarış" })]],
  fis_iptal: () => ["select public.fis_iptal($1::jsonb)", [JSON.stringify({ no: FIS3, sebep: "yarış" })]],
  fis_bag_coz: () => ["select public.fis_bag_coz($1::jsonb)", [JSON.stringify({ siparisId: "sp-inc-1", siparisNo: "SAT-9001", sil: false })]],
  renk: () => ["select public.stk_renk_tasi($1::jsonb)", [JSON.stringify({ eslesmeler: [{ urunId: "zc-deri", eski: "Siyah", yeni: "Taba" }] })]],
  yaz_satirli: () => ["select public.stk_yaz($1::jsonb)", [JSON.stringify({ varyantAc: [{ urunId: "inc-bot", varyantId: BASKA_V, renkId: "k-1054", olcuId: "b-40", minStok: 7 }],
    satirlar: [{ id: "zz-hrk-209", fisId: FIS3, urunId: "zc-deri", varyantId: KAYNAK_V, renkId: "r-siyah", miktar: 1, kaynak: "Üretim" }] })]],
  yaz_varyant: () => ["select public.stk_yaz($1::jsonb)", [JSON.stringify({ varyantAc: [{ urunId: "zc-deri", varyantId: KAYNAK_V, renkId: "r-siyah", minStok: 9 }] })]],
};

const DURUM = `select (select count(*)::int from public.uretim where id = '${EMIR}') uretim,
  (select count(*)::int from public.stk_fis where uretim_id = '${EMIR}' and not iptal) fis,
  (select count(*)::int from public.stok_rezervasyonlari where id = '${REZ}') rez_var,
  (select coalesce(tuketilen, 0)::float from public.stok_rezervasyonlari where id = '${REZ}') tuk,
  (select coalesce(sum(artis), 0)::float from public.rez_tuketim_iz where rez_id = '${REZ}') iz_top,
  (select count(*)::int from public.rez_tuketim_iz where rez_id = '${REZ}' and yon = 'kes' and not geri_alindi) kes_acik,
  (select count(*)::int from public.stk_varyant where id = '${KAYNAK_V}') kaynak_var,
  (select count(*)::int from public.stk_hareket where varyant_id = '${KAYNAK_V}') h_kaynak,
  (select count(*)::int from public.stk_hareket where varyant_id = '${HEDEF_V}') h_hedef,
  (select count(*)::int from public.stk_hareket where id = 'zz-hrk-209') yaz_satir,
  (select count(*)::int from public.uretim_atamalari a where not exists (select 1 from public.uretim u where u.id = a.uretim_id))
  + (select count(*)::int from public.stk_fis f where f.uretim_id is not null and not f.iptal and not exists (select 1 from public.uretim u where u.id::text = f.uretim_id))
  + (select count(*)::int from public.stk_hareket h where h.uretim_id is not null and not h.iptal and not exists (select 1 from public.uretim u where u.id::text = h.uretim_id))
  + (select count(*)::int from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where f.iptal <> h.iptal) sahipsiz`;
const kisa = (d) => `üretim ${d.uretim} · fiş ${d.fis} · rez ${d.rez_var ? `tük ${d.tuk}/iz ${d.iz_top}/açık kes ${d.kes_acik}` : "yok"} · kaynak varyant ${d.kaynak_var} (hareket ${d.h_kaynak}) · hedef hareket ${d.h_hedef} · yarım ${d.sahipsiz}`;
// Renk taşıma ya hiç olmadı (kaynak var, 2 hareket kaynakta) ya tam oldu (kaynak yok, 2 hareket hedefte) — arası yarım kayıt.
const tutarli = (d) => d.sahipsiz === 0 && d.yaz_satir === 0 && (!d.rez_var || (Math.abs(d.tuk - d.iz_top) < 1e-6 && d.kes_acik <= 1))
  && ((d.kaynak_var === 1 && d.h_kaynak === 2 && d.h_hedef === 0) || (d.kaynak_var === 0 && d.h_kaynak === 0 && d.h_hedef === 2));

// BOLUM=R1,R1K,R2a,R2b,R3:plan… — yalnız adı verilen bölümleri koşar (boşsa hepsi). Düzeltilen bölümü, tamamlanmış olanları
// yeniden koşmadan sınamak için (11 Aralık, ikinci koşudan sonra: R2a yükü ve R3 plan uyku noktası düzeltildi).
const BOLUM = (process.env.BOLUM || "").split(",").map((x) => x.trim()).filter(Boolean);
const sec = (k) => !BOLUM.length || BOLUM.includes(k) || BOLUM.includes(k.split(":")[0]);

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
  for (const t of TABANLAR) psql(`${t}_g_s3`, "select 1");
  console.log(`sunucu-209-stk-kilit-yaris · uyku ${UYKU} sn · gecikme ${GECIKME} ms · tabanlar ${TABANLAR.join(", ")}`);
  const ozet = {};
  for (const taban of TABANLAR) {
    const md5 = psql(`${taban}_g_s3`, "select string_agg(proname || ' ' || left(md5(replace(prosrc, chr(13), '')), 8), ' · ' order by proname) from pg_proc where proname in ('stk_yaz','stk_renk_tasi','stk_fis_iptal','uretim_sil','uretim_plan_geri_al','fis_iptal')");
    console.log(`\n══ TABAN ${taban} · ${md5}`);
    const st = ozet[taban] = { gecen: 0, kalan: [], risk: [] };
    const say = (ok, metin, risk) => { if (ok) st.gecen += 1; else (risk ? st.risk : st.kalan).push(metin); console.log(`    ${ok ? "✓" : risk ? "✗ RİSK — beklenti tutmadı:" : "✗ beklenti tutmadı:"} ${metin}`); };
    const kos = async (etiket, noktalar, birinci, ikinci, ek) => {
      const db = await kopya(taban, noktalar, ek);
      const r = await yaris(db, birinci, ikinci);
      psql("postgres", `drop database if exists ${db} with (force)`);
      console.log(`  ${etiket}: birinci ${yaz_(r.r1)} (${r.r1.ms} ms) · ikinci ${yaz_(r.r2)} (${r.r2.ms} ms) · ${kisa(r.d)}`);
      return r;
    };
    const kilitYok = (r) => r.r1.kod !== "40P01" && r.r2.kod !== "40P01";

    if (sec("R1")) {
    console.log("■ R1 — stk_fis_iptal × uretim_plan_geri_al (fiş kuralı etkin: canlıya hizalı ayar)");
    for (const [ad, nok, b1, b2] of [["plan önce", ["plan"], IS.plan, IS.stk_fis_iptal], ["stk_fis_iptal önce", ["iptal_once"], IS.stk_fis_iptal, IS.plan]]) {
      const r = await kos(ad, nok, b1, b2);
      const sfi = ad.startsWith("plan") ? r.r2 : r.r1, pl = ad.startsWith("plan") ? r.r1 : r.r2;
      say(kilitYok(r) && !sfi.ok && pl.kod === "KR158" && tutarli(r.d) && r.d.fis === 1,
        `R1 ${ad}: kilitlenme yok; stk_fis_iptal kapıda durdu (yalnız fiş satırını tuttu), plan geri alma KR158; yarım kayıt yok`);
    }
    }
    if (sec("R1K")) {
    console.log("■ R1K — KARŞI-OLGU: fiş kuralı kapalı (fis_aktif=false, min_istemci_surum boş) + fişin istek kimliği boş — canlıda bu durum yok");
    const KAPALI = `update public.stk_ayar set fis_aktif = false, min_istemci_surum = null where id = 'tekil';
      alter table public.stk_fis disable trigger fis_baslik_koru; update public.stk_fis set istek = null where id = '${FIS3}';
      alter table public.stk_fis enable trigger fis_baslik_koru;`;   // yalnız kurulum: istek kolonu kesilmiş fişte değiştirilemez
    for (const [ad, nok, b1, b2] of [["plan önce", ["plan"], IS.plan, IS.stk_fis_iptal], ["stk_fis_iptal önce", ["iptal_once"], IS.stk_fis_iptal, IS.plan]]) {
      const r = await kos(`R1K ${ad}`, nok, b1, b2, KAPALI);
      console.log(`    · karşı-olgu sonucu: ${kilitYok(r) ? "kilitlenme YOK" : "40P01 — gizli ters sıra gösterildi (fiş → üretim)"}; tutarlı ${tutarli(r.d)}`);
    }

    }
    if (sec("R2a")) {
    console.log("■ R2a — stk_yaz {varyantAc + satirlar(ÜRT fişi)} × stk_renk_tasi (elle REST yükü; istemci göndermez)");
    for (const [ad, nok, b1, b2] of [["stk_yaz önce", ["yaz_satir"], IS.yaz_satirli, IS.renk], ["renk taşıma önce", ["renk_fis"], IS.renk, IS.yaz_satirli]]) {
      const r = await kos(ad, nok, b1, b2);
      // İkinci ve üçüncü koşuda yük varyant doğrulamasında (KR076: önce renk, sonra ölçü kimliği eksik) kilit almadan dönmüştü;
      // o koşular R2a'yı SINAMADI. stk_yaz'ın varyantAc'ı geçip satır aşamasına vardığı burada şart: KR07x ile erken dönüş "kaldı".
      const yz = ad.startsWith("stk_yaz") ? r.r1 : r.r2;
      const vardi = !/^KR07/.test(yz.kod || "");
      if (!vardi) say(false, `R2a ${ad}: stk_yaz varyant doğrulamasında döndü (${yz.kod}) — kilit sırası sınanmadı`);
      else say(kilitYok(r) && tutarli(r.d), `R2a ${ad}: kilitlenme yok, renk taşıma yarım değil, stk_yaz satırı yazılmadı`, true);
    }
    }
    if (sec("R2b")) {
    console.log("■ R2b — stk_yaz {varyantAc: renk taşımanın kaynak varyantı} × stk_renk_tasi (istemcinin gerçek ürün kartı yükü)");
    for (const [ad, nok, b1, b2] of [["stk_yaz önce", ["varyant_sonra"], IS.yaz_varyant, IS.renk], ["renk taşıma önce", ["renk_yaz"], IS.renk, IS.yaz_varyant]]) {
      const r = await kos(ad, nok, b1, b2);
      say(kilitYok(r) && tutarli(r.d), `R2b ${ad}: kilitlenme yok, renk taşıma yarım değil`, true);
    }

    }
    console.log("■ R3 — stk_renk_tasi × 208 yolları (aynı ÜRT fişi)");
    // plan için uyku noktası uretim_sil İÇİNDEKİ fiş kilidinin hemen ardı ("sil"): ikinci koşuda "plan" noktası (uretim_sil çağrısından
    // önce) kullanılmıştı; orada plan fişi henüz kilitlememiş, renk taşıma ile ortak satır yok → beklemeden geçti (17 ms) ve
    // "bekledi" ölçütü tutmadı. Kilitlenme / yarım kayıt yoktu; ama fiş kilidi örtüşmesi SINANMAMIŞ oldu. Plan uretim_sil'i çağırdığı
    // için "sil" noktası plan yolunda da fiş kilidi tutulurken uyutur.
    for (const [ad, nokKarsi] of [["fis_iptal_rez", "iptal"], ["fis_iptal", "iptal"], ["plan", "sil"], ["sil", "sil"], ["fis_bag_coz", "bag"]]) {
      if (!sec(`R3:${ad}`)) continue;
      for (const sira of ["renk önce", "karşı önce"]) {
        const renkOnce = sira === "renk önce";
        const r = await kos(`${ad} · ${sira}`, [renkOnce ? "renk_fis" : nokKarsi], renkOnce ? IS.renk : IS[ad], renkOnce ? IS[ad] : IS.renk);
        say(kilitYok(r) && r.bekledi && tutarli(r.d) && (renkOnce ? r.r1.ok : r.r2.ok),
          `R3 stk_renk_tasi × ${ad} · ${sira}: kilitlenme yok, ikinci bekledi, renk taşıma işlendi, yarım kayıt yok`);
      }
    }
  }
  console.log("\nSONUÇ");
  for (const [t, s] of Object.entries(ozet)) console.log(`  ${t}: ${s.gecen} geçti · ${s.kalan.length} kaldı${s.kalan.length ? " — " + s.kalan.join(" | ") : ""} · ${s.risk.length} RİSK (kilitlenme ölçüldü)${s.risk.length ? " — " + s.risk.join(" | ") : ""}`);
  process.exitCode = Object.values(ozet).some((s) => s.kalan.length || s.risk.length) ? 1 : 0;
  if (BOLUM.length) console.log(`  (yalnız bölümler: ${BOLUM.join(", ")})`);
})().catch((e) => { console.error("SINAMA DURDU:", e.message); process.exitCode = 2; });
