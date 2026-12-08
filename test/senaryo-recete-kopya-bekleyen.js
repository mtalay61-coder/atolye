// SENARYO — BAŞKA STOKTAN REÇETE ÇEK: alt alta aynı hammadde + hiçbir renkte eşleşmeyen malzeme (v1.744.304)
// Kullanıcı (8 Aralık): "Reçete kopyalandığında aynı ham maddeden alt alta 2 veya 3 tane varsa sadece bir tanesini alıyor …
// yaptığımız iş tam olsun." Kaynak "Bot" (Siyah): Deri, üç ayrı Toka (1 / 2 / 3), İplik, hammaddesiz proses "Saya Hazırlık".
// Hedef "Çizme" yalnız Lacivert: Toka tek renkli (Nikel) → üçü de gelir; Deri (Siyah / Taba) ve İplik (Siyah / Beyaz) Lacivert'te
// çözülemez → satır açılmaz, reçetenin üstünde turuncu "hiçbir renkte eşleşmeyen" listede durur (önceden sessizce kayboluyordu).
// Ölçülen: kopyalanan Toka miktarları, kayıttaki bekleyen liste, şerit maddeleri, onay engeli metni, hammaddesiz proses,
// "listeden çıkar" sonrası şerit ve kayıt.
const { uygulamaAc, depoOku } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");
const { normalles } = require("./senaryo-fis.js");

async function calistir() {
  const hatalar = [];
  const t = { ...TOHUM };
  const st = JSON.parse(TOHUM["stok:items"]);
  const ham = (id, ad, renkler) => ({ ...st.find((p) => p.id === "u1"), id, ad, variants: renkler.map((renk) => ({ renk, beden: "", miktar: 10 })), hareketler: [], recete: [] });
  st.push(ham("u8", "Toka", ["Nikel"]), ham("u9", "İplik", ["Siyah", "Beyaz"]));
  const bot = st.find((p) => p.id === "u2");
  const sat = (eid, hid, had, renk, miktar, proses, birim) => ({ id: `r-${eid}`, eklemeId: eid, proses, hammaddeUrunId: hid, hammaddeAd: had, renk, beden: "",
    mamulRenk: "Siyah", mamulBeden: "Tüm Bedenler", miktar, birim });
  bot.recete = [sat("e1", "u1", "Deri", "Siyah", 2, "Kesim", "metre"), sat("e2", "u8", "Toka", "Nikel", 1, "Saya", "adet"),
    sat("e3", "u8", "Toka", "Nikel", 2, "Saya", "adet"), sat("e4", "u8", "Toka", "Nikel", 3, "Saya", "adet"), sat("e5", "u9", "İplik", "Siyah", 0.5, "Saya", "metre")];
  bot.receteEkProsesler = ["Saya Hazırlık"];
  st.push({ ...bot, id: "u7", ad: "Çizme", variants: ["40", "41"].map((beden) => ({ renk: "Lacivert", beden, miktar: 0 })), hareketler: [], recete: [], receteEkProsesler: [] });
  // Klonlar kaynağın hareket geçmişini almaz: uygulama stoğu hareketlerden yeniden kurar, Bot'un Siyah hareketi Çizme'ye
  // "Siyah 41" varyantı ekliyordu (ilk koşu; Siyah "aynen" kopyalandı, ölçüm geçersizdi).
  t["stok:items"] = JSON.stringify(st);

  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false });
  sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.waitForTimeout(2500);
  await sayfa.evaluate(() => { const b = document.querySelector('[data-nav="Ürün Stok"]'); if (b) b.click(); });
  await sayfa.waitForTimeout(800);
  await sayfa.evaluate(() => {
    const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && (e.textContent || "").trim() === "Çizme" && e.getBoundingClientRect().width > 0);
    let p = el; for (let i = 0; i < 8 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
  });
  await sayfa.waitForTimeout(1100);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Reçete/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
  await sayfa.waitForTimeout(700);
  await sayfa.locator("[data-recete-araclar-ac]").click();
  await sayfa.waitForTimeout(300);
  await sayfa.evaluate(() => { const s = document.querySelector("[data-recete-kopya-kaynak]"); s.value = "u2"; s.dispatchEvent(new Event("change", { bubbles: true })); });
  await sayfa.waitForTimeout(300);
  await sayfa.locator("[data-recete-kopya-uygula]").click();
  await sayfa.waitForTimeout(900);
  const toast = await sayfa.evaluate(() => { const m = document.body.innerText.match(/"Bot" reçetesinden[^\n]*/); return m ? m[0] : null; });
  const kayit = (await depoOku(sayfa, "stok:items")).find((p) => p.id === "u7");
  const serit = await sayfa.evaluate(() => {
    const s = document.querySelector("[data-recete-eslesme-bekleyen]");
    return s ? { sayi: s.getAttribute("data-recete-eslesme-bekleyen"), maddeler: [...s.querySelectorAll("[data-recete-eslesme-bekleyen-madde]")].map((m) => m.textContent.trim()) } : null;
  });
  const onayEngeli = await sayfa.evaluate(() => (document.body.innerText.match(/[^\n]*hiçbir renkte eşleşmedi[^\n]*/g) || []).length);
  // Deri'yi listeden çıkar (bu üründe kullanılmayacak)
  // Şerit yoksa tıklanmaz: sonuç dosyasında "serit: null" olarak görünür (zaman aşımıyla düşmek ölçümü gizlerdi).
  if (await sayfa.locator('[data-recete-eslesme-bekleyen-madde="Deri"] [data-sil-onay]').count()) {
    await sayfa.locator('[data-recete-eslesme-bekleyen-madde="Deri"] [data-sil-onay]').click();
    await sayfa.waitForTimeout(300);
    await sayfa.locator("[data-sil-onayla]").first().click();
    await sayfa.waitForTimeout(900);
  }
  const sonra = (await depoOku(sayfa, "stok:items")).find((p) => p.id === "u7");
  const seritSonra = await sayfa.evaluate(() => [...document.querySelectorAll("[data-recete-eslesme-bekleyen-madde]")].map((m) => m.getAttribute("data-recete-eslesme-bekleyen-madde")));
  await tarayici.close();
  return {
    hatalar, toast,
    kopyalanan: (kayit.recete || []).map((r) => `${r.hammaddeAd}|${r.mamulRenk}|${r.renk}|${r.miktar}`).sort(),
    kartSayisi: new Set((kayit.recete || []).map((r) => r.eklemeId)).size,
    hammaddesizProses: kayit.receteEkProsesler,
    bekleyenKayit: (kayit.receteEslesmeBekleyen || []).map((b) => `${b.hammaddeAd}|${b.proses}|${b.miktar}|${b.kaynak}`),
    serit, onayEngeliSatiri: onayEngeli > 0,
    cikarSonrasi: { kayit: (sonra.receteEslesmeBekleyen || []).map((b) => b.hammaddeAd), serit: seritSonra },
  };
}

if (require.main === module) {
  calistir().then((s) => console.log(normalles(s)));
}

module.exports = { calistir };
