// BİRİM TESTİ — KİMLİK TAŞIMA (v1.744.51)
//
// Kullanıcı: "Uygulamanın tamamında kayıtlar arası bağlar değişmez ID üzerinden kurulsun. … Sunucunun verdiği ID'yi taşımak
// doğru; yeni seçimlerde ID esas, ad gösterim olsun."
//
// İDDİA: fiş / stok satırı, hareketin düştüğü varyantın SUNUCUDAN gelen renk ve ölçü kimliğiyle gider. Kimlik yoksa (eski sunucu,
// yeni açılan varyant, aynı adlı çift) satır eskisi gibi yalnız adla gider — istemci addan kimlik UYDURMAZ.
const { fisKesStokSatiri, fisKesVaryantKimligi, TABLO_SEMA } = require("./erp.cjs");

let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};
const h = (renk, beden) => ({ id: "h1", fisNo: "SG-1", renk, beden, miktar: 5, kaynak: "Stok Girişi", tarih: "2026-11-28T10:00:00.000Z" });
const kim = (s) => ({ renkId: s.renkId, renk: s.renk, olcuId: s.olcuId, olcu: s.olcu });

console.log("Kimlik taşıma");
// Aynı adda ("40") iki ölçü kaydı var: Beden b-40 ve Boyut olcu-boyut-40. Ürünün varyantı Boyut kaydında.
const sunger = { id: "u1", variants: [{ renk: "Standart", beden: "40", miktar: 100, olcuId: "olcu-boyut-40", varyantId: "v1" }] };
bekle("ölçü kimliği varyanttan gelir (ad \"40\" iki grupta da var; giden kimlik ürünün kendi varyantınınki)",
  kim(fisKesStokSatiri("u1", h("Standart", "40"), sunger)), { renkId: null, renk: null, olcuId: "olcu-boyut-40", olcu: "40" });
// Aynı adda iki renk kaydı: düz renk ve serbest. Varyant serbest kayıtta; renkId (yalnız düz renk) boş, renkKimlik dolu.
const deri = { id: "u2", variants: [{ renk: "Kahve", renkId: null, renkKimlik: "srenk-kahve", beden: "Standart", miktar: 10 }] };
bekle("renk kimliği HER türden renkte gider (renkKimlik; ad değiştirmenin kullandığı renkId'ye bağlı değil)",
  kim(fisKesStokSatiri("u2", h("Kahve", "Standart"), deri)), { renkId: "srenk-kahve", renk: "Kahve", olcuId: null, olcu: null });
const bot = { id: "u3", variants: [{ renk: "Siyah", renkId: "r-siyah", renkKimlik: "r-siyah", beden: "40", olcuId: "b-40" }, { renk: "Siyah", renkId: "r-siyah", renkKimlik: "r-siyah", beden: "41", olcuId: "b-41" }] };
bekle("renk + ölçü birlikte: doğru varyantın kimlikleri (Siyah · 41)", kim(fisKesStokSatiri("u3", h("Siyah", "41"), bot)), { renkId: "r-siyah", renk: "Siyah", olcuId: "b-41", olcu: "41" });
bekle("varyantı OLMAYAN renk / ölçü (ilk giriş): kimlik uydurulmaz, adla gider", kim(fisKesStokSatiri("u3", h("Taba", "40"), bot)), { renkId: null, renk: "Taba", olcuId: null, olcu: "40" });
// Sunucu kimlik vermiyor (Paket S yok) ya da aynı adla iki varyant var (sunucu kimlikleri boş verir): eski davranış.
const eski = { id: "u4", variants: [{ renk: "Siyah", renkId: "r-siyah", beden: "40" }] };
bekle("kimlik vermeyen sunucu: satır birebir eskisi gibi (kimlikler null, adlar dolu)", kim(fisKesStokSatiri("u4", h("Siyah", "40"), eski)), { renkId: null, renk: "Siyah", olcuId: null, olcu: "40" });
bekle("ürün nesnesi verilmezse (eski çağrı biçimi) çökmez, adla gider", kim(fisKesStokSatiri("u4", h("Siyah", "40"))), { renkId: null, renk: "Siyah", olcuId: null, olcu: "40" });
bekle("yer tutucu (Standart) için kimlik de ad da gitmez", kim(fisKesStokSatiri("u1", h("Standart", "Standart"), { id: "u1", variants: [{ renk: "Standart", beden: "Standart", renkKimlik: "x", olcuId: "y" }] })), { renkId: null, renk: null, olcuId: null, olcu: null });
bekle("fisKesVaryantKimligi: eşleşme birebir adladır (boş ↔ boş)", fisKesVaryantKimligi({ variants: [{ renk: "", beden: "", renkKimlik: "r", olcuId: "o" }] }, {}), { renkId: "r", olcuId: "o" });

// SEÇİCİDEN GELEN AÇIK KİMLİK (v1.744.52): kullanıcı mevcut varyantı kimliğiyle seçti → satır varyant kimliğiyle gider.
const acikSatir = (s) => ({ varyantId: s.varyantId, renkId: s.renkId, renk: s.renk, olcuId: s.olcuId, olcu: s.olcu });
bekle("açık seçim: varyant + ölçü kimliği gider; renksiz varyantta renk adı da kimliği de gitmez",
  acikSatir(fisKesStokSatiri("u1", h("Standart", "40"), sunger, { varyantId: "v-b", renkId: null, olcuId: "olcu-boyut-40" })), { varyantId: "v-b", renkId: null, renk: null, olcuId: "olcu-boyut-40", olcu: "40" });
bekle("açık seçim, AYNI ADLI iki varyant: ad aynı, giden kimlik SEÇİLEN varyantınki (addan arama yapılmaz)",
  [acikSatir(fisKesStokSatiri("u1", h("Standart", "40"), sunger, { varyantId: "v-beden", renkId: null, olcuId: "b-40" })).olcuId, acikSatir(fisKesStokSatiri("u1", h("Standart", "40"), sunger, { varyantId: "v-boyut", renkId: null, olcuId: "olcu-boyut-40" })).olcuId], ["b-40", "olcu-boyut-40"]);
bekle("açık seçim yoksa satırda varyantId ANAHTARI yok (öteki akışların yükü değişmedi)", "varyantId" in fisKesStokSatiri("u3", h("Siyah", "41"), bot), false);

// Rezervasyon: kimlik yalnız sunucudan geldiyse geri gider; sütunu olmayan sunucuya gönderilmez.
const rez = TABLO_SEMA.stok_rezervasyonlari.satir;
const r0 = { id: "z1", urunId: "u3", urunAd: "Bot", renk: "Siyah", beden: "40", miktar: 2, siparisNo: "S-1" };
bekle("rezervasyon: kimlik yokken satırda renk_id / olcu_id ANAHTARI yok (eski sunucu tanımadığı sütunu görmez)", ["renk_id", "olcu_id"].filter((k) => k in rez(r0)), []);
bekle("rezervasyon: sunucudan gelen kimlik aynen geri gider", [rez({ ...r0, renkId: "r-siyah", olcuId: "b-40" }).renk_id, rez({ ...r0, renkId: "r-siyah", olcuId: "b-40" }).olcu_id], ["r-siyah", "b-40"]);
// YENİ VARYANT İÇİN KİMLİK ÇÖZÜMÜ (v1.744.54): ada bakarak varyant açılmaz.
const { kimlikDeposuKur, kimlikSecimCoz, kimlikSecimHatasi, kimlikSecimiYaz, kimlikSatirKimligi, stokV2SatirKimligi, stokV2Cozucu } = require("./erp.cjs");
const T = { renkler: [{ id: "r-a", ad: "Kahve", kod: "K1" }, { id: "r-b", ad: "Kahve", kod: "K2" }, { id: "r-s", ad: "Siyah" }, { id: "r-yeni", ad: "Henüz Sunucuda Yok" }],
  bedenler: [{ id: "b-40", ad: "40", tip: "Beden" }, { id: "o-40", ad: "40", tip: "Boyut" }] };
bekle("depo yokken: okunamadı → varyant açılmaz, açıklama var", [kimlikSecimCoz("renk", "Siyah", null, T, null).durum, /okunamadı/.test(kimlikSecimHatasi("renk", "Siyah", kimlikSecimCoz("renk", "Siyah", null, T, null)))], ["okunamadi", true]);
kimlikDeposuKur(
  [{ id: "v1", urun_id: "u1", renk_id: "r-b", olcu_id: "o-40", aktif: true }, { id: "v2", urun_id: "u2", renk_id: null, olcu_id: "b-40", aktif: true }, { id: "v3", urun_id: "u2", renk_id: null, olcu_id: "o-40", aktif: true }],
  [{ id: "r-a", ad: "Kahve", tur: "renk", kod: "K1", aktif: true }, { id: "r-b", ad: "Kahve", tur: "renk", kod: "K2", aktif: true }, { id: "r-s", ad: "Siyah", tur: "renk", aktif: true }, { id: "r-p", ad: "Eski", tur: "renk", aktif: false }],
  [{ id: "b-40", ad: "40", tur: "Beden", aktif: true }, { id: "o-40", ad: "40", tur: "Boyut", aktif: true }]);
bekle("tek kayıt: kimliği bulunur", [kimlikSecimCoz("renk", "Siyah", null, T, null).durum, kimlikSecimCoz("renk", "siyah ", null, T, null).id], ["tek", "r-s"]);
bekle("aynı adda iki kayıt, seçim yok: ÇOK → açılmaz; açıklama iki kaydı kodlarıyla sayar", [kimlikSecimCoz("renk", "Kahve", null, T, null).durum, /2 renk kaydı var \(Renk kod K1 · Renk kod K2\)/.test(kimlikSecimHatasi("renk", "Kahve", kimlikSecimCoz("renk", "Kahve", null, T, null)))], ["cok", true]);
bekle("aynı adda iki kayıt, kullanıcı birini SEÇTİ: o kimlik", [kimlikSecimCoz("renk", "Kahve", null, T, "r-b").durum, kimlikSecimCoz("renk", "Kahve", null, T, "r-b").id], ["tek", "r-b"]);
bekle("pasif kayıt (seçilen ya da adla bulunan tek kayıt): açılmaz", [kimlikSecimCoz("renk", "Eski", null, T, null).durum, kimlikSecimCoz("renk", "Eski", null, T, "r-p").durum], ["pasif", "pasif"]);
bekle("ölçü: aynı ad iki grupta — grup verilince TEK (Boyut 40 ≠ Beden 40)", [kimlikSecimCoz("olcu", "40", "Boyut", T, null).id, kimlikSecimCoz("olcu", "40", "Beden", T, null).id], ["o-40", "b-40"]);
bekle("Tanımlar'da olup sunucuya henüz yansımamış kayıt da adaydır (tek)", [kimlikSecimCoz("renk", "Henüz Sunucuda Yok", null, T, null).durum, kimlikSecimCoz("renk", "Henüz Sunucuda Yok", null, T, null).id], ["tek", "r-yeni"]);
bekle("hiçbir yerde olmayan ad: yok (bu işlemde yeni tanım açılıyor; ad tek anlamlı)", kimlikSecimCoz("renk", "Yepyeni", null, T, null).durum, "yok");
// KÖPRÜ SATIRI: önce kullanıcının seçimi, sonra ürünün mevcut varyantı, en son Tanımlar'dan ad.
const cz = stokV2Cozucu(T);
bekle("köprü: ürünün MEVCUT varyantının kimliği Tanımlar'daki ad eşleşmesinin önündedir (u1'in Kahve'si r-b; Tanımlar ilk kaydı r-a verirdi)",
  [stokV2SatirKimligi({ urun_id: "u1", renk: "Kahve", beden: "40" }, cz, "Boyut").renkId, stokV2SatirKimligi({ urun_id: "u9", renk: "Kahve", beden: "Standart" }, cz, "Beden").renkId !== "r-b"], ["r-b", true]);
kimlikSecimiYaz("renk", "u9", "Kahve", "r-b");
bekle("köprü: kullanıcının kartta seçtiği kayıt (ürün + ad → kimlik) gönderilir", stokV2SatirKimligi({ urun_id: "u9", renk: "Kahve", beden: "Standart" }, cz, "Beden").renkId, "r-b");
bekle("köprü: üründe aynı adla iki ölçü kaydı varsa depo kimlik VERMEZ (tahmin yok)", kimlikSatirKimligi("olcu", "u2", "40"), null);
kimlikDeposuKur(null, null, null);
process.exit(hata);
