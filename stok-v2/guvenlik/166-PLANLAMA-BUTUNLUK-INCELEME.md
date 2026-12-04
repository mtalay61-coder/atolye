# 166 — Planlama bütünlüğü incelemesi (4 Aralık, dal `claude/planlama-butunluk`)

Durum: **İNCELEME — düzeltme henüz yok.** Canlıda yalnız okuma (165). Geçmiş hareketler değişmez. main / surum.json / yayın bekler.
Dal `claude/tuketim-hassasiyet` (PR #400) ÜSTÜNE kurulu: ortak yuvarlama kuralı (`receteTuketimi`, `stokOndalik`, 6 hane) oradan gelir,
burada yeniden yazılmaz. İptal edilen siparişe özel reçete projesi GERİ GETİRİLMEZ.

## Kapsam ayrımı

Tüketim dalı YALNIZ teslim / İşi Ver satır yuvarlamasını ortak kurala çekti (230:40/53, 055:62, 078 iş verme, 020). **Planlama düzelmedi.**
Aşağıdaki hesaplar hâlâ kendi yuvarlamalarını ve kendi kaynak seçimlerini kullanıyor.

## Veri yolu (SAT-1013 mutabakatı bu zinciri izler — 165)

sipariş kalemi → `kalem.planlama {tip:'Üretim', referansNo}` = `uretim.siparis_no` (ya da `uretim.rezervasyon_siparis_id`)
→ emir beden adetleri × reçete satırı (rengine uyan: `rct_mamul_renk_uygun`) = **planlanan**
→ prosesteki teslim (sağlam + tamir + hurda) × reçete = **tamamlanan kadar**; fişlerde reçeteye bağlı çıkış = **tüketilen**; elle verilen ve
iade / ek ayrı → **kalan ihtiyaç** = planlanan − tamamlanan kadar
→ `stok_rezervasyonlari` (miktar − tüketilen) = **rezerve kalan**
→ alış kalemi `rezervasyonlar [{siparisId, miktar, tuketilen}]`: gelmemiş kısım (miktar − karşılanan) sırayla dağıtılır = **yoldaki**
→ `stk_stok` = **stok** (eksi olabilir, sıfıra çekilmeden gösterilir)
→ **net eksik (kayıt)** = en fazla(0, kalan ihtiyaç − rezerve kalan − yoldaki).

165 yerelde SAT-1013 benzeri kurguyla elle hesapla karşılaştırıldı (BANT yoldaki 0,3; KOLI rezerve kalan 0,6 — doğru).
Canlıda SAT-1013 için çalıştırılınca ekranların (sipariş kartı, dört Planlama sekmesi, Depo) gösterdiği sayılar bu tabloyla karşılaştırılacak.

## Canlı SAT-1013 — 165 1. sürüm sonucu (4 Aralık) ve 2. sürüm düzeltmesi

- Emir 10001: tamamlandı, 8 çift; Kesim / Saya / Temizleme her biri 8 teslim. Sipariş kalemleri 36:1, 37:2, 38:2, 39:2, 40:1 (= 8),
  karşılanan 0, sipariş durumu "Bekliyor". Bu siparişe bağlı stok rezervasyonu ve yoldaki alış YOK (tabloda hiç rezervasyon satırı çıkmadı).
- Aksesuar / Astar / Deri (iki renk): planlanan = tamamlanan kadar = tüketilen (8 / 176 / 40 / 120), kalan ihtiyaç 0. Stokları tam olarak
  bu tüketimin eksisi (−8 / −176 / −40 / −120): o varyantlarda başka hareket görünmüyor. Yuvarlama değil; stok girişi ya bu varyantlara
  yapılmamış ya da başka bir renk / adla yapılmış — sorgu bunu ayıramaz.
- Kutu / Koli 1. sürümde ikiye bölündü (plan "New Dıamond", tüketim "Tanca"). NEDEN SORGUNUN EKSİĞİ: 1. sürüm planın rengini reçetedeki
  varsayılandan aldı; sunucu (Paket R) ise değişken ambalaj satırını EMİRDEKİ ambalaj tercihine göre bekler. 2. sürüm sunucunun kuralını
  birebir uygular (değişken bayrağı, tercih rengi / eski urunId, kutusuz → plana girmez, tercih yok → işaret). Yerelde üç durumla sınandı.
  Tüketim Tanca olarak KABUL EDİLDİYSE sunucu o rengi bekliyordu; 2. sürümün canlı sonucu bunu gösterecek.
- Koli 1,01 / ortak kural 1,00: 36 ve 40 bedeninde birer çift (0,125 → 0,13) — 164'teki 0,01 yuvarlama farkının aynısı.

## Canlı SAT-1013 — 165 2. sürüm: KAYITLAR MUTABIK

Emirdeki ambalaj tercihi Tanca; Kutu / Koli planı ve tüketimi aynı renkte birleşti. Her hammaddede planlanan = tamamlanan kadar =
tüketilen (Koli hariç: 1,00 yerine 1,01 — 164'teki yuvarlama farkı), elle verilen / iade yok, kalan ihtiyaç 0, rezerve kalan 0,
yoldaki 0, **net eksik 0**. Yani kayıtlara göre bu siparişin artık hiçbir hammaddeye ihtiyacı yok. Tek açık: her varyantın stoğu tam
olarak bu tüketimin eksisi (giriş görünmüyor) — bu planlama değil stok girişi konusu.

## Aynı sipariş ekranlarda (gerçek kodla: `test/inceleme/planlama-sat1013-ekran.js`)

SAT-1013 biçimli veri (adlar genelleştirildi) 055 `siparisHammaddeIhtiyaci` (sipariş kartı) ve 230 `mrpHesapla` (Planlama / MRP) ile:

| Hammadde | Kayıt (165) net eksik | Sipariş kartı gereken / stok / EKSİK | MRP eksik |
|---|---|---|---|
| Deri Süet | 0 | 120 / −120 / **240** | 0 (stok bilinmiyor) |
| Deri Napa | 0 | 40 / −40 / **80** | 0 |
| Astar | 0 | 176 / −176 / **352** | 0 |
| Aksesuar | 0 | 8 / −8 / **16** | 0 |
| Kutu | 0 | 8 / −8 / **16** | 0 |
| Koli | 0 | 1 / −1,01 / **2,01** | 0 |

Sipariş kartı, üretimi bitmiş ve hammaddesi tüketilmiş siparişte tüketimi İKİ KEZ eksik gösteriyor: bulgu 1 (tamamlanan üretim
düşülmüyor → gereken tam sipariş) + bulgu 2 (eksi stok çıkarılınca eksik büyüyor: 120 − (−120) = 240). MRP doğru sonuca (0) ulaşıyor ama
yalnız bütün prosesler "tamamlandı" işaretli olduğu için (bulgu 3: kısmi teslimde aynı ihtiyacı tam sayar). Kullanıcı ekranda doğrulayabilir:
SAT-1013 kartının hammadde bölümü bu eksikleri göstermeli.

## Koddan doğrulanan bulgular

| # | Bulgu | Durum | Yer |
|---|---|---|---|
| 1 | Sipariş kartı (reçete ihtiyacı) tamamlanmış üretimi düşmüyor — teslim alınmış işin ihtiyacı yeniden "gereken" sayılıyor | DOĞRULANDI | 055 `g.gereken` |
| 2 | Eksi stok kartta eksiği BÜYÜTÜYOR (gereken − (−x)); MRP aynı stoğu 0 sayıyor → iki ekran farklı eksik | DOĞRULANDI | 055:74, 235 |
| 3 | Planlama yalnız prosesin "tamamlandı" bayrağına bakıyor; kısmi teslim ilerleme sayılmıyor | DOĞRULANDI | 274:18-19 |
| 4 | MRP depo rezervasyon paylaşımını (başka siparişe ayrılmış stok) kullanmıyor — serbest stok iki kez sayılabilir | DOĞRULANDI | 235 `mrpHesapla` ↔ 020 |
| 5 | `rezervasyonKarsilama` eksi stokta: `Math.max(0, …)` kırpmaları ekranlar arasında farklı yerlerde | DOĞRULANDI | 020:27, 94, 327, 362 |
| 6 | MRP 2 hane, kart 3 hane yuvarlıyor | KISMEN — satır tüketimi tüketim dalında düzeldi; ara toplamlar aşağıda | 055 / 230 / 235 |
| 7 | Proses Planlama kısmi işleri düşürüyor (`atamalar` varsa adım hiç planlanmıyor); plan kaydı tek işlem değil | DOĞRULANDI | 274:18; 078 `planlaUretim` (uretim → stok rezervasyonu → sipariş, üç ayrı yazma) |

İstemcide üretim başına GERÇEK tüketimi toplayan bir işlev yok — 1 ve 7'nin düzeltmesi bunu gerektirir (165'in `har` / `plan` bölümleri sunucu
tarafındaki karşılığıdır).

## Kalan 2 / 3 haneli miktar yuvarlamaları (Planlama dalında ortak kurala çekilecek)

| Yer | Ne |
|---|---|
| 055:72-74, 80 | rezerve / rezerveAcik / eksik / netEksik ×1000 |
| 230:120 | fark ×100 — 0,004'lük ihtiyaç kaybolur |
| 235:78 | MRP netEksik ×100 |
| 235:699 | satın alma miktarı ×100 (KAYDEDİLİR) |
| 220:77-81, 101-105, 110 | `hammaddeSatinAlmaDurumu` |
| 220:120, 151, 152 | `hammaddeRezervasyonDagit` |
| 220:178, 213-230 | satın alma / dağıtım ara toplamları |

Kapsam dışı: 340:1903, 1914 (başka modül); para satırları (8 yer) — miktar değil.

## Kurulum sırası (iki iş birbirini ezmesin)

1. **Tüketim** (PR #400): istemci 1.744.130 → canlıya 163 (Paket R 18). Geri dönüş: önce 163 geri al, sonra 1.744.129.
2. **Planlama** (bu dal): #400 main'e girdikten SONRA güncel main üzerine yeniden kurulur; sürüm numarası o anki en yüksekten artırılır.
   Ortak kural fonksiyonları (`receteTuketimi`, `stokOndalik`) burada değiştirilmez, yalnız kullanılır. Sunucu değişikliği gerekirse
   Paket R 18'in parmak iziyle korunan ayrı paket olur.
3. **Ambalaj** (ayrı yerel dal): seçimler Planlama'nın kullandığı aynı kimliklerle (kalem / emir / reçete satırı) akar; ayrı hesap üretmez.

## Sıradaki adımlar

- Kullanıcı 165'i canlıda SAT-1013 için çalıştırır (salt okur) → sonuç ekranlarla karşılaştırılır.
- Düzeltme: kart ve MRP için TEK ihtiyaç hesabı (tamamlanan düşülür, eksi stok tutarlı, rezervasyon payı dahil), kalan yuvarlamalar ortak
  kurala, kısmi işler Proses Planlama'da, plan kaydı tek işlem.
