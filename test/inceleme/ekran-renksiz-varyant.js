#!/usr/bin/env node
// EKRAN · RENKSİZ VARYANT (v1.744.73, 30 Kasım). Kullanıcı (DENEME HAMMADDE ekran görüntüsüyle): "Bu üründe yeni bir renk mi ekliyorum,
// yoksa mevcut renksiz varyanta renk mi atıyorum, uygulama bunu ayırsın. 'Standart' gerçek renk olarak gösterilmesin; boş satır 'Renksiz'
// yazsın. İşlem görmüş varyant sessizce silinmesin veya birleştirilmesin." Tasarım: stok-v2/RENKSIZ-VARYANT-TASARIM.md.
// Kurulum canlıdaki DENEME HAMMADDE'yi taklit eder: Tanımlar'da gerçek bir "Standart" renk kaydı (barkod 21, ton 109), kartta renksiz +
// Bej varyantı, renksizde iptal edilmiş hareket, bir mamulün reçetesinde renksiz ("Standart") satır. Her durumdan sonra SUNUCUDAKİ
// varyantlar okunur (PostgreSQL kipi, gerçek köprü).
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, yenile, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr11", DB = "b12_renksiz";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];

(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.stk_renk (id, ad, tur, kod, barkod_kodu, aktif) values ('r-std21', 'Standart', 'renk', '109', '21', true), ('r-bej', 'Bej', 'renk', '103', '15', true), ('r-kahve', 'Kahve', 'renk', null, '17', true) on conflict (id) do nothing`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"id":"r-std21","ad":"Standart","barkodKodu":"21","kod":"109"},{"id":"r-bej","ad":"Bej","barkodKodu":"15","kod":"103"},{"id":"r-kahve","ad":"Kahve","barkodKodu":"17"}]'::jsonb) where id = 'tekil'`);
  // dh1 DENEME HAMMADDE (renksiz + Bej, renksizde iptal hareket, reçete bağı) · dh2 renk ekleme · dh3 temiz atama · dh4 yalnız iptal hareketli atama
  await c.query(`insert into public.urunler (id, ad, kategori, olcu_tipi, birim, stok_no) values ('dh1', 'DENEME HAMMADDE', 'Hammadde', 'Beden', 'çift', 969), ('dh2', 'EKLEME HAMMADDE', 'Hammadde', 'Beden', 'çift', 970), ('dh3', 'ATAMA HAMMADDE', 'Hammadde', 'Beden', 'çift', 971), ('dh4', 'IPTALLI HAMMADDE', 'Hammadde', 'Beden', 'çift', 972), ('du1', 'DENEME URUN', 'Mamul', 'Beden', 'çift', 968), ('dh8', 'STANDART BAGLI', 'Hammadde', 'Beden', 'çift', 973), ('dh10', 'KARISIK HAMMADDE', 'Hammadde', 'Beden', 'çift', 974), ('dh11', 'YETIM KIMLIK', 'Hammadde', 'Beden', 'çift', 975)`);
  // dh11 (v1.744.78): varyant SUNUCUDA bir "Standart" renk kaydına bağlı (tur renk) ama o kayıt Tanımlar'ın renk listesinde YOK → istemcide
  // kimlik dolu, tanımda bulunamıyor (bozuk / okunamayan kimlik).
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif) values ('r-std-yetim', 'Standart', 'renk', true) on conflict (id) do nothing`);
  // dh8: yalnız gerçek "Standart" kaydına KİMLİKLE bağlı varyant. dh10: 36'da renksiz (kimliksiz), 37'de gerçek Standart'a bağlı (v1.744.76).
  await c.query(`insert into public.stk_olcu (id, ad, tur, aktif) values ('ro-36', '36', 'Beden', true), ('ro-37', '37', 'Beden', true) on conflict (id) do nothing`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{bedenler}', coalesce(veri -> 'bedenler', '[]'::jsonb) || '[{"id":"ro-36","ad":"36","tip":"Beden","barkodKodu":"86"},{"id":"ro-37","ad":"37","tip":"Beden","barkodKodu":"87"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('dv1-r', 'dh1', null, null, true), ('dv1-b', 'dh1', 'r-bej', null, true), ('dv2-r', 'dh2', null, null, true), ('dv3-r', 'dh3', null, null, true), ('dv4-r', 'dh4', null, null, true), ('dv8-std', 'dh8', 'r-std21', null, true), ('dv10-r36', 'dh10', null, 'ro-36', true), ('dv10-std37', 'dh10', 'r-std21', 'ro-37', true), ('dv11-y', 'dh11', 'r-std-yetim', null, true)`);
  await c.query(`insert into public.stk_fis (id, tur, kaynak, iptal, onek) values ('f-ipt1', 'Giriş', 'Elle', true, 'GRS'), ('f-ipt4', 'Giriş', 'Elle', true, 'GRS')`);
  await c.query(`insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, iptal) values ('h-ipt1', 'f-ipt1', 'dv1-r', 'dh1', 2, 'Elle', true), ('h-ipt4', 'f-ipt4', 'dv4-r', 'dh4', 2, 'Elle', true)`);
  await c.query(`update public.urunler set recete = $1::jsonb where id = 'du1'`, [JSON.stringify([
    { id: "rc-s", hammaddeUrunId: "dh1", hammaddeAd: "DENEME HAMMADDE", renk: "Standart", beden: "Standart", mamulRenk: "Siyah", mamulBeden: "Tüm Bedenler", proses: "Kesim", miktar: 1 },
    { id: "rc-b", hammaddeUrunId: "dh1", hammaddeAd: "DENEME HAMMADDE", renk: "Bej", beden: "Standart", mamulRenk: "Siyah", mamulBeden: "Tüm Bedenler", proses: "Kesim", miktar: 1 }])]);
  await c.query("commit");
  const varyantlar = async (u) => (await c.query(`select v.id, coalesce(r.ad, '(renksiz)') ad, v.aktif, (select count(*) from public.stk_hareket h where h.varyant_id = v.id)::int h from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id where v.urun_id = $1 order by 2, 1`, [u])).rows.map((x) => `${x.ad}${x.aktif ? "" : "(pasif)"}${x.h ? `:${x.h}h` : ""}`);
  const iz = async () => JSON.stringify(await c.query(`select (select count(*) from public.stk_varyant)::int v, (select count(*) from public.stk_hareket)::int h, (select md5(string_agg(id || coalesce(renk_id, '') || aktif, ',' order by id)) from public.stk_varyant) m, (select md5(recete::text) from public.urunler where id = 'du1') r`).then((q) => q.rows[0]));

  const a = await ekranAc(DB, {});
  const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-renksiz-varyant · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON}) · Paket R sürüm ${(await c.query("select public.rct_surum() s")).rows[0].s}`);
  const kartAc = async (ad, id) => {
    // Kart bir SEKME olarak açılır ve Stok modülüne dönünce de önde kalır: başka kart açılacaksa açık kart "Kapat"la kapatılır.
    if (!(await s.locator(`[data-urun-karti="${id}"]:visible`).count())) { await s.locator('button:has-text("Kapat"):visible').first().click({ timeout: 3000 }).catch(() => {}); await s.waitForTimeout(800); }
    await O.modulAc(s, "Stok"); await s.waitForTimeout(1200);
    if (!(await s.locator(`[data-urun-karti="${id}"]:visible`).count())) { await s.locator(`text="${ad}" >> visible=true`).first().click({ timeout: 8000 }).catch(() => {}); await s.waitForTimeout(1500); }
    await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && /^(Renkler|.*) ve (Bedenler|Boyutlar)/.test(x.textContent.trim()) && x.querySelector("[data-renk-baslik-sayim]")); if (b && !document.querySelector("[data-stok-matrisi='kart']")) b.click(); });
    await s.waitForTimeout(800);
  };
  const ekran = async () => s.evaluate(() => {
    const tablo = document.querySelector("[data-stok-matrisi='kart']");
    const satir = tablo ? [...tablo.querySelectorAll("tbody tr")].map((tr) => { const td = tr.querySelector("td"); const kod = td && td.querySelector("[data-stok-renk-kodu]");
      return `${td && td.querySelector("[data-renk-kimligi-bulunamadi]") ? "[KimlikYok]" : ""}${td && td.querySelector("[data-renksiz-satir]") ? "[Renksiz]" : ""}${(td ? td.childNodes : []).length ? [...td.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join("") : ""}${kod ? ` (${kod.textContent.trim()})` : ""}`; }) : null;
    const b = document.querySelector("[data-renk-baslik-sayim]");
    return { satir, sayim: b ? b.getAttribute("data-renk-baslik-sayim") : null, baslik: b ? b.textContent.trim() : null };
  });

  yaz(`\n■ 1 · DENEME HAMMADDE kartı: renksiz satır "Renksiz" yazar, Tanımlar'daki "Standart" kaydının kodu (0021 · 109) görünmez; başlık ayrı sayar`);
  await kartAc("DENEME HAMMADDE", "dh1"); if (process.env.EKRAN_GORUNTU) await s.screenshot({ path: process.env.EKRAN_GORUNTU, fullPage: true }); const e1 = await ekran(); yaz(`  ekran: ${JSON.stringify(e1)}`);
  k_("1 · satırlar: Bej (0015 · 103) ve [Renksiz] kodsuz; başlık sayımı 1 renk | renksiz var | 0 beden | 2 varyant; metin \"1 renk + renksiz · 2 varyant\"",
     [e1.satir, e1.sayim, e1.baslik], [["Bej (0015 · 103)", "[Renksiz]"], "1|1|0|2", "1 renk + renksiz · 2 varyant"]);

  yaz(`\n■ 2 · DENEME HAMMADDE: "Renksiz varyanta renk ata" → Bej (kartta ZATEN var) — birleştirme yok, işlem yapılmaz`);
  let i0 = await iz();
  await s.locator("[data-renksiz-ata-ac]:visible").first().click(); await s.waitForTimeout(400);
  await s.locator("[data-renksiz-ata-renk]:visible").first().fill("Bej"); await s.waitForTimeout(500);
  const engel2 = await s.locator("[data-renksiz-ata-panel] li").allTextContents();
  const kapali2 = await s.locator("[data-renksiz-ata-onay]:visible").first().isDisabled();
  yaz(`  engeller: ${JSON.stringify(engel2)}`);
  await s.waitForTimeout(2500);
  k_("2 · engeller: çakışma (birleştirilmez) VE reçete bağı; onay düğmesi kapalı; sunucuda varyant / hareket / reçete AYNI",
     [engel2.some((x) => /zaten ayrı bir varyant.*birleştirilmez/.test(x)), engel2.some((x) => /reçetesinde/.test(x)), kapali2, (await iz()) === i0], [true, true, true, true]);
  await s.locator("[data-renksiz-ata-panel] button", { hasText: "Vazgeç" }).first().click().catch(() => {});

  yaz(`\n■ 3 · EKLEME HAMMADDE (yalnız renksiz, bağsız): "Renk Ekle" → Kahve — YENİ varyant açılır, renksiz yerinde kalır (yerine geçmez)`);
  await kartAc("EKLEME HAMMADDE", "dh2");
  await s.locator("[data-kart-renk-ekle-ac]:visible").first().click(); await s.waitForTimeout(300);
  await s.locator("[data-kart-renk-arama]:visible").first().fill("Kahve"); await s.locator("[data-kart-renk-ekle]:visible").first().click();
  await s.waitForTimeout(4000); const e3 = await ekran(); yaz(`  ekran: ${JSON.stringify(e3)} · bildirim: ${kisa(await toastlar(s), 160)}`);
  k_("3 · sunucuda dh2: (renksiz) + Kahve; ekran \"1 renk + renksiz · 2 varyant\"", [await varyantlar("dh2"), e3.baslik], [["(renksiz)", "Kahve"], "1 renk + renksiz · 2 varyant"]);

  yaz(`\n■ 4 · ATAMA HAMMADDE (yalnız renksiz, hiçbir bağ yok): "Renksiz varyanta renk ata" → Kahve — barkod önizlemesi, sonra renksiz Kahve olur`);
  await kartAc("ATAMA HAMMADDE", "dh3");
  await s.locator("[data-renksiz-ata-ac]:visible").first().click(); await s.waitForTimeout(400);
  await s.locator("[data-renksiz-ata-renk]:visible").first().fill("Kahve"); await s.waitForTimeout(500);
  const etki4 = kisa(await s.locator("[data-renksiz-ata-etki]:visible").first().textContent().catch(() => ""), 300);
  yaz(`  önizleme: ${etki4}`);
  await s.locator("[data-renksiz-ata-onay]:visible").first().click(); await s.waitForTimeout(4000);
  const e4 = await ekran(); yaz(`  ekran: ${JSON.stringify(e4)} · bildirim: ${kisa(await toastlar(s), 160)}`);
  k_("4 · önizleme eski (90 0971 0000 00 — v1.744.74'ten beri renksiz 0000; 1.744.73'te 0021'di) ve yeni (90 0971 0017 00) barkodu gösterir; sunucuda dh3 yalnız Kahve (hareketsiz renksiz silindi); ekran \"1 renk · 1 varyant\"",
     [/900971000000 → 900971001700/.test(etki4), await varyantlar("dh3"), e4.baslik],
     [true, ["Kahve"], "1 renk · 1 varyant"]);

  yaz(`\n■ 5 · IPTALLI HAMMADDE (renksizin yalnız sunucuda İPTAL edilmiş hareketi var; istemci görmez): atama → Kahve — renksiz SİLİNMEZ, pasif kalır, geçmiş onda`);
  await kartAc("IPTALLI HAMMADDE", "dh4");
  await s.locator("[data-renksiz-ata-ac]:visible").first().click(); await s.waitForTimeout(400);
  await s.locator("[data-renksiz-ata-renk]:visible").first().fill("Kahve"); await s.waitForTimeout(500);
  await s.locator("[data-renksiz-ata-onay]:visible").first().click(); await s.waitForTimeout(4000);
  k_("5 · sunucuda dh4: (renksiz) pasif ve 1 iptal hareketi yerinde; Kahve yeni varyant", [await varyantlar("dh4")], [["(renksiz)(pasif):1h", "Kahve"]]);

  yaz(`\n■ 6 · Yenileme sonrası DENEME HAMMADDE değişmedi (2. adımdaki engel hiçbir şey yazmadı)`);
  await yenile(s); await s.waitForTimeout(1500); await kartAc("DENEME HAMMADDE", "dh1"); const e6 = await ekran();
  k_("6 · sunucuda dh1: (renksiz) + Bej, renksizin iptal hareketi yerinde; ekran aynı", [await varyantlar("dh1"), e6.satir], [["(renksiz):1h", "Bej"], ["Bej (0015 · 103)", "[Renksiz]"]]);

  yaz(`\n■ 7 · STANDART BAGLI (yalnız gerçek "Standart" kaydına KİMLİKLE bağlı varyant): renksiz SAYILMAZ (v1.744.76)`);
  await kartAc("STANDART BAGLI", "dh8"); const e7 = await ekran(); const ata7 = await s.locator("[data-renksiz-ata-ac]:visible").count();
  yaz(`  ekran: ${JSON.stringify(e7)} · "Renksiz varyanta renk ata" düğmesi: ${ata7}`);
  k_("7 · satır \"Standart (0021 · 109)\" (Renksiz değil, kaydın kodlarıyla); başlık \"1 renk · 1 varyant\"; atama düğmesi YOK; sunucuda varyant aynı",
     [e7.satir, e7.baslik, ata7, await varyantlar("dh8")], [["Standart (0021 · 109)"], "1 renk · 1 varyant", 0, ["Standart"]]);

  yaz(`\n■ 8 · KARISIK HAMMADDE (36: renksiz kimliksiz · 37: gerçek "Standart" kaydına bağlı): atama → Kahve yalnız RENKSİZİ değiştirir`);
  const s8 = (await c.query(`select id, renk_id, olcu_id, aktif from public.stk_varyant where id = 'dv10-std37'`)).rows[0];
  await kartAc("KARISIK HAMMADDE", "dh10"); const e8a = await ekran();
  yaz(`  önce ekran: ${JSON.stringify(e8a)}`);
  await s.locator("[data-renksiz-ata-ac]:visible").first().click(); await s.waitForTimeout(400);
  await s.locator("[data-renksiz-ata-renk]:visible").first().fill("Kahve"); await s.waitForTimeout(500);
  const etki8 = await s.locator("[data-renksiz-ata-etki]:visible").first().innerText().catch(() => "");
  yaz(`  önizleme: ${etki8.replace(/\s+/g, " ").slice(0, 200)}`);
  await s.locator("[data-renksiz-ata-onay]:visible").first().click(); await s.waitForTimeout(4000);
  const sonra8 = (await c.query(`select v.id, coalesce(r.ad, '(renksiz)') renk, o.ad olcu, v.aktif from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = 'dh10' order by 3, 2`)).rows.map((x) => `${x.renk}/${x.olcu}${x.aktif ? "" : "(pasif)"}${x.id === "dv10-std37" ? "#std37" : ""}`);
  const s8b = (await c.query(`select id, renk_id, olcu_id, aktif from public.stk_varyant where id = 'dv10-std37'`)).rows[0];
  yaz(`  sunucu sonra: ${JSON.stringify(sonra8)} · gerçek Standart varyantı önce ${JSON.stringify(s8)} sonra ${JSON.stringify(s8b)}`);
  k_("8 · önizleme yalnız 36'yı gösterir; sunucuda 36 Kahve, 37 gerçek Standart varyantı AYNI kimlik + AYNI renk_id (r-std21) + etkin",
     [/36/.test(etki8) && !/37/.test(etki8), sonra8, JSON.stringify(s8b) === JSON.stringify(s8)], [true, ["Kahve/36", "Standart/37#std37"], true]);

  yaz(`\n■ 9 · YETIM KIMLIK (renk kimliği DOLU, Tanımlar'da YOK): renksiz SAYILMAZ, 0000'a ve renk atamasına sessizce geçmez (v1.744.78)`);
  const v9a = (await c.query(`select id, renk_id, aktif from public.stk_varyant where urun_id = 'dh11'`)).rows;
  await kartAc("YETIM KIMLIK", "dh11"); const e9 = await ekran(); const ata9 = await s.locator("[data-renksiz-ata-ac]:visible").count();
  await s.locator('button:has-text("Barkodlar"):visible').first().click({ timeout: 5000 }).catch(() => {}); await s.waitForTimeout(900);
  const kart9 = [...new Set(((await s.locator('[data-urun-karti="dh11"]:visible').first().innerText().catch(() => "")).match(/90\d{10}/g) || []))];
  const v9b = (await c.query(`select id, renk_id, aktif from public.stk_varyant where urun_id = 'dh11'`)).rows;
  yaz(`  ekran: ${JSON.stringify(e9)} · atama düğmesi: ${ata9} · kart barkodları: ${JSON.stringify(kart9)} · sunucu önce ${JSON.stringify(v9a)} sonra ${JSON.stringify(v9b)}`);
  k_("9 · satır \"Renk kaydı bulunamadı\" uyarılı, [Renksiz] DEĞİL, kodsuz; atama düğmesi YOK; kartta barkod YOK (0000 yok); sunucuda varyant AYNI",
     [e9.satir, ata9, kart9, JSON.stringify(v9b) === JSON.stringify(v9a)], [["[KimlikYok]Standart"], 0, [], true]);

  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-renksiz-varyant-${surum()}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
