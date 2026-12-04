# 160 — Hammadde renk / ölçü kullanımı: kurulum, yayın ve geri dönüş planı (İNCELEMEYE SUNULDU, 4 Aralık)

**Onay durumu:** bu belgedeki HİÇBİR adım için onay yok. Canlı veriye yazma, sunucu kurulumu, yetim rezervasyon temizliği, `main`,
`surum.json` ve yayın ayrı ayrı açık onay ister. Belge yalnız sırayı, doğrulamayı ve geri dönüşü önceden görünür kılar.

Dal: `claude/hammadde-renk-olcu` (taban `main` 147b980 = yayındaki 1.744.114; dal main'in en son hâlini içeriyor, birleşme çakışması yok).
Tasarım ve kurallar: `155-HAMMADDE-RENK-OLCU-TASARIM.md`.

## 1. Bileşenler

| Bileşen | Dosya | Not |
|---|---|---|
| Sunucu paketi | `stok-v2/guvenlik/156-hammadde-renk-olcu-uygula.sql` | Önkoşul: Paket Y + Paket R 17 (dosya kendisi denetler, yoksa hiçbir şey yapmaz). `hy_surum() = 2`. Yeniden çalıştırılabilir. |
| Sunucu geri alma | `stok-v2/guvenlik/156-hammadde-renk-olcu-geri-al.sql` | Bir kartta bile değer varsa REDDEDER (veri kaybı yok). |
| İstemci | `atolye-erp-v1.744.116.html` (SHA-256 `8ac89d20b26266d23caeb12de80fdfcdf75fd580335bf935260b89f0ebc784ef`) | Alanları yalnız `hy_surum() >= 2` ise gönderir. |
| İstemci geri dönüş | `atolye-erp-v1.744.117.html` (SHA-256 `f87cbbe7bc4f25f2ab00dc270eec81fae3b138bc3ddf451c564856ccb0bc2a94`) | = 1.744.114 kodu. Uygulama yalnız YÜKSEK numaraya geçtiği için geri dönüş yeni numarayla. Fark 1.744.114'e göre yalnız sürüm numarası / tarih / not / geçmiş kaydı / hata ekranındaki sürüm metni (13 satır). |
| Salt okur | 154 (yapı sınıfı) · 157 (kilit) · 158 (rezervasyon) · 159 (varyant + reçete uyumu) | Her adımdan önce / sonra çalıştırılabilir. |

## 2. Sınama durumu (yerel)

- 156 sunucu: 93/93 (`test/inceleme/sonuc-hammadde-yapi/156-sunucu.txt`).
- 156 kurulum / ikinci kurulum / geri alma: LF ve CRLF temiz; değer varken geri alma reddedilir (`156-kurulum-geri-al.txt`).
- Paket R 17 regresyonu: 9 takım, 156'lı ve 156'sız şablonda başlık ve zaman damgası dışında BİREBİR aynı (`r17-regresyon.txt`).
  `r-sunucu`daki tek kalış (G2) iki şablonda aynı ve test düzeneği kaynaklı (155 §8; R'siz tabandan kurulunca 149/149).
- İstemci 1.744.116: `./yap.sh` bütün denetimler temiz; `./test/kosu.sh` birim + 276 senaryonun hepsi AYNI, çıkış 0 (yeni
  `senaryo-hammadde-yapi` dahil: seçimsiz matris engeli, renksiz + ölçüsüz kart, gizlenen düğmeler, KR121 iletisi, kabul, paket yokken
  alansız açılış). Koşu son istemci değişikliğinden SONRA yapıldı; o tarihten beri `src/` değişmedi.
- 157 / 158 / 159: yerelde iki şablonda, LF + CRLF, 156'lı ve 156'sız; aykırı fikstürlerle.
- 1.744.117: 1.744.114 ile satır satır karşılaştırıldı (yukarıda); ayrıca derlendi, denetimler temiz.

## 3. Kurulum sırası (önerilen; her adım ayrı onay)

0. **Ön durum (salt okur):** 157, 158, 159 — sonuçlar sohbete. Beklenen: reçete 0 satır (ya da 159 bölüm 3 boş), açık iş 0,
   22 kartta kilit yok; 159 bölüm 2 yalnız iki karışık kart.
1. **Sunucu: 156 uygula** (SQL Editor, dosyanın tamamı tek seferde). Yayındaki 1.744.114 etkilenmez: bütün kartların alanı boş →
   varyant / reçete / ürün yazması bugünkü gibi (sınama K/B, regresyon). Doğrulama:
   `select public.hy_surum();` → 2 · 157 yeniden → aynı sonuç.
   Geri dönüş: `156-...-geri-al.sql` (alanlar boşken her şeyi kaldırır).
2. **İstemci yayını:** `atolye-erp-v1.744.116.html` main'e, ardından `surum.json` → 1.744.116 (iki ayrı birleştirme; önce HTML Pages'te
   doğrulanır, sonra `surum.json`). Uygulama açılışta ve 10 dk'dan uzun arka plandan dönünce geçer.
   Doğrulama: başlatıcı 1.744.116'yı açıyor, SHA-256 eşleşiyor; Stok › Ürün Ekle'de hammadde için "Renk kullanımı" seçimi görünüyor.
3. **Kart kararları (kullanıcı, uygulamada):** her hammadde kartında "Renk / ölçü kullanımı → Belirle". 159 bölüm 1'deki "UYAN seçenekler"
   dışında bir seçim KR122 ile reddedilir (hiçbir şey değişmez). İki karışık kart: önce kullanıcı kararı (aşağıda §5); otomatik silme /
   birleştirme / düzeltme YOK. Karar verilmeyen kart boş kalır ve bugünkü gibi çalışır.
4. **Reçeteler:** yeniden giriş ZORUNLU DEĞİL. Girilen her yeni / değişen satır kartın yapısına göre denetlenir (KR123). Duran reçete
   varsa 159 bölüm 3 yalnız gerçek uyumsuzlukları listeler.

## 4. Geri dönüş

| Durum | Yapılacak | Etki |
|---|---|---|
| İstemci sorunu | `surum.json` → 1.744.117 (dosya önceden Pages'te hazır olmalı) | Ekranlar kalkar; sunucudaki değerler KORUNUR (eski istemci alanı göndermez, olağan yazma alanı değiştiremez — sınama B5). Belirlenmiş kartta yapıya aykırı varyant eklemeye çalışılırsa sunucu KR120 ile reddeder (sunucuda sınandı, V bölümü; eski istemcinin bu iletiyi genel kural reddi olarak göstermesi KODDAN — uçtan uca sınanmadı). |
| Sunucu sorunu, hiçbir kart belirlenmemiş | önce istemci 1.744.117, sonra `156-...-geri-al.sql` | Tam geri dönüş. |
| Sunucu sorunu, kart(lar) belirlenmiş | önce istemci 1.744.117; geri alma dosyası REDDEDER ("geri alma: N kartta") | Değerleri silmek KARARDIR: önce 159 çıktısı saklanır, sonra yönetici SQL Editor'da alanları elle boşaltır (bu belge bunu yapmaz), ardından geri alma. |
| Sıra | İstemci ÖNCE geri alınır | 1.744.116 sunucu paketi yokken alan göndermez (senaryoda sınandı); "Belirle" düğmesi o durumda işlevi bulamaz ve hata iletisi verir (KODDAN — uçtan uca sınanmadı). |

## 5. Karar bekleyen (kullanıcı)

1. Karışık iki kart (154 bölüm 2; ham adlar depoda yok): **Kart A** (deneme kartı) — renksiz 1 + renkli 1 varyant, ölçüsüz, kullanılmamış ·
   **Kart B** — 8 renkli varyant, 4 ölçüsüz + 4 Boyut. Varyant listesi 159 bölüm 2'den (canlı). Seçenekler kullanıcınındır: uymayan
   varyantı elle pasifleştirmek yetmez (pasif de sayılır, KR122); kart boş bırakılabilir.
2. Yetim rezervasyonların (25 satır) temizliği — kilit için gerekmiyor; isteğe bağlı, canlı yazma.
3. Temel katmanda ada bağlı çözüm (R17 `rct_varyant_coz`) ve rezervasyon / ambalaj yarışı — 155 §3 / §6.
