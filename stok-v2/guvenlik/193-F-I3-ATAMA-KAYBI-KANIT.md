# 193 — F zinciri I3: teslim geri almada atama kaybı — KANIT (canlı kimlikler maskeli)
Kayıt: 7 Aralık 2026, bakım penceresi F zinciri, istemci 1.744.283, kapı 1.744.283, 174/178/180 kurulu.
Saatler UTC (yerel = UTC+3). Kişi alanları yazılmadı.

## 1. 189-I3 (girdi teslim_geri=true; sha bkz. 189-I3.sql) — tek FARK
14 ustada bekleyen: beklenen 4, görülen 0 (FARK). Diğer tüm satırlar TAMAM:
13=0 · 15=0 · 20=0 · 21=4 · 22=0 · 23=0 · 24=0 · 30/31/32=0 · 33=0 · 40=0 · 41/42/43/44/45=0 · 50/51=0 ·
60=0 · 61=2 · 62=0 · 63=1 · 64=0 · 65=1 · 66=0 · 70/71/72=0 · 80–83=0 · 90/91/92=0 · 97/98/99=0 · sipariş durumu Bekliyor.
95: SF-1(Satış,1284,iptal) TH-1(Tahsilat,1284,iptal) ÜRT-1(Üretim,246,iptal) ÜRT-2(Üretim,246,iptal)
Önceki FARK beklenti değiştirilerek KAPATILMAYACAK (kullanıcı kararı).

## 2. S3-atama-verilen-salt-okur (I3 sonrası)
toplam | verilen hammadde toplamı (bütün atamalar) | 0 | emir sayısı 1 · atama sayısı 0

## 3. I3-atama-neden-salt-okur (sorgu: canli/I3-atama-neden-salt-okur.sql)
emir   0 <TEST-EMİR> | aşama Test · sürüm 8 · stoğa eklendi false · adet 4.000
adim   1 Test  | verildi false · tamamlandı false · JSON atama sayısı YOK · JSON atamalar -
tablo  0 uretim_atamalari satırı | 0
gunluk 1 18:52:53 | veri · Sipariş eklendi — <TEST-SİPARİŞ>
gunluk 2 18:53:26 | siparis · Üretim planlandı (tek işlem): <TEST-SİPARİŞ> → <TEST-EMİR>
gunluk 3 18:57:09 | uretim · Üretim teslimi: <TEST-EMİR> → ÜRT-1
gunluk 4 19:04:58 | uretim · Üretim teslimi: <TEST-EMİR> → ÜRT-2
gunluk 5 19:12:22 | veri · Sipariş güncellendi — <TEST-SİPARİŞ>: 1 kalem değişti · durum: Bekliyor → Tamamlandı
gunluk 6 19:20:28 | veri · Sipariş güncellendi — <TEST-SİPARİŞ>: 1 kalem değişti · durum: Tamamlandı → Bekliyor
gunluk 7 19:22:27 | uretim · Üretim fişi iptal edildi: ÜRT-2 (<TEST-EMİR> · Test)
gunluk 8 19:22:51 | uretim · Üretim fişi iptal edildi: ÜRT-1 (<TEST-EMİR> · Test)

## 4. I3-silinen-atama-salt-okur (sorgu: canli/I3-silinen-atama-salt-okur.sql) — silinen_arsiv
19:22:43.540 | DELETE | ATAMA-B (kısmi kalan) | Test | 2 | verildi true · tamamlandı false · verilenHammaddeler null · dusulenHammaddeler ["<test-hammadde-varyantı>|Beyaz|Standart"] · kismiKalanKaynak ATAMA-A (ilk atama)
19:22:53.739 | DELETE | ATAMA-A (ilk atama) | Test | 2 | verildi true · tamamlandı false · verilenHammaddeler object · dusulenHammaddeler YOK · kismiKalanKaynak -

## 5. Önceki aşamalardan ilgili kanıt
S3 sunucu doğrulaması: teslim edilen atama verilenHammaddeler {Test Hammaddesi|Beyaz|Standart: verilen 4, beklenen 4};
kalan atama verilenHammaddeler null, dusulenHammaddeler [aynı anahtar], hammaddeDusuldu true; toplam verilen 4.
S4 fiş ayrıntısı: ÜRT-1 = Test Ürünü +2, Test Hammaddesi −4, cari Alacak 246 · ÜRT-2 = Test Ürünü +2, cari 246.

## 6. Ekran gözlemleri (kullanıcı)
- "ikisini de geri aldım, üretim başlangıca döndü". Geri Al iletilerinin tam metni alınmadı.

## 7. Ölçülenden çıkan (ilk okuma; kesin sıra için §9)
- Her Geri Al yalnız kendi geri aldığı atamayı sildi: ÜRT-002 iptal günlüğü 19:22:27 → ATAMA-B silme 19:22:43 (+16 s);
  ÜRT-001 iptal günlüğü 19:22:51 → ATAMA-A silme 19:22:53 (+2 s).
- Arşivdeki kopyalar "verildi, teslim alınmadı": iptal atamayı doğru hâle getirmiş, silme sonraki AYRI bir yazma.
  Hangi istek olduğu ölçülmedi (yerel yeniden üretim görevi).
- Günlük saati istemci saatinden gelebilir; arşiv saati sunucu now(). +16 s / +2 s farkı bu yüzden kesin sıra kanıtı değildir.

## 8. Tam döküm
canli/I3-kanit-tam-salt-okur.sql — I4'ten ÖNCE çalıştırılacak; çıktısı bu dosyanın eki olarak saklanacak.

## 9. Tam döküm (I4 öncesi; sorgu: canli/I3-kanit-tam-salt-okur.sql) — sunucu saatleriyle kesin sıra
Günlük saati istemciden gelir (025-veri-fark 437); aşağıdaki saatler SUNUCUDAN (stk_fis.iptal_zamani, silinen_arsiv.zaman).

| Sunucu saati (UTC) | Olay |
|---|---|
| 19:22:26.977 | ÜRT-2 iptal işlemi (fiş + stok + cari satırları) |
| 19:22:43.540 | ATAMA-B DELETE (+16.6 s, ayrı işlem) |
| 19:22:51.124 | ÜRT-1 iptal işlemi (+ rezervasyon tüketim izi iadesi −4) |
| 19:22:53.739 | ATAMA-A DELETE (+2.6 s, ayrı işlem) |

- Arşiv kopyaları: ikisi de verildi_mi true, tamamlandi_mi false, tamamlanma_tarihi null, sonuc {saglam 2} duruyor.
  ATAMA-A ek.verilenHammaddeler {test hammaddesi: verilen 4, beklenen 4}; ATAMA-B ek.dusulenHammaddeler [aynı anahtar], hammaddeDusuldu true.
- Emir satırı (sürüm 8): proses_ilerleme tek adım Test, verildiMi false, personelId null, tamamlandiMi false. Atama tablosu boş.
- Arşivde emir / sipariş / kalem silinmesi YOK; yalnız iki atama.
- Bütün fiş satırları (stok, cari, kasa) iptal; iptal zamanları kendi fişininkiyle aynı — yarım iptal yok.
- Rezervasyon miktar 4, tüketilen 0. Tüketim izi: kes +4 (geri_alindi) → iptal −4.
- Bütün işlemler tek cihaz, istemci 1.744.283, Chrome tablet.
Sonuç: iptal işlemi atamayı doğru geri almış; silme ondan SONRA gelen ayrı bir istekte. Hangi istek olduğu yerel yeniden üretimde belirlenecek.
