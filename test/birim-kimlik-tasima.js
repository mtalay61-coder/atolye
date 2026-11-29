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
// ---- v1.744.55: HER FİŞ YOLUNDA VARYANT KİMLİĞİ · YENİ VARYANTTA DENETİM · REDDEDİLEN SATIR · MODEL RENGİ · KALEM KİMLİĞİ ----
const { kimlikYeniVaryantDenetimi, kimlikReddiYaz, kimlikReddiOku, kimlikReddiSil, kalemKimligiYenile, stokV2Yuku, stokV2AktifAyarla, mamulRenkKodlamaPlani } = require("./erp.cjs");
kimlikDeposuKur(
  [{ id: "v1", urun_id: "u1", renk_id: "r-b", olcu_id: "o-40", aktif: true }, { id: "vp", urun_id: "u1", renk_id: "r-p", olcu_id: "o-40", aktif: true }, { id: "vk", urun_id: "u1", renk_id: "r-s", olcu_id: "o-40", aktif: false }],
  [{ id: "r-a", ad: "Kahve", tur: "renk", kod: "K1", aktif: true }, { id: "r-b", ad: "Kahve", tur: "renk", kod: "K2", aktif: true }, { id: "r-s", ad: "Siyah", tur: "renk", aktif: true }, { id: "r-p", ad: "Eski", tur: "renk", aktif: false }, { id: "r-t", ad: "Taba", tur: "renk", aktif: true }],
  [{ id: "b-40", ad: "40", tur: "Beden", aktif: true }, { id: "o-40", ad: "40", tur: "Boyut", aktif: true }, { id: "o-41", ad: "41", tur: "Boyut", aktif: true }]);
stokV2AktifAyarla(true);
const U1 = { id: "u1", ad: "DERİ", olcuTipi: "Boyut", variants: [{ renk: "Kahve", beden: "40" }, { renk: "Eski", beden: "40" }, { renk: "Siyah", beden: "40" }] };
const hh = (renk, beden, miktar = -3) => ({ id: "h9", fisNo: "X", renk, beden, miktar, kaynak: "Üretim", tarih: "2026-11-29T10:00:00.000Z" });
const tam = (s) => ({ varyantId: s.varyantId || null, renkId: s.renkId, renk: s.renk, olcuId: s.olcuId, olcu: s.olcu, hata: s._kimlikHatasi ? "var" : "yok" });
bekle("fiş satırı (seçici olmayan yollar — teslim, tüketim, cari fişi): mevcut ETKİN varyantta varyant kimliği gider",
  tam(fisKesStokSatiri("u1", hh("Kahve", "40"), U1)), { varyantId: "v1", renkId: "r-b", renk: "Kahve", olcuId: "o-40", olcu: "40", hata: "yok" });
bekle("PASİF renk kaydındaki varyant: kimlik TAŞINMAZ, satır adla gider (pasif renge tüketimin sunucu reddi korunur)",
  tam(fisKesStokSatiri("u1", hh("Eski", "40"), U1)), { varyantId: null, renkId: null, renk: "Eski", olcuId: null, olcu: "40", hata: "yok" });
bekle("PASİF varyant: kimlik taşınmaz, adla gider", tam(fisKesStokSatiri("u1", hh("Siyah", "40"), U1)).varyantId, null);
bekle("YENİ varyant (üründe yok), ad tek kayda çıkıyor: renk ve ölçü KİMLİĞİ taşınır, hata yok",
  tam(fisKesStokSatiri("u1", hh("Taba", "41", 5), U1)), { varyantId: null, renkId: "r-t", renk: "Taba", olcuId: "o-41", olcu: "41", hata: "yok" });
const u2 = { id: "u2", ad: "SÜET", olcuTipi: "Boyut", variants: [] };
bekle("YENİ varyant, aynı adda iki renk kaydı ve seçim yok: satır HATALI işaretlenir (fiş gönderilmez)", tam(fisKesStokSatiri("u2", hh("Kahve", "40", 5), u2)).hata, "var");
bekle("YENİ varyant, pasif renk kaydı: satır hatalı", tam(fisKesStokSatiri("u2", hh("Eski", "40", 5), u2)).hata, "var");
kimlikSecimiYaz("renk", "u2", "Kahve", "r-a");
bekle("YENİ varyant, kullanıcı kaydı SEÇMİŞ: seçilen kimlik gider, hata yok", [tam(fisKesStokSatiri("u2", hh("Kahve", "40", 5), u2)).renkId, tam(fisKesStokSatiri("u2", hh("Kahve", "40", 5), u2)).hata], ["r-a", "yok"]);
bekle("yeni varyant denetimi: seçilen kayıt sonradan PASİF olduysa hata", !!kimlikYeniVaryantDenetimi("u3", "Eski", "40", "Boyut", null).hata, true);
// KÖPRÜ: belirsiz yeni varyant gönderilmez; reddedilmiş satır yeniden gönderilmez; reddedilmişin kaldırılması sunucuya gitmez.
const vf = (eklenen, silinen = []) => ({ eklenen, guncellenen: [], silinenKayitlar: silinen });
const yk = (e, sil) => stokV2Yuku({ varyantFarki: vf(e, sil), hareketFarki: null, eskiVaryant: new Map(), eskiHareket: new Map(), tanimlar: T, oncekiTanimlar: null, olcuTipleri: new Map([["u5", "Boyut"], ["u6", "Boyut"]]) });
const y1 = yk([{ id: "a", urun_id: "u5", renk: "Kahve", beden: "40", min_stok: 0 }, { id: "b", urun_id: "u5", renk: "Taba", beden: "40", min_stok: 0 }]);
bekle("köprü: aynı adda iki kayıt + seçim yok → o varyant GÖNDERİLMEZ, geçerli olan gider; sebep `reddedilen`de", [y1.varyantAc.map((x) => x.renk), y1.reddedilen.map((x) => x.renk), /2 renk kaydı var/.test(y1.reddedilen[0].sebep)], [["Taba"], ["Kahve"], true]);
bekle("köprü: `reddedilen` yükün sayılan alanı değil (sunucuya gitmez, yük karşılaştırmasını bozmaz)", Object.keys(y1).includes("reddedilen"), false);
kimlikReddiYaz("u6", "Lacivert", "40", "KR074: pasif", "sunucu");
const y2 = yk([{ id: "c", urun_id: "u6", renk: "Lacivert", beden: "40", min_stok: 0 }, { id: "d", urun_id: "u6", renk: "Taba", beden: "40", min_stok: 0 }]);
bekle("köprü: sunucunun REDDETTİĞİ satır bir daha gönderilmez; aynı ürünün geçerli satırı gider", y2.varyantAc.map((x) => x.renk), ["Taba"]);
const y3 = yk([], [{ id: "c", urun_id: "u6", renk: "Lacivert", beden: "40", min_stok: 0 }]);
bekle("köprü: reddedilmiş (sunucuda olmayan) satır kaldırılınca sunucuya kaldırma GİTMEZ; işaretin kalkacağı bildirilir", [y3.varyantKaldir.length, y3.retKalkan.map((x) => x.renk)], [0, ["Lacivert"]]);
kimlikReddiSil("u6", "Lacivert", "40"); bekle("ret işareti kaldırılabiliyor", kimlikReddiOku("u6", "Lacivert", "40"), null);
// MODEL RENGİ: bileşen renk seçilen kayıtla; belirsizde açılmaz.
const TM = { renkler: [{ id: "r-a", ad: "Kahve", kod: "101" }, { id: "r-b", ad: "Kahve", kod: "102" }, { id: "r-s", ad: "Siyah", kod: "103" }], renkKombinasyonlari: [] };
const p1 = mamulRenkKodlamaPlani(TM, ["Kahve", "Siyah"], { uidUret: (o) => `${o}-x` });
bekle("model rengi: aynı adda iki renk kaydı, seçim yok → AÇILMAZ (belirsizler), tek kayıtlı ad açılır", [p1.belirsizler, Object.keys(p1.etiketler), p1.acilanKombinasyonlar.map((k) => k.renkIdler[0])], [["Kahve"], ["Siyah"], ["r-s"]]);
const p2 = mamulRenkKodlamaPlani(TM, ["Kahve"], { uidUret: (o) => `${o}-x`, renkIdleri: { Kahve: "r-b" } });
bekle("model rengi: seçilen kayıt (r-b) bileşen olur — ilk kayıt (r-a) değil", [p2.belirsizler, p2.acilanKombinasyonlar.map((k) => k.renkIdler[0])], [[], ["r-b"]]);
// SİPARİŞ KALEMİ: kayıtta kimlik yeniden çözülür.
const stokK = [{ id: "ua", variants: [{ renk: "Siyah", beden: "40", renkKimlik: "r-s", olcuId: "b-40" }] }, { id: "ub", variants: [{ renk: "Siyah", beden: "40", renkKimlik: "r-s2", olcuId: "b-40x" }, { renk: "Taba", beden: "40" }] }];
bekle("kalem: ÜRÜN değişti, renk / ölçü adı aynı → eski ürünün kimliği taşınmaz, yeni ürünün varyantından alınır",
  [kalemKimligiYenile({ id: "k", urunId: "ub", renk: "Siyah", beden: "40", renkId: "r-s", olcuId: "b-40" }, stokK).renkId, kalemKimligiYenile({ id: "k", urunId: "ub", renk: "Siyah", beden: "40", renkId: "r-s", olcuId: "b-40" }, stokK).olcuId], ["r-s2", "b-40x"]);
bekle("kalem: kimliği olmayan (pasif / bilinmeyen) varyanta geçildi → bayat kimlik alanları SİLİNİR", Object.keys(kalemKimligiYenile({ id: "k", urunId: "ub", renk: "Taba", beden: "40", renkId: "r-s", olcuId: "b-40" }, stokK)).filter((x) => /Id$/.test(x) && x !== "urunId"), []);
// İNCELEME BULGUSU (v1.744.60): aynı adlı K1 / K2 varyantında seçilmiş kimlik kayıtta İLK kayda dönüşüyordu.
kimlikDeposuKur(
  [{ id: "v-k1", urun_id: "uk", renk_id: "r-k1", olcu_id: "b-40" }, { id: "v-k2", urun_id: "uk", renk_id: "r-k2", olcu_id: "b-40" }, { id: "v-s", urun_id: "uk", renk_id: "r-s", olcu_id: "b-40" }, { id: "v-o", urun_id: "uo", renk_id: "r-k1", olcu_id: "b-40" }],
  [{ id: "r-k1", ad: "Kahve", tur: "renk", kod: "K1" }, { id: "r-k2", ad: "Kahve", tur: "renk", kod: "K2" }, { id: "r-s", ad: "Siyah", tur: "renk" }], [{ id: "b-40", ad: "40", tur: "Beden" }]);
const stokIkiz = [{ id: "uk", variants: [{ renk: "Kahve", beden: "40", renkKimlik: "r-k1", olcuId: "b-40" }, { renk: "Kahve", beden: "40", renkKimlik: "r-k2", olcuId: "b-40" }, { renk: "Siyah", beden: "40", renkKimlik: "r-s", olcuId: "b-40" }] },
  { id: "uo", variants: [{ renk: "Kahve", beden: "40", renkKimlik: "r-k1", olcuId: "b-40" }] }];
const kk = (k) => { const y = kalemKimligiYenile(k, stokIkiz); return `${y.renkId || "-"}/${y.olcuId || "-"}`; };
bekle("kalem: aynı adlı K1 / K2'den SEÇİLMİŞ K2, sipariş hiçbir şey değişmeden kaydedildi → K2 KORUNUR (ilk kayda dönüşmez)", kk({ id: "k", urunId: "uk", renk: "Kahve", beden: "40", renkId: "r-k2", olcuId: "b-40" }), "r-k2/b-40");
bekle("kalem: seçilmiş K1 de korunur (sıra değil seçim belirler)", kk({ id: "k", urunId: "uk", renk: "Kahve", beden: "40", renkId: "r-k1", olcuId: "b-40" }), "r-k1/b-40");
bekle("kalem: aynı adlı iki varyant, seçim YOK → renk kimliği YAZILMAZ (ilk kayıt seçilmez); ortak ölçü kimliği yazılır", kk({ id: "k", urunId: "uk", renk: "Kahve", beden: "40" }), "-/b-40");
bekle("kalem: rengi Siyah'a çevrildi, eski (K2) kimliği taşıyor → bayat kimlik taşınmaz, Siyah'ın tek kaydı yazılır", kk({ id: "k", urunId: "uk", renk: "Siyah", beden: "40", renkId: "r-k2", olcuId: "b-40" }), "r-s/b-40");
bekle("kalem: ÜRÜN değişti (yeni üründe aynı ad tek kayıt K1), eski ürünün K2 kimliği taşınmaz → yeni ürünün kaydı", kk({ id: "k", urunId: "uo", renk: "Kahve", beden: "40", renkId: "r-k2", olcuId: "b-40" }), "r-k1/b-40");
bekle("fiş satırı: aynı adlı iki varyantta `fisKesVaryantKimligi` ilk kaydı seçmez (renk boş, ortak ölçü dolu)", fisKesVaryantKimligi(stokIkiz[0], { renk: "Kahve", beden: "40" }), { renkId: null, olcuId: "b-40" });
kimlikDeposuKur(null, null, null);
bekle("kalem: kimlik deposu okunamadı → yerel varyantlardan aynı kural (seçilmiş K2 korunur; seçimsiz belirsizlikte boş)", [kk({ id: "k", urunId: "uk", renk: "Kahve", beden: "40", renkId: "r-k2", olcuId: "b-40" }), kk({ id: "k", urunId: "uk", renk: "Kahve", beden: "40" })], ["r-k2/b-40", "-/b-40"]);
stokV2AktifAyarla(false);
kimlikDeposuKur(null, null, null);
process.exit(hata);
