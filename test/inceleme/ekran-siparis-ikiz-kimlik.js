#!/usr/bin/env node
// SİPARİŞTE AYNI ADLI K1 / K2 — SEÇİLMİŞ KİMLİK KORUNUR (29 Kasım, inceleme bulgusu 1; istemci 1.744.61).
// Bulgu: `fisKesVaryantKimligi` aynı adlı varyantlarda `.find()` ile ilk kaydı alıyor, `kalemKimligiYenile` seçilmiş kimliği silip onu
// yazıyordu — K2 seçilmiş kalem kayıtta K1'e dönüşüyordu (ürün / renk değiştirmeden siparişi kaydetmek bile yeterliydi).
//   1 · Yeni sipariş: Ekran Bot · Kahve (üründe Kahve K1 ve Kahve K2 varyantları) → kayıt sorulur → K2 seçilir → kalem K2 kimliğiyle kaydedilir
//   2 · Sipariş düzenlenir, HİÇBİR ŞEY değiştirilmeden kaydedilir → kalem hâlâ K2
//   3 · Sipariş düzenlenir, miktar değiştirilip kaydedilir → kalem hâlâ K2
// Yalnız yerel PostgreSQL (EKRAN_SABLON, vars. b12_vosyr). ISTEMCI_DIZIN = sınanacak istemci.
const fs = require("fs"), path = require("path");
const { ekranAc, toastlar, O } = require(path.join(__dirname, "../ekran/ortak-ekran.js"));
const { Client } = require(process.env.KOPRU_PG || "pg");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "..", "..");
const SABLON = process.env.EKRAN_SABLON || "b12_vosyr", DB = "b12_sikiz";
const satirlar = []; const yaz = (...a) => { const s = a.join(" "); satirlar.push(s); console.log(s); };
let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1; yaz(`  ${ok ? "✓" : "✗ KALDI"} ${ad}${ok ? "" : ` — görülen ${JSON.stringify(g)} · beklenen ${JSON.stringify(b)}`}`); };
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const surum = () => (fs.readFileSync(path.join(ISTEMCI, "src/015-sabitler.jsx"), "utf8").match(/const SURUM = "([^"]+)"/) || [])[1];
(async () => {
  const y = new Client({ host: "localhost", database: "postgres", user: "postgres" }); await y.connect();
  await y.query(`drop database if exists ${DB}`); await y.query(`create database ${DB} template ${SABLON}`); await y.end();
  const c = new Client({ host: "localhost", database: DB, user: "postgres" }); await c.connect(); await c.query("begin"); await c.query("set local session_replication_role = replica");
  await c.query(`insert into public.stk_renk (id, ad, tur, aktif, kod) values ('r-kahve-a', 'Kahve', 'renk', true, 'K1'), ('r-kahve-b', 'Kahve', 'renk', true, 'K2')`);
  await c.query(`update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"id":"r-kahve-a","ad":"Kahve","kod":"K1","barkodKodu":"13"},{"id":"r-kahve-b","ad":"Kahve","kod":"K2","barkodKodu":"14"}]'::jsonb) where id = 'tekil'`);
  await c.query(`insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('vry-ekr-K1-40', 'ekr-bot', 'r-kahve-a', 'b-40'), ('vry-ekr-K2-40', 'ekr-bot', 'r-kahve-b', 'b-40')`);
  await c.query("commit");
  const kalem = async () => (await c.query(`select k.id, k.renk, k.beden, k.miktar::float m, k.ek ->> 'renkId' r, k.ek ->> 'olcuId' o from public.siparis_kalemleri k join public.siparisler p on p.id = k.siparis_id where p.cari_id = 'ekr-musteri' and k.urun_id = 'ekr-bot' order by k.id`)).rows.map((x) => `${x.renk}/${x.beden} ×${x.m} ${x.r || "-"}/${x.o || "-"}`);
  const a = await ekranAc(DB, {}); const s = a.sayfa; s.on("dialog", (d) => d.accept().catch(() => {}));
  yaz(`ekran-siparis-ikiz-kimlik · istemci ${surum()} · PostgreSQL kipi (şablon ${SABLON}) · Ekran Bot varyantları: Kahve K1 × 40, Kahve K2 × 40 (aynı ad, iki renk kaydı)`);
  yaz(`\n■ 1 · YENİ SATIŞ SİPARİŞİ: Ekran Müşteri · Ekran Bot · Kahve · 40 ×2 — kayıt sorulur, K2 seçilir`);
  let hata = null, soru = [];
  try { await O.modulAc(s, "Sipariş"); await s.waitForTimeout(800); await s.locator("[data-yeni-siparis]:visible").first().click(); await s.waitForTimeout(800);
    await s.locator("input[data-siparis-cari]:visible").first().click(); await s.waitForTimeout(300); await s.locator('[data-cari-secenek="Ekran Müşteri"]').first().click(); await s.waitForTimeout(400);
    const uk = s.locator("input[data-siparis-urun]:visible").first(); await uk.click(); await s.waitForTimeout(300); await uk.fill("Ekran"); await s.waitForTimeout(500);
    await s.getByText("Ekran Bot", { exact: true }).last().dispatchEvent("mousedown"); await s.waitForTimeout(300); if (await s.locator("input[data-siparis-renk-arama]:visible").first().isDisabled()) { await uk.press("Enter"); } await s.waitForTimeout(600);
    const rk = s.locator("input[data-siparis-renk-arama]:visible").first(); await rk.click({ timeout: 8000 }); await s.waitForTimeout(300); await rk.fill("Kahve"); await s.waitForTimeout(400);
    await s.locator('[data-aramali-oneri="Kahve"]:visible').first().click({ timeout: 5000 }).catch(() => {}); await s.waitForTimeout(600);
    await s.locator('[data-olcu-miktar="40"]:visible').first().fill("2", { timeout: 8000 }); await s.waitForTimeout(300);
    await s.locator("[data-kalemlere-ekle]:visible").first().click(); await s.waitForTimeout(900);
    soru = await s.locator("[data-kimlik-aday]").evaluateAll((es) => es.map((e) => `${e.getAttribute("data-kimlik-aday")}=${e.textContent.replace(/\s+/g, " ").trim()}`));
    if (soru.length) { await s.locator('[data-kimlik-aday="r-kahve-b"]').first().click(); await s.waitForTimeout(900); }
    await s.locator("[data-siparis-kaydet]:visible").first().click(); await s.waitForTimeout(6000);
  } catch (e) { hata = kisa(e.message, 200); }
  const k1 = await kalem();
  yaz(`  ${hata ? "EKRAN ADIMI HATASI: " + hata : "kaydedildi"} · kayıt sorusu: ${JSON.stringify(soru)} · bildirim: ${kisa(await toastlar(s), 140)}`); yaz(`  SUNUCU · kalem: ${JSON.stringify(k1)}`);
  k_("1 · aynı adlı iki kayıt soruldu (K1 / K2 ayırt edilir); seçilen K2 kimliğiyle kaydedildi", [soru.length, k1], [2, ["Kahve/40 ×2 r-kahve-b/b-40"]]);
  const duzenle = async (degistir) => { await O.modulAc(s, "Sipariş"); await s.waitForTimeout(1000);
    if (!(await s.locator("[data-siparis-tam-ekran]:visible").count())) { await s.locator("[data-siparis-satir]:visible").first().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(900); }
    await s.locator("[data-siparis-tam-ekran]:visible").first().click({ timeout: 6000 }).catch(() => {}); await s.waitForTimeout(1200);
    if (!(await s.locator('[data-kart-eylem="duzenle"]:visible').count())) { yaz(`  (düzenle düğmesi yok; düğmeler: ${kisa(await s.evaluate(() => [...document.querySelectorAll("button")].filter((q) => q.offsetParent).map((q) => (q.textContent.trim() || q.title || "").slice(0, 30) + [...q.attributes].filter((x) => x.name.startsWith("data-")).map((x) => "{" + x.name + "}").join("")).slice(8).join(" | ")), 900)})`); return false; }
    await s.locator('[data-kart-eylem="duzenle"]:visible').first().click();
    await s.waitForTimeout(1200); if (degistir) await degistir(); await s.locator("[data-siparis-duzenle-kaydet]:visible").first().click({ timeout: 8000 }); await s.waitForTimeout(6000); return true; };
  yaz(`\n■ 2 · SİPARİŞ DÜZENLENİR, hiçbir şey değiştirilmeden kaydedilir`);
  const d2 = await duzenle(null); const k2 = await kalem(); yaz(`  ${d2 ? "kaydedildi" : "YAPILAMADI"} · bildirim: ${kisa(await toastlar(s), 140)} · SUNUCU · kalem: ${JSON.stringify(k2)}`);
  k_("2 · değişiklik yapılmadan kaydedilen siparişte kalem hâlâ K2 (ilk kayda dönüşmedi)", [d2, k2], [true, ["Kahve/40 ×2 r-kahve-b/b-40"]]);
  yaz(`\n■ 3 · SİPARİŞ DÜZENLENİR, miktar 2 → 5 yapılıp kaydedilir`);
  const d3 = await duzenle(async () => { const g = s.locator('input[type="number"]:visible'); let ok = false; for (let i = 0; i < await g.count(); i += 1) { if ((await g.nth(i).inputValue()) === "2") { await g.nth(i).fill("5"); await g.nth(i).evaluate((e) => e.blur()); ok = true; break; } } if (!ok) yaz(`  (miktar kutusu bulunamadı: ${JSON.stringify(await s.locator("input:visible").evaluateAll((es) => es.map((e) => e.type + ":" + e.value).slice(0, 30)))})`); await s.waitForTimeout(500); });
  const k3 = await kalem(); yaz(`  ${d3 ? "kaydedildi" : "YAPILAMADI"} · bildirim: ${kisa(await toastlar(s), 140)} · SUNUCU · kalem: ${JSON.stringify(k3)}`);
  k_("3 · miktarı değiştirilen kalem hâlâ K2", [d3, k3], [true, ["Kahve/40 ×5 r-kahve-b/b-40"]]);
  yaz(`\n  sayfa hatası: ${JSON.stringify(a.hatalar)}`); yaz(`SONUÇ: ${gecen} geçti · ${kalan} kaldı`);
  fs.writeFileSync(path.join(__dirname, `sonuc-ekran-siparis-ikiz-kimlik-${surum()}.txt`), satirlar.join("\n") + "\n");
  await a.tarayici.close(); await a.k.kapat(); await c.end(); process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(1); });
