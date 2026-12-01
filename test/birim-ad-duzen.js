// BİRİM TESTİ — YENİ KAYITLARDA AD DÜZENİ (v1.744.81). Kullanıcı: "DİAMOND → Diamond, DENEME HAMMADDE → Deneme Hammadde. Her kelimenin ilk
// harfi büyük, kalanı küçük olsun; Türkçe İ/i ve I/ı kurallarına uyulsun … Kod, barkod, stok numarası, e-posta, URL, parola ve belirlenen
// kısaltmalar değişmesin. Mevcut kayıtlar topluca değiştirilmesin."
const { adDuzenle, yeniKayitAdlari, yeniTanimAdlari, kullaniciKaydi, sistemKaydi } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
bekle("kullanıcının örnekleri", [adDuzenle("DİAMOND"), adDuzenle("DENEME HAMMADDE")], ["Diamond", "Deneme Hammadde"]);
bekle("Türkçe I/ı ve İ/i: IŞIK İPEK → Işık İpek; ılık iğne → Ilık İğne; ŞİMŞEK ÇİZME → Şimşek Çizme", [adDuzenle("IŞIK İPEK"), adDuzenle("ılık iğne"), adDuzenle("ŞİMŞEK ÇİZME")], ["Işık İpek", "Ilık İğne", "Şimşek Çizme"]);
bekle("karışık yazım ve fazla boşluk: '  kahve   SÜET ' → 'Kahve Süet'", adDuzenle("  kahve   SÜET "), "Kahve Süet");
bekle("rakamlı kelime değişmez (kod / stok no / model): MT268 TABAN 4MM, 27001 KLASİK", [adDuzenle("MT268 TABAN 4MM"), adDuzenle("27001 KLASİK")], ["MT268 Taban 4MM", "27001 Klasik"]);
bekle("kısaltmalar değişmez: DİAMOND AYAKKABI LTD. ŞTİ., ABC A.Ş., PVC TABAN, EVA KÖPÜK, 4 MM SÜNGER, KDV DAHİL", [adDuzenle("DİAMOND AYAKKABI LTD. ŞTİ."), adDuzenle("ABC A.Ş."), adDuzenle("PVC TABAN"), adDuzenle("EVA KÖPÜK"), adDuzenle("4 MM SÜNGER"), adDuzenle("KDV DAHİL")],
  ["Diamond Ayakkabı LTD. ŞTİ.", "Abc A.Ş.", "PVC Taban", "EVA Köpük", "4 MM Sünger", "KDV Dahil"]);
bekle("Tanımlar'dan eklenen kısaltma: ABS TOKA (ABS listede) → ABS Toka; listede yoksa Abs Toka", [adDuzenle("ABS TOKA", ["abs"]), adDuzenle("ABS TOKA")], ["ABS Toka", "Abs Toka"]);
bekle("e-posta ve adres içindeki parça değişmez", [adDuzenle("DİAMOND info@newdiamond.com.tr"), adDuzenle("SİTE https://erp.newdiamond.com.tr"), adDuzenle("www.ORNEK.com BAYİ")], ["Diamond info@newdiamond.com.tr", "Site https://erp.newdiamond.com.tr", "www.ORNEK.com Bayi"]);
bekle("tire, eğik çizgi, parantez sonrası büyük; kesme işareti sonrası küçük", [adDuzenle("KAHVE-SİYAH"), adDuzenle("SİYAH/BEJ"), adDuzenle("TABAN (DERİ)"), adDuzenle("ALİ'NİN ATÖLYESİ")], ["Kahve-Siyah", "Siyah/Bej", "Taban (Deri)", "Ali'nin Atölyesi"]);
bekle("boş ve null olduğu gibi", [adDuzenle(""), adDuzenle(null), adDuzenle("   ")], ["", null, "   "]);
const eski = [{ id: "u1", ad: "TEST HAMMADDE", stokKodu: "ABC-01" }];
const yeni = [{ id: "u1", ad: "TEST HAMMADDE", stokKodu: "ABC-01" }, { id: "u2", ad: "DİAMOND TABAN", stokKodu: "dmd-02", barkod: "900001" }];
const s = yeniKayitAdlari(eski, yeni, ["ad"]);
bekle("kaydetme geçidi: YALNIZ yeni kayıt (u2) düzenlenir; var olan (u1) aynen; kod / barkod alanlarına dokunulmaz", s.map((x) => [x.id, x.ad, x.stokKodu, x.barkod || ""]), [["u1", "TEST HAMMADDE", "ABC-01", ""], ["u2", "Diamond Taban", "dmd-02", "900001"]]);
bekle("değişiklik yoksa AYNI dizi döner (gereksiz çizim / yazma yok)", yeniKayitAdlari(eski, eski, ["ad"]) === eski, true);
const t0 = { renkler: [{ id: "r1", ad: "SİYAH" }], bedenler: [{ id: "b1", ad: "36" }], kullanicilar: [{ id: "k1", ad: "ALİ" }], birimler: ["adet"] };
const t1 = { ...t0, renkler: [...t0.renkler, { id: "r2", ad: "KAHVE SÜET" }], bedenler: [...t0.bedenler, { id: "b2", ad: "XL" }, { id: "b3", ad: "PLATFORM" }], kullanicilar: [...t0.kullanicilar, { id: "k2", ad: "VELİ USTA" }], adKisaltmalari: ["ABS"] };
const t2 = yeniTanimAdlari(t0, t1);
bekle("Tanımlar: yeni renk / kullanıcı düzenlenir; var olan SİYAH / ALİ aynen; ölçü (beden / boyut) listesi DÜZENLENMEZ (XL, PLATFORM)",
  [t2.renkler.map((x) => x.ad), t2.kullanicilar.map((x) => x.ad), t2.bedenler.map((x) => x.ad)], [["SİYAH", "Kahve Süet"], ["ALİ", "Veli Usta"], ["36", "XL", "PLATFORM"]]);
// v1.744.85 (kullanıcı kararı): bağlaçlar da her kelime gibi büyük başlar; kısaltma / kod istisnaları aynen.
bekle("bağlaçlar: KUMAŞ VE DERİ → Kumaş Ve Deri; BOYA İLE CİLA → Boya İle Cila; alışlar (mal ve hammadde) → Alışlar (Mal Ve Hammadde)",
  [adDuzenle("KUMAŞ VE DERİ"), adDuzenle("BOYA İLE CİLA"), adDuzenle("alışlar (mal ve hammadde)")], ["Kumaş Ve Deri", "Boya İle Cila", "Alışlar (Mal Ve Hammadde)"]);
// v1.744.87: KAYIT KAYNAĞI kayıtta — kullanıcı kaydı oluşturma anında düzelir; sistem kaydına ve kaynaksız kayda geçit dokunmaz.
const ku = kullaniciKaydi({ id: "k1", ad: "NUMUNE   giderleri" }, ["ad"], ["ABS"]);
bekle("kullaniciKaydi: ad oluşturma anında düzelir, kaynak 'kullanici' yazılır (kalıcı alan)", [ku.ad, ku.kayitKaynagi], ["Numune Giderleri", "kullanici"]);
const si = sistemKaydi({ id: "k2", ad: "Kesim işçiliği" });
bekle("sistemKaydi: ad AYNEN, kaynak 'sistem'", [si.ad, si.kayitKaynagi], ["Kesim işçiliği", "sistem"]);
bekle("kullaniciKaydi: kod / kısaltma istisnaları ve unvan alanı (Cari: DİAMOND AYAKKABI LTD. ŞTİ.)",
  kullaniciKaydi({ id: "c", unvan: "DİAMOND AYAKKABI LTD. ŞTİ.", kod: "dmd-02" }, ["unvan"], []), { id: "c", unvan: "Diamond Ayakkabı LTD. ŞTİ.", kod: "dmd-02", kayitKaynagi: "kullanici" });
const g0 = [{ id: "k0", ad: "Eski Kart" }];
// Kaynağı kullanıcı olan ama adı sonradan büyük harfle değiştirilmiş yeni kayıt (ikinci savunma), sistem kaydı, kaynaksız kayıt (içe aktarma vb.).
const g1 = [...g0, { id: "k1", ad: "NUMUNE giderleri", kayitKaynagi: "kullanici" }, { id: "k2", ad: "Kesim işçiliği", kayitKaynagi: "sistem" }, { id: "k3", ad: "Satış gelirleri" }];
const g2 = yeniKayitAdlari(g0, g1, ["ad"], [], { yalnizKullanici: true });
bekle("geçit (yalnizKullanici): yalnız 'kullanici' kaynaklı yeni kayıt düzelir; sistem ve kaynaksız AYNEN; var olan AYNEN",
  g2.map((x) => x.ad), ["Eski Kart", "Numune Giderleri", "Kesim işçiliği", "Satış gelirleri"]);
const t3 = yeniTanimAdlari({ giderKartlari: g0 }, { giderKartlari: g1 }, { yalnizKullanici: true });
bekle("Tanımlar geçidi de aynı kuralla", t3.giderKartlari.map((x) => x.ad), ["Eski Kart", "Numune Giderleri", "Kesim işçiliği", "Satış gelirleri"]);
// SAYFA YENİLENMESİ / BAŞKA YOL: kaynak JSON'a yazılıp okununca (depo, bulut ek alanı) da durur — bellek kaydına bağlı değil.
const yeniden = JSON.parse(JSON.stringify(g1));
bekle("JSON'dan geri okunan kayıtta kaynak durur; geçit aynı sonucu verir (yenileme / başka cihaz)",
  yeniKayitAdlari(g0, yeniden, ["ad"], [], { yalnizKullanici: true }).map((x) => x.ad), ["Eski Kart", "Numune Giderleri", "Kesim işçiliği", "Satış gelirleri"]);
bekle("seçenek verilmezse (saf kullanım) eskisi gibi hepsi", yeniKayitAdlari(g0, g1, ["ad"]).map((x) => x.ad), ["Eski Kart", "Numune Giderleri", "Kesim İşçiliği", "Satış Gelirleri"]);
console.log(hata ? "BAŞARISIZ" : "TAMAM");
process.exit(hata);
