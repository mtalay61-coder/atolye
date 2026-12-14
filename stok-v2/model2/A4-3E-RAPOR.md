# A4-3E — Hakediş onay / red ekranları (YEREL) — rapor

Tarih: 14 Aralık 2026 · Dal: `claude/model2-yerel` · İstemci **1.744.919** (yalnız yerel; main / yayın / surum.json YOK).
Kapsam belgesi: `stok-v2/tasarim/234-A4-3E-HAKEDIS-ONAY-EKRAN-KAPSAMI.md` (wplan dalı). Sunucu: M4-3 (md5 `674ff33c4ee4c18783432b6492c3854d`,
10. turda yerelde kabul edildi; bu turda DEĞİŞTİRİLMEDİ).

Kullanıcı (10. tur): "M4-3 sunucu kapsamını yerelde kabul edilmiş olarak kaydet. Ardından yalnız 234 kapsamındaki onay/red ekranlarını uygula."
Bu rapor **hakedişin tamamlandığını ya da canlıya hazır olduğunu söylemez**. 4. dilim, ücret taşıma, canlı, main ve yayın bu turun dışında.

## 1. Yapılanlar (dosyalar)

| Dosya | Değişiklik |
|---|---|
| `src/159-stk2-hakedis2-onay.jsx` (YENİ) | «Hakediş onayı» sekmesi: liste (onay bekleyen / gözden geçirme bekliyor / engelli / kesin / reddedildi), önizleme, son onay penceresi, red penceresi (gerekçe zorunlu), belirsiz sonuç deposu `stk2:hakedis-onay-belirsiz` (firma + kullanıcı sahipli) |
| `src/159-stk2-hakedis.jsx` | M2440–M2448 / M2433 ret metinleri; taslak listesinde kesin / reddedildi durumu; «değişti» işareti olmasa da taslakta «Gözden geçirdim» düğmesi |
| `src/158-stk2-ekran.jsx` | sekme `honay` (A3 + M4 + işçilik belgesi + `hakedis.onayla` + `ucret.gor`) |
| `src/159-stk2-kabul.jsx` | yetki düzenleyicisine «Hakediş onayı» anahtarı |
| `src/158-stk2-sahip.jsx` | yeni belirsiz taban sahiplik listesinde |
| `src/130-tanimlar.jsx` | işçilik defteri seçicisi KAYITLI değeri gösterir; ayar yok / tanınmıyorsa «— seçilmedi —» + uyarı; boş seçenek hiçbir şey yazmaz |
| `src/015-sabitler.jsx` | 1.744.919 |
| `test/model2/a4o-ekran.js` (YENİ) | gerçek PG + Chromium ekran sınaması (aşağıda) |

## 2. Sınama sonuçları

| Koşu | Sonuç |
|---|---|
| `./yap.sh` (1.744.919) | rc=0, bütün denetimler temiz (ilk koşu rc=1: «bayat okuma» denetimi `ac` içinde setAktif sonrası okuma buldu → düzeltildi) |
| `a4o-ekran.js` 1. koşu | rc=1 — ÇÖKME: sınama, Üretim görüntülemesi olmayan kullanıcıda sekmeyi açmaya çalıştı; sekme (doğru olarak) gizliydi. Beklenti düzeltildi |
| `a4o-ekran.js` 2. koşu | rc=1, 54 ✓ / 3 ✗: (a) boş taslak hiç gözden geçirilmediği için sunucuda «gözden geçirme bekliyor» grubundaydı (sunucu gözden geçirmeyi engelden önce sayar) → fikstürde boş taslak gözden geçirildi; (b) çalışan gösterimi «ad · kimlik» (öteki ekranlarla aynı kalıp), ölçütüm «kimlik yok» diyordu → ölçüt düzeltildi; (c) S grubunda kesinleşmiş hakedişi açık listede arıyordum → belirsiz kalan taslak açıldı. Üçü de SINAMA hatası; uygulama kodu değişmedi |
| `a4o-ekran.js` 3. koşu | **61 ✓ / 0 ✗, rc=0** (`test/model2/cikti/a4o-ekran.txt`) |
| `a4h-ekran.js` (taslak ekranı değişti) | 57 ✓ / 0 ✗ rc=0 (önceki kayıtla aynı) |
| `a4e1-ekran.js` / `a4e2-ekran.js` | 55 / 0 ve 55 / 0, rc=0 (öncekiyle aynı) |
| `kosu.sh` | §5'te |

## 3. 234 kabul ölçütleriyle karşılaştırma

| Ölçüt | 234 tanımı | Sonuç | Kanıt (a4o-ekran.txt) |
|---|---|---|---|
| H3E-1 | dar yetkili (onay + ücret + belge, hiçbir modülde kaydetme yok) görür ve onaylar; ücret görmeyen / belge göremeyen / onay yetkisi olmayan görmez, doğrudan çağrı 42501 | **Karşılandı** | H3E-1a–f (4 kullanıcı × 5 uç) + H3E-UC1 |
| H3E-2 | gruplar sunucuyla; gözden ve engelli satırlarda Onayla yok, Reddet var | **Karşılandı** (sınırlı ölçüm: seçilen 4 taslağın grubu beklenenle karşılaştırıldı; listenin tamamı sunucu listesiyle satır satır karşılaştırılmadı) | H3E-2a, H3E-2b |
| H3E-3 | defter, «KDV hesaplanmıyor» (%0 yok), ödeme şekli boş, cari tarihi onay günü, tek alacak satırı cümlesi | **Karşılandı**, bir alt madde **ölçülmedi**: «cari tarihi (onay günü)» ekranda yazıyor ama sınama bu metni denetlemedi | H3E-3a/b/c |
| H3E-4 | ayar eksik / tanınmayan → «seçilmemiş» + M2448; Onayla yok; ayar seçilince yenile → onaylanır | **Karşılandı** + kullanıcının eki: ayar düzeltildikten sonra eski önizlemede düğme YOK; eski yük doğrudan gönderilse de M2441, yazma yok | H3E-4a–d |
| H3E-5 | önizlemeden sonra defter değişir → M2441, yeni önizleme, hiçbir şey yazılmamış | **Karşılandı** (son onay penceresi açıkken; pencere kapandı, yeniden gönderim yok) | H3E-5a/b |
| H3E-6 | değişti taslak reddedilir; Onayla yok; gözden geçirince onaylanır | **Karşılandı** (değişti = teslim geri alındı; gözden geçirme hazırlayanın TASLAK ekranındaki düğmeyle) | H3E-6a–d |
| H3E-7 | gerekçesiz red yok; gerekçeyle red; paylar serbest | **Karşılandı** (boş ve yalnız boşluk gerekçe) | H3E-7a/b, H3E-6a |
| H3E-8 | onay ve red yanıt kaybı: şerit, doğrula ilk sonucu getirir, tek fiş; yenileme / sekme kapatma sonrası kayıt durur | **Karşılandı** (onay yanıt kaybı, onay ulaşmadı, red yanıt kaybı; yenileme dahil). **Sekme kapatıp yeniden açma ölçülmedi** (yalnız sayfa yenileme) | H3E-8a–f |
| H3E-9 | iki cihaz: biri kesin, öteki M2440 (fiş no); tek cari satırı | **Karşılandı** (iki ayrı tarayıcı; kaybedene M2440 + fiş no metni) | H3E-9a–c |
| H3E-10 | çevrimdışı: Onayla / Reddet / Sonucu doğrula gönderilmez | **Karşılandı** (Onayla belirsiz kayıt yokken; Doğrula ve Reddet belirsiz kayıt varken). Belirsiz kayıt YOKKEN çevrimdışı Reddet ayrı ölçülmedi (aynı kilit koşulu) | H3E-10a/b |
| H3E-11 | kesin hakedişte fişteki defter; ayar değişse de değişmez | **Karşılandı** | H3E-11 |
| H3E-12 | firma / kullanıcı değişimi: başkasının belirsiz kaydı gösterilmez / gönderilmez | **Kullanıcı değişimi karşılandı**. Firma değişimi bu ekranda **ölçülmedi** (aynı sahiplik deposu; firma değişimi 1.744.917'de a4e1 K grubunda ölçülmüştü) | H3E-12a–e |
| H3E-13 | Tanımlar: ayar yokken «seçilmedi», Genel görünmez | **Karşılandı** + geçerli ayar açılışta değiştirilmez, tanınmayan değer gösterilir ama silinmez, seçim yazılır | H3E-13a–e |
| Yetki kaldırma (kullanıcı) | doğrulamada 42501 → kayıt korunur; yetki geri → aynı kimlik, tek fiş | **Karşılandı** | H3E-Y1–Y3 |
| Dar onaylayıcı uçtan uca (kullanıcı) | tek İŞ fişi, tek cari alacak satırı; stok / kasa / banka değişmez | **Karşılandı**: tek fiş (tür İşçilik), tek Alacak satırı (çalışanın carisi), kasa hareketi 0, stok hareketi 0; `cekler, fis_cek_iz, hesap_hareketleri, kas_cek, kas_hareket, kas_hesap, stk2_fis, stk2_hareket, stk_hareket` içerikleri birebir aynı | H3E-UC1–UC6 |
| Son denetim | — | hakediş + mali denetim görünümleri 0 satır; A1–A3 denetimleri temiz; hiçbir hakedişte birden çok mali fiş / cari satırı yok | H3E-SON |

## 4. Sınırlar ve seçimler

- Önizleme sunucudan **birim adı** döndürmüyor; ekran miktarı birimsiz gösterir (SQL değiştirilmedi — sınır).
- Gözden geçirme kutusundaki Tanımlar / taslak yönlendirmesi yalnız METİN, bağlantı değil (seçim).
- Ayar düzeltilince ekran önizlemeyi kendiliğinden yeniden okumaz; kullanıcı «Önizlemeyi yenile»ye basar (seçim, 234 §10-1).
- Bayat önizleme reddinde (M2434 / M2441 / M2448 …) ekran yeniden okur, pencereyi kapatır, hiçbir şeyi kendiliğinden göndermez (seçim, 234 §10-2).
- Eski yollar (079 / 080 / 272 teslim işçiliği, 100 maaş) ayar yokken hâlâ Genel'e yazar (KD-4; bu turda genişletilmedi). Tanımlar uyarısı bunu söyler.
- Canlı veriyle hiçbir şey ölçülmedi; canlıya bağlanılmadı.

## 5. Tam koşu

`KOSU_IS=4 ./test/kosu.sh` (1.744.919): **rc=1** — birim testlerinde ✗ yok; senaryolar 284 AYNI / **1 FARKLI**: `defter-secimi`.
Fark tek satır: Tanımlar › Firma açılışında işçilik defteri seçicisinin değeri `"Genel"` → `""` (senaryonun verisinde ayar kayıtlı değil).
Bu, kullanıcının istediği davranış değişikliğidir ("Kaydedilmemiş ayarı 'Genel' gösterme"); `test/altin-defter-secimi.txt` güncellendi ve senaryo tek başına
yeniden koşuldu: **AYNI**. Tam koşu yeni altınla baştan yeniden koşulmadı (ölçülmedi).
