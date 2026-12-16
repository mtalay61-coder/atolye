# 242 — A5 satış sevki: kararların uygulamaya bağlanması (1. sürüm, 17 Aralık 2026)

Bu belge yeni karar ÖNERMEZ. Var olan kararları A5 kodunun kurallarına bağlar. Kararı olmayan iki konu var; onlar **seçim** diye
işaretli (§4) ve kullanıcı değiştirebilir.

Kullanıcı (17 Aralık): "Satış kalemine ayırma, kısmi sevk, şube teslimi ve irsaliye satır bağı birlikte çalışsın. Faturasız sevk
yapılabilsin; fiyat görme izni fiziksel sevki engellemesin. Faturalanabilir miktar yeni modelin kayıtlarından hesaplansın, eski
'karşılanan' sütununa dayanmasın."

## 1. Kararlar → kurallar

| Karar (kaynak) | A5'teki kural |
|---|---|
| K-T1, K-T3 (241) | Yalnız D1. Eski teslim yolu (081) geliştirilmez; o yol D1'de zaten M2003 ile kapalı. |
| S-A2-2 (223) | Satış kalemine ayırma, A2'nin genel altyapısıyla yapılır. İhtiyaç `stk2_ihtiyac` (`sahip_tur = satis_kalem`), ayırma / çözme / devir / ayrılmış transfer mevcut `stk2_tahsis_yaz` / `stk2_tahsis_transfer`. A5'in eklediği kullanıcı işlevi yalnız ihtiyacı açar (`stk2_satis_ihtiyac_ac`). |
| S-A2-1 (223), genişletme | Satış kalemi de varyant + birim KİMLİĞİYLE eşlenir. Adla eşleme yok. Kimliksiz kalem kullanıcı doğrulamasıyla eşlenir (`stk2_satis_kalem_esle`). Birim, ürünün `satis` kullanımlı birimi ya da ana birim. |
| S2, 3.7 (220) | Sevk (irsaliye) mali fiş olmadan kesinleşir: stok hemen düşer, satır "faturalanmayı bekliyor" görünür. Sevk cari yazmaz, tutar taşımaz. Birden çok irsaliye satırı ileride tek faturaya bağlanabilir (dilim 8). |
| 3.7 (220) "irsaliye" | İrsaliye bilgisi (teslim yeri, adres, plaka, şoför, koli sayısı) sevk fişinin başlığındadır. Satırlar sonradan değişmez. Bilgi alanları sonradan düzeltilebilir (bugünkü `fis_bilgi` kuralı). |
| 3.7 bağ kuralı + MB-8 (220, 237) | Her irsaliye satırı kimlikli bir kayıttır (`stk2_sevk_satir`). Fatura satırı ileride bu kimliğe bağlanır. Σ faturalanan ≤ satır miktarı (dilim 8). |
| Kullanıcı (17 Aralık) — faturalanabilir | Faturalanabilir = irsaliye satırı miktarı − o satıra bağlı fatura miktarı. Kaynak yalnız yeni model kayıtlarıdır (`stk2_sevk_satir` + geçerli SEV hareketi). `siparis_kalemleri.karsilanan` OKUNMAZ, YAZILMAZ. Dilim 8 öncesinde faturalanan 0'dır. |
| Kullanıcı (7b-2 düzeltmesi) — fiyat izni | Sevk yükünde fiyat YOK. Sunucu fiyat okumaz, yanıtta fiyat yok. Gereken izin yalnız `stok.sevk`. Fiyat görme izni sevki ne engeller ne gerektirir. |
| K-1 (220) eksi stok | Sevk seçilen depodan yapılır. Depoda yetmezse ret (M2060 / M2502). Başka depodan düşülmez, kırpılmaz. |
| Ayırma kuralı 2 (223) | Sevk önce bu kalemin o depodaki ayrılmış miktarından düşer; kalanı depodaki serbestten. Başka işe ayrılmış mal sevk edilemez. |
| Kural 7 (220 §4, A3 genişlemesi) | Satış ihtiyacında karşılanan = ayrılan + sevk edilen (geçerli). Bu toplam ihtiyacı (kalem miktarını) aşamaz. |
| Kısmi teslim (220 §3.10 kalıbı) | Her sevk ayrı irsaliyedir. Kalem kalan = kalem ana miktarı − Σ geçerli sevk. Kalan bitene kadar yeni sevk açılabilir. |
| Geri alma (220 §5, A1/A2) | Sevk olağan `stk2_geri_al` ile geri alınır (`stok.silme` + `stok.sevk`). Stok ve ayırma eski hâline döner. Faturaya bağlı satırı olan sevk geri alınamaz (kural dilim 8'de bağla birlikte gelir). |
| K-T4 (241) | Yetki adları açık: `stok.sevk` (sevk + irsaliye bilgisi), `stok.ayirma` (ihtiyaç açma + ayırma), `stok.silme` (geri al). |

## 2. Veri

- `stk2_fis.tur` + **SEV** (satış sevki; kullanıcıya belge adı "irsaliye"). Numara sunucudan.
- `stk2_sevk` (başlık, fiş başına 1):
  - sipariş, cari (siparişten; istemci göndermez);
  - teslim şubesi kimliği + o anki adı / adresi (kopya; şube kaydı sonradan değişse de irsaliye değişmez);
  - plaka, şoför, koli sayısı, açıklama.
- `stk2_sevk_satir`: fiş + satır no, satış kalemi, sipariş, varyant, ürün, depo, girilen miktar + birim + katsayı, ana miktar,
  ayrılmış kısımdan düşen miktar, fiziksel hareket kimliği.
- Görünümler (fiyat alanı yok):
  - `stk2_satis_kalem_v`: kalem başına sipariş, ana, ayrılan, sevk edilen, kalan, faturalanan, faturalanabilir, eşleme durumu;
  - `stk2_sevk_v`: irsaliye başlığı;
  - `stk2_sevk_satir_v`: satır, faturalanan, faturalanabilir.
- `stk2_ihtiyac_v.eksik` ve `stk2_a3_ih_toplam`, satış ihtiyacında sevk edilen miktarı da sayar.

## 3. İşlevler

| İşlev | Yetki | Yaptığı |
|---|---|---|
| `stk2_satis_kalem_esle(p)` | stok.sevk ya da stok.ayirma | Satış kalemini varyant + birime eşler (kimlikli kalem kendiliğinden). Kalem değişmişse (bayat) yeniden eşler; açık ihtiyacın miktarı yeni ana miktara çekilir. Yeni miktar ayrılan + sevk edilenden azsa ret. |
| `stk2_satis_ihtiyac_ac(p)` | stok.ayirma | Kalemin açık ihtiyacını verir; yoksa açar. Miktar = eşlemenin ana miktarı. Kalem başına tek açık ihtiyaç. |
| `stk2_sevk_yaz(p)` | stok.sevk | Siparişin bir ya da çok kalemi, kalem başına depo, kısmi miktar, teslim şubesi ve irsaliye bilgisi. Tek işlem: SEV fişi + tahsis düşümü + fiziksel çıkış + irsaliye satırları. |
| `stk2_sevk_bilgi(p)` | stok.sevk | İrsaliye bilgi alanlarını düzeltir. Satırlara, depoya, miktara, siparişe, şubeye dokunmaz. |
| `stk2_geri_al` (mevcut) | stok.silme + stok.sevk | SEV'i geri alır. |

Koruma tetikleyicileri:
- Sevki ya da ayrılmış miktarı olan satış kalemi silinemez; ürünü değiştirilemez.
- Sevk edilen + ayrılan miktarın altına inen kalem miktarı, yeniden eşlemede reddedilir.
- `stk2_sevk` / `stk2_sevk_satir` tablolarına yalnız işlevler yazar.

## 4. Seçimler (kararı yok; kullanıcı değiştirebilir)

1. **Şube teslimi:** "şube" depoda ve belgelerde tanımlı değil. Yorum: malın, müşterinin tanımlı bir şubesine (teslim yerine)
   gönderilmesi. Cari ve ileride fatura müşteride kalır. Şubeler cari kartında tanımlanır (`cariler.ek.subeler`:
   `[{id, ad, adres}]`). Sevkte şube seçmek isteğe bağlıdır; seçilirse sunucu şubenin o müşteriye ait olduğunu denetler.
   Seçilmezse irsaliye adresi elle ya da cari adresinden gelir.
2. **Fazla sevk reddedilir:** kalem kalanı aşılamaz. Eski modelde "fazla gönderim" vardı; yeni modelde kararı yok. Fazlası için
   kalem miktarı artırılır.

## 5. Kapsam dışı (A5'in geri kalanı; 241 Z-7)

- Satış birimi / koli dağılımı.
- Çeki listesi, ambalaj tüketimi (AMB).
- Sevk tartımı, müşteri iadesi.
- Sipariş iptalinde ayırmanın kendiliğinden çözülmesi (kullanıcı ÇÖZ ile çözer).
- Eski sipariş listesinin "karşılanan" göstergesi. D1'de eski sütun güncellenmez; yeni durum sipariş detayındaki sevk panelinden
  okunur. Liste göstergesi ölçülüp ayrıca ele alınır.

## 6. Sınama ölçütleri (yerel)

| No | Ölçüt |
|---|---|
| S5-1 | Kimlikli satış kalemi kendiliğinden eşlenir. Kimliksiz kalem doğrulama ister. Alış kalemi bu yoldan reddedilir. |
| S5-2 | İhtiyaç açma tekildir (ikinci çağrı aynı kimlik). AYR, ÇÖZ, ayrılmış transfer satış ihtiyacında çalışır. |
| S5-3 | Kısmi sevk: önce kalemin o depodaki ayrılmışından, sonra serbestten düşer. Bir siparişin birden çok kalemi tek irsaliye. Kalan doğru. Fazla sevk reddedilir. |
| S5-4 | Başka işe ayrılmış mal sevk edilemez. Depoda yetmeyen miktar reddedilir (kırpma yok). Başka depodan düşülmez. |
| S5-5 | Şube: müşterinin şubesi kabul, başka carinin şubesi reddedilir. Şube adı / adresi irsaliyeye kopyalanır. Bilgi düzeltme satırı değiştirmez. |
| S5-6 | İrsaliye satırı kimlikli. Faturalanabilir = sevk edilen. `karsilanan` sütunu değişmez. |
| S5-7 | Fiyat görme izni olmayan kullanıcı sevk eder. Yükte fiyat alanı reddedilir. Yanıtta ve görünümlerde fiyat yok. |
| S5-8 | Geri al: stok ve ayırma eski hâline döner, kalem kalanı geri açılır. İzinsiz geri alma reddedilir. |
| S5-9 | Kalem koruması: sevkli kalem silinemez. Miktarı sevk edilenin altına inmiş kalem yeniden eşlenemez. |
| S5-10 | Yarışma: aynı kaleme iki eşzamanlı sevk kalanı aşmaz. Aynı istek kimliği tekrarında tek kayıt. |
| S5-11 | Yetki: `stok.sevk` olmayan reddedilir. D0'da ret. |
| S5-12 | Denetim görünümleri temiz (`stk2_denetim_v`, `stk2_a2_denetim_v`). |

## 7. Uygulama sonucu (17 Aralık; YALNIZ YEREL — app dalı `claude/model2-yerel`)

- Paket: `stok-v2/model2/M5-satis-sevki.sql` (geri alma `M5-satis-sevki-geri-al.sql`; A5 kaydı varsa geri alma HİÇBİR ŞEY yapmadan durur — veri silinmez).
  Zincire `kur.sh` §4b olarak, gizlilik paketlerinden sonra girdi.
- Kullanıcı işlevleri: `stk2_satis_kalem_esle` (sevk ya da ayirma), `stk2_satis_ihtiyac_ac` (ayirma), `stk2_sevk_yaz` (sevk),
  `stk2_sevk_bilgi` (sevk). Geri alma olağan `stk2_geri_al` (silme + sevk). Görünümler: `stk2_satis_kalem_v`, `stk2_sevk_v`,
  `stk2_sevk_satir_v`, `stk2_a5_denetim_v`; hiçbirinde fiyat / tutar sütunu yok.
- Değiştirilen önceki nesneler (fark ölçüldü, yalnız amaçlanan satırlar): `stk2_a3_ih_toplam` (+ geçerli sevk), `stk2_ihtiyac_v`
  (eksik − sevk, sona `sevk_edilen`), `stk2_s3_bagla` (satış faturası CIK ya da SEV), `stk2_ihtiyac` defter koruması (miktar yalnız satış
  kaleminin yeniden eşlenmesinde, işlem içi işaretle).
- Sınama `test/temiz-kurulum/a5.js` (taze zincir üstünde, oturumlu): **60 geçti / 0 kaldı** — S5-1…S5-12'nin hepsi. Geri alma
  `a5-geri-al.sh`: **3 / 0** (kayıt varken durur; kayıtsız tabanda şema M5'siz zincirle birebir; yeniden kurulum ilk kurulumla birebir).
- Seçimler (kod içinde de yazılı): (1) eşleme izni "sevk ya da ayırma"; (2) şubesiz sevkte teslim adresi carinin adresi; (3) sevk önce
  kalemin O DEPODAKİ ayrılmışını tüketir; başka depoda kalan ayırma + sevk kalemi aşarsa ret (M2526, "önce çözün"); (4) sevk görünümleri
  A2 kalıbıyla bütün oturumlu kullanıcılara okunur (müşteri adı ve miktar; fiyat yok).
- Açık / ölçülmedi: D1'de sipariş İPTALİ kullanıcı yolu (KR006: iptal eski `fis_iptal_toplu` işleminden geçer; D1'de çalışıp çalışmadığı
  ölçülmedi; sınama iptali sunucu rolüyle yazdı). Pasif varyantla sevk 59-v korumasıyla reddedilir (ileti fiş türünü "SEV" diye yazar;
  ayrıca sınanmadı). İstemci ekranı (görev 18) henüz yok.
