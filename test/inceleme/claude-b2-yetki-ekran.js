// B2 ÖNERİSİ (186) — EKRANDAN YETKİ SINAMASI (7 Aralık 2026). Yalnız yerel kopya veritabanı; canlıya kurulmadı.
// Kural (kullanıcı): alış / iade fişini ilgili fiş türüne açık yetkisi olan kullanıcı oluştursun; üretim ya da stok yetkisi tek başına cari
// kartından bağımsız alış / iade kesmeye yetmesin; üretim teslimi ve sevkin kendi işlemleri içindeki cari yazmaları korunsun.
// ONERI=0 (bugünkü sunucu) ve ONERI=1 (186 uygula kurulu kopya) aynı ekran adımlarıyla koşulur; beklentiler kuraldan.
// Hesaplar (Codex izinleri) + yalnız stok kaydetmeli "Stokcu" + yalnız üretim / stok kaydetmeli "YalnizUretim" (ikinci tur, kullanıcı: "K2'de
// yalnız üretim yetkisi yeterli olmasın"; siparişe bağlı sevk ise bağ sunucuda doğrulanarak korunsun); Yönetici "Ali" listede, kurulum için bir kez açar.
// Koşu: ONERI=1 node test/inceleme/claude-b2-yetki-ekran.js   (şablon codex_four_template; 186 dosyası B2_SQL ile verilir)
const H = require("./codex-dort-yardimci");
const ONERI = process.env.ONERI === "1";
// CANLI KİP (B2_CANLI=1, 8 Aralık — B2 güncel main üzerine taşındıktan sonra): şablon B2_SABLON (canlıya hizalı kopya: pk247c180 + 196 +
// zincir-fikstur.sql [işçilik 5 ₺/çift, ZC Usta] + kapı 1.744.293 = 198e I3 kabul kopyası; kopya dışarıda hazırlanır), istemci 1.744.293. Korunan akışlara 196 İşi Ver iptali,
// işçilikli teslim, teslim geri alma, dar yetkili hesabın teslimi ve tahsilat eklenir. Varsayılan (değişkensiz) koşu ilk turla aynıdır.
const CANLI = process.env.B2_CANLI === "1";
const SABLON = process.env.B2_SABLON || "codex_four_template";
const DB = (CANLI ? "b2c_ekran_" : "claude_b2_") + (ONERI ? "sonra" : "once");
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

// Canlı kip ölçüleri: personel (zc-usta) cari net (Borç + / Alacak −, iptal hariç) ve satır sayısı, emrin atama sayısı, iptal fiş sayısı.
const personel = async () => (await H.q(DB, "select count(*)::int n, coalesce(sum(case when coalesce(iptal,false) then 0 when yon in ('Borç','borc') then tutar else -tutar end),0)::float net from public.car_hareket where cari_id='zc-usta'"))[0];
const atamalar = async (no) => H.q(DB, "select a.id, a.miktar::float m from public.uretim_atamalari a join public.uretim u on u.id=a.uretim_id where u.siparis_no=$1 order by a.verilme_tarihi nulls last, a.id", [no]);
const iptalFis = async () => Number((await H.q(DB, "select count(*)::int n from public.stk_fis where coalesce(iptal,false)"))[0].n);
const B2_RET = /yetkiniz yok: siparişe bağlı olmayan/;
// Korunan (meşru) akış adımı: beklenen etkiler `bek` ile — yeniFis (tür listesi), iptalArti, atamaFark, iscilikMutlak (|net fark|), musteriFark.
async function korunan(ad, s, no, yap, bek) {
  const f0 = await fisler(), b0 = await bakiye(), p0 = await personel(), a0 = (await atamalar(no)).length, i0 = await iptalFis();
  await s.evaluate(() => { window.__iletiler = []; });
  console.log(`${ad}: ${await yap()}`);
  const ileti = await H.iletiler(s);
  const yeni = (await fisler()).filter((f) => !f0.some((o) => o.id === f.id)).map((f) => f.tur), b1 = await bakiye(), p1 = await personel(), a1 = (await atamalar(no)).length, i1 = await iptalFis();
  console.log(`  ileti: ${ileti.slice(0, 400)}`);
  const olcu = { yeniFis: yeni, iptalArti: i1 - i0, atamaFark: a1 - a0, iscilikNet: p1.net - p0.net, iscilikSatir: p1.n - p0.n, musteriFark: b1 - b0 };
  olc(`${ad} · etkiler`, olcu);
  check(`${ad}: B2 ret iletisi YOK`, B2_RET.test(ileti), false);
  if ("yeniFis" in bek) check(`${ad}: yeni fiş`, yeni, bek.yeniFis);
  if ("iptalArti" in bek) check(`${ad}: iptal edilen fiş`, i1 - i0, bek.iptalArti);
  if ("atamaFark" in bek) check(`${ad}: atama sayısı farkı`, a1 - a0, bek.atamaFark);
  if ("iscilikMutlak" in bek) check(`${ad}: işçilik |net fark|`, Math.abs(p1.net - p0.net), bek.iscilikMutlak);
  if ("musteriFark" in bek) check(`${ad}: müşteri bakiyesi farkı`, b1 - b0, bek.musteriFark);
  await butunluk(ad);
  return olcu;
}
async function isVermeIptal(s, no, atama) {
  await H.uretimKartiAc(s, no);
  const d = s.locator(`[data-is-verme-iptal="${atama}"]:visible`); if (!(await d.count())) return "İşi Ver iptal düğmesi yok";
  await d.first().click(); await s.waitForTimeout(900);
  const ev = s.locator(`[data-is-verme-iptal-evet="${atama}"]`); if (!(await ev.count())) return "onay paneli açılmadı";
  await ev.first().click(); await s.waitForTimeout(6000);
  return `atama ${atama.slice(0, 8)}… [data-is-verme-iptal] › [data-is-verme-iptal-evet]`;
}
async function teslimGeriAl(s, no, atama) {
  await H.uretimKartiAc(s, no);
  const t = s.locator(`[data-teslim-geri-al="${atama}"]:visible`);
  if (!(await t.count())) { const det = s.getByText("detay / geri al"); if (await det.count()) { await det.last().click(); await s.waitForTimeout(900); } }
  if (!(await t.count())) return "teslim geri al düğmesi yok";
  await t.first().click(); await s.waitForTimeout(900);
  const ev = s.getByRole("button", { name: /^(Evet|Geri Al|Evet, geri al)/ }).filter({ visible: true }); if (await ev.count()) await ev.first().click();
  await s.waitForTimeout(7000);
  return `atama ${atama.slice(0, 8)}… [data-teslim-geri-al]`;
}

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

// Tüm veritabanında stok / cari izi: stok satırı sayısı, stok miktar toplamı, cari satırı sayısı (8 Aralık, kullanıcı ölçütü: "ret → stok ve
// cari değişikliği 0" — yalnız müşteri bakiyesi değil, herhangi bir carideki / stoktaki iz).
const iz = async () => { const r = (await H.q(DB, "select (select count(*) from public.stk_hareket)::int s, (select coalesce(sum(miktar),0) from public.stk_hareket)::float m, (select count(*) from public.car_hareket)::int c"))[0]; return [r.s, r.m, r.c]; };
// Bir ekran adımı: yeni fiş türleri, müşteri bakiyesi farkı, ileti. `kabul`: beklenen (true = fiş yazılır).
async function adim(ad, s, yap, tur, kabul) {
  const f0 = await fisler(), b0 = await bakiye(), z0 = await iz();
  await s.evaluate(() => { window.__iletiler = []; });
  console.log(`${ad}: ${await yap()}`);
  const ileti = await H.iletiler(s);
  const yeni = (await fisler()).filter((f) => !f0.some((o) => o.id === f.id)).map((f) => f.tur), b1 = await bakiye(), z1 = await iz();
  const zFark = z1.map((v, i) => v - z0[i]); olc(`${ad} · stok satırı / stok miktarı / cari satırı farkı`, zFark);
  console.log(`  ileti: ${ileti.slice(0, 400)}`);
  olc(`${ad} · yeni fiş / müşteri bakiyesi farkı`, [yeni, b1 - b0]);
  if (kabul) check(`${ad}: KABUL — tam bir ${tur} fişi`, yeni, [tur]);
  else {
    check(`${ad}: RET — fiş yok, müşteri bakiyesi değişmedi`, [yeni, b1 - b0], [[], 0]);
    check(`${ad}: RET — stok satırı / stok miktarı / cari satırı farkı 0`, zFark, [0, 0, 0]);
    check(`${ad}: ret iletisi gerekeni söylüyor`, new RegExp(`yetkiniz yok: siparişe bağlı olmayan ${tur} fişi cari bakiyesi yazar`).test(ileti), true);
  }
  await butunluk(ad);
}

(async () => {
  H.psql("postgres", ["-qc", `drop database if exists ${DB} with (force)`]); H.psql("postgres", ["-qc", `create database ${DB} template ${SABLON}`]);
  if (ONERI) H.psql(DB, ["-v", "ON_ERROR_STOP=1", "-qf", process.env.B2_SQL]);
  check(`186 tetiği ${ONERI ? "kurulu" : "yok"}`, Number((await H.q(DB, "select count(*)::int n from pg_trigger where tgname='b2_fis_tur_yetki'"))[0].n), ONERI ? 1 : 0);
  await H.q(DB, "update public.tanimlar set veri=jsonb_set(veri,'{kullanicilar}',$1::jsonb) where id='tekil'", [JSON.stringify([yonetici, ...users])]);
  { const y = await H.ac(DB, { ...H.yeniDurum(), kullanici: "Ali" }); await y.sayfa.waitForTimeout(6000); await y.tarayici.close().catch(() => {}); await y.k.kapat().catch(() => {}); H.ACIK.delete(y); }
  const A = {}; for (const u of users) A[u.kullaniciAdi] = await H.ac(DB, { ...H.yeniDurum(), kullanici: u.kullaniciAdi });
  console.log(`Planlama · plan 6: ${await H.planla(A.Planlama.sayfa, [6, 0])}`);
  const no = ((await H.q(DB, "select siparis_no from public.uretim order by siparis_no limit 1"))[0] || {}).siparis_no;
  if (!CANLI) {
  console.log(`Uretim · İşi Ver 6: ${await H.isiVer(A.Uretim.sayfa, no)}`);
  // Korunan işlemler (her iki koşuda kabul): üretim teslimi (işçilik cari satırı), sevk (siparişe bağlı satış).
  await adim("Uretim · üretim teslimi 4", A.Uretim.sayfa, () => H.teslim(A.Uretim.sayfa, no, 4, 6000), "Üretim", true);
  } else {
  // CANLI: İşi Ver → (196) iptal → yeniden İşi Ver → işçilikli teslim → teslim geri alma → dar yetkili hesabın teslimi. Hepsi her iki koşuda kabul.
  olc("istemci / kapı / 196", [await A.Uretim.sayfa.evaluate(() => (document.title.match(/\d+\.\d+\.\d+/) || [""])[0]), (await H.q(DB, "select min_istemci_surum k from public.stk_ayar where id='tekil'"))[0].k, (await H.q(DB, "select to_regprocedure('public.is_verme_iptal(jsonb)') is not null v"))[0].v]);
  await korunan("Uretim · İşi Ver 6", A.Uretim.sayfa, no, () => H.isiVer(A.Uretim.sayfa, no), { yeniFis: [], atamaFark: 1, iscilikMutlak: 0, musteriFark: 0 });
  const at1 = (await atamalar(no))[0].id;
  await korunan("YalnizUretim · İşi Ver iptali (196, teslimsiz 6 çift)", A.YalnizUretim.sayfa, no, () => isVermeIptal(A.YalnizUretim.sayfa, no, at1), { yeniFis: [], atamaFark: -1, iscilikMutlak: 0, musteriFark: 0 });
  await korunan("YalnizUretim · İşi Ver 6 (yeniden)", A.YalnizUretim.sayfa, no, () => H.isiVer(A.YalnizUretim.sayfa, no), { yeniFis: [], atamaFark: 1, iscilikMutlak: 0, musteriFark: 0 });
  await korunan("Uretim · üretim teslimi 4 (işçilik 5 ₺/çift)", A.Uretim.sayfa, no, () => H.teslim(A.Uretim.sayfa, no, 4, 6000), { yeniFis: ["Üretim"], iscilikMutlak: 20, musteriFark: 0 });
  // Kısmi teslim atamayı böler (4 teslim edilen + 2 ustada açık): geri alma düğmesi TESLİM EDİLEN atamada (ilk koşuda at2 seçilmişti —
  // ölçüm aracı hatası, düğme bulunamadı). Dar yetkili hesabın teslimi ustada kalan 2 çift üzerinden (geri almanın atamaları nasıl
  // birleştirdiğinden bağımsız olarak en az 2 açık çift kalır).
  const teslimEdilen = (await H.q(DB, "select a.id from public.uretim_atamalari a join public.uretim u on u.id=a.uretim_id where u.siparis_no=$1 and a.tamamlandi_mi order by a.tamamlanma_tarihi desc nulls last limit 1", [no]))[0].id;
  olc("atamalar teslimden sonra (id kısaltılmış / miktar / teslim)", (await H.q(DB, "select left(a.id,10) id, a.miktar::float m, a.tamamlandi_mi t from public.uretim_atamalari a join public.uretim u on u.id=a.uretim_id where u.siparis_no=$1 order by a.id", [no])).map((x) => `${x.id}/${x.m}/${x.t}`));
  // Teslim geri alma = üretim fişlerinin İPTALİ (fis_iptal_toplu): düğme fiş silme yetkisi olmayana çizilmez (310-uretimkarti, 094
  // `fisIptalYetkisi`, v1.744.44 — B2'den bağımsız, önce koşusunda da aynı). İkinci önce koşusunda (8 Aralık) YalnizUretim ile denendi,
  // düğme yoktu (ölçüm aracı hatası; ayrı dosyada saklı). Burada: YalnizUretim'de düğme yok (ölçülür), geri almayı Muhasebe (fişler silme) yapar.
  { await H.uretimKartiAc(A.YalnizUretim.sayfa, no); const det = A.YalnizUretim.sayfa.getByText("detay / geri al"); if (await det.count()) { await det.last().click().catch(() => {}); await A.YalnizUretim.sayfa.waitForTimeout(700); }
    olc("YalnizUretim (fiş silme yok) · teslim geri al düğmesi sayısı", await A.YalnizUretim.sayfa.locator(`[data-teslim-geri-al="${teslimEdilen}"]`).count()); }
  // Doğrudan sunucu çağrısı (düğmeyi atlayan istemci): YalnizUretim JWT'siyle fis_iptal_toplu, ekranın teslim geri almada çağırdığı işlev.
  // Kendi işleminde ve HER DURUMDA GERİ ALINARAK (kabul edilse bile veri değişmez); beklenen: stk_yetki(... 'silme') → 42501.
  { const urt = (await H.q(DB, "select id from public.stk_fis where tur='Üretim' and not coalesce(iptal,false) order by olusturma desc limit 1"))[0].id;
    const { Client } = require(process.env.KOPRU_PG || "pg"); const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
    const u = users.find((x) => x.ad === "YalnizUretim"); let sonuc;
    await c.query("begin");
    try {
      await c.query("select set_config('request.jwt.claims',$1,true), set_config('request.headers',$2,true)", [JSON.stringify({ role: "authenticated", email: u.eposta }), JSON.stringify({ "x-atolye-surum": "1.744.293" })]);
      await c.query("set local role authenticated");
      await c.query("select public.fis_iptal_toplu($1::jsonb)", [JSON.stringify({ fisler: [urt], sebep: "B2 sınaması: düğmesiz doğrudan çağrı" })]);
      sonuc = "KABUL";
    } catch (e) { sonuc = `RET ${e.code} ${e.message.slice(0, 160)}`; }
    finally { await c.query("rollback").catch(() => {}); await c.end(); }
    console.log(`YalnizUretim · doğrudan fis_iptal_toplu (ÜRT fişi, geri alınan işlem) → ${sonuc}`);
    check("YalnizUretim · doğrudan fis_iptal_toplu: yetkisiz → 42501", /^RET 42501 /.test(sonuc), true);
    check("YalnizUretim · doğrudan fis_iptal_toplu sonrası ÜRT fişi iptal değil", (await H.q(DB, "select coalesce(iptal,false) i from public.stk_fis where id=$1", [urt]))[0].i, false); }
  await korunan("Muhasebe · teslim geri alma (fiş iptali)", A.Muhasebe.sayfa, no, () => teslimGeriAl(A.Muhasebe.sayfa, no, teslimEdilen), { iptalArti: 1, iscilikMutlak: 20, musteriFark: 0 });
  olc("atamalar geri almadan sonra", (await H.q(DB, "select left(a.id,10) id, a.miktar::float m, a.tamamlandi_mi t from public.uretim_atamalari a join public.uretim u on u.id=a.uretim_id where u.siparis_no=$1 order by a.id", [no])).map((x) => `${x.id}/${x.m}/${x.t}`));
  await korunan("YalnizUretim · üretim teslimi 2 (dar yetki, işçilik)", A.YalnizUretim.sayfa, no, () => H.teslim(A.YalnizUretim.sayfa, no, 2, 6000), { yeniFis: ["Üretim"], iscilikMutlak: 10, musteriFark: 0 });
  olc("personel cari (zc-usta) son", await personel());
  }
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
  // CANLI: tahsilat (kasa ayaklı; kural kas_yaz — 186 dokunmaz). Muhasebe kabul; Satis (muhasebe / fişler / cari yok) her iki koşuda aynı sonuç.
  if (CANLI) {
    await korunan("Muhasebe · sipariş kartından tahsilat 50", A.Muhasebe.sayfa, no, () => H.tahsilat(A.Muhasebe.sayfa, 50), { yeniFis: ["Tahsilat"], musteriFark: -50 });
    await korunan("Satis · sipariş kartından tahsilat 50 (ölçüm: kas_yaz yetkisi yok)", A.Satis.sayfa, no, () => H.tahsilat(A.Satis.sayfa, 50), {});
  }
  olc("son fiş listesi (tür)", (await fisler()).map((f) => f.tur));
  for (const a of Object.values(A)) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); H.ACIK.delete(a); }
  if (process.env.TUT !== "1") H.psql("postgres", ["-qc", `drop database if exists ${DB} with (force)`]);   // TUT=1: 186 salt okur sorgusu bu veride denenir
})().catch((e) => { fail++; console.log(`BLOCKED ${e.stack}`); }).finally(async () => {
  for (const a of [...H.ACIK]) { await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); }
  console.log(`TOTAL ${pass} PASS ${fail} FAIL`);
  process.exitCode = fail ? 1 : 0;
});
