# 244 — E-1: kesin faturanın mali düzeltmesi ve fiziksel iadesi (17 Aralık 2026; YALNIZ YEREL)

Uygulama içi mali belgedir. **Resmî e-fatura / e-arşiv iade ya da iptal entegrasyonu DEĞİLDİR**; dış servise veri gitmez.
Canlı, main, yayın, yeni proje ve veri silme kapsam dışı. Paket: app dalı `claude/model2-yerel`, `stok-v2/model2/M9-fatura-duzeltme.sql`
(+ `-geri-al.sql`), temiz kurulum zincirinde §4b-5 (M8, D-7, 208 eşdeğerinden sonra, sıkılaştırmadan önce). Hata kodları M2830–M2849.

Bu belge kullanıcının E-1 isteğini, **mevcut mali düzeltme ilkelerini** (M4-4 hakediş düzeltmesi, 235 §2) faturaya uygulayarak kurala çevirir.
Önceki kararlar (K-T1…5, K-8-1…7, D-7, M4-4 ilkeleri) yeniden onaya açılmaz. "seçim" = kullanıcı kararı olmadan benim yaptığım seçim.

## 1. İstek → kural

| İstek | Kural (uygulanan) |
|---|---|
| Kesin fatura, satırları, cari kaydı değişmez / silinmez | Değişmedi: M8 korumaları aynen. Düzeltme **ayrı belge** `stk2_fatura_duzeltme` (iç no SD-/AD-yıl-nnnnnn), `kaynak_fatura_id` ile bağlı; kesinleşince kendi para fişi + **tek ters cari satırı** (satış düzeltmesi → Alacak, alış düzeltmesi → Borç). Düzeltmenin fişi / cari satırı / başlığı / satırı da değişmez, iptal edilmez, silinmez (M2840; sunucu sahibi dahil) |
| Tam ve kısmi; önceki kesin düzeltmeler sayılır; aynı miktar / bedel iki kez ters yazılmaz | `kip` tam / kısmi. Kaynak satır başına **net** = kaynak − Σ KESİN düzeltme (miktar, matrah, KDV); geçerli fiyat = son kesin fiyat düzeltmesi ya da kaynak. Hazırlamada net değerler satıra yazılır, onayda kilit altında yeniden hesaplanır; fark → **bayat** (M2832). Aynı satıra iki bekleyenden yalnız biri kesinleşir (eşzamanlı da) |
| Ters hesap kaynağın sabit fiyat, KDV, para birimi, kur, defter değerlerine dayanır; düzeltmenin kendi tarihi | Fiyat / KDV oranı / katsayı fatura satırında sabitlenmiş değerlerden; para birimi / kur / kur tarihi / defter / cari faturadan kopya. Kalem / ürün bugünkü değeri okunmaz (E1-2a sonradan 999 / %1 yapılmış kaynakla ölçüldü). `belge_tarihi` ayrı sütun (kaynak fatura tarihinden önce / gelecekte olamaz); cari satırının tarihi = belge tarihi |
| Fiziksel iade ile mali düzeltme ayrı; yalnız mali düzeltme stok yazmaz; iade kaynağa bağlı ve miktarla sınırlı; birlikteyse atomik | Ayrı uç `stk2_fatura_iade_yaz` (satış → GIR, alış → CIK; tutar okumaz). Bağ `stk2_fatura_iade` (kaynak fatura satırı + kaynak hareket + iade hareketi); Σ çözülmemiş iade ≤ fatura satırı miktarı. Birlikte: `fiziksel_iade: true` → onayda miktar satırları kadar iade **aynı işlemde**; biri reddedilirse hiçbiri kalmaz (E1-10b ölçüldü) |
| Mali düzeltme miktarı kendiliğinden yeniden faturalanabilir yapmaz | Bağ defterine (stk2_s3_bag) dokunulmaz → faturalanabilir kalan değişmez. Fiziksel iade de bağ defterine yazılmaz ve sevk edilen miktarı azaltmaz. **Yeniden faturalama kuralı** §3 |
| Ödemeye dokunma; bakiye etkisini göster; ödeme eşleştirmesi yok | Ödeme / tahsilat satırı okunmaz, yazılmaz; eşleştirme yok. Önizleme cari bakiyesini önce / sonra gösterir (M4-4 kuralı: Σ Borç − Σ Alacak, defter bakışı, faturanın para biriminde; başka para birimleri ayrı, çevrimsiz; tutar görme izni yoksa "gizli") |
| Görme / işlem yetkileri korunur; gerekçe, hazırlayan / onaylayan, tekrar gönderim, eşzamanlılık | Yeni izin ailesi YOK (§2). Gerekçe zorunlu; iz sütunları (olusturan / onaylayan / iptal_eden, e-posta, zaman). İstek kimliği (aynı içerik aynı yanıt, farklı içerik M2013), önizleme izi, kaynak fatura satırı kilidi |

## 2. Yetkiler (mevcut izinlerle; seçim)

| Adım | Satış faturası | Alış faturası |
|---|---|---|
| Önizle / hazırla | fatura.satis + kaynak siparişin fiyatını görme | fatura.alis + fiyat görme |
| Onayla | fatura.satis + fiyat görme | fatura.alis_onay + fiyat görme |
| Birlikte iade onayı | yukarıdaki + stok.sevk | yukarıdaki + stok.mal_kabul |
| Ayrı fiziksel iade | stok.sevk | stok.mal_kabul |
| Bekleyen iptali (neden zorunlu) | hazırlama ya da onay yetkisi | aynı |
| Okuma | M8 ile aynı: belge `stk2_m8_okur`, tutar `stk2_m8_tutar_gorur` (cari + o türün fiyat görme) | aynı |

Cari satırı yazma koşulu (b2: muhasebe / fişler / cari [/ sipariş] kaydetme) değişmedi; düzeltme de ondan geçer. Hazırlayan onay yetkisine sahipse
kendi düzeltmesini onaylar; görünümde `hazirlayan_ayni` (M4-4 ile aynı).

## 3. Yeniden faturalama kuralı (açık)

Mali düzeltme ve fiziksel iade, irsaliye / mal kabul satırının **faturalanabilir kalanını açmaz** ve sipariş kaleminin sevk edilen miktarını
**azaltmaz** (E1-6, E1-9e ölçüldü). Aynı mal yeniden satılacak / alınacaksa yol: sipariş kalemi miktarı artırılır (mevcut yol), yeni sevk / mal
kabul ve yeni fatura kesilir. Düzeltilmiş faturanın satırı ikinci kez faturalanmaz.

## 4. Hesap (seçim: kalan esaslı)

- Miktar q: yeni kalan matrah = min(net matrah, round((net miktar − q) × geçerli fiyat / katsayı, 2)); düzeltme = net − yeni kalan.
- Fiyat v (yalnız indirim, v < geçerli fiyat): yeni kalan matrah = round(net miktar × v / katsayı, 2).
- KDV: yeni kalan = round(yeni kalan matrah × oran / 100, 2); düzeltme = net KDV − yeni kalan.
- Tam: her satırda q = net miktar → net 0 / 0 / 0. TRY karşılığı: faturanın bütün neti sıfırlanıyorsa kaynak TRY − önceki düzeltmelerin TRY'si,
  yoksa round(toplam × kaynak kur, 2).
- Sonuç: kısmi düzeltmeler toplanınca kaynak kuruşu kuruşuna kapanır (E1-5a, E1-7, E1-8 ölçüldü; 3 × 33,33 örneği).

## 5. Yeni iş kararı gerektiren noktalar (TEK LİSTE)

Bunlar uygulamada "seçim" olarak çözüldü; kullanıcı aksini derse değişir. Önceki kararlar listede yok.

1. **Satış düzeltmesinin onayı.** Seçim: satışta hazırlama ve onay aynı izin (fatura.satis) — satış faturasının kendisi de tek adım (K-8). Ayrı onay izni istenirse alıştaki gibi ayrılır.
2. **Fiyat artışı / ek fatura.** Seçim: kapsam dışı; düzeltme yalnız azaltır. Artış gerekiyorsa yeni fatura (ayrı iş).
3. **Kesin düzeltmenin geri alınması.** Seçim: yok (kesin mali belge değişmez). Hatalı düzeltme ancak yeni belgeyle telafi edilebilir; bunun yolu (ters düzeltmenin düzeltmesi / ek fatura) tanımlı değil.
4. **Birlikte seçimde iade miktarı.** Seçim: iade miktarı = düzeltmenin miktar satırı (her satır için). Farklı miktar gerekiyorsa iki ayrı işlem (mali + ayrı iade).
5. **Cari satırının tarihi.** Seçim: düzeltmenin belge tarihi (kaynaktan önce / gelecek olamaz), onay günü değil. Dönem kapanışı yokken kısıt yok; geçmiş tarihli düzeltmenin dönem kuralı ayrı karar.
6. **Kur.** Seçim: kaynak faturanın kuru (kur farkı yazılmaz). Kur farkı faturası istenirse ayrı iş.
7. **Fiziksel iade fişinin geri alınması.** Seçim: sıradan geri alma (stok.silme) ile alınabilir; bağ çözülür, mali düzeltme değişmez.
8. **Faturasız sevkin fiziksel iadesi.** Bu kapsamda yok (yalnız kesin faturaya bağlı iade). Mevcut M4-5 iade bağı (`stk2_s3_iade_bag`) çağıranı yok; ayrı iş.
9. **Ödeme eşleştirmesi / mahsup.** İstek gereği yok. Düzeltme sonrası eksi bakiye (müşteriye borçlu olunması) yalnız gösterilir.

## 6. İstemci, kapsam dışı ve ölçülmeyenler

**İstemci (1.744.942, yalnız yerel dal; yayın yok):** Stok (yeni model) › Faturalar › liste satırında «Düzelt / iade» (yalnız kesin faturada ve M9
kuruluysa: `stk2_fatura_duzeltme_v` okunabiliyorsa). Panel `src/159-stk2-fatura2-duzeltme.jsx`: net tablo (`stk2_fatura_net_v`), kısmi / tam,
satır başına miktar ya da yeni fiyat, belge tarihi, gerekçe, «fiziksel iade de yaz» + iade deposu; önizleme sunucudan (tutar, KDV, bakiye önce /
sonra); hazırla → listede bekleyen → onay / iptal (neden); ayrı fiziksel iade bölümü. Ekran hesaplamaz, tutar göndermez; yazmalar Stk2Modulu
`gonder` yolundan istek kimlikli (belirsiz sonuç `stk2_fatura_duzeltme_istek_sonuc` ile doğrulanır). Sınır notu ekranda: kesin fatura değişmez,
resmî e-fatura değil, düzeltme / iade yeniden faturalanabilir yapmaz.

**Ekran sınamasının bulduğu hata (düzeltildi):** önizleme anahtarı gerekçeyi de kapsıyordu; gerekçe yazılınca önizleme «bayat» sayılıyor, «hazırla»
hiç açılmıyordu (e1-ekran E-3). Sunucu izi (`stk2_m9_iz`) gerekçeyi kapsamaz; istemci anahtarı ondan çıkarıldı.

**Kullanım sınırları (ölçüldü ya da koddan; karar gerektirmez, bilinmeli):**
- Fiziksel iade yetkisi (stok.sevk / stok.mal_kabul) olup fatura / cari görme izni olmayan kullanıcı Faturalar listesine ulaşamaz; ayrı iadeyi
  ekrandan yapamaz (sunucu ucu izin verir). Depo personeli iade yapacaksa fatura listesini görebilen biri yapar — ya da ayrı ekran (karar değil, iş).
- Tutar görme izni olmayan faturacı paneli açar, miktarları görür, tutarlar «gizli» (0 değil; e1-ekran E-12); önizleme / hazırlama sunucuda
  fiyat görme gerektirdiğinden yapamaz.

**Kapsam dışı / ölçülmedi:**
- Ödeme satırı fikstürde yok: ölçülen, düzeltme dışı bütün cari satırlarının değişmediği ve M9'un ödeme / eşleştirme yazmadığıdır.
- Resmi / Muhasebe defterli düzeltme ve Resmi tutarlı cari satırı ölçülmedi (bakiye işlevi M4-4 kuralını izler; "hesaplanamıyor" yolu ölçülmedi).
- Tahsisli mala alış iadesi engeli (M2838, ayrılmış mal) kodda var, ölçülmedi.
- Alış düzeltmesinin EKRAN zinciri (hazırlayan ≠ onaylayan) ve döviz faturanın ekranı ölçülmedi; ikisi sunucuda ölçüldü (e1.js E1-10a–c alış, E1-7 USD).
- Yazdırma / PDF: düzeltme belgesinin çıktısı YOK (ekranda liste; yazdırma ayrı iş).
- Cari kartı ekstresinde düzeltme satırı sıradan Alacak / Borç satırı olarak görünür (`kaynak` fatura_duzeltme); ekstrede ayrı gösterim ölçülmedi.

## 7. Sonuç (17 Aralık; YALNIZ YEREL)

Ölçüm yeri: app dalı `claude/model2-yerel`, istemci 1.744.942 (yayınlanmadı; HTML commit'lenmedi; surum.json / main / canlı YOK).
Her sınama kendi taze `kur.sh` tabanını kurar (M9 §4b-5 dahil, 101 adım rc=0).

| Sınama | Sonuç | Ne ölçer |
|---|---|---|
| `test/temiz-kurulum/e1.js` | 43 / 0 | sunucu: yetki, yük (tutar istemciden gelmez), tarih, bekleyen kaynak, kısmi / tam, önceki kesin düzeltmeler, bayat, iptal, eşzamanlı onay, sabit kaynak değerleri, USD, yuvarlama, ayrı / birlikte iade (atomik), yeniden faturalama kapalı, pasif varyant, okuma maskesi, kapalı iç yardımcılar, M2840 korumaları, belirsiz sonuç, kaynak + eski cari değişmedi, denetimler, geri alma durur |
| `test/temiz-kurulum/e1-ekran.js` | 16 / 0 | Chromium + gerçek-pg-köprü: satış faturası → Düzelt / iade → kısmi önizleme (bakiye 5.500 → 4.125) → hazırla (bekleyen) → onay (tek Alacak 1.375, belge tarihi) → ayrı fiziksel iade (GIR, cari değişmez) → tam önizleme (4.125 → 0) → hazırla → iptal (neden) → yeniden tam → onay (net 0); fiyatsız faturacıda tutar «gizli»; sayfa hatası yok; D1–D8 0 |
| `test/temiz-kurulum/m9-geri-al.sh` | 3 / 0 | geri alma → M8 sonrası hâl (işlev / kısıt md5 aynı) → yeniden kurulum |
| Gerileme (aynı turda) | dar-yetki 17/0, k208 7/0, f8 81/0, sina 45/0, a5 73/0, f8-ekran 27/0, a5-ekran 17/0, m8-geri-al 3/0, a5-geri-al 4/0, a6-karsilastir 5/0; sema-kaynak 1416 AYNI, kısıt farkı 0; birleşik A1–A4 takımları hepsi rc=0 (a1 184/184/182, a2 88 + Ş 20, a3 260, a4 119; 0 hata) | |

Koşu sırasında bulunan ve düzeltilenler: istemci önizleme anahtarı gerekçeyi kapsıyordu (§6); `sina` K-3 kurulum izi listesine `stk2_m9_yedek`
eklendi (M9'un gövde / kısıt yedeği, iş verisi değil); e1 çıktısında yerel dosya yolu maskelendi. İlk koşudaki a5-ekran 15/2 sınama paketi
eski sürümle (1.744.941) derlendiği içindi (sürüm kapısı AT001); paket yeniden derlenince 17/0.

**Durum:** E-1 YALNIZ YERELDE uygulandı ve ölçüldü; kabul kullanıcının. Canlıda / yayında YOK — gerçek kullanımda hatalı kesin fatura bugün de
düzeltilemez (241 §10.6 engeli canlı için açık). Ölçülmeyenler §6'da. Resmî e-fatura / e-arşiv iade-iptal entegrasyonu değildir.
