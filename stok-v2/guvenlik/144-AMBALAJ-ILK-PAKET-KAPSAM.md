# 144 — Ambalaj ilk paketi (AP1): kapsam ve test planı (TASLAK — kod / kurulum yok)

> **Yön değişti (3 Aralık, kullanıcı):** AP1 yalnız ambalaj çözümü olarak **uygulanmayacak.** Yeni yön: standart reçete + siparişe özel değişiklik + sabit üretim reçetesi — `145-SIPARIS-RECETESI-TASARIM.md`. Bu belgedeki kurallar (kart işaretleri, izinli renkler, çelişkide mevcut davranış, yazma koruması, kilit) orada genelleşmiş hâliyle korunur; ambalaj, 145 §4.4 örneğidir.

Tarih: 3 Aralık 2026. Durum: **taslak, uygulanmadı.** Kod, SQL paketi, kurulum, reçete, canlı veri, `main` ve yayın değişmedi.

Dayanak:

- tasarım 142 (4. sürüm);
- canlı tarama 143 (sürüm 1, 3 Aralık 13:49 UTC; 142 §11.1);
- kullanıcı kararları (3 Aralık, bu belge §0).

## 0. Bu turdaki kararlar

| # | Karar |
|---|---|
| P1 | İlk paket daraltılır. Hammadde başına ayrı tercih, reçetenin izinli renkleri ve sunucudaki yazma koruması **birlikte** gelir. |
| P2 (A5) | Verilmiş / tüketilmiş atamanın ve ondan doğan kalan işlerin tercihi **kilitli**. L2 ve tüketim sonrası renk değiştirme bu pakete **girmez**. İşi geri alma otomatik çözüm **değildir**. |
| P3 (A8) | Yazma koruması kapsamda. Yeni tercihli kayıtta ürün, renk, beden, reçete ya da sipariş bağı değişince uyumluluk **yeniden doğrulanır**. Tercihle ilgisiz düzenlemeler geçer. |
| P4 (D8) | Kart "değişken", satır açıkça "sabit" çelişkisinde mevcut tüketim davranışı korunur. Otomatik veri dönüşümü yok. |
| P5 | Paket R18'den bağımsız uygulanabilir olmalı. |
| P6 | "Siparişin kendi reçetesi" fikri tartışılacak (§6). AP1'in kapsamına alınmadı. |

## 1. AP1 kapsamı

### 1.1 İçeride

| # | Parça | Ne | Yer |
|---|---|---|---|
| 1 | Kart işaretleri | `urunler.ek.siparisteDegisen`, `urunler.ek.sipariseCikarilabilir`; ürün kartında iki onay kutusu. Yeni sütun yok. | `160` (+ kart ekranı) |
| 2 | Değişkenlik kuralı | İşaretli kart → satır değişken. **Satırda açıkça `ambalajDegisken: false` → sabit kalır** (P4, uyarıyla). İşaretsiz kart → bugünkü kural. | `055`; sunucu S1 / S11 |
| 3 | Seçim verisi | `ek.ambalajSecim` (`surum 2`). Siparişte hammadde başına varsayılan + `cikarilanlar`, kalemde yalnız farklar, emirde planlamanın etkin sonucu. Bugünkü `ambalaj` sütunu yeni biçime **çevrilmez**. | §3 / 142 §3 |
| 4 | Geçerlilik | Kalem bazında: (K) kart etkin rengi, (R) satırların izinli listesi, (Ö) satır ölçüsünde etkin varyant. Üç ayrı ileti. | `055`; sunucu S3 |
| 5 | Sipariş ekranı | Hammadde başına seçici; başlıkta varsayılan; kalemde farklılaştırma ve "varsayılana dön"; ortak renkler için toplu seçim kısayolu; malzeme adıyla hata. | `325` |
| 6 | Çıkarma | Yalnız `sipariseCikarilabilir` kartlarda, sipariş başlığında. Bugünkü "Kutusuz"un karşılığı olduğu için ilk pakette gerekli; olmazsa yeni biçimde kutusuz yazılamaz, gerileme olur. | `325`; sunucu S5 / S6 |
| 7 | Planlama | Etkin seçim emre yazılır. Seçilmemiş ya da geçersiz H varsa emir açılmaz. Emir gruplama anahtarı etkin seçimi içerir. | `078`; sunucu S9 |
| 8 | İş verme / teslim / atölye / barkod | Tek renk uygulaması (`ambalajRengiUygula`) yerine hammadde başına etkin renk. Verilen anahtarı etkin renkle. Seçilmemiş → teslim durur, malzeme adıyla. | `080`, `079`, `280`, `285` |
| 9 | Kilit | H için verilen kaydı ya da geçerli tüketim fişi olan atama + `kismiKalanKaynak` zinciri. O emirde H seçimi değişmez. Sipariş ekranında "kilitli". Değişiklik denemesi açık iletiyle durur; geri alma **önerilmez**, kendiliğinden yapılmaz. | `325`, `078`; sunucu S8 |
| 10 | Eski kayıtlar | `ambalaj` sütunu biçimi = seçilmemiş. Panel eski değeri gösterir, kullanıcı malzeme başına yeniden seçer; kendiliğinden atama yok. Canlıda yalnız 10001 + SAT-1010. Kilitli H fişteki gerçek renkle gösterilir. | `325`, `310` (kart seçicisi panele dönüşür) |
| 11 | Okuyan ekranlar | MRP, rozet, reçete gruplama, hurda / telafi, teklif: hammadde başına etkin seçimi okur. Emir başına tek renk varsayımı kalkar (L2 olmadığı için emirde H başına tek renk sürer). | `230`, `330`, `340`, `145`, `084`, `326` |
| 12 | Sunucu Paket A1 | S1, S3–S9, S10 (yazma koruması), S11 (çelişki). S2 okuyucusu yalnız emir düzeyi: atama kopyası **yok** (L2 dışı). Geçiş anahtarı `ambalaj_v2`. | `78-r-*` (üretici + uygulama SQL'i), yeni `rct_ambalaj_secim_yaz` |

### 1.2 Dışarıda

- **L2:** atama düzeyi seçim, kalan miktarın yeni renkle verilmesi.
- **Tüketim sonrası renk değiştirme** (hiçbir yolla).
- **Otomatik iş geri alma.** Elle geri alma bugünkü işlem olarak durur; AP1 onu öneri ya da çözüm olarak sunmaz.
- **R18** (bedenlere dağıtım), numune (AÇIK-9).
- **Siparişin kendi reçetesi** (§6).
- **Toplu kart işaretleme SQL'i** (canlıda gerekirse ayrı onay).
- **Çelişkili satırların dönüştürülmesi** (P4).

### 1.3 R18'den bağımsızlık

AP1, R18'in değiştireceği iki şeye dokunmaz:

- "verilen toplamı ilk teslimde tek satırda" kuralı;
- `verilenHammaddeler` / `dusulenHammaddeler` biçimi.

AP1 yalnız iki şey yapar:

- (i) Verilen anahtarının **renk bölümünü** etkin seçimle karşılaştırır (KR102 / KR104). Değer biçimine bakmaz.
- (ii) `etkin` rengin **kaynağını** değiştirir (`78-r-uret.py` 702–706).

Kilit atama zincirine bağlıdır; dağıtım kuralına bağlı değildir.

Ortak olan yalnız **kod yeri:** aynı teslim fonksiyonu (`rct_teslim_fis_denetle`). Sonuç:

- AP1 R18'siz kurulabilir.
- R18 sonra gelirse AP1'in üzerine kurulur; T-R18 sınaması o pakette koşulur.
- Hangisi önce kurulursa `rct_surum` sıradaki numarayı alır.

## 2. Yazma koruması (S10) — yeniden doğrulama kuralları

**Yeni tercihli kayıt:** kendisinde ya da bağlı siparişinde `ek.ambalajSecim.surum = 2`.

**Seçimin tek yazma yolu:** `rct_ambalaj_secim_yaz` (doğrulama + kilit + `ambalaj` sütununu boşaltıp eskisini `eski`'ye kopyalama).

Bayraksız yazmada tetikleyiciler şöyle davranır (ret kodu KR104; ileti malzeme ve kayıt adıyla):

| Tablo | Olay | Davranış |
|---|---|---|
| `siparisler` / `siparis_kalemleri` / `uretim` | `ek.ambalajSecim` değişiyor ya da siliniyor | Ret. Aynı değerle geri yazılırsa geçer. |
| aynı | Yeni tercihli kayıtta `ambalaj` sütunu dolduruluyor | Ret |
| `siparis_kalemleri` | **Ekleme**, **ürün**, **renk**, **beden** ya da **sipariş bağı** (`siparis_id`) değişikliği | Etkin seçim o kalemin reçetesine göre yeniden doğrulanır. Geçersiz ya da seçilmemiş H → ret. Geçerli → geçer. |
| `uretim` | **Ekleme**, **ürün**, **renk**, **beden miktarları** ya da **sipariş bağı** (`rezervasyon_siparis_id`) değişikliği | Emrin seçimi siparişin etkin seçimiyle aynı olmalı ve emrin reçetesinde geçerli olmalı. Kilitli H'nin seçimi değişemez. Değilse ret. |
| `uretim_atamalari` | `ek.verilenHammaddeler` yazımı | Değişken H anahtarının rengi emrin etkin seçimine eşit olmalı; çıkarılmış H verilemez. Değilse ret. |
| `urunler` | **Reçete** ya da **kart işareti** değişikliği | §2.1 |
| — | Tercihle ilgisiz alanlar (not, termin, miktar dışı alanlar, durum, fiyat …) | Geçer, doğrulama yapılmaz |

**Neden bu alanlar:** etkin seçimin geçerliliği kalemin ürününe (reçete), rengine (`mamulRenk` satır seçimi), bedenine (`mamulBeden` satırları ve ölçü) ve bağlı olduğu siparişe (varsayılanlar) bağlı. Bunlardan biri değişirse aynı seçim başka satırlara uygulanır; doğrulanmadan geçirilmez.

### 2.1 Reçete ya da kart değişince (açık karar R1)

Reçete ürüne aittir; sipariş yazmalarıyla aynı yoldan gelmez. İki seçenek var:

| | Seçenek | Artı | Eksi |
|---|---|---|---|
| R1-a | **Reddet:** açık yeni tercihli kayıtları geçersiz kılan reçete / kart değişikliği KR104 ile durur, etkilenen sipariş ve kalemler listelenir. | Çelişki hiç oluşmaz. | Üretim sırasında reçete düzeltmesini (KR094 / KR098 düzeltmeleri gibi) engelleyebilir. Kullanıcı önce siparişte seçimi değiştirmek zorunda; kilitliyse hiç yapamaz. |
| R1-b | **Geçir, işaretle:** değişiklik yazılır. Etkilenen açık kayıtlar sipariş ve emir ekranında "reçete değişti — ambalaj seçimi geçersiz: …" diye görünür. Teslim zaten S3 / S4 ile durur; tahminle tüketim yok. Ürün kartında kaydetmeden önce uyarı ve liste. | Reçete düzeltmesi engellenmez. Çelişki görünür kalır, tüketime dönüşmez. | Geçici olarak geçersiz kayıt var (yazılmış ama tüketilemez). |

**Öneri: R1-b.**

- Gerekçe: koruma, eski istemcinin **sipariş tarafında** çelişki yaratmasını engellemek içindir. Reçete değişikliği bilinçli bir ürün kartı işlemidir ve sonucu teslimde zaten reddedilir.
- **Kilitli** H'yi geçersiz kılan değişiklik (verilmiş rengi izinliden çıkarmak) için uyarı ayrıca "bu emirde Tanca verilmiş" der.
- §6'daki "sipariş reçetesi" tartışması bu soruyu kökten etkiler.

## 3. Veri, sürüm ve kurulum sırası

1. **Tarama:** 143 sürüm 2 canlıda, kurulumdan hemen önce yeniden.
2. **Kart işaretleri:** Kutu, Koli, Pelur Kağıdı; kullanıcı. Eski istemci okumaz, zararsız.
3. **Sunucu Paket A1, anahtar kapalı.**
   - Eski biçimli kayıtlarda R17 davranışı sürer: 10001 / 10002 bugünkü gibi.
   - Yazma korumaları kurulu ama yalnız yeni tercihli kayıtlarda devrede; o an hiç yok, eski istemci etkilenmez.
4. **İstemci 1.744.116+ yayını; anahtar açılır.** İki adım ayrı onaylarla (main / surum.json / sunucu kuralı).
5. **10001 + SAT-1010** seçimleri panelden kullanıcı tarafından girilir. 10002 de seçim ister.

**Geri dönüş:**

- Anahtar kapatılır, istemci geri dönüş sürümü (adaydan büyük numara) yayına alınır.
- Yazma korumaları kurulu kalır.
- Hiçbir veri silinmez.
- Ayrıntı: 142 §10, §9.1.

## 4. Test planı

**Ortam:** yerel Postgres (b12 tabanı + Paket R 17 + AP1), Chromium senaryoları (`test/inceleme/`), birim testleri (`test/erp.cjs`).

**Önce / sonra:**

- "Önce": bugünkü 1.744.114 + R17.
- "Sonra": AP1 istemci + AP1 sunucu.

**Her ret testinde** şunların önce / sonra aynı olduğu kayıtlarla gösterilir: fiş, `stk_hareket` özeti, atama, `car_hareket`, `bolumTahakkuklari`, `ek.ambalajSecim`.

### 4.1 Birim (istemci, `055`)

| Kod | Konu | Beklenen |
|---|---|---|
| U1 | Değişkenlik | İşaretli kart + satır yok / true → değişken. İşaretli + açık false → sabit (P4). İşaretsiz → bugünkü kural. |
| U2 | Etkin seçim | Çıkarılan > kalem farkı > varsayılan > seçilmemiş |
| U3 | Geçerlilik | Kart etkin rengi, izinli liste, ölçü: her ihlal kendi iletisi |
| U4 | Toplu seçici gruplaması | Kullanıcı örneği (Kutu + Pelur ortak, Koli ayrı); zincirleme kesişim deterministik |
| U5 | Eski biçimler | `{renk}`, `{renk, urunId}`, `{kutusuz}` → seçilmemiş; eski değer okunur |
| U6 | Kilit hesabı | Verilen / fiş / kalan iş zinciri → kilitli H kümesi |

### 4.2 Sunucu (SQL, yerel Postgres)

| Kod | Konu | Beklenen |
|---|---|---|
| S-1 | Anahtar kapalı | 141 testleri (P1–P4, CANLI kurgusu) R17 ile **aynı** sonuç |
| S-2 | 10001 kurgusu, anahtar açık, yeni seçim (Kutu ND, Pelur ND, Koli Tanca) | Tek fiş, satır başına doğru renk |
| S-3 | KR083 ayrışması | Kart değişken değil / renk etkin değil / izinli listede değil / seçilen renk değil: dört ayrı ileti |
| S-4 | Seçilmemiş H | KR099 (malzeme adıyla) |
| S-5 | Çıkarma | İşaretli kartta tüketim beklenmez; gelirse KR093. İşaretsiz kartta çıkarma yazımı → KR100. Kutu çıkarılınca Pelur / Koli tüketilir. |
| S-6 | KR098 muafiyeti | Hammadde başına çıkarılmış |
| S-7 | Kilit | Verilen ya da fiş sonrası seçim değişikliği → KR101; kalan işte de |
| S-8 | Verilen ↔ seçim | Farklı renk → KR102 (teslim), KR104 (yazma anı) |
| S-9 | Emir açma | Seçimsiz ya da geçersiz → KR103 |
| S-10 | Çelişki satırı (P4) | Kart işaretli + satır açık sabit → reçete rengiyle tüketim kabul; seçim aranmaz; önce / sonra aynı fiş |
| S-11 | Biçim denetimi | Bozuk `ambalajSecim` (tip, sürüm, bilinmeyen hammadde) → ret |

### 4.3 Yazma koruması (S10)

**Eski istemci:** 1.744.114 HTML'i, AP1 sunucusuna karşı.

| Kod | Senaryo | Beklenen |
|---|---|---|
| YK-1 | Sipariş notu / termin / fiyat düzenleme | Geçer; `ek.ambalajSecim` aynı |
| YK-2 | Eski seçiciyle tek renk | KR104; kayıt aynı |
| YK-3 | Kalem ekleme: geçerli / geçersiz | Geçer / KR104 |
| YK-4 | Kalem ürün / renk / beden değişikliği, seçimi geçersiz kılan | KR104. Geçerli kalanlar geçer. |
| YK-5 | Kalemin başka siparişe taşınması (sipariş bağı) | Yeni siparişin varsayılanlarıyla doğrulanır |
| YK-6 | Eski planlamayla emir açma | KR104 / KR103; emir yok |
| YK-7 | Emir ürün / renk / beden / sipariş bağı değişikliği | Yeniden doğrulama; kilitli H değişmez |
| YK-8 | Eski "İşi Ver", değişken H farklı renkle | KR104; atama yazılmadı |
| YK-9 | Bekleyen kayıt defterinden geç gelen eski yazma | KR104; defterde açık ileti; fark belleği geri alınır (v1.556 korunur) |
| YK-10 | Doğrudan REST (yayımlanabilir anahtar + oturum) | YK-2…8 aynı |
| YK-11 | Anahtar kapalıyken | YK-2…8 yine reddedilir |
| YK-12 | Reçete / kart değişikliği (R1 kararına göre) | R1-b: yazılır, kayıtlar "geçersiz" görünür, teslim durur, tahmin yok |
| YK-13 | Eşzamanlılık | İki sekme aynı siparişte seçim yazarken: biri sürüm çakışmasıyla açık iletiyle düşer, kayıp yazma yok |
| YK-14 | Performans | 155 kalemli sipariş toplu kaydı: tetikleyici süresi ölçülür, kabul sınırı önceden yazılır |

### 4.4 Ekran (Chromium, yeni istemci)

| Kod | Senaryo | Beklenen |
|---|---|---|
| E-1 | Sipariş: başlık varsayılan, kalem farkı, varsayılana dön | Etkin seçim doğru |
| E-2 | Varsayılan bir kalemde geçersiz | Yalnız o kalem işaretli, ileti malzeme ve kalem adıyla |
| E-3 | Toplu seçim | Yalnız ortak renkler; sonradan malzeme bazında ayrı değişiklik |
| E-4 | Çıkarma | Yalnız işaretli kartta görünür |
| E-5 | Planlama | Eksik seçimle emir açılmaz; aynı ürün / renk, farklı seçim → ayrı emir |
| E-6 | İş verme + teslim | Tek beden, çok beden, kısmi teslim + kalan iş (çift tüketim yok), elle verilen |
| E-7 | Atölye ve barkod teslimi | Aynı kapı; ret iletisi doğru, yanlış "teslim edildi" yok |
| E-8 | Kilit | Verilmiş H'yi siparişte değiştirme → "kilitli", geri alma önerilmez |
| E-9 | Eski kayıt paneli (10001 / SAT-1010 kurgusu) | Eski değer görünür; seçince emre yazılır; hiçbir şey kendiliğinden değişmez |
| E-10 | Çelişki uyarısı | Reçete ve sipariş ekranında görünür; tüketim reçete rengiyle |
| E-11 | Rozet / MRP / gün sonu | Hammadde başına renk; seçilmemiş "renk belirsiz" |

### 4.5 Geri dönüş ve regresyon

| Kod | Senaryo | Beklenen |
|---|---|---|
| G-1 | Anahtar kapalı + geri dönüş istemcisi | Yeni tercihli kayıtlarda değişken adım durur (KR099), yanlış tüketim yok. `ek.ambalajSecim` korunur. Eski kayıtlar R17. |
| G-2 | Yeniden ileri geçiş | Dönemde değişen kayıt "yeniden onaylayın" der; birleştirme yok |
| R-1 | `./yap.sh` | Denetimler temiz |
| R-2 | `./test/kosu.sh` | Altınlar AYNI. Değişen her altın gerekçesiyle not edilir. |
| R-3 | Paket R güvenlik takımları | 135 (kutu), 137 (verilen satır 16/16), 141 (KR083) |
| R-4 | R18'siz kurulum | AP1 yalnız R17 üzerine; R18 dalına dokunulmadı |

**Kabul ölçütü:**

- bütün tablolar beklenen sonuçta;
- her ret önce / sonra kayıtlarla değişmezliği gösterir;
- çıktı dosyaları `test/inceleme/sonuc-ap1-*`.

## 5. Açık kararlar (AP1)

| # | Soru | Öneri |
|---|---|---|
| R1 | Reçete / kart değişikliği açık yeni tercihli kayıtları geçersiz kılarsa | R1-b (geçir, işaretle; teslim durur) |
| A2 | Eksik seçimle sipariş kaydı | Evet (taslak); emir açılmaz |
| A3 | Ölçü süzgeci | Evet (canlıda daraltma yok, risk düşük) |
| A6 | Eski `{kutusuz}` yeniden girilsin | Evet (canlıda yok) |
| A7 | Toplu seçicide gruplama | Öneri; kullanıcı malzeme çıkarabilir |
| K1 | Kart işaretlerinin canlıda konması | Yeni ürün kartı ekranından, kullanıcı; toplu SQL yalnız gerekirse ayrı onayla |

## 6. Tartışma: siparişin kendi reçetesi

**Öneri (kullanıcı):** siparişte yapılan değişiklikler için siparişin kendi reçetesi olsun; üretim o reçeteden çeksin.

### 6.1 Seçenekler

| | Model | Ne tutulur | Üretim neyden çeker |
|---|---|---|---|
| M1 | **Seçim katmanı** (AP1) | Siparişte yalnız farklar: hammadde başına renk, çıkarılanlar | Ürünün güncel reçetesi + farklar |
| M2 | **Genişletilebilir katman** | Farklar, reçete satırı kimliğiyle: renk; ileride hammadde değişimi, miktar | Güncel reçete + farklar; ekranda "bu siparişin reçetesi" olarak birleşik görünür |
| M3 | **Sipariş reçetesi (kopya)** | Sipariş girildiğinde (ya da emir açıldığında) ürün reçetesinin kopyası; değişiklikler kopyada | Kopya |

### 6.2 Karşılaştırma

| Ölçüt | M1 | M2 | M3 |
|---|---|---|---|
| Ürün reçetesi sonradan değişirse açık sipariş | Değişikliği alır (R1 sorusu doğar) | Alır; farklar satır kimliğine bağlı, satır silinirse fark "sahipsiz" görünür | **Etkilenmez** (kararlılık); ama düzeltme de gelmez |
| Üretim sırasında reçete düzeltmesi (KR094 / KR098 kalıbı; son haftalarda sık) | Kendiliğinden açık emre gelir | Gelir | **Gelmez:** her açık sipariş için "güncel reçeteyi al / farkları birleştir" işlemi gerekir |
| Sipariş özelinde başka değişiklikler (astar, etiket) | Yok | Kademeli eklenebilir | Serbest; ama matris, izinli renk, kimlik denetimleri kopyada da yeniden kurulmalı |
| Denetlenebilirlik ("bu sipariş neyle üretildi") | Farklar + fişler | Farklar + fişler | Kopya + fişler (en açık) |
| Sunucu etkisi | Küçük: teslim denetimi `etkin` rengi ve yazma koruması | Orta | **Büyük:** teslim denetimi, satır çözümü (KR084 / KR085: `receteUrunId` + `receteSatirId` ürün reçetesine bağlı) ve reçete koruma tetikleyicisinin (`rct_recete_koru`) hepsi ürün reçetesini okuyor; sipariş reçetesine taşınmalı |
| Siparişsiz emir (stok üretimi, hurda / telafi) | Aynı yol | Aynı yol | İkinci bir kaynak (ürün reçetesi) yine gerekir; iki yol |
| Veri boyutu | Küçük | Küçük | Büyük: 26160 D gibi ürünlerde renk × beden yüzlerce satır; her siparişte kopya |
| İstemci ↔ sunucu kimlik bağları (verilen / düşülen anahtarları, `receteSatirId`) | Değişmez | Değişmez | Kopya satır kimlikleri ya da kaynak kimlik eşlemesi gerekir |
| R18 ile çakışma | Yok (kod yeri) | Yok | **Büyük:** aynı teslim denetimini baştan değiştirir |
| Geri dönüş | Kolay (alan + anahtar) | Kolay | Zor: eski istemci kopyayı bilmez, ürün reçetesinden tüketir; kopyada yapılan her değişiklik eski istemcide **sessizce kaybolur** (yazma koruması tüm tüketim yolunu kapsamalı) |

### 6.3 Değerlendirme

**M3'ün asıl kazancı kararlılık:** açık siparişin reçetesi altından değişmez. Bu, R1 sorusunu kökten çözer.

**Bedeli:**

- (a) tüketim zincirinin baştan yazılması (R17'nin reçete okuyan bütün işlevleri);
- (b) üretim sırasında reçete düzeltmelerinin açık siparişlere taşınması için ayrı bir birleştirme işlemi;
- (c) ikinci bir reçete kaynağı;
- (d) R18 ile büyük çakışma.

Bugünkü sorun (10001) için gerekli değil. Ambalaj farkı M1 ile tam çözülüyor.

**Ara yol: "reçete sürümü sabitleme" (M3'ün kararlılığını kopyasız almak).**

- Emir açılırken ürün reçetesinin özeti / sürüm damgası emre yazılır.
- Reçete sonradan değişirse açık emirde "reçete değişti" uyarısı çıkar; tüketim için kullanıcı onayı gerekir. Kopya yok, sunucu tüketim zinciri aynı kalır.
- R1-b ile birlikte iyi çalışır.

**Önerim:**

1. AP1 = M1. Ama veri modeli M2'ye genişleyebilir kurulsun: farklar hammadde kimliğiyle; ileride satır kimliği eklenebilir alan.
2. "Reçete sürümü sabitleme" AP1'den sonra ayrı küçük bir iş olarak değerlendirilsin.
3. M3 (tam sipariş reçetesi) gerekirse R18'den sonra, ayrı bir proje olarak ve **emir açılışında** dondurma biçiminde ele alınsın. Sipariş girişinde dondurmak üretime kadar geçen sürede yapılan düzeltmeleri de keser.

**Size sorular** (karar sonraki adımda):

1. Sipariş özelinde ambalaj dışında değişiklik ihtiyacı var mı (astar, etiket, taban)? Varsa M2 / M3 tartışması öne çıkar.
2. Açık bir siparişin reçetesi üretim sırasında düzeltildiğinde siparişe gelmesi mi istenir, gelmemesi mi?
