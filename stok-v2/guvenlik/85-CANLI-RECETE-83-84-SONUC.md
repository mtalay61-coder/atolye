# Canlı reçete salt okunur denetim sonuçları (83 + 84) — 30 Kasım 2026

Paket R geri alındıktan SONRA (S ve Y kurulu, R KURULU DEĞİL) kullanıcının SQL Editor'de çalıştırdığı iki salt okunur sorgunun
özeti. Ham döküm depoya konmadı; yalnız sayılar ve kimliksiz iki satır. **Bu sonuçlar "veri doğru" demek değildir**: yalnız
kimlik / ad / kayıt / varyant tutarlılığına bakar; miktarın, hammadde seçiminin ve prosesin işletme açısından doğruluğunu sınamaz.
Hiçbir satır düzeltilmedi, kimlik doldurulmadı.

| Sorgu | SHA-256 |
|---|---|
| `83-canli-recete-emir-salt-okur.sql` | `99ab160cbae45ea239091d67cb59871f3947ac7d3de80eeee2a966b4965c2c8b` |
| `84-canli-recete-olcu-kimliksiz-salt-okur.sql` | `a1edd8998428014253f4f2c4c2e2ea8a2decab88d89ac818968b9ae9b7af739c` |

## 83 — hammadde rengi, mamul rengi / bedeni, satır kimliği, proses, miktar, emir
- 222 reçete satırı, 3 ürün. Hammadde rengi: H1 yer tutucu 90 · H2 kimlik boş + gerçek renk adı 1 · H9 tamam 131.
- Mamul rengi M3 222; mamul bedeni B1 47, B4 175. Satır kimliği tekrarı / boşluğu 0; proses / miktar sorunu 0.
- Emir 10001 · DENEME ÜRÜN: kimlik tamam, 40×2, iş 0 (dokunulmaz).

## 84 — A · renk kimliği taşımayan satırlar (doğrudan; toplam 2 / yer tutucu 1 / gerçek renk 1)
| Ürün | Satır kimliği | Hammadde | Renk adı | `renkId` | Ad yer tutucu mu | Ölçü / `olcuId` |
|---|---|---|---|---|---|---|
| DENEME ÜRÜN | `recete-mx385amt-19dt` | DENEME HAMMADDE | Bej | anahtar yok | HAYIR (83'teki H2) | Standart / anahtar yok |
| DENEME ÜRÜN | `recete-mx385amt-l9bs` | DENEME HAMMADDE | Standart | anahtar yok | EVET (83'te H1 içinde sayıldı; kimlik gerekmez) | Standart / anahtar yok |

İkisi de DENEME ürününde; gözlem sırasındaki KR081 ("Bej" / "Standart") bu iki satırın birbirinin yerine geçmesinden doğdu.
Kimlik doldurulmadı; H2 satırının kimliği tahminle yazılmaz (kullanıcı kararı).

## 84 — B · hammadde ölçüsü (83 KAPSAMIYORDU)
- `olcuId` dolu satır: **0 / 222**. Hiçbir reçete satırı hammadde ölçüsünü kimlikle taşımıyor.
- Ö1 ölçü yer tutucu (Standart / boş): 47 · Ö2 kimlik boş, ad hammaddenin varyantlarında TEK kayda çıkıyor: 175.
- Ö3 (ad varyantta yok), Ö4 (belirsiz), Ö5 kayıtsız, Ö6 çelişkili, Ö7 pasif, Ö8 KR062 grup uyuşmazlığı, Ö9 varyantta yok: **0**.
- Ö2 satırları 27001 ve 27181 ürünlerinde (TABAN ASTARI, SÜNGER, MT268 TABAN, KUTU, BARET/HALKA TOKA, LADY BOSS LIGHT TERMO TABAN, FUSPET, KOLİ).
- Paket R (9 ve 10) ölçü kimliği BOŞ satırda ölçü denetimi yapmaz (kural yalnız kimlik doluysa çalışır; değişen satırda kimlik
  dolu ama ad değişmişse adı tek kayda çıkan kimlik yazılır). Yani 175 satır R kurulumunu ve kaydı engellemez; ama tüketimde
  hammadde ölçüsü AD üzerinden bulunur — kimlik bağı yok. Bu bir veri doldurma işi olarak AÇIK kalır; onaysız yapılmaz.
