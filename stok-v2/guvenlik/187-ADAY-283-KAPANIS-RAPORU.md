# 187 — Aday 1.744.283 kapanış raporu: bütün sonuçlar tek commit'e bağlı (7 Aralık 2026, yirminci düzen)

Kullanıcı: "Son aday 283: Bütün sonuçlar bu kodla ilişkilendirilsin; tam hash, sabit commit ve açık/atlanan kontroller tek raporda
toplansın." · "'Ölçülemedi' sayısı sıfır değilse koşu tamamen temiz sayılmasın. Ekran yerine yerel depodan okunan karşılaştırmalar ayrıca
belirtilsin; bayat depo değeri ekran doğrulaması sayılmasın." · "Kapanış raporunda kesilen koşunun nedeni ayrıca yazılsın; tamamlanan
sonuçlarla karıştırılmasın."

**Durum: yerelde sınandı. Main'e birleştirilmedi, `surum.json` değişmedi, yayın yok, canlıda hiçbir şey kurulmadı. Yayın kararı
kullanıcınındır; bu rapor karar değil, karar girdisidir.**

## 1. Sabit kod

| Ne | Değer |
|---|---|
| Commit (dal `claude/dort-bolum-kapanis`, PR #405 taslak) | `92c4ad683d7522d9c96c942db3c862d55fa714dc` (`92c4ad6`) |
| Aday `atolye-erp-v1.744.283.html` | `2f6017e59af6b2b277d38c9de67c84bd3ce462be105fba62d61413de536f95f3` |
| Geri dönüş `atolye-erp-v1.744.284.html` (221 kodu) | `a8c3baa7426cb465d484a073c7d91fb041c19943f4dd0dadeee61a051c2496e5` |
| Derin geri dönüş `atolye-erp-v1.744.290.html` (186 kodu) | `fef6add2238d61c946e8837a960359471d8d484b5f1d95d4511d618611e6ff05` |
| `181-yayin-oncesi-cihaz-kapi-salt-okur.sql` (yalnız yorumdaki 4a eşiği 283 oldu; sorgu aynı) | `a749e8a719e6b8292fcff071d3cd724158d4b4c3b8d6eda817ae8a2b4049dc37` |
| 178 uygula / geri al (DEĞİŞMEDİ) | `ff7f7c32…a8959` / `76e20c03…79dcf` (`185` §2) |

Bağ: aday HTML ve tarayıcı testlerinin `test.html`'i bu commit'teki `src/`'den derlendi (derlemeden sonra değişen kaynak yok; ikisinde
de `fisGeciciKimlikleri` var). Bütün koşular bu commit'in çalışma ağacında yapıldı (`== devam … HEAD 92c4ad68…` günlüğü); bu commit'ten
sonra değişen yalnız belgeler ve sonuç dosyaları.

## 2. Tamamlanan koşular (`92c4ad6`)

"Ölçülemedi" = denetim yapılamadı; geçti de kaldı da sayılmaz, sıfır değilse koşu temiz sayılmaz.

| Koşu | Geçen | Kalan | Ölçülemedi | Sonuç dosyası |
|---|---|---|---|---|
| `claude-parmak-farkli-islem.js` — gerçek PG + ekran: belirsiz A varken farklı müşteri / hesap / ürünle aynı tutarlı işlem, A'nın gerçek yeniden denemesi | **29** | 0 | 0 | `claude-parmak-farkli-islem-sonuc.txt` |
| `birim-fis-parmak.js` (kosu.sh içinde) | **15** | 0 | 0 | `sonuc-kosu-283.txt` |
| `claude-yanit-kaybi-dort-yol.js` — altı kip × dört yol | **248** | 0 | 0 | `claude-yanit-kaybi-dort-yol-sonuc.txt` |
| Codex dört kullanıcı (değiştirilmeden; kapı 1.744.283) | **44** | 0 | 0 | `claude-codex-dort-283.txt` |
| Şerit | **10** | 0 | 0 | `claude-dort-serit-sonuc.txt` |
| Ek (iade / iptal / hurda / döviz) | **35** | 0 | 0 (+18 gözlem satırı, test bunları denetim saymıyor) | `claude-dort-ek-sonuc.txt` |
| Kesintide tahsilat (baştan, tam koşu — §4) | **10** | 0 | 0 | `claude-dort-tahsilat-kesinti-sonuc.txt` |
| `./test/kosu.sh` | **280 / 280 senaryo AYNI**, birim testleri temiz, çıkış 0 | 0 | — | `sonuc-kosu-283.txt` |
| Zincir ANA + G1–G8 + G7b (pk174k) | **1177** | 0 | **0** | `sonuc-zincir-283-G.txt` |
| Zincir A–Z, 178'siz (pk174k) | **743** | **5** | **0** | `sonuc-zincir-283-178siz.txt` |
| Zincir A–Z, 178 + 180 (pk247c180) | **748** | 0 | **0** | `sonuc-zincir-283-c180.txt` |

**178'siz zincirdeki 5 kalan:** hepsi E1 "tarayıcı kapandı (yazma yolda)" ara anında: rezervasyon tüketimi fişle aynı işlemde değil
(178 yok) → tüketilen 0, kalan ihtiyaç 3. 274 / 265 / 256 koşularındakiyle birebir aynı (karşılaştırıldı); 178'in kapattığı kusur budur,
bu yüzden 178 kurulumu sıradadır. 178 + 180 zincirinde 0.

**Zincir sayıları 274'e göre neden arttı (G 1163 → 1177, 178'siz 733 → 743, c180 737 → 748):** istemci stoğu karşılaştırması artık
her ölçümde yapılabiliyor (§3). Artışın tamamı eskiden sessizce atlanan bu denetimler: G +14, 178'siz +9 +1 (F'de B cihazı), c180
+10 +1. Başka denetim eklenmedi / çıkarılmadı.

## 3. Ekran doğrulamasının kapsamı (istemci stoğu = sunucu)

274 koşularında bu karşılaştırma ölçümlerin bir kısmında **atlanıyor ve toplamda görünmüyordu** (yalnız "not:" satırı): G 14/39,
178'siz 9/24, c180 10/24; iki cihaz yarışını (F) kaybeden cihaz hiç ölçülmüyordu. Neden: test yerel depo anahtarını (`stok:items`)
okuyordu; o anahtar yalnız cihaz kendisi stok yazınca dolar. `92c4ad6`'da test ekranın React durumundaki stok listesini okur (yerel depo
yalnız yedek), F'de iki cihazı ayrı denetler, okunamayanı "ölçülemedi" sayar. Uygulama kodu bu yüzden DEĞİŞMEDİ.

| Zincir | Ölçüm | Ekran durumundan karşılaştırma | Yerel depodan | Okunamadı | İstemcisiz ölçüm |
|---|---|---|---|---|---|
| G | 39 | **39** | 0 | 0 | 0 |
| 178'siz | 24 | **23** (22 tek cihaz + F'de A ve B) | 0 | 0 | 2 (E1 / E2 "tarayıcı kapandı" anı — bilerek açık cihaz yok) |
| 178 + 180 | 24 | **23** (aynı) | 0 | 0 | 2 (aynı) |

Yerel depodan okunan karşılaştırma **0** — ekran doğrulaması sayılan her denetim ekran durumundan.

**F (iki cihaz aynı anda teslim):** iki koşuda yarışı farklı cihaz kazandı, her ikisinde de iki cihaz ayrı ölçüldü:
- 178'siz: A kazandı (ÜRT-261207001), B KR030 "hiçbir değişiklik yapılmadı". İstemci A deri 17 mamul 4 = sunucu; istemci B deri 17
  mamul 4 = sunucu. 35 / 35.
- 178 + 180: B kazandı, A KR030. İstemci A ve B deri 17 mamul 4 = sunucu. 35 / 35.

## 4. Kesilen koşu (sonuç SAYILMADI)

- **Koşu:** `claude-dort-tahsilat-kesinti.js`, ilk deneme (7 Aralık 09:01).
- **Neden:** oturumun konteyneri yeniden başlatıldı; tarayıcı 09:01:59'da "tahsilat 50 elle yeniden" adımında kapandı. Son satır
  `BLOCKED page.waitForTimeout: Target page, context or browser has been closed`.
- **O ana kadar basılan "3 PASS 1 FAIL" uygulama sonucu DEĞİL**; §2'ye girmedi. Kayıt: `test/inceleme/claude-dort-tahsilat-kesinti-283-kesilen.txt`.
- Aynı commit'le baştan koşuldu: **10 / 0** (§2). Yeniden başlatmadan önce biten koşular (parmak, yanıt kaybı, Codex, şerit, ek)
  tamamlanmış sonuçlardır; PostgreSQL yeniden başladı, şablonlar (`codex_four_template`, `pk174k`, `pk247c180`) sağlam bulundu.

## 5. Düzeltilen hata — 274 → 283 (önce / sonra)

`078 fisParmakIzi` `uid()` / UUID BİÇİMLİ her değeri siliyordu; cari, ürün, varyant, hesap, sipariş, kalem, atama kimlikleri de
silindi. Belirsiz A işlemi varken aynı tutarlı B işlemi A'nın işlem kimliğini aldı; sunucu `zatenVar`'da içeriğe bakmadığı için:

| Gerçek PG + ekran (Alış fişi yolu) | 274 (`ccae583`) | 283 (`92c4ad6`) |
|---|---|---|
| B'nin Alış'ı | A'nın kimliğiyle gitti, **yazılmadı**, ekranda A'nın fiş numarası "kaydedildi" | kendi kimliğiyle, ayrı fiş |
| A'nın gerçek yeniden denemesi | yeni kimlik → **A'ya ikinci fiş** | A'nın kimliği, `zatenVar`, tek fiş |
| Toplam | 22 / **7** | **29 / 0** |
| Birim (`birim-fis-parmak`) | 8 ✗ | 15 / 15 |

Tahsilat ekranı 274'te tesadüfen korunuyordu (kasa açıklaması müşteri / hesap adını taşır); kasasız tahsilat, aynı unvanlı iki cari ve
ürün fişleri korunmuyordu. Ayrıntı: `test/inceleme/CLAUDE-DORT-KULLANICI-DOGRULAMA.md` §10, `185` §12.

## 6. Açık kalanlar (bu adayda kapatılmadı)

1. **Sunucu `zatenVar` içerik karşılaştırması yapmıyor (öneri, karar bekliyor).** `fis_kes` aynı istek kimliğinde kayıt varsa yükün
   ne olduğuna bakmadan o fişi döndürür. 283 istemci hatasını kapattı; sunucu sertleştirmesi (yük özünü — cari, tür, tutar, satır
   sayısı — kayıtla karşılaştırıp uyuşmazlıkta açık ret) bir daha olursa sessiz kaybı görünür rete çevirir. Yazılmadı, kurulmadı.
2. **B2 — iki ayrı konu, ikisi de açık:**
   - **B2-a (yetki muafiyeti):** geçersiz sipariş bağı (sipariş yok / İptal / başka cari / başka siparişin kalemi) yetki
     muafiyetinden çıkarılır. Ayrı dalda (`claude/b2-fis-tur-yetkisi`, taslak PR #406, 186 paketi), sınandı (sunucu 155 / 0, ekran
     21 / 0 ve 26 / 0), **kurulmadı**; ayrı onay ister.
   - **B2-b (kaydın bütünüyle reddi):** geçersiz bağlı kaydın sunucuda tamamen reddedilip reddedilmeyeceği. **Bugün `fis_kes` sahte
     sipariş kimliğini, stok satırında başka carinin siparişini, başka siparişin kalemini reddetmiyor.** Bu, B2-a ile çözülmez (B2-a
     yalnız muafiyeti kaldırır; yetkili kullanıcının geçersiz bağı yine yazılır). Karar ve tasarım bekliyor.
3. **Köprü sınırı:** testler gerçek PostgreSQL + Chromium + yerel köprüyle; gerçek PostgREST / GoTrue değil (ikili indirme izni
   verilmedi). Canlı davranış canlı mutabakatla (`185` adım F) doğrulanacak.
4. **Ambalaj (#93)** bu kapanış bitene kadar bekliyor.
5. **Canlı adımların hiçbiri yapılmadı:** `185` §4 sırası (A salt okur → 1 istemci 283 → 2 174 → 3 kapı 283 → 4 178 → 5 180 → F)
   her adımda ayrı onayla. "Canlı tamamlandı" denmez.

## 7. Yayın değerlendirmesi için özet

- `92c4ad6` / `2f6017e5…95f3`: tamamlanan bütün koşularda kalan 0, ölçülemeyen 0; tek istisna 178'siz zincirin beklenen 5 kalanı
  (178 kurulunca kapanan kusur, 178 + 180 zincirinde 0).
- Ekran doğrulaması: 85 istemci-stok karşılaştırmasının 85'i ekran durumundan; yerel depodan 0, okunamayan 0.
- Açık: sunucu `zatenVar` sertleştirmesi (öneri) ve B2-b (karar); B2-a ayrı paket, kurulmadı.
