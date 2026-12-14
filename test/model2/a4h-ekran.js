#!/usr/bin/env node
// A4-2E EKRAN SINAMASI (14 Aralık, 4. tur) — «Hakediş taslağı» ve «Ücretlendirme sınıfları» (src/159-stk2-hakedis.jsx). GERÇEK yerel PostgreSQL
// (gercek-pg-kopru) + Chromium. Canlıya bağlanmaz.
// Kullanıcı: "Ekran kabulünde kısmi pay, kuruş kalanı, teslim geri alınınca taslağın değişmesi, iptal, yetki, çevrimdışı ve iki sekme yarışını
// ölç. Taslak hiçbir cari veya mali fiş oluşturmasın." · "Gerçek iki sekmeyle aynı anda yazma sınansın; biri diğerinin kaydını ezmesin."
// Taban: A3 fikstürü (A3_M4=1: D1 + M4) + M4-2 (dilim 2) kurulu. İşçilik kayıtları GERÇEK teslimden doğar (İşi Ver + Teslim Al). Kişi adı yok:
// ustalar fikstürün "Sınama …" kayıtları; kullanıcılar uydurma adlar.
// Gruplar: Y yetki · S sınıf (teslim anı / bugün, bağlam dışı doğrulama) · T taslak (kısmi pay, son parça, kuruş, geri alma → değişti, iptal,
//          parça başı kuralı) · C çevrimdışı + yanıt kaybı · K iki sekme (aynı tarayıcı) · E (5. tur, kabul öncesi) sınıf tanımla / değiştir
//          (bayat ekran M2434) / kaldır, ikinci doğrulama M2439, adım reddi M2436, satır çıkar + yeniden ekle, ekle ve doğrulamada yanıt
//          kaybı + yetkisi sonradan kaldırılan kullanıcı (kayıt korunur, aynı kimlikle tek işlem). Sırayla koşar; aynı anda tek tarayıcı koşusu.
// İKİ SEKME NOTU: uygulama aynı tarayıcıda tek sekmede çalışır (099 sekme kapısı, v1.744.172). K1 bu gerçek düzeni ölçer (ikinci sekme
// kilit ekranında, yazamaz; kapanınca ötekinin belirsiz kaydını görür). K2 kapıyı YALNIZ bu sınamada devre dışı bırakır (kapının kilit adı
// taklit edilir; hakediş deposunun Web Locks kilidi GERÇEK) — kapı bir gün yoksa / aşılırsa iki eşzamanlı sekmenin birbirini ezmediğini ölçer.
// Kullanım: cd test && node derle.js && node paket-test.js && KOPRU_PG=... node model2/a4h-ekran.js [Y,S,T,C,K,E]
process.env.A3_M4 = "1";
const path = require("path");
const { ekranAc, yenile, girisYap, O } = require("../ekran/ortak-ekran.js");
const MO = require("./ortak");
const A3 = require("./a3-sinama");
const { F_, BAS, VER, TES, GERI, malzemeVer, adimlar, PER, KUL: AK, subOf } = A3;
const M42 = path.join(__dirname, "../../stok-v2/model2/M4-2-hakedis-taslak.sql");
const SECIM = (process.argv[2] || "Y,S,T,C,K,E").split(",");
const SURUM = "1.744.917";
let gec = 0, kal = 0; const kalanlar = [];
const kisa = (s, n = 200) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod.split(" ")[0]); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti, 500) : ""}`); };
const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const kume = (s) => String(s || "").split(",").filter(Boolean).sort().join(",");
const derinTutarYok = (s) => s != null && !/"[^"]*(ucret|tutar)[^"]*":/i.test(typeof s === "string" ? s : JSON.stringify(s));

let c, DB; const F = {};
const q = async (sql, p) => (await c.query(sql, p)).rows;
const d1 = async (sql, p) => { const r = (await c.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
let istekNo = 0;
const ist = (on) => `h2e-${on}-${process.pid}-${++istekNo}`;

const G = { goruntuleme: true };
const BEL = { stok: G, uretim: G, cari: G };
const KUL = [
  ["u-h2-hz", "Hkhazir", { ...BEL, hakedis: { hazirla: true }, ucret: { gor: true } }],          // hazırlayıcı (hazırla + ücret görme)
  ["u-h2-yal", "Hkyalniz", { ...BEL, hakedis: { hazirla: true } }],                              // hazırla, ücret görmez → hiçbir hakediş ekranı
  ["u-h2-sy", "Hksinif", { ...BEL, hakedis: { sinif_yonet: true } }],                            // sınıf yöneticisi; hazırlamaz, ücret görmez
  ["u-h2-ug", "Hkucret", { ...BEL, ucret: { gor: true, tanimla: true, tamamla: true, ucretsiz_dogrula: true } }], // bütün ücret yetkileri, hakediş yok
  ["u-h2-iki", "Hkikisi", { ...BEL, hakedis: { hazirla: true, sinif_yonet: true }, ucret: { gor: true } }],     // iki sekme sınaması
  ["u-h2-cev", "Hkcevrim", { ...BEL, hakedis: { hazirla: true }, ucret: { gor: true } }],
  ["u-h2-ek", "Hkek", { ...BEL, hakedis: { hazirla: true, sinif_yonet: true }, ucret: { gor: true } }],          // E grubu (kabul öncesi eksik ölçümler)
];
const YET_EK = { ...BEL, hakedis: { hazirla: true, sinif_yonet: true }, ucret: { gor: true } };
// Kullanıcının yetkisini sunucuda değiştirir (ekran tanımları tazelemez — sınamada kapalı; sunucu GÜNCEL yetkiyi okur).
const yetkiAyarla = (id, y) => q(`update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (select jsonb_agg(case when e ->> 'id' = $1
  then jsonb_set(e, '{yetkiler}', $2::jsonb) else e end) from jsonb_array_elements(veri -> 'kullanicilar') e)) where id = 'tekil'`, [id, JSON.stringify(y)]);
const EP = (ad) => `${ad.toLowerCase()}@atolye.local`;

// Fikstür yazmaları uç işlevlerle, ilgili kullanıcının oturumuyla (yetki kuralları atlanmaz).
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
async function oturumSorgu(eposta, sql, p) {
  await c.query("begin");
  await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", email: eposta, sub: subOf(eposta) })]);
  await c.query("set local role authenticated");
  const r = await MO.deneTx(c, sql, p);
  await c.query("rollback");
  if (!r.ok) throw new Error(`${r.kod} ${r.ileti}`);
  return r.rows;
}
// Cari / mali tabloların içerik özeti: taslak hiçbirine yazmamalı.
async function maliOzet() {
  const t = (await q(`select tablename from pg_tables where schemaname = 'public' and tablename ~ '^(car_|kas_|fis_|cek|muhasebe|odeme|tahsilat)' order by 1`)).map((x) => x.tablename);
  const o = {};
  for (const ad of t) o[ad] = await d1(`select count(*)::text || '/' || md5(coalesce(string_agg(x::text, ',' order by x::text), '')) from public.${ad} x`);
  return o;
}

async function kur() {
  await A3.hazirla();
  MO.psql(A3.FIKS, ["-f", M42]);
  const k = await A3.kopya("h2e"); DB = k.db; c = k.c;
  await q("update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri -> 'kullanicilar') || $1::jsonb) where id = 'tekil'",
    [JSON.stringify(KUL.map(([id, ad, yetkiler]) => ({ id, ad, kullaniciAdi: ad, rol: "Kullanıcı", eposta: EP(ad), yetkiler })))]);
  await q(`update tanimlar set veri = jsonb_set(veri, '{bolumler}', coalesce(veri -> 'bolumler', '[]'::jsonb) || '[{"id":"bol-s1","ad":"Sınama bölümü 1"},{"id":"bol-s2","ad":"Sınama bölümü 2"}]'::jsonb) where id = 'tekil'`);
  // Ücret tanımları (Yönetici): genel kesim 10; kişiye özel (fason tedarikçi) 0,0055 → kuruş kalanı fikstürü.
  await fnU(AK.yon, "stk2_ucret_tanimla", { istek: ist("uct"), kapsam: "genel", adim_turu: "proses", proses_id: "prs-a3-kesim", durum: "ucretli", birim_ucret: 10 });
  await fnU(AK.yon, "stk2_ucret_tanimla", { istek: ist("uct"), kapsam: "genel", adim_turu: "proses", proses_id: "prs-a3-kesim", cari_id: PER.fasonT, durum: "ucretli", birim_ucret: 0.0055 });
  // Sınıflar + bağ (sınıf yöneticisi): u2 parça başı; u1 maaşlı bölüm 1; kesim YALNIZ bölüm 2'ye bağlı → u1'in teslimi çelişkili (bağlam bol-s2).
  const SY = EP("Hksinif");
  await fnU(SY, "stk2_calisan_sinif_tanimla", { istek: ist("csn"), cari_id: PER.u2, sinif: "parca_basi" });
  await fnU(SY, "stk2_calisan_sinif_tanimla", { istek: ist("csn"), cari_id: PER.u1, sinif: "maasli_bolum", bolum_id: "bol-s1" });
  F.bag2 = (await fnU(SY, "stk2_bolum_proses_bagla", { istek: ist("bpb"), bolum_id: "bol-s2", adim_turu: "proses", proses_id: "prs-a3-kesim" })).bag_id;
  for (const u of ["ur-1", "ur-2"]) { const b = await F_.bas(c, BAS(u)); if (!b.ok) throw new Error(`${u} başlatılamadı: ${b.ileti}`); }
  const [A1] = await adimlar(c, "ur-1"); const [B1] = await adimlar(c, "ur-2");
  const ver = async (adim, kisi, n) => {
    const r = await F_.ver(c, VER(adim, kisi, n)); if (!r.ok) throw new Error(`İşi Ver: ${r.ileti}`);
    const at = await d1("select atama_id from stk2_uretim_islem where id = $1", [r.s.islem_id]); await malzemeVer(c, at, n); return at;
  };
  const tes = async (at, n) => {
    const r = await F_.tes(c, TES(at, n)); if (!r.ok) throw new Error(`Teslim: ${r.ileti}`);
    return { islem: r.s.islem_id, id: await d1("select id from stk2_iscilik_kayit where islem_id = $1", [r.s.islem_id]) };
  };
  const atP = await ver(A1, PER.fasonP, 8); F.kP = await tes(atP, 4); F.kP2 = await tes(atP, 2);
  const atT = await ver(A1, PER.fasonT, 4); F.kT = await tes(atT, 4);
  const atU2 = await ver(A1, PER.u2, 4); F.kU2 = await tes(atU2, 2);
  const atU1 = await ver(B1, PER.u1, 2); F.kU1 = await tes(atU1, 1);
  // E grubu: sınıfı TANIMSIZ personelin iki teslimi (doğrulama bekler) — sınıf sonradan ekrandan tanımlanır, teslim eki değişmez.
  const atE = await ver(B1, PER.etiketP, 2); F.kE1 = await tes(atE, 1); F.kE2 = await tes(atE, 1);
  // Kuruş fikstürü: fason tedarikçinin kaydı (4 × 0,0055 = 0,022 → 0,02) iki taslakta 1'er adet (0,01 + 0,01) — kaynak tutar tamamlandı.
  const HZ = EP("Hkhazir");
  const bugun = await d1("select ((now() at time zone 'Europe/Istanbul')::date)::text");
  F.bugun = bugun;
  for (let i = 0; i < 2; i++) {
    const h = (await fnU(HZ, "stk2_hakedis_taslak_ac", { istek: ist("hac"), personel_id: PER.fasonT, donem_bas: bugun, donem_bit: bugun })).hakedis_id;
    await fnU(HZ, "stk2_hakedis_satir_ekle", { istek: ist("hse"), hakedis_id: h, surum: await d1("select surum from stk2_hakedis where id = $1", [h]), kayit_id: F.kT.id, miktar: 1 });
  }
  // Fikstür kendi kendini doğrular (tahmin yok).
  const ek = async (id) => (await q("select sinif, belirsiz_neden, array_to_string(proses_bolumleri, ',') b from stk2_iscilik_sinif where kayit_id = $1", [id]))[0];
  const e = { P: await ek(F.kP.id), U2: await ek(F.kU2.id), U1: await ek(F.kU1.id), E1: await ek(F.kE1.id), E2: await ek(F.kE2.id) };
  const tT = await d1("select trim_scale(tutar)::text from stk2_iscilik_kayit where id = $1", [F.kT.id]);
  if (e.P.sinif !== "fason" || e.U2.sinif !== "parca_basi" || e.U1.sinif !== null || e.U1.belirsiz_neden !== "celiski_bolum_proses" || e.U1.b !== "bol-s2" || tT !== "0.02"
    || e.E1.sinif !== null || !e.E1.belirsiz_neden || e.E2.sinif !== null || !e.E2.belirsiz_neden
    || Number(await d1("select count(*)::int from stk2_calisan_sinif where cari_id = $1", [PER.etiketP])) !== 0)
    throw new Error("fikstür beklenen kayıtları üretmedi: " + JSON.stringify({ e, tT }));
  F.mali0 = await maliOzet();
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
async function sekme(s, k) {
  await s.waitForSelector(`[data-stk2-sekme="${k}"]`, { timeout: 15000 }); await s.locator(`[data-stk2-sekme="${k}"]`).click();
  await s.waitForSelector(`[data-stk2-hk="${{ hhazirla: "taslak", hsinif: "sinif" }[k]}"]`, { timeout: 15000 });
  await yuklenmeBekle(s);
}
const ileti = async (s, g) => { const l = s.locator(`[data-stk2-hk-ileti="${g}"] [data-stk2-ileti-metin]`); return (await l.count()) ? kisa(await l.first().innerText(), 700) : ""; };
const iletiTur = async (s, g) => { const l = s.locator(`[data-stk2-hk-ileti="${g}"] [data-stk2-ileti]`); return (await l.count()) ? l.first().getAttribute("data-stk2-ileti") : ""; };
// 1.744.917: belirsiz kayıt firma + oturum kullanıcısının kovasında (158-stk2-sahip) — sayfanın KENDİ kovası okunur.
const depoOku = (s, a) => s.evaluate((a) => { try { return JSON.parse(localStorage.getItem(((t) => { const o = JSON.parse(localStorage.getItem("atolye:oturum") || "{}"), f = JSON.parse(localStorage.getItem("firma:secim") || "{}"); return t + "@" + (f.demo ? "demo" : ((/^https:\/\/([a-z0-9]{8,40})\.supabase\.co$/.exec(f.url || "") || [])[1] || "varsayilan")) + "/" + (String(o.email || "").trim().toLowerCase() || "oturumsuz"); })(a)) || "null"); } catch (e) { return "OKUNAMADI"; } }, a);
const TK = "stk2:hakedis-taslak-belirsiz", SK = "stk2:hakedis-sinif-belirsiz";
const cagir = (s, ad, govde) => s.evaluate(async ({ ad, govde, SURUM }) => {
  const o = JSON.parse(localStorage.getItem("atolye:oturum"));
  const y = await fetch(`https://yerel.supabase.co/rest/v1/rpc/${ad}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${o.erisim}`, "x-atolye-surum": SURUM },
    body: JSON.stringify(govde) });
  return { durum: y.status, govde: await y.text() };
}, { ad, govde, SURUM });
const kodOf = (r) => (r.durum === 200 ? "200" : ((r.govde.match(/"code"\s*:\s*"([^"]+)"/) || [])[1] || String(r.durum)));
async function sonucBekle(s, g, onceki, enCok = 20000) {
  const t = Date.now();
  while (Date.now() - t < enCok) { await bekle(s, 250); const m = await ileti(s, g); if (m && m !== onceki && !(await okunuyor(s))) break; }
  await bekle(s, 500);
}
const tikla = async (s, g, sec) => { const o = await ileti(s, g); await s.locator(sec).first().click(); await sonucBekle(s, g, o); };
const icTikla = (s, sec) => s.evaluate((qs) => { const b = document.querySelector(qs); if (!b) return "yok"; b.click(); return b.disabled ? "kapali" : "acik"; }, sec);
const YAZ = /\/rest\/v1\/rpc\/stk2_(hakedis_(taslak_ac|satir_ekle|satir_cikar|taslak_iptal|gozden_gecir)|calisan_sinif_(tanimla|kaldir)|bolum_proses_(bagla|kaldir)|iscilik_sinif_dogrula)\b/;
const OKU_ONIZ = /\/rest\/v1\/rpc\/stk2_hakedis_onizle\b/;
const aday = (s, id) => s.locator(`[data-stk2-hk-aday="${id}"]`);
const adayAttr = async (s, id) => s.evaluate((id) => { const e = document.querySelector(`[data-stk2-hk-aday="${id}"]`); if (!e) return null;
  const g = (a) => e.getAttribute(a); return { al: g("data-stk2-hk-aday-alinabilir"), neden: g("data-stk2-hk-aday-neden"), kaynak: g("data-stk2-hk-aday-kaynak"), ayrilan: g("data-stk2-hk-aday-ayrilan"),
    kalan: g("data-stk2-hk-aday-kalan"), bekleyen: g("data-stk2-hk-aday-bekleyen"), durum: (e.querySelector("[data-stk2-hk-aday-durum]") || {}).innerText || "", metin: e.innerText }; }, id);
async function kisiSec(s, kisi) {
  await s.locator("[data-stk2-hk-t-kisi]").selectOption(kisi); await yuklenmeBekle(s);
  await s.locator('[data-stk2="hk-t-adaylar"]').click(); await yuklenmeBekle(s);
  for (let i = 0; i < 40 && !(await s.locator("[data-stk2-hk-adaylar] table, [data-stk2-hk-adaylar] [data-stk2-hk-bos]").count()); i++) await bekle(s, 250);
}
const aktifId = (s) => s.evaluate(() => { const e = document.querySelector("[data-stk2-hk-ayrinti]"); return e ? e.getAttribute("data-stk2-hk-ayrinti") : null; });
async function ayrintiBekle(s, id) { for (let i = 0; i < 60 && (await aktifId(s)) !== id; i++) await bekle(s, 250); await bekle(s, 300); }
async function taslakSec(s, id) { await s.locator(`[data-stk2-hk-t-taslak="${id}"] [data-stk2="hk-t-sec"]`).click(); await ayrintiBekle(s, id); }
// Bir adaya pay: miktar → Önizle → (önizleme kutusu) → Taslağa ekle.
async function onizle(s, id, m) {
  await aday(s, id).locator("[data-stk2-hk-aday-miktar-girdi]").fill(String(m));
  await aday(s, id).locator('[data-stk2="hk-aday-onizle"]').click();
  for (let i = 0; i < 40 && !(await aday(s, id).locator("[data-stk2-hk-onizle], [data-stk2-hk-onizle-hata]").count()); i++) await bekle(s, 200);
  await bekle(s, 200);
  const o = aday(s, id).locator("[data-stk2-hk-onizle]");
  if (!(await o.count())) return { hata: kisa(await aday(s, id).locator("[data-stk2-hk-onizle-hata]").innerText().catch(() => "")) };
  const g = async (a) => o.first().getAttribute(a);
  return { tur: await g("data-stk2-hk-onizle"), tutar: await g("data-stk2-hk-onizle-tutar"), son: await g("data-stk2-hk-onizle-son"), sinir: await g("data-stk2-hk-onizle-sinir"),
    sifir: await g("data-stk2-hk-onizle-sifir"), kalanSonra: await g("data-stk2-hk-onizle-kalan-sonra"), metin: kisa(await o.first().innerText(), 400) };
}
const ekleAcik = async (s, id) => !(await aday(s, id).locator('[data-stk2="hk-aday-ekle"]').isDisabled());
const ekle = async (s, id) => tikla(s, "taslak", `[data-stk2-hk-aday="${id}"] [data-stk2="hk-aday-ekle"]`);
const satirlar = (h) => q("select kayit_id, durum, trim_scale(miktar)::text m, trim_scale(tutar)::text t, son_parca, sinirlandi from stk2_hakedis_satir where hakedis_id = $1 order by olusturma, id", [h]);
const pay = (kayit) => d1(`select coalesce(trim_scale(sum(s.tutar)), 0)::text from stk2_hakedis_satir s join stk2_hakedis h on h.id = s.hakedis_id
  where s.kayit_id = $1 and s.durum = 'gecerli' and h.durum = 'taslak'`, [kayit]);
const sayHk = () => q("select (select count(*)::int from stk2_hakedis) h, (select count(*)::int from stk2_hakedis_satir) s, (select count(*)::int from stk2_calisan_sinif) cs, (select count(*)::int from stk2_bolum_proses) bp, (select count(*)::int from stk2_iscilik_sinif where dogrulama_zamani is not null) dg").then((r) => r[0]);

// ════════ Y — YETKİ: üç yetki birbirini vermez; sekmeler + doğrudan çağrılar (sunucu esas) ════════
async function y() {
  console.log("\n── Y — yetki (Hkyalniz, Hksinif, Hkucret, Hkhazir)");
  const s0 = await sayHk();
  // Doğrudan çağrılar YAZMAMALI: yetkili kullanıcıya da geçersiz yük gider (ters dönem M2420, olmayan kayıt M2433, onceki_id'siz değişiklik M2434);
  // yetkisize 42501 (yetki istek defterinden ve yük denetiminden ÖNCE — H-P16). Her çağrı yeni istek kimliği.
  const tA = () => ({ p: { istek: ist("y"), personel_id: PER.fasonP, donem_bas: F.bugun, donem_bit: "2000-01-01" } });
  const dG = () => ({ p: { istek: ist("y"), kayit_id: "isk-yok", sinif: "parca_basi", gerekce: "yetkisiz deneme" } });
  const sG = () => ({ p: { istek: ist("y"), cari_id: PER.u1, sinif: "parca_basi" } });
  for (const [ad, beklenen] of [["Hkyalniz", { t: false, s: false }], ["Hksinif", { t: false, s: true }], ["Hkucret", { t: false, s: false }], ["Hkhazir", { t: true, s: false }]]) {
    const x = await ac(ad); const s = x.sayfa;
    try {
      await modulAc(s);
      const sv = { t: await sekmeVar(s, "hhazirla"), s: await sekmeVar(s, "hsinif") };
      const r = {
        taslaklar: kodOf(await cagir(s, "stk2_hakedis_taslaklari", { p_personel: null, p_iptal: false })),
        ac: kodOf(await cagir(s, "stk2_hakedis_taslak_ac", tA())),
        adaylar: kodOf(await cagir(s, "stk2_hakedis_adaylari", { p_personel: PER.fasonP, p_bas: F.bugun, p_bit: F.bugun })),
        bekleyen: kodOf(await cagir(s, "stk2_iscilik_sinif_bekleyenler", { p_personel: null })),
        sinifYaz: kodOf(await cagir(s, "stk2_calisan_sinif_tanimla", sG())),
        dogrula: kodOf(await cagir(s, "stk2_iscilik_sinif_dogrula", dG())),
      };
      const ayr = await cagir(s, "stk2_iscilik_sinif_ayrinti", { p_kayit: F.kU1.id });
      if (ad === "Hkyalniz") ok("H2E-Y1 yalnız hakedis.hazirla (ücret görme YOK): «Hakediş taslağı» ve «Ücretlendirme sınıfları» sekmeleri yok; taslak listesi / açma / adaylar ve sınıf uçları doğrudan çağrıda 42501 — hazırla yetkisi ücret görmeyi de sınıf yönetimini de vermez",
        esit(sv, beklenen) && Object.values(r).every((z) => z === "42501") && kodOf(ayr) === "42501", `${JSON.stringify(sv)} ${JSON.stringify(r)} ayr ${kodOf(ayr)}`);
      if (ad === "Hksinif") {
        ok("H2E-Y2b sınıf yöneticisinin doğrudan sınıf çağrıları yetkiden geçer, yük denetimine takılır (onceki_id'siz değişiklik M2434, olmayan kayıt M2433) — yazma yok", r.sinifYaz === "M2434" && r.dogrula === "M2433", JSON.stringify(r));
        await sekme(s, "hsinif");
        const metin = await s.locator('[data-stk2-hk="sinif"]').innerText();
        ok("H2E-Y2 yalnız hakedis.sinif_yonet: «Ücretlendirme sınıfları» var, «Hakediş taslağı» yok; taslak listesi / açma / adaylar 42501 (sınıf yönetimi hazırlamayı vermez); bekleyenler 200; kayıt ayrıntısı 200 ve HİÇBİR düzeyde ücret / tutar alanı yok; sınıf ekranında ₺ yok",
          esit(sv, beklenen) && r.taslaklar === "42501" && r.ac === "42501" && r.adaylar === "42501" && r.bekleyen === "200" && kodOf(ayr) === "200" && derinTutarYok(ayr.govde) && !/₺/.test(metin),
          `${JSON.stringify(sv)} ${JSON.stringify(r)} ayr ${kodOf(ayr)}`);
      }
      if (ad === "Hkucret") ok("H2E-Y3 bütün ücret yetkileri (görme / tanımlama / tamamlama / ücretsiz doğrulama), hakediş anahtarı yok: iki hakediş sekmesi de yok; bütün hakediş ve sınıf uçları 42501 — ücret yetkisi hakediş yetkisi vermez",
        esit(sv, beklenen) && Object.values(r).every((z) => z === "42501") && kodOf(ayr) === "42501", `${JSON.stringify(sv)} ${JSON.stringify(r)}`);
      if (ad === "Hkhazir") ok("H2E-Y4 hazırla + ücret görme: «Hakediş taslağı» var, «Ücretlendirme sınıfları» yok; bekleyenler / sınıf tanımı / doğrulama / kayıt ayrıntısı 42501 — hazırlama sınıf yönetimini vermez; taslak uçları açık (taslak listesi 200; ters dönemli açma yetkiden geçip M2420)",
        esit(sv, beklenen) && r.taslaklar === "200" && r.ac === "M2420" && r.bekleyen === "42501" && r.sinifYaz === "42501" && r.dogrula === "42501" && kodOf(ayr) === "42501", `${JSON.stringify(sv)} ${JSON.stringify(r)} ayr ${kodOf(ayr)}`);
      ok(`H2E-Y5 sayfa hatası yok (${ad})`, x.hatalar.length === 0, x.hatalar.join(" | "));
    } finally { await x.tarayici.close(); await x.k.kapat(); }
  }
  const s1 = await sayHk();
  ok("H2E-Y6 doğrudan çağrıların hiçbiri yazmadı (taslak / satır / sınıf / bağ / doğrulama sayıları aynı)", esit(s1, s0), `${JSON.stringify(s0)} → ${JSON.stringify(s1)}`);
}

// ════════ S — SINIF: teslim anı ↔ bugün ayrı; maaşlı doğrulamada bölüm teslim bağlamından; bağlam dışı yalnız ayrı gerekçe + izle ════════
async function sGrup() {
  console.log("\n── S — ücretlendirme sınıfları (Hksinif): teslim anındaki bağlam, bugünkü bilgi, bağlam dışı doğrulama");
  const giden = [];
  const mudahale = async (s) => { await s.route(YAZ, async (r) => { giden.push(r.request().url().replace(/^.*\/rpc\//, "")); return r.fallback(); }); };
  const x = await ac("Hksinif", { mudahale }); const s = x.sayfa;
  const panel = async () => s.evaluate(() => { const g = (q, a) => { const e = document.querySelector(q); return e ? e.getAttribute(a) : null; };
    return { tSinif: g("[data-stk2-hk-teslim-sinif]", "data-stk2-hk-teslim-sinif"), tCal: g("[data-stk2-hk-teslim-calisan]", "data-stk2-hk-teslim-calisan"),
      tBag: g("[data-stk2-hk-teslim-baglam]", "data-stk2-hk-teslim-baglam"), bSinif: g("[data-stk2-hk-bugun-sinif]", "data-stk2-hk-bugun-sinif"),
      bBag: g("[data-stk2-hk-bugun-baglam]", "data-stk2-hk-bugun-baglam"), disi: g("[data-stk2-hk-baglam-disi]", "data-stk2-hk-baglam-disi"),
      bekDegil: !!document.querySelector("[data-stk2-hk-bekleyen-degil]"), bugunMetin: ((document.querySelector("[data-stk2-hk-bugun-kutu]") || {}).innerText || "") }; });
  const panelAc = async (id) => { await s.locator(`[data-stk2-hk-s3-satir="${id}"] [data-stk2="hk-s3-ac"]`).click(); for (let i = 0; i < 40 && !(await s.locator(`[data-stk2-hk-panel="${id}"]`).count()); i++) await bekle(s, 250); await bekle(s, 600); };
  try {
    await modulAc(s); await sekme(s, "hsinif");
    await s.locator('[data-stk2-hk-alt="bekleyen"]').click(); await yuklenmeBekle(s);
    const satir = await s.locator(`[data-stk2-hk-s3-satir="${F.kU1.id}"]`).count();
    const neden = satir ? await s.locator(`[data-stk2-hk-s3-satir="${F.kU1.id}"]`).getAttribute("data-stk2-hk-s3-neden") : null;
    const bag = satir ? await s.locator(`[data-stk2-hk-s3-satir="${F.kU1.id}"] [data-stk2-hk-s3-teslim-baglam]`).getAttribute("data-stk2-hk-s3-teslim-baglam") : null;
    const digerleri = [await s.locator(`[data-stk2-hk-s3-satir="${F.kU2.id}"]`).count(), await s.locator(`[data-stk2-hk-s3-satir="${F.kP.id}"]`).count()];
    ok("H2E-S1 bekleyenler: maaşlı (bölüm 1) çalışanın, yalnız bölüm 2'ye bağlı proseste teslimi listede — neden celiski_bolum_proses, teslimdeki iş bağlamı «bol-s2»; parça başı çalışanın teslimi ve fason teslim listede DEĞİL (doğrulama gerekmez)",
      satir === 1 && neden === "celiski_bolum_proses" && bag === "bol-s2" && esit(digerleri, [0, 0]), `${satir} ${neden} ${bag} ${digerleri}`);
    await panelAc(F.kU1.id);
    const p1 = await panel();
    ok("H2E-S2 ayrıntı: TESLİM ANI kutusu — sınıf boş, çalışanın teslim anındaki sınıf kaydı maaşlı/bol-s1, prosesin teslim anındaki bölümleri «bol-s2»; BUGÜN kutusu ayrı ve «YALNIZ BİLGİ» başlıklı (bugün de maaşlı, bugün bölümleri «bol-s2»)",
      p1.tSinif === "" && p1.tCal === "maasli_bolum:bol-s1" && p1.tBag === "bol-s2" && p1.bSinif === "maasli_bolum" && p1.bBag === "bol-s2" && /YALNIZ BİLGİ/.test(p1.bugunMetin), JSON.stringify(p1));
    // Bugünkü bağ değişir (UI: kesim bölüm 1'e de bağlanır) → bugün kutusu değişir, teslim anı DEĞİŞMEZ.
    await s.locator('[data-stk2-hk-alt="bag"]').click(); await yuklenmeBekle(s);
    await s.locator("[data-stk2-hk-s2-bolum]").selectOption("bol-s1");
    await s.locator("[data-stk2-hk-s2-proses]").selectOption("prs-a3-kesim");
    await tikla(s, "sinif", '[data-stk2="hk-s2-bagla"]');
    await yuklenmeBekle(s);
    const gs = await s.locator('[data-stk2-hk-s2-grup="proses:prs-a3-kesim"]').getAttribute("data-stk2-hk-s2-gecerli-sayi").catch(() => null);
    F.bag1 = await d1("select id from stk2_bolum_proses where bolum_id = 'bol-s1' and proses_id = 'prs-a3-kesim' and gecersiz_zamani is null");
    ok("H2E-S3 bölüm–proses bağı ekrandan (çoklu): kesim bölüm 1'e de bağlandı → prosese göre görünümde geçerli bağ 2; ileti ok",
      (await iletiTur(s, "sinif")) === "ok" && gs === "2" && !!F.bag1, `${await ileti(s, "sinif")} · ${gs}`);
    await s.locator('[data-stk2-hk-alt="bekleyen"]').click(); await yuklenmeBekle(s);
    await panelAc(F.kU1.id);
    const p2 = await panel();
    const ekBag = await d1("select array_to_string(proses_bolumleri, ',') from stk2_iscilik_sinif where kayit_id = $1", [F.kU1.id]);
    ok("H2E-S4 bağ değişti: BUGÜN kutusu «bol-s1,bol-s2» (yalnız bilgi); TESLİM ANI kutusu hâlâ «bol-s2» ve teslim eki veritabanında değişmedi (bol-s2) — güncel bilgi kendiliğinden yazılmaz",
      kume(p2.bBag) === "bol-s1,bol-s2" && p2.tBag === "bol-s2" && ekBag === "bol-s2", JSON.stringify({ p2, ekBag }));
    // Doğrulama: maaşlı → bölüm seçenekleri NORMALDE yalnız teslim bağlamı; bağlam dışı yalnız işaret + ayrı gerekçe.
    await s.locator("[data-stk2-hk-d-sinif]").selectOption("maasli_bolum"); await bekle(s, 300);
    const secenek = async () => s.evaluate(() => [...document.querySelectorAll("[data-stk2-hk-d-bolum] option")].map((o) => o.value).filter(Boolean));
    const normal = await secenek();
    await s.locator("[data-stk2-hk-d-disi]").check(); await bekle(s, 300);
    const disi = await secenek();
    await s.locator("[data-stk2-hk-d-bolum]").selectOption("bol-s1");
    await s.locator("[data-stk2-hk-d-gerekce]").fill("çalışan bölüm 1'de; teslim bağlamı eksik kaydedilmiş");
    const dugmeGerekcesiz = await s.locator('[data-stk2="hk-d-dogrula"]').isDisabled();
    await s.locator("[data-stk2-hk-d-disi-gerekce]").fill("iş bölüm 1'de yapıldı; bağ teslimden sonra kuruldu");
    const dugmeGerekceli = await s.locator('[data-stk2="hk-d-dogrula"]').isDisabled();
    ok("H2E-S5 maaşlı doğrulama formu: bölüm seçenekleri normalde YALNIZ teslim bağlamı ([bol-s2]); «bağlam dışı» işaretlenince yalnız bağlam dışındakiler ([bol-s1] — bol-s2 yok); bağlam dışı gerekçesi boşken «Doğrula…» kapalı, dolunca açık",
      esit(normal, ["bol-s2"]) && disi.includes("bol-s1") && !disi.includes("bol-s2") && dugmeGerekcesiz && !dugmeGerekceli, `${JSON.stringify(normal)} ${JSON.stringify(disi)} ${dugmeGerekcesiz} ${dugmeGerekceli}`);
    const g0 = giden.length;
    await s.locator('[data-stk2="hk-d-dogrula"]').click(); await bekle(s, 300);
    const onayMetni = (await s.locator("[data-stk2-hk-d-onay]").count()) ? kisa(await s.locator("[data-stk2-hk-d-onay]").innerText(), 300) : "";
    const onayOnce = giden.length === g0;
    await tikla(s, "sinif", '[data-stk2="hk-d-onayla"]');
    const ek = (await q("select sinif, bolum_id, array_to_string(proses_bolumleri, ',') b, dogrulama_zamani is not null d from stk2_iscilik_sinif where kayit_id = $1", [F.kU1.id]))[0];
    const iz = await q("select bolum_id, array_to_string(teslim_proses_bolumleri, ',') t, gerekce from stk2_iscilik_sinif_istisna where kayit_id = $1", [F.kU1.id]);
    ok("H2E-S6 onay kutusu («normal yolla değiştirilemez»; onaydan önce istek yok) → «Onayla ve doğrula» ok: kayıt maaşlı bölüm 1, teslim anındaki bağlam DEĞİŞMEDİ (bol-s2); AYRI bağlam dışı izi: bölüm 1, teslim bağlamı kopyası «bol-s2», gerekçe saklı",
      /normal yolla değiştirilemez/.test(onayMetni) && onayOnce && (await iletiTur(s, "sinif")) === "ok" && ek.sinif === "maasli_bolum" && ek.bolum_id === "bol-s1" && ek.b === "bol-s2" && ek.d
      && iz.length === 1 && iz[0].bolum_id === "bol-s1" && iz[0].t === "bol-s2" && /bağ teslimden sonra kuruldu/.test(iz[0].gerekce), JSON.stringify({ ek, iz, m: await ileti(s, "sinif") }));
    for (let i = 0; i < 20 && !(await s.locator("[data-stk2-hk-bekleyen-degil]").count()); i++) await bekle(s, 250);
    const p3 = await panel();
    ok("H2E-S7 doğrulanmış kayıt: panel «doğrulama beklemiyor» (düzeltme yolu ileride), bağlam dışı izi gösterilir (bol-s1); bekleyen listesinden düştü",
      p3.bekDegil && p3.disi === "bol-s1" && (await s.locator(`[data-stk2-hk-s3-satir="${F.kU1.id}"]`).count()) === 0, JSON.stringify(p3));
    ok("H2E-S8 sınıf ekranı yazmaları yalnız sınıf / bağ uçlarına gitti (bağla + doğrula); sayfa hatası yok",
      esit(giden.map((z) => z.split("?")[0]), ["stk2_bolum_proses_bagla", "stk2_iscilik_sinif_dogrula"]) && x.hatalar.length === 0, `${giden} · ${x.hatalar.join(" | ")}`);
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ T — TASLAK: kısmi pay, son parça, kuruş kalanı, geri alma → değişti, iptal, parça başı kuralı, cari / mali fiş yok ════════
async function t() {
  console.log("\n── T — hakediş taslağı (Hkhazir)");
  const giden = [], oniz = [];
  const mudahale = async (s) => {
    await s.route(YAZ, async (r) => { giden.push(r.request().url().replace(/^.*\/rpc\//, "")); return r.fallback(); });
    await s.route(OKU_ONIZ, async (r) => { oniz.push(1); return r.fallback(); });
  };
  const x = await ac("Hkhazir", { mudahale }); const s = x.sayfa;
  try {
    await modulAc(s); await sekme(s, "hhazirla");
    // T0 — parça başı / maaşlı kuralı (adaylar).
    await kisiSec(s, PER.u2);
    const aU2 = await adayAttr(s, F.kU2.id);
    await kisiSec(s, PER.u1);
    const aU1 = await adayAttr(s, F.kU1.id);
    ok("H2E-T0 parça başı çalışan, prosesi bölümlere bağlı olsa da parça başı: aday alınabilir, sınıf «Parça başı»; maaşlı bölüm işi (bağlam dışı doğrulanmış) aday ama alınamaz — «Maaşlı bölüm işi — bu hakedişe girmez»",
      aU2 && aU2.al === "1" && /Parça başı/.test(aU2.metin) && aU1 && aU1.al === "0" && aU1.neden === "maasli_bolum" && /Maaşlı bölüm işi/.test(aU1.durum), JSON.stringify({ aU2: aU2 && { al: aU2.al }, aU1: aU1 && { al: aU1.al, n: aU1.neden, d: aU1.durum } }));
    // T1 — adaylar (taslak yok): değerler sunucuyla aynı; «Kalanın tamamı» yalnız alanı doldurur.
    await kisiSec(s, PER.fasonP);
    const a0 = await adayAttr(s, F.kP.id);
    const sv = (await oturumSorgu(EP("Hkhazir"), "select kayit_id, tutar, ayrilan_tutar, kalan_tutar, bekleyen from stk2_hakedis_adaylari($1, $2::date, $2::date) where kayit_id = $3", [PER.fasonP, F.bugun, F.kP.id]))[0];
    const g0 = giden.length, o0 = oniz.length;
    await aday(s, F.kP.id).locator('[data-stk2="hk-aday-tamami"]').click(); await bekle(s, 300);
    const doldu = await aday(s, F.kP.id).locator("[data-stk2-hk-aday-miktar-girdi]").inputValue();
    ok("H2E-T1 adaylar (taslak yok): kayıt alınabilir; ekrandaki kaynak / ayrılmış / kalan tutar ve bekleyen miktar uçla birebir (40 / 0 / 40 / 4); «Kalanın tamamı» alanı 4 yaptı, HİÇBİR istek gitmedi (yazma 0, önizleme 0); taslak seçili değilken «Taslağa ekle» kapalı",
      a0 && a0.al === "1" && Number(a0.kaynak) === Number(sv.tutar) && Number(a0.ayrilan) === Number(sv.ayrilan_tutar) && Number(a0.kalan) === Number(sv.kalan_tutar) && Number(a0.bekleyen) === Number(sv.bekleyen)
      && Number(a0.kaynak) === 40 && Number(a0.bekleyen) === 4 && doldu === "4" && giden.length === g0 && oniz.length === o0 && !(await ekleAcik(s, F.kP.id)), JSON.stringify({ a0: a0 && { k: a0.kaynak, a: a0.ayrilan, l: a0.kalan, b: a0.bekleyen }, sv, doldu }));
    // T2 — taslak aç.
    await tikla(s, "taslak", '[data-stk2="hk-t-ac"]');
    const h1 = await d1("select id from stk2_hakedis where personel_id = $1 and durum = 'taslak' order by olusturma desc limit 1", [PER.fasonP]);
    await ayrintiBekle(s, h1);
    ok("H2E-T2 «Taslak aç» ok → yeni taslak seçili, ayrıntıda 0 etkin satır, toplam 0", (await iletiTur(s, "taslak")) === "ok" && (await aktifId(s)) === h1
      && (await s.locator("[data-stk2-hk-ayrinti]").getAttribute("data-stk2-hk-ayrinti-toplam")) === "0", await ileti(s, "taslak"));
    // T3 — kısmi pay: 1 / 4.
    const o1 = await onizle(s, F.kP.id, "1");
    const acik1 = await ekleAcik(s, F.kP.id);
    await aday(s, F.kP.id).locator("[data-stk2-hk-aday-miktar-girdi]").fill("2"); await bekle(s, 200);
    const kapali2 = !(await ekleAcik(s, F.kP.id));
    await aday(s, F.kP.id).locator("[data-stk2-hk-aday-miktar-girdi]").fill("1"); await bekle(s, 200);
    const gY = giden.length;
    await ekle(s, F.kP.id);
    const st1 = await satirlar(h1);
    await yuklenmeBekle(s);
    const a1 = await adayAttr(s, F.kP.id);
    const satirEk = await s.locator(`[data-stk2-hk-satir-kayit="${F.kP.id}"]`).first().getAttribute("data-stk2-hk-satir-tutar").catch(() => null);
    ok("H2E-T3 KISMİ PAY: önizleme 1 adet → 10 (son parça değil, kalan 40 → 30); «Taslağa ekle» yalnız önizlenen miktarla açık (2 yazınca kapandı); ekle → TEK istek, satır 1 adet / 10; ekranda satır tutarı 10; aday: ayrılmış 10, kalan 30, bekleyen 3",
      Number(o1.tutar) === 10 && o1.son === "0" && Number(o1.kalanSonra) === 30 && acik1 && kapali2 && giden.length === gY + 1 && (await iletiTur(s, "taslak")) === "ok"
      && esit(st1, [{ kayit_id: F.kP.id, durum: "gecerli", m: "1", t: "10", son_parca: false, sinirlandi: false }]) && Number(satirEk) === 10
      && Number(a1.ayrilan) === 10 && Number(a1.kalan) === 30 && Number(a1.bekleyen) === 3, JSON.stringify({ o1, acik1, kapali2, st1, satirEk, a1: a1 && { a: a1.ayrilan, l: a1.kalan, b: a1.bekleyen } }));
    // T4 — ikinci taslak: kalanın tamamı (3) → son parça kalanı alır (30); Σ = kaynak.
    await tikla(s, "taslak", '[data-stk2="hk-t-ac"]');
    const h2 = await d1("select id from stk2_hakedis where personel_id = $1 and durum = 'taslak' and id <> $2 order by olusturma desc limit 1", [PER.fasonP, h1]);
    await ayrintiBekle(s, h2);
    await aday(s, F.kP.id).locator('[data-stk2="hk-aday-tamami"]').click();
    await aday(s, F.kP.id).locator('[data-stk2="hk-aday-onizle"]').click(); await bekle(s, 800);
    const o2 = { tutar: await aday(s, F.kP.id).locator("[data-stk2-hk-onizle]").getAttribute("data-stk2-hk-onizle-tutar"), son: await aday(s, F.kP.id).locator("[data-stk2-hk-onizle]").getAttribute("data-stk2-hk-onizle-son"),
      isaret: await aday(s, F.kP.id).locator('[data-stk2-hk-isaret="son"]').count() };
    await ekle(s, F.kP.id); await yuklenmeBekle(s);
    const a2 = await adayAttr(s, F.kP.id);
    ok("H2E-T4 SON PARÇA: kalanın tamamı (3) önizleme 30, «son parça» işareti; ekle → Σ kayıt payı = 40 = kaynak; aday artık alınamaz, «tamamı taslaklarda»",
      Number(o2.tutar) === 30 && o2.son === "1" && o2.isaret === 1 && (await iletiTur(s, "taslak")) === "ok" && (await pay(F.kP.id)) === "40" && a2.al === "0" && /tamamı taslaklarda/.test(a2.durum),
      JSON.stringify({ o2, pay: await pay(F.kP.id), a2: a2 && { al: a2.al, d: a2.durum } }));
    // T5 — kuruş kalanı (fason tedarikçi: kaynak 0,02; iki taslakta 0,01 + 0,01).
    await kisiSec(s, PER.fasonT);
    const aT = await adayAttr(s, F.kT.id);
    await tikla(s, "taslak", '[data-stk2="hk-t-ac"]');
    const h3 = await d1("select id from stk2_hakedis where personel_id = $1 and durum = 'taslak' order by olusturma desc limit 1", [PER.fasonT]);
    await ayrintiBekle(s, h3);
    const o3 = await onizle(s, F.kT.id, "1");
    await ekle(s, F.kT.id);
    await bekle(s, 600);
    const kurusHucre = await s.locator(`[data-stk2-hk-satir-kayit="${F.kT.id}"] [data-stk2-hk-kurus]`).count();
    const satirMetni = (await s.locator(`[data-stk2-hk-satir-kayit="${F.kT.id}"]`).count()) ? kisa(await s.locator(`[data-stk2-hk-satir-kayit="${F.kT.id}"]`).first().innerText(), 300) : "";
    const st3 = await satirlar(h3);
    ok("H2E-T5 KURUŞ KALANI: aday kaynak 0,02 / ayrılmış 0,02 / kalan 0 / bekleyen 2 — yine alınabilir; önizleme 0,00 «kuruş kalanı», «kalanla sınırlandı», nedeni kurus_kalan_sifir; eklenen satır ekranda «0,00 ₺ — kuruş kalanı» — HİÇBİR yerde «ücretsiz» yazmaz; Σ 0,02 = kaynak",
      Number(aT.kaynak) === 0.02 && Number(aT.ayrilan) === 0.02 && Number(aT.kalan) === 0 && Number(aT.bekleyen) === 2 && aT.al === "1"
      && Number(o3.tutar) === 0 && o3.sinir === "1" && o3.sifir === "kurus_kalan_sifir" && /kuruş kalanı/.test(o3.metin) && !/ücretsiz/i.test(o3.metin)
      && kurusHucre === 1 && !/ücretsiz/i.test(satirMetni) && esit(st3.map((z) => [z.t, z.sinirlandi]), [["0", true]]) && (await pay(F.kT.id)) === "0.02",
      JSON.stringify({ aT: aT && { k: aT.kaynak, a: aT.ayrilan, l: aT.kalan, b: aT.bekleyen }, o3, kurusHucre, satirMetni, st3 }));
    // T6 — teslim geri alınınca taslak değişir: kP2 (2 × 10) ilk taslağa eklenir, sonra teslim geri alınır.
    await kisiSec(s, PER.fasonP);
    await taslakSec(s, h1);
    await onizle(s, F.kP2.id, "2"); await ekle(s, F.kP2.id);
    const once = await d1("select trim_scale(sum(tutar))::text from stk2_hakedis_satir where hakedis_id = $1 and durum = 'gecerli'", [h1]);
    const g = await F_.geri(c, GERI(F.kP2.islem)); if (!g.ok) throw new Error("geri al: " + g.ileti);
    await yenile(s); await modulAc(s); await sekme(s, "hhazirla"); await kisiSec(s, PER.fasonP);
    const listeDeg = await s.locator(`[data-stk2-hk-t-taslak="${h1}"]`).getAttribute("data-stk2-hk-t-degisti").catch(() => null);
    const listeIsaret = await s.locator(`[data-stk2-hk-t-taslak="${h1}"] [data-stk2-hk-t-degisti-isaret]`).count();
    await taslakSec(s, h1);
    const degSerit = await s.locator(`[data-stk2-hk-degisti="${h1}"]`).count();
    const dus = await s.locator(`[data-stk2-hk-satir-kayit="${F.kP2.id}"]`).getAttribute("data-stk2-hk-satir-durum").catch(() => null);
    const etkin = await s.locator("[data-stk2-hk-etkin-sayi]").getAttribute("data-stk2-hk-etkin-sayi");
    const cikmis = await s.locator("[data-stk2-hk-cikmis-sayi]").getAttribute("data-stk2-hk-cikmis-sayi").catch(() => null);
    const toplam = await s.locator("[data-stk2-hk-ayrinti]").getAttribute("data-stk2-hk-ayrinti-toplam");
    const adayYok = await aday(s, F.kP2.id).count();
    ok("H2E-T6 TESLİM GERİ ALINDI: taslak listesinde «değişti — yeniden gözden geçirin» işareti; ayrıntıda değişti şeridi; geri alınan teslimin satırı «Çıkmış satırlar»da durum «dustu»; etkin 1, çıkmış 1; toplam 30 → 10; geri alınan teslim aday listesinde yok",
      once === "30" && listeDeg === "1" && listeIsaret === 1 && degSerit === 1 && dus === "dustu" && etkin === "1" && cikmis === "1" && Number(toplam) === 10 && adayYok === 0,
      JSON.stringify({ once, listeDeg, listeIsaret, degSerit, dus, etkin, cikmis, toplam, adayYok }));
    await tikla(s, "taslak", '[data-stk2="hk-gozden"]');
    const b1 = (await q("select degisti, surum from stk2_hakedis where id = $1", [h1]))[0];
    const iz = await s.locator('[data-stk2-hk-iz="gozden_gecir"]').count();
    ok("H2E-T7 «Gözden geçirdim» ok → değişti işareti kalktı (veritabanı + ekran), izde gözden_gecir",
      (await iletiTur(s, "taslak")) === "ok" && b1.degisti === false && (await s.locator(`[data-stk2-hk-degisti="${h1}"]`).count()) === 0 && iz >= 1, `${await ileti(s, "taslak")} · ${JSON.stringify(b1)} · iz ${iz}`);
    // T8 — taslak iptali: ikinci taslak (kP 3 → 30).
    await taslakSec(s, h2);
    await s.locator('[data-stk2="hk-iptal"]').click(); await bekle(s, 300);
    const onayKapali = await s.locator('[data-stk2="hk-iptal-onay"]').isDisabled();
    await s.locator("[data-stk2-hk-iptal-gerekce]").fill("dönem yeniden hazırlanacak");
    await tikla(s, "taslak", '[data-stk2="hk-iptal-onay"]');
    await yuklenmeBekle(s);
    const b2 = (await q("select durum, iptal_gerekce from stk2_hakedis where id = $1", [h2]))[0];
    const a3 = await adayAttr(s, F.kP.id);
    const listede = await s.locator(`[data-stk2-hk-t-taslak="${h2}"]`).count();
    await s.locator("[data-stk2-hk-t-iptal-goster]").check(); await yuklenmeBekle(s);
    const iptalListe = await s.locator(`[data-stk2-hk-t-taslak="${h2}"]`).getAttribute("data-stk2-hk-t-durum").catch(() => null);
    await taslakSec(s, h2);
    const salt = { durum: await s.locator("[data-stk2-hk-ayrinti]").getAttribute("data-stk2-hk-ayrinti-durum"), dugme: await s.locator('[data-stk2-hk-ayrinti] [data-stk2="hk-cikar"], [data-stk2-hk-ayrinti] [data-stk2="hk-iptal"], [data-stk2-hk-ayrinti] [data-stk2="hk-gozden"]').count() };
    ok("H2E-T8 İPTAL: gerekçesizken «İptal et» kapalı; gerekçeli iptal ok → taslak iptal (gerekçe saklı); payı serbest kaldı: Σ 10, aday yeniden alınabilir (bekleyen 3, kalan 30); açık listede yok, «iptal edilenleri de göster» ile durum iptal; iptal taslak salt okunur (yazma düğmesi 0)",
      onayKapali && (await iletiTur(s, "taslak")) === "ok" && b2.durum === "iptal" && b2.iptal_gerekce === "dönem yeniden hazırlanacak" && (await pay(F.kP.id)) === "10"
      && a3.al === "1" && Number(a3.bekleyen) === 3 && Number(a3.kalan) === 30 && listede === 0 && iptalListe === "iptal" && salt.durum === "iptal" && salt.dugme === 0,
      JSON.stringify({ onayKapali, b2, pay: await pay(F.kP.id), a3: a3 && { al: a3.al, b: a3.bekleyen, l: a3.kalan }, listede, iptalListe, salt }));
    const yazmalar = [...new Set(giden.map((z) => z.split("?")[0]))].sort();
    ok("H2E-T9 taslak ekranının bütün yazmaları yalnız hakediş uçlarına gitti (taslak aç / satır ekle / gözden geçir / iptal); sınıf / ücret / cari ucu çağrılmadı; cari ve mali tabloların içeriği DEĞİŞMEDİ; sayfa hatası yok",
      esit(yazmalar, ["stk2_hakedis_gozden_gecir", "stk2_hakedis_satir_ekle", "stk2_hakedis_taslak_ac", "stk2_hakedis_taslak_iptal"]) && esit(await maliOzet(), F.mali0) && x.hatalar.length === 0,
      `${yazmalar} · ${x.hatalar.join(" | ")}`);
    F.h1 = h1;
  } finally { await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ C — ÇEVRİMDIŞI (uygulama kilidi açık) + YANIT KAYBI ════════
async function cev() {
  console.log("\n── C — çevrimdışı + yanıt kaybı (Hkcevrim)");
  let kip = null; const giden = [];
  const mudahale = async (s, k) => {
    await s.route(YAZ, async (r) => {
      giden.push(r.request().postData());
      if (kip === "kayip") { await k.__yanitla(r.request()); return r.abort("connectionreset"); }
      if (kip === "kes") return r.abort("connectionreset");
      return r.fallback();
    });
  };
  const x = await ac("Hkcevrim", { mudahale, kilit: true }); const s = x.sayfa; const ctx = s.context();
  const kilitVar = async () => (await s.locator("[data-cevrimdisi-kilit]").count()) > 0;
  const kilitBekle = async (v) => { for (let n = 0; n < 60 && (await kilitVar()) !== v; n++) await bekle(s, 250); return (await kilitVar()) === v; };
  const taslakSay = () => d1("select count(*)::int from stk2_hakedis where personel_id = $1", [PER.u2]);
  try {
    await modulAc(s); await sekme(s, "hhazirla"); await kisiSec(s, PER.u2);
    const n0 = await taslakSay();
    await ctx.setOffline(true); const k1 = await kilitBekle(true); await bekle(s, 400);
    const d = await icTikla(s, '[data-stk2="hk-t-ac"]'); await bekle(s, 1200);
    ok("H2E-C1 çevrimdışı: uygulama kilidi indi; hakediş şeridi «bağlantı yok»; «Taslak aç» kapalı, tetiklense de İSTEK GİTMEDİ, belirsiz kaydı oluşmadı, taslak yok",
      k1 && (await s.locator('[data-stk2-hk-cevrimdisi="taslak"]').count()) === 1 && d === "kapali" && giden.length === 0 && !(await depoOku(s, TK)) && (await taslakSay()) === n0, `${k1} ${d} ${giden.length}`);
    await ctx.setOffline(false); await kilitBekle(false); await bekle(s, 600);
    // Yanıt kaybı: sunucu işledi, yanıt gelmedi.
    kip = "kayip";
    await tikla(s, "taslak", '[data-stk2="hk-t-ac"]');
    kip = null;
    const b = await depoOku(s, TK);
    const kilitli = await s.locator('[data-stk2="hk-t-ac"]').isDisabled();
    const serit = await s.locator(`[data-stk2-hk-belirsiz="taslak"][data-stk2-hk-belirsiz-istek="${b && b.istek}"]`).count();
    // Uygulamanın ortak ağ katmanı bağlantı hatasında aynı isteği 3 kez yeniden dener (1.724.1): gönderim sayısı 1'den fazla olabilir,
    // ölçülen şey hepsinin AYNI istek + AYNI gövde olması ve sunucuda TEK kayıt.
    const gC2 = giden.length;
    ok("H2E-C2 YANIT KAYBI: «belirsiz» iletisi; istek + gövde tarayıcıda saklı (gönderilen gövdeyle aynı); şerit saklı kimliği gösterir; «Taslak aç» kilitli; sunucu işledi (1 taslak; ağ katmanının yeniden denemeleri dahil bütün gönderimler AYNI gövde)",
      (await iletiTur(s, "taslak")) === "belirsiz" && b && gC2 >= 1 && giden.every((g) => g === b.govde) && serit === 1 && kilitli && (await taslakSay()) === n0 + 1
      && Number(await d1("select count(*)::int from stk2_hakedis where istek = $1", [b.istek])) === 1, `${await ileti(s, "taslak")} · gönderim ${gC2}`);
    await ctx.setOffline(true); await kilitBekle(true); await bekle(s, 400);
    const dc = await icTikla(s, '[data-stk2="hk-taslak-coz"]'); await bekle(s, 1000);
    const bC = await depoOku(s, TK);
    ok("H2E-C3 belirsiz varken çevrimdışı: «Sonucu doğrula» kapalı, tetiklense de istek yok; saklı kayıt aynen", dc === "kapali" && giden.length === gC2 && bC && bC.istek === b.istek && bC.govde === b.govde, dc);
    await ctx.setOffline(false); await kilitBekle(false);
    await yenile(s); await modulAc(s); await sekme(s, "hhazirla");
    const bY = await depoOku(s, TK);
    ok("H2E-C4 yenileme sonrası kayıt aynen, şerit görünür, kendiliğinden gönderim YOK", bY && bY.istek === b.istek && giden.length === gC2 && (await s.locator('[data-stk2-hk-belirsiz="taslak"]').count()) === 1, `${giden.length}`);
    await tikla(s, "taslak", '[data-stk2="hk-taslak-coz"]');
    const istekSay = Number(await d1("select count(*)::int from stk2_hakedis where istek = $1", [b.istek]));
    ok("H2E-C5 «Sonucu doğrula»: istek defteri okundu (işlenmiş) → ok, YENİDEN GÖNDERİLMEDİ (yazma gönderimi C2'den beri değişmedi); bu kimlikle TEK taslak; belirsiz kayıt temizlendi",
      (await iletiTur(s, "taslak")) === "ok" && giden.length === gC2 && istekSay === 1 && (await taslakSay()) === n0 + 1 && !(await depoOku(s, TK)), `${await ileti(s, "taslak")} · ${istekSay}`);
    // Ulaşmadı: istek sunucuya hiç varmadı → doğrulamada aynı istek + aynı gövde bir kez yazılır.
    // C4'teki yenilemeden sonra çalışan seçimi sıfırlandı (kalıcı değil) — yeniden seç.
    await kisiSec(s, PER.u2);
    kip = "kes";
    await tikla(s, "taslak", '[data-stk2="hk-t-ac"]');
    kip = null;
    const b2 = await depoOku(s, TK);
    const n2 = await taslakSay();
    const gKes = giden.length;
    await tikla(s, "taslak", '[data-stk2="hk-taslak-coz"]');
    ok("H2E-C6 ULAŞMADI: belirsiz, sunucuda yok; «Sonucu doğrula» istek defterinde bulamadı → AYNI istek + AYNI gövdeyle bir kez yazdı (kesilen gönderimler + doğrulamadaki TEK gönderim, hepsi aynı gövde); TEK taslak; kayıt temizlendi",
      b2 && n2 === n0 + 1 && gKes > gC2 && giden.length === gKes + 1 && giden.slice(gC2).every((g) => g === b2.govde) && (await iletiTur(s, "taslak")) === "ok"
      && Number(await d1("select count(*)::int from stk2_hakedis where istek = $1", [b2.istek])) === 1 && (await taslakSay()) === n0 + 2 && !(await depoOku(s, TK)), `${giden.length} · ${await ileti(s, "taslak")}`);
    ok("H2E-C7 sayfa hatası yok", x.hatalar.length === 0, x.hatalar.join(" | "));
  } finally { kip = null; try { await ctx.setOffline(false); } catch (z) { /* */ } await x.tarayici.close(); await x.k.kapat(); }
}

// ════════ K — İKİ SEKME (aynı tarayıcı) ════════
const KAPI_TAKLIT = () => {
  // YALNIZ sınama: 099 sekme kapısının kilidi her sekmeye verilir (iki sekme aynı anda çalışsın). Başka adlar (hakediş deposunun kilitleri) GERÇEK servise gider.
  const L = navigator.locks; const orj = L.request.bind(L);
  L.request = function (ad, a, b) { if (ad === "atolye-erp-tek-sekme") { const cb = typeof a === "function" ? a : b; return Promise.resolve(cb({ name: ad, mode: "exclusive" })); } return b === undefined ? orj(ad, a) : orj(ad, a, b); };   // 2 bağımsız değişkenli çağrı 2 ile iletilir (3. undefined → TypeError, kilitsiz yola düşerdi)
};
async function ikinciSekme(x, ad, { kapiTaklit = false, mudahale = null } = {}) {
  const p = await x.sayfa.context().newPage({ viewport: { width: 1400, height: 950 } });
  await p.addInitScript(() => {
    window.__cevrimdisiSerbest = true; window.__tanimTazelemeSerbest = true; window.__supabaseYenidenDenemeMs = [20, 20, 20]; window.__tanimBasliklariAcik = true;
    window.__receteOnaySerbest = true; window.__eskiYolTeslimSerbest = true; window.__kurulumSihirbaziKapali = true;
    const kutu = {}; window.__depo = kutu;
    window.storage = { async get(a) { if (!(a in kutu)) throw new Error("bulunamadı: " + a); return { key: a, value: kutu[a], shared: true }; },
      async set(a, d) { kutu[a] = String(d); return { key: a, value: String(d), shared: true }; }, async delete(a) { delete kutu[a]; return { key: a, deleted: true, shared: true }; },
      async list(on = "") { return { keys: Object.keys(kutu).filter((k) => k.startsWith(on)), prefix: on, shared: true }; } };
  });
  if (kapiTaklit) await p.addInitScript(KAPI_TAKLIT);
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
async function k() {
  console.log("\n── K — iki sekme (aynı tarayıcı, aynı yerel depo)");
  // K1 — GERÇEK düzen: sekme kapısı açık.
  {
    let kip = null; const gidenA = [], gidenB = [];
    const mA = async (s, kk) => { await s.route(YAZ, async (r) => { gidenA.push(r.request().postData()); if (kip === "kayip") { await kk.__yanitla(r.request()); return r.abort("connectionreset"); } return r.fallback(); }); };
    const mB = async (s) => { await s.route(/\/rest\/v1\/rpc\/stk2_/, async (r) => { gidenB.push(r.request().url()); return r.fallback(); }); };
    const x = await ac("Hkhazir", { mudahale: mA }); const A = x.sayfa;
    let B = null;
    try {
      await modulAc(A); await sekme(A, "hhazirla"); await kisiSec(A, PER.u2);
      kip = "kayip"; await tikla(A, "taslak", '[data-stk2="hk-t-ac"]'); kip = null;
      const bA = await depoOku(A, TK);
      B = await ikinciSekme(x, "Hkhazir", { mudahale: mB });
      const kilitB = (await B.locator("[data-sekme-kilidi]").count()) === 1;
      const bNav = await B.locator("[data-nav]").count();
      ok("H2E-K1 gerçek düzen: A sekmesinde sonucu belirsiz taslak işlemi var; aynı tarayıcıda açılan B sekmesi «Uygulama başka bir sekmede açık» ekranında — uygulama başlamadı (menü 0), B'den hiçbir hakediş isteği gitmedi",
        (await iletiTur(A, "taslak")) === "belirsiz" && bA && kilitB && bNav === 0 && gidenB.length === 0, `kilit ${kilitB} menü ${bNav} B istek ${gidenB.length}`);
      await A.close();
      const acildi = await acikMi(B);
      await girisYap(B, "Hkhazir");
      await modulAc(B); await sekme(B, "hhazirla");
      const bB = await depoOku(B, TK);
      const seritB = await B.locator(`[data-stk2-hk-belirsiz="taslak"][data-stk2-hk-belirsiz-istek="${bA.istek}"]`).count();
      const kilitliB = await B.locator('[data-stk2="hk-t-ac"]').isDisabled();
      await tikla(B, "taslak", '[data-stk2="hk-taslak-coz"]');
      const say = Number(await d1("select count(*)::int from stk2_hakedis where istek = $1", [bA.istek]));
      ok("H2E-K2 A kapanınca B kendiliğinden açıldı; A'nın belirsiz kaydı B'de AYNEN (aynı kimlik + gövde) görünür ve B'nin yazmalarını kilitler; B'de «Sonucu doğrula» istek defterinden ok — B yazma isteği GÖNDERMEDİ, bu kimlikle TEK taslak; kayıt temizlendi",
        acildi && bB && bB.istek === bA.istek && bB.govde === bA.govde && seritB === 1 && kilitliB && (await iletiTur(B, "taslak")) === "ok"
        && !gidenB.some((u) => YAZ.test(u)) && say === 1 && !(await depoOku(B, TK)) && B.__hatalar.length === 0, `${acildi} ${seritB} ${kilitliB} · ${say} · ${B.__hatalar.join(" | ")}`);
    } finally { try { if (B) await B.close(); } catch (z) { /* */ } await x.tarayici.close(); await x.k.kapat(); }
  }
  // K2 — kapı taklit edilip iki sekme AYNI ANDA çalışır (hakediş deposunun kilidi gerçek).
  {
    let kip = null; const giden = [];
    const m = (etiket) => async (s, kk) => {
      await s.route(YAZ, async (r) => {
        giden.push({ s: etiket, rpc: r.request().url().replace(/^.*\/rpc\//, "").split("?")[0], govde: r.request().postData() });
        if (kip === "kayip") { await kk.__yanitla(r.request()); return r.abort("connectionreset"); }
        return r.fallback();
      });
    };
    const kapiA = async (s, kk) => { await s.addInitScript(KAPI_TAKLIT); await m("A")(s, kk); };
    const x = await ac("Hkikisi", { mudahale: kapiA }); const A = x.sayfa;
    let B = null;
    try {
      B = await ikinciSekme(x, "Hkikisi", { kapiTaklit: true, mudahale: m("B") });
      const ikisiAcik = (await acikMi(A)) && (await acikMi(B));
      await girisYap(B, "Hkikisi");
      const h = (await fnU(EP("Hkikisi"), "stk2_hakedis_taslak_ac", { istek: ist("hac"), personel_id: PER.fasonP, donem_bas: F.bugun, donem_bit: F.bugun })).hakedis_id;
      for (const p of [A, B]) { await modulAc(p); await sekme(p, "hhazirla"); await kisiSec(p, PER.fasonP); await taslakSec(p, h); await onizle(p, F.kP.id, "1"); }
      const ekA = await ekleAcik(A, F.kP.id), ekB = await ekleAcik(B, F.kP.id);
      const g0 = giden.length;
      const iA = await ileti(A, "taslak"), iB = await ileti(B, "taslak");
      await Promise.all([A.locator(`[data-stk2-hk-aday="${F.kP.id}"] [data-stk2="hk-aday-ekle"]`).click(), B.locator(`[data-stk2-hk-aday="${F.kP.id}"] [data-stk2="hk-aday-ekle"]`).click()]);
      await sonucBekle(A, "taslak", iA); await sonucBekle(B, "taslak", iB);
      const tur = [await iletiTur(A, "taslak"), await iletiTur(B, "taslak")].sort();
      const ret = (await iletiTur(A, "taslak")) === "ret" ? await ileti(A, "taslak") : await ileti(B, "taslak");
      const st = await satirlar(h);
      ok("H2E-K3 iki sekme AYNI ANDA çalışıyor (kapı taklitli) ve aynı taslağın aynı sürümüne aynı anda ekledi: ikisi de gönderdi (2 istek), biri ok, diğeri M2434 «siz bakarken değişti» — tek satır (1 adet / 10), biri diğerinin satırını ezmedi; belirsiz kayıt yok",
        ikisiAcik && ekA && ekB && giden.length === g0 + 2 && esit(tur, ["ok", "ret"]) && /M2434/.test(ret) && /siz bakarken değişti/.test(ret)
        && esit(st.map((z) => [z.kayit_id, z.m, z.t, z.durum]), [[F.kP.id, "1", "10", "gecerli"]]) && !(await depoOku(A, TK)), `${tur} · ${kisa(ret, 160)} · ${JSON.stringify(st)}`);
      // Aynı anda iki yanıt kaybı aynı anahtarda: Web Locks altında biri kaydeder + gönderir, öteki kaydı görür ve GÖNDERMEZ.
      for (const p of [A, B]) await kisiSec(p, PER.u2);
      const g1 = giden.length, nU2 = Number(await d1("select count(*)::int from stk2_hakedis where personel_id = $1", [PER.u2]));
      const jA = await ileti(A, "taslak"), jB = await ileti(B, "taslak");
      kip = "kayip";
      // Tıklama DOM'dan, iki sekmede aynı anda (Playwright'ın sırayla eylem beklemesi araya girmesin). Açılan iletişim kutusu olursa kaydedilir.
      const diyalog = []; for (const [ad, p] of [["A", A], ["B", B]]) p.on("dialog", (d) => { diyalog.push(`${ad}: ${d.message()}`); d.dismiss().catch(() => {}); });
      await Promise.all([A, B].map((p) => p.evaluate(() => document.querySelector('[data-stk2="hk-t-ac"]').click())));
      await sonucBekle(A, "taslak", jA); await sonucBekle(B, "taslak", jB);
      kip = null; await bekle(A, 800);
      const yeni = giden.slice(g1);
      const kA = await depoOku(A, TK), kB = await depoOku(B, TK);
      const turlar = [await iletiTur(A, "taslak"), await iletiTur(B, "taslak")].sort();
      const gonderilmedi = /Gönderilmedi/.test(await ileti(A, "taslak")) || /Gönderilmedi/.test(await ileti(B, "taslak"));
      const seritler = [await A.locator(`[data-stk2-hk-belirsiz="taslak"][data-stk2-hk-belirsiz-istek="${kA && kA.istek}"]`).count(), await B.locator(`[data-stk2-hk-belirsiz="taslak"][data-stk2-hk-belirsiz-istek="${kA && kA.istek}"]`).count()];
      const nU2b = Number(await d1("select count(*)::int from stk2_hakedis where personel_id = $1", [PER.u2]));
      ok("H2E-K4 iki sekmede AYNI ANDA yanıt kaybı (aynı belirsiz anahtarı): yalnız BİR istek kimliği gitti (ağ katmanının yeniden denemeleri aynı gövdeyi taşır) ve yalnız BİR sekmeden; saklı kayıt o isteğin kendisi (iki sekmede aynı kimlik + gövde — ezilmedi); öteki sekme «Gönderilmedi … sonucu belirsiz başka bir işlem var» dedi; iki sekmede de şerit aynı kimlikle; sunucuda 1 yeni taslak",
        diyalog.length === 0 && yeni.length >= 1 && new Set(yeni.map((z) => z.s)).size === 1 && kA && kB && kA.istek === kB.istek && yeni.every((z) => z.govde === kA.govde) && esit(turlar, ["belirsiz", "ret"]) && gonderilmedi && esit(seritler, [1, 1]) && nU2b === nU2 + 1,
        `diyalog ${diyalog.length ? diyalog.join(" | ") : "yok"} · gönderim ${yeni.length} (${[...new Set(yeni.map((z) => z.s))]}) · ${JSON.stringify(turlar)} · ${seritler} · ${nU2} → ${nU2b}`);
      // Ayrı anahtar: taslak kaydı dururken B'de sınıf yazması (bağ kaldırma) yanıt kaybına uğrar → ikinci anahtarda saklanır, birinci DEĞİŞMEZ.
      await sekme(B, "hsinif"); await B.locator('[data-stk2-hk-alt="bag"]').click(); await yuklenmeBekle(B);
      const sinifAcik = !(await B.locator('[data-stk2="hk-s2-bagla"]').isDisabled()) || !(await B.locator(`[data-stk2-hk-s2-satir="${F.bag1}"] [data-stk2="hk-s2-kaldir"]`).isDisabled());
      await B.locator(`[data-stk2-hk-s2-satir="${F.bag1}"] [data-stk2="hk-s2-kaldir"]`).click(); await bekle(B, 200);
      await B.locator("[data-stk2-hk-s2-kaldir-gerekce]").fill("iki sekme sınaması");
      kip = "kayip"; await tikla(B, "sinif", '[data-stk2="hk-s2-kaldir-onay"]'); kip = null;
      const sB = await depoOku(B, SK), tB = await depoOku(B, TK), tA2 = await depoOku(A, TK);
      ok("H2E-K5 AYRI ANAHTAR: taslak kaydı belirsizken sınıf ekranı yazabiliyordu; sınıf yazması da yanıt kaybına uğradı → sınıf anahtarında saklandı; taslak anahtarındaki kayıt iki sekmede de AYNEN (aynı kimlik + gövde) — biri ötekini ezmedi",
        sinifAcik && (await iletiTur(B, "sinif")) === "belirsiz" && sB && sB.rpc === "stk2_bolum_proses_kaldir" && tB && tB.istek === kA.istek && tB.govde === kA.govde && tA2 && tA2.istek === kA.istek,
        `${sinifAcik} · ${JSON.stringify(sB && { r: sB.rpc, i: sB.istek })} · ${tB && tB.istek}`);
      const kaldirOnce = giden.filter((z) => z.rpc === "stk2_bolum_proses_kaldir").length;
      await tikla(B, "sinif", '[data-stk2="hk-sinif-coz"]');
      const bag = (await q("select gecersiz_zamani is not null k from stk2_bolum_proses where id = $1", [F.bag1]))[0];
      const sonrakiTaslak = await depoOku(A, TK);
      await tikla(A, "taslak", '[data-stk2="hk-taslak-coz"]');
      const say = Number(await d1("select count(*)::int from stk2_hakedis where istek = $1", [kA.istek]));
      const kaldirSay = giden.filter((z) => z.rpc === "stk2_bolum_proses_kaldir").length;
      ok("H2E-K6 çözüm: B sınıf kaydını doğruladı (aynı gövde doğrulamada BİR kez yeniden gönderildi, sunucu ilk sonucu döndürdü → bağ bir kez kaldırıldı), taslak kaydı bu arada aynen kaldı; A taslak kaydını istek defterinden doğruladı (TEK taslak); iki anahtar da boş; iki sekmede sayfa hatası yok",
        (await iletiTur(B, "sinif")) === "ok" && bag.k === true && kaldirOnce >= 1 && kaldirSay === kaldirOnce + 1 && giden.filter((z) => z.rpc === "stk2_bolum_proses_kaldir").every((z) => z.govde === sB.govde)
        && sonrakiTaslak && sonrakiTaslak.istek === kA.istek && (await iletiTur(A, "taslak")) === "ok" && say === 1 && !(await depoOku(A, TK)) && !(await depoOku(A, SK))
        && x.hatalar.length === 0 && B.__hatalar.length === 0, `${say} · kaldır ${kaldirSay} · ${x.hatalar.join(" | ")} ${B.__hatalar.join(" | ")}`);
    } finally { kip = null; try { if (B) await B.close(); } catch (z) { /* */ } await x.tarayici.close(); await x.k.kapat(); }
  }
}

// ════════ E — KABUL ÖNCESİ EKSİK EKRAN ÖLÇÜMLERİ (Hkek: hazırla + sınıf yönetimi + ücret görme) ════════
// Sınıf tanımla / değiştir (bayat ekran M2434) / kaldır; doğrulamada yanıt kaybı + yetkisi sonradan kaldırılan kullanıcı (kayıt KORUNUR);
// ikinci doğrulama reddi M2439; miktar adımı reddi M2436; satır ekle yanıt kaybı (aynı kimlik → tek satır); satır çıkar + yeniden ekle.
async function eGrup() {
  console.log("\n── E — kabul öncesi eksik ölçümler (Hkek)");
  let kip = null; const giden = [], oniz = [];
  const mudahale = async (s, kk) => {
    await s.route(YAZ, async (r) => {
      giden.push({ rpc: r.request().url().replace(/^.*\/rpc\//, "").split("?")[0], govde: r.request().postData() });
      if (kip === "kayip") { await kk.__yanitla(r.request()); return r.abort("connectionreset"); }
      return r.fallback();
    });
    await s.route(OKU_ONIZ, async (r) => { oniz.push(1); return r.fallback(); });
  };
  const SY = EP("Hksinif");
  const x = await ac("Hkek", { mudahale }); const s = x.sayfa;
  const sinifSatir = (cari) => q("select id, sinif, bolum_id, gecersiz_zamani is null gecerli, gerekce, gecersiz_gerekce from stk2_calisan_sinif where cari_id = $1 order by olusturma, id", [cari]);
  const ekOku = (id) => q("select sinif, dogrulama_zamani is not null d, dogrulama_gerekce g from stk2_iscilik_sinif where kayit_id = $1", [id]).then((r) => r[0]);
  const panelAc = async (id) => { await s.locator(`[data-stk2-hk-s3-satir="${id}"] [data-stk2="hk-s3-ac"]`).click(); for (let i = 0; i < 40 && !(await s.locator(`[data-stk2-hk-panel="${id}"]`).count()); i++) await bekle(s, 250); await bekle(s, 600); };
  const dogrulaHazirla = async (id, gerekce) => {
    await panelAc(id);
    await s.locator("[data-stk2-hk-d-sinif]").selectOption("parca_basi"); await bekle(s, 200);
    await s.locator("[data-stk2-hk-d-gerekce]").fill(gerekce);
    await s.locator('[data-stk2="hk-d-dogrula"]').click(); await bekle(s, 300);
  };
  try {
    await modulAc(s); await sekme(s, "hsinif");
    const m0 = await maliOzet();
    // E1 — TANIMLA (ekrandan): sınıfı olmayan personel → parça başı.
    await s.locator('[data-stk2-hk-alt="sinif"]').click(); await yuklenmeBekle(s);
    await s.locator("[data-stk2-hk-s1-kisi]").selectOption(PER.etiketP); await bekle(s, 200);
    const tanimDugme = kisa(await s.locator('[data-stk2="hk-s1-kaydet"]').innerText(), 40);
    await s.locator("[data-stk2-hk-s1-sinif]").selectOption("parca_basi");
    await tikla(s, "sinif", '[data-stk2="hk-s1-kaydet"]'); await yuklenmeBekle(s);
    const c1 = await sinifSatir(PER.etiketP);
    const ekE1a = await ekOku(F.kE1.id);
    const satirEkranda = c1.length === 1 ? await s.locator(`[data-stk2-hk-s1-satir="${c1[0].id}"]`).getAttribute("data-stk2-hk-s1-gecerli").catch(() => null) : null;
    ok("H2E-E1 SINIF TANIMLA ekrandan: düğme «Tanımla» (geçerli sınıf yok, gerekçe isteğe bağlı) → ok; tek geçerli satır parça başı; listede geçerli; daha önceki teslimin eki DEĞİŞMEDİ (sınıf boş, doğrulanmamış) — yalnız bundan sonraki teslimler",
      tanimDugme === "Tanımla" && (await iletiTur(s, "sinif")) === "ok" && c1.length === 1 && c1[0].sinif === "parca_basi" && c1[0].gecerli && satirEkranda === "1"
      && ekE1a && ekE1a.sinif === null && !ekE1a.d, JSON.stringify({ tanimDugme, c1, satirEkranda, ekE1a, m: await ileti(s, "sinif") }));
    // E2 — DEĞİŞTİR, bayat ekran: form açıkken başka oturum sınıfı değiştirir → ekran gönderimi M2434, araya giren değişiklik ezilmez.
    await s.locator("[data-stk2-hk-s1-kisi]").selectOption(PER.etiketP); await bekle(s, 200);
    const mevcutId = await s.locator("[data-stk2-hk-s1-mevcut]").getAttribute("data-stk2-hk-s1-mevcut").catch(() => null);
    const degDugme = kisa(await s.locator('[data-stk2="hk-s1-kaydet"]').innerText(), 40);
    await s.locator("[data-stk2-hk-s1-sinif]").selectOption("maasli_bolum"); await bekle(s, 150);
    await s.locator("[data-stk2-hk-s1-bolum]").selectOption("bol-s1");
    const gerekcesizKapali = await s.locator('[data-stk2="hk-s1-kaydet"]').isDisabled();
    await s.locator("[data-stk2-hk-s1-gerekce]").fill("bölüm 1'e geçti");
    const araId = (await fnU(SY, "stk2_calisan_sinif_tanimla", { istek: ist("csn"), cari_id: PER.etiketP, sinif: "maasli_bolum", bolum_id: "bol-s2", onceki_id: mevcutId, gerekce: "başka oturum: bölüm 2" })).sinif_id;
    const gB = giden.length;
    await tikla(s, "sinif", '[data-stk2="hk-s1-kaydet"]');
    const retMetin = await ileti(s, "sinif");
    const c2 = await sinifSatir(PER.etiketP);
    const gecerli2 = c2.filter((z) => z.gecerli);
    ok("H2E-E2 DEĞİŞTİR — BAYAT EKRAN: geçerli sınıf varken düğme «Değiştir», gerekçesiz kapalı; form açıkken başka oturum sınıfı (maaşlı bölüm 2) değiştirdi → ekranın gönderimi (gördüğü eski sınıf kimliğiyle) M2434 «siz bakarken değişti»; TEK istek; geçerli sınıf başka oturumunki (bol-s2) — ezilmedi",
      !!mevcutId && degDugme === "Değiştir" && gerekcesizKapali && giden.length === gB + 1 && (await iletiTur(s, "sinif")) === "ret" && /M2434/.test(retMetin) && /siz bakarken değişti/.test(retMetin)
      && gecerli2.length === 1 && gecerli2[0].bolum_id === "bol-s2" && c2.length === 2, JSON.stringify({ mevcutId, degDugme, gerekcesizKapali, c2, retMetin: kisa(retMetin, 200) }));
    // Liste yeniden okundu: yeniden seçilince ekran güncel sınıfı gösterir; yeniden gönderim (bilinçli) ok.
    await yuklenmeBekle(s);
    await s.locator("[data-stk2-hk-s1-kisi]").selectOption(""); await bekle(s, 150);
    await s.locator("[data-stk2-hk-s1-kisi]").selectOption(PER.etiketP); await bekle(s, 200);
    const mevcut2 = await s.locator("[data-stk2-hk-s1-mevcut]").getAttribute("data-stk2-hk-s1-mevcut").catch(() => null);
    await s.locator("[data-stk2-hk-s1-sinif]").selectOption("maasli_bolum"); await bekle(s, 150);
    await s.locator("[data-stk2-hk-s1-bolum]").selectOption("bol-s1");
    await s.locator("[data-stk2-hk-s1-gerekce]").fill("bölüm 1'e geçti");
    await tikla(s, "sinif", '[data-stk2="hk-s1-kaydet"]'); await yuklenmeBekle(s);
    const c3 = await sinifSatir(PER.etiketP);
    const g3 = c3.filter((z) => z.gecerli);
    await s.locator("[data-stk2-hk-s1-gecmis]").check(); await yuklenmeBekle(s);
    const gecmisSayi = await s.locator(`[data-stk2-hk-s1-satir]`).evaluateAll((el, ids) => el.filter((e) => ids.includes(e.getAttribute("data-stk2-hk-s1-satir"))).length, c3.map((z) => z.id));
    ok("H2E-E3 DEĞİŞTİR (güncel ekranla): yeniden seçilince ekran araya giren sınıfı gösterir; gerekçeli değişiklik ok → geçerli tek satır maaşlı bölüm 1 (gerekçe saklı); öncekiler geçersiz; «Geçmişi göster» 3 satırın hepsini listeler",
      mevcut2 === araId && (await iletiTur(s, "sinif")) === "ok" && c3.length === 3 && g3.length === 1 && g3[0].bolum_id === "bol-s1" && g3[0].gerekce === "bölüm 1'e geçti" && gecmisSayi === 3,
      JSON.stringify({ mevcut2, araId, c3, gecmisSayi }));
    // E4 — KALDIR (ekrandan, gerekçe zorunlu).
    await s.locator(`[data-stk2-hk-s1-satir="${g3[0].id}"] [data-stk2="hk-s1-kaldir"]`).click(); await bekle(s, 200);
    const kaldirKapali = await s.locator('[data-stk2="hk-s1-kaldir-onay"]').isDisabled();
    await s.locator("[data-stk2-hk-s1-kaldir-gerekce]").fill("bölümden ayrıldı");
    await tikla(s, "sinif", '[data-stk2="hk-s1-kaldir-onay"]'); await yuklenmeBekle(s);
    const c4 = await sinifSatir(PER.etiketP);
    ok("H2E-E4 KALDIR: gerekçesiz onay kapalı; gerekçeli kaldırma ok → geçerli sınıf yok, satırlar silinmedi (3, hepsi geçersiz; son kaldırmanın gerekçesi saklı); teslim ekleri değişmedi",
      kaldirKapali && (await iletiTur(s, "sinif")) === "ok" && c4.length === 3 && c4.every((z) => !z.gecerli) && c4.some((z) => z.gecersiz_gerekce === "bölümden ayrıldı")
      && (await ekOku(F.kE1.id)).sinif === null, JSON.stringify({ kaldirKapali, c4 }));
    // E5 — İKİNCİ DOĞRULAMA REDDİ: doğrulama onayı açıkken başka oturum kaydı doğrular → ekranın gönderimi M2439; ilk doğrulama ezilmez.
    await s.locator('[data-stk2-hk-alt="bekleyen"]').click(); await yuklenmeBekle(s);
    await dogrulaHazirla(F.kE1.id, "ekrandan: parça başı");
    await fnU(SY, "stk2_iscilik_sinif_dogrula", { istek: ist("dg"), kayit_id: F.kE1.id, sinif: "parca_basi", gerekce: "başka oturum doğruladı" });
    const gD = giden.length;
    await tikla(s, "sinif", '[data-stk2="hk-d-onayla"]');
    const r5 = await ileti(s, "sinif"); const e5 = await ekOku(F.kE1.id);
    ok("H2E-E5 İKİNCİ DOĞRULAMA REDDİ: onay kutusu açıkken başka oturum kaydı doğruladı → ekranın gönderimi (TEK istek) M2439 «doğrulanmış kayıt normal yolla değişmez»; kayıt ilk doğrulamanın gerekçesini taşır (ezilmedi); belirsiz kayıt yok",
      giden.length === gD + 1 && (await iletiTur(s, "sinif")) === "ret" && /M2439/.test(r5) && /normal yolla değişmez/.test(r5) && e5.d && e5.g === "başka oturum doğruladı" && !(await depoOku(s, SK)),
      JSON.stringify({ e5, r5: kisa(r5, 200) }));
    // E6 — DOĞRULAMADA YANIT KAYBI + YETKİ SONRADAN KALDIRILDI: kayıt korunur; yetki geri gelince aynı kimlikle tek doğrulama.
    await yuklenmeBekle(s);
    await dogrulaHazirla(F.kE2.id, "ekrandan: parça başı (yanıt kaybı)");
    kip = "kayip"; await tikla(s, "sinif", '[data-stk2="hk-d-onayla"]'); kip = null;
    const b6 = await depoOku(s, SK);
    const e6a = await ekOku(F.kE2.id);
    const g6 = giden.length;
    ok("H2E-E6 DOĞRULAMA YANIT KAYBI: «belirsiz»; istek + gövde saklı (sınıf anahtarı); sunucu işledi (kayıt doğrulandı)",
      (await iletiTur(s, "sinif")) === "belirsiz" && b6 && b6.rpc === "stk2_iscilik_sinif_dogrula" && e6a.d && giden.filter((z) => z.rpc === "stk2_iscilik_sinif_dogrula").slice(-1)[0].govde === b6.govde, JSON.stringify({ b6: b6 && b6.istek, e6a }));
    await yetkiAyarla("u-h2-ek", { ...BEL, hakedis: { hazirla: true }, ucret: { gor: true } });   // sınıf yönetimi kaldırıldı
    await tikla(s, "sinif", '[data-stk2="hk-sinif-coz"]');
    const r7 = await ileti(s, "sinif"); const b7 = await depoOku(s, SK);
    ok("H2E-E7 YETKİSİ KALDIRILAN KULLANICI «Sonucu doğrula»: aynı istek + gövde gönderildi, sunucu 42501 (güncel yetki, kayıtlı sonuç DÖNMEDİ) → ekran «Doğrulanamadı … işlem yapılmış OLABİLİR … KORUNUYOR»; saklı kayıt AYNEN duruyor (silinmedi, «Kaydedilmedi» denmedi); yazmalar hâlâ kilitli",
      giden.length === g6 + 1 && giden[giden.length - 1].govde === b6.govde && (await iletiTur(s, "sinif")) === "ret" && /Doğrulanamadı/.test(r7) && /KORUNUYOR/.test(r7) && /42501/.test(r7) && !/Kaydedilmedi/.test(r7)
      && b7 && b7.istek === b6.istek && b7.govde === b6.govde && (await s.locator(`[data-stk2-hk-belirsiz="sinif"][data-stk2-hk-belirsiz-istek="${b6.istek}"]`).count()) === 1,
      kisa(r7, 300));
    await yetkiAyarla("u-h2-ek", YET_EK);
    await tikla(s, "sinif", '[data-stk2="hk-sinif-coz"]');
    const e8 = await ekOku(F.kE2.id);
    const istekSay = Number(await d1("select count(*)::int from stk2_hakedis_istek where istek = $1", [b6.istek]));
    const dg = giden.filter((z) => z.rpc === "stk2_iscilik_sinif_dogrula" && z.govde === b6.govde).length;
    ok("H2E-E8 yetki geri verildi → «Sonucu doğrula» ok (sunucu ilk sonucu döndürdü); bu istek kimliği için istek defterinde TEK kayıt, kayıt bir kez doğrulandı (ilk gerekçe); saklı kayıt temizlendi; bütün gönderimler aynı gövde",
      (await iletiTur(s, "sinif")) === "ok" && istekSay === 1 && e8.d && e8.g === "ekrandan: parça başı (yanıt kaybı)" && !(await depoOku(s, SK)) && dg === giden.filter((z) => z.rpc === "stk2_iscilik_sinif_dogrula").length - 1,
      JSON.stringify({ istekSay, e8, dg, m: await ileti(s, "sinif") }));
    // ── Taslak tarafı (parça başı çalışan, 2 adet / 20) ──
    await sekme(s, "hhazirla"); await kisiSec(s, PER.u2);
    const gT = giden.length;
    await tikla(s, "taslak", '[data-stk2="hk-t-ac"]');
    const hE = JSON.parse(giden[giden.length - 1].govde).p.istek && await d1("select id from stk2_hakedis where istek = $1", [JSON.parse(giden[giden.length - 1].govde).p.istek]);
    await ayrintiBekle(s, hE);
    // E9 — MİKTAR ADIMI REDDİ (teslimde sabit adım 1): 1,5 → önizleme sunucudan M2436; ekleme açılmaz; yazma yok.
    const o0 = oniz.length;
    const o9 = await onizle(s, F.kU2.id, "1,5");
    const kod9 = await aday(s, F.kU2.id).locator("[data-stk2-hk-onizle-hata]").getAttribute("data-stk2-hk-onizle-hata").catch(() => null);
    ok("H2E-E9 MİKTAR ADIMI REDDİ: «1,5» önizleme sunucuya gitti ve M2436 «adımının (1) katı değil» döndü (yuvarlanmadı); «Taslağa ekle» kapalı; yazma isteği yok",
      oniz.length === o0 + 1 && kod9 === "M2436" && /katı değil/.test(o9.hata || "") && !(await ekleAcik(s, F.kU2.id)) && giden.length === gT + 1, JSON.stringify({ o9, kod9 }));
    // E10 — SATIR EKLE YANIT KAYBI + yetki kaldırıldı: sonuç okunamaz, kayıt korunur; yetki geri → aynı kimlik, TEK satır.
    await onizle(s, F.kU2.id, "1");
    kip = "kayip"; await ekle(s, F.kU2.id); kip = null;
    const b10 = await depoOku(s, TK);
    const st10 = await satirlar(hE);
    const gE = giden.length;
    ok("H2E-E10 SATIR EKLE YANIT KAYBI: «belirsiz»; gövde saklı; sunucu işledi (1 satır, 1 adet / 10)", (await iletiTur(s, "taslak")) === "belirsiz" && b10 && b10.rpc === "stk2_hakedis_satir_ekle"
      && esit(st10.map((z) => [z.kayit_id, z.m, z.t, z.durum]), [[F.kU2.id, "1", "10", "gecerli"]]), JSON.stringify({ b10: b10 && b10.istek, st10 }));
    await yetkiAyarla("u-h2-ek", { ...BEL, hakedis: { hazirla: true, sinif_yonet: true } });   // ücret görme kaldırıldı
    await tikla(s, "taslak", '[data-stk2="hk-taslak-coz"]');
    const r11 = await ileti(s, "taslak"); const b11 = await depoOku(s, TK);
    ok("H2E-E11 ücret görmesi kaldırılan hazırlayıcı «Sonucu doğrula»: sonuç ucu 42501 → «Sonuç okunamadı — saklı kayıt korunuyor»; YENİDEN GÖNDERİLMEDİ; kayıt aynen; satır sayısı değişmedi",
      (await iletiTur(s, "taslak")) === "ret" && /korunuyor/.test(r11) && /42501|yetki/i.test(r11) && giden.length === gE && b11 && b11.istek === b10.istek && b11.govde === b10.govde && (await satirlar(hE)).length === 1, kisa(r11, 300));
    await yetkiAyarla("u-h2-ek", YET_EK);
    await tikla(s, "taslak", '[data-stk2="hk-taslak-coz"]');
    const st12 = await satirlar(hE);
    ok("H2E-E12 yetki geri → «Sonucu doğrula» istek defterinden ok, yeniden gönderim YOK; bu kimlikle TEK işlem (istek defteri 1), taslakta TEK satır; kayıt temizlendi; bütün satır ekle gönderimleri aynı gövde",
      (await iletiTur(s, "taslak")) === "ok" && giden.length === gE && st12.length === 1 && Number(await d1("select count(*)::int from stk2_hakedis_istek where istek = $1", [b10.istek])) === 1
      && !(await depoOku(s, TK)) && giden.filter((z) => z.rpc === "stk2_hakedis_satir_ekle").every((z) => z.govde === b10.govde), JSON.stringify(st12));
    // E13 — SATIR ÇIKAR + YENİDEN EKLE.
    await yuklenmeBekle(s);
    await s.locator(`[data-stk2-hk-satir-kayit="${F.kU2.id}"] [data-stk2="hk-cikar"]`).click(); await bekle(s, 200);
    const cikarKapali = await s.locator('[data-stk2="hk-cikar-onay"]').isDisabled();
    await s.locator("[data-stk2-hk-cikar-gerekce]").fill("yanlış miktar");
    await tikla(s, "taslak", '[data-stk2="hk-cikar-onay"]'); await yuklenmeBekle(s);
    const st13 = await satirlar(hE); const a13 = await adayAttr(s, F.kU2.id);
    ok("H2E-E13 SATIR ÇIKAR: gerekçesiz onay kapalı; gerekçeli çıkarma ok → satır silinmedi, durum «cikarildi»; pay serbest kaldı (aday bekleyen 2, kalan 20)",
      cikarKapali && (await iletiTur(s, "taslak")) === "ok" && esit(st13.map((z) => z.durum), ["cikarildi"]) && (await pay(F.kU2.id)) === "0" && a13 && Number(a13.bekleyen) === 2 && Number(a13.kalan) === 20,
      JSON.stringify({ st13, a13: a13 && { b: a13.bekleyen, l: a13.kalan } }));
    await onizle(s, F.kU2.id, "1"); await ekle(s, F.kU2.id); await yuklenmeBekle(s);
    const st14 = await satirlar(hE);
    const cikmis = await s.locator("[data-stk2-hk-cikmis-sayi]").getAttribute("data-stk2-hk-cikmis-sayi").catch(() => null);
    ok("H2E-E14 YENİDEN EKLE: aynı kayıt aynı taslağa yeniden eklendi (yeni satır, 1 adet / 10); çıkarılan satır izde duruyor (çıkmış 1); Σ pay 10",
      (await iletiTur(s, "taslak")) === "ok" && esit(st14.map((z) => [z.durum, z.m, z.t]), [["cikarildi", "1", "10"], ["gecerli", "1", "10"]]) && cikmis === "1" && (await pay(F.kU2.id)) === "10", JSON.stringify({ st14, cikmis }));
    const yazmalar = [...new Set(giden.map((z) => z.rpc))].sort();
    ok("H2E-E15 E grubunun yazmaları yalnız hakediş / sınıf uçlarına gitti; cari ve mali tabloların içeriği DEĞİŞMEDİ (grup başı ve kurulum anıyla aynı); sayfa hatası yok",
      yazmalar.every((r) => /^stk2_(hakedis_|calisan_sinif_|iscilik_sinif_dogrula)/.test(r)) && esit(await maliOzet(), m0) && esit(m0, F.mali0) && x.hatalar.length === 0,
      `${yazmalar} · ${x.hatalar.join(" | ")}`);
  } finally { kip = null; try { await yetkiAyarla("u-h2-ek", YET_EK); } catch (z) { /* */ } await x.tarayici.close(); await x.k.kapat(); }
}

(async () => {
  try {
    await kur();
    if (SECIM.includes("Y")) await y();
    if (SECIM.includes("S")) await sGrup();
    if (SECIM.includes("T")) await t();
    if (SECIM.includes("C")) await cev();
    if (SECIM.includes("K")) await k();
    if (SECIM.includes("E")) await eGrup();
    const den = await q("select * from stk2_a4h_denetim_v");
    const tz = await A3.temizMi(c);
    ok("H2E-SON hakediş denetim görünümü 0 satır; A1–A3 denetimleri temiz; cari / mali tabloların içeriği başlangıçtakiyle AYNI (taslak cari ya da mali fiş yazmadı)",
      den.length === 0 && tz.temiz && esit(await maliOzet(), F.mali0), `${JSON.stringify(den).slice(0, 200)} ${tz.temiz ? "" : tz.d.slice(0, 200)}`);
  } catch (z) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", z && z.stack ? z.stack.split("\n").slice(0, 5).join(" | ") : z); }
  finally { if (c) await c.end(); if (!process.env.A4E_TUT) A3.temizle(); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
