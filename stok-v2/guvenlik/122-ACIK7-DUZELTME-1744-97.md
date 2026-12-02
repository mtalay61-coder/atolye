# 122 · AÇIK-7 düzeltmesi — istemci 1.744.97 (2 Aralık) — YAYINLANMADI, YERİNİ 1.744.98 ALDI

> **Not (2 Aralık):** 1.744.97 yeni / değişen "Standart" alanın bağını gerçek "Standart" kaydına bağlı olsa da siliyordu; kullanıcı kuralıyla
> ("gerçek bir renk kaydının yalnız adı Standart olduğu için bağı silinmemeli") 1.744.98'de düzeltildi. Yayın paketi: `124-YAYIN-PAKETI-1744-98.md`.

**Kapsam (kullanıcı):** "Önce canlıda etkilenmiş reçete satırlarını belirleyen salt okur taramayı hazırla; hangi satırın hangi renk kimliğine
bağlı olması gerektiği kesin değilse tahminle düzeltme yapma. Yeni renk ekleme ve reçete kopyalama hatalarını ayrı geliştirme dalında
düzeltip sına. Renk adı değişikliğinde kimlik korunmalı; yeni renge kopyalanan satır yeni rengin kimliğini taşımalı. Renksiz ile Standart
ayrımını açık tut." **Canlı veri düzeltmesi, main, surum.json, yayın: onay yok — yapılmadı. Deneme kayıtları duruyor.**

| | |
|---|---|
| Dal | `claude/acik7-renk-kimlik` (taban main `224bc48` = yayındaki 1.744.94) |
| Aday | `atolye-erp-v1.744.97.html` · SHA-256 `780ad1162daed8303e1412a5dce1b5219cf96e569ea706ed9688af04c986aa4d` |
| Sunucu | değişiklik YOK (Paket R 15 canlıda; kural aynı) |

## 1. Canlı tarama (salt okur) — `claude/paket-r-recete` 120 / 121

`120-acik7-recete-renk-kimlik-tarama-salt-okur.sql` (SHA-256 `5b39aed9daf545cab732fe1f796e8440a6c68ef72fb0403e472f7d601bad7d59`),
kullanıcının çıktısı (2 Aralık): 225 reçete satırı · **teslimi durduran satır YOK** (K1 çelişki 0, K2 kayıt yok 0, K3 pasif 0, M1 / M2
mamul 0) · **K4 yer tutucu + kimlik 91**: 89'u 27001 / 27181 (SÜNGER, TABAN ASTARI, MONTA ÇİVİSİ, FUSPET) → Tanımlar'daki gerçek
"Standart" kaydı (1.744.73 öncesi okuma damgası, kopya izi yok); **2'si AÇIK-7 kopya hatası** (Deneme Ürün 1047 / 1069 → Bej, KOPYA İZİ) ·
K5 karışık hammaddede yer tutucu 3 (Deneme Ürün, bilgi). Sunucu 91 satırın hepsinde kimliği yok sayar → tüketim bugün doğru (renksiz).
Sorgunun önerisi: K4'te "kimliği boşalt" KESİN (tüketim değişmez); hiçbir satırda tahmin önerilmedi. **Canlı düzeltme yapılmadı.**

## 2. Kök neden (koddan)

1. 055 `grupYeniRenkSatirlari` yeni mamul rengi satırını örnek rengin satırından `{...rest, mamulRenk, renk}` ile kopyalıyordu → `renkId`,
   `mamulRenkId` örnek satırdan kalıyordu (1047 satırı "Standart" adıyla Bordo Süet satırının Bej kimliğini aldı). 100 model rengi
   kopyası (`yeniRenkVeReceteEkle`) aynı.
2. 045 `receteKimlikleriniYaz` (kayıt katmanı) gerçek renk adında bayat kimliği düzeltiyordu (ad ≠ kimliğin adı → adın tek kaydı), ama
   **yer tutucu ("Standart") adlı alana hiç dokunmuyordu** → bayat kimlik kalıcı oldu. Matris hücresi Bej → "Standart" yapılınca da aynısı.
3. Aynı tıklamada açılan model rengi ("1055 - Vizon Yılan") kayıt anında ne sunucu deposunda ne Tanımlar'da → yeni satır mamul kimliğini
   hiç alamıyordu (1.744.94'te de boş).

## 3. Düzeltme (1.744.97)

| Yer | Değişiklik |
|---|---|
| 055 `receteSatirKimlikTemizle` (yeni, saf) | Türetilen satırda ADI DEĞİŞEN ya da adı yer tutucu olan alanın (renk / ölçü / mamul rengi / mamul bedeni) kimliği silinir; ad aynı ve gerçekse kalır. Kimlik uydurulmaz. `grupYeniRenkSatirlari` ve 100 model rengi kopyası kullanır. |
| 045 `receteKimlikleriniYaz` | YENİ ya da adı / kimliği DEĞİŞEN yer tutucu alanın kimliği silinir (renksiz kimlik almaz). **Değişmeyen eski satır aynen** (canlıdaki 89 satır dahil — mevcut veri bu katmanda değişmez; v1.744.57 kullanıcı kararı korunur). Depoda / Tanımlar'da henüz olmayan renk için ürünün KENDİ varyantlarında bu adla **tek** kimlik varsa o (birden çoksa yazılmaz). Gerçek ad kuralları (adın tek kaydı, çok kayıt → soru, yeniden adlandırmada kimlik korunur) aynen. |
| 083 / 100 / 152 | Model rengi planı açtığı kaydın kimliğini döndürür; ürün kartına renk eklerken yeni varyant ve reçete satırı bu kimlikle doğar. |
| 160 reçete renk seçicisi | Yer tutucu değer **"Renksiz"** yazar (değer "Standart" ve tüketim aynı); aramada "renksiz" bulur. Tanımlar'daki gerçek "Standart" kaydı reçetede ayrı seçenek değildir (sunucu yer tutucu adın kimliğini yok sayar, KR077). |

**Renk adı değişikliği:** kimlik korunur (046 `renkAdVaryantReceteUygula` kimlikle eşleşen satırın yalnız adını değiştirir; 045 yeniden
adlandırma kuralı aynı kimliği Tanımlar'daki yeni adla kabul eder) — birim testte doğrulandı, kod değişmedi.

**Değişmeyen:** sunucu; kural (3) (hammaddede "Standart" varyantı varsa yeni renge renksiz önerisi) — kullanıcı Deneme Ürün için renksizin
doğru olduğunu söyledi; seçici artık bunu "Renksiz" diye açıkça gösteriyor.

## 4. Sınama

| Sınama | 1.744.94 (yayındaki) | 1.744.97 |
|---|---|---|
| `birim-recete-renk-kimlik` (yeni) | 8 kaldı (kopya Standart/r-bej, kayıt silmiyor, hücre değişimi) | **19 / 19** |
| `birim-recete-kimlik` | — | temiz; 1 beklenti gerekçeyle değişti: YENİ kopya satırda yer tutucu kimliği artık SİLİNİR (eskiden kalıyordu — canlı hatanın kaynağı); değişmeyen eski satırın yer tutucu kimliği hâlâ yerinde |
| `ekran-recete-renk-kimlik` (yeni; PG, R15, gerçek "Renk ekle") | **2 geçti · 3 kaldı**: yeni satır `Standart/r-bej` (canlı hatanın kopyası), mamul kimliği yok, seçici "Standart" | **5 / 5** |
| R15 ekran zinciri (§4a) | — | hepsi temiz |
| `./yap.sh` | — | bütün denetimler temiz, derleme OK |
| `./test/kosu.sh` (KOSU_IS=4) | — | **275 senaryo · 275 AYNI · 0 FARKLI · 0 HATALI · 0 diğer; birim ✗ yok**; altın değişmedi (`test/inceleme/kosu-1.744.97/kosu.log`) |

### 4a. Tam koşu ve R15 zinciri

PG, şablon `b12_vosyr15` (S + Y + R15), istemci 1.744.97 (`test/inceleme/sonuc-a7-r15/`):

| Sınama | Sonuç |
|---|---|
| üretim kartı Çıkan + reçete açığı | 14 / 14 |
| üretim açılış kapısı | 4 / 4 |
| reçete zinciri | 12 / 12 |
| emir kimlik zinciri | 8 / 8 |
| teslim × beden | 5 / 5 |
| kısmi teslim | 8 / 8 |
| ürün kartı | 11 / 11 |
| teslim ölçümü | ölçüm (madde yok), hatasız |
| renksiz varyant (şablon b12_vosyr11) | 9 / 9 |
| reçete renk kimliği (yeni) | 5 / 5 |

## 5. Canlı veri (onay YOK — yapılmadı)

- 1.744.97 yayınlansa bile mevcut 91 satır değişmez (değişmeyen satıra dokunulmaz). Kullanıcı bu satırları reçetede düzenlerse (ör. hücreyi
  yeniden seçerse) o satırın yer tutucu kimliği kayıtta silinir.
- Toplu düzeltme seçeneği (ayrı onay): K4 91 satırda `renkId` alanını silmek — sunucu zaten yok saydığı için tüketim değişmez. Hazırlanmadı.
- Deneme Ürün 1047 / 1069 satırları (kopya hatası) aynı sınıfta; deneme kayıtları kullanıcı kararıyla duruyor.

## 6. Açık kalanlar

AÇIK-5 (geri alma kalıntı alanları), AÇIK-6 (fasoncular iş verme listesinde yok), AÇIK-3, K1, `recete-genis`, SF-261130001; canlı K4 düzeltmesi
(onay bekler); 1.744.97 yayını (onay bekler).
