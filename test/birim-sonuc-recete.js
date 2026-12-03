// BİRİM TESTİ — SİPARİŞ REÇETESİ: SONUÇ REÇETESİ ÇEKİRDEĞİ (145 tasarımı, Aşama 1; src/056-siparis-recete.jsx)
// Kullanıcı (3 Aralık): "Standart reçete + sipariş değişiklikleri + üretime bağlanınca sabitlenen reçete … MRP, rezervasyon ve tüketim aynı
// sonuç reçetesini kullanacak." · "MRP'de planlanmamış miktarla üretime bağlanan miktarın iki kez sayılmadığını; kısmi planlama ve sipariş
// değişikliğinde mevcut emrin sabit reçetesinin korunmasını test et." · "Sipariş değiştiğinde o MRP güncel olsun, üretim emrini beklemeye
// gerek yok." · O12: "Ambalaj değiştirilmezse standart reçetedeki renkler kullanılır … Eksik veya geçersiz durumda sipariş onayı durur."
const crypto = require("crypto");
const E = require("./erp.cjs");
const { srecSha256, srecOzet, srecBedenSonucu, srecKalemSonucu, srecDegisiklikHatalari, srecSiparisOnayKapisi, srecSabitle,
  srecEmirBaslamisMi, srecYenidenSabitlenebilirMi, srecSiparisIhtiyaci, srecSayiMetni, srecIzinliRenkler } = E;

let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};
const kopya = (x) => JSON.parse(JSON.stringify(x));

// ---- KURGU: 26160 D · 1053 Bej (r-bej) ve Siyah (r-siyah), bedenler 36–40 -----------------------------------
const BEDEN = ["o36", "o37", "o38", "o39", "o40"];
const hammaddeler = [
  { id: "h-deri", ad: "Deri Floter", birimId: "b-m2" },
  { id: "h-bag", ad: "Bağcık", birimId: "b-adet" },
  { id: "h-yassi", ad: "Yassı Bağcık", birimId: "b-adet" },
  { id: "h-toka", ad: "Toka", birimId: "b-adet" },
  { id: "h-etiket", ad: "Müşteri Etiketi X", birimId: "b-adet" },
  { id: "h-kutu", ad: "Kutu", birimId: "b-adet", ambalaj: true, siparisteDegisen: true, sipariseCikarilabilir: true },
  { id: "h-pelur", ad: "Pelur", birimId: "b-adet", ambalaj: true, siparisteDegisen: true },
  { id: "h-koli", ad: "Koli", birimId: "b-adet", ambalaj: true, siparisteDegisen: true },
];
const V = (id, hammaddeId, renkId, renkAd, olcuId, aktif = true) => ({ id, hammaddeId, renkId, renkAd, olcuId, aktif });
const varyantlar = [
  V("v-deri-bej", "h-deri", "r-bej", "Bej", ""), V("v-deri-siyah", "h-deri", "r-siyah", "Siyah", ""),
  V("v-bag-s100", "h-bag", "r-siyah", "Siyah", "o-100"), V("v-bag-s120", "h-bag", "r-siyah", "Siyah", "o-120"),
  V("v-bag-k100", "h-bag", "r-kahve", "Kahve", "o-100"), V("v-bag-k120", "h-bag", "r-kahve", "Kahve", "o-120"),
  V("v-yassi-k120", "h-yassi", "r-kahve", "Kahve", "o-120"),
  V("v-toka", "h-toka", "r-altin", "Altın", ""),
  V("v-etiket", "h-etiket", "", "", ""),   // renksiz / ölçüsüz
  V("v-kutu-nd-k", "h-kutu", "r-nd", "New Dıamond", "o-kk"), V("v-kutu-nd-b", "h-kutu", "r-nd", "New Dıamond", "o-kb"),
  V("v-kutu-ta-k", "h-kutu", "r-tanca", "Tanca", "o-kk"), V("v-kutu-ta-b", "h-kutu", "r-tanca", "Tanca", "o-kb"),
  V("v-kutu-sk-k", "h-kutu", "r-skutu", "Siyah Kutu", "o-kk"),
  V("v-pelur-nd", "h-pelur", "r-nd", "New Dıamond", ""), V("v-pelur-ta", "h-pelur", "r-tanca", "Tanca", ""),
  V("v-koli-ta", "h-koli", "r-tanca", "Tanca", "o-12"), V("v-koli-kr", "h-koli", "r-kraft", "Kraft", "o-12"),
];
const katalog = { hammaddeler, varyantlar, urunProsesleri: { "u-26160": ["Kesim", "Saya", "Montaj", "Paketleme"] } };
const S = (id, mamulRenkId, mamulOlcuId, hammaddeUrunId, renkId, olcuId, miktar, proses, ek) => ({ id, mamulRenkId, mamulRenk: mamulRenkId,
  mamulBeden: mamulOlcuId ? mamulOlcuId.slice(1) : "Tüm Bedenler", mamulOlcuId: mamulOlcuId || undefined,
  hammaddeUrunId, renkId, olcuId, miktar, proses, eklemeId: `e-${hammaddeUrunId}`, ...(ek || {}) });
const standart = [
  S("s-deri", "r-bej", null, "h-deri", "r-bej", "", 0.18, "Kesim"),
  S("s-bag36", "r-bej", "o36", "h-bag", "r-siyah", "o-100", 2, "Saya"), S("s-bag37", "r-bej", "o37", "h-bag", "r-siyah", "o-100", 2, "Saya"),
  S("s-bag38", "r-bej", "o38", "h-bag", "r-siyah", "o-120", 2, "Saya"), S("s-bag39", "r-bej", "o39", "h-bag", "r-siyah", "o-120", 2, "Saya"),
  S("s-bag40", "r-bej", "o40", "h-bag", "r-siyah", "o-120", 2, "Saya"),
  S("s-toka", "r-bej", null, "h-toka", "r-altin", "", 2, "Montaj"),
  S("s-kutu36", "r-bej", "o36", "h-kutu", "r-nd", "o-kk", 1, "Paketleme", { ambalajDegisken: true, ambalajSecenekleri: ["New Dıamond"] }),
  S("s-kutu37", "r-bej", "o37", "h-kutu", "r-nd", "o-kk", 1, "Paketleme", { ambalajDegisken: true, ambalajSecenekleri: ["New Dıamond"] }),
  ...["o38", "o39", "o40"].map((o) => S(`s-kutu${o.slice(1)}`, "r-bej", o, "h-kutu", "r-nd", "o-kb", 1, "Paketleme", { ambalajDegisken: true, ambalajSecenekleri: ["New Dıamond"] })),
  S("s-pelur", "r-bej", null, "h-pelur", "r-nd", "", 2, "Paketleme", { ambalajDegisken: true }),
  S("s-koli", "r-bej", null, "h-koli", "r-tanca", "o-12", 0.084, "Paketleme", { ambalajDegisken: true }),
  // Siyah: deri siyah; kutu yalnız "Siyah Kutu" izinli (kimlikli liste); koli AÇIKÇA SABİT satır (142 D8)
  S("s-deri-s", "r-siyah", null, "h-deri", "r-siyah", "", 0.18, "Kesim"),
  S("s-kutu-s", "r-siyah", null, "h-kutu", "r-skutu", "o-kk", 1, "Paketleme", { ambalajDegisken: true, ambalajSecenekRenkIdleri: ["r-skutu"] }),
  S("s-koli-s", "r-siyah", null, "h-koli", "r-tanca", "o-12", 0.084, "Paketleme", { ambalajDegisken: false }),
];
const BEJ = { urunId: "u-26160", renkId: "r-bej" }, SIYAH = { urunId: "u-26160", renkId: "r-siyah" };
const g = (kalem, degisiklikler, siparisGeneli) => ({ standart, kalem, degisiklikler: degisiklikler || [], siparisGeneli: siparisGeneli || [], katalog });
const ozetSatir = (r) => `${r.id}|${r.durum}|${r.varyantId}|${srecSayiMetni(r.miktar)}`;
const bedenSatirlari = (sonuc, o) => sonuc.satirlar.filter((r) => r.mamulOlcuId === o).map(ozetSatir);

console.log("Özet (SHA-256) ve sayı biçimi");
bekle("H1 SHA-256 boş metin ve \"abc\" (FIPS 180-4 bilinen değerler)", [srecSha256(""), srecSha256("abc")],
  ["e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"]);
const tr = "Dıamond · Ğüşİöç · 0,084 \u001f\n";
bekle("H2 Türkçe / çok baytlı metin Node crypto ile aynı", srecSha256(tr), crypto.createHash("sha256").update(tr, "utf8").digest("hex"));
bekle("H3 sayı biçimi: 6 ondalık, sondaki sıfır yok", ["0.084", "2", "0.18", "0.333333", "0"].join(), [0.084, 2.0, 0.18, 1 / 3, -0.0000001].map(srecSayiMetni).join());

console.log("Değişikliksiz kalem = standart reçete");
const d0 = srecKalemSonucu(g(BEJ), BEDEN);
bekle("D1 Bej 36: deri, bağcık 100 Siyah, toka, kutu küçük ND, pelur ND, koli Tanca — hepsi standart, etkin",
  bedenSatirlari(d0, "o36"), ["s-bag36@o36|etkin|v-bag-s100|2", "s-deri@o36|etkin|v-deri-bej|0.18", "s-koli@o36|etkin|v-koli-ta|0.084", "s-kutu36@o36|etkin|v-kutu-nd-k|1", "s-pelur@o36|etkin|v-pelur-nd|2", "s-toka@o36|etkin|v-toka|2"]);
bekle("D2 hata yok, 5 beden × 6 satır", [d0.hatalar, d0.satirlar.length], [[], 30]);
bekle("D3 girdi sırası özeti değiştirmez", srecKalemSonucu({ ...g(BEJ), standart: [...standart].reverse() }, [...BEDEN].reverse()).ozet, d0.ozet);

console.log("Örnek 1 — aksesuar kaldırma (Toka)");
const kaldir = [{ id: "d-toka", islem: "kaldir", hedefSatirId: "s-toka" }];
const d1 = srecKalemSonucu(g(BEJ, kaldir), BEDEN);
bekle("K1 toka her bedende \"kaldirildi\", miktar 0, kaynak kalem, iz olarak duruyor",
  d1.satirlar.filter((r) => r.standartSatirId === "s-toka").map((r) => `${r.id}|${r.durum}|${r.kaynak}|${r.miktar}`),
  BEDEN.map((o) => `s-toka~d-toka@${o}|kaldirildi|kalem|0`));
bekle("K2 standart reçete değişmedi (yalnız bu sipariş)", standart.find((r) => r.id === "s-toka").miktar, 2);
bekle("K3 özet değişti", d1.ozet !== d0.ozet, true);

console.log("Örnek 2 — bağcık değiştirme (ölçü bedene göre korunur)");
const bagcik = [
  ...["36", "37"].map((b) => ({ id: `d-bag${b}`, islem: "degistir", hedefSatirId: `s-bag${b}`, varyantId: "v-bag-k100" })),
  ...["38", "39", "40"].map((b) => ({ id: `d-bag${b}`, islem: "degistir", hedefSatirId: `s-bag${b}`, varyantId: "v-bag-k120" })),
];
const d2 = srecKalemSonucu(g(BEJ, bagcik), BEDEN);
bekle("B1 36 → Kahve 100, 40 → Kahve 120; miktar standarttan (2)",
  d2.satirlar.filter((r) => r.hammaddeUrunId === "h-bag").map(ozetSatir).filter((x) => /@o3[6]|@o40/.test(x)), ["s-bag36~d-bag36@o36|etkin|v-bag-k100|2", "s-bag40~d-bag40@o40|etkin|v-bag-k120|2"]);
bekle("B2 geçerli değişiklikte hata yok", [d2.hatalar, srecDegisiklikHatalari(g(BEJ, bagcik), BEDEN)], [[], []]);
const yassi = [{ id: "d-y36", islem: "degistir", hedefSatirId: "s-bag36", varyantId: "v-yassi-k100-yok" }, { id: "d-y38", islem: "degistir", hedefSatirId: "s-bag38", varyantId: "v-yassi-k120", miktar: 1.5 }];
bekle("B3 başka kart (Yassı): olmayan varyant reddedilir (ad benzerliğiyle eşleme yok); geçerli olan uygulanır, miktar açık",
  [srecDegisiklikHatalari(g(BEJ, yassi), BEDEN).map((h) => `${h.kod}|${h.ref}`), bedenSatirlari(srecKalemSonucu(g(BEJ, yassi), ["o38"]), "o38").filter((x) => x.includes("bag"))],
  [["VARYANT_YOK|d-y36"], ["s-bag38~d-y38@o38|etkin|v-yassi-k120|1.5"]]);
bekle("B4 geçersiz değişiklikte satır STANDART kalır (36 Siyah 100)", bedenSatirlari(srecKalemSonucu(g(BEJ, yassi), ["o36"]), "o36").filter((x) => x.includes("bag")), ["s-bag36@o36|etkin|v-bag-s100|2"]);

console.log("Örnek 3 — etiket ekleme (yalnız 38–40)");
const etiket = [{ id: "d-et", islem: "ekle", varyantId: "v-etiket", miktar: 1, birimId: "b-adet", proses: "Montaj", bedenOlcuIdleri: ["o38", "o39", "o40"] }];
const d3 = srecKalemSonucu(g(BEJ, etiket), BEDEN);
bekle("E1 38–40 etkin, 36–37 açık \"yok\" satırı (kapsam denetimi tahmin etmez)",
  d3.satirlar.filter((r) => r.hammaddeUrunId === "h-etiket").map((r) => `${r.id}|${r.durum}|${r.miktar}`),
  ["d-et@o36|yok|0", "d-et@o37|yok|0", "d-et@o38|etkin|1", "d-et@o39|etkin|1", "d-et@o40|etkin|1"]);
bekle("E2 renksiz / ölçüsüz varyant kimlikle çözülür", d3.satirlar.find((r) => r.id === "d-et@o38").varyantId, "v-etiket");

console.log("Örnek 4 — ambalaj: sipariş geneli + kalemde farklılaştırma");
bekle("A0 izinli liste: kartın ADLA listesi kartın kendi varyantlarında kimliğe çevrilir; kimlikli liste olduğu gibi",
  [srecIzinliRenkler(standart.find((r) => r.id === "s-kutu36"), katalog), srecIzinliRenkler(standart.find((r) => r.id === "s-kutu-s"), katalog), srecIzinliRenkler(standart.find((r) => r.id === "s-pelur"), katalog)],
  [["r-nd"], ["r-skutu"], null]);
const sipGeneli = [{ id: "sg-koli", hedefHammaddeId: "h-koli", renkId: "r-kraft" }, { id: "sg-pelur", hedefHammaddeId: "h-pelur", renkId: "r-tanca" }];
const a1 = srecKalemSonucu(g(BEJ, [], sipGeneli), ["o36"]);
bekle("A1 sipariş geneli Koli Kraft + Pelur Tanca → Bej'de uygulanır (kaynak siparis, ölçü korunur)",
  a1.satirlar.filter((r) => r.kaynak === "siparis").map((r) => `${r.id}|${r.varyantId}`), ["s-koli~sg-koli@o36|v-koli-kr", "s-pelur~sg-pelur@o36|v-pelur-ta"]);
const a2 = srecKalemSonucu(g(BEJ, [{ id: "ka-koli", islem: "ambalaj", hedefHammaddeId: "h-koli", renkId: "r-tanca" }], sipGeneli), ["o36"]);
bekle("A2 kalem seçimi sipariş genelinin önüne geçer (Koli Tanca, kaynak kalem); Pelur sipariş genelinde kalır",
  a2.satirlar.filter((r) => /koli|pelur/.test(r.id)).map((r) => `${r.id}|${r.kaynak}|${r.varyantId}`), ["s-koli~ka-koli@o36|kalem|v-koli-ta", "s-pelur~sg-pelur@o36|siparis|v-pelur-ta"]);
const kutuTanca = [{ id: "sg-kutu", hedefHammaddeId: "h-kutu", renkId: "r-tanca" }];
const a3 = srecKalemSonucu(g(BEJ, [], kutuTanca), ["o36"]);
bekle("A3 sipariş geneli Kutu Tanca, Bej'in izinli listesinde yok → satır STANDART kalır + \"kalemde seç\" hatası (başka renk seçilmez)",
  [a3.satirlar.find((r) => r.standartSatirId === "s-kutu36").varyantId, a3.hatalar.map((h) => `${h.kod}|${h.ref}`)], ["v-kutu-nd-k", ["AMBALAJ_IZINSIZ_KALEMDE_SEC|s-kutu36"]]);
const ndGenel = [{ id: "sg-kutu", hedefHammaddeId: "h-kutu", renkId: "r-nd" }, { id: "sg-koli", hedefHammaddeId: "h-koli", renkId: "r-kraft" }];
const a4 = srecKalemSonucu(g(SIYAH, [], ndGenel), ["o36"]);
bekle("A4 Siyah: sipariş geneli Kutu ND izinsiz → hata; Koli satırı AÇIKÇA SABİT → sipariş geneli uygulanmaz, hata değil (D8)",
  [a4.hatalar.map((h) => h.kod), a4.satirlar.find((r) => r.standartSatirId === "s-koli-s").varyantId], [["AMBALAJ_IZINSIZ_KALEMDE_SEC"], "v-koli-ta"]);
const a5 = srecKalemSonucu(g(SIYAH, [{ id: "ka-kutu", islem: "ambalaj", hedefHammaddeId: "h-kutu", renkId: "r-skutu" }], ndGenel), ["o36"]);
bekle("A5 kalemde \"Siyah Kutu\" seçilince hata kalkar", [a5.hatalar, a5.satirlar.find((r) => r.standartSatirId === "s-kutu-s").kaynak], [[], "kalem"]);
const a6 = srecKalemSonucu(g(BEJ, [], [{ id: "sg-kutu", hedefHammaddeId: "h-kutu", kullanilmaz: true }, { id: "sg-pelur", hedefHammaddeId: "h-pelur", kullanilmaz: true }]), ["o36"]);
bekle("A6 Kutusuz (kart çıkarılabilir) → kaldırıldı; Pelur çıkarılabilir değil → hata, satır standart",
  [a6.satirlar.filter((r) => /kutu|pelur/.test(r.id)).map((r) => `${r.standartSatirId}|${r.durum}`), a6.hatalar.map((h) => h.kod)],
  [["s-kutu36|kaldirildi", "s-pelur|etkin"], ["AMBALAJ_CIKARILAMAZ"]]);
const a7 = srecKalemSonucu(g(BEJ, [], [{ id: "sg-kutu", hedefHammaddeId: "h-kutu", renkId: "r-nd" }]), ["o38"]);
bekle("A7 ambalaj rengi değişince ölçü satırdan korunur (38 → büyük kutu)", a7.satirlar.find((r) => r.standartSatirId === "s-kutu38").varyantId, "v-kutu-nd-b");

console.log("Sipariş onay kapısı (O12)");
const kalemler = [{ ...BEJ, olcuIdleri: BEDEN, degisiklikler: [] }, { ...SIYAH, olcuIdleri: BEDEN, degisiklikler: [] }];
const kapi = (sg, kl, st) => srecSiparisOnayKapisi({ siparisGeneli: sg, kalemler: kl, standartlar: { "u-26160": st || standart }, katalog });
bekle("O1 ambalaja dokunulmadı → standart renkler, onay serbest", kapi([], kalemler), []);
bekle("O2 sipariş geneli Kutu ND: Siyah kalemde izinsiz → onay durur, hata Siyah kalemde",
  kapi(ndGenel, kalemler).map((h) => `${h.kod}|${h.kalem && h.kalem.renkId}`), ["AMBALAJ_IZINSIZ_KALEMDE_SEC|r-siyah"]);
bekle("O3 Siyah kalemde \"Siyah Kutu\" → onay serbest",
  kapi(ndGenel, [kalemler[0], { ...kalemler[1], degisiklikler: [{ id: "ka-kutu", islem: "ambalaj", hedefHammaddeId: "h-kutu", renkId: "r-skutu" }] }]), []);
const pasifKatalog = { ...katalog, varyantlar: varyantlar.map((v) => (v.id === "v-pelur-nd" ? { ...v, aktif: false } : v)) };
bekle("O4 EKSİK: standart ambalaj varyantı pasif → onay durur (VARYANT_YOK)",
  [...new Set(srecSiparisOnayKapisi({ siparisGeneli: [], kalemler: [kalemler[0]], standartlar: { "u-26160": standart }, katalog: pasifKatalog }).map((h) => h.kod))], ["VARYANT_YOK"]);
bekle("O5 kimliksiz reçete satırı tahminle eşlenmez → onay durur",
  kapi([], [kalemler[0]], [...standart, { ...standart[0], id: "s-eski", mamulRenkId: undefined }]).map((h) => `${h.kod}|${h.ref}`), ["SATIR_KIMLIKSIZ|s-eski"]);
bekle("O6 sipariş geneli seçim boş → onay durur", kapi([{ id: "sg-x", hedefHammaddeId: "h-koli" }], kalemler).map((h) => h.kod), ["AMBALAJ_SECIM_BOS"]);
bekle("O7 kalemin renginde reçete yok → onay durur", kapi([], [{ urunId: "u-26160", renkId: "r-mavi", olcuIdleri: ["o36"], degisiklikler: [] }]).map((h) => h.kod), ["RECETE_BOS"]);

console.log("Değişiklik doğrulaması");
const dh = (d) => srecDegisiklikHatalari(g(BEJ, d), BEDEN).map((h) => h.kod);
bekle("V1 birim kart biriminden farklı", dh([{ id: "x", islem: "ekle", varyantId: "v-etiket", miktar: 1, birimId: "b-m2", proses: "Montaj" }]), ["BIRIM_UYUMSUZ"]);
bekle("V2 miktar 0", dh([{ id: "x", islem: "ekle", varyantId: "v-etiket", miktar: 0, birimId: "b-adet", proses: "Montaj" }]), ["MIKTAR_GECERSIZ"]);
bekle("V3 proses ürünün adımlarında yok", dh([{ id: "x", islem: "ekle", varyantId: "v-etiket", miktar: 1, birimId: "b-adet", proses: "Etiketleme" }]), ["PROSES_YOK"]);
bekle("V4 aynı satıra iki değişiklik", dh([{ id: "x", islem: "kaldir", hedefSatirId: "s-toka" }, { id: "y", islem: "degistir", hedefSatirId: "s-toka", varyantId: "v-toka" }]), ["CAKISMA"]);
bekle("V5 hedef satır başka rengin (Siyah) satırı", dh([{ id: "x", islem: "kaldir", hedefSatirId: "s-deri-s" }]), ["HEDEF_YOK"]);
bekle("V6 beden kapsamı kalemin dışında", dh([{ id: "x", islem: "kaldir", hedefSatirId: "s-toka", bedenOlcuIdleri: ["o44"] }]), ["KAPSAM_GECERSIZ"]);
bekle("V7 hedef satır seçilen bedende geçerli değil (36 bağcığı yalnız 40'ta kaldır)", dh([{ id: "x", islem: "kaldir", hedefSatirId: "s-bag36", bedenOlcuIdleri: ["o40"] }]), ["HEDEF_BEDEN_DISI"]);
bekle("V8 renk kimliği varyantla uyuşmuyor", dh([{ id: "x", islem: "degistir", hedefSatirId: "s-bag36", varyantId: "v-bag-k100", renkId: "r-siyah" }]), ["VARYANT_UYUMSUZ"]);
bekle("V9 ambalaj satırında değiştir ile izinsiz renk", dh([{ id: "x", islem: "degistir", hedefSatirId: "s-kutu36", varyantId: "v-kutu-ta-k" }]), ["AMBALAJ_IZINSIZ"]);

console.log("Sabitleme");
const s1 = srecSabitle(g(BEJ), ["o36", "o37"], 1);
bekle("S1 sabit reçete = o anki sonuç; bilgi özeti satırların özeti", [s1.receteSabit.length, s1.bilgi.ozet === srecOzet(s1.receteSabit), s1.bilgi.setSurumu], [12, true, 1]);
bekle("S2 hatalı sonuç sabitlenmez", !!srecSabitle(g(BEJ, [], kutuTanca), ["o36"], 2).hata, true);

console.log("MRP — iki kez sayma yok, kısmi planlama, sipariş değişikliği");
const miktar = { o36: 10, o37: 20, o38: 30, o39: 25, o40: 15 };
const kalemSatirlari = (deg) => BEDEN.map((o) => ({ ...BEJ, olcuId: o, miktar: miktar[o], degisiklikler: deg || [] }));
const mrp = (deg, emirler) => srecSiparisIhtiyaci({ kalemler: kalemSatirlari(deg), emirler: emirler || [], standartlar: { "u-26160": standart }, siparisGeneli: [], katalog });
const gereken = (sonuc, v) => (sonuc.satirlar.find((r) => r.varyantId === v) || { gereken: 0 }).gereken;
const ayrinti = (sonuc, v) => { const r = sonuc.satirlar.find((x) => x.varyantId === v); return r ? { gereken: r.gereken, planlanmamis: r.planlanmamis, emirden: r.emirden } : null; };
const emirA = (() => { const s = srecSabitle(g(BEJ), ["o36", "o37"], 1); return { id: "E-A", ...BEJ, bedenMiktarlari: { o36: 10, o37: 20 }, receteSabit: s.receteSabit, receteSabitBilgi: s.bilgi, verilenSayisi: 1 }; })();
const m0 = mrp();
const m1 = mrp([], [emirA]);
bekle("M1 emirsiz: toka 100 × 2 = 200 (tamamı planlanmamış)", ayrinti(m0, "v-toka"), { gereken: 200, planlanmamis: 200, emirden: {} });
bekle("M2 36–37 emirde (30 çift): toka yine 200 = 140 planlanmamış + 60 emirden — İKİ KEZ SAYILMAZ", ayrinti(m1, "v-toka"), { gereken: 200, planlanmamis: 140, emirden: { "E-A": 60 } });
bekle("M3 bütün kalemlerde emirli / emirsiz toplamlar aynı (sabit = güncel iken)", m1.satirlar.map((r) => `${r.varyantId}:${r.gereken}`), m0.satirlar.map((r) => `${r.varyantId}:${r.gereken}`));
const fazla = { ...emirA, id: "E-F", bedenMiktarlari: { o36: 15, o37: 20 } };
const mf = mrp([], [fazla]);
bekle("M4 emir siparişten fazla (36: 15 > 10): planlanmamış 0 (eksiye düşmez), emir ihtiyacı tamamı → toka 2×(15+20+70)",
  [mf.planlanmamislar.find((p) => p.olcuId === "o36").planlanmamis, gereken(mf, "v-toka")], [0, 210]);

// KISMİ PLANLAMA + SİPARİŞ DEĞİŞİKLİĞİ: A (36–37) BAŞLAMIŞ, v1 ile sabit. Sonra sipariş değişti: toka kaldır + etiket ekle (38–40).
const emirAOnce = kopya(emirA);
const v2 = [...kaldir, ...etiket];
const m2 = mrp(v2, [emirA]);
bekle("K-1 başlamış A'nın sabit reçetesi değişmedi (MRP hesabı emri değiştirmez)", JSON.stringify(emirA) === JSON.stringify(emirAOnce), true);
bekle("K-2 toka: yalnız başlamış A'dan 60 (sabit v1); planlanmamış 38–40'ta toka yok", ayrinti(m2, "v-toka"), { gereken: 60, planlanmamis: 0, emirden: { "E-A": 60 } });
bekle("K-3 etiket: yalnız planlanmamış 38–40 (30+25+15=70); başlamış A'ya eklenmez", ayrinti(m2, "v-etiket"), { gereken: 70, planlanmamis: 70, emirden: {} });
bekle("K-4 başlamış A yeniden sabitlenemez", [srecEmirBaslamisMi(emirA), srecYenidenSabitlenebilirMi(emirA), m2.yenidenSabitlemeBekleyen], [true, false, []]);
// BAŞLAMAMIŞ emir B (38–39), v1 ile sabit. Sipariş v2 olunca MRP beklemeden günceli kullanır; B'nin sabit reçetesi KENDİLİĞİNDEN değişmez.
const emirB = (() => { const s = srecSabitle(g(BEJ), ["o38", "o39"], 1); return { id: "E-B", ...BEJ, bedenMiktarlari: { o38: 30, o39: 25 }, receteSabit: s.receteSabit, receteSabitBilgi: s.bilgi }; })();
const emirBOnce = kopya(emirB);
const m3 = mrp(v2, [emirA, emirB]);
bekle("K-5 başlamamış B: MRP güncel sonuçla (toka yok, etiket var) — üretim emrini beklemez",
  [ayrinti(m3, "v-toka"), ayrinti(m3, "v-etiket")], [{ gereken: 60, planlanmamis: 0, emirden: { "E-A": 60 } }, { gereken: 70, planlanmamis: 15, emirden: { "E-B": 55 } }]);
bekle("K-6 B \"yeniden sabitleme bekliyor\"; sabit reçetesi değişmedi; açık işlemle yeniden sabitlenebilir",
  [m3.yenidenSabitlemeBekleyen, JSON.stringify(emirB) === JSON.stringify(emirBOnce), srecYenidenSabitlenebilirMi(emirB)], [["E-B"], true, true]);
const m4 = mrp([], [emirA, emirB]);
bekle("K-7 değişiklik yokken B bekleyen listesinde değil (özet aynı)", m4.yenidenSabitlemeBekleyen, []);
const aBitti = { ...emirA, tamamlananProsesler: ["Montaj"] };
bekle("K-8 başlamış emirde tamamlanan adımın (Montaj) satırları ihtiyaçtan düşer", ayrinti(mrp([], [aBitti]), "v-toka"), { gereken: 140, planlanmamis: 140, emirden: {} });
// TEKRAR KALEMLER: aynı ürün+renk+beden iki kalem (5 + 5), emir 6 → planlanmamış 4 toplamda
const tekrar = srecSiparisIhtiyaci({ kalemler: [{ ...BEJ, olcuId: "o36", miktar: 5 }, { ...BEJ, olcuId: "o36", miktar: 5 }],
  emirler: [{ ...emirA, id: "E-T", bedenMiktarlari: { o36: 6 } }], standartlar: { "u-26160": standart }, siparisGeneli: [], katalog });
bekle("K-9 tekrar kalemler: emir sırayla düşülür (5→0, 5→4), toka 2×(4+6)=20", [tekrar.planlanmamislar.map((p) => p.planlanmamis), gereken(tekrar, "v-toka")], [[0, 4], 20]);

process.exit(hata);
