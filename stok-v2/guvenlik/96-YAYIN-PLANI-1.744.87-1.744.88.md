# Yayın planı — aday 1.744.87 · geri dönüş 1.744.88 · Paket R sürüm 11 (1 Aralık 2026, KOD SABİT)

`95-YAYIN-PLANI-1.744.85-1.744.86.md`'nin yerini alır (92, 94, 95 tarihçe olarak kalır). Onay adımları ve geri dönüş koşulları 82 / 92 ile aynı.
**Hiçbiri yapılmadı ve her biri ayrı açık onay ister:** canlıya paket kurulumu, canlı veri / barkod değişikliği, main birleştirmesi,
`surum.json`, yayın, Supabase gün sonu fonksiyonunun yeniden yapıştırılması. **Bağımsız kod incelemesi beklenir.**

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
- **Ad düzeni (1.744.81 + 1.744.87):** kullanıcının oluşturduğu kayıt (`kayitKaynagi: "kullanici"`) adı oluşturma anında kelime başı büyük
  ("ve" → "Ve", "ile" → "İle"; kısaltma / kod istisnaları aynen) — sayfa yenilense, geçitsiz yoldan gitse de. Uygulamanın açtığı kart
  (`kayitKaynagi: "sistem"`) adı DEĞİŞMEZ ("Kesim işçiliği" aynen). Kapsam ve gerekçeli kapsam dışı: `AD-DUZENI-KAPSAM.md` §5.
  **Veri biçimi:** yeni kayıtlar `kayitKaynagi` alanını taşır (ürün / cari `ek` içinde, Tanımlar / Muhasebe jsonb; şema göçü yok). Geri dönüş
  1.744.88 kullanmaz ama korur (ürün ve cari için yazma / okuma denetlendi).
- **Bildirim (1.744.87):** telefonda alt menünün 8 px üstünde, "Tümü" listesinin altında (katman 515); masaüstü / tablette yeri değişmedi.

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
4. **Ad düzeni kapsam dışı yollar (gerekçeli):** hızlı renk / asorti ekleme, cari tipi, genel gider kalemi, içe aktarma — `AD-DUZENI-KAPSAM.md` §5.
   1.744.81'in geçit eksikleri (site grupları, iç içe makine / kalıp, gider grupları) 1.744.87'de kapsamda. Terk edince düzeltme yine 12 formda.
5. Ürün adı: "başka cihaz" yalnız yerel kipte aynı depoyla ikinci tarayıcı olarak sınandı (sunucu kipinde iki cihaz DEĞİL); geçmiş sınırından
   düşmüş stok satırı + ad değişikliğinde kimliksiz uyarısı çıkmaz; 335 / 340 / 070 / 310 / 275'teki adla bakan yerler bu turda değişmedi.
6. **SF-261130001: HÜKÜM YOK.** 93 salt okur sorgusunun canlı sonucu gelmeden "gösterim sorunu" ya da "veri eksik değil" denemez. Yerelde
   görülen iki mekanizma (fiyatın adla aranması, satış satırının eksi işareti) yalnız olası açıklamadır.
7. 92 §5.3–5.8 aynen geçerli.
