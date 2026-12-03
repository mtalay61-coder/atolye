# 149 — Aşama 1 eki: O14 (onaylı güncelleme), açık üretim–sipariş kalemi bağı, O15 kimlik taraması

**Tarih:** 3 Aralık · **Dal:** `claude/siparis-recetesi-asama1` · **Önceki:** 147 (Aşama 1), 145 (tasarım)
**Kapsam:** yerel çekirdek + birim / eşdeğerlik testleri + salt okur tarama. Canlı kurulum yok. `main`'e birleştirme yok. `surum.json` ve yayın değişmedi. Eski kayıtlara dokunulmadı. Uygulama sürümü artırılmadı (056 hâlâ hiçbir ekrana bağlı değil).

## 0. Kullanıcı kararları (3 Aralık)

> O14: Otomatik yeniden sabitleme yapma. Başlamamış emirde farkı göster; kullanıcı onayıyla reçete ve rezervasyonu tek işlemde güncelle. Güncellenene kadar o emirde iş verme dursun. Başlamış emir değişmesin.
>
> K-9'daki sırayla miktar dağıtımını yeni yapı için kullanma. Üretim–sipariş kalemi bağını kimlik ve beden miktarıyla açık kur. Aynı ürünün farklı reçeteli iki kalemini, kısmi planlama ve iptalle test et.
>
> O15 salt okur taramasını hazırla; eski reçeteleri düzeltme. Eksik kimliklerin hangi yeni işlemleri durduracağını açıkça göster.

Önceki karar (MRP beklemez) aynen geçerli. MRP başlamamış emirde güncel sonucu kullanır. Değişen şey yalnız şu: emrin **kendi** reçetesi ve rezervasyonu artık kendiliğinden değil, kullanıcı onayıyla değişir. Onaya kadar o emre iş verilmez.

## 1. Teslim edilenler

| Dosya | Ne |
|---|---|
| `src/056-siparis-recete.jsx` | Açık bağ (`srecBagHatalari`, `srecAktifBaglar`). Emir sonucu (`srecEmirSonucu`, `srecEmirGuncelSonucu`, `srecEmirSabitle`). Fark (`srecReceteFarki`). Rezervasyon (`srecEmirRezervasyonlari`). Emir durumu ve iş verme kapısı (`srecEmirDurumu`, `srecIsVermeKapisi`). Onaylı tek işlem güncelleme (`srecEmirReceteGuncelle`). MRP açık bağla yeniden yazıldı (`srecSiparisIhtiyaci`). Kimlik denetimi beden hesabının içine alındı (O15). |
| `stok-v2/guvenlik/146-sonuc-recete-cekirdek.sql` (**KURULMAZ**) | SQL eşleri: `srec_emir_sonucu`, `srec_emir_rezervasyon`, `srec_emir_guncelle_dogrula` (KR105 / KR106 / KR101 / KR100), `srec_is_verme_kapisi` (KR107), `srec_hata_tekil`, `srec_ad_dolu`. `srec_beden_sonucu`'na kimlik denetimi eklendi. SHA-256 `737e6687…8149b`. |
| `stok-v2/guvenlik/148-o15-recete-kimlik-salt-okur.sql` | O15 taraması. Salt okur: yalnız `select`; yazma, kurma ve düzeltme yok. SHA-256 `365d3e33…7a6c`. |
| `test/birim-sonuc-recete.js` | 84 test (Aşama 1'de 54). Eski K-9 kaldırıldı (bkz. §3). |
| `test/birim-sonuc-recete-esdeger.js` | P8 (emir düzeyi eşdeğerlik), SG1–SG8 (onaylı güncelleme), SK1 (iş verme kapısı) eklendi. `SREC_SQL` ile başka SQL dosyası denenebilir (bozma testi için). |

Yeni KR kodları: KR105–KR107. KR102–KR104 bilerek atlandı, çünkü yerini alan 142 / 144 belgelerinde başka anlamla geçiyorlar.

## 2. O14 — fark, iş verme kapısı, onaylı tek işlem güncelleme

**Kural**

| Emir | Sipariş reçetesi değişince |
|---|---|
| **Başlamış** (verilen kaydı, geçerli tüketim fişi ya da tamamlanmış adım) | Hiçbir şey değişmez: ne sabit reçete, ne rezervasyon. Fark hesaplanmaz. İş verme serbest. Güncelleme isteği reddedilir (EMIR_BASLAMIS / KR105). |
| **Başlamamış**, yeni yapıda (sabit reçetesi var) | Sabit reçete ve rezervasyon **kendiliğinden değişmez**. Emir "güncelleme bekliyor" olur, fark gösterilir, **iş verme durur** (RECETE_GUNCELLEME_BEKLIYOR / KR107). Kullanıcı farkı onaylayınca yeni reçete ve rezervasyonun tamamı **tek işlemde** yazılır. MRP bu arada da güncel sonucu kullanır (beklemez). |
| Başlamamış, güncel sonuç **hesaplanamıyor** (kimliksiz satır, bağsız beden, iki kalemin reçetesi çakışıyor, varyant yok) | İş verme durur (RECETE_GUNCELLENEMEZ / KR107). Güncelleme yapılamaz (RECETE_GECERSIZ / KR101). MRP emri **sabit** reçetesiyle sayar ve "güncellenemeyen" listesine koyar. |
| İptal edilmiş emir | İş verilmez. Güncelleme yapılmaz. MRP'de sayılmaz. |
| **Eski kayıt** (sabit reçetesi yok) | Bu kurallar uygulanmaz, kayda dokunulmaz. Bugünkü akışta kalır. |

**Gösterilen fark.** Satırlar standart satır (ya da eklenen malzeme) ve mamul bedeni ile eşlenir. Böylece "Toka kaldırıldı" bir çıkan + bir eklenen olarak değil, **değişen** satır olarak görünür (durum: etkin → kaldırıldı). Karşılaştırmaya özete giren alanların hepsi girer. Bu yüzden "fark boş" ile "özet aynı" her zaman aynı sonucu verir; G8 bunu altı değişiklik türünde sınar. Kullanıcı ekranda görmediği bir değişikliği onaylamış olamaz.

**Onay protokolü (sunucu istemciye güvenmez).** İstemci yalnız ekranda onayladığı farkın iki ucunun özetini gönderir: `{eskiOzet, yeniOzet}`. Satır göndermez. Sunucu (`srec_emir_guncelle_dogrula`) şu sırayla denetler:

1. Eski kayıt mı? Evet ise KR106.
2. Emir başlamış ya da iptal mi? Evet ise KR105.
3. Güncel sonucu **kendi verisinden** hesaplar. Hata varsa KR101.
4. Değişiklik yoksa KR106.
5. `eskiOzet` emrin şu anki sabit özeti değilse (arada başka bir güncelleme olmuş) KR106.
6. `yeniOzet` sunucunun hesapladığından farklıysa (fark gösterildikten sonra sipariş yine değişmiş) KR100.
7. Hepsi geçerse sunucunun **kendi** satırlarını ve aynı satırlardan hesaplanan rezervasyonu döndürür.

Aşama 2'de bu iki yazı tek transaction olacak. Bayat ya da yarım bir onay hiçbir şey yazmaz.

**Testler (birim, hepsi ✓)**

| # | Sınanan |
|---|---|
| G1 | B'nin farkı: Toka 38–39 değişen (etkin → kaldırıldı), etiket 38–39 eklenen, çıkan yok |
| G2 | İş verme: B durur; başlamış A serbest; eski kayıt serbest; değişiklik yokken B serbest |
| G3 | Ret: onaysız ya da eski uç yanlış → GORULEN_FARK_ESKI; yeni uç yanlış → OZET_FARKLI; başlamış → EMIR_BASLAMIS; eski kayıt → ESKI_KAYIT |
| G4 | Onaylı güncelleme tek sonuç: yeni özet = gösterilen; rezervasyon aynı reçeteden (Toka 0, etiket 55, bağcık 110); önceki özet ve güncelleme sayacı tutulur |
| G5 | Girdi emir nesnesi değişmez (yazıyı sunucu yapar) |
| G6 | Güncellemeden sonra iş verme serbest, MRP bekleyen listesi boş; aynı onayın yeniden gönderimi DEGISIKLIK_YOK |
| G7 | Fark gösterildikten sonra sipariş yine değişti → eski onayla OZET_FARKLI (bayat onay yazılmaz) |
| G8 | "Fark boş" ⇔ "özet aynı": altı değişiklik türünde |
| G9 | Başlamış A hiçbir yoldan değişmedi (MRP, durum, güncelleme) |
| K-1…K-5 | Başlamış A ve başlamamış B'nin sabit reçeteleri MRP hesabıyla değişmez. MRP güncel sonucu kullanır: Toka 60 yalnız A'dan, etiket 55 B'den, 15 planlanmamış. Listeler doğru. Tamamlanan adım ihtiyaçtan düşer. |
| SG1–SG8, SK1 | Aynı kuralların sunucu (SQL) tarafı: doğru onayda sunucunun satırları ve rezervasyonu istemcininkiyle birebir aynı. KR105 (başlamış, iptal), KR106 (değişiklik yok, eski uç, eski kayıt), KR100 (yeni uç yanlış ya da yok), KR101 (hatalı sonuç), KR107 (iş verme). Eski kayıt kapıya takılmaz. |

## 3. Açık üretim–sipariş kalemi bağı (K-9 yerine)

**Eski yol.** Bugünkü planlama (078) kalemi böler ve kaleme `planlama.referansNo` yazar. Aşama 1'deki MRP çekirdeği de aynı ürün + renk + bedende birden çok kalem olunca emir miktarını kalemlere **sırayla** dağıtıyordu (K-9). Kalemlerin reçetesi farklıysa yanlış kalemin miktarı düşülebilirdi.

**Yeni yapı.** Sırayla dağıtım yok. Her bağ ayrı bir kayıt:

```
Bağ:   { id, emirId, kalemId, olcuId, miktar, iptal? }
Kalem: { id, urunId, renkId, bedenMiktarlari: { olcuId: n }, degisiklikler, iptal? }   ← reçetenin sahibi kalem (kimlikle)
Emir:  { id, urunId, renkId, bedenMiktarlari, receteSabit, receteSabitBilgi, …, iptal? }
```

- **Planlanmamış** (kalem, beden) = max(0, kalem miktarı − o kalem ve bedene ait **aktif** bağların toplamı). İptal kalemde 0.
- **Aktif bağ:** bağ iptal değil ve emri var, iptal değil. Emir ya da bağ iptal edilince adet kendiliğinden planlanmamışa döner.
- **Bağ doğrulaması** (planlamada yeni bağı durdurur; MRP'de uyarı olarak listelenir):
  - BAG_SIPARISI_ASIYOR, BAG_EMRI_ASIYOR
  - BAG_KALEM_YOK, BAG_EMIR_YOK, BAG_URUN_UYUMSUZ
  - BAG_MIKTAR, BAG_BEDEN_EMIRDE_YOK, BAG_TEKRAR
  - BAG_KALEM_IPTAL
- **Emrin reçetesi** her bedende o bedene bağlı kalem(ler)in sonucundan gelir:
  - Aynı bedende **farklı** reçeteli iki kalem → EMIR_RECETE_CAKISMA (ayrı emir gerekir; 145 §5.3).
  - Aynı reçeteli iki kalem bir emirde birleşebilir.
  - Bağı kalmamış beden → EMIR_BEDEN_BAGSIZ.
- **Sipariş sonradan azalırsa** bağ silinmez. Aşım uyarı olarak görünür. Planlanmamış eksiye düşmez, emir tam sayılır. Ne yapılacağı kullanıcının kararı.

**Testler (birim, hepsi ✓).** Kurgu: K1 standart (Toka var), K2 aynı ürün ve renk, Toka **kaldırılmış**.

| # | Sınanan | Sonuç |
|---|---|---|
| M1–M3 | İki kez sayma yok (açık bağla) | Toka 200 = 140 planlanmamış + 60 emirden; bütün malzemelerde emirli ve emirsiz toplamlar aynı |
| M4 | Emir siparişten fazla üretir (bağ 10, emir 15) | Planlanmamış 0; emir tam sayılır (210); uyarı yok |
| M5 | Bağ kalemi ya da emri aşamaz | Hata; MRP'de eksiye düşmez |
| M6 | Bağ doğrulama kodları | Altı kodun hepsi doğru başvuruyla |
| T1 | Emirsiz | Toka 40, yalnız K1'den |
| T2 | Farklı reçeteli K1 + K2 aynı bedende tek emirde | Sabitlenmez: EMIR_RECETE_CAKISMA |
| T3 | Aynı reçeteli iki kalem tek emirde | Sabitlenir |
| T4–T5 | Kısmi planlama: E-1 K1'den 6, E-2 K2'den 5 | Planlanmamış K1 36:4 37:10, K2 36:0 37:5. Toka 40 = 28 + 12; E-2'den Toka yok. Her emir kendi kaleminin reçetesiyle sabit. |
| T6 | Kalem, emir ve bağ sırası tersine çevrilir | Sonuç aynı (**sırayla dağıtım yok**) |
| T7 | Kalan ikinci emirle planlanır | K1 tamamen bağlı; Toka E-1 12 + E-3 28 |
| T8 | Emir iptal | E-1 sayılmaz, bağı düşer; K1 36 yeniden 10 planlanmamış |
| T9 | Yalnız bağ iptal | E-1 üretimi sayılır (12), K1 36 yeniden 10 planlanmamış; fazla üretim açıkça görünür (Toka 52) |
| T10 | Kalem iptal | Planlanmamış 0. Başlamamış E-2 bağsız kalır: güncellenemez, sabit reçetesiyle sayılır, iş verme durur, BAG_KALEM_IPTAL uyarısı. |
| T11 | Sipariş azaldı (K1 36: 10 → 4, bağ 6) | BAG_SIPARISI_ASIYOR uyarısı; planlanmamış 0; E-1 tam sayılır |
| T12 | K1'de Toka kaldırıldı, E-1 **başlamış** | E-1 sabit reçetesiyle (Toka 12); iş verme serbest; güncelleme EMIR_BASLAMIS |
| T13 | Aynı değişiklik, E-1 **başlamamış** | Güncelleme bekler, iş verme durur, fark: `s-toka@o36` |

**P8 eşdeğerlik:** emir sonucu + hatalar (sırasıyla) + özet + rezervasyon, istemci = sunucu.

| Tohum | Kurgu | Çakışma | Bağsız beden | Temiz | Fark |
|---|---|---|---|---|---|
| 20261203 | 1000 | 161 | 486 | 50 | 0 |
| 20261203 | 5000 | 841 | 2384 | 251 | 0 |
| 7 | 5000 | 839 | 2406 | 252 | 0 |

**145 kararlarına etkisi**

- **O1 değişti.** Değişikliğin sahibi artık **kalem kimliği**. Eskiden "model + beden, kalem kimliğiyle değil" idi. Kullanıcı aynı ürün ve renkte farklı reçeteli iki kalem istiyor; bu ancak kalem kimliğiyle olur.
- **Bunun sonucu:**
  - Kalem bölme (078) yeni yapıda **yapılmaz**. Kısmi planlama bağ kaydıdır.
  - "Tekrarları Birleştir" (325) farklı değişiklikli kalemleri birleştirmemeli. Bu konu 2. aşama kapsamında.

## 4. O15 — kimliği eksik reçete satırı

**Çekirdek değişikliği.** Önceden kimlik denetimi yalnız sipariş onay kapısındaydı. Kimliksiz satır sonuç hesabında sessizce düşüyordu; sabitleme ya da güncelleme o satırı **eksik** sabitleyebilirdi. Artık denetim beden hesabının içinde (JS ve SQL aynı). Hata sonucun parçası olduğu için aşağıdaki **bütün** yeni işlemleri durdurur.

| Kod | Ne eksik | Kapsam |
|---|---|---|
| SATIR_KIMLIKSIZ (id) | satır kimliği | ürünün **her** kalemi |
| SATIR_KIMLIKSIZ (renk) | `mamulRenkId` | ürünün **her** kalemi (hangi renge ait olduğu bilinmez) |
| SATIR_KIMLIKSIZ (beden) | `mamulOlcuId` ("Tüm Bedenler" değil) | ürünün **o renkteki** kalemleri |
| SATIR_RENK_KIMLIKSIZ | hammadde rengi adla yazılı, `renkId` yok | o renk ve bedendeki kalem (kalemde satır kaldırılır ya da değiştirilirse durmaz) |
| SATIR_OLCU_KIMLIKSIZ | hammadde ölçüsü adla yazılı, `olcuId` yok | aynı |
| VARYANT_YOK | kimlikler dolu ama etkin varyant yok | aynı (zaten vardı) |

**Hangi yeni işlemler durur, hangileri durmaz** (I9 ve I10 birim testleri)

| İşlem | Durur mu |
|---|---|
| (a) Sipariş onayı | **Durur** |
| (b) Planlamada emir sabitleme | **Durur** |
| (c) Başlamamış emrin onaylı reçete güncellemesi | **Durur** (KR101) |
| (d) Başlamamış, yeni yapıdaki emre iş verme | **Durur** (KR107) |
| Başlamış emre iş verme, sabit reçetesi | Durmaz |
| Eski kayıtlar (sabit reçetesiz emir, eski sipariş) | Durmaz; bugünkü akışta kalır, dokunulmaz |
| MRP | Hesaplanır; hatalı kalem `kalemHatalari`nda, hatalı emir `guncellenemeyen`de listelenir |
| Bugünkü uygulama | Değişmez; bu satırları bugünkü gibi adla çalıştırmaya devam eder |

**Tahmin yok.** Hammadde rengi "Standart" ya da "Renksiz" adıyla yazılıp kimliği yoksa da hata verir. Canlıda gerçek bir "Standart" renk kaydı var (`renk-mwbwi57k-hftl`); hangisinin kastedildiği tahmin edilmez. Adı boş olan (yalnız boşluk dahil) satır renksiz ve ölçüsüz sayılır; bu tahmin değil. Bu kural kullanıcı kararına açık (O18).

**Birim testleri I1–I10 (hepsi ✓)**

| # | Sınanan |
|---|---|
| I1 | Kimliği eksik satır ürünün her kaleminde hata verir ve hiçbir kaleme eklenmez |
| I2 | Satır kimliği yok |
| I3 | Beden kimliği yok: yalnız Bej durur, Siyah etkilenmez |
| I4 | Renk adla yazılı: kartın renksiz varyantına **sessizce bağlanmaz** (önceki çekirdek bağlıyordu, açık kapatıldı) |
| I5 | Boş ad → renksiz, hata yok |
| I6 | "Standart" / "Renksiz" adı kimliksiz → hata |
| I7 | Ölçü adla yazılı |
| I8 | Kaldırılan ya da değiştirilen satırda hata yok |
| I9–I10 | Duran ve durmayan işlemler (tablodaki gibi) |

**148 taraması (salt okur).** Tek sonuç tablosu, dört bölüm:

| Bölüm | İçerik |
|---|---|
| Ö | Özet sayılar |
| Ü | Ürün başına: "DURUR: ürünün her kalemi" ya da "yalnız şu renkler", hangi işlemler, açık kalem ve emir sayısı (bağlam) |
| S | Satır listesi: ürün, satır no, kimlik, kod, mamul ve hammadde adları ile kimlikleri. Ad mamulün ya da hammaddenin kendi kayıtlarında tek kayda mı çıkıyor? (Yalnız bilgi; yazılmaz.) |
| A | Not |

**Durdurmayan ama sessiz kayıp riski olan uyarılar:**

- MAMUL_RENK_YOK: `mamulRenkId` mamulün kendi varyantlarında yok, satır hiçbir kaleme uygulanmaz.
- MAMUL_BEDEN_YOK: aynısı beden için.

Ayrıca bilgi: HAMMADDESIZ.

**Yerel sınama (`aday_a` kopyası, geri alınan transaction içinde).** 14 satırlık kurgu: her kod bir kez, doğru satırlar (kimlikli, renksiz, kullanılmaz) hiç işaretlenmedi. Hiçbir kaleme uymayan satırın hammadde tarafı ayrıca sayılmadı. Dosya Unix (LF) ve Windows (CRLF) satır sonuyla aynı çıktıyı verdi. Dosyada tek dolar işareti yok.

**Canlıda çalıştırılmadı.** Çalıştırmak kullanıcının elinde: dosyanın tamamı SQL Editor'a yapıştırılır, bir kez Run. Sonuç ürün adı içerir; paylaşmadan önce bakın.

## 5. O16 ve O17 — tam metin

**O16 — Taslak değişiklikler MRP'ye ve emre girmez (145 O3'ün devamı).**
Kalem değişikliği kaydı **taslak** iken sonuç reçetesine girmez: MRP, rezervasyon, sabitleme, onaylı güncelleme ve iş verme onu görmez. Yalnız **onaylanmış** değişiklikler sayılır. Sunucu sonuç girdisini kurarken (`srec_girdi`, Aşama 2) yalnız onaylı kayıtları alır; çekirdek kendisine verileni hesaplar.

Taslak varken:

- Sipariş ekranı kalemde "onay bekleyen değişiklik" uyarısı gösterir.
- MRP o kalemin ihtiyacını son **onaylı** sonuçla gösterir ve kalemi "taslak var" diye işaretler.
- Planlama o kalem için emir **açmaz**. Sabitlenen reçete onaylanmamış bir değişikliği ya içerir ya dışarıda bırakır; ikisi de kullanıcının niyetine aykırı olabilir.

Taslağın onaylanması sipariş değişikliğidir: başlamamış emirler "güncelleme bekliyor" olur (O14), başlamış emirler değişmez.
*Durum:* kural değişmedi. "Taslak var" işareti ve planlama engeli Aşama 2'nin (sunucu girdisi) ve 4'ün (ekran) işi; bu ekte test yok.

**O17 — Eklenen malzemenin kapsam dışı bedenlerinde "yok" satırı.**
Kalemde "ekle" değişikliği yalnız bazı bedenlere uygulanırsa (ör. müşteri etiketi 38–40), sonuç reçetesi kapsam dışı bedenlerde (36–37) aynı malzeme için `durum: "yok"`, miktar 0 satırı üretir. Kalemde kaldırılan standart satır da `durum: "kaldirildi"` olarak kalır.

Neden: teslimde sunucunun kapsam denetimi (KR096 beden kapsamı, KR098 kart açığı) her (kart, beden) için ya bir tüketim ya da açık bir "yok" bekler; tahmin etmez. Bu satırlar olmazsa:

- 36 teslimi "etiket kartı tüketilmedi" diye reddedilebilir;
- ya da denetim etiketi o bedende hiç tanımaz;
- kaldırılan Toka için "kart açığı" doğar.

*Bugün (Aşama 1):* bu satırlar üretiliyor ve özetin parçası (istemci = sunucu, P7 / P8). MRP ve rezervasyon onları saymıyor (yalnız `etkin` sayılır). Fark ekranında görünüyorlar (G1: Toka "etkin → kaldırıldı").
*Henüz yok (Aşama 2):* sunucu teslim denetiminin sabit reçetedeki "yok" ve "kaldırıldı" satırlarını tanıması. Böylece 36 teslimi etiket beklemez, kaldırılan Toka için KR098 açığı doğmaz. Bunun testi Aşama 2 takımında.

## 6. Sınama sonuçları (yerel)

| Sınama | Sonuç |
|---|---|
| `test/birim-sonuc-recete.js` | 84 / 84 ✓ |
| Eşdeğerlik 1000 kurgu | P7: 4317 satır, 764 kurguda hata, fark 0 · OZ1 fark 0 · SD1–SD5 ✓ · P8 fark 0 · SG1–SG8 ✓ · SK1 ✓ |
| Eşdeğerlik 5000 kurgu (iki tohum) | P7 fark 0 · P8 fark 0 · bütün SD / SG / SK ✓ |
| Bozma testi 1: SQL'de çakışma denetimi kapatıldı | P8 47 fark yakaladı |
| Bozma testi 2: SQL'de renk kimlik denetimi kapatıldı | P7 34, P8 31 fark yakaladı. Temiz dosya yeniden yüklendi. |
| SD4 düzeltmesi | Tohum 7'de SD4, sonuçta etkin olmayan bir satırın miktarını değiştirip boşa sınıyordu. Seçim artık sonuçta etkin, standarttan gelen satır. Tohum 7 ile tekrar ✓. Sunucu tarafında sorun yoktu. |
| 146 SQL yüklemesi | LF ✓ · CRLF ✓ · tek dolar işareti yok |
| `kontrol.sh` / `oludenetim.sh` | Temiz |
| `kosu.sh` (tam) | Temiz (§6.1) |

### 6.1 Tam koşu

`PW_CHROMIUM=/opt/pw-browsers/chromium KOSU_IS=6 ./test/kosu.sh`: çıkış 0, "tarayıcı testleri temiz".

- Birim testlerinin hepsi geçti; `birim-sonuc-recete.js` 84/84 (`kosu.sh` içinde).
- Tarayıcı senaryoları: 283/283 AYNI; FARKLI ya da HATALI yok. Hiçbir `altin-*.txt` değişmedi.
- Eşdeğerlik testi yerel Postgres istediği için `kosu.sh` dışında; sonuçları §6 tablosunda.

## 7. Açık noktalar

| # | Konu | Durum / öneri |
|---|---|---|
| O14 | Başlamamış emrin güncellenmesi | **Karar verildi (§2).** Otomatik değil; fark + onay + tek işlem; onaya kadar iş verme durur; başlamış emir değişmez. |
| O15 | Kimliksiz standart satır | **Tarama hazır (148)**, canlıda çalıştırılmadı. Eski reçeteler düzeltilmez. Durdurduğu işlemler §4'te. |
| O16 | Taslak değişiklik | Tam metin §5. Kural değişmedi. |
| O17 | "Yok" / "kaldırıldı" satırları ve sunucu kapsam denetimi | Tam metin §5. Aşama 2. |
| O18 | "Standart" / "Renksiz" **adıyla** yazılmış, kimliksiz hammadde rengi | Şimdilik hata (tahmin yok). 148'in sonucunda çok çıkarsa karar: ya bu satırlara kimlik yazan **ayrı, onaylı** bir işlem, ya da bugünkü kural ("Standart" adı = renksiz) yeni yapıda da geçerli. |
| O19 | Kalem birleştirme ("Tekrarları Birleştir", 325) ve kalem bölme (078) | Yeni yapıda farklı değişiklikli kalemler birleşmez; kısmi planlama bölme değil bağ kaydı. Aşama 2 / 4'te uygulanır. |
| O20 | Sipariş azalınca bağ aşımı (T11) | Bağ kendiliğinden kırpılmaz; uyarı. İstenirse "bağı azalt" ayrı, onaylı bir işlem olur. |

## 8. 2. aşama kapsamı (kesinleştirilmek üzere öneri)

> **Güncelleme (3 Aralık):** kapsam onaylandı (yalnız yerel) ve uygulandı. Kararlar O9 / O18 / O19 / O20, paket, sınamalar ve ölçümler: **151**. `kosu.sh`'a eklenmedi: PostgreSQL takımları şablon veritabanı ister, ayrı koşulur (151 §8).

**İçinde (yerel; kurulum yok):**

1. **Tablolar (taslak DDL, yerel PG):**
   - `siparis_recete_degisiklik` (kalem kimliği, işlem, hedef, kapsam, durum: taslak / onaylı);
   - `uretim_siparis_bag` (`emir_id`, `kalem_id`, `olcu_id`, `miktar`, `iptal`; bağ doğrulamasının kısıt ve tetikleyici karşılığı);
   - `uretim.recete_sabit` + `recete_sabit_bilgi`.
2. **`srec_girdi`:** sunucu girdisini kendi tablolarından kurar (yalnız onaylı değişiklikler, O16; aktif bağlar; katalog).
3. **Yazma işlevleri:**
   - sipariş onayı;
   - planlamada emir aç ve sabitle (bağlarla birlikte, tek işlem);
   - onaylı güncelleme (reçete + rezervasyon, tek işlem; KR105 / 106 / 100 / 101);
   - emir / bağ / kalem iptali.
4. **İş verme kapısı** (KR107) sunucuda iş verme yoluna bağlanır.
5. **Teslim denetimi sabit reçeteden okur.** "Yok" / "kaldırıldı" satırları KR096 / KR098 tarafından tanınır (O17). Eski emir R17 yolunda değişmeden kalır.
6. **Eski istemci koruması** (145 §7): sabit reçeteli emre eski yoldan yazma reddedilir.
7. **Ölçümler:** P1–P3.
8. **Takım:** O14 akışı, bağ ve iptal, O15 kapıları, eski kayıt değişmezliği. R17 regresyonu (141 / 137 / 135). `kosu.sh`.

**Dışında:** ekran (Aşama 3–4), canlı kurulum, `main`, `surum.json`, yayın, eski kayıtların dönüştürülmesi.

**Kullanıcıdan beklenen kararlar:**

- §8 kapsamı onayı;
- O9 (R18 önce mi);
- O18 (148 sonucuna göre);
- O19 / O20 öneriyle aynı mı.
