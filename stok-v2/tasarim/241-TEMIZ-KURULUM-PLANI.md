# 241 — Temiz kurulum: sadeleştirilmiş plan, bitiş listesi ve sıfırlama planı (1. sürüm, 17 Aralık 2026)

Kullanıcı (17 Aralık): "Hâlâ test aşamasındayız. Eski verilerin korunması ve taşınması gerekmiyor; temiz kurulum hedefle. Eski ücret
taşıma, eski kayıt dönüştürme ve eski istemci uyumluluğunu zorunlu kapsamdan çıkar. Mevcut planı buna göre sadeleştir: yeni sistemin
çalışması için zorunlu işleri, kaldırılan geçiş işlerinden ayır ve bitiş listesini çıkar. Eski modelin yalnız yeni sistemin hâlâ
kullandığı yollarını güvenli tut. Şimdilik hiçbir veriyi silme. Sıfırlanacak veritabanı, dosya/depo alanları ve cihaz kayıtları için
somut sıfırlama planı hazırla; silme ve canlı kurulum ayrıca onaylanacak."

Bu belge YALNIZ PLANDIR. Kod, SQL çalıştırma, silme, canlı kurulum, main, `surum.json`, yayın ve sürüm kapısı değişikliği YOK.
Dayanaklar: 220 (model), 221 (aşama planı), 229 (A4 dilimleri, §9 durum tablosu), 237 (S-3 ve yol sınıflaması), 238 (gizlilik planı),
240 (7-0b … 7b-2 kayıtları), `stok-v2/veri-sifirla.sql` (v1.730.2 sıfırlaması), `test/model2/den210y-kur.sh` (depodan sıralı kurulum),
`kurulum-betigi.sql` + `src/032-firma.jsx` + `depo-koprusu.js` (firma başına proje ve yerel depo), `stok-v2/GECE-YEDEK-KURULUM.md`.
Durum bilgileri bu belgelerden ve kaynak koddan okundu; canlıya bakılmadı. Okunamayan / doğrulanmayan her şey "ölçülmedi" yazılıdır.

## 0. Kısa sonuç

1. **Veri olmayınca D0'a gerek kalmaz.** Temiz kurulumda sistem doğrudan yeni modelle (D1) başlayabilir (öneri, K-T1). Bunun sonucunda
   geçişe ait işlerin çoğu düşer: eski kayıt dönüştürme, ücret taşıma, G-1 / G-2 önkoşulları, D0 arşivi, kesim provası, eski istemciyle
   yan yana çalışma, "canlıya hizalı taban" eşitliği (yeni projede kurulursa, K-T2).
2. **En büyük zorunlu açık iş akışındadır, gizlilikte değil.** D1'de eski stok yazan yollar kapalıdır (237 §1: Y1 ürünlü cari fişi,
   Y2 sipariş teslimi, Y3/Y4 eski üretim teslimi → M2003 / M2080 / M2402). Yeni modelde bunların karşılığı kısmen var:
   - alış siparişi → A2 mal kabulü (ALG) var (istemci `159-stk2-kabul.jsx`, yalnız Alış + D1);
   - üretim → A3 + A4 hakediş zinciri var;
   - **satış sevki YOK** (A5 başlanmadı) — satış siparişi D1'de teslim edilemez;
   - **fatura YOK** (dilim 8 başlanmadı) — mal kabulü ve sevk cari yazmadığı için (K-5-2, 220 S2) ürünlü satış / alış cariye hiçbir
     yoldan işlenemez. Eskiden dilim 8 kapı U / C dışındaydı çünkü D0'da eski yollar bu işi yapıyordu; temiz kurulumda D1 ile başlanırsa
     **dilim 8 zorunlu olur** (bu belgenin yeniden sınıflaması; karar K-T1 ile birlikte).
3. **Gizlilik işleri zorunlu kalır** çünkü yeni sistem eski modelin şu tablolarını kullanmaya devam eder: Tanımlar, ürünler, cariler,
   cari / kasa hareketleri ve para fişleri, siparişler, teklif / fatura listesi, çöp / arşiv / günlük. 7-0a, 7-0b-1, 7b-1, 7b-2 bu
   tabloları korur; 7b-3, 7a, dilim 6 kalır.
4. **7b-2 teslim düzeltmesi yeniden değerlendirildi (§6):** D1'de eski teslim yolu (081 → `fis_kes`) zaten M2003 ile kapalı. Fiziksel
   teslimin fiyat iznine bağlanmaması ilkesi yeni modelde yapıdan gelir (ALG ve sevk cari yazmaz). "Fiyatı sunucu kaynak kalemden alsın"
   kuralı yeni fatura yazıcısının (dilim 8) zorunlu girdisi olur. Eski yola yeni sunucu fiyat doldurma yazmamayı öneriyorum; karar K-T3.
5. **Sıfırlama planı §8'dedir.** Önerim (K-T2): aynı projeyi silmek yerine **yeni Supabase projesine temiz kurulum**. Mevcut proje hiç
   silinmeden salt okur arşiv olarak kalır; cihazlardaki eski kopyalar firma başına ayrı depoda (`atolye-depo` ↔ `atolye-depo@<ref>`)
   durduğu için yeni kurulumla karışmaz. Uygulamadaki "Veritabanını Sıfırla" düğmesi bu iş için KULLANILMAZ (§8.6).

## 1. Temiz kurulumun temel kararları (kullanıcıda)

| # | Karar | Seçenekler | Önerim ve gerekçe |
|---|---|---|---|
| K-T1 | Başlangıç kipi | (a) D1 — yalnız yeni model; (b) D0 — eski modelle başla, sonra D1'e geç | **(a).** Veri yokken D0 ile başlamak, sonradan aynı geçiş işlerini (G-1, G-2, kesim) geri getirir. Bedeli: satış sevki (A5 en küçük kapsam) ve fatura (dilim 8) kullanıma alınmadan önce bitmeli (§4 Z-B). |
| K-T2 | Kurulum yeri | (a) yeni Supabase projesi; (b) mevcut projede veri sıfırlama + paket kurulumu | **(a).** Hiçbir şey silinmez; eski proje arşiv kalır. Şema depodaki sıralı kurulumdan gelir → yerel sınama tabanı ile üretim şeması aynı yöntemle kurulur, "canlıya hizalı taban" sorunu (den210y ≠ canlı: `uretim_sil` gövdesi, B3a 12/15, 208 durumu) kalıcı olarak kapanır. Bedeli: yeni adres + açık anahtar (`firmalar.json`), kullanıcıların yeniden tanımlanması, Edge Function ve gizli değerlerin, zamanlanmış işlerin, gece yedeği bağlantısının yeni projeye kurulması, web sitesinin (site_*) hangi projede kalacağı kararı. Ücretsiz planın proje sayısı sınırı **ölçülmedi** (kullanıcı panelde görür). |
| K-T3 | Eski teslim yolu (081) | (a) D1'de kapalı kalır, yeni fiyat doldurma yazılmaz; (b) eski yolda sunucu fiyat doldurma yapılır | **(a)** — K-T1 (a) ise eski yol hiç çalışmaz; (b) yalnız K-T1 (b) seçilirse anlamlıdır. |
| K-T4 | Auth kullanıcıları | (a) yeni projede yeniden davet; (b) mevcut projede korunur | K-T2'ye bağlı. (a)'da Tanımlar kullanıcı listesi ile auth e-postaları birlikte kurulur (`yeni-firma-kurulum.md` adım 4). |
| K-T5 | Web sitesi (site_*, vitrin, site bildirimi) | (a) yeni projeye taşınır; (b) eski projede kalır; (c) temiz kurulumda kapalı | Bilgi eksik: sitenin bugünkü kullanımı **ölçülmedi**. Karar gelmeden site nesnelerine dokunulmaz. |

## 2. Zorunlu kapsamdan ÇIKARILAN geçiş işleri

Kural: kod ve belgeler SİLİNMEZ; yalnız bitiş listesinden ve kabul ölçütlerinden çıkar. Kurulumda kullanılmayacak olanlar §5'te ayrıca
işaretlidir.

| # | İş | Kaynağı | Neden artık zorunlu değil |
|---|---|---|---|
| X-1 | Eski ücretlerin kimliğe taşınması (51 aday, `stk2_ucret_tasima_onerileri` / `stk2_ucret_oneri_onayla`, taşıma doğrulama ekranı) | 229 §8 dilim 1, K-A4-3 | Taşınacak eski ücret yok; ücretler yeni kurulumda kimlikli tanımla girilir. |
| X-2 | Eski kayıt dönüştürme ve sınıflama (217 / 218 / 219 salt okur sorguları, 228 alış kalan devri, 220 §9 geçiş adımları, sayım açılışı) | 217–219, 228, 220 §9 | Dönüştürülecek kayıt yok. |
| X-3 | G-1 (rezervasyonlu eski alış siparişi), G-2 (açık eski üretim, `G2-eski-uretim-onkosul.sql`, M2410) önkoşulları | 221 §6 | D0'da kayıt yok; önkoşullar boş kümede kendiliğinden geçer. Sunucudaki engeller (M2410 vb.) kalabilir, zararsızdır. |
| X-4 | D0 arşivi, kesim (D0 → D1 dönem değişimi canlıda), A7'nin "yerel kesim provası" kısmı | 221 §1 A7, §0 | Kurulum D1 ile başlar (K-T1 a). |
| X-5 | Eski istemciyle (485 / yayındaki 1.744.467) yan yana çalışma ölçütleri: A1 Y1 "yan yana", 7b'de "eski istemci uyumu" açığı, bayrak açıkken eski istemcinin `select=*` 42501 alması | 221 §3 Y1, 240 §29.7 | Eski istemci yeni kuruluma bağlanmayacak; uyum yerine **dışlama** zorunludur (Z-4). |
| X-6 | "Canlıya hizalı taban" eşitliği (den210 ↔ canlı 18/18, `den210y` parmak izi farkları, paketlerin canlı gövde md5 önkoşulları) | 229 §7 A4-0 sapma, 240 §23 | K-T2 (a) ile şema depodan kurulur; eşitlik sorusu ortadan kalkar. K-T2 (b) seçilirse bu iş geri gelir. |
| X-7 | Eski cihaz kopyalarının sahipliğe bağlanması, sahipsiz kurtarma, eski mali yerel kopyaların taşınması (240 §15–§17, görev 1) | 240 §15–17 | Cihazlar temiz kurulumda boş başlar (§8.7). Kod çalışmaya devam eder (yeni sistemde de cihaz ↔ kullanıcı ayrımı gerekir); yalnız eski veriye yönelik kabul ölçütleri düşer. |
| X-8 | 7a'nın "model 1 istemcisinin teslim / maaş yollarının ölçümü" kısmı | 229 §9 satır 7a | Model 1 üretim teslimi D1'de kapalı (M2402). Eski alanların (prosesUcretleri, bolumTahakkuklari, maas) okuma gizliliği ise zorunlu kalır (Z-12). |
| X-9 | Geri al (`*-geri-al.sql`) çiftlerinin canlı geri dönüş aracı olarak kabul ölçütü | 221 §0 Y2 | Temiz kurulumda geri dönüş = önceki yedek / önceki proje. Geri al dosyaları yerel sınama aracı olarak kalır (şema gidiş-dönüş denetimi) ama canlı kurulum ölçütü değildir. **Seçim** — itiraz edilirse geri gelir. |
| X-10 | Eski 081 teslim yolunda sunucu fiyat doldurma (7b-2 düzeltmesinin bir kısmı) | kullanıcı 17 Aralık 7b-2 mesajı | K-T3 (a) ile. İlke korunur, uygulandığı yer değişir (§6). |

## 3. Eski modelden yeni sistemin HÂLÂ kullandığı yollar — güvenli tutulacaklar

D1'de yeni sistem stok, ayırma, mal kabulü, üretim ve hakedişi `stk2_*` tablolarıyla yürütür; aşağıdakiler eski modelden gelir ve
kullanılmaya devam eder. Bunların korumaları gevşetilmez (çevrimdışı kilit v1.557, Jut v1.556, b3a / b3a2, S-3 dahil).

| Yol / tablo | Yeni sistemde kim kullanır | Bugünkü koruma | Durum |
|---|---|---|---|
| `tanimlar` (kullanıcılar, yetkiler, renk / ölçü / proses, firma) | bütün ekranlar | 7-0a `a0_tanim_gizli_anahtar_koru`, b3a2 | 7-0a yerel kabul (239 §6.11) |
| `urunler` + `stk_varyant` / `stk_renk` / `stk_olcu` (ürün ve varyant kimlikleri) | ürün kartı, model 2 fişleri (varyant kimliği) | `korumali_yaz` (7-0a), fiyat gizliliği M7-0b1 | 7-0b-1 için 240 §14: "yerel kapanış VERİLMEDİ" kaydı var; sonraki durum bu belgede yeniden doğrulanmadı |
| `cariler` (maaş dahil) | cari kartı, hakediş carisi | `korumali_yaz`, b3a2 | maaş okuma gizliliği 7a — başlanmadı |
| `car_hareket`, `stk_fis` (para fişi ailesi: tahsilat, ödeme, virman, gider / gelir, çek; hakediş onayı / düzeltme cari satırı), `kas_*` | cari kartı, kasa, hakediş onayı (M4-3 / M4-4 `stk_fis` para + `car_hareket` yazar) | `fis_kes` (D1'de yalnız stoksuz satır, S-3), M7b1 okuma / iptal kuralları | 7b-1 dar yerel kabul (kullanıcı, 17 Aralık; sınırlar 240 §27) |
| `siparisler`, `siparis_kalemleri` | sipariş girişi, alış siparişi → A2 mal kabulü (kalem eşleme), planlama | M7b2 (yazma + okuma) | 7b-2 yerel; kabul verilmedi (§6) |
| `lst_kayit` (teklif, fatura listesi, fiş defteri, koli, görev, model, mesaj) | teklif, fiş defteri | fiş defteri maskesi (7b-1); teklif / fatura maskesi yok | 7b-3 zorunlu (Z-11) |
| `cop`, `silinen_arsiv`, `gunluk`, `degisiklik` | çöp, geri alma, açılış eşitleme | M7-0b1 / M7b1 / M7b2 sarmalayıcıları | ilgili dilimlerle |
| `uretim`, `uretim_atamalari`, `stok_rezervasyonlari` | model 2 üretimin üst kaydı **ölçülmedi** (A3'ün eski `uretim` satırını ne ölçüde kullandığı bu belgede doğrulanmadı) | M2201 / M2402, b3a | Z-1 kurulum ölçümünde netleşir |
| `fis_kes` stok yolu, `stokFisiKes`, eski rezervasyon (`fis_kes_rez`), 081 / 089 / 079 / 080 ürünlü yollar | **kullanılmaz** (D1'de M2003 / M2080 / M2402) | kapalı kalmalı | Z-5: istemcide bu yolları D1'de göstermemek |

## 4. Yeni sistemin çalışması için ZORUNLU işler

### Z-A Kurulum altyapısı
- **Z-1 Tek sıralı kurulum betiği + tam sınama.** `den210y-kur.sh` sırası + 208 + M1, M2, M3, M4-mali, M4-2, M4-3, M4-4, M4-5, M4-5b,
  M7-0a, M7-0b1, M7b1 (cari, fiş-kasa, satır koru), M7b2 — boş, Supabase rollerini taklit eden tabanda TEK zincir. Bugün bu paketler
  hiç tek zincirde kurulmadı: model 2 takımları (a1…a4s3) M7-0a / M7-0b1'e kadar olan şablonlarda koştu (239 §6.10 satır 10; M4 paketleri + M7-0b1 birlikte yalnız 240 §22 ölçüm düzeneğinde);
  `den210y_m7*` zinciri (M7b1, M7b2) ise `stk2_*` içermiyor (yerel veritabanlarında sayıldı: 0 tablo). Ölçüt: kurulum ilk hatada durur,
  sonra A1–A4 sunucu takımları + K12/K16 gizlilik ölçümleri + `kosu.sh` bu tabanda AYNI.
- **Z-2 Supabase'e özgü nesnelerin envanteri ve kurulumu:** `auth` ile ilişkiler, storage kovası ve politikası (canlıda `storage.objects`
  "gorsel_yonetici_yazar" → `yonetici_mi`; kova adı depoda yok — envanterden okunur), `pg_cron` işleri (`gun-sonu.sql`, `site-bildirim.sql`),
  Edge Function'lar (`supabase-*-fonksiyonu.ts`) ve gizli değerleri, Realtime yayını. "Gerçek Supabase / Realtime önkoşulları" açığı
  burada kapanır; yerel PG'de ölçülemeyenler ayrı yazılır.
- **Z-3 D1 ile açılış:** kurulum sonunda `stk2_ayar.acik_donem` D1; D0 → D1 dönem açma işlevi kullanıcı ekranına konmaz (221 kuralı).
  Boş D0 olduğundan G-1 / G-2 boş geçer — bu kurulumda ölçülür.
- **Z-4 Eski istemciyi dışlama:** mevcut sürüm kapısı yöntemi (istek başlığı `x-atolye-surum`, sunucuda `min_istemci_surum` — 240 §22.1) yeni kurulumda
  temiz kurulum sürümüyle başlar; eski istemci yazamaz ve okumada açık iletiyle durur. Ölçüt: 938 ve öncesi istemci → ret, yeni istemci → geçer.
- **Z-5 İstemcide D1 dışı yolların kapatılması:** D1'de reddedilecek eski ürünlü yollar (081 satış teslimi, 089 ürünlü cari fişi, eski
  stok kartı giriş / çıkış, açılış ACL, numune) ekranda sunulmamalı ya da yeni karşılığına yönlenmeli; kullanıcı her seferinde sunucu
  reddiyle karşılaşmasın. Uygulamadaki "Veritabanını Sıfırla" düğmesinin kapsamı eski 7 tabloyla sınırlı (§8.6) — yeni sistemde kapatılır
  ya da sunucu işlevine bağlanır.
- **Z-6 İlk kurulum verisi:** Yönetici kaydı, Tanımlar (depolar, birimler, renk / ölçü, prosesler), ücret tanımları (dilim 1 ekranı) ve
  **açılış stoğu**. Açılış stoğunun yeni modeldeki yolu (GİR fişi nedeniyle mi, ayrı açılış fişi mi) için karar YOK — sayım (SAY) 222 §10'da
  açık karar. Veri yoksa açılış stoğu GİR ile girilebilir; bu bir öneri, karar kullanıcıda.

### Z-B D1'de eksik iş akışları
- **Z-7 Satış sevki (A5'in en küçük kapsamı):** sipariş bağlı satış çıkışı (irsaliye), ayırmadan (A2 AYR) düşme, faturasız sevk "faturalanmayı
  bekliyor" (237 C). Koli dağılımı, satış birimi, ambalaj / çeki (A5'in geri kalanı) **zorunlu değil** önerisi — karar kullanıcıda.
- **Z-8 Fatura (dilim 8):** satış faturası (sevkle birlikte A1 / sonradan D1) ve alış faturası (mal kabulüne D2), MB-8 (Σ faturalanan ≤
  kaynak satır), cari tek kayıt. **Fiyat kuralı (kullanıcı, 17 Aralık 7b-2 mesajından taşınan):** fiyatı görmeyen kullanıcı fiziksel
  işlemi yapabilir; fiyat gerektiren mali belgede fiyatı sunucu kaynak kalemden alır, istemci gizli fiyat göndermez ve yanıttan öğrenmez;
  fiyat gerçekten yoksa belge fiyatsız kesinleşmez (239 K-11, 238 K-6/7-3: sessiz sıfır yok). Bugün kodda uygulanmış bir "fiyat eksikse
  kesinleştirme" kuralı YOK: eski `fisYaz` eksik fiyatı 0 sayar (`078-fisyaz.jsx`, `birimFiyat || 0`) — yeni yazıcıda bu davranış
  alınmaz.
- **Z-9 Ürünlü cari fişinin karşılığı:** eski Y1 (089) D1'de kapalı; karşılığı Z-7 + Z-8 (birlikte yazım A1) ile gelir — ayrı yazıcı
  gerekmez (öneri).
- **Z-10 S-3 tam bütünlüğü (dilim 5'in kalanı):** A4-S3a gerçek yazıcı listesi, S3b–S3d, MB-7 — Z-7 / Z-8 yazıcılarıyla birlikte ölçülür
  (237 §2a sırası).

### Z-C Gizlilik ve yetki (eski tablolar yeni sistemde kullanıldığı için)
- **Z-11 7b-2 kapanışı + 7b-3 teklif / fatura** (§6; 240 §29.2 somutlaştırması).
- **Z-12 7a ücret / maaş okuma gizliliği** — gizli maaşın sıfır sayılması 7a'nın kabul engeli olarak kalır.
- **Z-13 Dilim 6 iz sütunları ve işlem geçmişi yetkisi** (A4-O4).
- **Z-14 Açık kalan ölçümler:** o4 kapalı kipteki 14/1; 7-0b-1 yerel kapanışı (240 §14 kaydı); bunlar geçiş işi değildir.

### Z-D Uçtan uca
- **Z-15** A4-K1 (reçete → teslim → hakediş → onay → cari → geri alma) ve Z-7 / Z-8 ile satış zinciri (sipariş → ayır → sevk → fatura →
  tahsilat → geri alma); A7'nin yalnız yeni model kısmı (bölüm 7 örneği, yarış çiftleri, performans). Kesim provası çıkarıldı (X-4).

## 5. Kurulumda kullanılmayacak eski nesneler (silme YOK — yalnız yeni kuruluma alınmaz; K-T2 (a) ise)

- `eski_*` tabloları ve onlara bakan görünümler (`car_eski_hareketler_g`, `stk_eski_hareketler_g`, `stk_eski_varyantlar_g`,
  `kas_muhasebe_g` — bağımlılığı Z-1'de ölçülür), göç / geçiş / geri dönüş işlevleri (`*_goc`, `*_gecis`, `*_geri_don`; editor 2-3, 5-6,
  8, 10-11, 13-14, 17 numaralı dosyalar).
- Ücret taşıma öneri işlevleri (X-1) — M4-mali içinde; paketten ayıklamak kod değişikliğidir, **seçim:** kurulur ama ekranı gösterilmez.
- `veri_sifirla` (v1.730.2) — eski tablo listesiyle yazılmış; yeni kurulumda yerine §8.4'teki işlev gelir (onaydan sonra yazılır).

## 6. 7b-2 düzeltme işinin yeni plana göre durumu (görev 13)

Kullanıcının 17 Aralık 7b-2 talebi ve bu plandaki karşılığı:

| Talep | Yeni plandaki yeri |
|---|---|
| Sipariş fiyatı korumasının ölçülen sonuçlarını koru | M7b2 yazma / okuma koruması aynen kalır (K16 SONRA 234/0, K17 SONRA 84/0). |
| Teslimi fiyat iznine bağlama; fiyatı sunucu kaynak kalemden alsın | D1'de eski teslim kapalı (M2003); yeni modelde mal kabulü / sevk cari yazmaz → fiziksel işlem fiyattan bağımsız. Sunucu fiyatı kuralı Z-8'e zorunlu girdi. M7b2'deki teslim engeli (`mg_siparis_mali_koru`, `car_hareket` + `ek.kalemId`) yalnız eski yolu ve 255 / 239 / 089 sipariş bağlı cari satırlarını etkiler; D1'de bu yollar da kapalıdır. K-T3 (a) ise eski yola dokunulmaz; istemcideki 081 ön denetim iletisi Z-5 ile birlikte kalkar. |
| Fiyat gerçekten eksikse mevcut mali kesinleştirme kuralı | Uygulanmış kural yok (Z-8 notu); karar 239 K-11 "fiyatsız kesinleşmesin" Z-8'de uygulanır. |
| Yetki daralınca eski bekleyen kayıt park edilsin, yeni fiziksel işlemler topluca kilitlenmesin | **Zorunlu kalır** (yeni sistemde de yetki çalışırken değişebilir). Bugünkü seçim (240 §29.7): `siparis:data` parkında bekleyen fiziksel yazmalar da görme dönene kadar bekliyor; düzeltilecek. |
| Fiyatsız yeni kalem, teslim, satın alma planlaması ekran ölçümü; farklı geçerli ürün / varyantla sınama verisi | Fiyatsız yeni kalem ve satın alma planlaması **zorunlu** (sipariş girişi yeni sistemde de var). Teslim ölçümü yeni yollarla (A2 mal kabulü; Z-7 sevk) yapılır. |
| KDV oranını açık bırakma seçimi ↔ alan bazlı izin kararı; oran ≠ tutar gerekçesi | **Zorunlu** (belge işi, kod yok). |
| Teklif → sipariş dönüşümünde gizli fiyatın sıfıra dönüşmesi riski, 7b-3'ün ilk yazma ölçümü | **Zorunlu** (Z-11). |

Öneri: görev 13 bu kapsamla yeniden tanımlansın ve 7b-2'nin dar yerel kabulü bunlardan sonra sunulsun. Eski teslim yolunda kod
değişikliği bu belgede yapılmadı.

## 7. Bitiş listesi (yeni sistem "kullanıma hazır" iddiası için; her madde yerel ölçümle, ayrı kabul)

Sıra bağımlılığa göredir. Hiçbir madde canlı onayı değildir; canlı kurulum ayrıca onaylanır.

| # | Madde | Bugünkü durum (kaynak) | Bitti sayılır |
|---|---|---|---|
| B-1 | K-T1 … K-T5 kararları | yok | kullanıcı kararı kayıtta |
| B-2 | Z-1 tek zincir kurulum + tam takım | paketler ayrı şablonlarda sınandı; birlikte kurulmadı | tek betik, ilk hatada durur; A1–A4 + gizlilik ölçümleri + `kosu.sh` AYNI |
| B-3 | Z-11 7b-2 kapanışı (§6 kalanları) → 7b-2 dar yerel kabul | 7b-2 yerel, kabul verilmedi | kullanıcı kabulü |
| B-4 | Z-11 7b-3 teklif / fatura | kod yok (240 §29.2 plan) | yerel kabul |
| B-5 | Z-12 7a ücret / maaş | **ölçülen sunucu kapsamı yerel kabul edildi** (956, 18 Aralık — 247 §6); kabul dışı açık sınırlar 247 §6.1 | son adayda yeniden koşu; §6.1 açık sınırları |
| B-6 | Z-13 dilim 6 iz | başlanmadı | A4-O4 rol rol ölçüm |
| B-7 | Z-7 satış sevki (en küçük kapsam) | A5 başlanmadı; kapsam belgesi yok | kapsam belgesi + yerel kabul |
| B-8 | Z-8 fatura (dilim 8) | başlanmadı; kapsam belgesi yok | kapsam + MB-8 + fiyat kuralı ölçümü + yerel kabul |
| B-9 | Z-10 S-3 kalanı | ortak altyapı yerel kabul (M4-5); S3a–d ölçülmedi | 5-K ölçütleri gerçek yazıcılarla |
| B-10 | Z-5 istemcide D1 dışı yolların kapanması + sıfırlama düğmesi | yok | ekran senaryoları |
| B-11 | Z-6 ilk kurulum verisi + açılış stoğu kararı | karar yok | kararlı yol + senaryo |
| B-12 | Z-15 uçtan uca (A4-K1 + satış zinciri) | koşulmadı | tek zincir, başlangıca dönüş |
| B-13 | Z-2 Supabase / Realtime önkoşulları + Z-4 eski istemci dışlama | açık | deneme projesinde ölçüm (ayrı onay) |
| B-14 | Z-14 o4 14/1, 7-0b-1 kapanışı | açık | yerel kabul ya da kararla kapsam dışı |
| B-15 | §8 sıfırlama / kurulum provası | plan (bu belge) | yerel provada adım adım, sonra ayrı onayla canlı |

## 8. Sıfırlama planı (somut; ŞİMDİ HİÇBİR ŞEY SİLİNMEZ)

### 8.1 İlkeler
- Her silme ve canlı kurulum adımı ayrı, açık kullanıcı onayı ister (O-1 … O-6 aşağıda). Claude canlıya bağlanmaz, SQL çalıştırmaz;
  betikleri kullanıcı çalıştırır.
- Önce doğrulanmış yedek, sonra salt okur envanter, sonra işlem. Her işlem tek SQL işleminde (hata → hiçbir şey değişmez) ve sonunda
  kalan satır sayılarını raporlar (v1.730.2 `veri_sifirla` deseni).
- Bilinmeyen tablo / nesne sessizce silinmez (CASCADE yok; dış bağ varsa liste verip durur — v1.730.2 deseni).
- Cihazlarda gönderilmemiş kayıt varken o cihaz sıfırlanmaz (Jut v1.556 kuralı; firma değiştirme kuralı 1 ile aynı).

### 8.2 Adım 0 — yedek (O-1 öncesi, silme yok)
1. Gece yedeği işinin son koşusu başarılı mı (GitHub Actions + OneDrive `AtolyeYedek/<tarih>` içinde `TAMAM.txt`)? Değilse elle koşturulur.
2. **Saklama kuralı uyarısı:** gece yedeği 30 günden eski klasörleri siler (en yeni 7 hariç). Sıfırlama öncesi yedek bu kuralla
   kendiliğinden silinirdi → klasör `AtolyeYedek` dışına ya da tarih biçimi taşımayan bir ada (ör. `AtolyeYedek-sifirlama-oncesi`) kopyalanır.
   Betik "AtolyeYedek'teki başka dosyalara dokunulmaz" diyor; tarih biçimli olmayan ad yeterli mi **ölçülmedi** — klasör dışı kopya önerilir.
3. Yedeğin geri yüklenebildiği `stok-v2/yedek/prova-geri-yukle.sh` ile sınanır (envanter eşitliği).
4. Kapsam dışı kalanlar ayrıca kaydedilir: storage DOSYALARI (yedekte yok — dökümde yalnız kova kayıtları), Edge Function gizli değerleri,
   proje ayarları, cron işleri (yedek betiğinin kendi "kapsam dışı" listesi).

### 8.3 Adım 1 — salt okur envanter (kullanıcı çalıştırır, yazma yok)
- `stok-v2/guvenlik/25-canli-tam-yapi-salt-okur.sql` ve `8-yedek-envanter-salt-okur.sql`: tablo başına satır sayısı, işlev özetleri,
  auth kullanıcı sayısı, storage kova başına dosya sayısı / bayt, `pg_cron` işleri.
- Çıktıdan sıfırlama listesinin (§8.4) canlıdaki karşılığı çıkarılır; listede olmayan ama veri taşıyan tablo varsa karar sorulur.

### 8.4 Veritabanı

**K-T2 (a) yeni proje — önerilen:**
1. Yeni proje açılır (kullanıcı). Z-1 betiği + Z-2 nesneleri kurulur (O-3). Yönetici ve Tanımlar girilir (Z-6).
2. Eski projede **hiçbir şey silinmez.** Eski istemci de yeni istemci de eski projeye yazmamalı: eski projenin sürüm kapısı yükseltilir
   ya da yazma hakları kapatılır (O-4; yöntem seçimi o adımda, salt okur arşiv amacıyla).
3. `firmalar.json` firma kodu yeni projeye çevrilir (`firma-ekle.js`); cihazlar yeni firmaya geçer (§8.7).
4. Eski projenin silinmesi ayrı ve en son onaydır (O-6); en az bir doğrulanmış yedek klasör dışında durmadan önerilmez.

**K-T2 (b) mevcut projede sıfırlama — yedek yol:**
Yeni bir sıfırlama işlevi (v1.730.2 deseni: yalnız SQL Editor, `'SIFIRLA'` onayı, tek işlem, dış bağ ön denetimi, rapor) aşağıdaki
listeyle yazılır ve önce yerel provada sınanır (O-2), sonra canlıda (O-5):

| Grup | Tablolar (yerel taban + paketlerden okundu; canlı listesi §8.3'ten doğrulanır) | İşlem |
|---|---|---|
| Eski stok / iş verisi | `stk_hareket`, `stk_fis`, `stk_varyant`, `stk_renk`, `stk_olcu`, `urunler`, `urun_renk_gorselleri`, `cariler`, `car_hareket`, `kas_hareket`, `kas_cek`, `kas_hesap`, `cek_gorselleri`, `siparisler`, `siparis_kalemleri`, `uretim`, `uretim_atamalari`, `uretim_silinen`, `stok_rezervasyonlari`, `onaylar`, `lst_kayit`, `cop`, `silinen_arsiv`, `gunluk` | boşalt |
| Eski yan defterler | `fis_cek_iz`, `fis_karsilanan_iz`, `fis_sayac` (numara sayacı — sıfırlanır mı **karar**), `pln_istek`, `rez_sunucu_fis`, `rez_tuketim_iz`, `stk_istemci_iz`, `uis_istek` | boşalt (sayaç kararı ayrı) |
| Model 2 (M1–M4-5) | M1: `stk2_fis`, `stk2_hareket`, `stk2_istek`, `stk_bakiye`, `stk_kaynak_bag`, `urun_birim`, `urun_stok_ayar` · M2: `stk2_kabul`, `stk2_kabul_satir`, `stk2_kalem_esleme`, `stk2_ihtiyac`, `stk_tahsis`, `stk2_tahsis_bakiye`, `stk2_tahsis_kaynak_bag`, `stk_yolda_bag`, `stk2_yolda_bakiye`, `stk2_yolda_kaynak_bag`, `stk_tartim`, `stk2_tartim_gecmis` · M3: `stk2_uretim*`, `stk2_atama`, `stk2_usta_*`, `stk2_hurda_*`, `stk2_recete_dogrulama`, `stk2_yolda_coz_belge` · M4: `stk2_iscilik_kayit`, `stk2_iscilik_iz`, `stk2_ucret_istek`, `stk2_hakedis*`, `stk2_mali_fis`, `stk2_mali_fis_satir`, `stk2_hakedis_duzeltme*`, `stk2_mali_duzeltme_fis` · M4-5: `stk2_s3_bag`, `stk2_s3_grup_istek`, `stk2_s3_iade_bag` | boşalt |
| Model 2 tanım / ayar | `stk_depo`, `birim`, `birim_donusum`, `stk2_neden`, `stk2_donem`, `stk2_ayar`, `stk2_ucret_tanim`, `stk2_bolum_proses`, `stk2_calisan_sinif`, `stk2_iscilik_sinif*`, `stk2_tartim_ayar`, `stk2_ambalaj_dara`, `stk2_a3_durum_izin` | **karar:** paket kurulumunun yazdığı başlangıç satırları (ör. D0 / D1 dönem, nedenler) korunmalı; boşaltma değil "kurulum değerine dönüş" gerekir — işlev bunu ayrı yapar |
| Paket yedek tabloları | `stk2_a3_b3a_yedek`, `stk2_a4o_yedek`, `stk2_a4d_yedek` (geri al için hak yedekleri) | dokunulmaz (geri al bunlara bağlı) |
| Gizlilik kayıtları | `mali_gizlilik` (bayraklar), `mali_gizlilik_gunluk` | bayraklar korunur; günlük boşaltılır mı **karar** |
| Korunan | `tanimlar` (yalnız kullanıcılar + giriş ayarı kalır — v1.730.2 kararı), `kas_ayar` (kurlar boşalır), `degisiklik` (sayaçlar +1), `surum`, `site_*`, `gun_sonu_gonderim` | v1.730.2 ile aynı |
| Eski geçiş artıkları | `eski_*` tabloları ve bağlı görünümler, göç / geçiş işlevleri | v1.730.2 bunları zaten siliyordu; yerel tabanda (`den210y`) hâlâ var → canlıda var mı §8.3 envanterinden okunur; silme ayrı onay (O-5) |
| auth kullanıcıları | `auth.users` | dokunulmaz (Tanımlar kullanıcı listesiyle eşleşmesi korunur) |

### 8.5 Dosya / depo alanları
| Alan | Ne var | Plan |
|---|---|---|
| Supabase Storage | canlıda en az bir kova ve `gorsel_yonetici_yazar` politikası; kova adı ve içerik depoda yok | §8.3 envanteri; dosyalar gece yedeğinde YOK → silmeden önce ayrı indirme (O-1 kapsamı). (a)'da eski projede kalır. |
| Görseller (veritabanında) | `urun_renk_gorselleri`, `cek_gorselleri`, `urunler.kapak_resmi / renk_resimleri` (base64) | veritabanı sıfırlamasıyla birlikte (§8.4) |
| OneDrive `AtolyeYedek` | gece yedekleri | silinmez; sıfırlama öncesi yedek klasör dışına (§8.2) |
| GitHub Actions gizli değerleri | `YEDEK_DB_HOST / KULLANICI / PAROLA`, OneDrive erişimi | (a)'da yeni projeye çevrilir (O-3 sonrası); eski proje yedeği ayrı karar |
| GitHub Pages | `firmalar.json`, `surum.json`, `index.html`, son 3 HTML | `firmalar.json` (a)'da çevrilir; `surum.json` yayın onayı ayrı; eski HTML'ler `yap.sh` kuralıyla, ek silme yok |
| Edge Function'lar, `pg_cron` | gün sonu, e-posta, kullanıcı, kur, site bildirimi | (a)'da yeni projeye kurulur; gün sonu dosyası yeniden üretilir (`gun-sonu-sunucu.js`) — yapıştırma ayrı onay |

### 8.6 Uygulamadaki "Veritabanını Sıfırla" düğmesi neden kullanılmaz
`src/100-app.jsx` `veritabaniSifirla` yalnız 7 eski tabloyu istemci yazmasıyla boşaltır (`urunler`, `siparisler`, `uretim`, `cariler`,
`stok_rezervasyonlari`, `onaylar`, `cop`) ve Tanımlar'ı boşaltır; `car_hareket`, `stk_fis`, `kas_*`, `lst_kayit`, `stk2_*` ve hakediş
tablolarına dokunmaz. Gizlilik etkinken KR165 ile zaten durur. Temiz kurulumda yarım sıfırlama üretirdi → Z-5'te kapatılır ya da sunucu
işlevine bağlanır.

### 8.7 Cihaz kayıtları
Her cihazda uygulamanın tuttuğu yerel kayıtlar (koddan okundu):
- IndexedDB `atolye-depo` (varsayılan firma) / `atolye-depo@<ref>` (diğer firmalar), depo `kv` — bütün yerel kopyalar, bekleyen kayıt
  defteri dahil (`depo-koprusu.js`).
- IndexedDB `stk2-hakedis-belirsiz` (anahtarlar firma / kullanıcı sahipli).
- localStorage: `atolye:` / `atolye:@<ref>:` önekli anahtarlar, `UYGULAMA_DIS_ANAHTARLARI` (`060-depo.jsx`: oturum, bekleyen yazma,
  bekleyen kayıtlar, cihaz kimliği, görünüm …), firma saklama kutuları `firma:sakli:<ref>`, `firma:secim`.
- Servis çalışanı (`sw.js`) önbellek tutmaz — sıfırlanacak önbellek yok.

Sıra (her cihaz için; O-4 sonrası):
1. Cihaz çevrimiçi açılır; bekleyen kayıt defteri boş olmalı (Jut). Boş değilse eski projeye gönderilir ya da JSON yedeği alınır —
   **sessiz atma yok**.
2. (a) yolunda: firma kodu ile yeni projeye geçilir. Firma değiştirme kuralları (032) eski firmanın anahtarlarını saklama kutusuna kaldırır,
   yerel depo zaten ayrı → eski kopya **silinmeden** ayrı kalır, yeni kurulumla karışmaz. (b) yolunda: aynı proje kaldığı için eski yerel
   kopya yeni boş bulutla çakışır; bunu önleyecek "kurulum kimliği" denetimi bugün YOK → (b) seçilirse cihaz temizliği elle (tarayıcı site
   verisini silme) ya da yeni bir istemci denetimiyle yapılmalı (ek iş, Z-5'e eklenir).
3. Eski firma kopyalarının cihazlardan silinmesi en son, ayrı onay (O-6). Yöntem: tarayıcının site verisi silme ya da firma kutusunu
   temizleyen bir ekran (yok — yazılırsa ayrı iş).

### 8.8 Onay noktaları (sıra)
| # | Onay | İçerik |
|---|---|---|
| O-1 | Yedek | Adım 0 yedeği + storage dosyalarının indirilmesi; klasör dışı kopya |
| O-2 | Yerel prova | Z-1 kurulum + (b) seçildiyse sıfırlama işlevinin yerel kopyada sınanması (silme yalnız yerel kopyada) |
| O-3 | Deneme / yeni proje kurulumu | (a): yeni projeye kurulum; ilk kullanıcı |
| O-4 | Eski projeyi yazmaya kapatma | sürüm kapısı ya da hak kapatma; cihaz geçişi başlar |
| O-5 | (b) yolunda canlı sıfırlama | yalnız (b) seçildiyse |
| O-6 | Kalıcı silme | eski proje / eski cihaz kopyaları / eski yedekler — en son, ayrı ayrı |

### 8.9 Geri dönüş
- (a): yeni proje çalışmazsa firma kodu eski projeye geri çevrilir; eski proje yazmaya yeniden açılır (O-4'ün tersi). Veri kaybı yok
  çünkü eski proje silinmedi.
- (b): sıfırlama tek işlem olduğundan yarıda kalmaz; geri dönüş yalnız yedekten geri yüklemedir (8.2 adım 3'te sınanmış olmalı).

## 9. Bu belge ne söylemez / ne ölçülmedi
- Canlının tablo listesi, satır sayıları, storage kovaları, cron işleri ve auth kullanıcı sayısı okunmadı (§8.3 kullanıcı çalıştırır).
- A2 / A3'ün kabul durumları bu belgede yeniden doğrulanmadı; raporlar `stok-v2/model2/A2-RAPOR.md`, `A2E-KAPANIS.md`, `A3-RAPOR.md`.
- Model 2 üretiminin eski `uretim` satırına bağımlılığı ölçülmedi (Z-1'de netleşir).
- Ücretsiz Supabase planında ikinci proje açılabilirliği, web sitesinin bugünkü kullanımı ölçülmedi.
- "Kullanıma hazır", "canlıya hazır" iddiası yok; bitiş listesinin hiçbir maddesi bu belgeyle kapanmadı.

## 10. Kararlar ve ilk tek kurulum sınaması (17 Aralık, 2. tur)

### 10.1 Kullanıcının kararları

| Karar | Seçilen |
|---|---|
| K-T1 | Doğrudan yeni model D1 ile başla. |
| K-T2 | Yeni Supabase projesinde temiz kurulum. Eski proje geri dönüş için geçici kalır. |
| K-T3 | D1'de kapalı eski teslim yolu (081) geliştirilmez; yeni sevkiyat yolu (A5) tamamlanır. |
| K-T4 | Kullanıcılar yeni projede yeniden tanımlanır; hesap ve yetkiler açıkça atanır. |
| K-T5 | Müşteri portalı / vitrin bağlantısı şimdilik KAPALI; yeni sistem doğrulanınca yeni projeye bağlanır. |

Ek kural (kullanıcı): "Yeni proje, uygulamanın hâlâ kullandığı eski tablo ve işlevlere olan bağımlılığını ortadan kaldırmaz. Tek
kurulum zinciri bunları da içermeli." Yeni proje oluşturma, ücretli kaynak, veri silme ve yayın bağlantısı değişikliği YAPILMADI; bunlar
somut kurulum sonucuyla tek bir uygulama planında sunulacak.

### 10.2 Tek kurulum zinciri (app dalı `claude/model2-yerel`)

- Betik: `stok-v2/temiz-kurulum/kur.sh <yeni_db>` (`YONETICI_EPOSTA` zorunlu). Var olan tabanın üstüne kurmaz, ilk hatada durur.
  80 adım: yerel Supabase taklidi → eski tablolar (yalnız yapı, tohum satırı yok) + v2 köprüleri + fiş defteri → canlıya kurulduğu
  belgelenen paketler (den210y sırası) → model 2 (M1…M4-5b) → gizlilik (M7-0a…M7b2) → ilk Yönetici, D1, sürüm kapısı, üç gizlilik
  bayrağı. Her bölümden sonra "iş verisi satırı yok" denetimi.
- Depo dışı paketler `stok-v2/temiz-kurulum/dis/` altına birebir kopyalandı (köken ve sha256: `dis/OKU.md`; kaynaklarıyla `cmp` aynı).
- Sınama: `test/temiz-kurulum/sina.js` → `test/temiz-kurulum/cikti/sina.txt`. İki boş tabana kurar, sonra uygulamanın oturum yolundan
  (authenticated + JWT + `x-atolye-surum`) işlem dener.

**Ölçülen sonuç (yerel PostgreSQL 16; canlı değil): 40 geçti, 0 kaldı, 3 eksik.**

| Grup | Ölçülen |
|---|---|
| K kurulum | İki boş tabana hatasız. Şema md5 iki kurulumda aynı (pg_dump'ın rastgele `\restrict` satırı hariç). İş verisi 0. Kurulumun kendi izi: `silinen_arsiv` 1 (boş Tanımlar görüntüsü), `mali_gizlilik_gunluk` 3 (bayrak açılışı, değiştiren "sunucu"). |
| D başlangıç | Açık dönem D1. Sürüm kapısı eski sürümü ve başlıksız yazmayı AT001 ile reddeder, güncel sürümü kabul eder. Üç gizlilik bayrağı açık. |
| Y kullanıcı | Yalnız Yönetici kullanıcı listesine yazar (dar kullanıcı ve listede olmayan hesap 42501). Dört rol kullanıcısı açıkça tanımlandı. |
| T tanım | Renk / beden tanımı → sunucu aynası. Ürün açma (istemcinin `urunler` INSERT yolu) ve varyant açma (`stk_yaz varyantAc`) D1'de çalışır. Depo / birim / neden / ürün stok ayarı oturumla kurulur. Dar kullanıcı ürün ve depo açamaz. |
| S stok | GİR, ÇIK (neden zorunlu), TRF, geri al çalışır. Stoksuz çıkış M2060 ile reddedilir (eksi stok kırpılmaz). |
| A alış | Cari, alış siparişi + kalem (`alt_yaz`), kalem eşleme, mal kabulü (2 koli = 20 çift, ALG). Kalem görünümünde 20 kabul, 10 bekliyor. |
| E eski yol | `stk_yaz satirlar` ve `fis_kes` stok ailesi D1'de M2003 ile reddedilir. |
| M mali | Bağımsız mali fiş (`fis_kes` para ailesi) muhasebe kullanıcısıyla kesilir; dar kullanıcı KR168 ile reddedilir. |
| G gizlilik | Ürün fiyatı Yönetici'ye açık, dar kullanıcıya maskeli, yalnız alış izni olana yalnız alış açık. Ürün fiyat sütunu, sipariş kalemi fiyat sütunu ve `car_hareket` doğrudan okunamaz (42501). |
| Z denetim | `stk2_denetim_v` bulgusuz. |

**Ölçülen eksikler (A5 / dilim 8):**
- P-1: Satış kalemi için ayırma ihtiyacı açan kullanıcı işlevi yok. `stk2_ihtiyac_ac` iç işlev; `satis_kalem` sahip türü şemada var. Satış siparişine D1'de mal ayrılamaz.
- P-2: Model 2'de satış sevki / irsaliye fiş türü yok (türler: ACD, ACL, AKT, ALG, AYR, CIK, COZ, DEV, GIR, IAD, KAP, MAM, SAY, TRF, TUK, UST, YCZ, YOL).
- P-3: Fatura işlevi yok.

### 10.3 Zincir bulguları (uygulama planına girecek)

- **A-1 Temel şema bir yeniden kuruluştur.** Eski tabloların ilk DDL'i depoda yok. Zincir `eski-tablolar.sql` ile `sema-tamamla.sql`'i
  kullanır; bu ikincisinde sütun türleri istemci şemasından tahmin edilmiştir. Gerçek projede temel şemanın kaynağı için üç seçenek
  var. Karar uygulama planında verilecek:
  - (a) canlıdaki `kurulum_betigi()` çıktısı;
  - (b) gece yedeğinin şema dökümü (`public.dump`, şema kısmı);
  - (c) bu depodaki yeniden kuruluş.

  (a) ve (b) canlıdan **salt okur** alınır; kullanıcı çalıştırır. Bu madde kapanmadan "zincir canlıyla aynı" denmez.

  **Ölçüm (17 Aralık, görev 19; karar yeniden açılmadı):** zincirdeki 1289 public sütun, depodaki test dışı SQL kaynaklarının bildirimiyle
  karşılaştırıldı (`test/temiz-kurulum/sema-kaynak.py`, çıktı `cikti/sema-kaynak.txt`). Önce: 1102 aynı, **3 tür farkı** (`cariler.kod`,
  `urunler.sezon_yili`, `urunler.stok_no` — kaynakta integer, zincirde text), 10 varsayılan / NOT NULL farkı, kaynaktaki 2 tekil indeks
  (`cariler_kod_tekil`, `urunler_stok_no_tekil`) eksik. Yeni adım `temiz-kurulum/sema-kaynak-hizala.sql` + kaynak dosyalar olduğu gibi
  (cari-kodu, sezon-yili, barkod-semasi, satis-para-birimi, recete-gerceklesme, harici-barkod, kdv-orani, siparis-ek, tablo-ek):
  sonra **1105 aynı, tür / kısıt farkı 0, iki indeks kurulu**. **184 sütun / 18 tablo kaynaksız** (ilk DDL depoda yok: cariler, siparisler,
  siparis_kalemleri, urunler'in bir kısmı, uretim, uretim_atamalari, stok_rezervasyonlari, cop, onaylar, gunluk, tanimlar, eski_* arşivleri):
  türleri tahmin olarak kalır. Kesinleşmeleri için canlıdan salt okur çıktı: `temiz-kurulum/canli-sema-tur-salt-okur.sql` (kullanıcı
  çalıştırır; iş verisi içermez). A-1 seçimi (a / b / c) uygulama planında kalır.
- **A-2 208 kurulamıyor.** 208'in önkoşulu, canlıdaki `uretim_sil` gövdesini ister. O gövdenin kaynağı depoda yok; yerel sınama
  tabanları da 208'sizdir. 208'in koruduğu yol (eski üretim silme kilit sırası) D1'de yeni üretim modeliyle ne kadar kullanılıyor,
  ölçülmedi. Bu ölçülecek; ardından 208 ya kaynak gövdeyle zincire alınır ya da gereksizliği gösterilir.

  **Sınıflama (17 Aralık, görev 20; `test/temiz-kurulum/k208.js`, taze zincir, D1, Yönetici oturumu):** 208'in düzelttiği şey kilit
  SIRASI; ters sıra Postgres'te kilitlenme olarak yakalanır, bir işlem 40P01 ile geri alınır — yarım kayıt kalmaz; etki kullanılabilirlik.
  | 208 adımı | D1'de | Sınıf |
  |---|---|---|
  | rezervasyon kilidi (uretim_plan_geri_al, fis_bag_coz) | rezervasyon satırı doğamaz (M2003, sunucu rolüyle de — R-2) | D1'de boş, gerekmez |
  | eski STOK fişi ↔ üretim | üretime bağlı stok fişi doğamaz (M2003 — R-1) | D1'de boş, gerekmez |
  | PARA fişi ↔ üretim (uretim_sil, fis_iptal / fis_iptal_toplu, fis_bag_coz ↔ fis_iptal_rez) | üretime bağlı para fişi **kesilebiliyor** (fis_kes para + uretimId, reçete işaretli — R-3 kabul); bu fişle fis_iptal_rez ve fis_iptal_toplu kabul, uretim_sil KR158 ile ret ama kilitleri denetimden ÖNCE alır (R-4); zincir gövdelerinde ters çift duruyor: uretim_sil ve fis_bag_coz fiş → üretim, fis_iptal_rez üretim → fiş (R-5) | **GEREKLİ** |
  Sonuç: 208 zorunlu sayılmasının nedeni "eski paket" değil, D1'de de erişilen para fişi ↔ üretim yarışı. 208 dosyası zincire OLDUĞU GİBİ
  giremez (önkoşulu canlı uretim_sil gövdesini ister; zincirde fis_iptal M7b1 sarmalayıcısıdır). Gereken: aynı kilit sırasını zincirin
  gövdelerine uygulayan eşdeğer paket (yalnız sıra; denetim / ret / yazma aynı) + yarış ölçümü. **Yapılmadı — açık.** Ölçülmedi: kilitlenmenin
  kendisi bu zincirde yeniden üretilmedi; istemcinin üretime bağlı para fişi yükü kurup kurmadığı.
- **A-3 Paketlerin birlikte kurulduğu doğrulandı, sınama takımları birlikte koşmadı.** Model 2 ve M7b paketleri aynı zincirde birlikte
  kuruluyor. Ama mevcut A1–A4 sınama takımları D0 şablonundan başlayıp paketleri kendileri kurar; bu zincirin üstünde koşmadılar.
  Bu zincir üstünde ölçülen yalnız §10.2'deki temel işlemlerdir.

  **Ölçüm (17 Aralık, görev 21):** takımlar zincirin kendi §0–2 satırlarından üretilen şablonda (`test/temiz-kurulum/birlesik-sablon.sh`
  → zincir tabanı + den210y deneme verisi + M7-0a) ve karşılaştırma için den210y_m70a'da, aynı paketlerle koştu
  (`test/temiz-kurulum/cikti/a1-a4-birlesik.txt`): a1 (M2+M3+M4) 178/6/2 ⚠, a2 (M3+M4) 59/1, a3 (M4…M4-5b) **260/0**, a4 (M4-2…M4-4, K
  hariç) **119/0** — **dört takımda kalan listeleri iki şablonda birebir aynı**: birleşik taban sonucu değiştirmiyor. a1'in 6 ve a2'nin 1
  kalanı takımın den210y deneme verisiyle uyumsuzluğu (boş stk_fis beklentisi, kasa hesabı yok K1, M4 D1 önkoşulunda açık eski üretim);
  düzeltilmedi, "A1 temiz" denmez. Ölçülmedi: a4 K grubu (den_canli485 kayıp), ekran takımları (a1e / a2e / a3e*), a4d / a4o / a4h / a4s3.
  Zincirin M1 sonrası adımları şablonda yok; onlar a5.js / sina.js / dar-yetki.js ile taze zincirde ölçülü.
- **A-4 Yetki adları rol şablonlarında açıkça olmalı (K-T4).** Sınamanın ilk koşusunda iki işlem reddedildi:
  - geri al, `stok.silme` ister;
  - kalem eşleme ve mal kabulü, `stok.mal_kabul` ister.

  Yeni projede kullanıcılar tanımlanırken bu adlar şablonda açıkça verilmeli. Ölçülmedi: istemcinin bugünkü rol şablonlarının bu iki
  adı içerip içermediği (dilim 7b-2 düzeltmesiyle birlikte bakılacak).
- **A-5 `siparis_kalemleri.karsilanan` D1'de güncellenmez.** Mal kabulünden sonra eski sütun 0 kaldı; kabul edilen miktar
  `stk2_kalem_esleme_v`'de. A5 ve dilim 8, kaynağı stk2 kabul / sevk satırları olarak almalı. Bilgi; hata değil.

### 10.4 Zincirde eksik bulunan canlı korumaları (17 Aralık, A5 sınaması + canlı paket taraması)

Canlıya kurulduğu belgelenen paketler zincirle karşılaştırıldı (kaynak: DEVAM-NOTU + guvenlik belgeleri). Zincir bunları eksik kuruyordu:

| Eksik | Ölçülen etkisi | Yapılan |
|---|---|---|
| `26-b1-uygula.sql` (B1, ad geçmişi; canlıda 27 Kasım) | 174 plan koruması `tanim_ad_gecmisi`'ni okuyor; tablo yokken satış kaleminin miktar güncellemesi 42P01 ile düştü (`to_regclass` denetimi korumuyor: tablo adı ayrıştırmada çözülür) | zincire canlı sırasıyla (31'den sonra) CRLF eklendi; den210y sınama tabanlarında da yok — A1–A4 takımları bu yolu hiç görmedi |
| `2-sikilastir.sql` (canlıda 4 Kasım) | zincirde anon **55** public fonksiyon çalıştırabiliyordu (canlıda 9); 16 fonksiyonda sabit `search_path` yok | dosya canlı listelere kilitli, zincirde durur → kilitsiz eşleniği `temiz-kurulum/sikilastir-esdegeri.sql` (authenticated / service_role kümesi değişmedi diye doğrular); sonra anon yalnız `yonetici_mi`. Girişli dar kullanıcı ayrıca ölçüldü (`dar-yetki.js` 7/0): oturumlu hakkı olmayan 281 iç işlev 42501; açık kalan 3 yardımcı yazmaz; yazan 86 açık uçtan dar kullanıcıyla kabul 0 (D-7 ayrı karar) |
| `16-varsayilan-yetki-kapat.sql` (canlıda 16 Kasım) | yeni fonksiyon PUBLIC / anon'a açık doğuyordu | özgün dosya zincire eklendi (kendi sınaması "anon ✗ · authenticated ✓ · service_role ✓") |
| `6-fk-dogrula.sql` (canlıda 4 Kasım) | `stk_hareket` iki kalem FK'si NOT VALID | özgün dosya eklendi; NOT VALID kısıt 0 |

Bilinçli dışarıda: site / portal paketleri `0`, `0b`, `7`, `19`, `22` (K-T5 portal kapalı; portal açılırsa bu liste yeniden açılır).
A6 (`24-a6-tanim-kimligi.sql`) **zincirde karşılanıyor — ölçüldü** (`test/temiz-kurulum/a6-karsilastir.sh` 5/0): zincirin son hâlindeki
`tanimlar_kullanici_koruma` (son yazan `editor/15-duzeltme.sql`) ve `yetki_var_mi` (son yazan `rls-yazma.sql`) gövdeleri A6'nın kendi
doğrulama md5'leriyle aynı; A6 zincirin üstüne kurulunca fark yalnız yorum / satır sonu; güvenlik tanımı, search_path, sahip, haklar,
tetikleyiciler ve öteki bütün işlevler değişmiyor. Kök şema dosyaları (`koli`, `atolye-barkod`, `barkod-semasi`, `satis-para-birimi`, `sezon-yili`,
`cari-kodu`, `cek-gorselleri`, `recete-gerceklesme` …) A-1 kapsamında (görev 19). 208: A-2 (görev 20).
Zincir şimdi 86 adım; `sina.js` **44 geçti / 0 kaldı / 1 eksik** (P-3 fatura → dilim 8); yeni denetimler P-4 (anon yalnız `yonetici_mi`),
P-5 (NOT VALID yok).

### 10.5 Kullanıcı kararları ve yayın öncesi zorunlu işler (17 Aralık, 3. tur)

- **A5:** yerelde kabul edildi — yalnız ölçülmüş dar kapsamıyla (242 §7.4). Temiz kurulumun bütünü için kabul değildir.
- **D-7 (karar):** yalnız cari yazma yetkisi ürün kartını değiştirmeye yetmez; mevcut ürün / stok düzenleme yetkisi aranır. Yeni izin
  ailesi açılmaz. **Uygulandı (17 Aralık, 5. tur; yalnız yerel):** `stok-v2/temiz-kurulum/d7-urun-karti-yetkisi.sql` (+ geri-al), kur.sh §4b-3.
  urunler'de satır tetikleyicisi `zz_d7_urun_kart_koru`: fiyat dışı kart alanı (ad, kategori, birim, tipler, sezon, tedarikçi, proses,
  paketleme notu, görseller, özel kodlar, pasif, stok no, KDV oranı, harici barkod, renk / ölçü kullanımı, proses ücretleri, veri) DEĞİŞİRSE
  `stok · düzenleme` ister; yeni ürün `stok · kaydetme / düzenleme` ister; ret KR040
  (istemcinin bildiği kalıcı ret). Değişmeyen değerin yeniden gönderimi reddedilmez. Kapsam dışı: fiyat alanları (B3a-2 / fiyat gizliliği
  aynen), reçete (kendi korumaları), reçete gerçekleşmesi (üretim teslimi), `ek`, silme (`silme_koruma`, stok · silme aynen). Tetikleyici
  ad sırasıyla `hy_kart_koru`'dan SONRA çalışır (yok sayılan renk / ölçü değeri ret üretmesin). **Daraltma (17 Aralık, 6. tur;
  kullanıcı: "tanımlar.duzenleme tüm ürün kartı alanlarına genel alternatif olmasın"):** `tanımlar · düzenleme` YALNIZ Tanımlar işlemlerinin
  ürün kartına yaydığı üç alanda yeterli: `renk_resimleri`, `harici_barkodlar` (renk adı değiştirme — sunucu `tanim_renk_ad_degistir` ve
  istemci 082 hammaddeRenkAdDegistir; ölçü adı değiştirme — 082 olcuAdDegistir) ve `ozel_kodlar` (özel kod birleştirme, 008). Değişen
  alanların hepsi bu kümedeyse kabul; kümeden tek alan çıkarsa (ad, kategori, stok no …) `stok · düzenleme` gerekir. Yeni ürün artık
  tanımlarla açılamaz. Ölçülmüş sınır: stok no atama (077 kodlariAta, Paketleme ekranı) ve stok no çakışma onarımı (100, kendiliğinden)
  Tanımlar işlemi DEĞİL — `stok · düzenleme` ister. **Seçim:** yeni ürün için `stok · kaydetme` yeterli.
  Ölçüm `dar-yetki.js` **17/0** (D-7a…j; daraltmadan önce 16/0): cari kullanıcı korumali_yaz / hy_kart / doğrudan güncelleme / yeni ürün → dördü KR040, kart aynı;
  stok · düzenleme kabul; D-7e: tanımlar yetkilisi gerçek renk adı değiştirmeyi (`tanim_renk_ad_degistir`) yapar, kartın renk
  görseli / harici barkodu yeni adı taşır; cari kullanıcı aynı işlevde 42501, aynı alana doğrudan yazmada KR040; D-7j: tanımlar yetkilisi
  özel kod / harici barkod değiştirir, ad / stok no / özel kod + kategori / yeni ürün KR040; stok · kaydetme yeni ürün açar, var olan kartı değiştiremez; yalnız üretim yetkilisi
  reçete gerçekleşmesini yazar, kategoriyi değiştiremez; fiyat hâlâ reddedilir; silme hâlâ reddedilir. Sınır: istemci Stok ekranı düzenleme
  düğmelerini bu kurala göre GİZLEMİYOR (yetkisiz deneme sunucu iletisiyle reddedilir; ekran değişikliği yapılmadı).
- **D-7 + 208 eşdeğeri sonrası yeniden ölçüm (17 Aralık, 5. tur; taze kur.sh, istemci 1.744.941 değişmedi):** dar-yetki 16/0, k208 7/0, f8 81/0,
  f8-ekran 27/0, sina 45/0, a5 73/0, a5-ekran 17/0, m8-geri-al 3/0, a5-geri-al **4/0** (sınama düzeltildi: M8 zincire girdiğinden beri M5'siz
  başvuru kopyası M8 adımında duruyordu — dilim 8 turunda bu sınama koşulmamıştı; artık M8 de çıkarılır, geri alma M8 → M5, yeni G-0: M8
  kuruluyken M5 geri alma durur), a6-karsilastir 5/0. Bu sonuç temiz kurulumun bütününe kabul değildir; YÖ-2 ve YÖ-3 açık.
- **Son zincirle tek temiz kurulum ve kabul koşuları (17 Aralık, 6. tur; D-7 daraltması + YÖ-2 + YÖ-3 sonrası; istemci 1.744.941 değişmedi):**
  `kur.sh tk_son` 100 adım rc=0 (§4d temel-sema dahil); sema-kaynak 1345 sütun AYNI, KAYNAKSIZ 0, kısıt farkı 0; dar-yetki 17/0, k208 7/0,
  f8 81/0, sina 45/0, a5 73/0, f8-ekran 27/0, a5-ekran 17/0, m8-geri-al 3/0, a5-geri-al 4/0, a6-karsilastir 5/0 (her sınama kendi taze
  kur.sh tabanını kurar); birleşik A1–A4 takımları yukarıda (YÖ-2) hepsi rc=0. `kosu.sh` (istemci senaryoları) bu turda koşulmadı — istemci
  değişmedi. Bu ölçümler YALNIZ YERELDİR; canlı, Supabase deneme projesi ve gerçek veri ölçülmedi. "Kurulum kabul edildi" / "genel kullanıma
  hazır" DENMEZ: §10.6'daki engeller açık.
- **E-1 sonrası tek temiz kurulum ve kabul koşuları (17 Aralık, 7. tur; M9 §4b-5 + istemci 1.744.942 adayı, YALNIZ YEREL):** `kur.sh tk_son`
  101 adım rc=0; sema-kaynak 1416 sütun AYNI, kısıt farkı 0; e1 43/0, e1-ekran 16/0, m9-geri-al 3/0, dar-yetki 17/0, k208 7/0, f8 81/0,
  sina 45/0, a5 73/0, f8-ekran 27/0, a5-ekran 17/0, m8-geri-al 3/0, a5-geri-al 4/0, a6-karsilastir 5/0; birleşik A1–A4 takımları hepsi rc=0
  (0 hata). Ayrıntı 244 §7. `kosu.sh` (eski istemci senaryoları) koşulmadı. Canlı / Supabase / gerçek veri ölçülmedi.

### 10.6 Kalan zorunlu işler — güncel liste (17 Aralık, 6. tur)

**AÇIK ENGEL — gerçek kullanım:** kesin (onaylı) faturanın mali düzeltme / iade yolu YOK (243). Hatalı kesin fatura bugün düzeltilemez
(iade faturası, düzeltme faturası, kesin fatura iptali yok). Bu engel kapanmadan yalnız KONTROLLÜ TEST yapılabilir (deneme verisiyle,
hatalı faturanın geri alınamayacağı bilinerek); sistem genel kullanıma hazır sayılmaz. Fatura iç mali kayıttır, resmî e-fatura değildir.
**Güncelleme (17 Aralık, 7. tur):** E-1 yolu YEREL dalda uygulandı ve ölçüldü (244: ayrı düzeltme belgesi + ters cari satırı, kısmi / tam,
ayrı ya da birlikte fiziksel iade; e1 43/0, e1-ekran 16/0). Kabul kullanıcının; canlıda / yayında olmadığından gerçek kullanım için engel
sürer. Kesin fatura yine değişmez / iptal edilmez; düzeltme ayrı belgedir.

Güncel durum (8. tur): §10.8.

| No | İş | Durum (17 Aralık, 6. tur) |
|---|---|---|
| E-1 | Kesin fatura mali düzeltme / iade yolu (yukarıdaki engel) | **satış düzeltme kapsamı YERELDE KABUL EDİLDİ (kullanıcı, 17 Aralık)**; kapanış ölçümleri (alış iadesi reddinde mali yazılmaz, iade geri alma zinciri, alış / döviz ekranı, Resmi / Muhasebe defter) yerelde temiz — 244 §8 (e1-kapanis 16/0, e1-ekran 24/0). Kullanım sınırı açık: yazdırma yok, yalnız depo kullanıcısı iadeye erişemez. Canlı / yayın yok |
| E-2 | B-13: Supabase / Realtime önkoşulları + eski istemci dışlamanın gerçek ortamda ölçümü (Z-2, Z-4) | açık — deneme projesi ayrı onay; yalnız yerel taklitle ölçüldü |
| E-3 | B-15: §8 sıfırlama / kurulum provası (yedek, salt okur envanter, Supabase'de kurulum sırası) | açık — plan var, prova yapılmadı |
| E-4 | B-3: 7b-2 kapanışı (görev 13: teslim sunucu fiyatıyla, park kilidi, ekran ölçümleri, KDV gerekçesi) ve dar kabul | açık |
| E-5 | B-5: 7a ücret / maaş gizliliği | ölçülen sunucu kapsamı **yerel kabul edildi** (956; 7a.js 73/0, 7a-ekran 30/0, geri-al 3/0 — 247 §6); kabul dışı açık sınırlar 247 §6.1 |
| E-6 | B-14: o4 14/1, 7-0b-1 kapanışı | açık — yerel kabul ya da kararla kapsam dışı |
| E-7 | B-9: S-3 kalanı (S3a–d gerçek yazıcılarla; takımın kendi ⚠ satırı "S-3 TAMAMLANMADI") | açık |
| E-8 | B-10 / B-11 / B-12: istemcide D1 dışı yolların kapanması + sıfırlama düğmesi, ilk kurulum verisi / açılış stoğu kararı, uçtan uca zincir | bu turda yeniden ölçülmedi; §7'deki durum geçerli sayılmaz, yeniden sınıflanmalı |
| E-9 | B-4 (7b-3 teklif) ve B-6 (dilim 6 iz) | bu turda değerlendirilmedi |
| E-10 | Ölçüm boşlukları: a4 K grubu (şablon kayıp), a1e / a2e / a3e ekran takımları, a4d / a4o / a4h / a4s3, D-7 istemci düğme gizleme | açık |
| — | YÖ-1 (208 eşdeğeri), YÖ-2 (A1/A2 sınama verisi), YÖ-3 (açık temel şema), YÖ-4 (D-7) | yerelde kapandı (§10.5 tablosu) |
| — | A5 satış sevki | yerelde DAR kapsamıyla kabul (242 §7.4); temiz kurulumun bütünü için kabul değil |
| — | Dilim 8 fatura (B-8) | yerelde ölçüldü (243 §10); kabul kullanıcının; E-1 engeli bu dilimin sınırı |
- **Dilim 8:** kararlar 243 §6'da. Bu dilimdeki fatura iç mali kayıttır; resmî e-fatura entegrasyonu tamamlanmış sayılmaz.
  Sunucu paketi M8 yerelde ölçüldü (243 §9: `f8.js` 60/0, geri alma 3/0); A1 birlikte (F8-2) ve ekran (F8-9) yapılmadı.
  **Güncelleme (17 Aralık, 4. tur):** faturalı sevk (A1 birlikte), satış / alış ekranları, onay / iptal, yazdırma ve gerçek ekran zinciri
  yerelde ölçüldü (243 §10: `f8.js` 81/0, `f8-ekran.js` 27/0, 1.744.941). Kabul kullanıcının. Mali düzeltme / iade faturası YOK (kullanım sınırı
  ekranda görünür); resmî e-fatura değil. **Güncelleme (7. tur):** düzeltme / iade yolu E-1 ile yerelde eklendi (244).

Yayın öncesi ZORUNLU (genel kurulum kabulünün dışında açık; hiçbiri kapanmadan "kurulum kabul edildi" denmez):

| No | İş | Durum |
|---|---|---|
| YÖ-1 | 208'in gerekli eşdeğer koruması: para fişi ↔ üretim kilit sırasının D1'de tek yöne bağlanması (§10.3 A-2; `k208.js` R-5 ters çift) | **yerelde kapandı (17 Aralık, 5. tur):** `temiz-kurulum/208-esdegeri.sql` (+ geri-al), kur.sh §4b-4 — 208'in beş gövdesi birebir (fis_iptal özgün gövdesi zincirdeki `fis_iptal__m7b1fk` adıyla; sarmalayıcı değişmedi); sonuç parmak izleri 208 sonrasıyla aynı. `k208.js` **7/0**: eşdeğer geri alınmışken iki gerçek oturumla sonda uretim_sil / fis_iptal / fis_iptal_toplu'da 40P01 üretir (R-6a; ters çift gerçek), kurulu hâlde üçü de üretimde sıraya girer, kilitlenme yok (R-6b), ters çift yok (R-5). uretim_plan_geri_al ve fis_bag_coz yalnız gövde sırasıyla ölçüldü (plan / sipariş fikstürü yok). Canlıdaki 208 ile aynı metin; canlıya bir şey kurulmadı |
| YÖ-2 | Birleşik kurulumda A1/A2 uyumsuzlukları: a1 178/6 (B-8, Ö-2a-2, S-3/0, S-3/2, S-3/4, S-3/5), a2 59/1 (D1 önkoşulu, açık eski üretim) — fikstür mü davranış mı, tek tek sınıflanıp giderilecek | **yerelde kapandı (17 Aralık, 6. tur):** hepsi SINAMA HAZIRLIĞI hatası, ürün hatası bulunmadı. S-3/0, /2, /4, /5: birleşik şablonda K1 kasa hesabı yoktu (eski şablon tohum verisinden alıyordu) → `test/temiz-kurulum/birlesik-fikstur.sql` (yalnız K1). B-8: fikstürdeki zc-deri (metre) baştan eşleşik — beklenti ürün başına açık tabloya çevrildi (ekr-bot / inc-bot eşleşmedi, zc-deri eşleşti; gevşetilmedi). Ö-2a-2: fikstürde zaten bir fiş var — "0 fiş" yerine "fiş sayısı değişmedi" (aynı iddia). a2: açık eski üretim fikstürleri (R0 / R1 / R3) M4-mali D1 önkoşuluna takılıyordu → `asama 'Tamamlandı'` ile kuruluyor. Ayrıca a4 A4-Y3: "ileti ücret taşımaz" araması rastgele istek kimliğindeki "18"e takılabiliyordu (oynak) — kimlik çıkarılıp aynı arama. Tek komut `test/temiz-kurulum/birlesik-takimlar.sh`: a1 (M2+M3+M4) 184/0/2⚠, a1 (M2) 184/0/2⚠, a1 (M1) 182/0/2⚠, a2 (A,Y,T,G,R,K,I,V) 88/0/1⚠, a2 Ş 20/0, a3 260/0, a4 (K dışı 12 grup) 119/0 — hepsi rc=0; ⚠'ler takımların kendi SINIR kayıtları (S-3 tamamlanmadı, REZ, A2-R5 yönetici erişimi). Sınır: şablon zincirin §0–2'si + M7-0a; a4 K grubu ve ekran takımları ölçülmedi |
| YÖ-3 | **Sınır (kullanıcı, 17 Aralık):** mevcut katalogdan üretilen dosyanın katalogla eşleşmesi türlerin iş açısından doğruluğunu tek başına kanıtlamaz; `temel-sema.sql` temiz kurulumun açık ve tekrarlanabilir şema tanımı olarak kullanılır. Kaynaksız 184 sütun: yalnız eski canlıya benzetilerek değil, yeni sistemin gereksinimleriyle (hangi ekran / işlev okuyor-yazıyor, tür ve boşluk kuralı) kesinleştirilecek; canlı salt okur çıktısı yalnız karşılaştırma girdisi. **Ek bulgu (17 Aralık, f8-ekran):** temiz şemada `siparisler.olusturma` YOK, Mal kabul ekranı onunla sıralıyordu (liste boş geliyordu) — istemci `tarih`'e çekildi (1.744.941); şemada eksik kalan sütun bu maddede kararlaştırılacak | **yerelde kapandı (17 Aralık, 6. tur):** `stok-v2/temiz-kurulum/temel-sema.sql` (kur.sh §4d). Kural: sütun ancak sunucu işlevi / görünümü ya da istemci eşlemesi (035-sema) kullanıyorsa tanımlanır — ölçümde 184'ün 184'ü kullanılıyor, çıkarılan / eklenen yok (xact, xid8: kaynağı M3'te, ölçüm düzenli ifadesi düzeltildi). Tür değiştirilmez, doğrulanır; seçim: `surum` NOT NULL DEFAULT 1, `olusturma` NOT NULL DEFAULT now(); öteki alanlar boş olabilir; gerekli kısıtlar (PK, iki FK cascade, urunler denetimleri, stok_no tekil) doğrulanır, fark → kurulum DURUR (dört bozma denemesi yakalandı). Yeni kısıt eklenmedi (seçim). **siparisler.olusturma EKLENMEDİ:** sunucu okumuyor, istemcinin tek kullanımı 1.744.941'de `tarih`'e çekildi — yeterli. sema-kaynak: 1345 sütun AYNI, KAYNAKSIZ 0, kısıt farkı 0 (183'ünün kaynağı artık bu açık tanım; canlıyla karşılaştırma ölçülmedi) |
| YÖ-4 | D-7 uygulaması (yukarıda) | **yerelde kapandı (17 Aralık, 5. tur):** `d7-urun-karti-yetkisi.sql`, dar-yetki 16/0 (yukarıda). İstemci düğme gizleme yapılmadı (sınır) |

### 10.7 Bitiş planı — E-2 … E-10 (17 Aralık, 7. tur; sıra SEÇİM, yeni tasarım turu açılmaz)

Kullanıcı: "E-1 kapanınca kalan E-2–E-10 listesini de tek bitiş planında yürütelim; her maddeyi yeni bir tasarım turuna çevirmeyelim."
Her adım mevcut kararlarla yürür; karar gerektiren nokta çıkarsa adımın sonunda TEK listede toplanır, iş durmaz. Canlı, main, yayın, yeni
proje ve veri silme bu planın dışında — bunlara dayanan maddeler yerelde yapılabilecek kadarıyla yürür, kalanı "kullanıcı onayı" diye işaretlenir.

| Sıra | Madde | Yerelde yapılacak | Yerelde yapılamayan (onay / donanım) |
|---|---|---|---|
| 1 | E-10 ölçüm boşlukları | a4 K grubu şablonu, a1e / a2e / a3e ekran takımları, a4d / a4o / a4h / a4s3 birleşik kurulumda; D-7 istemci düğme gizleme | — |
| 2 | E-8 (B-10/11/12) | D1 dışı istemci yollarının yeniden sınıflanması ve ölçümü; ilk kurulum / açılış stoğu için mevcut kararla uçtan uca zincir | sıfırlama düğmesinin gerçek veride kullanımı |
| 3 | E-4 (B-3, görev 13) | 7b-2 kapanışı: teslim sunucu fiyatıyla, park kilidi, ekran ölçümleri, KDV gerekçesi; dar kabul sunumu | — |
| 4 | E-6 (B-14) | o4 14/1 kalanı ve 7-0b-1 kapanışı yerel kabul için ölçüm | "7-0b açılabilir" kararı kullanıcının |
| 5 | E-9 (B-4, B-6) | 7b-3 teklif ve dilim 6 iz: mevcut durumun ölçümü ve sınıflanması | — |
| 6 | E-5 (B-5) | 7a ücret / maaş gizliliği: maaş engelinin (7a) yerel kapanışı | — |
| 7 | E-7 (B-9) | S-3 kalanının yerel taklitle yapılabilen kısmı | ~~S3a–d gerçek yazıcılarla (donanım)~~ — YANLIŞ: "yazıcı" sunucu işlevi, yerelde yapılır (§10.8.7) |
| 8 | E-3 (B-15) | §8 sıfırlama / kurulum provası yerel kopyada (yedek, envanter, kurulum sırası) | Supabase'de prova (ayrı onay) |
| 9 | E-2 (B-13) | Realtime / eski istemci dışlamanın yerel taklitle ölçümü (yapıldı; tekrar) | deneme projesi — yeni proje kapsam dışı, kullanıcı onayı |

Plan bitince tek bir temiz kurulum + bütün kabul koşuları (§10.5 düzeni) yeniden koşulur; "kurulum kabul edildi" yine kullanıcının kararıdır.

### 10.8 Bitiş planı yürütme kaydı (17 Aralık, 8. tur; YALNIZ YEREL)

Kullanıcı: "Ardından E-2…E-10 bitiş planına mevcut yetkilendirmeyle devam et. Yerel işler için tekrar onay bekleme; gerçek Supabase, yeni proje,
silme ve yayın adımlarını somut uygulama planıyla ayrıca sun." Sıra §10.7. İstemci **1.744.943** (yalnız yerel dal; yayın / `surum.json` /
main / canlı SQL / yeni proje / silme YOK). Karar gerektiren noktalar sonda TEK listede (§10.8.10).

#### 10.8.1 E-10 — ölçüm boşlukları
Birleşik şablon `tk_birlesik_m70a` (kur.sh zinciri + birleşik fikstür), tek komut `test/temiz-kurulum/e10-takimlar.sh`.

| Takım | Sonuç | Not |
|---|---|---|
| a4 K grubu (şablon kaybı) | **5/0** | K1 tabanı `A4_K_TABAN` ile birleşik şablona bağlandı |
| a4h / a4o | **95/0 · 85/0** | |
| a4d / a4s3 | **95/0 · 141/0** | ilk koşuda 85/1 ve çöküş: sınamanın istemciden çıkardığı `cariBakiyeleri` artık gizlilik yardımcılarını istiyor (ReferenceError) — SINAMA HAZIRLIĞI; yardımcılar da çıkarıldı, ürün kodu değişmedi |
| a1e / a2e / a3e (ekran) | **53/0 · 41/0 · 33/0** | |
| a4e1 / a4he / a4oe (ekran) | **55/0 · 57/0 · 80/0** | |
| a4de (ekran) | **65/1 — S grubunda ÇÖKME** (iki koşuda aynı) | Aşağıda: neden düzenek (yenilemeden sonra çizmiyor); ürün gerilemesi kanıtı yok, ürün davranışı da ölçülmedi; S dışı gruplar ayrı koşuldu: **97/0** (943; `cikti/e10-a4de-sdisi-943.txt`, `e10-takimlar.sh` seçeneği `a4deS`) |
| D-7 istemci düğme gizleme | **E-8'e taşındı** | ürün kartında ~60 yazma geri çağrısı, modül yazma kapısı yok; sunucu KR040 ile reddeder (ölçülü: dar-yetki 16/0). Kartın fiş yolları ("Farkı açılış hareketi" → stokFisiKes) E-8 kapısına takılır. Düğmelerin gizlenmesi YAPILMADI (sınır) |

Yukarıdaki ekran sonuçları 1.744.942 paketiyle (943 değişiklikleri yazılmadan önce derlenmiş). 943 paketiyle (aynı birleşik şablon): a1e 53/0, a2e 41/0, a3e 33/0, a4e1 55/0, a4he 57/0, a4oe 80/0 (`cikti/e10-ekran-943.txt`).

**a4de S grubu (H4E-14 "ortak cihaz: kullanıcı değişimi") — teşhis.** Çıkış → başka kullanıcıyla giriş adımında sayfa boş kalıyor (giriş
formu yok, sayfa hatası yok; yeni model yoklaması 200 / D1). İkiye bölme (aynı düzenek, aynı birleşik taban, yalnız istemci paketi
değişti): 922 ✓ (5/0), 925 ✓, **926 ✗**, 927 ✗, 928 ✗, 932 ✗, 942 ✗ → ilk farklı sürüm **1.744.926** (`64617765`, 7-0b-1 K1–K4: "çıkışta
gönderilmemiş kayıt varsa sayfa yeniden açılır"). Aynı düzenekte çıkışsız DÜZ `reload()` da boş sayfa veriyor (gövde 557 → 0 karakter) →
neden düzenek: `ekranAc` + müdahale düzeneği yeniden yüklemeden sonra uygulamayı çizmiyor (926 commit notu da "düzenek yenilemeden
sonra çizmiyor" diyor; otomatik-çıkış senaryosu o turda uyarlanmıştı). Ürün davranışı (çıkış → yenileme → başka kullanıcı) bu düzenekte
**ölçülmedi**; 14 Aralık A4-4E kabulündeki H4E-14 sonucu (922) 926 sonrası sürümlerde yeniden doğrulanmadı. Yenilemeyi destekleyen
düzenek (yeni sayfa açarak) ayrı iş.

#### 10.8.2 E-8 — D1 dışı istemci yolları, sıfırlama düğmesi, açılış stoğu, uçtan uca
- **Sınıflama (yeniden):** 31 eski giriş noktası (Stok Girişi, Ürün Ekle başlangıç stoğu, ürün kartı "Farkı açılış hareketi", Bakım açılış
  fişi, cari kart / sipariş kartı alış-satış fişi, Sevkiyat, üretim teslim al / işi ver / geri al, üretim silme, Numune, Planlama, hammadde
  alış, sipariş kapatma, fiş silme, renk kodla, Veritabanını Sıfırla …). Hiçbirinde istemci D1 kapısı yoktu; hepsi `fisKesGonder` /
  `fisIptalGonder` / `tabloYaz` üstünden yazar; sunucu D1 koruması (`stk2_eski_yol_koru`: stok fişi M2003, mal taşıyan cari M2080,
  rezervasyon M2003, eski işçilik M2402) zaten reddediyordu — kullanıcı "kaydedildi sanıp" bekleyen deftere düşen bir ağ hatası değil,
  sunucu reddi görüyordu.
- **Uygulanan (943):** `fisKesGonder` tek kapı — D1 açıkken (`stk2_ayar.acik_donem` ≠ D0) `aile: 'stok'` yükü (ve bağlı stok fişi)
  istek GÖNDERİLMEDEN açık iletiyle durur; düz hata olduğundan bekleyen deftere yazılmaz (Jut korunur, ağ hatası sayılmaz). Para fişi
  (`aile: 'para'`) geçer. `fis_iptal` ve `tabloYaz` kapılanmadı (iptal eski kaydı geri alır — sunucu ailesine göre karar verir; tablo
  yazmalarının stok etkisi sunucu tetikleyicisinde). Dönem bilgisi menü için zaten okunan `stk2KuruluMu` yanıtından alınır (ek istek yok).
  **Veritabanını Sıfırla** D1'de sunulmaz (Tanımlar › Bakım'da açıklama; işlev de D1'de durur). §8.6'daki "yarım sıfırlama" riski kapandı.
- **Ölçüm:** `test/birim-eski-yol-d1.js` temiz (null / D0 / D1 / para / bağlı / ailesiz / D2 / boş); birim takımı 943 ile **152/152**; ekran
  `test/temiz-kurulum/e8-ekran.js` taze kur.sh tabanında **10/0** (menü + dönem kapıya ulaştı; stok ve bağlı stok yükü istek GİTMEDEN açık
  iletiyle reddedildi, ağ hatası sayılmadı, bekleyen / belirsiz değişmedi, `stk_fis` aynı; para yükü geçti; Bakım'da Sıfırla yok, açıklama
  var; sayfa hatası yok); uçtan uca satış
  zinciri (Z-15) `test/temiz-kurulum/e8-zincir.js` taze kur.sh tabanında **13/0** — giriş 50 → sipariş 20 × 250 %10 → ihtiyaç + ayırma →
  sevk → kesin satış faturası 5500 → tahsilat; geri: tahsilat iptali → kısmi düzeltme (E-1) + aynı depoya fiziksel iade → başlangıca
  dönüş (depo 50, ayrılmış 0, cari bakiye 0); iz korunur; 50 denetim kuralı (stk2_denetim_v, a2, a5, m8, m9, s3) + mali denetim 0.
  **Sınır:** üretim zinciri (A4-K1) bu tek tabanda değil — birleşik üretim + satış zinciri **ölçülmedi**.
- **Açılış stoğu (Z-6):** sunucuda ACL / ACD (Yönetici) var ve a1'de sınanıyor; istemcide ACL ekranı YOK. Bugün yeni kurulumda ilk stok
  yalnız GİR (giriş fişi) ile girilebilir. → **karar listesi K-E8-1.**

#### 10.8.3 E-4 — 7b-2 kapanışı (görev 13)
| Talep (§6) | Durum |
|---|---|
| Teslim sunucu fiyatıyla | D1'de eski teslim kapalı (M2003); yeni modelde fatura fiyatı sunucu kaynak kalemden (M8, Z-8) — f8 81/0 |
| Park: eski bekleyen park edilsin, yeni fiziksel işlem kilitlenmesin | **ölçüldü** `test/inceleme/k18-siparis-park.js` **21/0**: ağ kesikken düzenleme (10→12) bekleyende; satış görme kaldırılınca bekleyen KULLANICI~GÖRME adına park edildi, canlı defterde sipariş bekleyeni yok, park gönderilmedi; YENİ düzenleme (→14) sunucuya gitti, fiyat aynen, KR168 yok — yeni işlemlerde **toplu kilit YOK**; eski bekleyen (fiziksel olsa da) parkta görme dönene kadar bekliyor (240 §29.7 seçimi aynen). **BULGU (gözlem, düzeltilmedi):** görme geri gelince park gönderildi ve sunucu **12** oldu — eski (park) yazma aradaki yeni (14) yazmanın ÜSTÜNE yazdı. Veri kaybı sayılmadı (her iki değer bir an sunucudaydı) ama son değer eskisi. → **karar listesi K-E4-1** |
| Fiyatsız yeni kalem ekranı | **ölçülmedi.** Denendi: tabanda İnceleme Bot yalnız 40/41 varyantlı; kopyada üçüncü varyant eklenince form matris görünümüne geçiyor ve K17'nin satır bulucuları yanlış kutuya yazıyor (E, G ve yeni adım hiçbir değişikliği sunucuya ulaştırmadı; sayfa hatası / ret yok). Ürün hatası kanıtı yok; sınama kurgusu kurulamadı, adım geri alındı. Sunucu tarafı K16 A9'da ölçülü (fiyatsız yeni kalem kabul) |
| Satın alma planlaması ekranı | **ölçülmedi** (sunucu planlama K16 P1'de ölçülü) |
| Teklif → sipariş gizli fiyat | **943:** fiyatı gizli (işaretli) kalem içeren teklif siparişe DÖNÜŞTÜRÜLMEZ (fiyat sıfıra dönerdi); gerçekten boş fiyat eskisi gibi 0. `birim-teklif` 4 yeni denetim. Not: bugün teklif fiyatı maskelenmediği (7b-3 kodu yok) için bu koruma ancak 7b-3 maskelemesiyle devreye girer; bugünkü riskte sunucu M7b2 KR168 asıl korumadır (240 §29.2-5; ekranla **ölçülmedi**). 240 §29.2-5'in "kalem fiyatsız dönüştürülür" önerisinden ayrılan **SEÇİM**: dönüştürmeyi durdurmak (fiyatı gören kullanıcı dönüştürür) — karar listesi K-E4-2 |
| KDV oranını açık bırakma gerekçesi | aşağıda |

**KDV oranı gerekçesi (belge işi; SEÇİM, kod yok).** `kdvOrani` (ürün ve kalem) maskelenmez: oran bir fiyat ya da tutar değildir, tek başına
alış / satış fiyatını vermez; ürünün vergi sınıfıdır (mevzuat bilgisi) ve fiziksel işlerde (sipariş girişi, sevk hazırlığı) gerekir.
Gizlenen tutarlardır: fiş / fatura KDV TUTARI, matrah ve toplam (7b-1, K-6/7-5: `gor.cari` ∧ ilgili fiyat izni). Risk: oran + KDV tutarı
birlikte görünürse matrah türetilir → bu yüzden KDV tutarı fiyatla aynı izne bağlıdır; oran açık kalması bu türetmeyi mümkün kılmaz.
Açık nokta: teklif ekranındaki KDV tutarı ve toplam bugün maskesiz (7b-3, E-9).

**Dar kabul sunumu (7b-2):** sipariş kalem fiyatının sunucu yazma / okuma koruması (M7b2, K16 234/0, K17 84/0) + park (K18 21/0) +
teklif dönüşüm koruması (birim). Açık: K-E4-1 kararı, fiyatsız yeni kalem ve satın alma planlaması ekran ölçümü, 7b-3. "Sipariş fiyatı
gizli" ya da "sipariş yazma koruması hazır" DENMEZ.

#### 10.8.4 E-6 — o4 14/1, 7-0b-1
o4 sınaması bu ortamda koşulamıyor: varsayılan şablonu `den210_m70a` artık yok → bu turda **ölçülmedi**. Kayıtlı kalan ✗ (D "Yönetici
kopyası üstüne yazılmadı") bayrak KAPALI kipte; temiz kurulum üç bayrağı AÇIK kurar (kur.sh §5), yani bu kip yeni kurulumda oluşmaz.
Bu bir kapanış iddiası DEĞİL: kip, bayrak sonradan kapatılırsa yine oluşur. "7-0b açılabilir" kararı kullanıcının (K-E6-1).

#### 10.8.5 E-9 — 7b-3 teklif ve dilim 6 iz
- **7b-3 (B-4):** kod YOK. Plan 240 §29.2 (teklif mali alanları `gor.satis`, serbest metin S-1, sunucu maskeli okuma `lst_belge` /
  `lst_okuma`, `lst_yaz` görmeyen kullanıcıya kapalı, teklif → sipariş, yerel kopya 049 ailesi). Bugün teklif kalem fiyatı, KDV tutarı ve
  toplam yetkisiz kullanıcıya AÇIK. Yerelde yapılabilir; uygulanmadı (bu turun kapsamı ölçüm + sınıflama).
- **Dilim 6 iz (B-6):** başlanmadı. Ölçüt 238 satır 254 (A4-O4: belgeyi görmeyen izi alamaz; `gecmis.gor`'u olmayan alamaz; ikisi olan ADI
  alır; e-posta hiçbir yanıtta yok). Yerelde yapılabilir; uygulanmadı.

#### 10.8.6 E-5 — 7a ücret / maaş gizliliği
- **943:** bölüm aylık dökümünde (`bolumAylikDokum`) gizli maaş hareketi 0 SAYILMAZ: o ayın maaşı, verimi, kârı, çift maliyeti NaN (ekranda
  gizli); sezon maliyeti ve "dağıtılamayan maaş" da gizli kalır (`247-karzarar` ayrı açıklama satırı). Bozuk tutar 0 (gizli ≠ bozuk).
  `birim-bolum-sezon-maliyet` 7 yeni denetim. Ekran ölçümü **ölçülmedi**.
- Kalan 7a (maaş engeli, ücret tanımları) belgelenen durumda; "7a tamamlandı" denmez.
- **955 (17 Aralık, kullanıcı: "pilot yalnız Yönetici ile sınırlı olmayacak … 7a'yı pilot öncesi tamamla"):** M11 sunucu paketi (ayrı kapalı
  tablo, maskeli okuma, B6 yazma reddi, sunucuda maaş tahakkuku) + istemci 1.744.955. Ölçüm taze kur.sh üstünde: `7a.js` 58/0, `7a-ekran.js`
  19/0, `m11-geri-al.sh` 3/0, `s3-yazicilar` 44/0, `dar-yetki` 18/0. Ayrıntı, sınıflamalar ve ölçülmeyenler: 247 §5. Yerel kabul kararı
  kullanıcıda; "7a tamamlandı" denmez.
- **956 (18 Aralık, kullanıcı: "7a'nın ölçülen sunucu kapsamını yerelde kabul edildi olarak kaydet; … sınırları kabul dışında açık tut"):**
  ölçülen sunucu kapsamı yerel kabul edildi. Kullanıcı sınırları ölçüldü ve üç gerçek açık kapatıldı (kullanıcı geçişinde açık Tanımlar
  kopyasında önceki kullanıcının ücretleri; maliyet yazdırma / satış önerisinde gizli maliyet 0; iptal fişinin istek kimliğiyle sessiz "yazıldı" →
  M7A06) + maliyet onayı tutarı maskesi + Depo "Alış: 0.00" → "gizli". Taze kur.sh: `7a.js` 73/0, `7a-ekran.js` 30/0, geri-al 3/0, dar-yetki
  18/0, s3-yazicilar 44/0, 38 senaryo AYNI. Kabul dışı açık sınırlar: 247 §6.1. "7a tamamlandı" denmez.

#### 10.8.7 E-7 — S-3 kalanı
§10.7'deki "S3a–d gerçek yazıcılarla (donanım)" ifadesi YANLIŞTI: S3a–d sunucudaki mali **yazıcı işlevlerin** sınıflaması ve atomikliğidir
(237 §5-K), yazıcı donanımı değil; yerelde yapılabilir.
- **S3a statik liste (bu tur, kur.sh tabanı):** `car_hareket` / `kas_hareket`'e satır ekleyen işlevler ve onları çağıranlar (geçişli):
  oturum açık (authenticated) **12**: `car_yaz`, `kas_yaz`, `fis_yaz`, `fis_kes`, `fis_kes_rez` (eski para / cari / kasa yolları — D1
  koruması mal taşıyan cariyi M2080, stok fişini M2003 ile reddeder), `stk2_satis_faturasi_yaz`, `stk2_alis_faturasi_yaz`,
  `stk2_alis_faturasi_onayla`, `stk2_sevk_faturali_yaz` (M8), `stk2_fatura_duzeltme_onayla` (M9), `stk2_hakedis_onayla`,
  `stk2_hakedis_duzeltme_kesinlestir` (M4); iç (kapalı) **13**: `car_yaz__m7b1c`, `kas_yaz__m7b1fk`, `fis_tek_kes`, `stk2_a4d_fis_yaz`,
  `stk2_a4o_fis_yaz`, `stk2_m8_cari_yaz`, `stk2_m8_fatura_ic`, `stk2_m8_fatura_yaz`, `stk2_m9_cari_yaz`, göç / geçiş işlevleri (4).
  `stk2_iade_al` (fiziksel iade) cari YAZMAZ (E-1 kararı). Güncelleyen / silen tek açık işlev `fis_bag_coz`.
- **5-K eşlemesi:** 5-K1 liste çıkarıldı, A/B/C/D ataması yazıcı başına yapılmadı → **kısmen**; 5-K2 / K3 (atomiklik) M8 f8 + M9 e1-kapanis
  (ret → mali yazılmaz) + a4s3 → gerçek yazıcılarda ölçülü; 5-K12 cari kart / ekstre / bakiye f8-ekran + e1-ekran; 5-K10 (denetim 0)
  e8-zincir; 5-K13 regresyon E-10. `fis_kes_rez`, `kas_yaz` için ayrı S-3 sınaması yok → **ölçülmedi**. a4s3 başlığındaki "gerçek
  satış / fatura yazıcısı yok" ifadesi M8 / M9'dan sonra eskidi (takımın kendi metni; değiştirilmedi).
- "S-3 tamamlandı" denmez.

#### 10.8.8 E-3 — sıfırlama / kurulum provası (yerel kopya)
- **Yedek → geri yükleme:** `stok-v2/yedek/dokum-al.sh` yerel kaynakta (`den210y_m7g` kopyası) — 3 adım, anlık görüntü, sha256'lı özet;
  `prova-geri-yukle.sh` taklitli boş hedefe — "public: 987 nesne, hatasız; **envanter AYNI** (64/64)". Silme yok.
- **Salt okur envanter:** `8-yedek-envanter-salt-okur.sql` yerelde koştu (67 satır). `25-canli-tam-yapi-salt-okur.sql` yerelde
  koşulamaz: `storage.buckets` yok (Supabase'e özgü) → **ölçülmedi** (deneme projesinde, 245 A).
- **Kurulum sırası (245 Ö-3) — YAPILDI:** `kur.sh`'a `KUR_KIP=supabase`: veritabanı oluşturulmaz; eski canlı kimliği adlarda → bağlanmadan
  DUR; hedef public'te tablo / görünüm varsa DUR; "KUR" onayı; §0 taklit ATLANIR, yerine yalnız okuyan rol / auth denetimi. Sınama
  `test/temiz-kurulum/e3-kur-kip.sh` **16/0**: K0–K5 retleri (bilinmeyen kip, canlı kimliği, olmayan hedef, dolu hedef — satır korunur,
  auth'suz hedef — eksikler adıyla, yanlış onay), K6 taklitli boş hedefe tam kurulum TAMAM, auth.jwt / uid tanımı ve işareti DEĞİŞMEDİ,
  özet (D1, sürüm kapısı, üç bayrak, 136 tablo / 77 görünüm, 579 işlev, parmak izi, iş verisi 0) yerel kiple BİREBİR. Gerçek Supabase'de
  **ölçülmedi** (245 A2).

- **Eski projeyi yazmaya kapatma (O-4, 245 Ö-5) — YAPILDI (yerel):** `stok-v2/temiz-kurulum/eski-proje-yazma-kapat.sql` (+ geri al), sınama
  `test/temiz-kurulum/o4-eski-kapat.sh` **11/0** (canlı yapısındaki kopyada: eski / yeni sürüm yazması AT001, okuma açık, ikinci çalıştırma
  durur, geri al). Kapı dışında kalan yazılabilir tablo yerelde `urun_renk_gorselleri` — canlıda O-4 raporundan okunur.

#### 10.8.9 E-2 — Realtime / eski istemci dışlama (yerel tekrar)
`test/temiz-kurulum/sina.js` 943 ile iki taze kurulumda **45/0** (iki kurulumun şeması birebir; D1; sürüm kapısı 1.744.1'i ve sürüm başlığı
olmayan yazmayı AT001 ile reddeder, 1.744.943 yazar; üç bayrak açık). Realtime yerelde yok (uygulama Realtime kullanmıyor — değişiklik
sayacı yoklaması, K14 notu); gerçek ortam ölçümü deneme projesinde (245 A, kullanıcı onayı).

#### 10.8.10 Karar listesi (tek liste; iş durmadı)
| No | Karar | Seçenekler | Etki |
|---|---|---|---|
| K-E8-1 | Açılış stoğu (Z-6) | (a) GİR (giriş fişi) yeterli — ek iş yok; (b) istemciye ACL ekranı (sunucu ACL hazır, Yönetici) | (b) yerel iş + ekran sınaması |
| K-E4-1 | Park dönüşünde eski yazma aradaki yeni yazmanın üstüne yazıyor (K18 P5: 14 → 12) | (a) bugünkü gibi (son gönderilen kazanır); (b) aynı alan aradan değiştiyse parktaki fark uygulanmaz, kullanıcıya gösterilir; (c) park dönüşü elle onay | (b)/(c) Jut / bekleyen defter katmanında iş — koruma gevşetilmez, sıkılaştırılır |
| K-E4-2 | Gizli fiyatlı teklif → sipariş | (a) 943 seçimi: dönüştürme durur; (b) 240 §29.2-5: fiyatsız kalemle dönüştür | 7b-3 ile birlikte |
| K-E6-1 | o4 kalan ✗ / 7-0b-1 | yerel kabul / kapsam dışı; "7-0b açılabilir" kullanıcının | o4 şablonu yeniden kurulmadan ölçülemez |
| K-E9-1 | 7b-3 ve dilim 6 iz uygulaması | bu bitiş planında uygula / temiz kurulum kabulünden sonraya | genel kullanım iddiası bunlar olmadan yapılmaz |

**Kararlar (kullanıcı, 17 Aralık) ve uygulama (istemci 1.744.944 adayı, YALNIZ YEREL; yayın / surum.json / main / canlı / yeni proje / silme YOK):**

| No | Karar (kullanıcı) | Uygulama / ölçüm |
|---|---|---|
| K-E8-1 | (b) "mevcut yöneticiye özel ACL açılış fişi için sade ekran kullan; normal girişle karıştırma" | 158 «Açılış stoğu» sekmesi (Yönetici + stok kaydetme), form türü sabit ACL; «Yeni fiş» GİR / ÇIK / TRF. `e8-acilis-ekran.js` taze kur.sh 12/0 (ilk koşu 11/1 — sınama yanlış tabloyu sayıyordu) |
| K-E4-1 | "Park dönüşünde mevcut sürüm/alan karşılaştırmalı yazma korumasını kullan. Yeni bir çakışma sistemi kurma." Aynı alan → dur, sunucu değeri korunur, park kaydı incelemede; farklı alan → mevcut güvenli birleştirme kuralı; yetki geri gelmesi koşulsuz yazma izni değil; incelemede kendi değeri + sunucu değeri, görme yetkisi olmayan alan açılmaz | Kök neden: park sürüm haritası yüklendikten sonra geri konuyordu, beklenen sürüm uygulanmıyordu (943 önce: PATCH `surum=eq.2`, 14 → 12). 049 `parkSurumleriniUygula` mevcut `bekleyenSurumleriUygula`'yı park dönüşünde çağırır; 030 `incelemeKarsilastirmasi` + 100 şerit; 049 `_incelemeHaberVer`. Sipariş için mevcut kural kayıt düzeyinde sürüm: aynı siparişte farklı kalem → yine inceleme (alan birleşimi yalnız urunler / cariler / üretim yolunda; yeni birleşim kurulmadı); başka kayıt etkilenmez. K18: ayni 30/0, farkli 22/0, kapali 23/0, kayip 19/0; birim 17/17 |
| K-E4-2 | "şimdilik dönüşümü durdur; fiyatsız ya da sıfır fiyatlı sipariş oluşturma. Sunucudan güvenli dönüşüm 7b-3 içinde tamamlansın" | 943 davranışı aynen (kod değişmedi); 7b-3'e bağlandı |
| K-E6-1 | "şablonun kaybolması kapanış kanıtı değildir. Mevcut temiz kurulum ve HTTPS düzeneğiyle ilgili dar ölçümü yeniden kur" | o4 taze kur.sh + HTTPS `TEST_KOK`: bayrak açık 24/0, kapalı 15/0. Kullanıcı değişimi (a4de S): iki düzenek hatası düzeltildi (çıkış sonrası yeniden bağlama; sahte oturumun her yüklemede ilk kullanıcıya dönmesi → `oturumBirKez`), birleşik şablonda 5/0 |
| K-E9-1 | "7b-3 ve dilim 6: zorunlu bitiş listesinde kalsın; park düzeltmesinden sonra devam et" | sıradaki iş |

#### 10.8.11 944 yerel kabul kaydı ve 7b-3 (17 Aralık; YALNIZ YEREL — yayın / main / canlı / yeni proje / silme YOK)

**944 (kullanıcı: "ölçülen kapsamıyla yerel kabul kaydına al"):** park dönüşü sürüm / alan korumasıyla (K18 ayni 30/0, farkli 22/0, kapali 23/0, kayip 19/0; birim 17/17), açılış stoğu ACL fişi ekranı (e8-acilis-ekran 12/0), o4 taze kur.sh tabanında bayrak açık 24/0 / kapalı 15/0, kullanıcı değişimi a4de S 5/0. Kabul yalnız bu kapsam içindir; genel stok denetimi, genel kullanım, canlı hazırlığı değildir. Commit: uygulama `78b1d2d5b0bb3ede5881098b233f4ab09e2efd9f`, plan `d268d5917ce32e46933780ee793d8cd5fc4f5f77`.

**7b-3 (K-E4-2, K-E9-1):** M7b3 sunucu paketi (teklif / fatura maskeli okuma `teklif_oku`, arşiv / çöp maskesi, `lst_yaz` var olan kayıt koruması, `teklif_siparise_cevir`) + istemci 1.744.945. Fatura ve teklif için görme kuralları ve seçimler: teklif = satış fiyatı izni; fatura = cari ∧ alış ∧ satış (tür alanı yok, en sıkı kural — seçim); açık sıfır fiyat kabul, eksik fiyat KR170; kaynak imzası `lst_kayit.guncelleme` (KR169); görmeyen çağıranda teklif / kalem notları siparişe kopyalanmaz (seçim). Ölçüm: K19 sunucu 95/0 (taze kur.sh tabanı), geri-al = M7b2 durumu, K20 istemci 89/0 (cg / s / yon: liste, kart, PDF, yerel kopya, dönüşüm, bayat, fiyatsız, yanıt kaybı sonrası yeniden gönderim); K18 / K17 / e8 yeniden temiz. Tam regresyon koşulmadı.

**Açık (7b-3 sonrası):** görmeyenin teklif durumunu değiştirememesi (yeni izin ailesi açılmadı); fatura ekranı ve çöp kutusu ekranı gerçek ekran ölçümü; `teklif:data` için K18 deseni park ölçümü; kullanıcıların kendi oturumlarındaki "Cari kartları" bekleyen yazmasının NEDENİ ölçülmedi (veri kaybı ve başka kullanıcıya gönderim YOK); canlıya kurulum yok. "Genel kullanıma hazır", "mali gizlilik tamamlandı", "S-3 tamamlandı", "teklif / fatura gizli" denmez. Sıradaki: dilim 6 iz.

**945 ölçümleri ve kullanıcı kararları (17 Aralık):** K19 sunucu 95/0, K20 istemci 89/0, K18 30/22/23/19, K17 84/0, e8-acilis-ekran 12/0, birimler temiz (app commit f387ce11). **Kararlar:** (i) fatura için cari ∧ alış ∧ satış üç görme izninin BİRLİKTE istenmesi güvenli GEÇİCİ kural olarak kalır; (ii) teklif / kalem notları kaynak teklifte korunur, açık siparişe taşınmaz (uygun).

**Dilim 6 — işlem izi (M7b4, YALNIZ YEREL; kapsam 238 §3.4, 229 K-A4-5, K-6/7-1, K-6/7-6; ölçüt A4-O4):** yeni izin ailesi / mimari yok — `gecmis.gor` zaten planlıydı (`yetkiler.fiyat.gecmisGor`, varsayılan kapalı, Yönetici görür). İşlemi yapan sunucunun doğruladığı kimlikten (`iz_kisi()`, e-posta dönmez) yazılır: `gunluk` tetikleyicisi istemcinin ad / kimliğini yok sayar. Teklif → sipariş dönüşümünün izi dönüşümle AYNI sunucu işleminde yazılır (tutar / not yok; ret ve geri almada iz kalmaz; tekrar gönderimde ikinci iz yok). Geçmiş görme tutar / açıklama AÇMAZ (`gunluk_oku` eylem / ayrıntı maskesi M7b3 ile birebir aynı); kişi yalnız `gecmis` ∧ görebildiği satırda döner, aksi hâlde yalnız "siz" bayrağı. Teklif `olusturan` / fatura `kullanici` damgası: yazmada sunucu, okumada (arşiv / çöp dahil) `gecmis` ∧ belgeyi gören. **Ölçüm:** K21 sunucu 58/0 (7 rol A4-O4 matrisi, sahte kimlik yok sayıldı, e-posta yok, geri-al sonrası bütün işlev md5'leri M7b3 ile aynı), K22 istemci 65/0. **7b-3 kalan üç ölçüm (K22):** fatura ekranı (gören kaydeder; görmeyen maskeli taslağı kaydedemez, kayıt isteği hiç gitmez), çöp ekranı (görmeyende tutar / not yok), yerel kopya `teklif:data` (kullanıcı değişiminde ve yetki daralmasında yok edilir). **Seçimler:** gunluk satırı için "belgeyi görmek" = eylem metninin maskeli olmaması; kimlik eşleşmezse NULL. **Sınırlar / açık:** bayrakların hepsi kapalıyken günlük eskisi gibi okunur (geçmiş görme orada uygulanmaz); `fatura:data` yerel kopyası ekranda ayrıca ölçülmedi; `fis_listesi` `iptalEden`, `silinen_arsiv.silen_eposta` ve model-2 uuid iz sütunları (`stk2_iz`) henüz ele alınmadı; yalnız teklif dönüşümünün izi aynı işlemde (öteki ≈80 `gunlukYaz` çağrısı sunucu kimliğini alır ama ayrı istekle yazılır); paket canlıya kurulu DEĞİL. Mali gizlilik / S-3 / teklif-fatura gizli tamamlandı DENMEZ.

**946 ara aşama + dilim 6 dar kapanış (17 Aralık, istemci 1.744.947 adayı; YALNIZ YEREL; kullanıcı: "946'yı ara aşama olarak kaydet; dilim 6'ya henüz kabul verme"):** dilim 6 KABUL EDİLMEDİ. (1) Kimlik okumaları (`fis_listesi` iptalEden / kullanici / olusturan, `silinen_arsiv` silen / silen_eposta, model-2 `stk2_*` e-posta / uuid iz sütunları, yeni `stk2_iz`) hiçbir yanıtta e-posta ya da uuid döndürmez; ad yalnız geçmiş görme ∧ belge görme kuralıyla döner. (2) Geçmiş görme mali gizlilik bayrağından BAĞIMSIZ: kimlik sütunlarında doğrudan okuma hakkı her bayrak durumunda kapalı, okuma sunucu yolundan maskeli. (3) `gunlukYaz` 160 çağrı sınıflandı (53 zorunlu: 26'sı mevcut sunucu iziyle — yeniden üretilmedi; 107 bilgilendirme); zorunlu iz `islem_izi` tetikleyicileriyle işlemle aynı anda (2 çok tablolu geri yükleme satırı kısmen, 1 uygulanamaz). (4) Fatura / teklif yerel kopyası: bekleyen ve belirsiz işlem sahibine bağlı park, silinmez, başkası göndermez; önbellek silinir; sahibinin ikinci açılışta gönderdiği bulgusu açık. kur.sh'ta M7b4 temel şemadan hemen sonra. Ölçüm taze kur.sh zincirinde: K21 81/0, K22 147/0, K19 95/0, K20 89/0, f8 81/0, ilgili birim / senaryolar temiz / AYNI; tam regresyon koşulmadı. Açık liste ve seçimler uygulama dalı DEVAM-NOTU "devamı 45"te (tanimlar kullanıcı dizini ayrı karar; islem_izi ekranı yok; Realtime ölçülmedi; canlıya kurulu değil). "Genel kullanıma hazır", "mali gizlilik tamamlandı", "S-3 tamamlandı" denmez.

**Dilim 6 YERELDE KABUL EDİLDİ (kullanıcı, 17 Aralık: "Dilim 6 kabul")** — aşağıdaki 948 ölçülen kapsamla; canlıya kurulu değil. Açık kalanlar (yedek / kurtarma izi, ölçülmeyen yollar, S-1, iz okuma ekranı yok, ikinci açılış gecikmesi, tam regresyon koşulmadı) bu kabulle kapanmadı.

**948 dilim 6 kapanış ölçümü (17 Aralık, istemci 1.744.948 adayı; YALNIZ YEREL; kabulü yukarıda):** (1) Zorunlu iz: işlem başına tek `islem_izi` satırı (M7b4 §9). Gerçek yazma yolları taze kurulumda ölçüldü (K23 44/0). Başarıda 1, aynı istek tekrarında 0, geri alınan / reddedilen işlemde 0 satır: REST upsert, sürümlü PATCH, korumali_yaz, Tanımlar (Yönetici + maskeli personel), lst_yaz, stk_yaz, alt_yaz. Kendi izini yazan 5 sunucu yolunda islem_izi 0, mevcut iz var. 947'den kalan bağlam denetimi kusuru (ikinci iz) düzeltildi. car_yaz ve sipariş bağlı uretim_planla D1'de KAPALI (0 iz). **Ölçülmedi:** kas_yaz, fis_bag_coz, stk_renk_tasi, uretim_plan_geri_al, teklif_siparise_cevir, başarılı planlama, Realtime. **Sınır S-1:** çok tablolu ekran eylemi istek başına bir satır üretir. (2) Yedek geri yükleme / kurtarma kullanımda KAPALI. İzleri yok; kapsam dışı, tamamlandı DEĞİL. (3) Geri alma islem_izi'yi korur. Kalan tabloda RLS açık, politika 0, oturumlu / anon / public hakkı yok. Yeniden kurulum satırları korur ve etkisizdir. 947 biçimli dolu tablo kurulumu durdurur (k23-geri-al 12/0). (4) Kullanıcı listesi: Yönetici tam listeyi görür, diğerleri e-postasız en az bilgiyi (`tanimlar_oku`; `veri` okuması kapalı). Maskeli listeyle yazma saklı e-postaları korur. Ad ile girişte gizli kayda bağlanma kusuru (K22 L5) düzeltildi (K21 105/0, K22 157/0). (5) islem_izi'yi okuyan ekran yok; yeni geçmiş ekranı açılmadı. Ayrı sınır olarak kayıtlı. (6) İkinci açılış gecikmesi (049) açık kullanım kusuru. (7) Tam regresyon koşulmadı.

### 10.9 E-1 … E-10 güncel bitiş tablosu (17 Aralık, dilim 6 kabulünden sonra; YALNIZ YEREL — canlı / yayın / yeni proje / silme YOK)

Kullanıcı: "mevcut E-2…E-10 bitiş listesini tek tabloda güncelle … Yeni kapsam açma, kapanmış testleri yeniden koşma." Kanıt commit'leri: uygulama dalı `claude/model2-yerel` (U), plan dalı `claude/485-gecis-plani` (P). "Kabul" = kullanıcının yerel kabul kaydı; "ölçüldü" = yerel ölçüm var, kabul kaydı yok. "Pilotu engellemeyen" sınıflaması SEÇİM — karar kullanıcının; hiçbir satır genel kullanım / canlı hazırlık iddiası değildir.

| No | Kapanan (kanıt commit) | Yerelde kalan zorunlu | Gerçek Supabase ölçümü / ayrı onay | Pilotu engellemeyen açık kusur / sınır |
|---|---|---|---|---|
| E-1 | Satış düzeltme + fiziksel iade **kabul** (U `d7b2aedd`, `ddfd04fc`; P `1df555e0`) | — | M9'un canlıya kurulumu | düzeltme belgesi yazdırma yok; yalnız depo yetkili kullanıcı iadeye erişemez |
| E-2 | Eski istemci dışlama yerel taklit **ölçüldü** (sina 45/0, 948 ile U `e24bd498`) | — | Realtime + eski istemci dışlamanın deneme projesinde ölçümü (245 A) | — |
| E-3 | Yedek → geri yükleme provası, `KUR_KIP=supabase` 16/0, O-4 eski proje yazma kapatma 11/0 **ölçüldü** (U `5b98f2c3`; P `a225af91`) | — | Supabase'de kurulum provası; `25-canli-tam-yapi` salt okur envanter; O-4'ün canlıda uygulanması; sıfırlama (§8) | — |
| E-4 | Park dönüşü K-E4-1 **kabul** (944, U `78b1d2d5`); teklif → sipariş K-E4-2 7b-3'e bağlandı (U `f387ce11`); fiyatsız yeni kalem ekranda **ölçüldü** (K20 Y1 beden geri ekle + Y2 Kalem ekle: sunucuda fiyat NULL, 0 değil, KR168 yok); satın alma planlaması fiyat izni yüzünden durmuyor **ölçüldü** (K20 P: ALS oluştu, alış fiyatı NULL, mali alanlar gizli) | **B-1 / B-2 / B-3 yerelde DÜZELTİLDİ ve ölçüldü** (17 Aralık, istemci 1.744.949 adayı + sunucu M7b2b `satinalma_planla`, U dalı): B-1 tek sunucu işlemi (kalan parça fiyatı / mali alanları sunucudaki satırdan; alış + bağ + kalan tek işlemde; genel alt_yaz'a ayrıcalık yok; alış fiyatı mevcut kural) — hedefli sınama `satinalma-planla.js` 80 / 0 (kısmi, tam, 5 rol, tekrar, 16 ret + bütünlük, ara yazmada ret, eşzamanlılık); B-2 035 boş → null, 0 → 0, gizli → gönderilmez; B-3 "gizli" / "fiyat eksik" / "0" ayrı, eksikli toplam rakam değil. K20 55 / 0, K16 sonra 234 / 0, K17 sonra 84 / 0 (önce kipleri kayıtlı sonuçlarla aynı). **B-1b** (17 Aralık, istemci 1.744.950 adayı, U `026f654`; sunucu değişmedi): kaynak alış fiyatı yok / null → alış kalemi NULL, açık 0 → 0, pozitif aynen (eski `|| 0` kaldırıldı; görmeyen fiyat alanı göndermez); NULL fiyatlı kalemle mal kabul olur, fatura önizle / yaz / onay M2804 — fiyat girilince kesinleşir (`satinalma-planla.js` 106 / 0); birim sınaması temiz; ekran K21 39 / 0: toplu (ayrı ayrı) 3 alış, liste ve çıktıda "fiyat eksik" / "0 ₺" / tutar, paket yok, istek kaybı, yanıt kaybı (tek ve tümü) — ileti planlanan / planlanmayan kalemleri adlandırır, yeniden denemede ikinci alış oluşmaz; karışık satırda üretim kaydedilip satınalma düşerse ileti ve form (yalnız taklit üretim yanıtıyla). K20 55 / 0. **Ölçülmedi:** gerçek D1 sunucusunda "üretim yazıldı + satınalma reddedildi" (siparişe bağlı üretim M2130 ile kapalı), sayfa yenilendikten sonra bilinmeyen sonucun yeniden denemesi, K16 / K17 bu sürümde, tam regresyon. Açık bulgu: ürün kartı / depo alış fişi `|| 0` varsayılanları (ayrı karar). Sonraki: tam regresyon (bütün yerel zorunlu işlerden sonraki adayda), ardından 7b-2 kesin kabul kapsamının sunumu (henüz sunulmadı) **B-1c** (17 Aralık, istemci 1.744.951 adayı + M7b2b `pln_istek.kullanici` sahipliği, U dalı): sonucu belirsiz satın alma isteği 158 sahipli kalıcı kayıtta (`stk2:satinalma-plan-belirsiz@<firma>/<kullanıcı>`; yeni kuyruk yok) — yenilemede kimlik + gövde korunur, kendiliğinden gönderilmez, "Aynı isteği gönder"; başka kullanıcı yalnız sayıyı görür, gönderemez (sunucu M2426); bozuk / eksi / sonsuz alış fiyatı veri hatası (planlama yapılmaz); ürün kartı boş alış fiyatı NULL, açık 0 korunur, bozuk değer kaydedilmez (önceki "ayrı karar" açığı bu yazma yolu için KAPANDI; 075 depo fişi D1'de kapalı, dokunulmadı); ölçümde yakalanan tazeleme gerilemesi (045 `alis_fiyati` okunmuyordu) düzeltildi. `satinalma-planla.js` 119 / 0, K24 46 / 0, K21 39 / 0, K20 55 / 0, K16 sonra 234 / 0, K17 sonra 84 / 0. **Ölçülmedi:** yeni ürün formu / hızlı ürün ekranda, yerel (bulut dışı) kullanıcıda yenileme, tam regresyon. **AÇIK — KULLANIM ENGELİ (M2130):** D1'de satış siparişinden üretim emri açan çalışan desteklenen yol YOK — 174 `uretim_planla` `rezervasyon_siparis_id` ister, D1 tetikleyicisi `stk2_a2_uretim_rez_koru` bunu M2130 ile reddeder; `stk2_uretim_baslat` emir açmaz, eski bağlıyı M2204 ile reddeder; 223 / 225'teki yerine geçen tahsis akışı tasarlanmamış / yazılmamış. K21 D-b taklit üretim yanıtı uçtan uca kanıt SAYILMAZ. Yerine geçen akışın TASARIMI: 246 (17 Aralık). **M2130 kullanım engeli YERELDE GİDERİLDİ (17 Aralık, M10 + istemci 1.744.952 adayı; yalnız yerel, canlı değil):** K-1…K-4 kararlarıyla `siparis_uretim_planla` emri rezervasyon bağısız açar + köken bağı (`stk2_uretim_koken`, tahsis sayılmaz); karışık üretim + satın alma tek işlem; Teslim Al'da açık "kaynak siparişe ayır" seçimi teslimle aynı işlemde (`stk2_teslim_al_ayir`, ayırma yetkisi sunucuda); KR137 / KR144 / KR145 köken bağına genişledi. Ölçüm: `siparis-uretim.js` 50 / 0, `su-ekran.js` 10 / 0, K21 40 / 0 (D-a / D-b taklitsiz). Ayrıntı ve ölçülmeyenler 246 §11. **953 (17 Aralık, yalnız yerel):** ekran yolları uçtan uca hedefli ölçüldü — `su-uctan-uca.js` taze kur.sh 20 / 0 (planlama → yenileme → yeni modelde başlatma → İşi Ver → kısmi teslim + kaynak siparişe ayır → sevk; plan geri al ekrandan + M2605 / M2604 / 42501 iletileri; yanıt / istek kaybında sahipli kalıcı kayıt, yenilemede korunur, «Sonucu sunucudan öğren» ilk işlemin sonucunu bulur). Bu ölçümde bulunan ürün hatası (D1'de yeni emre eski adım şablonu yazılıyor → yeni modelde başlatılamıyordu) istemcide düzeltildi; sunucu değişmedi. Ayrıntı 246 §11.5. | — | — |
| E-5 | Gizli maaş dökümde 0 sayılmaz (943 birim; U `5b98f2c3`) | 7a maaş engeli / ücret tanımları kapanışı; bölüm dökümü ekran ölçümü | — | — |
| E-6 | o4 taze kurulum bayrak açık 24/0, kapalı 15/0; kullanıcı değişimi a4de S 5/0 **kabul** (944, U `78b1d2d5`; P `d268d591`) | — | "7-0b açılabilir" kararı (kullanıcı) | — |
| E-7 | **5-K1 kabul** (s3-yazicilar 44/0; U `89ffd1b7`, kabul kaydı U `765a0d1b`); **M4-5b pasif varyant kabul** (237 §8c: a4s3 P / U / R-4 141/0/0 + regresyon; kabul kaydı U `765a0d1b`); `eski_faturalar` uygulama rollerine yazmaya kapatıldı (kur.sh §4f; eski-faturalar 15/0, U `765a0d1b`); M8 / M9 atomikliği (f8, e1-kapanis) ölçüldü (U `5b98f2c3`) | **S-3 bütün kabulü için kalan (mevcut kanıtlarla güncellendi, 17 Ara; ayrıntı aşağıda):** gerçek A1 faturalı sevkte yetersiz stok / kapalı dönem / pasif cari reddi; `fis_bag_coz` / `fis_iptal_rez`'in S-3 bağ etkisi; pasif varyantın SAY / ACL / ACD / MAM / KAP fire / YCZ yazıcı yolu; O-B8 kök nedeni; 5-K13 = son tam regresyon | M4-5b / eski_faturalar kapatmasının canlıya kurulumu (ayrı onay); canlıya hizalı tabanda ölçüm; model 1 kilit zamanlaması yük altında | a4s3 başlığındaki "gerçek satış / fatura yazıcısı yok" metni eskidi (takım metni); öteki 10 `eski_*` arşiv tablosu oturumlu kullanıcıya yazılabilir (karar yok; eski-faturalar BİLGİ satırı) |
| E-8 | D1 istemci kapısı + Sıfırla gizleme (e8-ekran 10/0, e8-zincir 13/0; U `5b98f2c3`); açılış stoğu ACL ekranı **kabul** (944, U `78b1d2d5`); **birleşik üretim + satış zinciri yerelde KABUL** (e8-birlesik taze kur.sh 23/0, U `11ad5dee`; kullanıcı 17 Aralık — üretim emri ve reçete sınama verisi, uygulamadaki planlama yolu `uretim_planla` bu koşuda ölçülmedi) | — | — | ürün kartı yazma düğmeleri yetkisize gizlenmiyor (sunucu KR040 reddeder, kayıt yok) |
| E-9 | Dilim 6 **kabul** (U `e24bd498`, `c1454f44`; P `89a714d0`, `63d2e51c`); 7b-3 **ölçüldü** (U `f387ce11`, `b5a37f72`, `ffb46813`) | 7b-3 kabul kaydı ve açıkları: görmeyenin teklif durumunu değiştirememesi, `teklif:data` park ölçümü, "Cari kartları" bekleyen nedeni; dilim 6 ölçülmeyen yollar (kas_yaz, fis_bag_coz, stk_renk_tasi, uretim_plan_geri_al, teklif_siparise_cevir, başarılı planlama) | M7b3 / M7b4'ün canlıya kurulumu; Realtime | S-1 (istek başına iz satırı); iz okuma ekranı yok; 049 ikinci açılış gecikmesi (veri kaybı yok); giriş ekranında uyarı görünmez; yedek geri yükleme / kurtarma kullanımda kapalı (izsiz; açılmadan önce iz) |
| E-10 | Ölçüm boşlukları (a4 K 5/0, a4d/o/h/s3, a1e–a4oe ekran; U `5b98f2c3`, `318d411c`); a4de S düzenek düzeltmesi (944, U `78b1d2d5`) | — (D-7 düğme gizleme E-8'e taşındı) | — | — |
| Son | — | §10.7 sonu: tek temiz kurulum + bütün kabul koşuları + tam regresyon (kosu.sh), yukarıdaki yerel işler bitince | "kurulum kabul edildi" kararı (kullanıcı) | — |

**E-7 / 5-K1 yürütüldü (17 Aralık; YALNIZ YEREL; ürün kodu değişmedi — açık bulunmadı):** `test/temiz-kurulum/s3-yazicilar.js` taze kur.sh **44/0**. Katalogdaki 39 mali yazıcı / çağıran (21 açık uç, 17 iç, 1 sahte eşleşme) 237 §2 sınıfına bağlı; iç işlevler kullanıcıya kapalı; mali tablolarda doğrudan yazma hakkı yok; bağ kuralı (`stk2_s3_bagla`) yalnız iç fatura yazıcısından. B (para fişi, kasa tanımı) D1'de yetkili kullanıcıyla KABUL ve tekrarında tek kayıt; eski stok yolu yetkili kullanıcıyla kural koduyla ret (M2003 / M2080 / KR147) ve atomik. D: kaynak satır yok / geri alınmış / yön uyumsuz / başka cari ret, Σ faturalanan ≤ satır (bekleyen dahil), yeni stok hareketi yok, cari tek kez. A1 birlikte bağ; kural düzeyinde B türü bağ M2504, sonradan bağda grup M2508, birlikte bağ kapıda ret. **Karar bekleyen:** `eski_faturalar` oturumlu kullanıcıya yazılabilir (kullanılmayan model 1 tablosu; mali tablolara bağlı değil). S-3 tamamlandı DENMEZ (M4-5b kabulü bekliyor).

**S-3 kalan listesi — mevcut kanıtlarla (17 Aralık; yeniden koşu YOK; 237 §4 ölçütleri):**

| Ölçüt | Durum | Kanıt (çıktı dosyası) / kalan |
|---|---|---|
| 5-K1 | **kabul** | s3-yazicilar 44/0 |
| 5-K2 stok reddi → hiçbir parça | karşılandı, bir eksikle | sınama yazıcısı: yetersiz stok / durdurma / kapalı dönem (a4s3 5-R), pasif varyant (M4-5b kabul); gerçek A1: kalan aşımı + yetki (f8 F8-2i / 2a). **Kalan:** gerçek A1'de yetersiz stok ve kapalı dönem reddi ölçülmedi |
| 5-K3 mali reddi → stok yok | karşılandı, bir eksikle | kur / defter / tarih (f8 F8-K3a…g), fatura yarısı reddi sevki de durdurur (F8-2g / 2h), cari yazma koşulu (F8-2l), pasif cari (a4s3 5-R-2, sınama yazıcısı). **Kalan:** gerçek A1'de pasif cari ölçülmedi |
| 5-K4 | ölçüldü | a4s3 5-S (başka firma: tek firmalı sistem, ölçülmedi) |
| 5-K5 tekrar gönderim | karşılandı | f8 F8-2d, s3 B-3, e8-birlesik T-1 (20 gerçek yazma) |
| 5-K6 bağ A ya da D | karşılandı | B türü M2504, grup M2508, olmayan / geri alınmış M2506 / M2802, yön (s3 A / D); fatura satırı stok satırsız olamaz (`stk2_fatura_satir.stok_hareket_id` NOT NULL + FK); eski yol mal taşıyan cari M2080 (s3 E-3) |
| 5-K7 | ölçüldü | a4s3; tahsilat bağsız (e8-zincir, e8-birlesik M) |
| 5-K8 sonradan fatura | karşılandı | gerçek D1 / D2: s3 D, f8 F8-4, e8-birlesik A / S (yeni stok hareketi yok, cari tek) |
| 5-K9 | karşılandı | f8 F8-6a / 6b, a4s3 5-C (eşzamanlı) |
| 5-K10 | ölçüldü | a4s3 5-M |
| 5-K11 eşzamanlılık | karşılandı | a4s3 5-E, f8 F8-2k / F8-7; 208 kilit sırası k208 R-5 / R-6 |
| 5-K12 cari bir kez | karşılandı | f8 E-14, f8-ekran E-16 / E-17 / A-7 (ekstre + bakiye), e1 E1-5c, e8-birlesik (bakiye her aşamada) |
| 5-K13 regresyon | **kalan** | son tam regresyon (Son satırı) |
| `fis_bag_coz` / `fis_iptal` ailesi | kısmen | para fişi iptali D1 (e8-zincir G-1), kesin faturanın para fişi iptal reddi M2809 (f8 F8-K4a), kilit sırası (k208). **Kalan:** `fis_bag_coz` ve `fis_iptal_rez`'in S-3 bağ / fatura etkisi ölçülmedi |
| A4-5-RAPOR §10.4 | **kalan** | pasif varyantın SAY / ACL / ACD / MAM / KAP fire / YCZ yazıcı yolu (MAM'ın etkin varyantla yazıcı yolu e8-birlesik'te ölçüldü — pasif varyant kuralı değil); model 1 kilit zamanlaması yük altında ve canlıya hizalı taban (Supabase) |
| O-B8 | **açık** | a4o ilk koşu ayna farkı, kök neden yok |

**E-7 kabul kaydı (17 Aralık, kullanıcı):** 5-K1 (44/0, ölçülen kapsamıyla) ve M4-5b pasif varyant (237 §8c, önceki ölçülmüş kapsamıyla) **yerelde kabul edildi**; yeni test turu açılmadı. `eski_faturalar` kararı uygulandı: uygulama rollerinin INSERT / UPDATE / DELETE hakları kapatıldı (tablo / veri / okuma / yönetim erişimi aynen), kullanılan `lst_kayit` fatura yolu çalışıyor (eski-faturalar.js 15/0). **Bu S-3'ün bütün olarak kabulü DEĞİLDİR** — kalan ölçütler yukarıdaki E-7 satırında.

**E-8 kabul kaydı (17 Aralık, kullanıcı):** birleşik üretim + satış zinciri (e8-birlesik, taze kur.sh 23/0) ölçülen kapsamıyla **yerelde kabul edildi**. Sınır korunur: üretim emri satırı ve reçete sınama verisi (fikstür) olarak açıldı; uygulamadaki planlama yolu (`uretim_planla`) bu koşuda ölçülmedi; hakediş, alış düzeltmesi, eksikle kapatma / hurda / tamir kapsam dışı.

**(Önceki plan) Sıradaki zorunlu yerel iş: E-7 5-K1.** Plan: taze kur.sh tabanında `car_hareket` / `kas_hareket` yazan 12 açık + 13 iç yazıcının geçişli taraması → yazıcı başına A / B / C / D sınıfı ve gerekçesi (üretilen tablo), her yazıcı için sınıf ölçütünün sınaması (A: kapıyı atlayan bağlı satır 0 — 5-K4; B: bağ kabul eden 0 — 5-K6; C: mali yazmadığı), `kas_yaz` ve `fis_kes_rez` için D1 / ret atomikliği / aynı istek tekrarı. Ürün kodu ancak sınama bir açık bulursa değişir; o durumda düzeltme önerisi kodlamadan önce sunulur.

### 10.10 Güncel bitiş tablosu ve pilotu engelleyen kalan işler (17 Aralık, istemci 1.744.954 adayı; YALNIZ YEREL — canlı / main / yayın / proje kurulumu / silme YOK)

Kullanıcı: "Sipariş → üretim akışını 953'te sunulan ölçülmüş kapsamıyla yerelde kabul edildi olarak kaydet. … 'Ölçülmedi' listesindeki her
maddeyi otomatik pilot engeli sayma. Önceki geçerli kanıtları koru; yalnız güncel değişiklikten etkilenen gerçek eksikleri ayır. Ardından mevcut
bitiş tablosunu güncelle ve pilotu gerçekten engelleyen kalan işleri somut olarak sun. Özellikle 7b-2 kabul kapanışı, maaş/ücret gizliliği ve
S-3'ün kalanlarını göster. Yeni özellik açma, kapanmış takımları tekrar tekrar çalıştırma. Son aday belirlenince tek temiz kurulum, gerekli
kabul koşuları ve tam regresyon yapılacak."

Okuma: "kabul" = kullanıcının yerel kabul kaydı; "ölçüldü" = yerel ölçüm, kabul kaydı yok. **Pilot engeli** sütunu SEÇİM (gerekçeli) —
karar kullanıcının. §10.9'daki kanıtlar ve kabuller aynen geçerli; bu tablo yalnız değişeni ve kalanı gösterir.

| No | Durum (954) | Pilotu engelleyen kalan (yerel) | Pilot engeli DEĞİL (gerekçe) | Canlı / ayrı onay |
|---|---|---|---|---|
| E-1 | **kabul** (değişmedi) | — | düzeltme belgesi yazdırma yok | M9 canlı kurulumu |
| E-2 | ölçüldü (değişmedi) | — | — | Realtime + eski istemci dışlama deneme projesinde |
| E-3 | ölçüldü (değişmedi) | — | — | Supabase kurulum provası, O-4, sıfırlama |
| E-4 / 7b-2 | **7b-2 yerel KABUL (18 Aralık, §10.11.1)** — §10.10.1 kapsamı + K16 242/0 (957, son M10 + M11 zinciri) + tamamlanan ekran ölçümleri; park **kabul** (944) | — (son adayda yeniden koşu, §10.11) | — | M7b2 / M7b2b canlı kurulumu (gerçek Supabase'de doğrulanacak) |
| E-5 / 7a | 943 + 955 M11 + **956 ölçülen sunucu kapsamı yerel kabul** (247 §6); 956: kullanıcı değişimi, maliyet çıktısı, yeniden tahakkuk TAMAMLANDI; 957: yeni ürün onay yolu kapatıldı; 959: ücret görmeyenin park dönüşü düzeltildi (§10.11.2) | — (son adayda 7a / 7a-ekran yeniden, §10.11) | ham cihaz deposundaki park verisi (güvenlik sınırı, 247 §7.2 — şifreli saklama değil); muhasebe rolünün maaş fişini iptal edebilmesi rol yetkisine bağlı (247 §8) | M11 canlı kurulumu (gerçek Supabase'de doğrulanacak) |
| E-6 | **kabul** (944) | — | — | "7-0b açılabilir" kararı |
| E-7 / S-3 | 5-K1 **kabul**, M4-5b **kabul**, eski_faturalar kapatıldı | §10.10.3'te "engel" işaretli olanlar | §10.10.3'te "engel değil" işaretli olanlar | M4-5b / eski_faturalar canlı |
| E-8 | birleşik zincir **kabul**; **D1 sipariş → üretim KABUL** (17 Aralık, 246 §11.6: M10 + 953 / 954, ölçülmüş kapsamla) | — | ürün kartı yazma düğmeleri yetkisize gizlenmiyor (sunucu KR040 reddeder) | M10 canlı kurulumu |
| E-9 | dilim 6 **kabul**; **7b-3 yerel KABUL (18 Aralık, §10.11.1)** — K19 / K20 / K22'de doğrulanan kapsamla | — | kabul dışı (§10.11.1): görmeyenin teklif durumunu değiştirememesi (işlev sınırı, yeni izin açılmadı); "Cari kartları" bekleyen yazmasının NEDENİ (kayıp / başkasına gönderim yok, ölçüldü) | dilim 6 ölçülmeyen yollar (kas_yaz, fis_bag_coz, stk_renk_tasi, M10 planla / geri al izi — `uretim` / `siparis_kalemleri` iz tetikleyicisi var, işlem başına tek iz ölçülmedi): son kabul koşusunda tek satır sayımıyla bakılır; S-1, iz okuma ekranı yok | M7b3 / M7b4 canlı |
| E-10 | ölçüldü (değişmedi) | — | — | — |
| Son | — | **son aday** (§10.10.4): tek temiz kurulum + kabul koşuları + tam regresyon | — | "kurulum kabul edildi" kararı |

#### 10.10.1 7b-2 kesin kabul kapsamı (sunum — kabul kullanıcının; "sipariş fiyatı gizli" / "Sipariş yazma koruması hazır" DENMEZ)

Kapsam (7b-2 = sipariş kalem fiyatının sunucu yazma / okuma koruması ve ona bağlı istemci yolları):
- Sunucu M7b2 (yazma / okuma koruması, KR168) + M7b2b `satinalma_planla` (kısmi planlamada kalan parça fiyatı sunucudaki satırdan; alış + bağ +
  kalan tek işlem; eksik alış fiyatı NULL, açık 0 korunur; `pln_istek` sahipliği M2426) — K16 234/0 (951, M10'suz taban), `satinalma-planla.js` 119/0 (951).
- İstemci: K17 84/0 (952), K20 fiyatsız 55/0 + teklif-fatura 89/0 (952), K21 40/0 ve K24 46/0 (953), park K18 30/22/23/19 (944 **kabul**),
  teklif → sipariş dönüşüm koruması (943 birim + 7b-3 K19 95/0 / K20 89/0).
- ~~**Tek gerçek eksik:** K16'nın M10'lu tabanda koşusu~~ → **957 (18 Aralık): koşuldu, 242 geçti / 0 kaldı**, görmeyen rolün değiştirdiği fiyat 0
  (`test/temiz-kurulum/k16-zincir.sh`: taze kur.sh + tohum + zincir fikstürü, D1). D1'de K16 eklendi: P1 `siparis_uretim_planla` (M10) yolu,
  P2 kâhin (kalem fiyatı 1 / 0 / null → fiyat 100 kalır ya da KR168 / KR132), P3 plan + `siparis_uretim_plan_geri_al` tek işlemde → fiyat 100;
  T1 D0 yolu D1'de M2003. Ürün hatası çıkmadı. 7b-2 kesin kabul kararı kullanıcının (bu kayıt kabul değildir).
- Kapsam DIŞI (7b-2'ye dahil değil, ayrı kalemler): teklif / fatura görme (7b-3, E-9), maliyet / indirim / kâr (7c), maaş (7a), canlı.

#### 10.10.2 Maaş / ücret gizliliği (7a) — pilot engeli olup olmadığı pilotun kullanıcı kümesine bağlı (KARAR)

Bugünkü durum (238 §3.2; ölçülmüş): ücret / maaş alanları — `urunler.proses_ucretleri`, `urunler.ek.araProsesUcretleri`,
`tanimlar.veri.araProsesler[].ucret`, `tanimlar.veri.receteSablonlari[].iscilik`, `tanimlar.veri.bolumler[].personel[].maas`,
`uretim.ek.bolumTahakkuklari` — oturum açmış her kullanıcıya OKUNUR (`ucret.gor` sunucuda uygulanmıyor). Maaş yazma yetkisi B6 açık.
Model 2 ücret / hakediş tabloları zaten kapalı doğdu (değişmez). 943 yalnız dökümde gizli maaşın 0 sayılmamasını sağladı (istemci).

- **Engel** (seçim): pilotta ücret / maaş görmemesi gereken bir kullanıcı olacaksa 7a tamamlanmadan pilot açılamaz.
- **Engel değil**: pilot yalnız ücret / maaşı zaten görebilecek kişilerle (ör. yönetici) yapılırsa; bu durumda risk yazılı kabul edilir.
- 7a işi (somut, 238 §3.2 / 240 §752'den, yeni tasarım turu yok): (1) maaş tahakkukunun sunucu işlevine taşınması (bugün istemcide, herhangi
  bir oturumda — `100-app` maaş tahakkuku; D1'de bu yolun durumu **ölçülmedi**); (2) yukarıdaki alanların `ucret.gor` ile maskeli okunması
  (7-0b deseni: alan kaldırılır + `gizli_alanlar`) ve yazma koruması (7-0a deseni, jsonb anahtar düzeyi); (3) B6 maaş yazma reddi;
  (4) ekran ölçümü (personel, kâr-zarar, Tanımlar, ürün kartı ücret sütunu, reçete şablonu). Model 1 teslim tahakkuku D1'de kapalı (X-8).
- **Karar verildi (17 Aralık):** pilot yalnız Yönetici ile sınırlı değil → 7a pilot öncesi. **955'te (1)–(4) yerelde uygulandı ve ölçüldü**
  (247 §5: M11, 1.744.955; 7a.js 58/0, 7a-ekran 19/0). Bu bölümün "Bugünkü durum" paragrafı 955 öncesini anlatır. **956 (18 Aralık):**
  ölçülen sunucu kapsamı yerel kabul edildi (247 §6; 7a.js 73/0, 7a-ekran 30/0). Kalan: son adayda yeniden koşu (§10.11). Kabul dışı sınırların somut hâli 247 §8: kullanıcı değişimi, maliyet çıktısı,
  yeniden tahakkuk 956'da, yeni ürün onayı 957'de, park dönüşü 959'da kapandı; açık kalan yalnız gerçek Supabase doğrulaması, park verisinin
  ham depo sınırı (kayıtlı güvenlik sınırı) ve muhasebe iptalinin rol yetkisine bağlılığı.

#### 10.10.3 S-3 kalanları — sınıflama

| Kalan | Pilot engeli? (seçim) | Gerekçe / iş |
|---|---|---|
| 5-K2 gerçek A1 faturalı sevkte yetersiz stok / kapalı dönem reddi | ~~engel (ölçüm)~~ **ölçüldü (957)** | `f8.js` F8-2n: stoksuz depodan faturalı sevk → M2060, fiş / hareket / fatura / cari / istek / eşleme / bağ / numara aynı. F8-2p: D2 açıldıktan sonra D1 irsaliyesinin geri alınması → M2071, sayılar aynı. F8-2q: kapalı D1'e yazılmaz, yeni faturalı sevk açık döneme (D2) düşer, sevk + fatura aynı işlem grubunda |
| 5-K3 gerçek A1'de pasif cari reddi | ~~engel — ürün açığı (957)~~ **düzeltildi ve ölçüldü (958, yerel)** | 957: gerçek A1 faturalı sevk pasif cariyi kabul ediyordu (F8-2o KALDI). 958: M8 ortak hesap yolu (`stk2_m8_hesap`) cari VAR (M2814) ve PASİF DEĞİL (M2815) denetler → önizleme (sonradan satış / alış, faturalı sevk), sonradan satış / alış yazımı, faturalı sevk ve alış onayı aynı kuralla reddeder; yazan yollar ayrıca `stk2_m8_cari_kilit` ile cariyi FOR SHARE kilitleyip kilit altında yeniden denetler (önizlemeden sonra pasifleştirme ve eşzamanlı pasifleştirme yakalanır; faturalı sevkte kilit sevk yazılmadan → SEV numarası da tüketilmez). Kilit sırası: yazım stk2_ayar → stk2_fatura / stk2_hareket → cari → değişiklik sayacı; pasifleştirme cari → sayaç (yeni terslik yok; `satinalma_planla` / `stk2_is_ver` deseni). `f8.js` **96/0**: F8-2o (M2815, SEV dahil sayılar aynı), F8-2o2 önizlemeler, F8-2o3 önizleme sonrası pasifleştirme, F8-2o4 aktif caride aynı izle yazım, F8-2o5 alış önizleme / yazım / bekleyen fatura onayı ret (fatura bekleyen kalır), F8-2o6 eski kesin belgeler okunur, kayıtlar değişmez, F8-2o7 aktif tedarikçide onay + yazım, F8-2o8 / o9 iki yönlü yarış (bekleme ölçüldü, 40P01 yok). `m8-geri-al.sh` 3/0. M9 düzeltme belgesi yolu bu denetimden geçmez (değişmedi; pasif carinin eski faturasının düzeltmesi ölçülmedi) |
| `fis_bag_coz` / `fis_iptal_rez`'in S-3 bağ / fatura etkisi | ~~engel~~ **sınıflandı (957)** | F8-2r: `fis_bag_coz` D1'de faturalı sevkli siparişte (Yönetici) çalışır, siparişi "İptal"e çeker; fatura, satırı, cari satırı, S-3 bağı, para fişi, stk2 fiş / hareket DEĞİŞMEZ (sk-5 Model 1 karşılananı 0 kalır; D1 sevkli 5) → fatura bütünlüğü korunur. Faturalı siparişin iptal edilebilmesi mevcut D1 iptal davranışı (gözlem; yeni karar açılmadı). F8-2s: `fis_iptal_rez` kesin faturanın para fişinde → M2809, bütünlük aynı |
| 5-K13 regresyon | **engel** | son adayın tam regresyonu (§10.10.4) |
| O-B8 (a4o ilk koşu ayna farkı, kök neden yok) | **karar** | yalnız bir kez görüldü, sonraki koşular temiz; son kabul koşusunda a4o koşar — tekrar ederse engel, etmezse kullanıcı riski yazılı kabul eder |
| Pasif varyantın SAY / ACL / ACD / MAM / KAP fire / YCZ yazıcı yolu | engel değil | M4-5b kuralı dört defterin BEFORE INSERT katmanında (yazıcıdan bağımsız) ve **kabul**; yazıcı başına ölçüm kanıt güçlendirmesi |
| Model 1 kilit zamanlaması yük altında; canlıya hizalı taban | engel değil (yerel) | Supabase / canlı ölçümü — ayrı onay |
| 5-K4 başka firma | engel değil | tek firmalı sistem |

#### 10.10.4 Son aday — sıra (yeni özellik yok; kapanmış takımlar yalnız bu tek koşuda)

1. Yukarıdaki yerel engeller: ~~7b-2 için K16 M10'lu tabanda~~ (957: 242/0); ~~S-3 5-K2~~ ve ~~`fis_bag_coz` / `fis_iptal_rez`~~ (957: ölçüldü /
   sınıflandı); ~~5-K3 pasif cari ürün açığı~~ (958 düzeltildi; **yerel kabul 18 Aralık**); ~~7a~~ (956 kabul + 957 + 959); ~~7b-2 / 7b-3 kabul kararı~~ (**18 Aralık yerel kabul**, §10.11.1). Kalan: §10.11'deki son aday koşusu.
2. Son aday sürümü belirlenir (sürüm artırılır, `surum.json` / main / yayın YOK).
3. **Tek temiz kurulum** (taze `kur.sh`) üstünde **kabul koşuları**: sina, dar-yetki, k208, s3-yazicilar, eski-faturalar, e1-kapanis, f8, a5,
   e8-birlesik, siparis-uretim, su-ekran, su-uctan-uca, satinalma-planla, K16–K24, birleşik a1–a4 + a4o / a4d / a4s3 (O-B8 izlenir),
   dilim 6 iz sayımı (M10 dahil).
4. **Tam regresyon** (`./yap.sh` + `test/kosu.sh`).
5. Sonuç tek tabloda sunulur; "kurulum kabul edildi" kararı kullanıcının. Canlı / main / yayın / proje kurulumu / silme bu adımlarda YOK.

### 10.11 Son aday (18 Aralık, istemci 1.744.959; YALNIZ YEREL — canlı / main / yayın / proje kurulumu / silme YOK)

Kullanıcı (18 Aralık): "958'in pasif cari düzeltmesini yerelde kabul edildi olarak kaydet. Ayrıca: 7b-2'yi son K16 ve tamamlanan ekran
ölçümleriyle, 7b-3'ü K19/K20/K22'de doğrulanan kapsamıyla yerelde kabul edildi olarak kaydet. Genel mali gizlilik veya gerçek Supabase kurulumu
kabulü verme. '7a kabul dışı sınırlar' ifadesini somutlaştır … Kapananları yeniden engel listesine koyma; yalnız gerçekten açık maddeler kalsın.
Son aday koşusuna geç …"

#### 10.11.1 Yerel kabul kayıtları (kullanıcı kararı; yalnız ölçülen kapsam)

| Kalem | Kabul kapsamı (ölçülmüş) | Kabul dışı |
|---|---|---|
| 958 pasif cari (5-K3) | M8 ortak hesap yolu cari varlığı (M2814) ve pasifliği (M2815) denetler; önizleme, sonradan satış / alış faturası, alış onayı, faturalı sevk; önizlemeden sonra pasifleştirme ve eşzamanlı pasifleştirme kilit altında yakalanır; retten sonra irsaliye / stok / fatura / cari tabloları aynı; aktif caride aynı yollar çalışır; eski belgeler okunur (`f8.js` 96/0, `m8-geri-al.sh` 3/0 — §10.10.3) | M9 düzeltme belgesi yolunda pasif carinin eski faturasının düzeltmesi (ölçülmedi); gerçek Supabase |
| 7b-2 | §10.10.1: M7b2 + M7b2b sunucu, K16 **242/0** (957, son M10 + M11 zinciri), K17 84/0, K20 fiyatsız 55/0 + teklif-fatura 89/0, K21 40/0, K24 46/0, park K18 (944 kabul), satinalma-planla 119/0 | teklif / fatura görme (7b-3 — ayrı satır), maliyet / indirim / kâr (7c), maaş (7a), canlı. "Sipariş fiyatı gizli" / "Sipariş yazma koruması hazır" DENMEZ |
| 7b-3 | M7b3 sunucu: `teklif_oku` maskeli okuma, arşiv / çöp maskesi, `lst_yaz` var olan kayıt koruması, `teklif_siparise_cevir` (fiyat sunucudaki kaynak belgeden, eksik fiyat KR170, bayat KR169, yeniden gönderimde tek sipariş) — K19 **95/0**; istemci liste / kart / PDF / yerel kopya / dönüşüm / bayat / fiyatsız / yanıt kaybı — K20 **89/0**; fatura ekranı, çöp ekranı, kullanıcı / yetki değişiminde `teklif:data` / `fatura:data`, fatura / teklif bekleyen yazmasının sahibine park edilip sahibinin oturumuyla gönderilmesi — K22 **157/0** (959 düzeltmesiyle; §10.11.2) | görmeyenin teklif durumunu değiştirememesi (işlev sınırı; yeni izin ailesi açılmadı — engel değil, seçim); "Cari kartları" bekleyen yazmasının NEDENİ ölçülmedi (veri kaybı ve başka kullanıcıya gönderim YOK — a4de S, K22 F); canlı. "Teklif / fatura gizli" DENMEZ |

Genel mali gizlilik kabulü VERİLMEDİ ("mali gizlilik tamamlandı / sağlandı" denmez); gerçek Supabase kurulumu kabulü VERİLMEDİ.

#### 10.11.2 Son aday öncesi bulunan ve düzeltilen hata (959)

Son aday ön denemesinde (taze `kur.sh` tabanı `tk_son`) K22 **150/7**: F fatura/kes, fatura/kayıp, teklif/kes — ücret görmeyen tg'nin
(cari + alış + satış) kendi bekleyen teklif / fatura yazması parkta takılı kaldı, gönderilmedi (veri düşmedi). Kök neden: 955'te bilinmeyen
görmeli mali parkın varsayılan adı `~CAS` → `~CASU` oldu; tg dönüşünde mali etiket önceki kullanıcınındı (görmesi "?"), park `k22tg~CASU`
açıldı, `maliParkGeriKonurMu("CASU","CAS")` hiç tutmadı. 948'deki son K22 157/0 idi; 955 / 956'da K22 koşulmamıştı (gerileme o turlarda
yakalanmadı). Düzeltme (049, 1.744.959): bilinmeyen görmede "U" yalnız park içeriğinde ücret DEĞERİ varsa (Tanımlar maaş / ara proses
ücreti / şablon işçiliği; ürün / çöp kopyasında proses ücretleri) ya da içerik ölçülemezse istenir; C/A/S şartı değişmedi (temkinli yön
gevşemedi). Ölçüm: K22 **157/0**, 7a-ekran **30/0** (S-1…S-4 ücretli park sahibine döner), K20 **89/0**, birim 155 dosya temiz
(+ `birim-bekleyen-sahip` U10, `birim-mali-gizlilik` 959 satırları).

Sınama düzeneği düzeltmesi (ürün değil): 957 dış istek kapısı (`test/ortak.js`) `requestfailed` olayını her hata kodunda sızıntı sayıyordu;
K20 / K22'nin bilinçli ağ kesmeleri (route abort → ERR_CONNECTION_RESET, çevrimdışı → ERR_INTERNET_DISCONNECTED) rc=3 veriyordu. Artık
yalnız vekil engeli (ERR_PROXY_CONNECTION_FAILED / ERR_TUNNEL_CONNECTION_FAILED) sızıntı sayılır; K20 / K22 rc=0.

`m9-geri-al.sh` güncel bağımlılık sırasıyla yeniden yazıldı (M7b4 / M11, `m8-geri-al.sh` ile aynı desen): taban M9 / M7b4 / M11 hariç,
geri alma M11 → M7b4 → M9, yeniden kurma M9 → M7b4 → eski_faturalar kapatma → M11; karşılaştırmada `islem_izi` (M7b4 geri-alı bilerek
korur) dışarıda. Geliştirme koşusu **3/0** (son adayda yeniden).

#### 10.11.3 Son aday koşusu — sonuç

Aday: uygulama dalı `claude/model2-yerel` `bc4b4b86` (1.744.959). Koşu boyunca kaynak ve test paketi değişmedi: önce / sonra
listesinde HEAD aynı, değişen izlenen dosyaların tamamı çıktı (`cikti/`, `-sonuc.txt`). Koşu sonrası düzeltmeler ayrı commit:
`42d8725b` (aşağıda "koşu sonrası"). Özet dosyası: uygulama dalında `test/temiz-kurulum/cikti/son-aday-959.txt`.

Taban: tek temiz kurulum `tk_son` (kur.sh 107 adım rc=0; işlev parmak izi `7c26f4b1f160d026a42181b4c8f5e391`, 649 işlev;
sema-kaynak 1448 AYNI / kısıt farkı 0). Şablon destekli takımlar bunun kopyalarında; sina, dar-yetki, k208, satinalma-planla,
K16, K20-e4, K21-coklu, K23, K24, e8-ekran, e8-acilis-ekran kendi `kur.sh`'larını aynı dondurulmuş zincirden kurar. K17 / K18
belgelenmiş tabanları `den210y_m7g` üstünde. Model 2 takımları `birlesik-sablon.sh` ile kurulan ayrı şablonda (şema md5
`tk_birlesik_m70a` ile aynı; korunan taban yeniden kurulmadı).

| Kalem | Sonuç | Durum |
|---|---|---|
| Temiz kurulum + sema-kaynak | 107 adım rc=0 · 1448 AYNI / 0 | geçti |
| f8 (958 pasif cari dahil) | 96 / 0 | geçti |
| a5 · e1 · e1-kapanis · eski-faturalar | 73/0 · 43/0 · 16/0 · 15/0 | geçti |
| s3-yazicilar · siparis-uretim · 7a | 44/0 · 50/0 · 75/0 | geçti |
| sina · dar-yetki · k208 · satinalma-planla | 45/0 · 18/0 · 7/0 · 119/0 | geçti |
| e8-zincir · e8-birlesik | 13/0 · 23/0 | geçti |
| K16 (7b-2, son M10 + M11 zinciri) | 242 / 0 · görmeyen rolün değiştirdiği fiyat 0 | geçti |
| K19 · K20 · K22 (7b-3) | 95/0 · 89/0 · 157/0 | geçti |
| K21 (yüzey dahil) · K21-coklu · K20-e4 · K23 · K24 | 105/0 · 40/0 · 55/0 · 44/0 · 46/0 | geçti |
| K17 · K18 aynı / farklı / kapalı / kayıp | 84/0 · 30/0 · 22/0 · 23/0 · 19/0 | geçti |
| Ekran: e1 · f8 · a5 · e8 · e8-açılış · su · su-uçtan-uca · 7a | 24/0 · 27/0 · 17/0 · 10/0 · 12/0 · 10/0 · 22/0 · 30/0 | geçti |
| m8-geri-al · m9-geri-al (güncel sıra) · m11-geri-al · a6-karsilastir | 3/0 · 3/0 · 3/0 · 5/0 | geçti |
| a1 M2+M3+M4 · a1 M2 · a1 M1 | 184/0/2⚠ · 184/0/2⚠ · 182/0/2⚠ | geçti (⚠ önceden belgelenmiş sınırlar) |
| a2 M3M4 · a2 Ş · a3 · a4 · a4K · a4h · a4d · a4s3 | 88/0/1⚠ · 20/0 · 260/0 · 119/0 · 5/0 · 95/0 · 95/0 · 141/0 | geçti |
| a4o (O-B8) | 85 / 0 — O-B8 bu koşuda düşmedi | geçti; kök neden çözümü DEĞİL, karar kullanıcıda |
| a5-geri-al | koşuda kaldı (betik M10 öncesinden kalmıştı) → koşu sonrası düzeltildi → 4 / 0 | geçti (düzeltmeyle) |
| yap.sh | rc=0, denetimler temiz (koşu sonrası da) | geçti |
| kosu.sh tam regresyon | ilk koşu rc=1 (yalnız birim kaydı) → yeniden rc=0, 285 / 285 AYNI | geçti (düzeltmeyle) |
| M10 planla / geri al izinin işlem başına tek satır olması | İ-1 yalnız ≥ 1 bakar (koşuda 4 satır) | ölçülmedi |
| M5 / M8 / M9 / M10 / M11 / M7b* gerçek kurulumu | — | gerçek Supabase'de doğrulanacak |
| Supabase varsayılan haklarının işlev yetkilerine etkisi (service_role) | yerelde 16 + M10 yeniden kurulumuyla görüldü, düzeltildi | gerçek Supabase'de doğrulanacak |
| Realtime · gerçek JWT / PostgREST | — | gerçek Supabase'de doğrulanacak |

Geçersiz sayılan koşular (kanıtlar ayrıldı, sonuca katılmadı): ilk `tk_son` kurulumu takımların beklediğinden farklı yönetici
e-postasıyla yapıldı (H-0'da 42501; 8 koşu atıldı, kurulum yinelendi); e8-ekran / e8-acilis-ekran şablon kipinde koşturuldu
(kendi varsayılan taze kurulum kiplerinde 10/0, 12/0).

Koşu sonrası ayrılan ve düzeltilenler (yalnız etkilenen koşular yinelendi):
1. `kosu.sh` rc=1: `birim-7a-ucret.js` listede yoktu ("ATLANDI"); 285 senaryo zaten AYNI. Kaydedildi, tam regresyon yeniden rc=0.
2. `a5-geri-al.sh` M10 öncesinden kalmıştı ("M10 önkoşulu eksik"). Sıra: geri al M11 → M7b4 → M10 → M9 → M8 → M5; yeniden kur
   M5 → M8 → M9 → M10 → M7b4 → eski_faturalar → M11; `islem_izi` karşılaştırma dışı.
3. Bu betik gerçek bir kurulum farkı buldu: 16'nın varsayılan hakları yürürlükteyken M10 yeniden kurulunca 9 işleve `service_role`
   ALL düşüyordu (taze kurulumda düşmüyordu). M10'a açık `service_role` revoke eklendi; taze kurulum şeması değişmedi (md5
   `b4d1c3e2…` aynı), a5-geri-al 4 / 0. Sonra `yap.sh` yeniden temiz.

Not: `kosu.sh` proje tasarımı gereği `/tmp/yeni-*` dosyaları yazar (karşılaştırma çıktıları).

Bu tablo yerel bir aday koşusudur; genel kullanım, canlıya hazırlık, mali gizliliğin tamamı ya da gerçek Supabase kurulumu kabulü
DEĞİLDİR.

#### 10.11.4 959 yerel kabul kaydı + sabit paket + M10 iz incelemesi (18 Aralık)

- **Kabul (kullanıcı, 18 Aralık):** 959'un yerel test sonuçları (§10.11.3) YEREL KABUL KANITI olarak kaydedildi. Gerçek Supabase kurulumu,
  genel kullanım ve mali gizliliğin tamamı için kabul DEĞİLDİR.
- **Sabit kurulum paketi: `42d8725b`.** Manifest uygulama dalında `stok-v2/temiz-kurulum/PAKET-MANIFEST-1.744.959.txt` (üretici
  `test/temiz-kurulum/paket-manifest.sh`: commit ağacından, kur.sh'ı kayıtçı psql ile — bağlantısız — çalıştırır; 107 adımın kip / kaynak /
  git blob / UYGULANAN içerik sha256'sı, Edge Function özetleri, istemci). bc4b4b86 → 42d8725b: pakette YALNIZ adım 95 (M10 `service_role`
  revoke); kosu.sh ve a5-geri-al.sh düzenek; src ve Edge Function kaynakları aynı. 42d8725b ağacından yeni yerel kurulum (`tk_pm42`) ile
  koşu tabanı (`tk_son`): işlev parmak izi `7c26f4b1…` ve şema + hak dökümü md5 `2f879129…` BİREBİR; hak envanteri (1311 satır) aynı.
  İstemci HTML sha256 `cfdf48d3…`, iki derlemede aynı.
- **M10 dört iz satırı (hedefli; yalnız siparis-uretim.js, 50/0):** dördü dört ayrı başarılı planlama işlemi (P-1, P-7 bölme, P-11 karışık
  onay — satın alma alt yükü aynı satırda, ur-g) → ayrı islem_no + ayrı istek kimliği; aynı olayın tekrarı DEĞİL. P-2 / P-12 / R-2
  yeniden denemeleri ikinci satır üretmedi, ret dalları 0 satır, plan geri alma tek satır. 948 iz kararıyla uyumlu. Kanıt dökümdür
  (`test/temiz-kurulum/cikti/m10-iz-inceleme.txt`); takımın İ-1 denetimi hâlâ "≥ 1" — takıma tek satır denetimi EKLENMEDİ.
- **Pilot planı:** 248 (dosya / sıra / doğrulama; çalıştırılmadı). Gerçek JWT / PostgREST, işlev hakları, yetkisiz erişim ve Realtime
  pilot kabulünün önkoşulu (248 §3). Yerelde ölçülen engel: Edge Function'ların `service_role` ile okuduğu tablolarda pakette hak yok /
  tablo yok (248 §6 B-1) — karar bekliyor.
- **O-B8:** açık gözlem; yeniden oluşursa fark kanıtı saklanır.
- **Pilot kararı (kullanıcı, 18 Aralık):** Edge Function kurulmaz, `service_role`'e geniş hak verilmez; gün sonu ve site bildirimi kapalı;
  kullanıcılar panel + `stok-v2/pilot/p6-kullanici-ekle.sql` ile açılır. Yerelde işlevler 404 iken su-uctan-uca / 7a-ekran / f8-ekran
  geçti (yalnız otomatik kur çağrısı, sessiz). Gerçek GoTrue girişi ölçülmedi (248 K-1). B4 kimliği depoda yok → doğrulanamadı.
- **HR-1 (18 Aralık):** pilot P-2 `42d8725b` ile adım 75'te durdu — önkoşul parmak izi sıralaması veritabanı harmanlamasına bağlıydı
  (pilot ICU en-US, yerel C). Düzeltme `collate "C"`; yeni sabit paket `276db505` (manifest `PAKET-MANIFEST-1.744.959-hr1.txt`, fark
  yalnız adım 74–80). Yerelde C ve ICU en-US: 107/107, şema aynı, 27 takım rc=0. Ayrıntı 248 §2.3; yarım pilot projesi kararı kullanıcıda.

## 11. Süre tahmini (tek kurulum sınamasından sonra; kesin takvim DEĞİL)

Önceki "2–4 hafta" bu ölçümden önceydi; satış sevki ve fatura eksikleri o zaman net değildi. Şimdiki tahmin, oturum başına bir iş
günü varsayımıyla iş günü cinsindendir. Tahmin seçimdir; ölçüm değildir.

| İş | İş günü (aralık) | En büyük belirsizlik |
|---|---|---|
| A5 satış sevki (ihtiyaç açma, sevk / irsaliye fişi, AYR'den düşme, geri al, ekran, sınama) | 4–6 | Satış kalemi ↔ varyant eşlemesi |
| Dilim 8 alış + satış faturası (A birlikte, D1 / D2 sonradan, MB-8, sunucu fiyatı kaynak kalemden, KDV / kur, cari tek kayıt, ekran, sınama) | 6–10 | KDV / kur ve kısmi fatura kuralları |
| Kalan zorunlu gizlilik (7b-3, 7a, dilim 6, o4 14/1, 7-0b-1 kapanışı) ve 7b-2 düzeltmesinin geçerli kısmı | 5–8 | 7a model 1 teslim ölçümü düştü; kapsam daraldı |
| A-1 temel şema kararı + A-2 208 + zincir üstünde tam regresyon | 2–3 | (a)/(b) çıktısının yeniden kuruluştan farkı |
| Tek uygulama planı + yeni projede kurulum (kullanıcıyla) + kullanıcı / yetki tanımı + doğrulama | 2–3 | Kullanıcının çalıştırma zamanı; Supabase ayarları |
| **Toplam** | **19–30 iş günü (yaklaşık 4–6 hafta)** | |

Bu tahmin şunları içermez: canlıda ortaya çıkacak beklenmeyen fark, portal / vitrin bağlantısı (K-T5, sonraya), kullanıcı kabul
turlarındaki bekleme.
