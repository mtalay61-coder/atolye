# Yayın seçeneği — 1.744.92 tek başına (Paket R sürüm 12'siz) · 1 Aralık 2026

Amaç: sunucu kararı (R12) beklenirken üretim kartındaki "Çıkan 0 · eksik" gösterim hatasını gidermek. **Yapılmadı; ayrı açık onay ister.**
103'teki birleşik planın yerine değil, onun 4. adımının öne alınmış hâlidir; R12 ayrıca ve sonra kurulabilir ya da hiç kurulmayabilir.

## 1. Kesin dosyalar

| | Dal · commit | Dosya · SHA-256 |
|---|---|---|
| Aday **1.744.92** | `claude/uretim-cikan` · kod `a876ca8`, derleme `8ee6710` (sınama ekleri `0affb53`, HTML değişmedi) | `atolye-erp-v1.744.92.html` · `2d55114e115c548f6b435b547018d9ebff20c2305c2b13a2b69aaee25cf7ed52` |
| Geri dönüş **1.744.93** (= 1.744.90 kodu) | `claude/geri-donus-1744-93` · `45a485e` (sınama `5170d6e`) | `atolye-erp-v1.744.93.html` · `4228806137b22026504a329d6542760184dd773d47a34631b862b5c885b7ad2b` |
| Yayındaki | `main` `40001ef` | `atolye-erp-v1.744.90.html` · `315e340f04fcac27bd0428c1e9f31c2d770342ab8aa55bd06f843761249cd6a9` |

`surum.json` (yayında):
```json
{"surum": "1.744.92", "url": "atolye-erp-v1.744.92.html", "not": "Üretim kartı proses detayında Çıkan sütunu sunucu fişli teslimlerde de doğru (üretim kimliği ve proses bağıyla); reçete satırı olup bu üretime uymayan proses, reçetesiz prosesten ayrı uyarıyla gösteriliyor"}
```
`surum.json` (geri dönüşte): `{"surum": "1.744.93", "url": "atolye-erp-v1.744.93.html", "not": "Önceki sağlam sürüme (1.744.90) dönüş — işlev aynı, yalnız sürüm numarası yüksek"}`

## 2. Neden R12'siz güvenli

- 1.744.92 yalnız `src/310-uretimkarti.jsx` gösterimini değiştirir (+ sürüm sabitleri). Fiş yükü, sunucu çağrısı, veri biçimi DEĞİŞMEDİ;
  gün sonu fonksiyonu DEĞİŞMEDİ (Supabase'e yapıştırma gerekmez).
- Canlıdaki sunucu (Paket R sürüm 11) ile sınandı: `ekran-uretim-cikan` 1.744.92 × R11 **13/13** (`sonuc-ekran-uretim-cikan-1.744.92-r11.txt`):
  tam / kısmi / geri al / yeniden teslim Çıkan doğru, eski usul kayıt net, reçetesiz adım ↔ "satır var, uymuyor" ayrı ileti.
- R12 kurulmadan, renk uymayan teslim bugünkü gibi **kabul edilmeye devam eder** (R11). 1.744.92 bunu engellemez; yalnız teslimden sonra
  kartta "Güncel reçetede bu proses için N satır var ama hiçbiri bu üretimin rengine / bedenine uymuyor" uyarısı görünür.
- Tam takım: `kosu.sh` 275 senaryo · 275 AYNI · 0 FARKLI · 0 HATALI · 0 diğer; birim ✗ yok. `yap.sh` temiz.

## 3. Adımlar (her biri ayrı onay)

1. Gece yedeği iş akışı → geri yükleme sınaması AYNI, OneDrive doğrulaması (son başarılı koşu bilgisi rapora yazılır).
2. `claude/uretim-cikan` → `main` birleştirmesi: yalnız `atolye-erp-v1.744.92.html` + `src` + sınama dosyaları; ardından `surum.json` yukarıdaki
   içerikle. Birleştirmeden önce dalın HTML'inin SHA-256'sı bu belgedekiyle karşılaştırılır; Pages sonrası canlıdaki dosya da.
3. Gözlem: üretim kartında tamamlanmış bir prosesin detayı (ör. 10001 Kesim → DENEME HAMMADDE Bej 2 / 2 beklenir).
4. Sorunda: `surum.json` → 1.744.93 (geri dönüş, numarası adaydan yüksek; istemciler kendiliğinden geçer). Veri dönüşümü yok.

## 4. Bilinen sınırlar

- Kısmi teslimde adım tamamlanmadığı için tablo görünmez (değişmedi).
- Beklenen sütunu GÜNCEL reçeteden; reçete teslimden sonra değiştiyse beklenen de değişir (ileti bunu söyler).
- Geri dönüş 1.744.93'te gösterim eski hâline döner (Çıkan 0) — 1.744.93 × R12 sınamasında 6 madde bu yüzden kaldı (beklenen).
