# 236 — A4-4E: hakediş düzeltmesi ve iptal talebi ekranları — kapsam ve kabul ölçütleri (1. sürüm, 14 Aralık 2026; YALNIZ BELGE)

> **Durum:** yalnız belge. Ekran kodu YOK; ücret taşıma, canlı SQL, `main`, `surum.json`, yayın YOK. Sunucu dayanağı
> `stok-v2/model2/M4-4-hakedis-duzeltme.sql` (14 Aralık bakiye netleştirmesi; md5 `01986e74…`, kurulu iz `695d6f77…`), ölçümü
> `stok-v2/model2/A4-4-RAPOR.md` (a4d 91 ✓ / 0 ✗, iki şablon). Sunucu ölçümü bu belgedeki ekran akışının çalıştığını GÖSTERMEZ; ekran
> kabulü ayrı ölçülecek (§9). 4. dilimin sunucu kapsamı kullanıcının yerel kabul kararına SUNULDU (A4-4-RAPOR §7); karar verilmeden ekran
> turuna geçilmez. **14 Aralık: sunucu kapsamı YERELDE KABUL EDİLDİ; §8.1 liste ucu uygulandı (md5 `dccc56db…`, iz `08042739…`, a4d 95 / 0);
> kullanıcı ekranların yalnız yerelde uygulanmasını istedi (yeni kapsam yok; canlı / main / yayın / ücret taşıma kapsam dışı).** **14 Aralık (devamı): ekranlar YEREL olarak UYGULANDI ve ölçüldü — istemci 1.744.921, `src/159-stk2-hakedis3-duzeltme.jsx`, `test/model2/a4d-ekran.js` 72 ✓ / 0 ✗ (model2 dalı `A4-4E-RAPOR.md`; ölçüt ölçüt karşılaştırma ve «ölçülmedi» maddeleri orada). Yerel kabul kaydı YOK.** **14 Aralık (15. tur): ölçülen kapsam YEREL KABUL KAYDINA alındı** (kullanıcı; A4-4E-RAPOR §5) — istemci
> 1.744.922 (kesin belgede «Kesinleştirme anındaki bakiye» etiketi), hedefli kontroller (adım dışı miktar M2453, farklı birim, sekme kapatma, firma
> değişimi, H4E-4 sayısal vakalar + cari kartı ekranı, yalnız talep yetkilisinin M2437 yolu, aynı istekle yeniden gönderimde güncel yetki / sahiplik)
> a4d-ekran 101 ✓ / 0 ✗ (rapor §6). Canlı / main / yayın / ücret taşıma kapsam dışı. Bu belge "mali düzeltme tamamlandı" ya da "hakediş tamamlandı" demez.

Kullanıcı (14 Aralık, aynen): "Geçerse 4. dilimin ölçülen sunucu kapsamını yerelde kabul kaydına sun ve düzeltme/talep ekranlarının kapsam
belgesini hazırla. Henüz ekran koduna, ücret taşımaya, canlıya, main'e veya yayına geçme. … kalan hedef, mali düzeltmeyi kullanıcı
ekranından güvenli ve anlaşılır biçimde tamamlamak."

Dayanaklar: 235 (§0 S-1…S-7, §10 uygulama; §10.5 bakiye yönü / kapsamı), 234 (A4-3E onay / red ekranları: belirsiz işlem, hata kodu
tablosu, kabul biçimi — uygulandı, `src/159-stk2-hakedis2-onay.jsx`), 232 (taslak ekranları), `M4-4-hakedis-duzeltme.sql` (uç adları, yük,
dönüş alanları, hata kodları bu dosyadan okundu).

## 1. Genel ilkeler

1. **Ekran hesaplamaz.** Net miktar, net tutar, geçerli birim ücret, tutar farkı, yön, defter, bakiye sunucudan okunur
   (`stk2_hakedis_duzeltme_kaynak`, `stk2_hakedis_duzeltme_onizle`). Hazırlama yükünde tutar alanı YOK (gönderilirse M2420); ekran yalnız
   kaynak satırı ve miktar / yeni birim ücreti gönderir. Ekranda "tahmini fark" gösterilmez; fark kaydedilen taslağın önizlemesinden okunur
   (**seçim** — yanlış tahmini önlemek için).
2. **Kaynak belge değişmez — ekranda da söylenir.** Önizlemede iki kutu: "Kesin hakediş (değişmez)" ve "Yeni düzeltme belgesi". Kesin
   hakediş, İŞ fişi ve cari satırı için hiçbir düzenle / sil düğmesi yoktur.
3. **Cari bakiyesi bilgi içindir ve düzeltmeden ayrı gösterilir** (235 §10.5). Önizlemenin "Cari etkisi" kutusu defter başına:
   (a) düzeltmenin kendisi — "Çalışan carisine <tutar> TRY **Borç** yazılacak (eksi düzeltme)" ya da "… **Alacak** yazılacak (artı fiyat
   farkı)"; (b) ayrı satırda bakış başına bakiye metni AYNEN sunucudan (`bakiye_metni`): "Cari bakiyeye göre çalışandan alacak: X TRY" /
   "… çalışana borç: X TRY" / "Cari bakiye sıfır" / "Bu kapsamda bakiye hesaplanamıyor: <neden>"; (c) `bakiye_notu` metni.
   Hesaplanamıyor durumunda ekran rakam yazmaz, uyarı rengi kullanmaz (engel değildir), Kesinleştir düğmesi bu yüzden kapanmaz.
4. **"Ödendi" / "fazla ödeme" yazılmaz.** `odeme_notu` aynen gösterilir. Ödeme, kasa, banka seçimi YOK; KDV "KDV hesaplanmıyor" (%0 değil).
5. **Tutar yalnız ücret görene.** Bütün düzeltme ekranları `ucret.gor` ister (§2). Talep ekranı tutar göstermez (talep tutar taşımaz).
6. **Çevrimdışı (v1.557 kilidi):** hazırla / kesinleştir / reddet / iptal / talep aç / talep reddet / "Sonucu doğrula" gönderilmez; okuma son
   yüklenen hâli "çevrimdışı — güncel olmayabilir" şeridiyle gösterir.
7. **Kimlik gösterilmez.** Hazırlayan / talep eden kişi kimliği dönmez; yalnız `hazirlayan_ben` / `talep_eden_ben` bayraklarıyla "siz
   hazırladınız" / "siz açtınız". Kesinleştirme sonucunda `hazirlayan_ayni` → "Kendi hazırladığınız düzeltmeyi kesinleştirdiniz" bilgisi.
8. **Teslim geri alma ≠ malzeme iadesi ≠ mali düzeltme** (235 §3C). Teslim türünün önizlemesi sunucunun `teslim_geri_alma.not` metnini
   ayrı kutuda gösterir; depoya dönüş için ayrı iade belgesi gerektiği yazılır, ekran iade önermez / yazmaz.

## 2. Yetki (sunucu esastır; ekran yalnız gizler)

| Ekran / düğme | Gereken (sunucu) |
|---|---|
| Düzeltme listesi, kaynak hakediş okuma, önizleme, talepler listesi | `hakedis.duzelt` YA DA `hakedis.onayla` + `ucret.gor` + Üretim + Cari görüntüleme (`stk2_a4d_okur_yetki`) |
| Hazırla, İptal (taslak) | `hakedis.duzelt` + `ucret.gor` + belge (`stk2_a4d_yetki`) — S-1 |
| Kesinleştir, Reddet (taslak), Talebi reddet | `hakedis.onayla` + `ucret.gor` + belge (`stk2_a4o_yetki`) — S-1; teslim türünde ayrıca A3 geri alma yetkisi (`stok.silme` + `uretim.teslim_al`, kesinleştirenin kendi yetkisi; **seçim**, yetki aktarımı yok) |
| İptal talebi aç | `stok.silme` + `uretim.teslim_al` (tutar görmez) |
| Sonucu doğrula | işlemin kendi yetkisi (talep açma → talep yetkisi; diğerleri okur yetkisi) + sahiplik |

- Yetki düzenleyicisinde (230 kalıbı) yeni anahtar "Hakediş › Düzelt": "Kesin hakediş için düzeltme belgesi hazırlar (miktar / fiyat
  düzeltmesi, teslim geri alma). Kesinleştirme Hakediş onayı yetkisi ister. Ücret görme ve Üretim + Cari görüntüleme de gerekir."
- Teslim türünü kesinleştirecek onaylayıcının A3 yetkisi yoksa önizleme bunu bilgi olarak yazar ("Bu düzeltme teslimi de geri alır;
  Stok silme + Teslim Al yetkiniz yok — sunucu reddeder"); düğme yine sunucuya güvenir (yetkiyi ekran tahmin etmez).

## 3. Ekranlar (Stok (yeni model) › "Hakediş düzeltme" sekmesi; talep ayrıca Teslim Al bağlamında)

### D1 — Düzeltme listesi
- Kaynak: `stk2_hakedis_duzeltme_listesi(p_kapali)`. Sütunlar: tür (Teslim geri alma / Miktar eksi / Fiyat eksi / Fiyat artı), çalışan
  (önizlemeden ad), kalem sayısı, toplam fark (işaretiyle; eksi = Borç), durum, "siz hazırladınız". "Kapalıları göster" anahtarı.
- Satır → D3 önizleme. Üstte "Yeni düzeltme" (yalnız `duzelt`) → D2.

### D2 — Hazırla
- **Kaynak seçimi:** kesin hakediş listesi (**sunucuda düzeltme yetkisiyle okunan liste YOK — §8.1**) → `stk2_hakedis_duzeltme_kaynak`:
  satır başına miktar / tutar (kesin, değişmez), **net** miktar / tutar / geçerli birim ücret, birim adı, kayıt iptal işareti, defter,
  o hakedişe dokunan önceki düzeltmeler (tür, durum). Net 0 satır seçilemez (gri, "bu satırın net payı kalmadı").
- **Tür seçimi** (tek tür, tek çalışan — sunucu kuralı; S-5):
  - *Miktar eksi:* seçili satırlara düşülecek miktar (birimiyle; teslimde sabitlenen adım bilgisi gösterilir, sunucu M2453 ile denetler).
  - *Fiyat eksi / Fiyat artı:* yeni birim ücret. Artı için açıklama: "Kesinleşmiş payın yanlış birim ücretle eksik hesaplandığı durum için;
    yeni iş miktarı ya da hakediş hakkı yaratmaz (S-2). Eksik iş miktarı yeni hakedişle girilir."
  - *Teslim geri alma:* hazırla yükü `islem_id` ister. Giriş noktaları: (a) T1 talep satırındaki "Düzeltme hazırla", (b) A3 Teslim geri al
    ekranında kesin paylı teslim M2437 ile reddedildiğinde çıkan bağlantı (işlem kimliği o ekranda zaten var). Bu ekran teslim aramaz
    (§8). Önizleme: "Teslimin kesin hakedişlerdeki BÜTÜN net payları ters yazılır; teslim de geri alınır; biri düşerse hiçbir şey olmaz"
    (S-6) — kısmi seçim YOK.
- Gerekçe zorunlu (boşsa düğme kapalı; sunucu da reddeder). Kaydet → `stk2_hakedis_duzeltme_hazirla`; dönen `duzeltme_id` ile D3 açılır.
- Taslak düzenlenmez (**seçim**, 235): değişiklik = İptal + yeni taslak. Ekran bunu D3'te yazar.

### D3 — Önizleme (taslak / kesin / kapalı)
- Kaynak `stk2_hakedis_duzeltme_onizle`. Bölümler:
  1. Başlık: tür, çalışan, gerekçe, durum, sürüm, "siz hazırladınız".
  2. Kalemler: kaynak hakediş + satır, net önce (miktar + birim, tutar, birim ücret), düşülen miktar / yeni birim ücret, **tutar farkı**.
     Farklı birimler tek toplamda birleşmez (1.744.920 kalıbı).
  3. Cari etkisi (§1.3): defter başına yön + tutar; bakış başına `bakiye_metni`; `bakiye_notu`; `odeme_notu`; "KDV hesaplanmıyor"; cari
     tarihi ("kesinleştirme günü").
  4. Teslim türünde: işlem kimliği + `teslim_geri_alma.not`; açık talepler ("bu düzeltme kesinleşince karşılanacak").
  5. Engeller (`engeller[]`, kod + neden aynen); `kesinlestirilebilir` false ise Kesinleştir düğmesi çizilmez.
  6. Kesinleşmiş belgede: `fisler[]` (kaynak hakediş, fiş no, yön, tutar, defter) ve **o anki** bakış metinleri (kayıtlı; sonradan
     değişmez — "kesinleştirme anındaki bakiye" başlığıyla).
- Düğmeler (taslakta): Kesinleştir (onayla) → D4; Reddet (onayla, gerekçe) → D5; İptal (duzelt, gerekçe) → D5.

### D4 — Kesinleştir (son onay penceresi)
- Pencere önizlemenin özetini tekrarlar: kaç kaynak hakediş, defter başına "N TRY Borç / Alacak yazılacak", bakiye metinleri,
  "kaynak hakediş değişmez", teslim türünde "teslim de geri alınacak", karşılanacak talep sayısı.
- Yük: `{istek, duzeltme_id, surum, gorulen}` — `surum` ve `gorulen` SON önizlemeden AYNEN (bakış dizisi dahil). Ekran başka alan
  göndermez.
- Sonuç: `{durum:'kesin', fisler, teslim_geri_alindi, karsilanan_talep, hazirlayan_ayni}` → D3 yeniden okunur; fiş numaraları gösterilir.

### D5 — Reddet / İptal
- Gerekçe zorunlu. Yük `{istek, duzeltme_id, surum, gerekce}`. Hiçbir mali / stok / talep kaydı değişmez (metinle söylenir); teslim
  türünde açık talep açık kalır.

### T1 — İptal talepleri
- Liste `stk2_hakedis_duzeltme_talepleri(p_kapali)`: teslim işlemi, kaynak hakedişler (bilgi), gerekçe, durum (açık / karşılandı /
  reddedildi), karşılayan düzeltme, red gerekçesi, "siz açtınız". Tutar yok.
- Satır düğmeleri: "Düzeltme hazırla" (duzelt; D2'yi teslim türüyle, `islem_id` dolu açar); "Talebi reddet" (onayla; gerekçe zorunlu).
- **Talep aç:** A3 Teslim geri al ekranında kesin paylı teslim M2437 ile reddedildiğinde, talep yetkisi olana "İptal talebi aç" (gerekçe).
  Açılış metni: "Talep hiçbir stok, üretim ya da mali kaydı değiştirmez; düzeltme kesinleşince karşılanır" (S-7). Aynı teslimde ikinci açık
  talep M2458 → "Bu teslim için zaten açık talep var".

### B — Belirsiz işlem (bütün yazmalar)
- Yeni ayrı anahtar `stk2:hakedis-duzeltme-belirsiz` (`stk2SahipliAnahtar` — firma = proje kimliği, kullanıcı = `sub:<kimlik>`;
  `src/158-stk2-sahip.jsx` listesine eklenir). Onay anahtarından ayrı.
- Yanıt gelmezse şerit "İşlem sonucu bilinmiyor — Sonucu doğrula". Doğrulama: `stk2_hakedis_duzeltme_sonuc(istek)`; sonuç varsa göster ve
  temizle; null ise AYNI istek + AYNI yük yeniden (yeni kimlik YOK). Belirsiz kayıt dururken sekmedeki bütün yazma düğmeleri kapalı.
- Kodlu ret ya da başarı temizler; 42501 ve sahiplik reddi kaydı SİLMEZ (1.744.916 kalıbı); M2426 → kayıt gösterilir, sessiz silme yok.

## 4. Defter ve bakiye gösterimi

- Defter her zaman sunucudan: kaynak mali fişin defteri (S-3). Tanımlar'daki işçilik defteri ayarı sonradan değişse de düzeltme kaynak
  defterine yazılır; ekran ayarı okumaz.
- Muhasebe defterli kaynakta iki bakış (Genel, Resmi) ayrı satır (**seçim**, 235 §10.5).
- "Hesaplanamıyor" bakışı gri bilgi satırıdır: "Bu kapsamda bakiye hesaplanamıyor: <neden>". Ekran başka para birimini çevirmez, TRY'ye
  eklemez, cari kartındaki bakiyeden sayı almaz.
- Kesin belgede bakış metni kayıtlı değerdir (o anki); güncel bakiye için cari kartına bağlantı (yalnız Cari görüntüleme yetkisi olana).

## 5. Yükler (ekran tarafı sözleşme)

```
stk2_hakedis_duzeltme_hazirla({ istek, tur: 'miktar_eksi', gerekce, kalemler: [{ kaynak_satir_id, miktar }, …] })
stk2_hakedis_duzeltme_hazirla({ istek, tur: 'fiyat_eksi' | 'fiyat_arti', gerekce, kalemler: [{ kaynak_satir_id, yeni_birim_ucret }, …] })
stk2_hakedis_duzeltme_hazirla({ istek, tur: 'teslim_geri_alma', islem_id, gerekce })
stk2_hakedis_duzeltme_kesinlestir({ istek, duzeltme_id, surum, gorulen })        -- gorulen = önizlemenin gorulen alanı AYNEN
stk2_hakedis_duzeltme_reddet({ istek, duzeltme_id, surum, gerekce })
stk2_hakedis_duzeltme_iptal({ istek, duzeltme_id, surum, gerekce })
stk2_hakedis_duzeltme_talep_ac({ istek, islem_id, gerekce })
stk2_hakedis_duzeltme_talep_reddet({ istek, talep_id, gerekce })
```

## 6. Hata kodu → ekran iletisi

| Kod | Anlam (sunucu) | Ekran davranışı |
|---|---|---|
| 42501 | Yetki yok | "Yetkiniz yok"; liste boş gösterilmez; belirsiz kayıt durur |
| M2420 | Yük biçimi / tanınmayan alan (tutar gönderme dahil) | "Beklenmeyen" (ekran yolunda olmamalı) + sunucu metni |
| M2426 | Aynı istek farklı içerik / başkasının isteği | Belirsiz kayıt bozuk — göster, sor |
| M2450 | Belge / kaynak yok, taslak değil, kaynak kesin değil | Sunucu metni + liste yenile |
| M2451 | Bayat: sürüm değişti, görülen içerik (kalem / tutar / **bakiye**) farklı, araya kesin düzeltme / pay girdi | "Önizleme eskidi — yenilendi"; yeni önizleme; otomatik yeniden gönderme YOK. Kalem bayatsa (engelde M2451) "iptal edip yeniden hazırlayın" |
| M2452 | Kaynak sınırı (net aşımı, net 0, toplam 0) | Sunucu metni kalem satırında |
| M2453 | Tür / miktar adımı / fiyat yönü / aynı satır iki kez | Sunucu metni kalem satırında |
| M2454 | Teslim kesin pay taşımıyor / zaten geri alınmış | Sunucu metni; "olağan geri alma kullanılır" bağlantısı |
| M2455 / M2457 | Tablo / ayrılmış fiş koruması | "Beklenmeyen" (ekran yolunda olmamalı) |
| M2456 | İç denetim | "Beklenmeyen — hiçbir şey yazılmadı"; denetim gerekir |
| M2458 | Talep (ikinci açık, gerekmez, açık değil) | Sunucu metni + talep listesi yenile |
| M2459 | Başka çalışanın satırı / çalışanın carisi yok | Sunucu metni |
| M2437 | (A3 ekranında) kesin paylı teslimin düz geri alması | Teslim geri al ekranında: "Bu teslim kesin hakedişe bağlı — düzeltme belgesi gerekir" + "Düzeltme hazırla" / "İptal talebi aç" |
| 40P01 / zaman aşımı / ağ | Sonuç bilinmiyor | Belirsiz (B) |

Kodlu ret belirsiz kaydı temizler (42501 hariç); kodsuz hata / zaman aşımı temizlemez.

## 7. Akış (kısa)

Miktar / fiyat: D1 → Yeni → D2 (kaynak hakediş → satırlar → tür → değerler → gerekçe) → kaydet → D3 (fark, cari etkisi, bakiye) →
[onaylayıcı] Kesinleştir (D4) → kesin (fiş no). Reddet / İptal → kapalı.
Teslim: A3 Teslim geri al → M2437 → "İptal talebi aç" (T1) ya da "Düzeltme hazırla" → D2 (teslim türü) → D3 (bütün kesin paylar + teslim
notu + açık talepler) → Kesinleştir (onay + A3 yetkisi) → kesin; teslim geri alındı; talep karşılandı.
Bayat: herhangi bir anda M2451 → önizleme yenilenir; kalem bayatsa taslak iptal + yeniden hazırla.

## 8. Ekran turunda yeni sunucu alanı gerekiyor mu

**Evet, bir tane gerekir; ikisi karar.** Liste, kaynak, önizleme, talepler, sonuç uçları VAR. Ekran turundan önce:

1. **Kesin hakediş listesi düzeltme yetkisiyle okunamıyor (GEREKİR).** Bugün kesin hakedişleri listeleyen iki uç var:
   `stk2_hakedis_onay_listesi(true)` onay yetkisi (`stk2_a4o_yetki`), `stk2_hakedis_taslaklari` hazırlama yetkisi (`stk2_a4h_yetki`)
   ister (koddan okundu). S-1'e göre yalnız `hakedis.duzelt` (+ ücret + belge) olan kullanıcı düzeltme hazırlayabilmeli; bu kullanıcı
   kaynak hakedişin kimliğini hiçbir uçtan alamaz. Öneri: M4-4'e okur yetkisiyle (`stk2_a4d_okur_yetki`) salt okur
   `stk2_hakedis_duzeltme_kaynaklari(p_personel)` — kesin hakedişler: kimlik, çalışan, dönem, defter, satır sayısı, net toplam. Yazma yok;
   ayrı sunucu değişikliği, a4d'ye yetki + içerik sınaması, kurulu iz değişir. Kullanıcı onayıyla yapılır.
   **UYGULANDI (14 Aralık, kullanıcı onayıyla):** yetki öneriden DARALTILDI — kullanıcı "Onay yetkisi zorunlu olmasın … düzeltme yetkisi tek
   başına mali belge görme hakkı vermesin" dedi; uç `stk2_a4d_yetki` (duzelt + ücret + Üretim / Cari) ister, okur yetkisi değil (onaylayıcı
   bu ucu çağıramaz; kendi listesi var). 13 alan (A4-4-RAPOR §8). Sınama D-Y13…Y16.
2. **Teslim seçimi:** `stk2_hakedis_duzeltme_kaynak` satır başına `islem_id` döndürmüyor (kayıt kimliği var). Öneri: teslim türü yalnız
   talep satırından ve A3 Teslim geri al ekranından başlatılsın (işlem kimliği oralarda var) — yeni alan GEREKMEZ. Kaynak ekranından da
   başlatmak istenirse kaynak ucuna `islem_id` eklenmesi küçük bir sunucu değişikliğidir (ayrı kayıt, ayrı ölçüm).
3. **Çalışan adı listede:** liste `personel_id` döndürür, ad döndürmez (önizleme döndürür). Ekran adı satır başına önizlemeden okumaz
   (**seçim**: listede kimlik yerine cari kartı adını, yalnız Cari görüntüleme yetkisiyle yüklenmiş cari listesinden gösterir; yoksa "—").
   Gerekirse listeye ad eklemek ayrı küçük sunucu değişikliğidir.

## 9. Kabul ölçütleri (ekran turunda; hepsi gerçek PG + Chromium, `den210_208`)

| No | Ölçüt |
|---|---|
| H4E-1 | Yetki: yalnız `duzelt` (+ ücret + belge) olan hazırlar / iptal eder, kesinleştiremez / reddedemez (düğme yok, doğrudan çağrıda 42501); yalnız `onayla` olan kesinleştirir / reddeder, hazırlayamaz; ikisi birden olan kendi taslağını kesinleştirir ("kendi hazırladığınız" bilgisi); ücret görmeyen / belge görmeyen sekmeyi görmez |
| H4E-2 | Hazırlama: net 0 satır seçilemez; yükte tutar yok (ağ kaydıyla doğrulanır); adım dışı miktar ve yanlış yönlü fiyat sunucu metniyle kalemde gösterilir; gerekçesiz kaydetme yok |
| H4E-3 | Önizleme: kaynak kutusu "değişmez"; kalemler sunucunun net / fark değerleriyle birebir; farklı birimler birleşmez; KDV "hesaplanmıyor"; ödeme / kasa seçimi yok; "ödendi" / "fazla ödeme" metni sayfada yok |
| H4E-4 | Bakiye yönü: D-B1 (−30 → −5 "çalışana borç: 5 TRY") ve D-M1 (0 → 25 "çalışandan alacak: 25 TRY") veri kurulumlarında ekran metni sunucu metniyle AYNI; cari kartındaki istemci bakiyesiyle kesinleşme sonrası eşit |
| H4E-5 | Bakiye kapsamı: Muhasebe kaynaklı düzeltmede iki bakış ayrı; Resmi kaynaklıda yalnız Resmi |
| H4E-6 | Hesaplanamıyor: TRY dışı bakiyeli çalışanda bakış "Bu kapsamda bakiye hesaplanamıyor: …", rakam yok; Kesinleştir düğmesi VAR ve düzeltme kesinleşir; fiş tutarı / yönü bakiye hesaplanabilen durumla aynı |
| H4E-7 | Bayat: önizlemeden sonra araya ödeme girer (bakiye değişir) → Kesinleştir M2451, ekran yeni önizlemeyi gösterir, hiçbir şey yazılmamış (sunucu tabloları); kullanıcı yeniden onaylayınca geçer |
| H4E-8 | Aynı satıra iki taslak: biri kesinleşince öteki engelde M2451, Kesinleştir düğmesi yok, "iptal edip yeniden hazırlayın" |
| H4E-9 | Teslim türü: iki kesin hakedişe bölünmüş teslim tek belgede iki kalem; kesinleşince iki fiş, teslim geri alınmış, açık talep karşılandı; A3 yetkisi olmayan onaylayıcı 42501 ve hiçbir şey yazılmamış |
| H4E-10 | Talep: A3 Teslim geri al M2437 → "İptal talebi aç" → talep listede; stok / üretim / mali tablolar değişmedi; ikinci talep M2458 metni; red gerekçeli |
| H4E-11 | Yanıt kaybı (hazırla, kesinleştir, red, iptal, talep aç): şerit; "Sonucu doğrula" ilk sonucu getirir; tek belge / tek fiş / A3 bir kez; yenileme / sekme kapatma sonrası kayıt durur |
| H4E-12 | İki cihaz aynı taslağı kesinleştirir: biri kesin, öteki M2450 metni; tek fiş |
| H4E-13 | Çevrimdışı: hiçbir yazma ve "Sonucu doğrula" gönderilmez |
| H4E-14 | Firma / kullanıcı değişimi: başkasının belirsiz düzeltme kaydı gösterilmez, onun oturumuyla gönderilmez (1.744.918 kalıbı) |
| H4E-15 | Kesin belge: fişler ve kayıtlı bakış metinleri gösterilir; sonradan cari hareketi girince kesin belgedeki metin değişmez |

## 10. Seçimler (benim seçimim, kararla değiştirilebilir)

1. Ekranda "tahmini fark" yok; fark yalnız kaydedilen taslağın önizlemesinden (§1.1).
2. Taslak düzenlenmez; değişiklik = iptal + yeni taslak (235'ten).
3. Teslim türü yalnız talep satırından ve A3 Teslim geri al ekranından başlatılır (§8.2).
4. Muhasebe kaynaklı düzeltmede iki bakış birlikte gösterilir.
5. "Hesaplanamıyor" bilgi satırıdır, uyarı / engel değildir.
6. M2451 sonrası otomatik yeniden gönderme yok (234 ile aynı).
7. Yeni ayrı belirsiz kayıt anahtarı (`stk2:hakedis-duzeltme-belirsiz`).

## 11. Bu belgenin durumu

1. sürüm, 14 Aralık 2026. Yalnız belge; ekran kodu yok. Ekran turuna geçiş, 4. dilim sunucu kapsamının yerel kabul kararından ve
kullanıcının ayrı onayından sonra. Ölçülmedi: bu belgedeki her ekran davranışı (kod yok).

14 Aralık (devamı): §3 ekranları yerelde uygulandı (1.744.921; sunucu M4-4 `dccc56db…` değişmedi). §9 ölçütlerinin sonucu model2 dalındaki `stok-v2/model2/A4-4E-RAPOR.md` §3'te: H4E-1, 5–10, 12, 13, 15 karşılandı; H4E-2 (adım dışı miktar), H4E-3 (farklı birimler), H4E-11 (sekme kapatma), H4E-14 (firma değişimi bu ekranda) birer alt maddesi ölçülmedi; H4E-4 sınırlı (D-B1 / D-M1 kurulumları ve cari kartı ekranı yerine sunucu metni + istemci kuralı). §10 seçimlerine ek seçim: talep açmada «Sonucu doğrula» sonuç ucunu çağırmaz, aynı istek + gövdeyi yeniden gönderir (talep yetkilisi sonuç ucunu okuyamaz).
