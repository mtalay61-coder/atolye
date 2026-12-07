// B2 ÖNERİSİ (186) — EKRANDAN YETKİ SINAMASI (7 Aralık 2026). Yalnız yerel kopya veritabanı; canlıya kurulmadı.
// Kural (kullanıcı): alış / iade fişini ilgili fiş türüne açık yetkisi olan kullanıcı oluştursun; üretim ya da stok yetkisi tek başına cari
// kartından bağımsız alış / iade kesmeye yetmesin; üretim teslimi ve sevkin kendi işlemleri içindeki cari yazmaları korunsun.
// ONERI=0 (bugünkü sunucu) ve ONERI=1 (186 uygula kurulu kopya) aynı ekran adımlarıyla koşulur; beklentiler kuraldan.
// Hesaplar (Codex izinleri) + yalnız stok kaydetmeli "Stokcu" + yalnız üretim / stok kaydetmeli "YalnizUretim" (ikinci tur, kullanıcı: "K2'de
// yalnız üretim yetkisi yeterli olmasın"; siparişe bağlı sevk ise bağ sunucuda doğrulanarak korunsun); Yönetici "Ali" listede, kurulum için bir kez açar.
// Koşu: ONERI=1 node test/inceleme/claude-b2-yetki-ekran.js   (şablon codex_four_template; 186 dosyası B2_SQL ile verilir)
const H = require("./codex-dort-yardimci");
const ONERI = process.env.ONERI === "1";
const DB = ONERI ? "claude_b2_sonra" : "claude_b2_once";
let pass = 0, fail = 0;
const check = (ad, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${ad}: ${JSON.stringify(got)}${ok ? "" : ` expected ${JSON.stringify(want)}`}`); return ok; };
const olc = (ad, v) => console.log(`ÖLÇÜLDÜ ${ad}: ${JSON.stringify(v)}`);
const modules = ["stok", "siparis", "uretim", "cari", "muhasebe", "fisler", "planlama", "depo", "rapor"];
const izin = (n) => ({ Muhasebe: ["cari", "muhasebe", "fisler", "siparis"], Uretim: ["uretim", "stok", "siparis"], Stokcu: ["stok"], YalnizUretim: ["uretim", "stok"] })[n] || ["siparis", "uretim", "stok"];
const users = ["Satis", "Planlama", "Uretim", "Muhasebe", "Stokcu", "YalnizUretim"].map((n, i) => ({ id: "codex-u" + i, ad: n, kullaniciAdi: n, eposta: n.toLowerCase() + "@atolye.local", rol: "Kullanıcı",
  yetkiler: Object.fromEntries(modules.map((m) => [m, { goruntuleme: true, duzenleme: izin(n).includes(m), kaydetme: izin(n).includes(m), silme: n === "Muhasebe" && m === "fisler" }])) }));
const yonetici = { id: "u-ali", ad: "Ali", kullaniciAdi: "Ali", eposta: "ali@atolye.local", rol: "Yönetici" };
const fisler = async () => H.q(DB, "select id, tur from public.stk_fis where not coalesce(iptal, false) order by olusturma");
const bakiye = async () => Number(((await H.q(DB, "select coalesce(sum(case when yon in ('Borç','borc') then tutar else -tutar end),0)::float b from public.car_hareket where cari_id='inc-musteri' and not coalesce(iptal,false)"))[0] || {}).b);
const butunluk = async (etiket) => { const st = (await H.q(DB, H.OLCUM_SQL))[0];
  check(`${etiket} · bütünlük`, [st.fissiz_stok, st.fissiz_cari, st.fissiz_kasa, st.cift_istek, st.cift_stok, st.cift_cari, st.cift_kasa, st.eksi].map(Number), [0, 0, 0, 0, 0, 0, 0, 0]); };

// Müşteri kartı › {tip} fişi: İnceleme Bot 1054 · 40 × 1, 100 TRY (claude-dort-ek iadeAlisFisi ile aynı adımlar, tür parametreli).
async function cariFisi(s, tip) {
  await H.yenileHazir(s);
  const O = require("../ekran/ortak-ekran");
  await O.O.modulAc(s, "Cari"); await s.waitForTimeout(900);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Müşteri\s*\(/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
  await s.waitForTimeout(500);
  for (let i = 0; i < 3 && !(await s.locator(`[data-cari-fis-ac="${tip}"]:visible`).count()); i++) {
    await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /İnceleme Müşteri/.test(x.textContent) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await s.waitForTimeout(1000);
  }
  const ac_ = s.locator(`[data-cari-fis-ac="${tip}"]:visible`); if (!(await ac_.count())) return `${tip} fişi düğmesi yok`;
  await ac_.first().click(); await s.waitForTimeout(1200);
  const urun = s.locator("[data-urun-arama]:visible").first(); await urun.click(); await urun.fill("İnceleme Bot"); await s.waitForTimeout(600);
  const oneri = s.locator("[data-urun-secenek], [data-aramali-oneri]").filter({ hasText: "İnceleme Bot" });
  if (await oneri.count()) await oneri.first().dispatchEvent("mousedown"); else await urun.press("Enter");
  await s.waitForTimeout(800);
  const renk = s.locator("[data-renk-arama]:visible").first(); if (await renk.count()) { await renk.fill("1054 - Siyah/Vizon Yılan"); await s.waitForTimeout(500); }
  const m40 = s.locator('[data-kalem-miktar="40"]:visible'); if (await m40.count()) await m40.first().fill("1");
  const fiyat = s.locator("[data-kalem-fiyat]:visible"); if (await fiyat.count()) await fiyat.first().fill("100");
  const ekle = s.locator("[data-kalem-grup] button:visible", { hasText: "Ekle" }); if (await ekle.count()) { await ekle.first().click(); await s.waitForTimeout(600); }
  const satir = await s.locator("[data-fis-miktar]:visible").count(); if (!satir) return "fiş satırı oluşmadı";
  await s.locator("[data-fis-kaydet]:visible").first().click(); await s.waitForTimeout(900);
  const ev = s.locator("[data-fis-onay-evet]"); if (await ev.count()) await ev.first().click();
  await s.waitForTimeout(5000);
  return `${tip} fişi Kaydet (${satir} satır)`;
}

// Bir ekran adımı: yeni fiş türleri, müşteri bakiyesi farkı, ileti. `kabul`: beklenen (true = fiş yazılır).
async function adim(ad, s, yap, tur, kabul) {
  const f0 = await fisler(), b0 = await bakiye();
  await s.evaluate(() => { window.__iletiler = []; });
  console.log(`${ad}: ${await yap()}`);
  const ileti = await H.iletiler(s);
  const yeni = (await fisler()).filter((f) => !f0.some((o) => o.id === f.id)).map((f) => f.tur), b1 = await bakiye();
  console.log(`  ileti: ${ileti.slice(0, 400)}`);
  olc(`${ad} · yeni fiş / müşteri bakiyesi farkı`, [yeni, b1 - b0]);
  if (kabul) check(`${ad}: KABUL — tam bir ${tur} fişi`, yeni, [tur]);
  else {
    check(`${ad}: RET — fiş yok, müşteri bakiyesi değişmedi`, [yeni, b1 - b0], [[], 0]);
    check(`${ad}: ret iletisi gerekeni söylüyor`, new RegExp(`yetkiniz yok: siparişe bağlı olmayan ${tur} fişi cari bakiyesi yazar`).test(ileti), true);
  }
  await butunluk(ad);
}

(async () => {
  H.psql("postgres", ["-qc", `drop database if exists ${DB} with (force)`]); H.psql("postgres", ["-qc", `create database ${DB} template codex_four_template`]);
  if (ONERI) H.psql(DB, ["-v", "ON_ERROR_STOP=1", "-qf", process.env.B2_SQL]);
  check(`186 tetiği ${ONERI ? "kurulu" : "yok"}`, Number((await H.q(DB, "select count(*)::int n from pg_trigger where tgname='b2_fis_tur_yetki'"))[0].n), ONERI ? 1 : 0);
  await H.q(DB, "update public.tanimlar set veri=jsonb_set(veri,'{kullanicilar}',$1::jsonb) where id='tekil'", [JSON.stringify([yonetici, ...users])]);
  { const y = await H.ac(DB, { ...H.yeniDurum(), kullanici: "Ali" }); await y.sayfa.waitForTimeout(6000); await y.tarayici.close().catch(() => {}); await y.k.kapat().catch(() => {}); H.ACIK.delete(y); }
  const A = {}; for (const u of users) A[u.kullaniciAdi] = await H.ac(DB, { ...H.yeniDurum(), kullanici: u.kullaniciAdi });
  console.log(`Planlama · plan 6: ${await H.planla(A.Planlama.sayfa, [6, 0])}`);
  const no = ((await H.q(DB, "select siparis_no from public.uretim order by siparis_no limit 1"))[0] || {}).siparis_no;
  console.log(`Uretim · İşi Ver 6: ${await H.isiVer(A.Uretim.sayfa, no)}`);
  // Korunan işlemler (her iki koşuda kabul): üretim teslimi (işçilik cari satırı), sevk (siparişe bağlı satış).
  await adim("Uretim · üretim teslimi 4", A.Uretim.sayfa, () => H.teslim(A.Uretim.sayfa, no, 4, 6000), "Üretim", true);
  await adim("Satis · sevk 1 (siparişe bağlı satış)", A.Satis.sayfa, () => H.sevk(A.Satis.sayfa, 1), "Satış", true);
  // Sipariş / cari / fiş yetkisi OLMAYAN hesabın sevki: bağ (aynı carinin açık siparişi + kalemi) sunucuda doğrulanır → muaf, kabul.
  await adim("YalnizUretim · sevk 1 (siparişe bağlı satış, K2 yetkisi yok)", A.YalnizUretim.sayfa, () => H.sevk(A.YalnizUretim.sayfa, 1), "Satış", true);
  // Bağımsız Alış (müşteri iadesi): K1 — muhasebe / fişler / cari.
  await adim("Satis · müşteri kartından Alış (iade)", A.Satis.sayfa, () => cariFisi(A.Satis.sayfa, "Alış"), "Alış", !ONERI);
  await adim("Uretim · müşteri kartından Alış (iade)", A.Uretim.sayfa, () => cariFisi(A.Uretim.sayfa, "Alış"), "Alış", !ONERI);
  await adim("Muhasebe · müşteri kartından Alış (iade)", A.Muhasebe.sayfa, () => cariFisi(A.Muhasebe.sayfa, "Alış"), "Alış", true);
  // Bağımsız Satış: K2 — muhasebe / fişler / cari / sipariş. Stokcu (yalnız stok) reddedilir; Satis (sipariş) kabul.
  await adim("Stokcu · müşteri kartından Satış", A.Stokcu.sayfa, () => cariFisi(A.Stokcu.sayfa, "Satış"), "Satış", !ONERI);
  await adim("YalnizUretim · müşteri kartından Satış", A.YalnizUretim.sayfa, () => cariFisi(A.YalnizUretim.sayfa, "Satış"), "Satış", !ONERI);
  await adim("YalnizUretim · müşteri kartından Alış (iade)", A.YalnizUretim.sayfa, () => cariFisi(A.YalnizUretim.sayfa, "Alış"), "Alış", !ONERI);
  await adim("Satis · müşteri kartından Satış", A.Satis.sayfa, () => cariFisi(A.Satis.sayfa, "Satış"), "Satış", true);
  olc("son fiş listesi (tür)", (await fisler()).map((f) => f.tur));
  for (const a of Object.values(A)) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); H.ACIK.delete(a); }
  if (process.env.TUT !== "1") H.psql("postgres", ["-qc", `drop database if exists ${DB} with (force)`]);   // TUT=1: 186 salt okur sorgusu bu veride denenir
})().catch((e) => { fail++; console.log(`BLOCKED ${e.stack}`); }).finally(async () => {
  for (const a of [...H.ACIK]) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); }
  console.log(`TOTAL ${pass} PASS ${fail} FAIL`);
  process.exitCode = fail ? 1 : 0;
});
