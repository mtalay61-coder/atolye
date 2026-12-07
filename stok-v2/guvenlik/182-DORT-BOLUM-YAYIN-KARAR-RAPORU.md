# 182 — Dört bölüm kapanışı: tek yayın karar raporu (6 Aralık, on altıncı düzen; güncel numaralar yirminci düzen)

> **GÜNCELLEME (6 Aralık gece):** canlıya geçiş sırası artık `185-CANLI-GECIS-PLANI.md`. 163 kullanıcı beyanına göre kuruldu (`184` ile salt okur doğrulanacak). §5'teki 4.2–4.8 aynen geçerli, yalnız 174 (önceki adım 3) 247 yayınından SONRA ve kapıdan ÖNCE yer alır; 247 öncesi geri dönüş 248 değil **254** (186 kodu; 248 de 174 ister).

> **GÜNCELLEME (7 Aralık, yirminci düzen) — 274 TERK, aday 1.744.283 / geri dönüş 1.744.284 / derin 1.744.290 (`167`).** 274
> incelemesinde işlem tanıma (078 `fisParmakIzi`) kalıcı cari / ürün / hesap kimliklerini silerken bulundu: belirsiz A işlemi varken aynı
> tutarlı B işlemi A'nın kimliğiyle gidip yazılmıyordu (gerçek PG + ekran ölçümü). İstemcide düzeltildi; 178 / 180 dosyaları değişmedi.
> Aşağıda "247", "256", "265" ya da "274" geçen adımlar 283 ile okunur (kapı `'1.744.283'`). `181`in yorumundaki 4a eşiği 1.744.283 oldu
> (sorgu aynı) → yeni sha `a749e8a719e6b8292fcff071d3cd724158d4b4c3b8d6eda817ae8a2b4049dc37`. Geçerli sha'lar ve sıra `185`'tedir (§12).

> **GÜNCELLEME (7 Aralık, on dokuzuncu düzen) — 265 TERK, aday 1.744.274 / geri dönüş 1.744.275 / derin 1.744.281 (`167`).** İkinci tur:
> B1-2 ("bulunamadı" ulaşmadı sayılmaz, yeniden denemede aynı işlem kimliği — sevkte ikinci Satış fişi hatası bulundu ve kapandı) ve G1
> (açık tamirde emir "Tamamlandı" yazılmaz) istemcide; 178 / 180 dosyaları değişmedi. Aşağıda "247", "256" ya da "265" geçen adımlar 274
> ile okunur (kapı `'1.744.274'`); geçerli sha'lar ve sıra `185`'tedir (§11).

> **GÜNCELLEME (7 Aralık, on sekizinci düzen) — 256 TERK, aday 1.744.265 / geri dönüş 1.744.266 / derin 1.744.272 (`167`).** Dört kullanıcı
> doğrulamasının B1 bulgusu (yanıt kaybında kesin "hiçbir değişiklik yapılmadı") istemcide düzeltildi; 178 / 180 dosyaları değişmedi. Aşağıda
> "247" ya da "256" geçen adımlar 265 ile okunur (kapı `'1.744.265'`); geçerli sha'lar ve sıra `185`'tedir.

> **GÜNCELLEME (6 Aralık, on yedinci düzen) — 247 TERK, aday 1.744.256 / geri dönüş 1.744.257 / derin 1.744.263 (`167`).** Yayın öncesi üç madde
> (178 kurulurken Geri Al + yanıt kaybı; iç işlevden 42883; çok fişli geç tamamlama) hedefli testlerle doğrulanmış hata çıktı ve düzeltildi —
> kanıt ve tablo `185` §9 (G5–G8, M2, M3). Aşağıdaki "(sınanmadı)" notları (178 kurulurken yanıt kaybı) artık G6 ile sınandı. Bu raporun 247
> sha'ları ve 4.x adımlarındaki "247" yerine 256 okunur; geçerli sha'lar ve sıra `185`'tedir.

Kapsam: istemci **1.744.247** (aday) / **1.744.248** (geri dönüş = 221 kodu), sunucu paketleri **178** (rezervasyon tüketimi fişle tek
işlem), **179** (cihaz sürüm izi), **180** (cari başlık ↔ hareket tutarı, KISMİ denetim — §4); önkoşul olarak 163 (Paket R 18) ve 174
(plan kaydı, KR145). Durum: **hiçbiri kurulmadı, yayınlanmadı.** main, `surum.json`, canlı veri dokunulmadı; geçmiş kayıt düzeltilmedi.
On beşinci düzenin adayı 238 / 239 TERK edildi: 178 uygulama açıkken kurulunca / geri alınınca tüketim kaybediyordu (B-178, §3) ve
sürüm kapısına takılan bekleyen kayıt güncellemeden sonra kendiliğinden gönderilmiyordu (§3 K). Numaralar `167` on altıncı düzen.

## 1. Dosyalar ve tam sha256

| Dosya | sha256 |
|---|---|
| `atolye-erp-v1.744.247.html` (aday) | `5e7351803c0a2d251170abd9edb1b27a9ac61446d67446e5916dab8ed56b4852` |
| `atolye-erp-v1.744.248.html` (geri dönüş = 221 kodu, fark yalnız sürüm satırları) | `05e5426169f9fa678a97f30490cd87b97d57a9ef667eae015121b7f2c819d75b` |
| `163-tuketim-hassasiyet-r18-uygula.sql` | `7d91b41aece1880b78818b03ff353647be1263bc583786e48213d573ed0b3841` |
| `163-tuketim-hassasiyet-r18-geri-al.sql` | `a86f55c415931bbf13bf5950bcd5e2434f235c5cf69f0ada4ae629bee0ee510d` |
| `164-tuketim-hassasiyet-salt-okur.sql` | `67f0273ab69cbce52484832cf200919b98cd7c93187bb0abe9b272a05a5d0116` |
| `171-hareketsiz-teslim-salt-okur.sql` | `26d33c88b7ebc8582f3ed55ae44f7defa4e690eff1af49f92f1f55a2650d002a` |
| `174-plan-kaydi-uygula.sql` (KR145'li) | `de1c95c26ded759403702c91df3715bce58f782c4fe539694c9e98155f30d9d8` |
| `174-plan-kaydi-geri-al.sql` | `183b1827208e00fecc4b390601fbfdb1c867dc8ca4483b5b8a926d41e012b317` |
| `178-rezervasyon-tuketim-uygula.sql` (kapı **1.744.247**, `rez_tuketim_tamamla` yeniden yazıldı) | `acf192e845a92f71137b962e8a58cd8ac2bf2ea617cdb9568c5a46d284417a2e` |
| `178-rezervasyon-tuketim-geri-al.sql` | `c6ca972903caea02406846b0f671c6cb51156be124a46370a4800dc19cf8da2b` |
| `179-cihaz-surum-izi-uygula.sql` | `363a8e967b9e2fd11ec49c690ab9152fac68d0d1aaef5946ab019d9c2ca3186f` |
| `179-cihaz-surum-izi-geri-al.sql` | `96174fee7aa63173d5d8e9ce3bd911f110b080eb73b5bc032093b3f0b20edd73` |
| `179-cihaz-surum-izi-salt-okur.sql` | `4dfe31f131decdf55681cac2b2f5a7be37f9b6aa09bd39beca0a5c3f4168c4a5` |
| `180-cari-tutar-denetimi-uygula.sql` | `230765f9e01f0924b60b3fd809dd34eaf706ba542532f9579c3d2f23b6834cad` |
| `180-cari-tutar-denetimi-geri-al.sql` | `59e9421dfbf55b442765d7bd399a192d3e823ecb257abf69724b4f2eb4d20a2a` |
| `180-cari-tutar-siniflama-salt-okur.sql` | `baf11263e9d33ee6c2f025a77e9551a309c4d0d83e87be3b38b500863083cf95` |
| `181-yayin-oncesi-cihaz-kapi-salt-okur.sql` | `735d8f4888daf7ea4904b794ecb02f53b431c651e9227ea4183198411b6e8b3f` (7 Aralık; yalnız yorumdaki eşik metni değişti, sorgu aynı) |
| `183-178-sonrasi-rez-iz-salt-okur.sql` (yalnız açıklama güncellendi) | `0862166bfde1432b623d14bccb9dbac711b76a3602acd63f90e89873e3d97378` |

Kurulum anında her dosyanın sha256'sı bu tabloyla karşılaştırılır; farklıysa kurulmaz. 163 / 164 / 171 / 174 / 179 / 180 / 181 bu
turda DEĞİŞMEDİ (on beşinci düzendeki değerlerle aynı).

## 2. 247 bu paketler (178 / 180) kurulmadan çalışıyor mu

| Kanıt | Sunucu | Sonuç |
|---|---|---|
| `sonuc-zincir-247-178siz.txt` — zincir, istemci 1.744.247, 13 senaryo | `pk174k`: R18 + 174, **178 YOK, 180 YOK, kapı YOK** | 733 / 5 — 5 ✗ yalnız E1 "tarayıcı kapandı" anı (178'siz beklenen; başka cihaz o anda tüketimi görmez, yeniden açılışta tamamlanır) |
| G1 / G2 / G4 ilk teslim (§3) | 178 YOK | ✓ — `fis_kes_rez` 404 → `fis_kes` + `rez_tuketim_tamamla` 404 → REST yolu; tüketim 1, onarım kaydı silindi |
| Cari yolu 180'siz | `b17_156_r18` (180 yok) | `sonuc-cari-kapanis-180siz.txt` **212 / 0** |
| Tam koşu | sahte sunucu (paketsiz) | birim temiz, 280 / 280 AYNI (`sonuc-tam-kosu-1.744.247.txt`) |
| Kapı 186 ile | — | 247 ≥ 186: 0a'dan sonra kapı 1.744.186 iken 247 yazar. |

## 3. 178 geçişi — oturum açıkken kurulum / geri alma, yanıt kaybı, kapıya takılan kayıt

**Kök neden (B-178, 238'de):** (a) 238 işlev yokluğunu oturum boyunca hatırlıyordu (`078` `_rezSunucuYolu`) → 178 kurulduktan sonra da
`fis_kes` + ayrı REST rezervasyon yazması; (b) 178'in koruması (`rez_tuketilen_koru`) REST'le gelen `tuketilen`i SESSİZCE yok sayar;
(c) onarım kaydı yazma kuyruğa girer girmez siliniyordu → tüketim kayboluyordu. Ayrıca (d) PostgREST şeması DDL'den sonra birkaç saniye
yeni işlevleri görmez (veritabanında 178 ve koruma etkin, API 404) ve (e) geri alma penceresinde açık oturum düşürülmüş işlevi çağırır
(42883).

**Düzeltme (1.744.247, istemci + 178):**
- Her teslim / iş verme `fis_kes_rez`i, her geri alma `fis_iptal_rez`i yeniden dener (oturum önbelleği yok).
- Düz `fis_kes`ten sonra tüketim önce `rez_tuketim_tamamla` ile (sunucu: fişin isteğiyle doğrular), o da yoksa REST ile yazılır.
- Onarım kaydı (`bekleyen:rezTuketim`) teslimden ÖNCE yazılır; yalnız sunucu onayında ya da yazma indikten sonra sunucudaki `tuketilen`
  gerçekten değiştiyse silinir (`rezYazmasiEtkiliMi`). Koruma yok saydıysa kayıt kalır, onarım döngüsü yeniden dener.
- 42883 de "işlev yok" sayılır (eskiden teslim "kaydedilemedi" diyordu).
- `rez_tuketim_tamamla`nın yalnız `rez` satırlı yanıtı onaydır; ağ hatasında ya da başka yanıtta (`fisYok`, boş gövde) yerel liste güncellenir ve
  REST yazması gider (tam koşu `ara-proses` bunu yakaladı: önceki 247 derlemesinde yerel rezervasyon bayat kalıyordu).
- Sunucu `rez_tuketim_tamamla`: güncel değeri zaten hedefe eşit satırı ATLAR (çift tüketim yok); güncel değer ne önce ne sonra ise fark
  eklenir ve [0, miktar] aralığına kırpılır; iş vermenin ara fişleri `rezFisler` ile (aynı üretim, iptal değil, 30 dk; değilse KR147);
  listedeki fişlerden birinin izi varsa `zatenUygulandi`.

**Gerçek PostgreSQL + ekran (zincir-dort-bolum G / K; şablon pk174k, gerçek yetki, PostgREST köprüsü):**

| Senaryo | Sıra | 238 (önce, `sonuc-178-gecis-once-238.txt`) | 247 (sonra, `sonuc-178-gecis-247.txt`) |
|---|---|---|---|
| **G1** | aç → teslim 2 (178 yok) → oturum kapanmadan 178 kur → teslim 2 | ✗ ikinci teslimin tüketimi KAYIP: sunucu `tuketilen` 1 (doğrusu 2), ayrılmış 2, serbest 16 | ✓ `fis_kes_rez` kullanıldı, tüketilen 2, iz `kes:1`, onarım kaydı 0; başka cihaz rezervasyonu 3 / 2, kalan ihtiyaç 1 |
| **G2** | G1 + ikinci teslimde fiş yanıtı kaybolur | ✗ aynı kayıp (1 / 2) | ✓ tüketilen 2 (çift değil), iz tek; başka cihaz doğru |
| **G3** | 178 kuruluyken aç → teslim 2 → oturum açıkken 178 GERİ AL → teslim 2 → 178 yeniden kur → teslim 2 | ✗ geri alma sonrası teslim **kaydedilemedi** (tamam 2 kaldı), sonra da bir adım geride | ✓ geri alma sonrası `fis_kes_rez` 404 → `fis_kes` + `tamamla` 404 → REST: tüketilen 2; yeniden kurulumdan sonra `fis_kes_rez`: tüketilen 3, emir tamam, rezervasyon kapandı; başka cihaz 3 / 3 |
| **G4** | G1 ama 178 kurulunca API şeması BAYAT (işlev API'de 404, koruma etkin) | (sınanmadı: 238 zaten G1'de kaybeder) | ✓ REST yazması indi, koruma yok saydı → onarım kaydı KALDI (1); aynı cihaz yeniden açılınca `rez_tuketim_tamamla` → tüketilen 2, kayıt 0; başka cihaz doğru |

Normal çalışmada ve yanıt kaybında çift tüketim yok: G2 (yanıt kaybı → aynı istek `zatenVar`), sunucu sınaması T2 / T8b / T9a–g
(`sonuc-rez-tuketim-sina.txt` **56 / 0**; 178 + 180 şablonunda `-180` **56 / 0**; geri alınmış şablonda `-GERIAL` 9 / 47 — beklenen:
işlevler ve koruma kalkar).

**Kapıya takılan bekleyen kayıt (K1–K4, eski cihaz 1.744.221):** teslim sırasında rezervasyon REST yazması yoldayken kapı 1.744.247'ye
çekilir (K1 / K2: yazma AT001 alır; K3 / K4: yazma ağda düşer), eski cihaz kapanır; AYNI cihaz kalıcı depolarıyla 1.744.247 olarak açılır
(K2 / K4'te öncesinde 178 kurulur). 75 sn ölçülür (bekleyen yazma dakikada bir denenir).

| | Düzeltmeden önceki 247 derlemesi (`sonuc-kapi-bekleyen-once.txt`) | 1.744.247 son (`sonuc-kapi-bekleyen-247.txt`, 186 / 0) |
|---|---|---|
| Kayıt | üretim kartı + rezervasyon yazması defterde, **AT001 "inceleme" işaretli** → dakikalık deneme ATLAR; 75 sn'de hiç gönderilmedi | eski sürümün AT001'i (`eskiSurumKapisiReddiMi`) kendiliğinden denenir |
| K1 / K3 (178 yok) | tüketim 0 kaldı (ihtiyaç 3, doğrusu 2) — "Yeniden dene"yi bekliyor; kayıp değil, çift değil | ✓ tüketim 1, üretim kartı güncel, defter boş — tek kez |
| K2 / K4 (178 güncellemeden önce kuruldu) | aynı (0); elle "Yeniden dene" basılsaydı yazma inip koruma tüketimi yok sayacaktı → sessiz kayıp | ✓ yazma iner, koruma yok sayar; istemci sunucuyu okur, satırı **inceleme şeridine** alır (REZ178, yerel hâl saklı, günlükte "Rezervasyon tüketimi sunucuya işlenmedi"). Tüketim çift yazılmaz (sunucu 0); kendiliğinden düzeltilmez |

**Açık sınır (K2 / K4):** 178'den ÖNCE kesilmiş fişin, kapıya takılıp 178'den SONRA gelen tüketimi sunucuya fişsiz işlenemez (hangi fiş
olduğu kayıtta yok; tahminle bağlanmaz). Kayıt kaybolmaz ve görünür (şerit + günlük), ama düzeltme insan kararıdır. `183` bu satırı
GÖRMEZ (yalnız 178 sonrası fişler). Önlem kurulum sırasındadır: 4.4 kapı → 4.5 ölçüm → eski cihazların güncellenip bekleyenlerini
göndermesi → ANCAK SONRA 4.6 178.

**Kalan dar pencere:** düz `fis_kes` düşüp `rez_tuketim_tamamla` da REST de ulaşamazsa kayıt onarım defterinde kalır ve açılışta /
dakikada bir yeniden denenir (Z3 düzeni); iptal yolunda (`fis_iptal_rez` yok + REST) yalnız iptalin kendi yazması var — iptal sırasında
178 kurulup aynı anda yanıt kaybolursa tüketim geri alımı inceleme gerektirebilir (sınanmadı).

## 4. 180 — kapsamı: KISMİ cari tutar denetimi; bütün tutar / kur hatalarını ENGELLEMEZ

180, cari fişinin başlık tutarını hareket satırlarıyla ve (kayıtta kur + karşı tutar varsa) kasa ayağını kendi içinde karşılaştırır.
Kurun doğruluğunu, eksik kuru, farklı birimli toplamları ve sınıf dışı fişleri denetlemez. "180 kuruldu" = "cari tutarları doğru"
DEĞİLDİR.

**Güncel istemcinin (1.744.247) gerçek fiş yolları — eksik kur oluşuyor mu (kod + test):**

| Yol (dosya) | Farklı birimli kasa / banka satırında kur | Kanıt |
|---|---|---|
| Fiş peşin tahsilat / ödeme (`078-fisyaz` 328–343) | `kur`, `cariTutar`, `cariPB` yazılır (çevrildiyse) | cari-kapanis A6 / A6K ✓ |
| Cari kartı tahsilat / ödeme (`265-carikart` 223, 277) | çevrim gerekiyorsa "hesaba işlenecek tutar" girilmeden KAYDETMEZ; `kur` = hesap tutarı / cari tutarı | kod |
| Sipariş Ödeme & Tahsilat (`338-siparis-odeme` 45, 75, 80, 202, 219) | aynı zorunluluk (`cevrimGerekli && !(hesapTutari > 0)` → kayıt yok); `kur` yazılır | kod + cari-kapanis S6 tahsilat |
| Banka Excel aktarımı (`339-banka-excel` 283–291) | farklı birimde `kur` + `cariTutar` | kod |
| Kasa & Banka formu (`210-hesaplar` 579) | kur YAZMAZ — ama form **erişilemez** (`{false && …}`; işlem Ödeme & Tahsilat'tan girilir) | kod; ölü koda dokunulmadı |
| Çek (`088-cekler`) | kasa hareketi YAZMAZ → 180'in KUR kuralının kapsamı dışında | kod |

Test: cari-kapanis "K · farklı birimli N cari ↔ kasa satırında kur kayıtta ve cariTutar × kur = kasa tutarı" — 180'li şablon **211 / 0**,
180'siz `sonuc-cari-kapanis-180siz.txt` **212 / 0**.

**Uygulanmayan sunucu denetimleri (açık sınır, 180 bunları YAPMAZ):**

| Durum | Uygulanmayan | Uygulanan |
|---|---|---|
| Ürünlü alış / satış / sipariş teslimi (S), satırlar karışık birim | TOPLAM, BİRİM | DEFTER, KDV |
| Üretim fişi (U), işçilik satırları karışık birim | TOPLAM | KDV |
| Kasa / banka ayağı farklı birimde, `kur` / `cariTutar` YOK (eski istemci: 186–221 peşin; cari kartı eski kayıt) | KUR, KASA — eksik kur REDDEDİLMEZ | P'nin TOPLAM / BİRİM / DEFTER'i |
| Kasa satırlarının bir kısmında `cariTutar` var, bir kısmında yok | KASA | KUR (taşıyan satırda) |
| Muhasebe `ek.resmiTutar` (Resmi'nin ayrı birimi) | başlıkla karşılaştırma | — |
| Kurun piyasa / sistem kuruna uygunluğu | hiç (yalnız `cariTutar × kur` = kasa tutarı) | — |
| 247 başlığıyla gelip kur göndermeyen (değiştirilmiş) yük | "247+ ise kur zorunlu" kuralı YOK | — |
| Sınıf dışı fiş, JWT'siz yazma (SQL Editor / sunucu), 180'den önce kesilmiş fiş | hepsi | — (salt okur sınıflama "dış" sayar) |

Eski cihazın kursuz yazmasını 180 DEĞİL sürüm kapısı durdurur (4.4'ten sonra 1.744.247 altı AT001). 221 + 180: 208 / 3 — üç ✗ 221'in
bilinen A6 eksiği (kur kayda yazılmaz), 180 reddetmedi (`sonuc-cari-kapanis-221-180.txt`).

## 5. Kurulum sırası (ayrı adımlar)

Önceki sıralar (167): **0a** cihaz doğrulaması + kapı 1.744.186 (163 önkoşulu, KORUNUR) → **0b** 163 → **1** 217 → **2** 219 → **3** 221 + 174
(KORUNUR). Dört bölüm:

| Adım | İş | Önkoşul / ölçüt | Geri dönüş (bu adımda kalırsa) |
|---|---|---|---|
| **4.1** | Salt okur ön tarama (doğru projede): `181`, `171`, `180-…-siniflama-salt-okur`, `175` | adres `/project/mqdgucoomgqcvhvgixbl`; "0 PROJE" kimlikleri aynı | — |
| **4.2** | **247 dosyasının yayımlanması** (main + `surum.json` → 247). Kapı 1.744.186'da KALIR; 178 / 180 KURULMAZ | 247 sha256; §2 | `surum.json` → 248 |
| **4.3** | Cihazların 247'ye geçmesi; `181` **eşik 1.744.247** → EŞİK ALTI cihaz yok (cihaz kimliğiyle) | her cihaz listesi kayıtlı | `surum.json` → 248 |
| **4.4** | `update public.stk_ayar set min_istemci_surum = '1.744.247' where id = 'tekil';` | 4.3 | '1.744.186' (yalnız 178 kurulmadıysa) |
| **4.5** | `181` yeniden: eşik altı cihazlardan ve "3 BAŞLIKSIZ"dan yeni kayıt yok. Kapıya takılmış eski cihaz varsa: güncellenir, açık bırakılır (247 bekleyen kaydı en geç 1 dk'da kendiliğinden gönderir — §3 K1 / K3) | — | — |
| **4.6** | **178** (mesai dışı önerilir). Yeniden açılış ZORUNLU DEĞİL (247 açık oturumda kurulumu anlar — §3 G1–G4). Dosya kapı 247 değilse hiçbir şey yapmadan durur | 4.5; 178 sha256 | `178-…-geri-al.sql` (247 açık oturumda da doğru yola döner — G3) |
| **4.7** | `183` → İZSİZ TESLİM yok; cihazlarda inceleme şeridinde REZ178 satırı yok (varsa insan incelemesi — §3 K2 / K4) | — | — |
| **4.8** | **180** (ayrı gün olabilir): önce sınıflama salt okur → uygula. İstemci önkoşulu yok | 180 sha256 | `180-…-geri-al.sql` (her an) |

## 6. Geri dönüş: 178, 180, sürüm kapısı ve 248'in getirdiği eski kusurlar

Sıra (247 yayındayken): **(1)** 178 kuruluysa `178-…-geri-al.sql` — ÖNCE (248 = 221 kodu rezervasyonu REST ile yazar; 178 yok sayardı).
247 açık oturumları geri alma sırasında doğru yola döner (G3). **(2)** `surum.json` → 248. **180** yerinde kalabilir (221 kodunun meşru
fişlerini kabul eder). **Kapı** 1.744.247'de KALIR — 248 ≥ 247. İNDİRİLMEZ. Daha eski koda: derin 251 (221 kodu) … 255 (124 kodu), hepsi
247'den büyük. **179:** iz kalabilir ya da geri alınır.

**248 ESKİ KUSURLARI GERİ GETİRİR** (221 kodu): **Z1** satış fişinin gizli ikinci satırı (kısmi sevkte fazla stok çıkışı / cari borç);
**Z3** teslim yanıtı kaybında rezervasyon tüketimi (açılış onarımı yok); **A6** farklı birimde peşin kur kayda yazılmaz; **K** kapıya
takılan kaydın güncellemeden sonra kendiliğinden gönderilmemesi (221'in kendisi kapıya takılırsa — 248 ≥ 247 olduğundan takılmaz).

## 7. Canlı salt okur doğrulama (181, 171, 175, 180 sınıflama) — kullanıcı çalıştırdı, 6 Aralık

Bu ortamdan canlıya SQL erişimi YOK; sorguları kullanıcı SQL Editor'de çalıştırdı. Sonuçlar özet (kişi adı ve cihaz kimliği yazılmadı):

| Sorgu | Sonuç |
|---|---|
| **Proje kimliği** | SAT-1013 / 10033 üçünde de YOK (Ekim'deki işaretler bu projede artık yok) → işaret kullanılamaz. 171 ve 175 aynı sayımları veriyor (sipariş 5, üretim 1) → iki sonuç aynı projeden. Kullanıcı adres çubuğundan teyit etti: proje `mqdgucoomgqcvhvgixbl` (uygulamanın bağlandığı proje). |
| 181 · 1 CİHAZ (eşik 1.744.186, 30 gün) | 5 cihaz: **EŞİK ALTI 4** (son sürümler 1.744.110 – 1.744.122, son görülme 2–4 Aralık), uygun 1 (1.744.186). Kimliksiz günlük 419 (hepsi 11 Kasım ve öncesi, 1.744.16 öncesi). |
| 181 · 2 KAPI | `min_istemci_surum` YOK (kapı kapalı); 178 / 180 kurulu değil; 38 kapılı tablo; yazılabilir 20 tablodan kapısız yalnız `site_talepleri`. |
| 181 · 3 BAŞLIKSIZ | son 30 günde 0. |
| 171 | fiş defteri kurulu; taranan üretim 1, atama 3; yedi sınıfın hepsi kesin 0 · karar 0. Kapsam küçük (tek üretim). |
| 175 | Paket R 17 (163 / R18 kurulu değil), hy 2, 174 işlevleri / tetikleyicileri YOK (beklenen); bulut `surum` kaydı 1.443.0 (1.744.x'ten küçük → geri dönüşü etkilemez); P1–P7, S1–S3, C1–C5 hepsi 0; `fis_gece_denetimi` temiz. Onaylı reçeteli 4 ürün damgasız (174 sonrası varlığıyla kabul). |
| 180 sınıflama | iptal edilmemiş, cari hareketli 11 fiş: P 8 · S 1 · U 2; sınıf dışı 0, karışık birim 0, Resmi başlık 0, **uyumsuz 0**. Geçmiş fişlerde 180 kurallarına aykırı kayıt yok (180 geçmişi denetlemez; bu yalnız bilgi). Kapsam küçük: 180'in uygulamadığı denetimler (§4) bu sorguda da yok. |

**GÜNCELLEME (6 Aralık akşam): 0a TAMAMLANDI — kullanıcı kapıyı kendisi yükseltti; `select min_istemci_surum` → `1.744.186` (kullanıcı doğruladı).** Gerekçe: eşik altı 4 cihaz 2–4 Aralık'tan beri açılmamış; uygulama açılırken yayındaki 186'ya kendiliğinden geçer. Kapıya takılan eski cihazın kaydı kaybolmaz, 186'da "Yeniden dene" ister (kendiliğinden gönderim 247'de). Önceki değerlendirme: 0a (kapı 1.744.186) o an kapatılamaz — 4 cihaz eşik altında. Bu cihazlarda uygulama bir kez açılınca 186'ya kendiliğinden geçer
(surum.json 186); sonra 181 yeniden çalıştırılır. Ya da cihaz bilinçli olarak devre dışı sayılır (kullanıcı kararı). 171'in "doğru projede
geçmiş tarama" maddesi: bu projede hareketsiz teslim YOK; SAT-1013 / 10033 kayıtları bu projede bulunmadığından o olayın geçmişi buradan
taranamaz — madde bu sınırla açık kalır.

## 8. 179 ve cihaz kapısı (değişmedi)

179 iz oturum + sürüm başınadır, tek başına cihaz kanıtı değildir; cihaz listesi `181` "1 CİHAZ" (günlükteki cihaz kimliği). Görünmeyen
cihazı sunucu kapısı durdurur (`stk_istemci_koru`, 38 tablo, AT001). Kapının sınırları: yalnız yazmayı durdurur; başlık istemcinin
beyanıdır; `site_talepleri` kapısız. Kapıya takılan cihazın bekleyen kayıtları artık ÖLÇÜLDÜ (§3 K).

## 9. Karar özeti

| Soru | Cevap |
|---|---|
| 247 paketsiz yayımlanabilir mi | Evet (§2). |
| 178 ne zaman | 4.3 + 4.4 + 4.5 sonrası; açık oturumlar kendini toparlar (G1–G4), yeniden açılış zorunlu değil. Kapıya takılmış eski cihaz 178'den ÖNCE güncellenmeli (K2 / K4). |
| Çift tüketim | Normal, yanıt kaybı, şema bayat, geri alma: yok (G1–G4, T9). |
| 180 ne zaman / ne yapar | 178'den bağımsız. KISMİ denetim; eksik kuru ve kur doğruluğunu ENGELLEMEZ (§4). Güncel istemcinin gerçek fiş yollarında eksik kur yok. |
| Geri dönüş | 178 geri al → 248; 180 ve kapı (247) yerinde; 248 Z1 / Z3 / A6'yı geri getirir. |
| Açık | 171 / 180 / 181 / 175 canlı salt okur çıktıları (§7, 171 ayrı); K2 / K4 satırının düzeltmesi insan kararı; 180'in uygulamadığı denetimler (§4); iptal yolunda kurulum + yanıt kaybı (sınanmadı). |
