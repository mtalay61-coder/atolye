#!/usr/bin/env node
// KİMLİK ESASLI YOLLAR — YENİ ÜRÜN FORMU · "SUNUCUYA KAYDEDİLMEDİ" İŞARETİ · REDDEDİLENİN YENİDEN GÖNDERİLMEMESİ · CARİ FİŞİ (29 Kasım, 1.744.55)
// Düzenek: "Kahve" adında İKİ etkin renk kaydı (K1, K2); "Lacivert" sayfa hazırlandıktan sonra sunucuda pasife alınır.
//   1 · Yeni ürün formu › hammadde, renk "Kahve" › Kaydet → hangi kayıt olduğu SORULUR; Vazgeç → ürün kaydedilmez
//   2 · Aynı form, pencerede K2 seçilir → ürün açılır, varyant r-kahve-b'de; giden yükte renk kimliği
//   3 · Ürün kartı › pasif olmuş Lacivert eklenir → sunucu reddeder: satırda "Sunucuya kaydedilmedi", bildirim "EKLENMEDİ" (başarı değil)
//   4 · 75 sn beklenir → reddedilen istek kendiliğinden yeniden gönderilmez
//   5 · Aynı ürüne geçerli renk (Kahve K1) eklenir → istekte YALNIZ Kahve var (Lacivert yok), kaydedilir; Lacivert işareti durur
//   6 · İşaretli Lacivert satırı kaldırılır → sunucuya kaldırma isteği gitmez, işaret kalkar
//   7 · Cari › satış fişi › mevcut varyant (STOKLU · Bordo) → fiş satırı VARYANT KİMLİĞİYLE gider, o varyanttan düşer
const fs = require("fs"), path = require("path");
const { execFileSync } = require("child_process");
const GERCEK = !!process.env.KOPRU_SUPABASE;
const SB_PG = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
if (GERCEK && !process.env.KOPRU_SUPABASE_DB) process.env.KOPRU_SUPABASE_DB = SB_PG;
const { ekranAc, toastlar, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const G = path.join(__dirname, "..", "..", "stok-v2", "guvenlik");
const SABLON = process.env.EKRAN_SABLON || "b12_vosy", DB = "b12_yollar";
const PAKETLER = GERCEK ? (process.env.PAKETLER || "kvosy") : (SABLON.match(/_(vosy|vos|vo)$/) ? "k" + SABLON.match(/_(vosy|vos|vo)$/)[1] : "kvosy");
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 260) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const psqlSon = (args) => { const c = execFileSync("psql", ["-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", ...args], { stdio: ["ignore", "pipe", "pipe"], env: process.env }).toString().trim().split("\n"); return c[c.length - 1]; };
(async () => {
  let c;
  if (GERCEK) { execFileSync("bash", [path.join(__dirname, "../sb/sb-sifirla.sh"), "paketli"], { stdio: ["ignore", "pipe", "pipe"] });
    for (const d of ["73-y-geri-al.sql", "71-s-geri-al.sql", "59-v-geri-al.sql", "62-o-geri-al.sql"]) { try { psqlSon([SB_PG, "-f", path.join(G, d)]); } catch (e) { /* kurulu değilse */ } }
    for (const d of ["26-b1-uygula.sql", "52-k-uygula.sql", "59-v-uygula.sql", "62-o-uygula.sql", "71-s-uygula.sql", "73-y-uygula.sql"]) psqlSon([SB_PG, "-f", path.join(G, d)]);
    psqlSon([SB_PG, "-c", "notify pgrst, 'reload schema'"]); c = new Client({ connectionString: SB_PG }); await c.connect();
  } else { const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
    await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end(); c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); }
  const sessiz = async (sql) => { await c.query("begin"); await c.query("set local session_replication_role = replica"); await c.query(sql); await c.query("commit"); };
  await sessiz(`insert into public.stk_renk (id, ad, tur, aktif, kod) values ('r-kahve-a', 'Kahve', 'renk', true, 'K1'), ('r-kahve-b', 'Kahve', 'renk', true, 'K2'), ('r-lacivert', 'Lacivert', 'renk', true, 'L1'), ('r-bordo', 'Bordo', 'renk', true, 'B1');
    update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"id":"r-kahve-a","ad":"Kahve","kod":"K1","barkodKodu":"13"},{"id":"r-kahve-b","ad":"Kahve","kod":"K2","barkodKodu":"14"},{"id":"r-lacivert","ad":"Lacivert","kod":"L1","barkodKodu":"15"},{"id":"r-bordo","ad":"Bordo","kod":"B1","barkodKodu":"16"}]'::jsonb)
      || case when jsonb_array_length(coalesce(veri -> 'birimler', '[]'::jsonb)) = 0 then '{"birimler":[{"id":"br-desi","ad":"desi"}]}'::jsonb else '{}'::jsonb end where id = 'tekil';
    insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no, satis_fiyati) values ('h-pasif', 'PASİF', 'Hammadde', null, 'Beden', 'desi', 973, 0), ('h-stok', 'STOKLU', 'Hammadde', null, 'Beden', 'desi', 974, 10);
    insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-pasif-bordo', 'h-pasif', 'r-bordo', null), ('v-stok-bordo', 'h-stok', 'r-bordo', null);
    insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now());
    insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('h-ac-stok', 'f-acilis', 'v-stok-bordo', 'h-stok', 50, 'Sayım', now())`);
  if (GERCEK) await new Promise((r) => setTimeout(r, 1500));
  const vary = async (u) => (await c.query(`select coalesce(v.renk_id, '-') || '/' || coalesce(v.olcu_id, '-') k from public.stk_varyant v where v.urun_id = $1 order by 1`, [u])).rows.map((x) => x.k);
  const a = await ekranAc(GERCEK ? undefined : DB, {}); const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  const t0 = Date.now(); const kopru = [], fisler = [];
  s.on("request", (q) => { if (q.method() === "GET") return; let g = null; try { g = JSON.parse(q.postData() || "null"); } catch (e) { return; }
    if (/rpc\/stk_yaz/.test(q.url())) kopru.push({ sn: Math.round((Date.now() - t0) / 1000), ac: (((g || {}).p || {}).varyantAc || []).map((x) => `${x.urunId}:${x.renk || "-"}:${x.renkId || "-"}`), kaldir: (((g || {}).p || {}).varyantKaldir || []).map((x) => `${x.urunId}:${x.renk || "-"}`) });
    if (/rpc\/fis_kes/.test(q.url())) ((((g || {}).p || {}).stok || {}).satirlar || []).forEach((x) => fisler.push({ urunId: x.urunId, varyantId: x.varyantId || null, renkId: x.renkId || null, renk: x.renk || null, miktar: x.miktar })); });
  const tikla = (metin, kesin = true) => s.evaluate(([m, k]) => { const b = [...document.querySelectorAll("button")].find((x) => x.getBoundingClientRect().width > 0 && (k ? x.textContent.trim() === m : x.textContent.includes(m))); if (b) b.click(); return !!b; }, [metin, kesin]);
  yaz(`ekran-kimlik-yollar · istemci ${surum()} · ${GERCEK ? "GERÇEK API KİPİ (yerel Supabase; giriş ekrandan)" : `PostgreSQL kipi (şablon ${SABLON})`} · paketler: ${PAKETLER.toUpperCase().split("").join(" + ").replace("O", "Ö")}`);

  // ---- 1-2 · YENİ ÜRÜN FORMU
  const formDoldur = async (ad) => { await O.modulAc(s, "Stok"); await s.waitForTimeout(800); await tikla("Ürün Ekle", false); await s.waitForTimeout(800);
    await s.evaluate((urunAd) => { const l = [...document.querySelectorAll("label")].find((x) => /^Ürün Adı/.test(x.textContent.trim())); const i = l && l.querySelector("input"); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(i, urunAd); i.dispatchEvent(new Event("input", { bubbles: true })); }, ad);
    const kutu = s.locator("[data-hammadde-renk-arama]").first(); await kutu.click(); await kutu.fill("Kah"); await s.waitForTimeout(400);
    const sec = await s.evaluate(() => [...document.querySelectorAll("[data-aramali-secenek]")].map((b) => b.getAttribute("data-aramali-secenek")));
    await s.locator('[data-aramali-secenek="Kahve"]').first().dispatchEvent("mousedown"); await s.waitForTimeout(300);
    await s.evaluate(() => { const cb = [...document.querySelectorAll('input[type="checkbox"]')].find((x) => /beden\/ölçü yok/.test((x.parentElement || {}).textContent || "")); if (cb && !cb.checked) cb.click(); }); await s.waitForTimeout(200);
    await tikla("Matris Oluştur", false); await s.waitForTimeout(400);
    await s.evaluate(() => { const b = [...document.querySelectorAll("button.btn-save")].find((x) => x.getBoundingClientRect().width > 0); if (b) b.click(); }); await s.waitForTimeout(1200); return sec; };
  const urunVar = async (ad) => Number((await c.query(`select count(*)::int n from public.urunler where ad = $1`, [ad])).rows[0].n);
  yaz(`\n■ 1 · YENİ ÜRÜN FORMU: hammadde "FORM DERİ", renk "Kahve" (iki kayıt) › Kaydet › pencerede VAZGEÇ`);
  await formDoldur("FORM DERİ"); const adaylar = await s.locator("[data-kimlik-aday]").evaluateAll((bs) => bs.map((b) => `${b.getAttribute("data-kimlik-aday")} · ${b.textContent.trim()}`));
  yaz(`  EKRAN · kayıt seçme penceresi adayları: ${JSON.stringify(adaylar)}`); await s.locator("[data-kimlik-vazgec]").first().click().catch(() => {}); await s.waitForTimeout(2500);
  const t1 = kisa(await toastlar(s)); yaz(`  EKRAN · bildirim: ${t1} · SUNUCU · "FORM DERİ" ürünü: ${await urunVar("FORM DERİ")}`);
  k_("1 · aynı adlı iki renk için kayıt SORULDU (tür + kodla); vazgeçilince ürün kaydedilmedi, istek gitmedi", [adaylar, /kaydedilmedi/.test(t1), await urunVar("FORM DERİ"), kopru.length], [["r-kahve-a · Kahve — Renk · kod K1", "r-kahve-b · Kahve — Renk · kod K2"], true, 0, 0]);
  yaz(`\n■ 2 · AYNI FORM › Kaydet › pencerede K2 seçilir`);
  await s.evaluate(() => { const b = [...document.querySelectorAll("button.btn-save")].find((x) => x.getBoundingClientRect().width > 0); if (b) b.click(); }); await s.waitForTimeout(1000);
  await s.locator('[data-kimlik-aday="r-kahve-b"]').first().click().catch(() => {}); await s.waitForTimeout(6000);
  const fid = ((await c.query(`select id from public.urunler where ad = 'FORM DERİ'`)).rows[0] || {}).id; const v2 = fid ? await vary(fid) : [];
  yaz(`  GİDEN · ${JSON.stringify(kopru.map((x) => x.ac))} · bildirim: ${kisa(await toastlar(s), 100)} · SUNUCU · varyantlar: ${JSON.stringify(v2)}`);
  k_("2 · seçilen K2 kaydının kimliği köprüye taşındı; ürün açıldı, varyantı r-kahve-b'de", [v2, kopru.flatMap((x) => x.ac).map((x) => x.split(":").slice(1).join(":"))], [["r-kahve-b/-"], ["Kahve:r-kahve-b"]]);

  // ---- 3-6 · REDDEDİLEN SATIR
  const kart = async (ad) => { await O.modulAc(s, "Stok"); await s.waitForTimeout(900); await s.evaluate((u) => { const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === u && e.children.length === 0); let p = el; for (let i = 0; i < 6 && p; i += 1, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } } }, ad); await s.waitForTimeout(1000); };
  const renkEkle = async (yazi, oneri, once) => { await s.locator("[data-kart-renk-ekle-ac]:visible").first().click(); await s.waitForTimeout(400); const k = s.locator("[data-kart-renk-arama]:visible").first(); await k.click(); await k.fill(yazi); await s.waitForTimeout(400);
    await s.locator(`[data-aramali-oneri="${oneri}"]`).first().dispatchEvent("mousedown"); await s.waitForTimeout(300); if (once) await once(); await s.locator("[data-kart-renk-ekle]:visible").first().click(); };
  const isaret = () => s.locator("[data-sunucuya-kaydedilmedi]:visible").evaluateAll((es) => es.map((e) => `${e.getAttribute("data-sunucuya-kaydedilmedi")}: ${e.textContent.trim()}`));
  const PAKET_Y = /y/.test(PAKETLER);
  if (!PAKET_Y) yaz("\n■ 3–6 · ATLANDI: Paket Y kurulu değil — sunucu pasif renk kaydıyla varyant açmayı reddetmiyor (bugünkü sunucu davranışı); ret işareti ölçülemez");
  else {
  yaz(`\n■ 3 · ÜRÜN KARTI: PASİF › Renk Ekle › Lacivert (Ekle'den hemen önce sunucuda pasife alındı)`);
  await kart("PASİF"); let b = kopru.length; await renkEkle("Lac", "Lacivert", () => sessiz(`update public.stk_renk set aktif = false where id = 'r-lacivert'`));
  await s.waitForTimeout(6500); const t3 = kisa(await toastlar(s), 330); const baslik3 = await s.locator("[data-kaydedilmeyen-satir]:visible").first().textContent().catch(() => "");
  const matrisAc = async () => { if (!(await s.locator("[data-sunucuya-kaydedilmedi]:visible").count())) { await s.locator("button:visible", { hasText: /^Renkler ve / }).first().click().catch(() => {}); await s.waitForTimeout(500); } };
  await matrisAc(); const i3 = await isaret(); const tIlk = "";
  yaz(`  EKRAN · bildirim: ${t3}`); yaz(`  EKRAN · başlıktaki uyarı (matris kapalıyken): "${baslik3}"`); yaz(`  EKRAN · satır işareti: ${JSON.stringify(i3)} · işaretli hücre: ${await s.locator("[data-hucre-kaydedilmedi]:visible").count()} · SUNUCU · varyantlar: ${JSON.stringify(await vary("h-pasif"))}`);
  k_("3 · reddedilen satır kartta \"Sunucuya kaydedilmedi\" işaretli (başlıkta da uyarı); bildirim başarı DEĞİL (\"SUNUCUYA KAYDEDİLMEDİ\" + KR074); sunucuda varyant yok",
    [/1 satır sunucuya kaydedilmedi/.test(baslik3), /Renk eklendi/.test(tIlk + t3), /SUNUCUYA KAYDEDİLMEDİ/.test(t3) && /KR074/.test(t3), i3, await vary("h-pasif")], [true, false, true, ["Lacivert: Sunucuya kaydedilmedi"], ["r-bordo/-"]]);
  yaz(`\n■ 4 · 75 saniye beklenir (kendiliğinden yeniden gönderim var mı)`); b = kopru.length; await s.waitForTimeout(75000);
  const bekleyen = await s.evaluate(() => { const e = document.querySelector("[data-bekleyen-yazma]"); return e ? e.innerText.replace(/\s+/g, " ").slice(0, 150) : "yok"; });
  yaz(`  bu sürede giden köprü isteği: ${JSON.stringify(kopru.slice(b))} · bekleyen şeridi: ${bekleyen}`);
  k_("4 · kalıcı reddedilen istek kendiliğinden yeniden gönderilmedi; kayıt bekleyenlerde \"inceleme gerekiyor\" olarak duruyor (bekleyen yazma koruması yerinde)", [kopru.slice(b), /inceleme gerekiyor/.test(bekleyen)], [[], true]);
  yaz(`\n■ 5 · AYNI ÜRÜNE GEÇERLİ RENK: PASİF › Renk Ekle › "Kahve — Renk · kod K1"`); b = kopru.length; await renkEkle("Kah", "Kahve — Renk · kod K1"); let t5 = ""; for (let i = 0; i < 14; i += 1) { await s.waitForTimeout(500); const t = kisa(await toastlar(s), 200); if (t && !/gönderiliyor/.test(t)) { t5 = t; break; } }
  await s.waitForTimeout(2500); await matrisAc(); yaz(`  GİDEN · ${JSON.stringify(kopru.slice(b).map((x) => x.ac))} · bildirim: ${t5}`); yaz(`  EKRAN · satır işareti: ${JSON.stringify(await isaret())} · SUNUCU · varyantlar: ${JSON.stringify(await vary("h-pasif"))}`);
  k_("5 · istekte YALNIZ geçerli renk gitti (reddedilen Lacivert yeniden gönderilmedi); Kahve K1 kaydedildi, bildirim \"eklendi\"; Lacivert işareti duruyor",
    [kopru.slice(b).map((x) => x.ac), await vary("h-pasif"), /Renk eklendi/.test(t5), await isaret()], [[["h-pasif:Kahve:r-kahve-a"]], ["r-bordo/-", "r-kahve-a/-"], true, ["Lacivert: Sunucuya kaydedilmedi"]]);
  yaz(`\n■ 6 · İŞARETLİ SATIR KALDIRILIR: Lacivert`); b = kopru.length; await matrisAc(); const once6 = await isaret();
  const satir = s.locator("tr:visible", { has: s.locator('[data-sunucuya-kaydedilmedi="Lacivert"]') }).first();
  await satir.locator("[data-sil-onay]").first().click().catch(() => {}); await s.waitForTimeout(500); await s.locator("[data-sil-onayla]:visible").first().click().catch(() => {}); await s.waitForTimeout(6000);
  yaz(`  GİDEN · ${JSON.stringify(kopru.slice(b))} · EKRAN · satır işareti: ${JSON.stringify(await isaret())} · bildirim: ${kisa(await toastlar(s), 120)} · SUNUCU · varyantlar: ${JSON.stringify(await vary("h-pasif"))}`);
  k_("6 · işaretli satır kaldırıldı: sunucuya Lacivert için kaldırma / açma isteği gitmedi, işaret kalktı, sunucudaki varyantlar değişmedi", [once6, kopru.slice(b).flatMap((x) => [...x.ac, ...x.kaldir]).filter((x) => /Lacivert/.test(x)), await isaret(), await s.locator("[data-kaydedilmeyen-satir]:visible").count(), await vary("h-pasif")], [["Lacivert: Sunucuya kaydedilmedi"], [], [], 0, ["r-bordo/-", "r-kahve-a/-"]]);

  }
  // ---- 7 · CARİ FİŞİ
  yaz(`\n■ 7 · CARİ SATIŞ FİŞİ: Ekran Müşteri › STOKLU · Bordo × 4`);
  const a7 = await ekranAc(GERCEK ? undefined : DB, {}); const s7 = a7.sayfa; s7.on("dialog", (d) => d.accept().catch(() => {})); const f7 = [];
  s7.on("request", (q) => { if (!/rpc\/fis_kes/.test(q.url())) return; try { const g = JSON.parse(q.postData()); (((g.p || {}).stok || {}).satirlar || []).forEach((x) => f7.push({ urunId: x.urunId, varyantId: x.varyantId || null, renkId: x.renkId || null, renk: x.renk || null, miktar: x.miktar })); } catch (e) { /* */ } });
  let h7 = null; const m7 = async () => Number((await c.query(`select coalesce(sum(miktar) filter (where not coalesce(iptal, false)), 0)::float m from public.stk_hareket where varyant_id = 'v-stok-bordo'`)).rows[0].m);
  try { await O.modulAc(s7, "Cari"); await s7.waitForTimeout(700); await s7.locator('button:has-text("Ekran Müşteri")').last().click(); await s7.waitForTimeout(600); await s7.locator('[data-cari-fis-ac="Satış"]').first().click(); await s7.waitForTimeout(800);
    const uk = s7.locator("[data-urun-arama]").first(); await uk.click(); await uk.fill("STOKLU"); await s7.waitForTimeout(500);
    const et = await s7.evaluate(() => { const o = [...document.querySelectorAll("[data-aramali-secenek], [data-aramali-oneri], datalist option")].map((x) => x.getAttribute("data-aramali-secenek") || x.getAttribute("data-aramali-oneri") || x.value).find((x) => /STOKLU/.test(x || "")); return o || null; });
    if (et) { await uk.fill(et); await s7.waitForTimeout(300); const sn = s7.locator(`[data-aramali-secenek="${et}"], [data-aramali-oneri="${et}"]`).first(); if (await sn.count()) await sn.dispatchEvent("mousedown"); }
    await s7.waitForTimeout(400); const rk = s7.locator("[data-renk-arama]").first(); await rk.click(); await rk.fill("Bordo"); await s7.waitForTimeout(400); const rs = s7.locator('[data-aramali-secenek="Bordo"], [data-aramali-oneri="Bordo"]').first(); if (await rs.count()) await rs.dispatchEvent("mousedown"); await s7.waitForTimeout(400);
    await s7.locator("[data-kalem-fiyat]:visible").first().fill("10"); await s7.locator("[data-kalem-miktar]:visible").first().fill("4"); await s7.locator("[data-kalemlere-ekle]:visible").first().click(); await s7.waitForTimeout(500);
    await s7.locator("[data-fis-kaydet]").first().click(); await s7.waitForTimeout(700); await s7.locator("[data-fis-onay-evet]").first().click().catch(() => {}); await s7.waitForTimeout(7000);
  } catch (e) { h7 = kisa(e.message, 200); }
  yaz(`  ${h7 ? "EKRAN ADIMI HATASI: " + h7 : "kaydedildi"} · GİDEN · ${JSON.stringify(f7)} · bildirim: ${kisa(await toastlar(s7), 140)} · SUNUCU · varyant miktarı: ${await m7()}`);
  k_("7 · cari satış fişinin stok satırı mevcut varyantın KİMLİĞİYLE gitti ve o varyanttan düştü (50 → 46)", [f7, await m7()], [[{ urunId: "h-stok", varyantId: "v-stok-bordo", renkId: "r-bordo", renk: "Bordo", miktar: -4 }], 46]);
  const hata = [a, a7].flatMap((x) => x.hatalar); const red = [a, a7].flatMap((x) => (x.k.gunluk || []).filter((y) => !["GET", "HEAD", "OPTIONS"].includes(y.m) && y.durum >= 400).map((y) => `${y.m} ${y.yol.slice(0, 30)} ${y.durum} ${y.kod || ""}`));
  yaz(`\n  reddedilen yazmalar: ${JSON.stringify(red)} · sayfa hataları: ${JSON.stringify(hata)}`);
  k_(PAKET_Y ? "sunucunun reddettiği TEK istek 3. adımdaki (KR074) — reddedilen satır bir daha gönderilmedi; sayfa hatası yok" : "reddedilen yazma yok; sayfa hatası yok", [red, hata], [PAKET_Y ? ["POST rpc/stk_yaz 400 KR074"] : [], []]);
  yaz(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-kimlik-yollar-${surum()}-${PAKETLER}${GERCEK ? "-supabase" : ""}.txt`), satirlar.join("\n") + "\n");
  for (const x of [a, a7]) { await x.tarayici.close().catch(() => {}); await x.k.kapat().catch(() => {}); } await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("SINAMA DÜZENEĞİ HATASI:", e.stack || e); process.exit(2); });
