#!/usr/bin/env node
// BAYAT ALIŞ KALEMİNDE TEK YOLDA BAĞINI ÇÖZME (YCZ, stk2_yolda_bayat_coz) — SUNUCU SINAMASI. YALNIZ yerel PostgreSQL.
// Kullanıcı (12 Aralık): "Bayat alış kaleminde, yalnız seçilen yolda bağının kalan miktarını çözebilen güvenli bir sunucu yolu hazırla. Bu işlem
// yeni kabul veya ayırma yapmasın; kabul edilmiş miktarı, diğer ihtiyaçların bağlarını ve fiziksel stoğu değiştirmesin. Ayrı çözme belgesiyle
// izlensin. Kısmi kabul, çok ihtiyaçlı YOL fişi, yanıt kaybı ve eşzamanlı kabul durumlarını sına."
// Taban: den210 kopyası + M1 + M2 + M3 + D1 (sahip rolüyle). Gruplar: C (çıkmaz + ret), Ç (çok ihtiyaçlı YOL), T (yanıt kaybı),
// G (geri alma / yeniden eşleme), K (kısmi kabul), E (eşzamanlılık), Y (yetki). Kopya sonda silinir (YCZ_TUT=1 tutar). Kişi adı yok.
// Kullanım: KOPRU_PG=... node model2/ycz-sinama.js [C,Ç,T,G,K,E,Y]
const path = require("path");
const M = require("./ortak.js");
const { basCoz } = require("./recete-yardim");
const KOK = path.join(__dirname, "../..");
const SABLON = process.env.M2_SABLON || "den210";
const DB = `ycz_${process.pid}`;
const SECIM = (process.argv[2] || "C,Ç,T,G,K,E,Y").split(",");
let gec = 0, kal = 0; const kalanlar = [];
const kisa = (s, n = 260) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod.split(" ")[0]); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti, 400) : ""}`); };
const V = { S40: "vry-ekr-Siyah-40" };
const UE = "ekr-bot";
const PR = { kesim: "prs-ycz-kesim" };
const KUL = { mk: "yczkabul@atolye.local", gor: "yczgorur@atolye.local", sil: "yczsilme@atolye.local" };

let c; const F = {};
const q = async (sql, p) => (await c.query(sql, p)).rows;
const d1 = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
let istekNo = 0;
const ist = (on = "y") => `${on}-${process.pid}-${++istekNo}`;
const cagir = async (fn, yuk, cc = c) => { const r = await M.dene(cc, `select ${fn}($1::jsonb) r`, [JSON.stringify(yuk)]); if (r.ok) r.s = r.rows[0].r; return r; };
const kodu = (r) => (r.ok ? "KABUL" : r.kod);
const subOf = (e) => `00000000-0000-4000-8000-${require("crypto").createHash("md5").update(e).digest("hex").slice(0, 12)}`;
async function oturumla(eposta, fn, yuk) {
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
  await c.query("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-atolye-surum": "1.744.902" })]);
  await c.query("set local role authenticated");
  const r = await M.deneTx(c, `select ${fn}($1::jsonb) r`, [JSON.stringify(yuk)]); if (r.ok) r.s = r.rows[0].r;
  await c.query(r.ok ? "commit" : "rollback");
  return r;
}
const YCZ = (kalem, ihtiyac, beklenen, ek = {}) => ({ istek: ist("ycz"), alis_kalem_id: kalem, ihtiyac_id: ihtiyac, beklenen_miktar: beklenen, gerekce: "tedarikçi kalemi değiştirdi, bu ihtiyaç başka yerden karşılanacak", ...ek });
const YOL = (satirlar) => ({ istek: ist("yol"), satirlar });
const bag = (kalem, ihtiyac, m, yon = "bagla") => ({ alis_kalem_id: kalem, ihtiyac_id: ihtiyac, yon, girilen_miktar: m });
const geri = (fisId, istek = ist("g")) => cagir("stk2_geri_al", { istek, fis_id: fisId });
const yb = async (kalem, ihtiyac) => String(await d1("select coalesce(trim_scale(sum(miktar)), 0)::text from stk2_yolda_bakiye where alis_kalem_id = $1 and ihtiyac_id = $2", [kalem, ihtiyac]));
const yoldaHarita = async () => Object.fromEntries((await q("select alis_kalem_id || '×' || ihtiyac_id k, trim_scale(miktar)::text m from stk2_yolda_bakiye where miktar <> 0 order by 1")).map((r) => [r.k, r.m]));
const fisSay = async (tur) => Number(await d1("select count(*)::int from stk2_fis where tur = $1", [tur]));
// Dokunulmaması gereken defterler: fiziksel bakiye + hareket, tahsis bakiye + satır, kabul satırları, eşlemeler, kaynak bağları (fiziksel / tahsis).
const DOKUNULMAZ = ["stk_bakiye", "stk2_hareket", "stk_kaynak_bag", "stk2_tahsis_bakiye", "stk_tahsis", "stk2_tahsis_kaynak_bag", "stk2_kabul_satir", "stk2_kabul", "stk2_kalem_esleme", "siparis_kalemleri"];
const izGoruntu = async () => Object.fromEntries(await Promise.all(DOKUNULMAZ.map(async (t) => [t, await d1(`select count(*) || ':' || md5(coalesce(string_agg(x::text, chr(10) order by x::text), '')) from public."${t}" x`)])));
const izFark = (a, b) => Object.keys(a).filter((k) => a[k] !== b[k]);
const denetim = async () => [...(await q("select 'A1:' || kod k, sayi from stk2_denetim_v where sayi <> 0")), ...(await q("select 'A2:' || kod k, sayi from stk2_a2_denetim_v where sayi <> 0")),
  ...(await q("select 'A3:' || kod k, sayi from stk2_a3_denetim_v where sayi <> 0"))].map((r) => `${r.k}:${r.sayi}`);

async function kur() {
  M.dbAc(DB, SABLON);
  for (const f of ["M1-temel.sql", "M2-ayirma.sql", "M3-uretim.sql"]) M.psql(DB, ["-f", path.join(KOK, "stok-v2/model2", f)]);
  c = await M.baglan(DB);
  await q("select stk2_donem_ac('D1')");
  F.A = await d1("select stk2_depo_ekle('Depo A')");
  F.cf = await d1("select stk2_birim_ekle('Çift', 'cf')");
  await q("select stk2_urun_stok_ayar($1, $2, $3, 0, null)", [UE, F.cf, F.A]);
  const k = [
    { id: "y-mk", kullaniciAdi: "yczkabul", eposta: KUL.mk, rol: "Personel", yetkiler: { stok: { goruntuleme: true, mal_kabul: true, silme: true } } },
    { id: "y-g", kullaniciAdi: "yczgorur", eposta: KUL.gor, rol: "Personel", yetkiler: { stok: { goruntuleme: true } } },
    { id: "y-s", kullaniciAdi: "yczsilme", eposta: KUL.sil, rol: "Personel", yetkiler: { stok: { goruntuleme: true, silme: true } } },
  ];
  await q(`update tanimlar set veri = jsonb_set(jsonb_set(jsonb_set(coalesce(veri, '{}'::jsonb), '{kullanicilar}', (coalesce(veri -> 'kullanicilar', '[]'::jsonb)) || $1::jsonb), '{girisAktifMi}', 'true'),
    '{prosesler}', coalesce(veri -> 'prosesler', '[]'::jsonb) || $2::jsonb) where id = 'tekil'`, [JSON.stringify(k), JSON.stringify([{ id: PR.kesim, ad: "YCZ kesim", sira: 1 }])]);
  // Dört üretim, her biri Siyah-40 × 40 ihtiyaç (ayırmasız).
  await q(`insert into uretim (id, siparis_no, urun_id, adet) values ('ur-y1', 'SNM-Y1', '${UE}', 20), ('ur-y2', 'SNM-Y2', '${UE}', 20), ('ur-y3', 'SNM-Y3', '${UE}', 20), ('ur-y4', 'SNM-Y4', '${UE}', 20)`);
  for (const u of ["ur-y1", "ur-y2", "ur-y3", "ur-y4"])
  { // A3-R: başlatma reçeteden; yardımcı reçeteyi yazar + doğrular (katsayı 40 / 20 = 2).
    const r = await cagir("stk2_uretim_baslat", await basCoz(c, { istek: ist("bas"), uretim_id: u, adimlar: [{ sira: 1, proses_id: PR.kesim }], ihtiyaclar: [{ adim_sira: 1, varyant_id: V.S40, girilen_miktar: 40 }] }));
    if (!r.ok) throw new Error("kurulum başlat: " + r.ileti);
  }
  for (const [i, u] of [[1, "ur-y1"], [2, "ur-y2"], [3, "ur-y3"], [4, "ur-y4"]]) F[`I${i}`] = await d1("select id from stk2_ihtiyac where sahip_id = $1", [u]);
  // Alış siparişi: sk-a (eski kalem, doğrulamayla eşlenir), sk-b (kimlikli), sk-c (kısmi kabul için), sk-d (eşzamanlılık için).
  await q(`insert into siparisler (id, tip, siparis_no, cari_id, durum) values ('as-y', 'Alış', 'AS-Y-1', 'ekr-musteri', 'Onaylandı')`);
  const kim = JSON.stringify({ stk2: { varyant_id: V.S40, birim_id: F.cf } });
  await q(`insert into siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, birim, ek) values
    ('sk-a', 'as-y', '${UE}', 'Ekran Bot', 'Siyah', '40', 20, 0, 'Çift', '{}'::jsonb),
    ('sk-b', 'as-y', '${UE}', 'Ekran Bot', 'Siyah', '40', 10, 0, 'Çift', $1::jsonb),
    ('sk-c', 'as-y', '${UE}', 'Ekran Bot', 'Siyah', '40', 10, 0, 'Çift', $1::jsonb),
    ('sk-d', 'as-y', '${UE}', 'Ekran Bot', 'Siyah', '40', 10, 0, 'Çift', $1::jsonb)`, [kim]);
  const r = await cagir("stk2_kalem_esle", { istek: ist("esl"), kalem_id: "sk-a", varyant_id: V.S40, birim_id: F.cf, kalem_miktar: 20, dogrulama: true });
  if (!r.ok) throw new Error("kurulum eşleme: " + r.ileti);
  // ÇOK İHTİYAÇLI TEK YOL FİŞİ: sk-a → I1 6, sk-a → I2 5, sk-b → I3 4.
  const y = await cagir("stk2_yolda_yaz", YOL([bag("sk-a", F.I1, 6), bag("sk-a", F.I2, 5), bag("sk-b", F.I3, 4)]));
  if (!y.ok) throw new Error("kurulum YOL: " + y.ileti);
  F.yol1 = y.s.fis_id; F.yol1No = y.s.no;
  F.esA = await d1("select id from stk2_kalem_esleme where kalem_id = 'sk-a' and gecerli");
  // Eski yol kalemi değiştirir (miktar 20 → 18): eşleme BAYAT.
  await q("update siparis_kalemleri set miktar = 18 where id = 'sk-a'");
}

// ════════ C — ÇIKMAZ (önce) + RET DURUMLARI (hiçbir şey yazılmaz) ════════
async function grupC() {
  console.log("\n── C — çıkmazın yeniden üretimi ve ret durumları");
  const once = await izGoruntu(); const y0 = await yoldaHarita(); const f0 = await fisSay("YCZ");
  const r1 = await cagir("stk2_yolda_yaz", YOL([bag("sk-a", F.I1, 6, "coz")]));
  const r2 = await cagir("stk2_kalem_esle", { istek: ist("esl"), kalem_id: "sk-a", varyant_id: V.S40, birim_id: F.cf, kalem_miktar: 18, dogrulama: true });
  ok("C1 ÖNCE (çıkmaz): bayat kalemde olağan 'Bağı çöz' M2114, yeniden eşleme M2113 (açık bağ, bağ fişi adıyla)",
    kodu(r1) === "M2114" && kodu(r2) === "M2113" && (r2.ileti || "").includes(F.yol1No), `${kodu(r1)} · ${kodu(r2)} ${kisa(r2.ileti, 160)}`);
  const ret = [];
  ret.push(["taze kalem (sk-b, eşleme güncel)", await cagir("stk2_yolda_bayat_coz", YCZ("sk-b", F.I3, 4)), "M2271"]);
  ret.push(["gerekçe yok", await cagir("stk2_yolda_bayat_coz", YCZ("sk-a", F.I1, 6, { gerekce: "  " })), "M2270"]);
  ret.push(["beklenen ≠ sunucu (5 ≠ 6)", await cagir("stk2_yolda_bayat_coz", YCZ("sk-a", F.I1, 5)), "M2273"]);
  ret.push(["beklenen fazla (7)", await cagir("stk2_yolda_bayat_coz", YCZ("sk-a", F.I1, 7)), "M2273"]);
  ret.push(["bağı olmayan ihtiyaç (sk-a × I3)", await cagir("stk2_yolda_bayat_coz", YCZ("sk-a", F.I3, 1)), "M2272"]);
  ret.push(["eşlemesi olmayan kalem (sk-c)", await cagir("stk2_yolda_bayat_coz", YCZ("sk-c", F.I1, 1)), "M2271"]);
  ret.push(["tanınmayan alan (yon)", await cagir("stk2_yolda_bayat_coz", YCZ("sk-a", F.I1, 6, { yon: "coz" })), "M2012"]);
  ret.push(["dönem istemciden", await cagir("stk2_yolda_bayat_coz", YCZ("sk-a", F.I1, 6, { donem_id: "D1" })), "M2011"]);
  ret.push(["olmayan ihtiyaç", await cagir("stk2_yolda_bayat_coz", YCZ("sk-a", "ih-yok", 6)), "M2100"]);
  ret.push(["beklenen sayı değil", await cagir("stk2_yolda_bayat_coz", YCZ("sk-a", F.I1, "altı")), "M2270"]);
  for (const [ad, r, k] of ret) ok(`C2 ret: ${ad} → ${k}`, kodu(r) === k, `${kodu(r)} ${kisa(r.ileti, 200)}`);
  const kayitsiz = Number(await d1("select count(*)::int from stk2_istek where islem = 'yolda_bayat_coz'"));
  ok("C3 retlerde hiçbir şey yazılmadı: YCZ fişi 0, istek kaydı 0, yolda bakiyeleri ve dokunulmaz defterler aynı",
    (await fisSay("YCZ")) === f0 && kayitsiz === 0 && JSON.stringify(await yoldaHarita()) === JSON.stringify(y0) && izFark(once, await izGoruntu()).length === 0,
    `${await fisSay("YCZ")} · ${kayitsiz} · ${JSON.stringify(await yoldaHarita())}`);
}

// ════════ Ç — ÇOK İHTİYAÇLI YOL FİŞİ: yalnız seçilen bağ çözülür ════════
async function grupCc() {
  console.log("\n── Ç — çok ihtiyaçlı YOL fişinde yalnız seçilen bağ");
  const once = await izGoruntu(); const y0 = await yoldaHarita();
  const r = await cagir("stk2_yolda_bayat_coz", YCZ("sk-a", F.I1, 6));
  F.ycz1 = r.s && r.s.fis_id; F.ycz1No = r.s && r.s.no; F.ycz1Yuk = null;
  const y1 = await yoldaHarita();
  const beklenen = { ...y0 }; delete beklenen[`sk-a×${F.I1}`];
  ok("Ç1 YCZ (sk-a × I1, 6): KABUL; tür YCZ; yalnız bu bağ 0 oldu — sk-a × I2 5 ve sk-b × I3 4 AYNEN",
    r.ok && r.s.tur === "YCZ" && /^YCZ-/.test(r.s.no) && JSON.stringify(y1) === JSON.stringify(beklenen), `${kodu(r)} ${kisa(r.ileti)} · önce ${JSON.stringify(y0)} · sonra ${JSON.stringify(y1)}`);
  const fark = izFark(once, await izGoruntu());
  ok("Ç2 fiziksel stok, hareket, tahsis, kabul satırları, eşleme ve sipariş kalemi DEĞİŞMEDİ (yeni kabul / ayırma yok)", fark.length === 0, fark.join(","));
  const sat = await q("select satir_no, alis_kalem_id, ihtiyac_id, trim_scale(miktar)::text m, esleme_id from stk_yolda_bag where fis_id = $1", [F.ycz1]);
  const kb = await q(`select k.artiran_id, trim_scale(k.miktar)::text m, y.fis_id, y.ihtiyac_id from stk2_yolda_kaynak_bag k join stk_yolda_bag y on y.id = k.artiran_id
    where k.azaltan_id = (select id from stk_yolda_bag where fis_id = $1) and not k.cozuldu`, [F.ycz1]);
  ok("Ç3 belge: YCZ fişinde TEK yolda satırı (−6, sk-a × I1, eski eşleme); kaynak bağı yalnız YOL fişinin sk-a × I1 satırına (6)",
    sat.length === 1 && sat[0].m === "-6" && sat[0].alis_kalem_id === "sk-a" && sat[0].ihtiyac_id === F.I1 && String(sat[0].esleme_id) === String(F.esA)
    && kb.length === 1 && kb[0].fis_id === F.yol1 && kb[0].ihtiyac_id === F.I1 && kb[0].m === "6", `${JSON.stringify(sat)} · ${JSON.stringify(kb)}`);
  const b = (await q("select * from stk2_yolda_coz_belge where fis_id = $1", [F.ycz1]))[0] || {};
  const izSimdi = await d1("select stk2_a2_kalem_iz(k) from siparis_kalemleri k where id = 'sk-a'");
  const izEsl = await d1("select kalem_iz from stk2_kalem_esleme where id = $1", [F.esA]);
  const fisAc = await d1("select aciklama from stk2_fis where id = $1", [F.ycz1]);
  ok("Ç4 ayrı çözme belgesi: kalem, ihtiyaç, eşleme, eşlemenin izi ≠ kalemin o anki izi (bayatlık kanıtı), miktar 6, gerekçe (fiş açıklamasında da)",
    b.alis_kalem_id === "sk-a" && b.ihtiyac_id === F.I1 && String(b.esleme_id) === String(F.esA) && b.esleme_iz === izEsl && b.kalem_iz === izSimdi && b.esleme_iz !== b.kalem_iz
    && String(b.miktar) === "6" && /tedarikçi/.test(b.gerekce) && fisAc === b.gerekce, JSON.stringify({ ...b, olusturma: undefined }));
  const ih = (await q("select trim_scale(yolda)::text y, trim_scale(eksik)::text e from stk2_ihtiyac_v where id = $1", [F.I1]))[0];
  const ihf = await q("select fis_tur, trim_scale(miktar)::text m from stk2_ihtiyac_fis_v where ihtiyac_id = $1 and defter = 'yolda' order by olusturma", [F.I1]);
  ok("Ç5 ihtiyaç I1: yolda 0, eksik 40 (yeniden karşılanabilir); bağlı fişlerde YOL +6 ve YCZ −6 görünür",
    ih.y === "0" && ih.e === "40" && JSON.stringify(ihf.map((x) => `${x.fis_tur}:${x.m}`)) === JSON.stringify(["YOL:6", "YCZ:-6"]), `${JSON.stringify(ih)} · ${JSON.stringify(ihf)}`);
  ok("Ç6 denetimler temiz (A1 / A2 / A3, U16 dahil)", (await denetim()).length === 0, (await denetim()).join(","));
  F.ycz1Istek = r.s && r.s.istek;
}

// ════════ T — YANIT KAYBI (aynı istek) ════════
async function grupT() {
  console.log("\n── T — yanıt kaybı / aynı istek");
  // Ç'deki isteği aynı içerikle yeniden gönder: yük Ç1'deki YCZ ile aynı olmalı — aynı yükü yeniden kur.
  const yuk = { istek: ist("ycz"), alis_kalem_id: "sk-a", ihtiyac_id: F.I2, beklenen_miktar: 5, gerekce: "yanıt kaybı sınaması" };
  // T1: istemci yanıtı alamadı: işlem işlendi mi? Önce sonuç sorgusu (işlenmemiş) → null.
  const s0 = await d1("select stk2_istek_sonuc($1)", [yuk.istek]);
  const r1 = await cagir("stk2_yolda_bayat_coz", yuk);
  const f1 = await fisSay("YCZ");
  const s1 = await d1("select stk2_istek_sonuc($1)", [yuk.istek]);
  const r2 = await cagir("stk2_yolda_bayat_coz", yuk);
  ok("T1 ilk gönderim KABUL; istek sonucu (yanıt kaybında doğrulama) islem yolda_bayat_coz + fiş no / tür YCZ; aynı istek AYNI içerikle yeniden → aynı sonuç, ikinci fiş YOK",
    s0 === null && r1.ok && s1 && s1.islem === "yolda_bayat_coz" && s1.sonuc.no === r1.s.no && s1.sonuc.tur === "YCZ" && r2.ok && JSON.stringify(r2.s) === JSON.stringify(r1.s)
    && (await fisSay("YCZ")) === f1, `${JSON.stringify(s1)} · ${JSON.stringify(r2.s)}`);
  const r3 = await cagir("stk2_yolda_bayat_coz", { ...yuk, gerekce: "başka gerekçe" });
  ok("T2 aynı istek FARKLI içerikle → M2013, yazma yok", kodu(r3) === "M2013" && (await fisSay("YCZ")) === f1, `${kodu(r3)}`);
  const r4 = await cagir("stk2_yolda_bayat_coz", { ...yuk, istek: ist("ycz") });
  ok("T3 yeni istekle aynı bağ yeniden → M2272 (çözülecek bağ kalmadı); ikinci çözme yok", kodu(r4) === "M2272" && (await fisSay("YCZ")) === f1, `${kodu(r4)} ${kisa(r4.ileti)}`);
  F.ycz2 = r1.s.fis_id; F.ycz2No = r1.s.no;
  // T4: sunucuda işlenmiş ama istemci yanıt almamış: yanıtı kesilmiş işlem (aynı bağlantıda işlem içinde çağır, commit ÖNCESİ istemci düşer → işlem geri döner).
  const yuk5 = YCZ("sk-b", F.I3, 4); // sk-b taze → bu çağrı ret olur; yanıt kaybı için ayrı bağ: sk-b'yi bayatlat
  await q("update siparis_kalemleri set miktar = 11 where id = 'sk-b'"); // karşılanan eski yolda yalnız fişle değişir (fis_kalem_karsilanan_koru): bayatlık miktarla
  const cc = await M.baglan(DB);
  await cc.query("begin"); const ra = await M.dene(cc, "select stk2_yolda_bayat_coz($1::jsonb) r", [JSON.stringify(yuk5)]);
  await cc.end(); // bağlantı koptu — commit yok
  const s5 = await d1("select stk2_istek_sonuc($1)", [yuk5.istek]);
  const r5 = await cagir("stk2_yolda_bayat_coz", yuk5);
  ok("T4 bağlantı commit'ten önce koptu: işlem geri döndü (istek sonucu yok, bağ 4 duruyor); aynı istek yeniden → KABUL, tek fiş",
    ra.ok && s5 === null && r5.ok && (await yb("sk-b", F.I3)) === "0" && Number(await d1("select count(*)::int from stk2_fis where istek = $1", [yuk5.istek])) === 1,
    `${kodu(ra)} · ${JSON.stringify(s5)} · ${kodu(r5)}`);
  F.ycz3 = r5.s && r5.s.fis_id;
  ok("T5 denetimler temiz", (await denetim()).length === 0, (await denetim()).join(","));
}

// ════════ G — GERİ ALMA / YENİDEN EŞLEME ════════
async function grupG() {
  console.log("\n── G — geri alma ve yeniden eşleme");
  const g1 = await geri(F.yol1);
  ok("G1 bütün YOL fişini geri alma artık M2140 (bağları YCZ fişlerinde kullanıldı; engelleyen fiş numarasıyla) — ilgisiz bağlar zincirleme çözülmez",
    kodu(g1) === "M2140" && (g1.ileti || "").includes(F.ycz1No), `${kodu(g1)} ${kisa(g1.ileti)}`);
  const gs = await oturumla(KUL.sil, "stk2_geri_al", { istek: ist("g"), fis_id: F.ycz1 });
  ok("G2 YCZ'yi yalnız stok.silme ile geri alma → ret (mal kabul yetkisi de gerekir: YOL / ALG ile aynı)", !gs.ok && /yetki/i.test(gs.ileti || ""), `${kodu(gs)} ${kisa(gs.ileti)}`);
  const once = await izGoruntu();
  const g2 = await oturumla(KUL.mk, "stk2_geri_al", { istek: ist("g"), fis_id: F.ycz1 });
  ok("G3 YCZ geri alındı (mal kabul + silme): sk-a × I1 bağı yeniden 6; dokunulmaz defterler aynı; denetim temiz",
    g2.ok && (await yb("sk-a", F.I1)) === "6" && izFark(once, await izGoruntu()).length === 0 && (await denetim()).length === 0, `${kodu(g2)} ${kisa(g2.ileti)} · ${await yb("sk-a", F.I1)}`);
  const r = await cagir("stk2_yolda_bayat_coz", YCZ("sk-a", F.I1, 6));
  ok("G4 aynı bağ yeni istekle yeniden çözülür (geri alınmış fişin kaynak bağı çözülmüş sayılır)", r.ok && (await yb("sk-a", F.I1)) === "0", `${kodu(r)} ${kisa(r.ileti)}`);
  F.ycz4 = r.s && r.s.fis_id;
  // Bütün açık bağlar çözüldü → kalem yeniden eşlenebilir (kabul yok). Sonra ESKİ eşlemeye dayanan YCZ geri alınamaz (M2274).
  const e = await cagir("stk2_kalem_esle", { istek: ist("esl"), kalem_id: "sk-a", varyant_id: V.S40, birim_id: F.cf, kalem_miktar: 18, dogrulama: true });
  const g3 = await geri(F.ycz4);
  ok("G5 sk-a'nın bütün bağları çözülünce yeniden eşleme KABUL (çıkmaz kapandı); ardından eski eşlemeli YCZ'yi geri alma → M2274 (bağ eski eşlemeye geri açılmaz)",
    e.ok && e.s.degisti === true && kodu(g3) === "M2274", `${kodu(e)} ${kisa(e.ileti)} · ${kodu(g3)} ${kisa(g3.ileti)}`);
  const y = await cagir("stk2_yolda_yaz", YOL([bag("sk-a", F.I1, 3)]));
  ok("G6 yeni eşlemeyle olağan alışa bağlama yeniden çalışır (sk-a × I1 3); denetim temiz", y.ok && (await yb("sk-a", F.I1)) === "3" && (await denetim()).length === 0,
    `${kodu(y)} ${kisa(y.ileti)} · ${(await denetim()).join(",")}`);
}

// ════════ K — KISMİ KABUL ════════
async function grupK() {
  console.log("\n── K — kısmi kabul sonrası bayat kalem");
  // sk-c (kimlikli, 10): I1 4 + I4 3 bağla (iki satır, iki ihtiyaç). Kabul 5 → ALG "en eski bağ önce" (bakiye satırının sırası; aynı fişte
  // açılan iki bağın sırası ihtiyaç kimliği sırasıdır) dağıtır: biri TAMAMEN kabul edilir, öteki kısmen. Hangisi olduğu sunucudan okunur.
  const y = await cagir("stk2_yolda_yaz", YOL([bag("sk-c", F.I1, 4), bag("sk-c", F.I4, 3)]));
  const kb = await cagir("stk2_kabul_yaz", { istek: ist("kbl"), tur: "siparisli", siparis_id: "as-y", cari_id: "ekr-musteri", depo_id: F.A,
    satirlar: [{ alis_kalem_id: "sk-c", varyant_id: V.S40, kaynak: "sayim", kabul: { girilen_miktar: 5 } }] });
  const sira = await q("select ihtiyac_id from stk2_yolda_bakiye where alis_kalem_id = 'sk-c' order by sira");
  const ilk = sira[0].ihtiyac_id, ikinci = sira[1].ihtiyac_id;
  const ilkBag = ilk === F.I1 ? 4 : 3, ikinciBag = ilk === F.I1 ? 3 : 4;
  F.kTam = ilk; F.kKismi = ikinci; F.kKalan = ikinciBag - (5 - ilkBag); F.kKismiTahsis = 5 - ilkBag; F.kIlkTahsis = ilkBag;
  const tah = async () => Object.fromEntries((await q("select ihtiyac_id, trim_scale(sum(miktar))::text m from stk_tahsis where fis_id in (select id from stk2_fis where tur = 'ALG' and not iptal) and ihtiyac_id in ($1, $2) group by 1", [F.I1, F.I4])).map((r) => [r.ihtiyac_id, r.m]));
  const t = await tah(); F.tahOnce = t;
  ok(`K0 hazırlık: YOL (I1 4, I4 3) + kısmi kabul 5 → en eski bağ tamamen (ALG tahsisi ${F.kIlkTahsis}, yolda 0), öteki kısmen (ALG tahsisi ${F.kKismiTahsis}, yolda ${F.kKalan})`,
    y.ok && kb.ok && (await yb("sk-c", F.kTam)) === "0" && (await yb("sk-c", F.kKismi)) === String(F.kKalan) && t[F.kTam] === String(F.kIlkTahsis) && t[F.kKismi] === String(F.kKismiTahsis),
    `${kodu(y)} ${kodu(kb)} ${kisa(kb.ileti)} · ALG tahsis ${JSON.stringify(t)}`);
  // Eski yol kalemin miktarını değiştirir (10 → 12) → bayat.
  await q("update siparis_kalemleri set miktar = 12 where id = 'sk-c'");
  const kb2 = await cagir("stk2_kabul_yaz", { istek: ist("kbl"), tur: "siparisli", siparis_id: "as-y", cari_id: "ekr-musteri", depo_id: F.A,
    satirlar: [{ alis_kalem_id: "sk-c", varyant_id: V.S40, kaynak: "sayim", kabul: { girilen_miktar: 2 } }] });
  ok("K1 bayat kalemde kalan kabul de duruyor (M2114) — çıkmazın kabul tarafı", kodu(kb2) === "M2114", `${kodu(kb2)}`);
  const once = await izGoruntu();
  const onceki = F.kKismi === F.I1 ? 4 : 3;
  const r1 = await cagir("stk2_yolda_bayat_coz", YCZ("sk-c", F.kKismi, onceki));
  ok(`K2 ekran kabulden önceki bağı (${onceki}) gösteriyorsa → M2273 (sunucuda ${F.kKalan}), yazma yok`, kodu(r1) === "M2273" && new RegExp(`sunucuda ${F.kKalan}\\)`).test(r1.ileti || ""), `${kodu(r1)} ${kisa(r1.ileti)}`);
  const r2 = await cagir("stk2_yolda_bayat_coz", YCZ("sk-c", F.kKismi, F.kKalan));
  const fark = izFark(once, await izGoruntu());
  const kesin = await d1("select trim_scale(sum(kesin))::text from stk2_kabul_satir where alis_kalem_id = 'sk-c' and durum = 'kesin'");
  const t2 = Object.fromEntries((await q("select ihtiyac_id, trim_scale(sum(miktar))::text m from stk_tahsis where fis_id in (select id from stk2_fis where tur = 'ALG' and not iptal) and ihtiyac_id in ($1, $2) group by 1", [F.I1, F.I4])).map((r) => [r.ihtiyac_id, r.m]));
  ok(`K3 doğru kalanla (${F.kKalan}) KABUL: yalnız kısmi bağ yolda 0; kabul edilmiş 5 AYNEN, ALG tahsisleri AYNEN, fiziksel stok / tahsis defteri AYNEN`,
    r2.ok && (await yb("sk-c", F.kKismi)) === "0" && kesin === "5" && JSON.stringify(t2) === JSON.stringify(F.tahOnce) && fark.length === 0, `${kodu(r2)} ${kisa(r2.ileti)} · kesin ${kesin} · ${JSON.stringify(t2)} · fark ${fark.join(",")}`);
  const r3 = await cagir("stk2_yolda_bayat_coz", YCZ("sk-c", F.kTam, F.kIlkTahsis));
  ok("K4 tamamen kabul edilmiş bağ çözülemez → M2272 (kabul edilen miktar geri çevrilmez)", kodu(r3) === "M2272", `${kodu(r3)} ${kisa(r3.ileti)}`);
  const e = await cagir("stk2_kalem_esle", { istek: ist("esl"), kalem_id: "sk-c", varyant_id: V.S40, birim_id: F.cf, kalem_miktar: 12 });
  ok("K5 AÇIK KALAN (bulgu, bu işin kapsamı dışı): kabul görmüş bayat kalem yeniden eşlenemez (M2113 'ilk kabulden sonra eşleme sabit'); kalan 5 çift bu kalemle kabul edilemez",
    kodu(e) === "M2113", `${kodu(e)} ${kisa(e.ileti, 160)}`);
  ok("K6 denetimler temiz", (await denetim()).length === 0, (await denetim()).join(","));
}

// ════════ E — EŞZAMANLILIK ════════
async function grupE() {
  console.log("\n── E — eşzamanlılık (tut yöntemi: A kesinleşmeden B başlar)");
  // Hazırlık: sk-d (kimlikli, 10) → I2 5, sonra AYRI fişle I3 3 (ALG "en eski bağ önce": kabul önce I2'ye düşer — sıra belirlenimci).
  const y = await cagir("stk2_yolda_yaz", YOL([bag("sk-d", F.I2, 5)]));
  const y2 = await cagir("stk2_yolda_yaz", YOL([bag("sk-d", F.I3, 3)]));
  if (!y.ok || !y2.ok) throw new Error("E hazırlık: " + (y.ileti || y2.ileti));
  const sql = "select stk2_yolda_bayat_coz($1::jsonb) r";
  const kabulSql = "select stk2_kabul_yaz($1::jsonb) r";
  const KAB = (m) => ({ istek: ist("kbl"), tur: "siparisli", siparis_id: "as-y", cari_id: "ekr-musteri", depo_id: F.A,
    satirlar: [{ alis_kalem_id: "sk-d", varyant_id: V.S40, kaynak: "sayim", kabul: { girilen_miktar: m } }] });
  // E1: kalem taze; A = kabul 4 (kesinleşmemiş, kalem kilidi elinde); B = YCZ (bayat sanan eski ekran) → bekler; A kesinleşir; B M2271 (kalem bayat değil).
  const e1 = await M.ikili(DB, kabulSql, [JSON.stringify(KAB(4))], sql, [JSON.stringify(YCZ("sk-d", F.I2, 5))]);
  ok("E1 kabul ↔ YCZ (kalem taze): YCZ kalem kilidinde BEKLEDİ, kabul kesinleşti, YCZ M2271 (olağan yol) — sıraya girdi, iki yazma karışmadı",
    e1.a.ok && e1.bekledi && kodu(e1.b) === "M2271" && (await yb("sk-d", F.I2)) === "1", `${kodu(e1.a)} · bekledi ${e1.bekledi} · ${kodu(e1.b)} · I2 ${await yb("sk-d", F.I2)}`);
  // Bayatlat (eski yol karşılananı yazar).
  await q("update siparis_kalemleri set miktar = 11 where id = 'sk-d'");
  // E2: A = YCZ (sk-d × I2, 1) tutulur; B = kabul 2 → bekler; A kesinleşir; B M2114 (bayat). Kabul yok, stok değişmez.
  const once = await izGoruntu();
  const e2 = await M.ikili(DB, sql, [JSON.stringify(YCZ("sk-d", F.I2, 1))], kabulSql, [JSON.stringify(KAB(2))]);
  ok("E2 YCZ ↔ kabul (kalem bayat): kabul BEKLEDİ, YCZ kesinleşti, kabul M2114; fiziksel stok / kabul satırı aynı",
    e2.a.ok && e2.bekledi && kodu(e2.b) === "M2114" && izFark(once, await izGoruntu()).length === 0, `${kodu(e2.a)} · bekledi ${e2.bekledi} · ${kodu(e2.b)}`);
  // E3: aynı bağ iki çözme (iki ekran): A = YCZ (sk-d × I3, 3) tutulur; B = YCZ (aynı bağ, başka istek) → bekler; B M2272.
  const e3 = await M.ikili(DB, sql, [JSON.stringify(YCZ("sk-d", F.I3, 3))], sql, [JSON.stringify(YCZ("sk-d", F.I3, 3))]);
  ok("E3 aynı bağı iki ekran çözer: ikincisi BEKLEDİ ve M2272 — tek YCZ fişi", e3.a.ok && e3.bekledi && kodu(e3.b) === "M2272",
    `${kodu(e3.a)} · bekledi ${e3.bekledi} · ${kodu(e3.b)}`);
  // E4: A = YCZ tutulur (geri alınacak) ; B = YOL fişi geri alma → bekler, M2140.
  const yolD = y.s.fis_id;
  const ycz = await d1("select fis_id from stk2_yolda_coz_belge where alis_kalem_id = 'sk-d' and ihtiyac_id = $1", [F.I3]);
  const gYuk = { istek: ist("g"), fis_id: ycz };
  const e4 = await M.ikili(DB, "select stk2_geri_al($1::jsonb) r", [JSON.stringify(gYuk)], "select stk2_geri_al($1::jsonb) r", [JSON.stringify({ istek: ist("g"), fis_id: yolD })]);
  ok("E4 YCZ geri alma ↔ aynı YOL fişini geri alma: ikincisi BEKLEDİ; sonra M2140 (bu fişin bağları ALG ve öteki YCZ fişlerinde kullanıldı)",
    e4.a.ok && e4.bekledi && kodu(e4.b) === "M2140", `${kodu(e4.a)} ${kisa(e4.a.ileti)} · bekledi ${e4.bekledi} · ${kodu(e4.b)} ${kisa(e4.b.ileti)}`);
  ok("E5 kilitlenme (40P01) yok; denetimler temiz", ![e1, e2, e3, e4].some((x) => x.a.kod === "40P01" || x.b.kod === "40P01") && (await denetim()).length === 0, (await denetim()).join(","));
}

// ════════ Y — YETKİ / ERİŞİM ════════
async function grupY() {
  console.log("\n── Y — yetki ve erişim");
  await q("update siparis_kalemleri set miktar = 17 where id = 'sk-a'"); // sk-a yeni eşlemesi de bayat (G6 bağı 3)
  const r1 = await oturumla(KUL.gor, "stk2_yolda_bayat_coz", YCZ("sk-a", F.I1, 3));
  const r2 = await oturumla(KUL.sil, "stk2_yolda_bayat_coz", YCZ("sk-a", F.I1, 3));
  ok("Y1 yalnız görüntüleme / yalnız silme yetkisi → ret (stok.mal_kabul gerekir)", !r1.ok && !r2.ok && /yetki/i.test(r1.ileti) && /yetki/i.test(r2.ileti), `${kodu(r1)} · ${kodu(r2)}`);
  const r3 = await oturumla(KUL.mk, "stk2_yolda_bayat_coz", YCZ("sk-a", F.I1, 3));
  const s = r3.ok ? await (async () => { await c.query("begin"); await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: KUL.mk, sub: subOf(KUL.mk) })]);
    await c.query("set local role authenticated"); const x = await M.deneTx(c, "select stk2_istek_sonuc($1) r", [r3.s.istek]); await c.query("rollback"); return x; })() : null;
  ok("Y2 mal kabul yetkilisi KABUL; kendi isteğinin sonucunu doğrulayabilir (dar alanlar: fiş no / tür / kalem, miktar yok)",
    r3.ok && s && s.ok && s.rows[0].r.sonuc.tur === "YCZ" && !("miktar" in s.rows[0].r.sonuc), `${kodu(r3)} ${kisa(r3.ileti)} · ${JSON.stringify(s && s.rows[0])}`);
  const yaz = await (async () => { await c.query("begin"); await c.query("set local role authenticated");
    const x = await M.deneTx(c, "insert into stk2_yolda_coz_belge (fis_id, donem_id, alis_kalem_id, ihtiyac_id, esleme_id, esleme_iz, kalem_iz, miktar, gerekce) values ('x','D1','sk-a',$1,1,'a','b',1,'g')", [F.I1]);
    await c.query("rollback"); return x; })();
  const oku = await (async () => { await c.query("begin"); await c.query("set local role authenticated"); const x = await M.deneTx(c, "select count(*) from stk2_yolda_coz_belge"); await c.query("rollback"); return x; })();
  const anon = await (async () => { await c.query("begin"); await c.query("set local role anon"); const x = await M.deneTx(c, "select stk2_yolda_bayat_coz('{}'::jsonb)"); await c.query("rollback"); return x; })();
  ok("Y3 belge tablosu oturumlu kullanıcıya yalnız okunur (doğrudan yazma ret); anonim işlevi çağıramaz", yaz.ok === false && oku.ok && anon.ok === false, `${kodu(yaz)} · ${kodu(oku)} · ${kodu(anon)}`);
  ok("Y4 denetimler temiz", (await denetim()).length === 0, (await denetim()).join(","));
}

(async () => {
  let hata = null;
  try {
    await kur();
    const G = { C: grupC, "Ç": grupCc, T: grupT, G: grupG, K: grupK, E: grupE, Y: grupY };
    for (const k of SECIM) if (G[k]) await G[k]();
  } catch (e) { hata = e; console.log("HATA: " + (e.stack || e)); }
  finally {
    if (c) await c.end();
    if (!process.env.YCZ_TUT) M.dbSil(DB);
  }
  console.log(`\nÖZET: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " (" + kalanlar.join(",") + ")" : ""}${hata ? " / HATA" : ""}`);
  process.exit(kal || hata ? 1 : 0);
})();
