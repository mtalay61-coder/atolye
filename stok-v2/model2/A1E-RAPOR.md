# A1-E — Yeni stok modeli ekranları: uygulama ve sınama raporu (12 Aralık)

**Kapsam:** Yalnız yerel uygulama dalı `claude/model2-yerel`. Canlı, deneme projesi, `main`, `surum.json` ve yayın kapsam dışında. Hiçbirine dokunulmadı.
Sayım (SAY) ekranı bu aşamada yok; kullanıcı kararıyla açılışla birlikte ayrı akış olarak hazırlanacak. Bu raporda sonraki aşamalara geçilmedi.

## 1. Ne yapıldı

### Sunucu eki (M1-temel.sql, önceki commit `14d3547`)
- Dört salt okur görünüm eklendi: `stk2_varyant_v`, `stk2_fis_v`, `stk2_hareket_v`, `stk2_fis_kullanim_v`.
  - Yalnız `authenticated` rolüne SELECT hakkı verildi.
  - Görünümler yazılamaz: birleştirmeli oldukları için PostgreSQL yapısal olarak reddeder (55000); ayrıca hak da verilmedi.
  - Mali alan yok: fiyat, maliyet, tutar ve maliyet durumu alınmadı. Kişi alanı da yok (oluşturan, iptal eden).
- Ret iletileri artık kimlik yerine ad gösteriyor (iç işlev `stk2_ad`).
  - Hata kodları aynı kaldı.
  - Ad yalnız ileti metninde kullanılıyor; işlem mantığı adla karar vermiyor.
- Fiş satırı isteğe bağlı `urun_id` taşıyabiliyor. Varyant o ürüne ait değilse sunucu **M2040** ile reddediyor.
- Sunucu sınaması `a1-sinama.js`: **180 ✓ / 0 ✗** (EKRAN grubu EK-1…EK-12 dahil). Bu turda SQL değişmedi.

### İstemci (yerel sürüm 1.744.900 — yayınlanmayacak numara)
- **`src/158-stk2-ekran.jsx`** yeni modül: Depo › **Stok (yeni model)**. Dört sekmesi var:
  - **Yeni fiş:** Giriş / Çıkış / Transfer.
    - Ürün seçilince renk × ölçü matrisi sunucudaki kimliklerden kurulur.
    - Birim listesinde yalnız ana birim ve o işlem için izinli birimler çıkar.
    - "Şimdi → sonra" bakiye önizlemesi gösterilir.
  - **Fişler:** liste, ayrıntı, kullanım bilgisi ("bu girişi şu fişler kullandı"), bütün fişi geri alma.
  - **Depo bakiyesi:** yalnız sunucu görünümünden okunur; ekran kendisi toplama yapmaz.
  - **Tanımlar:** depo, birim, genel dönüşüm, neden, ürün stok ayarı ve izinli birimler.
- **`src/030-supabase.jsx`:**
  - `M20nn` kodlu retler ve stk2 çağrılarındaki 42501, "sunucu metni + [kod]" olarak gösterilir.
  - `stk2_fis_yaz` / `stk2_geri_al` kilitlenme (40P01/40001) yeniden deneme listesine eklendi.
  - Mevcut KR ve 42501 yolları değişmedi.
- **`src/100-app.jsx`:**
  - Menü öğesi yalnız model kurulu bir veritabanında ve stok görüntüleme yetkisiyle görünür.
  - Kurulu olup olmadığını sessiz bir yoklama anlar: düz fetch kullanır, bağlantı durumuna ve çevrimdışı kilide dokunmaz.
  - Model kurulu değilse (canlıda ve diğer kopyalarda) menü bugünküyle aynıdır.
  - Modül yalnız açıkken kuruludur; kapalıyken hiç istek atmaz.

### Planlanan yerden sapma (gerekçeli)
222 tanımları Tanımlar ekranına, ürün stok ayarını ise ürün kartına koyuyordu. Bunun yerine hepsi tek modülde, kendi sekmesinde.
- **Gerekçe:** 130 / 160 ve menü altın çıktılarına dokunmamak.
- **Gerekçe:** model kurulu değilken uygulamanın tümüyle bugünkü gibi kalması.
- Yerleşim geçiş sırasında yeniden düşünülebilir.

## 2. Kullanıcı kurallarının karşılığı

| Kural | Uygulama | Sınama |
|---|---|---|
| Seçimler kimlik taşır, kesin `varyant_id` sunucudan | Matris `stk2_varyant_v`'den kimlikle kurulur. Ekran varyant üretmez, ad eşlemesi yapmaz. Her satır `varyant_id` ve `urun_id` taşır | E1-1, E1-5, E1-7 |
| Belirsiz / bulunamayan eşleşmede kayıt durur | Aynı ad + aynı kodlu renk ya da ölçü "ayırt edilemiyor" diye girilemez. Kaydetmeden önce varyantlar yeniden okunur; yok, pasif ya da başka ürüne aitse kayıt durur. Sunucu ayrıca M2040 verir | E1-4, E1-6, E1-7 |
| Görünümler yazılamaz, okuma açıkça verilmiş, mali alan yok | Bkz. sunucu eki | EK-1…EK-5 (a1-sinama) |
| Ret iletisinde ad + kod; ad değişikliği mantığı etkilemez | Sunucu metni + `[M20nn]` / `[42501]` kalıcı kutuda (toast değil) | E2-6, E4-1, E4-4, E1-7 |
| Belirsiz fişte form + istek kimliği korunur, yenilemede güvenle doğrulanır, yeni kimlikle tekrar yok | Ayrıntısı aşağıda | E3-a1…E3-c2 |
| "Şimdi → sonra" yalnız önizleme | "önizleme" diye etiketli. Eksi görünse de gönderim engellenmez; karar sunucunun | E4-2 |

Belirsiz işlemin ayrıntısı:
- Gövde ve istek kimliği **gönderimden önce** tarayıcıya yazılır (`stk2:belirsiz`).
- Yanıt gelmezse form kilitlenir. Kaydet kapanır ve yeni işlem yapılamaz.
- Yalnız iki çıkış vardır:
  - **Durumu doğrula:** salt okur, istek kimliğiyle arar.
  - **Aynı işlemi yeniden gönder:** aynı kimlik ve aynı gövdeyle gider; sunucu ikinci fiş açmaz.
- Sayfa yenilenince kayıt geri gelir ve kendiliğinden doğrulanır.
- İletiler iki durumu ayırır: "Bulunamadı" "ulaşmadı" demek değildir. İleti "şu an görünmüyor" der.

## 3. İstenen dört durumun sınaması (gerçek PostgreSQL + Chromium)

Kurulum ve çıktı:
- `test/model2/a1e-ekran.js`, den210 kopyası üzerinde koşar: M1 kurulur, sahip rolüyle dönem D1 açılır, kopya sonda silinir.
- Sonuç: **37 ✓ / 0 ✗**.
- Ham çıktı: `test/model2/cikti/a1e-ekran.txt`.

**E1 — kimlik değişmeden ad değişikliği**
- Form açıkken sunucuda iki ad değişti: renk "Siyah" → "Kara (yeni ad)" ve depo "Ana depo" → "Merkez depo".
- Kayıt aynı varyant ve depo kimliğine yazıldı (E1-1).
- Bakiye ekranı ve fiş ayrıntısı yeni adları gösteriyor (E1-2, E1-3).
- İkiz renk (aynı ad, aynı boş kod): iki satır da girilemedi (E1-4).
- İkize kod verilince ("IKZ") iki satır ayrı etiketle açıldı. Girilen miktar ikiz varyanta yazıldı, Siyah değişmedi (E1-5).
- Seçilen varyant kayıttan hemen önce pasifleşti: kayıt durdu, fiş yazılmadı (E1-6).
- Sunucu, başka ürünün varyantına M2040 verdi (E1-7).
- Ondalık hesap: 350 g × 0,001 = **0,35 kg** kesin yazıldı (E1-8). Kayan noktayla 0,35000000000000003 çıkar ve sunucu M2055 ile reddederdi.

**E2 — yetkisiz erişim**
- Yalnız görüntüleme yetkili kullanıcı:
  - Kaydet, geri al ve tanım düğmelerini görmedi (E2-1…E2-3).
  - Arayüzü atlayıp doğrudan çağırınca fiş, depo ve geri almada 42501 aldı. Görünüme yazma da reddedildi. Fiş sayısı değişmedi (E2-4).
- Bayat ekran: düğme görünürken yetki sunucuda kaldırıldı. Ekranda sunucu metni + `[42501]` göründü, fiş yazılmadı, form korundu (E2-6).
- Silme yetkisi olmayan kullanıcı "Geri al" düğmesini görmedi (E2-7).

**E3 — bağlantı kesilmesi ve yenileme**
- **(a) Yanıt kaybı:** sunucu işledi, yanıt düştü.
  - Ekran "sonuç belirsiz" dedi ve form kilitlendi.
  - 4 gönderim denemesi aynı gövdeyle gitti; sunucuda **tek fiş** var.
  - Doğrulama okuması da düşünce ekran "hâlâ belirsiz" dedi ve kayıt silinmedi.
  - Yenilemeden sonra kendiliğinden "YAZILMIŞ" doğrulandı ve form temizlendi (E3-a1…a5).
- **(b) İstek hiç ulaşmadı:**
  - Ekran "belirsiz" dedi ("ulaşmadı" demedi).
  - Yenilemeden sonra aynı kimlik ve aynı form geri geldi; ileti "şu an görünmüyor", Kaydet kapalıydı.
  - "Aynı işlemi yeniden gönder" aynı gövdeyle gitti → tek fiş.
  - Aynı gövde bir kez daha gönderilince saklı sonuç döndü ve fiş sayısı değişmedi (E3-b1…b4).
- **(c) Geri almada yanıt kaybı:** yenilemeden sonra "GERİ ALINMIŞ" doğrulandı ve bakiye geri döndü (E3-c1, c2).
- Denetim temiz (E3-d).

**E4 — iki cihaz aynı stok**
- **Sırayla:** iki cihaz da 5'in tamamını çıkarmak istedi. Biri yazdı, öteki `[M2060]` aldı; iletide depo adı ve diğer depolar da yazıyor. Bakiye 0 kaldı (E4-1).
- **Önizleme:** iki cihaz da gönderimden önce "5 → 0" gördü. Retten sonra B'nin önizlemesi sunucunun güncel bakiyesine döndü ("0 → -5", kırmızı uyarı) (E4-2).
- **Aynı anda:** stok 3, iki cihaz 2'şer çıkardı. Tam biri yazdı, öteki M2060 aldı; bakiye 1 (E4-3).
- **Transfer:** 1 koli = 12 adet; kaynakta 1 adet var → M2060 ve hiçbir şey yazılmadı. 1 adetlik transfer yazıldı (E4-4, E4-5).
- Eksi bakiye yok, denetim temiz, sayfa hatası yok (E4-6, E4-7).

## 4. Sınamanın bulduğu ve düzeltilen iki ekran hatası
1. **Ad değişikliğinden sonra depo listesi bayattı.** Seçim listesi modül açıldığındaki adlarla kalıyordu.
   - Düzeltme: tanımlar artık her sekme değişiminde ve her kesin işlemden sonra yeniden okunuyor.
2. **Çift kayıt riski (önemli).** Belirsiz fiş yenilemeden sonra "YAZILMIŞ" diye doğrulanınca, geri yüklenmiş satırlar formda kalıyor ve Kaydet açılıyordu.
   - Sonuç: aynı fiş **yeni kimlikle** ikinci kez yazılabilirdi.
   - Düzeltme: doğrulama ya da yeniden gönderim kesinleşince form temizleniyor.
   - Sınama: E3-a5 ve E3-b3.

## 5. Bilinen sınırlar / açık noktalar (karar istemiyor, bilgi)
- **Fiş numarası boşlukları:** numaralar sıradan (sequence) alınıyor. Reddedilen yazma numara tüketebiliyor; sınamada 6 → 9 → 12 görüldü. Fiş numaraları boşluksuz değil, yalnız tekil. Muhasebe açısından boşluksuz numara gerekirse ayrı karar konusu.
- **Tanım yazmaları:** depo, birim ve neden işlevleri istek kimliği taşımıyor. Ağ hatasında ekran "sonuç belirsiz — listeyi yenileyip bakın" diyor. Kimlikli tekrar güvenliği yalnız fiş ve geri almada var.
- **Durdurma ekranı yok:** stok yazma durdurma (Yönetici) bu aşamada ekrana konmadı. Durdurulmuşsa şerit gösteriliyor ve sunucu M2002 veriyor.
- **İki cihaz sınaması:** aynı süreçte iki tarayıcıyla yapıldı. Başka hiçbir tarayıcı koşusu aynı anda çalışmadı.
- **Sürüm numarası:** 1.744.900, yalnız yerel daldır. `main`'deki sürüm sırasına girmez ve `surum.json` güncellenmedi.

## 6. Doğrulama özeti
- `./yap.sh`: tüm denetimler temiz, derleme OK.
- `a1-sinama.js`: 180 ✓ / 0 ✗. SQL bu turda değişmedi; ölçüm önceki commit'ten.
- `a1e-ekran.js`: 37 ✓ / 0 ✗.
- `./test/kosu.sh` (KOSU_IS=6): birim testleri tamam, **285 tarayıcı senaryosunun tümü AYNI** (menü altınları dahil — model kurulu olmayan veritabanında uygulama değişmedi).
