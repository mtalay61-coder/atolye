# 232 — A4-2E: hakediş taslağı ekranları — kapsam ve kabul ölçütleri (1. sürüm, 14 Aralık 2026; YALNIZ BELGE)

> **Durum:** yalnız belge. Ekran kodu YOK; 3. dilim (onay / cari), canlı SQL, `main`, `surum.json`, yayın YOK. Dilim 2 sunucusu yerelde
> 89/0 ölçüldü (`stok-v2/model2/A4-2-RAPOR.md`, dal `claude/model2-yerel`); bu belge o sunucunun uçlarına dayanır. Sunucu ölçümü bu
> belgedeki akışın çalıştığını GÖSTERMEZ; ekran kabulü ayrı ölçülecek (§9). A4'ün tamamı bitmiş sayılmaz.

Kullanıcı (14 Aralık, 3. tur; aynen): "Ardından 2. dilim ekran kapsamını belge olarak hazırla: sınıf/bağ yönetimi, eski kayıt doğrulama,
hakediş adayları, kısmi pay, taslak, iptal ve belirsiz işlem. Ekranlarda miktar kadar birim, kaynak tutar, ayrılmış tutar ve kalan tutar
açık olsun. Kuruş nedeniyle sıfır tutarlı kalan paylar “ücretsiz iş” olarak sınıflandırılmasın. Henüz ekran koduna, 3. dilime, canlıya,
main'e veya yayına geçme. … Yerel kabul için kalan sınırlar ve ekran akışı ayrı tutulmalı; A4'ün tamamı bitmiş sayılmamalı."

Dayanaklar: 231 (dilim 2 kapsamı, K-H1–K-H8 kararları §9a, 2. / 3. tur §12–§13), 230 (A4-1E ekran kalıbı: belirsiz işlem, çevrimdışı
kapı, yetki düzenleyicisi), `M4-2-hakedis-taslak.sql` (uç adları, yükler, dönüş alanları ve hata kodları buradan okundu).

## 1. Genel ilkeler (bütün ekranlar)

1. **Miktar her zaman birimiyle.** Sayı tek başına gösterilmez: "2 Çift", "0,25 m". Birim adı ve miktar adımı teslimde sabitlenen ekten
   gelir (`birim_ad`, `miktar_adim`); ürünün bugünkü ayarından türetilmez. Birim boşsa (eski kayıt / ayarsız ürün) miktar yanında
   "birim doğrulanmamış" yazar ve satır alınamaz.
2. **Dört tutar ayrı sütun / alan** (ücret görme yetkisi olanlara):
   - **Kaynak tutar** — işçilik kaydının teslimde sabitlenen tutarı (`tutar` / `kaynak_tutar`).
   - **Ayrılmış tutar** — bu kayda bugün taslaklarda etkin olan parçaların toplamı (`ayrilan_tutar`).
   - **Kalan tutar** — kaynak − ayrılmış (`kalan_tutar`; önizlemede `kalan_tutar_once` → `kalan_tutar_sonra`).
   - **Bu payın tutarı** — yalnız önizleme / satırda (`tutar`).
   Miktar tarafında aynı dörtlü: teslim adedi, taslakta, kesin (dilim 3'e kadar 0), bekleyen. Tutar ile miktar birbirinden türetilerek
   gösterilmez; ikisi de sunucudan okunur.
3. **Sıfır tutarlı kuruş payı ≠ ücretsiz iş.** Kuruş yuvarlaması yüzünden 0,00 çıkan ara / son parça (`sifir_tutar_nedeni =
   'kurus_kalan_sifir'`) "Ücretsiz" etiketi, rengi ya da süzgeci ALMAZ. Gösterim: "0,00 ₺ — kuruş kalanı (kaynak tutar önceki paylarla
   tamamlandı)". Ücretsiz iş yalnız kaydın durumu `ucretsiz` olduğunda (dilim 1'in kapanmış ücretsiz doğrulaması) ve neden `ucretsiz`
   geldiğinde gösterilir. `sinirlandi = true` olan payda ayrıca "kalanla sınırlandı" işareti.
4. **Sunucu tek kaynak.** Uygunluk, neden, tutar, son parça, sınırlama ekranda hesaplanmaz; aday / önizleme / ayrıntı uçlarından okunur.
   Ekrandaki önizleme kayıt anında sunucuda kilit altında yeniden hesaplanır; fark varsa kayıt anındaki değer geçerlidir ve ekran
   yenilenmiş değeri gösterir.
5. **Neden metni sunucudan.** `neden` kodu + `neden_metni` gösterilir; ekran kendi metnini uydurmaz. Hata kodları §8'deki eşlemeyle.
6. **Çevrimdışı kilit (v1.557) gevşetilmez.** Çevrimdışıyken bütün yazma düğmeleri kapalı; "Sonucu doğrula" istek göndermez; belirsiz kayıt
   silinmez / değişmez (230 E1 kalıbı).
7. **Açılışta ve listede yazma yok.** Yazma yalnız açık düğmeyle, tek uç çağrısıyla.
8. **Kimlik dökülmez.** Yapan kişi kimliği gösterilmez; yalnız "ben" işareti (`hazirlayan_ben`, `yapan_ben`, `olusturan_ben`).

## 2. Yetki ayrımı

| Ekran | Gerekli anahtar(lar) | Notlar |
|---|---|---|
| Sınıf / bağ yönetimi, eski kayıt doğrulama (S1–S3) | `hakedis.sinif_yonet` + Üretim görüntüleme + Cari görüntüleme | Tutar / ücret GÖRMEZ (uçlar tutar döndürmez). |
| Adaylar, önizleme, taslak (T1–T4) | `hakedis.hazirla` + ücret görme + Üretim / Cari görüntüleme | Sınıf tanımlayamaz, doğrulayamaz. |
| Taslak listesini yalnız okuma | aynı (hazırla) | Ayrı "yalnız okuma" anahtarı bu dilimde yok. |

- Kullanıcı kararı (3. tur): "Sınıf yönetiminin ayrı yetkide olması uygun; hakediş hazırlama yetkisi bunu sağlamasın." Ekran iki sekmeyi
  ayrı yetkiyle açar; birinin yetkisi diğerinin düğmesini açmaz. Sunucu da ayrı denetler (H-P1, 42501).
- Yetki düzenleyicisine iki anahtar eklenecek; açıklamasında Üretim ve Cari görüntüleme gerekliliği yazılır (230 E2–E4 kalıbı).
- Yetkisiz kullanıcı sekmeyi görmez; doğrudan adresle açarsa "yetkiniz yok" (42501) — boş liste gösterilmez.

## 3. Ekranlar

### S1 — Çalışan ücretlendirme sınıfları

- Liste (`stk2_calisan_siniflari(false)`): çalışan adı, sınıf (Fason / Parça başı / Maaşlı bölüm), bölüm adı (maaşlıda), tanım tarihi,
  gerekçe. "Geçmişi göster" (`p_gecmis = true`): geçersiz kılınan satırlar, geçersiz kılma tarihi ve gerekçesi; zincir sırasıyla.
- **Tanımla** (`stk2_calisan_sinif_tanimla`): çalışan (Personel / Fason cariler), sınıf, maaşlı ise bölüm (Tanımlar'daki bölümlerden,
  kimlikle). Geçerli sınıf varsa düğme "Değiştir" olur: ekranın gördüğü sınıf kimliği `onceki_id` olarak gider + gerekçe zorunlu.
- **Kaldır** (`stk2_calisan_sinif_kaldir`): gerekçe zorunlu.
- Uyarı metni (değiştir / kaldır panelinde): "Değişiklik yalnız bundan sonraki teslimleri etkiler; geçmiş teslimlerin sınıfı değişmez."
- Bayat ekran (başkası arada değiştirdi) → M2434: "Bu çalışanın sınıfı siz bakarken değişti — liste yenilendi, yeniden seçin."

### S2 — Bölüm–proses bağları (ÇOKLU)

- Liste (`stk2_bolum_prosesleri(false)`) iki görünüm: **prosese göre** (proses → bağlı bölümler, birden çok olabilir) ve **bölüme göre**.
  Proses adı kimlikten okunur; ad eşlemesi yok.
- **Bağla** (`stk2_bolum_proses_bagla`): bölüm + adım türü + proses (kimlikli seçici), isteğe bağlı gerekçe. Aynı çift zaten bağlıysa
  M2438 "zaten bağlı". Bağ değişikliği = **kaldır + bağla** (iki ayrı işlem, ikisi de geçmişte).
- **Kaldır** (`stk2_bolum_proses_kaldir`): gerekçe zorunlu; başkası önce kaldırdıysa M2434.
- Açıklama metni: "Bir proses birden çok bölümde yapılabilir. Bağ, maaşlı bölüm çalışanının teslimini o bölümün işi olarak tanımak için
  kullanılır; parça başı çalışanın sınıfını değiştirmez. Değişiklik geçmiş teslimleri değiştirmez."
- Geçmiş görünümü (`p_gecmis = true`).

### S3 — Doğrulama bekleyen kayıtlar (eski ve belirsiz)

- Liste (`stk2_iscilik_sinif_bekleyenler(kişi?)`), çalışana göre süzülebilir. Sütunlar: teslim zamanı, çalışan, üretim / ürün, proses,
  iş rolü (fason / personel), miktar + birim (yoksa "birim doğrulanmamış"), **neden** (sunucu metni), teslimde sabitlenen sınıf (varsa).
- Nedenler ve ekrandaki anlamı:
  - `sinif_dogrulanmamis` — "Eski kayıt (sınıf ve birim teslimde sabitlenmemiş)".
  - `sinif_tanimsiz` — "Teslim anında çalışanın sınıfı tanımsızdı".
  - `celiski_fason_rol` — "İş rolü ile çalışan sınıfı çelişiyor".
  - `celiski_bolum_proses` — "Maaşlı bölüm çalışanının bölümü, prosesin bağlı olduğu bölümler arasında değil".
  - `bolum_proses_tanimsiz` — "Maaşlı bölüm çalışanı, hiçbir bölüme bağlanmamış proseste çalıştı".
  - `birim_tanimsiz` — "Birim / miktar adımı teslimde sabitlenmemiş".
- **"Bugün" bilgisi ayrı kutuda, açık etiketle:** "Bugünkü sınıf / bölüm / prosesin bugünkü bölümleri / bugünkü birim ve adım — YALNIZ
  BİLGİ; teslim anındaki değer değildir, kendiliğinden yazılmaz." (`bugunku_*` alanları.) Teslim anındaki iş bağlamı (ekteki
  `proses_bolumleri`) ayrıca gösterilir — ayrıntı okuma ucu gerekirse eklenecek (açık nokta §10).
- **Doğrula paneli** (`stk2_iscilik_sinif_dogrula`), tek kayıt: yalnız BOŞ alanlar düzenlenebilir; dolu (teslimde sabit) alanlar kilitli
  gösterilir. Eski kayıtta sınıf + birim + adım birlikte zorunlu. Maaşlıda bölüm zorunlu. Rol kuralı ekranda da süzülür (fason işte yalnız
  Fason; personel işte Parça başı / Maaşlı) ama karar sunucudadır (M2438). Adım, teslim adedinin katı değilse M2436 iletisi gösterilir.
  Gerekçe zorunlu.
- Uyarı (onay penceresi): "Doğrulanan kayıt normal yolla değiştirilemez. Yanlış doğrulamanın gerekçeli düzeltme yolu ileride ayrıca
  tanımlanacak (şu an yok)." — Kullanıcı (3. tur): "“tek seferlik” geri dönülmez hata anlamına gelmesin." Bu yüzden metin "bir kez /
  geri alınamaz" DEMEZ; "normal yolla değişmez; düzeltme yolu ileride" der.
- Toplu doğrulama düğmesi YOK (tahmin yasağı; tek tek, gerekçeli).

### T1 — Hakediş adayları (taslak hazırlama girişi)

- Üst: çalışan seçimi, dönem (başlangıç / bitiş; haftalık / aylık hızlı seçim — K-H2), "Taslak aç" (`stk2_hakedis_taslak_ac`).
- Liste (`stk2_hakedis_adaylari(kişi, baş, bit)`), iki bölüm: **dönem içi** ve **önceki dönemden bekleyen** (`donem_ici = false`, ayrı
  işaretli).
- Sütunlar: teslim zamanı / günü (İstanbul), sipariş no, ürün, proses, adım türü, tamir / telafi işareti, iş rolü, ücret sınıfı,
  **miktar + birim**: teslim / taslakta / kesin / bekleyen; **tutar**: birim ücret, kaynak tutar, ayrılmış tutar, kalan tutar; alınabilir
  mi + neden.
- Alınamayan satırlar gizlenmez, nedenle gri gösterilir (`alinabilir = false`). Örnekler: "maaşlı bölüm işi — bu hakedişe girmez",
  "ücretsiz — kapandı", "eski kayıt — açık doğrulama gerekir" (sınıf yöneticisine yönlendiren bağlantı; hazırlayıcı doğrulayamaz).
- **Bekleyen = 0 ama kalan tutar = 0 ve durum `sabit`** olan kayıt (bütün adet paylaşıldı): "tamamı taslaklarda" yazar; "ücretsiz" yazmaz.

### T2 — Kısmi pay (satır ekle)

- Her alınabilir aday satırında miktar alanı (varsayılan BOŞ — K-H8) + "Kalanın tamamı" düğmesi (bekleyen miktarı alana yazar; kayıt
  yapmaz).
- Miktar yazıldıkça (ya da düğmeyle) **önizleme** (`stk2_hakedis_onizle`, yazmaz): miktar + birim, birim ücret, **bu payın tutarı**,
  son parça mı, sınırlandı mı, bekleyen önce → sonra, **kaynak tutar, ayrılmış tutar, kalan tutar önce → sonra**, `sifir_tutar_nedeni`.
- Miktar adımın katı değilse sunucu iletisi (M2436, "en yakın geçerli değerler a / b") alanın altında; ekran yuvarlamaz.
- Bekleyeni aşan miktar: önizleme `alinabilir = false, neden = bekleyeni_asiyor` → düğme kapalı, bekleyen gösterilir.
- **Ekle** (`stk2_hakedis_satir_ekle`): taslağın görülen sürümüyle; dönem dışı kayıtta "dönem dışı gerekçesi" alanı zorunlu (M2435).
  Dönüş tutar taşımaz; ekran satırı ve özeti ayrıntı ucundan yeniden okur.
- Son parça açıklaması (bilgi): "Bu pay kaydın son kısmı — kaynak tutardan kalan kuruşu alır."

### T3 — Taslak (liste + ayrıntı + gözden geçirme)

- Liste (`stk2_hakedis_taslaklari(kişi?, iptal?)`): çalışan, dönem, durum, satır sayısı, toplam miktar, toplam tutar, dönem dışı satır
  sayısı, **"değişti — yeniden gözden geçirin"** işareti ve nedeni, "ben hazırladım" işareti. İptaller ayrı süzgeçle.
- Ayrıntı (`stk2_hakedis_ayrinti`): başlık + satırlar (etkin ve çıkmış ayrı bölümde) + iz. Satır sütunları: kayıt (sipariş, ürün, proses,
  teslim zamanı), **miktar + birim**, birim ücret, **bu payın tutarı**, **kaynak adet / kaynak tutar**, son parça, sınırlandı, sıfır tutar
  nedeni, dönem dışı + gerekçesi, durum (geçerli / çıkarıldı / düştü / taslak iptal) + çıkış gerekçesi.
- **Çıkar** (`stk2_hakedis_satir_cikar`): gerekçe zorunlu; miktar serbest kalır (aday listesinde bekleyen artar).
- **Gözden geçirdim** (`stk2_hakedis_gozden_gecir`): yalnız "değişti" işaretli taslakta; düşen satırlar adıyla listelenir.
- Miktar değişikliği = çıkar + yeniden ekle (ikisi de izde); "düzenle" düğmesi YOK.
- Onay / kesinleştirme / cari düğmesi YOK (dilim 3).

### T4 — Taslak iptali

- `stk2_hakedis_taslak_iptal`: gerekçe zorunlu; onay penceresi: "Taslak iptal edilir, bütün satırların miktarı serbest kalır; geçmiş
  saklanır (fiziksel silme yok — K-H4)." İptal edilmiş taslak salt okunur gösterilir.

### B — Belirsiz işlem (bütün yazma uçları)

- Her yazma isteğinin `istek` kimliği ve yükü gönderimden ÖNCE yerel belirsiz kayda yazılır. Yanıt gelmezse şerit: "İşlem sonucu
  bilinmiyor — Sonucu doğrula".
- "Sonucu doğrula": önce `stk2_hakedis_istek_sonuc(istek)` (yalnız hazırla yetkisi; sınıf uçları için aynı istek + aynı yükü yeniden
  gönderme — istek defteri ilk sonucu döndürür, farklı içerik M2426). İşlendiyse sonuç gösterilir ve kayıt temizlenir; işlenmediyse
  (null) AYNI istek ve AYNI yük yeniden gönderilir.
- Belirsiz kayıt dururken o ekran grubunun BÜTÜN yazma düğmeleri kapalı; başka bir yazma bu kaydı EZEMEZ (230 kalıbı). Kodlu ret ya da
  başarı temizler.
- **Anahtar seçimi (K-H7, ekran turunda kesinleşecek):** hakediş taslağı (T1–T4) için ayrı anahtar, sınıf yönetimi (S1–S3) için ayrı
  anahtar — önerim; gerekçe: iki ayrı yetki, iki ayrı istek defteri. Ücret ekranlarının (230) anahtarıyla ortak DEĞİL.
- Çevrimdışıyken "Sonucu doğrula" istek göndermez (§1.6).
- İki sekme: aynı anahtarı paylaşan iki sekmede belirsiz kayıt birinde oluşursa diğeri de yazma düğmelerini kapatır (depolama olayı);
  ölçülecek (§9 H2E-B3).

## 4. Akış (kısa)

1. Sınıf yöneticisi: S2 bağları ve S1 sınıfları tanımlar (bir kez değil; değiştikçe). Geçmiş teslimler değişmez.
2. Teslimler olur; sunucu sınıfı + iş bağlamını + birimi teslimde sabitler. Belirsiz ya da eski kayıtlar S3'e düşer.
3. Sınıf yöneticisi S3'te belirsizleri tek tek, gerekçeyle doğrular (bugünkü değerler yalnız bilgi).
4. Hazırlayıcı T1'de çalışan + dönem seçer, taslak açar; T2'de satır satır miktar girer / "kalanın tamamı", önizler, ekler.
5. T3'te gözden geçirir, gerekirse çıkarır; teslim geri alınırsa taslak "değişti" olur → gözden geçirir.
6. Gerekirse T4 ile iptal eder. Onay / cari YOK (dilim 3).

## 5. Gösterim örnekleri (sunucu ölçümünden; H-Y1, H-Y6)

| Durum | Miktar | Kaynak | Ayrılmış (önce) | Bu pay | Kalan (sonra) | Etiket |
|---|---|---|---|---|---|---|
| 3 × 1,005; ilk ara pay | 1 Çift | 3,02 | 0,00 | 1,01 | 2,01 | — |
| aynı kayıt, son pay | 1 Çift | 3,02 | 2,02 | 1,00 | 0,00 | son parça |
| 4 × 0,0055; üçüncü pay | 1 Çift | 0,02 | 0,02 | 0,00 | 0,00 | sınırlandı + "kuruş kalanı" (ücretsiz DEĞİL) |
| aynı kayıt, son pay | 1 Çift | 0,02 | 0,02 | 0,00 | 0,00 | son parça + "kuruş kalanı" |

## 6. Ekranın kullanacağı alanlar (sunucuda VAR; 3. turda eklenenler işaretli)

| Uç | Alanlar |
|---|---|
| `stk2_hakedis_adaylari` | `adet`, `taslakta`, `kesin`, `bekleyen`, `birim_ucret`, `tutar` (kaynak), **`ayrilan_tutar`**, **`kalan_tutar`**, `birim_id`, `birim_ad`, `miktar_adim`, `ucret_sinifi`, `durum`, `donem_ici`, `alinabilir`, `neden`, `neden_metni` |
| `stk2_hakedis_onizle` | `miktar`, `birim_ucret`, `tutar`, `son_parca`, `sinirlandi`, `bekleyen_once/sonra`, **`kaynak_tutar`**, **`ayrilan_tutar`**, **`kalan_tutar_once/sonra`**, **`sifir_tutar_nedeni`**, `birim_id`, `birim_ad`, `miktar_adim`, `ucret_sinifi`; alınamazsa `neden` (+ `bekleyen`, tutar alanları) |
| `stk2_hakedis_ayrinti` satırı | `miktar`, `birim_ucret`, `tutar`, `son_parca`, `sinirlandi`, **`kaynak_adet`**, **`kaynak_tutar`**, **`sifir_tutar_nedeni`**, `birim_id`, **`birim_ad`**, `miktar_adim`, `ucret_sinifi`, `donem_disi(_gerekce)`, `durum`, `cikis_gerekce` |
| `stk2_iscilik_sinif_bekleyenler` | `neden`, `neden_metni`, `sinif`, `birim_id`, `miktar_adim`, `bugunku_sinif`, `bugunku_bolum_id`, **`bugunku_proses_bolumleri`** (dizi), `bugunku_birim_id`, `bugunku_miktar_adim` |
| `stk2_bolum_prosesleri` | `bolum_id/ad`, `adim_turu`, `proses_id/ad`, `gerekce`, `gecerli`, geçersiz kılma tarihi / gerekçesi (3. turda `onceki_id` YOK) |

## 7. Ekran durum kuralları (yanlış sınıflamayı önlemek için)

| Sunucu verisi | Ekran |
|---|---|
| `durum = 'ucretsiz'`, `neden = 'ucretsiz'` | "Ücretsiz iş — kapandı (hakedişe girmez)" |
| `tutar = 0`, `sifir_tutar_nedeni = 'kurus_kalan_sifir'` | "0,00 ₺ — kuruş kalanı" — ücretsiz etiketi / süzgeci YOK |
| `sinirlandi = true` | "kalanla sınırlandı" işareti (tutar yuvarlanmış değerden küçük) |
| `bekleyen = 0`, `kalan_tutar = 0`, `durum = 'sabit'` | "tamamı taslaklarda" |
| `neden = 'maasli_bolum'` | "Maaşlı bölüm işi — bu hakedişe girmez" |
| `neden ∈ {sinif_dogrulanmamis, sinif_tanimsiz, celiski_*, bolum_proses_tanimsiz, birim_tanimsiz}` | "Açık doğrulama gerekir" + sınıf yöneticisine bağlantı |

## 8. Hata kodu → ekran iletisi

| Kod | Anlam | Ekran davranışı |
|---|---|---|
| 42501 | Yetki yok | "Yetkiniz yok" — boş liste gösterilmez |
| M2420 | Yük / alan hatası | Alanın altında sunucu metni |
| M2424 | Gerekçe zorunlu | Gerekçe alanı kırmızı |
| M2425 | Doğrudan yazma | Ekran yolunda olmamalı — "beklenmeyen" şeridi |
| M2426 | Aynı istek farklı içerik | Belirsiz kayıt bozuk — kaydı göster, kullanıcıya sor (sessiz silme yok) |
| M2430 | Uygun değil (iptal / tanımsız / çakışmalı / ücretsiz) | Neden metni |
| M2431 | Sınıf doğrulanmamış / belirsiz / maaşlı | Neden metni + S3 bağlantısı |
| M2432 | Miktar (≤ 0, bekleyeni aşıyor) | Alanın altında |
| M2433 | Bulunamadı / iptal / geçerli değil | Listeyi yenile |
| M2434 | Bayat (sürüm, sınıf, bağ) | "Siz bakarken değişti — yenilendi" + yeniden yükle |
| M2435 | Dönem dışı gerekçesi | Gerekçe alanını aç |
| M2436 | Birim tanımsız / adım uyumsuz | Sunucu metni (en yakın geçerli değerler) |
| M2437 | Kaynak aşımı / taslak dışı başlık / para kuralı yok | "Beklenmeyen" — denetim gerekir |
| M2438 | Sınıf–rol çelişkisi, bölüm / proses yok, değişiklik yok, zaten bağlı | Sunucu metni |
| M2439 | Doğrulanmış (normal yolla değişmez) / dolu alan | Sunucu metni; "düzeltme yolu ileride" |

Kodlu ret belirsiz kaydı temizler; kodsuz hata / zaman aşımı temizlemez.

## 9. Kabul ölçütleri (ekran turunda; hepsi gerçek PG + Chromium)

| # | Ölçüt |
|---|---|
| H2E-Y1 | Sınıf yöneticisi T1–T4'ü göremez / açamaz; hazırlayıcı S1–S3'ü göremez; yetkisiz doğrudan adres 42501 iletisi. |
| H2E-Y2 | Yetki düzenleyicisinde iki anahtar + Üretim / Cari görüntüleme açıklaması; Yönetici olmayan yetkili kullanıcıyla uçtan uca. |
| H2E-S1 | Sınıf tanımla / değiştir / kaldır; değiştirmede bayat ekran M2434 iletisi; geçmiş görünümü. |
| H2E-S2 | Bir prosese iki bölüm bağlanır, ikisi listede; aynı çift ikinci kez M2438 iletisi; kaldır + bağla geçmişte iki satır. |
| H2E-S3 | Bekleyenlerde her neden doğru metinle; "bugün" kutusu ayrı etiketli; dolu alan kilitli; doğrulama sonrası satır listeden düşer; doğrulanmış kayda ikinci doğrulama M2439 iletisi "normal yolla değişmez; düzeltme yolu ileride". |
| H2E-A1 | Aday satırında miktar + birim, kaynak / ayrılmış / kalan tutar sunucu değerleriyle aynı (DOM ↔ uç karşılaştırması). |
| H2E-A2 | Alınamayan satır gizlenmez; maaşlı / belirsiz / ücretsiz ayrı metinle. |
| H2E-P1 | "Kalanın tamamı" yalnız alanı doldurur (ağda yazma yok); önizleme kaynak / ayrılmış / kalan önce → sonra; son parça işareti. |
| H2E-P2 | Adım katı olmayan miktar M2436 metni; ekran yuvarlamaz. |
| H2E-P3 | 0,0055 fikstüründe üçüncü / dördüncü pay "kuruş kalanı" gösterir, **"Ücretsiz" etiketi ve süzgeci yok**; sınırlandı işareti. |
| H2E-T1 | Taslak aç → ekle → çıkar (gerekçe) → yeniden ekle; liste toplamları ayrıntıyla aynı; çıkmış satırlar ayrı bölümde. |
| H2E-T2 | Teslim geri alınınca taslak "değişti" işareti + düşen satır; "Gözden geçirdim" işareti kaldırır. |
| H2E-T3 | Taslak iptali (gerekçe): satırlar serbest, aday bekleyeni artar; iptal salt okunur. |
| H2E-B1 | Yanıt kaybı (ekle, çıkar, iptal, sınıf tanımla, bağla, doğrula): belirsiz şerit; "Sonucu doğrula" çift kayıt üretmez. |
| H2E-B2 | Belirsiz kayıt dururken başka yazma düğmeleri kapalı; kayıt ezilmez; sayfa yenilemede korunur. |
| H2E-B3 | İki sekme aynı anahtar: birinde belirsiz → diğeri yazma kapatır; iki cihaz aynı taslağa ekler → biri M2434, toplam bekleyeni aşmaz. |
| H2E-C1 | Çevrimdışı: bütün yazma ve "Sonucu doğrula" kapalı, istek yok, belirsiz kayıt değişmez. |
| H2E-K1 | Ekran yolları boyunca `stk2_a4h_denetim_v` 0 satır; cari / mali fiş / stok değişmez. |
| H2E-K2 | `./yap.sh` denetimleri temiz, `./test/kosu.sh` senaryoları AYNI; a4h 89/0 ve a4 115/0 yeniden. |

## 10. Açık noktalar (ekran turundan önce) — 4. turda (14 Aralık) durumları

- ~~S3'te teslim anındaki iş bağlamı için okuma ucu yok.~~ **Kapandı (sunucu `b560e806`):** bekleyenler `teslim_proses_bolumleri`,
  `teslim_calisan_sinif`, `teslim_calisan_bolum_id` döndürür; yeni `stk2_iscilik_sinif_ayrinti` (teslim / bugün ayrı; tutar yok). Ekranda
  TESLİM ANI ve ayrı "BUGÜN — YALNIZ BİLGİ" kutuları (H2E-S2, S4).
- ~~Belirsiz işlem anahtarları.~~ **Kapandı (kullanıcı kararı: iki ayrı anahtar):** taslak / sınıf ayrı (H2E-K5). Asıl kayıt IndexedDB'de
  (localStorage sekmeler arası tek sıra vermiyor — ölçüm: 200'de 19 çift alma; IndexedDB 0). Uygulama raporu A4-2-RAPOR §00.2.
- Aday listesinde sayfalama: **AÇIK** (canlı hacim ölçülmedi).
- ~~Maaşlı doğrulamada bölümün bağlamda olması şart değil.~~ **Kapandı (kullanıcı kararı):** normalde yalnız teslim bağlamından; bağlam
  eksik / yanlışsa yalnız sınıf yönetimi yetkisiyle, ayrı zorunlu gerekçe ve ayrı ekleme-yalnız izle (`stk2_iscilik_sinif_istisna`);
  teslim anlık kaydı değişmez (H-P13, H-P14, H2E-S5–S7).

## 11. Bu belgenin durumu

1. sürüm belge; **4. turda (14 Aralık) ekranlar yalnız yerelde uygulandı** (dal `claude/model2-yerel`, istemci 1.744.915,
`src/159-stk2-hakedis.jsx`). Ekran sınaması `test/model2/a4h-ekran.js` 42/0; ölçüt eşlemesi ve **ekrandan ölçülmeyen §9 ölçütleri**
(sınıf tanımla/değiştir ekrandan, M2436 iletisi, çıkar → yeniden ekle, her yazma türünde yanıt kaybı, M2439 ekran iletisi) A4-2-RAPOR §00.5'te.
Sunucu ölçümü (94/0) ile ekran ölçümü ayrı tutulur. A4'ün tamamı ve dilim 2 kabul edilmedi — son kabul kullanıcıda, ekran akışıyla birlikte.
Dilim 3, ücret taşıma, canlı, main, yayın YOK.

## 12. 5. tur (14 Aralık) — 4. turda ölçülmeyen ekran ölçütleri

4. turdaki "ekrandan ölçülmeyenler" listesinin (A4-2-RAPOR §00.5) bu turda EKRANDAN ölçülenleri (`a4h-ekran.js` grup E, 16 ✓ / 0 ✗;
tam koşu 57 ✓ / 0 ✗): sınıf tanımla / değiştir / kaldır ve bayat ekran M2434 (H2E-E1–E4) · adım katı olmayan miktar M2436 (E9) ·
satır çıkar → yeniden ekle (E13–E14) · ikinci doğrulama M2439 (E5; form açıkken başka oturum doğruladı) · yanıt kaybı satır ekle (E10–E12)
ve doğrulama (E6–E8): aynı kimlikle tek işlem; ayrıca yetkisi sonradan kaldırılan kullanıcının "Sonucu doğrula"sı kaydı silmez.
Hâlâ ölçülmeyen: aday listesinde sayfalama / canlı hacim; yanıt kaybı çıkar / iptal / gözden geçir / sınıf tanımla için ayrıca koşulmadı
(aynı ortak kanca; çıkarım). Açık iş listesi: A4-2-RAPOR §000.5.

## 13. YEREL KABUL KAYDI (14 Aralık 2026)

Bu belgenin ekran kapsamı, 231 §16'daki 2. dilim yerel kabulünün parçası olarak **yerelde kabul edildi** (kullanıcı: "Bu kabul yalnız
hakediş taslağı ve ücretlendirme sınıflarını kapsar; kesin borç, ödeme veya canlı kullanım onayı değildir."). §12'deki "hâlâ ölçülmeyen"
satırları ve sayfalama açık listede kalır; kabul onları tamamlanmış saymaz. Onay → mali fiş → cari ekranı: 233 (belge, kod yok).
