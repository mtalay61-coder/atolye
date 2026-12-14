# 231 — A4 dilim 2: hakediş taslağı — ayrıntılı kapsam ve kabul ölçütleri (4. sürüm, 14 Aralık 2026)

> **4. sürüm (14 Aralık, 3. tur):** kullanıcı (§13, aynen): bölüm–proses bağı ÇOKLU; teslimin bölümünü çalışanın geçerli sınıfı ve iş
> bağlamı belirler, belirsizlikte tahmin yok; sınıf yönetimi ayrı yetkide kalır; doğrulanmış kayıt normal yolla değişmez, gerekçeli
> düzeltme yolu ileride tanımlanacak; hareket sonrası geri alma durur (teknik geri alma sınırı). Uygulandı (yerel): çoklu bağ, teslim
> ekinde iş bağlamı (`proses_bolumleri`), yeni belirsizlik nedeni `bolum_proses_tanimsiz`, ekran için okuma alanları (kaynak / ayrılmış /
> kalan tutar, sıfır tutar nedeni). Sınama 89/0 (iki taban). Ekran kapsamı **232**'de (yalnız belge). §6 ekran özeti 232 ile değişti.

> **3. sürüm (14 Aralık, 2. tur):** kullanıcı iki teknik seçimi düzeltti ve Ö-1 önerisini kabul etti (§12, aynen). Uygulandı (yerel):
> birim + miktar adımı teslimde ürün stok ayarından işçilik kaydının ekine sabitlenir (hassasiyet artık kaydın sayısından çıkarılmaz);
> ara parça TRY kuralıyla (2 ondalık, yarım yukarı) yuvarlanır, kalan kaynağı aşarsa kalanla sınırlanır, son parça kalanı alır;
> kimlikli + geçmişli ücretlendirme sınıfı (fason / parça başı / maaşlı bölüm), kimlikli bölüm–proses bağı, sınıf teslimde sabit, eski
> ve belirsiz kayıt açık doğrulama ister. Sınama 86/0 (iki taban). §9b'deki "personel her zaman ret" ve §11 sayıları bu sürümle değişti.
>
> **2. sürüm (14 Aralık):** kullanıcı K-H1–K-H8 kararlarını verdi (§9a); Ö-1 ölçüldü (§9b: fason güvenilir, personel güvenilir DEĞİL →
> personel kaydı nedenli ret, tahminle dahil edilmez; teslimde kimlikle sabitleme ÖNERİLDİ, uygulanmadı). Dilim 2'nin YALNIZ sunucu
> uygulaması ve sınamaları yerelde yapıldı (§11; `claude/model2-yerel`, `stok-v2/model2/M4-2-hakedis-taslak.sql`, rapor
> `stok-v2/model2/A4-2-RAPOR.md`). Ekran, dilim 3, ücret taşıma, canlı, main, yayın YOK. Dilim 2 kabul EDİLMEDİ — karar kullanıcıda.
> 1. sürüm metni aşağıda değiştirilmeden duruyor; kararla farklılaşan yerler §9a'da.

Kullanıcı (14 Aralık): "Ardından 2. dilim hakediş taslağının ayrıntılı kapsamını ve kabul ölçütlerini belge olarak hazırla, koduna başlama.
51 ücret adayını taşıma; canlı, main ve yayın kapsam dışında."

Bu belge **kod değildir** ve hiçbir şey kurmaz. Dilim 2'nin kodu, aşağıdaki §9 kararları verilip kullanıcı ayrıca onaylamadan yazılmaz.
51 ücret adayı taşınmaz / onaylanmaz; canlı SQL, `main`, `surum.json`, yayın bu belgenin de dilim 2'nin de dışındadır.

Dayanaklar: 229 (A4 kapsamı, 7. sürüm) — §3 A4-4 (hakediş çekirdeği), A4-5 (geri alma bütünlüğü), A4-8 (gizlilik), §4 MB-3, §5 A4-H1 /
H3 / H3a / H4 / H5 / O1–O3 / O6, §8 dilim 2 satırı; 230 (A4-1E ekranları; E2–E4 yerel kabul §6c); `stok-v2/model2/M4-mali.sql` (dilim 1;
tablo ve işlev adları buradan okundu); `stok-v2/model2/A4-1-RAPOR.md` §8 / §12.

> **ZORUNLU ölçüt (kullanıcı, 229 7. sürüm):** hakediş taslağı yalnız `stk2_a4_hakedise_uygun` true olan kayıtları alır — yani iptal
> edilmemiş ve durumu `sabit` olan işçilik kayıtları. `cakismali`, `tanimsiz`, `ucretsiz` ya da iptal edilmiş kayıt taslağa GİREMEZ. Dilim 2
> bu ölçüt sınanmadan kabule sunulmaz (aşağıda H2-U1–U6).

---

## 1. Dilim 1'den devralınan durum (koddan okundu, `M4-mali.sql`; yerel)

- **İşçilik kaydı** `stk2_iscilik_kayit`: Teslim Al işleminin her teslim satırı için bir kayıt (`islem_id` tekil). Alanlar: üretim, ürün,
  adım / proses kimliği, `atama_tur` (`normal` / `tamir`), `telafi`, `personel_id`, `usta_rol`, `adet` (sağlam teslim adedi — **hurda
  hariç**, K-A4-7), `durum` (`sabit` / `ucretsiz` / `tanimsiz` / `cakismali`), `birim_ucret`, `tutar` (= round(adet × birim_ucret, 2)),
  `iptal`, `olusturma` (teslim zamanı).
- **Hakedişe uygunluk** `stk2_a4_hakedise_uygun(kayit)`: `not iptal and durum = 'sabit'`. Dilim 2 bu işlevi TEK kaynak olarak kullanır;
  kuralı kopyalamaz.
- **Para birimi** yalnız TRY (`stk2_ucret_tanim.para_birimi` denetimi `= 'TRY'`).
- **Yetkiler** `kullanicilar[].yetkiler.ucret.{gor, tanimla, ucretsiz_dogrula, tamamla}`; işçilik listesi ayrıca Üretim ve Cari görüntüleme
  ister (`stk2_a4_iscilik_belge`; 230 §3).
- **Dikkat — adlandırma çakışması:** kayıttaki `donem_id` stok modelinin geçiş dönemidir (`stk2_donem`, D0 / D1), **hakediş dönemi
  DEĞİLDİR**. Hakediş dönemi bu dilimde ayrı tanımlanır (§3.1); iki kavram aynı adla anılmaz (ekranda "hakediş dönemi").
- **Ölçülmemiş:** kayıtta "bölüme bağlı proses" (229 A4-3: hakedişe girmez) için ayrı bir alan YOK; `usta_rol` ve atamanın kişisi var.
  Bölüme bağlı işin bu kayıtlarda nasıl ayırt edileceği dilim 2'nin kodundan ÖNCE ölçülecek (Ö-1, §9). Tahmin edilmez.

## 2. Dilim 2'nin kapsamı (229 §8 satırı, ayrıntılı)

Dönem hakedişi **taslağı**: hazırlanır, gözden geçirilir, silinir. **Onay, mali fiş, cari YOKTUR** (dilim 3). Taslak yalnız miktar AYIRIR.

| # | Kapsam maddesi | 229 dayanağı |
|---|---|---|
| D2-1 | Çalışan + hakediş dönemi seçimi; o çalışanın kayıtlarının belge belge listesi: teslim / hesaba alınan / taslakta / bekleyen | A4-4 |
| D2-2 | Satırın tamamı ya da bir kısmı taslağa alınır (kısmi miktar) | A4-4 |
| D2-3 | Satır tutarı = alınan miktar × kayıttaki dondurulmuş birim ücret (sunucu hesaplar; istemci tutar göndermez) | A4-4, A4-3 |
| D2-4 | Taslak seçilen miktarı kayıtta "hakedişte (bekliyor)" olarak ayırır; cariye, mali fişe, stoka yazmaz | A4-4, A4-H1 |
| D2-5 | **Çift hakediş engeli:** her kayıt için Σ(taslak + kesin) ≤ hakedişe esas miktar; kayıt kilitlenerek denetlenir; aşan ret (ad + kod) | A4-4, A4-H3, MB-3 |
| D2-6 | Uygunluk: yalnız `stk2_a4_hakedise_uygun` true; `tanimsiz` / `cakismali` / `ucretsiz` / iptal ret (ad + kod); malzeme verme / iade satırı seçilemez | ZORUNLU, A4-H3a, K-A4-8 |
| D2-7 | Taslak silme ve satır çıkarma ayrılan miktarı serbest bırakır | A4-H4 |
| D2-8 | İstek defteri: aynı istek kimliği → önceki sonuç; farklı içerik → ret; yanıt kaybında çift kayıt yok | A4-H5 (taslak kısmı) |
| D2-9 | Yeni tablolar gizli doğar; yazma dönüşleri görme yetkisini aşmaz | A4-O1–O3, O6 |
| D2-10 | Taslaktaki teslim geri alınınca taslak satırı düşer, taslak "değişti — yeniden gözden geçirin" işareti alır | A4-5 / A4-G2 — **229'da dilim 4; buraya çekilmesi kullanıcı kararı (K-H6)** |
| D2-11 | Ekran (A4-2E): taslak hazırlama / gözden geçirme / silme | §6 |

## 3. Kurallar

### 3.1 Hakediş dönemi
- Dönem = başlangıç ve bitiş tarihi (teslim zamanı `olusturma`'ya göre, sunucu saat dilimi açıkça belirtilir). Biçim kararı K-H2.
- Taslak, dönem içindeki uygun kayıtları **önerir**; dönem dışındaki bekleyen kayıtlar ayrı başlık altında görünür (önceki dönemden kalan).
  Dönem dışı kaydın taslağa alınıp alınamayacağı K-H2'dedir.
- Dönem kapanışı / kilidi bu dilimde YOK (onay dilim 3'te; dönem kilidi gerekiyorsa ayrı karar).

### 3.2 Çalışan
- Taslak tek çalışan içindir (`personel_id`). Fasoncu ve parça başı personel; bölüme bağlı proses hakedişe girmez (Ö-1 ölçümüne bağlı).
- Aynı çalışan için aynı anda birden çok AÇIK taslak olup olamayacağı K-H3'tedir. Hangisi seçilirse seçilsin, çift hakediş engeli (D2-5)
  MİKTAR üzerinden sunucuda işler; taslak sayısına güvenmez.

### 3.3 Miktar ve tutar
- Hakedişe esas miktar = kaydın `adet`'i (sağlam; hurda hariç). Kayıt başına **bekleyen** = adet − Σ(taslakta) − Σ(kesin) (dilim 2'de
  kesin 0'dır ama formül kesini şimdiden içerir — dilim 3 aynı denetimi kullanır).
- Kısmi miktar > 0 ve ≤ bekleyen. Ondalık kural K-H5.
- Satır tutarı sunucuda: round(miktar × kayıt.birim_ucret, 2). Taslak toplamı = Σ satır tutarı. Kısmi alımda yuvarlama farkı: bir kaydın
  bütün parçalarının toplamı kaydın `tutar`'ından kuruş farkı verebilir — kural K-H5 (önerim: son parça farkı kapatır; ayrı ölçüt H2-M4).
- İstemci tutar, birim ücret ya da uygunluk göndermez; gönderirse tanınmayan alan reddi (A4-T5 kalıbı).

### 3.4 Uygunluk (ZORUNLU)
- Taslağa ekleme ve taslağı kaydetme anında, kayıt kilit altında yeniden okunur ve `stk2_a4_hakedise_uygun` çağrılır. Yalnız ekran
  listesine güvenilmez: listede uygun görünen kayıt, gönderim sırasında iptal edilmişse ret.
- Ret iletileri ad + kod taşır, TUTAR taşımaz: "ücret tanımsız", "ücret çakışmalı — önce çözülmeli", "ücretsiz — kapandı (hakedişe girmez)",
  "teslim geri alınmış", "bekleyen miktarı aşıyor".
- Ücretsiz kayıtlar "ücretsiz — kapandı" bölümünde listelenir; hakediş satırı da sıfır tutarlı satır da oluşturmaz (K-A4-8).
- Tanımsız / çakışmalı kayıtlar listede "ücreti açık — E3'te tamamlanmalı" diye görünür, seçilemez; E3'e bağlantı (yetki varsa).

### 3.5 Serbest bırakma
- Satır çıkarma ve taslak silme ayrılan miktarı aynı işlemde serbest bırakır; silinen taslak iz olarak kalır (kim, ne zaman, gerekçe;
  satırlar silinmez, "silindi" durumuna geçer — önerim, K-H4).
- **Red** muhasebe onaylayıcısının işidir (dilim 3). Dilim 2 serbest bırakmayı tek bir sunucu yolu olarak kurar; dilim 3'teki red aynı yolu
  kullanır (yeni kural eklenmez).

### 3.6 Taslaktaki teslimin geri alınması (K-H6)
- Bugün (dilim 1) hakedişsiz teslimin geri alınması işçilik kaydını aynı işlemde iptal eder. Taslak kurulunca bu kayıt bir taslakta
  olabilir. Kural belirlenmeden dilim 2 kurulursa taslak iptal edilmiş bir kayda miktar ayırmış olur (MB-3 bozulmaz ama taslak yanlış olur).
- İki seçenek: (a) **önerim:** A4-G2 taslak kısmı dilim 2'ye çekilir — geri alma aynı işlemde taslak satırını düşürür, taslağa "değişti"
  işareti koyar, iz yazar; (b) dilim 2'de taslaktaki teslimin geri alınması açık iletiyle REDDEDİLİR, A4-G2 dilim 4'te. Kesin hakediş
  (A4-G3) dilim 2'de var olmadığı için kapsam dışıdır.
- Aynı soru çakışma çözümü / tamamlama için doğmaz: taslağa yalnız `sabit` kayıt girer ve dilim 1'de `sabit` kaydı değiştiren yol yoktur
  (A4-3b düzeltme yolu dilim 4). Dilim 4 bu yolu açarken taslak etkisini ayrıca ele alır.

### 3.7 Eşzamanlılık ve kilit sırası
- Kilit sırası: önce taslak başlığı, sonra işçilik kayıtları **kimlik sırasıyla** (`for update`). Teslim geri alma yolu (A3 / M4) işçilik
  kaydını zaten kilitler; taslak satırı düşürme aynı kilit sırasına girer — sıra belgeye yazılır ve iki oturumla sınanır (A3 kilit denetimi
  kalıbı, 208).
- İki oturum aynı kaydın son bekleyen miktarını iki ayrı taslağa almak isterse biri ret (bekleyeni aşıyor), hiçbir şey kısmen yazılmaz.

### 3.8 İstek defteri ve belirsiz sonuç
- Her yazma (taslak oluştur, satır ekle / değiştir / çıkar, taslak sil) bir istek kimliği taşır; dilim 1'deki `stk2_ucret_istek` kalıbı
  (aynı kimlik + aynı içerik → önceki sonuç; aynı kimlik + farklı içerik → ret; sonuç aynı istek kimliğiyle sorgulanarak doğrulanabilir).
- İstemcide ortak belirsiz kayıt kalıbı (230 §6c, ölçüldü): sonuç belirsizse "Sonucu doğrula"; çözülmeden başka yazma bu kaydı ezemez.
  Hakediş ekranı kendi anahtarını mı ücret ekranlarıyla ortak anahtarı mı kullanır — K-H7.

### 3.9 Gizlilik (A4-8)
- Yeni tablolar (taslak başlığı, taslak satırı, iz, istek defteri) `authenticated`'a toptan okunmaz; doğrudan yazma 42501; yalnız yetki
  denetleyen işlevler okur / yazar. `using (true)` politikası sıfır.
- Okuma: hazırlama yetkisi + ücret görme + Üretim ve Cari görüntüleme (işçilik belge kuralının aynısı; K-H1). Ücret görmeyen rol satır da
  sayı da alamaz.
- Yazma dönüşleri: tutar / birim ücret yalnız ücret görme yetkisine; ret iletileri tutar içermez (A4-O6).
- İz (hazırlayan, zaman) K-A4-5 kuralıyla: belgeyi göremeyen izi göremez (dilim 6 genel kuralı; burada yeni tabloya şimdiden uygulanır).

## 4. Veri modeli önerisi (KOD DEĞİL; ad ve alanlar kod turunda kesinleşir)

- `stk2_hakedis` (taslak başlığı): kimlik, çalışan, dönem başlangıç / bitiş, durum (`taslak` / `silindi`; dilim 3 `onay_bekliyor` /
  `kesin` / `reddedildi` ekler), `degisti` işareti + nedeni, hazırlayan, zamanlar, sürüm (bayat ekran denetimi için; M2422 kalıbı).
- `stk2_hakedis_satir`: taslak, işçilik kaydı, miktar, birim ücret (kayıttan kopya — değişmez), tutar, durum (`gecerli` / `cikarildi` /
  `dustu_geri_alma`), zamanlar. Etkin satırlar üzerinden Σ.
- `stk2_hakedis_iz`: olay (oluştur / satır ekle / değiştir / çıkar / sil / düştü), eski / yeni (jsonb), gerekçe, yapan, zaman, istek.
- Denetim görünümü `stk2_mali_denetim_v` (229 §4 önerisi) bu dilimde MB-3 ile başlar: her kayıt için Σ(etkin taslak + kesin satır) ≤ adet;
  iptal kayda bağlı etkin taslak satırı 0; uygun olmayan (`hakedise_uygun` false) kayda bağlı etkin satır 0.

## 5. Kabul ölçütleri (dilim 2)

Ölçüm biçimi 229 §5 ile aynı: sunucu sınaması gerçek PostgreSQL'de (den210_208), rol sınamaları `authenticated` + JWT iddiaları, ekran
sınaması Chromium. Her ret ad + kod taşır. Her sınamadan sonra `stk2_mali_denetim_v` 0 satır ve A3 denetimi temiz.

**Uygunluk — ZORUNLU (sınanmadan kabule sunulmaz)**
| # | Ölçüt |
|---|---|
| H2-U1 | `tanimsiz` kayıt taslağa eklenemez: ret (ad + kod), taslak / satır / iz / istek sonucu dışında hiçbir şey yazılmaz (önce / sonra sayım). |
| H2-U2 | `cakismali` kayıt eklenemez (aynı). Çözüldükten sonra (`sabit`) eklenebilir — aynı kayıtla önce ret, sonra kabul. |
| H2-U3 | `ucretsiz` kayıt eklenemez; "ücretsiz — kapandı" bölümünde görünür; sıfır tutarlı satır YOK (K-A4-8). |
| H2-U4 | İptal edilmiş (geri alınmış) kayıt eklenemez. Listede uygun görünürken araya giren geri alma → gönderimde ret (bayat ekran). |
| H2-U5 | `sabit` ve iptalsiz kayıt eklenebilir; satır tutarı = miktar × kayıt birim ücreti (sunucu); istemcinin gönderdiği tutar / birim ücret / uygunluk alanı reddedilir. |
| H2-U6 | Uygunluk kaynağı tek: `stk2_a4_hakedise_uygun` (şema / kaynak taraması: taslak işlevleri bu işlevi çağırır, kuralı kopyalamaz). |

**Taslak ve miktar (A4-H1, H3, H4, MB-3)**
| # | Ölçüt |
|---|---|
| H2-T1 | Taslak cariye, mali fişe, stoka yazmaz: `car_hareket`, `stk_fis`, `stk_hareket`, bakiye önce / sonra aynı (A4-H1). |
| H2-T2 | Listede her kayıt için teslim / hesaba alınan / taslakta / bekleyen miktarları veritabanıyla bire bir. |
| H2-M1 | Kısmi miktar: 10 adetlik kayıttan 4 → bekleyen 6; ikinci taslakta 6 → bekleyen 0; 1 daha → ret (bekleyeni aşıyor). |
| H2-M2 | Çift hakediş (A4-H3): aynı miktarı ikinci taslağa alma → ret. İki oturum aynı anda son 6'yı alır → biri kabul, öteki ret; kısmi yazma yok; kilit sırası belgede. |
| H2-M3 | MB-3 denetimi her sınamadan sonra 0 satır; denetim, elle bozulmuş bir kopyada (satır miktarı > adet) satır VERİR (denetimin kendisi sınanır). |
| H2-M4 | Kısmi alımların tutar toplamı ile kaydın `tutar`'ı arasındaki yuvarlama kuralı (K-H5) örnekle ölçülür (ör. 3 × 3,3333). |
| H2-S1 | Satır çıkarma ve taslak silme miktarı serbest bırakır, bekleyen geri gelir (A4-H4); silinen taslak ve satırlar izde kalır. |
| H2-S2 | Silinmiş taslağa yazma → ret; serbest kalan miktar yeni taslağa alınabilir. |

**İstek ve yanıt kaybı (A4-H5, taslak kısmı)**
| # | Ölçüt |
|---|---|
| H2-R1 | Aynı istek kimliği + aynı içerik → önceki sonuç, ikinci satır / iz YOK. |
| H2-R2 | Aynı istek kimliği + farklı içerik → ret, hiçbir şey değişmez. |
| H2-R3 | Yanıt kaybı (ekran): istek sunucuya ulaştı, yanıt düştü → "Sonucu doğrula" saklı gövdeyi gönderir → tek satır, tek iz; ulaşmadı → aynı gövde ilk kez işlenir. |
| H2-R4 | Belirsiz kayıt varken başka yazma gönderilmez ve kaydı ezmez (230 §6c kalıbı; bayat ekran taklidi). |
| H2-R5 | Bayat taslak: başka oturum taslağı değiştirdi → sürüm farkı ret (M2422 kalıbı), liste yenilenir, otomatik yeniden gönderim yok. |

**Geri alma (K-H6'ya bağlı)**
| # | Ölçüt |
|---|---|
| H2-G1 | (a seçilirse) Taslaktaki teslim geri alınınca: işçilik kaydı iptal, taslak satırı `dustu_geri_alma`, taslak `degisti` işaretli, iz yazılı — hepsi aynı işlemde; cari değişmez. Kısmi taslak (4 / 10) dahil. |
| H2-G2 | (b seçilirse) Taslaktaki teslimin geri alınması ad + kodla ret, hiçbir şey değişmez; A3 "Geri al" ekranı engeli bağlı taslağın adıyla gösterir (tutar göstermeden). |
| H2-G3 | Hakedişsiz teslimin geri alınması dilim 1'deki gibi (A4-G1) — regresyon. |
| H2-G4 | Yarıda kesilen işlem hiçbir şey yazmaz (taslak + satır + iz + istek birlikte ya da hiç). |

**Gizlilik ve yetki (A4-O1–O3, O6)**
| # | Ölçüt |
|---|---|
| H2-O1 | Rol rol: hazırlama yetkisi olmayan, ücret görmeyen, Üretim ya da Cari görüntülemesi olmayan rol yeni tablolardan satır da sayı da alamaz (`select`, `count`, görünüm, RPC). |
| H2-O2 | Yeni tablolara doğrudan yazma 42501; iç işlevlere toptan hak yok. |
| H2-O3 | Şema taraması: yeni tablolarda `using (true)` sıfır. |
| H2-O6 | Her taslak yazma işlevinin başarı / ret / yinelenen istek yanıtı rol rol: ücret görmeyen çağırana tutar / birim ücret dönmez (anahtar + değer taraması). |
| H2-Y1 | Yetki düzenleyicisi yeni anahtarı gösterir ve gereken eşlik eden yetkileri açıklar (a4e1 P5 kalıbı). |

**Ekran (A4-2E)**
| # | Ölçüt |
|---|---|
| H2-E1 | Çalışan + dönem seçimi; dört miktar sütunu; uygun olmayan kayıtlar seçilemez ve nedeni yazılı; ücretsizler ayrı bölümde. |
| H2-E2 | Toplu "hepsini al" düğmesi varsa (K-H8) bile sunucuya tek istek, tek işlem; açılışta yazma yok. |
| H2-E3 | Çevrimdışı: istek gitmez, kimlik / gövde korunur, dönünce kendiliğinden gönderim yok (E1 / E2 kalıbı). |
| H2-E4 | Dar yetkili oturumlar (hazırlayıcı, yalnız ücret görücü, Cari'siz) — ekran ve ağ yanıtı. |

**Regresyon**
| # | Ölçüt |
|---|---|
| H2-K1 | a4-sinama (dilim 1), a4e1, a4e2, A1–A3 sunucu ve ekran sınamaları, `./test/kosu.sh` AYNI; M4 + dilim 2 kur / geri al döngüsü şemayı aynen geri getirir. |
| H2-K2 | A3 kabul zinciri + işçilik: teslim → taslak (kısmi) → satır çıkar → geri alma (K-H6) → denetimler temiz. Onay / cari bu zincirde YOK (dilim 3). |

## 6. Ekran kapsamı (A4-2E; ayrıntısı kod turundan önce 230 kalıbında kısa bir ek)

> 4. sürümde ayrıntı **232-A4-2E-HAKEDIS-EKRAN-KAPSAMI.md**'ye taşındı; aşağıdaki özet 2. sürümdendir.

- Sekme "Hakediş taslakları" (yetkiye göre). Liste: çalışan, dönem, satır sayısı, toplam (yalnız ücret görme), durum, "değişti" işareti.
- Hazırlama: çalışan + dönem → kayıt listesi (belge: sipariş no, ürün, proses, adım, tamir / telafi işareti, teslim zamanı, teslim /
  hesaba alınan / taslakta / bekleyen, birim ücret, satır tutarı). Her satırda miktar alanı (varsayılan boş; K-H8).
- Gözden geçirme: taslak satırları, toplam, iz; "değişti" işaretli taslakta düşen satırlar adıyla.
- Silme / satır çıkarma: gerekçe zorunlu (önerim), tek kayıt paneli.
- Onay düğmesi YOK (dilim 3).

## 7. Kapsam dışı (dilim 2'de yapılmaz)

- Onay, red (muhasebe onayı yetkisi), mali fiş, cari alacak, `fis_kes` bağlantısı, olay anahtarı (dilim 3).
- Kesin hakedişteki teslimin geri alınması, iptal talebi, düzeltme belgesi (dilim 4); `sabit` kaydın düzeltilmesi (A4-3b, dilim 4).
- Ek bedel / kesinti / avans mahsubu (A6); ödeme.
- 51 ücret adayının taşınması / onaylanması; eski ücret kanalları (dilim 7a–7c); maliyet (dilim 9).
- Canlı kurulum, `main`, `surum.json`, yayın. Kapı U / C iddiası yok (229 §8).

## 8. Sınama planı (kod turunda)

1. `test/model2/a4h-sinama.js` (yeni; A3 fikstürü + M4 + dilim 2): gruplar U (uygunluk H2-U1–U6), T / M / S (miktar), R (istek), G (geri
   alma), O (gizlilik), K (zincir). Taban den210_208; ayrıca den210'da bir koşu.
2. Eşzamanlılık: iki bağlantı (A4-R kalıbı): aynı son miktar, ters sıra, geri alma ↔ satır ekleme yarışı.
3. `test/model2/a4h-ekran.js` (yeni): E1–E4, R3 / R4 / R5, dar yetkili oturumlar.
4. Regresyon: a4, a4e1 (iki taban), a4e2, A3 ekranları, a3-sinama, `./test/kosu.sh`.
5. Her önce / sonra sayımı `car_hareket`, `stk_fis`, `stk_hareket`, işçilik kayıtları ve yeni tablolar üzerinden.

## 9. Kullanıcı kararı gereken sorular (kod turundan ÖNCE)

| # | Soru | Önerim (benim seçimim; karar kullanıcıda) |
|---|---|---|
| K-H1 | Taslak hazırlama yetkisi: yeni anahtar mı, mevcut bir ücret yetkisi mi? | Yeni `hakedis.hazirla` (ya da `ucret.hakedis_hazirla`) + zorunlu eşlikçiler: ücret görme, Üretim ve Cari görüntüleme. Onay ayrı yetki ve dilim 3'te. |
| K-H2 | Hakediş dönemi biçimi; dönem dışı bekleyen kayıt alınabilir mi? | Serbest başlangıç / bitiş tarihi; dönem dışı bekleyenler ayrı başlıkta görünür ve açık seçimle alınabilir (sessizce eklenmez). |
| K-H3 | Aynı çalışan için birden çok açık taslak? | İzin verilir; çift hakediş engeli miktardan işler. (Alternatif: çalışan başına tek açık taslak — daha basit, ama iki oturum sınaması yine gerekir.) |
| K-H4 | Taslak silme: satırlar silinsin mi, "silindi" durumu mu? Gerekçe zorunlu mu? | "Silindi" durumu + iz; gerekçe zorunlu. |
| K-H5 | Kısmi miktar ondalık olabilir mi; parçaların tutar toplamı kaydın tutarından kuruş saparsa? | Miktar kaydın birimine uyar (adet ise tam sayı); kuruş farkı son parçada kapanır, ayrıca ölçülür (H2-M4). |
| K-H6 | Taslaktaki teslim geri alınınca ne olur (A4-G2'yi dilim 2'ye çekmek)? | (a): aynı işlemde satır düşer, taslak "değişti" işaretli. (b) seçilirse geri alma reddedilir. |
| K-H7 | Belirsiz sonuç kaydı: ücret ekranlarıyla ortak mı, ayrı mı? | Ayrı anahtar (`stk2:hakedis-belirsiz`) ama aynı "ezilmez" koruması; iki ekran birbirini kilitlemez. |
| K-H8 | Ekranda "bekleyenin tamamını al" kısayolu olsun mu? | Satır başına "tamamı" düğmesi evet; çalışan genelinde tek tıkla toplu alma hayır (toplu yazma ilkesi, 230 §1). |
| Ö-1 | (Ölçüm, karar değil) Bölüme bağlı proses işçilik kayıtlarında nasıl ayırt edilir? | Kod turundan önce koddan / yerel veriden ölçülür; ayırt edilemiyorsa dilim 2 bunları DURDURUR (hakedişe alınmaz, nedenli ret) ve karar sorulur. |

## 9a. Kullanıcı kararları (14 Aralık; aynen)

| Karar | Yön (kullanıcı) | Önerimden farkı |
|---|---|---|
| K-H1 | Ayrı "Hakediş hazırla" yetkisi olsun. Hazırlama, muhasebe onayı veya ödeme yetkisi vermesin. | Yok — anahtar `hakedis.hazirla`; eşlikçiler (ücret görme + Üretim / Cari görüntüleme) önerideki gibi uygulandı. |
| K-H2 | Başlangıç/bitiş tarihi seçilsin; haftalık/aylık hızlı seçim olsun. Dönem dışı kayıt açık seçim ve gerekçeyle alınabilsin, özette ayrı işaretlensin. | Gerekçe zorunluluğu eklendi. Hızlı seçim ekran turunda. |
| K-H3 | Aynı kişi için birden fazla taslak olabilir. Taslaklara ayrılan ve kesin hakedişe giren toplam miktar, uygun teslim miktarını aşamasın. | Yok. |
| K-H4 | Fiziksel silme yerine iptal durumu ve zorunlu gerekçe kullanılsın. Miktar serbest bırakılsın, geçmiş korunsun. | "Silindi" yerine "iptal" adı. |
| K-H5 | Miktar, kaynak işçilik kaydının birim hassasiyetine uysun. Kuruş farkı son parçada kapansın; parçaların toplamı kaynak tutarı aşmasın. | "Aşmasın" açık ölçüt oldu (ara parça aşağı kesilir). |
| K-H6 | Yalnız taslakta bulunan teslim geri alınırsa ilgili pay aynı işlemde taslaktan çıkarılsın; geçmiş saklansın ve taslak "değişti—yeniden kontrol gerekli" olsun. Kesinleşmiş hakediş için bu yol kullanılmasın; düzeltme 4. dilimde çözülsün. | Yok — (a). Taslak dışı başlıkta pay varsa geri alma durur (M2437). |
| K-H7 | Ayrı belirsiz işlem kaydı olabilir; aynı kaydın ezilmesini önleme ve iki sekme yarışı ölçülsün. | İstemci tarafı ekran turunda ölçülecek; sunucu tarafı (ayrı istek defteri, sonuç sorgusu) yapıldı. |
| K-H8 | Satır başına "Kalanın tamamını al" olsun; kaydetmeden önce seçilen miktar ve tutar özeti gösterilsin. | Özet için sunucuda salt okur önizleme (`stk2_hakedis_onizle`) eklendi; düğme ekran turunda. |

Ek talimat (aynen): "Önce Ö-1'i ölç: maaşlı/bölüm personeli ile hakedişe tabi fason/parça başı ayrımı güvenilir değilse tahminle dahil
etme. Ayrımın teslim anında kimlikle sabitlenmesini öner. Sonra bu kararlarla yalnız 2. dilimin sunucu uygulamasını ve sınamalarını yerelde
yap. Taslak cari veya mali fiş oluşturmasın. Uygunluk, kısmi miktar, çift ayırma, eşzamanlılık, iptal ve yanıt kaybını sına. Ekranlara, 3.
dilime, ücret taşımaya, canlıya, main'e ve yayına geçme."

## 9b. Ö-1 ölçümü — sonuç

- **Fason: güvenilir.** Rol İşi Ver anında cari kimliğiyle (`stk2_usta_fason`, geçmişli) belirlenir, işe ve teslimde işçilik kaydına
  (`usta_rol`) sabitlenir.
- **Personel: güvenilir DEĞİL.** Model 1 (`iscilikBolumu`) maaşlı bölümü bölümün personel listesi (kimlik ama sabitlenmemiş) ve bölüme
  bağlı proses ADI ile ayırıyor; Model 2 işçilik kaydı ikisini de taşımıyor. Yerel tabanlarda bölüm / personel verisi yok; canlı dağılım
  ölçülmedi (isteğe bağlı salt okur sayım: `stok-v2/model2/A4-2-O1-calisan-turu-sayim-salt-okur.sql`, yalnız sayı, kullanıcı çalıştırır).
- **Uygulanan:** taslak yalnız `usta_rol = 'fason'` kayıtları alır; personel kaydı M2431 "çalışan türü belirsiz" ile reddedilir.
- **Öneri (uygulanmadı):** kimlikli çalışan türü tablosu (parça başı / maaşlı bölüm, geçmişli), bölüm–proses bağı kimlikle, teslimde
  kayda `hakedis_sinifi` sabitlenir; geçmiş sınıfsız kayıtlar tahminle değil açık eşlemeyle. Ayrıntı A4-2-RAPOR §1.

## 11. Dilim 2 sunucu uygulaması (yerel) — kabul ölçütleriyle eşleşme

Rapor: `stok-v2/model2/A4-2-RAPOR.md` (dal `claude/model2-yerel`). Sınama `test/model2/a4h-sinama.js`: den210_208 66/0, den210 66/0;
dilim 1 sınaması M4-2 kuruluyken 115/0; kilitsiz bozma denemesi 5 ✗ (beklenen).

| §5 ölçüt grubu | Karşılayan sınama | Not |
|---|---|---|
| Uygunluk H2-U1–U6 (ZORUNLU) | H-U2–U10 | Ek: Ö-1 personel reddi (H-U6). |
| Miktar / çift hakediş / MB-3 | H-M1–M8, H-S1, H-E1, H-E8, H-D1 | |
| Serbest bırakma | H-S1–S6 | |
| Geri alma (K-H6) | H-G1–G6, H-E5, H-E6, H-D2 | Kesin hakediş yolu yalnız bozuk veriyle (D2). |
| Eşzamanlılık | H-E1–E8 | Kilit beklemesi her yarışta ölçüldü. |
| İstek / belirsiz sonuç (sunucu) | H-R1–R6, H-E4 | İstemci belirsiz kaydı ekran turunda. |
| Gizlilik / yetki | H-K6, H-O1–O5 | |
| Cari / mali fiş yok | H-C1 | 65 tablonun içerik özeti önce = sonra. |
| Ekran ölçütleri (§6), H2-E* | — | YAPILMADI (kapsam dışı bu turda). |

## 10. Bu belgenin durumu

1. sürüm: yalnız kapsam ve kabul ölçütleri. Kod, SQL, ekran YOK. Dilim 2'nin kodu K-H1–K-H8 kararları ve Ö-1 ölçümünden sonra, ayrı
onayla başlar. 51 aday taşınmadı; canlı / `main` / yayın yok.

2. sürüm: kararlar (§9a), Ö-1 sonucu (§9b), dilim 2 sunucu uygulaması yerelde (§11). Ekran, dilim 3, ücret taşıma, canlı, `main`, yayın
YOK. Dilim 2 kabul edilmedi; personel (parça başı) hakedişi Ö-1 önerisine karar verilene dek kapalı.

3. sürüm: 2. tur düzeltmeleri ve Ö-1 uygulaması yerelde (§12). Ekran, dilim 3, ücret taşıma, canlı, `main`, yayın YOK. Dilim 2 kabul
edilmedi. 86/0 ölçülen fason ve parça başı akışlarını destekler; parça başı hakedişin bütün kapsamının (ekran, canlıdaki eski kayıtların
doğrulanması, bölüm verisinin elle tanımlanması) tamamlandığı anlamına gelmez.

## 12. 2. tur (14 Aralık) — kullanıcı düzeltmesi ve Ö-1 kararı

**Kullanıcı (aynen):** "Fason hakediş taslağının sunucu kapsamı olumlu; personeli tahminle dahil etmemek doğru. Ancak iki teknik seçim
düzeltilmeli: Miktar hassasiyeti kaydın sayısından çıkarılmamalı. “10” yazılmış olması yalnız tam sayı kullanılabileceğini kanıtlamaz.
Birim ve miktar adımı teslimde sabitlenmeli; taslak bunu kullanmalı. Ara tutarları sürekli aşağı kesmek yerine para biriminin
belirlenmiş yuvarlama kuralı uygulanmalı. Son parça kalan kuruş farkını kapatmalı; satır çıkarma/iptal ve yeniden paylaştırmada toplam
kaynak tutarı aşmamalı. … İstanbul saatine göre teslim günü uygundur. Ö-1 önerisini kabul ediyoruz: çalışan için kimlikli, geçmişli
ücretlendirme sınıfı kur — fason / parça başı / maaşlı bölüm. Bölüm–proses bağı kimlikle tutulsun. Sınıf teslim anında işçilik kaydına
sabitlensin; sonraki değişiklik geçmiş teslimi değiştirmesin. Fason ve parça başı kayıtlar uygunluk koşullarıyla hakedişe girebilsin;
maaşlı bölüm kayıtları bu hakedişe girmesin. Eski personel kayıtlarını tahminle sınıflandırma; açık doğrulama gereksin. Önce bu sınırlı
sunucu tamamlamasını ve sınamalarını raporla. Ekranlara, 3. dilime, ücret taşımaya, canlıya, main’e ve yayına geçme. 66/0, ölçülen fason
akışını destekliyor; tüm parça başı hakediş kapsamının tamamlandığı anlamına gelmiyor."

**K-H5 yeni hâli:** birim + miktar adımı teslimde `urun_stok_ayar`'dan (ana birim; `adim` ya da `10^-ondalik`) işçilik kaydının ekine
(`stk2_iscilik_sinif`) yazılır, bir daha değişmez; taslak miktarı adımın tam katı olmalı (M2436). Ara parça = TRY kuralıyla
(`round(·, 2)`, M4 kayıt tutarıyla aynı) yuvarlanmış (miktar × birim ücret), kalan kaynağı aşamaz (aşarsa kalanla sınırlanır,
`sinirlandi`); tamamlayan parça kalanı alır. Σ ≤ kaynak her an; tamamlanınca eşit.

**Ö-1 uygulaması:** `stk2_calisan_sinif` (cari kimliği → sınıf, maaşlı bölümde bölüm kimliği; geçmişli), `stk2_bolum_proses` (bölüm ↔
proses kimliği; ad eşlemesi yok), teslim eki `stk2_iscilik_sinif` (sınıf + kaynak + belirsizlik nedeni + birim + adım). Teslimde kural:
fason rolü → fason (çalışan başka sınıftaysa çelişki); personel rolü → çalışan sınıfı (yok → tanımsız; fason → çelişki; maaşlı → maaşlı;
parça başı + proses bir bölüme bağlı → çelişki; parça başı → parça başı). Belirsiz ve eski (eki olmayan) kayıt yalnız
`stk2_iscilik_sinif_dogrula` ile, gerekçeli, tek tek, bir kez. Yetki `hakedis.sinif_yonet` + Üretim / Cari görüntüleme (**benim
seçimim**); hazırlama ile sınıf yönetimi birbirini vermez.

**Sınama (yerel):** `test/model2/a4h-sinama.js` den210_208 **86/0**, den210 **86/0**; dilim 1 M4-2 kuruluyken 115/0; kilitsiz bozma 4 ✓ /
5 ✗ (beklenen). Yeni gruplar: Y (yuvarlama, sınırlama, çıkar / iptal / yeniden paylaştırma Σ ≤ kaynak), P (sınıf, bağ, teslimde
sabitlik, ürün ayarı sonradan değişince eski adım korunur, eski kayıt doğrulaması, eşzamanlı sınıf tanımı, doğrudan yazma). Ayrıntı ve
açık kalanlar: `stok-v2/model2/A4-2-RAPOR.md` (§5, §6).

## 13. 3. tur (14 Aralık) — çoklu bölüm bağı, belirsizlik reddi, doğrulama düzeltme yolu, ekran kapsamı

**Kullanıcı (aynen):** "İki düzeltme doğru yönde. Ancak “bir proses yalnız bir bölüme bağlanabilir” kuralı gereksiz bir işletme kısıtı
oluşturabilir. Aynı proses farklı bölümlerde yapılabilir. Sınıf yönetiminin ayrı yetkide olması uygun; hakediş hazırlama yetkisi bunu
sağlamasın. Bölüm–proses bağı çoklu olabilsin. Teslimin bölümünü çalışanın geçerli sınıfı ve iş bağlamı belirlesin; belirsizlikte tahmin
yapılmasın. Doğrulanan kayıt normal düzenlemeyle değişmesin. Yanlış doğrulamanın gerekçeli düzeltme yolu ileride açıkça tanımlansın;
“tek seferlik” geri dönülmez hata anlamına gelmesin. Hareket sonrası paket geri almasının veri kaybını önlemek için durması uygun. Bunu
teknik geri alma sınırı olarak belgelemeye devam et. Çoklu bölüm bağını ve belirsizlik reddini hedefli sına. Ardından 2. dilim ekran
kapsamını belge olarak hazırla: sınıf/bağ yönetimi, eski kayıt doğrulama, hakediş adayları, kısmi pay, taslak, iptal ve belirsiz işlem.
Ekranlarda miktar kadar birim, kaynak tutar, ayrılmış tutar ve kalan tutar açık olsun. Kuruş nedeniyle sıfır tutarlı kalan paylar
“ücretsiz iş” olarak sınıflandırılmasın. Henüz ekran koduna, 3. dilime, canlıya, main’e veya yayına geçme. 86/0 sunucu ölçümü olumlu.
Yerel kabul için kalan sınırlar ve ekran akışı ayrı tutulmalı; A4’ün tamamı bitmiş sayılmamalı."

**Teslim kuralı (yeni):** fason rolü → aynı. Personel rolünde: sınıf yok → `sinif_tanimsiz`; fason → `celiski_fason_rol`; maaşlı bölüm X
→ proses X'e bağlıysa maaşlı X (eşleşen bağ kimliği sabit), hiç bağlı değilse `bolum_proses_tanimsiz`, yalnız başka bölümlere bağlıysa
`celiski_bolum_proses`; parça başı → parça başı (bağ ne olursa olsun — **benim seçimim**, 2. turdaki "bağlı proseste parça başı =
çelişki" kuralının yerine; çoklu bağda o kural her bağlı proseste parça başı çalışanı belirsize düşürürdü). Ek, prosesin teslim anındaki
bütün bağlarının bölümlerini (`proses_bolumleri`) taşır.

**Doğrulama:** doğrulanmış kayıt normal doğrulamayla değişmez (M2439, "düzeltme yolu henüz tanımlı değil"). Düzeltme yolu tasarım notu
(uygulanmadı): ek yerinde değişmez; ayrı ekleme-yalnız düzeltme kaydı, ayrı yetki, gerekçe; etkin taslak payı varsa taslaktan düşer +
"değişti"; kesin hakedişte dilim 4 düzeltme belgesi. Kullanıcı onayı olmadan uygulanmaz.

**Teknik geri alma sınırı:** geri alma yalnız M4-2'den sonra hiç hareket yokken çalışır; ilk teslimden sonra durur (teslim eki yeniden
üretilemez). Devre dışı bırakma yolu tasarlanmadı.

**Sınama (yerel):** a4h den210_208 **89/0**, den210 **89/0**; a4 (`A4_M42=1`) 115/0; kilitsiz bozma 4 ✓ / 5 ✗ (beklenen). Hedefli yeni
ölçütler: H-P3 (bağsız proses → `bolum_proses_tanimsiz`), H-P4 (çoklu bağ; yalnız başka bölüm → çelişki; kendi bölümü de bağlı → maaşlı;
parça başı → parça başı), H-P4b (belirsizin doğrulaması; doğrulanmışa ikinci doğrulama M2439), H-P5 (bir bağ kalkar, diğeri kalır; eski
ekler değişmez), H-P9b (eşzamanlı aynı çift), H-Y6b (kaynak / ayrılmış / kalan tutar; sıfır tutarlı kuruş payı ücretsiz değil).
Ayrıntı: `stok-v2/model2/A4-2-RAPOR.md` §0, §5, §6. **Ekran kapsamı: 232** (yalnız belge; kod yok).

**Ayrı tutulan iki liste:** (1) yerel sunucu kabulü için kalan sınırlar → A4-2-RAPOR §6; (2) ekran akışı ve kabul ölçütleri → 232 §9.
Sunucu ölçümü ekran akışını kanıtlamaz; A4'ün tamamı ve dilim 2 kabul edilmedi.

## 14. 4. tur (14 Aralık) — kullanıcı kararları, sunucu ekleri, ekranlar (YALNIZ YEREL)

Kullanıcı kararları (aynen özet): parça başı çalışan bağlı proseste de parça başı; teslimde sabitlenen sınıf esas. Doğrulama ekranı teslim
anındaki sınıfı ve bölüm–proses bağlarını gösterir, güncel bilgi ayrı ve yalnız bilgi amaçlı. Maaşlı doğrulamada bölüm normalde teslim
bağlamından; bağlam eksik / yanlışsa yalnız sınıf yönetimi yetkisiyle, zorunlu gerekçe ve ayrı izle; eski anlık kayıt değişmez. Taslak ve
sınıf için ayrı belirsiz anahtarlar; gerçek iki sekme sınansın. Yetkiler birbirini vermesin. Taslak cari / mali fiş oluşturmasın.

Uygulama ve ölçümler: `stok-v2/model2/A4-2-RAPOR.md` §00 (dal `claude/model2-yerel`). Özet:
- Sunucu: teslim anı / bugün ayrı okuma (bekleyenler + yeni ayrıntı ucu), bağlam dışı bölüm + ayrı iz tablosu. **Güvenlik düzeltmesi:**
  10 yazma ucunda yetki istek defterinden önce (yetkisiz tekrar ilk sonucu alıyordu; önce kanıtı H-P16 17/1). a4h 94/0 (iki taban), a4 115/0.
- Ekranlar (istemci 1.744.915): «Hakediş taslağı» ve «Ücretlendirme sınıfları» ayrı sekmeler; ekran sınaması 42/0 (yetki, kısmi pay, son
  parça, kuruş kalanı, teslim geri alma → değişti, iptal, çevrimdışı, yanıt kaybı, iki sekme; cari / mali içerik değişmedi).
- **İstemci bulgusu:** belirsiz kaydın localStorage + kilitle alınması sekmeler arasında tek sıra vermiyordu (deney 200'de 19); asıl kayıt
  IndexedDB'ye alındı (0).
- Ekrandan ölçülmeyen 232 §9 ölçütleri A4-2-RAPOR §00.5'te listeli; kapanmış gösterilmez.

Durum: dilim 2'nin son kabulü kullanıcıda (ekran akışıyla birlikte). Dilim 3, ücret taşıma (51 aday), canlı, main, yayın YOK.

## 15. 5. tur (14 Aralık) — kabul öncesi: yetki sırası / sahiplik, eksik ekran ölçümleri, yerel kabul sunumu

Kullanıcı (aynen): "2. dilimin ölçülen taslak akışı olumlu; tam yerel kabulden önce iki sınırlı işi kapatalım." · "Kayıtlı istek sonucu
döndürülmeden önce güncel yetki, işlem türü ve gerekiyorsa sahiplik denetlensin." · "İlgili sınamalar geçince 2. dilimi yalnız hakediş
taslağı sunucu ve ekran kapsamıyla yerel kabule sun. Sayfalama/canlı hacim sınırı açık kalsın." · "Bu kabul, hakedişin onaylanıp borca
dönüşmesini henüz kapsamıyor."

- **Sunucu (dal `claude/model2-yerel`):** dilim 1'in altı yazma ucunda yetki istek defterinden önce; `stk2_a4_istek` ve `stk2_a4h_istek`
  başkasının isteğinde M2426; `stk2_hakedis_istek_sonuc` başkasının isteğini döndürmez. Önce 2/7 (eski paket, beklenen) → sonra 9/0 (a4 P);
  a4 124/0 (M4-2 kurulu / değil); a4h 95/0 (iki şablon; H-P17 yeni).
- **İstemci 1.744.916:** "Sonucu doğrula"da yetki / sahiplik reddi saklı kaydı silmez (işlem yapılmış olabilir).
- **Ekran (grup E, 16 ölçüt):** sınıf tanımla / değiştir (bayat M2434) / kaldır; ikinci doğrulama M2439; adım reddi M2436; satır çıkar +
  yeniden ekle; satır ekle ve doğrulamada yanıt kaybı → aynı kimlikle tek işlem (yetki kaldırılınca kayıt korunur); cari / mali tablolar
  değişmedi. Tam ekran 57/0.
- **Yerel kabule SUNULDU** (karar kullanıcıda): yalnız hakediş taslağı sunucu + ekran kapsamı. Açık: sayfalama / canlı hacim, 3. dilim
  (onay → borç), ücret taşıma, gerekçeli doğrulama düzeltme yolu, diğer ekranların belirsiz kayıt deposu (A4-2-RAPOR §000.5).

## 16. YEREL KABUL KAYDI (14 Aralık 2026) — yalnız hakediş taslağı + ücretlendirme sınıfları

Kullanıcı (aynen): "Evet, raporlanan kapsam ve açık sınırlarla 2. dilimin yerel kabulü uygun. Bu kabul yalnız hakediş taslağı ve
ücretlendirme sınıflarını kapsar; kesin borç, ödeme veya canlı kullanım onayı değildir." · "2. dilimi belirtilen kapsamla yerelde kabul
edilmiş olarak kaydet." · "Sayfalama, doğrulanmış kaydı düzeltme ve diğer belirsiz işlem yolları açık listede kalabilir; bu kabul onları
tamamlanmış saymaz."

- **Kabul edilen (YALNIZ YEREL, dal `claude/model2-yerel`, istemci 1.744.916):** §11–§15'te ölçülen hakediş taslağı sunucu kapsamı (M4-2)
  ve 232 ekran kapsamı (taslak oluştur / satır ekle-çıkar / gözden geçir / iptal; ücretlendirme sınıfı tanımla-değiştir-kaldır;
  yanıt kaybında aynı kimlikle tek işlem; yetki / sahiplik denetimi istek defterinden önce).
- **Kabul DEĞİLDİR:** hakedişin onaylanması, kesin borç, mali fiş, cari kayıt, ödeme (dilim 3 — kapsam belgesi **233**); canlı kullanım;
  main / yayın; ücret taşıma (51 aday onaylanmadı).
- **Açık liste (tamamlanmış SAYILMAZ):** aday listesinde sayfalama / canlı hacim; doğrulanmış kaydın gerekçeli düzeltme yolu (dilim 4);
  diğer belirsiz işlem yolları (yanıt kaybı çıkar / iptal / gözden geçir / sınıf tanımla ayrıca koşulmadı); ortak cihazda kullanıcı
  değişiminde belirsiz kayıt (A4-2-RAPOR §0000.3 — bugün ÖLÇÜLMEDİ; veri kaybı / çift kayıt için "ölçülmedi").
- Ücret ekranlarındaki "Doğrulanamadı" yolu bu turda ekrandan ölçüldü (a4e1 Z 7/0, a4e2 Z 9/0; A4-2-RAPOR §0000.2).
