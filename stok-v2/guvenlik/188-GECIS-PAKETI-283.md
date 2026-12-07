# 188 — Aday 1.744.283 son geçiş paketi: sabit commit, kapsam, kurulum dosyaları, geri dönüşler (7 Aralık 2026)

Kullanıcı: "Yeni kapsam eklemeden 283 için kontrollü geçiş hazırlığına geçilsin. Önce canlıdaki Tanımlar/personel çakışması çözülsün,
kullanılan cihazda bekleyen kayıt kalmasın. Maaş tahakkuku bundan önce onaylanmasın. Güncel yedek ve geri dönüş dosyaları doğrulansın.
185'teki kurulum sırası izlensin; ardından tek bir test siparişiyle stok, üretim, sevk, cari, tahsilat ve iptal canlıda karşılaştırılsın.
… Claude şu an yalnız sabit commit, kapsam, kurulum dosyaları ve geri dönüşleri içeren son geçiş paketini hazırlasın. Bu mesaj
birleştirme, etkinleştirme veya canlı SQL kurulumu onayı değildir."

> **ONAY DURUMU: HİÇBİR ADIM ONAYLI DEĞİL.** Aşağıdaki ONAY-1 … ONAY-6'nın her biri ayrı, açık kullanıcı onayı ister. Canlı SQL'i
> kullanıcı SQL Editor'de kendisi çalıştırır; Claude canlıda hiçbir şey çalıştırmaz. "Canlı tamamlandı" ancak §6'daki canlı
> karşılaştırma temiz çıkınca yazılır.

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
| `163-tuketim-hassasiyet-r18-geri-al.sql` | 163'ün geri dönüşü (163 canlıda kurulu; bu geçişte dokunulmaz) | `a86f55c415931bbf13bf5950bcd5e2434f235c5cf69f0ada4ae629bee0ee510d` |

Ek denetim (7 Aralık): bütün SQL dosyalarında `$` yalnız `$$` olarak geçiyor (SQL Editor kuralı). Kurulum anında her dosyanın
sha256'sı bu tabloyla karşılaştırılır; farklıysa kurulmaz.

## 4. Geçişten ÖNCE (hiçbiri yapılmadan adım 1'e geçilmez)

| # | Ön koşul | Kim / nasıl | Kanıt |
|---|---|---|---|
| Ö1 | **Canlıdaki Tanımlar / personel çakışması çözülür.** "Genel yönetim" personel listesi: bu cihazda 3 kişi (toplam 145.000 ₺), sunucuda 1 kişi maaş 0. "Benimkini uygula" ya da "Sunucudakini al" — doğru olanı kullanıcı bilir | kullanıcı, çakışmayı gösteren cihazda | kırmızı "İnceleme gerekiyor" ve turuncu "Buluta gönderilemeyen kayıt" şeritleri yok; liste başka bir cihazda aynı görünüyor |
| Ö2 | **Maaş tahakkuku (Aralık 2026) Ö1'den ÖNCE onaylanmaz.** Ö1 bittikten sonra, liste doğrulanınca onaylanabilir; geçiş akşamından ayrı tutulması önerilir | kullanıcı | — |
| Ö3 | **Kullanılan her cihazda bekleyen kayıt 0** (`185` §3): turuncu şerit yok, çevrimdışı kilitte bekleyen sayısı yok; ulaşılamayan cihaz için yazılı "devre dışı" kararı | kullanıcı, 181 "1 CİHAZ" listesine göre cihaz cihaz | cihaz listesi + her biri için "bekleyen 0" notu |
| Ö4 | **Güncel veritabanı yedeği** alınır ve tarihi kaydedilir (Supabase panelinde Database → Backups'ta son yedeğin tarihi; planda yoksa kullanıcının seçtiği dışa aktarım). Uygulamanın kendi "Yedek al"ı cihazın yerel deposuna yazar, görselleri içermez — veritabanı yedeğinin yerine GEÇMEZ | kullanıcı (Claude canlıya erişmez, yedeğin varlığını buradan doğrulayamaz) | yedek tarihi / dosyası, adım 1'den önce |
| Ö5 | **Geri dönüş dosyaları doğrulanmış** (§3; 7 Aralık'ta depoda eşit). Pages'e çıktıktan SONRA da sitedeki 283 / 284 / 290 dosyalarının sha'sı yeniden karşılaştırılır (ONAY-1'in ilk yarısı) | Claude depoda (yapıldı) · kullanıcı / Claude sitede (birleştirmeden sonra) | `sha256sum` çıktısı = §3 |
| Ö6 | **Adım A salt okur durum yeniden** (6 Aralık sonucu bayatladı): `184`, `175`, `164`, `171`, `180-…-siniflama`, `181` (eşik 1.744.186) — adres `/project/mqdgucoomgqcvhvgixbl` | kullanıcı, SQL Editor | `185` §4 A satırındaki beklenenler |
| Ö7 | **Canlı mutabakat sorgusu HAZIR DEĞİL** (`185` §7.3 "HAZIRLANACAK"). Adım 1–5 için gerekmez; **adım F'den önce** yazılıp yerel zincir kopyasında sınanması gerekir. Bu pakette yazılmadı (yeni kapsam açılmadı); ayrı onayla hazırlanır | Claude (onay verilirse) | — |
| Ö8 | Mesai dışı pencere; geçiş süresince Tedarik Planlama, "Üretime gönder", üretim silme ve barkod okutma yapılmaz | kullanıcı | — |

## 5. Sıra, doğrulama ve geri dönüş (`185` §4'ün özeti — ayrıntı ve tam metin orada)

| Adım | Ne | Doğrulama | Geri dönüş | Onay |
|---|---|---|---|---|
| **1** | PR yığını main'e (`185` §6: #405 tabanı main, tek birleştirme; #401 / #403 / #404 "birleşti" notuyla kapanır; #406 HARİÇ) → Pages'te 283 / 284 / 290 sha kontrolü → AYRI commit'le `surum.json` = `{"surum": "1.744.283", "url": "atolye-erp-v1.744.283.html", …}` | her cihaz 283'e geçer; 181 eşik `'1.744.283'` → EŞİK ALTI 0; Tedarik Planlama "174 kurulu değil … hiçbir şey yazılmadı" der (beklenen) | `surum.json` → **290** (186 kodu, 174'süz). 284 bu adımda işe yaramaz (174 ister). Kapı 186'da | **ONAY-1** |
| **2** | `174-plan-kaydi-uygula.sql` (aynı akşam) | 184 satır 6–7 değişir (beklenen); 175 "1 PAKET"te 174 işlevleri; 184 satır 11 bağsız emir 0; test kalemi planlanır → geri alınır | planlama durdurulur → `surum.json` → 290 → cihazlar 290'da → ancak sonra `174-…-geri-al.sql`. Yalnız istemci sorunu: `surum.json` → 284 | **ONAY-2** |
| **3** | Kapı: `update public.stk_ayar set min_istemci_surum = '1.744.283' where id = 'tekil';` | 184 satır 4 = 1.744.283; 181: eşik altı cihazdan ve "3 BAŞLIKSIZ"dan yeni kayıt yok | `'1.744.186'` (yalnız 178 KURULMADIYSA). 284 ve 290 kapıdan (283) büyük olduğu için istemci geri dönüşü kapıyı indirmeyi gerektirmez | **ONAY-3** |
| **4** | `178-rezervasyon-tuketim-uygula.sql`, mesai dışı | 184 satır 8 damga; `183` İZSİZ TESLİM 0; açık oturum yeniden açılmadan doğru yolu kullanır | `178-…-geri-al.sql` (283 açık oturumda eski yola döner); gerekirse sonra `surum.json` → 284. Kapı 283'te kalır | **ONAY-4** |
| **5** | `180-cari-tutar-denetimi-uygula.sql` (ayrı gün olabilir) | `180-…-siniflama` yeniden, kullanıcı gördü; 184 satır 9 damga | `180-…-geri-al.sql`, her an | **ONAY-5** |
| **F** | Tek test siparişiyle canlı karşılaştırma (§6) | §6 | bulguya göre ilgili adımın geri dönüşü; veri onarımı YOK | **ONAY-6** (test kaydı açmak) |

**178'in önemi:** 178 kurulmadan 283 tek başına yeterli değildir — yerel 178'siz zincirde kalan 5 denetim (yazma sırasında tarayıcı
kapanınca rezervasyon tüketimi fişle aynı işlemde yazılmıyor) gerçek bir kurulum sınırıdır; 178 + 180 zincirinde 0. Adım 1 ile 4
arası mümkün olduğunca kısa tutulur ve bu aralıkta üretim teslimi az / hiç yapılmaz.

## 6. Canlı karşılaştırma — tek test siparişi (adım F, `185` §7)

Adı açıkça "TEST" içeren müşteri ve ürünle (adları kullanıcı seçer) bir sipariş. Her adımdan sonra ekran değil **veritabanı satırı**
karşılaştırılır:

1. **Sipariş** (1 kalem, 2 beden) → **planlama** → üretim emri → iş verme.
2. **Kısmi teslim** → stok hareketi + rezervasyon tüketimi aynı fişte (178 yolu); kalan teslim → emir tamam.
3. **Sevk** (kısmi, sonra kalan) → karşılanan = sevk; stok düşer.
4. **Cari** borç = satış fişi tutarı (180 kuralı) → **tahsilat** → kasa.
5. **İptal zinciri:** tahsilat iptal → sevk iptal → teslim geri al → plan geri al → sipariş iptal. Her toplam başlangıca döner, iptal
   satırları silinmez (`iptal` işaretli kalır).
6. Son: `175`, `171`, `183`, `180-…-siniflama`, `181` yeniden — temiz.

Karşılaştırma sorgusu (Ö7) hazır olmadan F başlatılmaz. Test kayıtları canlıda kalır (silinmez, iptal işaretli); bu kullanıcının bilerek
verdiği karar olmalıdır (ONAY-6).

## 7. Geçiş sonrası söylenebilecek / söylenemeyecek

- Söylenebilir (F temizse): "283 + 174 + 178 + 180 canlıda kurulu; tek test siparişi zinciri canlı veritabanında tutarlı."
- Söylenemez: "tam güvenli kullanım" (B2-a / B2-b açık, sunucu `zatenVar` önerisi uygulanmadı, gerçek GoTrue / PostgREST davranışı
  yalnız tek test zinciriyle görüldü).
