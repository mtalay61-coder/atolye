# Açık işler — Paket R sürüm 12'nin kapsam dışı bıraktığı yollar (1 Aralık 2026)

R12 (KR094) yalnız şunu durdurur: işaretli (1.744.69+) teslimde adımın reçete satırı var ve hiçbiri emrin **mamul rengine** uymuyor.
Aşağıdaki yollarda hammadde düşülmeden yalnız mamul yazan teslim R12 kurulduktan sonra da **kabul edilir**. Hiçbiri bu turda değiştirilmedi.

## AÇIK-1 · Beden eşleşmesi

- **Durum:** rengi uyan satır var ama hiçbiri bu teslimin bedenine düşmüyor (ör. satır yalnız 41 için, teslim 40). Beklenen tüketim boş →
  yalnız mamul yazılır, kabul edilir.
- **Kanıt:** `ekran-uretim-cikan` UB (1.744.92 × R11 ve × R12): DERİ 0, mamul +2, kabul; kart "uymuyor" uyarısı gösterir.
- **Neden ayrı:** kısmi teslimde bedenin bu teslimde olmaması MEŞRUDUR (40 ve 41'li işte yalnız 41 teslim — 40'ın satırı bu teslimde
  tüketilmez). Renk kuralı gibi "satır var, hiçbiri uymuyor" sayımı beden için yanlış ret üretir; doğru ölçüt "emrin TAMAMINDA hiçbir
  bedene uyan satır yok" olmalı (teslim değil emir düzeyi).
- **Karar bekleyen:** emir düzeyinde beden boşluğu (satır var, emrin hiçbir bedenine uymuyor) R13 olarak durdurulsun mu? Etkisi 102'ye
  benzer bir salt okur sorguyla önce ölçülür.

## AÇIK-2 · Eski istemci (işaretsiz fiş)

- **Durum:** `fis.ek.receteTuketimi` işareti göndermeyen istemci (1.744.69 öncesi; canlıda 1.744.48 ya da daha eski, açık kalmış sekme /
  güncellenmemiş kurulu uygulama) için sunucu teslim denetimini hiç yapmaz (`78-r-uygula.sql` sürüm 8'den beri: "eski istemci: bugünkü
  yol"). R12 de bu yola dokunmaz.
- **Kanıt:** `r-recete-acik-sina.sh` C1 (R12): renk uymayan reçete, işaretsiz yük → kabul.
- **Risk ölçüsü:** yayındaki sürüm 1.744.90; istemciler açılışta ve 10 dk arka plandan dönünce yeni sürüme geçer. Eski istemcinin bugün
  yazıp yazmadığı 100 sorgusunun "istemci" sütunundan (işaretsiz + yayın sonrası dönem) izlenebilir.
- **Karar bekleyen:** işaretsiz ÜRT teslimleri sunucuda tümden reddedilsin mi (eski istemciyi zorla günceller; geri dönüş istemcisi
  1.744.48 tabanlı olursa onu da durdurur — 1.744.93 işaretli olduğu için etkilenmez)?

## AÇIK-3 · Diğer atlanan durumlar (bilgi)

- Tamir işinde hiçbir hammadde seçilmemiş (`tamir_hammaddeler` boş) → sayılacak satır yok, kabul (r-recete-acik D1). Tasarım gereği.
- Satırın hammadde kartı silinmiş → sayılmaz, kabul (E1). 102 bunu "reçetesiz adım" sayar.
- İlk kısmi teslimde elle verilenin tamamı düşülmüş ESKİ kalan iş (`hammaddeDusuldu`, liste yok) → denetlenmez.
- Durdurma kipi 1.744.69+ istemcide reçeteli teslimi tümden durdurur (103 §4b) — ayrı karar.

Hepsi açık; K1, `recete-genis`, SF-261130001 de açık.
