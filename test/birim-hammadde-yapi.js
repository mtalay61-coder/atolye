// BİRİM TESTİ — HAMMADDE RENK / ÖLÇÜ KULLANIMI (v1.744.116; tasarım 155, sunucu 156)
// Kullanıcı (4 Aralık): "'Standart' adına göre yasak koyma. Gerçek renk/ölçü kaydı ile renksiz/ölçüsüz durumunu kimlik ve kart yapısıyla
// ayır. Ad değişikliği davranışı değiştirmesin." İstemci kuralı sunucununkiyle (hy_varyant_uygun) aynı olmalı: yalnız kimlik + tür.
const { hammaddeYapisi, hyEtiket, hyRenkliVaryantOlabilirMi, hyRenksizVaryantOlabilirMi, hyOlcuTuruUygunMu, hyOlcusuzVaryantOlabilirMi,
  hyVaryantUygunsuzlugu, hyFormAlanlari, hyFormDenetle, hySunucuIletisi, TABLO_SEMA } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
console.log("Hammadde renk / ölçü kullanımı");
const rs = { id: "h1", kategori: "Hammadde", renkKullanimi: "renksiz", olcuKullanimi: "olcusuz" };
const rb = { id: "h2", kategori: "Hammadde", renkKullanimi: "renkli", olcuKullanimi: "beden" };
const ry = { id: "h3", kategori: "Hammadde", renkKullanimi: "renkli", olcuKullanimi: "boyut" };
const es = { id: "h4", kategori: "Hammadde" };
const mm = { id: "m", kategori: "Mamul", renkKullanimi: "renksiz" };
bekle("belirlenmemiş kart ve mamul: yapı yok (bugünkü davranış)", [hammaddeYapisi(es), hammaddeYapisi(mm)], [null, null]);
bekle("etiket", [hyEtiket(rs), hyEtiket(ry), hyEtiket(es)], ["Renksiz · Ölçüsüz", "Renkli · Boyut", "Belirlenmemiş"]);
bekle("renksiz kart: renkli varyant yok, renksiz var · renkli kart tersi · eski kart ikisi de",
  [hyRenkliVaryantOlabilirMi(rs), hyRenksizVaryantOlabilirMi(rs), hyRenkliVaryantOlabilirMi(rb), hyRenksizVaryantOlabilirMi(rb), hyRenkliVaryantOlabilirMi(es), hyRenksizVaryantOlabilirMi(es)],
  [false, true, true, false, true, true]);
bekle("ölçü türü: beden kartında yalnız Beden, boyut kartında yalnız Boyut, ölçüsüzde hiçbiri, eskide hepsi",
  [hyOlcuTuruUygunMu(rb, "Beden"), hyOlcuTuruUygunMu(rb, "Boyut"), hyOlcuTuruUygunMu(ry, "Boyut"), hyOlcuTuruUygunMu(rs, "Beden"), hyOlcuTuruUygunMu(es, "Boyut")],
  [true, false, true, false, true]);
bekle("ölçüsüz varyant: beden/boyut kartında yok", [hyOlcusuzVaryantOlabilirMi(rb), hyOlcusuzVaryantOlabilirMi(rs), hyOlcusuzVaryantOlabilirMi(es)], [false, true, true]);
// AD OKUNMAZ: adı "Standart" olan gerçek kaydın kimliği renkli kartta geçerli, renksiz kartta değil — kural kimlikten.
bekle("varyant kuralı yalnız kimlik + tür (adı 'Standart' olan gerçek kayıt = renk)", [
  hyVaryantUygunsuzlugu(rb, "r-standart", "Beden", "o-standart"), hyVaryantUygunsuzlugu(rs, "r-standart", null, null),
  hyVaryantUygunsuzlugu(rb, null, "Beden", "b-40"), hyVaryantUygunsuzlugu(ry, "r-siyah", "Beden", "b-40"), hyVaryantUygunsuzlugu(es, null, null, null)],
  [null, "kart RENKSİZ, varyant bir renk kaydına bağlı", "kart RENKLİ, varyantın renk kaydı yok", "kart BOYUT kullanıyor, ölçünün türü Beden", null]);
const f = (o) => ({ kategori: "Hammadde", olcuTipi: "Beden", ...o });
bekle("form: renk kullanımı zorunlu (varsayılan yok)", !!hyFormDenetle(f({}), true, [], []), true);
bekle("form: renkli + renk yok → ileti; renksiz + renk var → ileti", [!!hyFormDenetle(f({ renkKullanimi: "renkli" }), true, [], []), !!hyFormDenetle(f({ renkKullanimi: "renksiz" }), true, ["Siyah"], [])], [true, true]);
bekle("form: ölçülü seçilip ölçü seçilmemiş → ileti (Standart ölçüsüz kalem açılmaz)", !!hyFormDenetle(f({ renkKullanimi: "renksiz" }), false, [], []), true);
bekle("form: geçerli seçimler", [hyFormDenetle(f({ renkKullanimi: "renksiz" }), true, [], []), hyFormDenetle(f({ renkKullanimi: "renkli", olcuTipi: "Boyut" }), false, ["Siyah"], ["16 cm"])], [null, null]);
bekle("form → alanlar", [hyFormAlanlari(f({ renkKullanimi: "renksiz" }), true), hyFormAlanlari(f({ renkKullanimi: "renkli", olcuTipi: "Boyut" }), false), hyFormAlanlari({ kategori: "Mamul" }, false)],
  [{ renkKullanimi: "renksiz", olcuKullanimi: "olcusuz" }, { renkKullanimi: "renkli", olcuKullanimi: "boyut" }, {}]);
bekle("mamul formu denetlenmez", hyFormDenetle({ kategori: "Mamul" }, false, [], []), null);
const h = new Error('Supabase 400: {"code":"KR124","details":null,"hint":null,"message":"KR124: \\"BAYAT\\" kartının renk / ölçü kullanımı bu ekran açıldıktan sonra değişmiş — sayfayı yenileyip yeniden deneyin. Hiçbir şey kaydedilmedi."} — POST rpc/hy_kart_kullanim_degistir');
const ileti = hySunucuIletisi(h);
bekle("sunucu iletisi ayıklanır (KR124)", [ileti && ileti.kod, ileti && ileti.metin.startsWith("KR124: \"BAYAT\" kartının"), ileti && /Hiçbir şey kaydedilmedi\.$/.test(ileti.metin)], ["KR124", true, true]);
bekle("başka hata: null", hySunucuIletisi(new Error("ağ yok")), null);
// GERÇEK YOL (4 Aralık): supabaseIstek KR yanıtını kuralReddiOku ile çözer → ileti kaçışsız tırnak taşır, `kod` alanı var. Eskiden "KR121:"de kesiliyordu.
const h2 = Object.assign(new Error('KR121: "Sünger" hammaddesi kullanılmış (stok hareketi var) — artık değiştirilemez. Hiçbir şey kaydedilmedi. [KR121]'), { kod: "KR121", kaliciRet: true });
bekle("çözülmüş ileti tam gösterilir (KR121)", hySunucuIletisi(h2), { kod: "KR121", metin: 'KR121: "Sünger" hammaddesi kullanılmış (stok hareketi var) — artık değiştirilemez. Hiçbir şey kaydedilmedi.' });
bekle("başka KR kodu (KR094) bu ekranın iletisi sayılmaz", hySunucuIletisi(Object.assign(new Error("x [KR094]"), { kod: "KR094" })), null);
// ŞEMA: alanlar YALNIZ üründe varsa gönderilir (yayındaki şemada sütun yokken ya da alanı bilmeyen kayıtta gönderilmez).
const sat = TABLO_SEMA.urunler.satir;
bekle("şema: alan varsa snake_case gider, yoksa sütun hiç gönderilmez",
  [sat({ id: "a", ad: "A", kategori: "Hammadde", renkKullanimi: "renksiz", olcuKullanimi: "olcusuz" }).renk_kullanimi, "renk_kullanimi" in sat({ id: "a", ad: "A", kategori: "Hammadde" }), "olcu_kullanimi" in sat({ id: "a", ad: "A", kategori: "Hammadde" })],
  ["renksiz", false, false]);
process.exit(hata);
