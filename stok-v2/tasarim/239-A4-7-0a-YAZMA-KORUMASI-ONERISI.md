# 239 — A4 dilim 7-0a: ortak yazma koruması ÖNERİSİ ve kabul ölçütleri (15 Aralık 2026)

**Güncelleme (15 Aralık, ikinci tur): K-9…K-14 kararlarıyla 7-0a yazma koruması YEREL uygulandı ve sınandı — bkz. §6. Okuma hakları
hâlâ kapatılmadı; 7-0b (maskeleme) yok.** Aşağıdaki §1–§5 ilk turun öneri metnidir, değiştirilmedi.

**Belge (ilk tur) — kod yok, okuma hakları kapatılmadı, gizlilik kodu uygulanmadı.** Kullanıcı (15 Aralık): "Önce yalnız veri kaybı ölçümünü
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

---

## 6. Uygulama — 7-0a yazma koruması (YEREL, 15 Aralık 2026, istemci 1.744.923 adayı)

Kullanıcı (15 Aralık, K-9…K-14): "Bu kararlarla yalnız 7-0a yazma korumasını yerelde uygula ve sına. Ölçülmeyen yazma yollarını da dahil
et; eski ve yeni ölçümde kayıp sıfır, yetkili temizleme başarılı olsun. Okuma haklarını henüz kapatma. … Tanımlar'ın yazılmadığı hâlde
'yazıldı' göstermesi de ayrı, somut hata olarak kayıtta kalsın; koruma çalışmasının başarısı gibi sayılmasın."

Dal `claude/model2-yerel`. Canlı, main, yayın, surum.json, ücret taşıma YOK. Okuma hakları DEĞİŞMEDİ. Yeni yetki kuralı YOK (K-14).

### 6.1 Kararlar (kullanıcı, 15 Aralık)

| # | Karar | Uygulamadaki karşılığı |
|---|---|---|
| K-9 | Karışık Tanımlar tabanı mutlaka ölçülsün; yeniden okuma gerekirse bekleyen mali olmayan değişiklik kaybolmadan uzlaştırılsın, yerel kayıt körlemesine değiştirilmesin | Ölçüldü (g70b K9: taban tam / bulut eksik ve tersi) — bekleyen bölüm adı yazıldı, maaş / ücret / marj kaybı 0 (M7-0a ile). Taban sıfırlaması gerekmedi; yapılmadı |
| K-10 | Gizli alan listesi istemcide ayrı; yazma yükünde gönderilmesin; sunucu "gizli" beyanını yetki yerine kullanmasın | İstemci: kayıt üstünde `gizliAlanlar` (035 `semaDisiAlanlar` onu `ek`e taşımaz); listede ya da istemcide tanımsız olan korunan alan GÖNDERİLMEZ. Sunucu (`korumali_yaz`) listeyi hiç görmez; yetki b3a2'de (KR040) değişmedi |
| K-11 | Fiziksel mal kabulü fiyat yüzünden durmasın ("fiyat bekliyor"); fiyat gerektiren kesin mali belge fiyatsız kesinleşmesin; irsaliyeli sevk–sonradan fatura ayrımı korunsun | **7-0a'da uygulanmadı** — fiyat belirleme 7c kapsamı; bu karar 7c tasarımına girdi olarak kaydedildi |
| K-12 | Eski istemcilerin yazması engellenmeden okuma gizlenmesin; yayın ve sürüm kapısı ayrıca onaylanacak | Ölçüldü: eski istemci (1.744.922 kodu) maskeli okumada 20 kayıp üretir (§6.4 K4) → 7-0b ön koşulu. Sürüm kapısı UYGULANMADI (ayrı onay) |
| K-13 | Stokçunun yetkili olduğu mali olmayan düzenleme, gizli mali alanları değiştirmeden kaydedilebilsin | Uygulandı: stokçu "eksik / gizli / gizliNull" biçimlerinde ürün adını yazabildi (ilk ölçümde KR040 ile duruyordu); mali alan değişmedi |
| K-14 | Yeni mali görme şartı okuma geçişiyle tablo bazında; ilk aşamada düzenleme korumaları ve veri kaybı kontrolleri çalışsın; yetkisiz değişiklik yalnız günlüğe yazılıp kabul edilmesin | Yeni görme şartı EKLENMEDİ. Mevcut b3a2 reddi çalışıyor (X satırları: stokçunun alış 999'u reddedildi, satır değişmedi) |
| Ek sınır | Sunucu "gönderilmedi" ile "açık null"u ayırabilmeli; normal güncelleme ayıramıyorsa alan bilgisi taşıyan kontrollü yazma işlevi; tetikleyicinin kendiliğinden ayırt ettiği varsayılmasın; JSON'daki gönderilmeyen diğer anahtarlar korunsun | `korumali_yaz(p_tablo, p_satirlar)`: her öğe `alanlar` (yalnız gönderilen sütunlar) + `ek_yama` + `ek_sil` (açık silinen anahtarlar) taşır; `ek` bütün olarak yazılamaz (KR164). Tanımlar tek JSON belge olduğundan tetikleyici yalnız ANAHTARI TÜMDEN YOK olanı geri koyar; açık null / 0 korunur (yetkili temizleme) |

### 6.2 Uygulanan tasarım

**Sunucu — `stok-v2/model2/M7-0a-yazma-korumasi.sql` (+ `…-geri-al.sql`), yerel:**
- `korumali_ek(eski, yama, sil)` — `ek`i anahtar düzeyinde birleştirir: yamadaki anahtar yazılır, `sil` listesindeki ve null değerli anahtar
  düşer, yamada olmayan anahtar KORUNUR.
- `korumali_yaz(p_tablo, p_satirlar)` (SECURITY INVOKER — RLS ve b3a / b3a2 tetikleyicileri aynen çalışır; anon'a kapalı, authenticated'a
  açık): yalnız `urunler / cariler / uretim`; tanınmayan sütun, `ek` bütünü, kimliksiz satır → KR164 (sessiz atlama yok).
  Sürüm koşullu öğe → `update … where id and surum` (PATCH karşılığı; dönen boşsa koşul tutmadı). Koşulsuz öğe (sürümü bilinmeyen) →
  önce güncelle, satır yoksa ekle (`insert … on conflict` KULLANILMADI: NOT NULL önerilen satırda denetlendiği için kısmi güncellemeyi
  reddediyordu — g70t'de ölçüldü). Gönderilmeyen sütun DEĞİŞMEZ.
- `tanim_eksik_anahtar_koru` + `a0_tanim_gizli_anahtar_koru` (BEFORE UPDATE, `tanimlar`): `bolumler[].personel[].maas`,
  `araProsesler[].ucret`, `fiyatGruplari[].marj` için eski kayıtta olan ama yeni gövdede ANAHTARI hiç olmayan değeri geri koyar; açık
  null / 0 ve yeni eklenen öğe olduğu gibi kalır. Eski istemciyi de korur (K4: Tanımlar maskeli biçimde kayıp 0).

**İstemci — `src/036-yazma-korumasi.jsx` (yeni), `035`, `040`:**
- `YAZMA_KORUNAN_ALANLAR`: urunler (alis_fiyati, satis_fiyati, fiyat_kurallari, proses_ucretleri; ek.araProsesUcretleri), cariler
  (fiyat_grubu; ek.fiyatGrubuId), uretim (ek.bolumTahakkuklari, ek.prosesUcretleri), siparis_kalemleri.fiyat, uretim_atamalari.tamir_ucret.
- Korunan alan istemcide TANIMSIZ ya da `gizliAlanlar`da ise gönderilmez; null / 0 / "" GÖNDERİLİR (açık temizleme — 238 karar 2).
- Çocuk satırlarda süzgeç merkezde (035 `cikar` → `korunanAltSutun`): REST, alt_yaz, fis_kes, plan, teslim aynı kuralla. REST toplu POST
  korunan sütun imzasına göre paketlenir (`korunanImzayaGorePaketle`) — PostgREST eksik sütunu null'la doldurmasın.
- Ana tablolar `rpc/korumali_yaz` ile; işlev yoksa (404 / PGRST202 — bugünkü canlı) bir kez günlüğe yazılır, eski PATCH / POST süzülmüş
  satırla gider. Eski yolda korunan `ek` anahtarı gizli listesindeyse yazma KR164 ile BEKLETİLİR (eski yol `ek`i bütün yazar → kayıp olurdu).
- Koşulsuz öğede işlev satır başına kimlik döndürmezse "yazıldı" SAYILMAZ (hata → bekleyen defter; Jut v1.556 korunur).
- Yazım özü (D2) ve ön kayıt (`_yazmaOnKaydi`) gönderilen süzülmüş gövdeden hesaplanır (regresyonda bulundu — §6.5).

### 6.3 Sınama — `test/inceleme/g70b-yazma-korumasi.js` (gerçek PG + gerçek istemci kodu)

84 senaryo, sınama kimlikleri (rol "Kullanıcı": fiyatlı / stokçu / geniş). Biçimler: tam, eksik (anahtar yok), gizli (anahtar yok + liste),
gizliNull (null + liste); Tanımlar'da maskeleme anahtar silme. Yollar: N (sürümlü PATCH/RPC), P (sürümsüz), B (çevrimdışı bekleyen tekrarı),
B' (bayat), cariler N, T (Tanımlar 4 değişiklik), T0 (tabansız), TB (bekleyen), K9 (karışık taban), U (uretim ek + atama tamir ücreti +
sipariş kalemi fiyatı; alt_yaz ve REST), R / R' (yanıt kaybı), Y (yetkili açık temizleme), X (yetkisiz açık değişiklik).
Ayrıntılı sonuç: `test/inceleme/g70b-yazma-korumasi-sonuc.txt`; g70a yeniden koşusu `g70a-veri-kaybi-sonuc.txt` sonu.

### 6.4 Sonuçlar

| Koşu | Kayıp | Yetkili temizleme başarısız | Yetkisiz kabul |
|---|---|---|---|
| K1 yeni istemci + M7-0a | **0** | 0 | 0 |
| K2 yeni istemci + M7-0a + çocuk REST izni (yalnız sınamada) | **0** | 0 | 0 |
| K3 yeni istemci, M7-0a YOK | 15 (yalnız "eksik" biçim: ek anahtarları + Tanımlar) | 0 | 0 |
| K4 eski istemci + M7-0a | 20 (yalnız maskeli biçimler, 2'si yanıt kaybı R/R'; "tam" 0) | 0 | 0 |
| K5 eski istemci + M7-0a + çocuk REST izni | 20 (maskeli biçimler; çocuk sütunları dahil) | 0 | 0 |
| K6 eski istemci, M7-0a YOK (= bugünkü canlı düzen) | 27 (maskeli biçimler, 2'si R/R'; "tam" 0) | 0 | 0 |
| g70a 54 senaryo, yeni istemci + M7-0a | "null" biçiminde 3 değer değişimi = açık temizleme (aşağıda) | — | — |

- **"Yeni ölçümde kayıp sıfır"**: K1 / K2'de sağlandı (yeni istemci + M7-0a). Yanıt kaybında (R) kendi yazma tanındı, sürüm tam +1, defter
  temiz; sürümsüz yolda (R') aynı içerik ikinci kez yazılır (sürüm +2, eski POST ile aynı davranış), kayıp yok. Diğer koşularda R/R':
  K3 gizli biçimde KR164 bekletmesi (4 satır yazılmadı, kayıp 0); K4–K6 eski istemci fiyatlı gizli biçimde maskeli değerleri yazar
  (2 kayıp, maskeli biçim bulgusunun karşılığı), stokçu gizli biçimde KR040 ret (2 satır, yetkisiz kabul 0).
- **"Eski ölçümde kayıp sıfır"**: g70a'nın 54 senaryosu yeni istemci + M7-0a ile: "eksik" biçimdeki kayıplar 0. Kalan 3 satır "null"
  biçimi — gizli listesi OLMADAN açık null → karar 2 / K-10 gereği açık temizleme, kayıp sayılmadı (g70b gizliNull biçimi, yani listeli
  null, kayıpsız). **7-0b kuralı (seçim): maskeleme asla çıplak null vermez; ya anahtarı siler ya `gizliAlanlar` listesi ekler.**
- **Eski istemci**: bugünkü okuma düzeninde ("tam") her koşuda kayıp 0. Maskeli okumada kayıp → K-12: 7-0b, eski istemcinin yazması
  engellenmeden açılamaz.
- **M7-0a ön koşulu**: K3 — istemci tek başına sütunları korur ama `ek` anahtarlarını ve Tanımlar alanlarını koruyamaz → 7-0b ön koşulu.
- **Yetkili temizleme** (Y): ürün (alış 0, satış null, proses {}, ek.araProsesUcretleri null), cari (fiyat grubu null), Tanımlar (maaş 0,
  ara proses ücreti null, marj 0), üretim + kalem (ek.bolumTahakkuklari null, tamir ücreti 0, kalem fiyatı 0) — her koşuda yazıldı.
- **REST çocuk yolu**: canlıya hizalı tabanda authenticated'ın çocuk tablolarda yalnız SELECT'i var → yazma reddedilir (kapalı yol,
  kayıp 0). İstemci süzgeci yine de K2'de (izin yalnız sınamada açık) ölçüldü: kayıp 0.

### 6.5 Regresyonda bulunup düzeltilen

- **Birim sahte sunucuları** her POST'a `200 []` dönüyordu; korumalı yol bunu "koşul tutmadı" sanıyordu. Gerçek sunucu işlev yokken 404
  döner. 12 birim dosyasının sahte sunucusu `rpc/korumali_yaz` için 404 PGRST202 döndürecek şekilde güncellendi (bugünkü canlıyı temsil
  eder; geri düşüş yolu sınanır). İstemciye ek sağlamlık: koşulsuz öğede eksik kimlik yanıtı = hata.
- **Yazım özü uyuşmazlığı**: ön kayıt özü süzülmemiş, gönderim süzülmüş satırdan → yanıt kaybında yanlış "içerik değişti" → fazladan
  yazma (`birim-yazim-kimligi`, `birim-on-kayit` kırıldı). Öz artık gönderilen gövdeden. Kayıp üretmiyordu.

### 6.6 Ayrı açık hata — T0 (koruma başarısı SAYILMAZ)

**Tanımlar tabansız yazma "yazıldı" gösterir ama düzenleme uygulanmaz.** Her koşuda 4/4 (`yazildi=false`, istemci "yazıldı"). Neden:
v1.744.66 tanı 81 — taban yokken ortak kimlikte sunucu hâli esas alınır (030 `tanimSurumlu`, 091 `tabansizTaban`). Mali kayıp yok; ama
kullanıcıya yanlış başarı gösterir. (İlk turda §1'de "tasarım gereği" diye not edilmişti; kullanıcı kararıyla ayrı hata olarak kayıtta.)
**1.744.924'te istemcide düzeltildi — bkz. §6.9.3** (g70c T0: yeni istemcide yanlış "yazıldı" 0 / 4, yerel kayıp 0 / 4).

### 6.7 Kabul ölçütleri durumu (§3)

| # | Durum |
|---|---|
| 1 | Yeni istemci + M7-0a: kayıp 0 (g70a 54 + g70b 84). **Ölçülmedi:** `birlestirme:false` (yedek geri yükleme / sıfırlama), fiş alanları (indirim / maliyet / kâr — 7c) |
| 2 | Sağlandı (K-13): stokçu ad düzenlemesi gizli / eksik biçimde yazıldı. Stokçunun yetkisi olmayan Tanımlar değişiklikleri ve cari kartı bugünkü gibi reddedilir (yetki eksikliği, gizlilik değil) |
| 3 | Sağlandı: X satırları reddedildi (KR040), satır değişmedi |
| 4 | Sağlandı: Y 4/4, her koşuda |
| 5 | Sağlandı: gizli / gizliNull biçimleri kayıp 0 (K1 / K2) |
| 6 | Sağlandı: B kayıp 0; B' incelemeye düştü, başkasının alış 120'si korundu |
| 7 | T / TB / K9 kayıp 0. T0 ayrı hata (§6.6). `birlestirme:false` ölçülmedi |
| 8 | Ölçüldü ve sürüm kapısı gereksinimi olarak kaydedildi (K4–K6) — "geçti" denmez |
| 9 | `kosu.sh` (1.744.923, KOSU_IS=6, `PW_CHROMIUM`): birim testleri temiz, **285 senaryo AYNI**, 0 ✗, rc=0 |
| 10 | Birim testleri temiz (düzeltmelerden sonra). Sunucu takımları den210 ve den210_m70a (M4…M4-5b ekli) yan yana: a1 184 ✓ / 0 ✗ / 2 ⚠, a4o 85 ✓ / 0 ✗ (Tanımlar kilidi + M7-0a tetikleyicisi birlikte), a4d 95 ✓ / 0 ✗, a4s3 141 ✓ / 0 ✗ — iki şablonda ölçüt kümesi birebir aynı; ⚠'ler önceden bilinen S-3 / REZ SINIR. a2 / a3 / a4h ve ekran sınamaları M7-0a kurulu şablonla **ölçülmedi** (M7-0a yalnız urunler / cariler / uretim / tanimlar'a dokunur; seçim) |
| 11 | İki cihaz eşzamanlı aynı satır: B' (bayat) ile ölçüldü — ikinci yazma incelemeye düşer, ezme yok; otomatik birleştirme yok. Gerçek eşzamanlı iki istemci **ölçülmedi** |
| 12 | Geri al betiği yerelde uygulandı: 4 işlev + tetikleyici kalktı, yeniden kurulum tekrarlanabilir. Geri alındıktan sonra istemci K3 davranışına düşer |

### 6.8 7-0b'ye geçmeden önce (gereksinim listesi, seçim)

1. M7-0a canlıda kurulu olmalı (ayrı onay). 2. Eski istemcilerin yazması engellenmiş olmalı (K-12, sürüm kapısı ayrı onay).
3. Maskeleme Tanımlar'da anahtarı SİLER (null değil); öteki tablolarda ya siler ya `gizliAlanlar` listesi ekler — çıplak null asla.
4. T0 hatası ayrı ele alınır. 5. `birlestirme:false` yolları ölçülür. 6. K-11 (fiyat bekliyor) 7c'de tasarlanır.
(1.744.924 güncellemesi: 4 istemcide düzeltildi; 5 istemci tarafında kapıya bağlandı ama sunucu tarafı kapanış hâlâ gereksinim — §6.9.)

### 6.9 7-0a tamamlama (1.744.924, yerel) — DURUM

**7-0a, ölçülen kısmi yazma yolları için başarılıdır; 7-0b'ye geçiş için henüz EKSİKTİR.** Mali gizlilik tamamlanmadı; 7-0b açılamaz
(açık kalanlar §6.9.8). Okuma hakları kapatılmadı. Canlı, main, yayın, ücret taşıma kapsam dışı; hepsi yalnız yerel şablonlarda ölçüldü.

#### 6.9.1 Sunucu: `korumali_yaz` alan düzeyi (seçim)
- Satır önce `select … for update` ile kilitlenir. `kosul_surum` tutmazsa ya da satır yoksa UPDATE **yapılmaz** (önceki gövdede 0 satırlık
  UPDATE bile `degisiklik_izle` deyim tetikleyicisi yüzünden sayacı artırıyordu). Satır yoksa tam `alanlar` ile INSERT.
- Sürümsüz öğe `degisen` / `beklenen` / `ek_degisen` / `ek_beklenen` taşır; her aday alan için: güncel = yeni → atla; güncel = beklenen
  eski → uygula; ikisi de değil → çakışma (hiçbir şey yazılmaz, kimlik dönmez). Uygulanacak değişiklik yoksa UPDATE yok, kimlik döner.
  `__yz` karşılaştırılmaz.
- Eski (923) istemci `degisen` göndermez: gönderdiği her sütun aday, beklenen denetimi yok; boş-yazma (no-op) koruması yine geçerli.
- İstemci (036 `korumaliYazOgesi`): kayıtta olmayan korumalı mali sütun gönderilmez (null olarak da) — K-10.
- 040: `degisen` taşıyan öğenin kimliği dönmezse `alanCakisan` → normal çakışma yolu (belleği geri al, inceleme).

#### 6.9.2 Gerçek iki istemci yarışı (g70c Y, `test/inceleme/g70c-iki-istemci.js`)
İki ayrı tarayıcı istemcisi aynı `urunler` satırında: biri mali olmayan alanı (ad), öteki fiyatı (alış) değiştirir; araya bayat okuma girer.

| Koşu | İstemci + SQL | Kayıp / sessiz ezme | T0 yanlış "yazıldı" / yerel kayıp | R sürümlü (aynı içerik 2. yazma) | R' sürümsüz | TT maske altında kapanmayan |
|---|---|---|---|---|---|---|
| K1 | 923 + 923 SQL | 6 / 6 (önceki koşu 8) | 4 / 4 | sayaç +2, gunluk +2 | sürüm +2, sayaç +2 | 4 |
| K2 | **924 + yeni SQL** | **0 / 0** | **0 / 0** | sürüm +1, sayaç +1 | +1 / +1 | **0** |
| K3 | 923 + yeni SQL | 7 | 4 / 4 | sayaç +1 | +1 / +1 | 4 |
| K4 | 924 + 923 SQL | 7 | 0 | sayaç +2 | +2 / +2 | 0 |

Gizli / dokunulmayan alanlar (satış, proses_ucretleri, ek.araProsesUcretleri, ek.notG70) dört koşunun 96 yarışında da değişmedi; kayıplar yalnız
ad ve alış. Bayat mali yazma güncel fiyatı yalnız K2'de hiç ezmedi. Sonuç: koruma ancak **yeni istemci + yeni SQL birlikte** sağlanır
(K3 / K4 → sürüm kapısı gereksinimi, K-12).

#### 6.9.3 T0 düzeltmesi ve bedeli (seçim)
030 `tanimSurumlu`, 090 ve 091 kayıtlı taban yokken `tabansizTaban` yerine `tanimKayipTaban` kullanır: ortak kimlikte fark → ÇAKIŞMA →
bekleyen "inceleme". Kayıt korunur; sunucu okuması ve uzlaştırma tamamlanmadan "yazıldı" gösterilmez.
**Bedel:** sistemin kendi tabansız kayıtları da (ör. açılışta sunucu okunamadığında düşen başlangıç yazması) artık kullanıcı kararı ister.
İki senaryonun altın çıktısı bu yüzden bilerek değişti: `tanim-is-sirasi` (K1) ve `yazma-kapisi` (A) — tanım POST'u yok, kayıt incelemede,
yerel değer kaybolmadı, otomatik işçilik kartı yazması yapılmadı. İleride sistem kaynaklı kayıtları işaretleyerek inceltilebilir (açık).

#### 6.9.4 Sürümsüz yanıtta ikinci yazma — yan etkiler (g70c R / R')
Yalnız değer değil sayaç, sürüm, gunluk ve tetikleyici etkileri ölçüldü. 923'te aynı içerik iki kez yazıldığında sayaç / sürüm **çift** arttı
(kayıp yoktu ama çift yan etki vardı). K2'de tek: sürüm +1, sayaç +1. K2'deki gunluk +2 = istemcinin bilgi kaydı ("Yanıtı kaybolan yazma
tanındı … çakışma sayılmadı") + tetikleyicinin "Ürün güncellendi" kaydı; çift iş kaydı değildir. Yanıt alındıktan sonra aynı içerik (R2): ikinci
istek gitmez, tüm koşularda +1. Tablo farkı yalnız gunluk.

#### 6.9.5 Tam tablo yolları ayrı kapı (KR165)
036 `tamTabloYoluEngeli(yol, …veriler)`; `gizlilikEtkinMi()` (045 `kayitaCevir` boş olmayan `gizli_alanlar` görünce ya da 030 `tekilTabanAyarla`
`__gizliAlanlar` görünce açılır) veya verinin derinde gizli işareti varsa `kod: KR165`, kalıcı ret döner. Bağlandığı yollar: 030 `tekilYaz`
(`birlestirme:false`), 040 `tabloYaz` (`topluSilmeIzni`), 093 `yedegiUygula`, 100 `veritabaniSifirla`, 130 arşiv dönüşü.
Fişsiz eski sistemdeki mamul renk kodlaması (100, `topluSilmeIzni` kullanan yol) da maske altında kapanır — bilinçli; o yol ayrıca ele alınmalı.
**KAPSAM DÜZELTMESİ (§6.10.5):** bu paragraf eksikti. Kapı tabloya bakmaz; gizlilik etkinken `topluSilmeIzni` kullanan HER yazmayı keser: çöp
boşaltma (`077-cop.jsx:180`) ve ad değiştirme (`082-ad-degistir.jsx:89,150,321`) da maske altında durur. Bugün maske kapalı; işlevsel kısıt olarak açık.
g70c TT: K2'de maskesiz tam yollar açık ve kayıp 0; maske işaretiyle hepsi KR165 ile kapalı. **Sunucu tarafında tam tablo kapanışı yok**;
bu 7-0b'den önce zorunlu gereksinim.

#### 6.9.6 Maskeleme sözleşmesi (kesin)
Gizli değer **asla çıplak `null` dönmez.** Olağan tablolarda alan kaldırılır ve satır `gizli_alanlar` listesi taşır; Tanımlar'da anahtar silinir,
`veri.__gizliAlanlar` eklenir. Gerçek `null` yalnız **açık temizleme** anlamına gelir. Sunucu maskelemesi henüz yok; sözleşme istemci kapısı ve
sınamalarla sabitlendi.
**g70a'daki üç satır (den210_m70a) "korundu" DEĞİLDİR**: gizli değerin çıplak null gelmesi durumunda yazılan null'un açık temizleme sayıldığı
satırlardır; bu sözleşmeye bağlı **istisnadır** — sözleşme sunucuda uygulanınca bu biçim hiç oluşmamalı.

#### 6.9.7 Ölçümler (hepsi rc=0, yalnız ilgili sınamalar)
- g70b (924): K1 0, K2 0 kayıp; K3 14 (923'te 15), K4 20, K5 20, K6 27 — eski istemci / eski SQL karışımları (sürüm kapısı gereksinimi).
- g70a: den210 9 satır; den210_m70a 3 satır (§6.9.6 istisnası).
- Sunucu takımları iki şablonda: a1 184 ✓ / 0 ✗ / 2 ⚠, a4o 85 ✓, a4d 95 ✓, a4s3 141 ✓; iki şablon arasında ✓ satırı farkı 0.
- Birim: yeni `birim-yazma-korumasi-70a` 8 geçti; `birim-yedek-fis-kilidi` 5 ✓ (KR165 durumu eklendi); öteki ilgili birim testleri temiz.
- Tarayıcı senaryoları (ilgili 20): 18 AYNI; `tanim-is-sirasi` ve `yazma-kapisi` bilerek FARKLI, altın güncellendi (§6.9.3).
- **Ölçülmedi (bu turda):** tam `kosu.sh`; cariler / uretim iki istemci yarışı; gerçek ağ gecikmesi; a2 / a3 / a4h M7-0a şablonuyla.
  → İlk, ikinci ve dördüncü §6.10'da **ölçüldü**; gerçek ağ gecikmesi hâlâ ölçülmedi.

#### 6.9.8 Hâlâ açık (7-0b'ye geçişi engeller)
1. Maaş yetkisi (B6). 2. Fiş indirim / maliyet / kâr alanları (7c). 3. Gerçek sunucu maskelemesi (§6.9.6 sözleşmesiyle). 4. Sunucu tarafı tam
tablo kapanışı (§6.9.5). 5. Eski istemci yazmasının engellenmesi (sürüm kapısı, ayrı onay). 6. M7-0a canlı kurulumu (ayrı onay).
7. §6.9.7'de "ölçülmedi" denenler. 8. T0 bedelinin inceltilmesi (sistem kaynaklı kayıtlar).

### 6.10 7-0a yerel kabul kaydına SUNUŞ — ölçülen yazma koruması kapsamı (15 Aralık, 1.744.924)

Bu bölüm 7-0a'yı **yerel kabul kaydına sunar**; kabul kullanıcınındır, burada kabul edildi denmez. Kapsam yalnız ölçülen yazma korumasıdır.
"Mali gizlilik tamamlandı" ya da "7-0b açılabilir" DENMEZ. Okuma hakları değişmedi; canlı, main, yayın, sürüm kapısı, ücret taşıma kapsam dışı.

#### 6.10.1 Cari ve üretim iki istemci yarışı (g70c YC / YU — `test/inceleme/g70c-iki-istemci.js`)
İki ayrı süreç (iki "cihaz"), gerçek PG, gerçek istemci kodu; her biri 18 yarış (sıra × gecikme × sürümlü/sürümsüz).
- **YC (cariler):** A (dar yetki: cari/üretim/sipariş, mali alanlar maskeli) telefon değiştirir; B (fiyat yetkili) fiyat grubu /
  `ek.fiyatGrubuId` değiştirir. Kayıp denetimi: telefon, fiyat grubu, `ek.whatsapp`, `ek` içinde `__gizliAlanlar` sızıntısı.
- **YU (üretim):** A notu değiştirir; B (geniş yetki) `ek.prosesUcretleri` değiştirir. Kayıp denetimi: not, `prosesUcretleri`,
  `bolumTahakkuklari`, `ek.notG70`, atamanın `tamir_ucret`'i.

| Birleşim | YC kayıp | YU kayıp | Sessiz ezme |
|---|---|---|---|
| K2: 924 istemci + güncel M7-0a | 0 / 18 | 0 / 18 | 0 |
| K1: 923 + eski M7-0a | 6 | 7 | — |
| K3: 923 + güncel M7-0a | 6 | 6 | — |
| K4: 924 + eski M7-0a | 6 | 6 | — |

K1/K3/K4 kayıplarının hepsi sürümsüz yazmada (B'nin güncel fiyat grubu / proses ücretinin ezilmesi dahil) → eski istemci / eski paket
karışımı sürüm kapısı gereksinimidir (ayrı onay). K2'de maskeli A mali alanları "(yok)" gördü, yazmadı. Ayrıntı:
`test/inceleme/g70c-iki-istemci-sonuc.txt` ("7-0a KAPANIŞI — CARİ VE ÜRETİM").
**Sınır:** gerçek ağ gecikmesi, 2'den çok istemci, `siparis_kalemleri.fiyat` ve `uretim_atamalari.tamir_ucret` üzerine doğrudan yarış
**ölçülmedi** (tamir_ucret yalnız "kaybolmadı" diye denetlendi).

#### 6.10.2 Yazma korumalı şablonda a2 / a3 / a4h (den210 ↔ den210_m70a yan yana)
den210_m70a = den210 + güncel M7-0a (`korumali_yaz` ve Tanımlar tetikleyicisinin md5'i dosyanın taze uygulamasıyla aynı doğrulandı).

| Takım | Kurulum | Her iki şablonda |
|---|---|---|
| a2 `A,Y,T,G,K,I,V` | M3 + M4 eki (M4-5b dahil) | 79 ✓ / 0 ✗ / 0 ⚠ |
| a2 `R` | yalnız M3 (M4 kuruluyken R öncülü G2 nedeniyle kurulamıyor — A4-5-RAPOR bilinen sınır) | 9 ✓ / 0 ✗ / 1 ⚠ (A2-R5, bilinen SINIR) |
| a3 | `A3_M4 A3_M44 A3_M45 A3_M45B` | 260 ✓ / 0 ✗ / 0 ⚠ |
| a4h | `A4_M44` | 95 ✓ / 0 ✗ |

Kimlikler normalleştirilince iki şablonun ölçüt kümesi aynı; kalan satır farkları yalnız ✓ satırlarındaki rastgele kimlik / sayı içeriği.
Çıktılar: `test/model2/cikti/{a2,a2R,a3,a4h}-m70a-kurulu*.txt`. **Ölçülmedi:** a2 `R` M4 kuruluyken (G2 öncülü).

#### 6.10.3 Son kodla tam `kosu.sh` (1.744.924)
`./yap.sh` rc=0, tüm denetimler temiz. `KOSU_IS=6 ./test/kosu.sh` **rc=0**: birim testleri geçti (`yazma korumasi 7-0a: 8 geçti, 0 kaldı`),
"tarayıcı testleri temiz", **285 senaryo AYNI, FARKLI 0**. Bu koşuda hiçbir `altin-*.txt` güncellenmedi. İki bilinçli davranış değişikliği
(`tanim-is-sirasi`, `yazma-kapisi`) önceki commit'te gerekçesiyle (§6.9.3) altına işlenmişti; gerekçe korunur. Başka fark yok, otomatik
beklenti güncellemesi yapılmadı.

#### 6.10.4 T0 — açık işlevsel kısıt (ÇÖZÜLMÜŞ SAYILMAZ)
Tabansız Tanımlar farkı artık çakışma → inceleme (yanlış başarı yok; kullanıcı kabul etti). Ama bu yolda **otomatik işçilik kartı
oluşmaz**: belirsiz kayıt korunur ve incelemeye bırakılır. Bu bir **işlevsel kısıttır**, açık kalır; inceltilmesi (sistem kaynaklı kayıtlar)
ayrı iş.

#### 6.10.5 KR165 kapsam düzeltmesi
§6.9.5 ve önceki notlar yalnız renk kodlamasını saymıştı. Kaynak okuması: 036 `tamTabloYoluEngeli` gizlilik etkinken tabloya bakmadan
**her** `topluSilmeIzni` yazmasını keser. Maske altında duracak yollar: çöp boşaltma (`077-cop.jsx:180`), ad değiştirme
(`082-ad-degistir.jsx:89,150,321`), mamul renk kodlaması (`100-app.jsx:4012`), veritabanı sıfırlama (`100-app.jsx:3339`), yedekten geri
yükleme (093). Bugün maske kapalı → davranış değişmedi (kosu.sh AYNI). Bu **açık işlevsel kısıttır**; daraltma 7-0b-1'de (240 §2.3).

#### 6.10.6 Sunulan kapsam ve hâlâ açık olanlar
**Sunulan (ölçülen):** urunler / cariler / uretim üzerinde alan düzeyi korumalı yazma; iki istemci yarışında yeni istemci + yeni pakette
kayıp / sessiz ezme 0 (urunler Y, cariler YC, üretim YU); maskeleme sözleşmesi (§6.9.6) istemci kapısı ve sınamalarla; tam tablo yolları
istemcide KR165 kapısında; sunucu takımları (a1, a2, a3, a4h, a4o, a4d, a4s3) iki şablonda 0 ✗; tam kosu 285 AYNI.
**Açık (sunuşu daraltır):** sunucu tarafı tam tablo kapanışı yok; gerçek sunucu maskelemesi yok; eski istemci yazması engellenmiyor (sürüm
kapısı, ayrı onay); T0 işçilik kartı kısıtı (§6.10.4); KR165 işlevsel kısıtları (§6.10.5); B6 maaş yetkisi; indirim / maliyet / kâr alanları;
ölçülmeyenler (ağ gecikmesi, >2 istemci, `siparis_kalemleri` yarışı, a2 R + M4). Canlı kurulum yok (ayrı onay).
Sonraki: yalnız 7-0b'nin ilk dilimi **planlandı** — 240 (kod yok).

### 6.11 7-0a YEREL KABUL KAYDI (kullanıcı, 15 Aralık)

**Kullanıcı kararı:** 7-0a, §6.10'da sunulan **ölçülen yazma koruması kapsamıyla yerelde kabul edildi.** Kabul yalnız bu kapsamı içerir:
urunler / cariler / uretim alan düzeyi korumalı yazma, iki istemci yarışları (Y, YC, YU), maskeleme sözleşmesi (istemci kapısı ve sınamalar),
istemcideki KR165 kapısı, sunucu takımları ve tam koşu (§6.10.1–6.10.3).

**Kabul ile kapanmayan, AÇIK tutulanlar:**
1. **T0 işlevsel kısıtı** — tabansız Tanımlar farkında otomatik işçilik kartı oluşmuyor; kayıt incelemeye düşüyor (§6.10.4). Çözülmüş
   sayılmaz.
2. **Toplu işlem kısıtları** — maske etkinken çöp boşaltma, ad değiştirme, mamul renk kodlaması, veritabanı sıfırlama ve yedekten geri
   yükleme KR165 ile durur (§6.10.5). Çözülmüş sayılmaz; dar sunucu işlemleri 240 §9.2'de planlandı, kod yok.
3. §6.10.6'daki öteki açıklar: sunucu tam tablo kapanışı, gerçek sunucu maskelemesi, eski istemci yazması, B6, indirim / maliyet / kâr,
   ölçülmeyenler.

Canlı kurulum yok; main, yayın ve sürüm kapısı yok; okuma hakları değişmedi. "Mali gizlilik tamamlandı" DENMEZ. 7-0b koduna başlanmadı;
yalnız plan var (240 §8–§12).

### 6.12 7-0b-1 sonrası not (15 Aralık, 1.744.925)
M7-0b1 `korumali_yaz`'ı SECURITY DEFINER yapar (sütun düzeyi okumada satırı kilitleyip okuyabilmesi için); yetki kuralları JWT'ye bakar,
değişmedi. Bayrak kapalıyken g70a (den210 9 / den210_m70a 3), g70b 84/0, g70c kayıp 0 — 7-0a kayıtlarıyla aynı. 3 "null biçim"
istisnası bayrak kapalıyken aynen geçerli; bayrak açıkken çıplak null dönmez (240 §13). M7-0b1 önkoşulu M7-0a: yoksa 55000 ile durur.
