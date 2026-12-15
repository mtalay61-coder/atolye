# 239 — A4 dilim 7-0a: ortak yazma koruması ÖNERİSİ ve kabul ölçütleri (15 Aralık 2026)

**Belge — kod yok, okuma hakları kapatılmadı, gizlilik kodu uygulanmadı.** Kullanıcı (15 Aralık): "Önce yalnız veri kaybı ölçümünü
yap: normal kayıt, bekleyen yazmanın tekrarı ve Tanımlar birleştirmesinde gizli/eksik alanların etkisini göster. Ardından ortak yazma
korumasını ve kabul ölçütlerini öner; henüz okuma haklarını kapatma veya gizlilik kodunu uygulama. … Önce veriyi koruyacağız, sonra
görünürlüğü daraltacağız." Canlı, main, yayın ve ücret taşıma kapsam dışı.

Dayanak: 238 3. sürüm (§2.2, §9 kullanıcı kararları), ölçüm `claude/model2-yerel` `test/inceleme/g70a-veri-kaybi.js` +
`g70a-veri-kaybi-sonuc.txt`. "Seçim" diye işaretlenenler Claude'un önerisidir; karar kullanıcınındır.

---

## 1. Ölçüm (7-0a ilk adımı — YAPILDI, yerel)

**Nasıl:** canlıya hizalı yerel şablon `den210` (b3a / b3a2 alan korumaları dahil) üzerinde, uygulamanın GERÇEK istemci kodu
(`test/erp.cjs`, PostgREST öykünücüsü `gercek-pg-kopru.js` ile yerel PG'ye bağlı). Gizli alan "bugün sunucu maskeleseydi istemci
ne görürdü" diye üç biçimde öykünüldü: **tam** (alan var), **eksik** (anahtar istemci hâlinde yok), **null**. İki test kullanıcısı
(Yönetici değil): **fiyatlı** (stok + sipariş + muhasebe + cari + tanımlar düzenleme) ve **stokçu** (yalnız stok). Her senaryoda
kullanıcı mali OLMAYAN bir alanı (ürün adı, cari telefonu, personel adı, ara proses adı, ilgisiz Tanımlar anahtarı) değiştirdi;
sonra sunucudaki mali değerler okundu. 54 senaryo, rc=0.

| Yol | Tablo | Fiyatlı kullanıcı, alan eksik / null | Stokçu, alan eksik / null | Alan tam |
|---|---|---|---|---|
| **N** normal kayıt (sürüm biliniyor, PATCH) | `urunler` | **KAYIP:** alış 100→0, satış 150→0, `proses_ucretleri {Kesim:12.5}→{}`, `ek.araProsesUcretleri`→yok; ad yazıldı, istemci "yazıldı" dedi | **KR040 ret** ("satış fiyatı … Hiçbir şey kaydedilmedi"): kayıp yok ama meşru ad değişikliği de yazılamıyor | Sorunsuz |
| **P** sürüm bilinmiyor (POST birleştir) | `urunler` | **KAYIP** (N ile aynı dört alan) | KR040 ret | Sorunsuz |
| **B** bekleyen yazmanın açılışta tekrarı (çevrimdışı düşen → yeniden açılış → 090 sırası → dakikalık deneme) | `urunler` | **KAYIP** (aynı dört alan) | KR040 ret | Sorunsuz |
| **B'** bayat bekleyen kayıt, arada başkası fiyatı 120 yaptı (maskeleme YOK) | `urunler` | — | — | **120 korundu**; "Bu cihazda bekleyen kayıt … başka bir cihazda değişmiş" → inceleme (bugünkü koruma çalışıyor) |
| **N** normal kayıt | `cariler` | **KAYIP:** `fiyat_grubu FG-G70→null`, `ek.fiyatGrubuId→null`; telefon yazıldı | KR040 ret (stokçunun cari düzenleme yetkisi yok — rol gereği, "tam"da da ret) | Fiyatlı: sorunsuz |
| **T** Tanımlar tekilYaz (üç yönlü birleştirme, taban da maskeli) | `tanimlar` | **Kayıp yok** — alan düzeyinde birleştirme sunucudaki maaş / ara proses ücretini korudu ("N öğede sunucudaki değişiklik korundu"); düzenleme yazıldı | Personel adı yazıldı, kayıp yok; ara proses / sezon değişikliği KR040 (rol gereği) | Sorunsuz |
| **T0** Tanımlar tabansız yazma | `tanimlar` | Kayıp yok | Kayıp yok | — (bkz. not) |
| **TB** Tanımlar bekleyen yazmanın açılışta tekrarı (saklı taban) | `tanimlar` | Kayıp yok, düzenleme yazıldı | Kayıp yok, düzenleme yazıldı | Sorunsuz |

**Özet: 54 senaryonun 7'sinde mali değer kaybı** — hepsi `urunler` / `cariler` tam satır yazımında (N, P, B), hepsi **yetkili**
(fiyatlı) kullanıcıda. Kayıp mekanizması (kod okumasıyla doğrulandı, ölçümle örtüşüyor):

1. `TABLO_SEMA.urunler.satir` (`src/035-sema.jsx:72-120`) eksik alanı varsayılana çevirir: `alis_fiyati: u.alisFiyati || 0`,
   `satis_fiyati: u.satisFiyati || 0`, `proses_ucretleri: u.prosesUcretleri || {}`; `ek` tüm "şema dışı" alanlardan **yeniden
   kurulur** → `ek` bütünüyle değişir (eksik anahtar silinir). `cariler`: `fiyat_grubu: c.fiyatGrubu || null`.
2. Yazma tam satırdır: PATCH gövdesi `sema.satir(k)` (`040-esitle.jsx`), POST `merge-duplicates`.
3. b3a2 (`urunler`) **null ≡ 0** sayar ve yalnız alış / satış / fiyat kurallarını izler: yetkisi olan için 0 "meşru değişiklik"
   olarak geçer (sessiz sıfırlama), olmayan için reddedilir (meşru düzenleme engellenir). `proses_ucretleri` ve
   `ek.araProsesUcretleri` b3a2 kapsamında değil.
4. Bekleyen yazmanın tekrarı (B) aynı satır işlevinden geçer → aynı kayıp. Bayatlık koruması (B') sürüm farkını yakalar ama
   maskeleme durumunda sürüm aynıysa (kimse arada değiştirmediyse) koruma devreye girmez — kayıp B satırındaki gibidir.
5. Tanımlar (T, TB) farklı: `tekilYaz` sunucuyu okuyup alan düzeyinde üç yönlü birleştirir; eksik alan "bu cihaz değiştirmedi"
   sayılır, sunucu değeri kalır. **Ancak bu, taban ve yerel hâlin AYNI biçimde maskeli olmasına dayanır** (ölçülen durum). Taban
   maskesiz (eski oturumdan), yerel maskeli olursa eksik alan "bu cihaz sildi" sayılabilir — **ölçülmedi** (§4 K-9).

**T0 notu (gizlilikten bağımsız, ayrı kayıt):** Tanımlar'ı sunucudan hiç okumamış oturumda yazma, ortak kimlikli öğelerde sunucu
hâlini esas alır (v1.744.66, tanı 81: `030 tanimSurumlu`, `091 tabansizTaban`). Ölçümde personel adı değişikliği uygulanmadı, istemci
"yazıldı" + "sunucudaki değişiklik korundu" günlüğü verdi. Bu **tasarım gereğidir** (eski kopya başka cihazın değişikliğini geri
almasın); mali kayıp yok. Kullanıcıya "düzenlemeniz uygulanmadı" denmemesi ayrı bir görünürlük konusu — bu dilimin işi değil, yalnız kayıt.

**Ölçülmedi:** `uretim.ek.bolumTahakkuklari`, `uretim_atamalari.tamir_ucret` (kod okumasıyla aynı mekanizma: `ek` bütün yazılır,
`tamir_ucret: a.tamirUcret || 0`); `siparis_kalemleri.fiyat` (`fiyat: k.birimFiyat || 0`, `035:258`); `birlestirme:false` yolları
(yedek geri yükleme, sıfırlama); eski istemci 1.744.x'in maskeleyen sunucuya karşı davranışı; açık "gizli" işareti (bugün yok);
sunucuda gerçekten maskelenmiş Tanımlar okuması; fiş indirim / maliyet / kâr alanları (envanter §2.4).

---

## 2. Önerilen ortak yazma koruması (kod yok)

Kural tek cümle (238 §2.2, kullanıcı kararı K-6/7-2): **gönderilmeyen ya da açıkça "gizli" işaretli alan korunur; boş / null otomatik
gizli sayılmaz — yetkili kullanıcı alanı gerçekten temizleyebilir; yetkisiz kullanıcının farklı değeri açık retle karşılanır; mali
olmayan meşru düzenleme yazılır.**

### 2.1 İki katman, ikisi de gerekli

**(a) İstemci: yalnız elindekini gönder (kaynakta kayıp kapanır).** Ölçülen kaybın kökü istemcinin eksik alanı `|| 0` / `|| {}` /
`|| null` ile DOLDURMASI. Öneri (seçim):
- Mali sütunlar `satir`'da yalnız istemci hâlinde **anahtar varsa** gönderilir (emsal: `kapak_resmi` / `renk_resimleri` v1.639.0;
  `kdv_orani`, `renk_kullanimi`, `harici_barkodlar` `"x" in u` deseni). Anahtar yoksa gövdede de yok → PATCH o sütuna dokunmaz.
- Okuma katmanı (045) sunucunun "gizli" işaretini istemci hâline **ayrı bir işaretle** taşır (ör. `__gizli: ["alisFiyati", …]`;
  ad seçim). Bu işaretli alanlar `satir`'da hiç gönderilmez; ekranda "—".
- `ek` (jsonb) **anahtar düzeyinde** yazılır: gizli anahtarlar gönderilmez, sunucu eskisini korur (2.1b). Bugünkü "ek'i yeniden kur"
  davranışı mali olmayan anahtarlar için aynen kalır.
- POST (`merge-duplicates`) ve toplu yazmada (`satirlariEsitle` eksik anahtarı null'la dolduruyor) mali sütunlar için aynı kural:
  partide anahtarı olmayan satırda sütun null'lanmaz — gerekirse mali sütunlu satırlar ayrı partide gönderilir (seçim; ölçülecek).
- **Neden tek başına yetmez:** eski istemci (1.744.x, yayında) ve bekleyen yazma defterindeki eski gövdeler hâlâ `|| 0` ile gelir.
  Bu yüzden sunucu katmanı zorunlu.

**(b) Sunucu: alan bekçisi (BEFORE INSERT / UPDATE tetikleyicisi, tablo başına bir tane).** Her korunan sütun / jsonb anahtarı için:

| Gelen (yazan bu alanı GÖREMEZ) | Gelen (yazan görür ve düzenleme yetkisi var) | Davranış |
|---|---|---|
| Anahtar yok (PATCH'te sütun yok, `ek`'te anahtar yok) | aynı | **Eski değer korunur** |
| Açık gizli işareti (seçim: sunucunun okumada verdiği belirteç; ör. jsonb `{"__gizli":true}` ya da sabit metin — biçim 7-0b ile birlikte) | aynı | **Eski değer korunur** |
| Eski değere eşit | aynı | Değişiklik yok |
| **null / 0 / boş** ve eskisi dolu | — | **Açık ret** (yetkisiz kullanıcı temizleyemez); null otomatik gizli SAYILMAZ |
| — | **null / 0 / boş** | **Yazılır** (yetkili gerçek temizleme) |
| Farklı gerçek değer | — | **Açık ret** ("Yetki yok: <alan> değiştirilemez — kayıt yapılmadı"; seçim: yeni KR kodu) |
| — | Farklı gerçek değer | Yazılır |

- "Göremez" bugün yok (okuma kapalı değil). 238 §8 gereği `gorebilir` işlevi ve görme anahtarları 7-0a'da doğar (Yönetici açıkça
  atar, K-6/7-1); bekçi baştan "görür mü + düzenleyebilir mi" ikilisine bağlanır, okuma 7-0b'de kapanınca bekçi değişmez.
  Geçiş ayrıntısı (seçim, K-14): okuma açıkken (7-0a) "görmeyen değiştiremez" kuralı yalnız **günlüğe** yazılır, reddetmez — aksi
  hâlde bugün fiyatı görüp düzenleyen ama henüz görme izni atanmamış kullanıcı 7-0a'da düzenleyemez olur (ekran değişir, ölçüt 9 bozulur).
  Ret, okumayla aynı anda (7-0b, her tablo için) devreye girer.
- **Eski istemci sorunu (dürüst sınır):** 1.744.x eksik alanı 0 / null olarak gönderir; sunucu bunu "temizleme" ile "maskeli alanın
  geri dönüşü"nden AYIRAMAZ. Yetkisizde sonuç açık ret (bugünkü KR040 gibi — kayıp yok, meşru düzenleme engellenir); **yetkilide
  bugün olduğu gibi sıfırlanır.** Bu yüzden **okuma, eski istemci yayından çekilmeden (sürüm kapısı) kapatılamaz** — yetkili kullanıcı
  maskeli alanı görmez ama eski istemci onu 0 yapabilir. Bu bir **yayın / sürüm kapısı kararıdır**, bu belge uygulamaz; 7-0b ön koşulu
  olarak kaydedilir.
- **Ölçümdeki "fiyatlı + eksik" durumu gerçekçidir:** K-6/7-1 gereği görme izinleri düzenleme yetkisinden AYRI ve kapalı doğar; bugün
  `siparis.duzenleme` / `muhasebe.duzenleme` olan ama `gor.satis` / `gor.alis` verilmemiş kullanıcı tam bu durumdadır — b3a2 onu
  "yetkili" sayar, maske ona uygulanır, eksik alan 0 olarak yazılır. Bu yüzden bekçinin "görebilir mi" sorusu **düzenleme yetkisinden
  önce** gelir: görmeyen, düzenleme yetkisi olsa da o alanı değiştiremez / temizleyemez (seçim; K-6/7-2 ile tutarlı). Yukarıdaki
  tabloda "görür ve düzenleme yetkisi var" sütunu ikisini birden ister.
- b3a2 ile ilişki: yeni bekçi b3a2'nin **yerine değil yanına** gelir; b3a2'nin null ≡ 0 kuralı korunur (yetkisiz kaybı bugün o
  önlüyor). **Yeni b3a istisnası yok; iç işlevlere toplu izin yok.** Bekçi `security invoker` tetikleyici, kendi yetki okuması
  `yetki_var_mi` / `stk2_yetki` deseninde (seçim). Bekçi ile b3a2 aynı alanı izlerse sıra: bekçi önce (eksik → eski değer koyar),
  b3a2 sonra (değişiklik yok görür) — ölçülecek.
- `b3a2_tanimlar`'ın atladığı `bolumler` / `kullanicilar` / `girisAktifMi` / `mesaiAyar` (açık bulgu B6): maaş bugün sunucuda
  korunmuyor. K-6/7-7 kararıyla yetki + maaş ayrı tabloya taşınacak; o taşınmaya kadar bekçi `tanimlar.veri` içinde `bolumler[].personel[].maas`
  ve `araProsesler[].ucret` için **öğe kimliğiyle** anahtar düzeyinde çalışır (seçim). Ayrı tablo kurulunca bekçi oraya taşınır.

### 2.2 Korunacak alanlar (ilk liste — envanter 7-0a'da tamamlanır)

| Tablo / anahtar | Alanlar | Bugün sunucu koruması | Ölçüm |
|---|---|---|---|
| `urunler` | `alis_fiyati`, `satis_fiyati`, `fiyat_kurallari`, `proses_ucretleri`, `ek.araProsesUcretleri` | b3a2 yalnız ilk üçü (null ≡ 0) | Ölçüldü: kayıp (yetkili) / ret (yetkisiz) |
| `cariler` | `fiyat_grubu`, `ek.fiyatGrubuId` | b3a2 (cari+sipariş düzenleme) | Ölçüldü: kayıp (yetkili) |
| `uretim` | `ek.bolumTahakkuklari`, `ek.prosesUcretleri` | yok | Ölçülmedi |
| `uretim_atamalari` | `tamir_ucret` | yok | Ölçülmedi |
| `siparis_kalemleri` | `fiyat` (birim fiyat) | ölçülmedi | Ölçülmedi |
| `tanimlar.veri` | `bolumler[].personel[].maas`, `araProsesler[].ucret`, `fiyatGruplari`, şablon ücretleri | fiyatGruplari / araProsesler var; **bolumler yok (B6)** | Ölçüldü: birleştirme korudu (eş maske varsayımıyla) |
| Fiş (`stk_fis`, `fis_*`, `car_hareket`) | tutar, KDV, kur, kalem fiyatı; **indirim, maliyet, kâr** (kullanıcı kararı K-6/7-5) | fiş yazımı model 2 / sunucu işlevleriyle; alan bekçisi yok | Ölçülmedi — envanter önce |

**İndirim / maliyet / kâr envanteri (kaynak okuması; tam değil, ölçülmedi):** sipariş "İndirim %" birim fiyata işlenir ve sipariş
notuna "İndirim %N" yazılır (`325-siparis.jsx:988-1004`) — tutar sızdıran açıklama sınıfı (K-6/7-4); cari kartta iskontolu sipariş
kalan tutarı (`265-carikart.jsx:2152-2181`); hammadde maliyeti (`015-sabitler.jsx:2467-2472`); kâr-zarar / bölüm verimi
(`015:2261,2328-2373`). Bunlar çoğunlukla **türetilmiş** (okumada hesaplanır) — yazma bekçisi değil okuma maskesi konusu; yazılan
olanlar (indirim oranı, maliyet sabitlemesi varsa) envanterde ayrılır.

### 2.3 Fiyatı sunucu belirlesin (K-6/7-3 — 7-0a'da yalnız tasarım)

- Yetkisiz kullanıcı fiyatı görmeden fiş / sipariş kalemi açar; istemci fiyat alanını **göndermez**; sunucu (dar işlev ya da
  tetikleyici) fiyat kuralından (`fiyatBul` karşılığı: ürün fiyatı, fiyat grubu, fiyat kuralları) doldurur.
- **Fiyat bulunamazsa sessizce 0 yazılmaz:** kayıt açık iletiyle durur ("Fiyat bulunamadı: <ürün> — yetkili kullanıcı fiyat
  girmeli; kayıt yapılmadı") ya da "fiyatsız" açık durumla kaydedilir — ikisinden hangisi, kullanıcı kararı (seçim önerisi: durur;
  fiyatsız satır sonradan unutulur, cari / bakiye yanlış çıkar). Bugün site talebinde "fiyatsız satır 0 gelir — formda girilir"
  (`325:988`) davranışı var; bu yol da aynı kurala bağlanır.
- Yetkisiz kullanıcının elle fiyat girmesi: K-6/7-2 ile açık ret.

---

## 3. Kabul ölçütleri (7-0a; yerel, rol rol — hepsi geçmeden 7-0b'ye geçilmez)

1. **Ölçüm matrisi yeniden:** §1'deki 54 senaryo + ölçülmeyen yollar (uretim, uretim_atamalari, siparis_kalemleri, birlestirme:false,
   fiş alanları) → **mali değer kaybı = 0**. "Ölçülmedi" kalan satır varsa dilim kabule "ölçülmedi" maddesiyle sunulur, "geçti" sayılmaz.
2. **Meşru düzenleme yazılır:** yetkisiz kullanıcının mali olmayan değişikliği (ad, telefon, personel adı) gizli alan eksik / işaretli
   iken **yazılır** (bugün KR040 ile engelleniyor — bu düzelmeli); gizli alan değişmez.
3. **Açık ret:** yetkisiz kullanıcı gizli alanı farklı değerle ya da null / 0 ile yazarsa açık yetki reddi, satır değişmez, istemci
   "Hiçbir şey kaydedilmedi" der; bekleyen defterde inceleme olarak kalır (Jut korunur).
4. **Yetkili temizleme:** yetkili kullanıcı alanı null / 0 / boş yapabilir ve bu yazılır (null otomatik gizli sayılmaz).
5. **Açık gizli işareti:** sunucunun gizli belirteci yazmada geri gelirse eski değer korunur (yetkili / yetkisiz fark etmez).
6. **Bekleyen yazma tekrarı:** çevrimdışı düşen, defterdeki eski gövde (eksik / işaretli alanla) açılışta yeniden gönderildiğinde kayıp 0;
   bayat kayıt (B') bugünkü gibi incelemeye düşer.
7. **Tanımlar:** tekilYaz üç yönlü birleştirme, tabansız (T0), bekleyen tekrarı (TB), `birlestirme:false` (yedek geri yükleme /
   sıfırlama) yollarında maaş / ücret kaybı 0; **taban maskesiz + yerel maskeli** karışık durumu ölçülür (K-9).
8. **Eski istemci 1.744.x** yeni sunucuya karşı: yetkisizde kayıp 0 (açık ret kabul); yetkilide davranış ölçülür ve **sürüm kapısı
   gereksinimi** olarak kaydedilir (§2.1b sınırı) — "geçti" denmez.
9. **Okuma değişmez:** 7-0a sonrası hiçbir ekranda görünen değer değişmez (kosu.sh AYNI, altın dosyalar bilerek değişen açıklamasıyla).
10. **Regresyon:** A1–A4 sunucu takımları (a1, a2, a3, a4, a4h, a4o, a4d, a4s3) AYNI; b3a / b3a2 mevcut sınamaları AYNI; çevrimdışı
    kilit (v1.557) ve yazma katmanı / Jut (v1.556) davranışı değişmez.
11. **Eşzamanlılık:** iki cihaz aynı satırı (biri yetkili fiyat değiştirir, öteki yetkisiz ad değiştirir) aynı anda yazar → fiyat ve
    ad ikisi de doğru; kayıp yok.
12. **Geri alma:** bekçi paketinin geri al betiği yerelde uygulanıp kaldırılır; önce / sonra şema farkı yalnız bekçi.

---

## 4. Kullanıcı kararı gereken yeni noktalar (7-0a uygulamasına başlamadan)

| # | Soru | Öneri (seçim) |
|---|---|---|
| **K-9** | Tanımlar'da taban maskesiz, yerel maskeli karışık durum (geçiş günü açık oturumlar) | Ölçülsün; kayıp çıkarsa geçişte saklı Tanımlar tabanı sıfırlanır (bir kez sunucudan yeniden okunur) |
| **K-10** | Gizli işaretin biçimi (istemci hâlinde ve yazma gövdesinde) | İstemcide ayrı `__gizli` listesi; gövdede alan hiç gönderilmez (işaret yalnız okuma yönünde) — gövdede belirteç taşımak eski istemcide yanlış değer olarak yazılma riski taşır |
| **K-11** | Fiyat bulunamazsa: durdur mu, "fiyatsız" açık durumla kaydet mi | Durdur (açık ileti) |
| **K-12** | Eski istemci sınırı: okuma kapatma, 1.744.x yayından çekilmeden yapılmasın mı | Evet — 7-0b ön koşulu; yayın / sürüm kapısı kararı ayrıca sorulur |
| **K-13** | Yetkisiz kullanıcının mali olmayan düzenlemesi bugün KR040 ile engelleniyor (ölçüldü); 7-0a bunu düzeltsin mi | Evet (kabul ölçütü 2) — istemci "elindekini gönder"e geçince b3a2 artık 0 görmez |
| **K-14** | "Görmeyen değiştiremez" reddi ne zaman | Okumayla aynı anda (7-0b, tablo tablo); 7-0a'da yalnız günlük |

## 5. Bu belge ne söylemez

- Hiçbir kod yazılmadı; okuma hakları kapatılmadı; gizlilik kodu uygulanmadı. Ölçüm yalnız yerel `den210`'da; canlıya bağlanılmadı,
  canlı veri dağılımı ölçülmedi.
- "Kayıp yok" Tanımlar sonucu yalnız ölçülen biçimler için (taban ve yerel aynı maskeli); genel güvence değildir.
- Gizlilik açılışının canlı / yayın / sürüm kapısı planı, ücret taşıma kapsam dışı.
