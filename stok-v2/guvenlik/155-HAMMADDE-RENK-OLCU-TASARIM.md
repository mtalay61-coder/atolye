# 155 — Hammadde kartında renk / ölçü kullanımı baştan belirlenir (tasarım, 4 Aralık)

Kullanıcı kararı (4 Aralık): "Hammadde baştan belirlensin, renk beden kullanımını onaylıyorum." Önceki adım: "Hammadde açarken renk,
beden, boyut durumunu netleştirelim ve değiştirilmesin." Gerekçe ve bugünkü durum: rapor 152 (yer tutucu "Standart" adına yüklenen
anlam, adı "Standart" olan gerçek kaydın ad değişikliğinde renksiz satırları sürüklemesi, aynı kartta renksiz + renkli / beden + boyut).

Bu belge TASARIMDIR; kod yazılmadı. Canlı veri, `main`, `surum.json`, yayın değişmedi.

## 1. Bugün (yayındaki 1.744.114 + Paket R 17)

- Kartın `olcu_tipi` (Beden / Boyut) alanı yalnız varsayılan: düzenlemede değiştirilebilir; ekleme sırasında öbür tipte ölçü de
  eklenebilir (`160` "EKLEME SIRASINDAKİ tip … katı bir kural değil": kutu hem boyut hem beden taşıyabiliyordu).
- Renk kullanımı kartta hiç yok: renksiz olduğu varyantın `renk_id` NULL olmasından anlaşılır; aynı kartta renksiz + renkli varyant
  durabilir, "Renksiz varyanta renk ata" (1.744.73) renksiz varyanta sonradan renk verir.
- Reçete satırının renksiz olduğu ADDAN çıkarılır ("Standart" / boş — 152 §2 A sınıfı).
- Sunucuda varyant tek kapıdan açılır (`stk_varyant_coz`); doğrudan eklemeyi `stk_istemci_koru` ve `v_ikiz_varyant_koru` tetikleyicileri
  denetler.

## 2. Model

Hammadde (kategori Mamul OLMAYAN her kart) iki yeni alan taşır — `urunler` tablosunda sütun (sunucu kısıtı ve tetikleyici doğrudan
okuyabilsin; `ek` içinde değil):

| Alan | Değerler | Anlamı |
|---|---|---|
| `renk_kullanimi` | `renkli` · `renksiz` · NULL | renkli: her varyant gerçek bir renk kaydına bağlı · renksiz: hiçbir varyantın rengi yok |
| `olcu_kullanimi` | `olcusuz` · `beden` · `boyut` · NULL | varyantların ölçü kaydı türü |

NULL = **belirlenmemiş (eski kart)**: bugünkü davranış aynen sürer; hiçbir eski karta değer OTOMATİK yazılmaz.
Mamul kapsam dışı (her zaman renkli + beden; mevcut kurallar).

## 3. Kurallar (2. sürüm, 4 Aralık — kullanıcı: "Standart adına göre yasak koyma")

**İlke — AD DEĞİL KİMLİK VE KART YAPISI.** Renkli / renksiz, ölçülü / ölçüsüz ayrımı yalnız kartın alanından ve kaydın varlığından gelir:
renkli = `renk_id` dolu ve `stk_renk`te var; renksiz = `renk_id` NULL. "Standart" adlı GERÇEK renk kaydı başka her kayıt gibi bir renktir
(renkli kartta kullanılabilir, renksiz kartta kullanılamaz). Bir kaydın ya da kartın ADININ değişmesi hiçbir kararı değiştirmez
(sınama A1–A7). 156'da ad denetimi YOK; tek istisna reçete satırının kimliksiz eski biçimi (aşağıda).

**Kart açılışı (istemci):** hammadde açarken renk kullanımı ZORUNLU seçilir (Renkli / Renksiz); ölçü kullanımı formdaki "beden / ölçü yok"
ve ölçü tipinden gelir (ölçüsüz / beden / boyut). Renksizde renk seçici yok; renkli seçilip renk seçilmezse matris kurulmaz.

**Varyant (sunucu, `stk_varyant` BEFORE INSERT / UPDATE, `hy_varyant_koru` → KR120):** kartın alanı doluysa `hy_varyant_uygun`:
renksiz → `renk_id` NULL · renkli → `renk_id` dolu ve kayıt var · ölçüsüz → `olcu_id` NULL · beden / boyut → `olcu_id` dolu, kayıt var ve
türü o tür. Kart satırı `FOR SHARE` okunur (aynı anda kart düzeltmesiyle yarışmasın). Alan NULL ise bugünkü kural.

**Kart alanının değişmesi — TEK YOL `hy_kart_kullanim_degistir(kart, eski_renk, eski_olcu, yeni_renk, yeni_olcu)`:**
- Kart `FOR UPDATE` kilitlenir; ekranın gördüğü eski değer sunucudakiyle aynı değilse KR124 (başka cihaz değiştirmiş).
- Dolu değer boşaltılamaz (KR125). Değer → başka değer: kart kullanıldıysa KR121 (nedeniyle); mevcut varyantlardan biri (pasif dahil) yeni
  yapıya uymuyorsa KR122.
- **Olağan ürün yazması (toplu upsert, eski / bayat cihaz) bu iki alanı DEĞİŞTİREMEZ:** `hy_kart_koru` var olan kartta, işlev içinden
  gelmeyen her UPDATE'te alanları eski değerine geri koyar (ret değil — toplu ürün yazması düşmesin). Sınama B: eski cihaz boş alan
  gönderir → korunur; eski cihaz ESKİ DOLU değeri gönderir (işlevle değiştirilmiş kartın üstüne) → yeni değer korunur; başka alanla
  birlikte gönderir → öteki alan yazılır, bu iki alan yazılmaz; upsert / RLS yolu aynı. Yeni kart (INSERT) değerle açılabilir.

**Kullanım kilidi — "kullanılmış" (`hy_kart_kullanim_nedeni`, ilk bulunan neden iletide):**
1. iptal edilmemiş stok hareketi · 2. BEKLEYEN stok rezervasyonu (kalan > 0 ve bağlı üretim duruyor ya da üretim numarası yok — uygulamanın
   rezervasyon görünümüyle aynı; yetim / kapanmış satır kilitlemez. Neden: 158 canlı sonucu, reçete temizliğinden sonra 14 kartı kilitleyen 25
   rezervasyonun 25'i yetimdi) · 3. herhangi bir reçetede hammadde olarak geçmesi ·
4. **açık ya da kapanmış üretime verilmiş malzeme** (`uretim_atamalari.ek.verilenHammaddeler` — anahtardaki kart ya da `urunId`) ·
5. tamir malzemesi (`uretim_atamalari.tamir_hammaddeler`) ·
6. **sipariş / kalem / üretim ambalaj tercihi** (`siparisler.ambalaj`, `siparis_kalemleri.ambalaj`, `uretim.ambalaj` — eski `{urunId}` biçimi
   ve iç içe gelecek biçimler; kart kimliği JSON içinde tırnaklı aranır). Bugünkü `{renk}` / `{kutusuz}` biçimi kart taşımaz → kilitlemez.
Kalan yarış (not): işlev kartı kilitlerken AYNI ANDA eklenen rezervasyon / ambalaj tercihi bu kilidi beklemez (kart satırına dokunmaz);
varyant ve reçete yazmaları bekler. Pratik risk düşük (kart açılırken düzeltme), tam kapatma bu tablolara tetikleyici ister — karar maddesi.

**Reçete satırı (sunucu, ayrı tetikleyici `rct_recete_koru_hy`, R17'ye dokunmaz → KR123):**
- KORUNAN (denetlenmeyen) eski satır, ÜÇ koşulun hepsiyle: satır kimliği dolu · bu kimlik eski ve yeni reçetede TEK satır · satır
  `miktar` dışında birebir aynı (hammadde, renk adı, renk kimliği, ölçü, işaretler…). Yalnız miktarı değişen satır budur.
- Kimliksiz satır, yeni satır, kimliği çoğalan satır, malzemesi / rengi / ölçüsü / herhangi bir alanı değişen satır → YENİ sayılır, denetlenir.
- Denetim (kart alanı doluysa): renksiz → renk kimliği YOK ve renk adı yer tutucu/boş · renkli → renk kimliği dolu ve kayıt var ·
  ölçüsüz / beden / boyut aynı mantık (ölçü kimliği, kayıt, tür). "Bu renkte kullanılmaz" satırı denetlenmez.
- Renksiz kartta ad koşulu NEDEN VAR: kimliksiz eski satır biçiminde renk yalnız adla durur; adı "Kırmızı" olan kimliksiz satır renksiz
  kartta renkli bir istektir. Bu bir YASAK değil, kimliksiz satırın anlamını okumaktır; kimlikli satırda karar yalnız kimlikle.

**Kaldırılan / daralan özellikler (alan dolu kartlarda):** "Renksiz varyanta renk ata" yok; Renk Ekle yalnız renkli kartta; Beden /
Boyut Ekle yalnız kartın türünde; kart düzenlemesindeki ölçü tipi kilitli; reçete renk seçicisi renksiz kartta seçenek göstermez.

**Temel katmanda ADA BAĞLI davranış (156 dışında, DEĞİŞTİRİLMEDİ — karar maddesi):**
- R17 `rct_varyant_coz` (satır 107-108 / 124-125): reçete satırının renk ADI yer tutucuysa kimlik düşürülür. Renkli kartta "Standart" adlı
  gerçek kayda bağlı satır tüketimde renksiz varyant arar → renkli kartta renksiz varyant olamaz (KR120) → teslim DURUR, yanlış stoktan
  düşmez. KODDAN OKUNDU, uçtan uca sınanmadı.
- `stk_varyant_coz` "Standart"/"Naturel" adlı kayıtta var olan varyantı döndürür (sınandı, T2) · `tanim_renk_ad_degistir` "Standart"a
  yeniden adlandırmayı KR026 ile reddeder.
- Öneri (uygulanmadı): alanı DOLU kartlarda R17 çözücüsünde ad yerine kimlik. Bu, R paketinin değişmesi demek — ayrı onay.

## 4. Mevcut kartlara geçiş

1. Kullanıcı 154'ü çalıştırır → temiz / karışık dağılım.
2. Temiz kartlarda alan, KULLANICININ kartta seçimiyle yazılır (öneri ekranda gösterilebilir: "varyantlarına göre: Renksiz · Ölçüsüz —
   onayla"); toplu otomatik yazma yok.
3. Karışık kartlar (renksiz + renkli, beden + boyut, "Standart" kaydına bağlı varyant) kullanıcı kararını bekler; o zamana dek NULL
   kalır ve bugünkü gibi çalışır.

## 5. Uygulama planı (onaydan sonra, yerelde)

- SQL paketi (yeni numara): sütunlar + kısıtlar, `stk_varyant` tetikleyicisi, `urunler` değişiklik kilidi, `rct_satir_denetle` ekleri,
  uygula / geri al / salt okur önkoşul; LF + CRLF; Paket R 17 regresyonu; sınama: her kural için kabul + ret + eski (NULL) kart aynı.
- İstemci (yeni sürüm): kart açılış formu, kart düzenleme kilidi, varyant ekleme süzgeci, reçete seçicisi, sunucu iletileri;
  birim + ekran sınaması, `./yap.sh`, `./test/kosu.sh`.
- Sunucu ve istemci birlikte kurulur (sunucu önce: eski istemci NULL kart açar, sunucu buna izin verir — geçiş kırılmaz).

## 6. Kullanıcı kararı bekleyen

1. ~~Kilit~~ — KARAR (4 Aralık): **kart kullanılmadıysa düzeltilebilir**; kullanılmaya başlayınca sunucu değişikliği reddeder.
2. ~~Beden + Boyut~~ — KARAR (4 Aralık): **her kart tek tür** (Ölçüsüz / Beden / Boyut); `beden_boyut` YOK. İki türlü mevcut kartlar
   154 bölüm 2'de KARISIK çıkar, ayrıca karar verilir.
3. 154 canlı sonucu (4 Aralık, kullanıcı yapıştırdı; ham adlar depoya yazılmadı): 22 hammadde kartı, "Standart" kaydına bağlı varyant yok.
   Temiz sınıflar 20 kart. **Karar bekleyen 2 kart:** Kart A — renksiz 1 + renkli 1 varyant, ölçüsüz, KULLANILMAMIŞ (deneme kartı) ·
   Kart B — 8 renkli varyant, 4 ölçüsüz + 4 Boyut, KULLANIMDA. İkisi de NULL kalır, bugünkü gibi çalışır; otomatik düzeltme yok.
4. Temel katmanda ada bağlı çözüm (§3 son madde) — R17'de alanı dolu kartlar için kimliğe geçilsin mi.
5. Kalan yarış (§3 kullanım kilidi) — rezervasyon / ambalaj tablolarına tetikleyici eklensin mi.

## 7. Durum (4 Aralık) — sunucu paketi 156 (2. sürüm, `hy_surum() = 2`) ve istemci 1.744.118 yerelde hazır (1.744.116'nın yerini aldı; 116 hiç yayınlanmadı)

Dosyalar: `156-hammadde-renk-olcu-uygula.sql`, `156-hammadde-renk-olcu-geri-al.sql`. Hata kodları: KR120 varyant kartın yapısına aykırı ·
KR121 kullanılmış kartta değişiklik (neden iletide) · KR122 seçilen yapı mevcut varyantlara (pasifler dahil) uymuyor · KR123 reçete satırı
(yeni / değişen) kartın yapısına uymuyor · KR124 ekran açıldıktan sonra kart değişmiş · KR125 kart yok / Mamul / dolu değer boşaltılamaz.
(KR100–112 dalda 150'ye ayrılmış, çakışmasın diye 120'den.)

Uygulama kararları:
- Alan değişikliği yalnız `hy_kart_kullanim_degistir` ile; olağan ürün yazması alanı değiştiremez (bayat cihaz, §3).
- İstemci alanı YALNIZ `hy_surum() >= 2` ise gönderir: paket kurulu değilken bilinmeyen sütun toplu ürün yazmasının bütün parçasını
  düşürürdü. Paket yoksa kart belirlenmeden açılır ve kayıt iletisi bunu söyler.
- Reçete denetimi R17'ye DOKUNMADAN ayrı tetikleyicide (`rct_recete_koru_hy`, ad sırasıyla R17'den sonra).
- SQL Editor (oturumsuz) yolu denetlenmez. Sunucu istemciden ÖNCE kurulabilir: bütün kartlar boş olduğundan davranış değişmez.
- Kurulum dosyasında yorum içindeki `$$` da işlev gövdesini kapatır (bir yorum yüzünden kurulum bozuldu, yakalandı);
  `hammadde-kurulum-sina.sh` dosyayı gerçekten kurarak sınar.

Sınamalar (`test/inceleme/sonuc-hammadde-yapi/`):
- `156-sunucu.txt` (`hammadde-yapi-sina.sh`) — 97/97 (U3b–U3n rezervasyon sınıfları, eşleşme ve belirsiz bağ dahil): V varyant, K kart işlevi, U kullanım kilidi (her neden ayrı), B bayat cihaz,
  R reçete denetimi, P satır koruma ayrımı, A ad değişikliği değişmezliği, T temel katman bilgisi.
- `156-kurulum-geri-al.txt` (`hammadde-kurulum-sina.sh`) — LF ve CRLF: kurulum ve ikinci kurulum temiz; alan doluyken geri alma
  reddedilir (veri kaybı yok), boşken her şeyi kaldırır.
- `r17-regresyon.txt` — R17 takımları paketli / paketsiz (§8).
- İstemci: `test/birim-hammadde-yapi.js`, `test/senaryo-hammadde-yapi.js` (+ altın): seçimsiz / renksiz-renkli matris engeli, renksiz +
  ölçüsüz kart, kartta gizlenen düğmeler, KR121 iletisinin tam gösterimi, kabulde kartın güncellenmesi, paket yokken alansız açılış; paket yokken "Belirle" açık nedenle durur (işlev çağrılmaz, kart / ekran
  değişmez, "kaydedildi" yok) ve paket sorudan sonra kaldırılmışsa (işlev 404) aynı neden (1.744.118).
- Geri dönüş istemcisi (1.744.119 = 1.744.114 kodu) + 156 + belirlenmiş kart, GERÇEK yerel PostgreSQL'e karşı ekrandan:
  `ekran-eski-istemci-1.744.119.txt` (`ekran-hammadde-yapi-eski-istemci.js`) — 9/9. Plan 160 §2.

Canlı kurulum, `main`, `surum.json`, yayın: ayrı onay.

## 8. `r-sunucu` takımındaki 1 KALDI (G2) — paketle ilgisiz, test düzeneği kaynaklı

- **Beklenen:** `78-r-geri-al` sonrası `stk_fis_kaydet` / `stk_yaz` gövdesi Paket Y sürümüyle (s0 anlık görüntüsü) AYNI.
- **Gerçek (R17 şablonunda):** farklı — s0'da `rct_varyant_coz(...)`, geri almadan sonra `stk_varyant_coz_k(...)`.
- **Neden:** takım `73-y-uygula`'yı R17'nin ZATEN kurulu olduğu şablona uygular. Y'nin uygulaması R'nin sarmalayıcısını yerinde bırakır
  (şablon ↔ Y aynı), bu yüzden s0 "Y sürümü" değil R sürümünü yakalar. Geri alma DOĞRU olarak Y sürümünü (`stk_varyant_coz_k`) kurar;
  karşılaştırılan referans yanlıştır. Doğrulama: R'siz şablonda (`b12_vosy`) takım 149/149, G2 geçer.
- **Stok güvenliğine etkisi: yok.** Geri alma doğrulanmış Y yolunu geri getirir; G2'nin öteki alanları (stok, reçete, varyant) AYNI.
  156 paketli ve paketsiz şablonda aynı satır, aynı nedenle kalıyor. Takımın referansı düzeltilmedi (R deposunun dosyası; ayrı iş).

## 9. Reçete temizliği sonrası (4 Aralık, canlı salt okur 157 / 158)

- Kullanıcı reçetelerin hepsini sildi (yeniden temiz giriş için). 157: reçete satırı 0 · verilmiş, teslim alınmamış iş 0.
- 157 hammadde: 22 kart · 8 kilitsiz · 14 "kullanımda" — 14'ünün de TEK nedeni stok rezervasyonu, hiçbirinde stok hareketi yok.
- 158: 25 rezervasyon satırının 25'i YETİM (bağlı üretim silinmiş), açık-geçerli 0, kapanmış 0. Uygulama bunları zaten göstermiyor.
- Karar (yerel): 156 kilidi yalnız BEKLEYEN rezervasyonu sayar (§3). Bu kuralla 22 kartın 22'sinde kullanım kilidi yok: kartın renk / ölçü
  YAPISI değiştirilebilir. Bu, mevcut varyantların her seçeneğe UYDUĞU demek değildir — seçilen yapıya uymayan varyant (pasif dahil) varsa
  sunucu KR122 ile reddeder. Hangi kartta hangi seçeneğin uyduğu: 159 (salt okur).
- **Rezervasyon eşleşmesi: üretimin GÖRÜNEN NUMARASIYLA** (`stok_rezervasyonlari.uretim_no` = `uretim.siparis_no`, birebir metin; kimlikle
  değil — rezervasyonda üretim kimliği alanı yok). 078 planlama rezervasyona `uretimNo: u.siparisNo` yazar, 020 `gecerliRezervasyonlar` aynı
  numarayla eşler; 156 aynı kural. Sınama U3e–U3j: yetim + geçerli aynı kartta → geçerli kilitler · satış siparişi silinmiş ama üretimi
  duran rezervasyon kilitler (siparis_id kullanılmaz) · başka kartın geçerli rezervasyonu bu kartı kilitlemez, o kartı kilitler ·
  silinmiş üretimin numarası başka üretimde yeniden kullanılırsa rezervasyon GEÇERLİ sayılır (güvenli yön: kilitler).
- **BELİRSİZ BAĞ GÜVENLİ YÖNE** (kullanıcı, 4 Aralık: "boşluklu üretim numarasını uygulama da yetim sayıyor diye güvenli kabul
  etmeyelim"): numara birebir tutmasa da boşluk / büyük-küçük harf / baştaki sıfırlar atılınca bir üretimle tutuyorsa, bir üretimin
  KİMLİĞİNE eşitse ya da yalnız boşluksa rezervasyon BAĞLI sayılır ve kartı kilitler (U3i–U3n). Yetim yalnız hiçbir biçimde üretime
  bağlanamayan satırdır. 158 bölüm 4 bu satırları tek tek, nedeniyle listeler (salt okur). Otomatik eşleştirme / düzeltme / temizlik YOK.
- Yetim satırların silinmesi kilit için GEREKMİYOR; isteğe bağlı temizlik (uygulamanın veri denetimindeki yetim rezervasyon düğmesi)
  canlı yazmadır, ayrı onay.
- Sıra: 156 + 1.744.118 kurulumu (onay) → kartlarda renk / ölçü seçimi (159'a göre) → reçeteler. Reçetelerin YENİDEN girilmesi zorunlu
  DEĞİL: reçete duruyorsa 159 bölüm 3 alanı belirlenmiş kartların reçete satırlarından yalnız GERÇEKTEN uymayanları listeler (yer tutucu
  renk / ölçü renksiz / ölçüsüz kartta uyar; "kullanılmaz" satır denetlenmez). Uymayan satır kaydı engellemez; değiştirildiğinde KR123.
- Kurulum / yayın / geri dönüş planı: `160-HAMMADDE-YAPI-KURULUM-PLANI.md`.
