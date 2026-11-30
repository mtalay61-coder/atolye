# Yayın planı eki — 1.744.75 (renksiz varyant + renksiz barkodu 0000), 30 Kasım 2026

Bu ek `82-YAYIN-ONAY-PAKETI-1.744.71.md`'yi değiştirmez; istemci adayının 1.744.71'den 1.744.75'e ilerlediğini ve yayının neyi
değiştireceğini yazar. Hiçbiri yapılmadı: canlı veri, canlı barkod, paket kurulumu, main birleştirmesi, `surum.json`, yayın — her biri ayrı onay.

## İstemci adayı

| | |
|---|---|
| Dal | `claude/renksiz-varyant` (1.744.71 `2c60760` üstü) |
| Commit | `41e65fa` |
| Dosya | `atolye-erp-v1.744.75.html` · SHA-256 `761ba7ed420b2c5497982f00778d9fb27ba2cae6d1abd203f9e59dbbe72e3ee3` |
| İçerik | 1.744.71 + renksiz satır "Renksiz", başlıkta renk / renksiz / varyant ayrı, "Renk Ekle" ile "Renksiz varyanta renk ata" ayrı, yer tutucu ad "Standart" kaydına damgalanmaz (1.744.73); renksiz barkodu 0000 (1.744.74); belirsiz birleşik satıra barkod basılmaz / kod çözülmez (1.744.75) |
| Önkoşul | 1.744.71 ile aynı: Paket R en az sürüm 9 (canlıda R KURULU DEĞİL — geri alındı; aşağıya bakın) |

## 0000 geçişi — veritabanına YAZMAZ, yeni basılan barkodları DEĞİŞTİRİR

- Yayınla birlikte uygulama renksiz varyantın barkodunu ayrılmış 0000 renk koduyla hesaplar. Veritabanında hiçbir satır değişmez.
- Canlıda etkilenen: **26 renksiz varyant** (88): DENEME HAMMADDE, FUSPET (7 ölçü), MONTA ÇİVİSİ, SÜNGER (9 ölçü), TABAN ASTARI (8 ölçü).
  Barkodları `90·stok·0021·ölçü` → `90·stok·0000·ölçü`. Hiçbirinin stoğu ya da iptal edilmemiş hareketi yok (88: 0 / 0).
- **Yeni basılan etiket farklıdır.** Kartın Barkodlar sekmesi ve etiket basımı yeni barkodu verir.
- **Eski etiket okunur:** eski `…0021…` etiketi okutulunca aynı renksiz varyanta çıkar (gerçek Depo › Okut sınaması; sunucuda tek varyant kimliği).
- **0000 başka varyanta çıkmaz:** canlıda 0 kodlu renk / model rengi yok, tam barkod tekrarı yok (89, 90: 948 varyant, etkin + pasif).
- **"Standart" kaydına kimlikle bağlı varyantın barkodu değişmez** (canlıda böyle varyant 0 — 89 B, 90 D).
- **Geri dönüşte (1.744.72 / 1.744.48):** eski kod renksiz için yine 0021 basar. 0000'lı etiketleri eski çözücü de renksize eşler (077 eski
  kodu: renk kodu 0 → adı "Standart" olan varyant). Bu satır KODDAN okundu; geri dönüş istemcisiyle ekranda sınanmadı.
- Yayından sonra 0000'lı ve 0021'li etiketler bir süre birlikte dolaşır; ikisi de aynı varyanta çıkar. Basılı 0021 etiketlerin değişmesi
  gerekmez; yeniden basmak isteğe bağlıdır.

## Açık sınırlar (bu sürümde çözülmedi)

1. **Belirsiz birleşik varyant seçilemez.** Aynı ürün + ölçüde renksiz ve "Standart" kaydına bağlı varyant birlikte varsa istemcinin okuduğu
   görünüm ikisini TEK satır yapar (adla gruplama). 1.744.75 bu satıra barkod basmaz, okutulan kodu çözmez; ama renksiz varyant ayrı satır
   olarak hiç seçilemez. Canlıda bugün bu durum yok (89 D = 0, 90 D = 0, pasif dahil).
2. **Okut ekranı renksizi "Standart" yazar.** Depo › Okut (236, derlenmiş) renksiz satırın renk başlığını "Standart" gösterir; kartta "Renksiz".

## Paket R sürüm 11 — son durum (ayrı)

| | |
|---|---|
| Dal | `claude/paket-r-s11-kopya-dar` |
| Kod commit | `5de7526` (son sonuç commit'i `2e5f222`) |
| `78-r-uygula.sql` | SHA-256 `92857e1a62b947630c1356a3b388e7f3b7b3701a3a4712856f21b7eb6f061f9d` |
| `78-r-geri-al.sql` | SHA-256 `a9f067c1ebeb1de5604af848d3b38929402cf9efeefed5fb3b50d03df7c724cf` |
| Canlı | KURULU DEĞİL (sürüm 9 kuruldu, gözlemde KR081, geri alındı; S ve Y kurulu) |
| Regresyon | r-yerine 28/28 (sürüm 10'da 24/28, 9'da 16/28), r-sunucu 149/149, r-teslim-beden 64/64, y 38/38, s 30/30, r-api 29/29 + 67/67, LF/CRLF 4 sıra, 9 → 11 ve 10 → 11 yükseltme temiz, 1.744.71 ekran zincirleri, durdurma kipi |
| Duran yol | 1.744.71'in mamul rengi kimlikli yazdığı satırı geri dönüş istemcisi eksik model rengine kopyalayamaz (K4, ekran yol 3, KR081). Canlıda mamul rengi kimlikli satır 0. İstisna kullanıcı kararıyla genişletilmedi. |
| Canlıya denk | model rengi kombinasyon etiketiyle 1.744.48 ve 1.744.72 eski istemci yolları 3/3 |

İstemci 1.744.75 Paket R'nin kurulu olmasını ister (en az sürüm 9). Önerilen sıra 82'deki gibi: yedek → R sürüm 11 kurulumu (ayrı onay) →
salt okunur durum → istemci yayını (ayrı onay). Paket R'siz yayın yapılırsa 1.744.71 ve sonrası reçeteye bağlı tüketimi göndermez.
