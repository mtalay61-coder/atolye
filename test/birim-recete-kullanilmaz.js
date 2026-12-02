// BİRİM TESTİ — "BU RENKTE KULLANILMAZ" (v1.744.102, AÇIK-8; sunucu Paket R sürüm 16 / KR098 ile birlikte)
// Kullanıcı (2 Aralık): "Bilinçli 'bu renkte kullanılmaz' durumu gerekiyorsa bunu eksik eşleşmeden açıkça ayır; tahminle tüketim oluşturma.
// Elle verilmiş hammadde ve kısmi teslimde çift tüketim korumalarını sürdür. Mevcut elle seçimler korunsun."
const { receteKullanilmazUygula, RECETE_KULLANILMAZ, yeniRenkReceteSatirlari, eksikRenkEslesmeleri, stokDegisimSatirlari, recetedenSablonSatirlari,
  receteOnayDurumu, receteRenkKapsamEksikleri, uretimReceteRenkEksigi } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
const sat = (id, mr, h, renk, ek) => ({ id, eklemeId: `e-${h}`, mamulRenk: mr, mamulBeden: "Tüm Bedenler", hammaddeUrunId: h, hammaddeAd: h.toUpperCase(), renk, beden: "Standart", miktar: 2, proses: "Kesim", ...(ek || {}) });
const ozet = (r) => `${r.mamulRenk}|${r.hammaddeUrunId}|${r.renk}|${r.miktar}${r.kullanilmaz ? "|K" : ""}${r.renkId ? "|" + r.renkId : ""}`;

console.log("Normalleştirme (receteKullanilmazUygula)");
const kaynak = sat("s1", "Siyah", "dh", "Bej", { renkId: "r-bej", renkGecmisten: true, renkOnayli: true });
bekle("N1 seçici değeri → işaretli satır: renk boş, miktar 0, renk kimliği / geçmiş / onay işareti yok",
  receteKullanilmazUygula([{ ...kaynak, mamulRenk: "Beyaz", renk: RECETE_KULLANILMAZ }], []).map(ozet).concat(Object.keys(receteKullanilmazUygula([{ ...kaynak, renk: RECETE_KULLANILMAZ }], [])[0]).filter((k) => /renkId|renkGecmisten|renkOnayli/.test(k))),
  ["Beyaz|dh||0|K"]);
const k1 = { ...sat("k1", "Beyaz", "dh", "", { kullanilmaz: true }), miktar: 0 };
bekle("N2 işaretli satırda GERÇEK renk seçildi → işaret kalkar, miktar grubun tüketen satırından (uydurulmaz)",
  receteKullanilmazUygula([{ ...k1, renk: "Bej" }], [kaynak, k1]).map(ozet), ["Beyaz|dh|Bej|2"]);
bekle("N3 grupta tüketen satır yoksa miktar 0 kalır (onay \"miktarı girilmemiş\" der)",
  receteKullanilmazUygula([{ ...k1, renk: "Bej" }], [k1]).map(ozet), ["Beyaz|dh|Bej|0"]);
bekle("N4 işaretli satıra miktar yazılmaya çalışılırsa 0'da kalır (işaretli satır tüketmez)",
  receteKullanilmazUygula([{ ...k1, miktar: 5 }], [kaynak, k1]).map(ozet), ["Beyaz|dh||0|K"]);
bekle("N5 sıradan satıra dokunulmaz (Renksiz seçimi işaret değildir: tüketir)",
  receteKullanilmazUygula([{ ...kaynak, renk: "Standart" }], []).map(ozet), ["Siyah|dh|Standart|2|r-bej"]);

console.log("Yayılmama — yeni renk / eksik eşleşme / şablon");
const hammadde = { id: "dh", ad: "DH", kategori: "Hammadde", variants: [{ renk: "Bej" }, { renk: "Standart" }] };
const astar = { id: "as", ad: "AS", kategori: "Hammadde", variants: [{ renk: "Siyah" }, { renk: "Beyaz" }, { renk: "Mavi" }] };
// Siyah: DH Bej; Beyaz: DH KULLANILMAZ (elle karar); AS her renkte aynı adlı renk
const kaynakTemiz = sat("s1", "Siyah", "dh", "Bej", { renkId: "r-bej" });
const rec = [kaynakTemiz, k1, sat("a1", "Siyah", "as", "Siyah"), sat("a2", "Beyaz", "as", "Beyaz")];
const urun = { id: "u", ad: "U", kategori: "Mamul", variants: ["Siyah", "Beyaz", "Mavi"].map((renk) => ({ renk, beden: "40" })), recete: rec };
const y = yeniRenkReceteSatirlari(urun, "Mavi", [hammadde, astar, urun]);
bekle("Y1 yeni renk (Mavi): DH için \"kullanılmaz\" kararı KOPYALANMAZ — boş kalır; AS adla Mavi", [y.satirlar.map(ozet), y.bosGruplar], [["Mavi|as|Mavi|2"], ["DH"]]);
const yalnizK = { ...urun, recete: [{ ...k1, mamulRenk: "Siyah" }, { ...k1, id: "k2" }] };
bekle("Y2 grubun bütün satırları kullanılmaz → yeni renk boş (karar kullanıcıda)", yeniRenkReceteSatirlari(yalnizK, "Mavi", [hammadde, yalnizK]).bosGruplar, ["DH"]);
bekle("Y3 eksik eşleşmeleri doldur: kullanılmaz hücre EKSİK sayılmaz (Beyaz için satır açılmaz), Mavi için DH boş",
  (({ satirlar, bosSayisi }) => [satirlar.filter((r) => r.mamulRenk === "Beyaz").length, bosSayisi])(eksikRenkEslesmeleri(urun, [hammadde, astar, urun])), [0, 1]);
bekle("Y4 şablona kullanılmaz satırı girmez", recetedenSablonSatirlari([{ ...k1, mamulRenk: "Siyah" }, kaynak], urun.variants).satirlar.some((r) => r.renk === "" ), false);

console.log("Stok değişimi — karar korunur");
const yeniH = { id: "dh2", ad: "DH2", kategori: "Hammadde", variants: [{ renk: "Bej" }, { renk: "Beyaz" }] };
const sd = stokDegisimSatirlari([kaynak, k1], yeniH, [yeniH, urun], () => ["40"]);
bekle("S1 kullanılmaz satır yeni stokta da kullanılmaz (renk çözülmez, miktar 0); tüketen satır kuralla çözülür",
  sd.satirlar.map(ozet).sort(), ["Beyaz|dh2||0|K", "Siyah|dh2|Bej|2|r-bej"].sort());

console.log("Onay ve açılış");
const tam = { ...urun, variants: ["Siyah", "Beyaz"].map((renk) => ({ renk, beden: "40" })), recete: rec };
bekle("O1 kullanılmaz hücre kapsar: renk kapsam eksiği yok", receteRenkKapsamEksikleri(tam, [hammadde, astar]), []);
bekle("O2 miktarı 0 olan kullanılmaz satır \"miktarı girilmemiş\" sayılmaz → reçete onaylanabilir (onaysız, eksik değil)", receteOnayDurumu(tam, [hammadde, astar]).durum, "onaysiz");
const eksik = { ...tam, recete: rec.filter((r) => r.id !== "k1") };
bekle("O3 aynı hücre BOŞ ise eksik: \"DH (Kesim): Beyaz rengi tanımsız\"", receteOnayDurumu(eksik, [hammadde, astar]).eksikler, ["DH (Kesim): Beyaz rengi tanımsız"]);
bekle("O4 açılış: Beyaz'da yalnız kullanılmaz + tüketen satırlar → engel yok (sunucu KR095 ile aynı sayım)", uretimReceteRenkEksigi(tam, "Beyaz", null, [hammadde, astar]), null);
process.exit(hata);
