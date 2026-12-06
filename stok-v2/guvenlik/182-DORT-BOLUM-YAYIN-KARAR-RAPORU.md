# 182 — Dört bölüm kapanışı: tek yayın karar raporu (6 Aralık, on beşinci düzen)

Kapsam: istemci **1.744.238** (aday) / **1.744.239** (geri dönüş), sunucu paketleri **178** (rezervasyon tüketimi fişle tek işlem),
**179** (cihaz sürüm izi), **180** (cari başlık ↔ hareket tutarı); önkoşul olarak 163 (Paket R 18) ve 174 (plan kaydı, KR145).
Durum: **hiçbiri kurulmadı, yayınlanmadı.** main, `surum.json`, canlı veri dokunulmadı; geçmiş kayıt düzeltilmedi. Kod bu rapor için
DEĞİŞMEDİ (sabit; son derleme ve koşular `4cfacd0`'daki kodla) — yalnız iki salt okur sorgu (181, 183) ve belgeler eklendi; testler
yeniden koşulmadı. Ayrıntı: `177` §8–§12, numaralar `167` on beşinci düzen.

## 1. Dosyalar ve tam sha256

| Dosya | sha256 |
|---|---|
| `atolye-erp-v1.744.238.html` (aday) | `b922f9d1b66e2b12ccf40187ff8df40db9380bc5ce749013a929d4f01ea63ba7` |
| `atolye-erp-v1.744.239.html` (geri dönüş = 221 kodu, fark yalnız 5 sürüm satırı) | `db99da7d921b7417d475343c9b2d5c0a9242f299953d14914f2c4f5ebc27f2bb` |
| `163-tuketim-hassasiyet-r18-uygula.sql` | `7d91b41aece1880b78818b03ff353647be1263bc583786e48213d573ed0b3841` |
| `163-tuketim-hassasiyet-r18-geri-al.sql` | `a86f55c415931bbf13bf5950bcd5e2434f235c5cf69f0ada4ae629bee0ee510d` |
| `164-tuketim-hassasiyet-salt-okur.sql` | `67f0273ab69cbce52484832cf200919b98cd7c93187bb0abe9b272a05a5d0116` |
| `171-hareketsiz-teslim-salt-okur.sql` | `26d33c88b7ebc8582f3ed55ae44f7defa4e690eff1af49f92f1f55a2650d002a` |
| `174-plan-kaydi-uygula.sql` (KR145'li) | `de1c95c26ded759403702c91df3715bce58f782c4fe539694c9e98155f30d9d8` |
| `174-plan-kaydi-geri-al.sql` | `183b1827208e00fecc4b390601fbfdb1c867dc8ca4483b5b8a926d41e012b317` |
| `178-rezervasyon-tuketim-uygula.sql` | `d6bf340846bd778a0f40fe685dbd1fb2f39b78a0b8185a10079a06dddc863e8b` |
| `178-rezervasyon-tuketim-geri-al.sql` | `2341c79ae674dc3ea115ad16f2f825b1eb2360ec60f1b814ae6d00e24dc0139d` |
| `179-cihaz-surum-izi-uygula.sql` | `363a8e967b9e2fd11ec49c690ab9152fac68d0d1aaef5946ab019d9c2ca3186f` |
| `179-cihaz-surum-izi-geri-al.sql` | `96174fee7aa63173d5d8e9ce3bd911f110b080eb73b5bc032093b3f0b20edd73` |
| `179-cihaz-surum-izi-salt-okur.sql` | `4dfe31f131decdf55681cac2b2f5a7be37f9b6aa09bd39beca0a5c3f4168c4a5` |
| `180-cari-tutar-denetimi-uygula.sql` | `230765f9e01f0924b60b3fd809dd34eaf706ba542532f9579c3d2f23b6834cad` |
| `180-cari-tutar-denetimi-geri-al.sql` | `59e9421dfbf55b442765d7bd399a192d3e823ecb257abf69724b4f2eb4d20a2a` |
| `180-cari-tutar-siniflama-salt-okur.sql` | `baf11263e9d33ee6c2f025a77e9551a309c4d0d83e87be3b38b500863083cf95` |
| `181-yayin-oncesi-cihaz-kapi-salt-okur.sql` (yeni) | `70d352f46216b23ed7ca3fb459ea209ff39fbcfbff609288b1cf589fbfb0fe28` |
| `183-178-sonrasi-rez-iz-salt-okur.sql` (yeni) | `6e844ea65b228b37bac48e81e0a7836e55911eda169f07af9e1f321c43c80cb5` |

Kurulum anında her dosyanın sha256'sı bu tabloyla karşılaştırılır; farklıysa kurulmaz.

## 2. 238 bu paketler (178 / 180) kurulmadan çalışıyor mu — mevcut kanıt

| Kanıt | Sunucu | Sonuç |
|---|---|---|
| `sonuc-zincir-238-178siz.txt` — zincir, istemci 1.744.238 | `pk174k`: R18 + 174 (KR145), **178 YOK, 180 YOK, kapı YOK** (`min_istemci_surum` boş) | **467 / 5**. ANA (sipariş → plan → iş → teslim → sevk → **S6 tahsilat 25 / 25**), E1 yeniden açılış + kalan teslim, E2, D, F geçer. 5 ✗ yalnız E1 "tarayıcı kapandı" anı: başka cihaz tüketimi görmez — 221 / 229 ile AYNI bilinen sınır (178'in kapattığı an). Fiş yolu düşmez: `fis_kes_rez` 404 (PGRST202) → 229 yolu (`078` `fisKesGonder`). |
| Kod | — | `src/078-fis-kes.jsx:245–296`: işlev yoksa `_rezSunucuYolu = false`, `fis_kes` + ayrı rezervasyon yazması + açılış defteri. |
| Cari yolu 180'siz | `b17_156_r18` (180 yok) | 1.744.229 ile 212 / 0 (`fa85506` `sonuc-cari-kapanis.txt`). 229 → 238 arasında cari kodu DEĞİŞMEDİ (`git diff fa85506 4cfacd0 -- src`: yalnız 015 / 078-fis-kes / 079 / 080 / 100, hepsi rezervasyon yolu). 238'in kendi 180'siz cari koşusu YOK — kanıt dolaylıdır (aynı kod + zincirin S6 tahsilatı 180'siz geçti). |
| Tam koşu | sahte sunucu (paketsiz) | `sonuc-tam-kosu-1.744.238.txt`: 280 senaryo AYNI, birim 2620 ✓ / 0 ✗. |
| Kapı 186 ile | — | 238 ≥ 186: 0a'dan sonra kapı 1.744.186 iken 238 yazar (kapı karşılaştırması `fis-defteri.sql` `stk_istemci_koru`, sürüm dizisi karşılaştırması). |

## 3. Kurulum sırası (ayrı adımlar)

Önceki sıralar (167): **0a** cihaz doğrulaması + kapı 1.744.186 → **0b** 163 → **1** 217 → **2** 219 → **3** 221 + 174. Dört bölüm:

| Adım | İş | Önkoşul / ölçüt | Geri dönüş (bu adımda kalırsa) |
|---|---|---|---|
| **4.1** | Salt okur ön tarama (doğru projede): `181` (eşik 1.744.221), `171`, `180-…-siniflama-salt-okur`, `175`. Çıktılar saklanır. | Adres çubuğu `/project/mqdgucoomgqcvhvgixbl`; "0 PROJE" kimlikleri 171 / 175 / 181'de aynı. | — (yazma yok) |
| **4.2** | **238 dosyasının yayımlanması**: `atolye-erp-v1.744.238.html` main'e + `surum.json` → 238. Kapı 1.744.186'da KALIR. 178 / 180 KURULMAZ. | 238 sha256 tabloyla aynı. §2 kanıtı: 238 paketsiz çalışır. | `surum.json` → 239 (178 yokken başka adım gerekmez). |
| **4.3** | **Cihazların 238'e geçmesi** — açık uygulama açılışta / 10 dk arka plandan dönüşte kendiliğinden geçer, çalışırken şerit. Ölçüm (7 gün yalnız asgari pencere, kanıt DEĞİL): `181` **eşik 1.744.238** → "1 CİHAZ" bölümünde EŞİK ALTI cihaz yok (cihaz kimliğiyle, kullanıcıyla değil); kimliksiz satırlar açıklanmış; `179` kuruluysa salt okur eşik 1.744.238 → EŞİK ALTI yok. Kalan cihaz: sahibi uygulamayı yeniler ya da kullanıcı o cihazı bilinçli olarak dışarıda bırakır (kapı onu 4.4'te durdurur). | Her cihazın listesi ve sürümü kayıtlı (§6). | `surum.json` → 239. |
| **4.4** | **Sürüm kapısının yükseltilmesi**: `update public.stk_ayar set min_istemci_surum = '1.744.238' where id = 'tekil';` | 4.3 ölçütü. | `min_istemci_surum` → '1.744.186' (yalnız 178 kurulmadıysa; 178 kuruluyken kapı 238'in altına İNDİRİLMEZ). |
| **4.5** | Kapı sonrası doğrulama: `181` yeniden — "2 KAPI" şu an 1.744.238; eşik altı cihazlardan ve "3 BAŞLIKSIZ"dan kapıdan SONRA yeni kayıt yok. | — | — |
| **4.6** | **178 kurulumu** — mesai dışı, açık uygulama yokken. Dosya kapı 238 değilse hiçbir şey yapmadan durur. **Kurulumdan sonra her cihazda uygulama kapatılıp yeniden açılır** (aşağıdaki B-178 bulgusu). | 4.4 + 4.5; 178 sha256. | `178-…-geri-al.sql` (238 işlevi bulamayınca 229 yoluna döner). |
| **4.7** | 178 sonrası doğrulama: ilk teslimlerden sonra `183` → "İZSİZ TESLİM" satırı yok (varsa insan incelemesi; o cihaz yeniden açılır). | — | — |
| **4.8** | **180 kurulumu** (ayrı gün olabilir): önce `180-…-siniflama-salt-okur` (geçmiş: bilgi, düzeltme YOK) → `180-cari-tutar-denetimi-uygula.sql`. İstemci önkoşulu yok. | 180 sha256. | `180-…-geri-al.sql` (her an, istemciden bağımsız). |

**B-178 bulgusu (kod değişmedi, kurulum adımıyla kapatılır):** 238 işlevin varlığını oturum başına bir kez yoklar ve sonucu hatırlar
(`078` `_rezSunucuYolu`). 178'den ÖNCE açılıp teslim yapmış bir oturum, 178 kurulduktan sonra da eski yoldan devam eder; 178'in koruması
(`rez_tuketilen_koru`) o oturumun REST rezervasyon yazmasını yok sayar (`sonuc-rez-tuketim-sina.txt` T6c: 1.744.238 başlıklı REST yazması satırı günceller ama `tuketilen` değişmez) → o
teslimin tüketimi kaydedilmez. Bu yüzden 4.6'da kurulum mesai dışında ve ardından her cihazda yeniden açılış; 4.7'de `183` ile ölçüm.
Kalıcı düzeltme (istemcide: koruma reddinde önbelleği sıfırlamak ya da korumanın sessiz yok saymak yerine hata vermesi) ayrı iş, kullanıcı
kararı.

## 4. 180 — eski istemcide kalan üç denetim, eksik kur, farklı birim sınırları

**Üç ✗ (`sonuc-cari-kapanis-221-180.txt`, 208 / 3):**

| Denetim | Görülen (221) | Neden |
|---|---|---|
| A6K kullanılan kur kayıtta | `car.ek.kur`, `kas.veri.kur`, `cariPB`, `cariTutar` hepsi boş | 221 farklı birimdeki peşin tahsilatta kuru kayda yazmaz (A6 düzeltmesi 229'da geldi, `078-fisyaz`). |
| A6K kayıttan yeniden hesap | boş | Kur yazılmadığı için `cariTutar × kur` hesaplanamaz. |
| K farklı birimli 4 cari ↔ kasa satırında kur kayıtta | `TH-261206002`, `TH-261206009` kursuz | Aynı neden (A6, A6K fişleri). |

Üçü de **testin 229+ istemciden beklediği kayıt alanları**; 180 bu fişlerin hiçbirini REDDETMEDİ (KR150 yalnız R5 değiştirilmiş yük
gözleminde). Yani bunlar 180'in bulgusu değil, 221'in bilinen eksiği.

**Eski cihazın eksik kurla kayıt yazması engelleniyor mu?** **180 ile HAYIR.** KUR kuralı yalnız kasa satırı `kur` VE `cariTutar`
taşıyorsa çalışır; KASA kuralı farklı birimli ve `cariTutar`sız kasa ayağını denetlemez — çünkü 186 / 217 / 219 / 221'in meşru fişi tam
böyledir (reddetmek bugünkü cihazları durdururdu). Engel **sürüm kapısıdır**: 4.4'ten sonra (kapı 1.744.238) 229'dan eski istemci hiç
yazamaz (AT001). 0a ile 4.4 arasında (kapı 1.744.186) 186–221 cihazlar farklı birimli peşini kursuz yazmaya DEVAM EDER — bugün canlıda
olduğu gibi. Ayrıca 180 sürüm başlığına bakmaz: 238 başlığıyla gelip kur göndermeyen (değiştirilmiş) yük de geçer — bu bir sınırdır;
"238+ ise kur zorunlu" kuralı eklenebilir (kod değişikliği, bu turda yapılmadı).

**Farklı para birimli fişlerde UYGULANMAYAN denetimler (sınır):**

| Durum | Uygulanmayan | Uygulanan |
|---|---|---|
| Ürünlü alış / satış / sipariş teslimi (S), başlıkta birim yok, satırlar karışık birim | TOPLAM (farklı birimler toplanmaz), BİRİM (başlık birimi yok) | DEFTER, KDV |
| Üretim fişi (U), işçilik satırları karışık birim | TOPLAM | KDV (U'da birim / defter hiç karşılaştırılmaz) |
| Kasa / banka ayağı farklı birimde, `kur` / `cariTutar` yok (238'den eski peşin, cari kartı eski kayıt) | KUR, KASA | P'nin TOPLAM / BİRİM / DEFTER'i (cari tarafı) |
| Kasa satırlarının bir kısmında `cariTutar` var, bir kısmında yok | KASA | KUR (taşıyan satırda) |
| Muhasebe defterindeki `ek.resmiTutar` (Resmi'nin ayrı birimi) | başlıkla karşılaştırma | — |
| Kurun piyasa / sistem kuruna uygunluğu | hiç (yalnız kayıt içi tutarlılık: `cariTutar × kur` = kasa tutarı) | — |
| Sınıf dışı fiş (cari satırlı başka önek), JWT'siz yazma (SQL Editor / sunucu), 180'den önce kesilmiş fiş | hepsi | — (salt okur sınıflama "dış" sayar) |

## 5. Geri dönüş: 178, 180, sürüm kapısı ve 239'un getirdiği eski kusurlar

Sıra (238 yayındayken): **(1)** 178 kuruluysa `178-rezervasyon-tuketim-geri-al.sql` — ÖNCE (239 = 221 kodu rezervasyonu REST ile yazar,
178 bunu yok sayar → tüketim kaybolurdu). **(2)** `surum.json` → 239. **180:** YERİNDE KALABİLİR — 221 kodunun meşru fişlerini kabul eder
(cari 221 + 180: 208 / 3, KR150 yok; `cari-tutar-sina` eski biçim yükleri kabul); 180'in kendi sorunu varsa ayrıca, her an
`180-…-geri-al.sql`. **Sürüm kapısı:** 1.744.238'de KALIR — 239 ≥ 238, AT001'e takılmaz. İNDİRİLMEZ: indirmek 238'e hiç geçmemiş eski
cihazları (186–221) yeniden yazdırır. Daha eski koda dönülecekse derin numaralar (242 = 221 kodu, 243 = 219, 244 = 217, 245 = 186,
246 = 124) — hepsi 238'den büyük, kapı yine indirilmez. **179:** iz kalabilir (yazmayı durdurmaz) ya da `179-…-geri-al.sql`.

**239 ESKİ KUSURLARI GERİ GETİRİR** (221 kodu; düzeltmeler 229 / 238'de):

| Kusur | Etki | Kanıt (221) |
|---|---|---|
| **Z1** satış fişinin gizli ikinci satırı (bölünmüş sipariş kalemi) | **VERİ + TUTAR:** kısmi sevkte fazla stok çıkışı (mamul eksiye), fazla cari borç (400 ₺ yerine 800 ₺), kalemin karşılananı fazla | `sonuc-z1-once-221.txt` 58 / 28; zincir S5 5 ✗ |
| **Z3** teslim yanıtı kaybında rezervasyon tüketimi | **VERİ:** `tuketilen` yazılmaz, rezervasyon tüketilmemiş görünür, ihtiyaç fazla; 221'de açılış onarımı (bekleyen defter) da YOK; 178 de geri alınmış olur | zincir E1 15 ✗ (221) |
| **A6** farklı birimde peşin kur kayda yazılmaz | kur sonradan yeniden hesaplanamaz (yukarıdaki 3 ✗) | `sonuc-cari-kapanis-once-221.txt` |

Sunucudaki 174 (KR145, plan bağı) ve 163 geri dönüşte yerinde kalır; onların koruması istemciden bağımsızdır.

## 6. Canlı salt okur doğrulama (171, 180, cihazlar) — DURUM: ÇALIŞTIRILMADI

Bu ortamdan canlı projeye SQL erişimi YOK (uygulamada yalnız publishable anahtar var; SQL Editor kullanıcının Supabase oturumunu ister;
secret anahtar kullanılmaz). Bu yüzden 171 / 180 / cihaz listesi **doğru projede doğrulanmadı** — sonuç uydurulmadı. Hazır olan:

1. SQL Editor, adres çubuğu `/project/mqdgucoomgqcvhvgixbl` (yayındaki 1.744.186'nın bağlandığı proje; 175 başlığı). Ekran adresi not edilir.
2. Aynı sekmede sırayla, her biri ayrı çalıştırma: `181` (eşik 1.744.186; 4.3 öncesi 1.744.238) · `171` · `180-cari-tutar-siniflama-salt-okur`
   · `175`. 171 / 175 / 181'in "0 PROJE" satırları AYNI kimlikleri (SAT-1013 id, bağlı üretim id, 10033) göstermeli — göstermiyorsa yanlış proje.
3. Hiçbiri yazmaz; geçmiş kayıt değişmez. Çıktılar saklanıp bu rapora (bu bölüme) işlenir.

Yerel sınama (atılabilir kopya, gerçek veri yok): 181 — aynı kullanıcının iki cihazı (telefon 1.744.180, bilgisayar 1.744.238): telefon
**EŞİK ALTI**, bilgisayar uygun; aynı cihaz 180 → 238 yenilemiş: uygun; kimliksiz kayıt ayrı satır; 30 günden eski cihaz pencere dışı;
"2 KAPI" 38 kapılı tablo, kapısız yazılabilir tek tablo `site_talepleri`. 183 — rezervasyonlu iki ÜRT fişinden izsiz olan listelendi.

## 7. 179 tek başına neden yetmez; cihazlar nasıl listelenir; görünmeyen cihaz nasıl durur

- **179'un sınırı:** iz oturum (e-posta) + sürüm başına. Aynı kullanıcının bir cihazı 238'e geçip yazınca eski cihazının satırı "sonra
  yeniledi" olur — eski cihaz gizlenir. 7 gün beklemek yalnız haftada bir yazan cihazların da görünme fırsatıdır, kanıt değildir.
- **Cihaz listesi (181 "1 CİHAZ"):** `gunluk.ayrinti.cihaz` (1.744.16'dan beri her günlük kaydında tarayıcının rastgele kimliği, tarifi,
  sürümü) — cihaz başına kullanıcılar, tarif, görülen sürümler, SON sürüm, ilk / son görülme. Karar SON sürüme göre (aynı cihaz yenilediyse
  uygun). Sınır: hiç işlem yapmayan / çevrimdışı / 1.744.16'dan eski cihaz görünmez.
- **Görünmeyen / eski cihazın engellenmesi (sunucu kapısı):** `stk_istemci_koru` tetikleyicisi 38 tabloda (stok / cari / fiş / üretim /
  sipariş / rezervasyon / tanımlar / günlük dahil) her yazmada `x-atolye-surum` başlığını `min_istemci_surum` ile karşılaştırır; başlıksız,
  geçersiz ya da eşik altı → **AT001, hiçbir şey yazılmaz**. Kanıt (mevcut, yerel gerçek PG + gerçek yetki):
  `sonuc-cihaz-surum-sina.txt` "Kapı" — kapı 1.744.186'da 1.744.180 ve başlıksız **AT001**, 186 / 238 yazar, reddedilen yazma izi
  büyütmez (12 / 0); `sonuc-rez-tuketim-sina.txt` T6 — kapı 1.744.238'de 1.744.229 istemcisi **AT001**. Fiş işlevleri (`fis_kes` vb.) de
  bu tablolara yazdığından kapıya takılır.
- **Kapının sınırları:** (a) yalnız YAZMAYI durdurur; eski cihaz eski ekranı okumaya devam eder (yanlış ihtiyaç görebilir, kaydedemez).
  (b) Başlık istemcinin beyanıdır: eski SÜRÜMÜ durdurur, bilerek değiştirilmiş istemciyi durdurmaz. (c) `site_talepleri` kapısız (site
  talepleri; stok / cari değil). (d) Kapıya takılan eski cihazın gönderilemeyen kayıtlarının yeni sürüme geçince ne olduğu bu turda
  ÖLÇÜLMEDİ.

## 8. Karar özeti

| Soru | Cevap |
|---|---|
| 238 paketsiz yayımlanabilir mi | Evet (§2; 178'siz sınır 221 / 229 ile aynı: kapalı cihaz anı). |
| 178 ne zaman | 4.3 ölçütü + 4.4 kapı + 4.5 doğrulama sonrası, mesai dışı, ardından her cihazda yeniden açılış (B-178). |
| 180 ne zaman | 178'den bağımsız; salt okur sınıflamadan sonra. Eski cihazın kursuz yazmasını DURDURMAZ (kapı durdurur). |
| Geri dönüş | 178 geri al → 239; 180 ve kapı (238) yerinde; 239 Z1 / Z3 / A6'yı geri getirir. |
| Açık | 171 / 180 / 181 / 175 canlı salt okur çıktıları (§6); B-178 kalıcı düzeltmesi; kapıya takılan cihazın bekleyen kayıtları; 238'in kendi 180'siz cari koşusu; Z4 "Fişe koy", Z5 siparişe bağlı iade yolu. |
