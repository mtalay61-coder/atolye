# H1 + H2 düzeltmesi — aday 1.744.483 / geri dönüş 1.744.484 (10 Aralık)

Kaynak: stok–üretim zinciri denetimi (dal `claude/denetim-467-stok-zinciri`, `test/inceleme/denetim-467-zincir/OKU.md`).
Bu dal (`claude/h1-h2-stok-duzeltme`) main `2a2661c`'ten (467 yayında). **YEREL**: canlı veri düzeltilmedi, SQL kurulmadı, main'e
birleştirilmedi, `surum.json` değişmedi, sürüm kapısı değişmedi.

Commit'ler: (1) H1 · (2) H2 (istemci + sunucu paketi 204) · (3) sürüm 483 / geri dönüş 484, sınama çıktıları, belgeler.

## Ortam

- Yerel PostgreSQL 16; şablon `den467` = canlıya hizalı kopya (467 + renk + 196 + 199 + 186 B2 + zincir fikstürü; denetim raporundaki ortam).
- `den483` = `den467` + **204** kurulu + `min_istemci_surum = 1.744.483`.
- `den483e` = `den483` ama `min_istemci_surum` bilerek 1.744.293'e indirilmiş (hata enjeksiyonu: eski istemcinin 204'e çarpması).
- "Önce" = yayındaki 1.744.467 istemcisi (`den467`). "Sonra" = bu dalın 1.744.483 istemcisi (`den483`).
- Senaryo betiği `zincir-ek.js` + `ek-senaryolar.js` (denetim dalındakinin kopyası + H1/H2 senaryoları). Ham çıktılar `ham/` altında,
  `maskele.js` ile maskelendi.

## H1 — İşi Ver beden adedi metin olarak toplanıyordu (DÜZELDİ)

**Hata:** İşi Ver ekranında beden kutusu elle değiştirilince değer metin ("4"), dokunulmayan kutu sayı. 310 `atamaHammaddeleri`
toplamı `t + (x || 0)` ile alıyordu: `0 + "4" + "2" = "042"` → reçete 0,5 m × 42 = **21 m** "beklenen" ve (elle verilen boşsa)
**21 m verilen** işe yazılıyordu; ilk teslimde 21 m düşüp deri eksiye iniyordu (denetimde V2/V3).

**Düzeltme (commit 1):** 050'de `bedenMiktariSayi` / `bedenMiktarlariSayi` / `bedenMiktarlariToplami` — değerler hesaba GİRMEDEN
sayıya çevrilir. Kural, işin kaydını yazan 080 `uretimProsesVer` ile aynı: `parseFloat`; boş / sıfır / eksi / NaN → 0 ve o beden
verilmez; ondalık kabul. 310 (beklenen, verilen, dağıtım, etiket adedi) ve 080 bu yardımcıları kullanır. **Elle verilen kutusu
DOKUNULMADI**: reçeteden fazla malzeme vermek (meşru fazla verme) açık kalır (V4/V7).

**Birim testi** `test/birim-beden-miktari-sayi.js` (27 kontrol): eski formülün yeniden üretimi ("042" → 21), boş, null, sıfır, eksi,
ondalık, NaN, boşluk, karışık metin/sayı nesnesi, toplamlar (V2 6 çift → 3 m, V3 8 çift → 4 m), dağıtım kuralı
(dokunulmayan kutu = kalan; boşaltılan kutu = 0).

**Ekran (önce 467 → sonra 483):**

| Senaryo | Önce (467) | Sonra (483) |
|---|---|---|
| V2 40:4 41:2, elle boş | işe 21 m yazıldı, ilk teslimde deri −1 ✗ | 3 m, deri 17 ✓ |
| V3 40:4 (41 dokunulmadı), elle boş | 22 m, deri −2 ✗ | 4 m, deri 16 ✓ |
| V4 40:4 41:2, **elle 5 m** (meşru fazla) | beklenen 21 ✗, verilen 5 ✓ | beklenen 3, verilen 5 ✓ (teslimde H3 → aşağıda) |
| V5 40:4, 41 boşaltıldı | ✓ (şans: "04") | ✓ beklenen 2, atama {40:4} |
| V6 hiçbir kutuya dokunulmadı | ✓ | ✓ 5 m |
| V7 = V4, artan kutusu boşaltıldı | beklenen 21 ✗ | ✓ beklenen 3, verilen 5, deri 15, rezervasyon 5/5 |

### Fazla tüketim sunucudan neden geçti — ve eksi stok kuralının kapsamı

- **Sunucu atamanın içeriğini denetlemez.** `uretim_atamalari` tetikleyicileri (`arsiv_silinen`, `b3a_yazma_koru`, `degisiklik_izle`,
  `stk_istemci_koru`, `uis_iptal_atama_koru`) satırın kimin yazdığını, silinmesini ve iptalini korur; `ek.verilenHammaddeler`'deki
  miktarı reçeteyle karşılaştıran hiçbir denetim yok.
- **Teslimde elle verilen esas alınır.** Paket R18 `rct_teslim_fis_denetle` (163) atamadaki elle verilen miktarı doğru kabul eder ve
  tamamının tek satırda, eşitlikle tüketilmesini ister (KR093). 21 m atamaya yazıldıysa 21 m'lik tüketim satırı tam da "doğru" satırdır.
  Bu bilinçli: elle verilen, reçeteden farklı olabilsin diye var (fire, büyük deri, ustanın aldığı fazla).
- **Rezervasyon sınırı (178)** yalnız rezervasyonun tüketilenini sınırlar; aşan kısım rezervasyonsuz sayılır, engellenmez.
- **Eksi stok sunucuda engellenmiyor.** Sunucu işlevlerinin kaynağında "yetersiz" yalnız `v_ikiz_varyant_koru`'da geçiyor (başka konu).
  "OLMAYAN ÜRÜN SATILAMAZ" yalnız istemcide ve yalnız **sevk** için (`src/081-siparis-teslim.jsx:233`).
- **Proje kuralı (DEVAM-NOTU "EKSİ STOK KIRPILMAZ"):** eksi stok, girişlerin eksik bilgisidir; kırpılmaz, gizlenmez. Üretim
  tüketimi eksiye düşebilir; bu kural **kaydın doğruluğunu** varsayar. H1'de kayıt yanlıştı (21 m), kural onu düzeltmez —
  bu yüzden düzeltme kaydın kaynağında (istemci hesabı) yapıldı, sunucuya miktar sınırı EKLENMEDİ: sınır meşru fazla vermeyi
  kapatırdı (kullanıcı: "Meşru fazla malzeme verme yolunu kapatma").

## H2 — Artan iadesi rezervasyona yazılıyordu (DÜZELDİ)

**Hata (EV1/EV2):** 6 çift, stok rezervasyonu 3 m, ustaya elle 4 m. Teslimde 4 m düşer: 3 m rezervasyondan, 1 m rezervasyonsuz.
Artan 1 m fiziksel olarak geri gelince 079 bu iadeyi doğrudan rezervasyona yazıyordu (`tuketilen` 3 → 2). Gerçekte geri gelen metre
rezervasyonu AŞAN metredir; emir bitince rezervasyonda 1 m hayalet "ayrılmış" kalıyor, serbest stok 1 m eksik görünüyordu.

**Kural (commit 2 — istemci ve sunucu AYNI formül):**
1. Tüketim: önce stok rezervasyonu (FIFO), sonra alış rezervasyonu; aşan kısım anahtar (ürün + renk + beden) başına rezervasyonsuz havuza.
2. İade: önce AYNI teslimin o anahtardaki rezervasyonsuz kısmından mahsup (rezervasyona dokunmaz); kalanı stok rezervasyonuna, o da
   yetmezse alış rezervasyonuna döner (eski sıra).
3. "Rezervasyon dışı tüketim" uyarısı mahsuptan sonraki miktarla.

- İstemci: 020 `teslimRezervasyonHesapla` (079 kullanır). Geri alma: 020 `geriAlRezervasyonHesapla` (100-app) — anahtar başına NET
  (Σ çıkış − Σ "-İade"; "-EkMalzeme" hariç). Eski satır satır yol sıraya bağlıydı (çıkış önce gelirse iade, serbest bırakılan
  rezervasyonu yeniden tutuyordu).
- Sunucu: `stok-v2/guvenlik/204-rez-iade-mahsup-uygula.sql` — yalnız `rez_tuketim_uygula` gövdesi. `'kes'` yönünde, çağrının
  fişlerinde o anahtar için "-İade" varsa beklenen net hesaplanır:
  `K = Σ max(0, miktar − tüketilen)`, `T0 = Σ tüketilen`, `düş = min(K, çıkış)`, `rezsiz = çıkış − düş`,
  `iadeRez = min(T0 + düş, max(0, iade − rezsiz))`, `beklenen = düş − iadeRez`; istemcinin farkı bundan farklıysa **KR160**,
  fiş dahil hiçbir şey yazılmaz. Birim testi aynı formülün JS kopyasını 2000 rastgele durumda istemciyle karşılaştırır (0 fark).
- Geri al: `204-rez-iade-mahsup-geri-al.sql` (gövde 204'ünkiyse eski gövdeye döner).
- Koruma: değiştirilecek gövdenin parmak izi `md5(prosrc)` = `4b1d8062…` (den467'deki 178) ya da 204'ünki (`4bd842f2…`) değilse
  dosya hiçbir şey yapmadan durur. `min_istemci_surum` < 1.744.483 ise durur (eski istemci aşağıdaki gibi KR160 alır).

**Birim testi** `test/birim-teslim-rezervasyon.js` (23 kontrol): EV1 eski/yeni, iadesiz aşım, aşımsız iade, kısmi, ayrı teslimde iade,
FIFO çok satır, alış rezervasyonu, varyant eşleşmesi ('' = 'Standart', başka renk mahsup etmez), sunucu formülü = istemci (2000
rastgele), geri alma (iki sıra, EkMalzeme, yalnız iade, mamul girişi), teslim → geri alma gidiş-dönüş (500 rastgele).

**Sunucu sınaması** (`sql/sunucu-kr160-sinama.sql`, H2A teslim fişi üzerinde, her durum ROLLBACK; çıktı `ham/sunucu-kr160.txt`):

| Durum | Sonuç |
|---|---|
| D1 eski hesap (+2) | **KR160** "beklenen net 3, gönderilen 2" — hiçbir şey yazılmadı |
| D2 yeni hesap (+3) | kabul, tüketilen 3 |
| D3 +4 (rezervasyonu aşan) | **KR160** |
| D4 bayat istemci (sunucu bu arada değişmiş) | KR160 denetimi atlanır; bugünkü sınır kuralı (178) uygulanır |
| D5 siparişin bu ürün için alış rezervasyonu var | KR160 denetimi atlanır; sınır kuralı |
| D6 sonrası | veri değişmedi |
| Kurulum | `min_istemci_surum` 1.744.293 iken durdu; 483'te kuruldu; tekrar kurulum aynı; geri al eski gövdeye döndü; ikinci geri al durdu |

**Ekran (önce 467 / den467 → sonra 483 / den483).** Başlangıç: deri 20 m, rezervasyon 3 m, ustaya elle 4 m. Artan kutusu
AÇIKÇA yazıldı ("1" = 1 m fiziksel geri geldi, "" = gelmedi).

| Senaryo | Önce: rez tük / ayrılmış / serbest | Sonra | Elle beklenen |
|---|---|---|---|
| H2A tam teslim 6, artan 1 | 2 / **1** / 16 ✗ | 3 / 0 / 17 ✓ | 3 / 0 / 17 |
| H2B kısmi 2 (artan 1) → kalan 4 | 2 / 1 / 16 ✗ (iki adımda) | 3 / 0 / 17 ✓ | 3 / 0 / 17 |
| H2C kısmi 2, artan boşaltıldı | 3 / 0 / 16 ✓ | 3 / 0 / 16 ✓ | (rezervasyonsuz 1 m gerçekten tüketildi) |
| H2D teslim → geri al → yeniden teslim | 2/1/16 → 0/3/17 → 2/1/16 ✗ | 3/0/17 → 0/3/17 → 3/0/17 ✓ | aynı |
| H2E fiş yanıtı kayboldu → yeniden deneme | 2 / 1 / 16 ✗, çift yok | 3 / 0 / 17 ✓, çift yok, iz +3 | aynı |
| EV2 öneri değiştirilmeden (artan 1 uygulanır) | 2 / 1 / 16 ✗ | 3 / 0 / 17 ✓ | (H3'e bakın) |
| GB1 / GB2 tam geri alma (aşımsız) | ✓ | ✓ | regresyon |
| Eski istemci 467 + 204 (`den483e`) | — | **KR160**, teslim kaydedilmedi | `ham/eski-istemci-204.txt` |

Stok (fiziksel deri) her iki istemcide aynı: çıkış 4 + iade 1 → 17. Değişen yalnız rezervasyonun tüketileni / ayrılmış / serbest.

## H3 — İlk kısmi teslimde önerilen "artan" (AYRI AÇIK BULGU, ÇÖZÜLMEDİ)

Teslim formu atamada `verilen > beklenen` ise artan kutusunu **önceden doldurur** (verilen − beklenen). Kullanıcı kutuya dokunmadan
"Teslim Al" derse bu miktar "-İade" girişi olarak **stoğa eklenir** — fiziksel bir iade olmadan. Ölçüm:

- V4 (483, elle 5 m, beklenen 3): öneri "2" uygulanınca deri 17 (elle beklenen 15). V7'de kutu boşaltılınca 15 ✓.
- EV2: öneri "1" uygulanır → deri 17; fiziksel iade yoksa doğrusu 16.

H2 düzeltmesi rezervasyonu doğru tutar ama bu otomatik stok artışını **çözmez** (iade gerçekmiş gibi işlenir). Bu yüzden H3 açık
bulgu olarak kalır. Olası yönler (karar kullanıcıda, uygulanmadı): öneriyi kutuya yazmak yerine yanında göstermek / ilk kısmi
teslimde öneriyi boş bırakmak / onay iletisi. Önce kullanıcının atölyedeki fiili akışı sorulmalı.

## Sınırlar (iki tarafta aynı, belgelendi)

- Önceki bir teslimin rezervasyonsuz kısmı izlenmez: iade tüketimden AYRI bir teslimde girilirse doğrudan rezervasyona döner.
- Sunucu, siparişin o ürün için alış rezervasyonu varsa ya da istemcinin "önce" değeri bayatsa KR160 denetimi yapmaz (sınır kuralı).
- İade aynı teslimin çıkışından büyükse (form uyarıyla izin verir) teslimde iade tüketilenle sınırlanır; istemcinin geri alma hesabı
  fazlayı yeniden tutar. 178 kuruluyken stok rezervasyonunu sunucu izden TAM tersine çevirir ve istemci hesabı yazılmaz; istemci hesabı
  yalnız eski fiş yolunda ve alış rezervasyonunda yazılır (birim testinde "sınır" satırı).
- Geçmiş rezervasyonlar DÜZELTİLMEZ (otomatik düzeltme yok). Canlıda H2 kalıntısı olan emirler 202 salt okur taramasıyla bulunabilir.

## Gözlem — canlıya hizalı kopyadaki 178 sürümü

`den467`'deki `rez_tuketim_uygula` gövdesi (md5 `4b1d8062…`) depodaki 178 dosyasının 4cfacd0 / af5bfc1 hâline eşit; depodaki son hâl
(348a156, "DOLU KAPASİTE" bloğu) DEĞİL. Canlının hangisi olduğu doğrulanmadı — **203 salt okur sorgusu** (denetim dalında) bunu söyler.
204'ün parmak izi koruması canlı gövde farklıysa kurulumu durdurur; o durumda 204 canlı gövdenin üzerine yeniden yazılmalı.

## Kurulum sırası (ONAY GEREKİR — hiçbiri yapılmadı)

1. 203 salt okur: canlı `rez_tuketim_uygula` md5 = `4b1d8062…` mi?
2. 483 yayın (`surum.json`) → bütün cihazlar 483+ (179 cihaz izi) → `min_istemci_surum = '1.744.483'` → **204 uygula**.
3. Geri dönüş: **204 geri al** → `surum.json` 484. 204 kuruluyken 484/467 kodu artan iadeli, rezervasyonu aşan teslimde KR160 alır.
   `min_istemci_surum` değişmez (484 ≥ 483).
4. 204 kurulmadan 483 yayında kalabilir: istemci doğru farkı gönderir, 178 sınır kuralı kabul eder. Sınandı: 483 istemcisi +
   204'süz `den467`, H2A ✓ 26/26 (rez tük 3, ayr 0, serbest 17) ve H2D teslim → geri al → yeniden teslim ✓ 24/26/24, çift kayıt
   yok (`ham/sonra-h2-204suz.txt`). Bu durumda sunucu yalnız 178'in sınırını uygular (yanlış farkı reddetmez); doğruluk istemcidedir.

## Dosyalar

- `ek-senaryolar.js`, `zincir-ek.js`, `maskele.js` — betikler.
- `sql/sunucu-kr160-sinama.sql` — sunucu sınaması.
- `ham/once-h1-467.txt`, `ham/sonra-h1.txt` — H1 (commit 1).
- `ham/once-h2-467.txt`, `ham/sonra-h2.txt`, `ham/sonra-h2-ilk-beklenti-hatali.txt` (ilk koşu: `tuketim` beklentim brüttü, ölçüm
  nettir; yalnız o alan ✗ — beklenti düzeltildi, koşu tekrarlandı), `ham/eski-istemci-204.txt`, `ham/sunucu-kr160.txt`,
  `ham/yap-483.txt`, `ham/yap-484.txt`, `ham/kosu-483.txt` (tam `kosu.sh`, KOSU_IS=4: birim testleri temiz, bütün senaryolar
  AYNI, 0 ✗), `ham/sonra-h2-204suz.txt`. Hepsi `maskele.js`'ten geçti (yalnız yerel yollar gizlendi).
