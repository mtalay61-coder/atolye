# Yayın planı — aday 1.744.87 · geri dönüş 1.744.88 · Paket R sürüm 11 (1 Aralık 2026, KOD SABİT)

`95-YAYIN-PLANI-1.744.85-1.744.86.md`'nin yerini alır (92, 94, 95 tarihçe olarak kalır). Onay adımları ve geri dönüş koşulları 82 / 92 ile aynı.
**Hiçbiri yapılmadı ve her biri ayrı açık onay ister:** canlıya paket kurulumu, canlı veri / barkod değişikliği, main birleştirmesi,
`surum.json`, yayın, Supabase gün sonu fonksiyonunun yeniden yapıştırılması. **Bağımsız inceleme aday `27a8613` (kod `ae724ea`) ve geri dönüş `499eea1` üzerinde; bu commit'ler SABİT. K1, `recete-genis` ve SF-261130001 AÇIK.**

## 1. Commit'ler ve özetler

| Bileşen | Dal | Kod commit | Sınama sonucu commit | Dosya · SHA-256 |
|---|---|---|---|---|
| İstemci **1.744.87** | `claude/urun-adi-kimlik` | `27a8613` (HTML; kod `ae724ea`, altınlar `8d9af1e`) | `eb3dfc4` | `atolye-erp-v1.744.87.html` · `cfe93511e5615bfbd933b28d5434987ea59a4e085dec20d2b74361aa7267a85c` |
| Geri dönüş **1.744.88** (1.744.48 kodu) | `claude/geri-donus-1744-88` | `499eea1` | `eb3dfc4` (adayın dalında, zincir-87) | `atolye-erp-v1.744.88.html` · `c3902b8744204af3fa8c051ab1374ac4055a451032a2360ee0121fa9b56593d8` |
| **Paket R sürüm 11** | `claude/paket-r-s11-kopya-dar` | `5de7526` | `2e5f222`, `f879c95` | 92 §1 (değişmedi) |
| Yayındaki sürüm | `main` | `5937c33` | — | `atolye-erp-v1.744.48.html` · `9a3d8786e4e659e884bd2f5f6417fa1f791cbc2f2475de54ff741a314276723d` |

1.744.87 içerir: 1.744.78 (renksiz varyant / 0000, `0708c1a`) + 1.744.80 (sekme geçişi) + 1.744.81 (yeni kayıtlarda ad düzeni) + 1.744.83
(ürün adı değişince kimlikle) + 1.744.87 (ad düzeni KAYIT KAYNAĞIYLA: kullanıcı / sistem kaydı, `02f4817`; bildirim alt menünün üstünde, `ae724ea`).
1.744.85'in girdi kaydı (bellekte metin) kaldırıldı. 1.744.82 / 1.744.84 / 1.744.86 (önceki geri dönüşler) adayın altında — kullanılmaz; yerine 1.744.88.

## 2. Önerilen sıra (82 / 92 ile aynı; her adım ayrı onay)

1. Gece yedeği iş akışını el ile başlat, tamamlandığını doğrula.
2. Paket R sürüm 11 (92 §1 özetleri) → durum sorgusu `99 | GENEL | KURULU`, sürüm 11. Gözlem.
3. İstemci 1.744.87 yayını (`surum.json`).
4. **Yeni:** gün sonu e-posta raporu için `supabase-gun-sonu-fonksiyonu.ts` (1.744.87, `claude/urun-adi-kimlik`) Supabase'e yeniden yapıştırılır. Yapıştırılmazsa
   e-posta raporu eski davranışta kalır (eski ad, adla son alış) — uygulamadaki gün sonu ekranı yine düzelir.
5. Sorunda: istemci → **1.744.88**. Paket R gerekirse `78-r-durdur.sql` ya da `78-r-geri-al.sql`. Gün sonu fonksiyonunun eski hâli 1.744.48
   dalındaki dosyadır.

## 3. Yayının değiştirdikleri (92 §3'tekilere ek)

- **Ürün adı (1.744.83, adayda):** fiş ve gün sonu ürünü kimlikle bulur, güncel adı gösterir; işlem anındaki ad cari satırında kalır ve Fişler'de
  parantez içinde görünür. Geçmiş kayıtlar DEĞİŞTİRİLMEZ. Fiş fiyatı stok–cari ortak hareket kimliğiyle. Son alış / maliyet / gün sonu stok
  fiyatı ürün kimliğiyle; kimliği çözülemeyen eski alış satırı hiçbir karta bağlanmaz (ürün kartında "bağlanmadı" uyarısı).
  **Görünür değişiklikler:** aynı fişte aynı ürünün farklı fiyatlı satırları artık ayrı satır ve doğru tutar (eskiden tek satır, son fiyat ×
  toplam miktar); aynı adlı iki ayrı kart ayrı satır ve ayrı maliyet; satış fişi detayında TUTAR artık dolu (eskiden "—").
  **Maliyet değişebilir:** adı sonradan değişmiş hammaddelerde maliyet kart fiyatından son alış ortalamasına döner; aynı adlı iki kartın
  ortak ortalaması ayrılır; kimliksiz eski alışlar ortalamadan çıkar.
- **Veri biçimi:** yeni cari satırları `urunId` taşır (bulutta `ek` içinde; şema göçü yok). Geri dönüş 1.744.88 bu alanı kullanmaz ama korur
  (yazarken `ek`e gider, okurken köke açılır — denetlendi).
- **Ad düzeni (1.744.81 + 1.744.87) — BÜTÜN YENİ KAYITLAR DEĞİL:** kullanıcının oluşturduğu kayıt, `kullaniciKaydi` ile işaretlenmiş YOLLARDAN
  açıldıysa (`kayitKaynagi: "kullanici"`), adı oluşturma anında kelime başı büyük olur ("ve" → "Ve", "ile" → "İle"; kısaltma / kod istisnaları
  aynen) — sayfa yenilense, geçitsiz yoldan gitse de. Uygulamanın açtığı kart (`kayitKaynagi: "sistem"`) adı DEĞİŞMEZ ("Kesim işçiliği" aynen).
  **Kapsam DIŞI kalan yollarda ad yazıldığı gibi kaydedilir (açık, §6.4):** ürün / reçete / sipariş formlarındaki hızlı renk ekleme ve hızlı
  asorti oluşturma, cari tipi, genel gider kalemi, içe aktarma (Excel / yedek); var olan kayıtların adları da değişmez. Liste ve gerekçeler:
  `AD-DUZENI-KAPSAM.md` §5. Alanı terk edince görünür düzeltme yine yalnız 12 formda.
  **Veri biçimi:** yeni kayıtlar `kayitKaynagi` alanını taşır (ürün / cari `ek` içinde, Tanımlar / Muhasebe jsonb; şema göçü yok). Geri dönüş
  1.744.88 kullanmaz ama korur (ürün ve cari için yazma / okuma denetlendi).
- **Bildirim (1.744.87):** telefonda alt menünün 8 px üstünde, "Tümü" listesinin altında (katman 515); masaüstü / tablette yeri değişmedi.

## 3a. GERİ DÖNÜŞ 1.744.88'İN BİLİNEN SINIRLARI (kod 1.744.48 ile aynı — hepsi geri dönüşte GEÇERLİ)

Geri dönüş yalnız numarası yüksek 1.744.48'dir; 1.744.49–1.744.87'deki düzeltmelerin HİÇBİRİNİ taşımaz. Geri dönüş kararından önce bilinmeli:

1. **Tanımlar eşitleme açığı** (1.744.48'den; adayda 1.744.67+ ile kapalı): Tanımlar sunucudan okunamadan açılan cihazdaki bekleyen tanım kaydı,
   bağlantı gelince başka cihazın aynı öğedeki ad / kod değişikliğini eski kopyayla sessizce geri alabilir; bekleyen tanım değişikliği başka
   cihazınkiyle çakışırsa otomatik tanım işi çakışmayı ezebilir. (1.744.72 sürüm kaydı, "BİLİNEN AÇIK".)
2. **Kısmi teslimde eksik tüketim:** 1.744.71 ile açılan kalan işin tesliminde geri dönüş (1.744.48 gibi) hammadde düşmez — reçeteden hesaplanan
   hammaddede eksik düşüm; elle verilenin iki kez düşülmesi yok. (1.744.72 sürüm kaydı, "KISMİ TESLİM".)
3. **Eski reçete kopyalama kısıtı (Paket R 11, KR081):** adayın (1.744.71+) mamul rengi KİMLİKLİ yazdığı reçete satırını geri dönüş istemcisi eksik
   model rengine kopyalayamaz — sunucu KR081 ile reddeder, hiçbir şey yazılmaz. Canlıda mamul rengi kimlikli satır 0 (aday yayınlanıp geri
   dönülürse oluşabilir). İstisna kullanıcı kararıyla genişletilmedi. (92 §5.7.)
4. **Bildirim telefonda alt menüyü örter:** 4–12 sn alt çubuk ve "Tümü" kullanılamaz (bildirime dokununca kapanır). 1.744.87 düzeltmesi yok.
   (`BULGU-BILDIRIM-ALT-CUBUK.md`; düzeltme öncesi ölçüm: taşma 36 / 50 px, beş düğmenin beşi örtülü.)
5. **Barkod:** renksiz varyant için 0021'li barkod basar (Tanımlar'daki "Standart" kaydının kodu); adayın bastığı 0000'lı etiketleri okur
   (0000 okutma 4/4). Adayın renksiz ayrımı, ayrı renk atama ve kimlik korumaları yok (92 §5.8).
6. **Sekme:** kart / kayıt penceresi açıkken menüden seçilen ekran kartın arkasında kalabilir; telefonda kart alt çubuğu örtebilir (1.744.80 yok).
7. **Ürün adı:** kart adı değişince fişte fiyat "—", gün sonunda eski ad, son alış / maliyet adla eşleşir; aynı fişte aynı ürünün farklı fiyatlı
   satırları tek satırda karışır; aynı adlı iki kart birleşir; satış fişi detayında TUTAR "—" (1.744.83 yok).
8. **Ad düzeni yok:** yeni kayıtlar yazıldığı gibi kaydedilir. Adayın yazdığı `urunId` ve `kayitKaynagi` alanları kullanılmaz ama silinmez.
9. Gün sonu e-posta fonksiyonu: aday için yeniden yapıştırıldıysa geri dönüşte eski fonksiyon (1.744.48 dalındaki dosya) yeniden yapıştırılmalı;
   yapıştırılmazsa e-posta raporu adayın davranışında kalır (uygulama ekranı geri dönüşün).

## 4. Doğrulamalar (kod sabitken; zincir-87, `eb3dfc4`)

Sayım: her senaryo tek sınıfa girer — toplam = AYNI + FARKLI + HATALI + diğer.

| | Aday 1.744.87 (kod `ae724ea`) | Geri dönüş 1.744.88 (`499eea1`) |
|---|---|---|
| `kosu.sh` | 275 = 275 AYNI + 0 FARKLI + 0 HATALI + 0 diğer · birim BAŞARISIZ 0 | 274 = 274 AYNI + 0 + 0 + 0 · birim BAŞARISIZ 0 |
| Ekran (yerel) | renksiz-varyant 9/9, renksiz-barkod-okut 9/9, renksiz-barkod-depo-yok 5/5, sekme-gecis 10/10 (beklemesiz), bildirim-alt-menu 14/14, ad-duzen 15/15, urun-adi-kimlik 16/16 | — |
| × Paket R 11 (b12_vosyr11) | reçete zinciri 12/12, emir kimlik 8/8, teslim×beden 5/5, kısmi teslim 8/8, ürün kartı kimlik 11/11, recete-renk-tuketim ölçüm raporu (sayacı yok; 1.744.85 ile birebir) | 0000 okutma 4/4 |

Önce / sonra: bildirim-alt-menu `02f4817` 6 geçti · 8 kaldı → 14/14; sekme-gecis (beklemesiz) 9/1 → 10/10; ad düzeni ekranı 15/15 (yeni adımlar
5–7). Altın değişiklikleri (`8d9af1e`): `bekleyen-yazma` yalnız `kayitKaynagi` alanı; `gider-gruplari` kullanıcı adının düzeltilmesi (önceden
geçitsiz yol). Ön koşu: 275 = 273 + 2 FARKLI (bu ikisi) + 0 + 0.

## 6. Açık bulgular (ayrı ayrı)

1. **K1 — Tanımlar yazmasının başlamaması: AÇIK.** 92 §5.1 aynen. 1.744.81 / 1.744.83 / 1.744.85 / 1.744.87 takımlarında `tanim-is-sirasi` AYNI — kök neden kanıtı değildir.
2. **`recete-genis` — AÇIK.** Geri dönüş 1.744.84 takımında FARKLI (zoom `1` / altın `1.1`, ilk çıktı `f7c49a4`'te), 1.744.86 ve 1.744.88 takımlarında AYNI;
   aday takımlarında AYNI. Geçen koşular kapatma kanıtı değildir; nedeni belirlenmedi.
3. **Bildirim alt menüyü örtüyordu — 1.744.87'de DÜZELTİLDİ (yayınlanmadı).** `BULGU-BILDIRIM-ALT-CUBUK.md`. Geri dönüş 1.744.88 bu hatayı taşır
   (1.744.48 kodu).
4. **Ad düzeni kapsam dışı yollar — AÇIK, kapanmadı:** hızlı renk ekleme ve hızlı asorti oluşturma (ürün / reçete / sipariş formları), cari tipi,
   genel gider kalemi, içe aktarma — bu yollardan açılan kayıtların adı DÜZELTİLMEZ. "Bütün yeni kayıtlar otomatik düzeliyor" DEĞİLDİR. İlk ikisi
   çağıranın yazılan adı aynı anda ürüne bağlamasından (düzeltmek için çağıranlar değişmeli); ayrıntı `AD-DUZENI-KAPSAM.md` §5. Terk edince
   görünür düzeltme yalnız 12 formda. 1.744.81'in geçit eksikleri (site grupları, iç içe makine / kalıp, gider grupları) 1.744.87'de kapsamda.
5. Ürün adı: "başka cihaz" yalnız yerel kipte aynı depoyla ikinci tarayıcı olarak sınandı (sunucu kipinde iki cihaz DEĞİL); geçmiş sınırından
   düşmüş stok satırı + ad değişikliğinde kimliksiz uyarısı çıkmaz; 335 / 340 / 070 / 310 / 275'teki adla bakan yerler bu turda değişmedi.
6. **SF-261130001: AÇIK — HÜKÜM YOK.** 93 salt okur sorgusunun canlı sonucu gelmeden "gösterim sorunu" ya da "veri eksik değil" denemez. Yerelde
   görülen iki mekanizma (fiyatın adla aranması, satış satırının eksi işareti) yalnız olası açıklamadır.
7. 92 §5.3–5.8 aynen geçerli; geri dönüşün sınırları ayrıca §3a'da.
