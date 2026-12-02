// BİRİM TESTİ — REÇETE SATIRINDA RENK KİMLİĞİ: YENİ RENK, KOPYA, AD DEĞİŞİKLİĞİ, RENKSİZ / STANDART (v1.744.96, AÇIK-7)
//
// Kullanıcı (2 Aralık): "Yeni renk ekleme ve reçete kopyalama hatalarını ayrı geliştirme dalında düzeltip sına. Renk adı değişikliğinde
// kimlik korunmalı; yeni renge kopyalanan satır yeni rengin kimliğini taşımalı. Renksiz ile Standart ayrımını açık tut."
// Canlı bulgu (119 / 120): Deneme Ürün'e 1047 - BEJ NAPA ve 1069 - Haki Napa eklenince DENEME HAMMADDE satırı Bordo Süet satırından
// kopyalandı; ad "Standart" oldu ama renk kimliği Bej'de kaldı. Bu test aynı kurguyu yeniden kurar.
const { yeniRenkReceteSatirlari, hammaddeOtomatikRengi, receteSatirKimlikTemizle, receteKimlikleriniYaz, kimlikDeposuKur, stokV2AktifAyarla, renkAdVaryantReceteUygula, mamulRenkKodlamaPlani } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};
const kim = (r) => `${r.mamulRenk}/${r.mamulRenkId || "-"} · ${r.renk}/${r.renkId || "-"}`;

console.log("receteSatirKimlikTemizle (saf)");
const kaynak = { mamulRenk: "1009 - Bordo Süet", mamulRenkId: "r-bordo", renk: "Bej", renkId: "r-bej", beden: "Standart", mamulBeden: "Tüm Bedenler" };
bekle("yeni mamul rengi + hammadde \"Standart\": mamul ve hammadde kimliği TAŞINMAZ",
  kim(receteSatirKimlikTemizle(kaynak, { ...kaynak, mamulRenk: "1047 - BEJ NAPA", renk: "Standart" })), "1047 - BEJ NAPA/- · Standart/-");
bekle("yeni mamul rengi + hammadde aynı gerçek renk (sabit malzeme): hammadde kimliği KALIR, mamul kimliği taşınmaz",
  kim(receteSatirKimlikTemizle(kaynak, { ...kaynak, mamulRenk: "1047 - BEJ NAPA" })), "1047 - BEJ NAPA/- · Bej/r-bej");
bekle("hammadde rengi başka gerçek renk: eski kimlik taşınmaz (kayıtta yeni adın kaydı yazılır)",
  kim(receteSatirKimlikTemizle(kaynak, { ...kaynak, renk: "Siyah" })), "1009 - Bordo Süet/r-bordo · Siyah/-");
bekle("hiçbir ad değişmediyse kimlikler aynen", kim(receteSatirKimlikTemizle(kaynak, { ...kaynak, miktar: 3 })), "1009 - Bordo Süet/r-bordo · Bej/r-bej");
bekle("kaynak \"Standart\" + gerçek Standart kaydı, kopyada ad AYNI: bağ TAŞINIR (yalnız adı \"Standart\" diye silinmez — v1.744.98)",
  kim(receteSatirKimlikTemizle({ ...kaynak, renk: "Standart", renkId: "r-standart" }, { ...kaynak, renk: "Standart", renkId: "r-standart", mamulRenk: "X" })), "X/- · Standart/r-standart");

console.log("Yeni mamul rengi (yeniRenkReceteSatirlari) — canlı kurgu");
const hammadde = { id: "dh", ad: "DENEME HAMMADDE", kategori: "Hammadde", variants: [{ renk: "Bej", beden: "" }, { renk: "Standart", beden: "" }] };
const recete = [
  { id: "s-bordo", mamulRenk: "1009 - Bordo Süet", mamulRenkId: "r-bordo", mamulBeden: "Tüm Bedenler", hammaddeUrunId: "dh", hammaddeAd: "DENEME HAMMADDE", renk: "Bej", renkId: "r-bej", beden: "Standart", miktar: 1, proses: "Kesim" },
  { id: "s-siyah", mamulRenk: "1068 - Siyah", mamulRenkId: "r-siyah", mamulBeden: "Tüm Bedenler", hammaddeUrunId: "dh", hammaddeAd: "DENEME HAMMADDE", renk: "Standart", beden: "Standart", miktar: 1, proses: "Kesim" },
];
const urun = { id: "du", ad: "Deneme Ürün", kategori: "Mamul", variants: [], recete };
const y = yeniRenkReceteSatirlari(urun, "1047 - BEJ NAPA", [hammadde, urun]);
// v1.744.100 (kullanıcı, 2 Aralık: "otomatik renksiz ile eşleşmemeli, uyarı verip boş kalmalı; yeni hammadde eklediğimdeki gibi"):
// DENEME HAMMADDE'nin gerçek rengi (Bej) var; bilinmeyen mamul rengi artık renksize bağlanmaz — satır açılmaz, grup "eşleştirin" listesinde.
bekle("1047 satırı AÇILMAZ (eski: kural (3) \"Standart\"); DENEME HAMMADDE boş grup — matriste \"eşleştir…\" + uyarı", [y.satirlar.length, y.bosGruplar], [0, ["DENEME HAMMADDE"]]);
// Kopyalanan satırın kimlik temizliği (Bordo Süet satırının Bej / Bordo kimliği taşınmaz) yukarıdaki saf testlerde ve aşağıda (A7 kaynağı
// renksiz hammaddede) sınanıyor; bu kurguda satır artık hiç açılmıyor.

console.log("Kayıt katmanı (receteKimlikleriniYaz)");
stokV2AktifAyarla(true);
kimlikDeposuKur(
  [{ id: "v-bej", urun_id: "dh", renk_id: "r-bej" }, { id: "v-rs", urun_id: "dh", renk_id: null }, { id: "v-siyah-h", urun_id: "dh", renk_id: "r-siyah" },
    { id: "m-bordo", urun_id: "du", renk_id: "r-bordo" }, { id: "m-siyah", urun_id: "du", renk_id: "r-siyah" }, { id: "m-napa", urun_id: "du", renk_id: "r-napa" }],
  [{ id: "r-bej", ad: "Bej", tur: "renk" }, { id: "r-bordo", ad: "1009 - Bordo Süet", tur: "model" }, { id: "r-siyah", ad: "1068 - Siyah", tur: "model" },
    { id: "r-napa", ad: "1047 - BEJ NAPA", tur: "model" }, { id: "r-standart", ad: "Standart", tur: "renk" }],
  []);
const hm = { id: "dh", ad: "DENEME HAMMADDE", olcuTipi: "Beden", variants: [] };
const st = (rec) => [hm, { id: "du", ad: "Deneme Ürün", olcuTipi: "Beden", recete: rec }];
const kaydet = (eski, yeni, tanimlar) => receteKimlikleriniYaz(st(eski), st(yeni), tanimlar || null).liste[1].recete.map(kim);
// Canlıdaki bozuk kopya (yeni satır, kimliksiz değil — Bej kimliğiyle) kayda gelirse:
const bozukKopya = { id: "s-napa", mamulRenk: "1047 - BEJ NAPA", mamulRenkId: "r-bordo", mamulBeden: "Tüm Bedenler", hammaddeUrunId: "dh", renk: "Standart", renkId: "r-bej", beden: "Standart", miktar: 1, proses: "Kesim" };
bekle("YENİ satır, ad \"Standart\" + eski kimlik (r-bej): kimlik SİLİNİR; mamul kimliği yeni rengin kaydı (r-napa) — yeni renge kopyalanan satır yeni rengin kimliğini taşır",
  kaydet(recete, [...recete, bozukKopya])[2], "1047 - BEJ NAPA/r-napa · Standart/-");
bekle("uçtan uca: kullanıcı boş hücrede \"Renksiz\"i ELLE seçti (kimliksiz Standart) → kayıt: mamul kimliği r-napa, renksiz (kimliksiz)",
  kaydet(recete, [...recete, { ...recete[1], id: "s-yeni", mamulRenk: "1047 - BEJ NAPA", mamulRenkId: undefined }])[2], "1047 - BEJ NAPA/r-napa · Standart/-");
const eskiStd = { id: "s-eski", mamulRenk: "1068 - Siyah", mamulBeden: "Tüm Bedenler", hammaddeUrunId: "dh", renk: "Standart", renkId: "r-standart", beden: "Standart", miktar: 2, proses: "Kalfa" };
bekle("DEĞİŞMEYEN eski satır (canlıdaki 89 satır gibi: \"Standart\" + gerçek Standart kaydı): AYNEN kalır — mevcut veri değişmez",
  kaydet([...recete, eskiStd], [...recete, eskiStd, { ...bozukKopya, id: "s-x" }])[2], "1068 - Siyah/- · Standart/r-standart");
bekle("eski satırda yalnız MİKTAR değişti: dokunulmaz", kaydet([...recete, eskiStd], [...recete, { ...eskiStd, miktar: 9 }])[2], "1068 - Siyah/- · Standart/r-standart");
bekle("eski satırda hücre Bej → \"Standart\" yapıldı (kimlik Bej'de kaldı): kimlik SİLİNİR (renksiz)",
  kaydet(recete, [{ ...recete[0], renk: "Standart" }, recete[1]])[0], "1009 - Bordo Süet/r-bordo · Standart/-");
bekle("eski satırda hücre \"Standart\" → Bej yapıldı: Bej'in kaydı yazılır",
  kaydet(recete, [recete[0], { ...recete[1], renk: "Bej" }])[1], "1068 - Siyah/r-siyah · Bej/r-bej");
bekle("Tanımlar'da gerçek \"Standart\" kaydı olsa da yeni renksiz satır ona BAĞLANMAZ",
  kaydet(recete, [...recete, { ...bozukKopya, id: "s-z", renkId: undefined }])[2], "1047 - BEJ NAPA/r-napa · Standart/-");
// RENK ADI DEĞİŞİKLİĞİ: Tanımlar'da r-bej'in adı "Krem" oldu; satır adı yeni ada çevrildi, kimlik aynı.
bekle("RENK ADI DEĞİŞİKLİĞİ (Bej → Krem, aynı kayıt): kimlik KORUNUR",
  kaydet(recete, [{ ...recete[0], renk: "Krem" }, recete[1]], { renkler: [{ id: "r-bej", ad: "Krem" }] })[0], "1009 - Bordo Süet/r-bordo · Krem/r-bej");

// AYNI KAYITTA AÇILAN MODEL RENGİ: kayıt sunucu deposunda ve Tanımlar'da henüz yok; ürünün KENDİ yeni varyantı kimliği taşıyor.
const yeniVaryantli = [hm, { id: "du", ad: "Deneme Ürün", olcuTipi: "Beden", variants: [{ renk: "1068 - Siyah", renkId: "r-siyah", beden: "40" }, { renk: "1099 - Haki Napa", renkId: "kombi-yeni", beden: "40" }],
  recete: [...recete, { ...bozukKopya, id: "s-haki", mamulRenk: "1099 - Haki Napa" }] }];
bekle("aynı kayıtta açılan model rengi (depoda / Tanımlar'da yok): mamul kimliği ürünün KENDİ yeni varyantından (kombi-yeni)",
  kim(receteKimlikleriniYaz(st(recete), yeniVaryantli, null).liste[1].recete[2]), "1099 - Haki Napa/kombi-yeni · Standart/-");
const iki = [hm, { ...yeniVaryantli[1], variants: [...yeniVaryantli[1].variants, { renk: "1099 - Haki Napa", renkId: "kombi-baska", beden: "41" }] }];
bekle("ürünün varyantlarında aynı adla İKİ kimlik varsa uydurulmaz (yazılmaz)",
  kim(receteKimlikleriniYaz(st(recete), iki, null).liste[1].recete[2]), "1099 - Haki Napa/- · Standart/-");
const plan = mamulRenkKodlamaPlani({ renkler: [{ id: "r-haki", ad: "Haki Napa", kod: "40" }], renkKombinasyonlari: [{ id: "k-1050", kod: "1050", renkIdler: ["r-bej"] }] }, ["Haki Napa"], { uidUret: (o) => `${o}-yeni` });
bekle("083 model rengi planı açtığı kaydın kimliğini döndürür (etiket → kimlik)", [plan.etiketler["Haki Napa"], plan.kimlikler["Haki Napa"]], ["1051 - Haki Napa", "kombi-yeni"]);

console.log("RENKSİZ ile GERÇEK \"Standart\" KAYDI ayrımı (v1.744.98)");
// Kullanıcı: "Tanımlar'daki gerçek Standart rengi ile renksiz seçiminin ayrımını netleştir: gerçek bir renk kaydının yalnız adı Standart olduğu
// için bağı silinmemeli. Bu ayrımın testini rapora ekle." (r-standart: Tanımlar'da adı "Standart" olan gerçek kayıt; depoda da var.)
const yeniSatir = (id, renkId) => ({ ...bozukKopya, id, renk: "Standart", ...(renkId === undefined ? {} : { renkId }) });
const yeniSatirKimliksiz = (id) => { const x = { ...bozukKopya, id, renk: "Standart" }; delete x.renkId; return x; };
bekle("A1 · YENİ satır \"Standart\" + gerçek Standart KAYDI (r-standart): bağ KORUNUR",
  kaydet(recete, [...recete, yeniSatir("a1", "r-standart")])[2], "1047 - BEJ NAPA/r-napa · Standart/r-standart");
bekle("A2 · YENİ satır \"Standart\" + BAŞKA renk kaydı (Bej): ÇELİŞKİ — bağ SİLİNİR (renksiz)",
  kaydet(recete, [...recete, yeniSatir("a2", "r-bej")])[2], "1047 - BEJ NAPA/r-napa · Standart/-");
bekle("A3 · YENİ satır \"Standart\", kimlik YOK: renksiz kalır — Tanımlar'daki \"Standart\" kaydına ad aramasıyla BAĞLANMAZ",
  kaydet(recete, [...recete, yeniSatirKimliksiz("a3")])[2], "1047 - BEJ NAPA/r-napa · Standart/-");
bekle("A4 · YENİ satır \"Standart\" + kaydı OKUNAMAYAN kimlik: çelişki kanıtlanamaz — dokunulmaz (tahmin yok)",
  kaydet(recete, [...recete, yeniSatir("a4", "r-bilinmiyor")])[2], "1047 - BEJ NAPA/r-napa · Standart/r-bilinmiyor");
bekle("A5 · eski satırda hücre Bej → \"Standart\" ve kullanıcı gerçek Standart kaydını seçti (kimlik r-standart): bağ KORUNUR",
  kaydet(recete, [{ ...recete[0], renk: "Standart", renkId: "r-standart" }, recete[1]])[0], "1009 - Bordo Süet/r-bordo · Standart/r-standart");
bekle("A6 · gerçek Standart kaydı yalnız Tanımlar listesinde (depoda yok): adı \"Standart\" → bağ KORUNUR",
  receteKimlikleriniYaz(st(recete), st([...recete, yeniSatir("a6", "r-std2")]), { renkler: [{ id: "r-std2", ad: "Standart" }] }).liste[1].recete.map(kim)[2],
  "1047 - BEJ NAPA/r-napa · Standart/r-std2");
const urunStd = { ...urun, recete: [{ ...recete[0], renk: "Standart", renkId: "r-standart" }, { ...recete[1], renk: "Standart", renkId: "r-standart" }] };
// A7 (v1.744.100): renkli hammaddede "hep Standart" kullanımı da yeni renge kendiliğinden geçmez (renksiz önerisi yok) — boş kalır.
bekle("A7 · yeni mamul rengi, kaynak satırlar gerçek Standart kaydına bağlı ama hammadde RENKLİ (Bej var): satır açılmaz, boş grup",
  (({ satirlar, bosGruplar }) => [satirlar.length, bosGruplar])(yeniRenkReceteSatirlari(urunStd, "1047 - BEJ NAPA", [hammadde, urunStd])), [0, ["DENEME HAMMADDE"]]);
const hRenksiz = { ...hammadde, variants: [{ renk: "Standart", beden: "" }] };
bekle("A7b · aynı kurgu, hammadde RENKSİZ (yalnız Standart): yeni satır renksiz açılır, gerçek Standart bağı TAŞINIR, mamul kimliği taşınmaz",
  yeniRenkReceteSatirlari(urunStd, "1047 - BEJ NAPA", [hRenksiz, urunStd]).satirlar.map(kim), ["1047 - BEJ NAPA/- · Standart/r-standart"]);

console.log("Yeni mamul rengi renkli hammaddede renksize KENDİLİĞİNDEN bağlanmaz (v1.744.100 — canlı: 1010 - Beyaz)");
{
  // Ekran görüntüsündeki kurgu: 1007 Bej→Bej, 1009 Bordo Süet→Bej, 1047/1068/1069 → Standart; yeni renk 1010 - Beyaz.
  const sat = (id, mr, renk) => ({ id, mamulRenk: mr, mamulBeden: "Tüm Bedenler", hammaddeUrunId: "dh", hammaddeAd: "DENEME HAMMADDE", renk, beden: "Standart", miktar: 1, proses: "Kesim" });
  const rec = [sat("b1", "1007 - Bej", "Bej"), sat("b2", "1009 - Bordo Süet", "Bej"), sat("b3", "1047 - BEJ NAPA", "Standart"), sat("b4", "1068 - Siyah", "Standart"), sat("b5", "1069 - Haki Napa", "Standart")];
  const u = { id: "du", ad: "Deneme Ürün", kategori: "Mamul", variants: [], recete: rec };
  // Başka üründe "Beyaz" mamule renksiz bir malzeme (Jut) ve DENEME HAMMADDE Standart bağlanmış: geçmiş renksiz ÖNERMEMELİ.
  const baska = { id: "bu", ad: "Başka", variants: [], recete: [{ mamulRenk: "Beyaz", hammaddeUrunId: "dh", renk: "Standart", eklemeTarihi: "2026-11-01" }] };
  const yb = yeniRenkReceteSatirlari(u, "1010 - Beyaz", [hammadde, u, baska]);
  bekle("B1 · 1010 - Beyaz: DENEME HAMMADDE satırı açılmaz, \"eşleştirin\" uyarısında", [yb.satirlar.length, yb.bosGruplar], [0, ["DENEME HAMMADDE"]]);
  bekle("B2 · \"Reçeteye Ekle\" ile aynı kural (hammaddeOtomatikRengi): Beyaz → boş; aynı ad Bej → Bej; geçmişteki Beyaz→Standart önerilmez",
    [hammaddeOtomatikRengi(hammadde, "Beyaz", null, "Kesim").renk, hammaddeOtomatikRengi(hammadde, "Bej", null, "").renk], ["", "Bej"]);
  bekle("B3 · renksiz hammadde (yalnız Standart) değişmedi: Standart", hammaddeOtomatikRengi({ id: "j", variants: [{ renk: "Standart" }] }, "Beyaz", null, "").renk, "Standart");
  bekle("B4 · tek gerçek renkli hammadde (renksiz varyantı yok) değişmedi: o renk", hammaddeOtomatikRengi({ id: "k", variants: [{ renk: "New Diamond" }] }, "Beyaz", null, "").renk, "New Diamond");
  bekle("B5 · Bej + renksiz iki seçenektir: Beyaz Bej'e de bağlanmaz", hammaddeOtomatikRengi({ id: "k2", variants: [{ renk: "Bej" }, { renk: "" }] }, "Beyaz", null, "").renk, "");
  bekle("B6 · gerçek renk geçmişi hâlâ öneri (kırmızı): başka üründe Beyaz → DENEME HAMMADDE Bej",
    (({ renk, gecmis }) => [renk, gecmis])(hammaddeOtomatikRengi(hammadde, "Beyaz", new Map([["beyaz", [{ hammaddeId: "dh", renk: "Bej", tarih: "2026-11-01", proses: "" }]]]), "")), ["Bej", true]);
}

console.log("Renk adı değişikliği reçeteye uygulanırken (046 renkAdVaryantReceteUygula)");
const vr = renkAdVaryantReceteUygula([{ renk: "Bej", renkId: "r-bej", beden: "" }], [{ ...recete[0] }, { ...recete[1] }], { eskiEtiket: "Bej", yeniEtiket: "Krem", duz: true }, "r-bej");
bekle("kimlikle eşleşen satırın adı değişir, kimliği aynı; renksiz satıra dokunulmaz",
  (vr.recete || vr[1] || []).map((r) => `${r.renk}/${r.renkId || "-"}`), ["Krem/r-bej", "Standart/-"]);

kimlikDeposuKur(null, null, null);
stokV2AktifAyarla(false);
console.log(hata ? "── reçete renk kimliği testi KALDI ──" : "── reçete renk kimliği testi temiz ──");
process.exit(hata);
