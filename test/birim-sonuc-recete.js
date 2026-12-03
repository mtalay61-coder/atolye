// BİRİM TESTİ — SİPARİŞ REÇETESİ: SONUÇ REÇETESİ ÇEKİRDEĞİ (145 tasarımı, Aşama 1; src/056-siparis-recete.jsx)
// Kullanıcı (3 Aralık): "Standart reçete + sipariş değişiklikleri + üretime bağlanınca sabitlenen reçete … MRP, rezervasyon ve tüketim aynı
// sonuç reçetesini kullanacak." · "MRP'de planlanmamış miktarla üretime bağlanan miktarın iki kez sayılmadığını; kısmi planlama ve sipariş
// değişikliğinde mevcut emrin sabit reçetesinin korunmasını test et." · "Sipariş değiştiğinde o MRP güncel olsun, üretim emrini beklemeye
// gerek yok." · O12: "Ambalaj değiştirilmezse standart reçetedeki renkler kullanılır … Eksik veya geçersiz durumda sipariş onayı durur."
const crypto = require("crypto");
const E = require("./erp.cjs");
const { srecSha256, srecOzet, srecBedenSonucu, srecKalemSonucu, srecDegisiklikHatalari, srecSiparisOnayKapisi, srecSabitle,
  srecEmirBaslamisMi, srecYenidenSabitlenebilirMi, srecSiparisIhtiyaci, srecSayiMetni, srecIzinliRenkler, srecBagHatalari, srecEmirSabitle,
  srecEmirDurumu, srecIsVermeKapisi, srecEmirReceteGuncelle } = E;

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
  hammaddeUrunId, renkId, olcuId, miktar, proses, eklemeId: `e-${hammaddeUrunId}`,
  // O18: kurguda "" = bilerek renksiz / ölçüsüz malzeme → açık işaret. undefined / null = kimliği EKSİK (işaret yok).
  ...(renkId === "" ? { renkYok: true } : {}), ...(olcuId === "" ? { olcuYok: true } : {}), ...(ek || {}) });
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

// ---- AÇIK BAĞLI KURGU ---------------------------------------------------------------------------------------
// Kullanıcı (3 Aralık): "K-9'daki sırayla miktar dağıtımını yeni yapı için kullanma. Üretim–sipariş kalemi bağını kimlik ve beden
// miktarıyla açık kur. Aynı ürünün farklı reçeteli iki kalemini, kısmi planlama ve iptalle test et." · O14: "Otomatik yeniden sabitleme
// yapma. Başlamamış emirde farkı göster; kullanıcı onayıyla reçete ve rezervasyonu tek işlemde güncelle. Güncellenene kadar o emirde iş
// verme dursun. Başlamış emir değişmesin."
const MIK = { o36: 10, o37: 20, o38: 30, o39: 25, o40: 15 };
const kalemK = (id, deg, bm, ek) => ({ id, ...BEJ, bedenMiktarlari: bm || MIK, degisiklikler: deg || [], ...(ek || {}) });
const M = (kalemler, emirler, baglar) => ({ kalemler, emirler: emirler || [], baglar: baglar || [], standartlar: { "u-26160": standart }, siparisGeneli: [], katalog });
const bag = (id, emirId, kalemId, olcuId, miktar, ek) => ({ id, emirId, kalemId, olcuId, miktar, ...(ek || {}) });
// Emir kurulumu = planlama anı: bağları ile birlikte sabitlenir (sabitleme hatası testte açıkça görünsün diye fırlatır).
const emirKur = (m, id, bm, ek) => {
  const e = { id, ...BEJ, bedenMiktarlari: bm, ...(ek || {}) };
  const s = srecEmirSabitle({ ...m, emirler: [...m.emirler, e] }, e, 1);
  if (s.hata) throw new Error(`${id} sabitlenemedi: ${s.hata.map((h) => h.kod).join()}`);
  return { ...e, receteSabit: s.receteSabit, receteSabitBilgi: s.bilgi };
};
const gereken = (sonuc, v) => (sonuc.satirlar.find((r) => r.varyantId === v) || { gereken: 0 }).gereken;
const ayrinti = (sonuc, v) => { const r = sonuc.satirlar.find((x) => x.varyantId === v); return r ? { gereken: r.gereken, planlanmamis: r.planlanmamis, emirden: r.emirden } : null; };
const plan = (sonuc) => sonuc.planlanmamislar.filter((p) => p.siparis || p.bagli).map((p) => `${p.kalemId}@${p.olcuId}:${p.planlanmamis}`);
const kodlar = (l) => (l || []).map((h) => `${h.kod}|${h.ref}`);

console.log("MRP — iki kez sayma yok, kısmi planlama (açık bağ)");
const K1 = kalemK("K1");
const mBos = M([K1]);
const A0 = emirKur(M([K1], [], [bag("b-a36", "E-A", "K1", "o36", 10), bag("b-a37", "E-A", "K1", "o37", 20)]), "E-A", { o36: 10, o37: 20 }, { verilenSayisi: 1 });
const bagA = [bag("b-a36", "E-A", "K1", "o36", 10), bag("b-a37", "E-A", "K1", "o37", 20)];
const m0 = srecSiparisIhtiyaci(mBos), m1 = srecSiparisIhtiyaci(M([K1], [A0], bagA));
bekle("M1 emirsiz: toka 100 × 2 = 200 (tamamı planlanmamış)", ayrinti(m0, "v-toka"), { gereken: 200, planlanmamis: 200, emirden: {} });
bekle("M2 36–37 emirde (30 çift, açık bağla): toka yine 200 = 140 planlanmamış + 60 emirden — İKİ KEZ SAYILMAZ", ayrinti(m1, "v-toka"), { gereken: 200, planlanmamis: 140, emirden: { "E-A": 60 } });
bekle("M3 bütün malzemelerde emirli / emirsiz toplamlar aynı", m1.satirlar.map((r) => `${r.varyantId}:${r.gereken}`), m0.satirlar.map((r) => `${r.varyantId}:${r.gereken}`));
const F0 = emirKur(M([K1], [], [bag("b-f36", "E-F", "K1", "o36", 10), bag("b-f37", "E-F", "K1", "o37", 20)]), "E-F", { o36: 15, o37: 20 });
const mf = srecSiparisIhtiyaci(M([K1], [F0], [bag("b-f36", "E-F", "K1", "o36", 10), bag("b-f37", "E-F", "K1", "o37", 20)]));
bekle("M4 emir siparişten fazla üretir (36: 15, bağ 10): planlanmamış 0, emir tamamı → toka 2×(15+20+70)=210; bağ uyarısı yok",
  [plan(mf).filter((p) => p.startsWith("K1@o36")), gereken(mf, "v-toka"), mf.bagUyarilari], [["K1@o36:0"], 210, []]);
const asanM = M([K1], [F0], [bag("b-x", "E-F", "K1", "o36", 12)]);
bekle("M5 bağ kalemin sipariş miktarını (10) ve emrin üretimini aşamaz: hata; MRP'de planlanmamış eksiye düşmez",
  [kodlar(srecBagHatalari(M([K1], [F0], [bag("b-x", "E-F", "K1", "o36", 12), bag("b-y", "E-F", "K1", "o37", 25)]))), plan(srecSiparisIhtiyaci(asanM)).filter((p) => p.startsWith("K1@o36"))],
  [["BAG_EMRI_ASIYOR|E-F@o37", "BAG_SIPARISI_ASIYOR|K1@o36", "BAG_SIPARISI_ASIYOR|K1@o37"], ["K1@o36:0"]]);
const KS = { id: "KS", ...SIYAH, bedenMiktarlari: { o36: 5 }, degisiklikler: [] };
bekle("M6 bağ doğrulaması: kalem yok, ürün/renk uyumsuz, miktar geçersiz, emirde olmayan beden, tekrar kimlik",
  kodlar(srecBagHatalari(M([K1, KS], [F0], [bag("b1", "E-F", "K-YOK", "o36", 1), bag("b2", "E-F", "KS", "o36", 1), bag("b3", "E-F", "K1", "o36", 0),
    bag("b4", "E-F", "K1", "o38", 1), bag("b5", "E-F", "K1", "o36", 1), bag("b5", "E-F", "K1", "o36", 1), bag("b6", "E-YOK", "K1", "o36", 1)]))),
  ["BAG_BEDEN_EMIRDE_YOK|b4", "BAG_EMIR_YOK|b6", "BAG_KALEM_YOK|b1", "BAG_MIKTAR|b3", "BAG_TEKRAR|b5", "BAG_URUN_UYUMSUZ|b2"]);

console.log("Sipariş değişikliği — başlamış emir değişmez, başlamamış emir onaysız değişmez");
const v2 = [...kaldir, ...etiket];
const K1v2 = kalemK("K1", v2);
const B0 = emirKur(M([K1], [A0], [...bagA, bag("b-b38", "E-B", "K1", "o38", 30), bag("b-b39", "E-B", "K1", "o39", 25)]), "E-B", { o38: 30, o39: 25 });
const bagAB = [...bagA, bag("b-b38", "E-B", "K1", "o38", 30), bag("b-b39", "E-B", "K1", "o39", 25)];
const AOnce = kopya(A0), BOnce = kopya(B0);
const mv2 = M([K1v2], [A0, B0], bagAB);
const m3 = srecSiparisIhtiyaci(mv2);
bekle("K-1 başlamış A ve başlamamış B'nin sabit reçeteleri MRP hesabıyla değişmedi", [JSON.stringify(A0) === JSON.stringify(AOnce), JSON.stringify(B0) === JSON.stringify(BOnce)], [true, true]);
bekle("K-2 toka: yalnız başlamış A'dan 60 (sabit v1); B ve planlanmamış güncel (toka yok)", ayrinti(m3, "v-toka"), { gereken: 60, planlanmamis: 0, emirden: { "E-A": 60 } });
bekle("K-3 etiket: B güncel sonuçla 55 (30+25) — MRP emri beklemez; planlanmamış 40'ta 15; A'ya eklenmez",
  ayrinti(m3, "v-etiket"), { gereken: 70, planlanmamis: 15, emirden: { "E-B": 55 } });
bekle("K-4 listeler: A başlamış (listede yok), B güncelleme bekliyor", [m3.guncelKullanilan, m3.guncellemeBekleyen, m3.guncellenemeyen], [["E-B"], ["E-B"], []]);
const aBitti = { ...A0, tamamlananProsesler: ["Montaj"] };
bekle("K-5 başlamış emirde tamamlanan adımın (Montaj) satırları ihtiyaçtan düşer", ayrinti(srecSiparisIhtiyaci(M([K1], [aBitti], bagA)), "v-toka"), { gereken: 140, planlanmamis: 140, emirden: {} });

console.log("O14 — fark, iş verme kapısı, onaylı tek işlem güncelleme");
const dB = srecEmirDurumu(mv2, B0);
bekle("G1 B'nin farkı: toka 38–39 kaldırıldı (değişen: durum etkin→kaldırıldı), etiket 38–39 eklendi; çıkan yok",
  [dB.guncellemeBekliyor, dB.fark.eklenen.map((x) => x.anahtar), dB.fark.degisen.map((x) => `${x.anahtar}:${x.alanlar.durum.join("→")}`), dB.fark.cikan.length],
  [true, ["d-et@o38", "d-et@o39"], ["s-toka@o38:etkin→kaldirildi", "s-toka@o39:etkin→kaldirildi"], 0]);
const eskiC = { id: "E-C", ...BEJ, bedenMiktarlari: { o40: 15 } };   // eski kayıt: sabit reçetesi yok
bekle("G2 iş verme: B DURUR (güncelleme bekliyor); başlamış A serbest; eski kayıt serbest (kurala girmez); değişiklik yokken B serbest",
  [(srecIsVermeKapisi(mv2, B0) || {}).kod, srecIsVermeKapisi(mv2, A0), srecIsVermeKapisi(mv2, eskiC), srecIsVermeKapisi(M([K1], [A0, B0], bagAB), B0)],
  ["RECETE_GUNCELLEME_BEKLIYOR", null, null, null]);
const onay = { eskiOzet: B0.receteSabitBilgi.ozet, yeniOzet: dB.guncel.ozet };
bekle("G3 güncelleme reddi: onaysız / eski uç yanlış → GORULEN_FARK_ESKI; yeni uç yanlış → OZET_FARKLI; başlamış A → EMIR_BASLAMIS; eski kayıt → ESKI_KAYIT",
  [srecEmirReceteGuncelle(mv2, B0).hata, srecEmirReceteGuncelle(mv2, B0, { ...onay, eskiOzet: "x" }).hata, srecEmirReceteGuncelle(mv2, B0, { ...onay, yeniOzet: "x" }).hata,
    srecEmirReceteGuncelle(mv2, A0, onay).hata, srecEmirReceteGuncelle(mv2, eskiC, onay).hata],
  ["GORULEN_FARK_ESKI", "GORULEN_FARK_ESKI", "OZET_FARKLI", "EMIR_BASLAMIS", "ESKI_KAYIT"]);
const gB = srecEmirReceteGuncelle(mv2, B0, onay);
const rez = (l, v) => (l.find((r) => r.varyantId === v) || { miktar: 0 }).miktar;
bekle("G4 onaylı güncelleme TEK sonuç: yeni reçete özeti = gösterilen; rezervasyon aynı reçeteden (toka 0, etiket 55, bağcık 2×55); önceki özet ve sayaç tutulur",
  [gB.emir.receteSabitBilgi.ozet === onay.yeniOzet, gB.emir.receteSabitBilgi.oncekiOzet === onay.eskiOzet, gB.emir.receteSabitBilgi.guncellemeSayisi,
    rez(gB.rezervasyonlar, "v-toka"), rez(gB.rezervasyonlar, "v-etiket"), rez(gB.rezervasyonlar, "v-bag-s120"), gB.fark.ayni],
  [true, true, 1, 0, 55, 110, false]);
bekle("G5 girdi emir nesnesi değişmedi (güncelleme yeni nesne döndürür; yazıyı sunucu yapar)", JSON.stringify(B0) === JSON.stringify(BOnce), true);
const B1 = gB.emir, mv2b = M([K1v2], [A0, B1], bagAB);
bekle("G6 güncellemeden sonra: iş verme serbest; MRP bekleyen listesi boş; tekrar güncelleme ve aynı onayın yeniden gönderimi → DEGISIKLIK_YOK",
  [srecIsVermeKapisi(mv2b, B1), srecSiparisIhtiyaci(mv2b).guncellemeBekleyen, srecEmirReceteGuncelle(mv2b, B1, onay).hata], [null, [], "DEGISIKLIK_YOK"]);
const K1v3 = kalemK("K1", [...v2, { id: "d-bag", islem: "degistir", hedefSatirId: "s-bag38", varyantId: "v-bag-k120" }]);
bekle("G7 fark gösterildikten sonra sipariş yine değişti → eski onayla güncelleme OZET_FARKLI (bayat onay yazılmaz)",
  srecEmirReceteGuncelle(M([K1v3], [A0, B0], bagAB), B0, onay).hata, "OZET_FARKLI");
const sabitler = [[], kaldir, etiket, v2, [{ id: "d-bag", islem: "degistir", hedefSatirId: "s-bag38", varyantId: "v-bag-k120" }], [{ id: "d-amb", islem: "ambalaj", hedefHammaddeId: "h-pelur", renkId: "r-tanca" }]];
const farkOzet = sabitler.map((dg) => { const d = srecEmirDurumu(M([kalemK("K1", dg)], [B0], bagAB.filter((b) => b.emirId === "E-B")), B0); return d.fark.ayni === !d.guncellemeBekliyor; });
bekle("G8 \"fark boş\" ⇔ \"özet aynı\" (altı değişiklik türünde; gösterilen fark güncellemenin tamamını kapsar)", farkOzet, sabitler.map(() => true));
const AOnce2 = kopya(A0);
[mv2, mv2b, M([K1v3], [A0, B0], bagAB)].forEach((mm) => { srecSiparisIhtiyaci(mm); srecEmirDurumu(mm, A0); srecEmirReceteGuncelle(mm, A0, onay); });
bekle("G9 başlamış A hiçbir yoldan değişmedi; durumu \"başlamış\", fark hesaplanmaz", [JSON.stringify(A0) === JSON.stringify(AOnce2), srecEmirDurumu(mv2, A0).baslamis, srecEmirDurumu(mv2, A0).fark], [true, true, undefined]);

console.log("Aynı ürünün farklı reçeteli iki kalemi — kısmi planlama ve iptal");
// K1: standart (toka var) 36:10 37:10 · K2: aynı ürün + renk, toka KALDIRILMIŞ 36:5 37:5. Sırayla dağıtım yok: hangi adet hangi kalemin,
// bağ söyler. (Eski K-9 testi "emir sırayla düşülür"ü sınıyordu; yeni yapıda bu kural kaldırıldı.)
const T1 = kalemK("K1", [], { o36: 10, o37: 10 }), T2 = kalemK("K2", kaldir, { o36: 5, o37: 5 });
bekle("T1 emirsiz: toka 2×20 = 40 (yalnız K1); K2'nin tokası yok", ayrinti(srecSiparisIhtiyaci(M([T1, T2])), "v-toka"), { gereken: 40, planlanmamis: 40, emirden: {} });
let hataE = null;
try { emirKur(M([T1, T2], [], [bag("c1", "E-X", "K1", "o36", 5), bag("c2", "E-X", "K2", "o36", 5)]), "E-X", { o36: 10 }); } catch (e) { hataE = e.message; }
bekle("T2 iki farklı reçeteli kalem aynı bedende tek emre bağlanamaz (EMIR_RECETE_CAKISMA) — ayrı emir gerekir", hataE, "E-X sabitlenemedi: EMIR_RECETE_CAKISMA");
const T3 = kalemK("K3", [], { o36: 4 });
const ortak = emirKur(M([T1, T3], [], [bag("c3", "E-Y", "K1", "o36", 6), bag("c4", "E-Y", "K3", "o36", 4)]), "E-Y", { o36: 10 });
bekle("T3 aynı reçeteli iki kalem aynı emre bağlanabilir (sonuçlar birebir aynı)", ortak.receteSabit.filter((r) => r.standartSatirId === "s-toka").map((r) => r.durum), ["etkin"]);
const bagT = [bag("t1", "E-1", "K1", "o36", 6), bag("t2", "E-2", "K2", "o36", 5)];
const E1 = emirKur(M([T1, T2], [], bagT), "E-1", { o36: 6 }), E2 = emirKur(M([T1, T2], [E1], bagT), "E-2", { o36: 5 });
const mT = M([T1, T2], [E1, E2], bagT), sT = srecSiparisIhtiyaci(mT);
bekle("T4 kısmi planlama: E-1 K1'den 6, E-2 K2'den 5 → planlanmamış K1 36:4 37:10, K2 36:0 37:5; reçeteler kendi kalemlerinin",
  [plan(sT), E1.receteSabit.some((r) => r.standartSatirId === "s-toka" && r.durum === "etkin"), E2.receteSabit.some((r) => r.standartSatirId === "s-toka" && r.durum === "etkin")],
  [["K1@o36:4", "K1@o37:10", "K2@o36:0", "K2@o37:5"], true, false]);
bekle("T5 toka 40 = planlanmamış 28 (K1 4+10) + E-1 12; E-2'den toka yok — iki kez sayılmaz, yanlış kaleme düşülmez", ayrinti(sT, "v-toka"), { gereken: 40, planlanmamis: 28, emirden: { "E-1": 12 } });
const sTters = srecSiparisIhtiyaci(M([T2, T1], [E2, E1], [...bagT].reverse()));
bekle("T6 kalem / emir / bağ sırası sonucu değiştirmez (sırayla dağıtım yok)", [ayrinti(sTters, "v-toka"), [...plan(sTters)].sort()], [ayrinti(sT, "v-toka"), [...plan(sT)].sort()]);
const bagT2 = [...bagT, bag("t3", "E-3", "K1", "o36", 4), bag("t4", "E-3", "K1", "o37", 10)];
const E3 = emirKur(M([T1, T2], [E1, E2], bagT2), "E-3", { o36: 4, o37: 10 });
const sT2 = srecSiparisIhtiyaci(M([T1, T2], [E1, E2, E3], bagT2));
bekle("T7 kalanın ikinci emirle planlanması: K1 tamamen bağlı, toka 40 = E-1 12 + E-3 28, planlanmamış 0", [plan(sT2), ayrinti(sT2, "v-toka")],
  [["K1@o36:0", "K1@o37:0", "K2@o36:0", "K2@o37:5"], { gereken: 40, planlanmamis: 0, emirden: { "E-1": 12, "E-3": 28 } }]);
const sIptalE = srecSiparisIhtiyaci(M([T1, T2], [{ ...E1, iptal: true }, E2], bagT));
bekle("T8 emir iptal: E-1 sayılmaz, bağı düşer → K1 36 yeniden 10 planlanmamış; toka 40 tamamı planlanmamış", [plan(sIptalE), ayrinti(sIptalE, "v-toka")],
  [["K1@o36:10", "K1@o37:10", "K2@o36:0", "K2@o37:5"], { gereken: 40, planlanmamis: 40, emirden: {} }]);
const sIptalB = srecSiparisIhtiyaci(M([T1, T2], [E1, E2], [{ ...bagT[0], iptal: true }, bagT[1]]));
bekle("T9 yalnız bağ iptal: E-1 üretimi sayılır (12), K1 36 yeniden 10 planlanmamış (fazla üretim açıkça görünür: toka 52)", [plan(sIptalB)[0], ayrinti(sIptalB, "v-toka")],
  ["K1@o36:10", { gereken: 52, planlanmamis: 40, emirden: { "E-1": 12 } }]);
const T2iptal = { ...T2, iptal: true }, mKI = M([T1, T2iptal], [E1, E2], bagT), sKI = srecSiparisIhtiyaci(mKI);
bekle("T10 kalem iptal (K2): planlanmamış 0; başlamamış E-2 bağsız kaldı → güncellenemez, sabit reçetesiyle sayılır, iş verme durur; bağ uyarısı",
  [sKI.planlanmamislar.filter((p) => p.kalemId === "K2").map((p) => `${p.olcuId}:${p.siparis}/${p.planlanmamis}`), sKI.guncellenemeyen.map((x) => kodlar(x.hatalar)), (srecIsVermeKapisi(mKI, E2) || {}).kod, srecEmirReceteGuncelle(mKI, E2, {}).hata, kodlar(sKI.bagUyarilari)],
  [["o36:0/0", "o37:0/0"], [["EMIR_BEDEN_BAGSIZ|E-2@o36"]], "RECETE_GUNCELLENEMEZ", "RECETE_GECERSIZ", ["BAG_KALEM_IPTAL|t2"]]);
const T1az = { ...T1, bedenMiktarlari: { o36: 4, o37: 10 } }, sAz = srecSiparisIhtiyaci(M([T1az, T2], [E1, E2], bagT));
bekle("T11 sipariş azaldı (K1 36: 10→4, bağ 6): uyarı BAG_SIPARISI_ASIYOR, planlanmamış 0, E-1 tam sayılır (bağ silinmez, karar kullanıcının)",
  [kodlar(sAz.bagUyarilari), plan(sAz)[0], ayrinti(sAz, "v-toka").emirden], [["BAG_SIPARISI_ASIYOR|K1@o36"], "K1@o36:0", { "E-1": 12 }]);
const E1bas = { ...E1, verilenSayisi: 2 }, T1yeni = kalemK("K1", kaldir, { o36: 10, o37: 10 });
const mBas = M([T1yeni, T2], [E1bas, E2], bagT), sBas = srecSiparisIhtiyaci(mBas);
bekle("T12 K1'de toka kaldırıldı: başlamış E-1 sabit reçetesiyle (toka 12) — değişmez, kapı serbest, güncelleme EMIR_BASLAMIS; planlanmamış K1 güncel (toka yok)",
  [ayrinti(sBas, "v-toka"), srecIsVermeKapisi(mBas, E1bas), srecEmirReceteGuncelle(mBas, E1bas, {}).hata, sBas.guncellemeBekleyen], [{ gereken: 12, planlanmamis: 0, emirden: { "E-1": 12 } }, null, "EMIR_BASLAMIS", []]);
const E1bas2 = { ...E1 }, mBas2 = M([T1yeni, T2], [E1bas2, E2], bagT);
bekle("T13 aynı değişiklik E-1 başlamamışken: E-1 güncelleme bekler, iş verme durur, fark = toka 36 kaldırıldı",
  [srecSiparisIhtiyaci(mBas2).guncellemeBekleyen, (srecIsVermeKapisi(mBas2, E1bas2) || {}).kod, srecEmirDurumu(mBas2, E1bas2).fark.degisen.map((x) => x.anahtar)],
  [["E-1"], "RECETE_GUNCELLEME_BEKLIYOR", ["s-toka@o36"]]);

console.log("O15 — kimliği eksik standart satır: tahminle bağlanmaz, sessizce düşmez; hangi yeni işlemler durur");
// Eski reçeteler DÜZELTİLMEZ; burada yalnız yeni yapının bu satırlarda ne yaptığı sınanır.
const stdEk = (ek) => ({ "u-26160": [...standart, ...ek] });
const MK = (ek, kalemler, emirler, baglar) => ({ ...M(kalemler, emirler, baglar), standartlar: stdEk(ek) });
const hk = (sonuc) => kodlar(sonuc.hatalar);
const gEk = (ek, kalem, deg) => ({ ...g(kalem, deg), standart: [...standart, ...ek] });
// O18: ölçüsüz işareti açık (yalnız renk tarafını sınıyoruz); renk kimliği YOK ve renksiz işareti YOK.
const renksizSatir = { ...S("s-et-ad", "r-bej", null, "h-etiket", undefined, undefined, 1, "Montaj"), olcuYok: true, renk: "Siyah" };
bekle("I1 mamul renk kimliği yok → ürünün HER kaleminde (Bej ve Siyah) SATIR_KIMLIKSIZ; satır hiçbir kaleme eklenmez",
  [hk(srecKalemSonucu(gEk([{ ...standart[0], id: "s-eski", mamulRenkId: undefined }], BEJ), ["o36"])), hk(srecKalemSonucu(gEk([{ ...standart[0], id: "s-eski", mamulRenkId: undefined }], SIYAH), ["o36"])),
    srecKalemSonucu(gEk([{ ...standart[0], id: "s-eski", mamulRenkId: undefined }], BEJ), ["o36"]).satirlar.some((r) => r.standartSatirId === "s-eski")],
  [["SATIR_KIMLIKSIZ|s-eski"], ["SATIR_KIMLIKSIZ|s-eski"], false]);
bekle("I2 satır kimliği yok → SATIR_KIMLIKSIZ (başvuru: hammadde), her kalemde", hk(srecKalemSonucu(gEk([{ ...standart[6], id: "" }], SIYAH), ["o36"])), ["SATIR_KIMLIKSIZ|h-toka"]);
const bedensiz = { ...standart[1], id: "s-bagX", mamulOlcuId: undefined };   // Bej, beden adı "36" ama kimliği yok
bekle("I3 Bej satırında mamul beden kimliği yok → yalnız Bej kalemi (her bedeni) durur; Siyah etkilenmez",
  [hk(srecKalemSonucu(gEk([bedensiz], BEJ), ["o38"])), hk(srecKalemSonucu(gEk([bedensiz], SIYAH), ["o36"]))], [["SATIR_KIMLIKSIZ|s-bagX"], []]);
bekle("I4 hammadde rengi ADLA yazılı, kimliği yok (\"Siyah\") → SATIR_RENK_KIMLIKSIZ; kartın renksiz varyantına SESSİZCE bağlanmaz",
  [hk(srecKalemSonucu(gEk([renksizSatir], BEJ), ["o36"]))], [["SATIR_RENK_KIMLIKSIZ|s-et-ad"]]);
bekle("I5 O18: renk adı boş / yalnız boşluk da AYNI hata — ad hiçbir şey ifade etmez; renksiz ancak AÇIK işaretle (renkYok)",
  [" ", "", undefined].map((ad) => hk(srecKalemSonucu(gEk([{ ...renksizSatir, renk: ad }], BEJ), ["o36"]))),
  [["SATIR_RENK_KIMLIKSIZ|s-et-ad"], ["SATIR_RENK_KIMLIKSIZ|s-et-ad"], ["SATIR_RENK_KIMLIKSIZ|s-et-ad"]]);
bekle("I6 \"Standart\" / \"Renksiz\" adı kimliksiz → hata (canlıda gerçek \"Standart\" renk kaydı var; addan renksiz ÇIKARILMAZ)",
  ["Standart", "Renksiz"].map((ad) => hk(srecKalemSonucu(gEk([{ ...renksizSatir, renk: ad }], BEJ), ["o36"]))), [["SATIR_RENK_KIMLIKSIZ|s-et-ad"], ["SATIR_RENK_KIMLIKSIZ|s-et-ad"]]);
bekle("I6b renkYok: true → renksiz varyant (v-etiket), hata yok; ad ne yazarsa yazsın (\"Standart\" dahil) sonucu değiştirmez",
  ["Standart", "", undefined].map((ad) => { const k = srecKalemSonucu(gEk([{ ...renksizSatir, renk: ad, renkYok: true }], BEJ), ["o36"]);
    return [hk(k).length, k.satirlar.find((r) => r.standartSatirId === "s-et-ad").varyantId]; }),
  [[0, "v-etiket"], [0, "v-etiket"], [0, "v-etiket"]]);
bekle("I6c işaret YALNIZ tam JSON true: \"true\", 1, \"evet\" işaret sayılmaz → kimliksiz hatası",
  ["true", 1, "evet"].map((x) => hk(srecKalemSonucu(gEk([{ ...renksizSatir, renkYok: x }], BEJ), ["o36"]))),
  [["SATIR_RENK_KIMLIKSIZ|s-et-ad"], ["SATIR_RENK_KIMLIKSIZ|s-et-ad"], ["SATIR_RENK_KIMLIKSIZ|s-et-ad"]]);
bekle("I6d çelişki: renkYok + renkId → SATIR_RENK_CELISKI; olcuYok + olcuId → SATIR_OLCU_CELISKI (hangisinin doğru olduğu tahmin edilmez)",
  [hk(srecKalemSonucu(gEk([{ ...standart[6], renkYok: true }], BEJ), ["o36"])),
    hk(srecKalemSonucu(gEk([{ ...standart[1], olcuYok: true }], BEJ), ["o36"]))],
  [["SATIR_RENK_CELISKI|s-toka"], ["SATIR_OLCU_CELISKI|s-bag36"]]);
bekle("I6e ölçü kimliği yok + işaret yok → SATIR_OLCU_KIMLIKSIZ (ad boş olsa bile)",
  hk(srecKalemSonucu(gEk([{ ...standart[6], olcuYok: undefined }], BEJ), ["o36"])), ["SATIR_OLCU_KIMLIKSIZ|s-toka"]);
bekle("I6f ambalaj seçimi rengi değiştirdiğinde de ölçü kuralı geçerli: ölçüsüz işaretsiz Pelur → SATIR_OLCU_KIMLIKSIZ; renk çelişkisi bakılmaz (renk seçimden)",
  hk(srecKalemSonucu(gEk([{ ...standart.find((r) => r.id === "s-pelur"), olcuYok: undefined, renkYok: true }], BEJ,
    [{ id: "d-p", islem: "ambalaj", hedefHammaddeId: "h-pelur", renkId: "r-tanca" }]), ["o36"])), ["SATIR_OLCU_KIMLIKSIZ|s-pelur"]);
bekle("I7 hammadde ölçüsü adla yazılı, kimliği yok → SATIR_OLCU_KIMLIKSIZ (ve varyant çözülemez)",
  hk(srecKalemSonucu(gEk([{ ...standart[1], id: "s-bagY", olcuId: undefined, beden: "100" }], BEJ), ["o36"])), ["SATIR_OLCU_KIMLIKSIZ|s-bagY", "VARYANT_YOK|s-bagY"]);
bekle("I8 kimliksiz renkli satır kalemde KALDIRILDIYSA tüketilmeyeceği için hata yok; DEĞİŞTİRİLDİYSE de yok (varyant değişiklikten)",
  [hk(srecKalemSonucu(gEk([renksizSatir], BEJ, [{ id: "d-k", islem: "kaldir", hedefSatirId: "s-et-ad" }]), ["o36"])),
    hk(srecKalemSonucu(gEk([renksizSatir], BEJ, [{ id: "d-d", islem: "degistir", hedefSatirId: "s-et-ad", varyantId: "v-etiket" }]), ["o36"]))], [[], []]);
// Hangi yeni işlemler durur — aynı kimliksiz satır, sırayla her kapı:
const eksik = [{ ...standart[0], id: "s-eski", mamulRenkId: undefined }];
const kapiE = srecSiparisOnayKapisi({ siparisGeneli: [], kalemler: [{ ...BEJ, olcuIdleri: ["o36"], degisiklikler: [] }], standartlar: stdEk(eksik), katalog });
const sabE = srecSabitle(gEk(eksik, BEJ), ["o36"], 1);
let emirE = null; try { emirKur(MK(eksik, [K1], [], [bag("bx", "E-Z", "K1", "o36", 10)]), "E-Z", { o36: 10 }); } catch (e) { emirE = e.message; }
const mEks = MK(eksik, [K1], [B0], bagAB.filter((b) => b.emirId === "E-B"));
const mEksBas = MK(eksik, [K1], [A0], bagA);
bekle("I9 DURAN İŞLEMLER: sipariş onayı · emir sabitleme (planlama) · başlamamış emrin onaylı güncellemesi · başlamamış emre iş verme",
  [kapiE.map((h) => h.kod).includes("SATIR_KIMLIKSIZ"), !!sabE.hata, emirE, srecEmirReceteGuncelle(mEks, B0, {}).hata, (srecIsVermeKapisi(mEks, B0) || {}).kod],
  [true, true, "E-Z sabitlenemedi: SATIR_KIMLIKSIZ", "RECETE_GECERSIZ", "RECETE_GUNCELLENEMEZ"]);
const mrpE = srecSiparisIhtiyaci(mEks);
bekle("I10 DURMAYANLAR: başlamış emre iş verme ve sabit reçetesi; eski kayıt; MRP hesaplanır ama kalem ve emir hatalı listelenir",
  [srecIsVermeKapisi(mEksBas, A0), srecIsVermeKapisi(mEks, eskiC), mrpE.kalemHatalari.map((x) => `${x.kalemId}:${kodlar(x.hatalar)}`), mrpE.guncellenemeyen.map((x) => x.emirId)],
  [null, null, ["K1:SATIR_KIMLIKSIZ|s-eski"], ["E-B"]]);

process.exit(hata);
