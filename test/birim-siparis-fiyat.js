// BİRİM TESTİ — 7b-2 sipariş kalem fiyatı gizliliği, istemci yardımcıları (YALNIZ YEREL, 1.744.939)
//
// Kullanıcı (17 Aralık): "Satış siparişinde satış, alış siparişinde alış fiyatı izni kullanılsın. Türü belirsiz veya 'Her İkisi'
// kayıtlarda iki izni istemek uygun." Sunucu kuralı M7b2 `mg__siparis_tip_izin`; istemci `siparisTipFiyatGorur` aynısını uygular.
//   G — gizli tanıma: birimFiyat yok + gizliAlanlar fiyat/birimFiyat → gizli; birimFiyat 0 gizli DEĞİL (açık sıfır).
//   T — tür kuralı: koruma görülmediyse (bayrak kapalı) herkes görür (bugünkü davranış); görülünce Satış→S, Alış→A, başka→A∧S, "?"→hayır.
//   Σ — toplam: gizli kalem toplamı "gizli" yapar (0 sayılmaz, kısmi toplam yok); sipariş özeti NaN + gizli işareti.
const E = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };

console.log("G — gizli tanıma");
bekle("birimFiyat yok + gizliAlanlar [fiyat] → gizli", E.siparisFiyatGizliMi({ miktar: 2, gizliAlanlar: ["fiyat"] }), true);
bekle("birimFiyat yok + gizliAlanlar [birimFiyat] → gizli", E.siparisFiyatGizliMi({ miktar: 2, gizliAlanlar: ["birimFiyat"] }), true);
bekle("birimFiyat 0 (açık sıfır) → gizli değil", E.siparisFiyatGizliMi({ miktar: 2, birimFiyat: 0, gizliAlanlar: ["fiyat"] }), false);
bekle("birimFiyat yok, işaret yok → gizli değil (bozuk/boş ayrı)", E.siparisFiyatGizliMi({ miktar: 2 }), false);
bekle("fiyat hücresi gizli → GIZLI_HUCRE", E.siparisFiyatMetni({ gizliAlanlar: ["fiyat"] }, (x) => String(x)), E.GIZLI_HUCRE);
bekle("fiyat hücresi 0 → 0 yazılır", E.siparisFiyatMetni({ birimFiyat: 0 }, (x) => String(x)), "0");

console.log("T — tür kuralı");
const kul = (a, s) => ({ rol: "Kullanıcı", yetkiler: { fiyat: { alisGor: a, satisGor: s } } });
E.maskeliOkumaSifirla();
bekle("koruma görülmedi → alış izni olmayan da görür (bugünkü davranış)", E.siparisTipFiyatGorur(kul(false, false), "Satış"), true);
E._maskeliOkuma.add("siparis_kalemleri");
bekle("koruma görüldü: satış izni → Satış evet", E.siparisTipFiyatGorur(kul(false, true), "Satış"), true);
bekle("koruma görüldü: satış izni → Alış hayır", E.siparisTipFiyatGorur(kul(false, true), "Alış"), false);
bekle("koruma görüldü: alış izni → Alış evet", E.siparisTipFiyatGorur(kul(true, false), "Alış"), true);
bekle("tür belirsiz (null) → iki izin gerekir (yalnız satış: hayır)", E.siparisTipFiyatGorur(kul(false, true), null), false);
bekle("'Her İkisi' → iki izinle evet", E.siparisTipFiyatGorur(kul(true, true), "Her İkisi"), true);
bekle("Yönetici → her tür", E.siparisTipFiyatGorur({ rol: "Yönetici" }, "Alış"), true);
bekle("kullanıcı kaydı yok (?) → hayır", E.siparisTipFiyatGorur(null, "Satış"), false);
E.maskeliOkumaSifirla();

console.log("Σ — toplamlar");
const acik = { miktar: 2, birimFiyat: 10 }, gizli = { miktar: 3, gizliAlanlar: ["fiyat"] }, sifir = { miktar: 5, birimFiyat: 0 };
bekle("açık kalemler → tamam 20", E.siparisKalemToplami([acik, sifir]), { toplam: 20, durum: "tamam" });
bekle("gizli kalem → durum gizli (kısmi toplam kullanılmaz)", E.siparisKalemToplami([acik, gizli]).durum, "gizli");
bekle("boş liste → 0 tamam", E.siparisKalemToplami([]), { toplam: 0, durum: "tamam" });
const oz = E.siparisOzetToplami({ kalemler: [acik, gizli] }, {});
bekle("sipariş özeti: gizli işareti", oz.gizli, true);
bekle("sipariş özeti: toplam NaN (0 değil)", Number.isNaN(oz.toplam), true);
bekle("sipariş özeti: açık sıfırlı sipariş gizli değil", !!E.siparisOzetToplami({ kalemler: [sifir] }, {}).gizli, false);

console.log(`BİRİM sipariş-fiyat: ${hata ? "HATA" : "TEMİZ"}`);
process.exit(hata);
