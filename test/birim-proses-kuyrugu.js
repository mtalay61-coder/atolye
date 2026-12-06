// BİRİM TESTİ — PROSES PLANLAMA KISMİ İŞ (v1.744.193, 274 + 056 `uretimAdimDurumlari`).
// Kullanıcı: "8 çiftin 3'ü verilmişse kalan 5 çift kuyrukta kalsın; açık iş 3 ayrı görünsün. Beden bazında kalan iş, hurda ve
// tamir hesabı ortak çekirdekten gelsin. Kapasite ve bitiş tahmini toplam emirden değil, kalan işten hesaplansın. Kısmi iş
// verilince mevcut plan satırı kaybolmasın." Test planı: 168 belgesi §1, P1–P8.
const { prosesKuyrugu, prosesAdimKalani, prosesAdimDurumu, prosesPlanTakvimi, prosesPlaniniDegistir, uretimKalanIhtiyaci, adimBedenDurumu, oncekiAdimdanMevcutBedenler } = require("./erp.cjs");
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

// BAĞIMSIZ İNCELEME (6 Aralık) 403-1/2/3: ölçüt İşi Ver'in kendi hesabı (075 adimBedenDurumu / oncekiAdimdanMevcutBedenler).
console.log("İ1. Saya'da 2 çift ÖNCEKİ adıma (Kesim) tamire döndü — Saya'da yeniden verilecek 2 kuyrukta (İşi Ver ile aynı)");
{
  const bm = [{ beden: "40", miktar: 8 }];
  const u = { id: "t", siparisNo: "T", urunId: "m", adet: 8, bedenMiktarlari: bm, prosesIlerleme: [
    adim("Kesim", { tamamlandiMi: true, atamalar: [teslim("k1", { "40": 8 })] }),
    adim("Saya", { atamalar: [teslim("s1", { "40": 8 }, { saglam: { "40": 6 }, tamir: [{ beden: "40", miktar: 2, hedefProses: "Kesim" }] })] }),
    adim("Taban")] };
  const isiVer = adimBedenDurumu(u.prosesIlerleme[1], bm, null, u.prosesIlerleme)[0].kalan;
  bekle("Saya kalan = İşi Ver dağıtılmamış (2); emir Saya kuyruğunda", [prosesAdimKalani(u, "Saya").kalan, isiVer, prosesKuyrugu([u], "Saya").length], [2, 2, 1]);
  bekle("Kesim'de tamir bekleyen 2 (ayrı)", prosesAdimKalani(u, "Kesim").tamirBekleyen, 2);
  bekle("Taban hazır adet = Saya'nın sağlam teslimi (6, 8 değil)", [prosesAdimKalani(u, "Taban").hazirAdet, oncekiAdimdanMevcutBedenler(u.prosesIlerleme, 2, bm)["40"]], [6, 6]);
  // Kesim'de tamir işi açılıp teslim alınınca 2 çift Saya'ya akar; Saya bunları verince kuyruk boşalır.
  const u2 = JSON.parse(JSON.stringify(u));
  u2.prosesIlerleme[0].atamalar.push(teslim("kt", { "40": 2 }, null, { tamirMi: true }));
  bekle("tamir işi teslim alındı → Saya'da 2 çift hazır", prosesAdimKalani(u2, "Saya").hazirAdet, 2);
  u2.prosesIlerleme[1].atamalar.push(acikIs("s2", { "40": 2 }));
  bekle("Saya 2 çifti yeniden verdi → kalan 0 (İşi Ver de 0)", [prosesAdimKalani(u2, "Saya").kalan, adimBedenDurumu(u2.prosesIlerleme[1], bm, null, u2.prosesIlerleme)[0].kalan], [0, 0]);
  bekle("hammadde ihtiyacında tamir kuralı DEĞİŞMEDİ (Saya satırı yeni iş 0, işlenen 8)", (() => { const st = [{ id: "m", kategori: "Mamul", recete: [{ hammaddeUrunId: "h", proses: "Saya", miktar: 1, mamulBeden: "Tüm Bedenler", mamulRenk: "Siyah" }] }, { id: "h", ad: "H" }];
    const r = uretimKalanIhtiyaci({ ...u, renk: "Siyah" }, st).satirlar[0]; return r && r.yeniIs; })(), 0);
}
console.log("İ2. Kesim'de 3 teslim (2 sağlam + 1 aynı adıma tamir) — Saya'da hazır 2 (3 değil)");
{
  const bm = [{ beden: "40", miktar: 8 }];
  const u = { id: "t", siparisNo: "T", urunId: "m", adet: 8, bedenMiktarlari: bm, prosesIlerleme: [
    adim("Kesim", { atamalar: [teslim("k1", { "40": 3 }, { saglam: { "40": 2 }, tamir: [{ beden: "40", miktar: 1, hedefProses: "Kesim" }] })] }), adim("Saya")] };
  bekle("hazır 2 = İşi Ver'in akan miktarı", [prosesAdimKalani(u, "Saya").hazirAdet, oncekiAdimdanMevcutBedenler(u.prosesIlerleme, 1, bm)["40"]], [2, 2]);
}
console.log("İ3. Aynı beden iki satırda (40:5 + 40:3) — toplanır");
{
  const u = { id: "d", siparisNo: "D", urunId: "m", renk: "Siyah", adet: 8, bedenMiktarlari: [{ beden: "40", miktar: 5 }, { beden: "40", miktar: 3 }], prosesIlerleme: [adim("Kesim")] };
  const st = [{ id: "m", kategori: "Mamul", recete: [{ hammaddeUrunId: "h", proses: "Kesim", miktar: 1, mamulBeden: "Tüm Bedenler", mamulRenk: "Siyah" }] }, { id: "h", ad: "H" }];
  const r = uretimKalanIhtiyaci(u, st).satirlar[0];
  bekle("kuyruk 8, ihtiyaç planlanan 8 / yeni iş 8 (önce 3 ve 6)", [prosesAdimKalani(u, "Kesim").kalan, r.planlanan, r.yeniIs], [8, 8, 8]);
  const u2 = { ...u, prosesIlerleme: [adim("Kesim", { atamalar: [acikIs("a", { "40": 3 })] })] };
  bekle("3 verilince kalan 5, açık iş 3 bir kez sayılır", [prosesAdimKalani(u2, "Kesim").kalan, uretimKalanIhtiyaci(u2, st).satirlar[0].acikIs], [5, 3]);
}

console.log("Eski (beden dağılımı olmayan) emir — eski kural korunur");
{
  const u = { id: "e", siparisNo: "E", urunId: "m", adet: 10, bedenMiktarlari: [], prosesIlerleme: [adim("Kesim")] };
  const d = prosesAdimKalani(u, "Kesim");
  bekle("atama yok → toplam adet kuyrukta + neden", [d.kalan, d.nedenler.length], [10, 1]);
  const u2 = { ...u, prosesIlerleme: [adim("Kesim", { atamalar: [{ personelId: "x" }] })] };
  bekle("atama var → kuyruktan düşer (izlenemez)", prosesAdimDurumu(u2, "Kesim"), null);
}

// ---- KAPANIŞ 5 BAĞIMSIZ İNCELEMESİ (6 Aralık) 403-A/B/C — ölçülen yanlışların birim kanıtı ----
console.log("İ4. 403-A geri dönen tamir TAMAMLANMIŞ adımda (079: tamire ayrılan teslim sayılır, Saya tamamlandı işaretli)");
{
  const bm = [{ beden: "40", miktar: 8 }];
  const tamirAc = { id: "kt", tamirMi: true, bedenMiktarlari: { "40": 2 }, miktar: 2, tamamlandiMi: false };
  const u = { id: "g", siparisNo: "G", urunId: "m", adet: 8, bedenMiktarlari: bm, prosesIlerleme: [
    adim("Kesim", { atamalar: [teslim("k1", { "40": 8 }), tamirAc] }),
    adim("Saya", { tamamlandiMi: true, atamalar: [teslim("s1", { "40": 8 }, { saglam: { "40": 6 }, tamir: [{ beden: "40", miktar: 2, hedefProses: "Kesim" }] })] }),
    adim("Taban")] };
  const d = prosesAdimKalani(u, "Saya");
  bekle("onarım sürerken: Saya kuyrukta 2 (önce 0), hazır 0, açık neden", [d.kalan, d.hazirAdet, d.nedenler.some((n) => n.includes("tamire döndü"))], [2, 0, true]);
  u.prosesIlerleme[0].atamalar[1] = teslim("kt", { "40": 2 }, null, { tamirMi: true }); u.prosesIlerleme[0].tamamlandiMi = true;
  const d2 = prosesAdimKalani(u, "Saya");
  bekle("onarım bitince: Saya kuyrukta 2, hazır 2 (Saya'ya akan 10 − işlenen 8)", [d2.kalan, d2.hazirAdet, prosesKuyrugu([u], "Saya").length], [2, 2, 1]);
  // Kaydı eksik tamamlanan (geri dönen tamir yok) adım eskisi gibi 0 + "işarete güvenildi".
  const u3 = { ...u, prosesIlerleme: [adim("Kesim", { tamamlandiMi: true, atamalar: [teslim("k1", { "40": 8 })] }), adim("Saya", { tamamlandiMi: true, atamalar: [teslim("s1", { "40": 5 })] })] };
  const d3 = prosesAdimKalani(u3, "Saya");
  bekle("kaydı eksik tamamlanan adım: kuyrukta 0, neden 'işarete güvenildi'", [d3.kalan, d3.nedenler.some((n) => n.includes("işarete güvenildi"))], [0, true]);
}
console.log("İ5. 403-B kısmen hazır: çift önceki adımda onarımdayken hazır sayılmaz");
{
  const bm = [{ beden: "40", miktar: 8 }];
  const u = { id: "h", siparisNo: "H", urunId: "m", adet: 8, bedenMiktarlari: bm, prosesIlerleme: [
    adim("Kesim", { atamalar: [teslim("k1", { "40": 5 }), { id: "kt", tamirMi: true, bedenMiktarlari: { "40": 2 }, miktar: 2, tamamlandiMi: false }, acikIs("k2", { "40": 3 })] }),
    adim("Saya", { atamalar: [teslim("s1", { "40": 5 }, { saglam: { "40": 3 }, tamir: [{ beden: "40", miktar: 2, hedefProses: "Kesim" }] })] }),
    adim("Taban")] };
  const d = prosesAdimKalani(u, "Saya");
  bekle("Saya kalan 5, hazır 0 (önce 2; Saya önünde fiziksel 0)", [d.kalan, d.hazirAdet], [5, 0]);
}
console.log("İ6. 403-C tamir işinin tamiri: Saya'daki tamir işi 1 çifti Kesim'e yolladı, Kesim onardı → Saya'da yeniden verilecek 1");
{
  const bm = [{ beden: "40", miktar: 8 }];
  const akis = [
    adim("Kesim", { tamamlandiMi: true, atamalar: [teslim("k1", { "40": 8 }), teslim("kt", { "40": 1 }, null, { tamirMi: true })] }),
    adim("Saya", { atamalar: [teslim("s1", { "40": 8 }, { saglam: { "40": 7 }, tamir: [{ beden: "40", miktar: 1, hedefProses: "Saya" }] }),
      teslim("st", { "40": 1 }, { saglam: { "40": 0 }, tamir: [{ beden: "40", miktar: 1, hedefProses: "Kesim" }] }, { tamirMi: true })] }),
    adim("Taban")];
  const u = { id: "c", siparisNo: "C", urunId: "m", adet: 8, bedenMiktarlari: bm, prosesIlerleme: akis };
  const d = prosesAdimKalani(u, "Saya");
  bekle("Saya kalan 1 (önce 0) = İşi Ver kalanı; Kesim tamir bekleyen 0", [d.kalan, adimBedenDurumu(akis[1], bm, oncekiAdimdanMevcutBedenler(akis, 1, bm), akis)[0].kalan, prosesAdimKalani(u, "Kesim").tamirBekleyen], [1, 1, 0]);
}

console.log(hata ? "── proses kuyruğu testi HATALI ──" : "── proses kuyruğu testi temiz ──");
process.exit(hata);
