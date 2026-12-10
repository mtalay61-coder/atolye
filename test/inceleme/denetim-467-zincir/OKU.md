# Denetim 467 — stok–üretim zinciri (10 Aralık)

Kullanıcı isteği (özet): yayındaki 467 kodu ve canlıda kurulu paketlerle aynı yerel ortamda stok–üretim zincirini denetle;
beklenen miktarları test girdilerinden bağımsız hesapla; sunucu kayıtları ve ekran üzerinden karşılaştır; canlıya yazma,
main'e birleştirme, yayın yok. Doğrulananlar / gerçek hatalar / ölçülemeyenler ayrı; personelde kalan malzeme takibi stok
hatasından ayrı.

Bu klasör yalnız denetimin kaydıdır. Düzeltmeler (H1, H2) ayrı dalda: `claude/h1-h2-stok-duzeltme` (taslak PR).

## Ortam

- Kod: main `2a2661c` (yayındaki 1.744.467; `src/` 467 paketiyle aynı).
- Veritabanı: yerel PostgreSQL 16 (canlı 17.6), şablon `den467` = renk açı + 196 + 199 + 186 B2 kurulu kopya +
  inc-bot fikstürü + `min_istemci_surum = 1.744.293`.
  - Tetikleyici, dizin, kısıt ve politika parmak izleri canlıyla birebir aynı.
  - İşlev gövdesi parmak izi FARKLI (yerel `7be2fac7`, canlı `f484488b`, `pg_get_functiondef` ile). PG16/17 gösterim farkı
    olabilir; KANITLANMADI. `203-fonksiyon-parmak-izi-salt-okur.sql` sürümden bağımsız (prosrc) özet verir.
- Fikstür `test/inceleme/zincir-fikstur.sql`: SAT-9001 beden 40 × 10 çift, beden 41 × 6 çift, 100 TRY; reçete çift başı
  0,5 m ZC Deri (Siyah, Standart), tüm bedenler; işçilik Üretim 5 TRY/çift (ZC Usta); deri açılış 20 m, mamul 0.
- Beklentiler bu girdilerden ELLE hesaplandı; uygulamanın gösterdiği değer beklenti olarak kopyalanmadı.
- Ölçüm: her adımda sunucu (emir, atama, rezervasyon, fiş, stok hareketi) ve ekran ayrı ayrı okundu.

## Koşular ve ham çıktılar (`ham/`)

| Dosya | Geçti | Kaldı | Kalanların açıklaması |
|---|---|---|---|
| `taban-zincir-dort-bolum.txt` | 737 | 11 | Hepsi A2: teslim varken emir silme reddedildi, veri değişmedi. Kullanıcının silme kuralına UYGUN; A2 beklentisi kuraldan önce yazılmış. |
| `ek-1.txt` (tur 1) | 887 | 78 | EV1 = H2. GA1/GA2 GEÇERSİZ (betik teslim geri al onayını tıklamadı → tur 2'de GB1/GB2). V1 ve IK2'deki `dagitilabilir {}` ile `atama_adimsiz 1` ÖLÇÜM HATASI (sıfırlar süzülmüştü; kontrol yanlış anlamdaydı) — tur 2'de düzeltildi. |
| `ek-2.txt` (tur 2) | 439 | 10 | V2, V3 = H1. GB1/GB2 temiz. |
| `ek-3.txt` (tur 3) | 39 | 2 | EV2 = H2'nin ekran karşılığı. |

Ham çıktılar `betik/maskele.js` ile maskelendi (yerel yol, e-posta, JWT, Supabase anahtarı, proje adresi, UUID). Bu dört
dosyada ve betiklerde hiçbir kural eşleşmedi (0 değişiklik); dosyalar yerel koşunun birebir çıktısıdır.

Betikler (`betik/`):
- `zincir-467-ek.js` — `test/inceleme/zincir-dort-bolum.js` kopyası; fikstür yolu `ISTEMCI_DIZIN`'den, genel yol kesme
  (`d.yolMud`: kayıp / asılı / düş / kapı) ve `EK_DOSYA` ile ek senaryo yükleme eklendi.
- `ek-senaryolar.js` — son tur (P1–P5, V1–V3, EV1–EV2, IK1–IK2, GB1–GB2, P1E); `ek-senaryolar-tur1.js` tur 1 hâli (GA1/GA2 geçersiz).
- Koşu: `EK_DOSYA=.../ek-senaryolar.js ZINCIR_SABLON=den467 ISTEMCI_DIZIN=<depo> node zincir-467-ek.js <SENARYOLAR>`
  (ortam: `NODE_PATH`, `PW_CHROMIUM`, `KOPRU_PG` — zincir-dort-bolum ile aynı).

## A. Gerçek hatalar

### H1 — İşi Ver'de beden kutusu değiştirilince malzeme kat kat fazla düşüyor (ciddi)

- V2: emir 40:6 + 41:4; İşi Ver'de 40 = 4, 41 = 2, elle verilen kutusu boş. Elle hesap 6 × 0,5 = **3 m**. Ekran "Reçeteye göre
  21 metre", işe 21 m yazıldı. İlk teslimde (40:3) 21 m düştü: deri 20 → **−1**; sunucu kabul etti; ayrılmış > fiziksel.
- V3: yalnız 40 kutusu değişti: elle hesap 4 m, düşen 22 m, deri **−2**.
- Neden: `src/310-uretimkarti.jsx` `atamaHammaddeleri`: `reduce((t, x) => t + (x || 0), 0)` — beden kutusu değeri metin
  (`e.target.value`), 0 + "4" + "2" = "042" → 0,5 × 42 = 21. Aynı metin `dagitilanMiktarlar` ve `tamamlanmisMiktarlar`'a giriyor.
- Etki: birden çok bedenli emirde en az bir beden kutusuna dokunup elle verilen kutusunu boş bırakan her İşi Ver.
- Canlı etki taraması: `202-isver-beklenen-tarama-salt-okur.sql` (yerelde hatalı işi yakaladı, bilerek fazla verilmiş işi saymadı).

### H2 — Fazla verilen malzemenin artanı iade edilince biten emirde hayalet rezervasyon

- EV1/EV2: 6 çift, reçete 3 m, ustaya 4 m. İlk teslimde 4 m tek satırda düştü (kural doğru). Teslim formu "artan 1" önerdi,
  1 m stoğa döndü. Emir bitince rezervasyon tüketileni 2 (beklenen 3), kalan ihtiyaç 1, deride ayrılmış 1 (beklenen 0);
  stok listesinde "1 rezerve".
- Neden: tüketim rezervasyondan kalanla sınırlı (3 rezervasyondan, 1 rezervasyonsuz); iade ise doğrudan rezervasyonun
  tüketilenini azaltıyor. İstemci `src/020-rezervasyon.jsx` ve sunucu 178 aynı kuralı uyguluyor.

### H3 (ayrı bulgu) — İlk kısmi teslimde önerilen "artan"

- Teslim formu (305) artan = verilen − beklenen'i ilk kısmi teslimde, iş bitmeden önerir; kullanıcı değiştirmeden Teslim Al
  derse artan, fiziksel iade olmadan stoğa "-İade" hareketi olarak girer. H2 düzeltmesi bu bulguyu ÇÖZMEZ.

## B. Doğrulananlar (sunucu + ekran)

- Planlama: 4 çift stoktan sevk, 6 çift planlandı; rezervasyon yalnız 3 m. Ekran kalan 10/6 → sevk sonrası 6, kutu sınırları
  aynı. (Uygulama stoktan karşılanacak kısmı kendisi ayırmıyor: tasarım.)
- Yanıt kaybı (P2), iki cihaz (P3: ikinci KR131), tarayıcı kapanması (P4/P5): tek emir, tek rezervasyon, sahipsiz yok.
- Beden bazında İşi Ver (V1): verilen / teslim / ustada / dağıtılabilir sunucu ve ekranda tutarlı.
- Elle verilen kuralı: ilk kısmi teslimde tek satırda tamamı (3 m → −3, 4 m → −4); sonraki teslimde ikinci düşüm yok.
- İşi Ver kesinti (IK1) ve iki cihaz (IK2: "İş VERİLEMEDİ"): tek atama.
- Tam geri alma GB1/GB2 (iki sıra): deri 20, mamul 0, rezervasyon 0, işçilik 0; iptal ÜRT fişi 2 satırıyla kayıtta; adımlar
  birbirinin stok etkisini tekrarlamadı.
- Silme kuralı: teslim varken "Bu üretim silinemez", veri değişmedi; teslim geri alınıp işler iptal edilince silme açık.
- İş verme iptali stoğa dokunmadı; iptal edilen miktar yeniden dağıtılabilir.
- Taban zincirin teslim / sevk / tahsilat kesinti ve yarışları: çift fiş, çift tüketim, sahipsiz kayıt yok.

## C. Ölçülemeyenler

- Planlama hücresi "Elde: N" ipucu (seçici bulamadı; kalan ve kutu sınırı okundu).
- Ekranın yerel rezervasyon defteri `stokrez:data` (bu oturumda yerel depoda yok; H2 ekranı yalnız stok listesinden).
- Canlı işlev gövdeleri (203 sorgusu sonucu bekleniyor).

## D. Personelde kalan malzeme (stok hatası değil, takip eksikliği)

Kısmi teslimden sonra kalan iş iptal edilince uygulama uyarıyor: "Önceki kısmi teslimde stoktan düşülmüş malzeme … stoğa geri
DÖNMEZ". Örnek: 6 çift, 3 m elle verilmiş; 4 çift teslim, 2 çift iptal → ~1 m deri ustada, hiçbir kayıtta miktar olarak yok.
Stok kayıtları kendi içinde tutarlı; eksik olan personeldeki malzemenin izlenmesi.
