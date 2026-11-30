# 82 · YAYIN ONAY PAKETİ — istemci 1.744.71 + Paket S / Y / R sürüm 9 (30 Kasım)

Bu belge yalnız **onay için sunulur**. Canlıya yazma, veri doldurma, `main`e birleştirme, dağıtım ve `surum.json` değişikliği
YAPILMADI; her biri ayrı ve açık onayınızı bekler. Geliştirme 1.744.71 (`2c60760`) ve Paket R sürüm 9 üzerinde SABİTLENDİ: bu paketten
sonra yeni özellik eklenmedi; aşağıdaki doğrulamalar bu kesin dosyalarla yapıldı. Ayrıntılı adım tablosu ve geri dönüş sırası
`79-MAMUL-KIMLIK-KAPSAM-VE-YAYIN-PLANI.md` B bölümündedir; bu belge onların özeti ve onay listesidir.

---

## 1 · Kesin commitler

| Ne | Dal | Commit |
|---|---|---|
| Yayın adayı istemci **1.744.71** | `claude/istemci-kimlik` | `2c60760` |
| Geri dönüş istemcisi **1.744.72** (1.744.48'in kodu; `main`den yalnız `src/015-sabitler.jsx` + üretilen `src/.satir-haritasi.json` ile ayrılır) | `claude/geri-donus-1744-63` | `5d734fe` |
| Bugün yayında olan istemci 1.744.48 (karşılaştırma) | `main` | `5937c33` |
| Sunucu paketleri (S, Y, R sürüm 9), sınamalar, sonuçlar, bu belge | `claude/paket-r-recete` | bu belgeyi taşıyan commit (raporda) |

## 2 · Dosya özetleri (SHA-256)

Kurulumdan önce elinizdeki dosyanın özeti buradakiyle AYNI olmalı (adım 1). Aynı değilse DURUN.

| Dosya | SHA-256 |
|---|---|
| `atolye-erp-v1.744.71.html` | `14203f92a718714a32f3687b1b4cfd7edae0bd44ff659672242320952d46cd85` |
| `atolye-erp-v1.744.72.html` | `3061bd72d8c1a76a63686b3989b4a24f42802099d35bc995c752a39c90367dd0` |
| `atolye-erp-v1.744.48.html` (yayındaki) | `9a3d8786e4e659e884bd2f5f6417fa1f791cbc2f2475de54ff741a314276723d` |
| `80-canli-kimliksiz-emir-salt-okur.sql` (ön sayım) | `17976378c37806bb14309fc6baef76531c85db31e8c7751ad5133ea609c2da9e` |
| `71-s-uygula.sql` | `000ab0303ba6864cd06bb5f45d86fda5cc0cceb7442e5fb3f76544e0faecf5d7` |
| `71-s-geri-al.sql` | `5fde46a1abe9724b0f6bb1125610f91e2b1771bf180925a9380acff1452fb843` |
| `71-s-durum-salt-okur.sql` | `0512caec334715df6ac4c05c56c8444eade8ad47a4c6c65b6c8287a6a663e134` |
| `71-s-doldur.sql` (veri yazar — AYRI onay; bu pakette çalıştırılmaz) | `6d08a0e8271df465a6d5a86b94f3708966425f5ea6243cf78e79607f8fdb3f20` |
| `73-y-uygula.sql` | `0018bca831358d80903814c36a13ba3428728677ce7c5678524272c59b480820` |
| `73-y-geri-al.sql` | `a5a17ea79a7463eefcb5fe9c41e2c2873e134d6978dc295fbbc1ee4581d322f4` |
| `73-y-durum-salt-okur.sql` | `f954ea536d67912670e7f11db6485b29b941a206168ca68097fcbab03eb8012a` |
| `78-r-uygula.sql` (sürüm 9) | `95513c7026833ab42b9aacd8d2f9773084bfc7097fc2b23a0ea1e4104d7ffc34` |
| `78-r-geri-al.sql` | `d2af0f9836cb4707ffaa4155983ee8d6741daafab7434c60c50b0f4345d67328` |
| `78-r-durum-salt-okur.sql` | `de311258d2440c87f327a717bdbe0b80bdfa19da7bd24d0d33b8c1213925365d` |
| `78-r-durdur.sql` (geri dönüş G2) | `d727d2d5044c0bf7a73c475c9262f28737f82db318bdd8d853379ec9cb6463aa` |
| `78-r-surdur.sql` (G2'den vazgeçme) | `05e4b1795d5cc7d673a7164b324673426ebac4f4b477f3842870ea5eb4067c2a` |
| `78-r-gecis-salt-okur.sql` (G3 yardımcı gözlem) | `c972227ac4880eafc15bc6fd9c7ccdb5ba1715328e873d66e6c732f30caec658` |

## 3 · Geçen kontroller (bu kesin dosyalarla; yerel PostgreSQL / yerel Supabase — canlı DEĞİL)

Tam takım: `test/inceleme/sonuc-tam-takim-20261130/` (her istemci kendi klasöründe, kendi özel /tmp'siyle; başlıkta sürüm, commit, HTML ve
sınanan `test.html` SHA-256).

| Kontrol | Sonuç |
|---|---|
| Senaryo takımı, aday 1.744.71 | 275 / 275 AYNI |
| Senaryo takımı, geri dönüş 1.744.72 | 274 / 274 AYNI |
| Birim testleri (iki istemci) | geçti; `birim-surum-temizle` için bkz. "Düzenek hatası" |
| Paket Y sunucu · Paket R satır kuralları · Paket S sunucu | 38/38 · 149/149 · 30/30 |
| Teslim beden + kısmi teslim (teslim denetimi AÇIK) | 64/64 (sürüm 8'de 46/64) |
| Yetki matrisi | 448 uyumlu, 0 açık |
| **API, teslim denetimi AÇIK, gerçek giriş** (`r-api-teslim-sina.sh`) | 29/29 — tam / kısmi / karma tüketim, 8 hatalı istek KR093 (hiçbir şey yazılmadı), 11 fişin API iptali → miktarlar başlangıçta, ikinci iptal etkisiz |
| API, teslim denetimi KAPALI (`r-api-sina.sh`; satır kurallarını serbest miktarla sınar, teslim denetimini bilerek kapatır) | 60/60 — teslim kuralının kanıtı DEĞİL; ayrı tutulur |
| Aday ekran sınamaları (17: kısmi teslim 8/8, teslim × beden 5/5, emir zinciri 8/8, reçete zinciri 12/12, personel akışı 118/118, kasa 29, cari virman 29, …) | hepsi 0 kaldı |
| Eski yayın 1.744.48 ve geri dönüş 1.744.72 ekran sınamaları (5'er) | hepsi geçti |
| Durdurma kipi açıkken 1.744.72 ve 1.744.48 teslimi | 3/3 · 3/3 |
| Kurulum / geri alma LF ve CRLF yapıştırma (4 sıra) · sürüm 8 → 9 yükseltme | `fis_kes` her durumda özgün hâline döndü · çağrı çiftlenmedi |
| HTTPS kökeni, yerel depo geri konmadan: `mamul-renk-kodlu` | 11/11 AYNI |
| "Önce" kanıtı: eski kodla kısmi teslim ekranı | 2/8 (beklenen: eski hata — iki kısmi teslim toplamı tam teslimden az) |

## 4 · Açıklanan farklar ve düzenek hatası (geçen kontrollerden AYRI)

- **Düzenek hatası — `birim-surum-temizle` (uygulama dışı):** iki senaryo takımı bu tek hatayla "DAVRANIŞ DEĞİŞTİ" bitti. Test geçici bir
  git deposunda commit atıyor; commit imzalama aracı istemciye özel /tmp içinden imza tamponunu okuyamadı. Aynı commitlerde, imzalama aracı
  erişilebilir ortamda (gerçek /tmp): aday `2c60760` çıkış 0, geri dönüş `5d734fe` çıkış 0 (17 ✓). Düzenek düzeltildi (`tam-takim-ayri.sh`:
  özel /tmp /tmp dışında, TMPDIR + imzalama aracı bağlantısı; yalıtım korunur) ve özel /tmp içinde de çıkış 0 doğrulandı. Düzeltilmiş
  betikle tam takım YENİDEN KOŞULMADI (gerekçesiz tekrar yapılmadı).
- **K9 (`tanim-is-sirasi`) — nedeni açıklanmış DÜZENEK farkı:** HTTPS + kalıcı depoda 11/11 koşuda aynı fark; yalnız yenilemeden hemen
  sonraki ARA ölçüm, son durum aynı. Eski düzenek yenilemede stok / cari verisini tohuma döndürüyor → açılış göçü yeniden çalışıp
  Tanımlar'ı yazıyor. Belirleyici ayırma yapıldı (tanı 81). Beklenen çıktı değiştirilmedi.
- **Açılış göçünün sıra kuyruğu dışındaki Tanımlar yazması (kayıt):** çakışma ve kayıp taban korumalarından geçtiği ölçüldü — K5–K8'de
  yazmadı, sunucuyu değiştirmedi, bekleyen kaydı silmedi (CAKISMA); K9'da başka cihazın eklediğini koruyarak birleştirdi
  (`sonuc-goc-tani-1.744.71/`). Senaryonun zorladığı sıra bu yazmayı kapsamaz.

## 5 · AÇIK BULGU — K1 (`tanim-is-sirasi`)

1.744.71 takım koşusunda (file://, yük altında) K1 `otomatik-once`: iki tanım işi de bırakıldığı hâlde Tanımlar yazması BAŞLAMADI
(iş günlüğü boş); bekleyen kayıt defterde, sunucu değişmedi, yerel değişiklik yerinde. **Nedeni belirlenemedi** — o koşunun istek günlüğü
ve depo dökümü yok. Sonraki 46 koşunun (tek 3, yük 8, HTTPS 11, kayıtlı file:// 24) AYNI çıkması kök neden kanıtı SAYILMADI; yeniden
üretilemedi diye KAPATILMADI. Yeniden çıkarsa `k1-yakala.sh` ilk farklı çıktıyı, iş bırakma işaretli istek günlüğünü ve depoyu korur;
sonraki denemeler onları ezmez.

Etki değerlendirmesi (gözlenene dayalı, neden değil): o koşuda veri kaybı ya da sessiz üzerine yazma görülmedi — yazma GİTMEDİ, kayıt
defterde kaldı. Gerçek cihazda karşılığı "bekleyen tanım kaydının gönderimi gecikir" olur; bekleyen şeridi ve "Yeniden dene" yolu aynıdır.
Yayın kararını bu açık bulguyu bilerek verin.

## 6 · Bilinen sınırlar (yayın notuna girer)

- Sunucu, istemcinin yazdığı teslim sonucunu (sağlam / tamir / hurda) ölçüt alır, verilen işle sınırlar; ustanın gerçekte getirdiğini bilemez.
- Ara proseste tüketim emrin tamamıyla yapılır (istemci kuralı).
- Listesiz ESKİ kalan işler (1.744.71 öncesi kısmi teslimden kalan): eski kural sürer — kalan teslimde hammadde düşülmez (eksik düşüm). Eski emirlere ek işlem yapılmadı.
- Kısmi teslimde elle verilen toplam, o anahtarın bedeni o teslimde olmasa da İLK teslimde tamamen düşülür (malzeme ustaya bütünüyle verildi).
- Aynı adlı iki kayıtta tüketim yükü adla gider, kararı sunucu reçeteden verir · reçete ölçü seçicisinde kayıt bazlı seçenek yok · mevcut reçete satırlarında mamul / hammadde kimliği yazılı değil (ad tek kayda çıkıyorsa sunucu çözer; çıkmıyorsa teslim KR089 ile durur) · reddedilen varyant satırı ekranda yenilenene kadar durur · reçete miktar kutusunda Enter ile kayıt sınamada tetiklenmedi.
- 1.744.71 durdurma kipindeki mesajı "durduruldu" demez ("sunucudaki denetim eski, gereken 9"); işlem durur.
- Kimliksiz açık üretim emirleri (ön sayım B / C) yeni istemcide teslimde DURUR (KR088) — adım 0 / 6.

## 7 · Kurulum sırası: S → Y → R → istemci (her adım AYRI ve AÇIK onayla)

Her adımda: SQL Editor'de dosyanın TAMAMI, bir kez Run · önce durum, sonra uygula, sonra yine durum · canlıda deneme teslimi / deneme
kaydı yok · G-25'e yazılmaz · mevcut emirler silinmez, değiştirilmez · 10001 ve deneme kartlarına dokunulmaz · B3b, B6, Y1 açık kalır.

| # | Adım | Kontrol (geçmezse DUR) | Durma koşulu / geri dönüş |
|---|---|---|---|
| 0 | **Ön sayım** — `80-canli-kimliksiz-emir-salt-okur.sql` (salt okur, paket gerektirmez) | Sonucu gönderin: 1. satır toplam / açık emir; 2–4 A / B / C; 99 B + C. **Okuma:** sorgu yalnız kimlik ALANLARININ doluluğunu ve adın tek kayda çıkıp çıkmadığını sayar; kimliklerin geçerliliğini (kaydın var / aktif olması, adla uyuşması) ve teslimin öteki koşullarını (reçete, beden dağılımı, kısmi kalan) DOĞRULAMAZ. A = "kimlik alanları dolu" demektir, "yeni istemcide çalışır" DEĞİL (sorgu çıktısındaki 2. satır etiketi bu anlamda okunmalı; dosya inceleme için sunulduğu hâliyle değiştirilmedi) | Sonuç okunamazsa ya da dosya özeti farklıysa DUR. B + C > 0 ise 6. adımda karar gerekir |
| 1 | Hazırlık | Dosya özetleri §2 ile aynı; `71-s`, `73-y`, `78-r` durumları "KURULU DEĞİL"; güncel yedek | Özet farklı / bir paket zaten kurulu / yedek yok → DUR |
| 2 | **Paket S** — `71-s-uygula.sql` | `71-s-durum`: KURULU; yayındaki 1.744.48 ile gün içi işlemler ret almadan sürüyor | Kurulum hata verirse hiçbir şey değişmez (tek blok) → DUR. Ret görülürse `71-s-geri-al.sql` |
| 3 | **Paket Y** — `73-y-uygula.sql` | `73-y-durum`: KURULU | Hata → DUR. Sorun → `73-y-geri-al.sql` (R kuruluysa önce R geri alınır) |
| 4 | **Paket R sürüm 9** — `78-r-uygula.sql` | `78-r-durum`: GENEL KURULU; 8. satır "sürüm 9 · oturum açmış kullanıcı sorabilir: evet"; 9. satır "evet"; 7. satır 0 / 0 / 0; 10. satır kimliksiz emir sayısı | Önkoşul hatası ("Paket Y … ve Paket S … kurulu olmalı" ya da `fis_kes` / B4 yok) → hiçbir şey değişmez, DUR. Sorun → `78-r-geri-al.sql` |
| 5 | Gözlem (1.744.48 + S + Y + R, en az bir iş günü) | Durum sorguları aynı; reddedilen işlem yok; `80` yeniden (S yazdıkça B azalır) | Beklenmeyen ret → 4 → 3 → 2 sırasıyla geri alma |
| 6 | Kimliksiz emir kararı | `80` / 10. satır sıfır değilse karar: bekle / `71-s-doldur.sql` (AYRI onay, veri yazar) / istemciyi ertele | Karar verilmeden 7'ye geçilmez |
| 7 | **İstemci 1.744.71** — PR → `main` → `surum.json` 1.744.71 (depoda 1.744.71 ve 1.744.72 HTML'leri birlikte) | Açılışta sürüm 1.744.71; ilk reçete düzenlemesi, ilk sipariş, ilk üretim teslimi (tam ve — varsa — kısmi) izlenir; "İnceleme gerekiyor" şeridi boş | Paket R sürüm 9 kurulu değilse YAYINLANMAZ. Sorun → `surum.json` 1.744.72 (§8) |
| 8 | Gözlem (birkaç iş günü) | KR08x / KR09x retleri beklenen mi; sorgu 77 farkı 0 | 7'nin geri dönüşü; gerekirse §8 G1–G4 |
| 9 | Veri doldurma | — | AYRI onay, ayrı yedek; bu paketin kapsamı DIŞINDA |

## 8 · Geri dönüş 1.744.72 — bilinen hatalar ve üretim kullanımının sınırları

1.744.72 yayındaki 1.744.48'in kodudur; 1.744.49–1.744.71 arasındaki düzeltmeler ONDA YOKTUR. Geri dönüş yapılırsa şunlar AÇIKÇA geri gelir:

**A · Tanım eşitleme açığı** (bugün canlıda da var; düzeltmesi 1.744.71'de):
- Tanımlar sunucudan okunamadan açılan cihazda bekleyen tanım kaydı varsa, bağlantı gelince başka cihazın AYNI öğede yaptığı ad / kod
  değişikliği bu cihazın eski kopyasıyla SESSİZCE geri alınabilir (ölçüldü: yük altında 6 koşuda 2; çakışma şeridi çıkmaz).
- Bekleyen tanım değişikliği başka cihazınkiyle çakışırken otomatik tanım işi önce çalışırsa çakışma sorulmadan bu cihazın değeri yazılır.
- Bekleyen kaydın tabanı saklanamadıysa (1,5 MB üstü / depolama hatası) yenilemeden sonra ortak kayıttaki fark sessizce sunucudakiyle
  değiştirilir ve kayıt başarılı sayılıp silinir.
- Yalnız Tanımlar tek satırı; stok, fiş, hareket, cari etkilenmez.

**B · Kısmi teslim hatası** (1.744.48 davranışı; düzeltmesi 1.744.71 + Paket R sürüm 9):
- 1.744.72'de kısmi teslim edilen işin KALANI tesliminde HİÇBİR hammadde düşülmez: reçeteden hesaplanan malzeme eksik düşer (ölçüldü:
  40×5 + 41×5 işte iki kısmi teslim ASTAR/TABAN 15/5, tam teslim 25/10; karma işte 25/5 — eski kodla ekran sınaması 2/8).
- 1.744.71'in açtığı kalan işler de genel bayrağı taşır: 1.744.72 bunları teslim alırken hammadde DÜŞMEZ (elle verilen iki kez düşülmez,
  ama reçeteden düşülmesi gereken eksik kalır).
- Kısmi teslim edilen tamir işinin kalanında seçilen tamir malzemesi düşmez.
- 1.744.72 reçete bağı göndermediği için Paket R'nin teslim denetimi (beden dağılımı, kısmi kalan) bu istemcide UYGULANMAZ (eski yol).

**Geri dönüş sırasında üretim kullanımının sınırları:**
Eksik tüketimi not edip sonra düzeltmek yeterli güvence DEĞİLDİR. 1.744.72 kullanılırsa:
1. **Mevcut kısmi işlerin kalan teslimleri DURDURULUR:** daha önce kısmi teslim edilmiş bir işin kalanı (1.744.71'in ya da 1.744.48'in
   açtığı) 1.744.72 kullanılırken teslim ALINMAZ; iş ustada açık bekletilir, teslim yeniden 1.744.71 (ya da daha yüksek düzeltilmiş
   sürüm) ve Paket R sürüm 9 ile alınır. 1.744.72'de alınırsa reçeteden düşülmesi gereken malzeme düşmez ve bu sonradan otomatik düzelmez.
2. **Kısmi tamirlerin kalan teslimleri de DURDURULUR** (aynı gerekçe: seçilen tamir malzemesi düşmez).
3. **Yeni kısmi teslim yapılmaz:** 1.744.72'de iş yalnız BÜTÜN olarak teslim alınır; kısmi teslim yeni bir "kalan" doğurur ve 1. madde
   kapsamına girer.
4. Bu durdurma **yazılımla zorlanmaz:** 1.744.72 reçete bağı göndermediği için Paket R bu teslimleri tanımaz ve reddetmez. Kural
   işletme talimatıdır; geri dönüş başlamadan önce üretim sorumlularına iletilmeli, açık kalan işler (ekranda "ustada kaldı, açık iş")
   listelenip bekletilmelidir. Bu güvence yeterli görülmezse geri dönüş süresince üretim teslimi tümüyle durdurulur.
5. **Tanımlar açığı işletme önlemiyle kapanmaz:** Tanımlar'ı tek cihazdan değiştirmek, öteki açık cihazların OTOMATİK tanım yazmalarını
   (bekleyen kayıt yeniden gönderme, otomatik tanım işleri) engellemez; açık, 1.744.72 çalışan herhangi bir cihaz kaldıkça sürer. Etkisi
   Tanımlar tek satırıyla sınırlıdır (stok, fiş, hareket, cari etkilenmez). Geri dönüş süresi kısa tutulmalı; o süre içinde Tanımlar'da
   ad / kod değişikliği yapılmaması önerilir ama bu da otomatik yazmaları durdurmaz. Beklenmeyen ad / kod değişikliği görülürse günlükte
   "Tanımlar bulutla birleştirildi (bekleyen kayıt yeniden gönderme)" kayıtlarına bakılır ve düzeltme aday sürüme dönüşte yapılır.
6. Paket R'nin geri alınması gerekiyorsa yalnız `surum.json` YETMEZ: G1 `surum.json` → 1.744.72 · G2 `78-r-durdur.sql` (durdurma; KURULU —
   DURDURULDU) · G3 açık HER cihazda ekrandaki sürüm `v1.744.72` (kanıt yalnız ekrandaki sürüm; geçiş sorgusu yalnız yardımcı gözlem) ·
   G4 `78-r-geri-al.sql`. G2'den sonra 1.744.71'de kalan cihazda reçeteye bağlı tüketim DURUR (KR090; hiçbir şey yazılmaz).
7. Aday yeniden yayınlanacaksa numarası 1.744.72'den YÜKSEK olmalı (uygulama düşük numaraya dönmez) — yeni derleme demektir; §9.

## 9 · Kod ya da paket değişirse yenilenecek doğrulamalar

Bu paketteki sonuçlar YALNIZ §2'deki özetler için geçerlidir. Değişiklikte:

| Değişen | Yenilenecek |
|---|---|
| İstemci kaynağı (`src/`) — her değişiklik yeni sürüm numarası ve yeni HTML özeti demek | `./yap.sh` denetimleri; aday senaryo takımı (özel /tmp ile `tam-takim-ayri.sh`); aday ekran sınamalarının tamamı; değişen alana göre HTTPS / API sınaması; §2 özetleri ve 79 commit satırı |
| Yalnız `src/079-uretim-teslim.jsx` (teslim / tüketim) | yukarıdakiler + `ekran-kismi-teslim`, `ekran-teslim-beden`, `ekran-recete-zincir`, `ekran-emir-kimlik-zincir`, `r-api-teslim-sina` |
| Tanım yolu (030, 089–091, 100) | yukarıdakiler + `tanim-is-sirasi` (file:// ve HTTPS kalıcı depo), `k1-yakala`, `yazma-kapisi`, `ekran-tanim-tazele` |
| Paket R (`78-r-uret.py` → `78-r-*.sql`) | `r-teslim-beden-sina` (64), `r-sunucu-sina` (149), `r-api-teslim-sina` (açık, 29), `r-api-sina` (kapalı, 60), LF / CRLF kurulum-geri alma 4 sıra + yükseltme, durdurma kipi ile iki eski istemci, aday ekran zincirleri; istemcinin istediği sürüm numarası değişirse istemci de yeniden derlenir |
| Paket S ya da Y | `s-sunucu` / `y-sunucu`, Paket R kurulum önkoşulu, yetki matrisi, üç istemcili ekran regresyonu |
| Geri dönüş dalı (`015` dışında bir şey) | geri dönüş senaryo takımı, geri dönüş ekran sınamaları, durdurma kipinde teslim, §8'in yeniden değerlendirilmesi |
| Yalnız sınama düzeneği (`test/inceleme/*`) | değişen sınamanın kendisi; ürün sonuçları geçerli kalır |
| Hiçbir şey değişmedi | yeniden koşu GEREKMEZ (gerekçesiz tekrar yapılmaz) |

## 10 · Onayınızı bekleyenler (hiçbiri yapılmadı)

Adım 0 sonucunun gönderilmesi · S / Y / R'nin canlıya kurulması (ayrı ayrı) · kimliksiz emir kararı ve varsa `71-s-doldur.sql` ·
1.744.71 için PR, `main`e birleştirme ve `surum.json` · gerekirse geri dönüş G1–G4.
