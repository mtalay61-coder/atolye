# 121 · AÇIK-7 canlı tarama sonucu (2 Aralık, 120 salt okur, kullanıcının çıktısı)

`120-acik7-recete-renk-kimlik-tarama-salt-okur.sql` (SHA-256 `5b39aed9daf545cab732fe1f796e8440a6c68ef72fb0403e472f7d601bad7d59`).

**Özet:** reçete satırı 225 · renk kimliği dolu 224 · mamul renk kimliği dolu 4 · **K1 0 · K2 0 · K3 0 · M1 0 · M2 0** → teslimi durduran
satır YOK, açık üretim etkilenmiyor. **K4 (yer tutucu + kimlik) 91** · K5 (karışık hammaddede yer tutucu) 3.

| Grup | Satır | Ürünler / hammaddeler | Kimlik | Kaynak |
|---|---|---|---|---|
| K4-a | 89 | 27001 (1022, 1027, 1032, 1053) ve 27181 (1001, 1052) · SÜNGER, TABAN ASTARI, MONTA ÇİVİSİ, FUSPET | `renk-mwbwi57k-hftl` → Tanımlar'daki gerçek **"Standart"** kaydı | 1.744.73 öncesi okuma damgası (`045 renkKimligiBul` "Standart" adını o kayda bağlıyordu; 1.744.73'te durduruldu, mevcut veri değişmedi). Kopya izi YOK. |
| K4-b | 2 | Deneme Ürün · 1047 - BEJ NAPA, 1069 - Haki Napa · DENEME HAMMADDE | `renk-mw7p2114-l7k6` → **Bej** | **AÇIK-7 kopya hatası** (KOPYA İZİ; 055 `grupYeniRenkSatirlari` Bordo Süet → Bej satırını kopyalarken kimliği taşıdı). |
| K5 | 3 | Deneme Ürün · DENEME HAMMADDE (Bej + renksiz) | — | Bilgi; 1068 - Siyah satırına uyan açık üretim 1 (10003). |

**Etki:** sunucu (Paket R ≥ 11) yer tutucu adlı satırda kimliği yok sayar → 91 satırın hepsi bugün renksiz varyanta tüketir; davranış doğru.
Kimlikler yalnız kayıtta tutarsız. **Öneri (sorgu: KESİN):** 91 satırda kimliği boşaltmak tüketimi değiştirmez. Canlı veri düzeltmesi
için kullanıcı onayı yok — yapılmadı. K5'teki renksiz seçiminin doğruluğu kullanıcı kararı (deneme ürünü).
