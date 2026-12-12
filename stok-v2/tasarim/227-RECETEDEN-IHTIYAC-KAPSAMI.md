# 227 — Reçeteden üretim ihtiyacı (A3-R) — PLAN

Durum: **yalnız plan**. Kod yok. Canlı, main ve yayın kapsam dışında. A3-E3'e geçilmedi.
A3 tamamlanmadı; A3-E1/A3-E2 kabul edilmedi (K-A3-4).

Bu plan A3-E2'deki kararımı (reçete yalnız referans, ihtiyaç elle) değiştirir. Kullanıcı kararı:
her üretimde varyant ve miktarı elle girmek hedeflenen akış değil.

## 1. Bugünkü durum (incelenen kod ve den210)

Reçete satırında (`urunler.recete`) **kimlik zaten var**:
- `hammaddeUrunId`
- `renkId` (hammadde rengi), `olcuId` (hammadde ölçüsü)
- `mamulRenkId`, `mamulOlcuId` ("Tüm Bedenler" bir kapsam)
- `kullanilmaz`, ambalaj değişken satırı

**Kimlik eksik** olanlar:
- `proses` yalnız ad. Tanımlar'da proses kimliği var (`uid("proses")`), reçete bunu yazmıyor.
- `birim` yalnız ad. Model 2'de `birim` tablosu kimlikli.
- Eski satırların bir kısmında renk/ölçü/mamul kimliği olmayabilir.

Sunucuda Paket R (R18) şunları yapıyor:
- `rct_recete_koru`: değişen satırların kimliğini denetler.
- `rct_varyant_coz`: reçete satırı + emirden varyantı çözer (ambalaj rengi dahil).
- `rct_teslim_bedeni`, R18 6 hane kuralı.

Diğer mevcut temeller:
- Emirde `ek.renkId` ve `ek.olcuIdleri` sunucu yazımı.
- 174 `pln_recete_onay_damga`: onayda reçete özetini damgalar.

Ölçüm: `227-recete-kimlik-sayim-salt-okur.sql` canlıda yalnız sayı döker (ad seçmez). den210'da denendi
(1 satır: proses ve birim yalnız ad, mamul renk kimliksiz). Çalıştırmak isteğe bağlı; kararı canlı sayılar belirler.

## 2. Hedef akış

1. Reçete **doğrulanır** (bir defalık, eksik bağlar için).
2. Üretime başlatırken sunucu, doğrulanmış reçete × üretim miktarı/beden dağılımı ile **bütün proses ihtiyaçlarını** hesaplar.
3. Ekran yalnız sonucu gösterir; kullanıcı **ayırmayı** girer, varyant ve miktar girmez.
4. Eşleme eksikse başlatma durur. Stok eksikliği ayrı gösterilir ve başlatmayı durdurmaz.
5. Başlatılan üretimde reçete sürümü ve katsayılar donar.

## 3. Adımlar

### R1 — Bir defalık doğrulama (eski bağlar)
- Yeni salt okur görünüm `stk2_recete_dogrulama_v` (ürün × satır). Gösterdikleri:
  - eksik kimlik sınıfı (proses / birim / hammadde renk / ölçü / mamul renk / ölçü / varyant yok);
  - **öneri**: yalnız tek aday varsa ve yalnız öneri olarak.
    - Proses: Tanımlar'da aynı ad.
    - Birim: B-8 `stk2_birim_eslesme_onerisi` mantığı.
    - Renk/ölçü: `rct_mamul_kimligi` ile aynı kural.
- Yeni işlem `stk2_recete_dogrula(p)` `{istek, urun_id, satirlar:[{satir_id, proses_id, birim_id, renk_id?, olcu_id?, mamul_renk_id?, mamul_olcu_id?}]}`.
  - Kullanıcının seçtiği kimliği satıra yazar.
  - Mevcut kimliğin üstüne yazmaz; çakışma varsa ret.
  - Ad yalnız görüntü olarak kalır.
  - İşlem belgesi tutar (kim/ne zaman; ad seçilmez).
- Belirsizlikte (birden çok aday, aday yok) kayıt durur. Otomatik eşleme yok.
- Ekran: "Reçete doğrulama" sekmesi. Liste ürün bazında. Öneri seçili gelmez; kullanıcı onaylar.

### R2 — Yeni reçeteler kimlikle kaydedilir
- 055 reçete editörü:
  - proses seçimi Tanımlar kimliğiyle (`prosesId`);
  - birim seçimi `birim` kimliğiyle (`birimId`);
  - renk/ölçü kimlikleri bugünkü gibi.
- Sunucu koruması: `rct_recete_koru` model-2 açıkken genişler. Yeni/değişen satırda
  - `prosesId` Tanımlar'da var olmalı;
  - `birimId` aktif olmalı ve hammaddenin birim tablosunda (`urun_birim`/ana birim) çevrilebilmeli.
  - Yoksa ret; mesaj ad + kod taşır.
- Değişmeyen eski satırlara dokunulmaz (R1 ile doğrulanır).
- Eski istemci etkisi:
  - Eski istemci `prosesId` yazmaz. Model 2 açık ürünlerde değişen satırı reddedilir.
  - Açılmamış ürünlerde bugünkü davranış sürer. Bu, A3 geçiş planında "reçete düzenleme yeni sürüm gerektirir" maddesi olur.
  - **Karar gerekir.**

### R3 — Sunucu hesabı
Yeni salt okur fonksiyon `stk2_recete_ihtiyac(uretim_id)`. Hem önizleme hem başlatma bunu kullanır.

**Girdi:**
- Doğrulanmış reçete;
- emir `adet` / `beden_miktarlari`;
- `ek.renkId` / `ek.olcuIdleri`;
- ambalaj.

**Satır başına hesap:**
- Mamul kapsamı:
  - mamul renk eşleşmesi kimlikle (`rct_mamul_renk_uygun`);
  - `kullanilmaz` satırlar düşer.
- Beden:
  - "Tüm Bedenler" satırı → toplam adet;
  - beden satırı → yalnız o bedenin adedi (`rct_teslim_bedeni` ile aynı kural).
- Varyant: `rct_varyant_coz` (ambalaj rengi dahil). Çözülemezse eksik eşleme.
- Miktar: R18 kuralı `round(round(katsayı,6) × round(adet,6), 6)`. Sonra `stk2_cevir` ile ana birime.

**Gruplama:**
- `(proses_id, varyant_id)` başına toplanır;
- adım sırası Tanımlar `sira`;
- ara prosesler ve `receteEkProsesler` (hammaddesiz) adım olarak gelir, ihtiyaçsız.

**Çıktı:**
- adımlar, ihtiyaçlar (kaynak satır id'leriyle);
- **eşleme hataları listesi**: satır, sınıf, ad + kod.

Teslim tüketim denetimi (`rct_teslim_fis_denetle`) ile **aynı çekirdek** kullanılmalı. İki ayrı hesap ayrışmasın.

### R4 — Başlatma kapısı
- `stk2_uretim_baslat` yeni biçim `{istek, uretim_id, recete_ozet, ayirma?}`.
  - `adimlar`/`ihtiyaclar` istemciden **alınmaz**; R3'ten üretilir.
  - `recete_ozet` istemcinin gördüğü özettir. Değiştiyse ret ("reçete değişti, yeniden bakın").
- Eşleme hatası ≥ 1 → **M2275** ret, satırlar listelenir. Kısmi başlatma yok.
- Reçete onaylı değilse (`receteOnay` imzası güncel değil) → **M2276** ret. **Karar gerekir:** onay zorunlu mu?
- Stok eksikliği ret değildir. Ayırma kadar ayrılır; kalan eksik ve ihtiyaç listesinde görünür (bugünkü K-A3 davranışı).
- Eski elle girişli biçim kaldırılır. Geçişte yalnız sunucu hesabı kalır.

### R5 — Sabitleme
- Yeni tablo `stk2_uretim_recete`. Başlatılan üretim başına
  - reçete özeti/imzası, onay damgası (174), `rct_surum`;
  - satır başına kaynak satır id, proses_id, varyant_id, birim_id, katsayı, kapsam (Tüm/beden), hesaplanan ana miktar.
- Koruma: değiştirilemez (A3 fiş koruması gibi tetik). Yalnız `stk2_uretim_geri_al` ile birlikte silinir.
- Sonraki reçete değişikliği başlamış üretimi etkilemez. İhtiyaç, teslim ve tüketim bu kayıttan okunur.
- Açık konu: teslim denetimi (R18) başlamış üretimde canlı reçete yerine bu kaydı mı okumalı?
  - Önerim evet.
  - Model 1 teslim yolunu değiştirdiği için **ayrı onay** gerekir.

### R6 — A3-E2 ekran değişikliği
- Elle adım/varyant/miktar girişi kaldırılır.
- Ekran gösterir:
  - sunucu önizlemesi (adımlar, ihtiyaçlar, kaynak reçete satırı);
  - eşleme hataları: başlat düğmesi kapalı, "Reçete doğrulama"ya bağlantı;
  - stok durumu: ayrılacak / yolda / **eksik** ayrı sütun.
- Kullanıcı yalnız depo bazlı ayırmayı girer. Onay özeti ve tek `gonder` bugünkü gibi.

## 4. Testler (yerel)
- Sunucu sınaması `recete-ihtiyac-sinama.js`:
  - Tüm Bedenler / beden satırı;
  - kullanilmaz, mamul renk kapsamı, ambalaj rengi;
  - birim çevirme, R18 yuvarlama;
  - M2275/M2276, özet değişti reddi;
  - sabitleme koruması, geri alma;
  - teslim çekirdeğiyle aynı sonuç (karşılaştırma).
- Doğrulama sınaması: tek aday öneri, çok aday dur, mevcut kimliği ezme reddi.
- Ekran `a3e2-ekran.js` yeniden yazılır (elle giriş yok).
- Tam regresyon yalnız son akış kabulünde.

## 5. Kullanıcı kararı gereken noktalar
1. Reçete onayı (`receteOnay`) başlatmada zorunlu mu (M2276)?
2. Eski istemcinin model-2 ürünlerde reçete düzenlemesi: ret mi, salt okunur mu?
3. Teslim tüketim denetimi başlamış üretimde sabit kaydı mı okusun (model 1 yoluna dokunur)?
4. Canlı sayım SQL'i çalıştırılacak mı (salt okur, yalnız sayı)?

## 6. Öneri (uygulanmayacak) — bayat kısmen kabul edilmiş alış kaleminin kalanını taşıma

Sorun: ilk kesin kabulden sonra `stk2_kalem_esle` M2113 verir. Kimliksiz/yanlış kimlikli kalemin kalanı doğru varyanta bağlanamaz.
Kabul geçmişi değişmemeli.

**Önerilen işlem `stk2_kalem_kalan_devri`** (yeni fiş türü, belge tablosu):
- Ön koşul: kalemin yolda bağları YCZ ile çözülmüş ya da hiç yok.
- Kabul satırlarına, eşlemeye, `karsilanan`a dokunmaz.
- Kalan = miktar − karşılanan. Bu kalan için doğru kimlikli **yeni kalem** açılır (`ek.stk2` varyant).
- Seçenek A:
  - Eski kalemin `miktar`ı kabul edilen kadara iner; tek işlemde yeni kalem eklenir, iz yeniden damgalanır.
  - Eski istemcide çift açık görünmez.
  - Ama `miktar` değişir; fiyat/KDV/sipariş toplamı ve cari etkisi bölünmeli.
- Seçenek B:
  - Eski kalem aynen kalır; yalnız model 2'de "kalan devredildi" işareti ile kapalı sayılır.
  - Mali kayıt değişmez.
  - Ama eski istemci kalanı hâlâ açık görür (çift açık riski).
- Önerim: **B + eski istemcide salt okunur uyarı**.
  - Mali kayıtlar korunur; kural "mali kayıtları koru" ile uyumlu.
  - A ancak tutar bölme kuralı kullanıcıca belirlenirse.
- Açık sorular:
  - yeni kalemin fiyatı (eski birim fiyat mı);
  - siparişe bağ;
  - cari bakiyeye etkisi (B'de yok);
  - geri alma.
- Bu bölüm yalnız öneridir; onay olmadan kod yazılmaz.
