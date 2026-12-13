// BİRİM TESTİ — A3-R2 istemci yardımcıları (yalnız yerel dal, 1.744.904; K / M grupları A3-E3, 1.744.905)
//
// Kullanıcı (12 Aralık, A3-R2): "Yalnız kimlik eklenmesinin model 1 planlama onayını neden bayatlattığını incele; gerçek içerik
// değişikliğinde gereken onayı kaldırmadan çöz." + "Ambalaj renk kimliğini ... hedefli sınamalarla doğrula." + "Ara prosesler, modelin proses
// sırasına kimlikle bağlanabilsin."
//   O — receteOnayDurumu: onay anındaki imza, sunucunun sonradan eklediği KİMLİKLER (receteOnay.kimlikEkleri) çıkarılınca tutuyorsa "onayli";
//       gerçek içerik (miktar / renk / beden / satır) değişince "degisti" — kimlik ekiyle birlikte olsa da.
//   A — kutu rengi seçici kimlikle: aynı adlı iki renk kaydı iki ayrı seçenek; tercih { renk, renkId }; kimliksiz varyant adla ve işaretli.
//   G — receteGrupProsesKimligi: grubun satırlarındaki TEK kimlik; çelişkide / yokken null (ad → kimlik yok).
//   E — receteKimlikEksikleri: eksik / bayat proses ve birim kimliği ayrı nedenlerle.
const E = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };

console.log("O — model 1 planlama onayı: kimlik eki bayatlatmaz, gerçek değişiklik bayatlatır");
const stok = [{ id: "h", ad: "Deri", kategori: "Hammadde", birim: "Metre", variants: [{ renk: "Siyah", beden: "Standart" }] }];
const satir = { id: "s1", proses: "Kesim", hammaddeUrunId: "h", hammaddeAd: "Deri", renk: "Siyah", beden: "Standart", miktar: 2, birim: "Metre", mamulRenk: "Siyah", mamulBeden: "Tüm Bedenler" };
const u0 = { id: "u", ad: "Bot", kategori: "Mamul", variants: [{ renk: "Siyah", beden: "40" }], recete: [satir] };
const imza0 = E.receteImzasi(u0);
const onayli = { ...u0, receteOnay: { imza: imza0, onaylayan: "x" } };
bekle("onaylı reçete → onayli", E.receteOnayDurumu(onayli, stok).durum, "onayli");
// Sunucu doğrulaması satıra prosesId + birimId ekledi ve kimlikEkleri'ne yazdı.
const ekli = { ...onayli, recete: [{ ...satir, prosesId: "p-kesim", birimId: "b-m" }],
  receteOnay: { ...onayli.receteOnay, kimlikEkleri: [{ satir_id: "s1", alan: "prosesId", deger: "p-kesim" }, { satir_id: "s1", alan: "birimId", deger: "b-m" }] } };
bekle("yalnız kimlik eki (kimlikEkleri kayıtlı) → hâlâ onayli", E.receteOnayDurumu(ekli, stok).durum, "onayli");
const kayitsiz = { ...ekli, receteOnay: { imza: imza0, onaylayan: "x" } };
bekle("kimlik eki ama kimlikEkleri kaydı YOK → degisti (sessiz kabul yok)", E.receteOnayDurumu(kayitsiz, stok).durum, "degisti");
const miktar = { ...ekli, recete: [{ ...ekli.recete[0], miktar: 3 }] };
bekle("kimlik eki + miktar değişti → degisti (gerçek değişiklik onay ister)", E.receteOnayDurumu(miktar, stok).durum, "degisti");
const baskaKimlik = { ...ekli, recete: [{ ...ekli.recete[0], prosesId: "p-baska" }] };
bekle("kimlik kayıttakinden FARKLI değerle değişti → degisti", E.receteOnayDurumu(baskaKimlik, stok).durum, "degisti");
const yeniSatir = { ...ekli, recete: [...ekli.recete, { ...satir, id: "s2", miktar: 1 }] };
bekle("kimlik eki + yeni satır → degisti", E.receteOnayDurumu(yeniSatir, stok).durum, "degisti");
bekle("receteKimlikEkleriCikar: yalnız kayıttaki değere eşit alan çıkar", E.receteKimlikEkleriCikar(baskaKimlik, ekli.receteOnay.kimlikEkleri).recete[0].prosesId, "p-baska");

console.log("A — kutu rengi kimlikle");
const kutu = { id: "k", ad: "Kutu", kategori: "Hammadde", malzemeTipi: "Ambalaj", variants: [
  { renk: "Beyaz", renkId: "r-beyaz1", beden: "Standart" }, { renk: "Beyaz", renkId: "r-beyaz2", beden: "Standart" },
  { renk: "Kraft", renkId: "r-kraft", beden: "Standart" }, { renk: "Eski", beden: "Standart" }] };
const mamul = { id: "m", ad: "Bot", recete: [{ id: "a1", proses: "Paket", hammaddeUrunId: "k", renk: "Kraft", beden: "Standart", miktar: 1, ambalajDegisken: true, mamulRenk: "Siyah", mamulBeden: "Tüm Bedenler" }] };
const sec = E.ambalajRenkKimlikSecenekleri(mamul, [kutu]);
bekle("seçenekler: iki «Beyaz» kaydı AYRI (kimlik görünür), Kraft, kimliksiz «Eski» işaretli",
  sec.map((x) => [x.deger, x.etiket]), [["r-beyaz1", "Beyaz (kayıt r-beyaz1)"], ["r-beyaz2", "Beyaz (kayıt r-beyaz2)"], ["r-kraft", "Kraft"], ["__ad__Eski", "Eski (kimliksiz)"]]);
bekle("2. Beyaz seçildi → { renk: Beyaz, renkId: r-beyaz2 }", E.ambalajSecimdenTercih("r-beyaz2", sec), { renk: "Beyaz", renkId: "r-beyaz2" });
bekle("kimliksiz seçenek → yalnız ad (sunucu tek kayda çözemezse durur)", E.ambalajSecimdenTercih("__ad__Eski", sec), { renk: "Eski" });
bekle("Kutusuz → { kutusuz: true }", E.ambalajSecimdenTercih(E.AMBALAJ_KUTUSUZ, sec), { kutusuz: true });
bekle("boş → null (seçilmedi)", E.ambalajSecimdenTercih("", sec), null);
bekle("listede olmayan değer → null (tahmin yok)", E.ambalajSecimdenTercih("r-yok", sec), null);
const daraltilmis = { ...mamul, recete: [{ ...mamul.recete[0], ambalajSecenekleri: ["Kraft"] }] };
bekle("reçetede izinli renk listesi varsa yalnız o adların kayıtları", E.ambalajRenkKimlikSecenekleri(daraltilmis, [kutu]).map((x) => x.deger), ["r-kraft"]);
const sabit = { ...mamul, recete: [{ ...mamul.recete[0], ambalajDegisken: false }] };
bekle("sabit ambalaj satırı seçenek üretmez", E.ambalajRenkKimlikSecenekleri(sabit, [kutu]), []);
const emir = { id: "ur", urunId: "m", renk: "Siyah" };
const kg = E.uretimKutuSecimiGerekli(emir, mamul, "Paket", [kutu, mamul]);
bekle("üretim kartı kutu seçicisi aynı kimlikli seçenekleri alır", kg && kg.secenekler.map((x) => x.deger), ["r-beyaz1", "r-beyaz2", "r-kraft", "__ad__Eski"]);
bekle("emirde kutu seçilmişse seçici gerekmez", E.uretimKutuSecimiGerekli({ ...emir, ambalaj: { renk: "Beyaz", renkId: "r-beyaz2" } }, mamul, "Paket", [kutu, mamul]), null);

console.log("G — ara proses bağı için grubun proses kimliği");
const ug = { recete: [{ id: "1", proses: "Kesim", prosesId: "p-kesim" }, { id: "2", proses: "Kesim", prosesId: "p-kesim" }, { id: "3", proses: "Saya" },
  { id: "4", proses: "Boya", prosesId: "p-boya1" }, { id: "5", proses: "Boya", prosesId: "p-boya2" }], receteEkProsesKimlik: { Dikim: "p-dikim" } };
bekle("grup satırları aynı kimlik → o kimlik", E.receteGrupProsesKimligi(ug, "Kesim"), "p-kesim");
bekle("kimliksiz grup → null (adla türetilmez)", E.receteGrupProsesKimligi(ug, "Saya"), null);
bekle("çelişen kimlikler → null", E.receteGrupProsesKimligi(ug, "Boya"), null);
bekle("hammaddesiz proses → açık eşlemesinden", E.receteGrupProsesKimligi(ug, "Dikim"), "p-dikim");

console.log("E — kimlik eksikleri");
const T = { prosesler: [{ id: "p-kesim", ad: "Kesim" }], araProsesler: [{ id: "a-nakis", ad: "Nakış" }], birimler: [{ id: "b-m", ad: "Metre", kisa: "m" }] };
bekle("tam satır → eksik yok", E.receteKimlikEksikleri({ proses: "Kesim", prosesId: "p-kesim", birim: "m", birimId: "b-m" }, T), []);
bekle("kimliksiz proses + birim → iki eksik", E.receteKimlikEksikleri({ proses: "Kesim", birim: "Metre" }, T).map((x) => x.alan), ["prosesId", "birimId"]);
bekle("kimlik adla tutmuyor → ayrı neden", E.receteKimlikEksikleri({ proses: "Saya", prosesId: "p-kesim", birim: "Metre", birimId: "b-m" }, T).map((x) => x.neden), ["proses kimliği adıyla tutmuyor"]);
bekle("birim adayları ad VE kısa adla (seçici listesi; kayıt seçimden)", E.receteBirimAdaylari(T.birimler, "M").map((x) => x.id), ["b-m"]);
bekle("proses kayıtları ara işaretiyle", E.receteProsesKayitlari(T.prosesler, T.araProsesler).map((x) => `${x.id}:${!!x.ara}`), ["p-kesim:false", "a-nakis:true"]);

console.log("K — A3-E3: kimlik eki yalnız ANLAMI DEĞİŞTİRMEYEN eşlemede onayı korur");
// Lacivert iki kayıt (ip), Taba tek kayıt. Satırın adı model 1'in bulacağı varyantı belirler; ek başka varyanta yönlendirirse onay korunmaz.
const ip = { id: "ip", ad: "İp", kategori: "Hammadde", variants: [{ renk: "Lacivert", renkId: "lac1", beden: "Standart" }, { renk: "Lacivert", renkId: "lac2", beden: "Standart" }, { renk: "Taba", renkId: "taba", beden: "Standart" }] };
const st2 = [...stok, ip];
const sIp = { id: "s9", proses: "Nakış", hammaddeUrunId: "ip", hammaddeAd: "İp", renk: "Taba", beden: "Standart", miktar: 1, birim: "Metre", mamulRenk: "Siyah", mamulBeden: "Tüm Bedenler" };
const uIp = { id: "u2", ad: "Bot2", kategori: "Mamul", variants: [{ renk: "Siyah", beden: "40" }], recete: [sIp] };
const onIp = { ...uIp, receteOnay: { imza: E.receteImzasi(uIp) } };
const ekTaba = { ...onIp, recete: [{ ...sIp, renkId: "taba" }], receteOnay: { ...onIp.receteOnay, kimlikEkleri: [{ satir_id: "s9", alan: "renkId", deger: "taba" }] } };
bekle("K1 «Taba» adı → tek Taba kaydı eklendi → onayli", E.receteOnayDurumu(ekTaba, st2).durum, "onayli");
const ekYonlendir = { ...onIp, recete: [{ ...sIp, renkId: "lac1" }], receteOnay: { ...onIp.receteOnay, kimlikEkleri: [{ satir_id: "s9", alan: "renkId", deger: "lac1" }] } };
bekle("K2 «Taba» adı ama ek Lacivert kaydına yönlendiriyor (başka varyant) → degisti", E.receteOnayDurumu(ekYonlendir, st2).durum, "degisti");
const sLac = { ...sIp, renk: "Lacivert" };
const onLac = { ...uIp, recete: [sLac], receteOnay: { imza: E.receteImzasi({ ...uIp, recete: [sLac] }) } };
const ekBelirsiz = { ...onLac, recete: [{ ...sLac, renkId: "lac2" }], receteOnay: { ...onLac.receteOnay, kimlikEkleri: [{ satir_id: "s9", alan: "renkId", deger: "lac2" }] } };
bekle("K3 «Lacivert» iki kayıt (ad belirsiz), biri eklendi → degisti (aynı varyant gösterilemez)", E.receteOnayDurumu(ekBelirsiz, st2).durum, "degisti");
bekle("K4 anlam denetimi: Taba→taba doğru, Taba→lac1 yanlış", [E.receteKimlikEkiAnlamKorur(uIp, { ...sIp, renkId: "taba" }, { alan: "renkId", deger: "taba" }, st2),
  E.receteKimlikEkiAnlamKorur(uIp, { ...sIp, renkId: "lac1" }, { alan: "renkId", deger: "lac1" }, st2)], [true, false]);

console.log("M — A3-E3: ara proses «malzeme gerektirmez» açık tanımı");
const AP = [{ id: "a-nakis", ad: "Nakış" }, { id: "a-baski", ad: "Baskı" }];
const uAra = { id: "u3", recete: [{ id: "n1", proses: "Nakış", prosesId: "a-nakis", hammaddeUrunId: "ip", miktar: 1 }], araProsesEklentileri: { Kesim: ["a-nakis", "a-baski"] } };
bekle("M1 satırsız + işaretsiz ara proses (Baskı) tanımsız; satırlı (Nakış) değil", E.araProsesMalzemeTanimsizlari(uAra, AP).map((x) => x.ad), ["Baskı"]);
bekle("M2 Baskı işaretlenince tanımsız kalmaz", E.araProsesMalzemeTanimsizlari({ ...uAra, araProsesMalzemesiz: ["a-baski"] }, AP), []);
bekle("M3 satır prosesId'siz model 1 satırında ADLA bağlı sayılır", E.araProsesSatiriVar({ recete: [{ proses: "Baskı", hammaddeUrunId: "ip" }] }, "a-baski", "Baskı"), true);
const dm = E.receteKimlikDamgasi({ ...uAra, araProsesEklentileri: { Kesim: ["a-nakis"] }, araProsesMalzemesiz: ["a-baski"] }, null, [], AP);
bekle("M4 bağı kalkan ara prosesin işareti kayıtta silinir", dm.araProsesMalzemesiz, []);
process.exit(hata);
