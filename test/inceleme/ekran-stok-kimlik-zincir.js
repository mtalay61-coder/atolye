#!/usr/bin/env node
// STOK GİRİŞİ — KİMLİK ZİNCİRİ (28 Kasım). Kullanıcı: "Aynı adlı iki renk ve Beden/Boyut örneğinde ekranda seçilen kayıt → gönderilen ID →
// hareketin yazıldığı varyant → iptal sonrası miktar zincirini doğrula."
// Düzenek: "Kahve" adında İKİ etkin renk kaydı (r-kahve-a kod K1, r-kahve-b kod K2); "40" hem Beden (b-40) hem Boyut (olcu-mwng-40) grubunda.
//   A · DERİ (varyantı r-kahve-b'de)            → Kahve seçilir, +5
//   B · SÜNGER (Boyut; varyantı Boyut 40'ta)     → 40, +12
//   C · İKİZ (eski veri: aynı adla "40" İKİ varyant — biri Beden, biri Boyut kaydında; ürün Boyut) → "40 [Boyut]" kutusuna +7
//   D · İKİZ'in "40 [Beden]" kutusuna +3         → ürün Boyut, kayıt Beden: sunucu reddetmeli (KR062), hiçbir şey yazılmamalı
// Her adımda: ekrandaki seçenek (değer + etiket) → giden satır → hareketin varyantı → miktar → ekrandan iptal → miktar.
// Kipler: yerel Supabase (KOPRU_SUPABASE; PAKETLER=kvosy) ve yerel PostgreSQL (EKRAN_SABLON=b12_vosy | b12_vos | b12_vo).
const fs = require("fs"), path = require("path");
const { execFileSync } = require("child_process");
const GERCEK = !!process.env.KOPRU_SUPABASE;
const SB_PG = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
if (GERCEK && !process.env.KOPRU_SUPABASE_DB) process.env.KOPRU_SUPABASE_DB = SB_PG;
const { ekranAc, toastlar, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const G = path.join(__dirname, "..", "..", "stok-v2", "guvenlik");
const SABLON = process.env.EKRAN_SABLON || "b12_vosy", DB = "b12_zincir";
const PAKETLER = GERCEK ? (process.env.PAKETLER || "kvosy") : (SABLON.match(/_(vosyr|vosy|vos|vo)$/) ? "k" + SABLON.match(/_(vosyr|vosy|vos|vo)$/)[1] : "kvosy");
const PAKET_Y = /y/.test(PAKETLER);
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 230) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const psqlSon = (args) => { const c = execFileSync("psql", ["-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", ...args], { stdio: ["ignore", "pipe", "pipe"], env: process.env }).toString().trim().split("\n"); return c[c.length - 1]; };
(async () => {
  let c;
  if (GERCEK) { execFileSync("bash", [path.join(__dirname, "../sb/sb-sifirla.sh"), "paketli"], { stdio: ["ignore", "pipe", "pipe"] });
    for (const d of ["73-y-geri-al.sql", "71-s-geri-al.sql", "59-v-geri-al.sql", "62-o-geri-al.sql"]) { try { psqlSon([SB_PG, "-f", path.join(G, d)]); } catch (e) { /* kurulu değilse */ } }
    for (const d of ["26-b1-uygula.sql", "52-k-uygula.sql", "59-v-uygula.sql", "62-o-uygula.sql"]) psqlSon([SB_PG, "-f", path.join(G, d)]);
    if (/s/.test(PAKETLER)) psqlSon([SB_PG, "-f", path.join(G, "71-s-uygula.sql")]); if (PAKET_Y) psqlSon([SB_PG, "-f", path.join(G, "73-y-uygula.sql")]);
    psqlSon([SB_PG, "-c", "notify pgrst, 'reload schema'"]); c = new Client({ connectionString: SB_PG }); await c.connect();
  } else { const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
    await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end(); c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); }
  await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.stk_olcu (id, ad, tur, aktif) values ('olcu-mwng-40', '40', 'Boyut', true), ('olcu-mwng-41', '41', 'Boyut', true)`);
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif, kod) values ('r-kahve-a', 'Kahve', 'renk', true, 'K1'), ('r-kahve-b', 'Kahve', 'renk', true, 'K2')`);
  await c.query(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{bedenler}', (veri -> 'bedenler') || '[{"id":"olcu-mwng-40","ad":"40","tip":"Boyut"},{"id":"olcu-mwng-41","ad":"41","tip":"Boyut"}]'::jsonb),
     '{renkler}', (veri -> 'renkler') || '[{"id":"r-kahve-a","ad":"Kahve","kod":"K1","barkodKodu":"13"},{"id":"r-kahve-b","ad":"Kahve","kod":"K2","barkodKodu":"14"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-deri', 'DERİ', 'Hammadde', 'Deri', 'Beden', 'desi', 964), ('h-suet', 'SÜET', 'Hammadde', 'Deri', 'Beden', 'desi', 965),
     ('h-sunger', 'SÜNGER', 'Hammadde', 'Sünger', 'Boyut', 'adet', 960), ('h-ikiz', 'İKİZ', 'Hammadde', 'Sünger', 'Boyut', 'adet', 966)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-deri-kahve', 'h-deri', 'r-kahve-b', null), ('v-suet-kahve', 'h-suet', 'r-kahve-a', null), ('v-sunger-40', 'h-sunger', null, 'olcu-mwng-40'),
     ('v-ikiz-beden', 'h-ikiz', null, 'b-40'), ('v-ikiz-boyut', 'h-ikiz', null, 'olcu-mwng-40')`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  const V = ["v-deri-kahve", "v-suet-kahve", "v-sunger-40", "v-ikiz-beden", "v-ikiz-boyut"];
  for (const v of V) await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) select $1, 'f-acilis', id, urun_id, 100, 'Sayım', now() from public.stk_varyant where id = $2`, [`h-ac-${v}`, v]);
  await c.query("commit"); if (GERCEK) await new Promise((r) => setTimeout(r, 1500));
  const mik = async () => Object.fromEntries((await c.query(`select v.id, coalesce(sum(h.miktar) filter (where not coalesce(h.iptal, false)), 0)::float m from public.stk_varyant v left join public.stk_hareket h on h.varyant_id = v.id where v.urun_id like 'h-%' group by 1 order by 1`)).rows.map((x) => [x.id, x.m]));
  const fark = (o, n) => Object.fromEntries(Object.keys(n).filter((k) => n[k] !== (o[k] || 0)).map((k) => [k in o ? k : `${k} (YENİ VARYANT)`, n[k] - (o[k] || 0)]));
  const a = await ekranAc(GERCEK ? undefined : DB, {}); const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  const giden = [];
  s.on("request", (q) => { if (q.method() === "GET" || !/rpc\/fis_kes/.test(q.url())) return; try { const g = JSON.parse(q.postData() || "null"); ((((g || {}).p || {}).stok || {}).satirlar || []).forEach((x) => giden.push(x)); } catch (e) { /* yük okunamadı */ } });
  const KIMLIKLI = fs.readFileSync(path.join(ISTEMCI, "src/150-stok-giris.jsx"), "utf8").includes("urunKimlikVaryantlari");
  yaz(`ekran-stok-kimlik-zincir · istemci ${surum()} (${KIMLIKLI ? "kimlik esaslı seçici" : "adlı seçici"}) · ${GERCEK ? "GERÇEK API KİPİ (yerel Supabase; giriş ekrandan)" : `PostgreSQL kipi (şablon ${SABLON})`} · paketler: ${PAKETLER.toUpperCase().split("").join(" + ").replace("O", "Ö")}`);
  // Bir adım: ürün → renk seçeneği (etikete göre) → kutu (varyant kimliğine ya da ada göre) → Kaydet → ölç → Fişler'den iptal → ölç.
  const adim = async (baslik, { urun, renkEtiketi, kutu, miktar, beklenenSecenek, beklenenSatir, varyant, red }) => {
    yaz(`\n■ ${baslik}`); const m0 = await mik(); const b = giden.length;
    await O.modulAc(s, "Stok"); await s.waitForTimeout(800);
    if (!(await s.locator("[data-stok-giris-seridi]").count())) { await s.locator('button[title^="Bağımsız stok girişi"]').first().click(); await s.waitForTimeout(500); }
    await s.locator("[data-stok-giris-urun]").first().selectOption(urun); await s.waitForTimeout(500);
    const secenekler = await s.locator("[data-stok-giris-renk] option").evaluateAll((os) => os.filter((o) => o.value).map((o) => ({ deger: o.value, etiket: o.textContent })));
    const sec = secenekler.find((o) => (renkEtiketi ? o.etiket.includes(renkEtiketi) : true)) || secenekler[secenekler.length - 1];
    await s.locator("[data-stok-giris-renk]").first().selectOption(sec.deger); await s.waitForTimeout(400);
    const kutular = await s.locator("[data-stok-giris-miktar]").evaluateAll((is) => is.map((i) => ({ ad: i.getAttribute("data-stok-giris-miktar"), varyant: i.getAttribute("data-varyant-id"), etiket: i.closest("label").querySelector("span").textContent })));
    yaz(`  EKRAN · renk seçenekleri: ${JSON.stringify(secenekler)}`); yaz(`  EKRAN · seçilen renk: değer=${sec.deger} etiket="${sec.etiket}" · miktar kutuları: ${JSON.stringify(kutular)}`);
    const hedef = kutu ? s.locator(`[data-stok-giris-miktar][data-varyant-id="${kutu}"]`) : s.locator("[data-stok-giris-miktar]");
    await hedef.first().fill(String(miktar), { timeout: 8000 }); await s.locator("[data-stok-giris-seridi] .btn-save").first().click(); await s.waitForTimeout(5000);
    const t = kisa(await toastlar(s), 260); const fisNo = (t.match(/fiş: (MNL-\d+)/) || [])[1] || null; const m1 = await mik();
    const g = giden.slice(b).map((x) => ({ urunId: x.urunId, varyantId: x.varyantId || null, renkId: x.renkId || null, renk: x.renk || null, olcuId: x.olcuId || null, olcu: x.olcu || null, miktar: x.miktar }));
    const hv = fisNo ? (await c.query(`select h.varyant_id v, h.miktar::float m from public.stk_hareket h where h.fis_id = $1`, [fisNo])).rows : [];
    yaz(`  GİDEN · ${JSON.stringify(g)}`); yaz(`  SUNUCU · bildirim: ${t}`); yaz(`  HAREKET · fiş ${fisNo || "—"} → ${JSON.stringify(hv)} · miktar farkı: ${JSON.stringify(fark(m0, m1))}`);
    if (red) { k_(`${baslik.split(" · ")[0]} · çelişen seçim reddedildi (${red}); giden satır seçilen varyantı taşıyordu; hiçbir varyant değişmedi`, [new RegExp(red).test(t), g.map((x) => x.varyantId), fark(m0, m1)], [true, [varyant], {}]); await s.locator("[data-stok-giris-seridi] .btn-ghost").first().click().catch(() => {}); return; }
    k_(`${baslik.split(" · ")[0]} · ekrandaki seçenek değeri kimlik, etiketi ayırt edici`, [sec.deger, sec.etiket], beklenenSecenek);
    k_(`${baslik.split(" · ")[0]} · giden satır seçilen varyantın kimlikleriyle`, g, [beklenenSatir]);
    k_(`${baslik.split(" · ")[0]} · hareket seçilen varyanta yazıldı, yalnız o varyant değişti`, [hv, fark(m0, m1)], [[{ v: varyant, m: miktar }], { [varyant]: miktar }]);
    await O.modulAc(s, "Fişler"); await s.waitForTimeout(900); const secici = `[data-fis-kart="${fisNo}"]`; let silindi = false;
    if (await s.locator(secici).count()) { silindi = await O.sagTikSec(s, secici, "sil"); await s.waitForTimeout(400); if (silindi) { await s.locator("[data-evet-temizle]").first().click(); await s.waitForTimeout(3000); } }
    const m2 = await mik(); const fi = fisNo ? (await c.query(`select iptal from public.stk_fis where id = $1`, [fisNo])).rows[0] : null;
    yaz(`  İPTAL · ekrandan ${silindi ? "Sil seçildi" : "YAPILAMADI"} · fiş iptal: ${fi ? fi.iptal : "—"} · başlangıca göre fark: ${JSON.stringify(fark(m0, m2))}`);
    k_(`${baslik.split(" · ")[0]} · iptalden sonra bütün varyantlar başlangıç miktarında`, [fi && fi.iptal, fark(m0, m2)], [true, {}]);
  };
  await adim("A · DERİ · Kahve (iki Kahve kaydından K2 olanı; ürünün varyantı r-kahve-b'de) → +5", { urun: "h-deri", renkEtiketi: "Kahve", miktar: 5, varyant: "v-deri-kahve",
    beklenenSecenek: ["r-kahve-b", "Kahve — Renk · kod K2"], beklenenSatir: { urunId: "h-deri", varyantId: "v-deri-kahve", renkId: "r-kahve-b", renk: "Kahve", olcuId: null, olcu: null, miktar: 5 } });
  await adim("A2 · SÜET · Kahve (öbür Kahve kaydı, K1) → +4", { urun: "h-suet", renkEtiketi: "Kahve", miktar: 4, varyant: "v-suet-kahve",
    beklenenSecenek: ["r-kahve-a", "Kahve — Renk · kod K1"], beklenenSatir: { urunId: "h-suet", varyantId: "v-suet-kahve", renkId: "r-kahve-a", renk: "Kahve", olcuId: null, olcu: null, miktar: 4 } });
  await adim("B · SÜNGER · 40 (Boyut kaydı; aynı ad Beden grubunda da var) → +12", { urun: "h-sunger", kutu: "v-sunger-40", miktar: 12, varyant: "v-sunger-40",
    beklenenSecenek: ["__renksiz__", "Standart"], beklenenSatir: { urunId: "h-sunger", varyantId: "v-sunger-40", renkId: null, renk: null, olcuId: "olcu-mwng-40", olcu: "40", miktar: 12 } });
  await adim("C · İKİZ · aynı adlı iki \"40\" varyantından [Boyut] olanı → +7", { urun: "h-ikiz", kutu: "v-ikiz-boyut", miktar: 7, varyant: "v-ikiz-boyut",
    beklenenSecenek: ["__renksiz__", "Standart"], beklenenSatir: { urunId: "h-ikiz", varyantId: "v-ikiz-boyut", renkId: null, renk: null, olcuId: "olcu-mwng-40", olcu: "40", miktar: 7 } });
  if (PAKET_Y) await adim("D · İKİZ · [Beden] kaydındaki \"40\" varyantı (ürün Boyut) → +3", { urun: "h-ikiz", kutu: "v-ikiz-beden", miktar: 3, varyant: "v-ikiz-beden", red: "KR062" });
  const red = (a.k.gunluk || []).filter((y) => !["GET", "HEAD", "OPTIONS"].includes(y.m) && y.durum >= 400).map((y) => `${y.m} ${y.yol.slice(0, 30)} ${y.durum} ${y.kod || ""}`);
  yaz(`\n  reddedilen yazmalar: ${JSON.stringify(red)} · sayfa hataları: ${JSON.stringify(a.hatalar)}`);
  k_(`beklenen dışında ret yok${PAKET_Y ? " (yalnız D adımındaki KR062)" : ""}; sayfa hatası yok`, [red.filter((x) => !/KR062/.test(x)), a.hatalar], [[], []]);
  k_("sınama sonunda varyant sayısı aynı (yeni varyant açılmadı)", Number((await c.query(`select count(*)::int n from public.stk_varyant where urun_id like 'h-%'`)).rows[0].n), V.length);
  yaz(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-stok-kimlik-zincir-${surum()}-${PAKETLER}${GERCEK ? "-supabase" : ""}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("SINAMA DÜZENEĞİ HATASI:", e.stack || e); process.exit(2); });
