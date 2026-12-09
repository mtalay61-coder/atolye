// SENARYO — KOPYADA AÇILAMAYAN POZİSYON KENDİ KARTINDA (v1.744.329)
// Kullanıcı (9 Aralık): "renk seçilince satırlar kaynakta ait oldukları tek kartta birleşsin; farklı kullanım veya pozisyondaki
// bağımsız kartlar yanlışlıkla birleşmesin. Önce/sonra ekran testiyle kart sayısını, renk/pozisyon eşleşmesini ve reçete miktarlarının
// değişmediğini doğrula."
// Kaynak "27162 D" tek rengi "1050 - SİYAH SÜET/SİYAH BASKI/SİYAH NAPA" (kombinasyon: "N. Renk" N. parçaya bakar). Kesim reçetesi:
//   · Deri — TEK kart (ekleme d1): "" 16 + "2. Renk" 7. Hedefte "" SÜET'e eşleşir, "2. Renk" BASKI'ya eşleşemez (Deri'de baskı yok).
//   · Astar — TEK kart (ekleme a1): "" 21 + "2. Renk" 5; Astar'ın rengi (Bej / Taba) hiçbir parçaya eşleşmez.
//   · Taban — İKİ ayrı kullanım (ekleme t1 3, t2 2), ikisi de pozisyonsuz, hiç eşleşmez.
// Hedef "27160 D": 1075 BEYAZ / 1076 KAHVE / 1077 K.BEJ (SÜET/BASKI/NAPA), beden 40.
// Ölçülen (önce = 1.744.317 / 330 kodu, sonra = 1.744.329): kopyadan sonra ve her renk seçiminden sonra Kesim grubundaki kartlar ekran
// sırasıyla (gerçek kart: hammadde + pozisyonları; bekleyen: "*" + açık pozisyonları), gerçek kart sayısı hammadde başına, kayıttaki
// satırlar (hammadde|pozisyon|mamul rengi|hammadde rengi|miktar|kart) ve toplam miktar.
const { uygulamaAc, depoOku, aramaliListeSec } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");
const { normalles } = require("./senaryo-fis.js");

const KR = "1050 - SİYAH SÜET/SİYAH BASKI/SİYAH NAPA";
const HR = ["1075 - BEYAZ SÜET/BEYAZ BASKI/BEYAZ NAPA", "1076 - KAHVE SÜET/KAHVE BASKI/KAHVE NAPA", "1077 - K.BEJ SÜET/BEJ BASKI/K.BEJ NAPA"];

async function calistir() {
  const hatalar = [];
  const t = { ...TOHUM };
  const st = JSON.parse(TOHUM["stok:items"]);
  const sablon = st.find((p) => p.id === "u1");
  const ham = (id, ad, renkler) => ({ ...sablon, id, ad, variants: renkler.map((renk) => ({ renk, beden: "", miktar: 10 })), hareketler: [], recete: [] });
  st.push(ham("d9", "Deri Süet", ["Beyaz Süet", "Kahve Süet", "Siyah Süet"]), ham("a9", "Astar Dana", ["Bej", "Taba"]), ham("t9", "Taban", ["Krem", "Füme"]));
  const bot = st.find((p) => p.id === "u2");
  const sat = (eid, hid, had, renk, miktar, aciklama) => ({ id: `r-${eid}-${aciklama || "1"}`, eklemeId: eid, proses: "Kesim", hammaddeUrunId: hid, hammaddeAd: had,
    renk, beden: "", mamulRenk: KR, mamulBeden: "Tüm Bedenler", miktar, birim: "desi", aciklama });
  st.push({ ...bot, id: "k9", ad: "27162 D", variants: [{ renk: KR, beden: "40", miktar: 0 }], hareketler: [], receteEkProsesler: [],
    recete: [sat("d1", "d9", "Deri Süet", "Siyah Süet", 16, ""), sat("d1", "d9", "Deri Süet", "Siyah Süet", 7, "2. Renk"),
      sat("a1", "a9", "Astar Dana", "Taba", 21, ""), sat("a1", "a9", "Astar Dana", "Taba", 5, "2. Renk"),
      sat("t1", "t9", "Taban", "Füme", 3, ""), sat("t2", "t9", "Taban", "Füme", 2, "")] });
  st.push({ ...bot, id: "h9", ad: "27160 D", variants: HR.map((renk) => ({ renk, beden: "40", miktar: 0 })), hareketler: [], recete: [], receteEkProsesler: [] });
  t["stok:items"] = JSON.stringify(st);

  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false });
  sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.waitForTimeout(2500);
  await sayfa.evaluate(() => { const b = document.querySelector('[data-nav="Ürün Stok"]'); if (b) b.click(); });
  await sayfa.waitForTimeout(800);
  await sayfa.evaluate(() => {
    const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && (e.textContent || "").trim() === "27160 D" && e.getBoundingClientRect().width > 0);
    let p = el; for (let i = 0; i < 8 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
  });
  await sayfa.waitForTimeout(1100);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Reçete/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
  await sayfa.waitForTimeout(700);
  await sayfa.locator("[data-recete-araclar-ac]").click();
  await sayfa.waitForTimeout(300);
  await aramaliListeSec(sayfa, "[data-recete-kopya-kaynak]", "k9", "27162"); // v1.744.356: aramalı liste (eskiden <select>'e değer yazılıyordu) — "27162" yazınca "27162 D" süzülür
  await sayfa.waitForTimeout(300);
  await sayfa.locator("[data-recete-kopya-uygula]").click();
  await sayfa.waitForTimeout(900);

  // Kesim grubundaki kartlar ekrandaki sırasıyla. Gerçek kart: başlıktaki "stok kartını aç" düğmesinin metni (hammadde adı); kartın
  // pozisyonları karttaki satır başlıklarından ("2. Renk" vb.) — kart kutusu düğmeden yukarı, başka kartın düğmesini ya da bekleyen kartı
// içermeyen en geniş ata.
  // Bekleyen kart: "*Ad[pozisyonlar]" (turuncu tablonun satırları).
  const ekran = () => sayfa.evaluate(() => {
    let g = document.querySelector('[data-recete-proses-no="Kesim"]');
    while (g && g.parentElement && g.parentElement.querySelectorAll("[data-recete-proses-no]").length === 1) g = g.parentElement;
    if (!g) return null;
    const dugmeSec = 'button[title="Bu hammaddenin stok kartını aç"]';
    return [...g.querySelectorAll(`[data-recete-bekleyen-kart], ${dugmeSec}`)]
      .filter((k) => k.hasAttribute("data-recete-bekleyen-kart") || !k.closest("[data-recete-bekleyen-kart]"))
      .map((k) => {
        if (k.hasAttribute("data-recete-bekleyen-kart")) {
          return `*${k.getAttribute("data-recete-bekleyen-kart")}[${[...k.querySelectorAll("[data-recete-bekleyen-poz]")].map((p) => p.getAttribute("data-recete-bekleyen-poz")).join(",")}]`;
        }
        let kutu = k;
        while (kutu.parentElement && kutu.parentElement !== g && kutu.parentElement.querySelectorAll(dugmeSec).length === 1
          && !kutu.parentElement.querySelector("[data-recete-bekleyen-kart]")) kutu = kutu.parentElement;
        const pozlar = Array.from(new Set((kutu.innerText.match(/\b\d+\. Renk\b/g) || []))).sort();
        return `${k.textContent.trim()}${pozlar.length ? "[" + pozlar.join(",") + "]" : ""}`;
      });
  });
  // Kayıt: ekleme kimliği hammaddenin İLK görülen kartına göre K1, K2 … diye adlandırılır (rastgele kimlik çıktıya girmesin).
  const kayit = async () => {
    const u = (await depoOku(sayfa, "stok:items")).find((p) => p.id === "h9");
    const adlar = new Map();
    const kart = (r) => { const k = `${r.hammaddeAd}|${r.eklemeId}`; if (!adlar.has(k)) adlar.set(k, `K${[...adlar.keys()].filter((x) => x.startsWith(r.hammaddeAd + "|")).length + 1}`); return adlar.get(k); };
    const satirlar = (u.recete || []).map((r) => `${r.hammaddeAd}|${r.aciklama || "-"}|${(r.mamulRenk || "").slice(0, 4)}|${r.renk}|${r.miktar}|${kart(r)}`);
    const kartSayisi = {};
    E_grupla(u.recete || []).forEach((k) => { kartSayisi[k] = (kartSayisi[k] || 0) + 1; });
    return { satirlar, kartSayisi, toplam: Math.round((u.recete || []).reduce((s, r) => s + (Number(r.miktar) || 0), 0) * 1000) / 1000,
      bekleyen: (u.receteEslesmeBekleyen || []).length };
  };
  // 145 `receteGrupla` ile aynı kart anahtarı (eklemeId + hammadde + proses) — kart sayısı hammadde adıyla.
  const E_grupla = (recete) => Array.from(new Set(recete.map((r) => `${r.hammaddeAd}§${r.eklemeId ? r.eklemeId + "|" + r.hammaddeUrunId + "|" + r.proses : r.hammaddeUrunId + "__" + r.proses}`)))
    .map((x) => x.split("§")[0]);
  const sec = async (ad, hucre, renk) => {
    const yer = sayfa.locator(`[data-recete-bekleyen-kart="${ad}"] [data-recete-bekleyen-hucre="${hucre}"]`);
    if (!(await yer.count())) return `${ad} ${hucre}: hücre yok`;
    await yer.first().click();
    await sayfa.waitForTimeout(300);
    await sayfa.locator(`[data-recete-renk-secenek="${renk}"]`).first().click();
    await sayfa.waitForTimeout(900);
    return `${ad} ${hucre} → ${renk}`;
  };
  const adim = async (ad) => ({ adim: ad, ekran: await ekran(), kayit: await kayit() });
  const sonuc = [await adim("kopyadan sonra")];
  sonuc.push({ secim: await sec("Deri Süet", `2. Renk|${HR[0]}`, "Beyaz Süet"), ...(await adim("Deri 2. Renk · 1075 → Beyaz Süet")) });
  sonuc.push({ secim: await sec("Astar Dana", `-|${HR[0]}`, "Bej"), ...(await adim("Astar 1. pozisyon · 1075 → Bej")) });
  sonuc.push({ secim: await sec("Astar Dana", `2. Renk|${HR[0]}`, "Taba"), ...(await adim("Astar 2. Renk · 1075 → Taba")) });
  sonuc.push({ secim: await sec("Taban", `-|${HR[1]}`, "Krem"), ...(await adim("bir Taban · 1076 → Krem")) });
  await tarayici.close();
  return { hatalar, sonuc };
}

if (require.main === module) {
  calistir().then((s) => console.log(normalles(s)));
}

module.exports = { calistir };
