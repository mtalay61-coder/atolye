#!/usr/bin/env node
// EKRAN SINAMASI — SİPARİŞ BAĞLI FİŞ İPTALİ: ÖZET (KARŞILANAN DAHİL) GERÇEK İPTALLE UYUMLU, ÖZETTE YAZMA YOK (v1.744.126; 4 Aralık)
// Kullanıcı: "Eksik sipariş bağlı iptal testini yerelde tamamla." Önceki sınama (ekran-fis-iptal-etki.js) siparişsiz fişti; "siparişin
// karşılananı geri alınır" satırı gerçek sunucuda ölçülmemişti. Bu dosya onun sipariş bağlı eşi.
// Fiş, SF-261203001 ile AYNI yoldan kesilir: Cari › Ekran Müşteri › Satış fişi › "Siparişten seç" (089 — bağ başlıkta değil kalem başına).
// İki sipariş: SAT-A (KART-A Siyah/40 × 5 çift), SAT-B (KART-B Siyah/40 × 4 metre); ayrıca siparişsiz KART-A × 1 @ 10.
// Ölçülen: özet (iki kaynak "mevcut", kalem başına karşılanan satırı); özet açıkken ağ ve tablolar değişmez; gerçek fis_iptal sonrası
// stok / cari / kalem karşılananı farkı özetle birebir; sipariş durumları önce / sonra (yazılır, beklenti olarak dayatılmaz).
// ÖNCEKİ BAŞLIK (siparişsiz eş):
// Kullanıcı: "İptal etkisi özetinde farklı para birimleri veya stok birimleri tek toplamda birleşmesin. Hesap özeti gösterilirken hiçbir
// yazma yapılmadığını ve gerçek iptal sonucuyla özetin uyuştuğunu doğrula."
// Düzenek: gerçek yerel PostgreSQL (şablon b17_156 — canlıdaki sunucu), sahte yanıt yok. KART-A birimi "çift", KART-B birimi "metre";
// Ekran Müşteri USD carisi. Fiş arayüzden kesilir: Cari › Ekran Müşteri › Satış · KART-A Siyah/40 × 2 @ 100, KART-B Siyah/40 × 3 @ 50.
//   1  fiş kesilir → sunucudaki satırlar
//   2  Fişler › sağ tık › Sil → özet okunur. Özet açıkken ve 4 sn beklerken: bütün public tabloların içerik özeti (md5) önce = sonra,
//      ağda POST / PATCH / PUT / DELETE yok. Vazgeç → yine değişiklik yok.
//   3  Sil › Evet → sunucu fis_iptal. Varyant başına net stok (iptal edilmemiş hareketler) ve cari para birimi başına net bakiye önce / sonra
//      ölçülür; fark özetin satırlarıyla birebir karşılaştırılır (miktar, birim, yön; tutar, para birimi, yön). Fiş ve satırlar iptal.
// Koşu: ISTEMCI_DIZIN=<derlenmiş ağaç> KOPRU_PG=<pg modülü> [EKRAN_SABLON=b17_156] [CIKTI=dosya] node test/inceleme/ekran-fis-iptal-siparis.js
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b17_156", DB = "fis_iptal_siparis_ekran";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
const sayi = (t) => Number(String(t).replace(/\./g, "").replace(",", "."));

(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect();
  await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.urunler (id, ad, kategori, olcu_tipi, birim, stok_no, surum) values
     ('k-a', 'KART-A', 'Mamul', 'Beden', 'çift', 991, 1), ('k-b', 'KART-B', 'Hammadde', 'Beden', 'metre', 992, 1)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-a', 'k-a', 'r-siyah', 'b-40'), ('v-b', 'k-b', 'r-siyah', 'b-40')`);
  await c.query(`insert into public.siparisler (id, siparis_no, tip, cari_id, tarih, durum, defter_tercihi, surum) values
     ('sp-a', 'SAT-A', 'Satış', 'ekr-musteri', '2026-12-01', 'Bekliyor', 'Genel', 1), ('sp-b', 'SAT-B', 'Satış', 'ekr-musteri', '2026-12-01', 'Bekliyor', 'Genel', 1)`);
  await c.query(`insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, fiyat, para_birimi, birim, rezervasyonlar, sira) values
     ('kl-a', 'sp-a', 'k-a', 'KART-A', 'Siyah', '40', 5, 0, 100, 'USD', 'çift', '[]', 0), ('kl-b', 'sp-b', 'k-b', 'KART-B', 'Siyah', '40', 4, 0, 50, 'USD', 'metre', '[]', 0)`);
  await c.query("commit");
  const kalemDurumu = async () => Object.fromEntries((await c.query(`select s.siparis_no, k.karsilanan::numeric n, s.durum from public.siparis_kalemleri k join public.siparisler s on s.id = k.siparis_id
     where k.id in ('kl-a', 'kl-b') order by 1`)).rows.map((r) => [r.siparis_no, { karsilanan: Number(r.n), durum: r.durum }]));
  const pb = (await c.query(`select para_birimi from public.cariler where id = 'ekr-musteri'`)).rows[0].para_birimi;

  // Bütün public tabloların içerik özeti — "hiçbir yazma yok" bunun önce / sonra eşitliğiyle ölçülür (günlük, oturum tabloları dahil).
  const tablolar = (await c.query(`select tablename from pg_tables where schemaname = 'public' order by 1`)).rows.map((r) => r.tablename);
  const parmakIzi = async () => { const o = {};
    for (const t of tablolar) o[t] = (await c.query(`select count(*)::int n, coalesce(md5(string_agg(x::text, '|' order by x::text)), '') h from public."${t}" x`)).rows[0];
    return o; };
  const izFarki = (a, b) => tablolar.filter((t) => JSON.stringify(a[t]) !== JSON.stringify(b[t]));
  // Varyant başına net stok (iptal edilmemiş hareket) ve cari para birimi başına net bakiye (Borç +, Alacak −).
  const stokNet = async () => Object.fromEntries((await c.query(`select u.ad, u.birim, coalesce(sum(h.miktar) filter (where not h.iptal), 0)::numeric n
      from public.stk_varyant v join public.urunler u on u.id = v.urun_id left join public.stk_hareket h on h.varyant_id = v.id
     where v.id in ('v-a', 'v-b') group by u.ad, u.birim order by u.ad`)).rows.map((r) => [`${r.ad}|${r.birim}`, Number(r.n)]));
  const cariNet = async () => Object.fromEntries((await c.query(`select para_birimi pb, coalesce(sum(case when yon = 'Borç' then tutar else -tutar end) filter (where not iptal), 0)::numeric n
      from public.car_hareket where cari_id = 'ekr-musteri' group by para_birimi order by 1`)).rows.map((r) => [r.pb, Number(r.n)]));

  yaz(`ekran-fis-iptal-siparis · istemci ${surum()} · şablon ${SABLON} · gerçek yerel PostgreSQL · cari para birimi ${pb}`);
  const A = await ekranAc(DB); const sf = A.sayfa;
  sf.on("dialog", (d) => d.accept().catch(() => {}));
  const istekler = []; sf.on("request", (r) => { if (/\/(rest|auth|functions)\/v1\//.test(r.url())) istekler.push({ m: r.method(), u: decodeURIComponent(r.url()).replace(/^https?:\/\/[^/]+/, "").slice(0, 120) }); });

  // ─── 1 · FİŞ ───
  yaz(`\n■ 1 · Cari › Ekran Müşteri › Satış › Siparişten seç (SAT-A, SAT-B) + siparişsiz KART-A × 1 @ 10`);
  await O.modulAc(sf, "Cari"); await sf.waitForTimeout(800);
  const cariAc = () => sf.evaluate(() => { const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && (e.textContent || "").trim() === "Ekran Müşteri" && e.getBoundingClientRect().width > 0);
    let p = el; for (let i = 0; i < 8 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON" || p.getAttribute("role") === "button") { p.click(); return; } } });
  await cariAc(); await sf.waitForTimeout(800);
  if (!(await sf.locator('[data-cari-fis-ac="Satış"]:visible').count())) { await cariAc(); await sf.waitForTimeout(800); }
  await sf.locator('[data-cari-fis-ac="Satış"]:visible').first().click(); await sf.waitForTimeout(800);
  const kalem = async (ad, miktar, fiyat) => {
    const et = await sf.evaluate((a) => { const dl = document.getElementById("fis-urun-listesi"); const o = dl ? [...dl.options].find((x) => x.value.startsWith(a)) : null; return o ? o.value : a; }, ad);
    await sf.locator("[data-urun-arama]").first().fill(et); await sf.waitForTimeout(500);
    const r = sf.locator("[data-renk-arama]:visible"); if (await r.count()) { await r.first().fill("Siyah"); await sf.waitForTimeout(300); }
    await sf.locator('[data-kalem-miktar="40"]:visible').first().fill(String(miktar));
    await sf.locator("[data-kalem-fiyat]:visible").first().fill(String(fiyat));
    await sf.locator("[data-kalemlere-ekle]:visible").first().click(); await sf.waitForTimeout(600);
  };
  await sf.locator("[data-siparisten-sec]:visible").first().click(); await sf.waitForTimeout(600);
  const listelenen = await sf.evaluate(() => [...document.querySelectorAll("[data-siparisten-sec-siparis]")].map((e) => e.getAttribute("data-siparisten-sec-siparis")));
  for (const no of ["SAT-A", "SAT-B"]) { await sf.locator(`[data-siparisten-ekle="${no}"]`).first().click().catch(() => {}); await sf.waitForTimeout(600); }
  yaz(`  siparişten seç listesi: ${JSON.stringify(listelenen)}`);
  await kalem("KART-A", 1, 10);
  await sf.locator("[data-fis-kaydet]").first().click(); await sf.waitForTimeout(500);
  const onay = sf.locator("[data-fis-onay-evet]"); if (await onay.count()) await onay.first().click();
  await sf.waitForTimeout(3500);
  const fis = (await c.query(`select id from public.stk_fis where not iptal and id in (select fis_id from public.car_hareket where cari_id = 'ekr-musteri') order by olusturma desc limit 1`)).rows[0];
  const fisNo = fis && fis.id;
  yaz(`  fiş ${fisNo} · bildirim: ${(await toastlar(sf)).slice(0, 160)}`);
  const fisSatir = async () => ({
    stok: (await c.query(`select u.ad, h.miktar::text, h.iptal from public.stk_hareket h join public.urunler u on u.id = h.urun_id where h.fis_id = $1 order by u.ad`, [fisNo])).rows.map((r) => [r.ad, Number(r.miktar), r.iptal]),
    cari: (await c.query(`select yon, tutar::text, para_birimi, iptal from public.car_hareket where fis_id = $1 order by tutar`, [fisNo])).rows.map((r) => [r.yon, Number(r.tutar), r.para_birimi, r.iptal]),
    fisIptal: (await c.query(`select iptal from public.stk_fis where id = $1`, [fisNo])).rows[0].iptal });
  const s1 = await fisSatir();
  yaz(`  sunucu · ${JSON.stringify(s1)}`);
  const bag = (await c.query(`select u.ad, h.miktar::numeric m, h.siparis_id, h.kalem_id from public.stk_hareket h join public.urunler u on u.id = h.urun_id where h.fis_id = $1 order by u.ad, h.siparis_id nulls last`, [fisNo])).rows.map((r) => [r.ad, Number(r.m), r.siparis_id, r.kalem_id]);
  const fisBaslik = (await c.query(`select siparis_id, siparis_no from public.stk_fis where id = $1`, [fisNo])).rows[0];
  yaz(`  stok satırlarının bağı · ${JSON.stringify(bag)} · fiş başlığı ${JSON.stringify(fisBaslik)}`);
  const k1 = await kalemDurumu(); yaz(`  kalemler (kesimden sonra) · ${JSON.stringify(k1)}`);
  k_("1a · üç stok satırı: SAT-A kalemine 5, SAT-B kalemine 4, siparişsiz 1", bag, [["KART-A", -5, "sp-a", "kl-a"], ["KART-A", -1, null, null], ["KART-B", -4, "sp-b", "kl-b"]]);
  k_("1b · karşılanan kesimle arttı (SAT-A 5, SAT-B 4)", [k1["SAT-A"].karsilanan, k1["SAT-B"].karsilanan], [5, 4]);

  // ─── 2 · ÖZET (yazma yok) ───
  yaz(`\n■ 2 · Fişler › sağ tık › Sil → özet; özet açıkken ve 4 sn beklerken yazma yok`);
  await O.modulAc(sf, "Fişler"); await sf.waitForTimeout(1200);
  const iz0 = await parmakIzi(); const stok0 = await stokNet(); const cari0 = await cariNet(); const kalem0 = await kalemDurumu();
  const istek0 = istekler.length;
  await sf.getByText(fisNo, { exact: true }).filter({ visible: true }).first().click(); await sf.waitForTimeout(500);
  const sec = await O.sagTikSec(sf, `[data-fis-kart="${fisNo}"]`, "sil");
  await sf.waitForTimeout(400);
  const ozet = await sf.evaluate((no) => { const k = document.querySelector(`[data-fis-iptal-onay="${no}"]`);
    if (!k) return null;
    return { kaynak: [...k.querySelectorAll("[data-fis-kaynak]")].map((e) => [e.getAttribute("data-fis-kaynak"), e.getAttribute("data-fis-kaynak-durum")]),
      etki: [...k.querySelectorAll("[data-fis-iptal-etki]")].map((e) => [e.getAttribute("data-fis-iptal-etki"), e.innerText.replace(/^•\s*/, "").trim()]),
      metin: k.innerText.split("\n").map((s) => s.trim()).filter(Boolean) }; }, fisNo);
  yaz(`  menü Sil seçildi: ${sec}`); (ozet ? ozet.metin : ["ÖZET YOK"]).forEach((s) => yaz(`    │ ${s}`));
  await sf.waitForTimeout(4000);
  const iz1 = await parmakIzi();
  const yazmaIstekleri = istekler.slice(istek0).filter((x) => x.m !== "GET" && x.m !== "HEAD" && x.m !== "OPTIONS");
  yaz(`  dinleyici çalışıyor: özetten önce ${istek0} istek görüldü (${istekler.slice(0, istek0).filter((x) => x.m !== "GET").length} yazma — fiş kesimi)`);
  yaz(`  özet sırasında istekler: ${istekler.length - istek0} (${JSON.stringify(istekler.slice(istek0).map((x) => `${x.m} ${x.u.split("?")[0]}`))})`);
  k_("2a · özet gösterilirken ağda yazma isteği yok (POST/PATCH/PUT/DELETE)", yazmaIstekleri, []);
  k_("2b · özet gösterilirken veritabanında değişen tablo yok", izFarki(iz0, iz1), []);
  await sf.evaluate((no) => { const b = [...document.querySelectorAll(`[data-fis-kart="${no}"] button`)].find((x) => x.textContent.trim() === "Vazgeç"); if (b) b.click(); }, fisNo);
  await sf.waitForTimeout(1500);
  k_("2c · Vazgeç sonrası da değişen tablo yok", izFarki(iz0, await parmakIzi()), []);

  // Özetten beklenen fark: stok satırı "N birim stoğa geri girer / stoktan düşer"; cari satırı "T ₺/$ borç / alacak kaydı kaldırılır".
  const SEMBOL = { "₺": "TRY", "$": "USD", "€": "EUR", "£": "GBP" };
  const beklenenStok = {}, beklenenCari = {}, beklenenKalem = {};
  ((ozet && ozet.etki) || []).forEach(([tur, t]) => {
    if (tur === "stok") { const m = t.match(/^Stok: (.+?) · .* — ([\d.,]+) (\S+) (stoğa geri girer|stoktan düşer)$/);
      if (m) beklenenStok[`${m[1]}|${m[3]}`] = (beklenenStok[`${m[1]}|${m[3]}`] || 0) + (m[4] === "stoğa geri girer" ? 1 : -1) * sayi(m[2]); }
    if (tur === "siparis") { const m = t.match(/^Sipariş (\S+): .* — teslim edilen \(karşılanan\) ([\d.,]+) (\S+) azalır$/);
      if (m) beklenenKalem[m[1]] = (beklenenKalem[m[1]] || 0) - sayi(m[2]); }
    if (tur === "cari") { const m = t.match(/^Cari: .+? — ([\d.,]+) (\S+) (borç|alacak) kaydı kaldırılır$/);
      if (m) { const p = SEMBOL[m[2]] || m[2]; beklenenCari[p] = (beklenenCari[p] || 0) + (m[3] === "borç" ? -1 : 1) * sayi(m[1]); } }
  });
  yaz(`  özetten beklenen · stok ${JSON.stringify(beklenenStok)} · cari ${JSON.stringify(beklenenCari)} · karşılanan ${JSON.stringify(beklenenKalem)}`);
  k_("2d · özette iki kaynak ayrı ve mevcut + siparişsiz satır sayılı", ozet && ozet.kaynak, [["SAT-A", "mevcut"], ["SAT-B", "mevcut"], ["siparissiz", null]]);
  k_("2e · özette kalem başına karşılanan satırı (SAT-A 5 çift, SAT-B 4 metre); genel uyarı yok", [beklenenKalem, ((ozet && ozet.etki) || []).some(([t]) => t === "siparis-genel")], [{ "SAT-A": -5, "SAT-B": -4 }, false]);

  // ─── 3 · GERÇEK İPTAL ───
  yaz(`\n■ 3 · Sil › Evet → sunucu fis_iptal; gerçek fark özetle karşılaştırılır`);
  await sf.getByText(fisNo, { exact: true }).filter({ visible: true }).first().click().catch(() => {}); await sf.waitForTimeout(400);
  await O.sagTikSec(sf, `[data-fis-kart="${fisNo}"]`, "sil"); await sf.waitForTimeout(400);
  await sf.locator(`[data-fis-kart="${fisNo}"] [data-evet-temizle]`).first().click(); await sf.waitForTimeout(3500);
  yaz(`  bildirim: ${(await toastlar(sf)).slice(0, 200)}`);
  const stok1 = await stokNet(); const cari1 = await cariNet(); const s2 = await fisSatir(); const kalem1 = await kalemDurumu();
  yaz(`  kalemler · önce ${JSON.stringify(kalem0)} · sonra ${JSON.stringify(kalem1)}`);
  const fark = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].sort().map((k) => [k, Math.round(((b[k] || 0) - (a[k] || 0)) * 1000) / 1000]).filter(([, v]) => v !== 0));
  const stokFark = fark(stok0, stok1), cariFark = fark(cari0, cari1);
  yaz(`  gerçek fark · stok ${JSON.stringify(stokFark)} · cari ${JSON.stringify(cariFark)} · sunucu ${JSON.stringify(s2)}`);
  k_("3a · fiş ve bütün satırları sunucuda iptal", [s2.fisIptal, s2.stok.every((x) => x[2]), s2.cari.every((x) => x[3])], [true, true, true]);
  k_("3b · stok: gerçek fark = özet (ürün + birim başına, yön dahil)", stokFark, Object.fromEntries(Object.entries(beklenenStok).sort()));
  k_("3c · cari: gerçek bakiye farkı = özet (para birimi başına, yön dahil)", cariFark, beklenenCari);
  k_("3d · karşılanan: gerçek fark = özet (sipariş başına)", Object.fromEntries(Object.keys(kalem0).map((no) => [no, kalem1[no].karsilanan - kalem0[no].karsilanan])), beklenenKalem);
  yaz(`  sipariş durumu · ${Object.keys(kalem0).map((no) => `${no}: ${kalem0[no].durum} → ${kalem1[no].durum}`).join(" · ")}`);

  await A.tarayici.close(); await c.end();
  yaz(`\n── ${gecen} geçti · ${kalan} kaldı ──`);
  if (process.env.CIKTI) fs.writeFileSync(process.env.CIKTI, satirlar.join("\n") + "\n");
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
