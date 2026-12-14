# A4 dilim 3 — ön rapor: bugünkü İşçilik / "İŞ" fişinin defter ve KDV davranışı (K3-6) — 14 Aralık 2026, YALNIZ YEREL

Kullanıcı (K3-6, aynen): "Mevcut İŞ fişinin defter/KDV davranışı önce ölçülsün; eski davranış otomatik olarak doğru kabul edilmesin."
Kod yok; 3. dilim kodu, onay kodu, canlı, main, yayın YOK. Kapsam belgesi: 233 (2. sürüm, dal `claude/485-gecis-plani`).

## 1. Ne ölçüldü, nasıl

| Kaynak | Ne |
|---|---|
| `test/model2/a4d3-o3a-olcum.js` → `cikti/a4d3-o3a.txt` | `den210_208` kopyasında Yönetici oturumu (1.744.485 sürüm başlığı) ile `fis_kes`; yükler istemcinin kendi işlevleriyle (`paraFisiYuku`, `uretimTeslimSunucuYuku`) kuruldu, yazılan `stk_fis` / `car_hareket` geri okundu. Kopyalar silindi. |
| Yerel sınama veritabanı `atolye_canli` (senaryo verisi, CANLI DEĞİL) | Senaryoların gerçek istemciyle yazdığı 2 İşçilik satırı (salt okur sayım; ad yok). |
| Kod | `079-uretim-teslim.jsx` 55, 903–960; `080-proses-ver.jsx` 500–515; `077-kdv.jsx` 32; `078-fis-kes.jsx` 1033; `265-carikart.jsx` 1505–1540; `200-cari-sabit.jsx` 169–193; `fis_tek_kes`, `car_yaz` gövdeleri (`den210_208`). |

Canlı veri bu ortamda YOK (yerel kopyalarda `stk_fis` / `car_hareket` boş). Canlıda işçilik cari satırı sayısı A4-0'da 0 ölçülmüştü (229 §7,
A4-0 S1–S5); canlıda bugün kaç "İŞ-" önekli fiş olduğu bu turda **ölçülmedi**.

## 2. Bulgular

**B1 — Bugün personel işçiliği cariye ayrı bir "İŞ fişi" ile DEĞİL, teslimin ÜRT fişinin cari ayağı olarak yazılır.**
- Sunucu yolunda (`fis_kes`) İşçilik satırı teslim fişinin içindedir: `stk_fis` önek `ÜRT`, tür `Üretim`; satırın `fis_no` / `fis_id`'si bu fiş.
  `atolye_canli`'deki 2 satır: başlık defter `Genel`, başlık `kdv` boş; satır defter `Genel`, yön `Alacak`, ödeme şekli **boş**,
  `ek.kdvOrani` boş, `miktar` / `birimFiyat` dolu (biri 2 × 20 = 40).
- Fiş başlığının defteri koda gömülü `"Genel"` (079:55). Satırın defteri Tanımlar `firmaBilgileri.iscilikDefteri` (`Genel` / `Resmi` /
  `Muhasebe`, varsayılan `Genel`; 077:32, 079:942, 080:509). **Resmi seçilmiş firmada başlık `Genel`, satır `Resmi` olur** — koddan;
  bu ortamda ÖLÇÜLMEDİ (ÜRT yolu model 2 kurulu tabanda S-3 / KR097 ile kapalı; `cikti/a4d3-o3a.txt` V1/V2 bunu gösterir).
- Eski yolda (fiş defteri kurulu değilken) satır `fisNo = "<fiş>-İşçilik"`, ödeme şekli `"Nakit"` (079:940) — koddan.
- Aynı `iscilikDefteri` ayarını maaş tahakkuku (100-app 3595) ve mesai (272-personel 87) da kullanır.

**B2 — "İŞ" önekli para fişini bugün kuran ekran YOK.** `PARA_FIS_ONEKLERI.İşçilik = "İŞ"` tanımlı ve cari ekstresi "İŞ-" önekini
"İşçilik" diye okur (200-cari-sabit 174), ama cari kartı yalnız Alış / Satış fişi, Ödeme, Tahsilat ve "Ürünsüz kayıt" sunar (265:1505–1540).
Elle kurulan yük sunucuda KABUL edilir (A4-0 Y3; bu tur V3 / V4):
- V3: `stk_fis` önek `İŞ`, tür `İşçilik`, aile `para`, başlık defter = satır defteri (`Genel`), başlık `kdv` boş, tutar 60, para birimi TRY;
  satır `Alacak` 60, ödeme şekli `Nakit` (yükte ne varsa).
- V4: satıra `kdvOrani: 20` konuldu → aynen saklandı; **sunucu KDV hesaplamaz**: `kdvTutari` / `matrah` boş, başlık `kdv` boş, tutar 60.
  Yani 60'ın KDV dahil mi hariç mi olduğu kayıttan anlaşılmaz.

**B3 — KDV kuralı istemcide.** `firmaBilgileri.kdvAktif` varsayılan kapalı; KDV yalnız kalemde `kdvOrani` varsa istemcide hesaplanır
(078-fisyaz 202–211). İşçilik satırı hiçbir yolda `kdvOrani` taşımaz. e-Fatura taslağı KDV'siz fişi faturaya engel sayar (080-efatura 185).

**B4 — Eski davranışta doğru sayılamayacak üç nokta** (K3-6 gereği açıkça yazılır):
1. Başlık defteri ile satır defteri ayrışabilir (B1).
2. Tahakkuk satırına ödeme şekli `Nakit` yazılabiliyor (eski yol, elle İŞ yükü) — ödeme olmayan bir borçlanmada anlamsız.
3. KDV oranı satırda durup tutar KDV'siz kalabiliyor (V4) — belirsiz kayıt.

## 3. Seçenekler (karar kullanıcıda)

| | Önek / tür | Defter | KDV | Ödeme şekli | Not |
|---|---|---|---|---|---|
| **A** — bugünkünü aynen taşı | `İŞ` / İşçilik | satır = `iscilikDefteri`, başlık ayrı | yok | `Nakit` | B4'teki üç sorun hakedişe de geçer. Önermiyorum. |
| **B** — KDV'siz tahakkuk, tek defter (**önerim**) | `İŞ` / İşçilik (seri ve ekstre tanıması sürer) | başlık = satır = onay anında SUNUCUNUN okuduğu `iscilikDefteri`; mali fişe sabitlenir, istemci göndermez | yok: başlık `kdv` boş, satırda `kdvOrani` YOK (gönderilirse ret) | boş | Hakediş bir fatura değil, borç tahakkukudur. Fasoncunun KDV'li faturası ayrı belgedir (A4-7 alış faturası / A6 mahsup). |
| **C** — hakediş başına defter seçimi | `İŞ` | onaylayan seçer (Genel / Resmi / Muhasebe) | yok | boş | Esnek ama her onayda yanlış seçim riski; seçim izde kalmalı. |
| **D** — KDV'li hakediş | `İŞ` | — | oran + matrah + KDV tutarı sunucuda | boş | Fatura yerine geçer; KDV kuralı sunucuya taşınmalı (bugün istemcide). Dilim 3 kapsamını aşar; önermiyorum. |

**Önerim B.** Gerekçe: (1) tek defter — başlık ile satır ayrışmaz; (2) defteri istemci değil sunucu, onay anındaki Tanımlar kaydından okur
(K3-1'in "güncel yetki" kalıbıyla aynı: istemcinin eski bilgisine güvenilmez) ve mali fişte değişmez; (3) KDV'nin olmadığı kayıtta açıkça
görünür, "oran var tutar yok" belirsizliği doğmaz; (4) ödeme şekli boş — ödeme A4-H6 / ödeme fişiyle ayrı; (5) canlıda eski İşçilik satırı
0 olduğu için (A4-0) uyum zorunluluğu yok.

## 3a. Karar (kullanıcı, 14 Aralık — aynen)

"B yönü uygun: hakediş, ödeme veya fatura yerine geçen bir belge değil, ayrı bir işçilik tahakkuku olsun." KD-1–KD-4 kararları 233 §7'de
aynen; uygulama ve ölçümler `A4-3-RAPOR.md`. KD-4: eski teslim fişindeki defter ayrışması (B1) **açık bulgu olarak kalır**, bu çalışmada
genişletilmedi.

## 4. Karar soruları
- **KD-1** Defter kaynağı: B (Tanımlar `iscilikDefteri`, onay anında sunucu okur, sabitlenir) mi, C (onaylayan seçer) mi?
- **KD-2** Fasoncunun KDV'li faturası: dilim 3'te YOK, A4-7 / A6'da ayrı belge — onay?
- **KD-3** Ödeme şekli boş — onay?
- **KD-4** ÜRT başlık / satır defter ayrışması (B1) bugünkü teslim yolunda da var; bu ayrı bir düzeltme konusu mu, yoksa model 2'de işçilik
  ÜRT fişine hiç yazılmadığı için (dilim 1, M2401–M2403) yalnız not mu kalsın? Önerim: not + eski yol için ayrı küçük iş (bu dilimde değil).

## 5. Ölçülmeyenler
- `iscilikDefteri = Resmi` iken ÜRT başlık / satır ayrışması (koddan okundu).
- Canlıda "İŞ-" önekli fiş ve İşçilik satırı sayısı (bu tur).
- Bölüm tahakkuku (Y6) yolunun defter / KDV davranışı.
