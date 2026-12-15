# 229 — A4 Mali ayrım: kapsam ve kabul ölçütleri (7. sürüm, 13 Aralık 2026)

> **İşaret (14 Aralık):** dilim 2'nin (hakediş taslağı) ayrıntılı kapsamı ve kabul ölçütleri **231**'de (yalnız belge, kod yok). 231,
> A4-G2'nin taslak kısmının dilim 2'ye çekilmesini kullanıcı kararı olarak önerir (K-H6); karar verilene dek §8 tablosu değişmez.
> 1-E: E1 ve E2–E4 ölçülen kapsamlarıyla yerelde kabul edildi (230 §6a, §6c). 51 aday taşınmadı.
> **14 Aralık (2):** kullanıcı K-H1–K-H8'i verdi (K-H6 (a): A4-G2'nin TASLAK kısmı dilim 2'ye çekildi; kesin hakediş düzeltmesi dilim 4).
> Dilim 2 sunucu uygulaması yerelde (231 §11, `A4-2-RAPOR.md`); Ö-1: personel kaydı taslağa alınmaz (çalışan türü belirsiz). Ekran / dilim 3 yok.
> **14 Aralık (6. tur):** dilim 2 YEREL KABUL edildi (yalnız taslak + ücretlendirme sınıfları; 231 §16). Dilim 3 kapsamı **233** (belge, kod yok).
> **14 Aralık (3):** 2. tur (231 §12): birim + miktar adımı teslimde sabit, TRY yuvarlama + kalanla sınırlama, kimlikli ücretlendirme
> sınıfı ve bölüm–proses bağı; parça başı kayıt koşullarla alınır, maaşlı bölüm alınmaz, eski / belirsiz kayıt açık doğrulama ister.
> Yerel, 86/0. Ekran / dilim 3 / canlı yok; dilim 2 kabul edilmedi.
> **14 Aralık (4):** 3. tur (231 §13): bölüm–proses bağı çoklu; teslimin bölümü sınıf + iş bağlamıyla, belirsizlikte ret; doğrulanmış
> kayıt normal yolla değişmez (düzeltme yolu ileride). Yerel 89/0. Ekran kapsamı **232** (yalnız belge). Dilim 2 / A4 kabul edilmedi.

**7. sürüm (13 Aralık, kullanıcının kabul turu):** "A4/1 sunucu kapsamı kabul edilebilir noktada. Çakışmalı ücretin fiziksel teslimi
durdurmaması ve hakedişi engellemesi doğru." Son ölçüm (eşzamanlı çözüm, A4-R1–R6) geçti → **A4/1'in SUNUCU kapsamı YEREL olarak KABUL
EDİLDİ** (A4-1-RAPOR kabul kaydı). Kabul yalnız 1. dilimin sunucu işini kapsar; A4'ün tamamını, 1-E ekranlarını, ücret taşımayı ve canlıyı
KAPSAMAZ. Çözüm kuralları (kullanıcı): ücretli aday → `tamamla`, ücretsiz aday → `ucretsiz_dogrula`; çözümde AYRICA `gor` (görmediği adayı
onaylamaz); yalnız teslim anındaki adaylardan seçim, değerler teslim anında sabitlenir (`cakisma_degerler`) — sonradan pasife alınan aday
sabitlenmiş değerle seçilebilir, güncel tanım değişikliği eski tutarı değiştirmez; yeni ücret gerekiyorsa aday sessizce değiştirilmez, ayrı
yetkili düzeltme yolu (dilim 4). **Dilim 2 ZORUNLU ölçütü (kullanıcı):** hakediş taslağı yalnız `stk2_a4_hakedise_uygun` true olan
(iptalsiz, `sabit`) kayıtları alır; `cakismali` / `tanimsiz` / `ucretsiz` kayıt taslağa giremez — dilim 2 bu ölçüt sınanmadan kabule
sunulmaz. 1-E ekran kapsamı belge olarak hazırlandı: **230** (ekran kodu yok). 51 ücret adayı onaylanmadı; taşıma yok; dilim 2 başlamadı.

**6. sürüm (13 Aralık, kullanıcı):** "Taban hizalaması artık kanıtlı: ölçülen 15 işlev ve 3 tetikleyici canlıyla aynı. Bu, bütün veritabanının
doğrulandığı anlamına gelmiyor." Ücret çakışması kuralı (kullanıcı kararı): "Aynı öncelikte iki ücret tanımı varsa fiziksel teslimi durdurma.
Teslim ve stok işlemleri kaydedilsin; ücret 'çakışmalı' olarak işaretlensin, tutar seçilmesin ve hakedişe alınamasın. Yetkili çözüm, gerekçe
ve eski/yeni değer geçmişiyle yapılsın." — 5. sürümdeki "sessiz seçim yok" bu kuralla tamamlandı; 2. turdaki M2427 (teslim durur) kaldırıldı.
A4/1'in SUNUCU kapsamı kabul kaydına sunulur (A4-1-RAPOR §8); ekranlar (güvenli öneri doğrulama ekranı dahil) ve ücret taşıma AYRI ve AÇIK.
51 ücret adayı onaylanmaz; önce güvenli doğrulama ekranı; toplu / sessiz taşıma yok. Sonraki ölçümler doğrulanmış den210_208 tabanında.

**5. sürüm (13 Aralık, kullanıcının dilim 1 değerlendirmesi):** A4/1'in ölçülen kısmı olumlu, TAM KABUL YOK — iki konu açık: ara prosesin
gerçek teslim akışı ve canlıdaki iki farklı işlev gövdesi. Kullanıcı kararları: öncelik ürün + kişi → ürün → genel + kişi → genel KALSIN;
kullanılan tanım teslim kaydında izlenir; aynı öncelikte birden fazla geçerli tanım varsa sessiz seçim YOK. Tamir ücretinin tanımsız başlayıp
yetkili tamamlama ya da ücretsiz doğrulamayla sonuçlanması UYGUN. Eski mali kayıtların D1'de iptali topluca kilitlenmez; yeni kayıt ve tutar
değiştirme engeli korunur; geçmiş kayıtların iptal / düzeltme yolu 4. dilimde açıkça çözülür. 51 eşleme adayı TAŞINMAZ; kimlikli öneri +
kullanıcı doğrulaması — "tek aday" eşlemeyi kolaylaştırır, tutarın ve geçerlilik kapsamının doğruluğunu kanıtlamaz. Canlıya hizalı tabanda
ilgili sınamalar yapılmadan 3–4. dilim sonuçları canlıyı temsil etmiş sayılmaz. Yerel uygulama: A4-1-RAPOR (2. tur).

**4. sürüm (13 Aralık, kullanıcı kararı + dilim 1 yerel uygulaması):** G-A4-2 KARARA BAĞLANDI (kullanıcı): eski üretimleri D1'de
bitirmek için yeni geçiş yolu AÇILMAZ; eski üretimler D0'da kapatılmadan D1'e geçilmez (geçiş önkoşulu, 221 §6 G-2); D1'de eski üretim
teslimi açık iletiyle reddedilir; S-3 gevşetilmez. Dilim 1 yalnız yerelde uygulandı (`stok-v2/model2/A4-1-RAPOR.md`, M4); ücret
eşlemeleri / taşıma KESİNLEŞTİRİLMEDİ. Canlı salt okur A4-0 sonucu geldi (kullanıcı çalıştırdı): §7 K-A4-9 ve A4-0 sapma bulgusu.

**3. sürüm (13 Aralık, kullanıcı netlikleri):** (1) gizlilik okuması doğrulandı ve genişledi — ürün, sipariş, teklif, Tanımlar,
cari ve fişlerdeki ücret / tutar kopyaları birlikte incelenir; fiyatları içeren 7c de ilk kullanılabilir sürümün gizlilik koşuluna
girer. (2) "1–3 bitince model 2 teslimi canlıya alınabilir" ifadesi KALDIRILDI: geri alma / düzeltme, S-3, yetkiler ve eski mali
alanların korunması tamamlanmadan canlı hazırlığı iddia edilmez; canlı onayı yine ayrıdır. (3) Ücret tanımlama, ücretsiz doğrulama,
ücret tamamlama üç ayrı yetki; ücret görme izni ayrı; yazma işlevlerinin dönüşleri görme yetkisini aşarak tutar sızdırmaz.
(4) Doğrulanmış ücretsiz teslim "ücretsiz — kapandı" listelenir; hakediş ya da sıfır tutarlı cari satırı oluşturmaz. (5) Mevcut fiş
yazıcısını kullanma ve olay kimliğiyle tekilleştirme yönü onaylandı; kesin teknik bağlantı 3. dilimde sınamalarla doğrulanır; istemcinin
gönderdiği tutara güvenilmez. (6) Ücretin ürün / proses dışında fasoncuya ya da personele göre değişmesi için mevcut işleyiş
görülmeden yeni varsayım konmaz (0. dilim ölçer).

**2. sürüm (13 Aralık, kullanıcı kararları):** §7'deki K-A4-1…7'yi kullanıcı yanıtladı; kararlar §7'de karar metniyle, ilgili kapsam
maddelerinde uygulanmış hâliyle duruyor. Yeni: "ücret tanımsız" ile bilinçli "ücretsiz iş" ayrımı (§3 A4-3a), sonradan ücret
tamamlama (A4-3b), `fis_kes` bağlantısının teknik önerisi (§3 A4-1a), A4'ün küçük uygulama dilimleri (§8; ilk dilim: ücret kimlikleri,
yetkiler, teslimde ücret sabitleme). Kullanıcı: "Henüz A4 koduna başlama. Canlı, main ve yayın kapsam dışında." R2'nin şablon /
kopyalama eksikleri A4'e KATILMAZ; ayrı, sınırlı iş olarak §6a'da korunur.

Kullanıcı (13 Aralık): "Sonraki adım olarak yalnız A4 mali ayrım kapsamını ve kabul ölçütlerini hazırla; kod yazma. Teslimde cari kaydı
oluşmaması, hakedişin onayda kesinleşmesi, mali bilgilerin sunucuda korunması ve stok–mali işlem bütünlüğü esas olsun." Ayrıca:
kapanıştaki kullanıcı kimliği (`olusturan`) için ayrı iş açılmaz; mali okuma yetkileri A4'te incelenirken birlikte değerlendirilir.

Bu belge 220'yi DEĞİŞTİRMEZ. 220 §3.6–3.10a'daki kesin kararları (S1, S2, S3, S4, S7, S8, F1, M, M2, M3, M4) ve 221'in A4 / A4-S3 / A4-O
ölçütlerini uygulanabilir kapsama ve ölçülebilir kabul ölçütlerine böler. Kullanıcının vermediği her seçim §7'de **karar** olarak
listelenir; belgede karar verilmiş gibi yazılmaz. Canlı SQL, main, sürüm kapısı, `surum.json` ve yayın için onay YOK; A4 de A1–A3 gibi
yalnız yerelde (`claude/model2-yerel`) yapılacaktır.

## 1. Bugünkü durum (koddan okundu, 13 Aralık)

### 1.1 Yeni model (yerel, A1–A3)
- Stok fişleri (`stk2_fis`, satırlar) tutar taşımaz. S-3 kapısı `stk2_mali_grup_kapi` (M1) VAR ama hiçbir mali yazıcı onu çağırmıyor —
  A1'de yalnız kural yeri ve sınaması kondu.
- Model 2 Teslim Al (M3) cariye bir şey yazmaz — **ama ücreti dondurmaz ve "hakediş bekliyor" kaydı da tutmaz.** M3'te ücret,
  tahakkuk, hakediş ya da `car_hareket` geçen hiçbir satır yok. Sonuç: **model 2 üretimde işçilik bugün hiçbir yerde kaydedilmiyor.**
  Model 1'in teslim yolu (`-İşçilik` fişi) model 2 üretimde çalışmaz: eski yol sürüm 2 üretimin aşamasını / adedini / ilerlemesini
  değiştiremez (`a3-sinama` A3-E9, M2201). Eski istemcinin işçilik yazma yolu 0. dilimde
  ölçüldü (yerel, `stok-v2/model2/A4-0-RAPOR.md` §2): arayüz yolu kapalı (eski atama yok, İşi Ver M2201); gerçek 485 teslim yükü
  D1'de **M2080** ile durur — ama sürüm 1 üretimi de durdurur (S-3 yan etkisi, geçiş bulgusu G-A4-2); **elle kurulmuş** ürünsüz ÜRT
  yükü ve İŞ para fişi model 2 üretime bağlı İşçilik satırı yazabildi (cari yazma yetkilisi; tutar istemciden); bölüm tahakkuku
  (`uretim.ek.bolumTahakkuklari`) model 2 üretime cari yetkisi olmayan üretim kullanıcısınca da yazılabildi. Bu, A3'ün bilinçli kapsam dışıdır;
  ama bir sonucu var: **model 2 üretim teslimi, işçiliğin kaydı, onayı, geri alınması ve gizliliği bütünüyle hazır olmadan canlıya
  alınamaz** (G-A4-1, §8 kapı C).
- A3 tablolarında `olusturan uuid default auth.uid()` var; M3 hak bloğu bu tabloları `authenticated`'a `select using (true)` ile açar.
  Ekran okumaz. `silinen_arsiv` canlıda kuruluysa UUID oradan e-postaya eşlenebilir (A3-RAPOR §20.4).

### 1.2 Canlı düzen (model 1; `den210` = canlıya hizalı yerel kopya + `src/`)
- Tek fiş kapısı `fis_kes` (+ `fis_iptal`). `car_hareket`, `stk_fis`, `stk_hareket` okuma ilkesi: `authenticated`, `using (true)` →
  **oturumlu her kullanıcı bütün cari hareketlerini ve tutarlarını okur** (`den210` `pg_policies`'ten okundu).
- Teslimde işçilik (`src/079-uretim-teslim.jsx` ~903–944): proses bölüme bağlı değilse personel carisine `islemTipi: İşçilik` alacağı,
  ayrı `…-İşçilik` fişiyle, **teslim anında**; bölüme bağlıysa cariye yazılmaz, bölüm tahakkuku üretim kaydına yazılır. Tamir işinde
  atamaya özel tamir ücreti; hurdaya ücret yok.
- **Proses ücreti proses ADIYLA anahtarlı:** `urunler.prosesUcretleri[prosesAdi]` (`079` ~908, `280` ~64 / ~439, `310` ~1357). Kimlik
  kuralına aykırı; proses adı değişince ücret bağı kopar ya da yanlış prosese gider.
- Gömülü mali alanlar ana kayıtlarda (220 §3.9 tablosu: `urunler.alisFiyati / satisFiyati / prosesUcretleri / fiyatKurallari`,
  `tanimlar.fiyatGruplari`, `cariler.maas`, `uretim` içinde `tamirUcret` / `bolumTahakkuklari`, sipariş / teklif kalem fiyatları,
  `stk_fis` tutarları). Hepsi `authenticated`'a okunur.
- Önceki ayrı bir çalışmada ücret onayı / tamir ücreti onayı üzerine sunucu ve istemci işi yapılmıştı; hangi dalda durduğu ve canlıda
  olup olmadığı bu belgede **doğrulanmadı**. A4 başlamadan salt okur olarak kontrol edilecek (tahmin edilmedi).

## 2. A4 ile A6'nın sınırı — KARAR VERİLDİ (K-A4-1)

221 §4: A4 = "mali ayrım: mali fiş ↔ stok fişi bağı, S1 muhasebe onayı, M3 sunucu koruması, fiyat / fatura durumu, maliyet (3.8), M4
belgeleri"; A6 = "fason ve dönem hakedişi … teslimde cari yok; hakediş S1 onayıyla cariye; aynı iş miktarı iki hakedişe girmez; mahsup
toplamı ≤ ödeme". Kullanıcının bu turdaki yönergesi "teslimde cari yok" ve "hakedişin onayda kesinleşmesi"ni A4'ün esası yapıyor.

**Önerim:** "teslimde cari yok" tek başına uygulanırsa işçilik alacağı hiçbir yoldan kesinleşemez (§1.1). Bu yüzden ikisi aynı aşamada
olmalı. A4'e girsin: teslim satırında ücret dondurma ve "hakediş bekliyor" defteri; hakediş belgesinin çekirdeği (taslak → S1 onay →
aynı işlemde mali fiş + cari alacak, çift hakediş engeli, red / silme serbest bırakır); teslim geri almanın hakedişle bütünlüğü (düzeltme
belgesi dahil). A6'da kalsın: ek bedel / kesinti nedenleri (S8), avans ve ödeme mahsubu, fason belge adları ve irsaliye bilgileri,
dönem ekranının zenginlikleri (proses ara toplamları, ücret–cari para birimi farkında kur satırı).

**Karar (kullanıcı, 13 Aralık):** hakediş çekirdeği A4'te — teslim kaydı, ücretin sabitlenmesi, dönem hakedişi ve onayda cari kayıt.
**A6'daki kesinti / mahsup tamamlanmadan bütün hakediş sistemi "bitti" sayılmaz.** A4 kabulü yalnız çekirdeği kabul eder; raporlarda
"hakediş tamamlandı" denmez, "hakediş çekirdeği (A4)" denir.

## 3. Kapsam (A4'e girenler; K-A4-1 kararına göre)

### A4-1 Mali fiş ailesi ve stok fişine bağ (karar M, M4)
- Yeni mali başlık + satır (220 §3.6 adlarıyla `mal_fis` / `mal_fis_satir`; yeni modelde `stk2_` önekiyle): tür, cari kimliği, para
  birimi, kur, defter, **durum** (`bekliyor` / `kesin` / `reddedildi` / `iptal`), işlem grubu; satırda tutar, birim fiyat, KDV ve bağlı
  stok satırı kimliği (metin fiş no ile değil).
- Kesin `car_hareket` **yalnız kesin mali fişten** doğar; bekleyen / reddedilen talep cariye satır yazmaz (220 kural 11).
- AYR / ÇÖZ / DEV / YOL / UST / AKT / TRF / TÜK / İAD fişine mali fiş bağlanamaz (220 kural 11).
- Bugünkü `fis_kes` kuralları (numarayı sunucu verir, istek kimliğiyle ikinci yazma yok, fiş silinmez, KDV / yuvarlama, defter)
  yeni mali yazıcıda aynen geçerlidir.

### A4-1a `fis_kes` bağlantısı — teknik öneri (K-A4-6: kullanıcı "Claude önersin" dedi; zorunlu koşullar: aynı olay için ikinci cari kayıt
oluşmaz, stok–mali işlem bütünlüğü)
Okunan yapı (yerel kaynak `stok-v2/guvenlik/27-b4-kaynak/canli-fis_kes.sql`, `fis-defteri.sql`; canlı eşitliği dilim 0'da md5 ile
doğrulanacak): `fis_kes(p)` istek kimliğini zorunlu tutar, istek anahtarıyla danışma kilidi alır, `stk_fis.istek` üzerinde tekil dizin
vardır (aynı istek ikinci fiş yazamaz), asıl yazmayı iç işlev `fis_tek_kes(fis, stok, cari, kasa, istek[, bagli])` yapar. Cari
satırlarının içeriğini bugün **istemci** gönderir.

Öneri:
1. **Numara / defter / KDV / yuvarlama tek yerde kalır:** hakediş onay işlevi (ve sonraki A4 mali yazıcıları) ayrı bir fiş yazıcısı
   yazmaz; aynı işlem içinde iç işlevi (`fis_tek_kes` ya da dilim 0 incelemesinin gösterdiği eşdeğeri) çağırır. Public `fis_kes`
   RPC'si A4 yazıcılarınca istemci gibi çağrılmaz.
2. **Cari yükünü sunucu üretir:** tutar, cari kimliği, para birimi hakediş satırlarından ve sabitlenmiş ücretten hesaplanır; istemci
   tutar / cari satırı göndermez (gönderirse tanınmayan alan reddi).
3. **Olay anahtarı = belirleyici istek kimliği:** hakediş onayı `hakedis:<hakediş kimliği>`, düzeltme belgesi
   `hakedis-duzeltme:<belge kimliği>` gibi istemciden bağımsız bir anahtarla yazılır. `stk_fis.istek` tekil dizini aynı olayın ikinci
   kez fiş / cari doğurmasını veritabanı düzeyinde engeller (yeniden deneme, iki oturum, yanıt kaybı dahil). Ek olarak mali fiş
   tablosunda (kaynak türü, kaynak kimliği) için kesin durumda tekil kısıt.
4. **Eski yoldan model 2 işçiliği yazılamaz:** public `fis_kes`, sürüm 2 üretime bağlı (ya da model 2 iş / atama kimliği taşıyan)
   `İşçilik` cari satırını reddeder (ad + kod). Bugün bu yolun açık olup olmadığı ölçülmedi (§1.1); dilim 1'de önce ölçülür, açıksa
   kapatılır. Böylece "teslimde cari yok" kuralını eski istemci delemez.
5. **Tek işlem:** hakediş durumu, mali fiş, `stk_fis` + `car_hareket` aynı veritabanı işleminde; biri düşerse hiçbiri yazılmaz (A4-G4).
   Kilit sırası A3 / 208 düzeniyle belgelenir (hakediş → teslim kayıtları kimlik sırasıyla → fiş).
Alternatif (önermiyorum): yeni mali tabloya ayrı numara / defter. Gerekçe: iki defter, çift numara serisi ve gün sonu / cari raporlarının
iki kaynaktan okunması gerekir; 220 §3.7 tek defter kuralına aykırı.

### A4-2 Muhasebe onayı (S1)
- Yeni yetki: muhasebe onayı (sunucuda; ekran yalnız yansıtır). İzinli kişi kendi hazırladığını tek adımda kesinleştirir; izinsizin
  hazırladığı onaya düşer.
- İz: hazırlayan kimliği + zamanı; onaylayan / reddeden kimliği + zamanı + red nedeni. Tek adımda kesinleşmede ikisi aynı kişi, aynı işlem.
- Onay bekleyen kesin bakiyeye KATILMAZ; ayrı "Onay bekleyen" toplamında, yalnız görme izni olana.
- Stok onay beklemez. Red: stok fişi geçerli kalır, stok tarafında "mali kaydı reddedildi — muhasebe ile çözülmeli" görünür; sessiz
  yeniden deneme yok.
- A4'te S1'e bağlanan türler: işçilik hakedişi ve (A4-7 kapsama alınırsa) alış faturası. Satış faturası, tahsilat / ödeme, virman
  bugünkü yetkileriyle sürer (220 S1).

### A4-3 Teslimde cari yok + ücretin teslim anında dondurulması (F1, S4, S7)
- Model 2 Teslim Al aynı sunucu işleminde, teslim satırı başına bir **işçilik teslim kaydı** yazar (mali tablo; stok fişinde tutar
  yok): atama, adım / proses **kimliği**, teslim edilen sağlam ve hurda adet, **hakedişe esas miktar** (= sağlam; hurdaya ücret yok;
  tamir işinde tamir edilen), birim ücret + para birimi, ücret kaynağı (proses ücreti / tamir ücreti), çalışan türü (fasoncu / parça
  başı personel / bölüme bağlı).
- **Cariye hiçbir şey yazılmaz** — fasoncu, parça başı personel, bölüme bağlı proses için de (bölümde bugünkü gibi cari etkisiz bölüm
  tahakkuku; hakedişe girmez).
- Ücret sunucunun kayıtlı ücret tanımından okunur; istemci ücret göndermez, teslim alan kişi ücreti ne girer ne görür.
- **Ücret tanımı proses kimliğiyle** tutulur (bugünkü ad anahtarı yerine). Mevcut ad anahtarlı ücretler K-A4-3 kararıyla taşınır: tek aday yalnız öneri, kullanıcı doğrular; belirsiz eşleme durur.
- **Ücret durumu üç değerli** ve teslim anında sabitlenir: `sabit` (tutar + para birimi), `tanimsiz`, `ucretsiz`. Teslim kaydı sonradan
  ancak A4-3b yoluyla değişir.
- Teslimde geçerli ücret sabitlenir: ücret tanımının **teslim işleminin sunucu zamanındaki** değeri; ücret tanımı değişiklikleri
  geçmişiyle tutulur (tartım tanımı geçmişi kalıbı), geçmiş tanımlar silinmez.

### A4-3a Ücret tanımsız ≠ ücretsiz iş (K-A4-4 kararı + kullanıcı ek talimatı)
- **Ücret tanımsız:** fiziksel teslim DURMAZ; kayıt `tanimsiz` işaretlenir; **sıfır ücret sayılmaz**, hakedişe alınamaz (sunucu ret,
  ad + kod), muhasebe / ücret yetkilisinin "ücreti tamamlanacak teslimler" listesinde görünür. Maliyet hesabında "ücret eksik" diye
  ayrı gösterilir, 0 ile toplanmaz.
- **Ücretsiz iş:** yalnız açık tanımla olur — ücret tanımında `ucretsiz` türü (ürün + proses kimliği için), **ücretsiz doğrulama
  yetkisi** olan kişinin onayıyla, gerekçe zorunlu, iz (hazırlayan, doğrulayan, zaman). Yetkisiz kişinin girdiği ücretsiz tanımı
  doğrulanana kadar geçersizdir; o sırada yapılan teslim `tanimsiz` olur (ücretsize kaymaz). Boş, 0 ya da silinmiş tutar hiçbir
  zaman ücretsiz sayılmaz.
- **Ücretsiz satırın yeri (K-A4-8 kararı):** doğrulanmış ücretsiz teslim "ücretsiz — kapandı" olarak listelenir; **hakediş de sıfır
  tutarlı cari satırı da oluşturmaz.**

### A4-3b Ücretin sonradan tamamlanması (K-A4-4 kararı)
- `tanimsiz` teslim kaydına ücret ya da ücretsiz işareti yalnız **ücret tamamlama yetkisiyle**, sunucu işleviyle verilir; gerekçe
  zorunlu; iz: kim, ne zaman, önceki durum, yeni değer, gerekçe, istek kimliği. Değişiklik ayrı geçmiş tablosuna eklenir (üstüne
  yazılmaz).
- Ekran o anki ücret tanımını **öneri** olarak gösterir; tanım sonradan eklense bile eski `tanimsiz` kayıtlara **kendiliğinden
  yayılmaz** (otomatik düzeltme yok).
- Tamamlanan ücret o andan itibaren sabittir (MB-5). `sabit` ya da `ucretsiz` bir kaydı değiştirmek tamamlama değildir: hakedişe
  girmemişse aynı yetki + gerekçeyle düzeltme kaydı, kesin hakedişteyse yalnız düzeltme belgesiyle (A4-5).

- Tamir ücretini girmek ayrı bir mali yetkidir (220 §3.7); girilmemiş tamir ücreti de `tanimsiz` olur.
- Model 1 üretimin teslimi (eski yol, `-İşçilik` fişi) DEĞİŞMEZ; iki model karışmaz.

### A4-4 Hakediş çekirdeği: dönem hakedişi, taslak → onay (S1, S7, 3.10)
- Yetkili kişi çalışanı (fasoncu ya da parça başı personel) ve dönemi seçer; o çalışanın **bekleyen** işçilik teslim kayıtları belge
  belge listelenir: teslim / hesaba alınan / taslakta / bekleyen. Satır ya da satırın bir kısmı alınabilir.
- Satır tutarı = alınan miktar × dondurulmuş birim ücret. (Ek bedel / kesinti / mahsup A6'da — K-A4-1.)
- Taslak kaydı seçilen miktarları teslim kaydında "hakedişte (bekliyor)" olarak ayırır; cariye yazmaz.
- Onay (muhasebe onayı yetkisi) **aynı işlemde**: hakediş kesin → bağlı işçilik tahakkuk mali fişi kesin → çalışan carisine tek satır
  alacak (net tutar). Satırlar "hesaba alındı".
- Red ya da taslak silme ayrılan miktarları serbest bırakır.
- **Çift hakediş engeli (sunucu):** Σ (taslak + kesin hakediş miktarı) ≤ hakedişe esas miktar; teslim kayıtları kilitlenerek denetlenir;
  aşan ret (ad + kod). Malzeme verme / iade satırı hakedişe seçilemez. `tanimsiz` kayıt seçilemez.
- Hakediş ≠ ödeme: hakediş yalnız alacak doğurur; ödeme ayrı kasa / banka belgesidir.

### A4-5 Geri alma ↔ hakediş bütünlüğü (220 §3.10 "Geri alma", M2)
- Hakedişe girmemiş teslimin geri alınması işçilik teslim kaydını **aynı işlemde** iptal eder.
- Taslak hakedişteki teslim: geri alma taslak satırını düşürür; hakediş "değişti — yeniden gözden geçirin" işareti alır.
- Kesin hakedişteki teslim: kesin hakediş değişmez. Mali izinli kişi geri almayı **hakediş düzeltme belgesiyle tek işlemde** yapar
  (aynı teslim kaydına bağlı eksi satır; cariyi aynı tutarda geri alır). İzinsiz kişinin isteği muhasebeye iptal talebidir; o zamana
  kadar hiçbir şey değişmez. A3 "Geri al" ekranı bu engeli adıyla ve bağlı mali belgeyle gösterir (tutar yalnız görme iznine).
- Eksikle kapat, telafi ve tamir yolları: hurdaya ücret yazılmaz; tamir işinin ücreti tamir ücretinden; **telafi işi normal proses
  ücretiyle, telafi tesliminde geçerli ücret sabitlenerek** (K-A4-7 kararı).
- **Kesinleşmiş hakediş sessizce değişmez** (K-A4-7 kararı, genel kural): hurda / telafi / akıbet sonradan değişse de kesin hakediş
  aynı kalır; gereken fark ayrı **düzeltme belgesiyle** (yukarıdaki kalıp) yazılır.

### A4-6 S-3: stok satırı içeren grubun mali yarısı ayrıca yazılamaz (A4-S3, zorunlu)
221'deki (a)–(d) aynen: (a) her mali yazıcı stoklu grupta `stk2_mali_grup_kapi`'yı aynı işlemde çağırır, çağırmayan yazma yolu kalmaz
(statik tarama + sınama); (b) mal / ürün taşıyan mali satır aynı grubun geçerli stok satırına bağlı değilse ret; (c) stok fişi reddedilince
ya da geri alınınca grubun mali yarısı yazılmamış / birlikte geri alınmış olur; (d) bağımsız mali işlemler (tahsilat, ödeme, virman,
ürünsüz alış / satış) sürer ve eski yoldaki ürünsüz satır belirsizliği (A1-RAPOR §0.1) yeni modelde kapanır.

### A4-7 Mal kabulünde fiyat / fatura durumu ve fatura eşleştirme (S3, M4) — A4'ün son dilimi (K-A4-2 kararı)
- Kabul anında cari ve mali belge yok (A2'de zaten böyle). Fiyat ekseni (bekliyor / biliniyor) ve fatura ekseni (bekliyor / kısmi /
  tamamlandı) ayrı; fiyat yalnız alış fiyatı görme iznine.
- Alış faturası satırları kabul satırlarına kimlikle bağlanır; **eşleştirme ikinci stok girişi oluşturmaz**; Σ faturalanan (kesin +
  bekleyen) ≤ kabul miktarı (satır kilitli); fazla "mal gelmedi" olarak ayrı kalır.
- K-A4-2 kararı: A4 içinde, son dilim (§8 dilim 8).

### A4-8 Mali bilgilerin sunucuda korunması (M3, A4-O) ve okuma yetkileri
- Yeni mali tablolar (A4-1…A4-5'in hepsi) **`authenticated`'a toptan okunmaz**: okuma görme iznine göre RLS ya da yetkili işlevle;
  yetkisiz rol satır da sayı da alamaz. Doğrudan tablo yazması kapalı; yalnız yetkiyi denetleyen sunucu işlevleri yazar.
- Görme izinleri ayrı (220): alış fiyatı / maliyet · satış fiyatı · personel ücreti / işçilik tutarı · cari / kasa. Üretim yetkisi hiçbir
  görme iznini kendiliğinden getirmez.
- Üretim / teslim ekranlarının okuduğu görünüm ve işlevlerde ücret / tutar sütunu YOK (S4) — şemadan ölçülür.
- Ücret tanımı (`prosesUcretleri`'nin yerini alan kimlikli tablo) personel ücreti görme iznine.
- **`olusturan` ve iz sütunları (K-A4-5 kararı):** yalnız numara (UUID) olduğu gerekçesiyle **topluca kaldırılmaz**. Belgeyi
  hazırlayan / onaylayan bilgisi, **o belgeyi ve işlem geçmişini görme yetkisine** göre açılır: belgeyi göremeyen izi de göremez;
  belgeyi görüp işlem geçmişini görme yetkisi olmayan kişi izi görmez. Kimliğin kişi adına çevrilmesi yalnız yetkiyi denetleyen
  sunucu işleviyle (oturum e-postası gösterilmez). A3 tablolarındaki `olusturan` da aynı kurala bağlanır (dilim 6).
- **Eski gömülü mali alanlar (K-A4-2 kararı):** A4'te **ayrı alt aşamalarla** ayrıştırılır (§8 dilim 7a–7c); fatura eşleştirme son adım
  olabilir. **İlk kullanılabilir sürümde sunucu tarafı gizlilik zorunlu.** Okuma (kullanıcı doğruladı, 13 Aralık): A4'ün
  yeni mali tabloları ilk dilimden itibaren gizli doğar; ayrıca A4 "kullanılabilir" diye sunulmadan önce **A4'ün yeni sakladığı bilginin
  aynısını açık eden eski kanallar** sunucuda kapanmış olmalı — en az `urunler.prosesUcretleri` (yeni ücret tanımının eski kopyası),
  `uretim` içindeki `tamirUcret` / `bolumTahakkuklari` ve `car_hareket` / `stk_fis` tutar okuması (onaylanan hakediş cariye oraya
  düşer). 0. dilim envanteri (A4-0-RAPOR §4) bunlara ekledi: `car_hareket.aciklama` **metnindeki** tutar ("N adet × U ₺"),
  `tanimlar.receteSablonlari[].iscilik` (şablona kopyalanmış ücretler), `tanimlar.bolumler[].personel[].maas`,
  `urunler.ek.araProsesUcretleri`, `tanimlar.araProsesler[].ucret`, numune üretiminin `prosesUcretleri` kopyası; içeriği incelenmemiş:
  `teklifler` / `faturalar` / `cop` / `silinen_arsiv` / `lst_kayit` jsonb kopyaları ve gün sonu fonksiyonu. Aksi hâlde yeni tablodaki gizlilik eski alandan delinir. **Kullanıcı genişletmesi:** ürün, sipariş, teklif, Tanımlar, cari ve
  fişlerdeki ücret / tutar / fiyat kopyaları **birlikte** incelenir (tek envanter, 0. dilimde başlar, 7. dilimde tamamlanır); fiyatları
  içeren 7c de ilk kullanılabilir sürümün gizlilik koşuluna dahildir.
- **Yazma işlevlerinin dönüşleri (kullanıcı, 3. sürüm):** ücret tanımlama, teslim, tamamlama, hakediş ve ret iletileri çağıranın görme
  yetkisini aşan tutar / ücret döndürmez. Teslim alan kişi yanıtta ücret görmez; ret iletisi tutar içermez (ad + kod + neden). Yanıt
  biçimi her yazma işlevi için rol rol sınanır (A4-O6).

### A4-9 Maliyet (3.8) — kapsam önerisi: yalnız işçilik tarafı
- Mamul maliyetinde işçilik: kesin hakediş tutarı; hakediş öncesi dondurulmuş ücret "tahmini". Malzeme maliyeti yöntemi (son 3 ay
  ortalaması, hesap anında) bugünkü gibidir; okuma kaynağının kesin alış mali satırlarına geçmesi A4-7'ye bağlıdır.

## 4. Bütünlük denklikleri (sunucu her işlemden sonra denetler; denetim sorgusu defterden yeniden ölçer)

Öneri: A3'ün `stk2_a3_denetim_v` kalıbında `stk2_mali_denetim_v`; her sınamadan sonra 0 satır.

| # | Denklik |
|---|---|
| MB-1 | Yeni yoldan yazılmış her `car_hareket` tam olarak bir **kesin** mali fişe bağlı; bekleyen / reddedilmiş / iptal mali fişin `car_hareket`'i yok. |
| MB-2 | Geçerli (iptal edilmemiş) her model 2 teslim satırının tam bir işçilik teslim kaydı var; geri alınmış teslimin kaydı ya iptal ya da kesin hakedişte ise bağlı düzeltme belgesi var. |
| MB-3 | Her işçilik teslim kaydı için Σ (taslak + kesin hakediş miktarı) − Σ düzeltme ≤ hakedişe esas miktar. |
| MB-4 | Her kesin hakedişin net tutarı = bağlı kesin mali fişin tutarı = carideki alacak satırı; düzeltme belgeleri dahil carideki işçilik toplamı = Σ kesin hakediş − Σ kesin düzeltme. |
| MB-5 | Teslim kaydında dondurulmuş ücret, kayıttan sonra değişmez (koruma tetiği). |
| MB-6 | AYR / ÇÖZ / DEV / YOL / UST / AKT / TRF / TÜK / İAD fişine bağlı mali fiş yok. |
| MB-7 | Stoklu grupta: mali fiş varsa aynı grubun geçerli stok fişi var; mal taşıyan mali satırın bağlı stok satırı aynı grupta ve geçerli; stok fişi iptal ise mali yarı iptal ya da bekleyen talep. |
| MB-8 | (A4-7 kapsamdaysa) Her kabul satırı için Σ faturalanan (kesin + bekleyen) ≤ kabul miktarı. |
| MB-9 | Üretim / teslim görünümlerinin sütun listesinde ücret / tutar / iz sütunu yok. |

## 5. Kabul ölçütleri

Ölçüm biçimi: sunucu sınaması gerçek PostgreSQL'de (A3 kalıbı), ekran sınaması Chromium ile; rol sınamaları `authenticated` rolü + JWT
iddialarıyla (yerel test köprüsü). Canlıda gerçek jetonla REST ölçümü ayrı onay gerektirir ve A4 kabulünün parçası değildir.
Her ret iletisi ad + kod taşır.

**Teslim ve ücret (A4-3)**
| # | Ölçüt |
|---|---|
| A4-T1 | Model 2 Teslim Al cariye yazmaz: teslimden önce / sonra `car_hareket` satır sayısı ve ilgili carinin bakiyesi aynı — fasoncu, parça başı personel, bölüme bağlı proses için ayrı ayrı. Kısmi teslim, son teslim + mamul girişi, hurdalı teslim, tamir teslimi dahil. |
| A4-T2 | Teslim anındaki ücret işçilik teslim kaydına yazılır; sonra ücret tanımı değişir → eski kayıt değişmez, yeni teslim yeni ücretle (220 §3.10 örneği: 12 → 13). Kayıt doğrudan değiştirilemez. |
| A4-T3 | Ücret proses kimliğiyle bağlı: proses adı Tanımlar'da değiştirilince sonraki teslim aynı ücreti bulur. |
| A4-T4 | Hurdaya ücret yok; tamir işinde tamir ücreti; telafi işinde telafi tesliminde geçerli proses ücreti. |
| A4-T4a | Ücret tanımı yok → teslim YAPILIR (stok / adet A3 ile aynı), kayıt `tanimsiz`; tutar alanı boş (0 değil); hakedişe alma reddi (ad + kod); "ücreti tamamlanacak" listesinde görünür. |
| A4-T4b | Ücretsiz iş: doğrulanmış `ucretsiz` tanımı → kayıt `ucretsiz`. Doğrulanmamış ücretsiz tanımı, 0 tutar, boş tutar, silinmiş tanım → kayıt `tanimsiz` (her biri ayrı sınama). Yetkisiz kişi ücretsiz tanımını doğrulayamaz; doğrulama gerekçesiz reddedilir. |
| A4-T4c | Sonradan tamamlama: yetkisiz → ret, hiçbir şey değişmez; yetkili + gerekçe → tek geçmiş satırı (önceki / yeni / kim / ne zaman / gerekçe); aynı istek kimliğiyle tekrar → önceki sonuç; tanım sonradan eklenince eski `tanimsiz` kayıtlar kendiliğinden değişmez. |
| A4-T4d | Eski yol: public `fis_kes` ile sürüm 2 üretime bağlı `İşçilik` cari satırı → ret (önce ölçülür; açıksa önce / sonra kanıtı). |
| A4-T5 | İstemci yükünde ücret alanı kabul edilmez (tanınmayan alan reddi). Teslim ekranlarının okuduğu görünüm / işlevlerde ücret alanı yok (MB-9); üretim yetkili rol işçilik kayıt tablosundan satır alamaz. |
| A4-T6 | Model 1 üretimin teslimi değişmedi (eski `-İşçilik` yolu aynı sonuç; önce / sonra). |

**Hakediş (A4-4)**
| # | Ölçüt |
|---|---|
| A4-H1 | Taslak cariye yazmaz; kesin bakiyeye girmez; "Onay bekleyen" toplamında yalnız görme izni olana görünür. |
| A4-H2 | Onay muhasebe onayı yetkisiyle, tek işlemde: hakediş kesin + mali fiş kesin + tek cari alacak satırı (net). Yetkisiz kişi onaylayamaz (ret, hiçbir şey değişmez); yetkili kendi taslağını tek adımda kesinleştirir ve iz bunu gösterir. |
| A4-H3a | `tanimsiz` kayıt hakedişe alınamaz; `ucretsiz` kayıt hakedişe alınamaz, "ücretsiz — kapandı" listesinde görünür; ikisi için de hakediş satırı ve 0 tutarlı `car_hareket` YOK (önce / sonra sayım). |
| A4-H3 | Çift hakediş: aynı miktarı ikinci taslağa ya da kesine alma → ret; iki oturumdan eşzamanlı iki taslak aynı satırı aşarsa biri ret (kilit sırası belgeli). |
| A4-H4 | Red ve taslak silme ayrılan miktarı serbest bırakır; bekleyen miktar geri gelir. |
| A4-H5 | Aynı istek kimliğiyle tekrar → önceki sonuç; farklı içerik → ret (F-2 kalıbı); yanıt kaybında çift kayıt yok. Aynı hakediş iki oturumdan / iki istek kimliğiyle onaylanırsa ikinci onay ret ve ikinci `stk_fis` / `car_hareket` YOK (olay anahtarı, A4-1a). |
| A4-H6 | Hakediş ≠ ödeme: ödeme belgesi hakedişi değiştirmez. |

**Geri alma bütünlüğü (A4-5)**
| # | Ölçüt |
|---|---|
| A4-G1 | Hakedişsiz teslimin geri alınması işçilik teslim kaydını aynı işlemde iptal eder; cari değişmez. |
| A4-G2 | Taslaktaki teslim geri alınınca taslak satırı düşer, hakediş "değişti" işareti alır. |
| A4-G3a | Kesin hakediş, bağlı teslim / telafi / akıbet sonradan değişse de aynı kalır; fark yalnız düzeltme belgesiyle (önce / sonra hakediş satırları birebir aynı). |
| A4-G3 | Kesin hakedişteki teslim: izinsiz kişide hiçbir şey değişmez, iptal talebi yazılır; izinli kişide teslim geri alma + düzeltme belgesi tek işlemde, cari aynı tutarda geri. Geri alma ekranı engeli ve bağlı belgeyi adıyla gösterir (tutar yalnız görme iznine). |
| A4-G4 | Yarıda kesilen işlem (bir adım başarısız) hiçbir şey yazmaz: stok, işçilik kaydı, hakediş, mali fiş, cari birlikte ya da hiç. |

**S-3 (A4-6) — 221 A4-S3 (a)–(d) ölçüt olarak aynen:**
| # | Ölçüt |
|---|---|
| A4-S3a | Bütün mali yazıcılar statik olarak listelenir; stoklu grupta kapıyı çağırmayan yol sıfır; her biri sınamayla. |
| A4-S3b | Mal taşıyan mali satır, geçerli stok satırına bağlı değilse ret. |
| A4-S3c | Stok fişi reddedilince mali yarı yazılmamış; geri alınınca mali yarı birlikte geri alınmış / talebe dönmüş. |
| A4-S3d | Bağımsız mali işlemler (tahsilat, ödeme, virman, ürünsüz alış / satış) eskisi gibi çalışır. |

**Okuma yetkileri ve sunucu koruması (A4-8)**
| # | Ölçüt |
|---|---|
| A4-O1 | Rol rol: üretim / teslim yetkili, mali görme izni olmayan rol yeni mali tablolardan ve görünümlerden **satır da sayı da** alamaz (doğrudan `select`, `count`, görünüm, RPC). Görme izni olan rol yalnız kendi iznindeki türü alır. |
| A4-O2 | Yeni mali tablolara doğrudan yazma 42501. Yalnız sunucu işlevleri yazar; iç işlevlere toptan hak yok. |
| A4-O3 | `authenticated`'a `using (true)` ile açılan yeni mali tablo / görünüm sıfır (şema taraması). |
| A4-O4 | İz sütunları (hazırlayan / onaylayan / `olusturan`) topluca silinmemiş; belgeyi görmeyen rol izi alamaz; belgeyi görüp işlem geçmişi yetkisi olmayan rol izi alamaz; ikisi de olan rol alır; kişi adına çeviri yalnız yetkili işlevle (rol rol). |
| A4-O6 | Her A4 yazma işlevinin başarı / ret / yinelenen istek yanıtı rol rol: görme izni olmayan çağırana ücret, tutar, fiyat alanı dönmez (JSON anahtar taraması + değer taraması). |
| A4-O5 | Eski gömülü alanlar: her ayrıştırma dilimi kendi alanları için aynı rol sınaması; "ilk kullanılabilir sürüm" kapısında (§8) ücret / tamir ücreti / bölüm tahakkuku / cari tutarı eski kanallardan yetkisiz rol okuyamaz. Henüz ayrıştırılmamış alanlar adıyla açık listede. |

**Uçtan uca ve regresyon**
| # | Ölçüt |
|---|---|
| A4-K1 | A3 kabul zinciri (`a3-kabul-ekran`) + işçilik: reçete → başlat → İşi Ver → kısmi teslim → son teslim → hakediş taslağı → onay → cari alacak; sonra bağımlılık sırasıyla geri alma (hakediş düzeltme / iptal dahil) → stok VE cari başlangıca döner; `stk2_mali_denetim_v` ve A3 denetimi temiz. |
| A4-K2 | A1–A3 sunucu ve ekran sınamaları + `test/kosu.sh` AYNI; M4 kur / geri al döngüsü şemayı aynen geri getirir. |

## 6. Kapsam dışı (A4'te yapılmaz)
- A5 (satış birimi, koli, ambalaj, çeki) ve A6'nın K-A4-1'de dışarıda kalan kısmı (S8 nedenleri, avans mahsubu, fason belge adları).
- E-fatura gönderimi (Aşama 3; dış servis ayrı onay).
- Parti (FIFO) maliyeti, maliyet dondurma (220: istenmedikçe yapılmaz).
- Canlı kurulum, geçiş, eski kayıtların taşınması (yalnız taşıma KURALI tasarlanır: K-A4-3).
- Maaş tahakkuku düzeni (değişmez).
- A3'ün açık kalanları: stoktaki mamul tamiri, REZ SINIR D1, 228, R2 (A3-RAPOR §21).
- A6: ek bedel / kesinti nedenleri (S8), avans ve ödeme mahsubu, fason belge adları; bunlar bitmeden hakediş sistemi bütünüyle bitmiş
  sayılmaz (§2).

### 6a. R2 kalanı — AYRI, SINIRLI İŞ (A4'e katılmaz)
Kullanıcı: "R2'deki şablon / kopyalama eksiklerini ayrı, sınırlı iş olarak koru; A4 içine gizlice katma." A4'ün hiçbir dilimi bu
yollara dokunmaz; A4 kabulü R2 için bir şey iddia etmez. İş adı **R2-K** (kapsamı A3-RAPOR §21.1 R2 satırı ve 227 §9):
(a) ürün kartı "Şablondan reçete", Modelhane şablon seçimi → koleksiyona alma, şablondan gelen bekleyen kartlar kimliksiz taslak satır
üretiyor; (b) şablon uygulama ve stoktan kopya `receteEkProsesler`'i yalnız adla, `receteEkProsesKimlik`'siz ekliyor;
(c) `stokDegisimSatirlari` bayat `birimId` bırakabilir (sunucu M2284 reddeder; ekranda sınanmadı). R2-K ayrı onayla, ayrı dalda ya da
ayrı commit dizisiyle yapılır; A4 dilimleriyle aynı commit'e girmez. Sırası kullanıcının kararıdır (A4 dilim 1'den bağımsız).

## 7. Kararlar (kullanıcı, 13 Aralık) ve açık kalan sorular

| # | Konu | Karar | Belgedeki yeri |
|---|---|---|---|
| K-A4-1 | Hakediş çekirdeği | A4'te: teslim kaydı, ücretin sabitlenmesi, dönem hakedişi, onayda cari kayıt. A6'daki kesinti / mahsup tamamlanmadan bütün hakediş sistemi bitti sayılmaz. | §2, A4-3, A4-4 |
| K-A4-2 | Mali alanların ayrılması | A4'te ayrı alt aşamalarla; fatura eşleştirme son adım olabilir. İlk kullanılabilir sürümde sunucu tarafı gizlilik zorunlu. | A4-8, §8 dilim 7, kapı U |
| K-A4-3 | Eski ücretlerin kimliğe bağlanması | Tek aday önerilir, kullanıcı doğrular; belirsiz eşleme durdurulur. | §8 dilim 1 |
| K-A4-4 | Ücret tanımsız teslim | Fiziksel teslim durmaz; "ücret tanımsız" işaretlenir; sıfır ücret sayılmaz, hakedişe alınamaz. Sonradan tamamlama yetkili, gerekçeli, izlenebilir. Ek: ücretsiz iş ayrı — açıkça tanımlanmış ve yetkili tarafından doğrulanmış olmalı. | A4-3a, A4-3b |
| K-A4-5 | Kullanıcı kimlikleri | Yalnız numara olması nedeniyle topluca kaldırılmaz; hazırlayan / onaylayan bilgisi ilgili belgeyi ve işlem geçmişini görme yetkisine göre açılır. | A4-8, A4-O4 |
| K-A4-6 | `fis_kes` bağlantısı | Teknik çözümü Claude önerir; aynı olay için ikinci cari kayıt oluşmaması ve stok–mali işlem bütünlüğü zorunlu. | A4-1a (öneri, onayına) |
| K-A4-7 | Telafi ücreti | Normal proses ücreti önerilebilir; teslimde geçerli ücret sabitlenir; hurdaya ücret yazılmaz; kesinleşmiş eski hakediş sessizce değiştirilmez, gerekiyorsa ayrı düzeltme belgesi. | A4-5, A4-G3a |
| G-A4-1 | Geçiş önkoşulu | Ücret sabitleme ve hakediş onayı en önemli koşul; ama yalnız 1–3 yetmez: geri alma / düzeltme, S-3, yetkiler, eski mali alanların korunması ve işlem bütünlüğü tamamlanmadan canlı hazırlığı iddia edilmez. Canlı onayı ayrı. | §1.1, §8 kapı C |
| K-A4-8 | Ücretsiz satır | "Ücretsiz — kapandı" listelenir; hakediş ya da sıfır tutarlı cari satırı oluşturmaz. | A4-3a, A4-H3a |
| K-A4-10 | Yetkiler | Ücret tanımlama, ücretsiz doğrulama, ücret tamamlama üç ayrı yetki; ücret görme izni ayrı. Yazma dönüşleri görme yetkisini aşıp tutar sızdırmaz. | A4-8, A4-O6, dilim 1 |
| K-A4-6 yönü | `fis_kes` | Mevcut fiş yazıcısını kullanma + olay kimliğiyle tekilleştirme yönü uygun; kesin bağlantı 3. dilimde sınamalarla doğrulanır; istemcinin gönderdiği tutara güvenilmez. | A4-1a, dilim 3 |
| K-A4-9 yönü | Ücretin kişiye göre değişmesi | Mevcut işleyiş görülmeden yeni varsayım konmaz. | dilim 0 |
| G-A4-2 | Eski (sürüm 1) üretimler ve D1 | Yeni geçiş yolu açılmaz. Eski üretimler D0'da kapatılmadan D1'e geçilmez (221 §6 G-2: açık eski üretim varsa geçiş durur; kullanıcıya hangi üretimleri kapatacağı listelenir). D1'de eski üretim teslimi açık iletiyle reddedilir; S-3 gevşetilmez. | §8 dilim 1 (M2410, M2080 açık ileti, M2402) |

**Açık kalan sorular (ilgili dilimden önce sorulur):**
| # | Soru | Önerim |
|---|---|---|
| K-A4-9 | Ücret tanımının anahtarı (ürün + proses dışında kişiye bağlı fark var mı?) | 0. dilim (kaynak kod): ana proses ücreti ürün + proses adına bağlı, kişi tutarı değiştirmez; ara proses ücreti tanım kaydına, tanım kaydı cariye bağlı; tamir ücreti atama başına elle. **Canlı sonuç (13 Aralık, A4-0 S1–S5):** `proses_ucretleri` 51 ad anahtarının 51'i tek adaylı tam; iki ara proses tanımı da carili + ücretli; `araProsesUcretleri` 4 anahtar, yetim 0; canlıda işçilik satırı 0 → kişiye göre ücretin kanıtı YOK. Dilim 1'de kişiye özel tanım yalnız olanak olarak var (öncelik §8 dilim 1); mevcut veriden kişi anahtarı taşınmaz. Taşıma kararı kullanıcıda. |


**A4-0 sapma bulgusu (canlı S7, 13 Aralık) — 5. sürümde DÜZELTİLDİ:** 4. sürümdeki "depodaki hiçbir SQL sürümüyle eşleşmiyor" ifadesi
YANLIŞTI (ölçüm 208'i kapsamıyordu, yalnız LF). Yerel çıkarım (canlıda doğrulanmadı): canlı `fis_iptal` = `208-uretim-silme-kilit-sirasi-uygula.sql`,
canlı `fis_kes_rez` = `210-rez-sunucu-hesap-uygula.sql` gövdesinin CRLF hâli. Model 2 şablonu `den210`'da 208 yok ve 210 LF → 208'in beş işlevi
(`fis_bag_coz`, `fis_iptal`, `fis_iptal_toplu`, `uretim_plan_geri_al`, `uretim_sil`) canlıdan kodca farklı. Canlıya hizalı aday taban
`den210_208` (= den210 + 210 + 208, CRLF); salt okur doğrulama `stok-v2/model2/A4-1-canli-govde-salt-okur.sql` (kullanıcı çalıştırır) +
`test/model2/govde-karsilastir.js`. **Canlı sonuç (kullanıcı çalıştırdı, 13 Aralık): kod farkı 0** — çıkarım doğrulandı; tek sapma `rez_tuketim_tamamla`'nın satır sonu (canlı CRLF), yerel tabanda CRLF'ye çevrildi → `den210_208` sorgunun kapsadığı 18 öğede canlıyla birebir (A4-1-RAPOR §5.1). 3–4. dilim sınamaları bu tabanda koşulur; kapsam dışı nesneler gerekirse aynı yöntemle ölçülür.

## 8. Uygulama dilimleri (kod onayından sonra; her dilim ayrı rapor, ayrı yerel kabul)

Kural: her dilim kendi sunucu işi + sınaması + (gerekiyorsa) ekranıyla biter; yeni mali tablo **doğduğu dilimde** gizli doğar (A4-O1–O3
o dilimin tablolarına uygulanır); bir dilim sonrakinin işini peşinen yapmaz; R2-K hiçbir dilime girmez (§6a). Canlı / main / yayın hiçbir
dilimde yok.

| Dilim | İçerik | Kabul ölçütleri | Bağımlı |
|---|---|---|---|
| 0 — salt okur inceleme (kod yok) | Önceki ücret onayı çalışmasının dalı / durumu; `fis_kes` / `fis_tek_kes` canlı eşitliği (md5); bütün mali yazıcıların listesi (A4-S3a tabanı); eski istemcinin model 2 üretim için `İşçilik` yazıp yazamadığı (ölçüm, yazmadan); fason ücretinin bugünkü kaynağı (K-A4-9); `prosesUcretleri` ad anahtarlarının yerel kopyada tek aday / belirsiz dağılımı; ücret / tutar / fiyat kopyalarının envanteri (ürün, sipariş, teklif, Tanımlar, cari, fiş, üretim) — 7. dilimin tabanı. Canlıya bağlanılmaz; yalnız yerel kopya + kaynak kod. | Rapor (0-RAPOR); tahmin yok. **Yapıldı (13 Aralık, yerel):** `stok-v2/model2/A4-0-RAPOR.md`, ölçüm `test/model2/a4d0-olcum.js`, canlı için salt okur `A4-0-salt-okur.sql` (çalıştırılmadı; md5 eşitliği S7 ile kullanıcıda). | — |
| **1 — ücret kimlikleri, yetkiler, teslimde ücret sabitleme** | 1-S sunucu: kimlikli ücret tanımı (ürün + proses kimliği; tür `ucretli` / `ucretsiz`; geçmişli); ücretsiz doğrulama; ad anahtarlı ücretlerin taşınması için **öneri** işlevi (tek aday → öneri, kullanıcı doğrular; belirsiz / adaysız → durur, eşleme yazılmaz); yetkiler (K-A4-10); Teslim Al aynı işlemde işçilik teslim kaydı + ücret durumu (`sabit` / `tanimsiz` / `ucretsiz`); tamir ve telafi ücreti; hakedişsiz teslimin geri alınması kaydı aynı işlemde iptal eder; sonradan tamamlama (A4-3b); eski yolda model 2 `İşçilik` reddi (0. dilimde açık ölçüldü: elle kurulmuş ürünsüz ÜRT / İŞ yükü ve bölüm tahakkuku, A4-0-RAPOR §2 Y2b / Y3 / Y6); yeni tabloların gizliliği. 1-E ekran: ücret tanımı (kimlikli seçim), taşıma önerisi doğrulama, ücretsiz doğrulama, "ücreti tamamlanacak teslimler" listesi. **Cari, hakediş, mali fiş YOK.** **Yapıldı (13 Aralık, YALNIZ YEREL, sunucu):** `stok-v2/model2/M4-mali.sql` + geri al, `G2-eski-uretim-onkosul.sql`, `test/model2/a4-sinama.js` 53/0; A1–A3 regresyonu aynı (A4-1-RAPOR). G-A4-2 önkoşulu (M2410) ve eski yol engeli (M2401 / M2402 / M2403) bu dilime eklendi. **2. tur (13 Aralık, YALNIZ YEREL):** ara proses uçtan uca sunucu sınaması (kişiye bağlı seçim, sabitleme, tanım değişince eski teslim korunur, geri alma — A4-A0–A6); aynı basamakta çift geçerli tanım M2427 (sessiz seçim yok; A4-S1–S3 — 3. turda KALDIRILDI, aşağıya bkz.); D1'de eski işçilik satırının yalnız `fis_iptal` iptali serbest, yeni kayıt / tutar / bağ değişikliği M2402, mal taşıyan satır S-3 M2080 (A4-B0–B6; iptal / düzeltme yolu dilim 4'te); öneri listesi + tek tek onay (`stk2_ucret_tasima_onerileri`, `stk2_ucret_oneri_onayla`; A4-N1–N7) — TAŞIMA YOK. `a4-sinama` 77/0 hem den210 hem den210_208'de; A1–A3 den210_208'de aynı. Canlı gövde sorgusu sonucu: kod farkı 0; den210_208 canlıyla 18/18, A1–A4 o tabanda aynı. Tam kabul kararı kullanıcıda. **3. tur (13 Aralık, YALNIZ YEREL, den210_208):** aynı basamakta çift tanım teslimi DURDURMAZ — teslim + stok yazılır, kayıt `cakismali` (tutar yok, `stk2_a4_hakedise_uygun` false), çözüm `stk2_iscilik_cakisma_coz` (yalnız adaylardan seçim, ücretli aday `tamamla` / ücretsiz aday `ucretsiz_dogrula`, gerekçe, iz eski / yeni); dar yetkili teslim kullanıcısı, yanıt kaybı ve yeniden denemeyle sınandı (A4-S1–S17). a4 91/0; A1 182/0/2⚠, A2 108/0/1⚠, A3 260/0/0, A3+M4 260/0/0. Sunucu kapsamı kabul kaydına sunuldu (A4-1-RAPOR §8). **Kabul turu (13 Aralık, YALNIZ YEREL):** çözüm kuralları uygulandı (çözümde `gor` şartı; teslim anı değer görüntüsü `cakisma_degerler`; zam / kaldırma sonrası eski tutar korunur — A4-S9b, S16b); eşzamanlı çözüm iki bağlantıyla sınandı (aynı aday, farklı aday, ters sıra, geri alınan ilk işlem, aynı istek — A4-R1–R6: tek çözüm, tek iz, tek istek kaydı; ikinci işlem M2423 "zaten çözülmüş"). a4 99/0; A1 182/0/2⚠, A2 108/0/1⚠, A3 260/0/0, A3+M4 260/0/0. **SUNUCU KAPSAMI YEREL OLARAK KABUL EDİLDİ (kullanıcı kararı; yalnız dilim 1 sunucusu).** 1-E ekran kapsamı: 230 (belge). **Yapılmadı:** ücret taşıma (canlıda hiçbir öneri onaylanmadı), 1-E ekranları. | A4-T1–T6, T4a–T4d, A4-G1, A4-O1–O3 (bu dilimin tabloları), A4-O6 (bu dilimin yazma işlevleri), MB-2, MB-5, MB-9; A3 kabul zinciri + A1–A3 regresyonu AYNI. | 0 |
| 2 — hakediş taslağı (ayrıntı: **231**, belge) — **YEREL KABUL (14 Aralık; yalnız taslak + ücretlendirme sınıfları; 231 §16)** | Dönem hakedişi taslağı, miktar ayırma, çift hakediş engeli, red / silme serbest bırakır, `tanimsiz` reddi, K-A4-8. Cari yok. **ZORUNLU (kullanıcı, 7. sürüm):** taslak yalnız `stk2_a4_hakedise_uygun` true kayıtları alır; `cakismali` / `tanimsiz` / `ucretsiz` / iptal kayıt giremez (sınanmadan kabule sunulmaz). | A4-H1, H3, H3a, H4, H5 (taslak), MB-3 | 1 |
| 3 — onay → mali fiş + cari (kapsam ve kabul ölçütleri: **233**, belge; kod yok) | S1 muhasebe onayı yetkisi, mali fiş ailesi (A4-1), A4-1a `fis_kes` bağlantısı, olay anahtarı, tek işlem. | A4-H2, H5, H6, A4-G4, MB-1, MB-4, MB-6 | 2, K-A4-6 onayı |
| 4 — geri alma bütünlüğü + düzeltme belgesi | Taslak / kesin hakedişteki teslimin geri alınması, iptal talebi, düzeltme belgesi; A3 Geri al ekranında engel iletileri. | A4-G2, G3, G3a | 3 |
| 5 — S-3 tam bütünlüğü | A4-6 (a)–(d). Kapsam 237 (2. sürüm); **ortak sunucu altyapısı YEREL KABUL** (M4-5, 15 Aralık 4. tur; altyapı sınaması 115/0/1⚠ — ⚠ pasif varyant bulgusu; rapor A4-5-RAPOR §9). **Pasif varyant ret ölçütü bu kabulde GEÇMEDİ**; ayrı ve ZORUNLU düzeltme M4-5b yerelde ölçüldü (141/0/0⚠, 237 §8c), kullanıcı kabulü bekliyor. O-B8 AÇIK. Gerçek yazıcılar, kur / defter ve cari yansıması A5 / dilim 8 kabul şartı | A4-S3a–d, MB-7 | 3 |
| 6 — iz sütunları ve işlem geçmişi yetkisi | K-A4-5 kuralı: yeni mali tablolar + A3 tablolarındaki `olusturan`; kişi adına çeviren yetkili işlev. | A4-O4 | 1 (mali tablolar için 3) |
| 7a — eski ücret kanalları | `urunler.prosesUcretleri`, `uretim.tamirUcret` / `bolumTahakkuklari`, `cariler.maas`: sunucu tarafı okuma ayrımı; model 1 istemcisinin teslim / maaş yollarının etkisi önce ölçülür. | A4-O5 (bu alanlar) | 1 |
| 7b — cari / fiş tutarı okuması | `car_hareket`, `stk_fis`, `stk_hareket` tutarlarının `using (true)` okumasından çıkarılması; açılıştaki toplu okuma ve eski istemci etkisi. | A4-O5 (bu alanlar) | 3 |
| 7c — ürün / sipariş / teklif / Tanımlar fiyatları | Alış / satış fiyatı, fiyat kuralları, `tanimlar.fiyatGruplari`, sipariş / teklif kalem fiyatları. | A4-O5 (bu alanlar) | — |
| 8 — fatura eşleştirme (son adım) | A4-7. | MB-8 | 3, 5 |
| 9 — maliyette işçilik | A4-9. | — | 3 |
| 10 — A4-E ekran kapsamı + uçtan uca | Ayrı ekran kapsam belgesi (226 kalıbı); A4-K1, A4-K2. | A4-K1, K2 | 1–7c |

**Kapı U — "A4 ilk kullanılabilir sürüm":** dilim 1, 2, 3, 4, 5, 6, 7a, 7b, 7c yerelde kabul edilmeden A4 kullanılabilir diye
sunulmaz (K-A4-2 "ilk kullanılabilir sürümde sunucu tarafı gizlilik zorunlu"; 7c kullanıcı kararıyla dahil; 5 = S-3, 221'de zorunlu).

**Kapı C — canlı hazırlığı iddiası (G-A4-1):** model 2 üretim teslimi için canlı hazırlığı ancak kapı U geçildikten ve ilgili geri
alma / düzeltme (4), S-3 (5), yetkiler ve iz (1, 6), eski mali alanların korunması (7a–7c) ve işlem bütünlüğü denetimi (MB-1…MB-9
temiz, A4-G4, A4-K1) yerelde kabul edildikten sonra **iddia edilebilir**. Bu bir hazırlık iddiasıdır, onay değildir: canlı SQL,
geçiş, main ve yayın ayrı, açık kullanıcı onayı ister. "1–3 bitince canlıya alınabilir" gibi kısmi bir ifade kullanılmaz.
Dilim 8 (fatura eşleştirme) ve 9 (maliyet) kapı U / C'ye girmez — kullanıcı aksini derse değişir.

## 9. Durum tablosu — kalan dilimler 5–10 (14 Aralık 2026, 15. tur; kod YOK, yalnız durum)

Kullanıcı (15. tur): "Ardından A4'ün kalan 5–10. dilimlerini, tamamlanan ve eksik ölçütlerle tek durum tablosunda çıkar. Yeni kod dilimine
başlama. … Böylece sıradaki işi belirsiz bırakmadan göreceğiz: hakediş zincirinde ne bitti, mali gizlilik ve fatura tarafında tam olarak ne kaldı."

**Hakediş zincirinde biten (hepsi YALNIZ YEREL; canlı / main / yayın / ücret taşıma YOK):** dilim 1 sunucu (A4-1-RAPOR §8) + 1-E ekranları E1,
E2–E4 (230 §6a, §6c) · dilim 2 taslak + ücretlendirme sınıfları, sunucu ve ekran (231 §16, 232 §13) · dilim 3 onay → mali fiş + cari, sunucu
(233; A4-3-RAPOR §8a) ve onay / red ekranları (234, 1.744.920) · dilim 4 geri alma bütünlüğü + düzeltme belgesi + iptal talebi, sunucu
(235; A4-4-RAPOR) ve ekranlar (236; A4-4E-RAPOR §5–6, 1.744.922). Bunlar ölçütleri A4-T1–T6 / T4a–d, A4-H1–H6 / H3a, A4-G1–G4 / G3a,
MB-1–MB-6, MB-9 ile o dilimlerin tablolarına ait A4-O1–O3 ve yazma işlevlerine ait A4-O6'yı kapsar. **Biten ≠ "hakediş tamamlandı":**
ücret taşıma (51 aday, hiçbiri onaylanmadı), canlı kurulum, uçtan uca A4-K1 ve kapı U / C bu zincirin dışında açık.

| Dilim | Kapı | Tamamlanan (ölçülmüş, yerel) | Eksik ölçütler / iş | Durum |
|---|---|---|---|---|
| **5 — S-3 tam bütünlüğü** (A4-6) | U, C | S-3 kapısı `stk2_mali_grup_kapi` A1'de var ve sınandı (aynı işlemde grubun geçerli stok fişi yoksa M2080). Dilim 1: eski yoldan mal taşıyan işçilik satırı M2080 (A4-B0–B6). A4-0 §5: istemcideki mali yazıcıların **aday** listesi (9 yol). A4'ün kendi yazıcıları (hakediş onayı, düzeltme) stoksuz — kapıya konu değil (233 / 235). | **A4-S3a** statik tam liste + her mali yazıcı için sınama (stoklu grupta kapıyı çağırmayan yol = 0) — yapılmadı; aday listesi kesinleşmedi. **A4-S3b** mal taşıyan mali satırın geçerli stok satırına bağı — ölçülmedi. **A4-S3c** stok fişi red / geri alma → mali yarı yazılmamış / birlikte geri — ölçülmedi. **A4-S3d** bağımsız mali işlemler (tahsilat, ödeme, virman, ürünsüz alış / satış) eskisi gibi — ölçülmedi. **MB-7** denetimi yok. | Başlanmadı (kod yok). Kapsam + kabul ölçütleri: 237 2. sürüm (15 Aralık; K-5-1…5 kullanıcı kararlarıyla: birlikte yazım kullanıcı seçimi — atomiklik + kapı yalnız aynı işlemdeki stok satırına bağlı mali satırda; sonradan fatura kaynak satır bağı + miktar tekilliği, kapısız; dilim 5 / 8 / A5 sınırı 237 §2a). |
| **6 — iz sütunları + işlem geçmişi yetkisi** (K-A4-5) | U, C | Yeni mali tablolarda iz (hazırlayan / onaylayan / `olusturan`) tutuluyor, topluca silinmedi. Ekranlara kişi kimliği yerine yalnız "siz hazırladınız" / "kendi hazırladığınızı kesinleştirdiniz" bayrağı dönüyor (4-E H4E-1g). Ücret ekranlarında kişi adları sınırlı yetkili okuma yollarıyla (230 E2–E4). | **A4-O4**: belgeyi görmeyen rol izi alamaz / belgeyi görüp işlem geçmişi yetkisi olmayan rol izi alamaz / ikisi olan alır — rol rol ölçülmedi; "işlem geçmişi" yetkisi tanımlı değil. Kimliği kişi adına çeviren **tek** yetkili işlev yok. **A3 tablolarındaki `olusturan`** (stok / üretim) aynı kurala bağlanmadı. | Başlanmadı |
| **7a — eski ücret kanalları** | U, C | Envanter (A4-0 §4): `urunler.proses_ucretleri`, `urunler.ek.araProsesUcretleri`, `tanimlar…araProsesler[].ucret`, `receteSablonlari[].iscilik`, `bolumler[].personel[].maas`, `uretim.ek.prosesUcretleri` / `bolumTahakkuklari`, `uretim_atamalari.tamir_ucret`. Yeni ücret tanımı (dilim 1) gizli doğdu. | **A4-O5 (bu alanlar)**: hiçbir eski alan sunucuda gizlenmedi; yetkisiz rol hepsini okuyabiliyor. Model 1 istemcisinin teslim / maaş yollarının bu alanlar kapanınca ne olacağı **önce ölçülecek** — ölçülmedi. Ücret taşıma (51 aday) bu dilime bağlı karar. | Başlanmadı |
| **7b — cari / fiş tutarı okuması** | U, C | Envanter: `car_hareket.tutar` + `ek`, `car_hareket.aciklama` (metinde "N adet × U ₺"), `stk_fis.tutar / kdv / kur`, `stk_hareket` tutarları. Dilim 3–4: hakediş / düzeltme cariye yalnız sunucu işleviyle yazıyor; yeni mali belge tabloları gizli. 4-E D grubu: cari kartı bu turda istemcinin tüm `car_hareket` okumasıyla hesaplıyor (ölçüldü). | **A4-O5 (bu alanlar)**: `car_hareket` / `stk_fis` / `stk_hareket` hâlâ `using (true)` — onaylanan hakedişin tutarı eski kanaldan yetkisiz role açık (A4-8'in "yeni gizlilik eski alandan delinir" durumu SÜRÜYOR). Açılıştaki toplu okuma ve model 1 cari / kasa / rapor ekranlarının etkisi ölçülmedi; açıklama metnindeki tutar için karar yok. Arşiv kopyaları (`cop`, `silinen_arsiv`, `lst_kayit`) ve gün sonu fonksiyonu incelenmedi. Bakiye kuralı ayrılığı (4-E §6.3 bulgusu): `resmiTutar` metin olan kayıtta sunucu «hesaplanamıyor» der, model 1 cari kartı sayıya çevirip gösterir — hangi kuralın esas olacağı kararı yok; canlıda böyle kayıt var mı ölçülmedi. | Başlanmadı |
| **7c — ürün / sipariş / teklif / Tanımlar fiyatları** | U, C | Envanter: `urunler.alis_fiyati / satis_fiyati / fiyat_kurallari`, `tanimlar.fiyatGruplari`, `siparis_kalemleri.fiyat`, `teklifler.veri`, `cariler.fiyat_grubu`. | **A4-O5 (bu alanlar)**: hiçbiri gizlenmedi; görme izinleri (alış fiyatı / satış fiyatı) sunucuda uygulanmıyor. `teklifler` / `faturalar` içerik yapısı incelenmedi. | Başlanmadı |
| **8 — fatura eşleştirme** (A4-7, son adım) | — (U / C dışı) | A2 mal kabulü cari / mali belge yazmıyor (A2 kabul). | **MB-8** (Σ faturalanan ≤ kabul miktarı), fiyat ekseni / fatura ekseni ayrımı, kabul satırına kimlikle bağ, ikinci stok girişi yok — hiçbiri yapılmadı; ayrıntılı kapsam belgesi yok. Bağımlılık 5 açık. | Başlanmadı. 237 §2a: satış ve alış fatura yazıcısının sahibi dilim 8 (birlikte + sonradan iki giriş); MB-8 satışta irsaliye satırına genişler (220 S2: kısmi, çok irsaliye tek fatura, aynı miktar iki kez yok). Sevk belgesi A5'te. |
| **9 — maliyette işçilik** (A4-9) | — (U / C dışı) | — | Kapsam yalnız öneri (§3 A4-9); ölçüt tanımlı değil. | Başlanmadı |
| **10 — A4-E kapsam + uçtan uca** | C | Dilim dilim ekran sınamaları (a4e1, a4e2, a4h, a4o, a4d ekran) ve son koşuda `kosu.sh` 285 AYNI (1.744.921; 1.744.922'de yalnız gösterim değişti, kosu.sh ölçülmedi); a4d-ekran 101 / 0 (1.744.922). | **A4-K1**: reçete → teslim → hakediş → onay → cari → bağımlılık sırasıyla geri alma (düzeltme / iptal dahil) → stok VE cari başlangıca döner — tek zincir olarak koşulmadı. **A4-K2**: A1–A3 sunucu + ekran + `kosu.sh` AYNI ve **M4 kur / geri al döngüsünün şemayı aynen geri getirdiği** — M4 bütünü (mali + 2 + 3 + 4) için birlikte ölçülmedi. Ayrı A4-E kapsam belgesi yok. Bağımlılık 1–7c. | Başlanmadı |

**Uygulama planı (15 Aralık, belge, kod yok):** 6 + 7a–7c için birleşik plan **238** (alan alan okuma yolu, görme izni, eski ekran ve yerel yedek etkisi, önerilen sıra 7-0 → 7c → 6 → 7a → 7b, karar soruları K-6/7-1…8).

**Mali gizlilik tarafında kalan (kapı U'nun önündeki iş):** 5, 6, 7a, 7b, 7c — beşi de başlanmadı. En büyük açık 7b: yeni tablolar gizli olsa
da kesin hakedişin ve düzeltmenin tutarı `car_hareket` / `stk_fis` üzerinden her oturum açmış kullanıcıya açık; model 1 cari ekranları bu
toplu okumaya dayanıyor (4-E D grubunda cari kartı bu yolla ölçüldü). **Fatura tarafında kalan:** dilim 8'in tamamı (MB-8 dahil); kapsam belgesi
bile yok; kapı U / C'ye girmez (kullanıcı aksini derse değişir). **Kapı U** = 1, 2, 3, 4, 5, 6, 7a, 7b, 7c yerel kabul; bugün 1–4 kabul, 5–7c
başlanmadı → kapı U geçilmedi; "A4 kullanılabilir" denemez. **Kapı C** ayrıca A4-K1 + MB-1…MB-9 temiz ister → geçilmedi.

Sıradaki iş için seçenek (seçim, karar kullanıcıda): dilim 5 (S-3) bağımlılığı yalnız 3 olduğundan ve 8'in önkoşulu olduğundan önce gelebilir;
7b gizlilik açığının en büyüğüdür ama model 1 cari ekranlarının okuma yolunu değiştirir — önce etki ölçümü (kod yok) gerekir.
