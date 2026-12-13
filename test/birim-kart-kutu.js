// BİRİM TESTİ — KART BAZLI REÇETE KAPSAMI, POZİSYON KURALI, KUTU SEÇİMİ (v1.744.104; sunucu Paket R sürüm 16 KR096 / KR098 / KR099 ile aynı kurallar)
// Kullanıcı (2 Aralık): "Aynı adımda aynı hammaddeye ait kartlar bağımsız tüketim kalemleriyse her kart ayrı denetlenmeli. Eski parçalı kartlar
// varsa bunları otomatik birleştirme … Kutu da denetlensin. Ancak kutu seçimi ambalajlama aşamasında yapılıyorsa kontrol o aşamada çalışsın;
// önceki üretim teslimlerini kutu henüz seçilmedi diye durdurmasın. Bilinçli 'kutusuz' seçim ile eksik kutu seçimi ayrı olsun."
const { receteRenkKapsamEksikleri, receteKapsamEksikleri, receteOnayDurumu, recetePozisyonRengeUygulanirMi, receteKartEtiketi,
  ambalajKutusuzSatirMi, uretimKutuSecimiGerekli, isVermedeKutuAtlanirMi, teslimKutuSecimiEksik, teslimKutuEksikIletisi, siparisHammaddeIhtiyaci, AMBALAJ_KUTUSUZ } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const sat = (id, mr, h, ek) => ({ id, mamulRenk: mr, mamulBeden: "Tüm Bedenler", hammaddeUrunId: h, hammaddeAd: h.toUpperCase(), renk: "Siyah", beden: "Standart", miktar: 1, proses: "Kesim", ...(ek || {}) });
const stok = [{ id: "sunger", ad: "SÜNGER", kategori: "Hammadde", variants: [{ renk: "Siyah" }] }, { id: "deri", ad: "DERİ", kategori: "Hammadde", variants: [{ renk: "Siyah" }] },
  { id: "kutu", ad: "KUTU", kategori: "Hammadde", malzemeTipi: "Ambalaj", variants: [{ renk: "NEW DIAMOND" }, { renk: "Kraft" }] }];
const renkler = (l) => l.map((renk) => ({ renk, beden: "40" }));

console.log("Kart bazlı kapsam");
const u1 = { id: "u1", ad: "U", kategori: "Mamul", variants: renkler(["Siyah", "Beyaz"]), recete: [
  sat("a", "Siyah", "sunger", { eklemeId: "e4" }), sat("b", "Beyaz", "sunger", { eklemeId: "e4" }), sat("c", "Siyah", "sunger", { eklemeId: "e8", miktar: 2 })] };
const e1 = receteRenkKapsamEksikleri(u1, stok);
bekle("K1 aynı adımda aynı hammaddenin ikinci kartı (e8) Beyaz'da boş → EKSİK (eskiden 4 MM tam diye gizleniyordu)", e1.map((e) => [e.eklemeId, e.eksikRenkler, receteKartEtiketi(e)]), [["e8", ["Beyaz"], "SUNGER · 2. kart"]]);
bekle("K2 onay \"eksik\" ve ileti kartı söyler", receteOnayDurumu(u1, stok).eksikler, ["SUNGER · 2. kart (Kesim): Beyaz rengi tanımsız"]);
const parcali = { ...u1, recete: [sat("p1", "Siyah", "sunger", { eklemeId: "p1" }), sat("p2", "Beyaz", "sunger", { eklemeId: "p2" })] };
bekle("K3 ESKİ PARÇALI kart (aynı kullanım iki karta bölünmüş) iki kart da eksik görünür — OTOMATİK birleştirilmez (karar kullanıcıda, 129)",
  receteRenkKapsamEksikleri(parcali, stok).map((e) => [e.eklemeId, e.eksikRenkler]), [["p1", ["Beyaz"]], ["p2", ["Siyah"]]]);
bekle("K4 beden kapsamı da kart başına", receteKapsamEksikleri({ ...u1, recete: [sat("x", "Siyah", "sunger", { eklemeId: "e4", mamulBeden: "40" }), sat("y", "Siyah", "sunger", { eklemeId: "e8", mamulBeden: "41" })] }, "Siyah", ["40", "41"]).length, 2);

console.log("Pozisyon kuralı");
bekle("P1 '2. Renk' tek bileşenli renkte gerekmez; iki bileşenlide gerekir; '1. Renk' her zaman",
  [recetePozisyonRengeUygulanirMi("2. Renk", "Siyah"), recetePozisyonRengeUygulanirMi("2. Renk", "1028 - Siyah"), recetePozisyonRengeUygulanirMi("2. Renk", "1004 - Kırmızı/Bej"),
   recetePozisyonRengeUygulanirMi("1. Renk", "Siyah"), recetePozisyonRengeUygulanirMi("", "Siyah")], [false, false, true, true, true]);
const u2 = { id: "u2", ad: "U2", kategori: "Mamul", variants: renkler(["1028 - Siyah", "1004 - Kırmızı/Bej", "1005 - Mavi/Bej"]), recete: [
  sat("d1", "1028 - Siyah", "deri", { eklemeId: "d1", aciklama: "1. Renk" }), sat("d2", "1004 - Kırmızı/Bej", "deri", { eklemeId: "d1", aciklama: "1. Renk" }), sat("d3", "1005 - Mavi/Bej", "deri", { eklemeId: "d1", aciklama: "1. Renk" }),
  sat("d4", "1004 - Kırmızı/Bej", "deri", { eklemeId: "d2", aciklama: "2. Renk" })] };
bekle("P2 '2. Renk' kartı: tek bileşenli 1028 eksik SAYILMAZ, iki bileşenli 1005 eksik", receteRenkKapsamEksikleri(u2, stok).map((e) => [receteKartEtiketi(e), e.eksikRenkler]), [["DERI · 2. Renk", ["1005 - Mavi/Bej"]]]);

console.log("Kutu");
const kutuS = (id, mr, ek) => ({ ...sat(id, mr, "kutu"), proses: "Paket", renk: "NEW DIAMOND", ambalajDegisken: true, ...(ek || {}) });
const u3 = { id: "u3", ad: "U3", kategori: "Mamul", variants: renkler(["Siyah", "Beyaz"]), recete: [sat("s1", "Siyah", "sunger"), sat("s2", "Beyaz", "sunger"), kutuS("k1", "Siyah", { eklemeId: "k" })] };
bekle("B1 kutu kartı artık muaf değil: Beyaz'da kutu yok → eksik (kutu işaretli)", receteRenkKapsamEksikleri(u3, stok).map((e) => [e.kutu, e.eksikRenkler]), [[true, ["Beyaz"]]]);
const u3t = { ...u3, recete: [...u3.recete, kutuS("k2", "Beyaz", { eklemeId: "k" })] };
const emir = (amb) => ({ id: "o1", urunId: "u3", renk: "Beyaz", ...(amb ? { ambalaj: amb } : {}) });
// A3-R2 (fdb59ac, 12 Aralık) dönüşe kimlikli seçici seçeneklerini (`secenekler`) ekledi; beklenti 13 Aralık'ta (A3 13. tur, kullanıcı) yeni
// alanı da doğrulayacak biçimde güncellendi. "Seçim gerekir mi" kararı (Kesim'de null, Paket'te gerekli) ve kutunun renk listesi AYNEN denetlenir.
bekle("B2 seçilmemiş kutu: Kesim adımında seçim GEREKMEZ (önceki adım durmaz), Paket adımında gerekir — seçenekler kutunun renkleri; kimliksiz renk kaydı seçicide «(kimliksiz)» işaretli, değeri adla işaretlenmiş (__ad__) — kimlik uydurulmaz",
  [uretimKutuSecimiGerekli(emir(null), u3t, "Kesim", stok), uretimKutuSecimiGerekli(emir(null), u3t, "Paket", stok)], [null, { hammaddeler: [{ id: "kutu", ad: "KUTU", renkler: ["NEW DIAMOND", "Kraft"] }],
    secenekler: [{ deger: "__ad__NEW DIAMOND", renkId: null, ad: "NEW DIAMOND", etiket: "NEW DIAMOND (kimliksiz)" }, { deger: "__ad__Kraft", renkId: null, ad: "Kraft", etiket: "Kraft (kimliksiz)" }] }]);
// Kimlikli kutu renkleri: seçenek değeri renk KİMLİĞİ; aynı ad iki kayıtta kimliğiyle ayrılır; karar (Kesim null / Paket gerekli) aynı.
const stokK = stok.map((x) => (x.id !== "kutu" ? x : { ...x, variants: [{ renk: "NEW DIAMOND", renkId: "r-nd" }, { renk: "Kraft", renkId: "r-kr1" }, { renk: "Kraft", renkId: "r-kr2" }] }));
bekle("B2b kimlikli kutu renkleri: seçenek değeri kimlik, tek adlı kayıt adıyla, aynı adlı iki kayıt «(kayıt kimlik)» ile ayrılır; Kesim'de seçim gerekmez, Paket'te gerekir",
  [uretimKutuSecimiGerekli(emir(null), u3t, "Kesim", stokK), uretimKutuSecimiGerekli(emir(null), u3t, "Paket", stokK)], [null, { hammaddeler: [{ id: "kutu", ad: "KUTU", renkler: ["NEW DIAMOND", "Kraft"] }],
    secenekler: [{ deger: "r-nd", renkId: "r-nd", ad: "NEW DIAMOND", etiket: "NEW DIAMOND" }, { deger: "r-kr1", renkId: "r-kr1", ad: "Kraft", etiket: "Kraft (kayıt r-kr1)" },
      { deger: "r-kr2", renkId: "r-kr2", ad: "Kraft", etiket: "Kraft (kayıt r-kr2)" }] }]);
bekle("B3 kutu rengi ya da bilinçli kutusuz seçilmişse gerekmez", [uretimKutuSecimiGerekli(emir({ renk: "Kraft" }), u3t, "Paket", stok), uretimKutuSecimiGerekli(emir({ kutusuz: true }), u3t, "Paket", stok)], [null, null]);
bekle("B4 kullanılmaz kutu hücresi (kutusuz satılan renk) seçim istemez", uretimKutuSecimiGerekli(emir(null), { ...u3, recete: [...u3.recete, { ...kutuS("k3", "Beyaz", { eklemeId: "k" }), renk: "", miktar: 0, kullanilmaz: true }] }, "Paket", stok), null);
bekle("B5 kutusuz emirde değişken kutu satırı atlanır; sabit ambalaj ve öteki satırlar atlanmaz",
  [ambalajKutusuzSatirMi(kutuS("k2", "Beyaz"), emir({ kutusuz: true }), stok), ambalajKutusuzSatirMi({ ...kutuS("k2", "Beyaz"), ambalajDegisken: false }, emir({ kutusuz: true }), stok),
   ambalajKutusuzSatirMi(sat("s2", "Beyaz", "sunger"), emir({ kutusuz: true }), stok), ambalajKutusuzSatirMi(kutuS("k2", "Beyaz"), emir(null), stok)], [true, false, false, false]);
const sip = (amb) => ({ id: "sp", kalemler: [{ id: "kl", urunId: "u3", renk: "Beyaz", beden: "40", miktar: 5, ...(amb ? { ambalaj: amb } : {}) }] });
const ihtiyac = (amb) => siparisHammaddeIhtiyaci(sip(amb), [...stok, u3t], [], []).kalemler.filter((x) => x.hammaddeUrunId === "kutu").map((x) => `${x.renk}:${x.gereken}`);
bekle("B6 sipariş ihtiyacı: kutusuz kalemde kutu ihtiyacı YOK; renk seçili kalemde o renk", [ihtiyac({ kutusuz: true }), ihtiyac({ renk: "Kraft" })], [[], ["Kraft:5"]]);
bekle("B7 seçici değeri sabit", AMBALAJ_KUTUSUZ, "__kutusuz__");
// v1.744.108 — İşi Ver otomatik kutu yazmaz; teslim kapısı bütün ekranlarda aynı
bekle("B8 iş verirken: seçimsiz emirde kutu satırı ATLANIR; renk / kutusuz seçiliyse ya da kutu değilse atlanmaz",
  [isVermedeKutuAtlanirMi(kutuS("k2", "Beyaz"), emir(null), stok), isVermedeKutuAtlanirMi(kutuS("k2", "Beyaz"), emir({ renk: "Kraft" }), stok),
   isVermedeKutuAtlanirMi(kutuS("k2", "Beyaz"), emir({ kutusuz: true }), stok), isVermedeKutuAtlanirMi(sat("s2", "Beyaz", "sunger"), emir(null), stok)], [true, false, false, false]);
const st3 = [...stok, u3t];
bekle("B9 teslim kapısı: seçimsiz Paket işi eksik; Kesim işi, seçilmiş emir, kutusuz emir eksik değil",
  [!!teslimKutuSecimiEksik(emir(null), "Paket", { id: "a" }, st3), teslimKutuSecimiEksik(emir(null), "Kesim", { id: "a" }, st3),
   teslimKutuSecimiEksik(emir({ renk: "Kraft" }), "Paket", { id: "a" }, st3), teslimKutuSecimiEksik(emir({ kutusuz: true }), "Paket", { id: "a" }, st3)], [true, null, null, null]);
bekle("B10 tamir işi: kutu seçilmemişse (yalnız sünger) kutu aranmaz; kutu seçiliyse aranır",
  [teslimKutuSecimiEksik(emir(null), "Paket", { tamirMi: true, tamirHammaddeler: ["sunger"] }, st3), !!teslimKutuSecimiEksik(emir(null), "Paket", { tamirMi: true, tamirHammaddeler: ["kutu"] }, st3)], [null, true]);
bekle("B11 ileti emri, adımı ve kutuyu söyler", teslimKutuEksikIletisi({ siparisNo: "U-1" }, "Paket", { hammaddeler: [{ ad: "KUTU" }] }),
  'Teslim kaydedilmedi — "U-1" üretiminde "Paket" adımında kutu seçilmemiş (KUTU). Üretim kartında kutu rengini ya da "Kutusuz"u seçin.');
process.exit(hata);
