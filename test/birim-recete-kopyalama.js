// BİRİM TESTİ — REÇETE KOPYALAMA YOLLARI (v1.744.303)
// Kullanıcı (8 Aralık): "Reçete kopyalandığında aynı ham maddeden alt alta 2 veya 3 tane varsa sadece bir tanesini alıyor."
// "Saya ham maddesinde bir şey ekledim ama o gelmedi." "Kopyaladığımız reçetede iki renk vardı, ana reçetemizde beş renk …
// kurallara uygun şekilde yapsın veya tam tersi de olabilir … yaptığımız iş tam olsun."
// Denetimde bulunan beş hata (055):
//   1. Yeni renge kopyada aynı hammaddenin 2. / 3. kullanımı (ayrı "Reçeteye Ekle") "zaten var" sanılıp düşüyordu.
//   2. Başka stoktan çekmede "hedefte zaten var" denetimi birebir değildi: hedefte 1 Toka varsa kaynaktaki 3 Toka'nın hepsi atlanıyordu.
//   3. Hammaddesiz prosesler (`receteEkProsesler`) ne stoktan çekmede ne şablonda taşınıyordu.
//   4. Hedefin hiçbir renginde eşleşmeyen hammadde karttan tamamen kayboluyor, onay hiçbir şey demiyordu (sessiz eksik tüketim).
//   5. Şablon oluşturulurken farklı kullanımlar (Deri Yüz / Astar, üç ayrı Toka) birleşip şablondan atılıyordu.
const E = require("./erp.cjs");
// Düzeltme öncesi kodda bu işlev yok: "önce" koşusu çökmeden her bölümü ölçsün diye boş liste döner (✗ olarak görünür).
const bekleyenleri = E.receteEslesmeBekleyenleri || (() => []);
let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};
const v = (renkler, bedenler) => renkler.flatMap((r) => bedenler.map((b) => ({ renk: r, beden: b })));
const H = {
  deri: { id: "h-deri", ad: "Deri", variants: v(["Siyah", "Kahve", "Lacivert"], ["Standart"]) },
  toka: { id: "h-toka", ad: "Toka", variants: v(["Nikel"], ["Standart"]) },
  iplik: { id: "h-iplik", ad: "İplik", variants: v(["Siyah", "Kahve", "Beyaz"], ["Standart"]) },
  etiket: { id: "h-etiket", ad: "Etiket", variants: v(["Beyaz", "Krem"], ["Standart"]) },
  taban: { id: "h-taban", ad: "Taban", variants: v(["Siyah", "Kahve"], ["36", "37", "38", "39"]) },
  jut: { id: "h-jut", ad: "Jut", variants: v(["Standart"], ["Standart"]) },
};
let n = 0;
const s = (eid, h, mr, renk, miktar, o = {}) => ({ id: "r" + (++n), eklemeId: eid, hammaddeUrunId: H[h].id, hammaddeAd: H[h].ad, mamulRenk: mr,
  mamulBeden: "Tüm Bedenler", renk, beden: "Standart", miktar, birim: "adet", proses: "Saya", aciklama: "", ...o });
const kaynakRecete = [];
["Siyah", "Kahve"].forEach((mr) => {
  kaynakRecete.push(s("e1", "deri", mr, mr, 2, { proses: "Kesim", aciklama: "Yüz" }));
  kaynakRecete.push(s("e1b", "deri", mr, mr, 1, { proses: "Kesim", aciklama: "Astar" }));
  kaynakRecete.push(s("e2", "toka", mr, "Nikel", 1));      // aynı hammadde alt alta üç kez (üç ayrı "Reçeteye Ekle")
  kaynakRecete.push(s("e3", "toka", mr, "Nikel", 2));
  kaynakRecete.push(s("e4", "toka", mr, "Nikel", 3));
  kaynakRecete.push(s("e5", "iplik", mr, mr, 0.5));
  kaynakRecete.push(s("e6", "etiket", mr, mr === "Siyah" ? "Beyaz" : "Krem", 1));
  kaynakRecete.push(s("e8", "jut", mr, "Standart", 0.2));
  ["36", "37", "38"].forEach((b) => kaynakRecete.push(s("e7", "taban", mr, mr, 1, { proses: "Montaj", mamulBeden: b, beden: b })));
});
const urun = (id, renkler, bedenler, recete, ek = {}) => ({ id, ad: id, variants: v(renkler, bedenler), recete, ...ek });
const K = urun("KAYNAK", ["Siyah", "Kahve"], ["36", "37", "38"], kaynakRecete, { receteEkProsesler: ["Saya Hazırlık"], prosesUcretleri: { Saya: 10 } });
const tum = [K, ...Object.values(H)];
const tokalar = (rows, mr) => rows.filter((r) => r.hammaddeAd === "Toka" && r.mamulRenk === mr).map((r) => r.miktar).sort();
const kimlikle = (rows) => rows.map((r, i) => ({ id: r.id || `y${i}`, ...r }));

console.log("1 · Yeni renk: aynı hammaddenin ayrı kullanımları");
{
  const y = E.yeniRenkReceteSatirlari(K, "Lacivert", tum);
  bekle("üç Toka kullanımı da yeni renge geçer (miktar 1, 2, 3)", tokalar(y.satirlar, "Lacivert"), [1, 2, 3]);
  bekle("üçü ayrı kart (kendi eklemeId'leri)", Array.from(new Set(y.satirlar.filter((r) => r.hammaddeAd === "Toka").map((r) => r.eklemeId))).sort(), ["e2", "e3", "e4"]);
  // v1.568.0 korunuyor: AYNI kullanım renk renk ayrı eklemelerle girilmişse yeni renge tek satır açılır (tüketim iki kat olmaz).
  const bolunmus = urun("B", ["Siyah", "Kahve"], ["40"], [s("a1", "toka", "Siyah", "Nikel", 1), s("a2", "toka", "Kahve", "Nikel", 1)]);
  bekle("renk renk ayrı girilmiş tek kullanım → yeni renkte tek Toka", tokalar(E.yeniRenkReceteSatirlari(bolunmus, "Lacivert", tum).satirlar, "Lacivert"), [1]);
  // Yeni renk elle (yalnız o renk için) zaten eklenmişse dokunulmaz.
  const elle = urun("C", ["Siyah", "Kahve", "Lacivert"], ["40"], [s("b1", "toka", "Siyah", "Nikel", 1), s("b1", "toka", "Kahve", "Nikel", 1), s("b2", "toka", "Lacivert", "Nikel", 1)]);
  bekle("yeni renkte elle girilmiş Toka varsa ikincisi açılmaz", E.yeniRenkReceteSatirlari(elle, "Lacivert", tum).satirlar.length, 0);
  // Eksik eşleşmeleri doldur şeridi de aynı kuralla.
  const eksikli = urun("D", ["Siyah", "Kahve", "Lacivert"], ["40"], kaynakRecete.filter((r) => r.hammaddeAd === "Toka"));
  bekle("otomatik eşleştir şeridi: üç Toka kartı da Lacivert'e", tokalar(E.eksikRenkEslesmeleri(eksikli, tum).satirlar, "Lacivert"), [1, 2, 3]);
}

console.log("2 · Başka stoktan çek: hedefte zaten olan satır birebir sayılır");
{
  const hedef = urun("H-C", ["Siyah"], ["36", "37", "38"], [s("x1", "toka", "Siyah", "Nikel", 1)]);
  const k = E.stoktanReceteKopyala(K, hedef, tum);
  bekle("hedefte 1 Toka (1) varken yalnız o atlanır, 2 ve 3 gelir", tokalar(k.eklenecekler, "Siyah"), [2, 3]);
  bekle("atlanan sayısı 1", k.atlanan, 1);
  const tam = urun("H-T", ["Siyah", "Kahve"], ["36", "37", "38"], []);
  const ilk = E.stoktanReceteKopyala(K, tam, tum);
  bekle("aynı renkler: kaynak satırların hepsi gelir", ilk.eklenecekler.length, kaynakRecete.length);
  const ikinci = E.stoktanReceteKopyala(K, { ...tam, recete: kimlikle(ilk.eklenecekler) }, tum);
  bekle("aynı kaynaktan ikinci kez çekmek çift satır açmaz", [ikinci.eklenecekler.length, ikinci.atlanan], [0, kaynakRecete.length]);
}

console.log("3 · Hammaddesiz prosesler");
{
  const k = E.stoktanReceteKopyala(K, urun("H-P", ["Siyah"], ["36"], [], { receteEkProsesler: ["Boya"] }), tum);
  bekle("stoktan çekme: hedeftekiler kalır, kaynaktakiler eklenir", k.ekAlanlar.receteEkProsesler, ["Boya", "Saya Hazırlık"]);
  const k2 = E.stoktanReceteKopyala(K, urun("H-P2", ["Siyah"], ["36"], [], { receteEkProsesler: ["Saya Hazırlık"] }), tum);
  bekle("zaten olan proses tekrar eklenmez (alan hiç yazılmaz)", "receteEkProsesler" in k2.ekAlanlar, false);
  const isc = E.urundenSablonIsciligi(K);
  bekle("şablon işçiliği hammaddesiz prosesleri taşır", isc.receteEkProsesler, ["Saya Hazırlık"]);
  const u = E.sablonuUruneUygula({ id: "sb", ad: "T", satirlar: [], iscilik: isc }, urun("H-P3", ["Siyah"], ["36"], [], { receteEkProsesler: ["Boya"] }), { tumUrunler: tum });
  bekle("şablon uygulama: hammaddesiz proses eklenir", u.ekAlanlar.receteEkProsesler, ["Boya", "Saya Hazırlık"]);
}

console.log("4 · Hiçbir renkte eşleşmeyen hammadde sessizce kaybolmaz");
{
  const hedef = urun("H-B", ["Lacivert"], ["36", "37", "38"], []);
  const k = E.stoktanReceteKopyala(K, hedef, tum);
  bekle("eşleşen satırlar gelir (Deri ×2, Toka ×3, Jut)", Array.from(new Set(k.eklenecekler.map((r) => `${r.hammaddeAd}|${r.aciklama}|${r.miktar}`))).sort(),
    ["Deri|Astar|1", "Deri|Yüz|2", "Jut||0.2", "Toka||1", "Toka||2", "Toka||3"]);
  const bek = (k.ekAlanlar.receteEslesmeBekleyen || []).map((b) => `${b.hammaddeAd}|${b.proses}`).sort();
  bekle("eşleşmeyenler reçetede bekleyen olarak kalır", bek, ["Etiket|Saya", "Taban|Montaj", "İplik|Saya"]);
  const son = { ...hedef, recete: kimlikle(k.eklenecekler), receteEslesmeBekleyen: k.ekAlanlar.receteEslesmeBekleyen };
  const eks = E.receteEksikleri(son, tum).filter((e) => /hiçbir renkte eşleşmedi/.test(e));
  bekle("onay durur: her bekleyen hammadde eksik listesinde", eks.length, 3);
  bekle("bekleyen listesi", bekleyenleri(son).map((b) => b.hammaddeAd).sort(), ["Etiket", "Taban", "İplik"]);
  // Kullanıcı İplik'i Reçeteye Ekle ile ekleyince o madde kendiliğinden düşer.
  const ekli = { ...son, recete: son.recete.concat([{ id: "elle1", ...s("m1", "iplik", "Lacivert", "Beyaz", 0.5) }]) };
  bekle("eklenen hammadde bekleyenden düşer", bekleyenleri(ekli).map((b) => b.hammaddeAd).sort(), ["Etiket", "Taban"]);
  bekle("yeniden çekmede aynı madde iki kez yazılmaz", (E.stoktanReceteKopyala(K, son, tum).ekAlanlar.receteEslesmeBekleyen || son.receteEslesmeBekleyen || []).length, 3);
  // Kaynak 2 renk → hedef 5 renk: eşleşmeyen yeni renkler turuncu kalır (kart var, onay "rengi tanımsız" der), Toka'lar eksiksiz.
  const h5 = urun("H-G", ["Siyah", "Kahve", "Lacivert", "Beyaz", "Kırmızı"], ["36", "37", "38"], []);
  const k5 = E.stoktanReceteKopyala(K, h5, tum);
  bekle("2 → 5 renk: her renkte üç Toka", ["Siyah", "Kahve", "Lacivert", "Beyaz", "Kırmızı"].map((r) => tokalar(k5.eklenecekler, r).length), [3, 3, 3, 3, 3]);
  const son5 = { ...h5, recete: kimlikle(k5.eklenecekler) };
  bekle("2 → 5 renk: Toka için onay engeli yok", E.receteEksikleri(son5, tum).filter((e) => /Toka/.test(e)), []);
  bekle("2 → 5 renk: bekleyen yok (kartlar var)", (k5.ekAlanlar.receteEslesmeBekleyen || []).length, 0);
  // Tersi: 5 → 2 renk, eksiksiz.
  const K5 = { ...K, variants: v(["Siyah", "Kahve", "Lacivert"], ["36", "37", "38"]), recete: kaynakRecete.concat(kimlikle(E.yeniRenkReceteSatirlari(K, "Lacivert", tum).satirlar)) };
  const k2 = E.stoktanReceteKopyala(K5, urun("H-H", ["Kahve", "Lacivert"], ["36", "37", "38"], []), tum.concat(K5));
  bekle("3 → 2 renk: kaynakta olan renkler aynen", [k2.eklenecekler.filter((r) => r.mamulRenk === "Kahve").length, tokalar(k2.eklenecekler, "Lacivert")], [kaynakRecete.length / 2, [1, 2, 3]]);
}

console.log("5 · Şablon: farklı kullanımlar ayrı kalır");
{
  const sb = E.recetedenSablonSatirlari(K.recete, K.variants);
  bekle("şablona girmeyen yok", sb.atlananlar, []);
  bekle("Deri Yüz ve Astar ayrı, üç Toka ayrı", sb.satirlar.map((x) => `${x.hammaddeAd}|${x.aciklama || ""}|${x.miktar == null ? "beden" : x.miktar}`).sort(),
    ["Deri|Astar|1", "Deri|Yüz|2", "Etiket||1", "Jut||0.2", "Taban||1", "Toka||1", "Toka||2", "Toka||3", "İplik||0.5"]);
  const sablon = { id: "sb", ad: "T", satirlar: sb.satirlar, iscilik: E.urundenSablonIsciligi(K) };
  const hedef = urun("H-F", ["Siyah"], ["36", "37", "38"], []);
  const u = E.sablonuUruneUygula(sablon, hedef, { tumUrunler: tum });
  bekle("uygulama: Deri açıklaması korunur", u.eklenecekler.filter((r) => r.hammaddeAd === "Deri").map((r) => `${r.aciklama}|${r.miktar}`).sort(), ["Astar|1", "Yüz|2"]);
  bekle("uygulama: üç Toka", tokalar(u.eklenecekler, "Siyah"), [1, 2, 3]);
  bekle("uygulama: satır sayısı kaynağın bir rengi kadar", u.eklenecekler.length, kaynakRecete.length / 2);
  const tekrar = E.sablonuUruneUygula(sablon, { ...hedef, recete: kimlikle(u.eklenecekler) }, { tumUrunler: tum });
  bekle("şablonu ikinci kez uygulamak çift açmaz", tekrar.eklenecekler.length, 0);
  const birToka = E.sablonuUruneUygula(sablon, { ...hedef, recete: [s("x1", "toka", "Siyah", "Nikel", 1)] }, { tumUrunler: tum });
  bekle("hedefte 1 Toka varken 2 ve 3 eklenir", tokalar(birToka.eklenecekler, "Siyah"), [2, 3]);
  const lac = E.sablonuUruneUygula(sablon, urun("H-L", ["Lacivert"], ["36", "37", "38"], []), { tumUrunler: tum });
  bekle("şablon: hiçbir renkte eşleşmeyen hammadde bekleyen olarak kalır", (lac.ekAlanlar.receteEslesmeBekleyen || []).map((b) => b.hammaddeAd).sort(), ["Etiket", "Taban", "İplik"]);
  // Eski (birleşik) şablon kaydı açıklamasız: eski davranış ("şablon: ad").
  const eski = E.sablonuUruneUygula({ id: "o", ad: "Eski", satirlar: [{ id: "ss1", hammaddeUrunId: "h-jut", hammaddeAd: "Jut", renk: "Standart", birim: "adet", proses: "Saya", beden: "Standart", miktar: 1 }] }, hedef, { tumUrunler: tum });
  bekle("eski şablon kaydı: açıklama 'şablon: ad'", eski.eklenecekler.map((r) => r.aciklama), ["şablon: Eski"]);
}

console.log(hata ? "BAŞARISIZ" : "TAMAM");
process.exit(hata);
