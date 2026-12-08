# 194 — I3 atama kaybı: yerel yeniden üretim (canlı işlem yok; canlı kimlikler maskeli)
7 Aralık 2026. Yerel PG (pk247c180 = 174+178+180), ANA zincirinin S4 anlık görüntüsü (iki teslim: 4 + kalan 2, kısmi bağlı).
Betik: test/inceleme/claude-i3-atama-kaybi.js. Çıktılar: test/inceleme/I3-sonuc-*.txt (yol / veritabanı adları maskeli; yerel kimlikler deneme verisidir).

## Sonuç tablosu
| Senaryo | 283 | 186 |
|---|---|---|
| I3K yalnız teslim Geri Al ×2 | atama 2 korunur, ustada 6, arşiv boş | aynı (kapısız kopyada) |
| I3R teslim Geri Al + aynı satırdaki ikinci Geri Al (+13 s) | atama 0, ustada 0, 2 DELETE | aynı |
| I3C çift dokunuş aynı noktaya 150 / 900 / 3000 ms | etkin adım görünümünde 2. dokunuş işi geri alır (atama silinir); tamamlanmış emir görünümünde 2. dokunuş TH "Σ"ya düşer, zararsız | 150 ms: aynı |
| 186 + canlı kapı (min 1.744.247) | — | her yazma AT001 ile reddedilir: canlı I3'ü 186 yapamaz |

## Silen istek (283 ve 186 aynı, uretimProsesVerGeriAl)
1. PATCH uretim?id=eq.<emir>&surum=eq.N — proses_ilerleme adımı verildiMi:false, personelId:null
2. POST rpc/alt_yaz {"p":{"uretim_atamalari":{"satirlar":[],"sil":["<atama>"]}}}
Onay penceresi yok. İleti: "\"<proses>\" için N adetlik atama geri alındı". Ayrı günlük kaydı yok; yalnız değişiklik
günlüğü "veri · Üretim güncellendi — <no>: proses ilerlemesi değişti" (ayrıntıda atama kimliği YOK).

## Teslim Geri Al (fisGeriAl) isteği
POST rpc/fis_iptal_rez {fisler:[ÜRT-…], alt:{uretim_atamalari:{satirlar:[atama tamamlandi_mi:false …]}}} + ürün/cari/emir PATCH.
Atama SİLİNMEZ; tamamlandi_mi false olur. Günlük: "uretim · Üretim fişi iptal edildi" (ayrıntıda atamaId).

## Canlı arşivle karşılaştırma
| Alan | Canlı | Yerel I3R |
|---|---|---|
| sıra | ÜRT-2 iptal → kısmi atama DELETE → ÜRT-1 iptal → ana atama DELETE | aynı |
| arşiv verildi / tamamlandı | true / false (ikisi) | true / false (ikisi) |
| kısmi atama ek | fisNo …-2, hammaddeDusuldu, kismiKalanKaynak=ana, dusulen [1 anahtar], verilenHammaddeler null | aynı yapı |
| ana atama ek | fisNo, verilenHammaddeler {1 anahtar} | aynı yapı |
| emir adımı | verildiMi false, personelId null | aynı |
| silmeye ait günlük | canlı sorgu süzgeci (eylem ~ <TEST-SİPARİŞ> ya da ayrıntıda emir kimliği) "Üretim güncellendi" satırını göremez | yalnız "veri · Üretim güncellendi … proses ilerlemesi değişti" |
| silme isteği DELETE mi alt_yaz mı | arşivde ayırt edilemez | alt_yaz sil |
Fark: canlıda iki silmenin iptallere uzaklığı +16.6 s / +2.6 s; yerel I3R +13 s (betik bekleme süresi). Çift dokunuş yerelde
ilk iptalden ~0.3 s sonra siler (150 ms) — canlıdaki 2.6 s ile de, 16.6 s ile de tek başına kanıtlanamaz; ikisi de "ikinci basış" ile uyumlu.

## Açık / kanıtlanmayan
- Canlıda hangi cihaz görünümü (etkin adım satırı / Atamalar listesi) kullanıldı bilinmiyor; tablet yerleşimi denenmedi.
- Canlı günlükte 19:22:43 ve 19:22:53 civarında "Üretim güncellendi — <TEST-EMİR>" satırı olup olmadığı ölçülmedi (salt okur sorguyla bakılabilir).
