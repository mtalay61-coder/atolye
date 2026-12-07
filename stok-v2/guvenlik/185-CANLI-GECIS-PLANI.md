# 185 — Dört bölüm kapanışı: canlıya tek, uygulanabilir geçiş sırası (6 Aralık 2026)

Kullanıcı: "Yeni özellik ekleme. Hedef, test edilmiş dört bölüm düzeltmelerini canlıya güvenli taşımak. … Kalan 174, 178 ve 180
paketleriyle istemci yayınlarını tek, uygulanabilir sıraya koy. Her adım için önkoşul, doğrulama ve geri dönüş yaz. Bekleyen cihaz
kayıtları çözülmeden geçiş yapma. … main'e birleştirme, etkinleştirme ve canlı kurulum için ayrı onay al. … Yalnız yerel testlerin
geçmesine dayanarak 'canlı tamamlandı' deme. Ambalaj ve diğer yeni işler bu kapanış bitene kadar beklesin."

Bu belge 167 (sürüm tablosu) ve 182'yi (karar raporu) DEĞİŞTİRMEZ; ikisini canlının bugünkü durumuna göre TEK sıraya indirir.
Çelişki olursa sha256 ve sıra için bu belge geçerlidir.

> **UYGULAMA PAKETİ (7 Aralık):** `188-GECIS-PAKETI-283.md` — sabit commit, kapsam, sha'lar, ön koşullar (Ö1–Ö8). §7.3'teki canlı
> mutabakat sorgusu artık hazır: `189-canli-mutabakat-salt-okur.sql` (yerelde sınandı, canlıda çalıştırılmadı; `188` §6). Aynı turda:
> önce Ö1 + Ö3; adım 1'den paketler doğrulanana kadar planlama / teslim / sevk / tahsilat SIFIR (`188` Ö8); yedek kaydı tamamlanma,
> kapsam, geri yükleme yolu ve prova durumuyla (`188` §4.1 — prova YAPILMADI).
>
> **GÜNCELLEME 3 (7 Aralık, yirminci düzen — `167`).** 274 incelemesinde işlem tanıma (078 `fisParmakIzi`) hatası bulundu (§12): kalıcı
> cari / ürün / hesap kimlikleri izden siliniyordu; belirsiz A işlemi varken aynı tutarlı B işlemi A'nın işlem kimliğini alıyor, B
> yazılmıyordu. Düzeltildi → **aday 1.744.283**, geri dönüş **1.744.284** (221 kodu), derin **1.744.290** (186 kodu); 274 / 275 / 281
> **terk**. Aşağıdaki adımlar 283 / 284 / 290 ile güncellendi (kapı ve 181 eşiği `'1.744.283'`). 178 dosyası DEĞİŞMEDİ. Sunucuda yeni
> paket YOK (§12'deki sunucu sertleştirmesi yalnız öneri).
>
> **GÜNCELLEME 2 (7 Aralık, on dokuzuncu düzen — `167`).** İkinci tur (§11): B1-2 ("bulunamadı" ≠ "ulaşmadı"; yeniden denemede aynı
> işlem kimliği — sevkte ikinci Satış fişi hatası bulundu ve kapandı) ve G1 (açık tamirde emir "Tamamlandı" yazılmaz) → **aday
> 1.744.274**, geri dönüş **1.744.275** (221 kodu), derin **1.744.281** (186 kodu); 265 / 266 / 272 **terk**. Aşağıdaki adımlar 274 / 275 /
> 281 ile güncellendi (kapı ve 181 eşiği `'1.744.274'`). 178 dosyası yine DEĞİŞMEDİ. Sunucu tarafında yeni paket YOK.
>
> **GÜNCELLEME (7 Aralık, on sekizinci düzen — `167`; numaralar on dokuzuncu düzende +9).** Dört kullanıcı doğrulamasının B1 bulgusu (yanıt kaybında ekranın kesin
> "hiçbir değişiklik yapılmadı" demesi) yayın öncesinde düzeltildi → **aday 1.744.265**, geri dönüş **1.744.266** (221 kodu), derin
> **1.744.272** (186 kodu); 256 / 257 / 263 **terk** (dalda `git rm`, Pages'e çıkmaz). Bu belgedeki bütün adımlar 265 / 266 / 272 ile
> güncellendi: adım 1 `surum.json` → 265, adım 3 kapı `'1.744.265'`, 181 eşiği `'1.744.265'`. 178 dosyası DEĞİŞMEDİ (sha aynı): kapı
> denetimi "en az 1.744.256" — 265 bunu sağlar. Sunucu tarafında yeni paket YOK; B2 (yetki) önerisi ayrı incelemede, bu sıraya girmez.
> §9 yayın öncesi üç maddenin kaydıdır (247 → 256); B1 kaydı §10; B1-2 / G1 kaydı §11.

## 0. Bugünkü canlı durum (kullanıcı beyanı; adım A ile salt okur doğrulanacak)

| Konu | Değer | Kaynak |
|---|---|---|
| Proje | `mqdgucoomgqcvhvgixbl` | kullanıcı (adres çubuğu) |
| Yayındaki istemci | 1.744.186 (main `6b59fc4`, sha `1f16c7da…0dfca`) | 182 §7 |
| Sürüm kapısı `min_istemci_surum` | 1.744.186 | kullanıcı yükseltti ve doğruladı (182 §7 GÜNCELLEME) |
| 163 / Paket R18 | **kuruldu** (başka bir araçla; bu oturum kurmadı) | kullanıcı beyanı — **A'da doğrulanacak** |
| Teslim işlevi parmak izi | `03c1278f65ad00c45fb84b81442da431` | kullanıcı beyanı; yerel R18 kurulumunda (pk174k, b17_156_r18) ölçülen değerle AYNI |
| 174 / 178 / 179 / 180 | kurulu değil | 175 / 181 (6 Aralık) |

**A / 184 SONUCU (6 Aralık, kullanıcı çalıştırdı):** 1–4 ve 6–11 TAMAM — Paket R 18, teslim gövdesi md5 `03c1278f65ad00c45fb84b81442da431`
(ham ve CR'siz), kapı 1.744.186, 174 / 178 / 180 YOK, 38 kapılı tablo, bağsız sipariş emri 0. Satır 5 `fis_aktif` = false (bilgi):
istemci fiş defteri yolunu sütunun VARLIĞINDAN seçer (045 `fisDefteriKuruluAyarla`), değerden değil; 174 / 178 / 180 bu alanı
okumaz; yerel şablonlarda da false. **163 canlıda doğrulandı.** A'nın kalan kısmı (164 / 175 / 171 / 180 sınıflama / 181) bekliyor.

163 YENİDEN KURULMAZ. A adımı FARKLI çıkarsa sonraki adımlara geçilmez; durum kullanıcıyla incelenir.

## 1. Neden bu sıra (kısa gerekçe)

1. **Ara istemciler (217 / 219 / 221) atlanır.** 283 bunların bütün kodunu içerir (dallar: #401 ⊂ #403 ⊂ #404 ⊂ #405; dk'de olmayan
   commit yalnız aynı içerikli yayın tablosu commit'leriydi, birleştirildi, ağaç değişmedi). 283 hem 174'süz (planlama ve üretim silme
   açık iletiyle durur, hiçbir şey yazmaz — 078 `planKaydiHataMetni`, SURUM_GECMISI 221) hem 174'lü (pk174k şablonu: zincir 738/0, tam
   koşu 280/280 AYNI) sınandı. Ara sürümleri tek tek yayımlamak cihaz geçişi ve kapı adımlarını üçe katlardı, kazancı yok.
2. **Önce istemci (283), sonra 174.** 168 §6.5 "önce 174, hemen ardından istemci" diyordu; o sırada eski istemci 174'lü sunucuda planlama
   yazarsa KR135–KR139 ile açık hatayla reddedilir (veri bozulmaz) ama kullanıcı ne olduğunu anlamaz ve süre dar pencereye bağlıdır.
   Ters sırada 283, 174 gelene kadar planlamayı **yazmadan** durdurur; 174 kurulunca açık oturumda bir sonraki denemede çalışır (her
   planlama `rpc/uretim_planla` çağırır, önbellek yok). Dar pencere gerekmez; tek bedel: 283 yayını ile 174 kurulumu arasında planlama
   ve üretim silme kapalıdır → ikisi AYNI akşam yapılır.
3. **Kapı 283, 178'den önce** (182 §5 4.4): 178 kurulunca eski istemcinin REST rezervasyon yolu yanlış olur; kapı eski istemciyi
   yazmadan durdurur.
4. **180 bağımsızdır**, istemci önkoşulu yok; teknik olarak ayrı güne konabilirdi — kullanıcı 7 Aralık'ta aynı bakım penceresine aldı (`191`).
5. **179 kurulmaz**: cihaz kanıtı 181'dir (günlükteki cihaz kimliği); 179 oturum başına iz tutar (182 §8).
6. **Geri dönüş numarası küçük olamaz**: istemci yalnız daha YENİ sürüme geçer (030 `surumeOtomatikGec` → `surumDahaYeniMi`). Bu yüzden
   186'nın kendisine dönülmez; 186 kodu **1.744.290** olarak derlendi (aşağıda sha).

## 2. Dosyalar ve sha256 (kurulum anında karşılaştırılır; farklıysa kurulmaz)

| Dosya | Rol | sha256 |
|---|---|---|
| `atolye-erp-v1.744.283.html` | aday (256 + B1 §10 + B1-2 / G1 §11 + parmak izi §12) | `2f6017e59af6b2b277d38c9de67c84bd3ce462be105fba62d61413de536f95f3` |
| `atolye-erp-v1.744.284.html` | geri dönüş = 221 kodu (174 ister) — 248 → 257 → 266 → 275 → 284 | `a8c3baa7426cb465d484a073c7d91fb041c19943f4dd0dadeee61a051c2496e5` |
| `atolye-erp-v1.744.290.html` | derin geri dönüş = 186 kodu (174'süz planlar) — 254 → 263 → 272 → 281 → 290 | `fef6add2238d61c946e8837a960359471d8d484b5f1d95d4511d618611e6ff05` |
| `atolye-erp-v1.744.186.html` | yayındaki (karşılaştırma) | `1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca` |
| `174-plan-kaydi-uygula.sql` (KR145'li) | | `de1c95c26ded759403702c91df3715bce58f782c4fe539694c9e98155f30d9d8` |
| `174-plan-kaydi-geri-al.sql` | | `183b1827208e00fecc4b390601fbfdb1c867dc8ca4483b5b8a926d41e012b317` |
| `178-rezervasyon-tuketim-uygula.sql` (kapı en az 1.744.256 ister — kapı 283 bunu sağlar, dosya DEĞİŞMEDİ; çok fişli geç tamamlama düzeltmesi, §9) | | `ff7f7c32f377be029e28fc03b3d5cdb617a8c1d6b511e12bca2d36e3c22a8959` |
| `178-rezervasyon-tuketim-geri-al.sql` | | `76e20c03bcd6f02a0700eb1d75d205df161898523fd63698f38f16d6b1379dcf` |
| `180-cari-tutar-denetimi-uygula.sql` | | `230765f9e01f0924b60b3fd809dd34eaf706ba542532f9579c3d2f23b6834cad` |
| `180-cari-tutar-denetimi-geri-al.sql` | | `59e9421dfbf55b442765d7bd399a192d3e823ecb257abf69724b4f2eb4d20a2a` |
| `184-canli-durum-163-sonrasi-salt-okur.sql` | YENİ — durum satırları (TAMAM / FARKLI), satır 11 bağsız emir | `8b362cfc7b5c9224940d482363dcfc0a9d627b4c89166a7b5789e95cdbe3fe0d` |
| `164` / `171` / `175` / `180-…-siniflama` / `181` / `183` salt okur | sorgu değişmedi (181: yalnız yorumdaki 4a eşiği 1.744.283 oldu (yirminci düzen; 181 sha değişti, 182 §1 notu) — sorgudaki `esik` adım 4a'da elle yazılır) | 182 §1 |

290 derlemesi (7 Aralık, yirminci düzen): 281 HTML'inden (o da 272 → 263 → `1.744.186` HTML'inden) yalnız sürüm satırları değişti (başlık, `SURUM`,
`SURUM_NOTU`, hata ekranı başlığı, `SURUM_GECMISI` kaydı; 5 satır; tarih zaten 07.12) — 284 de 275 HTML'inden (o da 266 → 257 → 221'den) aynı yolla (5 satır); kod 186 ile birebir, 186 canlıda zaten çalışıyor. `birim-surum-sirasi` 290'ı "186 koduna derin
geri dönüş" olarak seçiyor (0 kaldı).

## 3. Bekleyen cihaz kayıtları — her geçişten ÖNCE (B, 1, 2, 3, 4)

Bekleyen kayıtlar cihazın yerel deposundadır (IndexedDB); **sunucu göremez**, SQL ile ölçülemez. Kontrol cihaz başına elle:

1. 181 "1 CİHAZ" listesindeki **her** cihaz (son 30 gün) — cihaz kimliği ve tarifiyle bir liste tutulur.
2. Cihazda uygulama açılır, internet bağlı. Üst bölümde turuncu **"Buluta gönderilemeyen kayıt var:"** şeridi **olmamalı**
   (`data-bekleyen-yazma`, 100-app). Varsa çipe dokunulur: normal kayıt birkaç saniye / en geç 1 dk içinde kendiliğinden gönderilir;
   "inceleme gerekiyor (kendiliğinden denenmez)" yazan çip **insan incelemesi** ister — geçiş yapılmaz, kayıt kullanıcıyla incelenir.
3. Çevrimdışı kilit ekranında bekleyen sayısı görünüyorsa (350 `CevrimdisiKilit`) cihaz önce internete bağlanır.
4. Cihaza ulaşılamıyorsa (açılmıyor, kayıp): kullanıcı "bu cihaz devre dışı" kararını yazılı verir; kayıt "devre dışı, bekleyen kayıt
   durumu bilinmiyor" olarak tutulur (kullanıcının açıkça vermediği bir veri kaybı kabulü yazılmaz). Karar vermeden geçilmez.
5. Kontrol sırasında ve geçiş bitene kadar: Tedarik Planlama, "Üretime gönder", üretim silme ve barkod okutma YAPILMAZ (mesai dışı).
   Ayrıca adım 1'den paketler kurulup doğrulanana kadar gerçek işlerde planlama, üretim teslimi, sevk ve tahsilat **sıfır** (kullanıcı,
   7 Aralık: "az değil, sıfır"; `188` Ö8). F'de yalnız test siparişi işlenir.

## 4. Tek sıra

Her satırda **ONAY** sütunu: o adımı başlatmak için kullanıcının ayrı, açık onayı gerekir. Hazırlık (belge, derleme, yerel sınama,
salt okur SQL hazırlama) onay gerektirmez. SQL'i canlıda **kullanıcı** çalıştırır; bu oturumun canlıya erişimi yoktur.

| Adım | İş | Önkoşul | Doğrulama (geçmeden önce hepsi) | Geri dönüş | ONAY |
|---|---|---|---|---|---|
| **A** | **Salt okur durum** (163 sonrası): `184`, `175`, `164`, `171`, `180-…-siniflama`, `181` (eşik 1.744.186) | adres `/project/mqdgucoomgqcvhvgixbl` | 184: satır 1–4, 6–11 **TAMAM** (R 18, md5 `03c1278f…` iki biçimde, kapı 186, 174 / 178 / 180 YOK, 38 kapılı tablo). 175: P1–P7, S1–S3, C1–C5 = 0, `fis_gece_denetimi` temiz. 164: "1 ÖZET" farkları **listelenir** (onarım yok — §5). 181: EŞİK ALTI 0 | — (salt okur) | gerekmez |
| **1** | **İstemci 283 yayını**: PR zinciri main'e (§6) → `surum.json` = `{"surum": "1.744.283", "url": "atolye-erp-v1.744.283.html", …}` | A temiz; §3 bekleyen 0 (bütün cihazlar); mesai dışı; 174 aynı akşam kurulabilecek | Yayındaki dosyanın sha'sı = `@SHA256K@`; her cihaz açılışta 283'e geçer (10 dk'dan uzun arka plan da); **181 eşik `'1.744.283'`** → EŞİK ALTI 0; Tedarik Planlama "plan kaydı paketi (174) kurulu değil … hiçbir şey yazılmadı" iletisini verir (beklenen) | `surum.json` → **290** (186 kodu; 174'süz planlama çalışır). 284 bu adımda işe yaramaz (o da 174 ister). Kapı 186'da, dokunulmaz | **ONAY-1** (main birleştirme + surum.json) |
| **2** | **174 kurulumu** (`174-plan-kaydi-uygula.sql`, sha `de1c95…`) | 1 tamam; 181 eşik 283 → EŞİK ALTI 0 (186'da açık cihaz yok); §3 bekleyen 0 | 184 satır 6–7 işlev adı (artık "YOK" değil → FARKLI görünmesi BEKLENİR); 175 "1 PAKET" 174 işlevleri / tetikleyicileri var; 184 satır 11 **bağsız emir 0** (168 §6.5); bir cihazda test siparişinin bir kalemi planlanır → "Planlanmış"ta görünür → planlama geri alınır (iz F'de mutabakata girer) | Planlama durdurulur → `surum.json` → **290** → cihazlar 290'de (181 eşik 290) → **ancak sonra** `174-plan-kaydi-geri-al.sql` (sha `183b18…`). Yalnız istemci sorunuysa: `surum.json` → 284 (174 yerinde kalır) | **ONAY-2** (canlı kurulum) |
| **3** | **Kapı 283**: `update public.stk_ayar set min_istemci_surum = '1.744.283' where id = 'tekil';` | 2 tamam; 181 eşik 283 → EŞİK ALTI 0 ya da kalan cihaz için yazılı "devre dışı" kararı; §3 bekleyen 0 | 184 satır 4 = 1.744.283; 181 yeniden: eşik altı cihazlardan ve "3 BAŞLIKSIZ"dan YENİ kayıt yok | `'1.744.186'` (yalnız 178 KURULMADIYSA). 284 ve 290 ≥ 283 olduğundan istemci geri dönüşü kapıyı indirmeyi GEREKTİRMEZ | **ONAY-3** (etkinleştirme) |
| **4** | **178 kurulumu** (`178-…-uygula.sql`, sha `ff7f7c…`); mesai dışı | 3 tamam (dosya kapı en az 1.744.256 değilse hiçbir şey yapmadan durur; kapı 283 bunu sağlar); §3 bekleyen 0; kapıya takılmış eski cihaz kalmadı (182 K2 / K4) | 184 satır 8 damga dolu; `183` → İZSİZ TESLİM 0; cihazlarda inceleme şeridinde REZ178 satırı yok; açık oturum yeniden açılmadan doğru yolu kullanır (182 G1–G4) | `178-…-geri-al.sql` (sha `76e20c…`; 283 açık oturumda doğru yola döner — G3) → gerekirse `surum.json` → 284 (178 geri alındıktan SONRA). Kapı 283'te kalır | **ONAY-4** (canlı kurulum) |
| **5** | **180 kurulumu** (`180-…-uygula.sql`, sha `230765…`); 7 Aralık kararıyla 174 / 178 ve F ile AYNI bakım penceresinde (`191`) | `180-…-siniflama-salt-okur` yeniden: uyumsuz satırlar listelendi, kullanıcı gördü (180 geçmişi denetlemez, yeni fişleri denetler) | 184 satır 9 damga dolu; bir test tahsilatı / fişi kabul edilir (F içinde) | `180-…-geri-al.sql` (sha `59e942…`), her an; istemci etkisi yok | **ONAY-5** (canlı kurulum) |
| **F** | **Canlı mutabakat** (§7) | 1–5 tamam | §7'deki her ara ve son kontrol; 175, 171, 183, 180 sınıflama, 181 temiz | Bulguya göre ilgili adımın geri dönüşü; veri onarımı YOK (kullanıcı kararı) | test kaydı açmak için **ONAY-6** |

**Kapanış:** "canlı tamamlandı" ancak F'nin bütün kontrolleri canlı çıktılarla temiz olunca yazılır. Ondan önce durum "yerelde sınandı,
canlıda adım X'e kadar uygulandı" diye raporlanır. Ambalaj (#93) ve diğer yeni işler F bitene kadar başlamaz.

## 5. Geçmiş tutarsızlık taraması (salt okur; onarım YOK)

A adımında çalıştırılır, sonuçlar 185'e eklenir. 163 öncesi sonuçlar (182 §7): 175 bütün kontroller 0; 171 yedi sınıf 0 (kapsam: tek
üretim); 180 sınıflama 11 fiş, uyumsuz 0; 181 başlıksız 0; SAT-1013 / 10033 bu projede yok (o olayın geçmişi buradan taranamaz — açık).

| Sorgu | 163 sonrası bakılacak | Bulgu olursa |
|---|---|---|
| `164` | "0 PARMAK İZİ" R18 gövdesi; "1 ÖZET" — R17 döneminde yazılmış teslimlerde tüketim yuvarlama farkı (hammadde × renk × ölçü) | listelenir; geçmiş fiş DÜZELTİLMEZ (163 yalnız yeni teslimi etkiler) |
| → **164 SONUCU (6 Aralık)** | 0 PARMAK İZİ: "Paket R 18 · md5 03c1278f… — 163 R18 gövdesi (kurulu)". **1 ÖZET, 3 YAZILMAMIŞ, 4 FARKLI SATIR, 5 UZUN KATSAYI: satır YOK.** 2 HARİÇ: 6 satır (Aksesuar, Astar Dana, Deri ×2, Koli, Kutu), hepsi "elle verilen", hepsi 2026-12-06 | Bulgu yok. SINIR: reçeteden hesaplanan tüketim satırı canlıda hiç yok (tek teslimin bütün hammaddesi elle verilmiş); bu yüzden tarama "yuvarlama farkı yok" der ama ortak kuralı canlı veride SINAMIŞ olmaz. İlk reçeteden hesaplanan teslim F adımında olur |
| `175` | P / S / C kontrolleri; `fis_gece_denetimi` | listelenir; nedeni salt okur incelenir |
| → **175 SONUCU (6 Aralık)** | Sayımlar: sipariş 5 · kalem 160 · üretim 1 · rezervasyon 6 · stok fişi 57 · stok hareketi 212 · cari hareketi 50 · cari 23 · ürün 63 (sipariş 5 / üretim 1 = 163 öncesiyle aynı proje). Paket R 18, md5 `03c1278f` (satırdaki "beklenen 17" metni 163 öncesinden kalma). hy 2. 174 işlevleri / tetikleyicileri YOK (beklenen). Onaylı reçeteli 4 ürün damgasız (174 sonrası varlığıyla kabul). Bulut `surum` kaydı 1.443.0 (283 / 284 / 290'den küçük → geri dönüşü etkilemez). **P1–P7, S1–S3, C1–C5: kesin 0 · karar 0. `fis_gece_denetimi` temiz** (fişsiz cari / kasa 0, iptal tutarsız yok, karşılanan fark / hayalet / düzeltme 0, satırsız fiş yok, tutar farkı yok; kuralAcik false) | Bulgu yok |
| `171` | hareketsiz teslim sınıfları | listelenir |
| → **171 SONUCU (6 Aralık)** | Fiş defteri KURULU (fis_aktif=false — istemci sütunun varlığına bakar). SAT-1013 / 10033 bu projede YOK. Taranan üretim 1 (10002, Tamamlandı, 3 atama). Üretim fişi 37, bunlardan iptal edilmemiş 3 — hepsi fiş defteri yolundan (fis_kes), 2026-12-06 06:06; eski yol (istek boş) iptalsiz fiş YOK. İşlevler beklenen yetkide (fis_tek_kes authenticated'a kapalı). **Yedi sınıfın hepsi kesin 0 · karar 0** ("fiş defteri kaydı 0" eski `lst_kayit` sayımıdır, ilgisiz) | Bulgu yok. GÖZLEM (bulgu değil): 34 üretim fişi iptal edilmiş; iptallerin tutarlılığı 175 S2 / gece denetimi `iptalTutarsiz` ile 0 |
| `180-…-siniflama` | yeni fişlerle sınıf × kural sayımı | listelenir; 180 geçmişi engellemez |
| → **180 SINIFLAMA SONUCU (6 Aralık)** | P 8 · S 1 · U 2 fiş (iptalsiz, cari hareketli); karışık birim 0, Resmi başlık 0, **uyumsuz 0**; sınıf dışı satır yok — 163 öncesiyle AYNI sayım (cari hareketli yeni fiş yok; 171'deki 3 iptalsiz üretim fişinden 2'si cari hareketli) | Bulgu yok |
| `181` | cihaz / kapı / başlıksız |
| → **181 SONUCU (6 Aralık, eşik 1.744.186)** | 5 cihaz: **EŞİK ALTI 4 — 163 öncesiyle AYNI 4 cihaz**, hiçbiri kapı yükseltildikten sonra görülmedi (son sürümler 1.744.110 / 114 / 118 / 122; son görülme 2–4 Aralık; tarifleri: Safari telefon, Chrome bilgisayar ×2, Edge bilgisayar); uygun 1 (1.744.186, Chrome telefon, son 6 Aralık). Kimliksiz 419 (hepsi 11 Kasım ve öncesi). Kapı 1.744.186, 178 / 180 yok, 38 kapılı tablo, kapısız yalnız `site_talepleri`. Başlıksız yazma 0 | **AÇIK (A'yı kapatmaz):** 4 eşik altı cihazın yerel deposunda gönderilmemiş kayıt olup olmadığı sunucudan BİLİNEMEZ (kapı 186 yazmalarını reddeder; kayıt cihazda bekler). §3'e göre her biri Adım 1'den ÖNCE açılır (186'ya kendiliğinden geçer, bekleyen kaydı 186 ile gönderilir, turuncu şerit boşalır) ya da kullanıcı yazılı "devre dışı" kararı verir. Sonra 181 yeniden: EŞİK ALTI 0. **KARAR (6 Aralık, kullanıcı): "Dört cihaz devre dışı, kullanılmıyorlar."** → durum: **devre dışı, bekleyen kayıt durumu bilinmiyor** (sunucudan ölçülemez; kullanıcı veri kaybı kabulü VERMEDİ). A bu kararla kapandı. Cihazlardan biri ileride açılırsa uygulama yayındaki sürüme geçer ve bekleyen eski kaydı göndermeye çalışır; başka cihazda değişmiş kayıt inceleme şeridine düşer (186+). Açılırsa kullanılmadan önce bildirilir | EŞİK ALTI cihaz → §3 |

## 6. Adım 1'in kapsamı (main'e ne girer)

PR'ler yığın hâlinde: #401 (main ← `claude/planlama-butunluk`), #403 (← `claude/proses-planlama`), #404 (← `claude/plan-kaydi-tek-islem`),
#405 (← `claude/dort-bolum-kapanis`). `claude/dort-bolum-kapanis` diğer üç dalın bütün commit'lerini içerir (bu turda birleştirildi; ağaç
değişmedi). Önerilen yol: #405'in tabanı `main` yapılır, taslaktan çıkarılır ve **tek birleştirme** yapılır; #401 / #403 / #404 "#405 ile
birleşti" notuyla kapatılır. Main'e girenler: `src/` (217→283 kodu), `stok-v2/guvenlik/` paketleri ve salt okur sorgular (canlıda
kendiliğinden çalışmaz), `test/`, belgeler ve **yalnız üç yayın HTML'i** (ÜRETİLEN):

| HTML | Rol | Cihaz kendiliğinden geçer mi |
|---|---|---|
| `atolye-erp-v1.744.283.html` | aday | evet — `surum.json` bunu gösterdiğinde (ONAY-1, ayrı commit) |
| `atolye-erp-v1.744.284.html` | geri dönüş (221 kodu; 174 ister) | yalnız `surum.json` elle bunu gösterirse |
| `atolye-erp-v1.744.290.html` | derin geri dönüş (186 kodu; 174'süz) | yalnız `surum.json` elle bunu gösterirse |

**Terk edilen ara adaylar Pages'e ÇIKMAZ:** 217, 218, 219, 220, 221, 222, 229, 230, 238, 239, 247, 248, 254, 256, 257, 263, 265, 266, 272 dalda `git rm` ile silindi.
Bunların hiçbiri main'de hiç olmadı (main'deki en yeni HTML 1.744.187), dolayısıyla birleştirme farkında görünmezler; geçmişte (dal
commit'lerinde) dururlar. Main'de zaten bulunan eski HTML'lere (≤ 187) dokunulmaz. `surum.json` AYRI commit'tir (birleştirmeden sonra,
ONAY-1 kapsamında); bu turda main ve `surum.json` DEĞİŞMEDİ.

## 7. Canlı mutabakat (adım F)

Amaç: sipariş → planlama → üretim → stok → sevk → cari → tahsilat ve **iptal** zincirinin canlıda tutarlı yazdığını, uygulamanın ekranı
yerine **veritabanı satırlarıyla** göstermek. Bir test siparişi (kullanıcının seçeceği ad, ör. açıkça "TEST" içeren müşteri / ürün)
üzerinden:

1. Sipariş (1 kalem, 2 beden) → **planlama** (Tedarik Planlama) → üretim emri → iş verme → **kısmi teslim** (stok + rezervasyon tüketimi,
   178 yolu) → kalan teslim → **sevk** (SF, kısmi) → kalan sevk → **cari** borç → **tahsilat** (TH, ayrı para birimiyse kur).
2. İptal zinciri: tahsilat iptal → sevk iptal → teslim geri al → plan geri al → sipariş iptal. (Yerel bulgu, 7 Aralık: geçerli fişi
   kalmayan siparişte uygulama "İptal" yerine "Sil — Çöp Kutusu" sunar; sipariş satırı tablodan çıkar — `188` §6.)
3. Her adımdan sonra salt okur mutabakat sorgusu (`189-canli-mutabakat-salt-okur.sql` — HAZIR, 7 Aralık; yerel zincirin 11 aşamasında
   0 FARK, bilerek bozulmuş 16 kopyanın her birinde FARK; `188` §6. Önceki taslak adı 186 idi, B2 paketiyle çakıştığı için 189): sipariş kalemi ↔ üretim emri bağı, rezervasyon ↔ tüketim, stok hareketi ↔ fiş, sevk miktarı ↔ sipariş kalemi,
   cari hareket ↔ fiş başlığı (180 kuralı), tahsilat ↔ kasa; iptalden sonra her toplam başlangıç değerine döner, iptal edilen satırlar
   `iptal` işaretli kalır (silinmez).
4. Son: `175`, `171`, `183`, `180-…-siniflama`, `181` yeniden — hepsi temiz.

Test kayıtları geçmişte (iptal işaretli) kalır; bu kullanıcı kararıdır (ONAY-6).

## 8. Açık maddeler

- `186` mutabakat sorgusu henüz yazılmadı (F'den önce; hazırlık işi, onay gerekmez).
- SAT-1013 / 10033 olayı bu projede taranamaz (182 §7).
- 180'in uygulamadığı denetimler (182 §4) — kapsam bilgisi, bu planı engellemez.
- Terk edilmiş aday HTML'leri (217–222, 229, 230, 238, 239, 247, 248, 254, 256, 257, 263, 265, 266, 272) dalda silindi (§6); main'e girmez.

## 9. Yayın öncesi üç madde (6 Aralık) — kanıt dosyalarıyla

Kullanıcı: "178 kurulurken/geri alınırken iptal + yanıt kaybı; iç yardımcı işlevden gelen 42883'ün 'paket yok' sayılıp eski yola düşmesi;
çok fişli geç tamamlamada tek tüketim izinin kalan rezervasyonları uygulanmış saydırması. Mevcut test kapsıyorsa denetimi göster;
kapsamıyorsa hedefli testi çalıştır. Doğrulanmış hata varsa düzelt." Üçü de mevcut testlerde YOKTU (G1–G4 yalnız teslimi sınıyordu);
hedefli testler yazıldı, üçü de **doğrulanmış hata** çıktı ve düzeltildi (aday 247 → 256; 178 dosyası yeni sha, §2).

| Madde | Önce (düzeltmesiz 247 + 247'nin 178'i) | Düzeltme | Sonra (256 + yeni 178) |
|---|---|---|---|
| **1** 178 kurulurken Geri Al (API şeması bayat) | ✗ `fis_iptal_rez` 404 → eski yol: fiş iptal, rezervasyon iadesi REST'le gider, koruma yok sayar → **iade sessizce kaybolur** (tüketilen kalır, ileti yok) — `uc-madde-tarayici-once.txt` G5 | istemci (078): "işlev yok" yanıtında iade varsa `stk_ayar.rez_tuketim_kurulum` okunur; 178 kuruluysa geri alma HİÇ yapılmaz ("birkaç saniye sonra yeniden deneyin"); okunamazsa da durulur. İkinci kat: eski yoldan sonra iade sunucudan doğrulanır, işlenmediyse inceleme şeridi (REZ178) | ✓ Geri Al yapılmadı + açık ret; şema yenilenince Geri Al doğru — `uc-madde-tarayici-sonra.txt` G5 |
| **1** 178 kurulurken Geri Al + yanıt kaybı | ✓ (G6) | — | ✓ G6 |
| **1** 178 geri alınırken Geri Al (± yanıt kaybı) | ✓ (G7, G7b) | geri alma `rez_tuketim_kurulum`u boşaltır → eski yol güvenli | ✓ G7, G7b |
| **2** İç yardımcıdan 42883 | ✗ sunucu: ileti iç işlevi adlandırır, istemci "paket yok" sayar → eski yol, iade kaybı (`uc-madde-sunucu-once.txt` M2 ölçümü); tarayıcı G8 ✗ sessiz | istemci (078 `sunucuIslevYokMu(e, ad)`): yalnız ÇAĞRILAN işlevin adı geçen 42883 / PGRST202 "paket yok"; başkası hata olarak gösterilir | ✓ Geri Al yapılmadı + açık ret, fiş geçerli — G8; birim `birim-rez-sunucu.js` |
| **3** Çok fişli geç tamamlama | ✗ 6 / 12 — önceki fişte BAŞKA rezervasyonun izi kalan rezervasyonu "uygulanmış" saydırıyor (REZ2 0 kalır) — `uc-madde-sunucu-once.txt` M3 | 178: iz fiş başına değil **satır başına**; geç tamamlama yalnız izi olmayan satırı, kapasiteye göre uygular; kapasite yoksa KR148 (sessiz atlama yok) | ✓ 12 / 12 `uc-madde-sunucu-sonra.txt`; 178 tam takım 56 / 56 `rez-tuketim-sina-256.txt` |

Madde 3 için güncel istemcide kısmi kapsam üreten bir yol BULUNMADI (istemci tek fişte bütün farkı gönderir); hata sunucu düzeyinde
doğrulandı ve orada kapatıldı. Tarayıcı regresyonu: 256, ANA + G1–G8 **1163 / 0**; 178'siz şablonda A–Z 733 / 5 — özet 247'ninkiyle
(`sonuc-zincir-247-178siz.txt`) birebir aynı (5 ✗ E1 ara anı, 178'siz tasarım gereği) — `sonuc-zincir-256-178siz.txt`.

**Test düzeneği düzeltmesi (bilinmeli):** `test/ortak.js` `stk_ayar`'ı açılıştaki anlık görüntüden veriyordu; ilk "sonra" koşusunda G5 ✗ /
G7 ✗ göründü — gerçek sunucuda bu okuma canlıdır. Artık her istekte veritabanından okunur; önce ve sonra kanıtı bu düzenekle yeniden alındı.

**Sınır:** taşıyıcı deponun köprüsü (gerçek PostgREST / GoTrue DEĞİL); "şema bayat" köprünün benzetimidir (KOPRU_SEMA_BAYAT). Gerçek
PostgREST ikilisini indirmek bu ortamda izin almadı (kullanıcı izni gerekir).

## 10. B1 — yanıt kaybında dürüst ileti (7 Aralık) — aday 256 → 265

Kullanıcı: "Yanıt kaybolduğunda 'hiçbir değişiklik yapılmadı' deme. 'Sonuç doğrulanamadı; yeniden kayıt girmeyin' uyarısı göster ve
mümkünse aynı işlem kimliğiyle sunucudan sonucu doğrula. … Sunucuya ulaşmayan istek ile işlenip yanıtı kaybolan isteği ayır. Son adayla
dört kullanıcı ve tam test koşusunu yeniden çalıştır." Ayrıntı: `test/inceleme/CLAUDE-DORT-KULLANICI-DOGRULAMA.md` §6.

| Durum | Önce (256) | Sonra (265) |
|---|---|---|
| İstek sunucuya ulaşmadı | "kaydedilemedi — hiçbir değişiklik yapılmadı" (doğrulanmadan) | işlem kimliğiyle sorulur, iki okumada yok → "istek sunucuya ulaşmadı (sunucuda doğrulandı) … yeniden girebilirsiniz" |
| İşlendi, yanıt kayboldu | ✗ "hiçbir değişiklik yapılmadı" — oysa kayıt sunucuda; yeniden giriş = yeni kimlik = ikinci kayıt | sorulur, fiş var → aynı kimlikle yeniden gönderim (`zatenVar`) → başarılı biter |
| İşlendi, doğrulama da düşüyor | ✗ aynı yanlış ileti | "Sonuç doğrulanamadı; yeniden kayıt girmeyin" + ertelenmiş doğrulama; bağlantı gelince "sunucuda KAYITLI → fiş <no>" |

Dosyalar: istemci `src/078` (+ 030 `agGecidi`, çağıranlar 079 / 080 / 081 / 089 / 100-app); sunucu değişikliği YOK (178 dosyası aynı).
Testler: `claude-yanit-kaybi-dort-yol.js` (4 yol × 3 kip) önce 256 **42 / 24 FAIL** (FAIL'ler yalnız ileti / doğrulama; veri denetimleri
PASS) → sonra 265 **91 / 0** (ulaşmadı 25, kayıp 29, belirsiz 37); `claude-dort-tahsilat-kesinti.js` **10 / 0** (6 Aralık 8 / 1); birim `birim-fis-dogrulama.js` 19 / 19.
081 `siparisGerceklestir` ekrandan erişilemiyor; ortak ileti işlevi ve birimle kapsanıyor.

Son adayla koşular (7 Aralık): Codex dört kullanıcı **44 / 0** (kapı 1.744.265; FINAL tarih dışında 256 ile aynı) · şerit 10 / 0 · ek 35 / 0 · kesinti 10 / 0 · `./test/kosu.sh` **280 / 280 AYNI**, birimler tamam · zincir ANA + G1–G8 **1163 / 0** (256 ile bölüm bölüm aynı) · A–Z 178'siz 733 / 5 (E1 ara anı, beklenen; 256 ile aynı) · A–Z 178 + 180 **738 / 0** (`sonuc-zincir-265-G.txt`, `-178siz`, `-c180`).

B2 (yetki) bu adaya girmedi: sunucu önerisi 186 ayrı dalda (`claude/b2-fis-tur-yetkisi`), bu sıradan bağımsız, ayrı onay ister.
G1 (açık tamir varken "Tamamlandı") ayrı bulgu; düzeltilmedi.

## 11. İkinci tur — B1-2 ve G1 (7 Aralık) — aday 265 → 274

Kullanıcı: "'Bulunamadı' sonucunu 'hiç ulaşmadı' diye yorumlamayın. Belirsiz işlemin yeniden denemesinde aynı işlem kimliğini koruyun …
Açık tamir varken durum 'Tamamlandı' olmasın … stok ve işçilik değişmesin. Main, yayın ve canlı kurulum yapmayın." Ayrıntı:
`test/inceleme/CLAUDE-DORT-KULLANICI-DOGRULAMA.md` §9.

| Konu | 265 | 274 |
|---|---|---|
| İki okumada fiş yok | "istek sunucuya ulaşmadı (sunucuda doğrulandı) … yeniden girebilirsiniz" — ilk yazma hâlâ işleniyorsa YANLIŞ | hüküm yok: aynı kimlikle yeniden gönderim (sunucu kilitte bekler / `zatenVar`); yanıt yoksa "Sonuç doğrulanamadı"; ertelenmiş doğrulama "HENÜZ BULUNAMADI, izleniyor" |
| Yeniden deneme, arada başka cihaz güncellemesi | (sınamada bulundu, ara kodda) yeni kimlik → İKİNCİ Satış / Üretim fişi | aynı kimlik, TAM BİR fiş (parmak izi `alt` satırlarında yalnız `artis`) |
| Açık tamirle teslim | emir "Tamamlandı", üretim kapanmış | emir açık, ileti "1 çift tamirde — emir tamir teslim alınınca tamamlanır" |
| Tamir işi geri alınınca | adım açık, başlık bayat "Tamamlandı" | adım / emir yeniden hesaplanır |

Stok ve işçilik değerleri 265 ile 274 arasında üç tamir yolunda birebir aynı (`STOK-ISCILIK`). Sunucu değişikliği YOK; 178 / 180
dosyaları aynı. B2 (186) ayrı dalda, bu sıraya girmez.

Son adayla koşular (7 Aralık, 274):

| Koşu | Sonuç |
|---|---|
| `claude-yanit-kaybi-dort-yol.js` altı kip (ulaşmadı, ulaşmadı-sürer, kayıp, belirsiz, işleniyor, işleniyor-kayıp) × dört yol | **248 / 0** |
| `claude-g1-tamir.js` teslim / iptal / geri al | **20 / 0** (265: 5 FAIL, hepsi durum denetimi) |
| Codex dört kullanıcı (kapı 1.744.274) | **44 / 0**, FINAL kimlikler dışında 265 ile aynı |
| Şerit · ek · kesinti | 10 / 0 · 35 / 0 · 10 / 0 (ek: emir durumu açık tamirle artık "Üretim" — G1, bilerek) |
| `./test/kosu.sh` | 280 / 280 AYNI, birimler tamam (`birim-fis-dogrulama`, `birim-surum-sirasi` dahil) |
| Zincir ANA + G1–G8 + G7b · A–Z 178'siz · A–Z 178 + 180 | **1163 / 0** · 733 / 5 (E1 ara anı, beklenen; 265 ile aynı) · **737 / 0** |

A–Z 178 + 180'de 265'e göre bir denetim eksik (738 → 737): F (iki cihaz aynı anda teslim) yarışını bu koşuda B cihazı kazandı; onun
yerel stoğu okunamadığı için istemci stok karşılaştırması "karşılaştırılmadı" notuyla atlandı. Sunucu satırları (tek Üretim fişi, öteki
cihaz KR030) iki koşuda aynı.

**Sınır:** köprü gerçek PostgREST / GoTrue değil. Canlıda hiçbir şey çalıştırılmadı; main, `surum.json` ve kurulum yok.

## 12. Üçüncü tur — işlem tanıma kalıcı kimlikleri korur (7 Aralık) — aday 274 → 283

Kullanıcı (274 incelemesi): "İşlem tanımada kalıcı iş kimliklerini koru: cari, ürün, varyant, kasa/banka hesabı, sipariş, kalem ve
atama. Yalnız bu gönderimde üretilen geçici hareket kimliklerini dışarıda bırak. … Aynı işlemin gerçek yeniden denemesi yine tek kayıt
oluşturmalı." Ayrıntı: `test/inceleme/CLAUDE-DORT-KULLANICI-DOGRULAMA.md` §10; bütün sonuçlar tek raporda: **`187-ADAY-283-KAPANIS-RAPORU.md`**.

| Konu | 274 | 283 |
|---|---|---|
| Belirsiz A varken aynı tutarlı B (başka cari / hesap / ürün) | B, A'nın işlem kimliğini aldı; sunucu A'nın fişini döndürdü, **B yazılmadı** (gerçek PG + ekran, Alış) | B kendi kimliğiyle, ayrı fiş |
| A'nın gerçek yeniden denemesi (yukarıdan sonra) | yeni kimlik → **ikinci A fişi** | A'nın kimliği, `zatenVar`, tek fiş |

Commit **`92c4ad683d7522d9c96c942db3c862d55fa714dc`**; aday `2f6017e59af6b2b277d38c9de67c84bd3ce462be105fba62d61413de536f95f3`.

| Koşu (`92c4ad6`) | Geçen / kalan / ölçülemedi |
|---|---|
| `claude-parmak-farkli-islem.js` (274: 22 / 7) | **29 / 0 / 0** |
| Yanıt kaybı altı kip × dört yol | **248 / 0 / 0** |
| Codex dört kullanıcı · şerit · ek · kesinti | **44 / 0 · 10 / 0 · 35 / 0 · 10 / 0** |
| `./test/kosu.sh` | **280 / 280 AYNI**, birimler temiz |
| Zincir G · 178'siz · 178 + 180 | **1177 / 0 / 0 · 743 / 5 / 0 · 748 / 0 / 0** |

178'siz zincirin 5 kalanı E1 ara anı (178 yokken tüketim fişle aynı işlemde değil) — 274 ile birebir aynı, 178 + 180'de 0. İstemci
stoğu karşılaştırması artık ekran durumundan: 85'in 85'i ekrandan, yerel depodan 0, okunamayan 0; F'de A ve B ayrı ölçüldü (178'siz
koşuda A, 178 + 180 koşusunda B kazandı). Kesintide tahsilatın ilk denemesi konteyner yeniden başlatılınca kesildi, sonuç sayılmadı,
aynı commit'le baştan 10 / 0 (`187` §4).

Sunucu değişikliği YOK; 178 / 180 dosyaları aynı; 181 yalnız yorum (sha `a749e8a7…dc37`). Açık: sunucu `zatenVar` içerik
karşılaştırması (öneri), B2-a yetki muafiyeti (#406, kurulmadı) ve B2-b geçersiz bağlı kaydın bütünüyle reddi (karar bekliyor) — ayrı konular.

**Sınır:** köprü gerçek PostgREST / GoTrue değil. Canlıda hiçbir şey çalıştırılmadı; main, `surum.json` ve kurulum yok.
