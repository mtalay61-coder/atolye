# 125 — YAYIN PAKETİ 1.744.100 (renkli hammaddede otomatik renksiz yok) · geri dönüş 1.744.101

Tarih: 2 Aralık 2026. Yayın dalı `claude/yayin-1744-100` (taban main `1d66bd3` = YAYINDAKİ 1.744.98; main dalın atası).
Geliştirme dalı `claude/yeni-renk-bos`, geri dönüş dalı `claude/geri-donus-1744-101`.

**Onay durumu:** yalnız hazırlık onaylandı. Main birleştirmesi, `surum.json`, yayın ve canlı veri değişikliği onay kapsamında DEĞİL.
Bu dal `surum.json`'a dokunmaz (1.744.98'de kalır).

## 1. Dosyalar ve özetler

| Dosya | Ne | SHA-256 |
|---|---|---|
| `atolye-erp-v1.744.100.html` | aday (sınanan dosya) | `babb664c47ad70a2bf7aa7dae133aa585a6610fa8bb5af0b7f66bdf1f4c96a75` |
| `atolye-erp-v1.744.101.html` | geri dönüş: 1.744.98 kodu, numarası adaydan yüksek | `1a29d22da254296e8c264019b444f042bf0a3c5fad241a7b0c80a5a3b58ad418` |
| `atolye-erp-v1.744.98.html` | YAYINDAKİ (main'de, değişmez) | `2e5dd3832882fbd3d27ed077e55abdf2362ab12f662075da271ffe77d53f3404` |

1.744.101 ile 1.744.98 arasındaki tek kaynak farkı `src/015-sabitler.jsx` (SURUM, not, geçmiş kaydı) — `git diff 1d66bd3 claude/geri-donus-1744-101 -- src`
başka dosya göstermez (satır haritası hariç).

## 2. Ne değişiyor (kullanıcı kararı, 2 Aralık)

Kullanıcı (1.744.98 canlıda): "beyaz yeni renk ekledim otomatik renksiz ile eşleşti … otomatik renksiz ile eşleşmemeli uyarı verip boş
kalmalı" · "yeni hammadde eklediğimdeki gibi olmalı".

- **Neden:** hammadde rengi kendiliğinden çözülürken sıra aynı ad → geçmiş → **hammaddede "Standart" varsa o** → tek seçenek idi. DENEME
  HAMMADDE'nin Bej'in yanında renksiz varyantı var; bilinmeyen her yeni mamul rengi renksize bağlanıyordu. DERİ'de renksiz varyant yok,
  orada boş kalıyordu — iki yolun farkı buydu.
- **Kural (tek yer, `src/055-recete.jsx` `hammaddeOtomatikRengi`):** hammaddenin en az bir GERÇEK rengi varsa yer tutucu (Standart / boş)
  kendiliğinden seçilmez — ne "Standart" kuralıyla, ne geçmişten, ne "hep Standart kullanılmış" sabit-malzeme kuralıyla. "Bej + renksiz"
  iki seçenektir: Beyaz Bej'e de kendiliğinden bağlanmaz. Aynı yolu kullananlar: ürün kartından renk ekleme, sipariş/model rengi ekleme
  (100), "Reçeteye Ekle" (160), şablon uygulama, eksik eşleşmeleri doldurma, stok değişimi.
- **Değişmeyenler:** aynı adlı renk eşleşmesi; kullanıcının elle seçimi (Renksiz dahil); yalnız "Standart" varyantlı renksiz hammadde
  (Jut, Takviye Bezi); gerçek renkli sabit malzeme (hep Siyah kullanılan ASTAR yeni renge de Siyah gelir).
- **Uyarı:** canlıda (Stok v2) renk ekleme bildirimi yalnız "eklendi" diyordu; artık boş kalan hammaddeleri adıyla söyler
  ("… · DENEME HAMMADDE: eşleştirin (reçetede turuncu "eşleştir…")") — `src/152-stok.jsx`.
- **Hammadde kartı şart DEĞİL:** çözüm kartlara dokunmayı gerektirmez; sınamalarda DENEME HAMMADDE kartı (Bej + renksiz) aynen kaldı (R4).

## 3. Eksik eşleşmede davranış (1.744.98 ↔ 1.744.100)

Kurgu: Ekran Bot reçetesi onaylı; Kesim'de DENEME HAMMADDE (Bej + renksiz kartı) ve ASTAR, Dikim'de yalnız DENEME HAMMADDE. Ürün kartından
"Beyaz" eklenir. Ölçüm `test/inceleme/ekran-eksik-eslesme.js`, yerel PostgreSQL, Paket R sürüm 15 (canlıdaki sürüm), onay kapısı AÇIK.

| Aşama | 1.744.98 (yayındaki) | 1.744.100 (aday) |
|---|---|---|
| Yeni renk ekleme | DENEME HAMMADDE'ye Kesim ve Dikim'de **"Standart" (renksiz) satır açılır** — sessiz | DENEME HAMMADDE için satır **açılmaz**; hücre turuncu "eşleştir…", sütun EKSİK, kart "1 renk eksik" |
| Bildirim | "eklendi" (reçete özeti yok) | "… DENEME HAMMADDE: eşleştirin …" |
| **Reçete kaydı** | kaydedilir (renksiz satırlarla) | **kaydedilir** (eksik hücreyle). Kayıt engellenmez — kullanıcı sonra eşleştirir |
| **Reçete onayı** | "onaydan sonra değişti" — reçete TAM görünür, yeniden onaylanabilir | **"eksik"**: "Onayla" pasif; eksik listesi "DENEME HAMMADDE (Kesim): 1055 - Beyaz rengi tanımsız", Dikim için de |
| **Üretim açma** (Üretim modülü, Tedarik Planlama) | yeniden onaydan sonra AÇILIR | **açılmaz**: "reçete tamamlanmadan üretim açılamaz — DENEME HAMMADDE (Kesim): 1055 - Beyaz rengi tanımsız (+1 eksik daha)"; "Oluştur" pasif, kayıt yok |
| **Teslim**, adımda Beyaz'a bağlı başka hammadde VAR (Kesim: ASTAR) | kabul; ASTAR −2, mamul +2, **DENEME HAMMADDE renksiz −2** | kabul; ASTAR −2, mamul +2; **DENEME HAMMADDE hiç düşmez — renksiz 100, Bej 100 (başlangıç)** |
| **Teslim**, adımın hiçbir satırı Beyaz'a uymuyor (Dikim) | kabul; **renksiz −2** (toplam renksiz 96) | **KR094 ile durur**: fiş yok, stok yok, ekranda neden ve yapılacak iş |
| Ürünün hiçbir satırı Beyaz'a uymuyor | — (yeni renkte satırlar açılıyordu) | KR095 ile durur (R13'ten beri, değişmedi) |

Sonuç dosyaları: `test/inceleme/sonuc-ekran-eksik-eslesme-1.744.100.txt` (11/11) ve `…-1.744.98.txt` (4/11 — kalan 7 madde 1.744.98'in
sessiz renksiz davranışının kendisi).

**Uyarı gözden kaçsa bile:** eksik eşleşme 1.744.100'de hiçbir aşamada renksiz tüketime dönüşmez — satır yoktur; sunucu (R15) renksiz
varyanta ancak reçete satırı renksizi gösterirse düşer (`rct_varyant_coz`), satır olmayınca düşecek bir şey yoktur (T1b, T2).

**Kalan risk (dürüst not):** onay kapısının DIŞINDAKİ yollar — hurda telafisi (yalnız ürün düzeyi renk denetimi), modelhane numunesi,
renk eklenmeden önce açılmış üretim — ile açılmış bir Beyaz üretiminde, adımda Beyaz'a bağlı BAŞKA bir hammadde varsa teslim kabul edilir
ve eksik hammadde HİÇ düşmez (T1: DENEME HAMMADDE 0). Bu renksiz tüketim değil, eksik tüketimdir; 1.744.98'de de vardı (o yollarda renksiz
satır açılmadıysa). Kapatmak için hammadde düzeyinde kapsam kuralı gerekir: sunucuda (Paket R yeni sürüm: adımdaki her hammadde grubunun
bu renge satırı yoksa teslim durur) ve/veya hurda telafisine onay kapısı. Bu pakette YOK; ayrı iş olarak önerilir (AÇIK-8), karar sizin.

## 4. Mevcut elle seçimler ve mevcut veri

- Yeni renk eklemek mevcut satırlara dokunmaz: Taba → elle seçilmiş "Renksiz" (kimliksiz) satır dahil, bütün satırlar id / ad / kimlik
  AYNEN (ekran R2). Birimde: kaynak satırlar renksizken yeni renk boş kalır, kaynak satırlar değişmez (A7, B1).
- Kullanıcı boş hücrede "Renksiz"i ELLE seçerse o satır renksiz tüketir — bilinçli seçim (birim "uçtan uca" maddesi).
- **Canlıdaki Deneme Ürün "1010 - Beyaz" → DENEME HAMMADDE "Standart" satırı** 1.744.98 ile kendiliğinden açıldı; kod değişikliği onu
  DEĞİŞTİRMEZ (canlı veri, ayrı onay). Aynı eski kural v1.56x'ten beri vardı: canlıda başka ürünlerde de kendiliğinden açılmış renksiz
  satırlar olabilir ve elle seçilenlerden AYIRT EDİLEMEZ (işaret yok) — tahminle düzeltilmez. İsterseniz "renkli hammaddede Standart
  satırı" listesini veren salt okur bir tarama hazırlanabilir; düzeltme kararı satır satır sizde kalır.

## 5. Sınamalar

| Ne | 1.744.100 (aday) | 1.744.101 (geri dönüş) |
|---|---|---|
| `./yap.sh` (tüm denetimler) | temiz | temiz |
| `./test/kosu.sh` (KOSU_IS=4; özet `125-kosu-1744-100.txt` / `-101.txt`) | birimler temiz · 275/275 senaryo AYNI · altın değişmedi | birimler temiz · 275/275 senaryo AYNI |
| ekran `ekran-eksik-eslesme` (PG, R15) | 11/11 | — (1.744.98 kodu: 4/11, yukarıda) |
| ekran `ekran-recete-renk-kimlik` (PG, R15) | 7/7 | — (1.744.98: 5/5, rapor 124) |

Bilerek değişen birim beklentileri (kullanıcı kararı): `birim-recete-renk-kimlik` (1047 satırı açılmaz; A7 renkli hammaddede boş; A7b renksiz
hammaddede bağ taşınır; B1–B6 yeni), `birim-yeni-renk-recete` (Takviye Bezi Standart+Beyaz → boş), `birim-recete-sablon` (Silme Suyu
Standart+Mavi → boş).

**Bilinen görünüm kusuru:** hammadde iki adımda boş kalınca bildirimde adı iki kez yazılır ("DENEME HAMMADDE, DENEME HAMMADDE: eşleştirin").
Düzeltmesi sürüm numarasını değiştirirdi (sınanmış 1.744.100 dosyası kayıtlı); onaylanan numaralar korunsun diye bir sonraki sürüme bırakıldı.

## 6. Main'e girecek dosyalar (`git diff --name-status origin/main...claude/yayin-1744-100`)

```
M	DEVAM-NOTU.md
A	atolye-erp-v1.744.100.html
A	atolye-erp-v1.744.101.html
M	src/.satir-haritasi.json
M	src/015-sabitler.jsx
M	src/055-recete.jsx
M	src/152-stok.jsx
M	src/160-urunkarti.jsx
A	stok-v2/guvenlik/125-YAYIN-PAKETI-1744-100.md
A	stok-v2/guvenlik/125-kosu-1744-100.txt
A	stok-v2/guvenlik/125-kosu-1744-101.txt
M	test/birim-recete-renk-kimlik.js
M	test/birim-recete-sablon.js
M	test/birim-yeni-renk-recete.js
M	test/derle.js
A	test/inceleme/ekran-eksik-eslesme.js
M	test/inceleme/ekran-recete-renk-kimlik.js
A	test/inceleme/sonuc-ekran-eksik-eslesme-1.744.100.txt
A	test/inceleme/sonuc-ekran-eksik-eslesme-1.744.98.txt
A	test/inceleme/sonuc-ekran-recete-renk-kimlik-1.744.100.txt
```

Silinen dosya yok (eski sürüm HTML'leri main'deki gibi kalır).

`surum.json` listede YOK.

## 7. Yayın adımları (her biri AYRI onayla)

1. PR `claude/yayin-1744-100` → main (birleştirme yöntemi "merge", baş SHA'ya sabit). Pages dağıtımı sonrası main'de ve sitede iki HTML'in
   özeti §1 ile karşılaştırılır; `surum.json` 1.744.98'de kalır.
2. Ayrı PR: yalnız `surum.json` → `{"surum": "1.744.100", "url": "atolye-erp-v1.744.100.html", "not": <1.744.100 SURUM_NOTU>}`. Yayından sonra
   main / site `surum.json` ve hedef HTML özeti doğrulanır.
3. Cihazda: sürüm 1.744.100; deneme ürününe yeni bir renk eklenince DENEME HAMMADDE hücresi "eşleştir…" ve bildirimde "eşleştirin".

## 8. Geri dönüş (ayrı onayla)

Yalnız `surum.json` → `{"surum": "1.744.101", "url": "atolye-erp-v1.744.101.html", "not": <1.744.101 SURUM_NOTU>}` (dosya adım 1 ile main'de
hazır). Açık cihazlar daha yüksek numaraya kendiliğinden geçer; davranış 1.744.98'in aynısı. Veri değişikliği gerekmez (1.744.100 yeni
satır açmamayı seçer, şema / sunucu değişmez).
