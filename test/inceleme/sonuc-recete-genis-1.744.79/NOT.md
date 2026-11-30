# recete-genis · 1.744.79 tam takımda FARKLI (açık bulgu, altın değişmedi)
- Paralel koşu (KOSU_IS=4): `"zoom": "1"` (altın `"1.1"`). Diğer bütün alanlar aynı. İlk çıktı: `ilk-paralel-FARKLI.txt`, çıkış kodu 0.
- Tek başına üç tekrar: üçü AYNI (`tek-basina-*.txt`). Tekrarın geçmesi kök neden kanıtı DEĞİLDİR.
- Senaryo "Büyük" boyut ayarını localStorage'a yazıp sayfayı yeniler, sabit beklemelerden (300 + 2300 ms) sonra kökün zoom değerini okur.
  Olası (kanıtlanmamış) açıklama: yük altında ayar bu sürede uygulanmadan ölçülüyor. Geri dönüş kodu 1.744.48 ile aynı; aday 1.744.78'in
  aynı koşusunda bu senaryo AYNI çıktı.
