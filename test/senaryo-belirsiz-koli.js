// SENARYO — BELİRSİZ KOLİ: YALNIZ KULLANILABİLİR STOK HESABINDAN DIŞLANIR (5 Aralık, #401 dördüncü tur).
// Kullanıcı: "'Belirsiz koli stoktan düşülüyor' ifadesini netleştir: yalnız kullanılabilir stok hesabından dışlanmalı; fiziksel
// stok miktarı veya hareketleri değiştirilmemeli. Toplam, ayrılmış, serbest ve belirsiz miktarlar ayrı gösterilsin."
// Kurulum: Bot Siyah 41 = 5 çift (hareketten). SAT-B1 (aktif) Bot 41 × 4.
//   K1 Hazır, SAT-B1'e bağlı, 2 çift → siparişe ayrılmış.
//   K2 Hazır, bağsız, iptal işareti yok, 1 çift → belirsiz (koli durumu ya da bağ çözülemiyor: kimseye verilmez, serbest de sayılmaz).
// Beklenen: sipariş kartında döküm "toplam 5 · ayrılmış 2 · belirsiz 1 · serbest 2" + belirsiz notu; Mamul Deposu'nda ayrı
// "Belirsiz koli" satırı; ekranlar açılıp kapandıktan sonra stok kartı, varyant miktarı, hareketler ve koliler BİREBİR aynı.
const { uygulamaAc, modulAc, depoOku } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");

async function calistir() {
  const t = { ...TOHUM };
  const stok = JSON.parse(TOHUM["stok:items"]);
  { const b = stok.find((p) => p.id === "u2");
    b.variants = [{ renk: "Siyah", beden: "40", miktar: 0 }, { renk: "Siyah", beden: "41", miktar: 5 }, { renk: "Siyah", beden: "42", miktar: 0 }];
    b.hareketler = [{ id: "hb41", tarih: "2026-09-01T09:00:00.000Z", renk: "Siyah", beden: "41", miktar: 5, kaynak: "Sayım", cariId: null, fisNo: "SAY-hb41" }]; }
  t["stok:items"] = JSON.stringify(stok);
  t["uretim:siparisler"] = JSON.stringify([]);
  t["siparis:data"] = JSON.stringify([{ id: "b1", siparisNo: "SAT-B1", tip: "Satış", cariId: "c2", durum: "Bekliyor", tarih: "2026-10-01",
    kalemler: [{ id: "b1a", urunId: "u2", urunAd: "Bot", renk: "Siyah", beden: "41", miktar: 4, karsilanan: 0, birim: "çift", birimFiyat: 10, paraBirimi: "TRY" }] }]);
  t["koli:data"] = JSON.stringify([
    { id: "k1", kod: "K-20261001-001", durum: "Hazır", siparisId: "b1", cariId: "c2", kalemler: [{ urunId: "u2", urunAd: "Bot", renk: "Siyah", beden: "41", adet: 2 }] },
    { id: "k2", kod: "K-20261001-002", durum: "Hazır", siparisId: null, cariId: null, kalemler: [{ urunId: "u2", urunAd: "Bot", renk: "Siyah", beden: "41", adet: 1 }] },
  ]);
  t["stokrez:data"] = JSON.stringify([]);

  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.waitForTimeout(2200);
  const iz = async () => {
    const bot = ((await depoOku(sayfa, "stok:items")) || []).find((p) => p.id === "u2") || {};
    return JSON.stringify({ variants: bot.variants, hareketler: bot.hareketler, koliler: await depoOku(sayfa, "koli:data") });
  };
  const once = await iz();

  // SİPARİŞ KARTI > İhtiyaç bölümü: döküm satırı ve belirsiz notu.
  await modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(600);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Tümü\s*\(/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
  await sayfa.waitForTimeout(400);
  await sayfa.evaluate(() => { const b = document.querySelector('[data-siparis-tam-ekran="SAT-B1"]'); if (b) b.click(); });
  await sayfa.waitForTimeout(800);
  const acikMi = () => sayfa.evaluate(() => [...document.querySelectorAll("[data-ihtiyac-kapsam]")].some((x) => x.getBoundingClientRect().width > 0));
  if (!(await acikMi())) { await sayfa.locator('[data-kart-bolum="ihtiyac"]:visible').first().click(); await sayfa.waitForTimeout(500); }
  const kart = await sayfa.evaluate(() => {
    const gor = (sec) => [...document.querySelectorAll(sec)].filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.textContent.replace(/\s+/g, " ").trim());
    return { dokum: gor("[data-ihtiyac-stok-dokumu-satir]"), not: gor("[data-ihtiyac-belirsiz-not]"),
      serbest: gor("[data-ihtiyac-urun-stogundan]"), koli: gor("[data-ihtiyac-koliye-ayrildi]"),
      eskiIfade: /stoktan düşül/i.test(document.body.innerText) };
  });
  await sayfa.keyboard.press("Escape"); await sayfa.waitForTimeout(300);

  // MAMUL DEPOSU: Bot kartının tablosu — "Belirsiz koli" ayrı satır; başlık toplamı.
  await modulAc(sayfa, "Depo"); await sayfa.waitForTimeout(700);
  await sayfa.locator('button:has-text("Mamul Deposu"):visible').click();
  await sayfa.waitForTimeout(700);
  const depo = await sayfa.evaluate(() => {
    const dugme = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Bot" && b.getBoundingClientRect().width > 0);
    let kartEl = dugme && dugme.parentElement;
    while (kartEl && !kartEl.querySelector("table")) kartEl = kartEl.parentElement;
    const satirlar = {};
    if (kartEl) kartEl.querySelectorAll("tbody tr").forEach((tr) => { const h = [...tr.querySelectorAll("td")].map((td) => td.textContent.trim()); if (h.length) satirlar[h[0]] = h.slice(1); });
    const bt = [...document.querySelectorAll("[data-mamul-belirsiz-toplam]")].filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.textContent.replace(/\s+/g, " ").trim());
    return { satirlar, belirsizToplam: bt };
  });
  const sonra = await iz();
  await tarayici.close();
  return { hatalar, kart, depo, fizikselAyni: once === sonra, bot41: JSON.parse(sonra).variants.find((v) => v.beden === "41") };
}
if (require.main === module) calistir().then((s) => console.log(JSON.stringify(s, null, 1)));
module.exports = { calistir };
