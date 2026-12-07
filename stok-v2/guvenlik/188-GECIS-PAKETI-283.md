# 188 — Aday 1.744.283 son geçiş paketi: sabit commit, kapsam, kurulum dosyaları, geri dönüşler (7 Aralık 2026)

Kullanıcı: "Yeni kapsam eklemeden 283 için kontrollü geçiş hazırlığına geçilsin. Önce canlıdaki Tanımlar/personel çakışması çözülsün,
kullanılan cihazda bekleyen kayıt kalmasın. Maaş tahakkuku bundan önce onaylanmasın. Güncel yedek ve geri dönüş dosyaları doğrulansın.
185'teki kurulum sırası izlensin; ardından tek bir test siparişiyle stok, üretim, sevk, cari, tahsilat ve iptal canlıda karşılaştırılsın.
… Claude şu an yalnız sabit commit, kapsam, kurulum dosyaları ve geri dönüşleri içeren son geçiş paketini hazırlasın. Bu mesaj
birleştirme, etkinleştirme veya canlı SQL kurulumu onayı değildir."

> **ONAY DURUMU: HİÇBİR ADIM ONAYLI DEĞİL.** Aşağıdaki ONAY-1 … ONAY-6'nın her biri ayrı, açık kullanıcı onayı ister. Canlı SQL'i
> kullanıcı SQL Editor'de kendisi çalıştırır; Claude canlıda hiçbir şey çalıştırmaz. "Canlı tamamlandı" ancak §6'daki canlı
> karşılaştırma temiz çıkınca yazılır.

> **GÜNCELLEME (7 Aralık, ikinci tur — kullanıcı: "Canlı mutabakat sorgusunu hazırlasın ve yerelde sınasın … Geçiş sırasında üretim
> teslimi 'az' değil, sıfır olmalı … Yalnız yedek tarihi yeterli değil … Önce Tanımlar çakışması ve bekleyen kayıtlar çözülsün. Şu
> anda birleştirme, yayın veya canlı SQL kurulumu onayı vermiyoruz."):**
> - **Ö7 HAZIR:** `189-canli-mutabakat-salt-okur.sql` (sha `71bdf85c6c8a…`, §3) yazıldı ve YEREL veride sınandı: 11 temiz aşamada
>   0 FARK, bilerek bozulmuş 16 kopyanın her birinde beklenen denetim FARK (34 geçti · 0 kaldı). **Canlıda çalıştırılmadı.**
> - **Sıra:** Ö1 (Tanımlar çakışması) ve Ö3 (bekleyen kayıtlar) her şeyden önce (§4).
> - **Ö8 sıfır işlem:** adım 1'den paketler kurulup doğrulanana kadar planlama, üretim teslimi, sevk ve tahsilat YAPILMAZ (§4, §5).
> - **Ö4 yedek kaydı:** tarih yetmez — tamamlandığı, kapsamı, geri yükleme yolu ve **provanın yapılıp yapılmadığı** yazılır (§4.1).
>   Bugün itibarıyla geri yükleme provası **YAPILMADI**.
> - **Yerel bulgu (§6):** bütün fişleri iptal edilmiş siparişte uygulama "İptal" değil **"Sil" (Çöp Kutusu)** sunar; sipariş ve kalem
>   satırları tablodan çıkar. §6 madde 5 ve 189 buna göre yazıldı.
> - Bu tur `src/` ve HTML'lere DOKUNMADI; sınanan kod yine `92c4ad6` (§1). Yeni dosyalar yalnız salt okur sorgu, test ve sonuçlar.

> **GÜNCELLEME (7 Aralık, üçüncü tur — kullanıcı: "174 + 178 + 180'i ve canlı testini aynı bakım penceresinde tamamlayacak süreyi
> hazırlasın. Gerçek işler test bitene kadar durmalı. … test fişleri hariç gerçek iş fişi sayısı sıfır olmalı. Ayrıca yalnız fiş sayımı,
> fiş oluşturmayan bütün yazmaların durduğunu kanıtlamaz."):**
> - **Tek pencere planı: `191-BAKIM-PENCERESI-283.md`** — P0 iş durur → P1 yedek → P2 190 BAŞLANGIÇ → A1 283 (yalnız test cihazı) →
>   A2 174 → A3 kapı → A4 178 → **A5 180 aynı pencerede** → F (11 aşama, her biri 189) → son salt okurlar → 190 BİTİŞ. Tahmin
>   2 sa 37 dk – 3 sa 50 dk + yedek; ayrılması önerilen 5 sa + yedek. Canlıda ölçülmedi.
> - **Yeni salt okur `190-bakim-penceresi-yazma-denetimi-salt-okur.sql`:** pencere başında ve sonunda `public`'in her tablosunun içerik
>   özeti; test kapsamı dışında tek satır / tek alan değişse FARK. Ayrıca test dışı fiş oluşturma = 0 ve iptal = 0. Yerel sınama 53 / 0
>   (21 bozulmanın hepsi yakalandı; fişsiz yazmalar dahil). Kullanıcının bağımsız kod okumasında bulunan iki eksik (görsel satırında boş
>   durum; izin listesi dışındaki yeni `stk_ayar` alanının yalnız BİLGİ olması) düzeltildi ve ayrı sınandı (`191` §7.1). **Canlıda çalıştırılmadı. 189 ve 190 Claude'un raporudur; kullanıcı
>   bağımsız incelemedi.**
> - Test kartları (müşteri, ürün, hammadde + açılış stoğu, personel) **pencereden önce** açılır (`191` §3.0 T0).
> - B2 ve diğer açık sınırlar AÇIK (§7).

> **GÜNCELLEME (7 Aralık, dördüncü tur):** son kontrol ve tek kontrol listesi **`192-GECIS-KONTROL-LISTESI-283.md`** — dal başı,
> 283 / 284 / 290 ve kurulum dosyalarının sha'ları bu belgeyle EŞİT; main'e göre 0 silinen dosya; `surum.json` değişmiyor. Kullanıcıdan
> istenenler (Ö1, Ö3, Ö4) adım adım; yalnız ONAY-1a (birleştirme, `surum.json` hariç) isteniyor.

Bu belge yeni karar ya da kod getirmez; `185` (sıra), `187` (sınama kapanışı) ve `167` (numaralar) üzerine tek sayfalık uygulama
paketidir. Çelişki olursa sha ve sıra için `185` geçerlidir; bu belge 7 Aralık'ta `185` ile yeniden karşılaştırıldı (§3).

## 1. Sabit kod

| Ne | Değer |
|---|---|
| Sınanan kod (bütün sonuçlar bu commit'le — `187`) | `92c4ad683d7522d9c96c942db3c862d55fa714dc` |
| Paket başı (yalnız belge + sonuç dosyası eklendi; `src/` ve HTML'ler `92c4ad6` ile aynı) | `059bed11f90d32a08584894a026e3ff32ee431ab` ve bu belgenin commit'i |
| Dal / PR | `claude/dort-bolum-kapanis`, #405 (taslak). Yığın: main ← #401 ← #403 ← #404 ← #405; #406 (B2) #405'in üstünde, AYRI |
| main bugün | `6b59fc4`, `surum.json` = 1.744.186 (yayında) |
| Canlı sunucu (kullanıcı beyanı + 184, 6 Aralık) | Paket R 18 (163) kurulu; 174 / 178 / 180 YOK; kapı `min_istemci_surum` = 1.744.186 |

`92c4ad6` → `059bed1` farkı: `DEVAM-NOTU.md`, `167`, `181` (yalnız yorum), `182`, `185`, `187`, `CLAUDE-DORT-KULLANICI-DOGRULAMA.md`
ve `test/inceleme/` sonuç dosyaları. Kaynak kodu ve derlenmiş HTML değişmedi.

## 2. Kapsam

**283 istemcisinin içerdiği (186 → 283, tek yayın):** Planlama bütünlüğü (#401), Proses Planlama (#403), plan kaydı tek işlem (#404;
sunucu eşi 174), dört bölüm kapanışı (#405): rezervasyon tüketimi fişle tek işlem (sunucu eşi 178), cari tutar denetimi uyumu
(sunucu eşi 180), yanıt kaybında dürüst ileti ve aynı işlem kimliğiyle doğrulama (B1, B1-2), açık tamirde emir "Tamamlandı" değil
(G1), işlem tanıma kalıcı iş kimliklerini korur (283). Ara istemciler (217 / 219 / 221 …) ayrı yayımlanmaz (`185` §1).

**Kapsam DIŞI — bu geçişle gelmez, açık kalır:**

| Konu | Durum | Sonuç |
|---|---|---|
| B2-a: geçersiz sipariş bağı yetki muafiyetinden çıkar | #406, sınandı, KURULMADI | Bu geçişte yetki davranışı bugünkü gibi |
| B2-b: geçersiz bağlı kaydın bütünüyle reddi | karar bekliyor | `fis_kes` sahte / başka carinin sipariş bağını bugün reddetmiyor |
| Sunucu `zatenVar` içerik karşılaştırması | öneri, yazılmadı | Aynı istek kimliği yeniden gelirse sunucu içeriğe bakmaz (283 istemcisi kimliği doğru taşır) |
| 179 cihaz sürüm izi | kurulmaz (`185` §1.5) | cihaz kanıtı 181 |
| Gerçek GoTrue / PostgREST davranışı | yerelde sınanmadı (köprü) | ilk kanıt §6'daki canlı karşılaştırma |
| Ambalaj (#93) | bekliyor | — |

Bu açıklar nedeniyle geçiş sonrası için de "geniş kullanıcı grubu için tam güvenli kullanım" denmez (kullanıcı, 7 Aralık).

## 3. Kurulum ve geri dönüş dosyaları — sha256 (7 Aralık'ta depodan yeniden hesaplandı, `185` §2 ile hepsi EŞİT)

| Dosya | Rol | sha256 |
|---|---|---|
| `atolye-erp-v1.744.283.html` | aday | `2f6017e59af6b2b277d38c9de67c84bd3ce462be105fba62d61413de536f95f3` |
| `atolye-erp-v1.744.284.html` | geri dönüş = 221 kodu (174 ister) | `a8c3baa7426cb465d484a073c7d91fb041c19943f4dd0dadeee61a051c2496e5` |
| `atolye-erp-v1.744.290.html` | derin geri dönüş = 186 kodu (174'süz) | `fef6add2238d61c946e8837a960359471d8d484b5f1d95d4511d618611e6ff05` |
| `atolye-erp-v1.744.186.html` | yayındaki (karşılaştırma) | `1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca` |
| `174-plan-kaydi-uygula.sql` | kurulum (adım 2) | `de1c95c26ded759403702c91df3715bce58f782c4fe539694c9e98155f30d9d8` |
| `174-plan-kaydi-geri-al.sql` | geri dönüş | `183b1827208e00fecc4b390601fbfdb1c867dc8ca4483b5b8a926d41e012b317` |
| `178-rezervasyon-tuketim-uygula.sql` | kurulum (adım 4; kapı en az 1.744.256 ister) | `ff7f7c32f377be029e28fc03b3d5cdb617a8c1d6b511e12bca2d36e3c22a8959` |
| `178-rezervasyon-tuketim-geri-al.sql` | geri dönüş | `76e20c03bcd6f02a0700eb1d75d205df161898523fd63698f38f16d6b1379dcf` |
| `180-cari-tutar-denetimi-uygula.sql` | kurulum (adım 5) | `230765f9e01f0924b60b3fd809dd34eaf706ba542532f9579c3d2f23b6834cad` |
| `180-cari-tutar-denetimi-geri-al.sql` | geri dönüş | `59e9421dfbf55b442765d7bd399a192d3e823ecb257abf69724b4f2eb4d20a2a` |
| `184-canli-durum-163-sonrasi-salt-okur.sql` | salt okur (A) | `8b362cfc7b5c9224940d482363dcfc0a9d627b4c89166a7b5789e95cdbe3fe0d` |
| `164-tuketim-hassasiyet-salt-okur.sql` | salt okur | `67f0273ab69cbce52484832cf200919b98cd7c93187bb0abe9b272a05a5d0116` |
| `171-hareketsiz-teslim-salt-okur.sql` | salt okur | `26d33c88b7ebc8582f3ed55ae44f7defa4e690eff1af49f92f1f55a2650d002a` |
| `175-canli-durum-butunluk-salt-okur.sql` | salt okur | `96772e22a844f73e82f690a2420a0e792e99a8725299f67b7b54cd96439d5522` |
| `180-cari-tutar-siniflama-salt-okur.sql` | salt okur | `baf11263e9d33ee6c2f025a77e9551a309c4d0d83e87be3b38b500863083cf95` |
| `181-yayin-oncesi-cihaz-kapi-salt-okur.sql` | salt okur (cihaz / kapı; `esik` elle yazılır) | `a749e8a719e6b8292fcff071d3cd724158d4b4c3b8d6eda817ae8a2b4049dc37` |
| `183-178-sonrasi-rez-iz-salt-okur.sql` | salt okur (178 sonrası) | `0862166bfde1432b623d14bccb9dbac711b76a3602acd63f90e89873e3d97378` |
| `189-canli-mutabakat-salt-okur.sql` | salt okur (adım F; `girdi` elle yazılır — sha DEPODAKİ hâlin, girdi doldurulunca değişir) | `71bdf85c6c8a69d6e6b4f8b9bd55b9c4a4eb909aa35d1802cdef3b28c39d0001` |
| `163-tuketim-hassasiyet-r18-geri-al.sql` | 163'ün geri dönüşü (163 canlıda kurulu; bu geçişte dokunulmaz) | `a86f55c415931bbf13bf5950bcd5e2434f235c5cf69f0ada4ae629bee0ee510d` |

Ek denetim (7 Aralık): bütün SQL dosyalarında `$` yalnız `$$` olarak geçiyor (SQL Editor kuralı). Kurulum anında her dosyanın
sha256'sı bu tabloyla karşılaştırılır; farklıysa kurulmaz.

## 4. Geçişten ÖNCE (hiçbiri yapılmadan adım 1'e geçilmez)

**Sıra (kullanıcı, 7 Aralık):** önce **Ö1** (Tanımlar / personel çakışması) ve **Ö3** (her cihazda bekleyen kayıt 0) çözülür; diğer
ön koşullar bu ikisi bitmeden başlamaz (yedek ve salt okur sorgular çakışmalı / bekleyen veriyle alınırsa geçiş anını temsil etmez).

| # | Ön koşul | Kim / nasıl | Kanıt |
|---|---|---|---|
| Ö1 | **Canlıdaki Tanımlar / personel çakışması çözülür.** "Genel yönetim" personel listesi: bu cihazda 3 kişi (toplam 145.000 ₺), sunucuda 1 kişi maaş 0. "Benimkini uygula" ya da "Sunucudakini al" — doğru olanı kullanıcı bilir | kullanıcı, çakışmayı gösteren cihazda | kırmızı "İnceleme gerekiyor" ve turuncu "Buluta gönderilemeyen kayıt" şeritleri yok; liste başka bir cihazda aynı görünüyor |
| Ö2 | **Maaş tahakkuku (Aralık 2026) Ö1'den ÖNCE onaylanmaz.** Ö1 bittikten sonra, liste doğrulanınca onaylanabilir; geçiş akşamından ayrı tutulması önerilir | kullanıcı | — |
| Ö3 | **Kullanılan her cihazda bekleyen kayıt 0** (`185` §3): turuncu şerit yok, çevrimdışı kilitte bekleyen sayısı yok; ulaşılamayan cihaz için yazılı "devre dışı" kararı | kullanıcı, 181 "1 CİHAZ" listesine göre cihaz cihaz | cihaz listesi + her biri için "bekleyen 0" notu |
| Ö4 | **Güncel veritabanı yedeği, Ö1 ve Ö3'ten SONRA** alınır ve **§4.1'deki yedek kaydı** eksiksiz doldurulur — yalnız tarih yetmez. Uygulamanın kendi "Yedek al"ı cihazın yerel deposuna yazar, görselleri içermez — veritabanı yedeğinin yerine GEÇMEZ | kullanıcı (Claude canlıya ve panele erişmez, yedeği buradan doğrulayamaz) | §4.1 tablosu dolu; prova satırı açıkça "yapıldı (tarih, sonuç)" ya da "YAPILMADI" |
| Ö5 | **Geri dönüş dosyaları doğrulanmış** (§3; 7 Aralık'ta depoda eşit). Pages'e çıktıktan SONRA da sitedeki 283 / 284 / 290 dosyalarının sha'sı yeniden karşılaştırılır (ONAY-1'in ilk yarısı) | Claude depoda (yapıldı) · kullanıcı / Claude sitede (birleştirmeden sonra) | `sha256sum` çıktısı = §3 |
| Ö6 | **Adım A salt okur durum yeniden** (6 Aralık sonucu bayatladı): `184`, `175`, `164`, `171`, `180-…-siniflama`, `181` (eşik 1.744.186) — adres `/project/mqdgucoomgqcvhvgixbl` | kullanıcı, SQL Editor | `185` §4 A satırındaki beklenenler |
| Ö7 | **Canlı mutabakat sorgusu HAZIR** (7 Aralık): `189-canli-mutabakat-salt-okur.sql`, sha `71bdf85c6c8a69d6e6b4f8b9bd55b9c4a4eb909aa35d1802cdef3b28c39d0001`. Tek SELECT, yazmaz; test siparişinin kimliğinden planlanan / üretilen / sevk edilen, hammadde tüketimi, rezervasyon ve iz, cari, kasa, fişsiz / çift ve iptal sonuçlarını satır satır TAMAM / FARK / ÖLÇÜLEMEDİ döker. Beklenenler uygulamadan kopyalanmaz: `girdi` bölümüne test girdileri yazılır, sorgu beklenenleri onlardan türetir. Yerel sınama: `test/inceleme/claude-mutabakat-189-sonuc.txt` (34 geçti · 0 kaldı). **Canlıda henüz çalıştırılmadı** | Claude (yapıldı, yerel) · kullanıcı F'de SQL Editor'de | sonuç dosyası + §3 sha |
| Ö8 | **Sıfır işlem penceresi (kullanıcı, 7 Aralık: "az değil, sıfır") — tek pencere planı ve süreler `191`'de; 180 AYNI pencerede:** adım 1'e başlamadan pencerenin başlangıç saati yazılır; o andan **paketler kurulup doğrulanana kadar** (adım 5'in doğrulaması ve F'nin 189 sonucu temiz) gerçek işlerde **planlama, üretim teslimi, sevk ve tahsilat YAPILMAZ — sıfır**. Bunlara ek olarak Tedarik Planlama, "Üretime gönder", üretim silme ve barkod okutma da yapılmaz. F'de yalnız test siparişi işlenir. Kullanıcı 7 Aralık'ta 180'i aynı pencereye aldı; durdurma test bitip `191` §4 ölçütleri sağlanana kadar sürer. Neden sıfır: 178'den önceki teslim eski yolu kullanır (178'siz zincirde 5 açık denetim); ayrıca pencere içinde gerçek iş olmazsa Ö4 yedeğine dönüş yalnız kurulumu ve test siparişini geri alır | kullanıcı | pencere başlangıç / bitiş saati + pencere sonunda **`190` BİTİŞ**: test dışı oluşturulan fiş 0, iptal edilen fiş 0 VE fiş açmayan yazmalar için her tabloda FARK yok (yalnız fiş sayımı yetmez — `191` §2) |

### 4.1 Ö4 yedek kaydı (adım 1'den önce doldurulur)

| Alan | Yazılacak (kullanıcı) |
|---|---|
| Yedeğin türü ve yeri | Supabase panelindeki günlük yedek / zaman noktasına dönüş (PITR, planda varsa) / kullanıcının aldığı `pg_dump` dosyası — hangisi, nerede duruyor |
| Tamamlandı mı | Yedeğin **bittiği** tarih-saat (başladığı değil) ve panelde tamamlandı durumu; dosyaysa boyutu ve `pg_dump` çıktısının son satırı ("PostgreSQL database dump complete") |
| Ö1 / Ö3'ten sonra mı | Evet olmalı — çakışma ve bekleyen kayıtlar çözülmeden alınan yedek geçiş anını temsil etmez |
| Kapsam | Hangi şemalar: `public` (bütün iş tabloları), `auth` (kullanıcılar), işlevler / tetikleyiciler / politikalar. **Storage'daki dosyalar (görseller):** veritabanı yedeğinin bunları içerdiği varsayılmaz — panelde ayrıca doğrulanır ya da "kapsam dışı" yazılır |
| Geri yükleme yolu | Panelden geri yükleme projenin TAMAMINI o ana döndürür: sonrasındaki bütün yazmalar kaybolur, tek tablo seçilemez (Ö8 sıfır işlem bu yüzden: pencere içinde gerçek iş olmazsa kayıp yalnız kurulum + test siparişi olur). `pg_dump` dosyası ayrı bir projeye / yerel PostgreSQL'e yüklenip satırlar oradan okunabilir; canlıya satır taşımak ayrı karar ve ayrı SQL'dir (otomatik onarım yok) |
| Kim, hangi adımlarla | Kullanıcı; paneldeki adımlar yazılı olarak bu satıra |
| **Geri yükleme provası** | **YAPILMADI** (7 Aralık itibarıyla: hiçbir yedek ne canlıda ne ayrı bir projede geri yüklenip denenmedi; Claude canlıya ve panele erişmez). Prova yapılırsa tarihi, nereye yüklendiği ve sonucu (ör. sipariş / fiş sayıları canlıyla aynı) buraya yazılır. Prova yapılmadan geçilirse karar bu bilinerek verilir; yedeğin geri yüklenebildiği **kanıtlanmış sayılmaz** |

Kod düzeyi geri dönüş (§3: 284 / 290 ve `…-geri-al.sql` dosyaları) yedekten bağımsızdır ve veri silmez; yedek, ancak veri bozulursa
son çaredir.

## 5. Sıra, doğrulama ve geri dönüş (`185` §4'ün özeti — ayrıntı ve tam metin orada)

| Adım | Ne | Doğrulama | Geri dönüş | Onay |
|---|---|---|---|---|
| **1** | PR yığını main'e (`185` §6: #405 tabanı main, tek birleştirme; #401 / #403 / #404 "birleşti" notuyla kapanır; #406 HARİÇ) → Pages'te 283 / 284 / 290 sha kontrolü → AYRI commit'le `surum.json` = `{"surum": "1.744.283", "url": "atolye-erp-v1.744.283.html", …}` | her cihaz 283'e geçer; 181 eşik `'1.744.283'` → EŞİK ALTI 0; Tedarik Planlama "174 kurulu değil … hiçbir şey yazılmadı" der (beklenen) | `surum.json` → **290** (186 kodu, 174'süz). 284 bu adımda işe yaramaz (174 ister). Kapı 186'da | **ONAY-1** |
| **2** | `174-plan-kaydi-uygula.sql` (aynı akşam) | 184 satır 6–7 değişir (beklenen); 175 "1 PAKET"te 174 işlevleri; 184 satır 11 bağsız emir 0; test kalemi planlanır → geri alınır | planlama durdurulur → `surum.json` → 290 → cihazlar 290'da → ancak sonra `174-…-geri-al.sql`. Yalnız istemci sorunu: `surum.json` → 284 | **ONAY-2** |
| **3** | Kapı: `update public.stk_ayar set min_istemci_surum = '1.744.283' where id = 'tekil';` | 184 satır 4 = 1.744.283; 181: eşik altı cihazdan ve "3 BAŞLIKSIZ"dan yeni kayıt yok | `'1.744.186'` (yalnız 178 KURULMADIYSA). 284 ve 290 kapıdan (283) büyük olduğu için istemci geri dönüşü kapıyı indirmeyi gerektirmez | **ONAY-3** |
| **4** | `178-rezervasyon-tuketim-uygula.sql`, mesai dışı | 184 satır 8 damga; `183` İZSİZ TESLİM 0; açık oturum yeniden açılmadan doğru yolu kullanır | `178-…-geri-al.sql` (283 açık oturumda eski yola döner); gerekirse sonra `surum.json` → 284. Kapı 283'te kalır | **ONAY-4** |
| **5** | `180-cari-tutar-denetimi-uygula.sql` (kullanıcı kararı 7 Aralık: aynı pencerede, `191` A5) | `180-…-siniflama` yeniden, kullanıcı gördü; 184 satır 9 damga | `180-…-geri-al.sql`, her an | **ONAY-5** |
| **F** | Tek test siparişiyle canlı karşılaştırma (§6) | §6 | bulguya göre ilgili adımın geri dönüşü; veri onarımı YOK | **ONAY-6** (test kaydı açmak) |

**178'in önemi:** 178 kurulmadan 283 tek başına yeterli değildir — yerel 178'siz zincirde kalan 5 denetim (yazma sırasında tarayıcı
kapanınca rezervasyon tüketimi fişle aynı işlemde yazılmıyor) gerçek bir kurulum sınırıdır; 178 + 180 zincirinde 0. **Adım 1'den
paketler kurulup doğrulanana kadar üretim teslimi SIFIRDIR** — planlama, sevk ve tahsilatla birlikte (Ö8); "az" yoktur. F'de yalnız
test siparişi işlenir.

## 6. Canlı karşılaştırma — tek test siparişi (adım F, `185` §7)

Adı açıkça "TEST" içeren müşteri ve ürünle (adları kullanıcı seçer) bir sipariş. Her adımdan sonra ekran değil **veritabanı satırı**
karşılaştırılır:

Test hazırlığı (önerilen, kullanıcı seçer): yeni bir TEST ürünü (açılış stoğu 0 → mamul toplamı karşılaştırılabilir), yalnız test
için açılmış TEST müşterisi, TRY, **KDV 0**, tek üretim emri, reçetede tek hammadde. Ham sayılar (sipariş adedi, fiyat, reçete m/çift,
işçilik/çift) testten ÖNCE yazılır; bunlar `189`'un `girdi` bölümüne girer.

**Her adımdan sonra `189`:** `girdi` bölümü O ANA KADAR YAPILANLARLA güncellenir (planlanan, teslim edilen ve kaç teslim, sevk edilen ve
kaç sevk, tahsil edilen; yapılan iptaller işaretlenir), SQL Editor'de çalıştırılır. Beklenenleri sorgu bu girdilerden türetir — ekranda
görülen ya da uygulamanın hesapladığı sayı girdiye YAZILMAZ. FARK ya da ÖLÇÜLEMEDİ satırı varsa sonraki adıma geçilmez; karar
kullanıcının (veri onarımı yok). Adım F'den önce bir kez çalıştırılıp "Tüm tablo" satırlarının tabanı `girdi`ye yazılır.

1. **Sipariş** (1 kalem, 2 beden) → **planlama** → üretim emri → iş verme.
2. **Kısmi teslim** → stok hareketi + rezervasyon tüketimi aynı fişte (178 yolu); kalan teslim → emir tamam.
3. **Sevk** (kısmi, sonra kalan) → karşılanan = sevk; stok düşer.
4. **Cari** borç = satış fişi tutarı (180 kuralı) → **tahsilat** → kasa.
5. **İptal zinciri:** tahsilat iptal → sevk iptal → teslim geri al → plan geri al → sipariş iptal. Her toplam başlangıca döner; iptal
   edilen fişler ve satırları silinmez (`iptal` işaretli kalır). **Yerel bulgu (7 Aralık, ekranla):** bu sırayla gidildiğinde son adımda
   siparişin geçerli fişi kalmadığı için uygulama "İptal" değil **"Sil — Çöp Kutusu'ndan geri alınabilir"** sunar; `siparisler` ve
   `siparis_kalemleri` satırları tablodan çıkar, kayıt `cop`'ta kalır. `189` siparişi tabloda bulamazsa Çöp Kutusu'nda arar ve
   "siparişin yeri = çöp" bekler (satır 4). Bu mevcut uygulama davranışıdır, 283 ile gelmedi; test siparişinin çöpte kalması da
   kullanıcı kararıdır (ONAY-6).
6. Son: `175`, `171`, `183`, `180-…-siniflama`, `181` yeniden — temiz.

Karşılaştırma sorgusu (Ö7) artık hazır ve yerelde sınanmış; canlıda ilk kez F'de, kullanıcı tarafından çalıştırılır. Test fişleri canlıda
kalır (silinmez, iptal işaretli), sipariş Çöp Kutusu'nda kalır; bu kullanıcının bilerek verdiği karar olmalıdır (ONAY-6).

**189'un yerel sınaması** (`test/inceleme/claude-mutabakat-189.js`, sonuç `…-sonuc.txt`, zincir `…-zincir.txt`): ekranla kurulmuş yerel
zincir (şablon pk247c180 = 283 sunucusu + 178 + 180, istemci 283) — S1 planlama, S2 İşi Ver (malzeme elle 3 m), S3 teslim 4, S4 teslim 2,
S5 sevk 4, S6 tahsilat 300, I1 tahsilat iptal, I2 sevk iptal, I3 iki teslim geri, I4 emir sil, I5 sipariş sil (çöp). Zincirin kendi
ölçümü 380 + 169 geçti (I5 beklentisi düzeltildikten sonra 0 kaldı). 189: 11 aşamanın hepsinde 0 FARK / 0 ÖLÇÜLEMEDİ; 16 bozulma (eksik
giriş hareketi, çift cari, fişsiz kasa, fişsiz cari, yanlış tüketilen, iptal fişinde geçerli satır, istek kimliksiz ikinci satış fişi,
silinmiş kasa satırı, satırı silinmiş iptal fişi, yanlış karşılanan, test dışı fişle mamul girişi, eksik işçilik, iptal tahsilatta geçerli
kasa, kayıp iz iptali, çift hammadde satırı, silinmiş emrin kalan rezervasyonu) — **her biri** beklenen satırda FARK. Girdisiz dosya,
olmayan sipariş no ve aynı numaralı iki sipariş hiçbir satırda TAMAM demez. Sorgu `begin transaction read only` içinde koşar.
Yerelde **yapısal olarak yazılamayan** bozulmalar (canlı şema aynıysa canlıda da olamaz): fişsiz stok hareketi (`fis_id` NOT NULL +
yabancı anahtar), aynı istekle iki fiş (tekil kısıt), stok kırpma (`stk_stok` görünüm).
**Sınırlar:** yerel veri GoTrue / PostgREST yerine köprüyle yazıldı; canlıdaki gerçek satır biçimi farklıysa 189 ÖLÇÜLEMEDİ ya da FARK
verir (sessiz TAMAM değil). Sorgu ekranı değil satırları karşılaştırır.

## 7. Geçiş sonrası söylenebilecek / söylenemeyecek

- Söylenebilir (F temizse): "283 + 174 + 178 + 180 canlıda kurulu; tek test siparişi zinciri canlı veritabanında tutarlı."
- Söylenemez: "tam güvenli kullanım" (B2-a / B2-b açık, sunucu `zatenVar` önerisi uygulanmadı, gerçek GoTrue / PostgREST davranışı
  yalnız tek test zinciriyle görüldü).
