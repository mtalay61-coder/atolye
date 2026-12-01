// BİRİM TESTİ — GÜN SONU GRUPLAMASI ÜRÜN KİMLİĞİYLE (v1.744.89). Kullanıcı: "Gün sonunun HTML / e-posta ve Excel gruplamalarında ürün adını
// kimlik yerine kullanmayı kaldır. Görünen ad güncel ad olsun, gruplama ürün kimliğiyle yapılsın. Üretim ve diğer stok hareketi bölümlerini de
// kontrol et. Aynı adlı iki farklı kartın ayrı kaldığını ve kart yeniden adlandırılınca toplamların değişmediğini sınamayla doğrula."
//
// Veri GERÇEK fiş yazımıyla (`fisYaz`): alış AF-261201001 — aynı adlı iki AYRI kart "İKİZ KART" (t1 3 × 100, t2 5 × 200) ve DENEME HAMMADDE
// 10 × 5; satış SF-261201001 — DENEME ÜRÜN 2 × 50. Üretim: DENEME ÜRÜN'e "Üretim" kaynaklı 4 çiftlik stok girişi ve aynı gün verilen proses
// ataması (üretim kaydında model = ad KOPYASI "DENEME ÜRÜN").
// Üç çıktı da ölçülür: bölümler (`gunSonuBolumleri` — HTML / e-posta ve ekran aynı kaynaktan), `gunSonuHTML` metni, Excel (`gunSonuExcel`;
// XLSX sahte nesneyle yakalanır). Düzeltme öncesi kodda da koşar (hatayı göstermek için).
const E = require("./erp.cjs");
const { fisYaz, gunSonuVerisi, gunSonuBolumleri, gunSonuHTML, gunSonuExcel } = E;
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗ KALDI"} ${ad}`);
  if (!ok) { hata = 1; console.log("      beklenen:", JSON.stringify(b), "\n      çıkan:   ", JSON.stringify(a)); } };
const kopya = (x) => JSON.parse(JSON.stringify(x));
const GUN = "2026-12-01";

const st0 = [
  { id: "h1", ad: "DENEME HAMMADDE", kategori: "Hammadde", birim: "metre", alisFiyati: 1, variants: [{ renk: "Siyah", beden: "Standart", miktar: 0 }], hareketler: [], recete: [] },
  { id: "m1", ad: "DENEME ÜRÜN", kategori: "Mamul", birim: "çift", variants: [{ renk: "Siyah", beden: "38", miktar: 0 }], hareketler: [], recete: [] },
  { id: "t1", ad: "İKİZ KART", kategori: "Hammadde", birim: "adet", alisFiyati: 1, variants: [{ renk: "Siyah", beden: "Standart", miktar: 0 }], hareketler: [], recete: [] },
  { id: "t2", ad: "İKİZ KART", kategori: "Hammadde", birim: "adet", alisFiyati: 1, variants: [{ renk: "Siyah", beden: "Standart", miktar: 0 }], hareketler: [], recete: [] },
];
const car0 = [{ id: "c1", unvan: "Tedarikçi", tip: "Tedarikçi", hareketler: [] }, { id: "c2", unvan: "Müşteri", tip: "Müşteri", hareketler: [] }];
const fis = (fisNo, tip, cariId, kalemler) => ({ fisNo, tip, cariId, kaynak: tip === "Alış" ? "Satınalma" : "Satış", stokTarihi: `${GUN}T09:00:00.000Z`,
  cariTarihi: GUN, zaman: `${GUN}T09:00:00.000Z`, kayitParaBirimi: "TRY", kurlar: {}, kurZorunlu: true, tutarYuvarla: true, birimFiyatBolerek: false,
  yon: tip === "Satış" ? "Borç" : "Alacak", defter: "Genel", odemeSekli: "Nakit", vade: "", siparis: null, kalemler });
const k = (u, renk, beden, miktar, birimFiyat) => ({ urunId: u.id, urunAd: u.ad, renk, beden, birim: u.birim, miktar, birimFiyat, paraBirimi: "TRY" });
const [H, M, T1, T2] = st0;
let r = fisYaz(kopya(st0), kopya(car0), fis("AF-261201001", "Alış", "c1", [k(T1, "Siyah", "Standart", 3, 100), k(T2, "Siyah", "Standart", 5, 200), k(H, "Siyah", "Standart", 10, 5)]));
r = fisYaz(r.stok, r.cariler, fis("SF-261201001", "Satış", "c2", [k(M, "Siyah", "38", 2, 50)]));
// Üretim girişi (stok hareketi, kaynak Üretim) ve aynı gün verilen proses ataması.
const STOK = r.stok.map((p) => (p.id === "m1" ? { ...p, hareketler: [{ id: "u-hrk-1", tarih: `${GUN}T10:00:00.000Z`, renk: "Siyah", beden: "38", miktar: 4, kaynak: "Üretim", fisNo: "1023-Giriş", siparisNo: "1023" }, ...p.hareketler] } : p));
const URETIM = [{ id: "ur1", urunId: "m1", model: "DENEME ÜRÜN", renk: "Siyah", takipKodu: "1023", prosesIlerleme: [{ proses: "Kesim", atamalar: [{ personelId: "c2", miktar: 4, verilmeTarihi: GUN }] }] }];
const CARI = r.cariler;

// Excel: derleyici (derle.js) sahte bir XLSX koyar; writeFile sayfaları globalThis.__sonExcel'e bırakır (aoa → satır dizisi, json → nesne listesi).
const excelOku = (v) => {
  globalThis.__sonExcel = null;
  const ok = gunSonuExcel(v);
  return ok && globalThis.__sonExcel ? globalThis.__sonExcel.sayfalar : null;
};
const olc = (stok, cariler) => {
  const v = gunSonuVerisi({ gun: GUN, cariler, stok, muhasebe: {}, uretim: URETIM });
  const bol = {}; gunSonuBolumleri(v).forEach((b) => { bol[b.baslik] = b; });
  const sutun = (b, ad) => b.kolonlar.findIndex((x) => x[0] === ad);
  const satirlar = (baslik, alanlar) => { const b = bol[baslik]; if (!b) return "bölüm yok"; const t = sutun(b, "Toplam");
    return b.satirlar.map((s) => [...alanlar.map((a) => s[sutun(b, a)]), s[t]]).sort((x, y) => JSON.stringify(x).localeCompare(JSON.stringify(y))); };
  const x = excelOku(v);
  const xs = (ad, alanlar) => { if (!x) return "excel yok"; const l = x[ad]; const bas = l[0]; return l.slice(1).map((s) => [...alanlar.map((a) => s[bas.indexOf(a)]), s[bas.indexOf("Toplam")]]).sort((p, q) => JSON.stringify(p).localeCompare(JSON.stringify(q))); };
  const html = gunSonuHTML(v, { unvan: "Test" }, "01.12.2026 10:00");
  return {
    fis: satirlar("Alış / Satış fişleri", ["Fiş No", "Ürün", "Tutar"]),
    uretimStok: satirlar("Üretim — stok hareketleri", ["Ürün", "Fiş"]),
    digerStok: satirlar("Diğer stok hareketleri", ["Ürün", "Fiş"]),
    stokGunSonu: bol["Stok (gün sonu)"].satirlar.map((s) => [s[1], s[2]]).sort((p, q) => JSON.stringify(p).localeCompare(JSON.stringify(q))),
    proses: v.uretimAsamalari.map((a) => a.model),
    excelFis: xs("Fişler", ["Fiş No", "Ürün", "Tutar TRY"]),
    excelUretim: xs("Üretim stok hareketleri", ["Ürün", "Fiş"]),
    excelStok: xs("Stok hareketleri", ["Ürün", "Fiş No"]),
    htmlIkizSatir: (html.match(/İKİZ KART/g) || []).length,
  };
};
// Sıradan bağımsız: satırlar ad dahil sıralandığı için yeniden adlandırma SIRAYI değiştirir; karşılaştırma adı atılmış satırların kümesidir
// (her satırın fiş / tutar / miktarı ve satır sayısı aynı kalmalı).
const sirala = (l) => (Array.isArray(l) ? l.map((x) => JSON.stringify(x)).sort() : l);
const toplamlar0 = (o) => ({
  fis: Array.isArray(o.fis) ? o.fis.map((s) => [s[0], s[2], s[3]]) : o.fis, uretimStok: Array.isArray(o.uretimStok) ? o.uretimStok.map((s) => [s[1], s[2]]) : o.uretimStok,
  digerStok: Array.isArray(o.digerStok) ? o.digerStok.map((s) => [s[1], s[2]]) : o.digerStok, stokGunSonu: o.stokGunSonu.map((s) => s[1]),
  excelFis: Array.isArray(o.excelFis) ? o.excelFis.map((s) => [s[0], s[2], s[3]]) : o.excelFis, excelUretim: Array.isArray(o.excelUretim) ? o.excelUretim.map((s) => [s[1], s[2]]) : o.excelUretim, excelStok: Array.isArray(o.excelStok) ? o.excelStok.map((s) => [s[1], s[2]]) : o.excelStok,
});
const toplamlar = (o) => { const t = toplamlar0(o); Object.keys(t).forEach((k) => { t[k] = sirala(t[k]); }); return t; };
const ikiz = (l, i) => (Array.isArray(l) ? l.filter((s) => s[i] === "İKİZ KART").length : l);

console.log("gün sonu gruplaması · ürün kimliği");
const once = olc(STOK, CARI);
console.log("■ 1 · Aynı adlı iki AYRI kart (İKİZ KART t1 3 × 100, t2 5 × 200) ayrı satırda kalır");
bekle("1a · HTML / e-posta + ekran · fiş bölümü: İKİZ KART İKİ satır (tutar 300 ₺ ve 1.000 ₺; tek satırda toplanmaz)", [ikiz(once.fis, 1), Array.isArray(once.fis) ? once.fis.filter((s) => s[1] === "İKİZ KART").map((s) => [s[2], s[3]]) : once.fis],
  [2, [["1.000,00 ₺", "5 adet"], ["300,00 ₺", "3 adet"]]]);
bekle("1b · Diğer stok hareketleri: İKİZ KART İKİ satır (3 ve 5)", Array.isArray(once.digerStok) ? once.digerStok.filter((s) => s[0] === "İKİZ KART").map((s) => s[2]) : once.digerStok, ["3 adet", "5 adet"]);
bekle("1c · Excel Fişler: İKİZ KART İKİ satır (300 / 1000)", Array.isArray(once.excelFis) ? once.excelFis.filter((s) => s[1] === "İKİZ KART").map((s) => [s[2], s[3]]) : once.excelFis, [[1000, 5], [300, 3]]);
bekle("1d · Excel Stok hareketleri: İKİZ KART İKİ satır", Array.isArray(once.excelStok) ? once.excelStok.filter((s) => s[0] === "İKİZ KART").map((s) => s[2]) : once.excelStok, [3, 5]);
bekle("1e · HTML metninde İKİZ KART satırları: fiş 2 + stok hareketi 2 + gün sonu stok 2 = 6", once.htmlIkizSatir, 6);

// YENİDEN ADLANDIRMA: yalnız kart adları (uygulamada urunGuncelle). t1'e t2'den FARKLI ad, m1 ve h1'e yeni ad.
const ad = { h1: "Deneme Kumaş", m1: "Deneme Ürün", t1: "İkiz Kart A" };
const STOK2 = STOK.map((p) => (ad[p.id] ? { ...p, ad: ad[p.id] } : p));
const sonra = olc(STOK2, CARI);
console.log("■ 2 · Kart yeniden adlandırılınca: toplamlar ve satır sayıları aynı, görünen ad güncel");
bekle("2a · bütün bölümlerin toplamları / tutarları ve satır sayıları değişmedi (HTML + Excel)", toplamlar(sonra), toplamlar(once));
const adlar = (o) => [...new Set([...(Array.isArray(o.fis) ? o.fis.map((s) => s[1]) : []), ...(Array.isArray(o.uretimStok) ? o.uretimStok.map((s) => s[0]) : []), ...(Array.isArray(o.digerStok) ? o.digerStok.map((s) => s[0]) : []), ...o.stokGunSonu.map((s) => s[0]), ...o.proses, ...(Array.isArray(o.excelFis) ? o.excelFis.map((s) => s[1]) : []), ...(Array.isArray(o.excelStok) ? o.excelStok.map((s) => s[0]) : [])])].sort();
bekle("2b · görünen adlar GÜNCEL (eski ad hiçbir bölümde yok)", adlar(sonra), ["Deneme Kumaş", "Deneme Ürün", "İKİZ KART", "İkiz Kart A"].sort());
bekle("2c · Üretim — stok hareketleri: güncel ad, toplam 4 (HTML ve Excel)", [sonra.uretimStok, sonra.excelUretim], [[["Deneme Ürün", "1023-Giriş", "4 çift"]], [["Deneme Ürün", "1023-Giriş", 4]]]);
bekle("2d · Üretim — proses atamaları: model adı kimlikten GÜNCEL (üretim kaydındaki kopya 'DENEME ÜRÜN' değil)", sonra.proses, ["Deneme Ürün"]);

// Eski kayıt: cari satırlarında urunId yok (ortak hareket kimliğiyle çözülür) — sonuç aynı olmalı.
const CARI_ESKI = CARI.map((c) => ({ ...c, hareketler: c.hareketler.map(({ urunId, ...h }) => h) }));
console.log("■ 3 · 1.744.83 öncesi kayıt (cari satırında urunId yok)");
bekle("3 · eski kayıtta da (ad değişikliği sonrası) bölümler aynı", olc(STOK2, CARI_ESKI), sonra);

console.log(hata ? "BAŞARISIZ" : "TAMAM");
process.exit(hata);
