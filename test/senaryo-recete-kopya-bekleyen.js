// SENARYO — BAŞKA STOKTAN REÇETE ÇEK: alt alta aynı hammadde + hiçbir renkte eşleşmeyen malzeme (v1.744.304; kart v1.744.305)
// Kullanıcı (8 Aralık): "Reçete kopyalandığında aynı ham maddeden alt alta 2 veya 3 tane varsa sadece bir tanesini alıyor …
// yaptığımız iş tam olsun." Kaynak "Bot" (Siyah): Deri, üç ayrı Toka (1 / 2 / 3), İplik, hammaddesiz proses "Saya Hazırlık".
// Hedef "Çizme" yalnız Lacivert: Toka tek renkli (Nikel) → üçü de gelir; Deri (Siyah / Taba) ve İplik (Siyah / Beyaz) Lacivert'te
// çözülemez → satır açılmaz (önceden sessizce kayboluyordu). v1.744.305 (kullanıcı: "kopyalamada da aynı mantığı kurgulasın"): kart,
// ürüne yeni renk eklendiğindeki gibi KENDİ PROSESİNDE turuncu "eşleştir…" hücreleriyle görünür; renk seçilince satır açılır.
// Ölçülen: kopyalanan Toka miktarları, kayıttaki bekleyen kartlar (örnek + kimlik), ekrandaki kartların prosesi ve hücreleri, eski
// şeridin yokluğu, onay engeli; İplik'e Lacivert → Beyaz seçimi sonrası satır / kart / onay; Deri kartı silindikten sonra kayıt ve ekran.
// v1.744.317 (kullanıcı, 9 Aralık: "sıralamada eşleşmeyeni en alt satıra atıyor, sıralamayı bozmaması gerekir"): kaynakta İplik Toka 1 ile
// Toka 2 ARASINDA; ekrandaki Saya kart sırası (gerçek + bekleyen) ve renk seçildikten sonra hem ekran hem kayıttaki satır sırası ölçülür.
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
    sat("e5", "u9", "İplik", "Siyah", 0.5, "Saya", "metre"), sat("e3", "u8", "Toka", "Nikel", 2, "Saya", "adet"), sat("e4", "u8", "Toka", "Nikel", 3, "Saya", "adet")];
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
  // Bekleyen kartlar ekranda: hangi proses grubunun içinde, hangi hücreler (pozisyon|renk) turuncu "eşleştir…".
  const kartlar = () => sayfa.evaluate(() => [...document.querySelectorAll("[data-recete-bekleyen-kart]")].map((k) => {
    let g = k; while (g && !g.querySelector("[data-recete-proses-no]")) g = g.parentElement;
    const no = g && g.querySelector("[data-recete-proses-no]");
    return { ad: k.getAttribute("data-recete-bekleyen-kart"), proses: no ? no.getAttribute("data-recete-proses-no") : null,
      hucreler: [...k.querySelectorAll("[data-recete-bekleyen-hucre]")].map((h) => `${h.getAttribute("data-recete-bekleyen-hucre")}=${h.getAttribute("data-recete-renk-kutu")}`) };
  }));
  // Saya grubundaki kartlar ekrandaki sırasıyla: gerçek kart "Ad", bekleyen kart "*Ad".
  // Gerçek kart: başlıktaki "stok kartını aç" düğmesi (1.744.306'da da var — önce/sonra aynı ölçüm). Grup: Saya numarasından, üstü başka
  // prosesin numarasını da içerene kadar yukarı.
  const sayaSirasi = () => sayfa.evaluate(() => {
    let g = document.querySelector('[data-recete-proses-no="Saya"]');
    while (g && g.parentElement && g.parentElement.querySelectorAll("[data-recete-proses-no]").length === 1) g = g.parentElement;
    if (!g) return null;
    return [...g.querySelectorAll('[data-recete-bekleyen-kart], button[title="Bu hammaddenin stok kartını aç"]')]
      .filter((k) => k.hasAttribute("data-recete-bekleyen-kart") || !k.closest("[data-recete-bekleyen-kart]"))
      .map((k) => (k.hasAttribute("data-recete-bekleyen-kart") ? `*${k.getAttribute("data-recete-bekleyen-kart")}` : k.textContent.trim()));
  });
  const onayEngeli = () => sayfa.evaluate(() => (document.body.innerText.match(/[^\n]*kopyadan geldi, hammadde rengi seçilmedi[^\n]*/g) || []).map((x) => x.trim().slice(0, 40)));
  const ilk = { sayaSirasi: await sayaSirasi(), kartlar: await kartlar(), eskiSerit: await sayfa.locator("[data-recete-eslesme-bekleyen]").count(), onayEngeli: await onayEngeli() };
  // İplik kartında Lacivert için turuncu kutudan "Beyaz" seçilir (yeni renkteki gibi): satır kartın kimliğiyle açılır, kart gerçek karta döner.
  // Kutu yoksa tıklanmaz: sonuçta görünür (zaman aşımıyla düşmek ölçümü gizlerdi).
  if (await sayfa.locator('[data-recete-bekleyen-kart="İplik"] [data-recete-bekleyen-hucre="-|Lacivert"]').count()) {
    await sayfa.locator('[data-recete-bekleyen-kart="İplik"] [data-recete-bekleyen-hucre="-|Lacivert"]').click();
    await sayfa.waitForTimeout(300);
    await sayfa.locator('[data-recete-renk-secenek="Beyaz"]').first().click();
    await sayfa.waitForTimeout(900);
  }
  const secim = (await depoOku(sayfa, "stok:items")).find((p) => p.id === "u7");
  const ipKart = (kayit.receteEslesmeBekleyen || []).find((b) => b.hammaddeAd === "İplik") || {};
  const secimSonrasi = {
    iplikSatirlari: (secim.recete || []).filter((r) => r.hammaddeAd === "İplik").map((r) => `${r.mamulRenk}|${r.mamulBeden}|${r.renk}|${r.miktar}|${r.proses}|kartKimligi=${r.eklemeId === ipKart.kartId}`),
    kartlar: await kartlar(), onayEngeli: await onayEngeli(), sayaSirasi: await sayaSirasi(),
    kayitSayaSirasi: (secim.recete || []).filter((r) => r.proses === "Saya").map((r) => `${r.hammaddeAd}${r.hammaddeAd === "Toka" ? " " + r.miktar : ""}`),
    bekleyenKayit: (secim.receteEslesmeBekleyen || []).filter((b) => !(secim.recete || []).some((r) => r.eklemeId === b.kartId)).map((b) => b.hammaddeAd),
  };
  // Deri kartı silinir (bu üründe kullanılmayacak).
  if (await sayfa.locator('[data-recete-bekleyen-kart="Deri"] [data-sil-onay]').count()) {
    await sayfa.locator('[data-recete-bekleyen-kart="Deri"] [data-sil-onay]').click();
    await sayfa.waitForTimeout(300);
    await sayfa.locator("[data-sil-onayla]").first().click();
    await sayfa.waitForTimeout(900);
  }
  const sonra = (await depoOku(sayfa, "stok:items")).find((p) => p.id === "u7");
  const silSonrasi = { kayit: (sonra.receteEslesmeBekleyen || []).map((b) => b.hammaddeAd), kartlar: await kartlar(), onayEngeli: await onayEngeli(),
    deriSatiri: (sonra.recete || []).filter((r) => r.hammaddeAd === "Deri").length };
  await tarayici.close();
  return {
    hatalar, toast,
    kopyalanan: (kayit.recete || []).map((r) => `${r.hammaddeAd}|${r.mamulRenk}|${r.renk}|${r.miktar}`).sort(),
    kartSayisi: new Set((kayit.recete || []).map((r) => r.eklemeId)).size,
    hammaddesizProses: kayit.receteEkProsesler,
    bekleyenKayit: (kayit.receteEslesmeBekleyen || []).map((b) => `${b.hammaddeAd}|${b.proses}|${b.miktar}|${b.kaynak}|ornek=${(b.ornek || []).length}|kartId=${b.kartId ? "var" : "yok"}`),
    yerTutucuSatir: (kayit.recete || []).filter((r) => !r.renk).length,
    ilk, secimSonrasi, silSonrasi,
  };
}

if (require.main === module) {
  calistir().then((s) => console.log(normalles(s)));
}

module.exports = { calistir };
