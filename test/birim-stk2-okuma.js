// BİRİM TESTİ — U1 (1.744.979; YALNIZ YEREL; plan wplan 251 §3 U1): D1'de mevcut ekranların yeni stok modelinden okuması (045b).
//
// Kullanıcı (21 Aralık): "İki paralel uygulama istemiyorum. Mevcut Stok, Üretim, Sipariş ve Muhasebe menülerini esas al."
//   K — kapalı (D0 / model yok): görünüm = asıl liste (aynı nesne), stokDurumu eski hesap.
//   G — görünüm kopyası: miktar = yeni modelin depoda toplamı; eşlenmeyen varyant 0 + işaret; yeni modelde olup listede olmayan eklenir.
//   S — kayıt kapısı: değişmeden dönen görünüm ürünü asıl nesneye döner; düzenlenmiş kopyada asıl miktar geri konur, eklenen varyant atılır;
//       035 `varyantlar` satırı işaretli varyantta ASIL miktarı yazar (yeni model sayısı eski sütuna sızmaz).
//   D — stokDurumu D1 dalı: stok / rezerve / serbest görünümden, talepler ihtiyaçtan; eşleşmeyen → sıfır + işaret (eski sayı değil).
//   R — sipariş özetleri: satış kalemi ayrılan / sevk / eksik, alış kalemi bağlı yolda.
const E = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };

// Kimlik deposu: ürün u1 iki varyant (Siyah/40 → v1, Siyah/41 → v2), sunucuda üçüncü varyant (Beyaz/40 → v3); u2 kimliksiz.
E.kimlikDeposuKur(
  [{ id: "v1", urun_id: "u1", renk_id: "r1", olcu_id: "o40" }, { id: "v2", urun_id: "u1", renk_id: "r1", olcu_id: "o41" }, { id: "v3", urun_id: "u1", renk_id: "r2", olcu_id: "o40" }],
  [{ id: "r1", ad: "Siyah" }, { id: "r2", ad: "Beyaz" }],
  [{ id: "o40", ad: "40" }, { id: "o41", ad: "41" }]);
const urunler = [
  { id: "u1", ad: "Bot", kategori: "Mamul", variants: [{ renk: "Siyah", beden: "40", miktar: 7, minStok: 2 }, { renk: "Siyah", beden: "41", miktar: 3, minStok: 0 }] },
  { id: "u2", ad: "Deri", kategori: "Hammadde", variants: [{ renk: "Taba", beden: "Standart", miktar: 12 }] },
  { id: "h1", ad: "Kargo", kategori: "Hizmet", variants: [] },
];
const S = E.STK2_OKUMA;

console.log("K — kapalı");
S.durum = "kapali";
bekle("görünüm = asıl liste (aynı nesne)", E.stk2UrunGorunumu(urunler) === urunler, true);
bekle("soyma işaretsiz listeyi aynen döndürür", E.stk2GorunumuSoy(urunler) === urunler, true);
bekle("stokDurumu eski hesap (stok 7)", E.stokDurumu("u1", "Siyah", "40", [], [], urunler).stok, 7);
bekle("varyant satır kapısı işaretsiz: kendi miktarı", E.stk2VaryantAsilMiktar({ miktar: 5 }), 5);

console.log("G — görünüm kopyası");
Object.assign(S, { durum: "acik",
  varyant: new Map([["v1", { depoda: 50, ayrilan: 20, serbest: 30 }], ["v3", { depoda: 4, ayrilan: 0, serbest: 4 }]]),
  ihtiyacVaryant: new Map([["v1", [{ id: "i1", sahipTur: "satis_kalem", sahipId: "k1", varyantId: "v1", miktar: 25, ayrilan: 20, yolda: 2, eksik: 3, sevkEdilen: 0 },
    { id: "i2", sahipTur: "uretim", sahipId: "ur1", varyantId: "v1", miktar: 5, ayrilan: 0, yolda: 0, eksik: 0, sevkEdilen: 5 }]]]),
  ihtiyacSahip: new Map([["satis_kalem|k1", [{ miktar: 25, ayrilan: 20, yolda: 2, eksik: 3, sevkEdilen: 0 }]]]),
  yoldaKalem: new Map([["ak1", 2]]),
  yoldaVaryant: new Map([["v1", [{ alisKalemId: "ak1", siparisId: "as1", yolda: 2 }]]]) });
const g = E.stk2UrunGorunumu(urunler);
bekle("u1 Siyah/40 = depoda 50", g[0].variants[0].miktar, 50);
bekle("u1 Siyah/41 eşli ama hareketsiz = 0", g[0].variants[1].miktar, 0);
bekle("u1 sunucudaki Beyaz/40 görünüme eklendi (4)", g[0].variants.slice(2).map((v) => [v.renk, v.beden, v.miktar, v.stk2Gorunum.eklendi]), [["Beyaz", "40", 4, true]]);
bekle("u2 kimliksiz → 0 + eşleşmedi işareti", [g[1].variants[0].miktar, g[1].variants[0].stk2Gorunum.eslesmedi, g[1].variants[0].stk2Gorunum.asil], [0, true, 12]);
bekle("hizmet dokunulmadı (aynı nesne)", g[2] === urunler[2], true);
bekle("asıl liste değişmedi", urunler[0].variants.map((v) => v.miktar), [7, 3]);
bekle("minStok korunur", g[0].variants[0].minStok, 2);

console.log("S — kayıt kapısı");
const soy1 = E.stk2GorunumuSoy(g);
bekle("değişmeden dönen görünüm ürünleri asıl nesneler", soy1.map((p, i) => p === urunler[i]), [true, true, true]);
const duzen = [{ ...g[0], ad: "Bot X", variants: g[0].variants.map((v) => ({ ...v })) }, g[1], g[2]];
const soy2 = E.stk2GorunumuSoy(duzen);
bekle("düzenlenen kopya: ad korunur", soy2[0].ad, "Bot X");
bekle("düzenlenen kopya: asıl miktarlar geri, eklenen varyant atıldı", soy2[0].variants.map((v) => [v.renk, v.beden, v.miktar]), [["Siyah", "40", 7], ["Siyah", "41", 3]]);
bekle("düzenlenen kopyada işaret kalmadı", soy2[0].variants.some((v) => "stk2Gorunum" in v), false);
const vSema = E.TABLO_SEMA.urunler.cocuklar.find((x) => x.tablo === "varyantlar");
bekle("035 varyant satırı: işaretli varyantta ASIL miktar (7, 3; görünüm 50 / 0 yazılmaz)", vSema.cikar(g[0]).map((r) => r.miktar), [7, 3, 0]);

console.log("D — stokDurumu D1 dalı");
const sp = [{ id: "s1", siparisNo: "SS-1", tip: "Satış", kalemler: [{ id: "k1" }] }, { id: "as1", siparisNo: "AS-1", tip: "Alış", cariId: "c9", durum: "Onaylandı", kalemler: [{ id: "ak1" }] }];
const d = E.stokDurumu("u1", "Siyah", "40", sp, [{ urunId: "u1", renk: "Siyah", beden: "40", miktar: 99, tuketilen: 0 }], urunler);
bekle("stok / rezerve / serbest görünümden (eski defter 99 yok sayılır)", [d.stok, d.rezerve, d.serbest, d.stk2], [50, 20, 30, true]);
bekle("talep: açık ihtiyaç kalan = ayrılan + yolda + eksik; sevkle kapanan ihtiyaç listede yok", d.talepler.map((t) => [t.siparisNo, t.kalan, t.karsilanan, t.yolda, t.acik]), [["SS-1", 25, 20, 2, 3]]);
bekle("toplam talep / açık / yolda", [d.toplamTalep, d.acikToplam, d.yoldaToplamAlim], [25, 3, 2]);
bekle("bekleyen alış bağlı yoldan", d.bekleyenAlislar.map((a) => [a.alisNo, a.miktar]), [["AS-1", 2]]);
const dz = E.stokDurumu("u2", "Taba", "Standart", sp, [], urunler);
bekle("eşleşmeyen → sıfır + işaret (eski 12 değil)", [dz.stok, dz.stk2Eslesmedi], [0, true]);
const rk = E.rezervasyonKarsilama("u1", "Siyah", "40", sp, [], urunler);
bekle("rezervasyonKarsilama D1: stoktan karşılanan = ayrılan", [rk.stok, rk.stoktanKarsilanan, rk.serbestStok], [50, 20, 30]);
S.durum = "hata";
bekle("okunamadı (hata) → sıfır + işaret", [E.stokDurumu("u1", "Siyah", "40", sp, [], urunler).stok, E.stokDurumu("u1", "Siyah", "40", sp, [], urunler).stk2Eslesmedi], [0, true]);
bekle("hata durumunda görünüm kopyası yok (asıl liste)", E.stk2UrunGorunumu(urunler) === urunler, true);
S.durum = "acik";

console.log("R — sipariş özetleri");
bekle("satış kalemi özeti", E.stk2SatisKalemOzeti("k1"), { miktar: 25, ayrilan: 20, yolda: 2, eksik: 3, sevkEdilen: 0 });
bekle("eşsiz kalem → null", E.stk2SatisKalemOzeti("k-yok"), null);
bekle("alış kalemi bağlı yolda", [E.stk2AlisKalemYolda("ak1"), E.stk2AlisKalemYolda("ak-yok")], [2, 0]);
S.durum = "kapali";
bekle("kapalıyken özet yok", [E.stk2SatisKalemOzeti("k1"), E.stk2AlisKalemYolda("ak1")], [null, null]);

console.log(hata ? "birim-stk2-okuma: HATA" : "birim-stk2-okuma: TAMAM");
process.exit(hata);
