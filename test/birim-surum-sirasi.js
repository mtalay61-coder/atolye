// BİRİM — YAYIN SIRASI VE GERİ DÖNÜŞ NUMARALARI (4 Aralık; on birinci düzen 6 Aralık; on ikinci düzen 6 Aralık; on üçüncü düzen 6 Aralık; on dördüncü düzen 6 Aralık; on beşinci düzen 6 Aralık; on altıncı düzen 6 Aralık; on yedinci düzen 6 Aralık; on sekizinci düzen 7 Aralık; on dokuzuncu düzen 7 Aralık; yirminci düzen 7 Aralık; yirmi birinci düzen 8 Aralık; yirmi ikinci düzen 9 Aralık; yirmi üçüncü düzen 9 Aralık; yirmi dördüncü düzen 9 Aralık; yirmi beşinci düzen 9 Aralık; yirmi altıncı düzen 9 Aralık; yirmi yedinci düzen 9 Aralık; yirmi sekizinci düzen 9 Aralık). Kullanıcı: "İki dalın aday / geri dönüş
// numaralarını yayın sırasına göre tek tabloda düzenle; eski sürüme otomatik dönüş sorunu oluşmasın." + (6 Aralık): "Geri dönüş numarası,
// cihazların gördüğü en yüksek sürümden büyük olmalı. Üst paketler yayınlandıktan sonra 189/194'e sırayla dönülebileceğini varsayma."
// NEDEN: açık uygulama yalnız surum.json'daki sürüm KENDİSİNDEN YENİYSE kendiliğinden geçer (030 `surumeOtomatikGec` →
// `surumDahaYeniMi`). Geri dönüş, herhangi bir cihazın o ana dek GÖRMÜŞ olabileceği en yüksek numaradan küçükse o cihaz geri dönüşe
// HİÇ geçmez. Bu yüzden:
//   - her paketin KENDİ geri dönüşü (189 / 194 / 198 / 200) yalnız o paketin adayı yayındaki en yüksek numarayken kullanılabilir;
//   - üst paket yayınlandıktan sonra daha eski bir koda dönmek için DERİN geri dönüş numaraları ayrılır: tablodaki bütün numaralardan
//     yüksek ve daha eski koda daha yüksek numara (geriye doğru her adım bir öncekinden yüksek kalsın).
// Tablo `stok-v2/guvenlik/167-YAYIN-SIRASI.md` ile aynıdır; dosya #401, Proses ve plan kaydı dallarında BİREBİR aynı tutulur.
const { surumDahaYeniMi } = require("./erp.cjs");
const YAYINDA = "1.744.186";   // 6 Aralık: #400 main'de, surum.json 186 (PR #402). Yayındaki geri dönüşü 187 (124 kodu).
const YAYIN_GERI = "1.744.187";
const SIRA = [
  { is: "#401 planlama bütünlüğü", aday: "1.744.217", geriDonus: "1.744.218", geriDonusKodu: "1.744.186" },
  { is: "proses planlama", aday: "1.744.219", geriDonus: "1.744.220", geriDonusKodu: "1.744.217" },
  { is: "plan kaydı tek işlem + plan bağı koruması + sunucu doğrulamaları (174)", aday: "1.744.221", geriDonus: "1.744.222", geriDonusKodu: "1.744.219" },
  { is: "dört bölüm kapanışı (bölünmüş kalem, rezervasyon tüketimi fişle tek işlem — 178, peşin kur; 174 KR145)", aday: "1.744.283", geriDonus: "1.744.284", geriDonusKodu: "1.744.221" },
  { is: "iş verme iptali tek sunucu işlemi (196) + düğme ayrımı / açık onay (292 değişiklikleri)", aday: "1.744.293", geriDonus: "1.744.294", geriDonusKodu: "1.744.283" },
  { is: "reçete kopyalama düzeltmeleri + proses numarası + kopyada proses sırası / ara proses carisi (303–306 değişiklikleri)", aday: "1.744.306", geriDonus: "1.744.307", geriDonusKodu: "1.744.293" },
  { is: "eşleşme bekleyen kartın yeri (kaynak sırası)", aday: "1.744.317", geriDonus: "1.744.318", geriDonusKodu: "1.744.306" },
  { is: "bekleyen pozisyon kaynaktaki kartında (kart bölünmesi)", aday: "1.744.329", geriDonus: "1.744.330", geriDonusKodu: "1.744.317" },
  { is: "birleşik aday: reçetede aramalı listeler + bekleyen kart bölünmesi (329 kodu içinde)", aday: "1.744.356", geriDonus: "1.744.357", geriDonusKodu: "1.744.329" },
  { is: "stok kartında tedarikçi kodu (alışta görünür, aramada bulunur)", aday: "1.744.370", geriDonus: "1.744.371", geriDonusKodu: "1.744.356" },
  { is: "birleşik aday: renk açı fotoğrafları (urun_renk_gorselleri) + üretim silme koruması (199) + ekran metni düzeltmesi", aday: "1.744.435", geriDonus: "1.744.436", geriDonusKodu: "1.744.370" },   // 31. düzen (385 / 386, 401 / 402, 417 / 418, 433 / 434 terk)
  { is: "ambalaj (ayrı dal)", aday: "1.744.437", geriDonus: "1.744.438", geriDonusKodu: "1.744.435" },
];
// OTUZ BİRİNCİ DÜZEN (10 Aralık, birleşik aday): renk açı dalı (417 / 418) ile üretim silme dalı (433 / 434) tek dalda birleşti; ikisi de
// main 3d63b45'ten bağımsızdı, hiçbiri yayınlanmadı. Birleşik aday ilk boş numara 1.744.435 (433 / 434 kullanıldı), geri dönüşü 1.744.436
// (370 kodu). Ambalaj 437 / 438 (geri dönüş kodu 435), derin 439–450 (her biri eski numarasının 18 fazlası). 417–434 terk (417 / 418 ve
// 433 / 434 derlenmiş terk; 419–432 hiç derlenmedi). Eşikler değişmez (5a 293). GERÇEK YAYINDA 436'dan 435'e OTOMATİK dönüş YOK
// (435 < 436): renk + silme yeniden istenirse 436'dan büyük yeni numarayla derlenir.
// (GEÇERSİZ, otuz birinci düzenle değişti) OTUZUNCU DÜZEN (9 Aralık, inceleme #421 ikinci tur): 401 / 402 DERLENDİ ama yayınlanmadı; istemci yine değişti (ilk yazma sunucuda
// beklerken doğrulama okumasının önce dönmesi: "şu an görünmüyor / görünüyor — sonuç belirsiz", bekleyen kart, arka plan denetimi).
// Commit'li 401 / 402 HTML'lerinin üstüne yazılmaz → yeni aday 1.744.417 (403–416 ayrılmış olduğundan ilk boş numara), geri dönüşü
// 1.744.418 (yine 370 kodu). Ambalaj 419 / 420 (geri dönüş kodu 417), derin 421–432 (her biri eski numarasının 16 fazlası). 401–416 terk
// (401 / 402 derlenmiş terk; 403–416 hiç derlenmedi). Eşikler değişmez (5a 293).
// (GEÇERSİZ, otuzuncu düzenle değişti) YİRMİ DOKUZUNCU DÜZEN (9 Aralık, inceleme #421): 385 / 386 DERLENDİ ama yayınlanmadı (PR #421 taslak); inceleme sonrası istemci değişti
// (yanıt kaybında sunucudan doğrulama). Commit'li 385 / 386 HTML'lerinin üstüne yazılmaz → yeni aday 1.744.401 (387–400 ayrılmış
// olduğundan ilk boş numara), geri dönüşü 1.744.402 (yine 370 kodu). Ambalaj 403 / 404 (geri dönüş kodu 401), derin 405–416 (her biri
// eski numarasının 16 fazlası). 385–400 terk (385 / 386 derlenmiş terk; 387–400 hiç derlenmedi). Eşikler değişmez (5a 293).
// (GEÇERSİZ, yirmi dokuzuncu düzenle değişti) YİRMİ SEKİZİNCİ DÜZEN (renk açı fotoğrafları, 9 Aralık): 370 canlıda (surum.json 370, PR #420, main 3d63b45; site doğrulandı). Aday 1.744.385
// (372–384 ayrılmış olduğundan ilk boş numara; 372–384 hiç derlenmedi), kendi geri dönüşü 1.744.386 (370 kodu: 3d63b45 kaynağı + yalnız
// sürüm alanları). 385, eski ambalaj (372 / 373) ve derin (374–384) numaralarından büyük → ambalaj 387 / 388 (geri dönüş kodu 385), derin
// 389–400 (370 kodu için yeni 389: ambalaj yayınlandıktan sonra 386 küçük kalır; 356 kodu 390 …); 372–384 terk. Eşikler değişmez (5a 293).
// 385'in sunucu paketi AYRI ve İSTEĞE BAĞLI (urun-renk-gorselleri.sql — yeni tablo; kurulmadan özellik kapalı, 386 / eski istemciler etkilenmez).
// YİRMİ YEDİNCİ DÜZEN (GEÇERSİZ, yirmi sekizinci düzenle değişti) (tedarikçi kodu, 9 Aralık): 356 canlıda (surum.json 356, PR #418, main 591a012; site doğrulandı). Aday 1.744.370
// (358–369 ayrılmış olduğundan ilk boş numara; 358–369 hiç derlenmedi), kendi geri dönüşü 1.744.371 (356 kodu: 591a012 kaynağı + yalnız
// sürüm alanları). 370, eski ambalaj (358 / 359) ve derin (360–369) numaralarından büyük → ambalaj 372 / 373 (geri dönüş kodu 370), derin
// 374–384 (356 kodu için yeni 374: ambalaj yayınlandıktan sonra 371 küçük kalır); 358–369 terk. Eşikler değişmez (5a 293). 370'in
// sunucu paketi yok (yalnız istemci; tedarikçi kodu ürünün `ek` alanında, SQL gerekmez).
// YİRMİ ALTINCI DÜZEN (birleşik aday, 9 Aralık): #416 main'e birleşti (main 22253a2; 329 / 330 sitede, `surum.json` 317 — 329
// ETKİNLEŞTİRİLMEDİ). Bu dal main'le birleştirildi; birleşik kod = 329 + aramalı listeler. 342 bu dalda main'den (317) derlenip
// commit'lenmişti ve 329'u içermez; yap.sh commit'li HTML'in üstüne yazmayı reddeder (167: "commit'li olduğundan üstüne yazılmaz, yeni
// numara alınır") → 342 AYNI NUMARAYLA YENİDEN DERLENMEZ, terk. 343–355 (25. düzenin ayrılmışları) de terk; hiçbiri yayınlanmadı (342
// yalnız bu dalda, sitede yok). Birleşik aday ilk boş numara 1.744.356, kendi geri dönüşü 1.744.357 (329 kodu: main 22253a2 kaynağı +
// yalnız sürüm alanları). Ambalaj 358 / 359, derin 360–369 (329 kodu için 360). 329 ayrıca etkinleştirilmek ZORUNDA DEĞİL: 317 canlıyken
// doğrudan 356 yayınlanırsa 357 (329 kodu) yine 356'dan yeni ve geçerli, ama 317 koduna dönüş 330 DEĞİL (330 < 356), derin 361.
// Eşikler değişmez (5a 293). 356'nın sunucu paketi yok (yalnız istemci).
// YİRMİ BEŞİNCİ DÜZEN (GEÇERSİZ, yirmi altıncı düzenle değişti) (reçetede aramalı listeler, 9 Aralık): 317 canlıda; 329 (#416) taslak. Aday 1.744.342 (329–341 ayrılmış olduğundan
// ilk boş numara), kendi geri dönüşü 1.744.343. Sıra 329'dan SONRA: dal main'den (317) açıldı, 329'un kodunu içermez — #416 önce
// birleşirse bu dal main'le güncellenip 342 yeniden derlenir ve 343, 329 kodundan derlenir; 343 bu dalda DERLENMEDİ. 342, eski ambalaj
// (331 / 332) ve derin (333–341) numaralarından büyük → ambalaj 344 / 345, derin 346–355 (329 kodu için yeni 346); 331–341 terk.
// Eşikler değişmez (5a 293). 342'nin sunucu paketi yok (yalnız istemci).
// YİRMİ DÖRDÜNCÜ DÜZEN (bekleyen kart bölünmesi, 9 Aralık): 317 canlıda (surum.json 317, PR #415, main 1562adc; site doğrulandı). Aday
// 1.744.329 (319–328 ayrılmış olduğundan ilk boş numara; 319–328 hiç derlenmedi), kendi geri dönüşü 1.744.330 (317 kodu: 1562adc kaynağı +
// yalnız sürüm alanları). 329, eski ambalaj (319 / 320) ve derin (321–328) numaralarından büyük → ambalaj 331 / 332, derin 333–341
// (317 kodu için yeni 333); 319–328 terk. Eşikler değişmez (5a 293). 329'un sunucu paketi yok (yalnız istemci). 318 yalnız 317 en
// yüksekken geçerli; 329 yayınlandıktan sonra 306 koduna derin 334.
// YİRMİ ÜÇÜNCÜ DÜZEN (bekleyen kartın yeri, 9 Aralık): 306 canlıda (surum.json 306, PR #413; 307 = 293 kodu, main'de). Aday 1.744.317 (308–316
// ayrılmış olduğundan ilk boş numara), kendi geri dönüşü 1.744.318 (306 HTML'inden, fark yalnız sürüm satırları). 317, eski ambalaj (308 / 309)
// ve derin (310–316) numaralarından büyük → ambalaj 319 / 320, derin 321–328 (306 kodu için yeni 321); 308–316 terk (hiçbiri derlenmedi).
// Eşikler değişmez (5a 293). 317'nin sunucu paketi yok (yalnız istemci).
// YİRMİ İKİNCİ DÜZEN (reçete kopyalama, 9 Aralık): 293 canlıda (surum.json 293). Reçete kopyalama düzeltmeleri 303–306 olarak derlendi;
// 306 main'de (PR #411, yayın yok), 303 / 304 / 305 ara adaylar (derlendi, hiç yayınlanmadı → terk). Kendi geri dönüşü 1.744.307 (293 HTML'inden,
// fark yalnız sürüm satırları; 293 kaynağı + sürüm alanlarından yap.sh ile bayt bayt aynı). 306, eski ambalaj (295 / 296) ve derin
// (297–302) numaralarından büyük → ambalaj 308 / 309, derin 310–316 (293 kodu için yeni 310); 295–302 terk (hiçbiri derlenmedi).
// Eşikler değişmez (5a 293); yeni numaraların hepsi 293'ten büyük. 306'nın sunucu paketi yok (yalnız istemci).
// YİRMİ BİRİNCİ DÜZEN (I3 / 196, 8 Aralık): 283 canlıda (surum.json 283, PR #407). İş verme iptali tek sunucu işlemine taşındı (196);
// aday 1.744.293, kendi geri dönüşü 1.744.294 (283 HTML'inden, fark yalnız sürüm satırları). 292 derlendi, hiç yayınlanmadı → terk.
// 293, eski ambalaj (285 / 286) ve derin (287–291) numaralarından büyük → ambalaj 295 / 296, derin 297–302 (283 kodu için yeni 297);
// 285–292 terk (290 ve 292 derlenmişti; ötekiler hiç; 292 HTML'i dağıtımdan çıkarıldı, git geçmişinde). Eşik 5a: min_istemci_surum 1.744.293
// — 8 Aralık incelemesiyle ZORUNLU adım (cihazlar 293'te + bekleyen kayıt yok → ayrı onayla), isteğe bağlı değil.
// YİRMİNCİ DÜZEN (parmak izi, 7 Aralık): işlem tanıma kalıcı iş kimliklerini (cari, ürün, varyant, hesap, sipariş, kalem, atama) artık
// koruyor; yalnız bu gönderimde üretilen hareket kimlikleri dışarıda. Derlenmiş 274 / 275 / 281 commit'li ve 274 hiç yayınlanmadı → yeni aday
// 283 / 284; ambalaj 285 / 286, derin 287–291 (186 kodu 290); 274–282 terk. Eşik 4a = 283.
// ON DOKUZUNCU DÜZEN (B1-2 + G1, 7 Aralık): "bulunamadı" artık "ulaşmadı" sayılmıyor, yeniden denemede aynı işlem kimliği (parmak izi
// bağlı kayıtların son hâline bakmıyor), açık tamirde emir "Tamamlandı" yazılmıyor. Derlenmiş 265 / 266 / 272 commit'li ve 265 hiç
// yayınlanmadı → yeni aday 274 / 275; ambalaj 276 / 277, derin 278–282 (186 kodu 281); 265–273 terk. Eşik 4a = 274.
// ON SEKİZİNCİ DÜZEN (B1, 7 Aralık): yanıt kaybında "hiçbir değişiklik yapılmadı" yerine işlem kimliğiyle doğrulama (istemci). Derlenmiş
// 256 / 257 / 263 commit'li ve 256 hiç yayınlanmadı → yeni aday 265 / 266; ambalaj 267 / 268, derin 269–273 (186 kodu 272); 256–264 terk.
// Eşik 4a = 265 (178'in kendi önkoşulu "en az 256" — 265 bunu sağlar; 178 dosyası değişmedi).
// ON YEDİNCİ DÜZEN (GEÇERSİZ) (yayın öncesi üç madde, 6 Aralık): 178 kurulurken geri almada iade kaybı, iç 42883'ün "paket yok" sayılması (istemci) ve
// çok fişli geç tamamlamada satır başına izin (178 sunucu) düzeltildi. Derlenmiş 247 / 248 / 254 commit'li ve 247 hiç yayınlanmadı →
// yeni aday 256 / 257; ambalaj 258 / 259, derin 260–264 (186 kodu 263 derlendi); 247–255 terk. Eşik 4a = 256.
// ON ALTINCI DÜZEN (B-178, 6 Aralık): 178 oturum içinde kurulunca / geri alınınca tüketim kaybı kapatıldı (istemci her fişte sunucu işlevini
// yeniden dener; onarım kaydı yazma sunucuya ETKİLİ ulaşana dek silinmez; sunucu `rez_tuketim_tamamla` çift tüketmez). Derlenmiş 238 / 239
// commit'li → yeni aday 247 / 248; ambalaj 249 / 250, derin 251–255; 238–246 terk (238 / 239 derlenmişti, 240–246 hiç). Eşik 4a = 247.
// ON BEŞİNCİ DÜZEN (Z3, 6 Aralık): dört bölüm kapanışının istemcisi rezervasyon farkını fişle aynı sunucu işleminde göndermeye geçti
// (178). Derlenmiş 229 / 230 commit'li → yeni aday 238 / 239; 238 eski ambalaj (231 / 232) ve derin (233–237) numaralarından büyük →
// ambalaj 240 / 241, derin 242–246; 229–237 terk. Ayrıca sunucu eşiği (stk_ayar.min_istemci_surum): 163 öncesi 186, 178 öncesi 238.
// Eşik yükseldikten sonra kullanılacak her geri dönüş numarası eşikten büyük olmalı (yoksa AT001 — geri dönen cihaz yazamaz).
const ESIK = [{ adim: "0a (163 öncesi)", surum: "1.744.186", sonra: 0 }, { adim: "4a (178 öncesi)", surum: "1.744.283", sonra: 4 },
  { adim: "5a (ZORUNLU, normal kullanım öncesi: 283 cihazları iki istekli iptal yolunu kullanmasın — 197-kapi-293-uygula.sql)", surum: "1.744.293", sonra: 5 }];
// ON DÖRDÜNCÜ DÜZEN (dört bölüm kapanışı, 6 Aralık): 229 / 230 #404'ün üstüne eklendi. 229, eski ambalaj (223 / 224) ve derin (225–228)
// numaralarından büyük → yayın sırası ve "derin her şeyden yüksek" kuralı bozulmasın diye ambalaj 231 / 232'ye, derin 233–237'ye taşındı;
// 223–228 terk edildi (hiçbiri derlenmedi).
// ON ÜÇÜNCÜ DÜZEN (kapanış 5): ikinci bağımsız inceleme üç paketin kodunu yeniden değiştirdi; derlenmiş 205–210 commit'li → +12.
// DERİN GERİ DÖNÜŞ (on ikinci düzen): üst paket yayınlandıktan sonra eski koda dönüş. Hiçbiri derlenmedi; gerektiğinde o kodla derlenir.
// Daha eski kod → daha yüksek numara: 219 kodu (225) → 217 kodu (226) → 186 kodu (227) → 124 kodu (228) zinciri her adımda yukarı.
// ON İKİNCİ DÜZEN NEDENİ: bağımsız inceleme (6 Aralık) üç paketin kodunu değiştirdi; derlenmiş 188 / 193 / 197 (ve geri dönüşleri)
// commit'li olduğundan üstüne yazılmaz (yap.sh), yeni numara alınır. Yeni numaralar bugüne dek derlenen her numaradan (≤ 198) büyük.
const DERIN = [
  { kod: "1.744.370", no: "1.744.439" },   // otuzuncu düzen: ambalaj (419) yayınlandıktan sonra 370 koduna (418 artık küçük)
  { kod: "1.744.356", no: "1.744.440" },   // 417 sonrası 356 koduna (371 artık küçük)
  { kod: "1.744.329", no: "1.744.441" },   // 370 sonrası 329 koduna (357 artık küçük)
  { kod: "1.744.317", no: "1.744.442" },   // 356 sonrası 317 koduna (330 artık küçük)
  { kod: "1.744.306", no: "1.744.443" },   // 329 sonrası 306 koduna (318 artık küçük)
  { kod: "1.744.293", no: "1.744.444" },   // 317 / 329 sonrası 293 koduna (307 artık küçük)
  { kod: "1.744.283", no: "1.744.445" },   // AYRILMIŞ, HAZIR DEĞİL: 306 sonrası 283 koduna (294 küçük). Derlenip sınanana dek KULLANILAMAZ.
  { kod: "1.744.221", no: "1.744.446" },
  { kod: "1.744.219", no: "1.744.447" },
  { kod: "1.744.217", no: "1.744.448" },
  { kod: "1.744.186", no: "1.744.449" },   // gerektiğinde 186 HTML'inden derlenir
  { kod: "1.744.124", no: "1.744.450" },   // G2: #400'ün TAM geri dönüşü
  // Hiçbiri derlenmedi (9 Aralık: 295–302, 308–316, 319–328, 331–341, 343–355, 358–369, 372–384, 387–400, 403–416 ve 419–432 için depoda HTML yok; 385 / 386 ve 401 / 402 derlendi, terk; 342 derlendi, terk); kullanılmadan önce o kodun HTML'inden sürüm satırları
  // değiştirilerek derlenir ve SINANIR — derlenip sınanmadan hazır sayılmaz.
];
let kaldi = 0;
const ok = (ad, k) => { console.log(`  ${k ? "✓" : "✗"} ${ad}`); if (!k) kaldi++; };
ok("otomatik geçiş yalnız yukarı: 1.744.129, 1.744.130'dan yeni DEĞİL (eski hazırlığın sorunu)", surumDahaYeniMi("1.744.129", "1.744.130") === false);
ok("sayı sayı karşılaştırma (1.744.131 > 1.744.130, 1.744.1000 > 1.744.999)", surumDahaYeniMi("1.744.131", "1.744.130") && surumDahaYeniMi("1.744.1000", "1.744.999"));
let onceki = YAYINDA;
SIRA.forEach((x, i) => {
  ok(`${x.is}: aday ${x.aday} yayındakinden / öncekinden yeni (${onceki})`, surumDahaYeniMi(x.aday, onceki));
  ok(`${x.is}: geri dönüş ${x.geriDonus} adaydan YENİ → adayı açmış cihazlar kendiliğinden geçer`, surumDahaYeniMi(x.geriDonus, x.aday));
  ok(`${x.is}: geri dönüş kodu ${x.geriDonusKodu} = bir önceki adım`, x.geriDonusKodu === (SIRA[i - 1] || { aday: YAYINDA }).aday);
  onceki = x.geriDonus;
});
const tum = [YAYINDA, YAYIN_GERI, ...SIRA.flatMap((x) => [x.aday, x.geriDonus])];
const derinNo = DERIN.map((d) => d.no);
ok("numaralar tekil (tablo + derin)", new Set([...tum, ...derinNo]).size === tum.length + derinNo.length);
ok("her derin numara tablodaki BÜTÜN numaralardan yüksek", DERIN.every((d) => tum.every((n) => surumDahaYeniMi(d.no, n))));
// Terk edilen numaralar: 129–185 (birinci–yedinci düzen), 188–204 (sekizinci–on birinci düzen: 188/189, 193/194, 195/196, 197/198
// derlenmişti — yalnız dallarda ve geçmişte; 190–192 ve 199–204 hiç derlenmedi), 205–216 (on ikinci düzen: 205–210 derlenmişti,
// 211–216 ayrılmıştı, hiç derlenmedi).
const TERK = [...Array.from({ length: 57 }, (_, i) => `1.744.${129 + i}`), ...Array.from({ length: 29 }, (_, i) => `1.744.${188 + i}`),
  ...Array.from({ length: 6 }, (_, i) => `1.744.${223 + i}`),   // on dördüncü düzen: 223–228 (eski ambalaj + derin; hiç derlenmedi)
  ...Array.from({ length: 9 }, (_, i) => `1.744.${229 + i}`),   // on beşinci düzen: 229–237 (229 / 230 derlenmişti; 231–237 hiç)
  ...Array.from({ length: 9 }, (_, i) => `1.744.${238 + i}`),   // on altıncı düzen: 238–246 (238 / 239 derlenmişti; 240–246 hiç)
  ...Array.from({ length: 9 }, (_, i) => `1.744.${247 + i}`),   // on yedinci düzen: 247–255 (247 / 248 / 254 derlenmişti; ötekiler hiç)
  ...Array.from({ length: 9 }, (_, i) => `1.744.${256 + i}`),   // on sekizinci düzen: 256–264 (256 / 257 / 263 derlenmişti; ötekiler hiç)
  ...Array.from({ length: 9 }, (_, i) => `1.744.${265 + i}`),   // on dokuzuncu düzen: 265–273 (265 / 266 / 272 derlenmişti; ötekiler hiç)
  ...Array.from({ length: 9 }, (_, i) => `1.744.${274 + i}`),   // yirminci düzen: 274–282 (274 / 275 / 281 derlenmişti; ötekiler hiç)
  ...Array.from({ length: 8 }, (_, i) => `1.744.${285 + i}`),   // yirmi birinci düzen: 285–292 (290 / 292 derlenmişti; ötekiler hiç)
  ...Array.from({ length: 11 }, (_, i) => `1.744.${295 + i}`),  // yirmi ikinci düzen: 295–302 (eski ambalaj + derin; hiç derlenmedi), 303–305 (derlenmiş ara adaylar)
  ...Array.from({ length: 9 }, (_, i) => `1.744.${308 + i}`),  // yirmi üçüncü düzen: 308–316 (eski ambalaj + derin; hiç derlenmedi)
  ...Array.from({ length: 10 }, (_, i) => `1.744.${319 + i}`),  // yirmi dördüncü düzen: 319–328 (hiç derlenmedi)
  ...Array.from({ length: 11 }, (_, i) => `1.744.${331 + i}`),  // yirmi beşinci düzen: 331–341 (hiç derlenmedi)
  ...Array.from({ length: 14 }, (_, i) => `1.744.${342 + i}`),  // yirmi altıncı düzen: 342 (derlendi, 329'suz) + 343–355 (hiç derlenmedi)
  ...Array.from({ length: 12 }, (_, i) => `1.744.${358 + i}`),  // yirmi yedinci düzen: 358–369 (eski ambalaj + derin; hiç derlenmedi)
  ...Array.from({ length: 13 }, (_, i) => `1.744.${372 + i}`),  // yirmi sekizinci düzen: 372–384 (eski ambalaj + derin; hiç derlenmedi)
  ...Array.from({ length: 16 }, (_, i) => `1.744.${385 + i}`),   // yirmi dokuzuncu düzen: 385 / 386 (derlendi, yayınlanmadı) + 387–400 (hiç derlenmedi)
  ...Array.from({ length: 16 }, (_, i) => `1.744.${401 + i}`),   // otuzuncu düzen: 401 / 402 (derlendi, yayınlanmadı) + 403–416 (hiç derlenmedi)
  ...Array.from({ length: 18 }, (_, i) => `1.744.${417 + i}`)];  // otuz birinci düzen: 417 / 418 ve 433 / 434 (derlendi, yayınlanmadı) + 419–432 (hiç derlenmedi)
ok("terk edilen numaralar tabloda / derinde yok", TERK.every((n) => !tum.includes(n) && !derinNo.includes(n)));
// Derlenmiş terk numarasını açmış (sınama) cihaz da sonraki her numaraya kendiliğinden geçmeli: derlenen en yüksek terk 230.
const HIC_DERLENMEDI = ["1.744.190", "1.744.191", "1.744.192", ...Array.from({ length: 6 }, (_, i) => `1.744.${199 + i}`)];
const DERLENMIS_TERK = [...TERK.filter((n) => Number(n.split(".")[2]) <= 210 && !HIC_DERLENMEDI.includes(n)), "1.744.229", "1.744.230", "1.744.238", "1.744.239", "1.744.247", "1.744.248", "1.744.254", "1.744.256", "1.744.257", "1.744.263", "1.744.265", "1.744.266", "1.744.272", "1.744.274", "1.744.275", "1.744.281"];
// Yirmi birinci düzen: 290 (186 kodu) ve 292 (196 öncesi aday) 283 yayındayken derlendi; ikisi de hiç yayınlanmadı. Kendilerinden SONRA
// yayına çıkacak ilk aday 293 → her biri 293'ten ve sonraki her adaydan küçük olmalı (açmış sınama cihazı 293'e geçsin).
const DERLENMIS_TERK_21 = ["1.744.290", "1.744.292"];
// Yirmi ikinci düzen: 303 / 304 / 305 (reçete kopyalama ara adayları) derlendi, hiç yayınlanmadı → 306'dan ve sonraki her adaydan küçük.
const DERLENMIS_TERK_22 = ["1.744.303", "1.744.304", "1.744.305"];
ok("derlenmiş terk 303 / 304 / 305, 306'dan ve sonraki her adaydan küçük", SIRA.filter((x) => !surumDahaYeniMi("1.744.306", x.aday)).every((x) => DERLENMIS_TERK_22.every((n) => surumDahaYeniMi(x.aday, n))));
ok("307 (306'nın geri dönüşü) 306'dan ve derlenmiş 303–305'ten yeni; 306'yı / ara adayları açmış cihaz 307'ye geçer", ["1.744.306", ...DERLENMIS_TERK_22].every((n) => surumDahaYeniMi("1.744.307", n)));
ok("derlenmiş terk 290 / 292, 293'ten ve sonraki her adaydan küçük", SIRA.filter((x) => !surumDahaYeniMi("1.744.293", x.aday)).every((x) => DERLENMIS_TERK_21.every((n) => surumDahaYeniMi(x.aday, n))));
// 217 / 219 / 221, 229'dan önce derlendi ve 229'u açmış cihaz onlara geri GEÇMEZ — ama sıra gereği 229 ancak 221'den sonra yayınlanırdı;
// 229 / 230 / 238 / 239 / 247 / 248 / 254 / 256 / 257 / 263 / 265 / 266 / 272 / 274 / 275 / 281 hiç yayınlanmadı. Denetim: derlenmiş her terk numarası, kendisinden SONRA yayına çıkacak ilk aday olan 283'ten küçük.
ok("derlenmiş terk numaraları (129–185, 188–198, 205–210, 229–230, 238–239, 247–248, 254, 256–257, 263, 265–266, 272, 274–275, 281) 283'ten ve sonraki her adaydan küçük",
  SIRA.filter((x) => !surumDahaYeniMi("1.744.229", x.aday)).every((x) => DERLENMIS_TERK.every((n) => surumDahaYeniMi(x.aday, n))));
ok("210'a dek derlenmiş terk numaraları her adaydan küçük", SIRA.every((x) => DERLENMIS_TERK.filter((n) => Number(n.split(".")[2]) <= 210).every((n) => surumDahaYeniMi(x.aday, n))));
// EŞİK: eşik yükseldiği andan sonra kullanılabilecek her numara (o adımdan sonraki adayların kendi geri dönüşleri + bütün derin) eşikten
// büyük ya da eşit. Eşikten önceki paketlerin kendi geri dönüşleri (187 / 218 / 220 / 222) eşik 238'de kullanılmaz — zaten 238'den küçük.
ESIK.forEach((e) => {
  const kullanilir = [...adaylarIle().slice(e.sonra).map((x) => x.geriDonus), ...DERIN.map((d) => d.no)];
  ok(`eşik ${e.surum} (${e.adim}): sonra kullanılabilecek geri dönüşler (${kullanilir.map((n) => n.split(".")[2]).join(", ")}) eşikten küçük değil`,
    kullanilir.every((n) => !surumDahaYeniMi(e.surum, n)));
});
ok("eşik 283 öncesi geri dönüşler (187 / 218 / 220 / 222) 283'ten küçük → eşik 283'ten sonra zaten seçilmez", ["1.744.187", "1.744.218", "1.744.220", "1.744.222"].every((n) => surumDahaYeniMi("1.744.283", n)));
ok("178'in önkoşulu (min_istemci_surum en az 1.744.256) eşik 283 ile sağlanır", !surumDahaYeniMi("1.744.256", "1.744.283"));
ok("eşik 186: 187 / 218 / 220 / 222 eşiğin üstünde (0a'dan sonra da geri dönüş olarak çalışır)", ["1.744.187", "1.744.218", "1.744.220", "1.744.222"].every((n) => surumDahaYeniMi(n, "1.744.186")));
function adaylarIle() { return [{ aday: YAYINDA, geriDonus: YAYIN_GERI }, ...SIRA]; }

// SEÇİM KURALI + BÜTÜN GERİYE DÖNÜŞ ZİNCİRLERİ. Durum: yayınlanmış paket sayısı k (0 = yalnız 186) ve o ana dek görülen en yüksek numara.
// Hedef kod istenince: hedef, en son yayınlanan adayın geri dönüş koduysa ve o adayın KENDİ geri dönüşü görülen en yüksekten yeniyse
// kendi geri dönüş; değilse derin numara. Seçilen numara görülen en yüksekten yeni OLMALI (yoksa cihazlar geçmez).
const adaylar = [{ aday: YAYINDA, geriDonus: YAYIN_GERI, geriDonusKodu: "1.744.124" }, ...SIRA];
const enYuksek = (liste) => liste.reduce((a, b) => (surumDahaYeniMi(b, a) ? b : a));
function sec(k, hedefKod, gorulen) {
  const ust = adaylar[k];
  if (ust && ust.geriDonusKodu === hedefKod && surumDahaYeniMi(ust.geriDonus, enYuksek(gorulen))) return ust.geriDonus;
  const d = DERIN.find((x) => x.kod === hedefKod);
  return d ? d.no : null;
}
let zincir = 0, zincirHata = [];
for (let k = 0; k < adaylar.length; k++) {
  // k paketi yayınlandı: görülen = 186 … adaylar[k].aday (ara geri dönüşler kullanılmamış varsayılır; kullanılmışsa da hepsi bir sonraki adaydan küçük).
  const gorulen0 = adaylar.slice(0, k + 1).map((x) => x.aday);
  // geriye doğru her zincir: hedefler adaylar[k-1].aday, adaylar[k-2].aday, … , 124 kodu; her alt kümesi sırasıyla
  const hedefler = [...adaylar.slice(0, k).map((x) => x.aday).reverse(), "1.744.124"];
  const n = hedefler.length;
  for (let maske = 1; maske < (1 << n); maske++) {
    const yol = hedefler.filter((_, i) => maske & (1 << i));
    const gorulen = [...gorulen0];
    let simdiK = k;
    for (const h of yol) {
      const no = sec(simdiK, h, gorulen);
      zincir++;
      if (!no || !surumDahaYeniMi(no, enYuksek(gorulen))) { zincirHata.push(`${adaylar[k].aday} yayında → ${yol.join(" → ")}: ${h} için ${no || "numara yok"} (en yüksek ${enYuksek(gorulen)})`); break; }
      gorulen.push(no);
      simdiK = -1;   // bir geri dönüşten sonra artık "en son aday" kuralı yok → sonraki her adım derin numaradan
    }
  }
}
ok(`bütün geriye dönüş zincirleri (${zincir} adım) cihazların gördüğü en yüksek numaradan YENİ numarayla`, zincirHata.length === 0);
if (zincirHata.length) zincirHata.slice(0, 8).forEach((h) => console.log("     " + h));
// Somut örnekler (167'deki tablo):
ok("283 yayında → 221 koduna: 284 (kendi geri dönüşü)", sec(4, "1.744.221", ["1.744.186", "1.744.217", "1.744.219", "1.744.221", "1.744.283"]) === "1.744.284");
ok("283 yayında → 219 koduna: 222 DEĞİL, derin 397", sec(4, "1.744.219", ["1.744.283"]) === "1.744.447" && !surumDahaYeniMi("1.744.222", "1.744.283"));
ok("229 / 238 / 247 / 256 / 265 / 274'ü açmış sınama cihazı 283'e geçer; 283 yayında → 221 koduna 284 (229 / 230 / 238 / 239 / 247 / 248 / 254 / 256 / 257 / 263 / 265 / 266 / 272 / 274 / 275 / 281'den de yeni)", surumDahaYeniMi("1.744.283", "1.744.281") && sec(4, "1.744.221", ["1.744.229", "1.744.230", "1.744.238", "1.744.239", "1.744.247", "1.744.248", "1.744.254", "1.744.256", "1.744.257", "1.744.263", "1.744.265", "1.744.266", "1.744.272", "1.744.274", "1.744.275", "1.744.281", "1.744.283"]) === "1.744.284");
ok("283 yayında → 186 koduna (174 geri alınacaksa): derin 399 (290 / 301 / 315 terk)", sec(4, "1.744.186", ["1.744.283"]) === "1.744.449");
ok("293 yayında → 283 koduna: 294 (kendi geri dönüşü; 292'yi açmış sınama cihazı da geçer)", sec(5, "1.744.283", ["1.744.283", "1.744.290", "1.744.292", "1.744.293"]) === "1.744.294");
ok("293 yayında → 221 koduna: 284 DEĞİL, derin 396", sec(5, "1.744.221", ["1.744.293"]) === "1.744.446" && !surumDahaYeniMi("1.744.284", "1.744.293"));
ok("294'e dönüldükten sonra 186 koduna: derin 399 (294'ten yeni)", sec(-1, "1.744.186", ["1.744.293", "1.744.294"]) === "1.744.449");
ok("306 yayında → 293 koduna: 307 (kendi geri dönüşü; 303–305'i açmış sınama cihazı da geçer)", sec(6, "1.744.293", ["1.744.293", "1.744.303", "1.744.304", "1.744.305", "1.744.306"]) === "1.744.307");
ok("306 yayında → 283 koduna: 294 DEĞİL (294 < 306), numara derin 395 (yalnız AYRILMIŞ; hazırlanmadı, şu an kullanılamaz)", sec(6, "1.744.283", ["1.744.306"]) === "1.744.445" && !surumDahaYeniMi("1.744.294", "1.744.306"));
ok("307'ye dönüldükten sonra 283 koduna: numara derin 395 (307'den yeni; AYRILMIŞ, hazırlanmadı)", sec(-1, "1.744.283", ["1.744.306", "1.744.307"]) === "1.744.445");
ok("221 yayında → 219 koduna: 222 (kendi geri dönüşü)", sec(3, "1.744.219", ["1.744.186", "1.744.217", "1.744.219", "1.744.221"]) === "1.744.222");
ok("221 yayında → 217 koduna: 220 DEĞİL, derin 398", sec(3, "1.744.217", ["1.744.221"]) === "1.744.448" && !surumDahaYeniMi("1.744.220", "1.744.221"));
ok("221 yayında → 186 koduna: 399; 124 koduna: 400", sec(3, "1.744.186", ["1.744.221"]) === "1.744.449" && sec(3, "1.744.124", ["1.744.221"]) === "1.744.450");
ok("219 yayında → 186 koduna: 218 DEĞİL (218 < 219), derin 399", sec(2, "1.744.186", ["1.744.219"]) === "1.744.449");
ok("217 yayında → 186 koduna: 218; 124 koduna 187 DEĞİL, derin 400", sec(1, "1.744.186", ["1.744.217"]) === "1.744.218" && sec(1, "1.744.124", ["1.744.217"]) === "1.744.450");
ok("317 yayında → 306 koduna: 318 (kendi geri dönüşü)", sec(7, "1.744.306", ["1.744.306", "1.744.307", "1.744.317"]) === "1.744.318");
ok("317 yayında → 293 koduna: 307 DEĞİL (307 < 317), derin 394; 283 koduna derin 395 (AYRILMIŞ)", sec(7, "1.744.293", ["1.744.317"]) === "1.744.444" && !surumDahaYeniMi("1.744.307", "1.744.317") && sec(7, "1.744.283", ["1.744.317"]) === "1.744.445");
ok("318'e dönüldükten sonra 293 koduna: derin 394 (318'den yeni)", sec(-1, "1.744.293", ["1.744.317", "1.744.318"]) === "1.744.444");
ok("307'ye dönülmüş (306 yayındayken) cihaz 317'ye kendiliğinden geçer", surumDahaYeniMi("1.744.317", "1.744.307"));
ok("329 yayında → 317 koduna: 330 (kendi geri dönüşü)", sec(8, "1.744.317", ["1.744.317", "1.744.318", "1.744.329"]) === "1.744.330");
ok("329 yayında → 306 koduna: 318 DEĞİL (318 < 329), derin 393; 293 koduna derin 394; 283 koduna derin 395 (AYRILMIŞ)", sec(8, "1.744.306", ["1.744.329"]) === "1.744.443" && !surumDahaYeniMi("1.744.318", "1.744.329") && sec(8, "1.744.293", ["1.744.329"]) === "1.744.444" && sec(8, "1.744.283", ["1.744.329"]) === "1.744.445");
ok("330'a dönüldükten sonra 306 koduna: derin 393 (330'dan yeni)", sec(-1, "1.744.306", ["1.744.329", "1.744.330"]) === "1.744.443");
ok("318'e dönülmüş (317 yayındayken) cihaz 329'a kendiliğinden geçer", surumDahaYeniMi("1.744.329", "1.744.318"));
ok("356 yayında → 329 koduna: 357 (kendi geri dönüşü; 330'a dönülmüş cihaz da geçer)", sec(9, "1.744.329", ["1.744.329", "1.744.330", "1.744.356"]) === "1.744.357");
ok("356 yayında → 317 koduna: 330 DEĞİL (330 < 356), derin 408; 306 koduna derin 409", sec(9, "1.744.317", ["1.744.356"]) === "1.744.442" && !surumDahaYeniMi("1.744.330", "1.744.356") && sec(9, "1.744.306", ["1.744.356"]) === "1.744.443");
ok("330'a dönülmüş (329 yayındayken) cihaz 356'ya kendiliğinden geçer", surumDahaYeniMi("1.744.356", "1.744.330"));
ok("eski ayrılmış numaralar (ambalaj 295 / 296, derin 297–302) artık 306'dan küçük → kullanılamaz, terk", Array.from({ length: 8 }, (_, i) => `1.744.${295 + i}`).every((n) => surumDahaYeniMi("1.744.306", n)));
ok("eski ayrılmış numaralar (ambalaj 308 / 309, derin 310–316) artık 317'den küçük → kullanılamaz, terk", Array.from({ length: 9 }, (_, i) => `1.744.${308 + i}`).every((n) => surumDahaYeniMi("1.744.317", n)));
ok("eski ayrılmış numaralar (ambalaj 319 / 320, derin 321–328) artık 329'dan küçük → kullanılamaz, terk", Array.from({ length: 10 }, (_, i) => `1.744.${319 + i}`).every((n) => surumDahaYeniMi("1.744.329", n)));
ok("eski ayrılmış numaralar (ambalaj 331 / 332, derin 333–341) artık 342'den küçük → kullanılamaz, terk", Array.from({ length: 11 }, (_, i) => `1.744.${331 + i}`).every((n) => surumDahaYeniMi("1.744.342", n)));
ok("eski ayrılmış numaralar (aday 342 / geri dönüş 343, ambalaj 344 / 345, derin 346–355) artık 356'dan küçük → kullanılamaz, terk", Array.from({ length: 14 }, (_, i) => `1.744.${342 + i}`).every((n) => surumDahaYeniMi("1.744.356", n)));
ok("derlenmiş terk 342'yi açmış (sınama) cihaz 356'ya ve 357'ye kendiliğinden geçer", surumDahaYeniMi("1.744.356", "1.744.342") && surumDahaYeniMi("1.744.357", "1.744.342"));
ok("329 ETKİNLEŞTİRİLMEDEN 317'den doğrudan 356: 329 koduna 357 (356'dan yeni); 317 koduna 330 DEĞİL (330 < 356), derin 408; 306 koduna derin 409", sec(9, "1.744.329", ["1.744.317", "1.744.356"]) === "1.744.357" && sec(9, "1.744.317", ["1.744.317", "1.744.356"]) === "1.744.442" && !surumDahaYeniMi("1.744.330", "1.744.356") && sec(9, "1.744.306", ["1.744.317", "1.744.356"]) === "1.744.443");
ok("357'ye dönüldükten sonra 317 koduna: derin 408 (357'den yeni)", sec(-1, "1.744.317", ["1.744.356", "1.744.357"]) === "1.744.442");
ok("370 yayında → 356 koduna: 371 (kendi geri dönüşü; 357'ye dönülmüş cihaz da geçer)", sec(10, "1.744.356", ["1.744.356", "1.744.357", "1.744.370"]) === "1.744.371");
ok("370 yayında → 329 koduna: 357 DEĞİL (357 < 370), derin 407; 317 koduna derin 408", sec(10, "1.744.329", ["1.744.370"]) === "1.744.441" && !surumDahaYeniMi("1.744.357", "1.744.370") && sec(10, "1.744.317", ["1.744.370"]) === "1.744.442");
ok("eski ayrılmış numaralar (ambalaj 358 / 359, derin 360–369) artık 370'ten küçük → kullanılamaz, terk", Array.from({ length: 12 }, (_, i) => `1.744.${358 + i}`).every((n) => surumDahaYeniMi("1.744.370", n)));
ok("357'ye dönülmüş (356 yayındayken) cihaz 370'e kendiliğinden geçer", surumDahaYeniMi("1.744.370", "1.744.357"));
ok("371'e dönüldükten sonra 329 koduna: derin 407 (371'den yeni)", sec(-1, "1.744.329", ["1.744.370", "1.744.371"]) === "1.744.441");
ok("435 yayında → 370 koduna: 436 (kendi geri dönüşü; 371'e dönülmüş cihaz da geçer)", sec(11, "1.744.370", ["1.744.370", "1.744.371", "1.744.435"]) === "1.744.436");
ok("435 yayında → 356 koduna: 371 DEĞİL (371 < 435), derin 440; 329 koduna derin 441", sec(11, "1.744.356", ["1.744.435"]) === "1.744.440" && !surumDahaYeniMi("1.744.371", "1.744.435") && sec(11, "1.744.329", ["1.744.435"]) === "1.744.441");
ok("437 (ambalaj) yayında → 435 koduna: 438; 370 koduna: 436 DEĞİL, derin 439; 356 koduna: derin 440", sec(12, "1.744.435", ["1.744.437"]) === "1.744.438" && sec(12, "1.744.370", ["1.744.437"]) === "1.744.439" && !surumDahaYeniMi("1.744.436", "1.744.437") && sec(12, "1.744.356", ["1.744.437"]) === "1.744.440");
ok("eski ayrılmış numaralar (ambalaj 372 / 373, derin 374–384) 435'den de küçük → kullanılamaz, terk", Array.from({ length: 13 }, (_, i) => `1.744.${372 + i}`).every((n) => surumDahaYeniMi("1.744.435", n)));
ok("371'e dönülmüş (370 yayındayken) cihaz 435'ye kendiliğinden geçer", surumDahaYeniMi("1.744.435", "1.744.371"));
ok("436'e dönüldükten sonra 356 koduna: derin 440 (436'den yeni)", sec(-1, "1.744.356", ["1.744.435", "1.744.436"]) === "1.744.440");
ok("eski ayrılmış numaralar (aday 385 / geri dönüş 386, ambalaj 387 / 388, derin 389–400) artık 435'den küçük → kullanılamaz, terk", Array.from({ length: 16 }, (_, i) => `1.744.${385 + i}`).every((n) => surumDahaYeniMi("1.744.435", n)));
ok("derlenmiş terk 385 / 386'yı açmış (sınama) cihaz 435'ye ve 436'e kendiliğinden geçer", ["1.744.385", "1.744.386"].every((n) => surumDahaYeniMi("1.744.435", n) && surumDahaYeniMi("1.744.436", n)));
ok("yirmi dokuzuncu düzenin numaraları (aday 401 / geri dönüş 402, ambalaj 403 / 404, derin 405–416) artık 435'den küçük → kullanılamaz, terk", Array.from({ length: 16 }, (_, i) => `1.744.${401 + i}`).every((n) => surumDahaYeniMi("1.744.435", n)));
ok("derlenmiş terk 401 / 402'yi açmış (sınama) cihaz 435'ye ve 436'e kendiliğinden geçer", ["1.744.401", "1.744.402"].every((n) => surumDahaYeniMi("1.744.435", n) && surumDahaYeniMi("1.744.436", n)));
ok("otuzuncu düzenin numaraları (aday 417 / geri dönüş 418, ambalaj 419 / 420, derin 421–432) ve silme dalının 433 / 434'ü artık 435'ten küçük → kullanılamaz, terk", Array.from({ length: 18 }, (_, i) => `1.744.${417 + i}`).every((n) => surumDahaYeniMi("1.744.435", n)));
ok("derlenmiş terk 417 / 418 / 433 / 434'ü açmış (sınama) cihaz 435'e ve 436'ya kendiliğinden geçer", ["1.744.417", "1.744.418", "1.744.433", "1.744.434"].every((n) => surumDahaYeniMi("1.744.435", n) && surumDahaYeniMi("1.744.436", n)));
ok("436'ya dönülmüş cihaz 435'e KENDİLİĞİNDEN DÖNMEZ (435 < 436): yerel 435 → 436 → 435 karşılaştırması yayında yaşanmaz; yeniden renk + silme için 436'dan büyük yeni numara", !surumDahaYeniMi("1.744.435", "1.744.436"));
ok("435 yayınlanırsa 371 / 418 / 434 kullanılamaz (hepsi 435'ten küçük)", ["1.744.371", "1.744.418", "1.744.434"].every((n) => surumDahaYeniMi("1.744.435", n)));
console.log(`── surum-sirasi: ${kaldi} kaldı ──`);
process.exit(kaldi ? 1 : 0);
