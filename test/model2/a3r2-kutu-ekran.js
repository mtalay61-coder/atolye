#!/usr/bin/env node
// A3-R2 EKRAN SINAMASI — KUTU RENGİ KİMLİKLE (üretim kartı, kutunun düştüğü adım). Yerel depolu uygulama (PG yok), Chromium.
// Kullanıcı (12 Aralık): "Ambalaj renk kimliğini, Modelhane yolunu ve ürün kartından yeni reçete eklemeyi hedefli sınamalarla doğrula."
// Önceki istemci seçiciye renk ADINI koyuyor, emre `{ renk }` yazıyordu; aynı adlı iki renk kaydında sunucu (M3) hangi kutunun düşeceğini
// bilemez ve durur. Artık seçenek değeri renk kaydının kimliği; emre `{ renk, renkId }` yazılır. Sunucu tarafı recete-sinama K grubunda.
// Kullanım: cd test && node derle.js && node paket-test.js && node model2/a3r2-kutu-ekran.js
const path = require("path");
const { uygulamaAc, depoOku, modulAc } = require(path.join(__dirname, "../ortak.js"));
const { TOHUM } = require(path.join(__dirname, "../tohum.js"));
let gec = 0, kal = 0; const kalanlar = [];
const kisa = (s, n = 300) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
const ok = (kod, kosul, ayrinti = "") => { if (kosul) gec++; else { kal++; kalanlar.push(kod); } console.log(`${kosul ? "✓" : "✗"} ${kod}${ayrinti ? " — " + kisa(ayrinti) : ""}`); };

(async () => {
  const t = { ...TOHUM };
  const tanim = JSON.parse(TOHUM["tanimlar:data"]);
  tanim.prosesler = [{ id: "p1", ad: "Kesim", sira: 1 }, { id: "p2", ad: "Paket", sira: 2 }];
  t["tanimlar:data"] = JSON.stringify(tanim);
  const stok = JSON.parse(TOHUM["stok:items"]);
  stok.push({ id: "k1", ad: "Kutu", kategori: "Hammadde", malzemeTipi: "Ambalaj", birim: "adet", hareketler: [],
    variants: [{ renk: "Beyaz", renkId: "r-beyaz-2", beden: "Standart", miktar: 50 }, { renk: "Kraft", renkId: "r-kraft", beden: "Standart", miktar: 50 },
      { renk: "Eski", beden: "Standart", miktar: 5 }] });
  const u2 = stok.find((p) => p.id === "u2");
  u2.recete = [...(u2.recete || []), { id: "rk1", proses: "Paket", hammaddeUrunId: "k1", hammaddeAd: "Kutu", renk: "Kraft", beden: "Standart",
    mamulRenk: "Siyah", mamulBeden: "Tüm Bedenler", miktar: 1, birim: "adet", ambalajDegisken: true }];
  t["stok:items"] = JSON.stringify(stok);
  t["siparis:data"] = JSON.stringify([]);
  t["uretim:siparisler"] = JSON.stringify([{
    id: "up1", siparisNo: "1001", takipKodu: "1001", model: "Bot", urunId: "u2", renk: "Siyah", adet: 2,
    bedenMiktarlari: [{ beden: "40", miktar: 2 }], beden: "Siyah · 40:2", stogaEklendiMi: false, asama: "Paket", not: "", olusturuldu: "2026-12-10T08:00:00.000Z",
    prosesIlerleme: [
      { proses: "Kesim", sira: 1, tamamlandiMi: true, personelId: null, atamalar: [] },
      { proses: "Paket", sira: 2, tamamlandiMi: false, personelId: null,
        atamalar: [{ id: "at1", personelId: "c3", miktar: 2, bedenMiktarlari: { 40: 2 }, verildiMi: true, tamamlandiMi: false, verilmeTarihi: "2026-12-11" }] },
    ],
  }]);

  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false });
  const hatalar = [];
  sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  try {
    await sayfa.waitForTimeout(2300);
    await modulAc(sayfa, "Üretim");
    await sayfa.waitForTimeout(700);
    await sayfa.evaluate(() => { const e = [...document.querySelectorAll("*")].filter((x) => x.children.length === 0 && x.textContent.trim() === "1001" && x.getBoundingClientRect().width > 0).pop(); if (e) e.click(); });
    await sayfa.waitForTimeout(900);
    const sec = sayfa.locator("[data-uretim-kutu-sec]:visible").first();
    const var1 = await sec.count();
    const secenekler = var1 ? await sec.locator("option").evaluateAll((l) => l.map((o) => [o.value, o.getAttribute("data-kutu-renk-kimlik"), o.textContent.trim()])) : [];
    ok("K1 kutunun düştüğü adımda (Paket) kutu seçici var; seçenek DEĞERİ renk kaydının kimliği (Beyaz → r-beyaz-2, Kraft → r-kraft); kimliksiz varyant adla ve «(kimliksiz)» işaretli; Kutusuz ayrı",
      var1 === 1 && JSON.stringify(secenekler.slice(2)) === JSON.stringify([["r-beyaz-2", "r-beyaz-2", "Beyaz"], ["r-kraft", "r-kraft", "Kraft"], ["__ad__Eski", "", "Eski (kimliksiz)"]])
      && secenekler[1] && secenekler[1][0] === "__kutusuz__", JSON.stringify(secenekler));
    if (var1) { await sec.selectOption("r-beyaz-2"); await sayfa.waitForTimeout(1000); }
    const emir = ((await depoOku(sayfa, "uretim:siparisler")) || []).find((x) => x.id === "up1") || {};
    ok("K2 «Beyaz» seçildi → emre { renk: \"Beyaz\", renkId: \"r-beyaz-2\" } yazıldı (ad yalnız gösterim; model 1 adla okumaya devam eder)",
      JSON.stringify(emir.ambalaj) === JSON.stringify({ renk: "Beyaz", renkId: "r-beyaz-2" }), JSON.stringify(emir.ambalaj));
    const secimSonra = await sayfa.locator("[data-uretim-kutu-sec]:visible").count();
    ok("K3 kutu seçildikten sonra seçici kalkar (teslim kilidi açılır)", secimSonra === 0, `seçici ${secimSonra}`);
    ok("K4 sayfa hatası yok", hatalar.length === 0, hatalar.join(" | "));
  } catch (z) { kal++; kalanlar.push("ÇÖKME"); console.log("✗ ÇÖKME —", z && z.stack ? z.stack.split("\n").slice(0, 4).join(" | ") : z); }
  finally { await tarayici.close(); }
  console.log(`\nSONUÇ: ${gec} ✓ / ${kal} ✗${kalanlar.length ? " — " + kalanlar.join(", ") : ""}`);
  process.exit(kal ? 1 : 0);
})();
