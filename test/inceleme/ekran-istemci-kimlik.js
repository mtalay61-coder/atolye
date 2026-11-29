#!/usr/bin/env node
// İSTEMCİ KİMLİK DÖNÜŞÜMÜ — GERÇEK İSTEMCİYLE, GİDEN YÜK ÜZERİNDEN (28 Kasım). Soru: fiş / stok satırları ve yeni sipariş kalemi
// renk / ölçü KİMLİĞİYLE mi gidiyor, sunucu doğru MEVCUT varyantı mı kullanıyor?
//   1. Stok girişi · SÜNGER 40 ("40" hem Beden hem Boyut grubunda; varyant Boyut kaydında) → giden satırda ölçü kimliği.
//   2. Stok girişi · DERİ Kahve ("Kahve" adında İKİ renk kaydı: ikisi de etkin düz renk; varyant İKİNCİ kayıtta) → giden satırda renk kimliği;
//      miktar mevcut varyanta. Adla giden istemcide sunucu ilk kaydı seçer → ikiz varyant isteği (Paket V reddeder).
//   3. Üretim teslimi (OG1) → tüketim ve mamul girişi satırlarında kimlikler.
//   4. Yeni satış siparişi (ekrandan) → kalemde seçilen varyantın kimlikleri.
// ISTEMCI_DIZIN: sınanan istemci (1.744.51 = kimlikli · 1.744.48 = yayındaki). Kipler: yerel Supabase (KOPRU_SUPABASE; PAKETLER=kvo|kvos)
// ve yerel PostgreSQL (EKRAN_SABLON=b12_vo|b12_vos). Paket S YOKKEN sunucu kimlik vermez: yeni istemci de adla gider (uyumluluk ölçümü).
const fs = require("fs"), path = require("path");
const { execFileSync } = require("child_process");
const GERCEK = !!process.env.KOPRU_SUPABASE;
const SB_PG = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
if (GERCEK && !process.env.KOPRU_SUPABASE_DB) process.env.KOPRU_SUPABASE_DB = SB_PG;
const { ekranAc, toastlar, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const G = path.join(__dirname, "..", "..", "stok-v2", "guvenlik");
const SABLON = process.env.EKRAN_SABLON || "b12_vos", DB = "b12_ikim";
const PAKETLER = GERCEK ? (process.env.PAKETLER || "kvos") : (/_vosyr?$/.test(SABLON) ? "kvosy" : /_vos$/.test(SABLON) ? "kvos" : "kvo");
const PAKET_S = /s/.test(PAKETLER);
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 230) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const KIMLIKLI = fs.readFileSync(path.join(ISTEMCI, "src/078-fis-kes.jsx"), "utf8").includes("fisKesVaryantKimligi");
const psqlSon = (args) => { const c = execFileSync("psql", ["-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", ...args], { stdio: ["ignore", "pipe", "pipe"], env: process.env }).toString().trim().split("\n"); return c[c.length - 1]; };
(async () => {
  let c;
  if (GERCEK) { execFileSync("bash", [path.join(__dirname, "../sb/sb-sifirla.sh"), "paketli"], { stdio: ["ignore", "pipe", "pipe"] });
    for (const d of ["73-y-geri-al.sql", "71-s-geri-al.sql", "59-v-geri-al.sql", "62-o-geri-al.sql"]) { try { psqlSon([SB_PG, "-f", path.join(G, d)]); } catch (e) { /* kurulu değilse */ } }
    for (const d of ["26-b1-uygula.sql", "52-k-uygula.sql", "59-v-uygula.sql", "62-o-uygula.sql"]) psqlSon([SB_PG, "-f", path.join(G, d)]);
    if (PAKET_S) psqlSon([SB_PG, "-f", path.join(G, "71-s-uygula.sql")]); if (/y/.test(PAKETLER)) psqlSon([SB_PG, "-f", path.join(G, "73-y-uygula.sql")]);
    psqlSon([SB_PG, "-c", "notify pgrst, 'reload schema'"]); c = new Client({ connectionString: SB_PG }); await c.connect();
  } else { const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
    await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end(); c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); }
  await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.stk_olcu (id, ad, tur, aktif) values ('olcu-mwng-40', '40', 'Boyut', true), ('olcu-mwng-41', '41', 'Boyut', true)`);
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif) values ('r-kahve-a', 'Kahve', 'renk', true), ('r-kahve-b', 'Kahve', 'renk', true)`);
  await c.query(`update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{bedenler}', (veri -> 'bedenler') || '[{"id":"olcu-mwng-40","ad":"40","tip":"Boyut"},{"id":"olcu-mwng-41","ad":"41","tip":"Boyut"}]'::jsonb),
     '{renkler}', (veri -> 'renkler') || '[{"id":"r-kahve-a","ad":"Kahve","barkodKodu":"13"},{"id":"r-kahve-b","ad":"Kahve","barkodKodu":"14"}]'::jsonb) || '{"prosesler":[{"id":"p-dikim","ad":"Dikim","sira":1}]}'::jsonb where id = 'tekil'`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-sunger', 'SÜNGER', 'Hammadde', 'Sünger', 'Boyut', 'adet', 960), ('h-deri', 'DERİ', 'Hammadde', 'Deri', 'Beden', 'desi', 964)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-sunger-40', 'h-sunger', null, 'olcu-mwng-40'), ('v-deri-kahve', 'h-deri', 'r-kahve-b', null)`);
  await c.query(`insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now())`);
  for (const [v, u] of [["v-sunger-40", "h-sunger"], ["v-deri-kahve", "h-deri"], ["vry-ekr-Siyah-40", "ekr-bot"]]) await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ($1, 'f-acilis', $2, $3, 100, 'Sayım', now())`, [`h-ac-${v}`, v, u]);
  await c.query(`update public.urunler set recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify([
    { id: "rc-1", hammaddeUrunId: "h-sunger", hammaddeAd: "SÜNGER", renk: "Standart", beden: "40", mamulRenk: "Siyah", mamulBeden: "40", proses: "Dikim", miktar: 1, birim: "adet" },
    { id: "rc-2", hammaddeUrunId: "h-deri", hammaddeAd: "DERİ", renk: "Kahve", beden: "Standart", mamulRenk: "Siyah", mamulBeden: "40", proses: "Dikim", miktar: 2, birim: "desi" }])]);
  await c.query(`insert into public.uretim (id, siparis_no, takip_kodu, urun_id, asama, ek, renk, adet, model, beden_miktarlari, proses_ilerleme, olusturuldu)
    values ('og-1', 'OG1', 'OG1', 'ekr-bot', 'Dikim', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40"}}'::jsonb, 'Siyah', 10, 'Ekran Bot', '[{"beden": "40", "miktar": 10}]'::jsonb, $1::jsonb, '2026-11-28T08:00:00.000Z')`, [JSON.stringify([{ proses: "Dikim", sira: 1, verildiMi: true, tamamlandiMi: false }])]);
  await c.query(`insert into public.uretim_atamalari (id, uretim_id, proses, personel_id, beden_miktarlari, miktar, verildi_mi, verilme_tarihi, tamamlandi_mi, tamir_mi, tamir_ucret, ek)
    values ('og-1-a', 'og-1', 'Dikim', null, '{"40": 10}'::jsonb, 10, true, '2026-11-28T08:10:00.000Z', false, false, 0, '{}'::jsonb)`);
  await c.query("commit"); if (GERCEK) await new Promise((r) => setTimeout(r, 1500));
  const URN = ["h-sunger", "h-deri", "ekr-bot"];
  const vary = async () => Object.fromEntries((await c.query(`select u.ad || ' · ' || coalesce(r.ad || ' [' || r.id || ']', 'renksiz') || ' · ' || coalesce(o.ad || ' [' || o.tur || ']', 'ölçüsüz') || ' · ' || v.id a, coalesce(sum(h.miktar) filter (where not coalesce(h.iptal, false)), 0)::float m
     from public.stk_varyant v join public.urunler u on u.id = v.urun_id left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id left join public.stk_hareket h on h.varyant_id = v.id where v.urun_id = any ($1) group by 1 order by 1`, [URN])).rows.map((x) => [x.a, x.m]));
  const fark = (o, n) => Object.fromEntries(Object.keys(n).filter((k) => n[k] !== o[k]).map((k) => [k.replace(/ · [^·]*$/, o[k] === undefined ? " · YENİ VARYANT" : ""), n[k] - (o[k] || 0)]));
  const a = await ekranAc(GERCEK ? undefined : DB, {}); const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  // GİDEN YÜK: tarayıcının gönderdiği stok satırları (fiş kesici ve köprü yolları) ve sipariş kalemleri.
  const giden = [];
  s.on("request", (q) => { if (q.method() === "GET") return; const u = q.url(); const m = u.match(/\/(rpc\/[a-z_]+|siparis_kalemleri|stok_rezervasyonlari)/); if (!m) return; let g; try { g = JSON.parse(q.postData() || "null"); } catch (e) { return; } giden.push({ yol: m[1], g }); });
  const bul = (o, sinama, cikti = []) => { if (Array.isArray(o)) o.forEach((x) => bul(x, sinama, cikti)); else if (o && typeof o === "object") { if (sinama(o)) cikti.push(o); Object.values(o).forEach((x) => bul(x, sinama, cikti)); } return cikti; };
  const stokSatirlari = (bas) => giden.slice(bas).flatMap((x) => bul(x.g, (o) => "olcuId" in o && "renkId" in o && "miktar" in o && (o.urunId || o.urun_id)).map((o) => `${o.urunId || o.urun_id} ${o.miktar > 0 ? "+" : ""}${o.miktar} renk=${o.renk || "-"}/${o.renkId || "-"} ölçü=${o.olcu || "-"}/${o.olcuId || "-"}`));
  const girisHazirla = async (urun, renk, beden, miktar) => { await O.modulAc(s, "Stok"); await s.waitForTimeout(800);
    if (!(await s.locator("[data-stok-giris-seridi]").count())) { await s.locator('button[title^="Bağımsız stok girişi"]').first().click(); await s.waitForTimeout(500); }
    await s.locator("[data-stok-giris-urun]").first().selectOption(urun); await s.waitForTimeout(400);
    const n = await s.locator("[data-stok-giris-renk] option").count(); const son = () => (n > 1 ? s.locator("[data-stok-giris-renk]").first().selectOption({ index: n - 1 }).catch(() => {}) : null);
    if (renk) await s.locator("[data-stok-giris-renk]").first().selectOption({ label: renk }, { timeout: 3000 }).catch(son); else await son();
    await s.waitForTimeout(300); const m = beden ? s.locator(`[data-stok-giris-miktar="${beden}"]`) : s.locator("[data-stok-giris-miktar]"); await m.first().fill(String(miktar), { timeout: 8000 }); return s.locator("[data-stok-giris-seridi] .btn-save").first(); };
  yaz(`ekran-istemci-kimlik · istemci ${surum()} (${KIMLIKLI ? "kimlikli" : "adla giden"}) · ${GERCEK ? "GERÇEK API KİPİ (yerel Supabase; giriş ekrandan)" : `PostgreSQL kipi (şablon ${SABLON})`} · paketler: K + V + Ö${PAKET_S ? " + S" : " (S yok)"}${/y/.test(PAKETLER) ? " + Y" : ""}`);
  // 1.744.52'den beri istemci kimlikleri sunucunun varyant tablolarından okur (DEPO): Paket S olmadan da kimlik gider.
  const DEPO = fs.readFileSync(path.join(ISTEMCI, "src/045-oku.jsx"), "utf8").includes("KIMLIK_DEPOSU");
  const BEKLE = KIMLIKLI && (PAKET_S || DEPO);
  const v0 = await vary();
  yaz(`\n■ 1 · STOK GİRİŞİ: SÜNGER · 40 → +12`); let b = giden.length;
  await (await girisHazirla("h-sunger", null, "40", 12)).click(); await s.waitForTimeout(5000); const v1 = await vary(); const y1 = stokSatirlari(b);
  yaz(`  giden satır: ${JSON.stringify(y1)} · bildirim: ${kisa(await toastlar(s), 80)}`); yaz(`  değişen: ${JSON.stringify(fark(v0, v1))}`);
  k_(`giden satırda ölçü kimliği ${BEKLE ? "VAR (Boyut kaydı)" : "yok (adla)"}; miktar mevcut Boyut varyantına yazıldı`, [y1, fark(v0, v1)], [[`h-sunger +12 renk=-/- ölçü=40/${BEKLE ? "olcu-mwng-40" : "-"}`], { "SÜNGER · renksiz · 40 [Boyut]": 12 }]);
  yaz(`\n■ 2 · STOK GİRİŞİ: DERİ · Kahve → +5   ("Kahve" adında iki renk kaydı: r-kahve-a ve r-kahve-b, ikisi de etkin; varyant r-kahve-b kaydında)`); b = giden.length;
  const d2 = await girisHazirla("h-deri", "Kahve", null, 5).catch((e) => { yaz(`  giriş hazırlanamadı: ${kisa(e.message, 120)}`); return null; }); if (d2) { await d2.click(); await s.waitForTimeout(5000); }
  const v2 = await vary(); const y2 = stokSatirlari(b); const t2 = kisa(await toastlar(s), 200);
  yaz(`  giden satır: ${JSON.stringify(y2)} · bildirim: ${t2}`); yaz(`  değişen: ${JSON.stringify(fark(v1, v2))}`);
  if (BEKLE) k_("giden satırda renk kimliği r-kahve-b; miktar MEVCUT varyanta yazıldı, yeni varyant yok", [y2, fark(v1, v2)], [["h-deri +5 renk=Kahve/r-kahve-b ölçü=-/-"], { "DERİ · Kahve [r-kahve-b] · ölçüsüz": 5 }]);
  else k_("adla giden yazmada sunucu aynı adlı ÖBÜR kaydı seçti: ikiz varyant isteği Paket V ile reddedildi (KR060), hiçbir şey yazılmadı", [y2, /KR060/.test(t2), fark(v1, v2)], [["h-deri +5 renk=Kahve/- ölçü=-/-"], true, {}]);
  yaz(`\n■ 3 · ÜRETİM TESLİMİ (OG1, 10 çift): SÜNGER 40 ×1, DERİ Kahve ×2 tüketim; Ekran Bot Siyah 40 girişi`); b = giden.length;
  await O.modulAc(s, "Üretim"); await s.waitForTimeout(900); await s.getByText("OG1", { exact: true }).last().click(); await s.waitForTimeout(1200);
  const f = s.locator("[data-teslim-al]:visible").first().locator("xpath=ancestor::div[.//table][1]");
  await f.locator("tr", { hasText: "SAĞLAM" }).locator("input").first().fill("10"); await s.waitForTimeout(300); await s.locator("[data-teslim-al]:visible").first().click(); await s.waitForTimeout(6000);
  const v3 = await vary(); const y3 = stokSatirlari(b).sort(); const t3 = kisa(await toastlar(s), 200);
  yaz(`  giden satırlar: ${JSON.stringify(y3)}`); yaz(`  bildirim: ${t3}`); yaz(`  değişen: ${JSON.stringify(fark(v2, v3))}`);
  if (BEKLE) k_("teslimin üç stok satırı da kimlikle gitti; tüketim ve giriş mevcut varyantlarda, yeni varyant yok", [y3, fark(v2, v3)],
    [["ekr-bot +10 renk=Siyah/r-siyah ölçü=40/b-40", "h-deri -20 renk=Kahve/r-kahve-b ölçü=-/-", "h-sunger -10 renk=-/- ölçü=40/olcu-mwng-40"], { "DERİ · Kahve [r-kahve-b] · ölçüsüz": -20, "Ekran Bot · Siyah [r-siyah] · 40 [Beden]": 10, "SÜNGER · renksiz · 40 [Boyut]": -10 }]);
  else k_("adla giden teslimde DERİ Kahve tüketimi öbür kayda çözüldü: teslim bütünüyle reddedildi (KR060), stok ve atama değişmedi", [/KR060/.test(t3), fark(v2, v3), (await c.query(`select tamamlandi_mi t from public.uretim_atamalari where id = 'og-1-a'`)).rows[0].t], [true, {}, false]);
  yaz(`\n■ 4 · YENİ SATIŞ SİPARİŞİ (ekrandan): Ekran Müşteri · Ekran Bot · Siyah · 41 ×2`); b = giden.length;
  let sipHata = null;
  try { await O.modulAc(s, "Sipariş"); await s.waitForTimeout(800); await s.locator("[data-yeni-siparis]:visible").first().click(); await s.waitForTimeout(800);
    await s.locator("input[data-siparis-cari]:visible").first().click(); await s.waitForTimeout(300); await s.locator('[data-cari-secenek="Ekran Müşteri"]').first().click(); await s.waitForTimeout(400);
    const uk = s.locator("input[data-siparis-urun]:visible").first(); await uk.click(); await s.waitForTimeout(300); await uk.fill("Ekran"); await s.waitForTimeout(500);
    await s.getByText("Ekran Bot", { exact: true }).last().dispatchEvent("mousedown"); await s.waitForTimeout(300); if (await s.locator("input[data-siparis-renk-arama]:visible").first().isDisabled()) { await uk.press("Enter"); } await s.waitForTimeout(600);
    const rk = s.locator("input[data-siparis-renk-arama]:visible").first(); await rk.click({ timeout: 8000 }); await s.waitForTimeout(300); await rk.fill("Siyah"); await s.waitForTimeout(400);
    await s.locator('[data-aramali-oneri="Siyah"]:visible').first().click({ timeout: 5000 }).catch(() => {}); await s.waitForTimeout(600);
    await s.locator('[data-olcu-miktar="41"]:visible').first().fill("2", { timeout: 8000 }); await s.waitForTimeout(300);
    await s.locator("[data-kalemlere-ekle]:visible").first().click(); await s.waitForTimeout(600); await s.locator("[data-siparis-kaydet]:visible").first().click(); await s.waitForTimeout(6000);
  } catch (e) { sipHata = kisa(e.message, 200); }
  const kal = (await c.query(`select k.renk, k.beden, k.miktar::float m, k.ek ->> 'renkId' r, k.ek ->> 'olcuId' o from public.siparis_kalemleri k join public.siparisler p on p.id = k.siparis_id where p.cari_id = 'ekr-musteri' and k.urun_id = 'ekr-bot' order by k.beden`)).rows;
  const gk = giden.slice(b).filter((x) => /alt_yaz|siparis_kalemleri|zarf/.test(x.yol) || true).flatMap((x) => bul(x.g, (o) => o.siparis_id && o.urun_id === "ekr-bot" && "beden" in o)).map((o) => `${o.renk}/${o.beden} ×${o.miktar} ek.renkId=${(o.ek || {}).renkId || o.renkId || "-"} ek.olcuId=${(o.ek || {}).olcuId || o.olcuId || "-"}`);
  yaz(`  ${sipHata ? "EKRAN ADIMI HATASI: " + sipHata : "kaydedildi"} · bildirim: ${kisa(await toastlar(s), 120)}`); yaz(`  giden kalem: ${JSON.stringify(gk)}`); yaz(`  veritabanındaki kalem: ${JSON.stringify(kal)}`);
  k_(`yeni kalem ${BEKLE ? "İSTEMCİDEN kimlikle gitti" : "adla gitti"}; veritabanında kimlikler ${PAKET_S || BEKLE ? "dolu (r-siyah / b-41)" : "yok (Paket S kurulu değil)"}`, [[...new Set(gk)], kal.map((x) => `${x.renk}/${x.beden} ×${x.m} ${x.r || "-"}/${x.o || "-"}`)],
    [[`Siyah/41 ×2 ek.renkId=${BEKLE ? "r-siyah" : "-"} ek.olcuId=${BEKLE ? "b-41" : "-"}`], [`Siyah/41 ×2 ${PAKET_S || BEKLE ? "r-siyah/b-41" : "-/-"}`]]);
  const red = (a.k.gunluk || []).filter((y) => !["GET", "HEAD", "OPTIONS"].includes(y.m) && y.durum >= 400).map((y) => `${y.m} ${y.yol.slice(0, 30)} ${y.durum} ${y.kod || ""}`);
  yaz(`\n  reddedilen yazmalar: ${JSON.stringify(red)} · sayfa hataları: ${JSON.stringify(a.hatalar)}`);
  k_(BEKLE ? "hiçbir yazma reddedilmedi, sayfa hatası yok" : "sayfa hatası yok", BEKLE ? [red, a.hatalar] : a.hatalar, BEKLE ? [[], []] : []);
  const ikiz = (await c.query(`select count(*)::int n from (select v.urun_id from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id group by v.urun_id, coalesce(public.stk_nrm(r.ad), ''), coalesce(public.stk_nrm(o.ad), '') having count(*) > 1) q`)).rows[0].n;
  k_("sınama sonunda veritabanında ikiz varyant yok", ikiz, 0);
  yaz(`\nSONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-istemci-kimlik-${surum()}-${PAKETLER}${GERCEK ? "-supabase" : ""}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close().catch(() => {}); await a.k.kapat().catch(() => {}); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("SINAMA DÜZENEĞİ HATASI:", e.stack || e); process.exit(2); });
