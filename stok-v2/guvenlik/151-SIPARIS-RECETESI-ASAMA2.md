# 151 — Sipariş reçetesi Aşama 2: sunucu paketi (yalnız yerel)

**Tarih:** 3 Aralık · **Dal:** `claude/siparis-recetesi-asama1` · **Önceki:** 149 (Aşama 1 eki), 147 (Aşama 1), 145 (tasarım)

**Kapsam:** yerel PostgreSQL üzerinde sunucu paketi, sunucu takımı, R17 regresyonu ve performans ölçümü.

**Yapılmayanlar:**

- Canlı kurulum yok.
- Eski veri onarımı yok.
- `main`'e birleştirme yok.
- `surum.json` değişmedi; yayın yok.
- Uygulama sürümü artırılmadı. İstemciye dokunulmadı (ekranlar Aşama 3–4).

## 0. Kullanıcı kararları (3 Aralık)

> 6. bölümdeki 2. aşama kapsamını yalnız yerelde uygulamanı onaylıyorum.
> O9: R18'i bekleme; ayrı kalsın. Mevcut "verilen toplam ilk teslimde tek satır" kuralını koru.
> O18: Önce 148 taramasını gönder. Eski reçetelere otomatik kimlik yazma; "Standart" adından renksiz sonucu çıkarma. Gerçek renksiz malzeme ile kimliği eksik renk ayrımını veri modelinde açık kur.
> O19: Farklı sonuç reçeteli kalemler birleşmesin. Aynı reçeteli kalemler birleşse bile kaynak kalem ve beden bağları korunsun. Kısmi planlama bağ kaydıyla yürüsün.
> O20: Sipariş azalınca bağ otomatik kırpılmasın. Ancak yalnız uyarı yetmez: aşım çözülene veya yetkili kişi fazla üretimi açıkça onaylayana kadar yeni iş verme dursun. Başlamış iş ve geçmiş fişler değişmesin.
> Aynı kaleme eşzamanlı iki planlamanın fazla miktar bağlayamadığını; iptal ve yeniden denemenin çift rezervasyon oluşturmadığını sunucuda test et.
> "Yok/kaldırıldı" satırları eksik tüketimi gizleyemesin: bunları yalnız sunucunun doğruladığı onaylı reçete üretsin.
> Eski kayıtların yeni kurallara yanlışlıkla alınmadığını ve yeni kayıtların eski yazma yoluyla korunmayı aşamadığını doğrula. Performansı mevcut yapıyla karşılaştırarak ölç.
> Canlı kurulum, eski veri onarımı, main'e birleştirme, surum.json ve yayın için onay yok.

## 1. Teslim edilenler

| Dosya | Ne |
|---|---|
| `150-srec-asama2-govde.sql` | Paketin elle yazılan gövdesi. Elle çalıştırılmaz. |
| `150-srec-asama2-uret.py` | Gövdeyi 146 çekirdeği ve R17 yamasıyla birleştirir. Uygula ve geri al dosyalarını üretir. |
| `150-srec-asama2-uygula.sql` | ÜRETİLİR. Önkoşul → 146 → 150 → yetkiler → R17 yaması. Tek işlem. |
| `150-srec-asama2-geri-al.sql` | ÜRETİLİR. Veri varsa reddeder. R17 gövdelerini geri koyar, 150 nesnelerini kaldırır. 146 kalır. |
| `146-sonuc-recete-cekirdek.sql` | Yalnız performans değişikliği (§7). Sonuç birebir aynı (eşdeğerlik §6). |
| `148-o15-recete-kimlik-salt-okur.sql` | O18 sürüm 2. Salt okur tarama; yalnız sayar ve listeler (§2). |
| `test/inceleme/srec-asama2-sina.sh` | Sunucu takımı, 92 sınama. |
| `test/inceleme/srec-asama2-perf.sh` | P1–P3 ölçümü. |
| `test/inceleme/sonuc-srec2/` | Takım çıktısı, R17 regresyonu, ölçümler. |

## 2. O18 — renksiz malzeme ile kimliği eksik renk ayrı

**148 taraması:** sürüm 2 hazır. `148-o15-recete-kimlik-salt-okur.sql`, salt okur, SQL Editor'de tek Run.

- Canlı sonuç 4 Aralık'ta geldi. Ham sonuç ürün ve renk adları içerdiği için depoya girmedi; aşağıda yalnız sayılar var.

**148 v2 canlı sonucu (4 Aralık):**

| | Sayı |
|---|---|
| Reçeteli etkin ürün / satır | 5 / 527 |
| Bulgulu satır | 397 (%75), hepsi durdurucu. Uyarı 0, bilgi 0. |
| Her kalemi duracak ürün | 2 |
| Yalnız listelenen renkleri duracak ürün | 3. Listelenen renkler, bu ürünlerin taramada görünen bütün renkleri. |

| Kod | Satır | Nerede | Ne gösteriyor |
|---|---|---|---|
| SATIR_KIMLIKSIZ / renk | 220 | İki eski ürünün eski satırları | Mamul renk ve beden kimliği yok. Adı her satırda tek kayda çıkıyor. |
| SATIR_RENK_KIMLIKSIZ | 90 | İki yeni ürün; 3 hammadde, beden satırları | Hammadde rengi "Standart" yazılmış, kimliği yok. Eski ürünlerde aynı hammaddeler gerçek "Standart" renk kaydının kimliğini taşıyor. Hangisinin kastedildiği tahmin edilmez (O18). |
| SATIR_OLCU_KIMLIKSIZ | 72 | Dört ürün; bedensiz malzemeler | Ölçü "Standart" yazılmış, kimliği yok. Satırlar "Tüm Bedenler" (deri, astar, yapıştırıcı, ambalaj kâğıdı vb.). Gerçek ölçüsüz malzeme olabilir; işaret (olcuYok) olmadan bilinemez. |
| VARYANT_YOK | 15 | Bir ürün, tek hammadde + ölçü | Kimlikler dolu ("Standart" renk + ölçü) ama bu birleşimde etkin varyant yok. |

- Açık kayıt bağlamı: duracak ürünlerden ikisinde 20 ve 35 açık kalem var, açık emir 0.
- Bu kalemler eski kayıt; değişmez, durmaz. Durma yalnız yeni yapıda açılacak siparişlerde olur.
- **Sonuç:** reçete verisi bugünkü hâliyle, 5 ürünün hiçbiri yeni yapıda sipariş onayından geçemez.
- Aşama 3–4 canlıya çıkmadan önce, eski reçetelere kimlik / işaret yazılmasının yolu (ayrı, onaylı işlem ya da reçete ekranından yeniden kayıt) kullanıcı kararıdır. Otomatik yazma yok.

**Veri modeli** (146 çekirdeği ve JS `056` aynı kuralı uygular; Aşama 1 commit `3e436f7`):

- Gerçek renksiz / ölçüsüz malzeme satırda **açık işaret** taşır: `renkYok: true`, `olcuYok: true`. Yalnız JSON `true` geçerli.
- Kimlik yok ve işaret de yok → `SATIR_RENK_KIMLIKSIZ` / `SATIR_OLCU_KIMLIKSIZ`. Bu, adı ne olursa olsun geçerli: "Standart", "Renksiz", boş ya da yalnız boşluk.
- İşaret var ama kimlik de dolu → `SATIR_RENK_CELISKI` / `SATIR_OLCU_CELISKI`. Hangisinin doğru olduğu tahmin edilmez.
- Addan sonuç çıkarılmaz. Eski reçetelere hiçbir şey yazılmaz.
- Bu hatalar yalnız YENİ işlemleri durdurur: sipariş onayı, emir sabitleme, başlamamış emrin güncellenmesi, başlamamış yeni emre iş verme.
- Eski kayıt ve bugünkü uygulama etkilenmez.

## 3. Sunucu tasarımı

### 3.1 Tablolar

| Tablo / sütun | Ne tutar |
|---|---|
| `srec_kalem` | Reçetenin sahibi kalem. Sipariş satırları `ek.srecKalemId` ile bağlanır. Beden başına tek satır, aksi KR112. Birleşince `birlesti_hedef` tutar. |
| `siparis_recete_degisiklik` | Kalem ya da sipariş geneli değişiklik. Taslak / onaylı, sürümlü. |
| `uretim_siparis_bag` | Açık bağ: emir + kalem + beden + miktar + iptal. |
| `srec_asim_onay` | O20 yetkili aşım onayı. Yalnız AYNI aşım durumu için geçerli. |
| `srec_istek` | Yeniden deneme kaydı. Aynı istek kimliği aynı sonucu döner, ikinci kez yazmaz. |
| `uretim.recete_sabit`, `uretim.recete_sabit_bilgi` | Emrin sabit reçetesi (satırlar) ve bilgisi. |

`recete_sabit_bilgi` alanları: özet, bedenler, sürüm, güncelleme sayısı, iptal, `girdiOzet`, `icerikOzet`.

### 3.2 Kapı

- Korunan tablolar ve sütunlar yalnız 150 işlevleriyle yazılır. İşlem yerel ayar `srec.kapi = 'acik'` gerekir.
- Kapı dışı her yazma **KR108**. Yönetici (postgres) SQL Editor'den yazsa da KR108.
- İstemci (authenticated) yeni tablolara yalnız okur. Ekleme, güncelleme ve silme yetkisi kaldırıldı.

### 3.3 Hata kodları

| Kod | Anlam |
|---|---|
| KR100 | Ekrandaki özet sunucununkiyle aynı değil (146). |
| KR101 | Sonuç eksik / geçersiz (146). |
| KR105 | Emir başlamış ya da iptal. Reçetesi değişmez. |
| KR106 | Değişiklik yok, eski uç ya da eski kayıt. |
| **KR107** | İş verme durdu. Nedenleri: iptal; O14 güncel ≠ sabit ya da hesaplanamıyor; O20 aşım çözülmemiş ve onaylanmamış. |
| **KR108** | Eski yol: korunan kayda kapı dışından yazma. |
| **KR109** | Sabit reçete bütünlüğü bozuk. |
| **KR110** | "Yok" / "kaldırıldı" satırına tüketim. |
| **KR111** | Elle verilen anahtar (`hammadde\|renkId\|olcuId`) sabit reçetenin bu adımdaki etkin satırında yok. |
| **KR112** | Planlama, bağ, birleştirme ya da aşım kuralı. |

### 3.4 Eski yazma yolları

- `siparis_kalemleri` ve `uretim_atamalari`: istemci yalnız `alt_yaz` ile yazar. Tetikleyiciler orada da çalışır.
- Upsert'in ekleme aşamasında satır zaten varsa karar verilmez. Karar güncelleme tetikleyicisinde, eski / yeni değerle verilir.
- `uretim` ve `stok_rezervasyonlari`: doğrudan yazma açık. Tetikleyici korunan sütunları ve sabit emrin rezervasyonunu korur.
- Teslim `fis_kes` içinde R17 denetiminden geçer.

| Kayıt | Eski yolla ne yapılamaz |
|---|---|
| Kaleme bağlı sipariş satırı | Ürün, renk, beden ve kalem bağı değişmez; satır silinmez. **Miktar değişebilir** (O20). |
| Sabit emir | Reçete, bilgi, bedenler, ürün ve renk değişmez; silinmez. |
| Sabit emrin rezervasyonu | Miktar değişmez, silinmez, yeni açılmaz. Tüketim düşümü geçer. |
| Yeni tablolar | Kapısız yazılamaz. |

### 3.5 R17'ye dokunulmadı; üstüne kuruldu

- `uygula.sql`, R17'nin iki işlevini (`rct_varyant_coz`, `rct_teslim_fis_denetle`) kurulu gövdeden okur (`pg_get_functiondef`).
- Her işleve tek satırlık bir sabit emir dalı ekler. Ekleme noktası sayıyla doğrulanır: 1 ve 2. Tutmazsa kurulum durur.
- Sabit reçetesi olmayan emirde dal çalışmaz; R17 kodu aynen işler.
- Sabit emirde denetim, ürün reçetesi yerine sabit satırları R17 satır biçiminde okur:
  - renk = renkId, beden = olcuId;
  - "bu renkte kullanılmaz" = durum ≠ etkin;
  - etkin olmayan satırın miktarı her zaman 0.
- Böylece KR093 (eksik tüketim) / KR096 / KR098 R17'nin kendi kuralıyla çalışır.
- "Yok / kaldırıldı" satırını yalnız sunucunun onayladığı reçete üretir. İstemci ekleyemez (KR108); bozulursa KR109.
- O9: "verilen toplam ilk teslimde tek satır" kuralı R17'deki gibi korundu (T12b). R18 beklenmedi; ayrı.

### 3.6 Akışlar

| İşlem | İşlev | Not |
|---|---|---|
| Kalem oluştur | `srec_kalem_olustur` | Eski satır kendiliğinden alınmaz. |
| Değişiklik yaz | `srec_degisiklik_yaz` | Yalnız taslak. Taslakla emir açılmaz (O16). |
| Sipariş onayı | `srec_siparis_onayla` | Sunucu kendi hesabıyla onaylar (146 PO). |
| Emir aç | `srec_emir_ac` | Sabitle + bağ + rezervasyon tek işlemde. Kalem kilidi altında. Yeniden deneme güvenli. |
| Onaylı güncelleme (O14) | `srec_emir_guncelle` | Reçete + rezervasyon tek işlemde. |
| İptal | `srec_emir_iptal`, `srec_bag_iptal`, `srec_kalem_iptal` | Tekrarı değişiklik yapmaz. Başlamış emir iptal edilmez. |
| Birleştirme (O19) | `srec_kalem_birlestir` | Yalnız aynı sonuçlu kalemler. Kaynak kalem ve bağları durur. |
| Aşım onayı (O20) | `srec_asim_onayla` | Yetkili, açık onay. Durum değişince bayatlar. |

## 4. Kullanıcı isteklerinin karşılığı (takım: 92 / 92)

| İstek | Kanıt |
|---|---|
| Eşzamanlı iki planlama fazla bağlayamaz | **C:** iki ayrı bağlantı; birincisi kilidi tutarken ikincisi bekler. İkincisi KR112 alır; toplam bağ ≤ kalem. **M1:** kilit kaldırılınca fazla bağ oluşuyor. Kilit gerekli ve çalışıyor. |
| İptal ve yeniden deneme çift rezervasyon üretmez | **E, I:** aynı istekle yeniden deneme aynı sonuç, tek rezervasyon. İptalde rezervasyon silinir. Yeni istekle yeniden planlamada rezervasyon tek. |
| Yok / kaldırıldı eksik tüketimi gizleyemez | **T:** kapısız "yok" yazılamaz (KR108). Tetikleyiciler atlatılıp yazılırsa teslim ve iş verme KR109, hiçbir şey yazılmaz. Kaldırılan satıra tüketim KR110. Etkin satır eksikse KR093. |
| O19 | **B:** farklı sonuçlu kalemler birleşmez (KR112). Birleşmede kaynak kalem, satır ve bağlar kendi kimliğiyle durur. Kök toplamı doğru. |
| O20 | **A:** sipariş azalınca bağ kırpılmaz. Yeni iş durur (KR107), başlamış emirde de. Yetkili onayından sonra verilir; sipariş yine azalınca onay bayatlar. Başlamış işin teslimi ve geçmiş fişler değişmez. |
| Eski kayıt yeni kurala alınmaz | **K0, O16, O17:** kurulumdan sonra yeni yapıda 0 kayıt. Eski emir ve eski satır R17 yolunda. Yeni işlevler eski kayda uygulanmaz (KR106). |
| Yeni kayıt eski yoldan korumayı aşamaz | **O1–O15:** bkz. §3.4 tablosu. |
| R17 değişmedi | §6 regresyon: 8 takım, sonuçlar R17 ile R17 + 150'de aynı. |

## 5. Mutasyonlar (koruma gerçekten sınanıyor mu)

| # | Bozulan | Sonuç |
|---|---|---|
| M1 | Planlamada kalem kilidi | 18 sınama kaldı (C1, C2, I1 …) → yakalandı. |
| M2 | KR109 bütünlük denetimi | T9, T12 kaldı → yakalandı. |
| M3 | O20 aşım denetimi | A3, A8 kaldı → yakalandı. |
| M4 | "Kullanılmaz" eşlemesi (durum ≠ etkin) | **0 kaldı: eşdeğer mutasyon.** Etkin olmayan satırın miktarı hep 0; davranış değişmez. |
| M5 | KR110 (kaldırılan satıra tüketim) | T7 kaldı → yakalandı. |
| M6 | İş vermede girdi özeti atlaması koşulsuz (§7) | V1c, V2, V5–V8, A2, T12b, B7 kaldı → yakalandı. |
| M7 | İçerik özeti karşılaştırması kapalı (§7) | T9–T12 kaldı → yakalandı. |

## 6. Regresyon ve eşdeğerlik

**R17 regresyonu** (`sonuc-srec2/r17-regresyon.txt`): aynı takım, R17 şablonu ile R17 + 150 karşılaştırıldı.

| Takım | Sonuç (iki tarafta da) |
|---|---|
| r-grup-kapsam | 39 / 39 |
| r-isaretsiz | 32 / 32 |
| r-kismi-32 | 24 / 24 |
| r-beden-kapsam | 14 / 14 |
| r-recete-acik | 24 / 24 |
| r-teslim-beden | 64 / 64 |
| surum-kapisi | 10 / 10 |
| r-yerine | 28 / 28 |

**JS ↔ SQL eşdeğerlik** (`test/birim-sonuc-recete-esdeger.js`):

- 1000 kurgu: fark 0.
- 5000 kurgu (`SREC_TOHUM=7`): fark 0.
- P7 sonuç, P8 emir, PO onay kapısı (24 kod) ve SG / SK kapıları dahil.

**Kurulum matrisi:**

- Kurulum LF / CRLF × geri alma LF / CRLF: 4 / 4 hatasız.
- Geri almadan sonra R17 ve öteki işlevler birebir özgün; tablo, sütun ve tetikleyici özgün.
- İkinci kurulum reddedilir.
- Veri varken geri alma reddedilir.
- Tek dolar işareti yok.

## 7. Performans (`sonuc-srec2/perf.txt`, `perf-tekrar-9.txt`)

Yerel PostgreSQL 16, yerel soket. Süreler psql `\timing` ile, oturum açmış kullanıcı rolünde alındı. 5 koşu medyanı; sınırda kalanlar 9 koşu.

**Makine gürültülü:** aynı ölçüm koşudan koşuya 1,5 kat oynuyor (örnek: yalnız sonuç hesabı 70–112 ms). JIT kapatılınca da değişmedi.

**Yapılan iyileştirmeler** (sonuç birebir aynı; eşdeğerlik ve takım yeniden koşuldu):

1. **146 beden sonucu:** hammadde ve varyant aramaları satır başına alt sorgu yerine bir kez kurulan eşlemelerle yapılıyor. Dizi birikimi doğrusal.
2. **Sabit reçete bütünlüğü (KR109):**
   - İşlem içi önbellek: aynı emir sürümü bir işlemde bir kez doğrulanır.
   - Yazılırken ham içerik özeti saklanır; denetim 600 satırda ~22 ms'den ~3 ms'ye indi.
   - Güç aynı: kapı dışından değiştiren bugün de özeti uydurmak zorunda.
   - Saklı özet silinirse satır özetine düşer (T11b).
3. **İş verme (O14 kapısı):**
   - Sabitlemede girdi özeti saklanır: kalemlerin girdisi (standart, onaylı değişiklikler, katalog), bağlar ve bedenler.
   - İş vermede girdi aynıysa sonuç da aynıdır; pahalı yeniden hesap atlanır.
   - Sipariş ya da katalog değişince tam kapı çalışır (V1c: kullanılan varyant pasif → KR107).
   - Biçim farkı yalnız atlamayı kaçırır, yanlış geçirmez.

**Sonuçlar** (ms; kabul sınırı 145 §8):

| Ölçüm | 50/0 | 200/0 | 200/10 | 600/0 | 600/50 | Sınır | Durum |
|---|---|---|---|---|---|---|---|
| P1 sabitleme (tek işlem) | 86 | 138 | **171** (9 koşu: 186; koşular 113–196) | 346 | 417 | 200/10 < 150 · 600/50 < 500 | **200/10 AŞIYOR** · 600/50 ✓ |
| — bugünkü emir açma | 16 | 15 | 16 | 13 | 13 | — | — |
| P2 teslim: ürün ↔ sabit | 61 ↔ 82 (9 koşu: 60 ↔ 61) | 81 ↔ 79 | 114 ↔ 78 (9 koşu: 109 ↔ 108) | 147 ↔ 127 | 116 ↔ 122 | fark ≤ %20 | ✓ (5 koşuda 50/0 +%35 gürültü; 9 koşuda +%0,8) |
| P2 eski emir 150'siz → 150'li | 65 → 61 | 81 → 81 | 104 → 114 | 158 → 147 | 114 → 116 | — | Gürültü. Yamanın eski emre eklediği tek iş `srec_sabit_mi`: 0,002 ms / çağrı, teslim başına < 0,1 ms. |
| P3 iş verme: eski emir 150'siz / 150'li | 30 / 26 | 29 / 27 | 23 / 21 | 26 / 22 | 24 / 25 | < 50 | ✓ |
| P3 iş verme: sabit, başlamamış | 36 | 36 | 46 | 42 | 48 | < 50 | ✓ (girdi özeti atlaması öncesi 62–231) |
| P3 iş verme: sabit, başlamış | 33 | 29 | 36 | 34 | 29 | < 50 | ✓ |

**Sipariş kaydı, 155 satır (`alt_yaz`):**

| Durum | 150'siz | 150'li | Sınır | Durum |
|---|---|---|---|---|
| Yeni satırlar | 223 | 264 | < 300 | ✓ |
| Güncelleme (150'li tarafta 155 satır kaleme bağlı) | **365** | **358** | < 300 | **AŞIYOR, 150'siz de**: bugünkü yapı sınırın üstünde; 150 ek yük getirmiyor. |

**Onaylı güncelleme** (600 satır, 51 değişiklik, reçete + rezervasyon tek işlem): 409 ms. Sınır tanımlı değil.

**Sınırı aşanlar** (145 §8: "Kabul sınırını aşan her ölçüm aşamayı durdurur"):

1. **P1 200/10: 171–186 ms, sınır 150.**
   - Süre iki kümede: ~115 ve ~190 ms.
   - Yarıdan fazlası sunucunun reçeteyi kendi hesaplaması (70–112 ms). Bu, kullanıcının "sunucu doğrulasın" kuralının karşılığı.
   - Planlamada emir başına bir kez çalışır.
   - Seçenekler: sınırı 200 ms'ye çekmek; ya da hesabı beden başına paylaşmak (aynı kalem, 5 beden ayrı hesaplanıyor). İkincisi ayrı iş.
2. **Sipariş satırı güncellemesi, 155 satır: 358 ms, sınır 300.**
   - 150'siz de 365 ms. Sınırı aşan bugünkü `alt_yaz` yolu; 150'nin farkı ölçüm gürültüsü içinde.

## 8. Açık noktalar

- **Sınır kararı (kullanıcı):** P1 200/10 ve sipariş güncellemesi (§7) için sınır mı değişsin, yoksa ayrı iyileştirme mi yapılsın?
- **148 v2 sonucu (§2):** eski reçetelere kimlik ve işaret yazılmasının yolu kullanıcı kararı. "Standart" renk / ölçü satırları için hammadde varyantlarını gösteren bir salt okur tarama hazırlanabilir.
- **Takım koşusu:** `kosu.sh` PostgreSQL takımlarını içermiyor; hepsi şablon veritabanı ister.
  - `srec-asama2-sina.sh` ötekiler gibi ayrı koşulur.
  - Şablon: Paket R 17 kurulu `b12_vosyr17`.
- **Sonraki aşama (3):** istemci okuma yolu. Ayrı onay.

## 9. Eski reçetelerin silinmesi (4 Aralık)

148 sonucundan sonra kullanıcı kararı: 5 ürünün eski reçetesinin TAMAMINI kendisi uygulamadan silecek (SQL yok, otomatik onarım yok).
Silmeden önce reçetesiz üründe teslimin ne yaptığı yerelde sınandı (`test/inceleme/srec-recetesiz-teslim.sh`, çıktı
`sonuc-srec2/recetesiz-teslim.txt`; R17 ve R17 + 150 şablonunda, `recete = '[]'` ve `null` için aynı sonuç):

| Teslim yükü | Sonuç |
|---|---|
| Yalnız mamul, tüketim yok | **KABUL**: iş teslim alınır, hammadde düşülmez |
| Mamul + reçeteye bağsız elle tüketim | **KABUL**: elle yazılan miktar düşülür, kural denetimi yok |
| Silinmiş reçete satırına bağlı tüketim (açık kalmış eski ekran) | KR084: ret, hiçbir şey yazılmaz |
| Eski (işaretsiz) istemci | KR097: ret |

Neden: R17 reçetesiz ürünü "bugünkü yol" sayar (KR095 yalnız sayılacak satır VARSA çalışır; tüketim beklentisi reçeteden kurulur).
İstemcide üretim açma kapısı (`uretimReceteKapisi`) boş reçeteyi "eksik" sayar → silindikten sonra uygulamadan YENİ emir açılamaz;
148 anında bu 5 ürünün açık emri 0. Risk yalnız sunucu: emir açma sunucuda reçete istemez ve reçetesiz teslim tüketimsiz geçer.
Reçeteler bugünkü editörle yeniden girilirse kimliksiz "Standart" / "Tüm Bedenler" satırları (148'deki 90 + 72) yeniden oluşur:
editör `renkYok` / `olcuYok` yazamıyor (istemci işi, ayrı onay).
