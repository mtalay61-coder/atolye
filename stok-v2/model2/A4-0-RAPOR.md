# A4 dilim 0 — ölçüm raporu (ücret kaynağı, kimlik eşleme adayları, eski yolun işçilik yazması)

13 Aralık 2026. Kapsam belgesi: `stok-v2/tasarim/229-A4-MALI-AYRIM-KAPSAMI.md` (3. sürüm) §8, dilim 0.

**Sınırlar.**
- Ölçüm yalnız yerelde yapıldı:
  - yayındaki istemcinin kaynağı (1.744.485, `origin/main` 0d299f0, `src/`);
  - yerel PostgreSQL kopyaları. a3-sinama'nın `A3_TUT=1` ile tutulan `a3s708_e` tabanında model 2 kurulu ve D1 açık; `ur-1` sürüm 2 üretim, iş verilmiş; `ur-eski` sürüm 1.
- **Canlıya bağlanılmadı.** Canlı SQL çalıştırılmadı.
- **1. dilimin koduna başlanmadı.** `src/` ve model 2 SQL dosyaları değişmedi.
- main, `surum.json` ve yayın kapsam dışında.
- Yerel tabanlarda ücret verisi yok: hiçbir üründe proses ücreti, ara proses tanımı ya da işçilik satırı bulunmuyor. Bu yüzden:
  - kişiye ve fasoncuya göre ücret farkı **canlı veride ölçülmedi**;
  - bunun için salt okur sorgu hazırlandı (§3). Sorguyu kullanıcı çalıştırır.

## 1. Fason / işçilik ücretinin kaynağı (485 kaynak kodu)

| İş | Ücretin geldiği yer | Kişi / fasoncu ücreti değiştiriyor mu | Yazıldığı yer |
|---|---|---|---|
| Ana proses teslimi | `urun.prosesUcretleri[prosesAdi]`. Anahtar ürün + proses **adı** (079:906-908, 280:64, 310:1357) | **Hayır.** Tutar kişiden bağımsız. Kişi yalnız yazılacak yeri belirler (aşağıdaki satır). | Cari İşçilik alacağı. Ya da atölye içi bölüm tahakkuku. |
| Yazılacak yer (`iscilikBolumu`, 015:2218-2229) | — | Kişiye göre: | |
| | | – Fasoncu (`altTip`) → her zaman cari; | |
| | | – bir bölümün personel listesindeki kişi → o bölümün tahakkuku, cari yazılmaz; | |
| | | – ikisi de değilse prosesin bölümü (prosesin bölümü yoksa cari). | |
| | | Tutar aynı kalır. | |
| Ara proses tamamlanması (İşi Ver içinde, 080:435-444) | Önce `urun.ek.araProsesUcretleri[araProsesId]` (ürüne özel). Yoksa `tanimlar.araProsesler[].ucret`. | **Yapısal olarak evet.** Ara proses tanım kaydı `cariId` taşır (080:84, 309). Aynı ara proses adı farklı cari ile ayrı tanım kaydı olabilir; her kaydın kendi ücreti var. | Cari İşçilik (cari = `urun.ek.araProsesCariOverride[araProsesId]` ya da tanımın carisi), ya da bölüm tahakkuku. |
| | | Ürüne özel **cari** değişikliği ücreti değiştirmez. Ücret tanım kimliğine bağlı kalır. | Tutar = toplam adet × ücret (080:444). Hurda burada düşülmez; ana proseste düşülür (079:919). Bu bir gözlemdir, karar değildir. |
| Tamir | `atama.tamirUcret`, atama başına elle girilir (079:903-907) | Atamaya özel | Cari İşçilik. **0 = bedelsiz.** Bugün "ücretsiz" ile "tanımsız" ayrılmıyor. |
| Numune | Üretim kaydının kendi `prosesUcretleri` kopyası (015:2141) | — | Ana prosesle aynı |

**Ücret tanımsızken bugün ne oluyor (K-A4-4 tabanı):**
- `urun.prosesUcretleri[prosesAdi] || 0` → ücret 0 olur.
- 079:918 `else if (atama.personelId && ucret > 0)` → işçilik satırı **hiç yazılmaz**.
- Bu sırada uyarı ya da iz bırakılmaz.
- Personel seçilmemiş teslimde de işçilik yazılmaz.

**Sonuç (K-A4-9):**
- Mevcut işleyişte **ana proses** ücreti kişiye ya da fasoncuya göre değişmiyor.
- **Ara proses** ücreti ise tanım kaydına bağlı. Tanım kaydı da cariye bağlı. Bu yüzden bugün fasoncuya göre farklı ücret yapısal olarak mümkün: her biri ayrı tanım kaydıdır.
- Bunun canlıda kullanılıp kullanılmadığı ölçülmedi. Sorgu bölümleri:
  - S4b: aynı ara proses adında kaç tanım, kaç cari, kaç ücret;
  - S5: aynı ürün + proses için yazılmış işçilik satırlarında birim ücret cariye göre ayrışmış mı.
- Bu rapor yeni bir varsayım koymuyor.

## 2. Eski istemcinin model 2 üretime işçilik yazma yolu

Betik: `test/model2/a4d0-olcum.js`.
- Her durum `a3s708_e`'nin ayrı kopyasında çalışır; kopyalar sonda silinir.
- Yükleri istemcinin kendi işlevleri üretir (`test/erp.cjs`: `uretimTeslimSunucuYuku`, `paraFisiYuku`).
- Çıktısı aşağıdaki tablodur (13 Aralık koşusu).

| # | Kim | Ne | Sonuç | Yazılan |
|---|---|---|---|---|
| Y1 | Yönetici | Gerçek 485 teslim yükü (İşçilik carisi, `urunAd` dolu) + eski atama satırı, `ur-1` | RET **M2080** | 0 |
| Y2 | Yönetici | Aynı yük, atama satırı yok, `ur-1` | RET **M2080** | 0 |
| Y2u | Üretim kullanıcısı | Y2 | RET 42501 (cari yazma yetkisi yok) | 0 |
| Y2b | Yönetici | **Elle kurulmuş** ürünsüz ÜRT yükü (`urunAd`/miktar boş), `ur-1` | **KABUL** | 1 `car_hareket` (`uretim_id = ur-1`) + 1 `stk_fis` |
| Y2bu | Üretim kullanıcısı | Y2b | RET 42501 | 0 |
| Y3 | Yönetici | Elle İşçilik para fişi (İŞ), `uretimId = ur-1`, tutar istemciden (60) | **KABUL** | 1 `car_hareket` (`uretim_id = ur-1`) + 1 `stk_fis` |
| Y3u | Üretim kullanıcısı | Y3 | RET 42501 | 0 |
| Y4 | Yönetici | Gerçek 485 teslim yükü, **sürüm 1** üretim (`ur-eski`), denetim satırı | RET **M2080** | 0 |
| Y4b | Yönetici | Ürünsüz elle yük, sürüm 1 üretim | KABUL | 1 `car_hareket` |
| Y6 | Yönetici | Bölüm tahakkuku: `uretim.ek.bolumTahakkuklari`'na tutarlı kayıt, `ur-1` | **KABUL** | `ur-1` satırında tahakkuk |
| Y6u | Üretim kullanıcısı | Y6 | **KABUL** | `ur-1` satırında tahakkuk |
| Y5 | Uygulama rolü | `car_hareket`'e doğrudan ekleme | RET 42501 | 0 |
| Y5s | Sahip bağlantısı | Aynı ekleme | RET KR009 ("yalnız fiş kesilerek") | 0 |

**Okuma.**

1. **Arayüz yolu kapalı.**
   - Sürüm 2 üretimin eski atama satırı yok: `uretim_atamalari` 0 satır, atama `stk2_atama`'da. Eski ekranda teslim edilecek iş görünmüyor.
   - Eski İşi Ver M2201 ile duruyor (A3-E10). Ara proses tamamlanması yalnız İşi Ver içinde, o da kapalı.
   - Eski istemci gerçek teslim yükünü gönderse bile D1'de **M2080** ile duruyor (Y1, Y2). Teslim yükündeki İşçilik satırı `urun_ad` taşıyor (079:947, 080:515); S-3 kuralı bu satırı "mal taşıyan cari satırı" sayıyor.
2. **M2080 bu yükü durduruyor, ama bu bilinçli bir A4 kuralı değil.**
   - S-3'ün yan etkisi. Sürüm 1 üretimi de durduruyor (Y4).
   - Yerelde D1 açıkken **sürüm 1 üretimlerin işçilikli teslimi de reddediliyor.**
   - A3 REZ SINIR yalnız D0'da ölçülmüştü (226 #9: "D1 ölçülmedi"). Bu, D1'de ilk ölçüm.
   - Bu bir geçiş önkoşulu bulgusudur: eski üretimler D1'de teslim edilemez. Düzeltme önerilmedi; karar A4 / geçiş kapsamında kullanıcıda.
3. **Elle kurulmuş istekle model 2 üretime işçilik carisi yazılabiliyor.** Bu açık.
   - Ürünsüz ÜRT yükü (Y2b) ve İŞ para fişi (Y3) `uretim_id`'si sürüm 2 üretim olan İşçilik satırını yazdı.
   - Tutar istemcinin gönderdiği değer. Sunucu ücreti hesaplamıyor, doğrulamıyor.
   - 485 arayüzünde elle fişe üretim bağı koyan bir yer bulunmadı: istemcide cari satırına `uretimId` yalnız 079/080 teslim yazıcıları koyuyor. Yani yol elle kurulmuş istek.
   - Yetki sınırı: cari yazma yetkisi olan kullanıcı. Sunucu iletisine göre cari, fişler, muhasebe, sipariş, üretim, stok ya da tanımlar modülünden birinde kaydetme yetkisi yetiyor. Yerel üretim kullanıcısı bu yetkiyi taşımıyor (Y2u, Y3u 42501).
   - 229 A4-1a'daki öneri bunu doğruluyor: herkese açık `fis_kes`'te sürüm 2 üretime bağlı İşçilik reddi, sunucunun kurduğu cari yükü, istemci tutarına güvenilmemesi. Kesin bağlantı 3. dilimde sınanacak.
4. **Bölüm tahakkuku fiş dışında, üretim satırına yazılıyor.**
   - Bu, işçilik tutarı taşıyan ikinci bir yol (Y6, Y6u).
   - 485'te tahakkuk `uretim.ek.bolumTahakkuklari` içinde. Tutar, adet, ücret burada; cari yok, fiş yok.
   - Üretim ana satırı güncellemesiyle gidiyor (079:1106, `teslimAnaSatiriniUygula`).
   - Model 2 üretimde bu alanı yerelde **cari yetkisi olmayan üretim kullanıcısı da** yazabildi. M2201 yalnız malzeme ve atama alanlarını koruyor.
   - Sonuç: hem bütünlük açığı (model 2 üretime eski yoldan tahakkuk) hem gizlilik kopyası (tutar üretim satırında, üretimi okuyan herkes görür).
   - 229 A4-8 ve A4-S3a listesine eklenmeli. Bu turda kod yok.
5. **Doğrudan tablo yazımı kapalı:** uygulama rolü 42501, sahip bağlantısı KR009.

### 2a. Fiş yazıcılarının canlı eşitliği (md5)

Sorgunun S7 bölümü `md5(pg_get_functiondef(...))` verir. Yerel değerler:

| İşlev | `den_canli485` (canlıya hizalı taban) | `a3s708_e` (model 2 kurulu) |
|---|---|---|
| `fis_kes(jsonb)` | 724c535c… | 724c535c… (aynı) |
| `fis_tek_kes(jsonb,jsonb,jsonb,jsonb,text,text)` | a8c26de6… | a8c26de6… (aynı) |
| `fis_iptal(jsonb)` | 27ec239d… | 27ec239d… (aynı) |
| `fis_kes_rez(jsonb)` | 79a3eafe… | **0368d46f…** (model 2 kurulumu değiştiriyor) |

- Canlı değerleri kullanıcı S7'den okuyunca karşılaştırılır.
- Eşit çıkarsa A4-1a'nın dayandığı gövde canlıyla aynıdır.
- Farklı çıkarsa iki ihtimal var: gövde farklı, ya da yalnız biçim farkı var. `pg_get_functiondef` metni sürüme ve ayara göre değişebilir. Bu durumda gövde ayrıca okunur.
- Bu turda **canlı eşitliği ölçülmedi.**

## 3. Kimlik eşleme adayları

**Neden.**
- 485 ana proses ücretini proses **adıyla** tutuyor.
- Model 2 adımı proses **kimliğiyle** çalışıyor: `stk2` adımında `proses_id` = Tanımlar `prosesler[].id` (M3-uretim.sql:153-160).
- Ara proses ücretleri zaten **kimlikle** tutuluyor: `urun.ek.araProsesUcretleri[araProsesId]`.

**Sınıflar (K-A4-3).**

| Sınıf | Ne demek |
|---|---|
| tek aday tam | Ad, tek bir proses kaydına birebir eşit |
| tek aday biçim | Yalnız boşluk / harf büyüklüğü farkı. Yalnız öneridir, kullanıcı doğrular. |
| belirsiz | Aynı adda iki proses kaydı; ya da proses + ara proses aynı ad; ya da yalnız ara proses adı |
| adaysız | Kaydı yok (silinmiş ya da yeniden adlandırılmış) |

Değer sınıfı ayrıca sayılır: pozitif, sıfır, negatif, sayı değil.

**Sorgu.** `stok-v2/model2/A4-0-salt-okur.sql`.
- Tek SELECT, hiçbir şey yazmaz. Salt okur işlem içinde de hatasız koştu.
- Kişi, cari ya da kullanıcı adı seçmez. Tutar listelemez, yalnız sınıf ve sayı verir.
- Bölümler: S0 özet, S1 sınıf sayımı, S2 eşleşmeyen satırlar, S3 aynı adlı kayıtlar, S4a–c ara proses, S5 mevcut ücret işleyişi, S6 kopyalar.

**Yerel sınama.**
- `a3s708_e` kopyasına elle sahte veri kondu:
  - 7 anahtar (her sınıftan);
  - 4 ara proses tanımı. "Yıkama" adında iki tanım iki farklı cari ve iki ücretle; birinin carisi silinmiş;
  - ürüne özel ara proses ücreti ve cari değişikliği; birinde yetim anahtar;
  - 7 işçilik satırı (biri tamir).
- Beklenen sayılar birebir çıktı:

| Bölüm | Beklenen = çıkan |
|---|---|
| S1 | tek aday tam 1, tek aday biçim 1, belirsiz 2 ("Ortak" iki kayıt; "Sınama dikim" proses + ara proses), adaysız 3 (biri negatif, biri metin) |
| S4b | "Yıkama" 2 tanım, 2 cari, 2 ücret |
| S4c | ücret anahtarlarından 1 yetim |
| S5 | 6 satır (tamir dışarıda), 2 ürün + proses grubu. Cariye göre ayrışan 1 ("Sınama kesim": cari A hep 15, cari B 18). "Sınama dikim" ayrışan sayılmadı: bir cari kendi içinde 10 → 12 değişti, yani tarihçe. |

- Sahte veri yalnız silinen kopyadaydı.
- `den_canli485` ve `a3s708_e` gerçek yerel tabanlarında sorgu hatasız. Sonuç: ücret anahtarı 0.

**Canlı.**
- Sorguyu kullanıcı istediği zaman SQL Editor'de çalıştırır.
- S2 satırları dilim 1'deki "kullanıcı doğrular" listesinin ham girdisidir. Eşleme sorgu ile yapılmaz.

## 4. Ücret / tutar / fiyat kopyaları (A4-8 ve 7c envanteri)

Kaynak kod ve yerel şemadan çıkarıldı. Canlıda kaç kayıt olduğunu S6 sayar.

| Yer | İçerik | Kaynak |
|---|---|---|
| `urunler.proses_ucretleri` | Ana proses ücreti (ad anahtarlı) | 035:102 |
| `urunler.ek.araProsesUcretleri` / `araProsesCariOverride` | Ürüne özel ara proses ücreti / carisi | 080:439-442 |
| `urunler.alis_fiyati`, `satis_fiyati`, `fiyat_kurallari`, `kdv_orani` | Alış / satış fiyatı (7c) | 035 |
| `tanimlar.veri.araProsesler[].ucret` (+ `cariId`) | Genel ara proses ücreti | 080:440 |
| `tanimlar.veri.receteSablonlari[].iscilik` | Şablona kopyalanmış proses ve ara proses ücretleri | 055:801-807, 160:2984, 100:1690 |
| `tanimlar.veri.bolumler[].personel[].maas` | Bölüm personeli maaşı | 015:2172 |
| `tanimlar.veri.fiyatGruplari` | Fiyat grupları (7c) | 089:246 |
| `uretim.ek.prosesUcretleri` | Numune üretiminin ücret kopyası | 015:2141 |
| `uretim.ek.bolumTahakkuklari` | Teslim / ara proses tahakkuku (adet, ücret, tutar) | 079:913-917, 080:487 |
| `uretim_atamalari.tamir_ucret` | Tamir ücreti | 035:297 |
| `siparis_kalemleri.fiyat` | Sipariş fiyatı (7c) | şema |
| `teklifler.veri` | Teklif fiyatları (7c). Tek parça liste; içerik yapısı bu turda incelenmedi. | 015:339, 045:78 |
| `faturalar.veri` | Fatura tutarları. İçerik bu turda incelenmedi. | 045:78 |
| `car_hareket.tutar` + `ek.birimFiyat` / `miktar` | İşçilik ve diğer mali satırlar | 035:175-190 |
| `car_hareket.aciklama` | **Metin içinde tutar:** "N adet × U ₺" (079 işçilik açıklaması). Sütun gizlense de metinden okunur. | 079 |
| `car_hareket.fis_no` | `<sipariş>-<proses>-İşçilik` (tutar yok, proses adı var) | 079, 246:12-28 |
| `stk_fis.tutar` / `kdv` / `kur` | Fiş başlığı tutarı | şema |
| `cariler.fiyat_grubu`, `cariler.ek` (maaş alanı varsa) | Cari fiyat grubu / maaş | şema, 015:2236 |
| `cop`, `silinen_arsiv`, `lst_kayit` (`veri` jsonb) | Silinen ya da arşivlenen kayıtların tam kopyası; ücret ve fiyat alanları dahil olabilir. **Ölçülmedi.** | şema |
| Gün sonu raporu (`supabase-gun-sonu-fonksiyonu.ts`) | Tutar okuyan sunucu fonksiyonu. **Bu turda incelenmedi.** | CLAUDE.md |
| İstemci yerel deposu (IndexedDB) | Okunan her şeyin yedek kopyası. Sunucu gizliliği okunmayanı korur, okunmuşu silmez. | CLAUDE.md |

Gizlilik koşulunun (A4-8, kapı U) kapsamı bu tablodan **dardır.** Dilim 7a–7c'de her satır "gizlenir / görme yetkisine bağlanır / tutar taşımaz" diye kapatılmalı. Açıklama metnindeki tutar ve arşiv tablolarının kopyaları ayrıca karar ister.

## 5. Mali yazıcılar (A4-S3a tabanı, aday liste)

İstemcide cari ya da tutar yazan yollar (485):

| Yol | Kaynak |
|---|---|
| Teslim işçiliği | 079 |
| Ara proses işçiliği | 080 |
| Para fişleri: Tahsilat, Ödeme, Alış, Satış, Mesai, Maaş, İşçilik … | 078:1033 `PARA_FIS_ONEKLERI` |
| Cari fişi | 089 |
| Açılış fişi | 076 |
| Kasa – cari | 207 |
| Virman | 337 |
| Bölüm tahakkuku (üretim satırı) | 079, 080 |
| Tamir ücreti (atama satırı) | 079 |

Kesin liste ve her birinin model 2'deki karşılığı 3. dilimde sınamayla çıkarılacak.

## 6. G-25 (ücret onayı) durumu

| Yer | Durum |
|---|---|
| `claude/g25-sql` dalı | Duruyor (357e3d7) |
| main | `ucr_onay` yalnız bir anlık görüntü sorgusunda adıyla geçiyor (`26-anlik-goruntu-salt-okur.sql`); kurulum yok |
| Yerel model 2 tabanı | `ucr_onay` tablosu ve `ucr*` işlevi yok |
| Canlı | Doğrulanmadı. 25-PAKET 24 Kasım itibarıyla "canlıya uygulanmadı" diyor. |

A4 dilim 1–3 G-25'e dayanmıyor. G-25'in parçalarından yararlanılacaksa bu ayrıca karar ister.

## 7. Ölçülmeyenler

- Canlı veri: ücret anahtarları, ara proses tanımları, işçilik satırları, kişiye ya da fasoncuya göre ücret farkı. Sorgu hazır, çalıştırılmadı.
- Ekranla eski istemci sınaması: bu turda yalnız sunucu yükleri ölçüldü. Arayüz yolunun kapalılığı koddan ve A3-E10 / M2201'den çıkarıldı.
- `teklifler` ve `faturalar` içerik yapısı, arşiv tabloları, gün sonu fonksiyonu.
- Yazma işlevlerinin dönüşlerinin tutar sızdırıp sızdırmadığı (A4-O6). Dilim 1 kabulünde ölçülecek.
- D1'de sürüm 1 teslimin ekrandan nasıl göründüğü (M2080 iletisi kullanıcıya ne diyor).

## 8. Dosyalar

| Dosya | Ne |
|---|---|
| `test/model2/a4d0-olcum.js` | Eski yol ölçümü. Kullanım: `node a4d0-olcum.js <A3_TUT=1 ile tutulan E tabanı>` |
| `stok-v2/model2/A4-0-salt-okur.sql` | Canlı için salt okur sorgu. Çalıştırılmadı. |
| Bu rapor | — |
