# Sürüm 11 regresyonu (5de7526) — ekran yol 3 notu

- `ekran-1.744.48/1.744.72 eski istemci reçete rengi` (varsayılan kurulum) 2/3: yol 3 (eksik model rengi hücresine kopya) KR081.
  Kaynak satır 1.744.71'in yazdığı gibi MAMUL RENGİ KİMLİKLİ; eski istemcinin kopyası aynı kimliği taşır → sürüm 11'de "aynı mamul rengi"
  → istisna yok → KR081. Bu r-yerine K4 ile AYNI yoldur; kullanıcı kararıyla istisna genişletilmedi. DURAN YOL: 1.744.71 yayınlanıp
  sonra 1.744.72'ye dönülürse, 1.744.71'in yazdığı satırı geri dönüş istemcisi eksik model rengine kopyalayamaz.
- Aynı koşudaki `MAMUL KİMLİKSİZ (canlıya denk)` satırları GEÇERSİZ kurulumla koştu: satırdan mamulRenkId çıkarılsa da 1.744.48 açılışta
  model rengi adını ("Siyah") Tanımlar'ın düz renk listesinde bulup kimliği damgalıyor (045 `renkKimlikleriniDamgala`).
- Düzeltilmiş kip (model renkleri canlıdaki gibi kombinasyon etiketi, "1068 - Siyah" / "1058 - Taba"; düz renk listesinde yok → damga
  tutmaz; canlı 83: mamul rengi kimliği dolu 0): `ek-1.744.48-…-CANLIYA-DENK.txt` ve `ek-1.744.72-…-CANLIYA-DENK.txt` → 3/3 ve 3/3.
  Yol 3 (1.744.48'in gerçek hücre kopyası) kabul, kopya kimliği addan r-kahve, kaynak değişmedi.
- Diğer bütün satırlar geçti (r-yerine 28/28, r-sunucu 149/149, r-api 29/29 + 67/67, LF/CRLF dört sıra, 9 → 11 ve 10 → 11 yükseltme).
