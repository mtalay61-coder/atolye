# A2 — Ayırma, yolda bağı, mal kabulü, tartım: sunucu uygulaması ve sınama raporu (12 Aralık)

**Kapsam:** yalnız yerel uygulama dalı `claude/model2-yerel`. Canlı, deneme projesi, `main`, `surum.json` ve yayın kapsam
dışında; hiçbirine dokunulmadı. A2 ekranları (A2-E) ve A3 bu turda YOK (kullanıcı talimatı). Tasarım: `223-A2-KAPSAM.md`
2. sürüm (`claude/485-gecis-plani`, 97aacb2).

**Kullanıcı netlikleri (bu turun girdisi, 223 §2.0'a işli):**
- **S-A2-1** — ayrı alış siparişi defteri yok; mevcut kaleme kimlikli eşleme bağlanır. Yeni kalemde varyant ve birim baştan
  kimlikle (`ek.stk2`) gelir; eski kalemde ilk bağlamada kullanıcı doğrular, adla sessiz eşleme yok. İlk kabulden sonra eşleme
  değişmez; düzeltme bağlı işlemlerin kontrollü geri alınmasıyla. Sipariş miktarı, birim katsayısı ve kabul miktarı birlikte denetlenir.
- **S-A2-2** — mamulün satış siparişine ayrılması A5'te; ama A2'nin ayırma altyapısı hammaddeye özel değil, A5 aynısını kullanır.
- **Transfer ayrımı** — normal çıkış / transfer yalnız serbestten; işe ayrılmış malın depolar arası taşınması ayrı, açık işlem;
  hedefte aynı işe ayrılmış kalır (220 kararıyla uyumlu).

## 1. Ne yapıldı

### Dosyalar (hepsi yeni, `stok-v2/model2/`)
| Dosya | Satır | İçerik |
|---|---|---|
| `M2-ayirma.sql` | 2256 | 13 tablo, 2 sıra, 42 işlev, 8 görünüm, 16 tetikleyici; A1 `stk2_geri_al` A2 farkındalığıyla yeniden tanımlanır |
| `M2-ayirma-geri-al.sql` | 211 | A2'yi kaldırır, A1 hâlini (işlev parmak izi `319b4e66…`) geri kurar |
| `G1-onkosul.sql` | 20 | G-1 geçiş önkoşulu, SALT OKUR (rezervasyonlu, karşılanmamış eski alış kalemi var mı) |
| `test/model2/a2-sinama.js` | — | Ş, A, Y, T, G, R, K, İ, V grupları (89 ölçüm) |

Kurulum önkoşulu: A1 kurulu ve A1 işlevlerinin parmak izi beklenen değer; A2 ikinci kez kurulmaz (Ş1a–c).

### Model (özet; ayrıntı 223 §2)
- **İhtiyaç** (`stk2_ihtiyac`): sahibi `uretim` ya da `satis_kalem` (S-A2-2: aynı tablo, aynı işlevler; satış ihtiyacı açan
  kullanıcı işlevi A5'te — A2'de yalnız iç işlevle sınandı, A8). Ayrılan / yolda / eksik ihtiyaç görünümünde ayrı terimler (kural 7).
- **Tahsis** (`stk_tahsis` + bakiye + kaynak bağı): AYR / ÇÖZ / DEV. Ayırma yalnız SEÇİLEN deponun serbestinden (A1).
  Serbest = depoda − ayrılmış; A1 çıkış / transfer fişleri artık yalnız serbestten (`serbest_koru`, A6, A9).
- **Ayrılmış transfer** (`stk2_tahsis_transfer`): ayrı işlem; tek TRF fişinde 2 fiziksel + 2 tahsis satırı; hedefte aynı ihtiyaca
  ayrılmış kalır (A7, V1). Normal TRF ayrılmış malı taşıyamaz (A9).
- **Kalem eşlemesi** (`stk2_kalem_esleme`, S-A2-1): `ek.stk2` kimlikli kalem ilk YOL / kabulde eşlemeyi kendisi kurar (kaynak
  `kimlik`); eski kalem yalnız `dogrulama: true` + ekrandaki kalem miktarıyla (M2117 / M2118). Eşleme anında kalem izi (ürün,
  miktar, karşılanan, birim, `ek.stk2`, `ek.renkId`, `ek.olcuId`) saklanır; sonra değişirse eşleme **bayat** (M2114) — YOL ve kabul durur.
  Kalemin ADI hiç okunmaz; çelişki denetimi kimlik izleri üzerinden (M2112).
- **Yolda bağı** (`stk_yolda_bag`, YOL fişi): kalemin kabul edilmemiş miktarı bir ihtiyaca bağlanır; stok değildir.
  Σ bağ ≤ kabul edilmemiş (M2115).
- **Mal kabulü** (`stk2_kabul` + satır + ALG fişi): siparişli (kalem eşlemesi zorunlu) / siparişsiz (S3: tedarikçi zorunlu, fiyat
  alanı reddedilir, cari / kasa / eski fiş YAZILMAZ — mali yarı A4). Kesin satırlar tek ALG fişinde; kalemin açık yolda bağları
  "en eski bağ önce" aynı fişte tahsise döner (Y3, Y4, V1).
- **Tartım**: kart değerleri (net ağırlık varyant → ürün, sapma sınırı, ambalaj darası) satıra ve her tartıma KOPYA. Sınır
  aşılırsa satır `bekliyor` (stok hareketi yok); yeniden tartım, sayımla doğrulama ya da ayrı izinli onay (`tartim_sapma_onay`,
  gerekçe zorunlu) ile kesinleşir; red → `reddedildi`. Tahmini miktar kendiliğinden yazılmaz (T4).
- **Geri alma**: A1 `stk2_geri_al` A2 fişlerini de alır; ALG geri alınınca depo + tahsis + yolda birlikte döner, satırlar
  `geri_alindi`, tartımlar kalır. Sonradan kullanılmış tahsis / yolda varsa ret ve engelleyen fişler numarayla (M2140) — toplam yetse bile.
- **A2-R**: D1'de eski yol `uretim.rezervasyon_siparis_id`'yi ekleyemez / değiştiremez / kaldıramaz (M2130); D0'da bugünkü davranış.
- **Erişim**: tablolar yalnız görünümle okunur (mali alan yok); 10 kullanıcı işlevi `authenticated`'a, iç işlevler kapalı (Ş4).

### Sınama sırasında SQL'de yapılan düzeltmeler
| # | Bulgu (ilk koşu / duman) | Düzeltme |
|---|---|---|
| 1 | Duman: `stk2_a2_kilitler` "column reference c is ambiguous" | kayıt değişkeni yeniden adlandırıldı, sütunlar nitelendi |
| 2 | Ş2 geri al: tablo satır tipini kullanan işlev varken tablo düşmüyor; tetikleyici işlevi tablodan önce düşmüyor | sıra: tetikleyiciler → görünümler → tetikleyici-olmayan işlevler → tablolar / sıralar → tetikleyici işlevleri |
| 3 | İ1: kalem ile ilgili 19 ret iletisi yalnız kalem kimliğini (`k1`) gösteriyordu (kimlik kuralı: ad + kod) | `stk2_a2_kalem_ad`: «sipariş no / ürün adı» (kalem kimliği); cari / kişi adı yok |
| 4 | İ1: dara tanımsız iletisi yalnız birimi adlandırıyordu (dara ürün + birim başına) | ileti ürün adını da taşıyor |
| 5 | Sipariş dışı kalem iletisi sipariş kimliği gösteriyordu | sipariş no |

Yazım sırasında (sınamalardan önce, tasarım gözden geçirmesiyle) yapılanlar: ALG'nin tek güncellemede kesin + ALG bağı yazması
(tablo denetimi kesin ⇔ ALG), kabul satırının tek eklemede yazılması (kopya alanlar sonradan değişmez), `kalem_esle`'de bekleyen
kabul satırı varken eşleme değişikliği reddi (M2113), görünümlerde iç işlev çağrısı kaldırıldı, erişim kapama listesi genişletildi.

## 2. Sınama sonuçları

Taban: `den210` (canlıya hizalı 485 şeması, canlı veri YOK) + M1 + M2. Her grup kendi taze kopyasında; eşzamanlılıkta her sıra
ayrı kopyada. Çıktılar `test/model2/cikti/`.

**Son koşu `a2-sinama.txt`: 89 ✓ / 0 ✗ / 1 ⚠.**

| Grup | Ölçütler | Sonuç | İlk koşu |
|---|---|---|---|
| Ş şema / kurulum / geri al / erişim | Ş1–Ş4 (17 ölçüm) | ✓ | ilk koşuda geçti |
| A ayırma | A1–A9 + denetim + V2(A) | ✓ | ilk koşuda geçti |
| Y yolda / eşleme / kabul | Y1–Y14 | ✓ | 4 ✗ — SINAMA hatası (aşağıda) |
| T tartım | T1–T9 | ✓ | ilk koşuda geçti |
| G geri alma | G1–G4 | ✓ | 1 ✗ — SINAMA gösterimi |
| R A2-R / eski yol | R1–R5 | ✓ (1 ⚠ sınır) | 1 ✗ — SINAMA hatası; ölçüm sonra sıkılaştırıldı |
| K eşzamanlılık | K1–K10 + K7b + istek tekrarı | ✓ | K7 ✗ — senaryo yapısal olarak olanaksız; yeniden kuruldu |
| İ iletiler / ad değişikliği | İ1–İ2 | ✓ | İ1 ✗ — GERÇEK bulgu (düzeltme 3–5) |
| V beklenen satırlar / dokunulmazlar | V1 (×5), V2 | ✓ | 3 ✗ — SINAMA sıralaması |

İlk koşuların ayrıntısı (çıktılar `cikti/a2-ilk-*.txt`):
- **Y (4 ✗):** Eski kalemlere bugünkü `tanim_kimlik_koru` tetikleyicisi addan `ek.renkId` / `ek.olcuId` yazıyor. Sınama
  "Siyah 40" kalemini Taba / 41 varyantına eşlemeyi bekliyordu; A2 kimlik izine bakıp doğru biçimde M2112 verdi. Sınama
  düzeltildi (çelişki retti ölçülüyor; eşleme değişikliği aynı varyant, farklı birimle). SQL değişmedi.
- **G (1 ✗):** geri alma sonrası bakiye satırı "0/0/0" olarak kalıyor, önce "satır yok" idi — aynı anlam; karşılaştırma düzeltildi.
- **R (1 ✗):** boş tabloya UPDATE satır tetikleyicisini hiç çalıştırmadığı için "kabul" göründü; eşleme ekleme sütun adı yanlıştı.
  R5 yeniden yazıldı: 11 A2 defter tablosu gerçek işlevlerle doldurulup her birinde DELETE / UPDATE / INSERT denendi; INSERT
  kimlik sütununa takılıp (428C9) tetikleyiciye ulaşmıyordu → `OVERRIDING SYSTEM VALUE` ile tetikleyiciye ulaştırıldı: 33/33 M2010, içerik md5 aynı.
- **K7 (✗):** "stoklu depoya AYR ↔ pasife alma" yarışı olanaksız: A1 fiziksel bakiyeli depoyu zaten pasife aldırmaz (M2033) ve
  tahsis ≤ fiziksel. Gerçek yarış boş depoya ALG ↔ pasife alma (iki sırada ✓); A2'nin kendi koruması (M2141) ayrıca bekleyen
  tartım satırlı boş depoyla sınandı (K7b ✓).
- **İ1 (✗):** düzeltme 3–5. M2102 sınaması ayrıca yanlış kurulmuştu (önce serbest yetmezliğine takılıyordu) — düzeltildi.
- **V (3 ✗):** bakiye listesinin sırası rastgele depo kimliğine bağlıydı; kimlikten bağımsız sıralandı. Değerler baştan doğruydu.

### Eşzamanlılık (K) — ölçülen
Her çift iki sırada (AB / BA), ikinci bağlantının kilit beklediği `pg_stat_activity` ile doğrulandı (K10 hariç: bekleme yok, iki işlem bağımsız).
Hiçbir koşuda 40P01 yok; her koşu sonunda A1 + A2 denetim görünümleri temiz.
K1 AYR↔AYR, K2 AYR↔ÇIK, K4 ALG↔ALG, K6 DEV↔ÇÖZ, K9 onay↔yeniden tartım: biri kabul, diğeri beklenen kodla ret.
K3 ALG↔YOL çöz: iki sırada da tutarlı (AB: çöz M2116, tahsis 60; BA: ikisi kabul, tahsis 0). K5 ters yönlü ayrılmış transfer: ikisi kabul.
K8 ALG geri alma↔ALG payından ÇÖZ: geri önce → ÇÖZ M2103; ÇÖZ önce → geri M2140. İstek tekrarı: kaybeden aynı istekle
yeniden → yine ret (yazılmamıştı); kazanan aynı istekle → aynı sonuç, ikinci tahsis yok.

## 3. Regresyon

| Koşu | Sonuç | Çıktı |
|---|---|---|
| A1 sınaması (`a1-sinama.js`), A2'siz | 180 ✓ / 0 ✗ / 2 ⚠ — A1 kapanışıyla aynı | `a2-reg-a1-yalin.txt` |
| A1 sınaması, A2 kurulu (`M2_EK=M2-ayirma.sql`) | 177 ✓ / 3 ✗ / 2 ⚠ — 3 ✗ YAPISAL, aşağıda | `a2-reg-a1-a2li.txt` |
| A1-E ekran sınaması E1–E5 (gerçek PG + Chromium), A2 kurulu | 53 ✓ / 0 ✗ | `a2-reg-a1e.txt` |
| Zincir: den210 → M1 → M2 → M2 geri al (onay) → M1 geri al (onay) | hata yok; şema dökümü den210 ile aynı (fark yalnız `pg_dump`'ın rastgele `\restrict` belirteci) | — |
| `./yap.sh` (istemci değişmedi) | tüm denetimler temiz, derleme OK | — |
| `./test/kosu.sh` (KOSU_IS=6) | 285 senaryo AYNI, 0 FARKLI, birim testleri temiz — istemci A2 ile değişmedi | — |

A2 kuruluyken A1 sınamasındaki 3 ✗ — A1'in "yalnız A1 kurulu" varsayımlı sayım ölçümleri; A2'nin bilerek eklediği nesneleri sayıyorlar:
- **Ö-7b** (mevcut tablolardaki tetikleyici listesi): A2'nin iki tetikleyicisi fazladan — `siparis_kalemleri.ab_stk2_kalem_esleme_koru`
  (eşlenmiş kalemin izini korur, M2119) ve `uretim.a0_stk2_uretim_rez_koru` (A2-R, M2130). İkisi de 223'te tanımlı.
- **E-2** (`authenticated`'ın çağırabildiği işlevler): A2'nin 10 kullanıcı işlevi fazladan (`stk2_tahsis_yaz`, `_tahsis_transfer`,
  `_yolda_yaz`, `_kalem_esle`, `_kabul_yaz`, `_kabul_tartim`, `_kabul_sayim`, `_kabul_onay`, `_tartim_ayar_yaz`, `_ambalaj_dara_yaz`).
  İç işlevlerin kapalılığı A2 sınamasında ayrıca ölçüldü (Ş4).
- **Y2d** (M1 geri al): A2 kuruluyken M1 geri al TEK işlemde düşer — `stk_bakiye`'ye bağlı A2 görünümü olduğu için `drop table`
  reddedilir ve HİÇBİR şey silinmez. Bu bilinçli sıra kuralıdır: **önce A2 geri al, sonra A1 geri al** (zincir satırında ölçüldü).
  Ters sırada yarım kaldırma oluşmaz.

A2 sınaması ayrıca A, Y, T, G, V gruplarının sonunda ve her K koşusunda A1 (`stk2_denetim_v`) + A2 (`stk2_a2_denetim_v`)
denetim görünümlerinin temiz olduğunu ölçüyor (Ş, R, İ gruplarında bu ölçüm yok).

## 4. Sınırlar ve açık noktalar (bu raporda açık kalır)

1. **A2 tek başına geri alınamaz, A1 defterine işlendiyse.** AYR / ÇÖZ / DEV / YOL / ALG fişleri ve ayrılmış TRF A1'in
   `stk2_fis` / `stk2_hareket` tablolarına da yazılır. `M2-ayirma-geri-al.sql` bunları sayar ve onayla bile reddeder (Ş2e);
   A2 tablolarındaki veri ise ancak `stk2.geri_al_onay='VERILER-SILINSIN'` ile silinir (Ş2c–d).
2. **G-1 önkoşulu varsayımı:** "tam karşılanmış" = `karsilanan >= miktar`; sipariş durum metni yorumlanmaz, yalnız gösterilir.
   İptal edilmiş ama karşılanmamış kalemler de listelenir — kullanıcı tek tek karar verir. Sorgu yalnız yerelde sınandı (R4); canlıda çalıştırılmadı.
3. **Eşleme düzeltmesi elle ve sırayla:** ilk kabulden sonra eşleme değişmez (M2113, bağlı ALG fişleri numarayla). Düzeltme:
   ALG'leri sondan başa geri al → açık yolda bağlarını çöz → yeni eşleme. Otomatik zincirleme geri alma YOK (bilerek: her adım ayrı onaylı işlem).
4. **Bayatlık kapsamı:** kalem izi ürün, miktar, karşılanan, birim, `ek.stk2`, `ek.renkId`, `ek.olcuId`. Fiyat gibi stoğu
   ilgilendirmeyen alanlar izde yok — değişmeleri eşlemeyi bayatlatmaz. Kalem adı / renk adı hiç okunmaz.
5. **Tanım tabloları** (`stk2_tartim_ayar`, `stk2_ambalaj_dara`): defter tetikleyicisi yok; postgres sahibi doğrudan yazabilir,
   `authenticated`'a tablo hakkı yok (R5 ⚠). Geçmiş kabulü etkilemez: değerler satıra ve tartıma kopyalanır (T7).
6. **Mamul satış ayırma (S-A2-2):** altyapı ortak (sahip türü `satis_kalem`, A8'de üretimle aynı serbesti paylaştığı ölçüldü);
   satış ihtiyacını açan kullanıcı işlevi ve ekranı A5'te.
7. **Ekran yok:** A2 işlevlerini çağıran istemci yok; A1-E ekranı A2 nesnelerini kullanmıyor. A2-E ayrı onayla.
8. **Mali yarı yok (S3 / A4):** siparişsiz kabul cari yazmaz; fiyat alanı reddedilir (Y5). S-3 tam mali bütünlük A4'ün zorunlu ölçütü, burada "tamamlandı" sayılmaz.
9. Genel stok denetimi tamamlandı denmez: A2 denetim görünümü yalnız A2 değişmezlerini (tahsis ≤ fiziksel, serbest ≥ 0,
   yolda ≤ kabul edilmemiş, kesin ⇔ ALG …) sınadığı kopyalarda ölçer.

## 5. Yapılmayanlar (kapsam dışı, onay bekler)
Canlı SQL, deneme projesi, `main`, `surum.json`, yayın, A2 ekranları, A3, SAY / açılış, geçiş (G-1 sorgusunun canlıda çalıştırılması dahil).
