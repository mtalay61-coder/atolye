# Renksiz varyant: gösterim, "yeni renk ekle" ve "renksize renk ata" (30 Kasım, 1.744.73 adayı)

Kaynak: kullanıcı, DENEME HAMMADDE ekran görüntüsü ve istek:
"Renksiz satır 'Renksiz' yazsın; Tanımlar'daki 'Standart' renk kaydının kodlarını adla bulup göstermesin. Başlık gerçek renk sayısıyla
varyant sayısını ayrı ve tutarlı göstersin. 'Yeni renk ekle' ile 'Renksiz varyanta renk ata' ayrı işlemler olsun. Renk atamasının stok,
geçmiş hareket, barkod ve reçete bağlarına etkisini önce tasarla; mevcut Bej varyantıyla çakışırsa otomatik birleştirme yapma. Canlı
veriyi değiştirme, varyant silme veya birleştirme yapma; yayınlama. Açılan stok renksiz ise renksiz varyant oluştursun."
Tanı: `stok-v2/guvenlik/87-DENEME-HAMMADDE-IKI-SATIR-TANI.md` (claude/paket-r-recete).

## 1. Bugünkü durum (1.744.48 / 1.744.71)

- Renksiz varyant istemcide `renk: "Standart"` (yer tutucu), sunucuda `renk_id` BOŞ. Ekran adı boş yazar (`olcuGoster`).
- Ekran satırın kodlarını `renkTanimiBul(tanımlar, v.renkId, ad)` ile bulur: kimlik yoksa ADLA arar → Tanımlar'da gerçek bir
  "Standart" renk kaydı varsa (canlı: `renk-mwbwi57k-hftl`, barkod 21, ton 109) onun kodları renksiz satıra yazılır.
- Açılışta `renkKimlikleriniDamgala` varyanta ve reçete satırına adla kimlik damgalar: "Standart" adı da Tanımlar'daki "Standart"
  kaydına bağlanır. Reçetede bu, 30 Kasım 12:05 KR081'ini doğurdu (satıra Standart kaydının kimliği verildi, ad Bej yapıldı).
- Renk eklenince (`urunRenkEkleHali`): kart tek renksiz varyantlıysa ve stoksuz + (istemcinin gördüğü) hareketsizse renksiz SESSİZCE
  yeni rengin yerine geçer; değilse yeni varyant eklenir ve renksiz yalnız hiçbir engel yoksa sessizce kaldırılır
  (`standartYerTutucuyuKaldir`). Kullanıcı hangisinin olduğunu seçmez, görmez.
- Başlık: gerçek renk sayısı ("1 renk"), tabloda ise renksiz satır da var (2 satır) → tutarsız.

## 2. Sunucunun gerçek davranışı (stk_yaz, yerelde okundu)

İstemcide varyantın rengini değiştirmek sunucuya "yeni varyant aç + eskisini kaldır" olarak gider (köprü varyantı renk / ölçü
KİMLİĞİYLE anahtarlar; aynı varyant kaydının rengini değiştiren bir yol YOK). Kaldırılan varyant için sunucu:
- stoğu ≠ 0 → KALDIRMAZ, sessizce atlar (`atlanan: stoğu var`) — istemci kaldırdığını sanır;
- hareketi varsa (İPTAL EDİLMİŞLER DAHİL) → pasife alır; geçmiş o varyantta kalır;
- ikisi de yoksa → siler.
İstemcinin hareket listesi iptal edilmiş hareketleri göstermez (`stok_hareketleri` görünümü `not iptal`).

## 3. Etki tablosu — "Renksiz varyanta renk ata" (bu sürümde)

| Bağ | Etki | Karar |
|---|---|---|
| Hedef renk kartta ZATEN var (DENEME HAMMADDE: Bej) | İkisi birleşmeli olurdu | **ENGEL.** Otomatik birleştirme yok; iki varyant olduğu gibi kalır, neden yazılır. |
| Renksizin stoğu ≠ 0 | Sunucu renksizi kaldırmaz, yeni varyant 0 stokla açılır → stok renksizde kalır, ekran yanlış | **ENGEL.** Stok aktarımı ayrı fişle (çıkış / giriş) yapılır. |
| İstemcinin gördüğü hareket (iptal edilmemiş) | Köprü hareketleri iptal edip yeni varyanta yeniden yazar → geçmiş yeniden yazılır | **ENGEL.** Geçmiş taşınmaz. |
| İptal edilmiş hareketler (istemci görmez) | Sunucu renksizi PASİFE alır, iptal geçmişi orada kalır; silinmez | İzinli; onay metninde yazılır ("sunucuda iptal edilmiş hareketi varsa varyant silinmez, pasif kalır"). |
| Reçete bağı (bir ürünün reçetesinde bu hammadde renksiz olarak) | Reçete satırı kaldırılan renksizi gösterir; tüketim yeni varyant açmaya ya da redde gider | **ENGEL.** Reçeteler listelenir; önce reçetede renk seçilir. Reçete otomatik değiştirilmez. |
| Sipariş / üretim emri renksiz varyantı kullanıyor | Bağ kopar | **ENGEL.** |
| Barkod | Renksizin barkodu: 90 · stok · (Tanımlar'da "Standart" kaydı varsa ONUN kodu, yoksa 0000) · ölçü. Atamadan sonra satırın barkodu hedef rengin koduyla yeni barkoddur; renksiz için basılmış etiket bu kartta artık bir varyanta çıkmaz | İzinli; onay metni eski ve yeni barkodu gösterir. |
| Hiçbiri | Renksiz yeni renge dönüşür (sunucuda: yeni varyant + renksiz silinir/pasife alınır) | İzinli, açık onayla. |

Engel varsa işlem YAPILMAZ ve hiçbir şey yazılmaz; engeller tek tek gösterilir.

**Bu sürümde yapılmayan (ayrı karar):** stok ve hareket geçmişini AYNI varyant kaydında tutarak rengi değiştirmek (in-place). Sunucuda
`stk_varyant.renk_id`'yi güncelleyen, stoğu / geçmişi / reçete bağlarını aynı işlemde denetleyen yeni bir işlev gerektirir (Paket
olarak ayrıca hazırlanır, canlıya ayrı onayla). O gelene kadar bağlı renksiz varyanta renk atanmaz.

## 4. "Yeni renk ekle"

- Her zaman YENİ varyant açar. Renksiz varyantı ne yerine koyar ne sessizce kaldırır (bugünkü iki sessiz yol kalkar).
- Kartta renksiz varyant varken ekleme panelinde iki ayrı düğme görünür: "Yeni renk ekle" ve "Renksiz varyanta renk ata".
  Renksiz temizse (engel yok) ikinci seçenek açıklamasıyla önerilir; seçim kullanıcınındır.
- Renksiz kaldırmak isteyen kullanıcı satırdaki silme düğmesini kullanır (bugünkü engel denetimiyle).

## 5. Gösterim

- Renksiz satırın adı "Renksiz" (soluk, eğik). Kodu: Tanımlar'dan ADLA aranmaz; renksiz satıra renk kodu yazılmaz.
- Barkod HESABI DEĞİŞMEZ (bilinçli: `077-barkod` "Standart adında renk tanımlanırsa onun kodu kazanır"). Canlıda renksiz
  varyantların barkodunda büyük olasılıkla 0021 var; değiştirmek basılı etiketleri geçersiz kılar → ayrı kullanıcı kararı.
- Başlık: gerçek renk sayısı, renksiz ayrıca, varyant sayısı ayrıca: "1 renk + renksiz · 2 varyant", "3 renk × 5 beden · 15 varyant",
  "renksiz · 1 varyant".

## 6. Kimlik damgası ve açılış

- `renkKimligiBul` yer tutucu adı ("Standart", boş) için kimlik DÖNDÜRMEZ: açılış damgası, yeni varyant ve reçete satırı Tanımlar'daki
  "Standart" kaydına bağlanmaz. Mevcut veriye dokunulmaz; yalnız bundan sonra damga atılmaz.
- Renksiz açılan stok kartı renksiz varyantla doğar (istemci `renk: "Standart"`, kimliksiz; sunucu `renk_id` BOŞ).
