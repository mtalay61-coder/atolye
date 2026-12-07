# Dört sanal kullanıcı kabul sınaması

6 Aralık 2026. Kaynak commit: `8adba62c091ba38d183f38cfbc3dc617b23bdbad`.
Aday: 1.744.247, HTML SHA-256 `5e7351803c0a2d251170abd9edb1b27a9ac61446d67446e5916dab8ed56b4852`.

## Sonuç

Dört ayrı Chromium oturumuyla yürütülen zincirde **44 kontrol geçti, 0 kaldı**. Bu, aşağıdaki kapsamda yerel kabul sonucudur; canlı yayın onayı veya uygulamanın tümü için hatasızlık belgesi değildir. Canlı Supabase'e, main'e, surum.json'a ve uygulama kaynaklarına yazılmadı. Üretimde kurulu olmayan paketler yalnız yerel veritabanına kuruldu.

| Kullanıcı | Rol | Yapılan iş |
|---|---|---|
| Satis | Yönetici olmayan kullanıcı | Kısmi sevk; diğer kullanıcıyla eşzamanlı planlama |
| Planlama | Yönetici olmayan kullanıcı | Kısmi üretim planı; aynı kalan miktarı eşzamanlı planlama |
| Uretim | Yönetici olmayan kullanıcı | İşi Ver, kısmi ve son teslim, yanıt kaybı, kapanış ve yeniden açılış |
| Muhasebe | Yönetici olmayan kullanıcı | Sevkle eşzamanlı tahsilat; bağlantı kesilmesi ve yeniden deneme |

Bunlar dört bağımsız tarayıcı bağlamıdır. İşlemler kullanıcı görevlerine göre sıralandı; sevk/tahsilat ve iki planlama çifti eşzamanlı başlatıldı. Dört kişinin tüm hareketleri aynı anda yaptığı bir yük testi değildir. Planlama yarışını sınamak için Satis hesabına da üretim/stok/sipariş yazma yetkisi verildi; bu örnek izin dağılımı işletmeye öneri değildir.

## Ölçülen akış

- Sipariş: 40 beden 10, 41 beden 6; çift fiyatı 100 TRY.
- Hammadde açılışı 20 metre; reçete çift başı 0,5 metre; işçilik çift başı 5 TRY.
- İlk plan 6 çift: tek emir ve 3 metre rezervasyon.
- İlk kısmi teslim 4 çiftte sunucu işlemi uygulandıktan sonra yanıt düşürüldü; ardından kalan 2 teslim edildi.
- İki kullanıcı kalan 41 beden 6 çifti aynı anda planladı: yalnız bir ek emir oluştu. Toplam plan 12, rezervasyon 6 metre.
- İkinci işin 3 çift tesliminde yanıt asılı tutulup tarayıcı kapatıldı. Yeniden açılışta 9 çift ve 45 TRY işçilik tek kaldı; son 3 teslimle üretim 12 oldu.
- Satış 4 çift ve 300 TRY tahsilat eşzamanlı yapıldı.
- Son 50 TRY tahsilatta bağlantı kesildi: kasa 300, cari bakiye 100 kaldı. Bağlantı gelince elle yeniden denemede kasa 350, bakiye 50 oldu.

| Son kayıt | Beklenen | PostgreSQL'den ölçülen |
|---|---:|---:|
| Üretim emri | 2 | 2 |
| Planlanan / üretilen | 12 / 12 çift | 12 / 12 çift |
| Sevk | 4 çift | 4 çift |
| Mamul stok | 8 çift | 8 çift |
| Hammadde stok | 14 metre | 14 metre |
| Rezervasyon / tüketilen | 6 / 6 metre | 6 / 6 metre |
| İşçilik | 60 TRY | 60 TRY |
| Müşteri borcu / tahsilat / bakiye | 400 / 350 / 50 TRY | 400 / 350 / 50 TRY |
| Çift istek / çift stok / çift kasa | 0 / 0 / 0 | 0 / 0 / 0 |

İlk ölçümde ilk kısmi teslimin tüketimini yanlışlıkla 2 metre bekledim. İşi Ver, toplam verilen 3 metreyi kaydettiği için mevcut iş kuralında bu toplam ilk teslimde tüketiliyor. Beklenti bu nedenle 3 olarak düzeltildi, ürün kodu değiştirilmedi. İlk koşunun 20/2 sonucu ayrıca saklandı; geçerli genişletilmiş koşu 44/0'dır.

## Gerçek olan ve benzetilen katmanlar

- Gerçek PostgreSQL **17.12**, gerçek SQL işlevleri, tetikleyiciler ve `authenticated` rolüyle işlemler. R18, 174, 178 ve 180 yerel kurulu.
- Gerçek Chromium ve uygulamanın aday kaynak kodundan üretilen test sayfası. Yayın HTML'i hash'lendi, fakat tarayıcı senaryosu doğrudan o HTML dosyasını çalıştırmıyor.
- GoTrue ve PostgREST çalıştırılmadı. Oturum açma ve REST taşıyıcısı deponun `gercek-pg-kopru.js` yardımcısıyla benzetildi; iş yanıtları PostgreSQL'den geldi. İmzalı gerçek kullanıcı JWT'leri sınanmadı.
- Deponun test yardımcıları kullanıldı: çevrimdışı kilit / reçete UI onayı için test ayarları, kısa yeniden deneme süreleri, bellek deposu var. Sunucunun iş kuralları bunlardan ayrı çalıştı.
- Kapanış testinde localStorage ile test bellek deposu anlık görüntüsü alınıp yeni oturuma aktarıldı. Gerçek cihazın depolama motorunun çökme dayanıklılığı bu yöntemle kanıtlanmaz.
- Yerel şema depodaki kurulum dosyalarından yeniden kuruldu. Tarihsel B4 kurulumunun eski başlangıç gövdesine ait üç MD5 önkoşulu, bu şema için kurulum betiğinde atlandı. B4 işlev gövdeleri ve iş kuralları değiştirilmedi. Bu nedenle canlı şemanın birebir kopyası iddiası yok.
- Açılışta bazı tanım/cari normalizasyon yazmaları kısıtlı hesaplarla reddedildi ve bekleyen kayıt şeridi görüldü. Günlükte saklandı. Zincirdeki kayıtlar buna rağmen ölçüldü; bu gözlem ayrıca gerçek Auth/PostgREST ortamında ayrıştırılmalı.

## Ek yetki denemesi

Satış hesabıyla cari/muhasebe kaydetme yetkisi `false` iken doğrudan Tahsilat fişi gönderildi. İşlem `42501` ile reddedildi: `Bu işlem için yetkiniz yok (stok: kaydetme)`. Deneme her durumda ROLLBACK yapıyor. Bu tek yükün reddidir; bütün yetki yollarının güvenli olduğunu kanıtlamaz. İşlem içindeki ret nedeni ayrıca incelemeye açıktır.

## Claude için sonraki işler

1. Bu betikleri kendi bilinen yerel şablonunda yeniden çalıştır; özellikle açılıştaki tanım/cari reddini mevcut test fikstüründen ayır.
2. Gerçek Auth + PostgREST kullanan ayrı test projesinde 247 yayın HTML'iyle aynı dört hesabı sınayıp köprü/test bayrakları sınırını kaldır. Canlı veri kullanma.
3. Bu koşuda ölçülmeyen iade, iptal, fire/tamir, farklı döviz/defter ve satıştan fazla miktar retlerini dört hesapla ekle. Önceki zincir testleri bu yeni koşunun yerine sayılmasın.
4. Önceki kod incelemesinin açık başlıklarını ayrı olumsuz testlere dönüştür: yardımcı işlev eksikliğinin 42883 ile yanlış paket-yok sayılması; kısmen oluşmuş fiş grubunun tamamlanması; iptal + paket değişimi + yanıt kaybı birleşimi. Bu koşu bunları kapatmadı.
5. Bulgusuz tamamlandıktan sonra sabit commit/hash ve kurulum sırasıyla yayın kararı sun. Bu raporu tek başına yayın onayı sayma.

## Dosyalar ve tekrar koşma

- `codex-dort-kullanici.js`: dört kullanıcı senaryosu.
- `codex-dort-yardimci.js`: depodaki zincir yardımcılarından uyarlanmış sürüm.
- `codex-dort-kullanici-kosu.txt`: genişletilmiş koşunun tam çıktısı.
- `codex-dort-kullanici-sonuc.json`: 44/0, zamanlar, son SQL özeti.
- `codex-dort-ilk-kosu.txt`: düzeltilen beklentiye ait ilk ölçüm.
- `codex-dort-yetki.js`, `codex-dort-yetki-sonuc.txt`: ROLLBACK yapan ek deneme.
- `codex-dort-taban.js`, `codex-dort-paketler.js`: yalnız yerel şablon kurulumu. Veritabanı adı sabit `codex_four_template`; önce temiz bir yerel PostgreSQL hazırlayın. Tarihsel SQL için `origin/claude/paket-r-s17` git referansı gerekir.

Yerelde pg npm paketi, PostgreSQL istemci araçları, Playwright tarayıcısı ve proje npm bağımlılıkları gerekir. `KOPRU_PG` gerekirse pg modülünün yoludur. Önce iki kurulum betiğini sırayla çalıştırın. Ardından deponun `tema-gom.js`, `birlestir.js src atolye-erp.jsx`, `test/derle.js`, `test/paket-test.js` adımlarıyla test sayfasını hazırlayıp `node test/inceleme/codex-dort-kullanici.js` çalıştırın. Betik yalnız `codex_four_acceptance` yerel veritabanını silip şablondan yeniden kurar. Bu dosyaları Supabase SQL Editor'e yapıştırmayın.
