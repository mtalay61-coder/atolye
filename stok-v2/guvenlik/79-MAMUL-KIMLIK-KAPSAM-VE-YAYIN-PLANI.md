# Mamul renk / beden bağı — kapsam · Yayın planı (29 Kasım)

Bu belge iki şeyi toplar: (A) reçete ve üretimde **mamul tarafının** kimliğe bağlanması için yapılacak işin kapsamı, (B) hazır bekleyen paketlerin (S, Y, R, istemci 1.744.58) canlıya alınma sırası. Hiçbiri uygulanmadı; her adım AYRI onay ister.

## A. Mamul renk / beden bağı — kapsam

### Bugünkü durum
| Yer | Bugün | Kimlik var mı |
|---|---|---|
| Reçete satırı `mamulRenk`, `mamulBeden` | ad (metin); `mamulBeden` ayrıca "Tüm Bedenler" kapsam seçeneği | yok |
| Üretim emri `renk`, `beden_miktarlari[].beden` | ad | Paket S kurulunca `ek.renkId`, `ek.olcuIdleri {beden adı: ölçü kimliği}` |
| Sipariş kalemi `renk`, `beden` | ad | Paket S: `ek.renkId`, `ek.olcuId` |
| Tüketimde satır seçimi (079 / 080) | `r.mamulRenk === siparis.renk` ve `r.mamulBeden` → beden miktarı | adla |
| Mamul stok girişi (son proses teslimi) | `siparis.renk` + beden adı | fiş satırı mevcut varyantın kimliğiyle gidiyor (1.744.55) |
| Mamul rengi yeniden adlandırma (082) | reçete satırlarındaki `mamulRenk` metni de güncellenir | — |

Canlı envanter (sorgu 76): 221 satır; mamul bedeni 175 satırda tek aday, 46 satırda "Tüm Bedenler". Mamul rengi sınıfları aynı sorgunun M sütunlarında.

### Yapılacaklar
1. **Veri modeli (reçete satırı):** `mamulRenkId` (mamulün renk kaydı — düz renk, serbest ya da model rengi) ve `mamulOlcuId` (beden kaydı). "Tüm Bedenler" kapsamdır: `mamulOlcuId` YAZILMAZ, eksik beden sayılmaz. Yer tutucu kuralı hammadde tarafıyla aynı.
2. **Sunucu — reçete kaydı (Paket R'ye ek ya da ayrı paket M):** `rct_satir_denetle` "değişen satır" tanımına `mamulRenk`, `mamulRenkId`, `mamulBeden`, `mamulOlcuId` eklenir; kimlik kayıtlı olmalı, adıyla uyuşmalı, MAMULÜN kendi varyantlarında bulunmalı, beden mamulün Beden / Boyut grubunda olmalı. Bayat kimlik kuralı aynı.
3. **Sunucu — tüketim:** `rct_varyant_coz` satırı üretim emriyle karşılaştırır: satırın `mamulRenkId`'si emrin `ek.renkId`'siyle aynı olmalı (başka mamul renginin satırıyla düşülmez); beden satırıysa `mamulOlcuId` emrin `ek.olcuIdleri` değerlerinden biri olmalı. Uyuşmazlık → yeni kod (KR088). Önkoşul: Paket S (emirde kimlik).
4. **İstemci — reçete ekranı:** mamul rengi başlıkları / "renk ata" / kopyalama / şablon uygulama yeni satıra `mamulRenkId` yazar (`receteKimlikleriniYaz`ın mamul karşılığı; aday kümesi mamulün kendi varyantları). Aynı adlı iki mamul rengi (düz + model etiketi) ayırt edilir.
5. **İstemci — tüketim ve planlama:** satır seçimi kimlikle (`r.mamulRenkId === emrin renkId`; yoksa bugünkü ad eşleşmesi) — 079, 080, 055 (ihtiyaç), 078-planlama, 230-mrp, 310-uretimkarti, 145-recete-grupla. Kapsam denetimi (`receteKapsamEksikleri`) kimlikle.
6. **Yeniden adlandırma (082):** kimlik varsa `mamulRenk` metni yalnız gösterimdir; ad değişince kimlik korunur, satır "değişmiş" sayılmaz (sunucudaki bayat-kimlik kuralı zaten adı izler).
7. **Mevcut veriyi doldurma (AYRI adım, ayrı onay):** 175 tek adaylı beden + tek adaylı renkler doldurulabilir; belirsizler tahminle doldurulmaz, listelenir.
8. **Envanter (salt okur, önce):** mamul rengi için kesin sınıf dökümü (tek aday / birden çok / yok / model etiketi), "Tüm Bedenler" dışındaki bedenlerin emirlerdeki `ek.olcuIdleri` ile örtüşmesi.

### Riskler / kararlar
- Model rengi etiketi ("KOD - Ad1/Ad2") ad olarak değişkendir; kimlik `renkKombinasyonlari` kaydıdır — eşleme kod üzerinden (bugünkü `kimlikSecimCoz` kuralı).
- Emirde kimlik Paket S'ten gelir: S kurulmadan 3. madde çalışmaz; mevcut emirlerin doldurulması S'nin `doldur` dosyasıyla (ayrı onay).
- Eski istemci (bağ göndermeyen) hiçbir yeni denetime girmez. Yeni istemci + kimliksiz (eski) emir: **KARAR VERİLDİ (29 Kasım) — açıklayıcı mesajla durur, adla eşleştirme yok; mevcut emirler silinmez.** Paket R sürüm 4 ve istemci 1.744.59'da uygulandı (KR088).
- Tahmini büyüklük: sunucu 1 fonksiyon genişletme + 1 yeni denetim; istemci 7 dosyada satır seçimi; sınama: sunucu ~25, ekran zinciri ~8 yeni denetim.

## B. Yayın planı (hazır paketler)

**Bugün canlıda:** sunucu K, Ö, V (+ 14 bağ onarımı) · istemci 1.744.48. **Hazır, kurulu değil:** Paket S (`71-s-*`), Paket Y (`73-y-*`), Paket R sürüm 4 (`78-r-*`), istemci 1.744.59.

| # | Adım | Ne değişir | Doğrulama | Geri dönüş |
|---|---|---|---|---|
| 0 | Hazırlık | — | Altı + dört dosyanın SHA-256'sı sunulanla aynı; `71-s`, `73-y`, `78-r` durum sorguları "KURULU DEĞİL"; yedek güncel | — |
| 1 | Paket S | sipariş kalemi / üretim / rezervasyona kimlik izi; eski istemci aynen çalışır | `71-s-durum`: KURULU; gün içi işlemlerde ret yok | `71-s-geri-al.sql` |
| 2 | Paket Y | varyant açma kimlikle doğrulanır; yer tutucu kayıt kimlik olamaz (KR077) | `73-y-durum`: KURULU, 7. satır | `73-y-geri-al.sql` |
| 3 | Paket R (sürüm 4) | reçete kaydı denetimi hemen; tüketim retleri YALNIZ bağ gönderen istemcide | `78-r-durum`: KURULU, "sürüm 4"; 7. satır (reddedilecek satır) 0 / 0 / 0; **10. satır: kimliksiz emir sayısı — istemci yayınından ÖNCE karar verilecek** | `78-r-geri-al.sql` (önce R, sonra Y, sonra S) |
| 4 | Geri dönüş sürümü | 1.744.48'in kodu yayın adayından bir üst numarayla (1.744.60) derlenir, DAĞITILMAZ, hazır bekler | derleme + senaryo takımı | — |
| 5 | İstemci 1.744.59 | PR → main → `surum.json` | açılışta sürüm; ilk reçete düzenlemesi ve ilk teslim izlenir; "İnceleme gerekiyor" şeridi | `surum.json` → 1.744.60 (uygulama düşük numaraya dönmez) |
| 6 | Gözlem (en az birkaç iş günü) | — | durum sorguları; KR08x retleri; sorgu 77 (tüketim karşılaştırma) yeniden: fark 0 | — |
| 7 | Veri doldurma | S doldurma (`71-s-doldur`), sonra reçete kimlikleri | salt okur ön sayım = doldurulan sayı | doldurma geri alınmaz — ayrı onay ve ayrı yedek |
| 8 | Mamul bağı (A bölümü) | — | — | — |

**Sıra gerekçesi.** Sunucu paketleri eski istemciyle (1.744.48) uyumlu sınandı (teslim, stok, tanım, personel, yetki matrisi); bu yüzden sunucu önce kurulur ve eski istemciyle bir süre gözlenir. İstemci 1.744.59, Paket R yokken de çalışır (bağ alanları harekete yazılır, denetlenmez) — sıra tersine dönerse veri bozulmaz, yalnız koruma devreye girmez. Paket R, KR077'li Paket Y ve Paket S olmadan kurulmaz; Y geri alması R kuruluyken durur. **Paket S, R kuruluyken geri alınmamalı** (S'nin geri alması bunu denetlemiyor): geri alınırsa yeni emirler kimliksiz açılır ve yeni istemcide teslimleri KR088 ile durur.

**Yayından önce bilinmesi gereken (kimliksiz emirler).** İstemci 1.744.59 yayınlandığı anda, Paket S kurulmadan ÖNCE açılmış ve sonradan değişmemiş açık emirlerde teslim DURUR (karar gereği). Paket S kurulduktan sonra bu emirlerin sayısı `78-r-durum` 10. satırında okunur; sayı sıfır değilse seçenekler: S'nin doldurma dosyası (ayrı onay, veri yazar), emirlerin eski istemciyle kapatılması, ya da istemci yayınının ertelenmesi. Hiçbiri kendiliğinden yapılmaz.

**Her adımda kural.** Ayrı ve açık onay · SQL Editor'de tek do-bloğu, bir kez Run · önce durum sorgusu, sonra uygula, sonra yine durum · canlıda deneme teslimi / deneme kaydı yapılmaz · G-25 deneme projesine yazılmaz · B3b, B6, Y1 açık kalır · 10001 ve deneme kartlarına dokunulmaz.

**Bilinen sınırlar (yayın notuna girecek).** Aynı adlı iki kayıtta tüketim yükü adla gider, kararı sunucu reçeteden verir · ölçü seçicisinde kayıt bazlı seçenek yok (kayıtta sorulur) · mamul rengi emirle karşılaştırılmıyor (A bölümü) · reddedilen varyant satırı ekranda yenilenene kadar durur.
