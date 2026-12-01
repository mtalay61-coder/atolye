# YAYIN ONAYINA SUNULAN PLAN — aday 1.744.90 · geri dönüş 1.744.91 · Paket R sürüm 11 (1 Aralık 2026, KOD SABİT)

`96-YAYIN-PLANI-1.744.87-1.744.88.md`'nin yerini alır (92, 94–96 tarihçe olarak kalır). Onay adımları ve geri dönüş koşulları 82 / 92 ile aynı.
**Hiçbiri yapılmadı ve her biri ayrı açık onay ister:** canlıya paket kurulumu, canlı veri / barkod değişikliği, main birleştirmesi,
`surum.json`, yayın, Supabase gün sonu fonksiyonunun yeniden yapıştırılması. **Doğrulamalar temiz (§4). Yayın için kullanıcının AÇIK ONAYI beklenir; canlıya hiçbir şey uygulanmadı. K1, `recete-genis`, SF-261130001 AÇIK.**

## 1. Commit'ler ve özetler

| Bileşen | Dal | Kod commit | Sınama sonucu commit | Dosya · SHA-256 |
|---|---|---|---|---|
| İstemci **1.744.90** | `claude/gun-sonu-kimlik` | `2698ae0` (HTML + altın; kod `e2bbe06`) | `93ea340` | `atolye-erp-v1.744.90.html` · `315e340f04fcac27bd0428c1e9f31c2d770342ab8aa55bd06f843761249cd6a9` |
| Gün sonu e-posta fonksiyonu (adayla) | `claude/gun-sonu-kimlik` | `2698ae0` | — | `supabase-gun-sonu-fonksiyonu.ts` · `e989099505e2aeda9b8d6905ed13a9baa961dcbe1c48d134b2a8f840e8bd6ccd` |
| Geri dönüş **1.744.91** (1.744.48 kodu) | `claude/geri-donus-1744-91` | `cd8e69d` | `93ea340` (adayın dalında, zincir-90) | `atolye-erp-v1.744.91.html` · `91a6ef2b25688a3b7bebedae01972a6963e0758472dfc2be587514969d3e9804` |
| Gün sonu e-posta fonksiyonu (geri dönüşte) | `claude/geri-donus-1744-91` | `cd8e69d` | — | `supabase-gun-sonu-fonksiyonu.ts` · `3b919e2140e547af80628be6b0bbfc3f3f3ec0a818c8b976bb35275def84aaeb` (yayındaki `main` dosyasıyla aynı) |
| **Paket R sürüm 11** | `claude/paket-r-s11-kopya-dar` | `5de7526` | `2e5f222`, `f879c95` | 92 §1 (değişmedi) |
| Yayındaki sürüm | `main` | `5937c33` | — | `atolye-erp-v1.744.48.html` · `9a3d8786e4e659e884bd2f5f6417fa1f791cbc2f2475de54ff741a314276723d` |

1.744.90 içerir: 1.744.78 (renksiz varyant / 0000, `0708c1a`) + 1.744.80 (sekme geçişi) + 1.744.81 (yeni kayıtlarda ad düzeni) + 1.744.83
(ürün adı değişince kimlikle) + 1.744.87 (ad düzeni kayıt kaynağıyla, bildirim alt menünün üstünde; `ae724ea`) + 1.744.89 / 1.744.90 (gün sonu
ekran / e-posta / Excel ürün KİMLİĞİYLE gruplar; ürün bağı doğrulanamayan satır ayrı ve işaretli; `ac35735`, `e2bbe06`). Aday dalı 1.744.87'nin
HTML commit'inden (`27a8613`) açıldı; 1.744.87'nin ondan sonraki iki senaryo altını (`8d9af1e`) bu dala alındı (`e68bbcb`).
1.744.82 / 1.744.84 / 1.744.86 / 1.744.88 (önceki geri dönüşler) adayın altında — kullanılmaz; yerine 1.744.91.

`surum.json` (yayın anında, main'de): `{"surum": "1.744.90", "url": "atolye-erp-v1.744.90.html", "not": "<1.744.90 SURUM_NOTU>"}` · geri dönüşte
`{"surum": "1.744.91", "url": "atolye-erp-v1.744.91.html", "not": "Önceki sağlam sürüme (1.744.48) dönüş — işlev aynı, yalnız sürüm numarası yüksek"}`.

## 2. Önerilen sıra (82 / 92 ile aynı; her adım ayrı onay)

1. Gece yedeği iş akışını el ile başlat, tamamlandığını doğrula.
2. Paket R sürüm 11 (92 §1 özetleri) → durum sorgusu `99 | GENEL | KURULU`, sürüm 11. Gözlem.
3. İstemci 1.744.90 yayını (`surum.json`).
4. **Yeni:** gün sonu e-posta raporu için `supabase-gun-sonu-fonksiyonu.ts` (1.744.90, `claude/gun-sonu-kimlik`, özet §1) Supabase'e yeniden yapıştırılır. Yapıştırılmazsa
   e-posta raporu eski davranışta kalır (eski ad, adla son alış) — uygulamadaki gün sonu ekranı yine düzelir.
5. Sorunda: istemci → **1.744.91**. Paket R gerekirse `78-r-durdur.sql` ya da `78-r-geri-al.sql`. Gün sonu fonksiyonunun geri dönüş hâli `cd8e69d`'deki dosya (yayındaki main'inkiyle aynı).

## 3. Yayının değiştirdikleri (92 §3'tekilere ek)

- **Ürün adı (1.744.83, adayda):** fiş ve gün sonu ürünü kimlikle bulur, güncel adı gösterir; işlem anındaki ad cari satırında kalır ve Fişler'de
  parantez içinde görünür. Geçmiş kayıtlar DEĞİŞTİRİLMEZ. Fiş fiyatı stok–cari ortak hareket kimliğiyle. Son alış / maliyet / gün sonu stok
  fiyatı ürün kimliğiyle; kimliği çözülemeyen eski alış satırı hiçbir karta bağlanmaz (ürün kartında "bağlanmadı" uyarısı).
  **Görünür değişiklikler:** aynı fişte aynı ürünün farklı fiyatlı satırları artık ayrı satır ve doğru tutar (eskiden tek satır, son fiyat ×
  toplam miktar); aynı adlı iki ayrı kart ayrı satır ve ayrı maliyet; satış fişi detayında TUTAR artık dolu (eskiden "—").
  **Maliyet değişebilir:** adı sonradan değişmiş hammaddelerde maliyet kart fiyatından son alış ortalamasına döner; aynı adlı iki kartın
  ortak ortalaması ayrılır; kimliksiz eski alışlar ortalamadan çıkar.
- **Veri biçimi:** yeni cari satırları `urunId` taşır (bulutta `ek` içinde; şema göçü yok). Geri dönüş 1.744.91 bu alanı kullanmaz ama korur
  (yazarken `ek`e gider, okurken köke açılır — denetlendi).
- **Ad düzeni (1.744.81 + 1.744.87) — BÜTÜN YENİ KAYITLAR DEĞİL:** kullanıcının oluşturduğu kayıt, `kullaniciKaydi` ile işaretlenmiş YOLLARDAN
  açıldıysa (`kayitKaynagi: "kullanici"`), adı oluşturma anında kelime başı büyük olur ("ve" → "Ve", "ile" → "İle"; kısaltma / kod istisnaları
  aynen) — sayfa yenilense, geçitsiz yoldan gitse de. Uygulamanın açtığı kart (`kayitKaynagi: "sistem"`) adı DEĞİŞMEZ ("Kesim işçiliği" aynen).
  **Kapsam DIŞI kalan yollarda ad yazıldığı gibi kaydedilir (açık, §6.4):** ürün / reçete / sipariş formlarındaki hızlı renk ekleme ve hızlı
  asorti oluşturma, cari tipi, genel gider kalemi, içe aktarma (Excel / yedek); var olan kayıtların adları da değişmez. Liste ve gerekçeler:
  `AD-DUZENI-KAPSAM.md` §5. Alanı terk edince görünür düzeltme yine yalnız 12 formda.
  **Veri biçimi:** yeni kayıtlar `kayitKaynagi` alanını taşır (ürün / cari `ek` içinde, Tanımlar / Muhasebe jsonb; şema göçü yok). Geri dönüş
  1.744.91 kullanmaz ama korur (ürün ve cari için yazma / okuma denetlendi).
- **Gün sonu (1.744.89 / 1.744.90):** fiş, üretim ve diğer stok hareketi satırları ürün KİMLİĞİYLE gruplanır (ekran, HTML / e-posta, Excel):
  aynı adlı iki kart ayrı satır, kart yeniden adlandırılınca toplamlar aynı, görünen ad güncel; proses atamasında model adı güncel. Ürün bağı
  doğrulanamayan (eski, kimliksiz) fiş satırı tahminle bağlanmaz: kendi satır kimliğiyle ayrı ve "(ürün bağı doğrulanamadı)" işaretli —
  böyle bir kalemin her beden satırı ayrı satırda görünür.
- **Bildirim (1.744.87):** telefonda alt menünün 8 px üstünde, "Tümü" listesinin altında (katman 515); masaüstü / tablette yeri değişmedi.

## 3a. GERİ DÖNÜŞ 1.744.91'İN BİLİNEN SINIRLARI (kod 1.744.48 ile aynı — hepsi geri dönüşte GEÇERLİ)

Geri dönüş yalnız numarası yüksek 1.744.48'dir; 1.744.49–1.744.90'daki düzeltmelerin HİÇBİRİNİ taşımaz. Geri dönüş kararından önce bilinmeli:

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
8. **Gün sonu:** ürünleri ADLA gruplar — aynı adlı iki kart tek satırda toplanabilir, ad değişince satırlar bölünür; ürün bağı doğrulanamayan satır
   işaretlenmez (1.744.89 / 1.744.90 yok).
9. **Ad düzeni yok:** yeni kayıtlar yazıldığı gibi kaydedilir. Adayın yazdığı `urunId` ve `kayitKaynagi` alanları kullanılmaz ama silinmez.
10. Gün sonu e-posta fonksiyonu: aday için yeniden yapıştırıldıysa geri dönüşte `cd8e69d`'deki dosya (özet §1) yeniden yapıştırılmalı;
   yapıştırılmazsa e-posta raporu adayın davranışında kalır (uygulama ekranı geri dönüşün).

## 4. Doğrulamalar (kod sabitken; zincir-90, `93ea340`) — TEMİZ

Sayım: her senaryo tek sınıfa girer — toplam = AYNI + FARKLI + HATALI + diğer.

| | Aday 1.744.90 (`2698ae0`) | Geri dönüş 1.744.91 (`cd8e69d`) |
|---|---|---|
| `kosu.sh` | 275 = 275 AYNI + 0 FARKLI + 0 HATALI + 0 diğer · birim BAŞARISIZ 0 | 274 = 274 AYNI + 0 + 0 + 0 · birim BAŞARISIZ 0 |
| Ekran (yerel) | renksiz-varyant 9/9, renksiz-barkod-okut 9/9, renksiz-barkod-depo-yok 5/5, sekme-gecis 10/10, bildirim-alt-menu 14/14, ad-duzen 15/15, urun-adi-kimlik 16/16 | — |
| × Paket R 11 (b12_vosyr11) | reçete zinciri 12/12, emir kimlik 8/8, teslim×beden 5/5, kısmi teslim 8/8, ürün kartı kimlik 11/11, recete-renk-tuketim ölçüm raporu (sayacı yok; 1.744.87 ile birebir) | 0000 okutma 4/4 |
| Gün sonu kimlik | `birim-gun-sonu-kimlik` 16/16 (önce: 1.744.87'de 8, 1.744.89'da 6 adım KALDI) | — |

Önceki sürümlerin önce / sonra kanıtları 96 §4 ve `stok-v2/*.md` belgelerinde. Altın değişiklikleri: `8d9af1e` (1.744.87), `2698ae0` (`gun-sonu`:
tohumdaki kimliksiz satır artık işaretli; tutar / miktar aynı).

## 6. Açık bulgular (ayrı ayrı)

1. **K1 — Tanımlar yazmasının başlamaması: AÇIK.** 92 §5.1 aynen. 1.744.81 / 1.744.83 / 1.744.85 / 1.744.87 / 1.744.90 takımlarında `tanim-is-sirasi` AYNI — kök neden kanıtı değildir.
2. **`recete-genis` — AÇIK.** Geri dönüş 1.744.84 takımında FARKLI (zoom `1` / altın `1.1`, ilk çıktı `f7c49a4`'te), 1.744.86 / 1.744.88 / 1.744.91 takımlarında AYNI;
   aday takımlarında AYNI. Geçen koşular kapatma kanıtı değildir; nedeni belirlenmedi.
3. **Bildirim alt menüyü örtüyordu — 1.744.87'de DÜZELTİLDİ (yayınlanmadı).** `BULGU-BILDIRIM-ALT-CUBUK.md`. Geri dönüş 1.744.91 bu hatayı taşır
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

## 7. ONAY İÇİN — her biri ayrı açık onay (hiçbiri yapılmadı)
1. Gece yedeği (el ile) · 2. Paket R sürüm 11 kurulumu (92 §1 özetleri) · 3. `claude/gun-sonu-kimlik` → `main` birleştirmesi ve `surum.json` 1.744.90
(GitHub Pages yayını) · 4. Gün sonu e-posta fonksiyonunun (özet §1) Supabase'e yapıştırılması · 5. Geri dönüş dalı (`claude/geri-donus-1744-91`)
yalnız sorun anında. SF-261130001 salt okur sorgusu (93) yayından bağımsız; canlı sonucu istenirse kullanıcı SQL Editor'da çalıştırır.
