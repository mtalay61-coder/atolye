# 1.744.329 — bekleyen kart bölünmesi düzeltmesi (aday) + 1.744.330 geri dönüş (= 317 kodu)

Hazırlandı 9 Aralık 2026. **Yayın yok**: `main`, `surum.json`, canlı SQL ve canlı veri düzeltmesine dokunulmadı; 329 etkinleştirilmedi.
Yayındaki sürüm 1.744.317 (PR #415, main `1562adc`).

## Sorun

Başka stoktan reçete çekerken bir kartın bazı pozisyonları (ör. kombinasyon renginde "2. Renk" = BASKI) hiçbir renkte eşleşmeyince turuncu
bekleyen kart yeni bir `kartId` alıyordu. Renk seçilince o pozisyonun satırları bu yeni kimlikle yazılıyor, kaynakta TEK olan kart hedefte
İKİ karta bölünüyordu (145 `receteGrupla`: kart = eklemeId + hammadde + proses). Hiç eşleşmeyen çok pozisyonlu kart da pozisyon başına
ayrı bekleyen oluyor, seçilince yine iki kart çıkıyordu. 306 ve 317'de aynı.

## Düzeltme (055, 160; yalnız kopya yolu — şablon değişmedi)

- `kartId` = kaynak kartın hedefteki eklemeId'si (açılan pozisyonlarıyla aynı); kartın hiçbir satırı gelmediyse yeni kimlik.
- Aynı kaynak kartının açılamayan pozisyonları TEK bekleyende.
- Bekleyenin kendi kimliği `id` (sil / çözüldü / ekrandaki anahtar); eski kayıtta `id` yok → `kartId` (eski davranış).
- `kartId` eşleşmeleri her yerde hammadde ile birlikte: aynı eklemeyle gelmiş başka hammadde, başka ekleme (ayrı kullanım) ve başka proses
  birleşmez.
- Aynı kökten iki ek düzeltme: aynı hammadde + proses + pozisyonlu iki ayrı kullanımın ikincisi bekleyen listesinden sessizce düşüyordu
  (artık sayıyla tutulur; yeniden çekme yine çoğaltmaz); bunlardan ilki çözülünce ikincisinin bekleyeni artık kaynak sırasındaki gibi onun
  arkasında.

## Kanıt

| dosya | ne |
|---|---|
| `birim-once-317.txt` | `test/birim-recete-kopyalama.js` 317 derlemesiyle: §9'da 11 ✗ (bölünme, düşen ikinci kullanım, kimlik) |
| `birim-sonra-329.txt` | aynı test 329 ile: 90/90 ✓ |
| `senaryo-once-330.txt` | `test/senaryo-recete-bekleyen-birlesme.js` 330 test derlemesiyle (= 317 kodu): Deri 2 kart, Astar 2 kart, ikinci Taban bekleyeni yok |
| `senaryo-sonra-329.txt` | aynı senaryo 329 ile (= `test/altin-recete-bekleyen-birlesme.txt`): her hammadde tek kart, ikinci Taban bekleyen |
| `fark-317-330.diff` | 330 HTML'inin 317 HTML'ine farkı: yalnız sürüm bilgisi, 9 satır / 5 yer |

Ekran senaryosunda her adımda kayıttaki satırlar (hammadde | pozisyon | mamul rengi | hammadde rengi | miktar) önce ve sonra **birebir
aynı**; fark yalnız satırların hangi karta (eklemeId) yazıldığı: miktarlar ve renk / pozisyon eşleşmesi değişmedi.

| adım | önce (317 kodu) kartlar | sonra (329) kartlar | toplam miktar |
|---|---|---|---|
| kopyadan sonra | Deri 1 · bekleyen: Deri 2.R, Astar "", Astar 2.R, Taban | Deri 1 · bekleyen: Deri 2.R, Astar ""+2.R, Taban, Taban | 32 / 32 |
| Deri 2. Renk · 1075 → Beyaz Süet | **Deri 2** | **Deri 1** | 39 / 39 |
| Astar "" · 1075 → Bej | Deri 2, Astar 1 | Deri 1, Astar 1 | 60 / 60 |
| Astar 2. Renk · 1075 → Taba | **Deri 2, Astar 2** | **Deri 1, Astar 1** | 65 / 65 |
| Taban · 1076 → Krem | Deri 2, Astar 2, Taban 1 · bekleyen yok | Deri 1, Astar 1, Taban 1 · bekleyen: ikinci Taban | 68 / 68 |

## 330 geri dönüş

- Kaynak: 317 (`1562adc`) + yalnız `src/015-sabitler.jsx`'te `SURUM` / `SURUM_NOTU` / `SURUM_GECMISI` başı → `./yap.sh` (tüm denetimler temiz).
- `atolye-erp-v1.744.330.html` sha256 `bafca28392100ee19d7bfea20c7701f57e024cdae084b9eb98c6f64eaf41883d`;
  317 sha256 `9a3e54d907ada613de3eb8bdbead1d57269f5686b39f061efd0ac71a74eebcbb`.
- Sürüm satırları çıkarılınca (317'de 6, 2504, 2506, 83155; 330'da 6, 2504, 2506, 2536, 83156) iki dosyanın özeti aynı:
  `1b3cf09bbeab91d7cfbe4e8a2ffbdbd0a9f1ea5b48d1e22599746e9d1f617e08`.
- Yayın paketinin kendisiyle kabul (`yayin-kabul.js` = 318 betiği, yalnız başlık; yerel PG, `zincir_3369_g_s4` kopyası + 196, sırayla):
  - `yayin-330.txt` (kapı 1.744.293): teslimi geri al + iş vermeyi iptal et tamam, yazmalar `x-atolye-surum=1.744.330`, sayfa hatası yok,
    canlı/deneme projesine istek yok.
  - `yayin-317.txt`: aynı adımlar 317 paketiyle. Cihaz kimliği, sürüm ve sha dışında 330 çıktısıyla satır satır aynı (sunucu durumları
    stok Σ 23 → 21 → 21, işçilik Σ 30 → 20 → 20).
  - `yayin-330-kapi331.txt` (kapı 1.744.331, ters deneme): 330 `AT001` ile reddedildi, sunucu durumu başlangıçla aynı kaldı.

## Kullanmadan önce (bu dal bunları yapmaz)

- 329 / 330 HTML'leri `main`'de olmadan `surum.json` onları gösteremez; her adım ayrı onay ister.
- 330 yalnız 329 en yüksek görülen sürümken çalışır; bulut `public.surum` 330'dan yüksek olmamalı.
- Sürüm sırası: `stok-v2/guvenlik/167-YAYIN-SIRASI.md` yirmi dördüncü düzen (ambalaj 331 / 332, derin 333–341 derlenmedi; 319–328 terk).
- Önceden kopyalanmış bekleyen kartlar (`id`'siz) eski davranışla kalır; canlı veri düzeltmesi yapılmadı.
- Bilinen sınırlar bu işe eklenmedi (kullanıcı kararı): eski kartların sırası mevcut kaynak reçeteden çıkarılır; 317 `SURUM_NOTU`'nda
  "güncel" sözü yok.
