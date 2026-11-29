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
const PAKETLER = GERCEK ? (process.env.PAKETLER || "kvosy") : (SABLON.match(/_(vosyr|vosy|vos|vo)$/) ? "k" + SABLON.match(/_(vosyr|vosy|vos|vo)$/)[1] : "kvosy");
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
    insert into public.stk_olcu (id, ad, tur, aktif) values ('olcu-mwng-40', '40', 'Boyut', true);
    update public.tanimlar set veri = jsonb_set(veri, '{bedenler}', (veri -> 'bedenler') || '[{"id":"olcu-mwng-40","ad":"40","tip":"Boyut"}]'::jsonb) where id = 'tekil';
    insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no, satis_fiyati) values ('h-ikiz', 'İKİZ', 'Hammadde', null, 'Boyut', 'adet', 976, 10);
    insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-ikiz-beden', 'h-ikiz', null, 'b-40'), ('v-ikiz-boyut', 'h-ikiz', null, 'olcu-mwng-40');
    insert into public.siparisler (id, siparis_no, tip, cari_id, durum, tarih) values ('sip-k1', 'SAT-K1', 'Satış', 'ekr-musteri', 'Bekliyor', current_date);
    insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, fiyat, ek) values ('kal-k1', 'sip-k1', 'ekr-bot', 'Ekran Bot', 'Siyah', '40', 3, 10, '{"renkId":"r-siyah","olcuId":"b-40"}'::jsonb);
    insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now());
    insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('h-ac-stok', 'f-acilis', 'v-stok-bordo', 'h-stok', 50, 'Sayım', now()), ('h-ac-ib', 'f-acilis', 'v-ikiz-beden', 'h-ikiz', 30, 'Sayım', now()), ('h-ac-io', 'f-acilis', 'v-ikiz-boyut', 'h-ikiz', 30, 'Sayım', now())`);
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
  const inceleme = (sf) => sf.locator("[data-inceleme-satir]").evaluateAll((es) => es.map((e) => e.innerText.replace(/\s+/g, " ").slice(0, 110)));
  const i5 = await inceleme(s); yaz(`  EKRAN · inceleme şeridi (başarılı yazmadan SONRA): ${JSON.stringify(i5)}`);
  k_("5b · reddedilen değişikliğin inceleme kaydı sonraki BAŞARILI yazmadan sonra da duruyor (ürün, renk ve sebep yazılı)", [i5.length, /PASİF · Lacivert/.test(i5[0] || ""), /KR074/.test(i5[0] || "")], [1, true, true]);
  yaz(`\n■ 6 · SAYFA YENİLENİR (uygulama buluttan yeniden açılır) · köken: ${await s.evaluate(() => location.origin)} · yerel depo geri koyma: ${process.env.EKRAN_HTTP ? "YOK" : "var (dosya adresi)"}`);
  // DÜZENEK NOTU (29 Kasım): dosya adresli sayfada Chromium yenilemede yerel depoyu ARA SIRA boş getiriyor (iz: uygulama kodu
  // çalışmadan önce 8 anahtardan 2'si; uygulama silmiyor — setItem / removeItem / clear izinde silme yok). Gerçek sitede (https)
  // depo kalıcıdır. Tarayıcı depoyu kaybettiyse yenileme öncesi hâl AYNEN geri konur; uygulamanın açılışta kaydı koruyup
  // işaretleri geri getirmesi yine ölçülür. Geri koyma olduysa çıktıya yazılır.
  // EKRAN_HTTP=1 kipinde (HTTPS kökeni) GERİ KOYMA YOK: kalıcılık sınama düzeneğinin yardımı olmadan ölçülür.
  const depoOnce = await s.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
  if (!process.env.EKRAN_HTTP) await s.addInitScript((d) => { if (window.__depoBakildi) return; window.__depoBakildi = true; if (d["bekleyen:inceleme"] && localStorage.getItem("bekleyen:inceleme") === null) { Object.keys(d).forEach((k) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, d[k]); }); window.__depoGeriKondu = true; } }, depoOnce);
  await s.reload(); await s.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); }); await s.waitForTimeout(GERCEK ? 9000 : 5000);
  if (await s.locator('input[type="password"]:visible').count()) { await s.locator('input:not([type="password"]):visible').first().fill("Ali"); await s.locator('input[type="password"]:visible').first().fill("yerel-sinama"); await s.locator("button", { hasText: "Giriş Yap" }).first().click(); await s.waitForTimeout(8000); }
  let i6 = []; for (let t = 0; t < 20 && !i6.length; t += 1) { await s.waitForTimeout(500); i6 = await inceleme(s); }
  const depo6 = await s.evaluate(() => Object.keys(((JSON.parse(localStorage.getItem("bekleyen:inceleme") || "{}") || {}).kimlik_reddi) || {}));
  if (await s.evaluate(() => !!window.__depoGeriKondu)) console.error("  (düzenek: tarayıcı yenilemede yerel depoyu boş getirdi; yenileme öncesi hâl geri kondu)");
  yaz(`  yerel depodaki inceleme kaydı (yenilendikten sonra): ${JSON.stringify(depo6)}`); await kart("PASİF"); await matrisAc();
  const renkler6 = await s.evaluate(() => [...document.querySelectorAll("[data-urun-karti='h-pasif'] td")].map((e) => e.innerText.trim()).filter((x) => /^(Lacivert|Kahve|Bordo)/.test(x)).map((x) => (/^(Lacivert|Kahve|Bordo)/.exec(x) || [])[0]));
  yaz(`  EKRAN · inceleme şeridi (yenilendikten sonra): ${JSON.stringify(i6)} · karttaki renkler: ${JSON.stringify([...new Set(renkler6)].sort())} · satır işareti: ${JSON.stringify(await isaret())}`);
  k_("6 · yenilenen sayfada reddedilen satır kartta YOK (sunucuda olmadığı için) ama inceleme kaydı DURUYOR", [i6.length, /PASİF · Lacivert/.test(i6[0] || ""), [...new Set(renkler6)].sort()], [1, true, ["Bordo", "Kahve"]]);
  b = kopru.length; await s.evaluate(() => { const b = document.querySelector("[data-kimlik-reddi-kapat]"); if (b) b.click(); }); await s.waitForTimeout(2500);
  yaz(`  "Kaydı kapat" sonrası inceleme şeridi: ${JSON.stringify(await inceleme(s))} · giden: ${JSON.stringify(kopru.slice(b))} · SUNUCU · varyantlar: ${JSON.stringify(await vary("h-pasif"))}`);
  k_("6b · \"Kaydı kapat\" inceleme kaydını sildi; sunucuya istek gitmedi, varyantlar değişmedi", [await inceleme(s), kopru.slice(b), await vary("h-pasif")], [[], [], ["r-bordo/-", "r-kahve-a/-"]]);
  }
  // ---- 7 · CARİ FİŞİ
  yaz(`\n■ 7 · CARİ SATIŞ FİŞİ: Ekran Müşteri › STOKLU · Bordo × 4`);
  const a7 = await ekranAc(GERCEK ? undefined : DB, {}); const s7 = a7.sayfa; s7.on("dialog", (d) => d.accept().catch(() => {})); const f7 = [];
  s7.on("request", (q) => { if (!/rpc\/fis_kes/.test(q.url())) return; try { const g = JSON.parse(q.postData()); (((g.p || {}).stok || {}).satirlar || []).forEach((x) => f7.push({ urunId: x.urunId, varyantId: x.varyantId || null, renkId: x.renkId || null, renk: x.renk || null, miktar: x.miktar })); } catch (e) { /* */ } });
  const cariTikla = () => s7.evaluate(() => { const el = [...document.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === "Ekran Müşteri" && e.children.length === 0)[0]; let p = el; for (let i = 0; i < 7 && p; i += 1, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return true; } } return false; });
  let h7 = null; const m7 = async () => Number((await c.query(`select coalesce(sum(miktar) filter (where not coalesce(iptal, false)), 0)::float m from public.stk_hareket where varyant_id = 'v-stok-bordo'`)).rows[0].m);
  try { await O.modulAc(s7, "Cari"); await s7.waitForTimeout(700); await cariTikla(); await s7.waitForTimeout(600); await s7.locator('[data-cari-fis-ac="Satış"]').first().click(); await s7.waitForTimeout(800);
    const uk = s7.locator("[data-urun-arama]").first(); await uk.click(); await uk.fill("STOKLU"); await s7.waitForTimeout(500);
    const et = await s7.evaluate(() => { const o = [...document.querySelectorAll("[data-aramali-secenek], [data-aramali-oneri], datalist option")].map((x) => x.getAttribute("data-aramali-secenek") || x.getAttribute("data-aramali-oneri") || x.value).find((x) => /STOKLU/.test(x || "")); return o || null; });
    if (et) { await uk.fill(et); await s7.waitForTimeout(300); const sn = s7.locator(`[data-aramali-secenek="${et}"], [data-aramali-oneri="${et}"]`).first(); if (await sn.count()) await sn.dispatchEvent("mousedown"); }
    await s7.waitForTimeout(400); const rk = s7.locator("[data-renk-arama]").first(); await rk.click(); await rk.fill("Bordo"); await s7.waitForTimeout(400); const rs = s7.locator('[data-aramali-secenek="Bordo"], [data-aramali-oneri="Bordo"]').first(); if (await rs.count()) await rs.dispatchEvent("mousedown"); await s7.waitForTimeout(400);
    await s7.locator("[data-kalem-fiyat]:visible").first().fill("10"); await s7.locator("[data-kalem-miktar]:visible").first().fill("4"); await s7.locator("[data-kalemlere-ekle]:visible").first().click(); await s7.waitForTimeout(500);
    await s7.locator("[data-fis-kaydet]").first().click(); await s7.waitForTimeout(700); await s7.locator("[data-fis-onay-evet]").first().click().catch(() => {}); await s7.waitForTimeout(7000);
  } catch (e) { h7 = kisa(e.message, 200); }
  yaz(`  ${h7 ? "EKRAN ADIMI HATASI: " + h7 : "kaydedildi"} · GİDEN · ${JSON.stringify(f7)} · bildirim: ${kisa(await toastlar(s7), 140)} · SUNUCU · varyant miktarı: ${await m7()}`);
  k_("7 · cari satış fişinin stok satırı mevcut varyantın KİMLİĞİYLE gitti ve o varyanttan düştü (50 → 46)", [f7, await m7()], [[{ urunId: "h-stok", varyantId: "v-stok-bordo", renkId: "r-bordo", renk: "Bordo", miktar: -4 }], 46]);
  // ---- 8 · CARİ FİŞİNDE AYNI ADLI İKİ VARYANT
  yaz(`\n■ 8 · CARİ FİŞİ, AYNI ADLI İKİ VARYANT: İKİZ · "40" (biri Beden, biri Boyut kaydında) × 2`);
  const a8 = await ekranAc(GERCEK ? undefined : DB, {}); const s8 = a8.sayfa; s8.on("dialog", (dd) => dd.accept().catch(() => {})); const f8 = [];
  s8.on("request", (q) => { if (!/rpc\/fis_kes/.test(q.url())) return; try { const g = JSON.parse(q.postData()); (((g.p || {}).stok || {}).satirlar || []).forEach((x) => f8.push({ urunId: x.urunId, varyantId: x.varyantId || null, olcuId: x.olcuId || null, olcu: x.olcu || null, miktar: x.miktar })); } catch (e) { /* */ } });
  const ikizMik = async () => Object.fromEntries((await c.query(`select v.id, coalesce(sum(h.miktar) filter (where not coalesce(h.iptal, false)), 0)::float m from public.stk_varyant v left join public.stk_hareket h on h.varyant_id = v.id where v.urun_id = 'h-ikiz' group by 1 order by 1`)).rows.map((x) => [x.id, x.m]));
  let h8 = null, aday8 = [], t8a = "";
  try { await O.modulAc(s8, "Cari"); await s8.waitForTimeout(700);
    await s8.evaluate(() => { const el = [...document.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === "Ekran Müşteri" && e.children.length === 0)[0]; let p = el; for (let i = 0; i < 7 && p; i += 1, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } } }); await s8.waitForTimeout(600);
    await s8.locator('[data-cari-fis-ac="Satış"]').first().click(); await s8.waitForTimeout(800);
    const uk = s8.locator("[data-urun-arama]").first(); await uk.click(); const et = await s8.evaluate(() => { const dl = document.getElementById("fis-urun-listesi"); const o = dl ? [...dl.options].find((x) => /İKİZ/.test(x.value)) : null; return o ? o.value : "İKİZ"; }); await uk.fill(et); await s8.waitForTimeout(500);
    await s8.locator("[data-kalem-fiyat]:visible").first().fill("10"); await s8.locator("[data-kalem-miktar]:visible").first().fill("2"); await s8.locator("[data-kalemlere-ekle]:visible").first().click(); await s8.waitForTimeout(800);
    aday8 = await s8.locator("[data-kimlik-aday]").evaluateAll((bs) => bs.map((x) => `${x.getAttribute("data-kimlik-aday")} · ${x.textContent.trim()}`));
    await s8.locator("[data-kimlik-vazgec]").first().click().catch(() => {}); await s8.waitForTimeout(1500); t8a = kisa(await toastlar(s8), 120);
    await s8.locator("[data-kalemlere-ekle]:visible").first().click(); await s8.waitForTimeout(800); await s8.locator('[data-kimlik-aday="olcu-mwng-40"]').first().click().catch(() => {}); await s8.waitForTimeout(800);
    await s8.locator("[data-fis-kaydet]").first().click(); await s8.waitForTimeout(700); await s8.locator("[data-fis-onay-evet]").first().click().catch(() => {}); await s8.waitForTimeout(7000);
  } catch (e) { h8 = kisa(e.message, 200); }
  yaz(`  ${h8 ? "EKRAN ADIMI HATASI: " + h8 : "kaydedildi"} · pencere adayları: ${JSON.stringify(aday8)} · vazgeçince bildirim: ${t8a}`); yaz(`  GİDEN · ${JSON.stringify(f8)} · bildirim: ${kisa(await toastlar(s8), 120)} · SUNUCU · İKİZ varyant miktarları: ${JSON.stringify(await ikizMik())}`);
  k_("8 · fişte aynı adlı iki varyant: hangi KAYIT olduğu soruldu (Beden / Boyut); vazgeçince kalem eklenmedi; Boyut seçilince satır o varyantın kimliğiyle gitti ve YALNIZ o varyanttan düştü",
    [aday8.map((x) => x.split(" · ")[0]).sort(), /Kalem eklenmedi/.test(t8a), f8, await ikizMik()], [["b-40", "olcu-mwng-40"], true, [{ urunId: "h-ikiz", varyantId: "v-ikiz-boyut", olcuId: "olcu-mwng-40", olcu: "40", miktar: -2 }], { "v-ikiz-beden": 30, "v-ikiz-boyut": 28 }]);
  a.hatalar.push(...a8.hatalar); await a8.tarayici.close().catch(() => {}); await a8.k.kapat().catch(() => {});

  // ---- 9 · MAMUL MODEL RENGİ
  yaz(`\n■ 9 · MAMUL MODEL RENGİ: Ekran Bot › Renk Ekle › yalnız "Kahve" (belirsiz), sonra "Kahve — Renk · kod K2"`);
  const a9 = await ekranAc(GERCEK ? undefined : DB, {}); const s9 = a9.sayfa; s9.on("dialog", (d) => d.accept().catch(() => {})); let h9 = null, t9a = "", on9 = [];
  const kombi = async () => (await c.query(`select coalesce(jsonb_agg(k -> 'renkIdler' order by k ->> 'kod'), '[]'::jsonb) r from public.tanimlar t, jsonb_array_elements(coalesce(t.veri -> 'renkKombinasyonlari', '[]'::jsonb)) k where t.id = 'tekil' and (k -> 'renkIdler') @> '["r-kahve-a"]'::jsonb or (k -> 'renkIdler') @> '["r-kahve-b"]'::jsonb`)).rows[0].r;
  try { await O.modulAc(s9, "Ürün Stok"); await s9.waitForTimeout(900); await s9.evaluate(() => { const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === "Ekran Bot" && e.children.length === 0); let p = el; for (let i = 0; i < 6 && p; i += 1, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } } }); await s9.waitForTimeout(1200);
    await s9.locator("[data-kart-renk-ekle-ac]:visible").first().click(); await s9.waitForTimeout(400); const k9 = s9.locator("[data-kart-renk-arama]:visible").first();
    await k9.click(); await k9.fill("Kahve"); await s9.waitForTimeout(400); on9 = await s9.evaluate(() => [...document.querySelectorAll("[data-aramali-oneri]")].map((x) => x.getAttribute("data-aramali-oneri")));
    await s9.keyboard.press("Escape").catch(() => {}); await s9.locator("[data-kart-renk-ekle]:visible").first().click(); await s9.waitForTimeout(2000); t9a = kisa(await toastlar(s9), 140);
    await k9.click(); await k9.fill("Kah"); await s9.waitForTimeout(400); await s9.locator('[data-aramali-oneri="Kahve — Renk · kod K2"]').first().dispatchEvent("mousedown"); await s9.waitForTimeout(300); await s9.locator("[data-kart-renk-ekle]:visible").first().click(); await s9.waitForTimeout(8000);
  } catch (e) { h9 = kisa(e.message, 200); }
  const kb9 = await kombi(); const mv9 = (await c.query(`select r.ad, r.tur from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = 'ekr-bot' and r.ad like '%Kahve%' group by 1, 2`)).rows.map((x) => `${x.ad.replace(/^\d+/, "KOD")} [${x.tur}]`);
  yaz(`  ${h9 ? "EKRAN ADIMI HATASI: " + h9 : "tamam"} · öneriler: ${JSON.stringify(on9)} · yalnız ad yazınca: ${t9a}`); yaz(`  bildirim: ${kisa(await toastlar(s9), 160)} · SUNUCU · Kahve bileşenli model renkleri (bileşen kimlikleri): ${JSON.stringify(kb9)} · Ekran Bot'un yeni varyant rengi: ${JSON.stringify(mv9)}`);
  k_("9 · yalnız ad yazılınca model rengi AÇILMADI; K2 seçilince model renginin bileşeni r-kahve-b oldu (ilk kayıt r-kahve-a değil), varyant o model rengiyle açıldı", [/2 renk kaydı var/.test(t9a), kb9, mv9], [true, [["r-kahve-b"]], ["KOD - Kahve [model]"]]);

  // ---- 10 · SİPARİŞ DÜZENLEME
  yaz(`\n■ 10 · SİPARİŞ DÜZENLEME: SAT-K1 kalemi Ekran Bot · Siyah · 40 (kimlik r-siyah / b-40) → renk "Taba" yapılır`);
  const a10 = await ekranAc(GERCEK ? undefined : DB, {}); const s10 = a10.sayfa; s10.on("dialog", (dd) => dd.accept().catch(() => {}));
  const altYaz = []; s10.on("request", (q) => { if (q.method() === "GET" || !/rpc\/(alt_yaz|fis_yaz)|siparis_kalemleri/.test(q.url())) return; const g = q.postData() || ""; const m = /"id":"kal-k1"[^}]*?"renk":"([^"]*)"[^}]*?"ek":\{([^}]*)\}/.exec(g); if (m) altYaz.push(`${m[1]} ek={${m[2]}}`); });
  let h10 = null;
  try { await O.modulAc(s10, "Sipariş"); await s10.waitForTimeout(800); await s10.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Tümü\s*\(/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0); if (b) b.click(); }); await s10.waitForTimeout(600);
    await s10.evaluate(() => { const dv = [...document.querySelectorAll("div")].filter((x) => x.textContent.includes("SAT-K1") && x.getBoundingClientRect().width > 0).pop(); if (dv) dv.click(); }); await s10.waitForTimeout(800);
    await s10.locator('button[title^="Tam ekran aç"]:visible').first().click(); await s10.waitForTimeout(900);
    await s10.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Düzenle/.test(x.title || "") && x.getBoundingClientRect().width > 0); if (b) b.click(); }); await s10.waitForTimeout(900);
    const kutu = s10.locator('tr[data-form-kalem-satiri="serbest"]').first().locator("[data-form-kalem-renk]"); await kutu.click(); await kutu.fill("Taba"); await s10.waitForTimeout(200); await kutu.press("Tab"); await s10.waitForTimeout(400);
    await s10.locator("[data-siparis-duzenle-kaydet]").click(); await s10.waitForTimeout(6000);
  } catch (e) { h10 = kisa(e.message, 200); }
  const k10 = (await c.query(`select renk, beden, ek ->> 'renkId' r, ek ->> 'olcuId' o from public.siparis_kalemleri where id = 'kal-k1'`)).rows[0] || {};
  yaz(`  ${h10 ? "EKRAN ADIMI HATASI: " + h10 : "kaydedildi"} · GİDEN (kalem) · ${JSON.stringify(altYaz)} · bildirim: ${kisa(await toastlar(s10), 100)} · SUNUCU · kalem: ${JSON.stringify(k10)}`);
  const taba10 = ((await c.query(`select renk_id from public.stk_varyant where id = 'vry-ekr-Taba-40'`)).rows[0] || {}).renk_id;
  yaz(`  Ekran Bot · Taba · 40 varyantının sunucudaki renk kimliği: ${taba10}`);
  k_("10 · kalemin rengi değişti: eski renk kimliği (r-siyah) TAŞINMADI; istemci YENİ varyantın (Taba · 40) kimliğini gönderdi, sunucuda kalem o kimlikle", [k10.renk, k10.r === taba10 && !!taba10, k10.o, altYaz.some((x) => /r-siyah/.test(x)), altYaz.some((x) => x.includes(taba10))], ["Taba", true, "b-40", false, true]);
  for (const x of [a9, a10]) { a.hatalar.push(...x.hatalar); await x.tarayici.close().catch(() => {}); await x.k.kapat().catch(() => {}); }
  const hata = [a, a7].flatMap((x) => x.hatalar); const red = [a, a7].flatMap((x) => (x.k.gunluk || []).filter((y) => !["GET", "HEAD", "OPTIONS"].includes(y.m) && y.durum >= 400).map((y) => `${y.m} ${y.yol.slice(0, 30)} ${y.durum} ${y.kod || ""}`));
  yaz(`\n  reddedilen yazmalar: ${JSON.stringify(red)} · sayfa hataları: ${JSON.stringify(hata)}`);
  k_(PAKET_Y ? "sunucunun reddettiği TEK istek 3. adımdaki (KR074) — reddedilen satır bir daha gönderilmedi; sayfa hatası yok" : "reddedilen yazma yok; sayfa hatası yok", [red, hata], [PAKET_Y ? ["POST rpc/stk_yaz 400 KR074"] : [], []]);
  yaz(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-kimlik-yollar-${surum()}-${PAKETLER}${GERCEK ? "-supabase" : ""}.txt`), satirlar.join("\n") + "\n");
  for (const x of [a, a7]) { await x.tarayici.close().catch(() => {}); await x.k.kapat().catch(() => {}); } await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("SINAMA DÜZENEĞİ HATASI:", e.stack || e); process.exit(2); });
