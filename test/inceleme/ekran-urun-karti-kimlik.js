#!/usr/bin/env node
// ÜRÜN KARTI — KİMLİK ESASLI VARYANT EKLEME (29 Kasım). Kullanıcı: "Aynı adlı renkleri ve Beden/Boyut ölçülerini ayırt et; ilk varyant
// oluşturmayı, eşzamanlı oluşturmayı ve pasif kayda giriş reddini ekran üzerinden doğrula. Kimlikler okunamazsa belirsiz ad eşleşmesiyle
// varyant oluşturma; açıklayıcı hata göster."
// Düzenek: "Kahve" adında İKİ etkin renk kaydı (r-kahve-a kod K1, r-kahve-b kod K2); "40" / "41" hem Beden (b-40, b-41) hem Boyut
// (olcu-mwng-40 / -41) grubunda; "Lacivert" (r-lacivert) sayfa açıldıktan SONRA sunucuda pasife alınır (bayat ekran).
//   1 · YENİ (hiç varyantı yok) → kart › Boyut Ekle › 40          → İLK varyant Boyut 40 kaydında; giden yükte ölçü kimliği
//   2 · YENİ → kart › Renk Ekle › "Kahve — Renk · kod K2"          → varyant r-kahve-b'de; giden yükte renk kimliği
//   3 · YENİ → kart › Renk Ekle › yalnız "Kahve" yazıp Ekle        → hangisi belli değil: varyant AÇILMAZ, açıklama gösterilir, istek gitmez
//   4 · EŞ (hiç varyantı yok) → iki cihaz aynı anda Boyut 41 ekler → TEK varyant
//   5 · PASİF → kart › Renk Ekle › Lacivert (sunucuda pasif oldu)  → sunucu reddeder (KR074), ekranda gösterilir, varyant açılmaz
//   6 · STOK GİRİŞİ: ekranda etkin görünen varyant sunucuda pasife alındı → Giriş reddedilir (KR074); yenileyince giriş kutusu kapalı
//   7 · Kimlik tabloları OKUNAMAZSA → kart › Boyut Ekle › 41       → varyant AÇILMAZ, açıklama gösterilir, istek gitmez
// Kipler: yerel Supabase (KOPRU_SUPABASE; PAKETLER=kvosy) ve yerel PostgreSQL (EKRAN_SABLON=b12_vosy | b12_vo).
const fs = require("fs"), path = require("path");
const { execFileSync } = require("child_process");
const GERCEK = !!process.env.KOPRU_SUPABASE;
const SB_PG = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
if (GERCEK && !process.env.KOPRU_SUPABASE_DB) process.env.KOPRU_SUPABASE_DB = SB_PG;
const { ekranAc, toastlar, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const G = path.join(__dirname, "..", "..", "stok-v2", "guvenlik");
const SABLON = process.env.EKRAN_SABLON || "b12_vosy", DB = "b12_kart";
const PAKETLER = GERCEK ? (process.env.PAKETLER || "kvosy") : (SABLON.match(/_(vosyr|vosy|vos|vo)$/) ? "k" + SABLON.match(/_(vosyr|vosy|vos|vo)$/)[1] : "kvosy");
const PAKET_Y = /y/.test(PAKETLER);
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 260) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const surumEnAz = (h) => { const p = (x) => String(x || "0").split(".").map(Number); const a = p(surum()), b = p(h); for (let i = 0; i < 3; i += 1) { if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0); } return true; };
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
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif, kod) values ('r-kahve-a', 'Kahve', 'renk', true, 'K1'), ('r-kahve-b', 'Kahve', 'renk', true, 'K2'), ('r-lacivert', 'Lacivert', 'renk', true, 'L1'), ('r-bordo', 'Bordo', 'renk', true, 'B1')`);
  await c.query(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{bedenler}', (veri -> 'bedenler') || '[{"id":"olcu-mwng-40","ad":"40","tip":"Boyut"},{"id":"olcu-mwng-41","ad":"41","tip":"Boyut"}]'::jsonb),
     '{renkler}', (veri -> 'renkler') || '[{"id":"r-kahve-a","ad":"Kahve","kod":"K1","barkodKodu":"13"},{"id":"r-kahve-b","ad":"Kahve","kod":"K2","barkodKodu":"14"},{"id":"r-lacivert","ad":"Lacivert","kod":"L1","barkodKodu":"15"},{"id":"r-bordo","ad":"Bordo","kod":"B1","barkodKodu":"16"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-yeni', 'YENİ', 'Hammadde', null, 'Boyut', 'adet', 971), ('h-es', 'EŞ', 'Hammadde', null, 'Boyut', 'adet', 972),
     ('h-pasif', 'PASİF', 'Hammadde', null, 'Beden', 'desi', 973), ('h-stok', 'STOKLU', 'Hammadde', null, 'Beden', 'desi', 974), ('h-okunmaz', 'OKUNMAZ', 'Hammadde', null, 'Boyut', 'adet', 975)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-pasif-bordo', 'h-pasif', 'r-bordo', null), ('v-stok-bordo', 'h-stok', 'r-bordo', null)`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('h-ac-stok', 'f-acilis', 'v-stok-bordo', 'h-stok', 50, 'Sayım', now())`);
  await c.query("commit"); if (GERCEK) await new Promise((r) => setTimeout(r, 1500));
  const vary = async (u) => (await c.query(`select coalesce(r.id, '-') || '/' || coalesce(o.id, '-') k from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = $1 order by 1`, [u])).rows.map((x) => x.k);
  const ac = async (secenek = {}) => { const a = await ekranAc(GERCEK ? undefined : DB, secenek); a.sayfa.on("dialog", (d) => d.accept().catch(() => {})); a.giden = [];
    a.sayfa.on("request", (q) => { if (q.method() === "GET" || !/rpc\/stk_yaz|rpc\/stk_varyant_ac/.test(q.url())) return; try { const g = JSON.parse(q.postData() || "null"); (((g || {}).p || {}).varyantAc || []).forEach((x) => a.giden.push({ urunId: x.urunId, renkId: x.renkId || null, renk: x.renk || null, olcuId: x.olcuId || null, olcu: x.olcu || null })); } catch (e) { /* yük okunamadı */ } });
    return a; };
  const kartAc = async (s, ad) => { await O.modulAc(s, "Stok"); await s.waitForTimeout(900);
    const tikla = () => s.evaluate((urunAd) => { const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === urunAd && e.children.length === 0);
      let p = el; for (let i = 0; i < 6 && p; i += 1, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return true; } } return false; }, ad);
    if (!(await tikla())) { await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && /^Hammadde/.test(x.textContent.trim())); if (b) b.click(); }); await s.waitForTimeout(700); await tikla(); }
    await s.waitForTimeout(1000);
    if (!(await s.locator("[data-kart-renk-ekle-ac]:visible, [data-kart-boyut-ekle-ac]:visible, [data-kart-renk-arama]:visible").count())) { await s.getByText("Renk / beden ekle", { exact: false }).first().click().catch(() => {}); await s.waitForTimeout(500); } };
  const olcuEkle = async (s, tip, ad) => { await s.locator(tip === "Boyut" ? "[data-kart-boyut-ekle-ac]:visible" : "[data-kart-beden-ekle-ac]:visible").first().click(); await s.waitForTimeout(400);
    const sec = await s.locator("[data-kart-olcu-sec]:visible option").evaluateAll((os) => os.filter((o) => o.value).map((o) => ({ deger: o.value, ad: o.getAttribute("data-olcu-ad"), etiket: o.textContent })));
    const hedef = sec.find((o) => o.ad === ad); if (hedef) await s.locator("[data-kart-olcu-sec]:visible").first().selectOption(hedef.deger); await s.waitForTimeout(200); return { sec, hedef, dugme: s.locator("[data-kart-olcu-ekle]:visible").first() }; };
  const renkYaz = async (s, yazi) => { if (!(await s.locator("[data-kart-renk-arama]:visible").count())) { await s.locator("[data-kart-renk-ekle-ac]:visible").first().click(); await s.waitForTimeout(400); }
    const kutu = s.locator("[data-kart-renk-arama]:visible").first(); await kutu.click(); await kutu.fill(yazi); await s.waitForTimeout(400);
    return s.evaluate(() => [...document.querySelectorAll("[data-aramali-oneri]")].map((b) => b.getAttribute("data-aramali-oneri"))); };
  const renkEkleDugme = (s) => s.locator("[data-kart-renk-ekle]:visible").first();
  yaz(`ekran-urun-karti-kimlik · istemci ${surum()} · ${GERCEK ? "GERÇEK API KİPİ (yerel Supabase; giriş ekrandan)" : `PostgreSQL kipi (şablon ${SABLON})`} · paketler: ${PAKETLER.toUpperCase().split("").join(" + ").replace("O", "Ö")}`);
  const a = await ac(); const s = a.sayfa;
  // Ekran hazırlandıktan SONRA, Kaydet / Ekle'den hemen önce sunucuda pasife alma (ekran bayat kalır → sunucunun reddi ölçülür).
  const pasifYap = async (sql) => { await c.query("begin"); await c.query("set local session_replication_role = replica"); await c.query(sql); await c.query("commit"); };

  yaz(`\n■ 1 · İLK VARYANT: YENİ (hiç varyantı yok) › Boyut Ekle › 40   ("40" Beden grubunda da tanımlı)`);
  await kartAc(s, "YENİ"); let b = a.giden.length; const o1 = await olcuEkle(s, "Boyut", "40"); await o1.dugme.click(); await s.waitForTimeout(5000);
  yaz(`  EKRAN · Boyut seçenekleri: ${JSON.stringify(o1.sec)} · seçilen değer: ${o1.hedef && o1.hedef.deger}`); yaz(`  GİDEN · ${JSON.stringify(a.giden.slice(b))} · bildirim: ${kisa(await toastlar(s), 120)}`); yaz(`  SUNUCU · YENİ varyantları (renk/ölçü kimliği): ${JSON.stringify(await vary("h-yeni"))}`);
  k_("1 · seçenek değeri ölçü kimliği; ilk varyant Boyut 40 kaydında açıldı (Beden 40 değil), giden yükte ölçü kimliği", [o1.hedef && o1.hedef.deger, a.giden.slice(b).map((x) => x.olcuId), await vary("h-yeni")], ["olcu-mwng-40", ["olcu-mwng-40"], ["-/olcu-mwng-40"]]);

  yaz(`\n■ 2 · AYNI ADLI İKİ RENK: YENİ › Renk Ekle › "Kahve — Renk · kod K2"`);
  b = a.giden.length; const on2 = await renkYaz(s, "Kah"); yaz(`  EKRAN · "Kah" yazınca öneriler: ${JSON.stringify(on2)}`);
  await s.locator('[data-aramali-oneri="Kahve — Renk · kod K2"]').first().dispatchEvent("mousedown").catch(() => {}); await s.waitForTimeout(300); await renkEkleDugme(s).click().catch(() => {}); await s.waitForTimeout(5000);
  yaz(`  GİDEN · ${JSON.stringify(a.giden.slice(b))} · bildirim: ${kisa(await toastlar(s), 120)}`); yaz(`  SUNUCU · YENİ varyantları: ${JSON.stringify(await vary("h-yeni"))}`);
  k_("2 · iki Kahve kaydı ekranda kodla ayrışıyor; seçilen K2 kaydının kimliği gitti, varyant r-kahve-b'de açıldı", [on2.filter((x) => /^Kahve/.test(x)).sort(), [...new Set(a.giden.slice(b).map((x) => x.renkId))], await vary("h-yeni")],
    // 1.744.73 ve sonrası (kullanıcı kararı "Yeni renk ekle renksizi ne yerine koyar ne sessizce kaldırır"): 1. adımın açtığı renksiz Boyut 40
    // varyantı YERİNDE KALIR, Kahve ayrı varyant açılır. 1.744.71 ve öncesi renksizi sessizce yeni rengin yerine koyuyordu.
    [["Kahve — Renk · kod K1", "Kahve — Renk · kod K2"], ["r-kahve-b"], surumEnAz("1.744.73") ? ["-/olcu-mwng-40", "r-kahve-b/olcu-mwng-40"] : ["r-kahve-b/olcu-mwng-40"]]);

  yaz(`\n■ 3 · BELİRSİZ AD: EŞ › Renk Ekle › yalnız "Kahve" yazıp Ekle (listeden seçmeden)`);
  await kartAc(s, "EŞ"); b = a.giden.length; const v3 = await vary("h-es"); await renkYaz(s, "Kahve"); await s.keyboard.press("Escape").catch(() => {}); await renkEkleDugme(s).click().catch(() => {}); await s.waitForTimeout(2500);
  const t3 = kisa(await toastlar(s)); yaz(`  EKRAN · bildirim: ${t3}`); yaz(`  GİDEN · ${JSON.stringify(a.giden.slice(b))} · SUNUCU · EŞ varyantları: ${JSON.stringify(await vary("h-es"))}`);
  k_("3 · ada bakarak varyant açılmadı: açıklama gösterildi, sunucuya istek gitmedi, varyant yok", [/2 renk kaydı var/.test(t3), a.giden.slice(b), await vary("h-es")], [true, [], v3]);
  await s.keyboard.press("Escape").catch(() => {});

  yaz(`\n■ 4 · EŞZAMANLI: iki cihaz aynı anda EŞ › Boyut Ekle › 41`);
  const a2 = await ac(); await kartAc(a2.sayfa, "EŞ"); await kartAc(s, "EŞ"); const [e1, e2] = [await olcuEkle(s, "Boyut", "41"), await olcuEkle(a2.sayfa, "Boyut", "41")];
  await Promise.all([e1.dugme.click(), e2.dugme.click()]); await s.waitForTimeout(12000);
  const cak = async (x) => x.sayfa.evaluate(() => [...document.querySelectorAll("*")].filter((e) => e.children.length === 0 && e.getBoundingClientRect().width > 0 && /çakış|Başka cihaz/i.test(e.textContent || "")).map((e) => e.textContent.trim().slice(0, 90)).slice(0, 2));
  const g1 = a.giden.filter((x) => x.urunId === "h-es"), g2 = a2.giden.filter((x) => x.urunId === "h-es");
  yaz(`  GİDEN · cihaz 1: ${JSON.stringify(g1)} · cihaz 2: ${JSON.stringify(g2)}`); yaz(`  EKRAN · cihaz 1: ${JSON.stringify(await cak(a))} · cihaz 2: ${JSON.stringify(await cak(a2))}`); yaz(`  SUNUCU · EŞ varyantları: ${JSON.stringify(await vary("h-es"))}`);
  yaz("  NOT: ürün kartı yazması önce ürün satırını SÜRÜM KOŞULUYLA günceller; aynı anda gelen iki cihazdan biri orada çakışma alır ve varyant isteğini");
  yaz("       o turda göndermez (tazeleyince varyantı görür). İki varyant isteğinin sunucuya AYNI ANDA ulaştığı durum y-sunucu-sina Y17'de ölçülür (tek varyant).");
  k_("4 · iki cihaz aynı anda ilk varyantı ekledi: sunucuda TEK varyant (Boyut 41 kaydında); giden her istek ölçü kimliğiyle", [await vary("h-es"), [...new Set([...g1, ...g2].map((x) => x.olcuId))], g1.length + g2.length >= 1], [["-/olcu-mwng-41"], ["olcu-mwng-41"], true]);

  yaz(`\n■ 5 · PASİF RENK KAYDI: PASİF › Renk Ekle › Lacivert (sayfa açıldıktan sonra sunucuda pasife alındı; ekran bunu bilmiyor)`);
  await kartAc(s, "PASİF"); b = a.giden.length; const v5 = await vary("h-pasif"); await renkYaz(s, "Lac"); await s.locator('[data-aramali-oneri="Lacivert"]').first().dispatchEvent("mousedown").catch(() => {}); await s.waitForTimeout(300);
  await pasifYap(`update public.stk_renk set aktif = false where id = 'r-lacivert'`); await renkEkleDugme(s).click().catch(() => {}); await s.waitForTimeout(6000);
  const t5 = kisa(await toastlar(s), 420); yaz(`  GİDEN · ${JSON.stringify(a.giden.slice(b))}`); yaz(`  EKRAN · bildirim: ${t5}`); yaz(`  SUNUCU · PASİF varyantları: ${JSON.stringify(await vary("h-pasif"))}`);
  if (PAKET_Y) k_("5a · bayat ekrandan pasif renk kaydıyla varyant açma sunucuda reddedildi (KR074), ekranda gösterildi; varyant açılmadı", [/KR074/.test(t5), [...new Set(a.giden.slice(b).filter((x) => x.urunId === "h-pasif").map((x) => x.renkId))], await vary("h-pasif")], [true, ["r-lacivert"], v5]);
  const a5 = await ac(); await kartAc(a5.sayfa, "PASİF"); await renkYaz(a5.sayfa, "Lacivert"); await a5.sayfa.keyboard.press("Escape").catch(() => {}); await renkEkleDugme(a5.sayfa).click().catch(() => {}); await a5.sayfa.waitForTimeout(2500);
  const t5b = kisa(await toastlar(a5.sayfa), 300); yaz(`  EKRAN (pasifliği bilen yeni oturum) · bildirim: ${t5b} · giden: ${JSON.stringify(a5.giden)} · varyantlar: ${JSON.stringify(await vary("h-pasif"))}`);
  if (PAKET_Y) k_("5b · pasifliği bilen ekran isteği hiç göndermedi, sebebini söyledi; varyant açılmadı", [/kaydı pasif/.test(t5b), a5.giden, await vary("h-pasif")], [true, [], v5]);
  else yaz("  (Paket Y yok: bayat ekranın isteğini sunucu reddetmedi — pasif renk kaydıyla varyant AÇILDI; bu bugünkü sunucu davranışı, 5a / 5b ölçülmedi)");
  await a5.tarayici.close().catch(() => {}); await a5.k.kapat().catch(() => {});

  yaz(`\n■ 6 · PASİF VARYANTA GİRİŞ: STOKLU · Bordo (ekranda etkin görünüyor, sunucuda pasife alındı) › Stok girişi +5`);
  const m6 = async () => Number((await c.query(`select coalesce(sum(miktar) filter (where not coalesce(iptal, false)), 0)::float m from public.stk_hareket where varyant_id = 'v-stok-bordo'`)).rows[0].m);
  const a6 = await ac(); const s6 = a6.sayfa;
  const giris = async (s = s6) => { await O.modulAc(s, "Stok"); await s.waitForTimeout(800); if (!(await s.locator("[data-stok-giris-seridi]").count())) { await s.locator('button[title^="Bağımsız stok girişi"]').first().click(); await s.waitForTimeout(500); }
    await s.locator("[data-stok-giris-urun]").first().selectOption("h-stok"); await s.waitForTimeout(400); await s.locator("[data-stok-giris-renk]").first().selectOption("r-bordo").catch(() => {}); await s.waitForTimeout(400);
    return s.locator('[data-stok-giris-miktar][data-varyant-id="v-stok-bordo"]').first(); };
  const k6 = await giris(); const kapali0 = await k6.isDisabled().catch(() => null); if (kapali0 === false) { await k6.fill("5"); await pasifYap(`update public.stk_varyant set aktif = false where id = 'v-stok-bordo'`); await s6.locator("[data-stok-giris-seridi] .btn-save").first().click(); await s6.waitForTimeout(5000); }
  const t6 = kisa(await toastlar(s6), 320); yaz(`  EKRAN (bayat) · giriş kutusu kapalı mı: ${kapali0} · bildirim: ${t6}`); yaz(`  SUNUCU · varyant miktarı: ${await m6()}`);
  if (PAKET_Y) k_("6a · bayat ekrandan pasif varyanta giriş sunucuda reddedildi (KR074), ekranda gösterildi; miktar değişmedi", [kapali0, /KR074/.test(t6), await m6()], [false, true, 50]);
  await s6.locator("[data-stok-giris-seridi] .btn-ghost").first().click().catch(() => {}); const a6b = await ac(); const k6b = await giris(a6b.sayfa); const kapali1 = await k6b.isDisabled().catch(() => null);
  const etiket6 = await a6b.sayfa.locator("[data-stok-giris-renk] option").evaluateAll((os) => os.filter((o) => o.value).map((o) => o.textContent)); const kutuEtiket = await k6b.evaluate((i) => i.closest("label").querySelector("span").textContent).catch(() => "");
  yaz(`  EKRAN (yenilenince) · giriş kutusu kapalı mı: ${kapali1} · kutu etiketi: "${kutuEtiket}" · renk seçenekleri: ${JSON.stringify(etiket6)}`);
  k_("6b · sayfa yenilenince pasif varyantın giriş kutusu kapalı ve \"(pasif)\" işaretli", [kapali1, /pasif/.test(kutuEtiket)], [true, true]);
  for (const x of [a6, a6b]) { x.hatalar.forEach((h) => a.hatalar.push(h)); await x.tarayici.close().catch(() => {}); await x.k.kapat().catch(() => {}); }

  yaz(`\n■ 7 · KİMLİKLER OKUNAMAZSA: kimlik tabloları (stk_varyant / stk_renk / stk_olcu) okunamayan cihazda OKUNMAZ › Boyut Ekle › 41`);
  const a3 = await ac({ mudahale: async (sf) => sf.route(/\/(stk_varyant|stk_renk|stk_olcu)\?/, (r) => r.abort()) });
  await kartAc(a3.sayfa, "OKUNMAZ"); const o7 = await olcuEkle(a3.sayfa, "Boyut", "41"); await o7.dugme.click(); await a3.sayfa.waitForTimeout(3500);
  const t7 = kisa(await toastlar(a3.sayfa), 320); yaz(`  EKRAN · bildirim: ${t7}`); yaz(`  GİDEN · ${JSON.stringify(a3.giden.filter((x) => x.urunId === "h-okunmaz"))} · SUNUCU · OKUNMAZ varyantları: ${JSON.stringify(await vary("h-okunmaz"))}`);
  k_("7 · kimlikler okunamayınca varyant açılmadı: açıklama gösterildi, istek gitmedi", [/kimlikleri sunucudan okunamadı/.test(t7), a3.giden.filter((x) => x.urunId === "h-okunmaz"), await vary("h-okunmaz")], [true, [], []]);

  const hata = [a, a2, a3].flatMap((x) => x.hatalar); const red = [a, a2, a3].flatMap((x) => (x.k.gunluk || []).filter((y) => !["GET", "HEAD", "OPTIONS"].includes(y.m) && y.durum >= 400).map((y) => `${y.m} ${y.yol.slice(0, 30)} ${y.durum} ${y.kod || ""}`));
  yaz(`\n  reddedilen yazmalar: ${JSON.stringify(red)} · sayfa hataları: ${JSON.stringify(hata)}`);
  k_(`beklenen dışında ret yok${PAKET_Y ? " (yalnız 5a ve 6a adımlarındaki KR074)" : ""}; sayfa hatası yok`, [red.filter((x) => !/KR074/.test(x)), hata], [[], []]);
  const ikiz = (await c.query(`select count(*)::int n from (select v.urun_id from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id group by v.urun_id, coalesce(public.stk_nrm(r.ad), ''), coalesce(public.stk_nrm(o.ad), '') having count(*) > 1) q`)).rows[0].n;
  k_("sınama sonunda veritabanında ikiz varyant yok", ikiz, 0);
  yaz(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-urun-karti-kimlik-${surum()}-${PAKETLER}${GERCEK ? "-supabase" : ""}.txt`), satirlar.join("\n") + "\n");
  for (const x of [a, a2, a3]) { await x.tarayici.close().catch(() => {}); await x.k.kapat().catch(() => {}); } await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("SINAMA DÜZENEĞİ HATASI:", e.stack || e); process.exit(2); });
