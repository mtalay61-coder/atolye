#!/usr/bin/env node
// A4-3E EKRAN SINAMASI (14 Aralık, 10. tur) — «Hakediş onayı» sekmesi (src/159-stk2-hakedis2-onay.jsx) + Tanımlar işçilik defteri seçicisi.
// GERÇEK yerel PostgreSQL (gercek-pg-kopru) + Chromium. Canlıya bağlanmaz.
// Kullanıcı (10. tur): "Onay ve red için yanıt kaybı, yenileme, çevrimdışı durum, iki onaylayıcı ve yetki kaldırılmasını gerçek tarayıcı
// üzerinden sına. Belirsiz sonuçta kayıt korunsun; çift fiş veya cari satırı oluşmasın." · "Dar yetkili onaylayıcıyla uçtan uca doğrula:
// tek İŞ fişi, tek cari alacak satırı; stok, kasa ve banka değişikliği yok." Ölçütler: 234 H3E-1 … H3E-13.
// Taban: A3 fikstürü (A3_M4=1) + M4-2 + M4-3 kurulu (M4-3 md5 ef53cf86… — 674ff33c… kabulünden tek fark: önizlemeye birim alanları). İşçilik kayıtları GERÇEK teslimden (İşi Ver +
// Teslim Al); taslaklar hazırlayıcının oturumuyla uç işlevlerden. Kişi adı yok: ustalar fikstürün "Sınama …" kayıtları, kullanıcılar uydurma.
// Gruplar: Y yetki · L liste + önizleme + dar onaylayıcı uçtan uca · D defter (eksik / tanınmayan / düzeltilen / önizlemeden sonra değişen /
//          kesin hakedişte sabit) + Tanımlar seçicisi · G gözden geçirme + red · B belirsiz (yanıt kaybı, ulaşmadı, yenileme, çevrimdışı,
//          yetki kaldırma) · I iki onaylayıcı (iki ayrı tarayıcı) · S ortak cihaz (kullanıcı değişimi).
// Kullanım: cd test && node derle.js && node paket-test.js && KOPRU_PG=... node model2/a4o-ekran.js [Y,L,D,G,B,I,S]
process.env.A3_M4 = "1";
const path = require("path");
const { ekranAc, yenile, girisYap, O } = require("../ekran/ortak-ekran.js");
const MO = require("./ortak");
const A3 = require("./a3-sinama");
const { F_, BAS, VER, TES, GERI, malzemeVer, adimlar, PER, KUL: AK, subOf } = A3;
const M42 = path.join(__dirname, "../../stok-v2/model2/M4-2-hakedis-taslak.sql");
const M43 = path.join(__dirname, "../../stok-v2/model2/M4-3-hakedis-onay.sql");
const SECIM = (process.argv[2] || "Y,L,D,G,B,I,S,N").split(",");
const SURUM = "1.744.920";
let gec = 0, kal = 0; const kalanlar = [];
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod.split(" ")[0]); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti, 600) : ""}`); };
const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);

let c, DB; const F = {};
const q = async (sql, p) => (await c.query(sql, p)).rows;
const d1 = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
let istekNo = 0;
const ist = (on) => `o3e-${on}-${process.pid}-${++istekNo}`;

// Kullanıcılar. ISC = işçilik belgesi (Üretim + Cari görüntüleme). Onaylayıcıların HİÇBİR modülde kaydetme yetkisi yok (dar: 9. tur madde 2).
const ISC = { uretim: { goruntuleme: true, kaydetme: false }, cari: { goruntuleme: true, kaydetme: false } };
const KAYDETMESIZ = { fisler: { kaydetme: false }, muhasebe: { kaydetme: false }, siparis: { kaydetme: false }, stok: { goruntuleme: true, kaydetme: false }, tanimlar: { kaydetme: false } };
const DAR = { hakedis: { onayla: true }, ucret: { gor: true }, ...ISC, ...KAYDETMESIZ };
const KUL = [
  ["u-o3-hz", "Ohazir", { hakedis: { hazirla: true }, ucret: { gor: true }, ...ISC, stok: { goruntuleme: true } }],
  ["u-o3-dar", "Odar", DAR],
  ["u-o3-iki", "Oiki", DAR],
  ["u-o3-cev", "Ocevrim", DAR],
  ["u-o3-yet", "Oyetki", DAR],
  ["u-o3-sa", "Osahipa", DAR],
  ["u-o3-sb", "Osahipb", DAR],
  ["u-o3-ug", "Oucretsiz", { hakedis: { onayla: true }, ...ISC, stok: { goruntuleme: true } }],                 // ücret görmez
  ["u-o3-bg", "Obelgesiz", { hakedis: { onayla: true }, ucret: { gor: true }, cari: { goruntuleme: true }, stok: { goruntuleme: true } }], // Üretim görüntüleme yok
];
const EP = (ad) => `${ad.toLowerCase()}@atolye.local`;
const HZ = EP("Ohazir");
const yetkiAyarla = (id, y) => q(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when e ->> 'id' = $1
  then jsonb_set(e, '{yetkiler}', $2::jsonb) else e end) from jsonb_array_elements(veri -> 'kullanicilar') e)) where id = 'tekil'`, [id, JSON.stringify(y)]);
const defterAyari = (d) => d === null
  ? q("update tanimlar set veri = veri #- '{firmaBilgileri,iscilikDefteri}' where id = 'tekil'")
  : q("update tanimlar set veri = jsonb_set(veri, '{firmaBilgileri}', coalesce(veri -> 'firmaBilgileri', '{}'::jsonb) || jsonb_build_object('iscilikDefteri', $1::text)) where id = 'tekil'", [d]);
const defterOku = () => d1("select veri -> 'firmaBilgileri' ->> 'iscilikDefteri' from tanimlar where id = 'tekil'");

async function fnU(eposta, ad, yuk) {
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
  await c.query("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-atolye-surum": "1.744.485" })]);
  await c.query("set local role authenticated");
  const r = await MO.deneTx(c, `select ${ad}($1::jsonb) r`, [JSON.stringify(yuk)]);
  await c.query(r.ok ? "commit" : "rollback");
  if (!r.ok) throw new Error(`${ad}: ${r.kod} ${r.ileti}`);
  return r.rows[0].r;
}

// Teslim → işçilik kaydı (gerekirse yeni İşi Ver; üretim dolunca sıradaki başlatılır).
let at = null, atKalan = 0, urNo = 0; const URLER = ["ur-1", "ur-2", "ur-4"];
async function tes(n) {
  if (!at || atKalan < n) {
    if (at) { urNo++; const b = await F_.bas(c, BAS(URLER[urNo])); if (!b.ok) throw new Error(`${URLER[urNo]} başlatılamadı: ${b.ileti}`); }
    const [adim] = await adimlar(c, URLER[urNo]);
    const v = await F_.ver(c, VER(adim, PER.fasonP, 20)); if (!v.ok) throw new Error(`İşi Ver: ${v.kod} ${v.ileti}`);
    at = await d1("select atama_id from stk2_uretim_islem where id = $1", [v.s.islem_id]); await malzemeVer(c, at, 20); atKalan = 20;
  }
  const r = await F_.tes(c, TES(at, n)); if (!r.ok) throw new Error(`Teslim: ${r.kod} ${r.ileti}`);
  atKalan -= n;
  return { islem: r.s.islem_id, kayit: await d1("select id from stk2_iscilik_kayit where islem_id = $1", [r.s.islem_id]) };
}
const surum = (h) => d1("select surum from stk2_hakedis where id = $1", [h]);
const taslakAc = async () => (await fnU(HZ, "stk2_hakedis_taslak_ac", { istek: ist("hac"), personel_id: PER.fasonP, donem_bas: F.bugun, donem_bit: F.bugun })).hakedis_id;
const satirEkle = async (h, kayit, m) => fnU(HZ, "stk2_hakedis_satir_ekle", { istek: ist("hse"), hakedis_id: h, surum: await surum(h), kayit_id: kayit, miktar: m });
const gozdenGecir = async (h) => fnU(HZ, "stk2_hakedis_gozden_gecir", { istek: ist("hgg"), hakedis_id: h, surum: await surum(h) });
async function hazir(n = 2) { const t = await tes(n); const h = await taslakAc(); const s = await satirEkle(h, t.kayit, n); await gozdenGecir(h); return { ...t, h, satir: s.satir_id }; }

const baslik = async (h) => (await q("select durum, surum, degisti, mali_fis_id, red_gerekce, son_gozden_gecirme_surum sgg from stk2_hakedis where id = $1", [h]))[0];
const maliH = async (h) => (await q(`select m.id, m.stk_fis_id, f.id fis_no, f.tur, f.defter, f.istek, (select count(*)::int from car_hareket x where x.fis_id = m.stk_fis_id) car_n,
  (select count(*)::int from car_hareket x where x.fis_id = m.stk_fis_id and x.yon = 'Alacak' and x.cari_id = $2) alacak_n,
  (select count(*)::int from kas_hareket x where x.fis_id = m.stk_fis_id) kas_n, (select count(*)::int from stk_hareket x where x.fis_id = m.stk_fis_id) stk_n
  from stk2_mali_fis m join stk_fis f on f.id = m.stk_fis_id where m.kaynak_id = $1`, [h, PER.fasonP]));
const fisSay = (h) => d1("select count(*)::int from stk_fis where istek = $1", ["hakedis-onay:" + h]);
const carSay = (h) => d1("select count(*)::int from car_hareket where ek ->> 'hakedisId' = $1", [h]);
const istekSay = (istek) => d1("select count(*)::int from stk2_hakedis_istek where istek = $1", [istek]);
const maliSay = () => d1("select (select count(*) from stk2_mali_fis)::text || '/' || (select count(*) from stk_fis where istek like 'hakedis-onay:%')::text || '/' || (select count(*) from car_hareket)::text");
const pay = (kayit) => d1(`select coalesce(trim_scale(sum(s.miktar)), 0)::text from stk2_hakedis_satir s join stk2_hakedis h on h.id = s.hakedis_id
  where s.kayit_id = $1 and s.durum = 'gecerli' and h.durum in ('taslak', 'kesin')`, [kayit]);
// Stok / kasa / banka tablolarının içerik özeti (İŞ fişi yazılsa da bunlar değişmemeli). stk_fis / car_hareket ayrıca sayılır.
let STOK_KASA = [];
async function stokKasaOzet() {
  const o = {};
  for (const ad of STOK_KASA) o[ad] = await d1(`select count(*)::text || '/' || md5(coalesce(string_agg(x::text, ',' order by x::text), '')) from public.${ad} x`);
  return o;
}

async function kur() {
  await A3.hazirla();
  MO.psql(A3.FIKS, ["-f", M42]);
  MO.psql(A3.FIKS, ["-f", M43]);
  const k = await A3.kopya("o3e"); DB = k.db; c = k.c;
  await q("update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'",
    [JSON.stringify(KUL.map(([id, ad, yetkiler]) => ({ id, ad, kullaniciAdi: ad, rol: "Personel", eposta: EP(ad), yetkiler })))]);
  await defterAyari("Genel");
  F.bugun = await d1("select ((now() at time zone 'Europe/Istanbul')::date)::text");
  await fnU(AK.yon, "stk2_ucret_tanimla", { istek: ist("uct"), kapsam: "genel", adim_turu: "proses", proses_id: "prs-a3-kesim", durum: "ucretli", birim_ucret: 12.5 });
  const b = await F_.bas(c, BAS("ur-1")); if (!b.ok) throw new Error("ur-1 başlatılamadı: " + b.ileti);
  STOK_KASA = (await q(`select tablename from pg_tables where schemaname = 'public' and (tablename in ('stk_hareket', 'kas_hareket', 'kas_hesap', 'kas_cek', 'cekler', 'hesap_hareketleri', 'fis_cek_iz')
    or (tablename ~ '^stk2_(hareket|bakiye|fis|fis_satir|stok)' and tablename !~ '^stk2_mali')) order by 1`)).map((x) => x.tablename);
  // Hazır taslaklar (gözden geçirilmiş): her biri 2 adet × 12,5 = 25.
  for (const a of ["L", "D", "G2", "B1", "B2", "B3", "Y", "I", "SA"]) F[a] = await hazir(2);
  F.G1 = await hazir(2);
  // 11. tur fikstürleri: sekme kapat/aç (K), firma değişimi (FD), çevrimdışı red (RC) — her biri 2 Çift.
  for (const a of ["K", "FD", "RC"]) F[a] = await hazir(2);
  // KARIŞIK BİRİM (FİKSTÜR MANİPÜLASYONU — gerçek akışta ürün kartının ana birimi tetikleyiciyle korunur): 2 Çift teslim edilir; sonra sınama
  // koruma tetikleyicisini GEÇİCİ kapatıp aynı ürünlerin ana birimini Koli yapar, 1 teslim daha alır (teslim eki birimi Koli olarak SABİTLER),
  // ana birimi Çift'e geri alır ve tetikleyiciyi açar. Böylece tek taslakta iki birim olur; geri alındıktan sonra da Koli satırının birimi
  // değişmemeli (birim teslimde sabit).
  { const t1 = await tes(2);
    const cift = await d1("select birim_id from stk2_iscilik_sinif where kayit_id = $1", [t1.kayit]);
    const koli = await d1("select id from birim where ad = 'Koli'");
    let urunler = [];
    await q("alter table public.urun_stok_ayar disable trigger stk2_urun_ayar_koru");
    try {
      urunler = (await q("update public.urun_stok_ayar set ana_birim_id = $2 where ana_birim_id = $1 returning urun_id", [cift, koli])).map((r) => r.urun_id);
      F.BRt2 = await tes(1);
    } finally {
      await q("update public.urun_stok_ayar set ana_birim_id = $1 where urun_id = any($2::text[])", [cift, urunler]);
      await q("alter table public.urun_stok_ayar enable trigger stk2_urun_ayar_koru");
    }
    const h = await taslakAc(); await satirEkle(h, t1.kayit, 2); await satirEkle(h, F.BRt2.kayit, 1); await gozdenGecir(h);
    F.BR = { h, t1, cift, koli, urunler, b2: await d1("select birim_id from stk2_iscilik_sinif where kayit_id = $1", [F.BRt2.kayit]) };
    if (F.BR.b2 !== koli || !cift || cift === koli) throw new Error("karışık birim fikstürü kurulamadı: " + JSON.stringify(F.BR)); }
  // Engelli: boş taslak (satır ekle → çıkar → gözden geçir → etkin satır yok, M2442).
  { const t = await tes(1); const h = await taslakAc(); const s = await satirEkle(h, t.kayit, 1);
    await fnU(HZ, "stk2_hakedis_satir_cikar", { istek: ist("hsc"), hakedis_id: h, surum: await surum(h), satir_id: s.satir_id, gerekce: "yanlış kayıt" });
    await gozdenGecir(h); F.E = { h, kayit: t.kayit }; }   // boş hâli gözden geçirilmiş → yalnız M2442 (engelli; gözden geçirme beklemiyor)
  // Gözden geçirme bekleyen (değişti): G1'in kaynak teslimi geri alınır → taslak «değişti»; G2'ye ek satır (sürüm ilerler, gözden geçirme eskir).
  const g = await F_.geri(c, GERI(F.G1.islem)); if (!g.ok) throw new Error("G1 teslim geri alınamadı: " + g.ileti);
  F.G2b = await tes(1); await satirEkle(F.G2.h, F.G2b.kayit, 1);
  const bG1 = await baslik(F.G1.h), bG2 = await baslik(F.G2.h);
  if (!(bG2.sgg !== bG2.surum) || bG1.durum !== "taslak") throw new Error("G fikstürü beklenen hâlde değil: " + JSON.stringify({ bG1, bG2 }));
  F.mali0 = await maliSay();
}

// ── ekran yardımcıları ──
const bekle = (s, ms) => s.waitForTimeout(ms);
const ac = (ad, ek = {}) => ekranAc(DB, { kullanici: ad, adres: O.TEST_KOK + "test.html", ...ek });
async function modulAc(s) {
  for (let i = 0; i < 20 && !(await s.locator('[data-nav="Stok (yeni model)"]').count()); i++) await bekle(s, 300);
  await O.modulAc(s, "Stok (yeni model)");
  await s.waitForSelector("[data-stk2-modul]", { timeout: 10000 });
  await bekle(s, 1200);
}
const sekmeVar = async (s, k) => (await s.locator(`[data-stk2-sekme="${k}"]`).count()) > 0;
const okunuyor = async (s) => (await s.locator("text=okunuyor…").count()) > 0;
async function yuklenmeBekle(s) { await bekle(s, 300); for (let i = 0; i < 80 && (await okunuyor(s)); i++) await bekle(s, 250); await bekle(s, 300); }
async function onaySekme(s) {
  await s.waitForSelector('[data-stk2-sekme="honay"]', { timeout: 15000 }); await s.locator('[data-stk2-sekme="honay"]').click();
  await s.waitForSelector('[data-stk2-hk="onay"]', { timeout: 15000 }); await yuklenmeBekle(s);
}
const ileti = async (s, g = "onay") => { const l = s.locator(`[data-stk2-hk-ileti="${g}"] [data-stk2-ileti-metin]`); return (await l.count()) ? kisa(await l.first().innerText(), 700) : ""; };
const iletiTur = async (s, g = "onay") => { const l = s.locator(`[data-stk2-hk-ileti="${g}"] [data-stk2-ileti]`); return (await l.count()) ? l.first().getAttribute("data-stk2-ileti") : ""; };
const depoOku = (s, a) => s.evaluate((a) => { try { return JSON.parse(localStorage.getItem(((t) => { const o = JSON.parse(localStorage.getItem("atolye:oturum") || "{}"), f = JSON.parse(localStorage.getItem("firma:secim") || "{}"); return t + "@" + (f.demo ? "demo" : ((/^https:\/\/([a-z0-9]{8,40})\.supabase\.co$/.exec(f.url || "") || [])[1] || "varsayilan")) + "/" + (String(o.email || "").trim().toLowerCase() || "oturumsuz"); })(a)) || "null"); } catch (e) { return "OKUNAMADI"; } }, a);
const OK_ = "stk2:hakedis-onay-belirsiz";
const cagir = (s, ad, govde) => s.evaluate(async ({ ad, govde, SURUM }) => {
  const o = JSON.parse(localStorage.getItem("atolye:oturum"));
  const y = await fetch(`https://yerel.supabase.co/rest/v1/rpc/${ad}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}`, "x-atolye-surum": SURUM },
    body: JSON.stringify(govde) });
  return { durum: y.status, govde: await y.text() };
}, { ad, govde, SURUM });
const kodOf = (r) => (r.durum === 200 ? "200" : ((r.govde.match(/"code"\s*:\s*"([^"]+)"/) || [])[1] || String(r.durum)));
async function sonucBekle(s, onceki, enCok = 20000) {
  const t = Date.now();
  while (Date.now() - t < enCok) { await bekle(s, 250); const m = await ileti(s); if (m && m !== onceki && !(await okunuyor(s))) break; }
  await bekle(s, 700);
}
const tikla = async (s, sec) => { const o = await ileti(s); await s.locator(sec).first().click(); await sonucBekle(s, o); };
const icTikla = (s, sec) => s.evaluate((qs) => { const b = document.querySelector(qs); if (!b) return "yok"; b.click(); return b.disabled ? "kapali" : "acik"; }, sec);
const YAZ = /\/rest\/v1\/rpc\/stk2_hakedis_(onayla|reddet)\b/;
const SONUC = /\/rest\/v1\/rpc\/stk2_hakedis_onay_sonuc\b/;
// Sayfa müdahalesi: yazmalar (+ sonuç okumaları) kaydedilir; kip "kayip" = sunucu işler, yanıt düşer; "kes" = sunucuya hiç varmaz.
function izci() {
  const z = { kip: null, giden: [], sonuc: [], yanit: [] };
  z.mudahale = async (s, k) => {
    await s.route(YAZ, async (r) => {
      z.giden.push({ rpc: r.request().url().replace(/^.*\/rpc\//, "").split("?")[0], govde: r.request().postData() });
      if (z.kip === "kayip") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      if (z.kip === "kes") return r.abort("connectionreset");
      return r.fallback();
    });
    await s.route(SONUC, async (r) => { z.sonuc.push(r.request().postData()); return r.fallback(); });
    s.on("response", async (y) => { if (YAZ.test(y.url())) { let g = ""; try { g = await y.text(); } catch (e) { /* */ } z.yanit.push({ durum: y.status(), kod: y.status() === 200 ? "200" : ((g.match(/"code"\s*:\s*"([^"]+)"/) || [])[1] || String(y.status())) }); } });
  };
  return z;
}
const liste = (s) => s.evaluate(() => [...document.querySelectorAll("[data-stk2-hk-o-satir]")].map((e) => ({ id: e.getAttribute("data-stk2-hk-o-satir"), grup: e.getAttribute("data-stk2-hk-o-satir-grup"),
  durum: e.getAttribute("data-stk2-hk-o-satir-durum"), reddetDugme: !!e.querySelector('[data-stk2="hk-o-satir-reddet"]'), metin: e.innerText })));
async function hkAc(s, id) {
  for (let i = 0; i < 40 && !(await s.locator(`[data-stk2-hk-o-satir="${id}"]`).count()); i++) await bekle(s, 250);
  await s.locator(`[data-stk2-hk-o-satir="${id}"] [data-stk2="hk-o-ac"]`).click();
  for (let i = 0; i < 60 && !(await s.locator(`[data-stk2-hk-o-onizle="${id}"], [data-stk2-hk-o-onizle-hata]`).count()); i++) await bekle(s, 250);
  await bekle(s, 400);
}
async function oniz(s) {
  return s.evaluate(() => {
    const e = document.querySelector("[data-stk2-hk-o-onizle]"); if (!e) return null;
    const g = (a) => e.getAttribute(a);
    const dm = e.querySelector("[data-stk2-hk-o-defter-metin]");
    return { id: g("data-stk2-hk-o-onizle"), durum: g("data-stk2-hk-o-durum"), surum: g("data-stk2-hk-o-surum"), defter: g("data-stk2-hk-o-defter"),
      onaylanabilir: g("data-stk2-hk-o-onaylanabilir"), toplam: g("data-stk2-hk-o-toplam"), defterMetin: dm ? dm.getAttribute("data-stk2-hk-o-defter-metin") : null,
      calisan: (e.querySelector("[data-stk2-hk-o-calisan]") || {}).innerText || "", donem: (e.querySelector("[data-stk2-hk-o-donem]") || {}).innerText || "",
      toplamMetin: (e.querySelector("[data-stk2-hk-o-toplam-metin]") || {}).innerText || "",
      miktarlar: [...e.querySelectorAll("[data-stk2-hk-o-satir-kayit]")].map((r) => [r.getAttribute("data-stk2-hk-o-satir-kayit"), r.getAttribute("data-stk2-hk-o-miktar"), r.getAttribute("data-stk2-hk-o-tutar")]),
      kdv: (e.querySelector("[data-stk2-hk-o-kdv]") || {}).innerText || "", fis: (e.querySelector("[data-stk2-hk-o-fis]") || { getAttribute: () => null }).getAttribute("data-stk2-hk-o-fis"),
      gozden: !!e.querySelector("[data-stk2-hk-o-gozden]"), engeller: [...e.querySelectorAll("[data-stk2-hk-o-engel]")].map((x) => x.getAttribute("data-stk2-hk-o-engel")),
      onayla: !!e.querySelector('[data-stk2="hk-o-onayla"]'), reddet: !!e.querySelector('[data-stk2="hk-o-reddet"]'),
      reddetKapali: !!(e.querySelector('[data-stk2="hk-o-reddet"]') || {}).disabled, pencere: (e.querySelector("[data-stk2-hk-o-pencere]") || { getAttribute: () => null }).getAttribute("data-stk2-hk-o-pencere"),
      metin: e.innerText };
  });
}
const bilgiMetni = async (s) => kisa(await s.locator("[data-stk2-hk-onay-bilgi]").innerText().catch(() => ""), 600);
async function onizYenile(s, id) { await s.locator('[data-stk2="hk-o-yenile"]').click(); await bekle(s, 400); for (let i = 0; i < 60 && !(await s.locator(`[data-stk2-hk-o-onizle="${id}"]`).count()); i++) await bekle(s, 250); await bekle(s, 400); }
async function onayPencere(s) { await s.locator('[data-stk2="hk-o-onayla"]').click(); await s.waitForSelector('[data-stk2-hk-o-pencere="onay"]', { timeout: 5000 }); await bekle(s, 200); }
const onayGonder = (s) => tikla(s, '[data-stk2="hk-o-onay-gonder"]');
async function redGonder(s, gerekce) {
  if (!(await s.locator('[data-stk2-hk-o-pencere="red"]').count())) { await s.locator('[data-stk2="hk-o-reddet"]').click(); await s.waitForSelector('[data-stk2-hk-o-pencere="red"]', { timeout: 5000 }); }
  await s.locator("[data-stk2-hk-o-red-gerekce-girdi]").fill(gerekce);
  await tikla(s, '[data-stk2="hk-o-red-gonder"]');
}
const kapat = async (x) => { try { await x.tarayici.close(); } catch (e) { /* */ } try { await x.k.kapat(); } catch (e) { /* */ } };

// ════════ Y — YETKİ (H3E-1) ════════
async function y() {
  console.log("\n── Y — yetki: sekme görünürlüğü (gösterim) + doğrudan çağrılar (sunucu esas)");
  const m0 = await maliSay();
  for (const [ad, sekmeBek] of [["Ohazir", false], ["Oucretsiz", false], ["Obelgesiz", false], ["Odar", true]]) {
    const x = await ac(ad); const s = x.sayfa;
    try {
      await modulAc(s);
      const sv = await sekmeVar(s, "honay");
      const r = {
        liste: kodOf(await cagir(s, "stk2_hakedis_onay_listesi", { p_kapali: false })),
        oniz: kodOf(await cagir(s, "stk2_hakedis_onay_onizle", { p_id: F.L.h })),
        onay: kodOf(await cagir(s, "stk2_hakedis_onayla", { p: { istek: ist("y"), hakedis_id: F.L.h, surum: -1, defter: "Genel", gorulen: { satirlar: [], toplam: 0 } } })),
        red: kodOf(await cagir(s, "stk2_hakedis_reddet", { p: { istek: ist("y"), hakedis_id: F.L.h, surum: -1, gerekce: "yetki sınaması" } })),
        sonuc: kodOf(await cagir(s, "stk2_hakedis_onay_sonuc", { p_istek: "yok" })),
      };
      if (ad === "Ohazir") ok("H3E-1a yalnız hazırlayan (hakedis.hazirla + ücret görme): «Hakediş onayı» sekmesi YOK; onay uçlarının hepsi 42501 — hazırlamak onaylamayı vermez",
        sv === sekmeBek && Object.values(r).every((z) => z === "42501"), `${sv} ${JSON.stringify(r)}`);
      if (ad === "Oucretsiz") ok("H3E-1b hakedis.onayla VAR, ücret görme YOK: sekme YOK; uçlar 42501 (ücret görmeyen onaylayamaz)",
        sv === sekmeBek && Object.values(r).every((z) => z === "42501"), `${sv} ${JSON.stringify(r)}`);
      if (ad === "Obelgesiz") ok("H3E-1c onay + ücret görme VAR, Üretim görüntüleme YOK (işçilik belgesi yok): sekme YOK (istemci kapısı iscBelge); uçlar 42501 — sunucu belge yetkisini ayrıca ister",
        sv === false && Object.values(r).every((z) => z === "42501"), `${sv} ${JSON.stringify(r)}`);
      if (ad === "Odar") ok("H3E-1d dar onaylayıcı (onay + ücret görme + Üretim / Cari görüntüleme; HİÇBİR modülde kaydetme yok): sekme VAR; liste / önizleme / sonuç 200; geçersiz yükle onay ve red yetkiden geçip sürüm denetimine takıldı (M2434) — yazma yok",
        sv && r.liste === "200" && r.oniz === "200" && r.sonuc === "200" && r.onay === "M2434" && r.red === "M2434", `${sv} ${JSON.stringify(r)}`);
      ok(`H3E-1e sayfa hatası yok (${ad})`, x.hatalar.length === 0, x.hatalar.join(" | "));
    } finally { await kapat(x); }
  }
  ok("H3E-1f doğrudan çağrıların hiçbiri mali fiş / İŞ fişi / cari satırı yazmadı", (await maliSay()) === m0, `${m0} → ${await maliSay()}`);
}

// ════════ L — LİSTE + ÖNİZLEME (H3E-2, H3E-3) + DAR ONAYLAYICI UÇTAN UCA ════════
async function l() {
  console.log("\n── L — liste grupları, önizleme metinleri, dar onaylayıcıyla uçtan uca onay (Odar)");
  const z = izci();
  const x = await ac("Odar", { mudahale: z.mudahale }); const s = x.sayfa;
  try {
    await modulAc(s); await onaySekme(s);
    const ls = await liste(s);
    const grup = (h) => (ls.find((r) => r.id === h) || {}).grup;
    const gruplar = await s.evaluate(() => [...document.querySelectorAll("[data-stk2-hk-o-grup]")].map((e) => e.getAttribute("data-stk2-hk-o-grup")));
    ok("H3E-2a liste grupları: hazır taslaklar «onay_bekleyen»; değişen / gözden geçirmesi eskiyen (G1 teslimi geri alındı, G2'ye satır eklendi) «gozden_gecirme_bekliyor»; boş taslak «engelli»; grup sırası onay → gözden → engelli",
      grup(F.L.h) === "onay_bekleyen" && grup(F.G1.h) === "gozden_gecirme_bekliyor" && grup(F.G2.h) === "gozden_gecirme_bekliyor" && grup(F.E.h) === "engelli"
      && esit(gruplar, ["onay_bekleyen", "gozden_gecirme_bekliyor", "engelli"]) && ls.filter((r) => r.durum === "taslak").every((r) => r.reddetDugme),
      `${JSON.stringify(gruplar)} L ${grup(F.L.h)} G1 ${grup(F.G1.h)} G2 ${grup(F.G2.h)} E ${grup(F.E.h)}`);
    await hkAc(s, F.G1.h); const og = await oniz(s);
    await hkAc(s, F.E.h); const oe = await oniz(s);
    ok("H3E-2b gözden geçirme bekleyen (G1) ve engelli (E) önizlemede «Onayla…» düğmesi HİÇ ÇİZİLMEDİ, «Reddet…» var; G1'de gözden geçirme kutusu, E'de engel M2442",
      og && !og.onayla && og.reddet && og.gozden && og.onaylanabilir === "0" && oe && !oe.onayla && oe.reddet && oe.engeller.includes("M2442") && oe.onaylanabilir === "0",
      JSON.stringify({ og: og && { o: og.onayla, r: og.reddet, g: og.gozden, e: og.engeller }, oe: oe && { o: oe.onayla, r: oe.reddet, e: oe.engeller } }));
    // H3E-3 — önizleme metinleri.
    await hkAc(s, F.L.h); const o = await oniz(s);
    const bilgi = await bilgiMetni(s);
    const beklenen = await q("select kayit_id, trim_scale(miktar)::text m, trim_scale(tutar)::text t from stk2_hakedis_satir where hakedis_id = $1 and durum = 'gecerli'", [F.L.h]);
    ok("H3E-3a önizleme: çalışan adı (ad · kimlik, öteki ekranlarla aynı kalıp), çalışma dönemi, satır miktarı ve tutarı (sunucudakiyle aynı), toplam 25, defter «Genel», onaylanabilir; «Onayla…» çizili",
      o && /Sınama fason P/.test(o.calisan) && o.donem.length > 0 && esit(o.miktarlar.map((r) => [r[0], String(Number(r[1])), String(Number(r[2]))]), beklenen.map((r) => [r.kayit_id, String(Number(r.m)), String(Number(r.t))]))
      && Number(o.toplam) === 25 && /25/.test(o.toplamMetin) && o.defter === "Genel" && o.defterMetin === "Genel" && o.onaylanabilir === "1" && o.onayla,
      JSON.stringify(o && { c: o.calisan, d: o.donem, m: o.miktarlar, t: o.toplam, tm: o.toplamMetin, df: o.defter }));
    ok("H3E-3b tahakkuk açıklaması: «ödeme değildir, fatura değildir», kasa / banka yok, KDV hesaplanmıyor; önizlemede «KDV hesaplanmıyor», ödeme şekli «—», cari satır 1 (Alacak); %0 KDV yazılmaz",
      /ödeme değildir, fatura değildir/.test(bilgi) && /kasa \/ banka/.test(bilgi) && /KDV hesaplanmıyor/.test(o.kdv) && /Ödeme şekli: —/.test(o.metin) && /Cari satır: 1 \(Alacak\)/.test(o.metin)
      && !/%\s*0|0\s*%/.test(o.metin + bilgi), `${bilgi.slice(0, 200)} · ${o.kdv}`);
    // Uçtan uca: son onay penceresi → «Onayla ve kesinleştir».
    const sk0 = await stokKasaOzet(), car0 = Number(await d1("select count(*)::int from car_hareket")), fis0 = Number(await d1("select count(*)::int from stk_fis"));
    await onayPencere(s);
    const pm = kisa(await s.locator('[data-stk2-hk-o-pencere="onay"]').innerText(), 500);
    ok("H3E-3c son onay penceresi: çalışan, çalışma dönemi, net tutar, defter Genel, cari tarihi, «KDV hesaplanmıyor»; «ödeme, kasa ya da fatura oluşturulmaz» ve «işçilik tahakkuku»; pencere açılınca istek GİTMEDİ",
      /Defter Genel/.test(pm) && /KDV hesaplanmıyor/.test(pm) && /ödeme, kasa ya da fatura oluşturulmaz/.test(pm) && /işçilik tahakkuku/.test(pm) && /25/.test(pm) && z.giden.length === 0, pm.slice(0, 300));
    await onayGonder(s);
    const m = await maliH(F.L.h); const b = await baslik(F.L.h);
    const gov = JSON.parse(z.giden[0] ? z.giden[0].govde : "{}").p || {};
    const sonFis = await s.locator("[data-stk2-hk-o-son-fis]").getAttribute("data-stk2-hk-o-son-fis").catch(() => null);
    ok("H3E-UC1 DAR onaylayıcı ekrandan onayladı: ileti ok; hakediş «kesin»; TEK İŞ fişi (tür İşçilik, defter Genel, istek hakedis-onay:<id>); TEK cari satırı, Alacak, çalışanın carisine; kasa hareketi 0, stok hareketi 0; ekranda fiş no",
      (await iletiTur(s)) === "ok" && b.durum === "kesin" && m.length === 1 && m[0].tur === "İşçilik" && m[0].defter === "Genel" && m[0].istek === "hakedis-onay:" + F.L.h
      && m[0].car_n === 1 && m[0].alacak_n === 1 && m[0].kas_n === 0 && m[0].stk_n === 0 && (await fisSay(F.L.h)) === 1 && (await carSay(F.L.h)) === 1 && sonFis === m[0].fis_no,
      JSON.stringify({ b: b.durum, m, sonFis, ileti: await ileti(s) }));
    ok("H3E-UC2 onay yükü YALNIZ ekrandaki önizlemeden: surum / defter / görülen içerik önizlemeyle aynı; tutar, KDV, cari, tarih, ödeme şekli GÖNDERİLMEDİ; tek gönderim",
      z.giden.length === 1 && gov.hakedis_id === F.L.h && gov.defter === "Genel" && String(gov.surum) === o.surum && Object.keys(gov).sort().join(",") === "defter,gorulen,hakedis_id,istek,surum"
      && Number(gov.gorulen.toplam) === 25, JSON.stringify(gov).slice(0, 300));
    const sk1 = await stokKasaOzet();
    ok("H3E-UC3 stok / kasa / banka tablolarının İÇERİĞİ değişmedi (" + STOK_KASA.join(", ") + "); toplamda tam 1 yeni cari satırı ve 1 yeni fiş",
      esit(sk0, sk1) && Number(await d1("select count(*)::int from car_hareket")) === car0 + 1 && Number(await d1("select count(*)::int from stk_fis")) === fis0 + 1,
      Object.keys(sk0).filter((k) => sk0[k] !== sk1[k]).join(",") || "fark yok");
    await yuklenmeBekle(s);
    const ok2 = await oniz(s);
    ok("H3E-UC4 aynı ekranda önizleme yeniden okundu: «kesin», fiş no görünür, Onayla / Reddet düğmesi yok (salt okunur)",
      ok2 && ok2.durum === "kesin" && ok2.fis === m[0].fis_no && !ok2.onayla && !ok2.reddet, JSON.stringify(ok2 && { d: ok2.durum, f: ok2.fis }));
    // Yeniden onay girişimi: aynı (eski) yük doğrudan → M2440; yazma yok.
    const yeniden = await cagir(s, "stk2_hakedis_onayla", { p: { ...gov, istek: ist("tekrar") } });
    ok("H3E-UC5 kesin hakedişe aynı yükle YENİ kimlikli ikinci onay (doğrudan) → M2440; fiş / cari satırı hâlâ 1", kodOf(yeniden) === "M2440" && (await fisSay(F.L.h)) === 1 && (await carSay(F.L.h)) === 1, kodOf(yeniden));
    ok("H3E-UC6 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await kapat(x); }
}

// ════════ D — DEFTER (H3E-4, H3E-5, H3E-11, H3E-13) ════════
async function d() {
  console.log("\n── D — defter ayarı: eksik / tanınmayan / düzeltilen / önizlemeden sonra değişen / kesin hakedişte sabit; Tanımlar seçicisi");
  const z = izci();
  const x = await ac("Odar", { mudahale: z.mudahale }); const s = x.sayfa;
  try {
    await defterAyari(null);
    await modulAc(s); await onaySekme(s); await hkAc(s, F.D.h);
    const o1 = await oniz(s);
    ok("H3E-4a ayar YOK: defter «seçilmemiş» (Genel GÖSTERİLMEDİ), engel M2448, onaylanabilir değil, «Onayla…» çizilmedi; «Reddet…» var",
      o1 && o1.defter === "" && o1.defterMetin === "secilmemis" && /seçilmemiş/.test(o1.metin) && o1.engeller.includes("M2448") && o1.onaylanabilir === "0" && !o1.onayla && o1.reddet,
      JSON.stringify(o1 && { d: o1.defter, dm: o1.defterMetin, e: o1.engeller }));
    await defterAyari("Kara"); await onizYenile(s, F.D.h);
    const o2 = await oniz(s);
    const eski = JSON.parse((await cagir(s, "stk2_hakedis_onay_onizle", { p_id: F.D.h })).govde);
    ok("H3E-4b ayar tanınmayan değer («Kara»): yine «seçilmemiş» + M2448; Onayla yok (istemcinin eski 077 kuralı gibi Genel sayılmadı)",
      o2 && o2.defter === "" && o2.defterMetin === "secilmemis" && o2.engeller.includes("M2448") && !o2.onayla && eski.defter === null, JSON.stringify(o2 && o2.engeller));
    // Ayar düzeltilir — ekran kendiliğinden yeniden okumaz; eski önizlemede düğme YOK.
    const m0 = await maliSay();
    await defterAyari("Genel"); await bekle(s, 1500);
    const o3 = await oniz(s);
    const direkt = await cagir(s, "stk2_hakedis_onayla", { p: { istek: ist("eski"), hakedis_id: F.D.h, surum: eski.surum, defter: eski.defter, gorulen: eski.gorulen } });
    ok("H3E-4c ayar Genel'e DÜZELTİLDİ ama ekrandaki önizleme eski: «Onayla…» hâlâ çizili değil; eski önizlemenin yükü (defter null) doğrudan gönderilse de sunucu M2441 — hiçbir şey yazılmadı",
      o3 && !o3.onayla && o3.defter === "" && kodOf(direkt) === "M2441" && (await maliSay()) === m0 && (await baslik(F.D.h)).durum === "taslak", `${kodOf(direkt)} ${kisa(direkt.govde, 160)}`);
    await onizYenile(s, F.D.h);
    const o4 = await oniz(s);
    ok("H3E-4d «Önizlemeyi yenile» → defter Genel, onaylanabilir, «Onayla…» çizili", o4 && o4.defter === "Genel" && o4.onaylanabilir === "1" && o4.onayla, JSON.stringify(o4 && { d: o4.defter, o: o4.onaylanabilir }));
    // H3E-5 — önizleme + son onay penceresi açıkken defter değişir (Resmi) → gönderim M2441; önizleme yeniden okunur, pencere kapanır, hiçbir şey yazılmaz.
    await onayPencere(s);
    await defterAyari("Resmi");
    const g0 = z.giden.length;
    await onayGonder(s);
    const o5 = await oniz(s);
    ok("H3E-5a son onay penceresi açıkken ayar Genel → Resmi: gönderim ret M2441 (ileti ret); pencere KAPANDI; önizleme kendiliğinden yeniden okundu (defter Resmi); fiş / cari yok; YENİDEN GÖNDERİLMEDİ (tek gönderim)",
      (await iletiTur(s)) === "ret" && esit(z.yanit.slice(-1).map((r) => r.kod), ["M2441"]) && z.giden.length === g0 + 1 && o5 && o5.pencere === null && o5.defter === "Resmi"
      && (await maliSay()) === m0 && (await baslik(F.D.h)).durum === "taslak", `${await ileti(s)} · ${JSON.stringify(z.yanit.slice(-1))} · ${o5 && o5.defter}`);
    await onayPencere(s);
    const pm = kisa(await s.locator('[data-stk2-hk-o-pencere="onay"]').innerText(), 300);
    await onayGonder(s);
    const mR = await maliH(F.D.h);
    ok("H3E-5b yeni önizlemeyle yeniden onay (pencere «Defter Resmi»): ok; TEK İŞ fişi defter Resmi, TEK cari satırı",
      /Defter Resmi/.test(pm) && (await iletiTur(s)) === "ok" && mR.length === 1 && mR[0].defter === "Resmi" && mR[0].car_n === 1 && (await fisSay(F.D.h)) === 1 && (await carSay(F.D.h)) === 1,
      JSON.stringify(mR));
    // H3E-11 — kesin hakedişte defter fişteki değer; ayar değişse de değişmez.
    await defterAyari("Genel"); await yuklenmeBekle(s); await onizYenile(s, F.D.h);
    const o6 = await oniz(s);
    ok("H3E-11 kesin hakediş: ayar Genel'e döndükten sonra önizleme yine «Resmi» (fişe yazılan değer) + «ayar sonradan değişse de değişmez»; fiş defteri veritabanında Resmi",
      o6 && o6.durum === "kesin" && o6.defter === "Resmi" && /ayar sonradan değişse de değişmez/.test(o6.metin) && (await maliH(F.D.h))[0].defter === "Resmi", JSON.stringify(o6 && { d: o6.durum, df: o6.defter }));
    ok("H3E-D sayfa hatası yok (onay ekranı)", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await defterAyari("Genel"); await kapat(x); }
  // H3E-13 — Tanımlar seçicisi (Yönetici).
  const y = await ac("m3yonetici"); const t = y.sayfa;
  const tanimAc = async () => {
    await t.getByRole("button", { name: "Tanımlar / Ayarlar", exact: true }).first().click(); await bekle(t, 800);
    await t.locator('[data-tanim-sekme="firma"]').first().click(); await bekle(t, 800);
  };
  const secici = () => t.evaluate(() => { const e = document.querySelector("[data-iscilik-defteri]"); if (!e) return null;
    return { deger: e.value, kayitli: e.getAttribute("data-iscilik-defteri-kayitli"), secenek: [...e.options].map((o) => o.value), uyari: (document.querySelector("[data-iscilik-defteri-secilmedi]") || {}).innerText || "" }; });
  try {
    await tanimAc();
    const a = await secici(); await bekle(t, 2500);
    ok("H3E-13a geçerli ayar (Genel) kayıtlı: seçici «Genel», «— seçilmedi —» seçeneği YOK, uyarı yok; yalnız açmak ayarı DEĞİŞTİRMEDİ",
      a && a.deger === "Genel" && a.kayitli === "Genel" && esit(a.secenek, ["Genel", "Resmi", "Muhasebe"]) && !a.uyari && (await defterOku()) === "Genel", JSON.stringify(a));
    await defterAyari(null); await yenile(t); await tanimAc();
    const b = await secici(); await bekle(t, 2500);
    ok("H3E-13b ayar YOK: seçici «— seçilmedi —» (Genel GÖSTERİLMEDİ), seçenek listesinin başında boş değer; uyarı «İşçilik defteri seçilmemiş … hakediş onayı defter seçilene kadar yapılamaz»; ayar kendiliğinden yazılmadı",
      b && b.deger === "" && b.kayitli === "yok" && esit(b.secenek, ["", "Genel", "Resmi", "Muhasebe"]) && /seçilmemiş/.test(b.uyari) && /hakediş onayı/.test(b.uyari) && (await defterOku()) === null, JSON.stringify(b));
    await defterAyari("Kara"); await yenile(t); await tanimAc();
    const k2 = await secici();
    ok("H3E-13c ayar tanınmayan («Kara»): «— seçilmedi —» + uyarıda kayıtlı değer «Kara»; değer DEĞİŞTİRİLMEDİ", k2 && k2.deger === "" && /Kara/.test(k2.uyari) && (await defterOku()) === "Kara", JSON.stringify(k2));
    await t.locator("[data-iscilik-defteri]").selectOption("Resmi");
    let son = null; for (let i = 0; i < 40 && (son = await defterOku()) !== "Resmi"; i++) await bekle(t, 500);
    const k3 = await secici();
    ok("H3E-13d kullanıcı «Resmi» seçti → Tanımlar'a Resmi yazıldı; «— seçilmedi —» seçeneği listeden kalktı", son === "Resmi" && k3 && k3.deger === "Resmi" && !k3.secenek.includes(""), `${son} ${JSON.stringify(k3)}`);
    ok("H3E-13e sayfa hatası yok (Tanımlar)", y.hatalar.length === 0, y.hatalar.join(" | "));
  } finally { await defterAyari("Genel"); await kapat(y); }
}

// ════════ G — GÖZDEN GEÇİRME + RED (H3E-6, H3E-7) ════════
async function g() {
  console.log("\n── G — değişti taslak: red (gerekçeli), gözden geçirme sonrası onay (Ohazir taslak ekranı + Odar)");
  const z = izci();
  const x = await ac("Odar", { mudahale: z.mudahale }); const s = x.sayfa;
  try {
    await modulAc(s); await onaySekme(s);
    const bG1 = await baslik(F.G1.h);
    await hkAc(s, F.G1.h);
    const o1 = await oniz(s);
    await s.locator('[data-stk2="hk-o-reddet"]').click(); await s.waitForSelector('[data-stk2-hk-o-pencere="red"]');
    const bosKapali = await s.locator('[data-stk2="hk-o-red-gonder"]').isDisabled();
    await s.locator("[data-stk2-hk-o-red-gerekce-girdi]").fill("   ");
    const boslukKapali = await s.locator('[data-stk2="hk-o-red-gonder"]').isDisabled();
    ok("H3E-7a red penceresi: gerekçe boş / yalnız boşlukken «Reddet» KAPALI; istek gitmedi", bosKapali && boslukKapali && z.giden.length === 0, `${bosKapali} ${boslukKapali}`);
    const payOnce = await pay(F.G2b.kayit);
    await redGonder(s, "teslim geri alındı; yeniden hazırlanacak");
    const b = await baslik(F.G1.h);
    ok("H3E-6a değişti taslak (teslimi geri alındı; değişti " + bG1.degisti + ") ekranda Onayla yokken (" + !(o1 && o1.onayla) + ") gerekçeyle REDDEDİLDİ: durum reddedildi, gerekçe saklı; fiş / cari yok; satırdaki pay serbest",
      o1 && !o1.onayla && (await iletiTur(s)) === "ok" && b.durum === "reddedildi" && /yeniden hazırlanacak/.test(b.red_gerekce) && (await fisSay(F.G1.h)) === 0 && (await carSay(F.G1.h)) === 0
      && (await pay(F.G1.kayit)) === "0", JSON.stringify({ b, ileti: await ileti(s), payOnce }));
    await yuklenmeBekle(s);
    const o2 = await oniz(s);
    ok("H3E-7b reddedilen önizleme salt okunur: «REDDEDİLDİ», red gerekçesi görünür, Onayla / Reddet yok", o2 && o2.durum === "reddedildi" && /Red gerekçesi/.test(o2.metin) && !o2.onayla && !o2.reddet, JSON.stringify(o2 && o2.durum));
    // G2: gözden geçirmesi eskimiş → Onayla yok; hazırlayan TASLAK ekranından «Gözden geçirdim»; onaylayıcı önizlemeyi yeniler → onaylar.
    await hkAc(s, F.G2.h); const o3 = await oniz(s);
    const hz = await ac("Ohazir"); const h = hz.sayfa;
    try {
      await modulAc(h);
      await h.waitForSelector('[data-stk2-sekme="hhazirla"]', { timeout: 15000 }); await h.locator('[data-stk2-sekme="hhazirla"]').click();
      await h.waitForSelector('[data-stk2-hk="taslak"]', { timeout: 15000 }); await yuklenmeBekle(h);
      await h.locator("[data-stk2-hk-t-kisi]").selectOption(PER.fasonP); await yuklenmeBekle(h);
      for (let i = 0; i < 40 && !(await h.locator(`[data-stk2-hk-t-taslak="${F.G2.h}"]`).count()); i++) await bekle(h, 250);
      await h.locator(`[data-stk2-hk-t-taslak="${F.G2.h}"] [data-stk2="hk-t-sec"]`).click();
      for (let i = 0; i < 40 && !(await h.locator('[data-stk2="hk-gozden"]').count()); i++) await bekle(h, 250);
      const dugme = await h.locator('[data-stk2="hk-gozden"]').count();
      const o = await ileti(h, "taslak");
      await h.locator('[data-stk2="hk-gozden"]').first().click();
      for (let i = 0; i < 60; i++) { await bekle(h, 250); const m = await ileti(h, "taslak"); if (m && m !== o) break; }
      await bekle(h, 600);
      const bb = await baslik(F.G2.h);
      ok("H3E-6b gözden geçirmesi eskimiş taslak (G2): onay ekranında Onayla YOK + gözden geçirme kutusu; hazırlayan «Hakediş taslağı» ekranında «Gözden geçirdim» düğmesini gördü ve bastı → gözden geçirme güncel sürümde",
        o3 && !o3.onayla && o3.gozden && dugme > 0 && (await iletiTur(h, "taslak")) === "ok" && bb.sgg === bb.surum, JSON.stringify({ dugme, bb, m: await ileti(h, "taslak") }));
      ok("H3E-6c hazırlayan ekranında sayfa hatası yok", hz.hatalar.length === 0, hz.hatalar.join(" | "));
    } finally { await kapat(hz); }
    await onizYenile(s, F.G2.h);
    const o4 = await oniz(s);
    await onayPencere(s); await onayGonder(s);
    ok("H3E-6d onaylayıcı «Önizlemeyi yenile» → onaylanabilir, Onayla çizili; onay ok → kesin, TEK İŞ fişi, TEK cari satırı",
      o4 && o4.onaylanabilir === "1" && o4.onayla && (await iletiTur(s)) === "ok" && (await baslik(F.G2.h)).durum === "kesin" && (await fisSay(F.G2.h)) === 1 && (await carSay(F.G2.h)) === 1,
      `${o4 && o4.onaylanabilir} ${await ileti(s)}`);
    ok("H3E-G sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await kapat(x); }
}

// ════════ B — BELİRSİZ: yanıt kaybı / ulaşmadı / yenileme / çevrimdışı (H3E-8, H3E-10) + yetki kaldırma ════════
async function bGrup() {
  console.log("\n── B — onay ve red: yanıt kaybı, ulaşmadı, yenileme, çevrimdışı (Ocevrim); yetki kaldırma (Oyetki)");
  const z = izci();
  const x = await ac("Ocevrim", { mudahale: z.mudahale, kilit: true }); const s = x.sayfa; const ctx = s.context();
  const kilitVar = async () => (await s.locator("[data-cevrimdisi-kilit]").count()) > 0;
  const kilitBekle = async (v) => { for (let n = 0; n < 60 && (await kilitVar()) !== v; n++) await bekle(s, 250); return (await kilitVar()) === v; };
  try {
    await modulAc(s); await onaySekme(s);
    // B0 — çevrimdışı, belirsiz kayıt yokken: pencere açık, gönderim yok.
    await hkAc(s, F.B1.h); await onayPencere(s);
    await ctx.setOffline(true); const k1 = await kilitBekle(true); await bekle(s, 500);
    const dO = await icTikla(s, '[data-stk2="hk-o-onay-gonder"]'); await bekle(s, 1200);
    ok("H3E-10a çevrimdışı: uygulama kilidi indi; onay şeridi «bağlantı yok»; «Onayla ve kesinleştir» kapalı, tetiklense de İSTEK GİTMEDİ, belirsiz kayıt yok, fiş yok",
      k1 && (await s.locator('[data-stk2-hk-cevrimdisi="onay"]').count()) === 1 && dO === "kapali" && z.giden.length === 0 && !(await depoOku(s, OK_)) && (await fisSay(F.B1.h)) === 0, `${k1} ${dO} ${z.giden.length}`);
    await ctx.setOffline(false); await kilitBekle(false); await bekle(s, 800);
    // B1 — ONAY yanıt kaybı: sunucu işledi, yanıt gelmedi.
    if (!(await s.locator('[data-stk2-hk-o-pencere="onay"]').count())) await onayPencere(s);
    z.kip = "kayip"; await onayGonder(s); z.kip = null;
    const b1 = await depoOku(s, OK_); const g1 = z.giden.length;
    const reddetKilit = (await oniz(s) || {}).reddetKapali;
    ok("H3E-8a ONAY YANIT KAYBI: ileti «belirsiz»; istek + gövde tarayıcıda saklı (gönderilenle aynı); şerit kimliği gösterir; Reddet kilitli; sunucu işledi: TEK fiş, TEK cari satırı (ağ katmanının yeniden denemeleri dahil bütün gönderimler AYNI gövde)",
      (await iletiTur(s)) === "belirsiz" && b1 && b1.istek && z.giden.every((r) => r.govde === b1.govde) && (await s.locator(`[data-stk2-hk-belirsiz="onay"][data-stk2-hk-belirsiz-istek="${b1.istek}"]`).count()) === 1
      && reddetKilit && (await fisSay(F.B1.h)) === 1 && (await carSay(F.B1.h)) === 1 && (await istekSay(b1.istek)) === 1, `gönderim ${g1} · ${await ileti(s)}`);
    await yenile(s); await modulAc(s); await onaySekme(s);
    const bY = await depoOku(s, OK_);
    ok("H3E-8b YENİLEME: kayıt aynen, şerit görünür, kendiliğinden gönderim YOK (yazma ve sonuç okuması yok)",
      bY && bY.istek === b1.istek && bY.govde === b1.govde && z.giden.length === g1 && z.sonuc.length === 0 && (await s.locator('[data-stk2-hk-belirsiz="onay"]').count()) === 1, `${z.giden.length} ${z.sonuc.length}`);
    await tikla(s, '[data-stk2="hk-onay-coz"]');
    ok("H3E-8c «Sonucu doğrula»: istek defteri okundu (işlenmiş) → ok, YENİDEN GÖNDERİLMEDİ; TEK fiş, TEK cari satırı; kayıt temizlendi",
      (await iletiTur(s)) === "ok" && z.giden.length === g1 && z.sonuc.length === 1 && (await fisSay(F.B1.h)) === 1 && (await carSay(F.B1.h)) === 1 && !(await depoOku(s, OK_)) && (await baslik(F.B1.h)).durum === "kesin",
      await ileti(s));
    // B2 — ONAY ulaşmadı + çevrimdışıyken doğrulama denemesi + çevrimiçi doğrulama → aynı kimlikle bir kez yazar.
    await hkAc(s, F.B2.h); await onayPencere(s);
    const gk0 = z.giden.length;
    z.kip = "kes"; await onayGonder(s); z.kip = null;
    const b2 = await depoOku(s, OK_); const gk1 = z.giden.length;
    ok("H3E-8d ONAY ULAŞMADI: belirsiz; kayıt saklı; sunucuda fiş YOK; istek defterinde yok", (await iletiTur(s)) === "belirsiz" && b2 && (await fisSay(F.B2.h)) === 0 && (await istekSay(b2.istek)) === 0, await ileti(s));
    await ctx.setOffline(true); await kilitBekle(true); await bekle(s, 500);
    const dc = await icTikla(s, '[data-stk2="hk-onay-coz"]'); await bekle(s, 1000);
    const dr = await icTikla(s, '[data-stk2="hk-o-reddet"]');
    ok("H3E-10b belirsiz kayıt varken çevrimdışı: «Sonucu doğrula» kapalı, tetiklense de istek yok (yazma da sonuç okuması da); Reddet kapalı; kayıt aynen",
      dc === "kapali" && dr !== "acik" && z.giden.length === gk1 && (await depoOku(s, OK_)).istek === b2.istek, `${dc} ${dr}`);
    await ctx.setOffline(false); await kilitBekle(false); await bekle(s, 800);
    const sn0 = z.sonuc.length;
    await tikla(s, '[data-stk2="hk-onay-coz"]');
    ok("H3E-8e çevrimiçi «Sonucu doğrula»: istek defterinde yok → AYNI istek + AYNI gövde bir kez yazıldı; ok; TEK fiş / TEK cari satırı; bütün gönderimler aynı gövde; kayıt temizlendi",
      (await iletiTur(s)) === "ok" && z.sonuc.length === sn0 + 1 && z.giden.length === gk1 + 1 && z.giden.slice(gk0).every((r) => r.govde === b2.govde)
      && (await fisSay(F.B2.h)) === 1 && (await carSay(F.B2.h)) === 1 && (await istekSay(b2.istek)) === 1 && !(await depoOku(s, OK_)), await ileti(s));
    // B3 — RED yanıt kaybı + yenileme + doğrula.
    await hkAc(s, F.B3.h);
    z.kip = "kayip"; await redGonder(s, "yanlış dönem"); z.kip = null;
    const b3 = await depoOku(s, OK_); const g3 = z.giden.length;
    await yenile(s); await modulAc(s); await onaySekme(s);
    const b3y = await depoOku(s, OK_);
    await tikla(s, '[data-stk2="hk-onay-coz"]');
    ok("H3E-8f RED YANIT KAYBI: belirsiz, kayıt saklı; yenilemede aynen; doğrula → ok, yeniden gönderilmedi; hakediş reddedildi (TEK istek kaydı); fiş / cari yok",
      b3 && b3y && b3y.istek === b3.istek && z.giden.length === g3 && (await iletiTur(s)) === "ok" && (await baslik(F.B3.h)).durum === "reddedildi" && (await istekSay(b3.istek)) === 1
      && (await fisSay(F.B3.h)) === 0 && (await carSay(F.B3.h)) === 0 && !(await depoOku(s, OK_)), await ileti(s));
    ok("H3E-B sayfa hatası yok (Ocevrim)", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { z.kip = null; try { await ctx.setOffline(false); } catch (e) { /* */ } await kapat(x); }
  // Yetki kaldırma (Oyetki): ulaşmamış onay → yetki kaldırılır → doğrulama 42501, kayıt korunur → yetki geri → aynı kimlikle tek fiş.
  const zy = izci();
  const xy = await ac("Oyetki", { mudahale: zy.mudahale }); const t = xy.sayfa;
  try {
    await modulAc(t); await onaySekme(t); await hkAc(t, F.Y.h); await onayPencere(t);
    zy.kip = "kes"; await onayGonder(t); zy.kip = null;
    const k = await depoOku(t, OK_); const g0 = zy.giden.length;
    await yetkiAyarla("u-o3-yet", { ...DAR, hakedis: { onayla: false } });
    await tikla(t, '[data-stk2="hk-onay-coz"]');
    const k2 = await depoOku(t, OK_);
    ok("H3E-Y1 yetki KALDIRILDI (hakedis.onayla false): «Sonucu doğrula» → sunucu 42501; ileti ret; kayıt SİLİNMEDİ (aynı istek + gövde); yazma gönderilmedi; fiş yok",
      k && (await iletiTur(t)) === "ret" && /42501|yetki/i.test(await ileti(t)) && k2 && k2.istek === k.istek && k2.govde === k.govde && zy.giden.length === g0 && (await fisSay(F.Y.h)) === 0, await ileti(t));
    await yetkiAyarla("u-o3-yet", DAR);
    await tikla(t, '[data-stk2="hk-onay-coz"]');
    ok("H3E-Y2 yetki GERİ verildi → «Sonucu doğrula» aynı istek + aynı gövdeyle bir kez yazdı: ok; TEK fiş, TEK cari satırı; bütün gönderimler aynı gövde; kayıt temizlendi",
      (await iletiTur(t)) === "ok" && zy.giden.length === g0 + 1 && zy.giden.every((r) => r.govde === k.govde) && (await fisSay(F.Y.h)) === 1 && (await carSay(F.Y.h)) === 1
      && (await istekSay(k.istek)) === 1 && !(await depoOku(t, OK_)), await ileti(t));
    ok("H3E-Y3 sayfa hatası yok (Oyetki)", xy.hatalar.length === 0, xy.hatalar.join(" | "));
  } finally { await yetkiAyarla("u-o3-yet", DAR); await kapat(xy); }
}

// ════════ I — İKİ ONAYLAYICI, İKİ AYRI TARAYICI (H3E-9) ════════
async function iGrup() {
  console.log("\n── I — iki onaylayıcı aynı hakedişi aynı anda onaylar (Odar + Oiki, ayrı tarayıcılar)");
  const za = izci(), zb = izci();
  const xa = await ac("Odar", { mudahale: za.mudahale }); const xb = await ac("Oiki", { mudahale: zb.mudahale });
  const A = xa.sayfa, B = xb.sayfa;
  try {
    for (const s of [A, B]) { await modulAc(s); await onaySekme(s); await hkAc(s, F.I.h); await onayPencere(s); }
    const oa = await ileti(A), ob = await ileti(B);
    await Promise.all([A.locator('[data-stk2="hk-o-onay-gonder"]').click(), B.locator('[data-stk2="hk-o-onay-gonder"]').click()]);
    await Promise.all([sonucBekle(A, oa), sonucBekle(B, ob)]);
    const ta = await iletiTur(A), tb = await iletiTur(B);
    const kodlar = [...za.yanit, ...zb.yanit].map((r) => r.kod).sort();
    ok("H3E-9a iki onaylayıcı aynı anda: biri ok, öteki ret (M2440 ya da M2434 — sunucu kilidi); TEK İŞ fişi, TEK cari satırı; ikisi de birer kez gönderdi",
      [ta, tb].sort().join(",") === "ok,ret" && kodlar.length === 2 && kodlar.includes("200") && (kodlar.includes("M2440") || kodlar.includes("M2434"))
      && (await fisSay(F.I.h)) === 1 && (await carSay(F.I.h)) === 1 && za.giden.length === 1 && zb.giden.length === 1, `${ta}/${tb} ${kodlar} · A: ${await ileti(A)} · B: ${await ileti(B)}`);
    const kaybeden = ta === "ret" ? A : B;
    await yuklenmeBekle(kaybeden);
    const ok2 = await oniz(kaybeden);
    ok("H3E-9b kaybeden ekran önizlemeyi yeniden okudu: «kesin», onay penceresi kapandı, Onayla yok; belirsiz kayıt yok",
      ok2 && ok2.durum === "kesin" && ok2.pencere === null && !ok2.onayla && !(await depoOku(kaybeden, OK_)), JSON.stringify(ok2 && { d: ok2.durum, p: ok2.pencere }));
    ok("H3E-9c sayfa hatası yok (iki tarayıcı)", xa.hatalar.length === 0 && xb.hatalar.length === 0, [...xa.hatalar, ...xb.hatalar].join(" | "));
  } finally { await kapat(xa); await kapat(xb); }
}

// ════════ S — ORTAK CİHAZ: kullanıcı değişimi (H3E-12) ════════
async function sGrup() {
  console.log("\n── S — ortak cihaz: Osahipa'nın belirsiz onayı Osahipb'ye gösterilmez / gönderilmez");
  const z = izci();
  const x = await ac("Osahipa", { mudahale: z.mudahale }); const s = x.sayfa;
  const cikisGiris = async (ad) => {
    await s.evaluate(() => { const b = document.querySelector('[title="Çıkış Yap"]'); if (b) b.click(); });
    await bekle(s, 2500);
    const formVar = (await s.locator('input[type="password"]:visible').count()) > 0;
    await girisYap(s, ad); await bekle(s, 1500);
    return formVar;
  };
  try {
    await modulAc(s); await onaySekme(s); await hkAc(s, F.SA.h); await onayPencere(s);
    z.kip = "kes"; await onayGonder(s); z.kip = null;
    const ka = await depoOku(s, OK_); const g0 = z.giden.length, sn0 = z.sonuc.length;
    ok("H3E-12a Osahipa: ulaşmayan onay → belirsiz kayıt Osahipa'nın kovasında; fiş yok", ka && (await iletiTur(s)) === "belirsiz" && (await fisSay(F.SA.h)) === 0, await ileti(s));
    const form = await cikisGiris("Osahipb");
    await modulAc(s); await onaySekme(s);
    const govde = await s.evaluate(() => document.body.innerText);
    await hkAc(s, F.SA.h);  // Osahipa'nın belirsiz kaldığı taslak: Osahipb'de kilit yok mu (yalnız okuma; yazma gönderilmez)
    const kb = await depoOku(s, OK_);
    const diger = await s.locator("[data-stk2-diger-belirsiz]").count();
    ok("H3E-12b aynı cihazda Osahipb: Osahipa'nın kaydının içeriği (istek kimliği) GÖSTERİLMEDİ, onay şeridi yok, Osahipb'nin kovası boş; açılışta yazma / sonuç isteği gitmedi; yalnız sayı bildirimi (" + diger + ")",
      form && !govde.includes(ka.istek) && (await s.locator('[data-stk2-hk-belirsiz="onay"]').count()) === 0 && !kb && z.giden.length === g0 && z.sonuc.length === sn0, `form ${form} kb ${JSON.stringify(kb)}`);
    // Osahipb kendi işini yapabilir (başkasının kaydı kilit değil): SA'yı DEĞİL, kendi açtığı önizlemede Reddet açık.
    const o = await oniz(s);
    ok("H3E-12c Osahipb'nin onay ekranı kilitli değil (başkasının belirsiz kaydı engel değil): önizlemede düğmeler kilitsiz", o && (o.durum !== "taslak" || !o.reddetKapali), JSON.stringify(o && { d: o.durum, k: o.reddetKapali }));
    await cikisGiris("Osahipa"); await modulAc(s); await onaySekme(s);
    const ka2 = await depoOku(s, OK_);
    await tikla(s, '[data-stk2="hk-onay-coz"]');
    ok("H3E-12d Osahipa'ya dönüş: kayıt aynen, şerit görünür; «Sonucu doğrula» AYNI istek + gövdeyle bir kez yazdı → ok; TEK fiş / TEK cari satırı; Osahipb oturumundan bu kimlikle hiçbir istek gitmedi",
      ka2 && ka2.istek === ka.istek && (await iletiTur(s)) === "ok" && z.giden.length === g0 + 1 && z.giden.every((r) => r.govde === ka.govde) && (await fisSay(F.SA.h)) === 1 && (await carSay(F.SA.h)) === 1
      && !(await depoOku(s, OK_)), await ileti(s));
    ok("H3E-12e sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { await kapat(x); }
}

// ════════ N — 11. tur: birimli miktar, sekme kapat/aç, firma değişimi, çevrimdışı red, cari tarihi, liste = sunucu ════════
async function yeniSekme(x, { mudahale = null } = {}) {   // a4h-ekran.js ikinciSekme ile aynı kurulum (kapı taklidi yok: gerçek sekme kapısı)
  const p = await x.sayfa.context().newPage({ viewport: { width: 1400, height: 950 } });
  await p.addInitScript(() => {
    window.__cevrimdisiSerbest = true; window.__tanimTazelemeSerbest = true; window.__supabaseYenidenDenemeMs = [20, 20, 20]; window.__tanimBasliklariAcik = true;
    window.__receteOnaySerbest = true; window.__eskiYolTeslimSerbest = true; window.__kurulumSihirbaziKapali = true;
    const kutu = {}; window.__depo = kutu;
    window.storage = { async get(a) { if (!(a in kutu)) throw new Error("bulunamadı: " + a); return { key: a, value: kutu[a], shared: true }; },
      async set(a, d) { kutu[a] = String(d); return { key: a, value: String(d), shared: true }; }, async delete(a) { delete kutu[a]; return { key: a, deleted: true, shared: true }; },
      async list(on = "") { return { keys: Object.keys(kutu).filter((k) => k.startsWith(on)), prefix: on, shared: true }; } };
  });
  await p.route("**/rest/v1/rpc/rct_surum**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "9" }));
  await x.k.bagla(p);
  if (mudahale) await mudahale(p, x.k);
  await p.route("**/rest/v1/stk_ayar**", async (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([(await x.k.sorgu("select row_to_json(a) as r from public.stk_ayar a"))[0].r]) }));
  await p.route((u) => u.href.startsWith(O.TEST_KOK + "test.html"), (r) => r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", path: process.env.TEST_HTML }));
  p.__hatalar = []; p.on("pageerror", (e) => p.__hatalar.push(e.message.split("\n")[0]));
  await p.goto(O.TEST_KOK + "test.html");
  await p.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); });
  await p.waitForTimeout(2500);
  return p;
}
async function acikMi(p, enCok = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < enCok) {
    const d = await p.evaluate(() => document.querySelector("[data-sekme-kilidi]") ? "kilitli" : (document.querySelector('input[type="password"]') || document.querySelector("[data-nav]")) ? "acik" : "bos").catch(() => "kapandı");
    if (d === "acik") return true; await p.waitForTimeout(200);
  }
  return false;
}
// Sunucu liste işlevi, ekranı açan kullanıcının kimliğiyle (aynı yetki yolu).
async function sunucuListe(eposta, kapali) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
    await c.query("select set_config('request.headers', $1, true)", [JSON.stringify({ "x-atolye-surum": SURUM })]);
    await c.query("set local role authenticated");
    return (await c.query("select id, grup, durum, surum::text from public.stk2_hakedis_onay_listesi($1::boolean)", [kapali])).rows;
  } finally { await c.query("rollback"); }
}
async function sunucuOniz(eposta, id) {
  await c.query("begin");
  try {
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
    await c.query("set local role authenticated");
    return (await c.query("select public.stk2_hakedis_onay_onizle($1) r", [id])).rows[0].r;
  } finally { await c.query("rollback"); }
}
const GRUP_SIRA = ["onay_bekleyen", "gozden_gecirme_bekliyor", "engelli", "kesin", "reddedildi"];
const gunTr = (d) => String(d).slice(0, 10).split("-").reverse().join(".");

async function nGrup() {
  console.log("\n── N — birimli miktar (karışık birim), sekme kapat/aç, firma değişimi, çevrimdışı red, cari tarihi, liste = sunucu");
  const OD = EP("Odar");
  // N1 — birimli miktar + karışık birim (Odar).
  {
    const z = izci();
    const x = await ac("Odar", { mudahale: z.mudahale }); const s = x.sayfa;
    try {
      await modulAc(s); await onaySekme(s); await hkAc(s, F.BR.h);
      const so = await sunucuOniz(OD, F.BR.h);
      const e = await s.evaluate(() => {
        const r = document.querySelector("[data-stk2-hk-o-onizle]"); if (!r) return null;
        return { satirlar: [...r.querySelectorAll("[data-stk2-hk-o-satir-kayit]")].map((t) => ({ kayit: t.getAttribute("data-stk2-hk-o-satir-kayit"), birim: t.getAttribute("data-stk2-hk-o-birim-id"),
          ad: t.getAttribute("data-stk2-hk-o-birim-ad"), metin: (t.querySelector("[data-stk2-hk-o-miktar-metin]") || {}).innerText || "" })),
          toplam: (r.querySelector("[data-stk2-hk-o-miktar-toplam]") || { getAttribute: () => null }).getAttribute("data-stk2-hk-o-miktar-toplam"),
          toplamMetin: (r.querySelector("[data-stk2-hk-o-miktar-toplam]") || {}).innerText || "" };
      });
      const sinif = Object.fromEntries((await q("select kayit_id, birim_id from stk2_iscilik_sinif where kayit_id = any($1::text[])", [[F.BR.t1.kayit, F.BRt2.kayit]])).map((r) => [r.kayit_id, r.birim_id]));
      const kartSimdi = await d1("select ana_birim_id from urun_stok_ayar where urun_id = $1", [F.BR.urunler[0]]);
      const sunucuTop = JSON.stringify((so.miktar_birimleri || []).map((g) => [g.birim_id, String(g.miktar)]));
      const satirC = e && e.satirlar.find((r) => r.kayit === F.BR.t1.kayit), satirK = e && e.satirlar.find((r) => r.kayit === F.BRt2.kayit);
      ok("H3E-14a satır miktarı birimiyle: «2 Çift» ve «1 Koli»; satırın birim kimliği = teslimde sabitlenen (stk2_iscilik_sinif) birim; ürün kartının ana birimi Çift'e geri alınmış olsa da Koli satırı Koli kaldı",
        satirC && satirK && /^2 Çift$/.test(satirC.metin.trim()) && /^1 Koli$/.test(satirK.metin.trim()) && satirC.birim === sinif[F.BR.t1.kayit] && satirK.birim === sinif[F.BRt2.kayit]
        && satirK.birim === F.BR.koli && kartSimdi === F.BR.cift, JSON.stringify({ e: e && e.satirlar, kartSimdi }));
      ok("H3E-14b toplam satırı birimleri BİRLEŞTİRMEDİ: birim başına ayrı (Çift 2, Koli 1); ekrandaki birim toplamları sunucunun miktar_birimleri dizisiyle aynı; tek «3» toplamı yok",
        e && e.toplam === sunucuTop && (so.miktar_birimleri || []).length === 2 && /2 Çift/.test(e.toplamMetin) && /1 Koli/.test(e.toplamMetin) && !/(^|\D)3(\s|$)/.test(e.toplamMetin),
        `${e && e.toplam} / ${sunucuTop} · «${e && e.toplamMetin}»`);
      await onayPencere(s);
      const pm = kisa(await s.locator("[data-stk2-hk-o-pencere-miktar]").innerText().catch(() => ""), 300);
      const pt = kisa(await s.locator('[data-stk2-hk-o-pencere="onay"]').innerText().catch(() => ""), 900);
      ok("H3E-14c son onay penceresi miktarı birim başına yazar («2 Çift · 1 Koli», «farklı birimler ayrı toplandı») ve cari tarihini onay günü (" + gunTr(F.bugun) + ") gösterir; pencere açılınca istek gitmedi",
        /2 Çift/.test(pm) && /1 Koli/.test(pm) && /ayrı toplandı/.test(pm) && pt.includes(gunTr(F.bugun)) && z.giden.length === 0, `«${pm}»`);
      await onayGonder(s);
      const mh = await maliH(F.BR.h);
      ok("H3E-14d karışık birimli taslak onaylandı: TEK İŞ fişi, TEK cari satırı; tutar satır tutarlarının toplamı (birimler toplanmadı, tutar TL)",
        (await iletiTur(s)) === "ok" && mh.length === 1 && mh[0].car_n === 1 && (await fisSay(F.BR.h)) === 1 && (await carSay(F.BR.h)) === 1, await ileti(s));
      // N5 — cari kayıt tarihi = onay günü (ekran + car_hareket.tarih + mali fiş cari_tarih + onay zamanının İstanbul günü).
      await yuklenmeBekle(s); const ok2 = await oniz(s);
      const t = (await q(`select c.tarih::text c_tarih, m.cari_tarih::text m_tarih, ((h.onay_zamani at time zone 'Europe/Istanbul')::date)::text onay_gunu
        from stk2_hakedis h join stk2_mali_fis m on m.id = h.mali_fis_id join car_hareket c on c.id = m.car_hareket_id where h.id = $1`, [F.BR.h]))[0];
      const k35 = await d1("select count(*)::int from stk2_mali_denetim_v where kural like 'K3-5%'").catch(async () => d1("select count(*)::int from stk2_mali_denetim_v x where x::text like '%K3-5%'"));
      ok("H3E-15a cari kayıt tarihi ONAY GÜNÜ: car_hareket.tarih = mali fiş cari_tarih = onay zamanının İstanbul günü = bugün (" + F.bugun + "); kesin önizlemede aynı gün yazıyor; denetim görünümünde K3-5 satırı yok",
        t && t.c_tarih === F.bugun && t.m_tarih === F.bugun && t.onay_gunu === F.bugun && ok2 && ok2.metin.includes("Cari tarihi: " + gunTr(F.bugun)) && k35 === 0, JSON.stringify({ t, k35 }));
      ok("H3E-14e sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
    } finally { await kapat(x); }
  }
  // N2 — belirsiz onay → sekmeyi KAPAT → aynı tarayıcıda yeni sekme → kayıt korunur → doğrula → tek fiş.
  {
    const z = izci();
    const x = await ac("Odar", { mudahale: z.mudahale }); const s = x.sayfa;
    let B = null;
    try {
      await modulAc(s); await onaySekme(s); await hkAc(s, F.K.h);
      const okm = ((await oniz(s)) || { metin: "" }).metin;
      await onayPencere(s);
      z.kip = "kayip"; await onayGonder(s); z.kip = null;
      const k1 = await depoOku(s, OK_); const g1 = z.giden.length, sn1 = z.sonuc.length;
      ok("H3E-16a tek birimli önizleme «2 Çift»; onay yanıtı kayboldu (sunucu işledi) → belirsiz, kayıt saklı; TEK fiş",
        /2 Çift/.test(okm) && (await iletiTur(s)) === "belirsiz" && k1 && k1.istek && (await fisSay(F.K.h)) === 1, await ileti(s));
      await s.close();
      B = await yeniSekme(x, { mudahale: z.mudahale });
      const acik = await acikMi(B);
      await girisYap(B, "Odar").catch(() => false);
      await modulAc(B); await onaySekme(B);
      const kB = await depoOku(B, OK_);
      const serit = await B.locator(`[data-stk2-hk-belirsiz="onay"][data-stk2-hk-belirsiz-istek="${k1.istek}"]`).count();
      ok("H3E-16b sekme KAPATILIP yeni sekme açıldı: kayıt AYNEN (aynı istek + gövde), şerit görünür; açılışta kendiliğinden gönderim YOK (yazma ve sonuç okuması yok)",
        acik && kB && kB.istek === k1.istek && kB.govde === k1.govde && serit === 1 && z.giden.length === g1 && z.sonuc.length === sn1, `${acik} ${serit} ${z.giden.length - g1}/${z.sonuc.length - sn1}`);
      await tikla(B, '[data-stk2="hk-onay-coz"]');
      ok("H3E-16c yeni sekmede «Sonucu doğrula»: istek defterinden işlenmiş okundu → ok, YENİDEN GÖNDERİLMEDİ; TEK fiş, TEK cari satırı, TEK istek kaydı; kayıt temizlendi",
        (await iletiTur(B)) === "ok" && z.giden.length === g1 && z.sonuc.length === sn1 + 1 && (await fisSay(F.K.h)) === 1 && (await carSay(F.K.h)) === 1 && (await istekSay(k1.istek)) === 1
        && !(await depoOku(B, OK_)), await ileti(B));
      ok("H3E-16d sayfa hatası yok (ilk + yeni sekme)", x.hatalar.length === 0 && B.__hatalar.length === 0, [...x.hatalar, ...B.__hatalar].join(" | "));
    } finally { z.kip = null; await kapat(x); }
  }
  // N3 — belirsiz (ulaşmadı) onay → bu ekranda firma değişimi → içerik yok, gönderim yok → dönüş → kayıt korunur → doğrula → tek fiş.
  {
    const z = izci();
    const x = await ac("Odar", { mudahale: z.mudahale }); const s = x.sayfa;
    const REF = "mqdgucoomgqcvhvgixbl", REF2 = "ikincifirmaxyz12";
    const firma = (r, kod) => s.evaluate(({ r, kod }) => { const f = JSON.parse(localStorage.getItem("firma:secim")); localStorage.setItem("firma:secim", JSON.stringify({ ...f, kod, url: `https://${r}.supabase.co` })); }, { r, kod });
    const uyari = async () => { const l = s.locator("[data-stk2-diger-belirsiz]"); if (!(await l.count())) return { var: false };
      const al = async (n) => Number(await l.getAttribute(n)); return { var: true, baska: await al("data-stk2-diger-baska"), kul: await al("data-stk2-diger-baska-kullanici"), firma: await al("data-stk2-diger-baska-firma") }; };
    try {
      await modulAc(s); await onaySekme(s);
      const f0 = await s.evaluate(() => JSON.parse(localStorage.getItem("firma:secim") || "{}").url || "");
      await hkAc(s, F.FD.h); await onayPencere(s);
      z.kip = "kes"; await onayGonder(s); z.kip = null;
      const k1 = await depoOku(s, OK_); const g1 = z.giden.length, sn1 = z.sonuc.length;
      ok("H3E-17a ulaşmayan onay → belirsiz; kayıt bu firma + kullanıcının kovasında; fiş YOK", (await iletiTur(s)) === "belirsiz" && k1 && k1.istek && (await fisSay(F.FD.h)) === 0 && f0.includes(REF), `${f0} · ${await ileti(s)}`);
      await firma(REF2, "ikinci"); await yenile(s); await modulAc(s); await onaySekme(s);
      const u = await uyari();
      const govde = await s.evaluate(() => document.body.innerText);
      await hkAc(s, F.FD.h); const o = await oniz(s);
      ok("H3E-17b firma değişti (aynı kullanıcı, başka proje kimliği), aynı ekran: ilk firmanın kaydının içeriği (istek kimliği) GÖSTERİLMEDİ, onay şeridi yok, bu firmadaki kova boş; bildirim yalnız sayı (başka firma 1); yazma da sonuç okuması da GİTMEDİ; önizleme kilitsiz",
        u.var && u.firma === 1 && u.kul === 0 && !govde.includes(k1.istek) && (await s.locator('[data-stk2-hk-belirsiz="onay"]').count()) === 0 && !(await depoOku(s, OK_))
        && z.giden.length === g1 && z.sonuc.length === sn1 && o && !o.reddetKapali, JSON.stringify({ u, g: z.giden.length - g1, sn: z.sonuc.length - sn1 }));
      await firma(REF, "nds"); await yenile(s); await modulAc(s); await onaySekme(s);
      const k2 = await depoOku(s, OK_);
      const serit = await s.locator(`[data-stk2-hk-belirsiz="onay"][data-stk2-hk-belirsiz-istek="${k1.istek}"]`).count();
      await tikla(s, '[data-stk2="hk-onay-coz"]');
      ok("H3E-17c sahibine (ilk firma) dönüş: kayıt AYNEN, şerit görünür; «Sonucu doğrula» AYNI istek + gövdeyle bir kez yazdı → ok; TEK fiş, TEK cari satırı; ikinci firmadayken bu kimlikle istek gitmedi",
        k2 && k2.istek === k1.istek && k2.govde === k1.govde && serit === 1 && (await iletiTur(s)) === "ok" && z.giden.length === g1 + 1 && z.giden.every((r) => r.govde === k1.govde)
        && (await fisSay(F.FD.h)) === 1 && (await carSay(F.FD.h)) === 1 && (await istekSay(k1.istek)) === 1 && !(await depoOku(s, OK_)), await ileti(s));
      ok("H3E-17d sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
    } finally { z.kip = null; await kapat(x); }
  }
  // N4 — belirsiz kayıt YOKKEN çevrimdışı Reddet → istek yok (Ocevrim, gerçek çevrimdışı kilidi).
  {
    const z = izci();
    const x = await ac("Ocevrim", { mudahale: z.mudahale, kilit: true }); const s = x.sayfa; const ctx = s.context();
    const kilitBekle = async (v) => { for (let n = 0; n < 60 && ((await s.locator("[data-cevrimdisi-kilit]").count()) > 0) !== v; n++) await bekle(s, 250); return ((await s.locator("[data-cevrimdisi-kilit]").count()) > 0) === v; };
    try {
      await modulAc(s); await onaySekme(s); await hkAc(s, F.RC.h);
      const bos = !(await depoOku(s, OK_));
      await s.locator('[data-stk2="hk-o-reddet"]').click(); await s.waitForSelector('[data-stk2-hk-o-pencere="red"]', { timeout: 5000 });
      await s.locator("[data-stk2-hk-o-red-gerekce-girdi]").fill("çevrimdışı red denemesi");
      await ctx.setOffline(true); const k = await kilitBekle(true); await bekle(s, 500);
      const d1_ = await icTikla(s, '[data-stk2="hk-o-red-gonder"]'); await bekle(s, 1200);
      const d2_ = await icTikla(s, `[data-stk2-hk-o-satir="${F.RC.h}"] [data-stk2="hk-o-satir-reddet"]`); await bekle(s, 600);
      const b = await baslik(F.RC.h);
      ok("H3E-18a belirsiz kayıt YOKKEN çevrimdışı: kilit indi; red penceresindeki «Reddet» kapalı, tetiklense de İSTEK GİTMEDİ (yazma da sonuç okuması da); listedeki «Reddet…» tetiklense de istek yok; belirsiz kayıt yazılmadı; hakediş taslak, gerekçe yok",
        bos && k && d1_ === "kapali" && z.giden.length === 0 && z.sonuc.length === 0 && !(await depoOku(s, OK_)) && b.durum === "taslak" && !b.red_gerekce, `${k} ${d1_} ${d2_} ${z.giden.length}/${z.sonuc.length} ${b.durum}`);
      await ctx.setOffline(false); await kilitBekle(false); await bekle(s, 800);
      ok("H3E-18b çevrimiçine dönüşte kendiliğinden gönderim yok; hakediş hâlâ taslak; sayfa hatası yok",
        z.giden.length === 0 && (await baslik(F.RC.h)).durum === "taslak" && x.hatalar.length === 0, x.hatalar.join(" | "));
    } finally { try { await ctx.setOffline(false); } catch (e) { /* */ } await kapat(x); }
  }
  // N6 — liste grupları = sunucu sonucu (açık ve kapalılar dahil), satır satır.
  {
    const x = await ac("Odar"); const s = x.sayfa;
    try {
      await modulAc(s); await onaySekme(s);
      const ekr = async () => s.evaluate(() => [...document.querySelectorAll("[data-stk2-hk-o-satir]")].map((e) => ({ id: e.getAttribute("data-stk2-hk-o-satir"),
        grup: e.getAttribute("data-stk2-hk-o-satir-grup"), durum: e.getAttribute("data-stk2-hk-o-satir-durum"), surum: e.getAttribute("data-stk2-hk-o-satir-surum") })));
      const sirala = (r) => GRUP_SIRA.flatMap((g) => r.filter((v) => v.grup === g));   // ekran sunucu sırasını grup içinde korur
      const e0 = await ekr(); const s0 = sirala(await sunucuListe(OD, false));
      await s.locator("[data-stk2-hk-o-kapali]").check(); await yuklenmeBekle(s);
      for (let i = 0; i < 40 && (await ekr()).length === e0.length; i++) await bekle(s, 250);
      const e1 = await ekr(); const s1 = sirala(await sunucuListe(OD, true));
      const gruplar = (r) => GRUP_SIRA.map((g) => `${g}:${r.filter((v) => v.grup === g).length}`).join(" ");
      ok("H3E-19a açık liste (p_kapali false): ekrandaki her satır (kimlik, grup, durum, sürüm) ve sırası sunucunun stk2_hakedis_onay_listesi sonucuyla AYNI; kesin / reddedilen yok",
        e0.length > 0 && esit(e0, s0) && !e0.some((r) => r.durum !== "taslak"), `ekran ${gruplar(e0)} · sunucu ${gruplar(s0)}`);
      ok("H3E-19b «Kesin / reddedilenleri de göster» (p_kapali true): ekran sunucuyla satır satır AYNI; kesin grubu dolu, reddedilen grubu dolu (G grubu koştuysa: G1 ve B3 reddedildi); bu sınamada onaylananlar (BR, K, FD) «kesin»de",
        esit(e1, s1) && e1.some((r) => r.grup === "kesin") && (SECIM.includes("G") ? e1.some((r) => r.grup === "reddedildi") : true) && [F.BR.h, F.K.h, F.FD.h].every((h) => (e1.find((r) => r.id === h) || {}).grup === "kesin"),
        `ekran ${gruplar(e1)} · sunucu ${gruplar(s1)}`);
      ok("H3E-19c sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
    } finally { await kapat(x); }
  }
}

(async () => {
  try {
    await kur();
    if (SECIM.includes("Y")) await y();
    if (SECIM.includes("L")) await l();
    if (SECIM.includes("D")) await d();
    if (SECIM.includes("G")) await g();
    if (SECIM.includes("B")) await bGrup();
    if (SECIM.includes("I")) await iGrup();
    if (SECIM.includes("S")) await sGrup();
    if (SECIM.includes("N")) await nGrup();
    const d1v = await q("select * from stk2_a4h_denetim_v"), d2v = await q("select * from stk2_mali_denetim_v");
    const tz = await A3.temizMi(c);
    const cift = await q(`select kaynak_id, count(*) n from stk2_mali_fis group by 1 having count(*) > 1`);
    const ciftCar = await q(`select ek ->> 'hakedisId' h, count(*) n from car_hareket where ek ? 'hakedisId' group by 1 having count(*) > 1`);
    ok("H3E-SON hakediş + mali denetim görünümleri 0 satır; A1–A3 denetimleri temiz; hiçbir hakedişte birden çok mali fiş ya da cari satırı yok",
      !d1v.length && !d2v.length && tz.temiz && !cift.length && !ciftCar.length, `${JSON.stringify(d1v).slice(0, 150)} ${JSON.stringify(d2v).slice(0, 150)} ${tz.temiz ? "" : tz.d.slice(0, 200)} ${JSON.stringify(cift)} ${JSON.stringify(ciftCar)}`);
  } catch (z) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", z && z.stack ? z.stack.split("\n").slice(0, 6).join(" | ") : z); }
  finally { if (c) await c.end(); if (!process.env.A4E_TUT) A3.temizle(); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
