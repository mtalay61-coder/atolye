// BİRİM TESTİ — 7-0b-1 mali gizlilik istemci yardımcıları (YALNIZ YEREL, 1.744.925)
//
// Kullanıcı (15 Aralık): "Önbellek temizliğinde önemli ayrım: yeniden okunabilir mali önbellek silinebilir; bekleyen yazmalar ve
// sonucu belirsiz işlemler silinmesin. Sahiplerine bağlı korunsun, başka kullanıcıya içerikleri gösterilmesin."
//   Y — yerelMaliKarar: kullanıcı değişimi / görme daralması + maskeli yol görüldü → bekleyen yoksa "sil", varsa "maskele" (1.744.926: genel
//       bekleyen sahipliği — birim-bekleyen-sahip — başkasının demetini ÖNCE park eder; canlıda kalan bekleyen şimdiki kullanıcınındır, mali
//       kopyası silinmez, şimdiki görmeye göre maskelenir); aynı kullanıcı → "tut";
//       maskeli yol hiç görülmediyse (bayrak kapalı) HİÇBİR şey silinmez (bugünkü davranış aynen).
//   G — maliAlanGizliMi / maliTipGizliMi: sunucunun gizliAlanlar işaretleri (DB adı, uygulama adı, kısmi [Alış]/[Satış]).
//   F — urunKaynakFiyati + fiyatListesiTablosu: gizli tip "gizli" yazar; 0 ya da boş YAZMAZ (240 §9.1 sözleşmesi gizli ≠ 0 ≠ boş).
const E = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };

console.log("Y — yerel mali kopya kararı");
const K = (kullanici, gor, maskeli) => ({ firma: "f1", kullanici, gor, maskeli });
const tut = { "stok:items": "tut", "cop:data": "tut" };
const sil = { "stok:items": "sil", "cop:data": "sil" };
bekle("bayrak kapalı (maskeli görülmedi), kullanıcı değişti → tut (bugünkü davranış)", E.yerelMaliKarar(K("a", "AS", false), K("b", "", false), {}, {}, {}), tut);
bekle("aynı kullanıcı, aynı görme, maskeli → tut", E.yerelMaliKarar(K("a", "S", true), K("a", "S", true), {}, {}, {}), tut);
bekle("aynı kullanıcı, görme GENİŞLEDİ → tut", E.yerelMaliKarar(K("a", "S", true), K("a", "AS", true), {}, {}, {}), tut);
bekle("aynı kullanıcı, görme DARALDI (AS → S) → sil", E.yerelMaliKarar(K("a", "AS", true), K("a", "S", true), {}, {}, {}), sil);
bekle("aynı kullanıcı, görme bilinmiyor (? ) → sil", E.yerelMaliKarar(K("a", "S", true), K("a", "?", true), {}, {}, {}), sil);
bekle("Yönetici → hic (maskeli) → sil", E.yerelMaliKarar(K("y", "AS", false), K("h", "", true), {}, {}, {}), sil);
bekle("eski etiket yok + maskeli → sil (bir kez temizlik)", E.yerelMaliKarar(null, K("h", "", true), {}, {}, {}), sil);
bekle("kullanıcı değişti, stok:items bekleyen yazma var → stok maskele, çöp sil",
  E.yerelMaliKarar(K("y", "AS", true), K("h", "", true), { "stok:items": { ts: 1 } }, {}, {}), { "stok:items": "maskele", "cop:data": "sil" });
bekle("kullanıcı değişti, urunler bekleyen kayıt var → stok maskele",
  E.yerelMaliKarar(K("y", "AS", true), K("h", "", true), {}, { urunler: [{ id: "u1" }] }, {}), { "stok:items": "maskele", "cop:data": "sil" });
bekle("kullanıcı değişti, cop inceleme (belirsiz) var → çöp maskele",
  E.yerelMaliKarar(K("y", "AS", true), K("h", "", true), {}, {}, { cop: { c1: {} } }), { "stok:items": "sil", "cop:data": "maskele" });
bekle("boş inceleme nesnesi bekleyen sayılmaz → sil",
  E.yerelMaliKarar(K("y", "AS", true), K("h", "", true), {}, {}, { cop: {} }), sil);

console.log("G — gizli alan tanıma");
const tam = { id: "u", gizliAlanlar: ["alis_fiyati", "satis_fiyati", "fiyat_kurallari", "ek.ekFiyatlar", "ek.fiyatGecmisi"] };
const kismi = { id: "u", satisFiyati: 10, gizliAlanlar: ["alis_fiyati", "fiyat_kurallari[Alış]", "ek.ekFiyatlar[Alış]"] };
bekle("tam gizli: alış", E.maliAlanGizliMi(tam, "alisFiyati"), true);
bekle("tam gizli: satış", E.maliAlanGizliMi(tam, "satisFiyati"), true);
bekle("kısmi: alış gizli", E.maliAlanGizliMi(kismi, "alisFiyati"), true);
bekle("kısmi: satış görünür", E.maliAlanGizliMi(kismi, "satisFiyati"), false);
bekle("kısmi: Alış tipi gizli", E.maliTipGizliMi(kismi, "Alış"), true);
bekle("kısmi: Satış tipi görünür", E.maliTipGizliMi(kismi, "Satış"), false);
bekle("işaretsiz kayıt: gizli değil", E.maliAlanGizliMi({ id: "u", alisFiyati: 0 }, "alisFiyati"), false);
bekle("uygulama adıyla işaret de tanınır", E.maliAlanGizliMi({ gizliAlanlar: ["satisFiyati"] }, "satisFiyati"), true);

console.log("F — fiyat listesi / Excel hücresi");
const kaynaklar = E.fiyatListesiKaynaklari([{ id: "g1", ad: "Toptan", tip: "Satış", paraBirimi: "TRY" }, { id: "g2", ad: "Tedarik", tip: "Alış", paraBirimi: "TRY" }]);
const ks = (key) => kaynaklar.find((k) => k.key === key);
const uKismi = { id: "u", ad: "Bot", satisFiyati: 120, fiyatKurallari: [{ tip: "Satış", grupId: "g1", fiyat: 99 }], gizliAlanlar: ["alis_fiyati", "fiyat_kurallari[Alış]"] };
bekle("genel alış gizli → gizli:true, fiyat null", E.urunKaynakFiyati(uKismi, ks("__genelAlis")), { fiyat: null, paraBirimi: "TRY", gizli: true });
bekle("alış grubu gizli → gizli:true", E.urunKaynakFiyati(uKismi, ks("g2")).gizli, true);
bekle("genel satış görünür → 120", E.urunKaynakFiyati(uKismi, ks("__genelSatis")).fiyat, 120);
bekle("satış grubu görünür → gizli değil", !!E.urunKaynakFiyati(uKismi, ks("g1")).gizli, false);
const uAcik = { id: "v", ad: "Terlik", alisFiyati: 0 };
bekle("işaretsiz, alış 0 → gizli değil (gerçekten fiyatsız)", !!E.urunKaynakFiyati(uAcik, ks("__genelAlis")).gizli, false);
const t = E.fiyatListesiTablosu([
  { urun: uKismi, gizli: true, fiyat: null, paraBirimi: "TRY", yeni: null },
  { urun: uAcik, gizli: false, fiyat: null, paraBirimi: "TRY", yeni: null },
], { kaynak: ks("__genelAlis"), ozelAlanlar: [], islemAktif: true });
const son3 = (r) => r.slice(-3);
bekle("gizli satır: fiyat 'gizli', P.B. boş, yeni 'gizli'", son3(t.satirlar[0]), ["gizli", "", "gizli"]);
bekle("fiyatsız (gizli değil) satır: boş kalır", son3(t.satirlar[1]), ["", "TRY", ""]);
bekle("GIZLI_HUCRE sabiti", E.GIZLI_HUCRE, "gizli");

console.log(hata ? "BİRİM mali-gizlilik: HATA" : "BİRİM mali-gizlilik: TEMİZ");
process.exit(hata);
