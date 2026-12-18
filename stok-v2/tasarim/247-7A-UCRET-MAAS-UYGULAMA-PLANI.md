# 247 — 7a ücret / maaş gizliliği: kısa uygulama planı (17 Aralık)

Kaynak: 238 §2.1–2.4, §3.2, §8 satır 4, §9 (K-6/7-2, K-6/7-3, K-6/7-7); 240 §5 / §752; 241 §10.10.2; 230 §5 (ücret anahtarları).
Kullanıcı yönü (17 Aralık): pilot yalnız Yönetici'yle sınırlı değil → 7a pilot öncesi. Mevcut ücret görme / düzenleme kararları kullanılır,
**yeni izin ailesi açılmaz**. Canlı, main, yayın, proje kurulumu ve silme kapsam dışında.

Yeni iş kararı GEREKMEDİ: aşağıdaki her madde mevcut bir karara bağlanır; kararın bıraktığı uygulama ayrıntıları **seçim** diye işaretli.

## 1. İzinler (mevcut anahtarlar)

| İş | Gereken | Dayanak |
|---|---|---|
| Ücret / maaş tutarını görmek | `ucret.gor` (Yönetici her zaman) | 238 §1 tablo: "Personel ücreti / işçilik → `ucret.gor` (VAR); eski alanlar mevcut izne bağlanır" |
| Ücret / maaş tutarını yazmak, değiştirmek, temizlemek | `ucret.tanimla` **+** `ucret.gor` | 230 Q2 "ücretli tanım yaz = tanimla + gor"; 238 §2.2 "yazan görüyor ve düzenleme yetkili" |
| Maaş tahakkukunu onaylamak (MAŞ fişi kesmek) | bugünkü para fişi yetkisi (değişmez); `ucret.gor` ARANMAZ | 238 §8 satır 4: "maaş tahakkuku yetkisiz oturumda da doğru tutarı yazar (sunucu hesabı)"; karar 3 (v1.740) onaylı tahakkuk |

## 2. Sunucu paketi `M11-ucret-maas-gizliligi.sql` (+ geri-al; kur.sh'ta M10'dan sonra)

1. **Ayrı tablo (K-6/7-7):** `tnm_ucret_gizli(yol, oge, alt, deger)` — RLS açık, ilke yok, `authenticated` / `anon` hakkı yok. Yollar:
   `maas` (oge = bölüm, alt = personel carisi), `araProsesUcret` (oge = ara proses), `sablonIscilik` (oge = reçete şablonu).
   `tanimlar` satırında bu değerler **hiç durmaz** → taban tablo, değişiklik izi, arşiv / görüntü kopyası, stok aynası, işlem izi onları
   içeremez (bundan sonra). Bayrak yok (seçim): ayrım her zaman etkin; ayrı tabloya taşınan değerin "kapalı bayrak" hâli olmaz.
2. **Ayırma tetikleyicisi** (`tanimlar` BEFORE INSERT / UPDATE, diğer tetikleyicilerden önce): gelen `veri`deki her gizli anahtar
   - **gönderilmemiş** ya da `__gizliAlanlar` işareti → saklanan değer korunur (K-6/7-2);
   - **saklanana eşit** → değişiklik yok;
   - **farklı** (null / boş dahil) → yalnız `ucret.tanimla + ucret.gor`: yazılır / null-boş ise **gerçekten temizlenir**; yetkisizse
     **açık ret** 42501 "Yetki yok: maaş / ücret değiştirilemez — kayıt yapılmadı", satır değişmez (**B6 kapanışı**, doğrudan REST dahil);
   - sonra anahtar `veri`den çıkarılır.
   Öğe silinirse (personel, bölüm, ara proses, şablon) saklanan değer **silinmez** (seçim): mali olmayan Tanımlar düzenlemesi gizli
   değeri yok edemez; öğe aynı kimlikle geri gelirse değeri de gelir. Tahakkuk yalnız güncel öğelere bakar.
3. **Okuma:** `tanimlar_oku()` değerleri yalnız `ucret.gor` sahibine geri koyar; diğerine anahtar YOK + `veri.__gizliAlanlar`
   (7-0b sözleşmesi: alan kaldırılır + işaret; çıplak null değil).
4. **Geçmiş kopyalar:** göç bir kez değerleri `tanimlar`dan ayrı tabloya taşır (görüntü kopyası almadan). Önceden alınmış
   `silinen_arsiv` (`tanimlar` GORUNTU / DELETE) kopyaları **silinmez / değiştirilmez**; arşiv okuması (`arsiv_oku`) `ucret.gor`
   olmayana gizli yolları çıkarır (seçim: veri değiştirmeden okumada maske).
5. **Ürün kartındaki eski ücret alanları** (`urunler.proses_ucretleri`, `ek.araProsesUcretleri`): `mg_urun_maskele` (ürün okuma,
   arşiv, çöp aynı işlevden geçer) `ucret.gor` yoksa alanı kaldırıp `gizli_alanlar`a yazar; yazma: farklı değer → aynı 42501 ret,
   gönderilmeyen → korunur (7-0a `korumali_yaz` zaten gönderilmeyeni koruyor). `araProsesCariOverride` tutar değil (cari eşlemesi) → kapsam dışı.
6. **Üretim kaydındaki eski ücret alanları** (`uretim.ek.bolumTahakkuklari` / `prosesUcretleri`, `uretim_atamalari.tamir_ucret`): D1'de
   yazılamıyor (M2403, yalnız çıkarma) → temiz kurulumda **boş**; okuma maskesi eklenmez (seçim), boşluk ve ret **ölçülür**.
7. **Maaş tahakkuku sunucuda (238 §2.3b, K-6/7-3):**
   - `maas_tahakkuk_durumu(p_ay)`: bölüm personeli × bu ay → `bekliyor` / `yazildi` (fiş no) / `eksik` (maaş tanımsız) / `sifir`;
     tutar yalnız `ucret.gor` sahibine.
   - `maas_tahakkuk_kes(p)`: istemcinin hazırladığı para fişi yükünü (tutarsız) alır; tutarı **sunucu** ayrı tablodan koyar, bölüm–personel
     bağını, cari ve ay anahtarını (`MAAS-YYYY-MM-<kod>`) doğrular, `fis_kes`'e verir. **Maaş eksikse durur** (açık ret, sıfır yazılmaz);
     aynı ay anahtarıyla fiş varsa ya da aynı istek kimliği yeniden gelirse **ikinci fiş yazılmaz**, ilk fiş döner (idempotent).

## 3. İstemci (sürüm 955)

- 100 `maasTahakkukEt`: sunucu yolunda bekleyen listesi `maas_tahakkuk_durumu`'ndan; onay `maas_tahakkuk_kes` (tutar gönderilmez).
  Eksik maaş şeritte açıkça "maaş tanımlı değil — tahakkuk yazılmadı" (sıfır yok). Eski (sunucusuz) yol aynen.
- 130 Tanımlar / 272 personel: maaş, ara proses ücreti, şablon işçiliği alanı `ucret.gor` yoksa "gizli", `ucret.tanimla` yoksa salt okunur;
  gizli alan yazımda HİÇ gönderilmez (yeni personel / öğe de 0 doğmaz).
- 247 kâr-zarar, 015 döküm, 156 maliyet, 160 ürün kartı, 055 reçete şablonu, Excel / PDF: gizli → "gizli", 0 değil (943 deseni).
- Cihaz kopyaları: yerel önbellek sunucunun maskeli yanıtından dolar (gizli değer cihaza inmez); eski kopya sahipliği #1 mekanizması.

## 4. Ölçüm (hedefli)

Sunucu (`7a.js`, temiz kurulum tabanı, gerçek PostgREST + JWT): depo / sevk kullanıcısı (ücret izni yok) — tanimlar_oku, arsiv_oku,
cop_oku, urunler_oku'da tutar yok; doğrudan REST PATCH / RPC ile maaş / ücret değiştirme → 42501, satır aynı; mali olmayan Tanımlar
düzenlemesi (ad, personel / bölüm silme dahil) gizli değeri silmez; yetkili temizleme çalışır; tahakkuk eksik maaşta durur, tekrar
gönderimde tek fiş; yetkisiz onaylayan doğru tutarı yazar ama tutarı göremez. Ekran (`7a-ekran.js`): personel, Tanımlar, kâr-zarar,
maaş şeridi, ürün kartı ücret sütunu, reçete şablonu, Excel.

Bitiş listesinde kalır (bu iş değil): K16 (M10 tabanı), S-3 kalan hedefli kontroller, son adayda tam regresyon.

## 5. Uygulama ve ölçüm sonuçları (17 Aralık, sürüm 1.744.955 — yalnız yerel)

Hepsi yerel temiz kurulum (kur.sh, M11 adımı 4g) üstünde; canlıya / Supabase'e hiçbir şey kurulmadı. "7a tamamlandı" denmez: aşağıdaki
kapsam ölçüldü, sınırları §5.4'te.

### 5.1 Sunucu (`M11-ucret-maas-gizliligi.sql` + geri-al)

- §2'deki maddeler kuruldu. Ek olarak (ölçümde çıkan gerçek açıklar):
  - **E1 ücret önerisi** (`stk2_a4_ucret_onerileri`) Tanımlar'daki ara proses ücretini satırdan okuyordu → M11'den sonra öneri kaybolurdu;
    okuma ayrı tablodan değeri geri koyan iç yardımcıya bağlandı (metin yaması, tek eşleşme denetimli). Öneri listesi yine yalnız ücret
    yetkilisine açık (depo → 42501).
  - **`veri_sifirla`** ayrı tabloyu boşaltmıyordu (sıfırlamada maaşlar yetim kalırdı) → sarmalayıcı: özgün işlev + ayrı tabloyu boşaltır,
    sonuçta gösterir. Oturumdan çağrı yine 42501.
  - Maaş tahakkuku onayı **cari · kaydetme** ister (seçim; §1'deki "bugünkü para fişi yetkisi"nin karşılığı — depo kullanıcısı onaylayamaz,
    ölçüldü M-9). Eski istemci yolu (`fis_kes` + istemcide hesaplanmış tutar + ay anahtarı) M7A04 ile kapalı.
- Geri alma (`m11-geri-al.sh`, **3/0**): ayrı tabloda değer varken geri alma değerleri Tanımlar satırına geri koyar (veri kaybı yok);
  geri alınmış şema M11'siz zincirle **birebir** (pg_dump md5); yeniden kurulum ilk kurulumla birebir. (Ölçüm, geri-al'daki yetki sırasını
  özgün sıraya çekti.)

### 5.2 İstemci (1.744.955)

- 096 (yeni): sunucu durum okuması / onay; gizli yol yardımcıları; `ucretGirdisi` (boş → null = gerçek temizleme, geçersiz → yazılmaz).
- 100: şerit sunucudan — tutar yalnız görene, görmeyene "tutar gizli"; maaşı tanımsız / bozuk / sıfır personel adıyla "yazılmaz"; onay
  tutarsız yük. **Oturum bağı** (ekran ölçümünde bulundu): durum okuması girişten önce "Oturum kapalı" ile düşünce şerit giriş sonrası hiç
  çıkmıyordu → oturum açılınca yeniden okunur.
- 130 Tanımlar / 272 personel / 160 ürün kartı / 055 reçete: gizli → "gizli", tanımlama yetkisi yok → salt okunur; gizli ya da salt alan
  yazıma girmez (yeni personel `maas: 0` doğmaz; şablon / reçete kopyası gizli ücreti ezmez, 42501'e de düşmez).
- 156 maliyet, 248 finans birim değeri, 275 maliyet yazdırma, 310 üretim kartı: gizli ücret → "gizli" / hesaplanamaz (NaN), 0 değil.
- 049 cihaz kopyası sahipliği: görme özetine **U** (ücret) harfi, etiket işareti `ucret:1`; ücret görmeyen oturuma eski ürün kopyasının
  ücret alanları ve çöpteki Tanımlar öğelerinin maaş / ücret / işçiliği maskelenir. 090: yerel Tanımlar kopyası sunucunun gizli yollarına
  göre süzülür.

### 5.3 Ölçümler

| Takım | Sonuç | Kapsam |
|---|---|---|
| `7a.js` (taze kur.sh) | **58/0** | okuma (depo, sevk, mali olmayan Tanımlar, ücret gören); B6 doğrudan sunucu yazma denemeleri (REST PATCH / korumali_yaz / RPC → 42501, satır aynı); mali olmayan düzenleme gizli değeri silmez; yetkili temizleme; arşiv / çöp / ürün maskesi; tahakkuk (eksikte durur, tekrar gönderimde tek fiş, yetkisiz onaylayan doğru tutarı yazar); E1 önerisi; veri_sifirla |
| `7a-ekran.js` (taze kur.sh, Chromium + gerçek-pg-köprü) | **19/0** | Depo / Sevk: cihaz kopyasında (bütün yerel anahtarlar, günlük yedek dahil) değer yok, ürün kartında ücret "gizli", şerit yok · Tanım: maaş / ara ücret "gizli", proses bağlama gizli değeri silmez · Ücret gören: salt okunur · Ücret tanımlayan: ekrandan maaş ayrı tabloya · Muhasebe: şerit "tutar gizli" + eksik personel adıyla; onay tutarsız; **ilk yanıt kaybı** (sunucu yazdı) → yeniden gönderim aynı istek kimliği, ikinci fiş yok |
| `m11-geri-al.sh` | **3/0** | §5.1 |
| `s3-yazicilar.js` | **44/0** | `maas_tahakkuk_kes` B sınıfına bağlandı, çağrı ağacında stok bağı yok. Aynı koşu M10'un `siparis_uretim_plan_geri_al`'ını da sınıfsız buldu (954'te katalog yeniden koşulmamıştı) → İ |
| `dar-yetki.js` | **18/0** | kapalı işlev 326 → 343 (M10 + M11 iç işlevleri), hepsi 42501 |
| birim | hepsi temiz | yeni `birim-7a-ucret` 35; mali-gizlilik / bekleyen-sahip U harfi |
| senaryolar (hedefli, 28) | 27 AYNI + `kendiliginden-yok` altını bilerek değişti | tahakkuk sunucuya taşındı: `fis_kes` / `car_yaz` gitmez, tutar gönderilmez, tutar gizli / eksik satırı, ağ kaybında aynı istek kimliği |

### 5.4 Sınıflamalar ve ölçülmeyenler

- Görmeyen oturuma **tanımsız maaş da "gizli"** görünür (sunucu her personel için yol işaretler: "maaşı var mı" bile sızmaz). Tahakkuk
  onaylayan (cari kaydetme) ise durum listesinden "eksik" personeli görür — onaylayacağı işi bilmesi gerekir (seçim).
- Personel cari hareketindeki maaş **tutarı** 7b-1 cari kuralına bağlı (cari görme izni olan görür) — 7a ayrı bir kural eklemedi.
- Yetkisiz kullanıcı personeli başka bölüme taşırsa maaş eski bölüm anahtarında kalır → yeni bölümde "eksik" (sıfır yazılmaz).
- Mesai tutarı istemcide, yalnız maaşı gören oturumda hesaplanır; sunucu doğrulaması yok (7a kapsamı dışı).
- Eski D0 üretim yolları (079 / 080 / 280) D1'de kapalı; 280'de gizli ücret tutar göstermez.
- Excel yedeğinde maaş / ücret sütunu yok; JSON yedek istemcinin (maskeli) durumunu taşır; maskeli yedekten geri yükleme gizli değeri
  silmez (sunucu: gönderilmeyen anahtar = değişmez).
- **Ölçülmedi**: kullanıcı değişiminde aynı tarayıcıda cihaz kopyasının maskelenmesi ekranda (birim düzeyinde ölçüldü: Y3, bekleyen-sahip);
  maliyet yazdırma ekranda (birim / kod düzeyi); fiş iptalinden sonra yeniden tahakkuk; gerçek Supabase.
- Gözlem (7a dışı, 7b kapsamı): fiyat görme izni olmayan Depo kullanıcısında ürün kartı başlığı "Alış: 0.00 TRY" gösterdi (DB 100) —
  burada sınıflanmadı; ayrıca ele alınmalı.

Bitiş listesinde kalır: K16 (M10 tabanı), S-3 kalan hedefli kontroller (5-K2 / 5-K3 gerçek A1, `fis_bag_coz` / `fis_iptal_rez`
erişilebilirlik, O-B8), son adayda tek temiz kurulum + kabul koşuları + tam regresyon.

## 6. Yerel kabul kaydı (18 Aralık, sürüm 1.744.956 — yalnız yerel)

Kullanıcı (18 Aralık): "7a'nın ölçülen sunucu kapsamını yerelde kabul edildi olarak kaydet; aşağıdaki sınırları kabul dışında açık tut …".

**Kabul edilen (yerel):** §5.1'deki M11 sunucu kapsamı — ayrı kapalı tablo, maskeli okuma, B6 doğrudan sunucu yazma reddi, sunucuda maaş
tahakkuku, E1 önerisi, veri_sifirla, geri alma — 956 ekleriyle birlikte, ölçüldüğü kadarıyla (taze kur.sh, aşağıdaki tablo). Kabul canlı
kurulumu, genel kullanımı ya da "7a tamamlandı"yı içermez. Aşağıdaki sınırlar kabulün DIŞINDA, açık.

### 6.1 Kabul dışı tutulan sınırlar ve 956'da ölçülenler

| Sınır (kullanıcı) | 956'da yapılan | Ölçüm (taze kur.sh) | Açık kalan |
|---|---|---|---|
| Aynı tarayıcıda ücret gören kullanıcıdan Depo / Sevk'e geçiş; bellek, cihaz kopyası, günlük yedek, bekleyen kayıt üzerinden ücret görünmesin; bekleyen yazma silinmeden sahibine bağlı kalsın | **Gerçek açık bulundu ve düzeltildi:** açık Tanımlar kopyası (`tanimlar:data`) "Tanımlar canlıda kalır" kuralıyla yeni kullanıcıya önceki kullanıcının maaş / ara ücret / işçilik değerleriyle kalıyordu. 049: görme özetinde U yoksa bu değerler atılır (`tanimUcretDegerleriniAt`). | `7a-ekran` S-1…S-4: bekleyen maaş yazması (17500, sunucuya ulaşmadı) → Depo ve Sevk aynı sekmede: ekranda ve uygulamanın okuduğu depoda (Tanımlar, günlük yedek, ürün) değer yok; canlı bekleyen demette değer yok; yazma sahibine park edildi, silinmedi, gönderilmedi (PATCH 0, DB 16000). Sahibi dönünce aynen geri geldi ve gönderildi (DB 17500, Tanımlar satırında maaş yok). | Park kaydı tarayıcının ham deposunda sahibin değerini taşır (uygulama göstermez, sahibe bağlı; tarayıcı araçlarıyla okunabilir — çevrimdışı kayıt defterinin doğası, seçim). Ölçüm test köprüsünde; gerçek Supabase ölçülmedi. **957: güvenlik sınırı olarak kaydedildi (§7.2).** |
| Maliyet yazdırmada gizli ücret 0 sayılmasın; türetilmiş maliyet / kârdan ücret çıkarılamasın | **Gerçek açık bulundu ve düzeltildi:** `marjlaSatisFiyati` gizli (NaN) maliyeti 0'a çeviriyordu → yazdırmada "Toplam fiyat 0,00 ₺", kartta satış önerisi 0. Maliyet onayının **tutarı** (`ek.maliyetOnay.tamTL`, ücret + alıştan türetilir) maskelenmiyordu → M11 `mg_urun_maskele` ücret ya da alış görmeyene tutarı çıkarır ve işaretler; `m11_urun_ucret_koru` bu kullanıcının onay yazmasını korur (maskeli geri yazma tutarı korur, değiştirme / yeni onay 42501). 156 / 157: onay "gizli" durumu. | `7a-ekran` D-1f / D-1g: Depo'da onay kutusu "tutar gizli", 321,50 ve 0,00 yok, Maliyet OK kapalı; yazdırmada işçilik / tam maliyet / kâr / toplam "gizli". `7a.js` O-5b / O-5c, Y-16b…d. | ~~Ücret görmeyen kullanıcının **yeni** üründe (INSERT) onay yazması engellenmez~~ → **957'de kapatıldı** (§7). |
| Maaş fişi iptalinden sonra aynı ay / kişi tahakkuku; iptal yetkisi mevcut mali görme kurallarını korusun; yeniden denemeler çift aktif tahakkuk oluşturmasın; desteklenmeyen durumda açık ret | **Gerçek açık bulundu ve düzeltildi:** iptal edilmiş fişin istek kimliğiyle yeniden gönderim sessizce iptal fişi "yazıldı" diye dönüyordu; başka ay / kişinin istek kimliği o fişi döndürüyordu. `maas_tahakkuk_kes`: bu durumlarda açık ret **M7A06**; istemci (030 / 096 / 100) M7A06'da o ay / kişinin istek kimliğini bırakır, sonraki onay yeni kimlikle gider. İptal yolu değişmedi (`fis_iptal`: silme + mali görme). | `7a.js` Mİ-1…Mİ-10: depo / sevk / yalnız ücret gören iptal edemez; muhasebe fikstürde silme yetkisiz → iptal Yönetici'yle; fiş ve cari satırı iptal, anahtar boşa çıkar, durum "bekliyor"; eski kimlik → M7A06; yeni kimlik → yeni fiş, tutar sunucudan; yeniden denemeler ve iki cihazdan eşzamanlı deneme → tek aktif fiş; toplam 3 fiş (2 iptal + 1 aktif), 1 aktif cari satırı. | Muhasebe rolünün iptal edebilmesi rol yetkisine bağlı (fikstürde silme yok; yeni karar açılmadı). `fis_kes` doğrudan yolu maaşta M7A04 ile kapalı (955). |
| Depo'da "Alış: 0.00 TRY" → "gizli"; DB'deki 100 değişmesin | 160 ürün kartı başlığı: alış / satış gizliyse "gizli"; kâr, stok değeri ve hammadde değeri gizli fiyattan hesaplanmaz. | `7a-ekran` D-1e: alış / satış / stok değeri "gizli", kâr satırı yok, DB 100 / 250. | — |
| Cari kaydetme şartı mevcut mali yazma koşulu olarak kalsın; ücret görme otomatik verilmesin | Değişiklik yok (onay cari · kaydetme ister; ücret görme ayrı izin, kendiliğinden verilmez). | `7a.js` M-9 (955) ve Mİ grubu: onaylayan muhasebe ücret görmeden tutarı sunucudan yazar. | — |

### 6.2 956 ölçümleri (yalnız ilgili testler)

| Takım | Sonuç |
|---|---|
| `7a.js` (taze kur.sh) | **73/0** (955: 58/0; + O-5b/c, Y-16b…d, Mİ-1…10) |
| `7a-ekran.js` (taze kur.sh) | **30/0** (955: 19/0; + D-1e/f/g, S-1…S-4) |
| `m11-geri-al.sh` | **3/0** (M11 gövdeleri değişti; geri-al dosyası değişmedi) |
| `dar-yetki.js` / `s3-yazicilar.js` | **18/0** / **44/0** (yeni işlev yok; gövde değişikliğinden sonra yeniden) |
| birim | `birim-7a-ucret` (+ K grubu: kullanıcı geçişi, gizli onay, satış önerisi NaN) ve ilgili 16 birim temiz |
| senaryolar (hedefli, 38) | 38 AYNI (maliyet / fiyat / ürün kartı / standart / işçilik / bekleyen / kullanıcı / oturum / Tanımlar) |

Tam regresyon yapılmadı (son adayda). Bitiş listesinde kalır: K16, S-3 kalan kontroller (5-K2 / 5-K3 gerçek A1, `fis_bag_coz` /
`fis_iptal_rez` erişilebilirlik, O-B8), son adayda tek temiz kurulum + kabul koşuları + tam regresyon, M11 canlı kurulumu (kapsam dışı).

## 7. 957 (18 Aralık, sürüm 1.744.957 — yalnız yerel)

Kullanıcı (18 Aralık): "Önce maliyet onayı korumasını yeni ürün ekleme yoluna da uygula … Ham cihaz deposundaki sahipli park verisini güvenlik
sınırı olarak kaydet …". Yeni izin / kapsam açılmadı.

### 7.1 Maliyet onayı — yeni ürün (INSERT) yolu

- `m11_urun_ucret_koru` INSERT dalı: yazan `m11_ucret_gorur() and gorebilir('alis')` değilse ve yeni satırın `ek.maliyetOnay`'ı varsa
  (JSON `null` "onay yok" sayılır) **açık ret 42501** ("yeni üründe maliyet onayı oluşturulamaz … Kayıt yapılmadı"). Sessiz atma YOK: istemci
  bu kullanıcıda onay yazmıyor (156 / 157 onay düğmesi kapalı); onay taşıyan bir INSERT ancak doğrudan sunucu denemesi ya da kopyalama
  hatası olabilir, ikisinde de kaydın sessizce onaysız açılması yerine görünür ret seçildi (seçim).
- İstemcide ürünü `maliyetOnay`'la kopyalayan yol yok (aranıp bulundu: `maliyetOnay` yalnız 156 / 157'de).
- Ölçüm (`7a.js`, taze kur.sh, **75/0**): Y-16e olumsuz — stok kullanıcısı doğrudan INSERT (tutarlı onay / maskeli onay) ve `korumali_yaz`
  → 42501, satır yok; Y-16f olumlu — onaysız ve `maliyetOnay: null` yeni ürün açılır, Yönetici (ücret + alış görür) onaylı yeni ürün açar.
  `m11-geri-al.sh` **3/0** (gövde değişti; geri-al dosyası değişmedi).

### 7.2 Güvenlik sınırı — ham cihaz deposundaki sahipli park verisi (kayıt; yeni şifreleme YOK)

- **Ne:** Bekleyen (sunucuya ulaşmamış) bir yazma, oturum başka kullanıcıya geçince silinmez; sahibine bağlı park edilir (v1.556 "Jut" ve
  956 S-1…S-4). Park kaydı tarayıcının yerel deposunda (IndexedDB) **sahibin yazdığı değerle** durur — ör. maaş / ücret, fiyat.
- **Uygulamanın sağladığı:** park kaydı diğer kullanıcıya **gösterilmez**, onun adına **gönderilmez**, onun yazmalarıyla birleştirilmez;
  yalnız sahibi aynı tarayıcıda yeniden girince geri gelir (956 `7a-ekran` S-1…S-4; E-4 K18 park kabulü 944).
- **Sağlanmayan (sınır):** bu **şifrelenmiş saklama değildir**. Aynı tarayıcı profiline erişen biri tarayıcı araçlarıyla (geliştirici
  araçları, profil dosyaları) park kaydındaki değeri okuyabilir. Uygulama içi görünürlük kuralı bir erişim denetimi değil, gösterim kuralıdır.
- **Neden böyle (mevcut kararlar):** çevrimdışı kilit (v1.557) ve Jut (v1.556) bekleyen yazmanın kaybolmamasını şart koşuyor; kaydı silmek
  veri kaybı, başka kullanıcıya göndermek yetki ihlali olurdu. Bu turda yeni şifreleme sistemi açılmadı (kullanıcı kararı).
- **İşletme önlemi (öneri, karar kullanıcının):** paylaşılan cihazda işletim sistemi kullanıcı hesabı / tarayıcı profili ayrımı; bekleyen
  kaydı olan kullanıcının çıkmadan önce kaydı göndermesi (bekleyen sayacı sıfır).
- Kabul kapsamına girmez; "mali gizlilik sağlandı" ya da "7a tamamlandı" anlamına gelmez.

### 7.3 957 ölçümleri

| Takım | Sonuç |
|---|---|
| `7a.js` (taze kur.sh) | **75/0** (+ Y-16e / Y-16f) |
| `m11-geri-al.sh` | **3/0** |
| `./yap.sh` | rc 0 (1.744.957) |
| ekran / dar-yetki / s3 | yeniden koşulmadı — istemci ve işlev listesi değişmedi (yalnız tetikleyici gövdesi) |

Tam regresyon yapılmadı (son adayda).

## 8. 7a kabul dışı sınırlar — somut durum (18 Aralık, son aday 1.744.959 — yalnız yerel)

Kullanıcı (18 Aralık): "'7a kabul dışı sınırlar' ifadesini somutlaştır: kullanıcı değişimi, maliyet çıktısı ve yeniden tahakkuk kontrolleri
956'da tamamlandı. Kapananları yeniden engel listesine koyma; yalnız gerçekten açık maddeler kalsın."

**Kapandı (engel listesinde DEĞİL):**

| Madde | Kapanış | Kanıt |
|---|---|---|
| Aynı tarayıcıda kullanıcı değişimi (bellek, cihaz kopyası, günlük yedek, bekleyen kayıt) | 956 | `7a-ekran` S-1…S-4 (§6.1) |
| Maliyet çıktısında gizli ücretin 0 sayılması; türetilmiş maliyet / kârdan ücret çıkarılması | 956 | `7a-ekran` D-1f / D-1g, `7a.js` O-5b / O-5c, Y-16b…d |
| Maaş fişi iptalinden sonra yeniden tahakkuk; yeniden denemede çift aktif tahakkuk | 956 | `7a.js` Mİ-1…Mİ-10 |
| Yeni ürün (INSERT) yolunda maliyet onayı | 957 | `7a.js` Y-16e / Y-16f (75/0) |
| Ücret görmeyen kullanıcının kendi bekleyen yazmasının bilinmeyen görmeli parkta takılması (955 gerilemesi) | 959 | K22 157/0, 7a-ekran 30/0 (241 §10.11.2) |

**Gerçekten açık olanlar:**

| Madde | Türü | Ne gerekiyor |
|---|---|---|
| M11 gerçek Supabase'de (PostgREST, RLS, Realtime, gerçek JWT) | **gerçek Supabase'de doğrulanacak** | bütün 7a ölçümleri yerel PG + test köprüsünde; canlı kurulum ve orada ölçüm kapsam dışı (ayrı onay) |
| Ham cihaz deposundaki sahipli park verisi | güvenlik sınırı (kayıtlı, §7.2) — pilot engeli DEĞİL (seçim) | şifreli saklama değildir; işletme önlemi kullanıcı kararı |
| Muhasebe rolünün maaş fişini iptal edebilmesi | rol yetkisi ayarı (yeni karar açılmadı) | fikstürde muhasebe `silme` yetkisiz → iptal Yönetici'yle ölçüldü; pilotta muhasebe iptal etmeli ise rol şablonuna silme yetkisi verilir (kullanıcı ayarı, kod değil) |

"7a tamamlandı" ya da "mali gizlilik tamamlandı / sağlandı" DENMEZ; kabul 956'daki ölçülmüş sunucu kapsamı + 957 / 959 eklemeleridir.
