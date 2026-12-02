#!/usr/bin/env node
// EKRAN · YENİ MAMUL RENGİNDE REÇETE SATIRI KİMLİĞİ + "RENKSİZ" YAZISI (2 Aralık; AÇIK-7, istemci 1.744.96).
// Kullanıcı: "Yeni renk ekleme ve reçete kopyalama hatalarını ayrı geliştirme dalında düzeltip sına … yeni renge kopyalanan satır yeni
// rengin kimliğini taşımalı. Renksiz ile Standart ayrımını açık tut."
// Canlı bulgu (119): Deneme Ürün'e 1047 eklenince DENEME HAMMADDE satırı "Standart" adıyla ama Bordo Süet satırının Bej KİMLİĞİYLE yazıldı.
// Yerel PostgreSQL (EKRAN_SABLON, vars. b12_vosyr15 = Paket R 15). Kurulum (canlının kopyası, küçük):
//   DENEME HAMMADDE (h-dh): Bej (r-bej) + renksiz varyant. Tanımlar'da ayrıca gerçek bir "Standart" renk kaydı (r-standart) — renksiz DEĞİL.
//   Ekran Bot reçetesi: Siyah → DENEME HAMMADDE "Bej" (kimlik r-bej, mamul kimliği r-siyah) · Taba → "Standart" + Tanımlar'daki GERÇEK "Standart"
//   kaydı (r-standart) — v1.744.98 ayrımı: bu bağ adı yüzünden silinmemeli.
//   E: ürün kartından Ekran Bot'a "Vizon Yılan" rengi eklenir (gerçek "Renk ekle" akışı) → veritabanındaki reçete satırları okunur.
//   E1 yeni Vizon satırı: ad "Standart", renk kimliği YOK (1.744.94: Bej'in kimliği kalıyordu) · mamul kimliği Siyah'ın DEĞİL
//   E2 Siyah satırı değişmedi (Bej / r-bej) · E3 yeni satır gerçek "Standart" kaydına bağlanmadı; Taba'nın gerçek Standart bağı KORUNDU
//   E4 reçete renk seçicisi: Vizon "Renksiz", Taba "Standart (kayıt)" yazar; ikisinin değeri (veri) "Standart" kalır
// v1.744.100 (kullanıcı, 2 Aralık: "beyaz yeni renk ekledim otomatik renksiz ile eşleşti … otomatik renksiz ile eşleşmemeli, uyarı verip boş
// kalmalı; yeni hammadde eklediğimdeki gibi olmalı"): DENEME HAMMADDE'nin gerçek rengi (Bej) var → yeni Vizon için satır AÇILMAZ, matriste
// "eşleştir…" kalır, toast "DENEME HAMMADDE: eşleştirin" der. E1/E3/E4 beklentileri buna göre (1.744.98'de satır "Standart" açılıyordu).
const fs = require("fs"), path = require("path");
const { ekranAc, yenile, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr15", DB = "b12_rrkimlik";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif) values ('r-bej', 'Bej', 'renk', true), ('r-standart', 'Standart', 'renk', true)`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"ad":"Bej","id":"r-bej","barkodKodu":"13"},{"ad":"Standart","id":"r-standart","barkodKodu":"21"}]'::jsonb) where id = 'tekil'`);
  await c.query(`update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-kesim","ad":"Kesim","sira":1}]}'::jsonb where id = 'tekil'`);
  await c.query(`insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-dh', 'DENEME HAMMADDE', 'Hammadde', 'Deri', 'Standart', 'çift', 930)`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-dh-bej', 'h-dh', 'r-bej', null), ('v-dh-rs', 'h-dh', null, null)`);
  const sat = (id, mr, mrid, renk, rid) => ({ id, eklemeId: "e-dh", hammaddeUrunId: "h-dh", hammaddeAd: "DENEME HAMMADDE", renk, ...(rid ? { renkId: rid } : {}), beden: "Standart",
    mamulRenk: mr, ...(mrid ? { mamulRenkId: mrid } : {}), mamulBeden: "Tüm Bedenler", proses: "Kesim", miktar: 1, birim: "çift" });
  await c.query(`update public.urunler set recete = $1::jsonb where id = 'ekr-bot'`, [JSON.stringify([sat("s-siyah", "Siyah", "r-siyah", "Bej", "r-bej"), sat("s-taba", "Taba", null, "Standart", "r-standart")])]);
  await c.query("commit");
  const recete = async () => (await c.query(`select x ->> 'mamulRenk' mr, coalesce(x ->> 'mamulRenkId', '-') mrid, x ->> 'renk' renk, coalesce(x ->> 'renkId', '-') rid
      from public.urunler p, jsonb_array_elements(p.recete) x where p.id = 'ekr-bot' and x ->> 'hammaddeUrunId' = 'h-dh' order by 1`)).rows.map((r) => `${r.mr}/${r.mrid} · ${r.renk}/${r.rid}`);
  const a = await ekranAc(DB, {}); const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-recete-renk-kimlik · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON}) · Paket R sürüm ${(await c.query("select public.rct_surum() s")).rows[0].s}`);
  yaz(`  önce: ${JSON.stringify(await recete())}`);
  const kartAc = async () => {
    await yenile(s); await s.waitForTimeout(1500);
    await O.modulAc(s, "Ürün Stok"); await s.waitForTimeout(1200);
    if (!(await s.locator(`[data-urun-karti="ekr-bot"]:visible`).count())) { await s.locator(`text="Ekran Bot" >> visible=true`).first().click({ timeout: 8000 }).catch(() => {}); await s.waitForTimeout(1500); }
  };
  yaz(`\n■ E · Ekran Bot kartından "Vizon Yılan" rengi eklenir (gerçek "Renk ekle" akışı)`);
  await kartAc();
  await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && /^(Renkler|.*) ve (Bedenler|Boyutlar)/.test(x.textContent.trim()) && x.querySelector("[data-renk-baslik-sayim]")); if (b) b.click(); });
  await s.waitForTimeout(600);
  if (process.env.EKRAN_GORUNTU) await s.screenshot({ path: process.env.EKRAN_GORUNTU, fullPage: true });
  await s.locator("[data-kart-renk-ekle-ac]:visible").first().click({ timeout: 8000 }); await s.waitForTimeout(400);
  await s.locator("[data-kart-renk-arama]:visible").first().fill("Vizon Yılan"); await s.waitForTimeout(300);
  await s.locator("[data-kart-renk-ekle]:visible").first().click({ timeout: 8000 });
  // Toast kısa süre görünür (Stok v2'de sunucu sonucundan sonra): 10 sn boyunca gövde metninde "eşleştirin" uyarısı aranır.
  let toast = "";
  for (let i = 0; i < 50 && !toast; i++) { toast = await s.evaluate(() => (document.body.innerText.match(/[^\n]*eşleştirin[^\n]*/) || [""])[0]); if (!toast) await s.waitForTimeout(200); }
  yaz(`  toast: ${JSON.stringify(toast)}`);
  await s.waitForTimeout(2000);
  const sonra = await recete();
  yaz(`  sonra: ${JSON.stringify(sonra)}`);
  // Model rengi kodlaması adı kodla açar ("1055 - Vizon Yılan"); satır adla değil içerikle bulunur.
  const vizon = sonra.find((x) => /Vizon Yılan\//.test(x)) || "(satır yok)";
  const vizonKimlik = (await c.query(`select v.renk_id from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = 'ekr-bot' and r.ad like '%Vizon Yılan' limit 1`)).rows.map((r) => r.renk_id)[0] || null;
  yaz(`  yeni rengin kaydı (ürün varyantı): ${vizonKimlik}`);
  k_("E1 · yeni Vizon Yılan için DENEME HAMMADDE satırı AÇILMADI (renksize kendiliğinden bağlanmadı; 1.744.98: \"Standart\" açılıyordu)", vizon, "(satır yok)");
  k_("E1b · renk ürüne eklendi (varyantın renk kaydı var)", !!vizonKimlik, true);
  k_("E1c · uyarı: toast \"DENEME HAMMADDE: eşleştirin\" der", /DENEME HAMMADDE: eşleştirin/.test(toast), true);
  k_("E2 · Siyah satırı değişmedi (Bej / r-bej, mamul r-siyah)", sonra.find((x) => x.startsWith("Siyah/")), "Siyah/r-siyah · Bej/r-bej");
  k_("E3 · Taba satırının gerçek Standart KAYDI bağı korundu (adı yüzünden silinmedi); başka satır eklenmedi",
    [sonra.length, sonra.find((x) => x.startsWith("Taba/"))], [2, "Taba/- · Standart/r-standart"]);
  yaz(`\n■ E4 · Reçete sekmesi: renk seçicisinde renksiz hücreler`);
  await kartAc();
  await s.locator('button:has-text("Reçete"):visible').first().click({ timeout: 8000 }).catch(() => {}); await s.waitForTimeout(1500);
  const kutular = await s.evaluate(() => [...document.querySelectorAll("[data-recete-renk-kutu]")].filter((b) => b.offsetParent).map((b) => `${b.getAttribute("data-recete-renk-kutu")}=${b.textContent.trim()}|${b.getAttribute("data-recete-renk-tur") || ""}`).sort());
  yaz(`  renk kutuları (değer=yazı): ${JSON.stringify(kutular)}`);
  k_("E4 · seçici: Vizon hücresi boş \"eşleştir…\" (uyarı), Taba (gerçek Standart kaydı) \"Standart (kayıt)\", Bej \"Bej\"",
    kutular, ["Bej=Bej|", "Standart=Standart (kayıt)|standart-kayit", "bos=eşleştir…|"]);
  const eksik = await s.evaluate(() => (document.body.innerText.match(/\d+ renk eksik/) || [""])[0]);
  yaz(`  kart başlığı: ${JSON.stringify(eksik)}`);
  k_("E5 · kart başlığı eksik rengi sayar (\"1 renk eksik\")", eksik, "1 renk eksik");
  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-recete-renk-kimlik-${surum()}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
