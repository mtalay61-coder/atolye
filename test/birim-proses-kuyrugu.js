// BİRİM TESTİ — PROSES PLANLAMA KISMİ İŞ (v1.744.193, 274 + 056 `uretimAdimDurumlari`).
// Kullanıcı: "8 çiftin 3'ü verilmişse kalan 5 çift kuyrukta kalsın; açık iş 3 ayrı görünsün. Beden bazında kalan iş, hurda ve
// tamir hesabı ortak çekirdekten gelsin. Kapasite ve bitiş tahmini toplam emirden değil, kalan işten hesaplansın. Kısmi iş
// verilince mevcut plan satırı kaybolmasın." Test planı: 168 belgesi §1, P1–P8.
const { prosesKuyrugu, prosesAdimKalani, prosesAdimDurumu, prosesPlanTakvimi, prosesPlaniniDegistir, uretimKalanIhtiyaci } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };

const B = { "38": 4, "39": 4 };   // 8 çift
const adim = (proses, ek) => ({ proses, tamamlandiMi: false, atamalar: [], ...ek });
const acikIs = (id, bm, ek) => ({ id, personelId: "ali", personelAdi: "Ali", bedenMiktarlari: bm, tamamlandiMi: false, ...ek });
const teslim = (id, bm, sonuc, ek) => ({ id, personelId: "ali", bedenMiktarlari: bm, tamamlandiMi: true, fisNo: `F-${id}`,
  sonuc: { saglam: { ...bm }, tamir: [], hurda: [], ...(sonuc || {}) }, ...(ek || {}) });
const emir = (akis, ek) => ({ id: "u1", siparisNo: "10001", urunId: "m", renk: "Siyah", adet: 8,
  bedenMiktarlari: Object.entries(B).map(([beden, miktar]) => ({ beden, miktar })), prosesIlerleme: akis, ...(ek || {}) });
const ozet = (d) => d && { kalan: d.kalan, kalanBedenler: d.kalanBedenler, acikAdet: d.acikAdet, tamirBekleyen: d.tamirBekleyen,
  hazir: d.hazir, hazirAdet: d.hazirAdet, kismi: d.kismi, nedenSayisi: d.nedenler.length };

console.log("P1. 8 çift, Kesim'de 3 çift verilmiş (açık)");
{
  const u = emir([adim("Kesim", { atamalar: [acikIs("a1", { "38": 2, "39": 1 })] }), adim("Saya")]);
  const d = prosesAdimKalani(u, "Kesim");
  bekle("Kesim kalan 5 (38:2, 39:3), açık iş 3 ayrı, kısmi", ozet(d),
    { kalan: 5, kalanBedenler: { "38": 2, "39": 3 }, acikAdet: 3, tamirBekleyen: 0, hazir: true, hazirAdet: 5, kismi: true, nedenSayisi: 0 });
  bekle("emir Kesim kuyruğunda KALIYOR (eskiden tek atama → kuyruktan düşüyordu)", prosesKuyrugu([u], "Kesim").map((x) => x.o.id), ["u1"]);
  bekle("açık iş listesi: kime, kaç çift", d.acikIsler.map((a) => `${a.personelAdi}:${a.adet}`), ["Ali:3"]);
  // Yük kalandan: makine saatte 1 çift, 8 saat/gün → 5 saat (eskiden 8).
  const stok = [{ id: "m", kapasite: { Kesim: { makineId: "mk" } } }];
  const tan = { kapasite: { makineler: [{ id: "mk", adet: 1, gunlukSaat: 8, saatlikAdet: 1 }] } };
  const planli = prosesPlaniniDegistir([u], "Kesim", "ekle", ["u1"]);
  const t = prosesPlanTakvimi(planli, stok, tan, "Kesim", new Date(2026, 11, 7));
  bekle("yük kalan 5 çiftten: 5 saat (toplam emirden 8 değil)", t.map((x) => x.yuk.saat), [5]);
  const tanP = { ...tan, kapasite: { ...tan.kapasite, elemanlar: [{ cariId: "ali", saatlikAdet: 1, baslangic: "08:00", bitis: "18:00", molaDk: 120 }] } };
  const tp = prosesPlanTakvimi(prosesPlaniniDegistir(planli, "Kesim", "personel", ["u1"], "ali"), stok, tanP, "Kesim", new Date(2026, 11, 7));
  bekle("personel kapasitesiyle de kalandan: 5 saat", tp.map((x) => `${x.yuk.kaynak}:${x.yuk.saat}`), ["personel:5"]);
}

console.log("P2. Kesim'de 3 çift teslim alınmış, 5 verilmemiş");
{
  const u = emir([adim("Kesim", { atamalar: [teslim("a1", { "38": 2, "39": 1 })] }), adim("Saya")]);
  bekle("Kesim kalan 5", prosesAdimKalani(u, "Kesim").kalan, 5);
  const s = prosesAdimKalani(u, "Saya");
  bekle("Saya kalan 8, hazır değil, 3 çift kısmen hazır", [s.kalan, s.hazir, s.hazirAdet], [8, false, 3]);
  // Saya'da 2 çift verilince kısmen hazır 1'e iner (verilen hazırdan düşer).
  const u2 = emir([adim("Kesim", { atamalar: [teslim("a1", { "38": 2, "39": 1 })] }), adim("Saya", { atamalar: [acikIs("s1", { "38": 2 })] })]);
  const s2 = prosesAdimKalani(u2, "Saya");
  bekle("Saya'da 2 verilince: kalan 6, açık 2, kısmen hazır 1", [s2.kalan, s2.acikAdet, s2.hazirAdet], [6, 2, 1]);
}

console.log("P3. Kesim'de 1 hurda");
{
  const u = emir([adim("Kesim", { tamamlandiMi: true, atamalar: [teslim("a1", { "38": 4, "39": 4 }, { saglam: { "38": 3, "39": 4 }, hurda: [{ beden: "38", miktar: 1 }] })] }), adim("Saya")]);
  const s = prosesAdimKalani(u, "Saya");
  bekle("Saya hedefi 7, bekleyen 7 (38:3), kısmi değil", [s.hedef, s.kalan, s.kalanBedenler["38"], s.kismi], [7, 7, 3, false]);
}

console.log("P4. Saya'dan Kesim'e 1 tamir dönüşü, tamir işi yok");
{
  const u = emir([adim("Kesim", { tamamlandiMi: true, atamalar: [teslim("a1", { "38": 4, "39": 4 })] }),
    adim("Saya", { atamalar: [teslim("s1", { "38": 4, "39": 4 }, { saglam: { "38": 3, "39": 4 }, tamir: [{ beden: "38", miktar: 1, hedefProses: "Kesim" }] })] })]);
  const k = prosesAdimKalani(u, "Kesim");
  bekle("Kesim: tamir bekliyor 1, kalan adede eklenmez (0)", [k.tamirBekleyen, k.kalan], [1, 0]);
  bekle("tamir bekleyen adım kuyrukta görünür (kalan 0)", prosesKuyrugu([u], "Kesim").map((x) => `${x.o.id}:${x.kalan}:${x.tamirBekleyen}`), ["u1:0:1"]);
  const u2 = JSON.parse(JSON.stringify(u));
  u2.prosesIlerleme[0].atamalar.push(acikIs("t1", { "38": 1 }, { tamirMi: true }));
  bekle("tamir işi açılınca tamir bekleyen 0 → kuyruktan düşer", [prosesAdimKalani(u2, "Kesim").tamirBekleyen, prosesKuyrugu([u2], "Kesim").length], [0, 0]);
}

console.log("P5. Adım tamamlandı işaretli, teslim kaydı 8'in 5'i");
{
  const u = emir([adim("Kesim", { tamamlandiMi: true, atamalar: [teslim("a1", { "38": 4, "39": 1 })] }), adim("Saya")]);
  const k = prosesAdimKalani(u, "Kesim");
  bekle("kalan 0 + kesin değil nedeni; kuyrukta yok", [k.kalan, k.nedenler.length, /kesin değil/.test(k.nedenler[0]), prosesAdimDurumu(u, "Kesim")], [0, 1, true, null]);
}

console.log("P6. Akışı kurulmamış emir");
{
  const u = emir([]);
  bekle("hiçbir proses kuyruğunda yok (bugünkü davranış korunur)", [prosesAdimKalani(u, "Kesim"), prosesKuyrugu([u], "Kesim").length], [null, 0]);
}

console.log("P7. Planlı emirde kısmi iş verilir");
{
  let u = [emir([adim("Kesim"), adim("Saya")])];
  u = prosesPlaniniDegistir(u, "Kesim", "ekle", ["u1"]);
  const stok = [{ id: "m", kapasite: { Kesim: { makineId: "mk" } } }];
  const tan = { kapasite: { makineler: [{ id: "mk", adet: 1, gunlukSaat: 8, saatlikAdet: 1 }] } };
  const once = prosesPlanTakvimi(u, stok, tan, "Kesim", new Date(2026, 11, 7));
  u = u.map((o) => ({ ...o, prosesIlerleme: [{ ...o.prosesIlerleme[0], atamalar: [acikIs("a1", { "38": 2, "39": 1 })] }, o.prosesIlerleme[1]] }));
  const sonra = prosesPlanTakvimi(u, stok, tan, "Kesim", new Date(2026, 11, 7));
  bekle("plan satırı kalır; süre 8 → 5 saat (kalan adetle)", [once.map((x) => `${x.o.id}:${x.yuk.saat}`), sonra.map((x) => `${x.o.id}:${x.yuk.saat}:${x.plan.sira}`)], [["u1:8"], ["u1:5:1"]]);
  u = u.map((o) => ({ ...o, prosesIlerleme: [{ ...o.prosesIlerleme[0], atamalar: [acikIs("a1", { "38": 2, "39": 1 }), acikIs("a2", { "38": 2, "39": 3 })] }, o.prosesIlerleme[1]] }));
  bekle("tamamı verilince planlanan listeden düşer (plan kaydı üretimde kalır)", [prosesPlanTakvimi(u, stok, tan, "Kesim", new Date()).length, !!u[0].prosesPlani.Kesim], [0, true]);
}

console.log("P8. Eşitlik — Proses Planlama kalan adedi × reçete = 056 yeniIs (aynı yardımcı)");
{
  const stok = [{ id: "m", ad: "Bot", kategori: "Mamul", variants: [], hareketler: [],
    recete: [{ id: "r1", proses: "Kesim", hammaddeUrunId: "h", hammaddeAd: "Deri", renk: "Taba", beden: "", mamulRenk: "Siyah", mamulBeden: "Tüm Bedenler", miktar: 2, birim: "metre" },
      { id: "r2", proses: "Saya", hammaddeUrunId: "i", hammaddeAd: "İplik", renk: "Siyah", beden: "", mamulRenk: "Siyah", mamulBeden: "Tüm Bedenler", miktar: 1, birim: "adet" }] },
    { id: "h", ad: "Deri", kategori: "Hammadde", birim: "metre", variants: [{ renk: "Taba", beden: "", miktar: 0 }], hareketler: [] },
    { id: "i", ad: "İplik", kategori: "Hammadde", birim: "adet", variants: [{ renk: "Siyah", beden: "", miktar: 0 }], hareketler: [] }];
  const kurgular = {
    "P1 açık 3": emir([adim("Kesim", { atamalar: [acikIs("a1", { "38": 2, "39": 1 })] }), adim("Saya")]),
    "P2 teslim 3": emir([adim("Kesim", { atamalar: [teslim("a1", { "38": 2, "39": 1 })] }), adim("Saya")]),
    "P3 hurda 1": emir([adim("Kesim", { tamamlandiMi: true, atamalar: [teslim("a1", { "38": 4, "39": 4 }, { saglam: { "38": 3, "39": 4 }, hurda: [{ beden: "38", miktar: 1 }] })] }), adim("Saya")]),
    "fazla teslim": emir([adim("Kesim", { atamalar: [teslim("a1", { "38": 6, "39": 1 })] }), adim("Saya")]),
  };
  Object.entries(kurgular).forEach(([ad, u]) => {
    const ih = uretimKalanIhtiyaci(u, stok);
    const yeni = (h) => (ih.satirlar.find((s) => s.hammaddeUrunId === h) || {}).yeniIs || 0;
    bekle(`${ad}: Kesim kalan×2 = deri yeniIs, Saya kalan×1 = iplik yeniIs`,
      [prosesAdimKalani(u, "Kesim").kalan * 2, prosesAdimKalani(u, "Saya").kalan], [yeni("h"), yeni("i")]);
  });
}

console.log("Eski (beden dağılımı olmayan) emir — eski kural korunur");
{
  const u = { id: "e", siparisNo: "E", urunId: "m", adet: 10, bedenMiktarlari: [], prosesIlerleme: [adim("Kesim")] };
  const d = prosesAdimKalani(u, "Kesim");
  bekle("atama yok → toplam adet kuyrukta + neden", [d.kalan, d.nedenler.length], [10, 1]);
  const u2 = { ...u, prosesIlerleme: [adim("Kesim", { atamalar: [{ personelId: "x" }] })] };
  bekle("atama var → kuyruktan düşer (izlenemez)", prosesAdimDurumu(u2, "Kesim"), null);
}

console.log(hata ? "── proses kuyruğu testi HATALI ──" : "── proses kuyruğu testi temiz ──");
process.exit(hata);
