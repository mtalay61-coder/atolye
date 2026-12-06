#!/usr/bin/env node
// İNCELEME · CARİ KAPANIŞI — GERÇEK POSTGRESQL + EKRAN (6 Aralık, 1.744.197 ağacı; yeni özellik YOK, yalnız ölçüm).
// Kullanıcı: "Cari kapanışını ayrıca tamamla: Alış/satış, peşin/vadeli, kısmi tahsilat/ödeme, açılış, iade, iptal ve cari virmanı.
// TRY/USD/EUR, işlem kuru, KDV ve Genel/Resmi/Muhasebe defterleri. Ekstre toplamı kayıtlarla tutarlı olsun; para birimleri birbirine
// karışmasın. Ret durumunda hiçbir parasal veya stok etkisi kalmasın."
//
// NASIL: uygulama test.html ile açılır; bütün bulut istekleri gercek-pg-kopru üzerinden YEREL PostgreSQL'e gider (şablon b17_156_r18 —
// canlıya benzer, fiş kuralları KAPALI = canlı gibi; Supabase'e bağlanılmaz). İşlemler EKRANDAN yapılır (cari kartı › Alış / Satış Fişi,
// Ürünsüz kayıt, Tahsilat / Ödeme; Ödeme & Tahsilat › Cari virmanı; bildirimdeki Geri al) — sunucuya giden yük uygulamanın kendi yüküdür
// (fis_kes → fis_tek_kes → stk_yaz / car_yaz / kas_yaz; iptal fis_iptal). Ret / tekrar denemelerinde uygulamanın yakalanan isteği
// yolda değiştirilir ya da başka bir kullanıcının jetonuyla yeniden gönderilir (JWT'li `authenticated`, SQL Editor yetkisi DEĞİL).
//
// HER ADIMDAN SONRA ÜÇ YÖNLÜ KARŞILAŞTIRMA (fark = bulgu):
//   BEKLENEN — senaryonun tanımından elle (bu dosyadaki `etki` çağrıları)
//   KAYIT    — car_hareket / stk_fis / stk_hareket / kas_hareket satırlarından (geçerli satır, fişi iptal değil). Cari bakiyesi para birimi
//              ve defter bazında: Tümü = bütün satırlar kendi birimiyle; Genel = defter Genel|boş|Muhasebe; Resmi = defter Resmi|Muhasebe,
//              satırda resmiPB + resmiTutar varsa o (uygulamanın 200 `defterKapsar` / `hareketDefterde` kuralının KAYIT tarafı karşılığı).
//              Borç +, Alacak − (200 `hareketYonu`).
//   EKRAN    — Cari listesindeki ALACAK / BORÇ hücreleri (liste defteri Tümü), açık kartın şeridindeki Genel / Resmi bakiyesi, ekstrenin
//              TOPLAM satırları (Tümü / Genel / Resmi süzgeçleriyle ayrı ayrı); Kasa & Banka hesap satırı; Stok › Bağımsız Stok Girişi
//              formundaki "mevcut:" değerleri.
// Senaryolar (sırayla, tek veritabanı): A1–A2 açılış (ürünsüz alış) · A3 alış vadeli KDV · A4 satış vadeli KDV · A5 satış kısmi peşin USD
// kasa · A6 satış peşin farklı birim (USD fiş, TRY kasa) · A7 kısmi tahsilat · A8 kısmi tahsilat farklı birim · A9 kısmi ödeme farklı
// birim (banka) · A10 alış peşin Muhasebe defteri · A11 satış Muhasebe defteri, Resmi farklı birim · A12 satış iadesi · A13 alış iadesi ·
// A14 iptal (peşinli satış → Geri al) · A15 cari virmanı (+ farklı birim reddi) · R1–R6 ret · T1–T3 tekrar / yanıt kaybı · Y yenileme.
// Koşu: NODE_PATH=… PW_CHROMIUM=… KOPRU_PG=… node test/inceleme/cari-kapanis.js   (veritabanı cari_<pid> açılır, sonda bırakılır)
const path = require("path"), { execFileSync } = require("child_process");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "../..");
process.env.ISTEMCI_DIZIN = ISTEMCI;
const { ekranAc, yenile, toastlar, O } = require(path.join(ISTEMCI, "test/ekran/ortak-ekran.js"));
const TABAN = process.env.CARI_TABAN || "b17_156_r18";
const DB = `cari_${process.pid}`;
const psql = (db, sql) => execFileSync("psql", ["-U", "postgres", "-h", "localhost", "-d", db, "-v", "ON_ERROR_STOP=1", "-Atq", "-c", sql], { stdio: "pipe" }).toString();
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const yaz = (...x) => console.log(...x);
let gecen = 0, kalan = 0; const kalanlar = [];
const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const k_ = (ad, g, b) => { const ok = esit(g, b); if (ok) gecen += 1; else { kalan += 1; kalanlar.push(ad); }
  yaz(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };

// ---- Fikstür: dört cari (TRY / USD müşteri, EUR / TRY tedarikçi), USD kasa, TRY banka, sabit kurlar, KDV açık, yetkisiz kullanıcı Veli ----
const CARILER = { mTRY: ["kp-m-try", "Kapanış Müşteri TL"], mUSD: ["kp-m-usd", "Kapanış Müşteri USD"], tEUR: ["kp-t-eur", "Kapanış Tedarikçi EUR"], tTRY: ["kp-t-try", "Kapanış Tedarikçi TL"] };
const HESAPLAR = { K1: "Merkez Kasa", KUSD: "Döviz Kasa", B1: "Ziraat" };
const FIKSTUR = `
insert into public.cariler (id, unvan, tip, para_birimi) values
 ('kp-m-try','Kapanış Müşteri TL','Müşteri','TRY'), ('kp-m-usd','Kapanış Müşteri USD','Müşteri','USD'),
 ('kp-t-eur','Kapanış Tedarikçi EUR','Tedarikçi','EUR'), ('kp-t-try','Kapanış Tedarikçi TL','Tedarikçi','TRY');
insert into public.kas_hesap (id, tur, sira, veri) values ('KUSD','kasa',5,'{"ad":"Döviz Kasa","paraBirimi":"USD"}');
update public.kas_hesap set veri = veri || '{"paraBirimi":"TRY"}' where id = 'B1';
insert into public.kas_ayar (id, veri) values ('tekil', '{}') on conflict (id) do nothing;
update public.kas_ayar set veri = veri || '{"kurlar":{"USD":40,"EUR":45,"tarih":"2026-12-06T08:00:00Z","kaynak":"elle"}}' where id = 'tekil';
update public.tanimlar set veri = jsonb_set(veri, '{firmaBilgileri}', coalesce(veri->'firmaBilgileri','{}'::jsonb) || '{"kdvAktif":true,"kdvMamul":20,"kdvDiger":20}') where id = 'tekil';
update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri->'kullanicilar') || '[{"id":"u-veli","rol":"Personel","eposta":"veli@atolye.local","kullaniciAdi":"Veli","yetkiler":{"stok":{"goruntuleme":true,"kaydetme":false,"silme":false}}}]'::jsonb) where id = 'tekil';
`;

// ---- Sayı / metin ----
const SEMBOL = { "₺": "TRY", "$": "USD", "€": "EUR" };
const sayi = (t) => Number(String(t).replace(/[−–]/g, "-").replace(/\./g, "").replace(",", "."));
const yuvarla = (x) => Math.round(x * 100) / 100;
const temiz = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => Math.abs(v) > 0.004).map(([k, v]) => [k, yuvarla(v)]).sort(([a], [b]) => a.localeCompare(b)));
// "+1.234,5 ₺ · -10 $" → { TRY: 1234.5, USD: -10 }
const bakiyeAyristir = (t) => { const o = {}; const s = String(t || "").replace(/\s+/g, " ");
  for (const m of s.matchAll(/([+\-−–]?[\d.]+(?:,\d+)?)\s*(₺|\$|€|TRY|USD|EUR)/g)) { const pb = SEMBOL[m[2]] || m[2]; o[pb] = (o[pb] || 0) + sayi(m[1]); }
  return temiz(o); };

// ---- BEKLENEN modeli ----
const DEFTERLER = ["Tümü", "Genel", "Resmi"];
const B = {}; for (const [, [id]] of Object.entries(CARILER)) B[id] = { Tümü: {}, Genel: {}, Resmi: {} };
const BK = { K1: 0, KUSD: 0, B1: 0 };
const BS = { "Siyah/40": 0, "Siyah/41": 0, "Taba/40": 0, "Taba/41": 0 };
// Borç +, Alacak −. defter: Genel | Resmi | Muhasebe (ikisine de). resmi: { pb, tutar } (Muhasebe'de Resmi'nin ayrı birimi)
function etki(cari, yon, tutar, pb, defter = "Genel", resmi = null) {
  const x = yon === "Borç" ? tutar : -tutar; const ek = (d, p, v) => { B[cari][d][p] = yuvarla((B[cari][d][p] || 0) + v); };
  ek("Tümü", pb, x);
  if (defter === "Genel" || defter === "Muhasebe") ek("Genel", pb, x);
  if (defter === "Resmi" || defter === "Muhasebe") { if (resmi) ek("Resmi", resmi.pb, yon === "Borç" ? resmi.tutar : -resmi.tutar); else ek("Resmi", pb, x); }
}
const beklenenCari = (id) => Object.fromEntries(DEFTERLER.map((d) => [d, temiz(B[id][d])]));

(async () => {
  psql("postgres", `drop database if exists ${DB}`); psql("postgres", `create database ${DB} template ${TABAN}`);
  psql(DB, FIKSTUR);
  // ---- Ağ müdahalesi: fis_kes / fis_iptal isteklerini kaydet; mod verilirse bir kez boz / iki kez gönder / yanıtı kaybet ----
  const ag = { mod: null, iz: [], yakalanan: [] };
  const mudahale = async (s, k) => {
    await s.route(/\/rest\/v1\/rpc\/(fis_kes|fis_iptal)/, async (r) => {
      const q = r.request(); const yol = q.url().replace(/^.*\/rpc\//, "").replace(/\?.*$/, "");
      let govde = q.postData() || "{}";
      const p0 = (() => { try { return JSON.parse(govde).p || {}; } catch (e) { return {}; } })();
      if (yol === "fis_kes" && p0.istek) ag.yakalanan.push({ url: q.url(), basliklar: q.headers(), govde });
      const m = ag.mod; if (!m || yol !== "fis_kes" || !p0.istek) return r.fallback();
      ag.mod = null;
      if (typeof m === "function") govde = JSON.stringify({ p: m(JSON.parse(govde).p) });
      const sahte = { url: () => q.url(), method: () => q.method(), headers: () => q.headers(), postData: () => govde };
      const bir = await k.__yanitla(sahte);
      ag.iz.push({ m: typeof m === "function" ? "boz" : m, n: 1, durum: bir.status, govde: kisa(bir.body, 220) });
      if (m === "kayip") return r.abort("connectionreset");
      if (m === "cift") { const iki = await k.__yanitla(sahte); ag.iz.push({ m, n: 2, durum: iki.status, govde: kisa(iki.body, 220) }); return r.fulfill(iki); }
      return r.fulfill(bir);
    });
  };
  const e = await ekranAc(DB, { mudahale });
  const { sayfa: s, k } = e;
  await s.setViewportSize({ width: 1400, height: 1000 });
  yaz(`cari-kapanis · <db> (şablon ${TABAN}) · fiş kuralları ${e.ayar.fis_aktif ? "AÇIK" : "KAPALI"} · istemci ${await s.evaluate(() => document.title)}`);

  // ================= KAYIT TARAFI =================
  const kayitCari = async (id) => {
    const r = await k.sorgu(`select h.yon, h.tutar::float as tutar, coalesce(h.para_birimi, 'TRY') as pb, coalesce(nullif(h.defter, ''), 'Genel') as defter,
        h.ek ->> 'resmiPB' as rpb, (h.ek ->> 'resmiTutar')::float as rt
      from public.car_hareket h left join public.stk_fis f on f.id = coalesce(h.fis_id, h.fis_no)
      where h.cari_id = $1 and not h.iptal and not coalesce(f.iptal, false)`, [id]);
    const o = { Tümü: {}, Genel: {}, Resmi: {} };
    for (const h of r) { const x = h.yon === "Borç" ? h.tutar : -h.tutar; const ek = (d, p, v) => { o[d][p] = (o[d][p] || 0) + v; };
      ek("Tümü", h.pb, x);
      if (h.defter === "Genel" || h.defter === "Muhasebe") ek("Genel", h.pb, x);
      if (h.defter === "Resmi" || h.defter === "Muhasebe") { if (h.rpb && h.rt != null) ek("Resmi", h.rpb, h.yon === "Borç" ? h.rt : -h.rt); else ek("Resmi", h.pb, x); } }
    return Object.fromEntries(DEFTERLER.map((d) => [d, temiz(o[d])]));
  };
  const kayitKasa = async () => Object.fromEntries((await k.sorgu(`select a.id, coalesce(sum(case when h.veri->>'yon' = 'Giriş' then (h.veri->>'tutar')::numeric else -(h.veri->>'tutar')::numeric end)
      filter (where h.id is not null and not h.iptal and not coalesce(f.iptal, false)), 0)::float as b
    from public.kas_hesap a left join public.kas_hareket h on h.hesap_id = a.id left join public.stk_fis f on f.id = h.fis_id group by a.id order by a.id`)).map((x) => [x.id, yuvarla(x.b)])
    .sort(([a], [b]) => Object.keys(HESAPLAR).indexOf(a) - Object.keys(HESAPLAR).indexOf(b)));
  const kayitStok = async () => Object.fromEntries((await k.sorgu(`select v.id, coalesce(sum(h.miktar) filter (where h.id is not null and not h.iptal and not coalesce(f.iptal, false)), 0)::float as m
    from public.stk_varyant v left join public.stk_hareket h on h.varyant_id = v.id left join public.stk_fis f on f.id = h.fis_id where v.urun_id = 'ekr-bot' group by v.id`))
    .map((x) => [x.id.replace(/^vry-ekr-/, "").replace("-", "/"), x.m]).sort(([a], [b]) => a.localeCompare(b)));
  const sayac = async () => (await k.sorgu(`select (select count(*) from public.stk_fis)::int as fis, (select count(*) from public.car_hareket)::int as car,
    (select count(*) from public.stk_hareket)::int as stk, (select count(*) from public.kas_hareket)::int as kas,
    (select count(*) from public.stk_fis where iptal)::int as fis_iptal, (select count(*) from public.car_hareket where iptal)::int as car_iptal`))[0];
  const fisSatirlari = async (no) => k.sorgu(`select h.cari_id, h.yon, h.tutar::float as tutar, h.para_birimi as pb, h.defter, h.fis_no, h.iptal,
      (h.ek->>'kdvOrani')::float as kdv_orani, (h.ek->>'matrah')::float as matrah, (h.ek->>'kdvTutari')::float as kdv, h.ek->>'resmiPB' as resmi_pb, (h.ek->>'resmiTutar')::float as resmi_tutar,
      h.ek->>'hesapPB' as hesap_pb, (h.ek->>'hesapTutar')::float as hesap_tutar, (h.ek->>'kur')::float as kur, h.ek->>'islemTipi' as islem
    from public.car_hareket h where h.fis_no = $1 or h.fis_id = $1 order by h.yon, h.tutar`, [no]);
  const fisBasligi = async (no) => (await k.sorgu(`select id, tur, onek, aile, cari_id, para_birimi, kur::float, tutar::float, kdv::float, defter, kasa_hesap_id, bagli_fis, iptal from public.stk_fis where id = $1`, [no]))[0] || null;
  const kasaSatirlari = async (no) => k.sorgu(`select hesap_id, veri->>'yon' as yon, (veri->>'tutar')::float as tutar, veri->>'cariPB' as cari_pb, (veri->>'cariTutar')::float as cari_tutar,
      (veri->>'kur')::float as kur, veri->>'defter' as defter, iptal from public.kas_hareket where fis_id = $1 order by hesap_id`, [no]);
  const stokSatirlari = async (no) => k.sorgu(`select replace(replace(varyant_id, 'vry-ekr-', ''), '-', '/') as v, miktar::float, iptal from public.stk_hareket where fis_id = $1 order by 1`, [no]);
  const sonFis = async (onceki) => (await k.sorgu(`select id from public.stk_fis where id <> all($1::text[]) and bagli_fis is distinct from id order by olusturma, id`, [onceki])).map((x) => x.id);
  const tumFisler = async () => (await k.sorgu("select id from public.stk_fis")).map((x) => x.id);

  // ================= EKRAN TARAFI =================
  const cariListe = async () => { await O.modulAc(s, "Cari"); await s.waitForTimeout(700); };
  const kartAc = async (id, unvan) => {
    await cariListe();
    const kart = s.locator(`[data-cari-kart-id="${id}"]`).first();
    if (!(await kart.locator("[data-cari-serit-alt]").count())) { await kart.locator(`text=${unvan}`).first().click(); await s.waitForTimeout(600); }
    return kart;
  };
  const ekranCari = async (id, unvan) => {
    await cariListe();
    const kart = s.locator(`[data-cari-kart-id="${id}"]`).first();
    const hucre = async (a) => bakiyeAyristir(await kart.locator(`[data-cari-liste-hucre="${a}"]`).first().innerText());
    const al = await hucre("alacak"), bo = await hucre("borc");
    const liste = temiz({ ...al, ...bo });
    await kartAc(id, unvan);
    const serit = (await kart.locator("[data-cari-serit-alt]").first().innerText()).replace(/\s+/g, " ");
    const g = serit.match(/Genel:\s*(.*?)\s*Resmi:/), r = serit.match(/Resmi:\s*(.*?)(?:$|\s{2})/);
    const seritG = bakiyeAyristir(g ? g[1] : ""), seritR = bakiyeAyristir(r ? r[1].split(/(?<=[₺$€])\s+[A-ZÇĞİÖŞÜa-z]/)[0] : "");
    const ekstre = {};
    for (const d of DEFTERLER) {
      const dug = kart.locator("button", { hasText: new RegExp(`^\\s*${d}\\s*\\(`) });
      if (!(await dug.count())) { ekstre[d] = {}; continue; }
      await dug.first().click(); await s.waitForTimeout(350);
      const satirlar = await kart.locator("tfoot tr").evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll("td")].map((td) => td.innerText.trim())));
      const o = {}; for (const t of satirlar) { const net = bakiyeAyristir(t[4] || ""); for (const [p, v] of Object.entries(net)) o[p] = (o[p] || 0) + v; }
      ekstre[d] = temiz(o);
    }
    const tumu = kart.locator("button", { hasText: /^\s*Tümü\s*\(/ }); if (await tumu.count()) { await tumu.first().click(); await s.waitForTimeout(200); }
    await kart.locator(`text=${unvan}`).first().click(); await s.waitForTimeout(300);   // kartı kapat
    return { liste, seritG, seritR, ekstre };
  };
  const ekranKasa = async () => {
    await O.modulAc(s, "Kasa & Banka"); await s.waitForTimeout(700);
    const o = {};
    for (const [id, ad] of Object.entries(HESAPLAR)) {
      // Kasa / Banka ayrı alt sekmede (205: altSekme kasa | banka)
      await s.getByRole("button", { name: id === "B1" ? "Banka" : "Kasa", exact: true }).first().click(); await s.waitForTimeout(350);
      const t =(await s.locator(`[data-hesap-satir="${id}"]`).first().innerText().catch(() => "")).replace(/\s+/g, " ");
      const m = t.split(ad)[1] ? t.split(ad)[1].match(/(-?[\d.]+(?:,\d+)?)/) : null;
      o[id] = m ? sayi(m[1]) : `okunamadı: ${kisa(t, 80)}`;
    }
    return o;
  };
  const ekranStok = async () => {
    await O.modulAc(s, "Stok"); await s.waitForTimeout(700);
    if (!(await s.locator("[data-stok-giris-seridi]").count())) { await s.locator('button[title^="Bağımsız stok girişi"]').first().click(); await s.waitForTimeout(400); }
    await s.locator("[data-stok-giris-urun]").first().selectOption("ekr-bot"); await s.waitForTimeout(250);
    const o = {};
    for (const renk of ["Siyah", "Taba"]) {
      await s.locator("[data-stok-giris-renk]").first().selectOption(renk); await s.waitForTimeout(250);
      for (const b of ["40", "41"]) {
        const t = await s.locator(`[data-stok-giris-miktar="${b}"]`).first().evaluate((i) => i.closest("label").innerText);
        o[`${renk}/${b}`] = sayi((t.match(/mevcut:\s*(-?[\d.,]+)/) || [])[1]);
      }
    }
    await s.locator("[data-stok-giris-seridi] .btn-ghost").first().click(); await s.waitForTimeout(300);
    return o;
  };

  // Adım ölçümü: etkilenen cariler + kasa + stok, üç yönlü
  const olc = async (adim, cariAnahtarlari, { kasa = true, stok = true } = {}) => {
    yaz(`  — ölçüm: ${adim}`);
    for (const a of cariAnahtarlari) {
      const [id, unvan] = CARILER[a];
      const bek = beklenenCari(id), kay = await kayitCari(id), ekr = await ekranCari(id, unvan);
      k_(`${adim} · ${unvan} · KAYIT (Tümü/Genel/Resmi) = beklenen`, kay, bek);
      k_(`${adim} · ${unvan} · EKRAN liste ALACAK/BORÇ = kayıt Tümü`, ekr.liste, kay["Tümü"]);
      k_(`${adim} · ${unvan} · EKRAN kart şeridi Genel / Resmi = kayıt`, { Genel: ekr.seritG, Resmi: ekr.seritR }, { Genel: kay.Genel, Resmi: kay.Resmi });
      k_(`${adim} · ${unvan} · EKRAN ekstre TOPLAM (Tümü/Genel/Resmi) = kayıt`, ekr.ekstre, kay);
    }
    if (kasa) { const kk = await kayitKasa(), ke = await ekranKasa();
      k_(`${adim} · kasa/banka KAYIT = beklenen`, kk, BK); k_(`${adim} · kasa/banka EKRAN = kayıt`, ke, kk); }
    if (stok) { const sk = await kayitStok(), se = await ekranStok();
      k_(`${adim} · stok KAYIT = beklenen`, sk, BS); k_(`${adim} · stok EKRAN = kayıt`, se, sk); }
  };

  // ================= EKRAN İŞLEMLERİ =================
  // Cari kartı › Alış / Satış Fişi. kalemler: [{ renk, beden, miktar, fiyat, kdv }]; pb: fiş para birimi; defter; resmi: { pb, kur };
  // pesin: { hesap: "kasa:K1", tutar }
  const fisKes = async (cariA, tip, kalemler, { pb = null, defter = "Genel", resmi = null, pesin = null, kaydet = true } = {}) => {
    const [id, unvan] = CARILER[cariA];
    const kart = await kartAc(id, unvan);
    await kart.locator(`[data-cari-fis-ac="${tip}"]`).first().click(); await s.waitForTimeout(900);
    if (pb) { await s.locator("[data-fis-pb]:visible").first().selectOption(pb); await s.waitForTimeout(200); }
    for (const x of kalemler) {
      await s.locator("[data-urun-arama]:visible").first().fill("Ekran Bot"); await s.waitForTimeout(400);
      await s.locator("[data-renk-arama]:visible").first().fill(x.renk); await s.waitForTimeout(300);
      await s.locator(`[data-kalem-miktar="${x.beden}"]:visible`).first().fill(String(x.miktar));
      await s.locator("[data-kalem-fiyat]:visible").first().fill(String(x.fiyat));
      if (x.kdv != null) await s.locator("[data-kalem-kdv]:visible").first().selectOption(String(x.kdv));
      await s.locator("[data-kalemlere-ekle]:visible").first().click(); await s.waitForTimeout(400);
    }
    await s.locator("[data-fis-defter]:visible").first().selectOption(defter); await s.waitForTimeout(200);
    if (resmi) {
      await s.locator("[data-fis-resmi] [data-resmi-pb]:visible").first().selectOption(resmi.pb); await s.waitForTimeout(200);
      await s.locator("[data-fis-resmi] [data-resmi-kur]:visible").first().fill(String(resmi.kur)); await s.waitForTimeout(200);
    }
    if (pesin) {
      const sec = s.locator("select:visible", { has: s.locator(`option[value="${pesin.hesap}"]`) }).filter({ has: s.locator('option[value=""]') });
      await sec.first().selectOption(pesin.hesap); await s.waitForTimeout(250);
      if (pesin.tutar != null) { const inp = s.locator('input[title^="Fişin tamamı peşin değilse"]:visible').first(); await inp.fill(String(pesin.tutar)); await s.waitForTimeout(150); }
    }
    const dokum = await s.evaluate(() => { const m = document.querySelector("[data-fis-kdv-dokumu]"); return m ? m.innerText.replace(/\s+/g, " ") : null; });
    if (!kaydet) return { dokum };
    const once = await tumFisler();
    await s.locator("[data-fis-kaydet]:visible").first().click(); await s.waitForTimeout(500);
    const evet = s.locator("[data-fis-onay-evet]:visible"); if (await evet.count()) await evet.first().click();
    await s.waitForTimeout(2600);
    const toast = await toastlar(s);
    const yeni = (await tumFisler()).filter((x) => !once.includes(x));
    // form açık kaldıysa (ret) kapat
    const vaz = s.locator("[data-fis-vazgec]:visible"); if (await vaz.count()) { await vaz.first().click(); await s.waitForTimeout(400); }
    return { dokum, toast, yeni };
  };
  // Cari kartı › Ürünsüz kayıt (Alış) / Tahsilat / Ödeme
  const kartHareket = async (cariA, tip, { tutar, pb = null, defter = "Genel", aciklama = "", hesap = null, karsiKur = null } = {}) => {
    const [id, unvan] = CARILER[cariA];
    const kart = await kartAc(id, unvan);
    if (tip === "Ürünsüz") await kart.locator("button", { hasText: "Ürünsüz kayıt" }).first().click();
    else await kart.locator("button", { hasText: new RegExp(`^\\s*${tip}\\s*$`) }).first().click();
    await s.waitForTimeout(400);
    const form = kart.locator("[data-cari-hareket-formu]").first();
    if (hesap) { await form.locator("[data-cari-hareket-hesap]").selectOption(hesap); await s.waitForTimeout(250); }
    await form.locator("[data-cari-hareket-tutar]").fill(String(tutar));
    if (pb && !hesap) await form.locator("[data-cari-hareket-pb]").selectOption(pb);
    await form.locator("select", { has: s.locator('option[value="Muhasebe"]') }).first().selectOption(defter); await s.waitForTimeout(200);
    if (karsiKur != null) { const kk = form.locator("[data-karsi-kur]"); if (await kk.count()) await kk.first().fill(String(karsiKur)); await s.waitForTimeout(200); }
    if (aciklama) await form.locator("[data-cari-hareket-aciklama]").fill(aciklama);
    const once = await tumFisler();
    await form.locator("button.btn-save").first().click(); await s.waitForTimeout(2600);
    const toast = await toastlar(s);
    const yeni = (await tumFisler()).filter((x) => !once.includes(x));
    return { toast, yeni };
  };
  const odemeAc = async (tip) => {
    await O.modulAc(s, "Kasa & Banka"); await s.waitForTimeout(500);
    await s.locator('[data-odeme-alani-sekme="odemetahsilat"]:visible').first().click(); await s.waitForTimeout(700);
    await s.locator(`[data-odeme-tip="${tip}"]:visible`).first().click(); await s.waitForTimeout(150);
  };
  const virman = async (tip, ilkA, karsiA, tutar) => {
    await odemeAc(tip);
    await s.locator('[data-odeme-sekli="Virman"]:visible').first().click(); await s.waitForTimeout(200);
    await O.cariSec(s, CARILER[ilkA][1], "", "data-odeme-cari");
    await O.cariSec(s, CARILER[karsiA][1], `[data-cari-virman="${tip}"]`, "data-cari-virman-karsi");
    await s.locator("[data-cari-virman-tutar]:visible").fill(String(tutar));
    const once = await tumFisler();
    await s.locator("[data-cari-virman-kaydet]:visible").click(); await s.waitForTimeout(2600);
    return { toast: await toastlar(s), yeni: (await tumFisler()).filter((x) => !once.includes(x)) };
  };
  const fisOzet = async (no) => ({ baslik: await fisBasligi(no), cari: await fisSatirlari(no), kasa: await kasaSatirlari(no), stok: await stokSatirlari(no) });
  const yazFis = async (etiket, nolar) => { for (const no of nolar) { const f = await fisOzet(no);
    yaz(`    ${etiket} ${no}: ${JSON.stringify(f.baslik)}`); f.cari.forEach((x) => yaz(`      car ${JSON.stringify(x)}`)); f.kasa.forEach((x) => yaz(`      kas ${JSON.stringify(x)}`));
    f.stok.forEach((x) => yaz(`      stk ${JSON.stringify(x)}`)); } };

  const SECIM = (process.env.CARI_SECIM || "").split(",").filter(Boolean);
  const calis = (ad) => !SECIM.length || SECIM.includes(ad);

  yaz("\n══ A0 · başlangıç ══");
  await olc("A0", Object.keys(CARILER));

  // ---------- A1 / A2 · AÇILIŞ ----------
  // Uygulamada ayrı "cari açılış bakiyesi" işlemi yok (265: kartta Alış/Satış Fişi, Ödeme, Tahsilat, "Ürünsüz kayıt" = stoksuz Alış).
  // Açılış borcu ürünsüz alışla girilir (stok etkisi yok, kasa yok).
  yaz("\n══ A1 · açılış: Tedarikçi TL ürünsüz alış 5.000 ₺ Genel ══");
  const a1 = await kartHareket("tTRY", "Ürünsüz", { tutar: 5000, aciklama: "Açılış bakiyesi" });
  yaz(`    ekran: ${kisa(a1.toast)}`); await yazFis("fiş", a1.yeni);
  etki("kp-t-try", "Alacak", 5000, "TRY", "Genel");
  k_("A1 · tek fiş, tek cari satırı, stok/kasa satırı yok", a1.yeni.length === 1 ? [(await fisSatirlari(a1.yeni[0])).length, (await stokSatirlari(a1.yeni[0])).length, (await kasaSatirlari(a1.yeni[0])).length] : a1.yeni, [1, 0, 0]);
  await olc("A1", ["tTRY"], { stok: false });

  yaz("\n══ A2 · açılış: Tedarikçi EUR ürünsüz alış 300 € RESMİ defter ══");
  const a2 = await kartHareket("tEUR", "Ürünsüz", { tutar: 300, pb: "EUR", defter: "Resmi", aciklama: "Açılış bakiyesi (resmi)" });
  yaz(`    ekran: ${kisa(a2.toast)}`); await yazFis("fiş", a2.yeni);
  etki("kp-t-eur", "Alacak", 300, "EUR", "Resmi");
  await olc("A2 (Resmi kayıt Genel'e karışmamalı)", ["tEUR"], { stok: false, kasa: false });

  // ---------- A3 · ALIŞ VADELİ KDV ----------
  yaz("\n══ A3 · alış vadeli: Tedarikçi EUR, Ekran Bot Siyah 40 × 10 @ 20 €, KDV %20, Genel ══");
  const a3 = await fisKes("tEUR", "Alış", [{ renk: "Siyah", beden: "40", miktar: 10, fiyat: 20, kdv: 20 }]);
  yaz(`    döküm: ${a3.dokum} · ekran: ${kisa(a3.toast)}`); await yazFis("fiş", a3.yeni);
  const a3c = a3.yeni[0] ? await fisSatirlari(a3.yeni[0]) : [];
  k_("A3 · cari satırı: Alacak 240 EUR = matrah 200 + KDV 40, oran %20 kayıtta", a3c.map((x) => [x.yon, x.tutar, x.pb, x.matrah, x.kdv_orani, x.kdv]), [["Alacak", 240, "EUR", 200, 20, 40]]);
  etki("kp-t-eur", "Alacak", 240, "EUR", "Genel"); BS["Siyah/40"] += 10;
  await olc("A3", ["tEUR"], { kasa: false });

  // ---------- A4 · SATIŞ VADELİ KDV ----------
  yaz("\n══ A4 · satış vadeli: Müşteri TL, Siyah 40 × 2 @ 100 ₺, KDV %20, Genel ══");
  const a4 = await fisKes("mTRY", "Satış", [{ renk: "Siyah", beden: "40", miktar: 2, fiyat: 100, kdv: 20 }]);
  yaz(`    döküm: ${a4.dokum} · ekran: ${kisa(a4.toast)}`); await yazFis("fiş", a4.yeni);
  const a4c = a4.yeni[0] ? await fisSatirlari(a4.yeni[0]) : [];
  k_("A4 · cari satırı: Borç 240 TRY = matrah 200 + KDV 40, oran %20", a4c.map((x) => [x.yon, x.tutar, x.pb, x.matrah, x.kdv_orani, x.kdv]), [["Borç", 240, "TRY", 200, 20, 40]]);
  etki("kp-m-try", "Borç", 240, "TRY"); BS["Siyah/40"] -= 2;
  await olc("A4", ["mTRY"], { kasa: false });

  // ---------- A5 · SATIŞ KISMİ PEŞİN (USD fiş, USD kasa) ----------
  yaz("\n══ A5 · satış kısmi peşin: Müşteri USD, Siyah 40 × 3 @ 50 $, KDV %0, peşin Döviz Kasa 100 $ ══");
  const a5 = await fisKes("mUSD", "Satış", [{ renk: "Siyah", beden: "40", miktar: 3, fiyat: 50, kdv: 0 }], { pesin: { hesap: "kasa:KUSD", tutar: 100 } });
  yaz(`    ekran: ${kisa(a5.toast)}`); await yazFis("fiş", a5.yeni);
  etki("kp-m-usd", "Borç", 150, "USD"); etki("kp-m-usd", "Alacak", 100, "USD"); BK.KUSD += 100; BS["Siyah/40"] -= 3;
  { const thNo = a5.yeni.find((x) => /^TH-/.test(x)); const anaNo = a5.yeni.find((x) => /^SF-/.test(x));
    k_("A5 · satış fişi + BAĞLI tahsilat makbuzu (TH), ikisi birbirine bağlı; makbuz kasası KUSD", anaNo && thNo ? [(await fisBasligi(anaNo)).bagli_fis === thNo, (await fisBasligi(thNo)).bagli_fis === anaNo, (await fisBasligi(thNo)).kasa_hesap_id] : a5.yeni, [true, true, "KUSD"]);
    const thc = thNo ? (await fisSatirlari(thNo))[0] : null;
    yaz(`    GÖZLEM A5 · peşin tahsilat makbuzunun cari satırında yon = "${thc ? thc.yon : "-"}" (ödeme makbuzunda "Borç", kart tahsilatında "Alacak"; bakiye "Borç dışı her şey −" kuralıyla doğru — 078-fisyaz.jsx:304)`); }
  await olc("A5", ["mUSD"]);

  // ---------- A6 · SATIŞ PEŞİN, FARKLI BİRİM (USD fiş → TRY kasa, kur 40) ----------
  yaz("\n══ A6 · satış peşin farklı birim: Müşteri USD, Siyah 40 × 1 @ 40 $, KDV %0, peşin Merkez Kasa (TRY) tam ══");
  const a6 = await fisKes("mUSD", "Satış", [{ renk: "Siyah", beden: "40", miktar: 1, fiyat: 40, kdv: 0 }], { pesin: { hesap: "kasa:K1" } });
  yaz(`    ekran: ${kisa(a6.toast)}`); await yazFis("fiş", a6.yeni);
  etki("kp-m-usd", "Borç", 40, "USD"); etki("kp-m-usd", "Alacak", 40, "USD"); BK.K1 += 1600; BS["Siyah/40"] -= 1;
  {
    const thNo = a6.yeni.find((x) => /^TH-/.test(x)); const thc = thNo ? (await fisSatirlari(thNo))[0] : null; const thk = thNo ? (await kasaSatirlari(thNo))[0] : null;
    k_("A6 · makbuz: cariye 40 USD, kasaya 1.600 TRY (kur 40 iki tutardan izlenebilir: car.ek.hesapTutar / tutar)", thc && thk ? [thc.tutar, thc.pb, thc.hesap_pb, thc.hesap_tutar, thk.tutar, yuvarla(thc.hesap_tutar / thc.tutar)] : null, [40, "USD", "TRY", 1600, 1600, 40]);
    yaz(`    GÖZLEM A6 · işlem kuru AÇIKÇA yazılmıyor: stk_fis.kur ${thNo ? (await fisBasligi(thNo)).kur : "-"} · car.ek.kur ${thc ? thc.kur : "-"} · kas.veri.kur ${thk ? thk.kur : "-"} · kas.veri.cariPB ${thk ? thk.cari_pb : "-"} (cari kartı tahsilatında — A8 — kas.veri.kur / cariPB / cariTutar yazılıyor)`);
  }
  await olc("A6", ["mUSD"]);

  // ---------- A7 · KISMİ TAHSİLAT ----------
  yaz("\n══ A7 · kısmi tahsilat: Müşteri TL, Nakit, Merkez Kasa 100 ₺ (cari kartı › Tahsilat) ══");
  const a7 = await kartHareket("mTRY", "Tahsilat", { tutar: 100, hesap: "kasa:K1" });
  yaz(`    ekran: ${kisa(a7.toast)}`); await yazFis("fiş", a7.yeni);
  etki("kp-m-try", "Alacak", 100, "TRY"); BK.K1 += 100;
  await olc("A7", ["mTRY"], { stok: false });

  // ---------- A8 · KISMİ TAHSİLAT FARKLI BİRİM ----------
  yaz("\n══ A8 · kısmi tahsilat farklı birim: Müşteri USD, Merkez Kasa'ya 400 ₺, cariye USD kur 40 → 10 $ ══");
  const a8 = await kartHareket("mUSD", "Tahsilat", { tutar: 400, hesap: "kasa:K1", karsiKur: 40 });
  yaz(`    ekran: ${kisa(a8.toast)}`); await yazFis("fiş", a8.yeni);
  etki("kp-m-usd", "Alacak", 10, "USD"); BK.K1 += 400;
  { const no = a8.yeni[0]; const c = no ? (await fisSatirlari(no))[0] : null; const kk = no ? (await kasaSatirlari(no))[0] : null;
    k_("A8 · işlem kuru kayıtta: cari 10 USD, kasa 400 TRY, kas.veri.kur 40, cariPB USD", c && kk ? [c.tutar, c.pb, kk.tutar, kk.kur, kk.cari_pb, kk.cari_tutar] : null, [10, "USD", 400, 40, "USD", 10]); }
  await olc("A8", ["mUSD"], { stok: false });

  // ---------- A9 · KISMİ ÖDEME FARKLI BİRİM (banka) ----------
  yaz("\n══ A9 · kısmi ödeme farklı birim: Tedarikçi EUR, Ziraat'ten 900 ₺, cariye EUR kur 45 → 20 € ══");
  const a9 = await kartHareket("tEUR", "Ödeme", { tutar: 900, hesap: "banka:B1", karsiKur: 45 });
  yaz(`    ekran: ${kisa(a9.toast)}`); await yazFis("fiş", a9.yeni);
  etki("kp-t-eur", "Borç", 20, "EUR"); BK.B1 -= 900;
  { const no = a9.yeni[0]; const c = no ? (await fisSatirlari(no))[0] : null; const kk = no ? (await kasaSatirlari(no))[0] : null;
    k_("A9 · işlem kuru kayıtta: cari Borç 20 EUR, banka Çıkış 900 TRY, kur 45", c && kk ? [c.yon, c.tutar, c.pb, kk.yon, kk.tutar, kk.kur, kk.cari_pb] : null, ["Borç", 20, "EUR", "Çıkış", 900, 45, "EUR"]); }
  await olc("A9", ["tEUR"], { stok: false });

  // ---------- A10 · ALIŞ PEŞİN, MUHASEBE DEFTERİ ----------
  yaz("\n══ A10 · alış peşin tam, MUHASEBE defteri: Tedarikçi TL, Taba 41 × 5 @ 100 ₺, KDV %0, peşin Merkez Kasa ══");
  const a10 = await fisKes("tTRY", "Alış", [{ renk: "Taba", beden: "41", miktar: 5, fiyat: 100, kdv: 0 }], { defter: "Muhasebe", pesin: { hesap: "kasa:K1" } });
  yaz(`    ekran: ${kisa(a10.toast)}`); await yazFis("fiş", a10.yeni);
  etki("kp-t-try", "Alacak", 500, "TRY", "Muhasebe"); etki("kp-t-try", "Borç", 500, "TRY", "Muhasebe"); BK.K1 -= 500; BS["Taba/41"] += 5;
  await olc("A10", ["tTRY"]);

  // ---------- A11 · SATIŞ MUHASEBE DEFTERİ, RESMİ FARKLI BİRİM ----------
  yaz("\n══ A11 · satış vadeli, MUHASEBE defteri, Resmi TRY kur 40: Müşteri USD, Taba 41 × 1 @ 30 $, KDV %0 ══");
  const a11 = await fisKes("mUSD", "Satış", [{ renk: "Taba", beden: "41", miktar: 1, fiyat: 30, kdv: 0 }], { defter: "Muhasebe", resmi: { pb: "TRY", kur: 40 } });
  yaz(`    ekran: ${kisa(a11.toast)}`); await yazFis("fiş", a11.yeni);
  etki("kp-m-usd", "Borç", 30, "USD", "Muhasebe", { pb: "TRY", tutar: 1200 }); BS["Taba/41"] -= 1;
  { const c = a11.yeni[0] ? await fisSatirlari(a11.yeni[0]) : [];
    k_("A11 · TEK cari satırı: 30 USD Muhasebe, resmiPB TRY / resmiTutar 1.200 kayıtta", c.map((x) => [x.yon, x.tutar, x.pb, x.defter, x.resmi_pb, x.resmi_tutar]), [["Borç", 30, "USD", "Muhasebe", "TRY", 1200]]); }
  await olc("A11 (Genel USD, Resmi TRY ayrı)", ["mUSD"], { kasa: false });

  // ---------- A12 · SATIŞ İADESİ ----------
  // Ayrı iade türü yok (265:62-66): müşteriden iade = müşteriye ALIŞ fişi (mal girer, cari Alacak).
  yaz("\n══ A12 · satış iadesi: Müşteri TL'den Alış fişi, Siyah 40 × 1 @ 100 ₺, KDV %20 ══");
  const a12 = await fisKes("mTRY", "Alış", [{ renk: "Siyah", beden: "40", miktar: 1, fiyat: 100, kdv: 20 }]);
  yaz(`    ekran: ${kisa(a12.toast)}`); await yazFis("fiş", a12.yeni);
  etki("kp-m-try", "Alacak", 120, "TRY"); BS["Siyah/40"] += 1;
  await olc("A12", ["mTRY"], { kasa: false });

  // ---------- A13 · ALIŞ İADESİ ----------
  yaz("\n══ A13 · alış iadesi: Tedarikçi EUR'ya Satış fişi, Siyah 40 × 2 @ 20 €, KDV %20 ══");
  const a13 = await fisKes("tEUR", "Satış", [{ renk: "Siyah", beden: "40", miktar: 2, fiyat: 20, kdv: 20 }]);
  yaz(`    ekran: ${kisa(a13.toast)}`); await yazFis("fiş", a13.yeni);
  etki("kp-t-eur", "Borç", 48, "EUR"); BS["Siyah/40"] -= 2;
  await olc("A13", ["tEUR"], { kasa: false });

  // ---------- A14 · İPTAL ----------
  yaz("\n══ A14 · iptal: Müşteri TL'ye peşinli satış (Taba 41 × 1 @ 200 ₺, KDV %0, peşin Merkez Kasa tam) → bildirimdeki Geri al ══");
  const a14 = await fisKes("mTRY", "Satış", [{ renk: "Taba", beden: "41", miktar: 1, fiyat: 200, kdv: 0 }], { pesin: { hesap: "kasa:K1" } });
  yaz(`    ekran: ${kisa(a14.toast)}`);
  const a14no = a14.yeni.find((x) => !/^TH-/.test(x)) || a14.yeni[0];
  const a14bagli = (await fisBasligi(a14no) || {}).bagli_fis;
  const geri = s.locator("[data-toast-geri-al]:visible");
  const geriVar = await geri.count();
  if (geriVar) { await geri.first().click(); await s.waitForTimeout(500); const on = s.locator("[data-sil-onayla]:visible"); if (await on.count()) await on.first().click(); await s.waitForTimeout(2600); }
  yaz(`    Geri al düğmesi ${geriVar ? "bulundu" : "YOK"} · ekran: ${kisa(await toastlar(s))}`);
  await yazFis("fiş", [a14no, a14bagli].filter(Boolean));
  const a14o = await fisOzet(a14no), a14b = a14bagli ? await fisOzet(a14bagli) : null;
  k_("A14 · fiş + bağlı makbuz iptal; bütün cari / kasa / stok satırları iptal",
    { fis: [a14o.baslik && a14o.baslik.iptal, a14b && a14b.baslik.iptal], car: [...a14o.cari, ...(a14b ? a14b.cari : [])].map((x) => x.iptal), kas: [...a14o.kasa, ...(a14b ? a14b.kasa : [])].map((x) => x.iptal), stk: a14o.stok.map((x) => x.iptal) },
    { fis: [true, true], car: [true, true], kas: [true], stk: [true] });
  // Etki yok (iptal edildi) — beklenen değişmez
  await olc("A14 (iptal sonrası bakiye eski hâlde)", ["mTRY"]);
  // Zaten iptal fişin yeniden iptali (yanıt kaybı tekrarı / bayat cihaz): değişiklik yok
  const s14 = await sayac();
  const tekrarIptal = await k.__yanitla({ url: () => ag.yakalanan[0].url.replace(/fis_kes/, "fis_iptal"), method: () => "POST",
    headers: () => ({ ...ag.yakalanan[0].basliklar, authorization: "Bearer yerel-test:ali@atolye.local" }), postData: () => JSON.stringify({ p: { no: a14no, sebep: "cari kapanış: ikinci iptal" } }) });
  yaz(`    ikinci fis_iptal: ${tekrarIptal.status} ${kisa(tekrarIptal.body, 160)}`);
  k_("A14 · zaten iptal fişin yeniden iptali: zatenIptal, satır sayıları aynı", [/"zatenIptal"\s*:\s*true/.test(String(tekrarIptal.body)), await sayac()], [true, s14]);

  // ---------- A15 · CARİ VİRMANI ----------
  yaz("\n══ A15 · cari virmanı: Tahsilat + Virman, Müşteri TL → karşı Tedarikçi TL, 50 ₺ ══");
  const a15 = await virman("Tahsilat", "mTRY", "tTRY", 50);
  yaz(`    ekran: ${kisa(a15.toast)}`); await yazFis("fiş", a15.yeni);
  etki("kp-m-try", "Alacak", 50, "TRY"); etki("kp-t-try", "Borç", 50, "TRY");
  k_("A15 · tek CVR fişi, iki cari satırı, kasa satırı yok", a15.yeni.length === 1 ? [(await fisBasligi(a15.yeni[0])).onek, (await fisSatirlari(a15.yeni[0])).length, (await kasaSatirlari(a15.yeni[0])).length] : a15.yeni, ["CVR", 2, 0]);
  await olc("A15", ["mTRY", "tTRY"], { stok: false });
  yaz("\n══ A15b · cari virmanı farklı birim: Müşteri USD → Tedarikçi TL (ekranda ret beklenir) ══");
  const s15 = await sayac();
  const a15b = await virman("Tahsilat", "mUSD", "tTRY", 5);
  yaz(`    ekran: ${kisa(a15b.toast)}`);
  k_("A15b · farklı birimli virman: fiş yok, satır sayıları aynı", [a15b.yeni.length, await sayac()], [0, s15]);

  // ---------- R · RET DURUMLARI ----------
  // Ret ölçüsü: istek öncesi / sonrası car_hareket, stk_hareket, kas_hareket, stk_fis sayıları + bakiyeler aynı.
  const tumKayit = async () => ({ sayac: await sayac(), kasa: await kayitKasa(), stok: await kayitStok(),
    cari: Object.fromEntries(await Promise.all(Object.values(CARILER).map(async ([id]) => [id, (await kayitCari(id)).Tümü]))) });
  yaz("\n══ R1 · tek işlem: peşinli satışın BAĞLI makbuz cari satırı yolda NaN (car_yaz KR010) → hiçbir satır kalmamalı ══");
  let r0 = await tumKayit();
  ag.mod = (p) => { if (p.bagli && p.bagli.cari && p.bagli.cari.satirlar && p.bagli.cari.satirlar[0]) p.bagli.cari.satirlar[0].tutar = "NaN"; return p; };
  const r1 = await fisKes("mTRY", "Satış", [{ renk: "Siyah", beden: "40", miktar: 1, fiyat: 70, kdv: 0 }], { pesin: { hesap: "kasa:K1" } });
  yaz(`    sunucu: ${JSON.stringify(ag.iz.filter((x) => x.m === "boz"))} · ekran: ${kisa(r1.toast)}`);
  k_("R1 · sunucu reddetti (KR010)", ag.iz.filter((x) => x.m === "boz").map((x) => [x.durum >= 400, /KR010/.test(x.govde)]), [[true, true]]);
  k_("R1 · fiş / cari / stok / kasa satırı ve bakiyeler değişmedi", await tumKayit(), r0);
  k_("R1 · ekranda kaydedilemedi", /kaydedilemedi/.test(r1.toast), true);
  await olc("R1 (ekranda da etki yok)", ["mTRY"]);

  // Yakalanan gerçek peşinli satış isteği (A14'ün isteği: ana + bağlı + kasa + stok) — yeni istek / satır kimlikleriyle yeniden gönderilir
  const pesinliIstek = ag.yakalanan.map((x) => ({ ...x, p: JSON.parse(x.govde).p })).filter((x) => x.p.bagli && x.p.kasa === undefined || (x.p.bagli && x.p.bagli.kasa)).pop();
  let sira = 0;
  const yenidenGonder = async (eposta, degistir = (p) => p) => {
    sira += 1;
    const p = JSON.parse(JSON.stringify(pesinliIstek.p));
    p.istek = `kapanis-${Date.now()}-${sira}`;
    const yeniKimlik = (o) => { for (const t of ["cari", "stok"]) for (const x of ((o[t] || {}).satirlar || [])) x.id = `kp${sira}-${x.id}`;
      for (const x of ((o.kasa || {}).hareketler || [])) { x.id = `kp${sira}-${x.id}`; if (x.veri) x.veri.id = x.id; } };
    yeniKimlik(p); if (p.bagli) yeniKimlik(p.bagli);
    const p2 = degistir(p);
    const y = await k.__yanitla({ url: () => pesinliIstek.url, method: () => "POST", headers: () => ({ ...pesinliIstek.basliklar, authorization: `Bearer yerel-test:${eposta}` }), postData: () => JSON.stringify({ p: p2 }) });
    let g = {}; try { g = JSON.parse(y.body); } catch (x) { g = { ham: kisa(y.body, 120) }; }
    return { durum: y.status, kod: g.code || null, mesaj: kisa(g.message, 160) || null, fisNo: g.fisNo || null };
  };
  if (!pesinliIstek) yaz("    ! peşinli satış isteği yakalanamadı — R2–R5 atlanır");
  else {
    yaz("\n══ R2 · yetkisiz: Veli (yalnız stok görüntüleme) aynı peşinli satış isteğini kendi jetonuyla ══");
    r0 = await tumKayit();
    const r2 = await yenidenGonder("veli@atolye.local");
    yaz(`    sunucu: ${JSON.stringify(r2)}`);
    k_("R2 · ret 42501", [r2.durum >= 400, r2.kod], [true, "42501"]);
    k_("R2 · hiçbir satır / bakiye değişmedi", await tumKayit(), r0);

    yaz("\n══ R3 · eksik alan: ana cari satırında cari_id boş (car_yaz 22023) ══");
    r0 = await tumKayit();
    const r3 = await yenidenGonder("ali@atolye.local", (p) => { p.cari.satirlar[0].cari_id = ""; return p; });
    yaz(`    sunucu: ${JSON.stringify(r3)}`);
    k_("R3 · ret 22023", [r3.durum >= 400, r3.kod], [true, "22023"]);
    k_("R3 · hiçbir satır / bakiye değişmedi (stok + kasa da)", await tumKayit(), r0);

    yaz("\n══ R4 · var olmayan fiş iptali (fis_iptal P0002) ve yetkisiz iptal (Veli, silme yetkisi yok) ══");
    r0 = await tumKayit();
    const iptalGonder = async (eposta, no) => { const y = await k.__yanitla({ url: () => pesinliIstek.url.replace(/fis_kes/, "fis_iptal"), method: () => "POST",
      headers: () => ({ ...pesinliIstek.basliklar, authorization: `Bearer yerel-test:${eposta}` }), postData: () => JSON.stringify({ p: { no, sebep: "cari kapanış ret sınaması" } }) });
      let g = {}; try { g = JSON.parse(y.body); } catch (x) { g = {}; } return { durum: y.status, kod: g.code || null, mesaj: kisa(g.message, 120) }; };
    const r4a = await iptalGonder("ali@atolye.local", "YOK-000");
    const r4b = await iptalGonder("veli@atolye.local", a10.yeni.find((x) => !/^ÖD-|^OD-/.test(x)) || a10.yeni[0]);
    yaz(`    yok: ${JSON.stringify(r4a)} · Veli: ${JSON.stringify(r4b)}`);
    k_("R4 · var olmayan fiş: P0002; Veli: 42501", [r4a.kod, r4b.kod], ["P0002", "42501"]);
    k_("R4 · hiçbir satır / bakiye değişmedi", await tumKayit(), r0);

    yaz("\n══ R5 · GÖZLEM — tutarsız yük: sunucu cari tutarını / para birimini fişle karşılaştırıyor mu? ══");
    // Beklenti yazılmaz (raporlanır): ana cari satırının tutarı fiş toplamından farklı (999), para birimi carininkinden farklı (EUR).
    // Kabul edilirse fiş Ali'nin jetonuyla iptal edilir (iz kalır), sonraki ölçümler bozulmasın.
    r0 = await tumKayit();
    const r5 = await yenidenGonder("ali@atolye.local", (p) => { p.cari.satirlar[0].tutar = 999; p.cari.satirlar[0].para_birimi = "EUR"; return p; });
    yaz(`    GÖZLEM: durum ${r5.durum} · kod ${r5.kod || "-"} · fiş ${r5.fisNo || "-"}${r5.mesaj ? ` · ${r5.mesaj}` : ""}`);
    if (r5.fisNo) { const f = await fisOzet(r5.fisNo); yaz(`    kabul edilen fiş: başlık tutar ${f.baslik.tutar} ${f.baslik.para_birimi} · cari ${JSON.stringify(f.cari.map((x) => [x.yon, x.tutar, x.pb]))} · cari kartı para birimi TRY`);
      const ip = await iptalGonder("ali@atolye.local", r5.fisNo); yaz(`    (gözlem fişi iptal edildi: ${ip.durum})`);
      k_("R5 · gözlem fişi iptalinden sonra bakiyeler eski hâlde", { kasa: await kayitKasa(), stok: await kayitStok(), cari: (await tumKayit()).cari }, { kasa: r0.kasa, stok: r0.stok, cari: r0.cari }); }
  }

  // ---------- T · TEKRAR / YANIT KAYBI ----------
  yaz("\n══ T1 · aynı peşinli satış isteği ağda İKİ KEZ (aynı istek kimliği) ══");
  let t0 = await sayac();
  ag.mod = "cift";
  const t1 = await fisKes("mTRY", "Satış", [{ renk: "Siyah", beden: "40", miktar: 1, fiyat: 60, kdv: 0 }], { pesin: { hesap: "kasa:K1", tutar: 25 } });
  yaz(`    sunucu: ${JSON.stringify(ag.iz.filter((x) => x.m === "cift"))} · ekran: ${kisa(t1.toast)}`); await yazFis("fiş", t1.yeni);
  etki("kp-m-try", "Borç", 60, "TRY"); etki("kp-m-try", "Alacak", 25, "TRY"); BK.K1 += 25; BS["Siyah/40"] -= 1;
  const t1s = await sayac();
  k_("T1 · tek fiş + tek bağlı makbuz (2 stk_fis), 2 car, 1 stk, 1 kas satırı", [t1s.fis - t0.fis, t1s.car - t0.car, t1s.stk - t0.stk, t1s.kas - t0.kas], [2, 2, 1, 1]);
  await olc("T1", ["mTRY"]);

  yaz("\n══ T2 · yanıt kaybı: peşinli satış sunucuda işlenir, yanıt bağlantı sıfırlamasıyla kaybolur (istemci aynı istekle yeniden dener) ══");
  t0 = await sayac();
  ag.mod = "kayip";
  const t2 = await fisKes("mUSD", "Satış", [{ renk: "Siyah", beden: "40", miktar: 1, fiyat: 10, kdv: 0 }], { pesin: { hesap: "kasa:KUSD", tutar: 4 } });
  yaz(`    sunucu: ${JSON.stringify(ag.iz.filter((x) => x.m === "kayip"))} · ekran: ${kisa(t2.toast)}`); await yazFis("fiş", t2.yeni);
  etki("kp-m-usd", "Borç", 10, "USD"); etki("kp-m-usd", "Alacak", 4, "USD"); BK.KUSD += 4; BS["Siyah/40"] -= 1;
  const t2s = await sayac();
  k_("T2 · tek fiş + tek bağlı makbuz, 2 car, 1 stk, 1 kas satırı", [t2s.fis - t0.fis, t2s.car - t0.car, t2s.stk - t0.stk, t2s.kas - t0.kas], [2, 2, 1, 1]);
  k_("T2 · ekranda kaydedildi", /fişi kaydedildi/.test(t2.toast), true);
  await olc("T2", ["mUSD"]);

  yaz("\n══ T3 · kısmi tahsilat (cari kartı) isteği ağda İKİ KEZ ══");
  t0 = await sayac();
  ag.mod = "cift";
  const t3 = await kartHareket("mTRY", "Tahsilat", { tutar: 30, hesap: "kasa:K1" });
  yaz(`    sunucu: ${JSON.stringify(ag.iz.filter((x) => x.m === "cift").slice(-2))} · ekran: ${kisa(t3.toast)}`);
  etki("kp-m-try", "Alacak", 30, "TRY"); BK.K1 += 30;
  const t3s = await sayac();
  k_("T3 · tek TH fişi, 1 car, 1 kas satırı", [t3s.fis - t0.fis, t3s.car - t0.car, t3s.kas - t0.kas], [1, 1, 1]);
  await olc("T3", ["mTRY"], { stok: false });

  // ---------- A6K · PEŞİN FARKLI BİRİM, KESİRLİ KUR (kayıttan yeniden hesap) ----------
  // A6'da kur 40 tam sayı: hesapTutar / tutar = 40 kendiliğinden çıkıyor. Kesirli kurda kasa tutarı 2 haneye yuvarlandığı için bölüm kuru
  // VERMEZ (33,33 $ × 41,3721 = 1.378,932… → 1.378,93; 1.378,93 / 33,33 = 41,37203). Sistem kuru da sonradan değişir — kurun kayıtta kendisi olmalı.
  yaz("\n══ A6K · satış peşin farklı birim, kesirli kur: sistem kuru USD 41,3721; Müşteri USD, Taba 41 × 1 @ 33,33 $, peşin Merkez Kasa (TRY) tam ══");
  psql(DB, `update public.kas_ayar set veri = jsonb_set(veri, '{kurlar,USD}', '41.3721') where id = 'tekil'`); await yenile(s);
  const a6k = await fisKes("mUSD", "Satış", [{ renk: "Taba", beden: "41", miktar: 1, fiyat: 33.33, kdv: 0 }], { pesin: { hesap: "kasa:K1" } });
  yaz(`    ekran: ${kisa(a6k.toast)}`); await yazFis("fiş", a6k.yeni);
  etki("kp-m-usd", "Borç", 33.33, "USD"); etki("kp-m-usd", "Alacak", 33.33, "USD"); BK.K1 = yuvarla(BK.K1 + 1378.93); BS["Taba/41"] -= 1;
  psql(DB, `update public.kas_ayar set veri = jsonb_set(veri, '{kurlar,USD}', '40') where id = 'tekil'`); await yenile(s);
  {
    const thNo = a6k.yeni.find((x) => /^TH-/.test(x)); const thc = thNo ? (await fisSatirlari(thNo))[0] : null; const thk = thNo ? (await kasaSatirlari(thNo))[0] : null;
    yaz(`    kayıt: car ${thc ? JSON.stringify([thc.tutar, thc.pb, thc.hesap_pb, thc.hesap_tutar, thc.kur]) : "-"} · kas ${thk ? JSON.stringify([thk.tutar, thk.cari_pb, thk.cari_tutar, thk.kur]) : "-"} · tutarlardan bölüm ${thc ? (thc.hesap_tutar / thc.tutar).toFixed(6) : "-"} · şimdiki sistem kuru 40`);
    k_("A6K · kasa 1.378,93 TRY, cari 33,33 USD", thc && thk ? [thc.tutar, thc.pb, thc.hesap_tutar, thk.tutar] : null, [33.33, "USD", 1378.93, 1378.93]);
    k_("A6K · kullanılan kur kayıtta: car.ek.kur 41,3721, kas.veri.kur 41,3721 / cariPB USD / cariTutar 33,33", thc && thk ? [thc.kur, thk.kur, thk.cari_pb, thk.cari_tutar] : null, [41.3721, 41.3721, "USD", 33.33]);
    k_("A6K · kayıttan yeniden hesap: cariTutar × kur, 2 haneye yuvarlanınca kasa tutarı", thk && thk.kur != null && thk.cari_tutar != null ? yuvarla(thk.cari_tutar * thk.kur) : null, thk ? thk.tutar : null);
  }
  await olc("A6K", ["mUSD"]);

  // ---------- Y · YENİLEME ----------
  yaz("\n══ Y · sayfa yenilendi (veriler sunucudan) — bütün cariler, kasa, stok ══");
  await yenile(s);
  await olc("Y", Object.keys(CARILER));

  // ---------- Fiş başlığı ile cari satırlarının tutarlılığı (kayıttan) ----------
  yaz("\n══ K · fiş başlığı (stk_fis.tutar / para_birimi / defter) ile o fişin cari satırları ══");
  const fk = await k.sorgu(`select f.id, f.onek, f.tutar::float as tutar, f.para_birimi, f.defter, f.kdv::float as kdv, f.kur::float as kur,
      (select json_agg(json_build_object('t', h.tutar::float, 'pb', h.para_birimi, 'd', h.defter, 'y', h.yon) order by h.id) from public.car_hareket h where h.fis_id = f.id) as car
    from public.stk_fis f where not f.iptal order by f.olusturma, f.id`);
  for (const f of fk) yaz(`    ${f.id.replace(/\d{6,}/, "…")} başlık ${f.tutar} ${f.para_birimi || "-"} ${f.defter} kdv ${f.kdv} kur ${f.kur} · cari ${JSON.stringify(f.car)}`);
  const pbUyumsuz = fk.filter((f) => f.para_birimi && (f.car || []).some((h) => h.pb !== f.para_birimi));
  const defterUyumsuz = fk.filter((f) => (f.car || []).some((h) => (h.d || "Genel") !== (f.defter || "Genel")));
  k_("K · geçerli fişlerde cari satırının para birimi = fiş para birimi", pbUyumsuz.map((f) => f.id), []);
  k_("K · geçerli fişlerde cari satırının defteri = fiş defteri", defterUyumsuz.map((f) => f.id), []);
  // TUTAR (#132): her yönün satır toplamı = başlık tutarı (virmanda iki ayak da başlık tutarında). Sunucu bunu denetlemiyor (R5) —
  // burada GERÇEK fiş yolunun (ekrandan kesilen bütün fişler) tutarsız kayıt üretip üretmediği ölçülür.
  const tutarUyumsuz = fk.filter((f) => { const g = {}; (f.car || []).forEach((h) => { g[h.y] = (g[h.y] || 0) + h.t; });
    return Object.values(g).some((t) => Math.abs(t - f.tutar) > 0.004); });
  k_(`K · geçerli fişlerde her yönün cari satır toplamı = başlık tutarı (${fk.filter((f) => (f.car || []).length).length} fiş)`, tutarUyumsuz.map((f) => `${f.id}: ${f.tutar} ↔ ${JSON.stringify(f.car)}`), []);
  // KUR (#132): para birimi kasanınkinden farklı bütün cari satırlarında kur kayıttan okunabiliyor mu, kasa tutarını veriyor mu?
  const kr = await k.sorgu(`select h.fis_id, h.tutar::float as t, h.para_birimi as pb, h.ek->>'hesapPB' as hpb, (h.ek->>'hesapTutar')::float as ht, (h.ek->>'kur')::float as ckur,
      (m.veri->>'tutar')::float as kt, (m.veri->>'kur')::float as kkur, m.veri->>'cariPB' as kcpb, (m.veri->>'cariTutar')::float as kct
    from public.car_hareket h join public.stk_fis f on f.id = h.fis_id and not f.iptal left join public.kas_hareket m on m.fis_id = h.fis_id and not m.iptal
    where not h.iptal and h.ek->>'hesapPB' is not null and h.ek->>'hesapPB' <> h.para_birimi order by h.fis_id`);
  for (const x of kr) yaz(`    kur · ${x.fis_id.replace(/\d{6,}/, "…")} cari ${x.t} ${x.pb} → kasa ${x.kt} ${x.hpb} · car.kur ${x.ckur} · kas.kur ${x.kkur} cariPB ${x.kcpb} cariTutar ${x.kct} · bölüm ${(x.kt / x.t).toFixed(6)}`);
  const kurEksik = kr.filter((x) => x.kkur == null || x.kct == null || x.kcpb !== x.pb || Math.abs(yuvarla(x.kct * x.kkur) - x.kt) > 0.004 || (x.ckur != null && Math.abs(x.ckur - x.kkur) > 1e-9));
  k_(`K · farklı birimli ${kr.length} cari↔kasa satırında kur kayıtta ve cariTutar × kur = kasa tutarı`, kurEksik.map((x) => x.fis_id), []);

  const hatali = k.gunluk.filter((x) => x.durum >= 400 && !/^(onaylar|cop|cek_gorselleri|modeller|gorevler)$/.test(x.yol));
  yaz(`\n  ağ: ${k.gunluk.length} istek, hatalı ${hatali.length} ${JSON.stringify(hatali.slice(0, 10))}`);
  k_("sayfa hatası yok", e.hatalar, []);
  yaz(`\n── cari-kapanis: ${gecen} geçti, ${kalan} kaldı ──`);
  if (kalanlar.length) yaz(`   kalanlar: ${kalanlar.join(" | ")}`);
  await e.tarayici.close(); await k.kapat?.();
  if (!process.env.CARI_DB_KALSIN) psql("postgres", `drop database if exists ${DB}`);
  process.exit(kalan ? 1 : 0);
})().catch((x) => { console.error(x); try { if (!process.env.CARI_DB_KALSIN) psql("postgres", `drop database if exists ${DB}`); } catch (y) { /* */ } process.exit(2); });
