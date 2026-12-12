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
- ~~**Tanım yazmaları:** ağ hatasında ekran "sonuç belirsiz — listeyi yenileyip bakın" diyordu.~~ **Kapandı (§7.1):** sonucu belirsiz tanım işlemi saklanıyor, bütün tanım düğmeleri kilitleniyor, yenilemeden sonra sunucudan doğrulanıyor; çift kayıt üretmediği sınandı (E5).
- **Durdurma ekranı yok:** stok yazma durdurma (Yönetici) bu aşamada ekrana konmadı. Durdurulmuşsa şerit gösteriliyor ve sunucu M2002 veriyor.
- **İki cihaz sınaması:** aynı süreçte iki tarayıcıyla yapıldı. Başka hiçbir tarayıcı koşusu aynı anda çalışmadı.
- **Sürüm numarası:** 1.744.900, yalnız yerel sınama numarasıdır. Kanıtı §7.2.

## 6. Doğrulama özeti
- `./yap.sh`: tüm denetimler temiz, derleme OK.
- `a1-sinama.js`: 180 ✓ / 0 ✗. SQL bu turda değişmedi; ölçüm önceki commit'ten.
- `a1e-ekran.js`: 37 ✓ / 0 ✗.
- `./test/kosu.sh` (KOSU_IS=6): birim testleri tamam, **285 tarayıcı senaryosunun tümü AYNI** (menü altınları dahil — model kurulu olmayan veritabanında uygulama değişmedi).

(İlk sürümdeki özet. Kapanış ölçümleri §7.4'te.)

## 7. Kapanış (12 Aralık, kullanıcının üç noktası)

Kullanıcı: "Bu üç noktayı kontrol edip yalnız gereken düzeltmeleri ve ilgili sınamaları yap. Tek modülde toplama yerelde kabul edilebilir;
nihai ekran yerleşimi henüz kesinleşmiş sayılmasın. … Fiş numarası boşlukları ise tek başına stok doğruluğu hatası değil; bu aşamayı onun
için genişletmeyelim." — Bu bölüm yalnız bu üç noktayı kapatır. Fiş numarası boşluklarına dokunulmadı (§5'teki bilgi notu olarak kalır).
Ekranların tek "Stok (yeni model)" modülünde toplanması **yalnız yerel sınama düzeni**dir; nihai yerleşim kesinleşmiş sayılmaz.

### 7.1 Tanım kayıtlarında bağlantı kaybı — düzeltildi

**Sorun:** depo / birim / neden ekleme gibi tanım yazmalarında yanıt kaybolunca ekran yalnız "listeyi yenileyip bakın" diyordu; kullanıcı
aynı işlemi hemen yeniden yapabilirdi. Ayrıca istemcinin kendi otomatik yeniden denemesi (yazmalarda ağ hatasında tekrar gönderir), ilk
denemesi işlenmiş ama yanıtı kaybolmuşsa, ikinci denemede sunucudan "aynı adla kayıt var" alıyor ve ekran bunu **"kaydedilmedi"** diye
gösteriyordu — kayıt aslında yapılmıştı.

**Neden istek kimliği tablosu eklenmedi (teknik karar):** tanım işlemlerinin her biri sunucuda zaten tekrar güvenli:
- ekleme işlevleri (depo, birim, neden) aktif adlar arasında tekillik dizinine dayanır: aynı ad ikinci kez eklenemez, kodlu ret verir
  (depo M2035, birim M2048, neden **M2018 — bu turda eklendi**; önceden neden eklemede bu durum kodsuz tekillik hatasıydı);
- silme, olmayan kayıtta M2031 verir;
- aktiflik, ad değişikliği, dönüşüm, ürün stok ayarı ve ürün birimi "değeri şuna ayarla" işlemleridir (aynı gövde iki kez = bir kez).
Bu yüzden belirsizlik çözümü "aynı işlem sunucuda görünüyor mu?" sorusuyla, istek kimliksiz yapılabilir; fişlerdeki istek kimliği defteri
burada gerekmiyor.

> **Daraltma (12 Aralık, kullanıcı):** "Aynı ad açılamıyor, dolayısıyla tekrar güvenli" her işlem için yeterli değil. Tekillik yalnız
> eklemede **çift kaydı** önler; sunucudaki bir durumun **bu işlemin sonucu** olduğunu kanıtlamaz. Bu yüzden:
> - **Ekleme:** aynı adlı yeni kaydın **içeriği** de karşılaştırılır (depo: açıklama; birim: kısa ad; neden: türler). İçerik aynıysa
>   "TAMAMLANMIŞ" der ama aynı içeriği aynı anda başka bir cihaz eklemişse bunun ayırt edilemeyeceğini iletide açıkça yazar. İçerik
>   farklıysa "Kaydedilmedi — bu işlemin sonucu DEĞİL" der (tekillik yüzünden bu işlem kayıt açmış olamaz).
> - **Düzenleme, silme, aktiflik, dönüşüm, ürün ayarları:** sunucudaki değer istenen değere eşitse ekran **"tamamlandı" DEMEZ**: "istenen
>   durum var; bu işlemle mi başka cihazın değişikliğiyle mi olduğu AYIRT EDİLEMEZ; işlem yeniden gönderilmedi, güncel değeri kontrol
>   edin" der. Eşit değilse "görünmüyor — ulaşmamış, işleniyor ya da başka cihaz sonradan değiştirmiş olabilir" der.
> - Bu bir **sınırdır, kapatılmış değildir:** tanım işlevleri istek kimliği taşımadığı sürece "kimin yaptığı" sunucudan okunamaz. Tam
>   ayrım gerekirse tanım yazmalarına da fişlerdeki gibi istek kimliği defteri eklenmesi gerekir (bu turda yapılmadı, kapsam dışı).

**İstemcideki düzeltme (`src/158-stk2-ekran.jsx`):**
- Her tanım yazması göndermeden ÖNCE tarayıcıya (`stk2:tanim-belirsiz`) yazılır: işlem, gövde, ekleme ise o andaki aynı adlı aktif kayıt
  kimlikleri (`onceki`), zaman. Başarı ya da kesin ret bu kaydı siler.
- Yanıt gelmezse (ağ hatası / ağ geçidi) kayıt kalır: "Sonuç belirsiz" paneli açılır ve **bütün tanım düğmeleri kilitlenir** (Ekle,
  Sil, Pasife al, Kaydet, ürün ayarları). Yeni bir tanım kaydı bu sırada girilemez.
- Sayfa yenilenince / modül açılınca kayıt okunur ve sunucudan kendiliğinden doğrulanır:
  - ekleme: aynı adla, `onceki` listesinde OLMAYAN aktif kayıt var mı;
  - silme: kayıt artık yok mu;
  - diğerleri: alanlar gönderilen değere eşit mi.
  Görünüyorsa "Doğrulandı: … sunucuda TAMAMLANMIŞ. Yeniden yapmayın." ve kilit kalkar. Görünmüyorsa "şu an görünmüyor" der, kilit sürer;
  kullanıcı "Durumu doğrula" ya da **"Aynı işlemi yeniden gönder"** seçer (aynı gövde; ekleme tekillik dizini yüzünden çift kayıt
  üretemez). Okuma da başarısızsa "hâlâ belirsiz" der, kilit sürer.
- Otomatik yeniden denemede gelen beklenen kodlu ret (ekle: ad zaten var; sil: kayıt yok), ön denetimde durum farklı olduğu için,
  sunucudan doğrulanır: işlem görünüyorsa "sunucuda TAMAMLANMIŞ (yanıtı kaybolan önceki deneme ya da başka cihaz) — ikinci kez yapılmadı"
  der; yanlış "kaydedilmedi" iletisi artık çıkmaz.
- Ekleme öncesi ön denetim: aynı adla aktif kayıt zaten varsa (boşluk / büyük-küçük harf farkı dahil, kimlik ad anahtarıyla) istek hiç
  gönderilmez: "Bu adla aktif kayıt zaten var: «…» — kayıt yapılmadı."

**Sunucu (`M1-temel.sql`):** yalnız `stk2_neden_ekle`'ye tekillik hatasını M2018 kodlu, adlı iletiye çeviren `exception` bloğu eklendi
(md5 `3b3b5faf…` → `d6b28341…`). Başka işlev değişmedi.

**Sınamalar — `test/model2/a1e-ekran.js` E5 (gerçek PostgreSQL + Chromium, ağ yanıtı sayfa düzeyinde kesilerek):**

| # | Durum | Beklenen | Sonuç |
|---|---|---|---|
| E5-1a | Depo ekleme, bütün denemelerin yanıtı kayıp (istek sunucuya ulaşıyor) | "Sonuç belirsiz", kayıt saklı, Ekle **ve** Sil düğmeleri kilitli (ad alanından bağımsız kanıt) | ✓ (4 deneme gitti) |
| E5-1b | aynı | Sunucuda TEK "Depo Kayıp" | ✓ |
| E5-1c | Sayfa yenilendi | Kendiliğinden doğrulandı, TAMAMLANMIŞ, kilit kalktı, sayı 1 | ✓ |
| E5-2a | Birim ekleme, istek hiç ulaşmadı | Belirsiz, sunucuda yok | ✓ |
| E5-2b | Sayfa yenilendi | "Şu an görünmüyor"; ad alanı DOLU iken de Ekle ve Sil kilitli | ✓ |
| E5-2c | "Aynı işlemi yeniden gönder" | TEK "Birim Kesik", kilit kalktı | ✓ |
| E5-3 | Neden ekleme, ilk yanıt kayıp, otomatik deneme M2018 aldı | Ekran "TAMAMLANMIŞ", yanlış "kaydedilmedi" yok, TEK kayıt | ✓ |
| E5-4 | Depo ekleme, ilk yanıt kayıp, deneme M2035 aldı | "TAMAMLANMIŞ", TEK kayıt | ✓ |
| E5-5 | Depo silme, ilk yanıt kayıp, deneme M2031 aldı | "TAMAMLANMIŞ", depo gerçekten silinmiş | ✓ |
| E5-6 | Var olan adı farklı yazımla ekleme ("  mağaza ") | Ön denetimde durdu, istek GİTMEDİ, sayı 1 | ✓ |
| E5-7 | Depo pasife alma, yanıt kayıp → yenileme | TAMAMLANMIŞ, depo pasif | ✓ |
| E5-8 | Sunucu: aynı adla ikinci neden | M2018, adlı ileti, sayı 1 | ✓ |
| E5-9 | — | Sayfa hatası yok | ✓ |
| E5-5 (daraltma sonrası) | Depo silme, deneme M2031 aldı | "istenen durum, AYIRT EDİLEMEZ" (bilgi), TAMAMLANMIŞ YOK; depo silinmiş | ✓ |
| E5-7 (daraltma sonrası) | Pasife alma yanıtı kayıp → yenileme | "AYIRT EDİLEMEZ", TAMAMLANMIŞ yok, kilit kalktı | ✓ |
| E5-10 | Birim ekleme ulaşmadı; başka cihaz aynı adı FARKLI kısa adla ekledi | "Kaydedilmedi — bu işlemin sonucu DEĞİL", tek kayıt (öbür cihazınki) | ✓ |
| E5-11 | Birim ekleme ulaşmadı; başka cihaz aynı adı AYNI içerikle ekledi | TAMAMLANMIŞ + "başka cihaz ayırt edilemez" notu, tek kayıt | ✓ |
| E5-12 | Pasife alma ulaşmadı; başka cihaz aynı depoyu pasife aldı | "AYIRT EDİLEMEZ", kendi sonucu sanılmadı, kilit kalktı | ✓ |

Daraltma sonrası E5: 16 ✓ / 0 ✗ (E5-5 / E5-7 beklentileri "TAMAMLANMIŞ"tan "AYIRT EDİLEMEZ"e çevrildi; E5-10 / 11 / 12 yeni).

İlk koşu 12 ✓ / 1 ✗ verdi (E5-1c). Neden: sınama kilidin kalktığını boş ad alanlı "neden Ekle" düğmesiyle ölçüyordu; o düğme alan boşken
zaten pasif — kilitle ilgisi yok (uygulama hatası değil, sınama hatası). Aynı zayıflık E5-1a ve E5-2b'nin kilit ölçümünde de vardı (orada
yanlış olumlu verebilirdi). Üçü de düzeltildi: kilit, ad alanından bağımsız "Sil" düğmesiyle ve ad alanı doldurularak ölçülüyor.
Düzeltilmiş koşu 13 ✓ / 0 ✗. Ham çıktı: `test/model2/cikti/a1e-ekran.txt` (E1–E5 birlikte).

**Bilinen sınırlar (karar istemiyor):**
- Belirsiz kayıt tarayıcıya bağlıdır; başka cihazda kilit yoktur. Çift kaydı orada da sunucunun tekillik dizini önler. Başka cihazın
  aynı adı **aynı içerikle** eklemesi bu işlemden ayırt edilemez (ileti bunu söyler, E5-11); **farklı içerikle** eklemesi bu işlemin
  sonucu sayılmaz (E5-10).
- Düzenleme / silme / aktiflikte sunucudaki değerin kimden geldiği bilinemez; ekran bunu "AYIRT EDİLEMEZ" diye söyler, "tamamlandı"
  demez (E5-5, E5-7, E5-12).
- "Görünmüyor" durumunda "Aynı işlemi yeniden gönder" kullanıcının açık seçimidir. Aktiflik / ad değişikliği gibi "değere ayarla"
  işlemlerinde, araya başka cihazın farklı bir değişikliği girdiyse yeniden gönderim o değişikliğin üstüne yazar (son yazan kazanır —
  tanımlarda A1'den beri böyle). İleti bunu yeniden göndermeden önce söyler. Çift kayıt doğurmaz.
- Panelde "vazgeç" yok: belirsiz işlem ya doğrulanır ya da aynen yeniden gönderilir. Tarayıcı verisi temizlenirse kayıt da gider; bu
  durumda sunucu tekilliği yine çift kaydı önler.

### 7.2 Yerel 1.744.900 sürümü yayına karışmadı — kanıt

Komutlar uygulama dalında (`claude/model2-yerel`, baş `f0d98f5`, `origin/main` = `0d299f0`, dalın tabanı da `0d299f0`) çalıştırıldı:

| Denetim | Sonuç |
|---|---|
| `git ls-files --error-unmatch atolye-erp-v1.744.900.html` | izlenmiyor ("did not match any file known to git") |
| `git log --all -- atolye-erp-v1.744.900.html` | 0 commit — hiçbir dalda, hiçbir zaman commit'lenmedi |
| `git diff --name-status <taban>..HEAD -- surum.json index.html sw.js manifest.json 'atolye-erp-v*.html'` | boş — dal bu dosyaların hiçbirini değiştirmedi |
| `surum.json` (HEAD) ile `origin/main` | birebir aynı: `"surum": "1.744.485"`, `url: atolye-erp-v1.744.485.html` |
| Dağıtım HTML'leri | HEAD'deki `atolye-erp-v*.html` kümesi `origin/main`'dekiyle aynı 49 dosya; `yap.sh`'ın her derlemede `git rm` ile işaretlediği 47 eski HTML silmesi her seferinde geri alındı, commit'e girmedi (son durum: `git status` yalnız kaynak / sınama değişikliklerini ve izlenmeyen 900 HTML'ini gösteriyor) |
| Açık / kapalı PR | `claude/model2-yerel` ve `claude/485-gecis-plani` için 0 (GitHub REST) |
| `SURUM = "1.744.900"` | yalnız bu dalın `src/015-sabitler.jsx`'inde; `main`'de `1.744.485` |

Sonuç: 1.744.900 yalnız yerel sınama numarasıdır; yayın sırasına, `surum.json`'a ve commit'li dağıtım HTML'lerine girmedi. Yayın sırası
yayında 485'te kalıyor. **Not:** 900, yayın sırasındaki bütün gelecek numaralardan büyük olduğundan bu HTML bir cihaza yayın yoluyla
hiç verilmemeli (sürüm karşılaştırması sonraki gerçek sürümleri "daha eski" görürdü). Bu dalın yayına gitmesi söz konusu olursa numara
o gün yayın sırasından yeniden verilir; 900 HTML'i hiçbir zaman commit'lenmez.

### 7.3 Senaryo sayısı: 302 ↔ 285 — eksilen sınama yok, A1 raporundaki sayım hatalıydı

| Koşu | Dosya | `grep -c "AYNI"` | `^  senaryo … AYNI$` satırı | senaryo adı kümesi |
|---|---|---|---|---|
| A1 raporu (`059e903`) | `test/model2/cikti/y1-kosu.txt` | 302 | **285** | — |
| A1-E ilk rapor | (yerel `kosu-a1e.log`) | 302 | **285** | A1'inkiyle **aynı** (ad ad `diff` boş) |

- A1-RAPOR'daki "302 AYNI", çıktıda `AYNI` kelimesi geçen bütün satırları saymıştı. Bunların 17'si birim testi satırıdır (ör. "yeniden
  gönderim AYNI istek kimliğiyle", "değişiklik yoksa AYNI dizi döner"). 285 + 17 = 302. Senaryo sayısı iki koşuda da 285'tir.
- Taban ve kapsam farkı yok: iki dal da `origin/main` `0d299f0` üzerinde; `test/kosu.sh` `main`'dekiyle aynı (diff boş); `SENARYOLAR`
  listesi 285 ad.
- `test/senaryo-*.js` 287 dosyadır; tam koşudaki 285'in dışında kalan iki dosya **bu dalla ilgisiz, `main`'de de aynı**:
  - `senaryo-yedek-fis-kilidi.js`: `kosu.sh` bunu listede değil, birim bölümünde ayrıca çalıştırır (`node senaryo-yedek-fis-kilidi.js`);
    çıktı biçimi "senaryo … AYNI" olmadığı için sayıma girmez. Hata verse koşu başarısız olur.
  - `senaryo-recete-kopya-sira-cari.js`: altın dosyası yok, `kosu.sh` listesinde yok (`main`'de de); tam koşuda çalışmıyor. Bu turda
    tek başına çalıştırıldı: çıkış 0 (betik kendi içindeki doğrulamalarla bitti). Bu dalın konusu dışında; ayrı bilgi notu.
- Sonuç: eksilen sınama yok. A1-RAPOR'un ilgili satırı düzeltildi (aynı commit).

### 7.4 Kapanış ölçümleri (son kodla)

| Ölçüm | Sonuç | Ham çıktı |
|---|---|---|
| `./yap.sh` | rc 0, ✗ yok, derleme OK (`atolye-erp-v1.744.900.html`, izlenmiyor); eski HTML silmeleri geri alındı (daraltma sonrası yeniden: aynı) | — |
| `a1-sinama.js` (M1 değişti: M2018) | **180 ✓ / 0 ✗ / 2 ⚠** (önceki ile aynı; ⚠'ler aynı iki bilgi notu) | `test/model2/cikti/a1-sinama-kapanis.txt` |
| `a1e-ekran.js` E1–E5 | **53 ✓ / 0 ✗** (E1–E4 37 + E5 16; daraltma sonrası yeniden koşuldu: E5-5/E5-7 revize, E5-10/11/12 yeni) | `test/model2/cikti/a1e-ekran.txt` |
| `./test/kosu.sh` (KOSU_IS=6) | birim **2960 ✓ / 0 ✗**; **285 senaryo AYNI** (sayım `^  senaryo .* AYNI$`), FARKLI / ATLANDI yok, rc 0 (daraltma sonrası yeniden koşuldu, sonuç aynı) | `test/model2/cikti/a1e-kosu-kapanis.txt` |

Hiçbir tarayıcı koşusu başka biriyle aynı anda çalışmadı.

### 7.5 A1-E durumu

A1-E kapsamı (222) bu dalda yerel olarak tamamlandı: ekranlar, okuma görünümleri, kimlik kuralları, dört istenen durum (E1–E4) ve tanım
belirsizliği (E5) sınandı. **Canlıya geçiş anlamına gelmez**; canlı, deneme projesi, `main` ve yayın kapsam dışında kaldı. Nihai ekran
yerleşimi kesinleşmedi (tek modül yalnız yerel düzen). Fiş numarası boşlukları bilgi notu olarak kalır (§5). Sonraki adım A2'nin
ayrıntılı kapsamıdır (`stok-v2/tasarim/223-A2-KAPSAM.md`, tasarım dalı); A2 koduna başlanmadı.
