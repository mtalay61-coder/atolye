// BİRİM TESTİ — REÇETE KOPYALAMA YOLLARI (v1.744.304; bekleyen kart v1.744.305; sıra / cari v1.744.306; bekleyen kartın yeri v1.744.317; tek kartta birleşme v1.744.329)
// Kullanıcı (8 Aralık): "Reçete kopyalandığında aynı ham maddeden alt alta 2 veya 3 tane varsa sadece bir tanesini alıyor."
// "Saya ham maddesinde bir şey ekledim ama o gelmedi." "Kopyaladığımız reçetede iki renk vardı, ana reçetemizde beş renk …
// kurallara uygun şekilde yapsın veya tam tersi de olabilir … yaptığımız iş tam olsun."
// Denetimde bulunan beş hata (055):
//   1. Yeni renge kopyada aynı hammaddenin 2. / 3. kullanımı (ayrı "Reçeteye Ekle") "zaten var" sanılıp düşüyordu.
//   2. Başka stoktan çekmede "hedefte zaten var" denetimi birebir değildi: hedefte 1 Toka varsa kaynaktaki 3 Toka'nın hepsi atlanıyordu.
//   3. Hammaddesiz prosesler (`receteEkProsesler`) ne stoktan çekmede ne şablonda taşınıyordu.
//   4. Hedefin hiçbir renginde eşleşmeyen hammadde karttan tamamen kayboluyor, onay hiçbir şey demiyordu (sessiz eksik tüketim).
//      v1.744.305: kart yeni renkteki gibi açılır — turuncu "eşleştir…" seçimi satırları kartın kendi kimliğiyle açar (`ornek`).
//   5. Şablon oluşturulurken farklı kullanımlar (Deri Yüz / Astar, üç ayrı Toka) birleşip şablondan atılıyordu.
const E = require("./erp.cjs");
// Düzeltme öncesi kodda bu işlev yok: "önce" koşusu çökmeden her bölümü ölçsün diye boş liste döner (✗ olarak görünür).
const bekleyenleri = E.receteEslesmeBekleyenleri || (() => []);
const renkSatirlari = E.receteBekleyenRenkSatirlari || (() => []);
const cozulduMu = E.receteBekleyenCozulduMu || (() => null);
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
  const eks = E.receteEksikleri(son, tum).filter((e) => /hammadde rengi seçilmedi/.test(e));
  bekle("onay durur: her bekleyen hammadde eksik listesinde", eks.length, 3);
  bekle("bekleyen listesi", bekleyenleri(son).map((b) => b.hammaddeAd).sort(), ["Etiket", "Taban", "İplik"]);
  const bl = son.receteEslesmeBekleyen || [];
  bekle("her bekleyen kartın kendi kimliği ve örnek satırı var", [new Set(bl.map((b) => b.kartId)).size, bl.every((b) => b.kartId && (b.ornek || []).length > 0)], [3, true]);
  bekle("örnek satırda renk / kimlik yok", bl.flatMap((b) => b.ornek || []).some((r) => "renk" in r || "mamulRenk" in r || "id" in r || "eklemeId" in r), false);
  const ip = bl.find((b) => b.hammaddeAd === "İplik");
  // Turuncu "eşleştir…" kutusundan Lacivert için Beyaz seçilir (yeni renkte olduğu gibi): satır kartın kimliğiyle açılır.
  const ipS = renkSatirlari(ip, "Lacivert", "Beyaz", "", son);
  bekle("İplik · Lacivert → Beyaz: tek satır, kaynak miktarı, kartın kimliği", ipS.map((r) => `${r.mamulRenk}|${r.mamulBeden}|${r.renk}|${r.miktar}|${r.proses}|${r.eklemeId === ip.kartId}`), ["Lacivert|Tüm Bedenler|Beyaz|0.5|Saya|true"]);
  const ekli = { ...son, recete: son.recete.concat(kimlikle(ipS).map((r, i) => ({ ...r, id: "ip" + i }))) };
  bekle("renk seçilen kart bekleyenden düşer", bekleyenleri(ekli).map((b) => b.hammaddeAd).sort(), ["Etiket", "Taban"]);
  bekle("onayda İplik artık 'rengi seçilmedi' değil", E.receteEksikleri(ekli, tum).filter((e) => /İplik.*hammadde rengi seçilmedi/.test(e)).length, 0);
  // Başka eklemeyle elle girilen İplik bekleyen kartı düşürmez (kaynakta iki İplik olabilir; birebir kural) — kart çöp kutusuyla silinir.
  const elleIp = { ...son, recete: son.recete.concat([{ ...s("m1", "iplik", "Lacivert", "Beyaz", 0.5), id: "elle1" }]) };
  bekle("başka eklemeyle girilen İplik kartı düşürmez", bekleyenleri(elleIp).map((b) => b.hammaddeAd).sort(), ["Etiket", "Taban", "İplik"]);
  // Bedenli kart (Taban, mamul bedeni başına): hedefin bedenleri açılır; boy = numara olduğundan kaynakta olmayan 39 en yakından (38).
  const tb = bl.find((b) => b.hammaddeAd === "Taban");
  bekle("Taban · Lacivert: 36 / 37 / 38", renkSatirlari(tb, "Lacivert", "Siyah", "", son).map((r) => `${r.mamulBeden}|${r.beden}|${r.miktar}`), ["36|36|1", "37|37|1", "38|38|1"]);
  const h39 = urun("H-B39", ["Lacivert"], ["37", "38", "39"], []);
  bekle("Taban · hedef 37–39: 36 alınmaz, 39 açılır", renkSatirlari(tb, "Lacivert", "Siyah", "", h39).map((r) => `${r.mamulBeden}|${r.beden}|${r.miktar}`).sort(), ["37|37|1", "38|38|1", "39|39|1"]);
  // Pozisyonlu kart: her pozisyon (1. Renk / 2. Renk) en az bir renkte açılmadan kart düşmez.
  const pk = { kartId: "kp", hammaddeUrunId: "h-deri", proses: "Kesim", ornek: [{ aciklama: "1. Renk", mamulBeden: "Tüm Bedenler", miktar: 1 }, { aciklama: "2. Renk", mamulBeden: "Tüm Bedenler", miktar: 2 }] };
  const p1 = renkSatirlari(pk, "Lacivert", "Siyah", "1. Renk", h39);
  bekle("pozisyonlu: yalnız 1. Renk açıldı → bekliyor", cozulduMu(pk, p1), false);
  bekle("pozisyonlu: iki pozisyon açıldı → düştü", cozulduMu(pk, p1.concat(renkSatirlari(pk, "Lacivert", "Kahve", "2. Renk", h39))), true);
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
  const lacTb = (lac.ekAlanlar.receteEslesmeBekleyen || []).find((b) => b.hammaddeAd === "Taban") || {};
  bekle("şablon: bedenli örnek mamul bedeni başına", (lacTb.ornek || []).map((r) => `${r.mamulBeden}|${r.miktar}`).sort(), ["36|1", "37|1", "38|1"]);
  bekle("şablon: kart kimliği 'sablon'", /^sablon/.test(lacTb.kartId || ""), true);
  // Eski (birleşik) şablon kaydı açıklamasız: eski davranış ("şablon: ad").
  const eski = E.sablonuUruneUygula({ id: "o", ad: "Eski", satirlar: [{ id: "ss1", hammaddeUrunId: "h-jut", hammaddeAd: "Jut", renk: "Standart", birim: "adet", proses: "Saya", beden: "Standart", miktar: 1 }] }, hedef, { tumUrunler: tum });
  bekle("eski şablon kaydı: açıklama 'şablon: ad'", eski.eklenecekler.map((r) => r.aciklama), ["şablon: Eski"]);
}

console.log("6 · Ürüne özel proses sırası ve ara proses carisi kopyada taşınır (v1.744.306)");
{
  const KS = { ...K, receteProsesSirasiOverride: { Montaj: 0, Kesim: 1, Saya: 2 }, araProsesCariOverride: { "ap-jut": "cari-1", "ap-haka": "cari-2", "ap-bos": "" } };
  const k = E.stoktanReceteKopyala(KS, urun("H-S", ["Siyah"], ["36"], []), tum);
  bekle("hedefte sıra yok → kaynağınki aynen", [k.ekAlanlar.receteProsesSirasiOverride, k.prosesSirasiKopyalandi, k.prosesSirasiKorundu], [{ Montaj: 0, Kesim: 1, Saya: 2 }, true, false]);
  bekle("hedefte cari yok → kaynağınki (boş değer taşınmaz)", [k.ekAlanlar.araProsesCariOverride, k.araCariSayisi], [{ "ap-jut": "cari-1", "ap-haka": "cari-2" }, 2]);
  const kh = E.stoktanReceteKopyala(KS, urun("H-S2", ["Siyah"], ["36"], [], { receteProsesSirasiOverride: { Saya: 0 }, araProsesCariOverride: { "ap-jut": "cari-9" } }), tum);
  bekle("hedefin kendi sırası korunur, işaretlenir", ["receteProsesSirasiOverride" in kh.ekAlanlar, kh.prosesSirasiKorundu], [false, true]);
  bekle("hedefin seçili carisi ezilmez, eksik olan dolar", kh.ekAlanlar.araProsesCariOverride, { "ap-jut": "cari-9", "ap-haka": "cari-2" });
  const ky = E.stoktanReceteKopyala(K, urun("H-S3", ["Siyah"], ["36"], []), tum);
  bekle("kaynakta ikisi de yoksa alan yazılmaz", ["receteProsesSirasiOverride" in ky.ekAlanlar, "araProsesCariOverride" in ky.ekAlanlar], [false, false]);
}

console.log("7 · Bekleyen kart kaynaktaki yerinde durur, grubun sonuna düşmez (v1.744.317)");
{
  // Kullanıcı (9 Aralık, 27162 → 27164 Kesim): "sıralamada eşleşmeyeni en alt satıra atıyor, sıralamayı bozmaması gerekir".
  // Ekrandaki sıra: gerçek kartlar (145 `receteGrupla`) ve bekleyen kartlar `receteBekleyenYeri` ile araya konur (160 aynı kuralı çizer).
  const yeri = E.receteBekleyenYeri || ((b, g) => g.length);
  const sirasi = E.receteBekleyenKaynakSirasi || ((b) => (b && Array.isArray(b.kaynakSira) ? { liste: b.kaynakSira, yer: b.kaynakYer } : null));
  const ekranSirasi = (u, proses) => {
    const gruplar = E.receteGrupla((u.recete || []).filter((r) => (r.proses || "") === proses));
    const bek = bekleyenleri(u).filter((b) => (b.proses || "") === proses).map((b) => ({ b, yer: yeri(b, gruplar, sirasi(b, u, tum)) }));
    const burada = (i) => bek.filter((x) => x.yer === i).map((x) => `*${x.b.hammaddeAd}`);
    return [...gruplar.flatMap((g, i) => [...burada(i), g.hammaddeAd]), ...burada(gruplar.length)];
  };
  const hedef = urun("H-SIRA", ["Lacivert"], ["36", "37", "38"], []);
  const k = E.stoktanReceteKopyala(K, hedef, tum);
  const son = { ...hedef, recete: kimlikle(k.eklenecekler), receteEslesmeBekleyen: k.ekAlanlar.receteEslesmeBekleyen };
  bekle("kaynak Saya sırası", E.receteGrupla(K.recete.filter((r) => r.proses === "Saya")).map((g) => g.hammaddeAd), ["Toka", "Toka", "Toka", "İplik", "Etiket", "Jut"]);
  bekle("hedefte bekleyenler kaynaktaki yerinde (Jut'tan önce)", ekranSirasi(son, "Saya"), ["Toka", "Toka", "Toka", "*İplik", "*Etiket", "Jut"]);
  bekle("kayıtta kaynak sırası ve yeri var", (son.receteEslesmeBekleyen || []).map((b) => [b.hammaddeAd, b.kaynakYer, (b.kaynakSira || []).length]),
    [["İplik", 3, 6], ["Etiket", 4, 6], ["Taban", 0, 1]]);
  // Kaynakta ilk kart bekleyense en üstte durur (öncesinde kart yok → sonrakilerin ilkinin önü).
  const ilkK = urun("KAYNAK-ILK", ["Siyah"], ["36"], [s("i1", "iplik", "Siyah", "Siyah", 1), s("i2", "toka", "Siyah", "Nikel", 1), s("i3", "jut", "Siyah", "Standart", 1)]);
  const ilkH = urun("H-ILK", ["Lacivert"], ["36"], []);
  const ki = E.stoktanReceteKopyala(ilkK, ilkH, [ilkK, ...Object.values(H)]);
  const ilkSon = { ...ilkH, recete: kimlikle(ki.eklenecekler), receteEslesmeBekleyen: ki.ekAlanlar.receteEslesmeBekleyen };
  bekle("kaynakta ilk kart bekleyense en üstte", ekranSirasi(ilkSon, "Saya"), ["*İplik", "Toka", "Jut"]);
  // Bir renkte açılınca (satırlar kartın yerine yazılınca) gerçek kart aynı yerde; kalan pozisyonu olan bekleyen kendi kartının arkasında.
  const ip = son.receteEslesmeBekleyen.find((b) => b.hammaddeAd === "İplik");
  const gruplar = E.receteGrupla(son.recete.filter((r) => r.proses === "Saya"));
  const yer = yeri(ip, gruplar, sirasi(ip, son, tum));
  const acilan = kimlikle(renkSatirlari(ip, "Lacivert", "Siyah", "", son)).map((r, i) => ({ ...r, id: `ip${i}` }));
  const onceId = yer < gruplar.length ? gruplar[yer].satirlar[0].id : null;
  const i0 = onceId ? son.recete.findIndex((r) => r.id === onceId) : son.recete.length;
  const cozulmus = { ...son, recete: [...son.recete.slice(0, i0), ...acilan, ...son.recete.slice(i0)] };
  bekle("renk seçilince İplik kartı aynı yerde (gerçek kart)", ekranSirasi(cozulmus, "Saya"), ["Toka", "Toka", "Toka", "İplik", "*Etiket", "Jut"]);
  // Kayıtta sıra yoksa (v1.744.317'den önce yazılmış kart): kaynak ürün adıyla TEK eşleşirse onun reçetesinden.
  const eskiKayit = { ...son, receteEslesmeBekleyen: son.receteEslesmeBekleyen.map(({ kaynakSira: _s, kaynakYer: _y, ...b }) => b) };
  bekle("eski kayıt (kopyalama anındaki sıra yok): yer kaynağın GÜNCEL reçetesinden; kaynak değişmediği için aynı yer", ekranSirasi(eskiKayit, "Saya"), ["Toka", "Toka", "Toka", "*İplik", "*Etiket", "Jut"]);
  const ikiKaynak = [...tum, { ...K, id: "KAYNAK-2" }];
  const sirasiIki = (b) => (E.receteBekleyenKaynakSirasi ? E.receteBekleyenKaynakSirasi(b, eskiKayit, ikiKaynak) : null);
  bekle("eski kayıt: aynı adlı iki kaynak → yer bilinmez, grubun sonu (tahmin yok)",
    eskiKayit.receteEslesmeBekleyen.filter((b) => b.proses === "Saya").map((b) => yeri(b, E.receteGrupla(eskiKayit.recete.filter((r) => r.proses === "Saya")), sirasiIki(b))), [4, 4]);
  // Şablon: şablon satır sırası korunur.
  const sb = { id: "sb7", ad: "Sıra", satirlar: E.recetedenSablonSatirlari(K.recete, K.variants).satirlar };
  const lac = E.sablonuUruneUygula(sb, urun("H-SB7", ["Lacivert"], ["36", "37", "38"], []), { tumUrunler: tum });
  const lacSon = { ...urun("H-SB7", ["Lacivert"], ["36", "37", "38"], []), recete: kimlikle(lac.eklenecekler), receteEslesmeBekleyen: lac.ekAlanlar.receteEslesmeBekleyen };
  bekle("şablon: bekleyenler şablondaki yerinde", ekranSirasi(lacSon, "Saya"), ["Toka", "Toka", "Toka", "*İplik", "*Etiket", "Jut"]);
}

console.log("8 · Eski bekleyen kart (kopyalama anındaki sıra kayıtlı değil): yer kaynağın GÜNCEL reçetesinden, YALNIZ kesinse; değilse grubun sonu (v1.744.317)");
{
  // Kullanıcı (9 Aralık): "kaynak değişmişse, aynı hammadde tekrarlanıyorsa veya eşleşme belirsizse yanlış yere yerleştirmesin. Kaynak
  // tekil bulunamadığında mevcut sırayı korusun." Mevcut sıra = 306'daki gibi grubun sonu. Ekran görüntüsündeki 27164 Kesim'e benzer kurgu:
  // Deri ×2 (Yüz / düz), Takviye Deri, [Astar Deri — bekleyen], Fort-Bombe ×2 (1 / 2), Sünger ×2 (0,5 / 0,8), Jut.
  const yeri = E.receteBekleyenYeri || ((b, g) => g.length);
  const sirasi = E.receteBekleyenKaynakSirasi || (() => null);
  const hm = (id, ad) => ({ id, ad, variants: v(["Siyah"], ["Standart"]) });
  const HK = [hm("k-deri", "Deri"), hm("k-tak", "Takviye Deri"), hm("k-ast", "Astar Deri"), hm("k-fort", "Fort-Bombe"), hm("k-sun", "Sünger"), hm("k-jut", "Jut"), hm("k-etk", "Etiket")];
  let m = 0;
  const kart = (on, h, miktar, mr, o = {}) => ({ id: `${on}${++m}`, eklemeId: `${on}-e${m}`,   // her kart ayrı ekleme (aynı hammadde + miktar iki kart birleşmesin)
    hammaddeUrunId: `k-${h}`,
    hammaddeAd: HK.find((x) => x.id === `k-${h}`).ad, mamulRenk: mr, mamulBeden: "Tüm Bedenler", renk: "Siyah", beden: "Standart", miktar, birim: "desi",
    proses: "Kesim", aciklama: "", ...o });
  const DIZI = [["deri", 2, { aciklama: "Yüz" }], ["deri", 1.5], ["tak", 1], ["ast", 21], ["fort", 1], ["fort", 2], ["sun", 0.5], ["sun", 0.8], ["jut", 0.2]];
  const kaynakYap = (dizi, ad = "27162 D", id = "KK") => ({ id, ad, variants: v(["Siyah"], ["36"]), recete: dizi.map(([h, mk, o]) => kart("k", h, mk, "Siyah", o)) });
  const hedefYap = (dizi, bekleyen) => ({ id: "HH", ad: "27164 D", variants: v(["Lacivert"], ["36"]),
    recete: dizi.filter(([h]) => h !== "ast").map(([h, mk, o]) => kart("h", h, mk, "Lacivert", o)),
    receteEslesmeBekleyen: bekleyen || [{ kartId: "kopya-eski", hammaddeUrunId: "k-ast", hammaddeAd: "Astar Deri", proses: "Kesim", aciklama: "", kaynak: "27162 D",
      miktar: "21 desi", ornek: [{ hammaddeUrunId: "k-ast", hammaddeAd: "Astar Deri", mamulBeden: "Tüm Bedenler", beden: "Standart", miktar: 21, birim: "desi", proses: "Kesim", aciklama: "" }] }] });
  const ekran = (u, tumL) => {
    const gruplar = E.receteGrupla(u.recete.filter((r) => r.proses === "Kesim"));
    const bek = bekleyenleri(u).filter((b) => b.proses === "Kesim").map((b) => ({ b, yer: yeri(b, gruplar, sirasi(b, u, tumL)) }));
    const ad = (g) => `${g.hammaddeAd} ${g.satirlar[0].miktar}`;
    const burada = (i) => bek.filter((x) => x.yer === i).map((x) => `*${x.b.hammaddeAd}`);
    return [...gruplar.flatMap((g, i) => [...burada(i), ad(g)]), ...burada(gruplar.length)].join(", ");
  };
  const SON = "Deri 2, Deri 1.5, Takviye Deri 1, Fort-Bombe 1, Fort-Bombe 2, Sünger 0.5, Sünger 0.8, Jut 0.2, *Astar Deri";
  const YERINDE = "Deri 2, Deri 1.5, Takviye Deri 1, *Astar Deri, Fort-Bombe 1, Fort-Bombe 2, Sünger 0.5, Sünger 0.8, Jut 0.2";
  const K0 = kaynakYap(DIZI);
  bekle("a. kaynak tekil, komşular kesin (Fort-Bombe ×2 miktarla ayrılır) → güncel kaynak reçetesindeki yerinde", ekran(hedefYap(DIZI), [K0, ...HK]), YERINDE);
  bekle("b. kaynak bulunamadı (ad değişmiş / silinmiş) → grubun sonu", ekran(hedefYap(DIZI), [kaynakYap(DIZI, "27162 YENİ"), ...HK]), SON);
  bekle("c. aynı adlı iki kaynak → grubun sonu", ekran(hedefYap(DIZI), [K0, kaynakYap(DIZI, "27162 D", "KK2"), ...HK]), SON);
  const sb = hedefYap(DIZI); sb.receteEslesmeBekleyen[0].kaynak = "şablon: 27162";
  bekle("d. şablondan gelen eski kart (kaynak ürün değil) → grubun sonu", ekran(sb, [K0, ...HK]), SON);
  const yeniden = [DIZI[8], ...DIZI.slice(0, 8)];
  bekle("e. kaynak sonradan yeniden sıralanmış (Jut başa) → grubun sonu", ekran(hedefYap(DIZI), [kaynakYap(yeniden), ...HK]), SON);
  const miktarli = DIZI.map((x) => (x[0] === "tak" ? ["tak", 1.2] : x));
  bekle("f. kaynakta komşu kartın miktarı değişmiş (Takviye 1 → 1,2) → grubun sonu", ekran(hedefYap(DIZI), [kaynakYap(miktarli), ...HK]), SON);
  const hedefMiktar = hedefYap(DIZI); hedefMiktar.recete.filter((r) => r.hammaddeUrunId === "k-fort" && r.miktar === 1).forEach((r) => { r.miktar = 1.1; });
  bekle("g. hedefte komşu kart düzenlenmiş (Fort-Bombe 1 → 1,1) → grubun sonu", ekran(hedefMiktar, [K0, ...HK]), SON.replace("Fort-Bombe 1,", "Fort-Bombe 1.1,"));
  const tekrar = DIZI.map((x) => (x[0] === "fort" ? ["fort", 1] : x));
  bekle("h. komşu aynı hammaddenin AYNI imzalı tekrarı (Fort-Bombe 1 ×2) → grubun sonu", ekran(hedefYap(tekrar), [kaynakYap(tekrar), ...HK]),
    "Deri 2, Deri 1.5, Takviye Deri 1, Fort-Bombe 1, Fort-Bombe 1, Sünger 0.5, Sünger 0.8, Jut 0.2, *Astar Deri");
  const ikiAstar = [...DIZI.slice(0, 4), ["ast", 21], ...DIZI.slice(4)];
  bekle("i. kaynakta aynı hammadde + açıklamalı iki bekleyen karşılığı → grubun sonu", ekran(hedefYap(DIZI), [kaynakYap(ikiAstar), ...HK]), SON);
  const araya = hedefYap(DIZI); araya.recete.splice(3, 0, kart("h", "jut", 0.1, "Lacivert"));
  bekle("j. hedefte komşuların arasında hedefin kendi kartı var → grubun sonu", ekran(araya, [K0, ...HK]),
    "Deri 2, Deri 1.5, Takviye Deri 1, Jut 0.1, Fort-Bombe 1, Fort-Bombe 2, Sünger 0.5, Sünger 0.8, Jut 0.2, *Astar Deri");
  const ekli = [...DIZI.slice(0, 4), ["jut", 0.4], ...DIZI.slice(4)];
  bekle("k. kaynağa sonradan hedefte hiç olmayan hammadde eklenmiş → atlanır, yer yine kesin", ekran(hedefYap(DIZI), [kaynakYap([...DIZI.slice(0, 4), ["etk", 1], ...DIZI.slice(4)]), ...HK]), YERINDE);
  bekle("k2. kaynağa hedefte olan hammaddenin yeni kartı eklenmiş (Jut 0,4) → komşu belirsiz, grubun sonu", ekran(hedefYap(DIZI), [kaynakYap(ekli), ...HK]), SON);
  const ilk = [["ast", 21], ...DIZI.filter((x) => x[0] !== "ast")];
  bekle("l. kaynakta ilk kart, hedefin ilki kesin → en üstte", ekran(hedefYap(ilk), [kaynakYap(ilk), ...HK]),
    "*Astar Deri, Deri 2, Deri 1.5, Takviye Deri 1, Fort-Bombe 1, Fort-Bombe 2, Sünger 0.5, Sünger 0.8, Jut 0.2");
  const yari = hedefYap(DIZI); yari.recete.splice(3, 0, { ...kart("h", "ast", 21, "Lacivert"), eklemeId: "kopya-eski", aciklama: "1. Renk" });
  yari.receteEslesmeBekleyen[0].ornek = [{ ...yari.receteEslesmeBekleyen[0].ornek[0], aciklama: "1. Renk" }, { ...yari.receteEslesmeBekleyen[0].ornek[0], aciklama: "2. Renk" }];
  bekle("m. kartın kendi yarı açılmış kartı varsa hemen arkasında (kaynaktan bağımsız)", ekran(yari, [...HK]),
    "Deri 2, Deri 1.5, Takviye Deri 1, Astar Deri 21, *Astar Deri, Fort-Bombe 1, Fort-Bombe 2, Sünger 0.5, Sünger 0.8, Jut 0.2");
}

console.log("9 · Bekleyen pozisyon kaynaktaki kartına yazılır; farklı kullanım / proses / hammadde birleşmez (v1.744.329)");
{
  // Kullanıcı (9 Aralık): "renk seçilince satırlar kaynakta ait oldukları tek kartta birleşsin; farklı kullanım veya pozisyondaki
  // bağımsız kartlar yanlışlıkla birleşmesin." Hedef renkleri 3 parçalı kombinasyon: "N. Renk" N. parçaya bakar (BASKI hiçbir deride yok).
  const D = { id: "h-deri9", ad: "Deri", variants: ["Beyaz Süet", "Kahve Süet", "Siyah Süet"].map((renk) => ({ renk, beden: "" })) };
  const A = { id: "h-astar9", ad: "Astar Dana", variants: ["Bej", "Taba"].map((renk) => ({ renk, beden: "" })) };
  const KR = "1050 - SİYAH SÜET/SİYAH BASKI/SİYAH NAPA";
  const HR = ["1075 - BEYAZ SÜET/BEYAZ BASKI/BEYAZ NAPA", "1076 - KAHVE SÜET/KAHVE BASKI/KAHVE NAPA", "1077 - K.BEJ SÜET/BEJ BASKI/K.BEJ NAPA"];
  const st = (h, renk, miktar, aciklama, eid, proses = "Kesim") => ({ id: `${eid}-${h.id}-${proses}-${aciklama}`, hammaddeUrunId: h.id, hammaddeAd: h.ad, renk,
    mamulRenk: KR, mamulBeden: "Tüm Bedenler", miktar, birim: "Desi", proses, aciklama, eklemeId: eid });
  const kopya = (recete) => {
    const kaynak = { id: "k9", ad: "27162 D", variants: [{ renk: KR, beden: "40" }], recete };
    const hedef = { id: "t9", ad: "27160 D", variants: HR.map((renk) => ({ renk, beden: "40" })), recete: [] };
    const tum = [D, A, kaynak, hedef];
    const s = E.stoktanReceteKopyala(kaynak, hedef, tum);
    return { kaynak, tum, urun: { ...hedef, recete: s.eklenecekler.map((r, i) => ({ ...r, id: `n${i}` })), ...s.ekAlanlar } };
  };
  // Ekrandaki kartlar (145 `receteGrupla`): hammadde · proses · pozisyon → { mamul rengi kodu → hammadde rengi miktar }.
  const kartlar = (urun) => E.receteGrupla(urun.recete).map((g) => `${g.satirlar[0].hammaddeAd}/${g.satirlar[0].proses} ` + Array.from(new Set(g.satirlar.map((r) => r.aciklama || "-"))).sort()
    .map((p) => `${p}[${g.satirlar.filter((r) => (r.aciklama || "-") === p).map((r) => `${r.mamulRenk.slice(0, 4)}:${r.renk}:${r.miktar}`).sort().join(",")}]`).join(" "));
  const sec = (urun, b, mr, renk, poz) => {
    const ac = renkSatirlari(b, mr, renk, poz, urun);
    const recete = urun.recete.concat(ac.map((r, i) => ({ ...r, id: `c${urun.recete.length + i}` })));
    const kalan = (urun.receteEslesmeBekleyen || []).filter((x) => !cozulduMu(x, recete));
    return { ...urun, recete, receteEslesmeBekleyen: kalan };
  };
  const bekOzet = (urun) => bekleyenleri(urun).map((b) => `${b.hammaddeAd}/${b.proses} ${E.receteBekleyenPozisyonlari(b).map((p) => p || "-").join("+")} ${b.miktar}`).sort();

  // a. Kullanıcının kartı: Deri "" eşleşir, "2. Renk" (BASKI) hiçbir renkte eşleşmez; Astar hiç eşleşmez.
  const a = kopya([st(D, "Siyah Süet", 16, "", "e1"), st(D, "Siyah Süet", 7, "2. Renk", "e1"), st(A, "Taba", 21, "", "e2")]);
  bekle("a1. kopyadan sonra: Deri kartı yalnız açılan pozisyonla", kartlar(a.urun), ["Deri/Kesim -[1075:Beyaz Süet:16,1076:Kahve Süet:16]"]);
  bekle("a2. bekleyenler: Deri 2. Renk, Astar", bekOzet(a.urun), ["Astar Dana/Kesim - 21 Desi", "Deri/Kesim 2. Renk 7 Desi"]);
  const bD = bekleyenleri(a.urun).find((b) => b.hammaddeUrunId === D.id);
  const a2 = sec(a.urun, bD, HR[0], "Beyaz Süet", "2. Renk");
  bekle("a3. 1075'te 2. Renk seçilince TEK Deri kartı; 2. Renk 1075'e Beyaz Süet 7, öbür satırlar aynen", kartlar(a2),
    ["Deri/Kesim -[1075:Beyaz Süet:16,1076:Kahve Süet:16] 2. Renk[1075:Beyaz Süet:7]"]);
  bekle("a4. Deri bekleyeni düşer, Astar kalır", bekOzet(a2), ["Astar Dana/Kesim - 21 Desi"]);
  const a3 = sec(a2, bekleyenleri(a2)[0], HR[1], "Taba", "");
  bekle("a5. Astar seçilince kendi kartı (Deri'ye karışmaz)", kartlar(a3),
    ["Deri/Kesim -[1075:Beyaz Süet:16,1076:Kahve Süet:16] 2. Renk[1075:Beyaz Süet:7]", "Astar Dana/Kesim -[1076:Taba:21]"]);
  bekle("a6. toplam miktar kaynak satırlarından (16 ×2 + 7 + 21)", a3.recete.reduce((t, r) => t + r.miktar, 0), 60);

  // b. Hiç eşleşmeyen iki pozisyonlu kart: TEK bekleyen, iki pozisyon (sıra `receteBekleyenPozisyonlari`: numaralı önce); seçilenler aynı yeni kartta.
  const b = kopya([st(A, "Taba", 21, "", "e2"), st(A, "Taba", 5, "2. Renk", "e2")]);
  bekle("b1. tek bekleyen, iki pozisyon", bekOzet(b.urun), ["Astar Dana/Kesim 2. Renk+- 21 Desi / 5 Desi"]);
  const b1 = sec(b.urun, bekleyenleri(b.urun)[0], HR[0], "Bej", "");
  bekle("b2. ilk pozisyon açılınca bekleyen durur", bekOzet(b1).length, 1);
  const b2 = sec(b1, bekleyenleri(b1)[0], HR[0], "Taba", "2. Renk");
  bekle("b3. ikinci pozisyon aynı karta; bekleyen düşer", [kartlar(b2), bekOzet(b2)], [["Astar Dana/Kesim -[1075:Bej:21] 2. Renk[1075:Taba:5]"], []]);

  // c. Aynı hammaddenin iki ayrı kullanımı (ayrı ekleme, ör. Toka 1 / 2): ayrı bekleyen, ayrı kart.
  const c = kopya([st(A, "Taba", 21, "", "e2"), st(A, "Taba", 3, "", "e3")]);
  bekle("c1. iki ayrı bekleyen", bekOzet(c.urun), ["Astar Dana/Kesim - 21 Desi", "Astar Dana/Kesim - 3 Desi"]);
  let c1 = c.urun; bekleyenleri(c.urun).forEach((x) => { c1 = sec(c1, x, HR[0], "Bej", ""); });
  bekle("c2. seçilince iki ayrı kart kalır", kartlar(c1).sort(), ["Astar Dana/Kesim -[1075:Bej:21]", "Astar Dana/Kesim -[1075:Bej:3]"]);

  // d. Aynı ekleme, aynı hammadde, farklı proses: ayrı kart (145'te proses kartın parçası).
  const d = kopya([st(A, "Taba", 21, "", "e2"), st(A, "Taba", 4, "2. Renk", "e2", "Saya")]);
  bekle("d1. proses başına ayrı bekleyen", bekOzet(d.urun), ["Astar Dana/Kesim - 21 Desi", "Astar Dana/Saya 2. Renk 4 Desi"]);

  // e. Kaynakta aynı ekleme iki hammaddeye (Deri eşleşir, Astar eşleşmez): Astar Deri'nin satırlarıyla "çözüldü" sayılmaz, Deri'ye yazılmaz.
  const e = kopya([st(D, "Siyah Süet", 16, "", "e1"), st(A, "Taba", 21, "", "e1")]);
  const bA = bekleyenleri(e.urun).find((x) => x.hammaddeUrunId === A.id);
  bekle("e1. Astar bekliyor (Deri kartının satırları onu düşürmez)", [bekOzet(e.urun), cozulduMu(bA, e.urun.recete)], [["Astar Dana/Kesim - 21 Desi"], false]);
  const e1 = sec(e.urun, bA, HR[2], "Bej", "");
  bekle("e2. Astar seçilince iki kart (kaynaktaki gibi)", kartlar(e1),
    ["Deri/Kesim -[1075:Beyaz Süet:16,1076:Kahve Süet:16]", "Astar Dana/Kesim -[1077:Bej:21]"]);

  // f. Yeniden çekme aynı bekleyeni ikinci kez yazmaz (birleşik kartın her pozisyonu "açık" sayılır).
  const f = E.stoktanReceteKopyala(b.kaynak, b.urun, b.tum);
  bekle("f. yeniden çekmede bekleyen çoğalmaz", (f.ekAlanlar.receteEslesmeBekleyen || b.urun.receteEslesmeBekleyen).length, 1);
  const f2 = E.stoktanReceteKopyala(c.kaynak, c.urun, c.tum);
  bekle("f2. iki ayrı kullanımda da yeniden çekme çoğaltmaz", (f2.ekAlanlar.receteEslesmeBekleyen || c.urun.receteEslesmeBekleyen).length, 2);

  // g. Bekleyen kart kendi yarı açılmış kartının hemen arkasında durur (yer), kartlar paylaşılan kimlikle karışmaz.
  const gr = E.receteGrupla(a.urun.recete.filter((r) => r.proses === "Kesim"));
  bekle("g. Deri bekleyeni Deri kartının arkasında", E.receteBekleyenYeri(bD, gr, { liste: bD.kaynakSira, yer: bD.kaynakYer }), 1);

  // g2. Hiç eşleşmeyen kartın İLK pozisyonu açılınca (kart yeni kimlikle hedefte belirir) kalan bekleyen o kartın ARKASINDA durur.
  // (145 `receteGrupla` grubunda proses alanı yok; kendi kartı yalnız eklemeId + hammaddeyle tanınır.)
  const bA2 = bekleyenleri(a.urun).find((x) => x.hammaddeUrunId === A.id);
  const g2u = sec(a2, bA2, HR[0], "Bej", "");
  const g2b = { ...bA2, ornek: bA2.ornek.concat([{ ...bA2.ornek[0], aciklama: "2. Renk" }]) };
  const gr2 = E.receteGrupla(g2u.recete.filter((r) => r.proses === "Kesim"));
  bekle("g2. kendi yarı açılmış kartının arkasında (Deri, Astar, *Astar)", [gr2.map((g) => g.hammaddeAd), E.receteBekleyenYeri(g2b, gr2, { liste: g2b.kaynakSira, yer: g2b.kaynakYer })], [["Deri", "Astar Dana"], 2]);
  // g3. Aynı hammaddenin iki ayrı kullanımı (Taban 3, Taban 2) hiç eşleşmez; ilki çözülünce ikincisi onun ARKASINDA (kaynak sırası).
  const T = { id: "h-taban9", ad: "Taban", variants: ["Krem", "Füme"].map((renk) => ({ renk, beden: "" })) };
  const g3 = (() => {
    const kaynak = { id: "k9t", ad: "27162 T", variants: [{ renk: KR, beden: "40" }], recete: [st(D, "Siyah Süet", 16, "", "e1"), st(T, "Füme", 3, "", "t1"), st(T, "Füme", 2, "", "t2")] };
    const hedef = { id: "t9t", ad: "27160 T", variants: HR.map((renk) => ({ renk, beden: "40" })), recete: [] };
    const s = E.stoktanReceteKopyala(kaynak, hedef, [D, T, kaynak, hedef]);
    return { ...hedef, recete: s.eklenecekler.map((r, i) => ({ ...r, id: `n${i}` })), ...s.ekAlanlar };
  })();
  // Önce koşusu (317) ikinci Taban bekleyenini hiç kurmaz: çökmeden ✗ görünsün diye boş nesne.
  const [t1 = {}, t2 = {}] = bekleyenleri(g3);
  const g3u = t1.hammaddeUrunId ? sec(g3, t1, HR[1], "Krem", "") : g3;
  const gr3 = E.receteGrupla(g3u.recete.filter((r) => r.proses === "Kesim"));
  bekle("g3. ikinci Taban bekleyeni ilk Taban kartının arkasında", [[t1.miktar, t2.miktar], gr3.map((g) => g.hammaddeAd), (t2.hammaddeUrunId ? E.receteBekleyenYeri(t2, gr3, { liste: t2.kaynakSira, yer: t2.kaynakYer }) : null)],
    [["3 Desi", "2 Desi"], ["Deri", "Taban"], 2]);
  // h. Eski kayıt (v1.744.329 öncesi): `id` yok, kartId benzersiz — kimlik kartId; silme yalnız o kartı düşürür.
  const eski = [{ kartId: "kopya-x", hammaddeUrunId: A.id, proses: "Kesim", aciklama: "" }, { kartId: "kopya-y", hammaddeUrunId: A.id, proses: "Kesim", aciklama: "2. Renk" }];
  bekle("h. eski kayıtta kimlik kartId", eski.map(E.receteBekleyenKimligi || (() => null)), ["kopya-x", "kopya-y"]);
}

console.log(hata ? "BAŞARISIZ" : "TAMAM");
process.exit(hata);
