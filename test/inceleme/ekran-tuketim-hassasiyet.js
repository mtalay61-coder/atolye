#!/usr/bin/env node
// EKRAN · REÇETE TÜKETİMİ KAYIT HASSASİYETİNDE (4 Aralık) — önce (1.744.124, yayındaki) / sonra (1.744.128 → 1.744.130), Paket R 17 / 18, sunucu kayıtlarıyla.
// Canlı bulgu: 10001 Temizleme — Koli çift başı 0,125, reçete beden beden (36…40); 8 çift (36:1, 37:2, 38:2, 39:2, 40:1) teslimde 1 yerine
// 1,01 düştü (her satır 2 haneye: 0,125 → 0,13). Kullanıcı: "Ara hesaplarda hassasiyeti koru; yuvarlamayı tanımlı kayıt hassasiyetinde yap.
// İstemci ve sunucunun hesabı aynı olsun; toleransa dayanarak farklı sonuçları kabul ettirme. Aynı varyant için: 8 çift tek teslim; bedenlerin
// ayrı teslimleri; kısmi teslimler ve yeniden deneme; elle verilen miktar, artan iade ve geri alma. 0,125 yanında küçük katsayıları da sına.
// Fazla düşüm kadar eksik düşümü de kapsa. 'Tüm Bedenler' satırlarını testten çıkarma."
//
// Kurgu: Ekran Bot (Siyah) 36–40, tek adım Kesim (son adım: mamul girer). Her hammadde TEK varyant (Siyah, ölçüsüz) — bütün reçete
// satırları aynı varyanttan düşer. Reçete Kesim (çift başı katsayı):
//   KOLI   0,125      beden beden (36…40)      — canlı vaka; 2 hane: 1 çift → 0,13 (FAZLA)
//   BANT   0,004      beden beden              — 2 hane: 1 çift → 0 (satır HİÇ düşmez — EKSİK), 2 çift → 0,01 (FAZLA)
//   ETIKET 0,0625     beden beden              — 2 hane: 1 çift → 0,06 (EKSİK), 2 çift → 0,13 (FAZLA)
//   TUTKAL 0,0416667  beden beden              — 7 hane katsayı: kayıt hassasiyetinde 0,041667
//   KUTU   0,125      "Tüm Bedenler"           — tek satır; tek teslimde doğru, beden beden teslimde 2 hane FAZLA
//   IP     0,003      "Tüm Bedenler"           — 8 çift 0,024 → 0,02 (EKSİK); beden beden teslimde 0 / 0,01
// Doğru (ortak kural: yuvarla6(katsayı) × adet, tam) 8 çift için: KOLI 1 · BANT 0,032 · ETIKET 0,5 · TUTKAL 0,333336 · KUTU 1 · IP 0,024.
// Emir başına: S1 tek teslim (iş atölye yolundan, verilen yok) · S2 bedenler ayrı (5 teslim) · S3 kısmi 3 + 5 (ikincide bağlantı hatası +
// yeniden deneme) · S4 İşi Ver ekrandan (verilen = reçete) · S5 elle verilen fazla + artan iade · S6 tek teslim + geri alma.
// Koşu: ISTEMCI_DIZIN=<derlenmiş ağaç> KOPRU_PG=<pg> EKRAN_SABLON=b17_156 | b17_156_r18 node test/inceleme/ekran-tuketim-hassasiyet.js
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(process.env.ISTEMCI_DIZIN, "test/ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN, SABLON = process.env.EKRAN_SABLON || "b17_156", DB = process.env.EKRAN_DB || `th_${SABLON}`;
// AŞAMA (birleşim sınamaları için; boş = tam koşu): "hazirla" yalnız veritabanı + fikstür · "ver:<NO>" bu istemciyle İşi Ver ·
// "al:<NO>" bu istemciyle Teslim Al (EKRAN_BEKLE = kesin | eski | ret) · "kural" sunucu sürümü sorgusu düşerse / sorgudan sonra paket değişirse.
// Aşamalar aynı veritabanında art arda, AYRI süreçlerde ve farklı istemci ağaçlarıyla koşulur (yeni İşi Ver + eski Teslim Al ve tersi).
const ASAMA = process.env.EKRAN_ASAMA || "", BEKLE = process.env.EKRAN_BEKLE || "";
const SQL163 = (ad) => fs.readFileSync(path.join(__dirname, "../../stok-v2/guvenlik", `163-tuketim-hassasiyet-r18-${ad}.sql`), "utf8");
const SURUM = (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const YENI = fs.readFileSync(path.join(ISTEMCI, "src/050-tarih-proses.jsx"), "utf8").includes("function receteTuketimi(");
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const BEDEN = { 36: 1, 37: 2, 38: 2, 39: 2, 40: 1 };
const H = [  // [id, ad, birim, katsayı, beden beden mi]
  ["h-koli", "KOLI", "ad", 0.125, true], ["h-bant", "BANT", "mt", 0.004, true], ["h-etiket", "ETIKET", "ad", 0.0625, true],
  ["h-tutkal", "TUTKAL", "kg", 0.0416667, true], ["h-kutu", "KUTU", "ad", 0.125, false], ["h-ip", "IP", "mt", 0.003, false]];
// Doğru değer (ortak kural) — testin kendi hesabı, istemci kodundan bağımsız: katsayı 6 haneye (ondalık yazı üzerinde), çarpım tam.
const k6 = (k) => Math.round(Number((k * 1e6).toPrecision(12))) / 1e6;   // bu testin katsayıları için yarım değer yok
const DOGRU = Object.fromEntries(H.map(([, ad, , k]) => [ad, Math.round(k6(k) * 8 * 1e6) / 1e6]));
let agKes = false;
(async () => {
  const KUR = !ASAMA || ASAMA === "hazirla";
  if (KUR) { const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
    await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end(); }
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  if (KUR) { await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-kesim","ad":"Kesim","sira":1}]}'::jsonb where id = 'tekil'`);
  await c.query(`insert into public.stk_olcu (id, ad, tur, aktif) values ('b-36', '36', 'Beden', true), ('b-37', '37', 'Beden', true), ('b-38', '38', 'Beden', true), ('b-39', '39', 'Beden', true)`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{bedenler}', '[{"ad":"36","id":"b-36","tip":"Beden","barkodKodu":"36"},{"ad":"37","id":"b-37","tip":"Beden","barkodKodu":"37"},{"ad":"38","id":"b-38","tip":"Beden","barkodKodu":"38"},{"ad":"39","id":"b-39","tip":"Beden","barkodKodu":"39"},{"ad":"40","id":"b-40","tip":"Beden","barkodKodu":"40"},{"ad":"41","id":"b-41","tip":"Beden","barkodKodu":"41"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.cariler (id, unvan, tip, ek) values ('th-usta', 'Hassas Usta', 'Personel', '{}'::jsonb)`);
  // Mamulün 36–39 beden varyantları (şablonda yalnız 40 / 41 var; sunucu reçete satırının bedenini ürünün beden kaydına bağlar — KR089).
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('vry-ekr-Siyah-36', 'ekr-bot', 'r-siyah', 'b-36'), ('vry-ekr-Siyah-37', 'ekr-bot', 'r-siyah', 'b-37'),
    ('vry-ekr-Siyah-38', 'ekr-bot', 'r-siyah', 'b-38'), ('vry-ekr-Siyah-39', 'ekr-bot', 'r-siyah', 'b-39')`);
  for (const [i, [id, ad, birim]] of H.entries()) {
    await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ($1, $2, 'Hammadde', 'Kumaş', 'Standart', $3, $4)`, [id, ad, birim, 960 + i]);
    await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ($1, $2, 'r-siyah', null)`, [`v-${id.slice(2)}`, id]); }
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  for (const [id] of H) await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ($1, 'f-acilis', $2, $3, 100, 'Sayım', now())`, [`a-${id}`, `v-${id.slice(2)}`, id]);
  const RECETE = [];
  for (const [id, ad, birim, k, bedenli] of H) {
    const sat = (sid, mb, mbid) => ({ id: sid, eklemeId: `e-${id}`, hammaddeUrunId: id, hammaddeAd: ad, renk: "Siyah", renkId: "r-siyah", beden: "Standart",
      mamulRenk: "Siyah", mamulRenkId: "r-siyah", mamulBeden: mb, ...(mbid ? { mamulBedenId: mbid } : {}), proses: "Kesim", miktar: k, birim });
    if (bedenli) Object.keys(BEDEN).forEach((b) => RECETE.push(sat(`${id.slice(2)}${b}`, b, `b-${b}`)));
    else RECETE.push(sat(`${id.slice(2)}tb`, "Tüm Bedenler", null)); }
  await c.query(`update public.urunler set proses_ucretleri = '{"Kesim":5}'::jsonb, recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify(RECETE)]);
  const V = (id, ad, birim, verilen, beklenen) => ({ [`${id}|Siyah|Standart`]: { urunId: id, ad, renk: "Siyah", beden: "Standart", birim, beklenen, verilen } });
  // [no, verilen (null: atama ekrandan verilecek; {} : atölye yolu — atama verilensiz)]
  const URETIM = [["S1", {}], ["S2", {}], ["S3", {}], ["S4", null],
    ["S5", { ...V("h-koli", "KOLI", "ad", 1.125, 1), ...V("h-bant", "BANT", "mt", 0.0333333, 0.032), ...V("h-etiket", "ETIKET", "ad", 0.5, 0.5),
             ...V("h-tutkal", "TUTKAL", "kg", 0.333336, 0.333336), ...V("h-kutu", "KUTU", "ad", 1, 1), ...V("h-ip", "IP", "mt", 0.024, 0.024) }],
    ["S6", {}], ["K1", {}], ["K2", {}], ["K3", {}], ["K4", null], ["C1", null], ["C2", null]];
  for (const [no, ver] of URETIM) { const id = `th-${no.toLowerCase()}`;
    const bm = Object.entries(BEDEN).map(([b, m]) => ({ beden: b, miktar: m }));
    await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu)
      values ($1, $2, $2, 'ekr-bot', 'Kesim', $5::jsonb, 'Siyah', 8, 'Ekran Bot', $3::jsonb, $4::jsonb, '2026-12-04T08:00:00.000Z')`,
      [id, no, JSON.stringify(bm), JSON.stringify([{ proses: "Kesim", sira: 1, verildiMi: ver != null, tamamlandiMi: false }]),
       JSON.stringify({ renkId: "r-siyah", olcuIdleri: Object.fromEntries(Object.keys(BEDEN).map((b) => [b, `b-${b}`])) })]);
    if (ver != null) await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, barkod, ek)
      values ($1, $2, 'Kesim', 'th-usta', $3::jsonb, 8, true, now(), false, false, 0, $4, $5::jsonb)`, [`${id}-a`, id, JSON.stringify(BEDEN), no,
      JSON.stringify(Object.keys(ver).length ? { verilenHammaddeler: ver } : {})]); }
  await c.query("commit"); }
  if (ASAMA === "hazirla") { console.log(`hazırlandı: ${DB} (şablon ${SABLON})`); await c.end(); process.exit(0); }

  const RS = Number((await c.query("select public.rct_surum() s")).rows[0].s);
  // Ağ müdahaleleri: rct_surum düşürme (`rctBoz`), n'inci rct_surum isteğinden hemen ÖNCE paketi değiştirme (`rctDegis`), fis_kes'ten hemen ÖNCE
  // paketi değiştirme (`fisDegis`). Paket değişimi gerçek 163 uygula / geri al dosyasıyla, aynı veritabanında yapılır.
  let rctBoz = false, rctSay = 0, rctDegis = 0, fisDegis = false;
  const rsOku = async () => Number((await c.query("select public.rct_surum() s")).rows[0].s);
  const paketDegistir = async () => { const r0 = await rsOku(); await c.query(SQL163(r0 >= 18 ? "geri-al" : "uygula")); return rsOku(); };
  const a = await ekranAc(DB, { mudahale: async (s) => {
    await s.route("**/rpc/rct_surum**", async (r) => { rctSay += 1; if (rctBoz) return r.abort("failed"); if (rctDegis && rctSay === rctDegis) await paketDegistir(); return r.fallback(); });
    await s.route("**/rpc/fis_kes**", async (r) => { if (agKes) return r.abort("failed"); if (fisDegis) { fisDegis = false; await paketDegistir(); } return r.fallback(); }); } });
  const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  // Birleşim: yeni istemci kuralı sunucudan alır (R ≥ 18 ortak kural, R17 eski kural); eski istemci her zaman 2 hane.
  const KIP = YENI ? (RS >= 18 ? "kesin" : "yeni-r17") : (RS >= 18 ? "eski-r18" : "once");
  const KESIN = KIP === "kesin";
  yaz(`ekran-tuketim-hassasiyet · istemci ${SURUM} (${YENI ? "kural sunucudan: R ≥ 18 ortak kural, R17 eski" : "eski — satır başına 2 hane"}) · Paket R sürüm ${RS} · şablon ${SABLON} · birleşim: ${KIP}`);
  yaz(`  doğru (8 çift): ${JSON.stringify(DOGRU)}`);
  const gorulen = []; const izle = async (n = 12) => { gorulen.length = 0; for (let i = 0; i < n; i += 1) { await s.waitForTimeout(400); const x = kisa(await toastlar(s), 400); if (x && !gorulen.includes(x)) gorulen.push(x); } };
  const kartAc = async (no) => { await yenile(s); await s.waitForTimeout(1500); await O.modulAc(s, "Üretim"); await s.waitForTimeout(900);
    await s.locator("button:visible", { hasText: /^Tümü \(/ }).first().click().catch(() => {}); await s.waitForTimeout(600);
    await s.getByText(new RegExp("^\\s*" + no + "(\\s|$)")).last().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1300); };
  const isiVer = async (no) => { await kartAc(no);
    await s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) }).last().selectOption("th-usta");
    await s.waitForTimeout(300); await s.locator('button:has-text("İşi Ver"):visible').last().click(); await s.waitForTimeout(3000); };
  const teslim = async (no, adetler) => { await kartAc(no);
    const dug = s.locator("[data-teslim-al]:visible").first(); if (!(await dug.count())) return "(teslim formu yok)";
    const f = dug.locator("xpath=ancestor::div[.//table][1]");
    const basliklar = (await f.locator("tr").first().locator("th, td").allInnerTexts()).map((x) => kisa(x, 20)).filter((x) => /^\d+$/.test(x));
    const kutular = f.locator("tr", { hasText: "SAĞLAM" }).locator("input");
    for (let i = 0; i < (await kutular.count()); i += 1) { await kutular.nth(i).fill(String(adetler[basliklar[i]] || 0)); await kutular.nth(i).blur().catch(() => {}); }
    await s.waitForTimeout(300); await dug.click(); await izle(12); return gorulen.join(" ‖ ") || "(ileti yok)"; };
  const geriAl = async (no) => { await kartAc(no);
    const dug = () => s.locator('button[title^="Yanlış personele verilip teslim"]:visible, button[title^="Bu atamayı geri alır"]:visible');
    const detay = () => s.locator(':text-is("detay / geri al"):visible');
    if (!(await dug().count()) && (await detay().count())) { await detay().last().click().catch(() => {}); await s.waitForTimeout(1200); }
    if (!(await dug().count())) return "Geri Al düğmesi bulunamadı";
    await dug().last().click(); await s.waitForTimeout(800);
    const ev = s.locator("[data-evet-temizle]:visible, [data-onay-evet]:visible").first(); if (await ev.count()) await ev.click().catch(() => {});
    await izle(10); return gorulen.join(" ‖ "); };
  // SUNUCU KAYDI: bu üretimin geçerli hammadde hareketlerinin hammadde başına NET toplamı (çıkış negatif; artan iade dahil), satır sayısı, fiş sayısı.
  const tuketim = async (no) => { const r = (await c.query(`select p.ad, sum(h.miktar)::numeric m, count(*)::int n from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
      join public.urunler p on p.id = h.urun_id where f.uretim_id = $1 and h.urun_id <> 'ekr-bot' and not coalesce(h.iptal, false) and not coalesce(f.iptal, false) group by p.ad`, [`th-${no.toLowerCase()}`])).rows;
    return Object.fromEntries(H.map(([, ad]) => { const x = r.find((z) => z.ad === ad); return [ad, x ? -Number(x.m) : 0]; })); };
  const mamul = async (no) => Number((await c.query(`select coalesce(sum(h.miktar), 0)::numeric m from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
      where f.uretim_id = $1 and h.urun_id = 'ekr-bot' and not coalesce(h.iptal, false) and not coalesce(f.iptal, false)`, [`th-${no.toLowerCase()}`])).rows[0].m);
  const fisSay = async (no) => (await c.query(`select count(*) filter (where not coalesce(iptal, false)) || '/' || count(*) n from public.stk_fis where uretim_id = $1`, [`th-${no.toLowerCase()}`])).rows[0].n;
  const satirSay = async (no) => Number((await c.query(`select count(*)::int n from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
      where f.uretim_id = $1 and h.urun_id <> 'ekr-bot' and h.miktar < 0 and not coalesce(h.iptal, false) and not coalesce(f.iptal, false)`, [`th-${no.toLowerCase()}`])).rows[0].n);
  // Stok varyant toplamı (100'den): bütün emirlerin net etkisi — sondaki genel denetim için.
  const stokNet = async () => Object.fromEntries((await c.query(`select p.ad, sum(h.miktar)::numeric m from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id join public.urunler p on p.id = h.urun_id
      where h.urun_id like 'h-%' and not coalesce(h.iptal, false) and not coalesce(f.iptal, false) group by p.ad order by p.ad`)).rows.map((r) => [r.ad, Number(r.m)]));
  const fark = (g) => Object.fromEntries(H.map(([, ad]) => [ad, Math.round((g[ad] - DOGRU[ad]) * 1e6) / 1e6]).filter(([, d]) => d !== 0));
  const sonuc = {};
  const rapor = (ad, g) => { sonuc[ad] = g; yaz(`  tüketim: ${JSON.stringify(g)}`); const f = fark(g); yaz(`  doğrudan fark: ${Object.keys(f).length ? JSON.stringify(f) + "  (+ fazla düşüm, − eksik düşüm)" : "YOK"}`); };

  const bitir = async (dosya) => { yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
    if (dosya) fs.writeFileSync(path.join(__dirname, dosya), satirlar.join("\n") + "\n");
    await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0); };
  // İşte yazılı verilen miktarlar (hammadde adı → verilen), atama kaydından — teslim bunları DEĞİŞTİRMEMELİ.
  const verilenOku = async (no) => { const r = (await c.query(`select ek -> 'verilenHammaddeler' v from public.uretim_atamalari where uretim_id = $1 order by id limit 1`, [`th-${no.toLowerCase()}`])).rows[0];
    const v = (r && r.v) || {}; return Object.fromEntries(Object.values(v).map((x) => [x.ad, Number(x.verilen)]).sort()); };
  const yuv = (x, h) => Math.round(Number((x * 10 ** h).toPrecision(12))) / 10 ** h;
  const ESKI_S1 = { KOLI: 1.01, BANT: 0.03, ETIKET: 0.51, TUTKAL: 0.32, KUTU: 1, IP: 0.02 };   // 2 hane kuralı, atölye yolu (ÖNCE S1)

  if (ASAMA.startsWith("ver:")) {
    const no = ASAMA.slice(4); yaz(`\n■ ${SURUM} İŞİ VER · ${no} · Paket R ${RS}`);
    await isiVer(no); const v = await verilenOku(no); yaz(`  işe yazılan verilen: ${JSON.stringify(v)}`);
    k_(`${no} · iş verildi, verilen her hammaddede yazılı`, Object.keys(v).length, H.length);
    await bitir();
  }
  if (ASAMA.startsWith("al:")) {
    const no = ASAMA.slice(3); yaz(`\n■ ${SURUM} TESLİM AL · ${no} · Paket R ${RS} · beklenen: ${BEKLE}`);
    const v0 = await verilenOku(no); const h0 = JSON.stringify(await stokNet());
    const t = await teslim(no, BEDEN); yaz(`  teslim: ${kisa(t, 240)}`); const g = await tuketim(no); yaz(`  tüketim: ${JSON.stringify(g)}`);
    const v1 = await verilenOku(no);
    k_(`${no} · işteki verilen miktarlar teslimde DEĞİŞMEDİ (yeniden hesaplanmadı)`, v1, v0);
    if (BEKLE === "ret") {
      k_(`${no} · reddedildi (KR093), hiçbir şey yazılmadı`, [/KR093/.test(t), await fisSay(no), JSON.stringify(await stokNet()) === h0], [true, "0/0", true]);
    } else {
      const bek = Object.fromEntries(H.map(([, ad]) => [ad, yuv(v0[ad], BEKLE === "kesin" ? 6 : 2)]));
      k_(`${no} · kabul; tüketim = işteki verilen (${BEKLE === "kesin" ? "6 hane — olduğu gibi" : "2 hane — eski kural"})`, [await fisSay(no), g], ["1/1", bek]);
    }
    await bitir();
  }
  if (ASAMA === "kural") {
    if (!YENI) { yaz("kural aşaması yalnız yeni istemciyle"); await bitir(); }
    const RS0 = RS; const dogruIcin = (rs) => (rs >= 18 ? DOGRU : ESKI_S1);
    yaz(`\n■ K1 · SUNUCU SÜRÜMÜ OKUNAMIYOR (rct_surum isteği düşüyor) · başlangıç Paket R ${RS0}`);
    rctBoz = true; rctSay = 0; let t = await teslim("K1", BEDEN); rctBoz = false; yaz(`  teslim: ${kisa(t, 240)} · rct_surum isteği ${rctSay}`);
    k_("K1 · teslim başlamadı: 'kuralı okunamadı' iletisi, fiş yok", [/kuralı okunamadı/.test(t), await fisSay("K1")], [true, "0/0"]);
    t = await teslim("K1", BEDEN); yaz(`  yeniden: ${kisa(t, 160)}`); let g = await tuketim("K1"); yaz(`  tüketim: ${JSON.stringify(g)}`);
    k_(`K1 · bağlantı dönünce kabul, sunucunun kuralıyla (R${RS0})`, [await fisSay("K1"), g], ["1/1", dogruIcin(RS0)]);

    yaz(`\n■ K2 · SORGUDAN SONRA, GÖNDERİM DENETİMİNDEN ÖNCE PAKET DEĞİŞİYOR`);
    rctSay = 0; rctDegis = 2; t = await teslim("K2", BEDEN); rctDegis = 0; const RS1 = await rsOku();
    yaz(`  teslim: ${kisa(t, 240)} · rct_surum isteği ${rctSay} · paket şimdi R${RS1}`);
    k_(`K2 · paket R${RS0} → R${RS1} değişti; teslim 'kural hesaptan sonra değişti' ile durdu, fiş yok`, [RS1 !== RS0, /hesaptan sonra değişti/.test(t), await fisSay("K2")], [true, true, "0/0"]);
    t = await teslim("K2", BEDEN); yaz(`  yeniden: ${kisa(t, 160)}`); g = await tuketim("K2"); yaz(`  tüketim: ${JSON.stringify(g)}`);
    k_(`K2 · yeniden denemede kabul, YENİ kuralla (R${RS1})`, [await fisSay("K2"), g], ["1/1", dogruIcin(RS1)]);

    yaz(`\n■ K3 · İSTEMCİ DENETİMİNDEN SONRA, fis_kes'TEN HEMEN ÖNCE PAKET DEĞİŞİYOR (son pencere — sunucu denetimi)`);
    fisDegis = true; t = await teslim("K3", BEDEN); fisDegis = false; const RS2 = await rsOku(); g = await tuketim("K3");
    yaz(`  teslim: ${kisa(t, 240)} · paket şimdi R${RS2} · tüketim: ${JSON.stringify(g)}`);
    const yazildi = (await fisSay("K3")) === "1/1";
    k_(`K3 · R${RS1} kuralıyla hesaplanan teslim R${RS2} sunucusunda: ya ret (KR093, hiçbir şey yazılmaz) ya da yazılan tüketim DOĞRU değer — eski hesap yazılmaz`,
      yazildi ? JSON.stringify(g) === JSON.stringify(DOGRU) : [/KR093/.test(t), await fisSay("K3")].join("/"), yazildi ? true : "true/0/0");
    if (!yazildi) { t = await teslim("K3", BEDEN); yaz(`  yeniden: ${kisa(t, 160)}`); g = await tuketim("K3");
      k_(`K3 · yeniden denemede R${RS2} kuralıyla tek fiş`, [await fisSay("K3"), g], ["1/1", dogruIcin(RS2)]); }

    yaz(`\n■ K4 · İŞİ VER SIRASINDA SUNUCU SÜRÜMÜ OKUNAMIYOR`);
    rctBoz = true; await kartAc("K4");
    await s.locator("select:visible", { has: s.locator("option", { hasText: "⚠ Personel seçin" }) }).last().selectOption("th-usta");
    await s.waitForTimeout(300); await s.locator('button:has-text("İşi Ver"):visible').last().click(); await izle(10); rctBoz = false; const ileti = gorulen.join(" ‖ ");
    const atama = async () => Number((await c.query(`select count(*)::int n from public.uretim_atamalari where uretim_id = 'th-k4'`)).rows[0].n);
    yaz(`  ileti: ${ileti}`);
    k_("K4 · iş verilmedi (atama yok), 'kuralı okunamadı' iletisi", [await atama(), /kuralı okunamadı/.test(ileti)], [0, true]);
    await isiVer("K4"); k_("K4 · bağlantı dönünce iş verildi", await atama(), 1);
    await bitir(`sonuc-ekran-tuketim-kural-${SURUM}-r${RS0}.txt`);
  }

  if (KIP === "eski-r18") {
    yaz(`\n■ ESKİ İSTEMCİ + PAKET R 18 (kurulum sırası yanlışsa: eski sürümde kalmış cihaz)`);
    const h0 = JSON.stringify(await stokNet());
    let t1 = await teslim("S1", BEDEN); yaz(`  S1 teslim: ${kisa(t1, 260)}`);
    await isiVer("S4"); let t4 = await teslim("S4", BEDEN); yaz(`  S4 teslim (verilen = reçete): ${kisa(t4, 260)}`);
    k_("ESKİ+R18 · iki teslim de KR093 ile reddedildi (2 hane ≠ ortak kural; tolerans yok)", [/KR093/.test(t1), /KR093/.test(t4)], [true, true]);
    k_("ESKİ+R18 · hiçbir şey yazılmadı (fiş 0, stok aynı)", [await fisSay("S1"), await fisSay("S4"), JSON.stringify(await stokNet()) === h0], ["0/0", "0/0", true]);
    yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
    fs.writeFileSync(path.join(__dirname, `sonuc-ekran-tuketim-hassasiyet-${SURUM}-r${RS}.txt`), satirlar.join("\n") + "\n");
    await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
  }

  yaz(`\n■ S1 · 8 ÇİFT TEK TESLİM (atama verilensiz — atölye / barkod yolu)`);
  let t = await teslim("S1", BEDEN); yaz(`  teslim: ${kisa(t, 200)}`); rapor("S1", await tuketim("S1"));
  k_("S1 · kabul: tek fiş, mamul +8", [await fisSay("S1"), await mamul("S1")], ["1/1", 8]);

  yaz(`\n■ S2 · BEDENLER AYRI (5 teslim: 36, 37, 38, 39, 40)`);
  for (const b of Object.keys(BEDEN)) { t = await teslim("S2", { [b]: BEDEN[b] }); yaz(`  ${b} teslim: ${kisa(t, 120)}`); }
  rapor("S2", await tuketim("S2"));
  k_("S2 · kabul: 5 fiş, mamul +8", [await fisSay("S2"), await mamul("S2")], ["5/5", 8]);

  yaz(`\n■ S3 · KISMİ 3 + 5; ikinci teslimde bağlantı hatası → yeniden deneme`);
  t = await teslim("S3", { 36: 1, 37: 1, 38: 1 }); yaz(`  1. teslim (36:1, 37:1, 38:1): ${kisa(t, 120)}`); const s3a = await tuketim("S3");
  yaz(`  1. teslimden sonra: ${JSON.stringify(s3a)}`);
  agKes = true; const h3 = JSON.stringify(await stokNet()); t = await teslim("S3", { 37: 1, 38: 1, 39: 2, 40: 1 }); agKes = false;
  yaz(`  2. teslim, bağlantı hatası: ${kisa(t, 120)}`);
  k_("S3a · bağlantı hatası: stok ve fiş değişmedi", [JSON.stringify(await stokNet()) === h3, await fisSay("S3")], [true, "1/1"]);
  t = await teslim("S3", { 37: 1, 38: 1, 39: 2, 40: 1 }); yaz(`  2. teslim yeniden: ${kisa(t, 120)}`); rapor("S3", await tuketim("S3"));
  k_("S3b · iki geçerli fiş, mamul +8 (yeniden deneme tek kez yazıldı)", [await fisSay("S3"), await mamul("S3")], ["2/2", 8]);

  yaz(`\n■ S4 · İŞİ VER EKRANDAN (verilen = reçete beklentisi), tek teslim 8`);
  await isiVer("S4");
  const ver4 = (await c.query(`select ek -> 'verilenHammaddeler' v from public.uretim_atamalari where uretim_id = 'th-s4' limit 1`)).rows[0];
  yaz(`  iş verilirken yazılan verilen: ${JSON.stringify(Object.fromEntries(Object.values((ver4 && ver4.v) || {}).map((v) => [v.ad, v.verilen])))}`);
  t = await teslim("S4", BEDEN); yaz(`  teslim: ${kisa(t, 200)}`); rapor("S4", await tuketim("S4"));
  k_("S4 · kabul: tek fiş, mamul +8", [await fisSay("S4"), await mamul("S4")], ["1/1", 8]);

  yaz(`\n■ S5 · ELLE VERİLEN FAZLA + ARTAN İADE (KOLI verilen 1,125 → artan 0,125 ön dolu; BANT verilen 0,0333333 → artan 0,0013333)`);
  t = await teslim("S5", BEDEN); yaz(`  teslim: ${kisa(t, 200)}`);
  const s5 = (await c.query(`select p.ad, string_agg(h.miktar::text, ' ' order by h.miktar) m from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id join public.urunler p on p.id = h.urun_id
      where f.uretim_id = 'th-s5' and h.urun_id <> 'ekr-bot' and not coalesce(h.iptal, false) and not coalesce(f.iptal, false) group by p.ad order by p.ad`)).rows.map((r) => `${r.ad} ${r.m}`).join(" · ");
  yaz(`  satırlar (çıkış ve iade): ${s5}`); rapor("S5", await tuketim("S5"));

  yaz(`\n■ S6 · TEK TESLİM + GERİ ALMA`);
  t = await teslim("S6", BEDEN); yaz(`  teslim: ${kisa(t, 120)}`); const s6 = await tuketim("S6"); yaz(`  teslimden sonra: ${JSON.stringify(s6)}`);
  t = await geriAl("S6"); yaz(`  geri al: ${kisa(t, 120)}`); const s6b = await tuketim("S6");
  k_("S6 · geri alma: geçerli hareket kalmadı (her hammadde 0), mamul 0, fiş iptal", [s6b, await mamul("S6"), await fisSay("S6")],
    [Object.fromEntries(H.map(([, ad]) => [ad, 0])), 0, "0/1"]);
  sonuc.S6 = s6;

  yaz(`\n■ KARŞILAŞTIRMA (aynı varyant, aynı 8 çift)`);
  for (const ad of H.map((x) => x[1])) yaz(`  ${ad.padEnd(7)} doğru ${String(DOGRU[ad]).padEnd(9)} S1 ${String(sonuc.S1[ad]).padEnd(9)} S2 ${String(sonuc.S2[ad]).padEnd(9)} S3 ${String(sonuc.S3[ad]).padEnd(9)} S4 ${String(sonuc.S4[ad]).padEnd(9)} S5(net) ${String(sonuc.S5[ad]).padEnd(9)} S6 ${sonuc.S6[ad]}`);
  if (KESIN) {
    for (const sc of ["S1", "S2", "S3", "S4", "S5", "S6"]) k_(`${sc} · SONRA: her hammaddede tüketim DOĞRU değere eşit (fark yok)`, fark(sonuc[sc]), {});
    k_("SONRA · BANT 1 çiftlik bedende de düşüldü (S1'de 5 BANT satırı; eksik düşüm yok)", (await c.query(`select count(*)::int n from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where f.uretim_id = 'th-s1' and h.urun_id = 'h-bant' and not coalesce(h.iptal, false)`)).rows[0].n, 5);
  } else {
    const on = KIP === "once" ? "ÖNCE" : "YENİ İSTEMCİ + R17 (eski kural sürer)";
    k_(`${on} · S1 (canlı vaka): KOLI 1,01 FAZLA; BANT 0,03 / ETIKET 0,51 / TUTKAL 0,32 / IP 0,02`, [sonuc.S1.KOLI, sonuc.S1.BANT, sonuc.S1.ETIKET, sonuc.S1.TUTKAL, sonuc.S1.IP], [1.01, 0.03, 0.51, 0.32, 0.02]);
    k_(`${on} · S1 ≠ S2 ('Tüm Bedenler' beden beden teslimde farklı: KUTU 1 → 1,01, IP 0,02 → 0,03)`, [sonuc.S2.KUTU, sonuc.S2.IP], [1.01, 0.03]);
  }
  k_(`${KESIN ? "SONRA" : KIP === "once" ? "ÖNCE" : "YENİ+R17"} · istemci ve sunucu aynı sonucu yazdı (bütün teslimler kabul; yukarıdaki fiş denetimleri)`, kalan === 0, true);
  yaz(`  bütün hammaddelerin stok varyant toplamı (açılış 100): ${JSON.stringify(await stokNet())}`);
  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-tuketim-hassasiyet-${SURUM}-r${RS}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
