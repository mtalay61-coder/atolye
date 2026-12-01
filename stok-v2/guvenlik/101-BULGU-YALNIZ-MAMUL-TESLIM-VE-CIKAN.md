# Bulgu — yalnız mamul yazan teslim ve üretim kartında "Çıkan 0" (1 Aralık 2026)

Kaynak: canlı salt okur sorgu 99 (Üretim 10001). Hiçbir canlı veri değiştirilmedi; paket kurulmadı; yayın yok.

## 1. İki ayrı sorun

| | Sorun | Durum |
|---|---|---|
| A | Üretim kartında tamamlanan prosesin hammadde tablosu sunucu fişli (ÜRT-…) teslimlerde **Çıkan 0 · eksik** gösteriyor. Veri doğru; yalnız gösterim. | Yerelde düzeltildi: istemci **1.744.92** (`claude/uretim-cikan`). Yayın yok. |
| B | Reçetede bu üretimin rengine / bedenine uyan satır yoksa teslim **yalnız mamul** yazar, hammadde düşmez; sunucu (R11) kabul eder. Meşru "tüketimsiz proses" ile **aynı yük**. | Yerelde yeniden üretildi. Reddetme ÖNERİLMEDİ (aşağıda §3). Canlı adaylar için salt okur tarama: **100**. |

## 2. A — gösterim hatası

**Neden (koddan):** `src/310-uretimkarti.jsx` `buProseseAitMi` hareketi `"<sipariş no>-<proses>"` **fiş numarasıyla** arıyordu. Tek fiş
defterinden (v1.733) beri numara `ÜRT-…`; satırın eski adı yalnız `uretimFisAdi`nda (079-uretim-teslim). Sonuç: hiçbir sunucu fişi
eşleşmez → Çıkan her zaman 0. Aynı kural 1.744.48'de de var (yeni değil).

Aynı fonksiyonda iki eski kusur daha çıktı (eski usul kayıtta, 1.744.90 ile ölçüldü):
- Çıkan **mutlak değerlerin toplamı**: 3 çıkış + 1 artan iadesi = 4 (doğrusu net 2).
- `-Giriş` (mamul girişi) satırı hammadde tablosuna **"Ekran Bot · Siyah 2"** diye giriyordu.

**Düzeltme (1.744.92):** üretim kimliği (`uretimId` = kart) + proses bağı (satır adı prosesin fiş ailesinden: taban, `-İade`,
`-EkMalzeme`; ad öneki çakışan başka proses ayrılır) · `-Giriş` / `-İşçilik` / kartın kendi ürünü hariç · **iptal satır sayılmaz** ·
Çıkan net. `uretimId` taşımayan eski kayıtlarda yalnız ad yeterli (eski üretimlerin detayı kaybolmasın).
Tablo boşsa iki ayrı ileti: "Güncel reçetede bu proses için N satır var ama hiçbiri bu üretimin rengine / bedenine uymuyor — teslimde
hammadde düşülmedi … teslim anındaki reçete farklı olabilir" (uyarı rengi) ↔ "Güncel reçetede bu proses için hammadde tanımlı değil".

**Ekran sınaması** `test/inceleme/ekran-uretim-cikan.js` (yerel PostgreSQL, şablon `b12_vosyr11` = S+Y+R11, gerçek teslim / geri al düğmeleri):

| Adım | 1.744.90 (`ONCE-…-1.744.90.txt`) | 1.744.92 |
|---|---|---|
| UT tam teslim (Siyah 40×1 41×1, beklenen 2) | sunucu DERİ −2 bağlı ✓ · kart **0 / 2 (2 eksik)** ✗ | 2 / 2 ✓ |
| UT geri al | sunucu 0, adım açık ✓ | ✓ |
| UT yeniden teslim (iptal fiş + yeni fiş) | kart 0 / 2 ✗ | **2** / 2 ✓ (iptal sayılmadı) |
| UK 1. kısmi (41×2) | sunucu −2, adım tamamlanmadı (tablo yok) ✓ | ✓ |
| UK 2. kısmi (40×2) — iki fiş toplanır | kart **0 / 4 (4 eksik)** ✗ | 4 / 4 ✓ |
| UK son teslimi geri al | sunucu −2, adım açık ✓ | ✓ |
| UK kalanı yeniden teslim | 0 / 4 ✗ | 4 / 4 ✓ |
| UE eşleşmeyen reçete (Taba; Kesim satırı yalnız Siyah için) | sunucu DERİ 0, mamul +2, **kabul** ✓ | ✓ |
| UD Dikim (reçete satırı yok) | sunucu DERİ 0, mamul +2 ✓ | ✓ |
| AYRIM UE ↔ UD iletisi | ikisi de "tanımlı değildi" ✗ | ayrı ✓ |
| UO eski usul kayıt (−3, iade +1, mamul +2) | **4** / 2 + "Ekran Bot · Siyah 2" satırı ✗ | 2 / 2 ✓ |
| **Toplam** | **6 geçti · 6 kaldı** | **12 geçti · 0 kaldı** · sayfa hatası yok |

Sınırlar: kısmi teslimde adım tamamlanmadığı için kart tabloyu göstermez (tasarım böyle; değiştirilmedi) — kısmi değer sunucudan
ölçüldü. Beklenen sütunu **güncel** reçeteden hesaplanır; reçete teslimden sonra değiştiyse beklenen de değişir (değiştirilmedi;
ileti bunu söyler).

**Dal / commit:** `claude/uretim-cikan` — kod `a876ca8`, derleme + sonuç `8ee6710`. `atolye-erp-v1.744.92.html` SHA-256
`2d55114e115c548f6b435b547018d9ebff20c2305c2b13a2b69aaee25cf7ed52`. `./yap.sh` temiz; `kosu.sh` 275 senaryo · 275 AYNI · 0 FARKLI · 0 HATALI ·
0 diğer; birim ✗ yok. Gün sonu fonksiyonu değişmedi.

## 3. B — yalnız mamul yazan teslim: neden kabul ediliyor

**İstemci** (`079-uretim-teslim.jsx:278`): tüketim satırı yalnız `r.proses === proses && receteSatiriMamulRenginde(…)` olan reçete
satırlarından kurulur. Uyan satır yoksa tüketim satırı yoktur; fiş yine `receteTuketimi: true` işaretiyle gider.

**Sunucu** (`78-r-uygula.sql`, Paket R 11, `rct_teslim_fis_denetle`):
- 461: işaret okunur; 471: bağlı satır yok **ve** işaret yoksa (eski istemci) denetim atlanır. Yeni istemci işaretli → devam.
- 487–488: proses döngüsü bağlı satırların prosesleri **ve** işaretliyse fişin `ek.proses`i üzerinden → eşleşmeyen teslimde de proses denetlenir.
- 541: beklenen tüketim hesabında `rct_mamul_renk_uygun` uymayan satırı **atlar** (istemciyle aynı kural); beden adedi 0, birim yok,
  tutar ≤ 0, hammadde kartı yok, tamirde seçilmemiş, önceki kısmi teslimde düşülmüş satırlar da atlanır.
- 595–596: yalnız **beklenen** her satır için bağlı tüketim aranır (yoksa KR093 "tüketilmedi"). Beklenen boşsa denetlenecek satır yoktur.

Yani sunucu "eksik tüketim"i ancak **kendi beklentisine göre** yakalar; beklenti istemciyle aynı reçete kuralından çıktığı için
reçete bu üretime uymadığında ikisi de "tüketim yok" der ve teslim kabul edilir. Yük (UE ve UD) birebir aynı: işaretli fiş, yalnız mamul.

**Ayrım:** sunucuya giden yük ikisini ayırmaz; ayrım yalnız reçeteden yapılabilir:
- **meşru**: reçetede bu proses için satır HİÇ yok (ör. tüketim Kesim'de, son teslim Dikim'de);
- **eşleşme hatası adayı**: proses için satır var ama hiçbiri bu üretimin mamul rengine / bedenine uymuyor.

**Öneri (uygulanmadı, karar sizin):** her sıfır tüketimi reddetmek meşru prosesleri durdurur — önerilmez. Daha dar seçenekler:
(1) istemci teslim formunda "proses satırı var, hiçbiri uymuyor" durumunda onay sorusu (reddetmez); (2) sunucuda yalnız bu dar durumda
ret ya da işaret (fiş ekine `receteEslesmedi`) — R sürüm 12 gerektirir, ayrı onay. Bu turda hiçbiri yapılmadı.

## 4. Canlı veri — ne biliniyor, ne bilinmiyor

- 10001 (`uretim-mx4osjna-us86`, Bordo Süet 40:2): ÜRT-261201005 **geçerli**, DENEME HAMMADDE Bej −2 reçete satırına bağlı + mamul +2.
  Veri doğru; ekrandaki "0/2" §2'deki gösterim hatası. 1.744.92 ile 2/2 görünmesi beklenir (canlıda denenmedi).
- Silinen üretim `mx382nnn`: altı teslim fişi (ÜRT-261130001/002 işaretsiz = 1.744.48; ÜRT-261201001…004 işaretli = 1.744.90) **hepsi
  İPTAL**, hepsi yalnız mamul +2. Stokta etkileri yok.
- Reçete satırları `recete-mx4or9gt-*` kimliğe göre 12:41:14 UTC'de oluşturulmuş (son iptal teslimden sonra, yeni üretimden 1 dk önce).
  **Çıkarım, kanıt değil:** 12:41'den önce reçetede Bordo Süet'e uyan Kesim satırı yoktu. Kimlik yalnız oluşturma zamanını verir;
  satırın sonradan düzenlenip düzenlenmediği bilinmez, eski reçetenin içeriği hiçbir yerde saklı değil.
- Diğer ürünlerde aynı durum var mı: bilinmiyor → **100** sorgusu.

## 5. 100 — salt okur tarama

`100-canli-yalniz-mamul-teslim-salt-okur.sql` (SHA-256 `c977f4a25220edd3be3a3976a57bf6d8ecce6cc54941b8c2a94e2c58ce4af505`). Yazmaz, fonksiyon kurmaz, `$` yok.
- Tarar: `ÜRT-%` üretim fişleri; aday = mamul (üretimin ürünü) girişi var, hiç hammadde çıkışı yok. Üretim kaydı silinmişse: artı
  satır var, eksi yok.
- Geçerli ve iptal **ayrı** (iptal = fiş iptal ya da bütün satırları iptal).
- Sınıf: `iz (iptal)` · `üretim kaydı yok` · `bugünkü reçetede proses satırı yok — meşru olabilir` · `EŞLEŞME HATASI ADAYI` ·
  `eşleşen satır teslimden SONRA oluşturulmuş` · `BELİRSİZ`. Bugünkü reçete **yalnız bilgi** sütununda; bugün uyan satır "o gün de
  vardı" sayılmaz (kimlikteki zaman önceyse bile "BELİRSİZ").
- Ayrıca istemci işareti (işaretli 1.744.69+ / işaretsiz) ve 1.744.90 yayınına (11:21 UTC) göre dönem.
- Yerel sınama (`100-sinama-sonucu-yerel.txt`, kurgu: UE / UD / UT + silinen üretimin geçerli ve iptal fişi + reçete satırı
  sonra / önce): beklenen sınıflar çıktı; LF ve CRLF çıktısı aynı (md5 eşit); salt okur oturumda (`default_transaction_read_only=on`) hatasız.
- Sınır: renk eşleşmesi yaklaşık (kimlik ikisinde de varsa kimlikle, değilse adla; renk takma adı / birleşik renk çözülmez);
  beden uyumu ve proses atama eki (`Kesim-2`) işaretsiz fişte proses adına karışabilir.

## 6. Açık kalanlar

- K1, `recete-genis`, SF-261130001 — açık (değişmedi).
- 1.744.92 için geri dönüş sürümü hazırlanmadı (gerekirse > 1.744.92 olmalı; 1.744.91 artık adayın altında).
- Gün sonu fonksiyonu yapıştırma ve cihazda deneme — ayrı onay (değişmedi). 1.744.92 gün sonu fonksiyonunu değiştirmedi.
