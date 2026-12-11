#!/usr/bin/env node
// 210 — CANLI 178 KORUMALARI (DOLU KAPASİTE + SATIR BAŞINA GEÇ TAMAMLAMA) SUNUCU HESABIYLA BİRLİKTE KORUNUYOR MU (11 Aralık).
// Kullanıcı: "'DOLU KAPASİTE' ve satır başına geç tamamlama korumalarını kaybetmediğini özellikle sına: çok fiş, birden fazla rezervasyon,
// kısmen uygulanmış iz, yeniden deneme ve geri alma. Kurulum kadar geri alma dosyası da canlıdaki bu korumaları korusun."
// Ortam rez-tuketim-sina / uc-madde-sunucu ile aynı: LOGIN inc_istemci → SET LOCAL ROLE authenticated + JWT + x-atolye-surum 1.744.485.
// Şablonlar (canlıya hizalı 178 gövdeleri — CR'siz abd4ff15 / b8dd4c4d —, damga DOLU, kapı 1.744.485; S2 anlık görüntüsü: iş verildi,
// teslim yok, REZ 3 m tüketilen 0):
//   T178 = rzc_178 (rz256_s2 + kapı 485; 210 YOK) · T210 = rzc_210 (rzc_178 + 210 uygula).
// Beklentiler BAĞIMSIZ yazıldı: sunucu hesabı (210 = 206 formülü) iadesiz fişte düş = min(K, çıkış), K = Σ (miktar − tüketilen) siparişin
// o anahtardaki stok rezervasyonları, dağılım FIFO (tarih, kimlik). REZ2 REZ'in kopyası (aynı tarih) → kimlik sırası REZ < REZ2.
// Fiş A = P0 (adım Üretim, reçeteli deri −3, atama teslimi); B / C / D = ayrı istek, adım Saya, ELLE deri (reçete bağı yok).
// Koşu: KOPRU_PG=… node test/inceleme/h1-h2-483/sql/sunucu-210-koruma.js
const { execFileSync } = require("child_process");
const path = require("path");
const { Client } = require(process.env.KOPRU_PG || "pg");
const T178 = process.env.T178 || "rzc_178", T210 = process.env.T210 || "rzc_210";
const KOK = path.resolve(__dirname, "../../../..");
const UYGULA = process.env.UYGULA_DOSYA || path.join(KOK, "stok-v2/guvenlik/210-rez-sunucu-hesap-uygula.sql");   // karşı-olgu: ilk taslak
const GERIAL = path.join(KOK, "stok-v2/guvenlik/210-rez-sunucu-hesap-geri-al.sql");
const P0 = require(path.join(KOK, "test/inceleme/yuk-rez-178.json"));
const REZ = P0.rez[0].id, REZ2 = "srez-uc-madde-2", REZ3 = "srez-uc-madde-3", REZ4 = "srez-uc-madde-4";
let gecen = 0, kalan = 0, sayac = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} ${ad}: ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(`    · ${s}`);
const psql = (db, sql) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db], { input: sql, encoding: "utf8" }).trim();
const psqlDosya = (db, f) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-U", "postgres", "-d", db, "-f", f], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const yeniDb = (taban) => { const ad = `k210_${process.pid}_${++sayac}`;
  psql("postgres", `set client_min_messages = warning; drop database if exists ${ad}; create database ${ad} template ${taban};`); return ad; };
const sil = (ad) => psql("postgres", `drop database if exists ${ad} with (force)`);
const kopya = (x) => JSON.parse(JSON.stringify(x));
const yeniIstek = (p, ek) => { const y = kopya(p); y.istek = `${p.istek}-${ek}`;
  for (const t of ["stok", "cari"]) for (const s of ((y[t] || {}).satirlar || [])) s.id = `${s.id}-${ek}`; return y; };
async function istemci(db) {
  const c = new Client({ host: "localhost", database: db, user: "inc_istemci" }); await c.connect();
  c.basla = async () => {
    await c.query("begin");
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: "authenticated", email: "ali@atolye.local", sub: "00000000-0000-0000-0000-000000000001" })]);
    await c.query(`select set_config('request.headers', $1, true)`, [JSON.stringify({ "x-atolye-surum": "1.744.485" })]);
    await c.query("set local role authenticated");
  };
  c.rpc = async (ad, p) => { await c.basla();
    try { const r = (await c.query(`select public.${ad}($1::jsonb) r`, [JSON.stringify(p)])).rows[0].r; await c.query("commit"); return r; }
    catch (e) { await c.query("rollback").catch(() => {}); return { hata: e.code, ileti: String(e.message).slice(0, 170) }; } };
  return c;
}
const tuk = (db, id) => Number(psql(db, `select tuketilen from public.stok_rezervasyonlari where id = '${id}'`));
const tum = (db) => [REZ, REZ2, REZ3, REZ4].map((id) => { const v = psql(db, `select tuketilen from public.stok_rezervasyonlari where id = '${id}'`); return v === "" ? null : Number(v); });
// İz özeti: fiş harfi (istek kimliğinden) : rezervasyon : yön : artış (fark 0 olanlar dahil; ↺ = geri alındı)
const izler = (db, harf) => psql(db, `select coalesce(string_agg(coalesce(h.harf, '?') || ':' || case z.rez_id when '${REZ}' then 'REZ' when '${REZ2}' then 'REZ2'
    when '${REZ3}' then 'REZ3' when '${REZ4}' then 'REZ4' else z.rez_id end || ':' || z.yon || ':' || z.artis::float || case when z.geri_alindi then '↺' else '' end, ',' order by z.id), '')
  from public.rez_tuketim_iz z left join (values ${Object.entries(harf).map(([h, ist]) => `('${h}', '${ist}')`).join(", ")}) h(harf, istek)
    on h.istek = (select f.istek from public.stk_fis f where f.id = z.fis_id)`);
const rezEkle = (db, id, miktar) => psql(db, `insert into public.stok_rezervasyonlari select (jsonb_populate_record(null::public.stok_rezervasyonlari,
    to_jsonb(s) || jsonb_build_object('id', '${id}', 'miktar', ${miktar}, 'tuketilen', 0))).* from public.stok_rezervasyonlari s where s.id = '${REZ}'`);
const surum = (db) => psql(db, `select case md5(replace(prosrc, chr(13), '')) when 'abd4ff158597c52ae16a8fec4612cc8e' then '178 canlı' when '2d705c9b711fa7e9bd2a6f8046d393ab' then '210'
    else md5(prosrc) end from pg_proc where oid = 'public.rez_tuketim_uygula(text[],jsonb,text)'::regprocedure`);
const fisA = () => { const p = kopya(P0); delete p.rez; delete p.rezFisler; return p; };
// Atamasız ek fiş (adım `adim` — her fiş ayrı adım: aynı adım başka geçerli fişte KR032), ELLE deri `deri` m (0 → deri satırı yok),
// `iade` > 0 ise aynı deriden "-İade" girişi (iadeli fiş).
const ekFis = (ek, deri, adim = "Saya", iade = 0) => { let p = yeniIstek(fisA(), ek); delete p.alt;
  if (deri) p.stok.satirlar.filter((x) => x.urunId === "zc-deri").forEach((x) => { x.miktar = -deri;
    for (const a of ["receteSatirId", "receteUrunId", "receteMiktar", "receteProses"]) { delete x[a]; delete x.ek[a]; } });
  else p.stok.satirlar = p.stok.satirlar.filter((x) => x.urunId !== "zc-deri");
  if (iade) { const d = kopya(p.stok.satirlar.find((x) => x.urunId === "zc-deri")); d.id = `${d.id}-iade`; d.miktar = iade;
    d.ek.uretimFisAdi = "10001-Üretim-İade"; p.stok.satirlar.push(d); }
  return JSON.parse(JSON.stringify(p).split('"10001-Üretim').join(`"10001-${adim}`)); };

(async () => {
  psql("postgres", `do $$ begin if not exists (select 1 from pg_roles where rolname = 'inc_istemci') then create role inc_istemci login noinherit; end if; end $$; grant authenticated to inc_istemci;`);
  console.log(`sunucu-210-koruma · T178 ${T178} (${surum(T178)}, tamamla ${psql(T178, "select left(md5(replace(prosrc, chr(13), '')), 8) from pg_proc where proname = 'rez_tuketim_tamamla'")}) · T210 ${T210} (${surum(T210)})`);

  // ── K1 GEÇİŞ: KISMEN UYGULANMIŞ İZ kurulum sınırında. A ve B 210'dan ÖNCE kesildi; A'nın kendi isteği REZ'i yazdı (178 izi A:REZ:3);
  //    210 kuruldu; B'nin geç tamamlaması REZ2 için gelir (rezFisler [A]). Canlı 178'de (karşılaştırma, aynı adımlar 210 kurulmadan): REZ2
  //    B'nin derisinden 2 (A'nın derisi DOLU), yeniden deneme zatenUygulandi; B'de deri yoksa KR148. 210'da sonuç AYNI olmalı.
  for (const [ad, kur] of [["178 (karşılaştırma)", false], ["210 sonradan kuruldu", true]]) {
    console.log(`\n■ K1 [${ad}] — geçiş: önceki fişte 178 izi (kısmi), sonraki fişin geç tamamlaması başka rezervasyon için`);
    for (const bDeri of [2, 0]) {
      const db = yeniDb(T178); const A = await istemci(db); rezEkle(db, REZ2, 2);
      const pa = fisA(), pb = ekFis(`k1-${bDeri}`, bDeri);
      const ra = await A.rpc("fis_kes", pa), rb = await A.rpc("fis_kes", pb);
      const t1 = await A.rpc("rez_tuketim_tamamla", { istek: pa.istek, rez: [{ id: REZ, once: 0, sonra: 3 }] });
      k_(`B deri ${bDeri}: hazırlık — A ve B kesildi, A'nın isteği REZ 0→3 (iz yalnız A'da, B'de iz yok)`, [!!ra.fisNo, !!rb.fisNo, t1.hata || null, tuk(db, REZ), izler(db, { A: pa.istek, B: pb.istek })], [true, true, null, 3, "A:REZ:kes:3"]);
      if (kur) { psqlDosya(db, UYGULA); not(`210 kuruldu: uygula ${surum(db)}`); }
      const t2 = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: [{ id: REZ2, once: 0, sonra: 2 }], rezFisler: [ra.fisNo] });
      if (bDeri) {
        k_("B'nin isteğiyle REZ2 0→2 (rezFisler [A]): UYGULANIR (zatenUygulandi DEĞİL), REZ değişmez", [t2.hata || null, !!t2.zatenUygulandi, tuk(db, REZ2), tuk(db, REZ)], [null, false, 2, 3]);
        k_("iz: REZ2'nin 2'si B'de (A'nın derisi REZ'de dolu — iki kez sayılmadı)", izler(db, { A: pa.istek, B: pb.istek }), kur ? "A:REZ:kes:3,B:REZ:kes:0,B:REZ2:kes:2" : "A:REZ:kes:3,B:REZ2:kes:2");
        const t3 = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: [{ id: REZ2, once: 0, sonra: 2 }], rezFisler: [ra.fisNo] });
        k_("aynı çağrı yeniden (yanıt kaybı): zatenUygulandi, değerler aynı", [t3.hata || null, !!t3.zatenUygulandi, tuk(db, REZ2), tuk(db, REZ)], [null, true, 2, 3]);
        const t4 = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: [{ id: REZ, once: 0, sonra: 3 }, { id: REZ2, once: 0, sonra: 2 }], rezFisler: [ra.fisNo] });
        k_("karışık yeniden deneme [REZ, REZ2]: ikisi de kapsanmış → zatenUygulandi, çift tüketim yok", [t4.hata || null, !!t4.zatenUygulandi, tuk(db, REZ), tuk(db, REZ2)], [null, true, 3, 2]);
        // GERİ ALMA (fiş iptali): B iptal → yalnız B'nin etkisi (REZ2 2 → 0); ardından A iptal → REZ 3 → 0 (178 izi, 210 tetikleyicisi de çevirir)
        const iB = await A.rpc("fis_iptal_rez", { fisler: [rb.fisNo], sebep: "k1" });
        k_("B iptal: REZ2 2 → 0, REZ 3 kalır (A'nın etkisi)", [iB.hata || null, tuk(db, REZ), tuk(db, REZ2)], [null, 3, 0]);
        const iA = await A.rpc("fis_iptal_rez", { fisler: [ra.fisNo], sebep: "k1" });
        k_("A iptal: REZ 3 → 0 (178'de yazılmış iz, tersine çevrildi)", [iA.hata || null, tuk(db, REZ), tuk(db, REZ2)], [null, 0, 0]);
      } else if (!kur) {
        k_("B'de deri yok, A'nın derisi REZ'de dolu: REZ2 için kapasite yok → KR148, hiçbir şey yazılmadı (sessiz atlama yok)",
          [t2.hata || null, !!t2.zatenUygulandi, tuk(db, REZ2), tuk(db, REZ), izler(db, { A: pa.istek, B: pb.istek })], ["KR148", false, 0, 3, "A:REZ:kes:3"]);
      } else {
        // 210: REZ2 sunucunun satırı (fişlerde geçen ürünün siparişteki stok rezervasyonu) — istemci farkı yok sayılır, değeri sunucu hesaplar:
        // A'nın kalan çıkışı 3 − 3 (kendi 178 izi) = 0, B'de deri yok → düş 0. Fazla tüketim YOK (DOLU KAPASİTE'nin amacı); 178'deki KR148
        // reddinin yerine sunucunun değeri (REZ2 0) yanıtla döner — istemci yerel listesini onunla günceller (206 kuralı, bilinçli fark).
        const y = (t2.rez || []).find((x) => x.id === REZ2);
        k_("210: REZ2 sunucunun satırı → istemci farkı yok sayıldı, sunucu kalan kapasiteyi 0 hesapladı: REZ2 0 (fazla tüketim yok), yanıtta REZ2 0",
          [t2.hata || null, !!t2.zatenUygulandi, tuk(db, REZ2), tuk(db, REZ), y ? Number(y.tuketilen) : "yanıtta yok", izler(db, { A: pa.istek, B: pb.istek })], [null, false, 0, 3, 0, "A:REZ:kes:3"]);
      }
      await A.end(); sil(db);
    }
  }

  // ── K2 210 KURULUYKEN ÇOK FİŞ + İKİ REZERVASYON: her fiş kendi işleminde sunucuda hesaplanır; geç tamamlamalar (doğru, bayat, fazla)
  //    çift etki üretmez; toplam tüketim fişlerin derisini aşmaz (DOLU KAPASİTE'nin amacı).
  console.log("\n■ K2 [210] — çok fiş, iki rezervasyon, geç tamamlamalar (doğru / bayat / fazla yük)");
  { const db = yeniDb(T210); const A = await istemci(db); rezEkle(db, REZ2, 2);
    const pa = fisA(), pb = ekFis("k2b", 2);
    const ra = await A.rpc("fis_kes", pa);
    // A: K = 3 + 2 = 5, çıkış 3 → düş 3, FIFO REZ (kimlik sırası) 3, REZ2 0
    k_("A kesildi: sunucu REZ 3 / REZ2 0 (düş = min(5, 3), FIFO)", [!!ra.fisNo, tuk(db, REZ), tuk(db, REZ2)], [true, 3, 0]);
    const rb = await A.rpc("fis_kes", pb);
    // B: K = 0 + 2 = 2, çıkış 2 → REZ2 2
    k_("B kesildi: REZ2 2 (K = 2, çıkış 2)", [!!rb.fisNo, tuk(db, REZ), tuk(db, REZ2)], [true, 3, 2]);
    k_("iz her satıra, fiş başına (fark 0 dahil)", izler(db, { A: pa.istek, B: pb.istek }), "A:REZ:kes:3,A:REZ2:kes:0,B:REZ:kes:0,B:REZ2:kes:2");
    const t1 = await A.rpc("rez_tuketim_tamamla", { istek: pa.istek, rez: [{ id: REZ, once: 0, sonra: 3 }] });
    const t2 = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: [{ id: REZ2, once: 0, sonra: 2 }], rezFisler: [ra.fisNo] });
    k_("geç tamamlamalar (doğru yük): ikisi de zatenUygulandi, değerler aynı", [t1.hata || null, !!t1.zatenUygulandi, t2.hata || null, !!t2.zatenUygulandi, tuk(db, REZ), tuk(db, REZ2)], [null, true, null, true, 3, 2]);
    const t3 = await A.rpc("rez_tuketim_tamamla", { istek: pb.istek, rez: [{ id: REZ, once: 3, sonra: 5 }, { id: REZ2, once: 2, sonra: 4 }], rezFisler: [ra.fisNo] });
    k_("fazla / bayat yük (REZ 3→5, REZ2 2→4): kapsanmış satırlar → zatenUygulandi, değer değişmez", [t3.hata || null, !!t3.zatenUygulandi, tuk(db, REZ), tuk(db, REZ2)], [null, true, 3, 2]);
    const fr = await A.rpc("fis_kes_rez", Object.assign(ekFis("k2c", 1, "Boya"), { rez: [{ id: REZ, once: 3, sonra: 4 }] }));
    // C: deri 1, K = 0 + 0 = 0 → düş 0 (rezervasyonlar dolu); istemci farkı yok sayılır
    k_("üçüncü fiş C (deri 1, rezervasyonlar dolu) fis_kes_rez ile istemci farkı REZ 3→4: sunucu düş 0, REZ 3 kalır", [fr.hata || null, tuk(db, REZ), tuk(db, REZ2)], [null, 3, 2]);
    k_("toplam tüketim ≤ fişlerin rezervasyonlu derisi (3 + 2) — aynı deri iki kez sayılmadı", tuk(db, REZ) + tuk(db, REZ2) <= 5, true);
    // GERİ ALMA: A iptal → yalnız A'nın izi (REZ 3 → 0); B'nin REZ2'si kalır
    const iA = await A.rpc("fis_iptal_rez", { fisler: [ra.fisNo], sebep: "k2" });
    k_("A iptal: REZ 3 → 0, REZ2 2 kalır (fiş başına iz)", [iA.hata || null, tuk(db, REZ), tuk(db, REZ2)], [null, 0, 2]);
    await A.end(); sil(db); }

  // ── K3 YENİDEN DENEME (fis_kes_rez yanıt kaybı) — 178 ve 210
  for (const [ad, taban] of [["178", T178], ["210", T210]]) {
    console.log(`\n■ K3 [${ad}] — fis_kes_rez aynı istek iki kez (yanıt kaybı)`);
    const db = yeniDb(taban); const A = await istemci(db);
    const p = Object.assign(fisA(), { rez: [{ id: REZ, once: 0, sonra: 3 }] });
    const r1 = await A.rpc("fis_kes_rez", p), r2 = await A.rpc("fis_kes_rez", p);
    k_("ilk çağrı fiş + REZ 3; ikinci çağrı zatenVar + rezZatenUygulandi, REZ 3 (6 değil), tek fiş", [r1.hata || null, !!r2.zatenVar, !!r2.rezZatenUygulandi, tuk(db, REZ),
      psql(db, "select count(*) from public.stk_fis where tur = 'Üretim' and not iptal")], [null, true, true, 3, "1"]);
    await A.end(); sil(db);
  }

  // ── K4 PAKET GERİ ALMA: 210 kuruluyken iz birikmiş (sunucu izi + 178 izi karışık), sonra 210 geri al → gövdeler canlı 178; DOLU KAPASİTE ve
  //    satır başına kural geri alınmış gövdelerde ÇALIŞIYOR mu (yeni fişlerle; canlıdaki M3 kurgusu).
  console.log("\n■ K4 [210 → geri al] — geri alınmış gövdelerde DOLU KAPASİTE + satır başına kural");
  { const db = yeniDb(T210); const A = await istemci(db); rezEkle(db, REZ2, 2);
    const pa = fisA(); const ra = await A.rpc("fis_kes", pa);                 // 210: sunucu REZ 3
    k_("210 kuruluyken A: REZ 3 (sunucu)", [!!ra.fisNo, tuk(db, REZ)], [true, 3]);
    psqlDosya(db, GERIAL); not(`210 geri alındı: uygula ${surum(db)}, sunucu tetikleyicisi ${psql(db, "select count(*) from pg_trigger where tgname in ('rez_sunucu_hesap', 'rez_sunucu_kilit')")}`);
    rezEkle(db, REZ3, 2); rezEkle(db, REZ4, 2);
    const pc = ekFis("k4c", 1, "Saya"), pd = ekFis("k4d", 1, "Boya");
    const rc = await A.rpc("fis_kes", pc), rd = await A.rpc("fis_kes", pd);
    k_("geri almadan sonra C, D kesildi (deri 1 + 1): sunucu hesabı YOK, iz yok", [!!rc.fisNo, !!rd.fisNo, izler(db, { A: pa.istek, C: pc.istek, D: pd.istek })], [true, true, "A:REZ:kes:3,A:REZ2:kes:0"]);
    // REZ2 dolu değil (0/2) ama FIFO'da REZ3 / REZ4 kullanalım: C'nin isteği REZ3 0→1 (C'nin derisi dolar)
    const t1 = await A.rpc("rez_tuketim_tamamla", { istek: pc.istek, rez: [{ id: REZ3, once: 0, sonra: 1 }] });
    k_("C'nin isteği REZ3 0→1: uygulanır (iz C:REZ3:1)", [t1.hata || null, tuk(db, REZ3)], [null, 1]);
    const t2 = await A.rpc("rez_tuketim_tamamla", { istek: pd.istek, rez: [{ id: REZ4, once: 0, sonra: 1 }], rezFisler: [rc.fisNo] });
    k_("SATIR BAŞINA: D'nin isteği REZ4 0→1 (rezFisler [C], C'de başka rezervasyonun izi var) → UYGULANIR, zatenUygulandi değil", [t2.hata || null, !!t2.zatenUygulandi, tuk(db, REZ4)], [null, false, 1]);
    const t3 = await A.rpc("rez_tuketim_tamamla", { istek: pd.istek, rez: [{ id: REZ4, once: 0, sonra: 1 }], rezFisler: [rc.fisNo] });
    k_("yeniden deneme: zatenUygulandi, REZ4 1 kalır", [t3.hata || null, !!t3.zatenUygulandi, tuk(db, REZ4)], [null, true, 1]);
    const pe = ekFis("k4e", 1, "Temizleme"), pf = ekFis("k4f", 0, "Dikim");
    const re = await A.rpc("fis_kes", pe), rf = await A.rpc("fis_kes", pf);
    await A.rpc("rez_tuketim_tamamla", { istek: pe.istek, rez: [{ id: REZ3, once: 1, sonra: 2 }] });
    const t4 = await A.rpc("rez_tuketim_tamamla", { istek: pf.istek, rez: [{ id: REZ4, once: 1, sonra: 2 }], rezFisler: [re.fisNo] });
    k_("DOLU KAPASİTE: F'de deri yok, E'nin derisi REZ3'te dolu → REZ4 için KR148, hiçbir şey yazılmadı", [t4.hata || null, !!t4.zatenUygulandi, tuk(db, REZ3), tuk(db, REZ4)], ["KR148", false, 2, 1]);
    const iA = await A.rpc("fis_iptal_rez", { fisler: [ra.fisNo], sebep: "k4" });
    k_("geri almadan önce sunucunun yazdığı A izi 178 tetikleyicisiyle de çevrilir: REZ 3 → 0", [iA.hata || null, tuk(db, REZ)], [null, 0]);
    await A.end(); sil(db); }

  // ── K5 GEÇİŞ, KALAN PAYI OLAN KISMİ İZ (210'un ilk taslağında bulundu: 206 bu fişi hesaplamıyor, kalan pay yazılmıyordu). C kurulumdan
  //    ÖNCE kesildi (elle deri 4), kendi isteği REZ 0→3 (iz C:REZ:3 — C'nin 1 m derisi boşta); D kurulumdan SONRA kesildi (deri yok);
  //    D'nin geç tamamlaması REZ2 0→1 (rezFisler [C]). Canlı 178: C'nin kapasitesi 4 − 3 (DOLU) = 1 → REZ2 1. 210: sunucu C'yi hesaplar,
  //    kalan çıkış 4 − 3 = 1, K = 0 + 2 → düş 1 → REZ2 1. Aynı sonuç olmalı; yeniden deneme zatenUygulandi; C iptali C'nin İKİ izini çevirir.
  for (const [ad, kur] of [["178 (karşılaştırma)", false], ["210 sonradan kuruldu", true]]) {
    console.log(`\n■ K5 [${ad}] — geçiş: önceki fişte kalan payı olan 178 izi`);
    const db = yeniDb(T178); const A = await istemci(db); rezEkle(db, REZ2, 2);
    const pc = ekFis("k5c", 4, "Saya"), pd = ekFis("k5d", 0, "Boya");
    const rc = await A.rpc("fis_kes", pc);
    const t1 = await A.rpc("rez_tuketim_tamamla", { istek: pc.istek, rez: [{ id: REZ, once: 0, sonra: 3 }] });
    k_("hazırlık: C (deri 4) kesildi, C'nin isteği REZ 0→3 (C'de 1 m boşta)", [!!rc.fisNo, t1.hata || null, tuk(db, REZ), izler(db, { C: pc.istek })], [true, null, 3, "C:REZ:kes:3"]);
    if (kur) { psqlDosya(db, UYGULA); not(`210 kuruldu: uygula ${surum(db)}`); }
    const rd = await A.rpc("fis_kes", pd);
    const t2 = await A.rpc("rez_tuketim_tamamla", { istek: pd.istek, rez: [{ id: REZ2, once: 0, sonra: 1 }], rezFisler: [rc.fisNo] });
    k_("D'nin isteğiyle REZ2 0→1 (rezFisler [C]): C'nin boştaki 1 m'si REZ2'ye — UYGULANIR (sessizce kaybolmaz), REZ 3 kalır",
      [!!rd.fisNo, t2.hata || null, !!t2.zatenUygulandi, tuk(db, REZ2), tuk(db, REZ)], [true, null, false, 1, 3]);
    k_("iz", izler(db, { C: pc.istek, D: pd.istek }), kur ? "C:REZ:kes:3,C:REZ:kes:0,C:REZ2:kes:1" : "C:REZ:kes:3,C:REZ2:kes:1");
    const t3 = await A.rpc("rez_tuketim_tamamla", { istek: pd.istek, rez: [{ id: REZ2, once: 0, sonra: 1 }], rezFisler: [rc.fisNo] });
    k_("yeniden deneme: zatenUygulandi, REZ2 1 (2 değil)", [t3.hata || null, !!t3.zatenUygulandi, tuk(db, REZ2)], [null, true, 1]);
    const iC = await A.rpc("fis_iptal_rez", { fisler: [rc.fisNo], sebep: "k5" });
    k_("C iptal: C'nin bütün izleri çevrilir → REZ 0, REZ2 0", [iC.hata || null, tuk(db, REZ), tuk(db, REZ2)], [null, 0, 0]);
    await A.end(); sil(db);
  }
  // K5b — aynı geçiş, ama kısmi fişte İADE var: kalan güvenle hesaplanamaz → 210'da KR163 (atomik ret, hiçbir şey yazılmaz).
  console.log("\n■ K5b [210 sonradan kuruldu] — kısmi izli önceki fişte iade → KR163");
  { const db = yeniDb(T178); const A = await istemci(db); rezEkle(db, REZ2, 2);
    const pc = ekFis("k5bc", 4, "Saya", 1), pd = ekFis("k5bd", 0, "Boya");
    const rc = await A.rpc("fis_kes", pc);
    const t1 = await A.rpc("rez_tuketim_tamamla", { istek: pc.istek, rez: [{ id: REZ, once: 0, sonra: 2 }] });
    k_("hazırlık: C (deri 4, iade 1) kesildi, C'nin isteği REZ 0→2", [rc.hata || null, t1.hata || null, tuk(db, REZ)], [null, null, 2]);
    psqlDosya(db, UYGULA);
    const rd = await A.rpc("fis_kes", pd);
    const once = psql(db, "select md5(string_agg(id || tuketilen::text, ',' order by id)) || md5((select count(*) from public.rez_tuketim_iz)::text) from public.stok_rezervasyonlari");
    const t2 = await A.rpc("rez_tuketim_tamamla", { istek: pd.istek, rez: [{ id: REZ2, once: 0, sonra: 1 }], rezFisler: [rc.fisNo] });
    k_("D'nin geç tamamlaması: KR163, rezervasyon / iz değişmedi, C sunucu işaretine yazılmadı", [!!rd.fisNo, t2.hata || null,
      psql(db, "select md5(string_agg(id || tuketilen::text, ',' order by id)) || md5((select count(*) from public.rez_tuketim_iz)::text) from public.stok_rezervasyonlari") === once,
      psql(db, `select count(*) from public.rez_sunucu_fis where fis_id = '${rc.fisNo}'`)], [true, "KR163", true, "0"]);
    await A.end(); sil(db); }

  console.log(`\nSONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
