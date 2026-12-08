// B2 (186) — YALNIZ STOK YETKİLİ HESABIN MAL KABULÜ, EKRANDAN (8 Aralık; yalnız yerel kopya, canlıya kurulmadı).
// Kullanıcı kararı (8 Aralık): "Yalnız stok yetkili hesap, geçerli Alış siparişinden mal kabul yapabilsin; siparişe bağlı olmayan
// (bağımsız) Alış / iade kesemesin." İstek: "Yalnız stok yetkili hesabın Alış siparişinden mal kabulünü ekranda da doğrula; bağımsız
// Alış / iadenin reddedildiğini göster."
// Kopya: B2_SABLON (canlıya hizalı: pk247c180 + zincir-fikstur + 196 + kapı 1.744.293), istemci test/test.html (1.744.293).
// Kopyaya bir tedarikçi ("B2 Tedarikçi") ve onun açık Alış siparişi (B2-ALIS: İnceleme Bot 1054 · 40 × 5, 100 TRY) eklenir.
// Stokcu (yalnız stok kaydetmeli) aynı ekran adımlarını ONERI=0 (186 yok) ve ONERI=1 (186 kurulu) kopyada yapar:
//   1. Tedarikçi kartı › Alış fişi › "Siparişten seç" › B2-ALIS Ekle › Kaydet  → iki koşuda da KABUL (mal kabul, siparişe bağlı).
//   2. Tedarikçi kartı › Alış fişi › elle ürün (sipariş seçmeden) › Kaydet    → 186 yok KABUL, 186 kurulu RET (bağımsız Alış).
//   3. Müşteri kartı › Alış (iade) fişi › elle ürün › Kaydet                  → 186 yok KABUL, 186 kurulu RET (bağımsız iade).
// Retlerde: yeni fiş yok, tedarikçi / müşteri bakiyesi farkı 0, tüm veritabanında stok satırı / stok miktarı / cari satırı farkı 0, ileti.
// Koşu: B2_SQL=<186-…-uygula.sql> B2_SABLON=b2c_sablon ONERI=0|1 node test/inceleme/claude-b2-mal-kabul-ekran.js
const H = require("./codex-dort-yardimci");
const ONERI = process.env.ONERI === "1";
const SABLON = process.env.B2_SABLON || "b2c_sablon";
const DB = "b2c_malkabul_" + (ONERI ? "sonra" : "once");
let pass = 0, fail = 0;
const check = (ad, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${ad}: ${JSON.stringify(got)}${ok ? "" : ` expected ${JSON.stringify(want)}`}`); return ok; };
const olc = (ad, v) => console.log(`ÖLÇÜLDÜ ${ad}: ${JSON.stringify(v)}`);
const modules = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo", "rapor"];
const stokcu = { id: "codex-u4", ad: "Stokcu", kullaniciAdi: "Stokcu", eposta: "stokcu@atolye.local", rol: "Kullanıcı",
  yetkiler: Object.fromEntries(modules.map((m) => [m, { goruntuleme: true, duzenleme: m === "stok", kaydetme: m === "stok", silme: false }])) };
const yonetici = { id: "u-ali", ad: "Ali", kullaniciAdi: "Ali", eposta: "ali@atolye.local", rol: "Yönetici" };
const B2_RET = /yetkiniz yok: siparişe bağlı olmayan/;
const fisler = async () => H.q(DB, "select id, tur from public.stk_fis where not coalesce(iptal, false) order by olusturma");
const bakiye = async (cari) => Number(((await H.q(DB, "select coalesce(sum(case when yon in ('Borç','borc') then tutar else -tutar end),0)::float b from public.car_hareket where cari_id=$1 and not coalesce(iptal,false)", [cari]))[0] || {}).b);
const iz = async () => { const r = (await H.q(DB, "select (select count(*) from public.stk_hareket)::int s, (select coalesce(sum(miktar),0) from public.stk_hareket)::float m, (select count(*) from public.car_hareket)::int c"))[0]; return [r.s, r.m, r.c]; };
const kalem = async () => Number((await H.q(DB, "select karsilanan::float k from public.siparis_kalemleri where id='kl-b2-alis'"))[0].k);
const bagliStok = async () => Number((await H.q(DB, "select coalesce(sum(miktar),0)::float m from public.stk_hareket where siparis_id='sp-b2-alis' and kalem_id='kl-b2-alis' and not coalesce(iptal,false)"))[0].m);
const butunluk = async (etiket) => { const st = (await H.q(DB, H.OLCUM_SQL))[0];
  check(`${etiket} · bütünlük`, [st.fissiz_stok, st.fissiz_cari, st.fissiz_kasa, st.cift_istek, st.cift_stok, st.cift_cari, st.cift_kasa, st.eksi].map(Number), [0, 0, 0, 0, 0, 0, 0, 0]); };

// Cari kartı (sekme `sekme`, cari `unvan`) › Alış fişi. `siparisten`: "Siparişten seç" › B2-ALIS Ekle; değilse elle 1 çift, 100 TRY.
async function alisFisi(s, sekme, unvan, siparisten) {
  await H.yenileHazir(s);
  const O = require("../ekran/ortak-ekran");
  await O.O.modulAc(s, "Cari"); await s.waitForTimeout(900);
  await s.evaluate((sk) => { const b = [...document.querySelectorAll("button")].find((x) => new RegExp(`^${sk}\\s*\\(`).test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); }, sekme);
  await s.waitForTimeout(500);
  for (let i = 0; i < 3 && !(await s.locator('[data-cari-fis-ac="Alış"]:visible').count()); i++) {
    await s.evaluate((u) => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.includes(u) && x.getBoundingClientRect().width > 0); if (b) b.click(); }, unvan);
    await s.waitForTimeout(1000);
  }
  const ac_ = s.locator('[data-cari-fis-ac="Alış"]:visible'); if (!(await ac_.count())) return "Alış fişi düğmesi yok";
  await ac_.first().click(); await s.waitForTimeout(1200);
  if (siparisten) {
    if (!(await s.locator('[data-siparisten-ekle="B2-ALIS"]:visible').count())) {
      const sec = s.locator('[data-siparisten-sec]:visible'); if (!(await sec.count())) return "Siparişten seç düğmesi yok";
      await sec.first().click(); await s.waitForTimeout(700);
    }
    const ek = s.locator('[data-siparisten-ekle="B2-ALIS"]:visible'); if (!(await ek.count())) return "B2-ALIS Ekle düğmesi yok";
    await ek.first().click(); await s.waitForTimeout(800);
  } else {
    const urun = s.locator("[data-urun-arama]:visible").first(); await urun.click(); await urun.fill("İnceleme Bot"); await s.waitForTimeout(600);
    const oneri = s.locator("[data-urun-secenek], [data-aramali-oneri]").filter({ hasText: "İnceleme Bot" });
    if (await oneri.count()) await oneri.first().dispatchEvent("mousedown"); else await urun.press("Enter");
    await s.waitForTimeout(800);
    const renk = s.locator("[data-renk-arama]:visible").first(); if (await renk.count()) { await renk.fill("1054 - Siyah/Vizon Yılan"); await s.waitForTimeout(500); }
    const m40 = s.locator('[data-kalem-miktar="40"]:visible'); if (await m40.count()) await m40.first().fill("1");
    const fiyat = s.locator("[data-kalem-fiyat]:visible"); if (await fiyat.count()) await fiyat.first().fill("100");
    const ekle = s.locator("[data-kalem-grup] button:visible", { hasText: "Ekle" }); if (await ekle.count()) { await ekle.first().click(); await s.waitForTimeout(600); }
  }
  const satir = await s.locator("[data-fis-miktar]:visible").count(); if (!satir) return "fiş satırı oluşmadı";
  await s.locator("[data-fis-kaydet]:visible").first().click(); await s.waitForTimeout(900);
  const ev = s.locator("[data-fis-onay-evet]"); if (await ev.count()) await ev.first().click();
  await s.waitForTimeout(5000);
  return `Alış fişi Kaydet (${satir} satır${siparisten ? ", siparişten" : ", elle"})`;
}

// Bir ekran adımı. `kabul`: beklenen. `cari`: bakiyesi izlenen cari. `bagli`: mal kabulde siparişe bağlı ölçüler de denetlenir.
async function adim(ad, s, yap, cari, kabul, bagli) {
  const f0 = await fisler(), b0 = await bakiye(cari), z0 = await iz(), k0 = await kalem(), g0 = await bagliStok();
  await s.evaluate(() => { window.__iletiler = []; });
  console.log(`${ad}: ${await yap()}`);
  const ileti = await H.iletiler(s);
  const yeni = (await fisler()).filter((f) => !f0.some((o) => o.id === f.id)).map((f) => f.tur), b1 = await bakiye(cari), z1 = await iz(), k1 = await kalem(), g1 = await bagliStok();
  const zFark = z1.map((v, i) => +(v - z0[i]).toFixed(4));
  console.log(`  ileti: ${ileti.slice(0, 400)}`);
  olc(`${ad} · yeni fiş / cari bakiyesi farkı / stok satırı, stok miktarı, cari satırı farkı / kalem karşılanan farkı / siparişe bağlı stok farkı`, [yeni, b1 - b0, zFark, k1 - k0, g1 - g0]);
  if (kabul) {
    check(`${ad}: KABUL — tam bir Alış fişi`, yeni, ["Alış"]);
    check(`${ad}: B2 ret iletisi YOK`, B2_RET.test(ileti), false);
    if (bagli) {
      check(`${ad}: siparişe bağlı stok girişi +5 (B2-ALIS / kalem)`, g1 - g0, 5);
      check(`${ad}: sipariş kalemi karşılanan +5`, k1 - k0, 5);
      check(`${ad}: tedarikçi bakiyesi −500 (Alacak 5 × 100)`, b1 - b0, -500);
    }
  } else {
    check(`${ad}: RET — fiş yok, cari bakiyesi değişmedi`, [yeni, b1 - b0], [[], 0]);
    check(`${ad}: RET — stok satırı / stok miktarı / cari satırı farkı 0`, zFark, [0, 0, 0]);
    check(`${ad}: RET — sipariş kalemi değişmedi`, [k1 - k0, g1 - g0], [0, 0]);
    check(`${ad}: ret iletisi gerekeni söylüyor`, /yetkiniz yok: siparişe bağlı olmayan Alış fişi cari bakiyesi yazar/.test(ileti), true);
  }
  await butunluk(ad);
}

(async () => {
  H.psql("postgres", ["-qc", `drop database if exists ${DB} with (force)`]); H.psql("postgres", ["-qc", `create database ${DB} template ${SABLON}`]);
  if (ONERI) H.psql(DB, ["-v", "ON_ERROR_STOP=1", "-qf", process.env.B2_SQL]);
  check(`186 tetiği ${ONERI ? "kurulu" : "yok"}`, Number((await H.q(DB, "select count(*)::int n from pg_trigger where tgname='b2_fis_tur_yetki'"))[0].n), ONERI ? 1 : 0);
  if (ONERI) check("186 gövdesinde sipariş tipi koşulu", (await H.q(DB, "select prosrc ~ 's_tip is distinct from f.tur' v from pg_proc where proname='b2_fis_tur_yetki'"))[0].v, true);
  await H.q(DB, "update public.tanimlar set veri=jsonb_set(veri,'{kullanicilar}',$1::jsonb) where id='tekil'", [JSON.stringify([yonetici, stokcu])]);
  await H.q(DB, "insert into public.cariler (id, unvan, tip) values ('b2-tedarikci', 'B2 Tedarikçi', 'Tedarikçi')");
  await H.q(DB, "insert into public.siparisler (id, siparis_no, tip, cari_id, tarih, durum) values ('sp-b2-alis', 'B2-ALIS', 'Alış', 'b2-tedarikci', '2026-12-08', 'Bekliyor')");
  await H.q(DB, "insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, fiyat, para_birimi, birim, sira) values ('kl-b2-alis', 'sp-b2-alis', 'inc-bot', 'İnceleme Bot', '1054 - Siyah/Vizon Yılan', '40', 5, 0, 100, 'TRY', 'çift', 0)");
  { const y = await H.ac(DB, { ...H.yeniDurum(), kullanici: "Ali" }); await y.sayfa.waitForTimeout(6000); await y.tarayici.close().catch(() => {}); await y.k.kapat().catch(() => {}); H.ACIK.delete(y); }
  const A = await H.ac(DB, { ...H.yeniDurum(), kullanici: "Stokcu" });
  olc("istemci / kapı", [await A.sayfa.evaluate(() => (document.title.match(/\d+\.\d+\.\d+/) || [""])[0]), (await H.q(DB, "select min_istemci_surum k from public.stk_ayar where id='tekil'"))[0].k]);
  await adim("Stokcu · tedarikçi kartı › Alış › Siparişten seç B2-ALIS (mal kabul)", A.sayfa, () => alisFisi(A.sayfa, "Tedarikçi", "B2 Tedarikçi", true), "b2-tedarikci", true, true);
  await adim("Stokcu · tedarikçi kartı › Alış, siparişsiz (bağımsız Alış)", A.sayfa, () => alisFisi(A.sayfa, "Tedarikçi", "B2 Tedarikçi", false), "b2-tedarikci", !ONERI, false);
  await adim("Stokcu · müşteri kartı › Alış (iade), siparişsiz", A.sayfa, () => alisFisi(A.sayfa, "Müşteri", "İnceleme Müşteri", false), "inc-musteri", !ONERI, false);
  olc("son fiş listesi (tür)", (await fisler()).map((f) => f.tur));
  await A.tarayici.close().catch(() => {}); await A.k.kapat().catch(() => {}); H.ACIK.delete(A);
  if (process.env.TUT !== "1") H.psql("postgres", ["-qc", `drop database if exists ${DB} with (force)`]);
})().catch((e) => { fail++; console.log(`BLOCKED ${e.stack}`); }).finally(async () => {
  for (const a of [...H.ACIK]) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); }
  console.log(`TOTAL ${pass} PASS ${fail} FAIL`);
  process.exitCode = fail ? 1 : 0;
});
