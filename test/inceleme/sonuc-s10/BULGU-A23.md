# Sürüm 10 · r-api A23 KALDI — kopya kuralı, çelişkili yeni satırın kimliğini addan yeniden yazdı (AÇIK BULGU)

Beklenen çıktı DEĞİŞTİRİLMEDİ. Kod commit 5b6f233.

- Başlangıç (r-api-sina.sh 27-28): s1 = ASTAR · mamul Siyah · renk Siyah / r-siyah · miktar 2; s2 = aynı, renk Kahve / r-siyah (çelişkili).
  A22, s2'nin miktarını 7 yaptı.
- A23 yükü (yeni kimlik kopya-s2): renk Kahve + renkId r-siyah, mamul Siyah, miktar 2. Beklenen 400 KR081; görülen 204.
- Sınama veritabanında yazılan satır: {"id":"kopya-s2","renk":"Kahve","renkId":"r-kahve",...}. Kimlik r-siyah → r-kahve, ADDAN.
- Neden: rct_kopya_anahtar renk / mamulRenk / mamulRenkId dışındaki her alanı karşılaştırır. Yük s1 ile (renkId, miktar, hammadde,
  mamul bedeni, beden) aynı → tek aday s1 → "__kopya" + bayat (kimlik kaynakla aynı, ad farklı) → kimlik yeni addan bulundu.
  s2'nin miktarı 2 kalsaydı aday iki çift olurdu → belirsiz → KR081. Sonuç sıraya bağlı.
- Sunucu açısından bu yük, 1.744.48 "eksik hücre" kopyasıyla (ekran yolu 3) aynı içeriktedir; ikisi şu kuralla ayırt edilemiyor.
- Fark: hücre yolu kopyayı BAŞKA bir model rengine yapar (mamulRenk kaynaktan farklı). A23'te mamul rengi kaynakla aynı.
  Önerilen daraltma (UYGULANMADI, onay bekler): kopya eşleşmesi yalnız mamul rengi kaynaktan farklıysa; aynı mamul rengine kopya →
  eşleşme yok → satır eski satırsız denetlenir → KR081.
