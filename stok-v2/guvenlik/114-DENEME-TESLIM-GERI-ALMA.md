# 114 · R15 sonrası kontrollü deneme teslimi ve geri alma (1 Aralık)

**Onay (kullanıcı):** R15 doğrulandı (112 beklenen değerler). Yayındaki **1.744.90** ile kontrollü deneme teslimi ve geri alma. Gerçek
sipariş kullanılmaz; ayrı bir deneme üretimi. Önce mamul / hammadde / üretim miktarları kaydedilir; teslimde mamul girişi ve reçete
tüketimi, geri almada başlangıca dönüş ve fiş izinin korunması, işçilik varsa cari etkisi doğrulanır.
Kapsam dışı: main, `surum.json`, yayın, paket geri alma (R11'e iniş), deneme üretiminin silinmesi.

**Kim yapar:** uygulama adımlarını kullanıcı 1.744.90'da yapar (asistanın canlı oturumu / veritabanı erişimi yok, istenmez). Asistan
ölçüm sorgusunu verir, üç çıktıyı karşılaştırır.

## Ölçüm sorgusu

`114-deneme-teslim-olcum-salt-okur.sql` — salt okur, tek değiştirilecek yer `'BURAYA-TAKIP-KODU'`. Takip kodu 0 ya da >1 üretime uyarsa
yalnız UYARI satırı döner. Bölümler: A üretim + adımlar · B atamalar · C bu üretimin fişleri (iptaller dahil) · D fiş satırları ·
E reçete satırları · S mamul ve reçete hammaddelerinin bütün varyant stokları (`stk_stok`, iptal sayılmaz) · K atamadaki personel
carilerinin bakiyesi + bu üretimin cari satırları · X aynı ürünlere son 1 günde bu üretim dışından yazılan hareket · Z özet.

Yerel sınama (Paket R 15 şablonu): geri alınmış + yeniden teslimli üretim (`b12_t100` UK: 3 fiş, 1 iptal, D satırları İPTAL), işçilikli
teslim (`b12_fteslim` FT1: Alacak 350 TRY, bakiye satırı), bulunamayan kod (UYARI), LF ve CRLF çıktısı bayt bayt aynı; dosyada `$` yok.

## Adımlar (her adım kullanıcıda; bir adım beklenmedik sonuç verirse DUR)

1. **Deneme üretimi aç** — DENEME ÜRÜN, sipariş bağı yok, küçük miktar (ör. 1–2 adet, tek beden). Renk: reçetede o renge uyan satırı
   olan renk (10001'de 1009 - Bordo Süet kullanılmıştı ve DENEME HAMMADDE Bej tüketmişti). Takip kodunu not edin.
2. **İşi ver** — ilk (tercihen tek) prosesi bir personele verin. İşçilik etkisi görülmek isteniyorsa o proses için ücreti tanımlı
   bir personel. (Normal proses verilirken fiş kesilmez; ara proses varsa kendi fişi kesilir ve Ö0'da C bölümünde görünür.)
3. **Ö0** — sorguyu takip koduyla çalıştırın, çıktıyı saklayın / yapıştırın.
4. **Teslim al** — o atamayı teslim alın (tamamı).
5. **Ö1** — aynı sorgu.
6. **Geri al** — üretim kartında o atamanın "Teslim Alındı · Geri Al" düğmesi (sunucuda `fis_iptal_toplu`; fiş silinmez, iptal edilir).
7. **Ö2** — aynı sorgu.

## Kabul ölçütleri

| | Ö1 (teslim sonrası), Ö0'a göre | Ö2 (geri alma sonrası), Ö0'a göre |
|---|---|---|
| C fiş | +1 ÜRT fişi · geçerli · `receteTuketimi true` · tür/kaynak Üretim | aynı fiş **duruyor** · İPTAL · sebep "Üretim teslimi geri alındı (… · proses)" |
| D satır | mamul +N (renk / beden doğru) · her uyan reçete satırı için hammadde −(adet başı × N), `reçete satırı` kimliği dolu | aynı satırlar duruyor · hepsi İPTAL |
| S stok | mamul varyantı +N · hammadde varyant(lar)ı −tüketim · başka varyant değişmez | **her satır Ö0 ile aynı** |
| K cari | işçilik varsa: personel Alacak +ücret×N, bu üretimin cari satırı geçerli | bakiye **Ö0 ile aynı** · cari satır İPTAL olarak duruyor |
| A / B | atama teslim true · adım tamamlandı true · (son proses ise) stoğa eklendi true | atama teslim **false**, verildi true (iş personelde kalır) · adım tamamlandı false |
| X | yeni satır yok (varsa karşılaştırma o satırla düzeltilir) | aynı |
| Z | geçerli 1 · mamul toplamı +N · hammadde toplamı −tüketim | geçerli 0 · iptal 1 · toplamlar 0 |

**Durma koşulları:** teslim KR09x / başka bir iletiyle reddedilirse Ö1 alınır (Ö0 ile aynı olmalı: ret sonrası hiçbir şey değişmez) ve
durulur. Geri alma hata verirse yeniden denenmez; Ö2 alınıp durulur. Ö2 Ö0'a dönmezse paket geri alma / düzeltme ayrı konuşulur.

**Sonrası:** deneme üretimi açık kalır (iş personelde, teslim alınmamış, fişi iptal). Silmek ya da bırakmak ayrı karar.

## Günlük

- (bekleniyor) Ö0 / Ö1 / Ö2 çıktıları.
