# 243 — Dilim 8: alış / satış faturası kapsamı (17 Aralık 2026; YALNIZ YEREL)

Bağlam: temiz kurulum D1 ile başlar (K-T1). D1'de mal kabulü ve satış sevki cari yazmaz (K-5-2, 220 S2); eski `fis_kes` stok yolu M2003 ile
kapalıdır. Bu yüzden ürünlü alış / satış bugün **cariye hiçbir yoldan işlenemiyor** (241 Z-8, P-3: `sina.js` "fatura işlevi yok"). Dilim 8
zorunludur. Bu belge mevcut kararları kurala bağlar; kararları yeniden açmaz. Yeni karar gereken yerler §6'da ayrı listelidir.

Altyapı hazır: bağ defteri `stk2_s3_bag` (M4-5; tür `satis_faturasi` / `alis_faturasi`, `birlikte` / `sonradan`, `bekleyen` / `kesin` /
`cozuldu`), `stk2_s3_bagla`, `stk2_s3_bag_kesinlestir`, `stk2_s3_bag_coz`, `stk2_s3_kalan` (satırın faturalanmamış miktarı), grup kapısı
`stk2_mali_grup_kapi`, grup istek defteri `stk2_s3_grup_istek`. A5 sevk satırı (`stk2_sevk_satir_v.faturalanabilir`) bu defterden okur.

## 1. Kararlar → kurallar

| Karar | Kural (dilim 8'de) |
|---|---|
| K-5-3 | Satış faturası iki girişli: **A1 birlikte** (sevk + fatura aynı işlem, tek `islem_grubu`, kapı zorunlu) ve **D1 sonradan** (kesin irsaliye satırlarına bağ; kısmi faturalama, çok irsaliye tek faturada). Σ faturalanan ≤ sevk satırı. Sonradan faturada yeni stok hareketi YOK. |
| K-5-2 | **D2 alış faturası** ayrı mali belge; mal kabul (ALG) satırlarına kimlikle bağlanır; ikinci stok girişi yok; Σ faturalanan (kesin + bekleyen) ≤ kabul miktarı (MB-8). |
| S1 (220) | Alış faturası cariye **yalnız muhasebe onayı izniyle** kesin yazılır; onay bekleyen fatura kesin bakiyeye katılmaz. Satış faturası onay istemez (237 §2 A1). |
| K-5-1 | Peşin tahsilat ayrı belge (makbuz); aynı işlemde seçilirse gruba girer, stok satırına bağlanmaz. |
| K-5-4 | Kesin faturaya bağlı sevk sıradan geri almayla iptal edilmez (A5 M2529 kalıbı); fiziksel iade ve mali düzeltme ayrı bağlı belgelerle. |
| K-5-5 | Fatura cariye **bir kez** yansır; yetkili kullanıcının cari kartı / ekstre / bakiyesinde görünür. Cari dışı borç yok. |
| Z-8 fiyat kuralı (17 Aralık) | Fiyatı görmeyen kullanıcı fiziksel işlemi yapar; **fiyat gerektiren mali belgede fiyatı sunucu kaynak kalemden alır**, istemci gizli fiyat göndermez ve yanıttan öğrenmez; fiyat gerçekten yoksa belge **fiyatsız kesinleşmez** (sessiz sıfır yok; eski `fisYaz` `birimFiyat || 0` davranışı yeni yazıcıya taşınmaz). |
| 237 §2 B | Bağımsız mali belge (tahsilat, ödeme, gider …) stok satırına bağlanamaz (M2504) — fatura yazıcısı bu ayrımı kullanır. |
| K-T3 | Eski yola (081 / `fis_kes`) sunucu fiyat doldurma yazılmaz. |

## 2. Veri (öneri — seçim)

- `stk2_fatura` (başlık): `id`, `no` (sunucu numarası; seri ayrı §6 K-8-5), `tur` (`satis` / `alis`), `cari_id`, `durum`
  (`bekleyen` yalnız alışta / `kesin` / `iptal`), `islem_grubu`, `para_birimi`, `kur`, `tarih`, belge bilgisi (karşı tarafın fatura no'su
  — alışta), iz sütunları (`olusturan`, `onaylayan`, zamanlar).
- `stk2_fatura_satir`: `fatura_id`, `satir_no`, kaynak (`stok_hareket_id` — sevk / kabul satırı; bağ `stk2_s3_bag`'de), `kalem_id`
  (sipariş kalemi — fiyatın kaynağı), `miktar` (ana birim), `birim_fiyat`, `kdv_orani`, `matrah`, `kdv_tutari` — **tutarlar sunucuda hesaplanır**.
- Cari kaydı: A4 hakediş kalıbı (`stk2_a4o_fis_yaz`): `stk_fis` (aile `para`) + `car_hareket` tek satır (fatura toplamı), `ek` fatura
  kimliğiyle. Mevcut cari ekranları bu tabloları okuduğu için K-5-5 ek okuma yolu istemez. Gizlilik: M7b1 cari / fiş tutarı maskesi
  aynen uygulanır (yeni istisna yok — b3a / S-3 gevşetilmez).
- Fatura tabloları ve görünümleri tutar taşır → okuma, cari tutar görme izni + satış / alış fiyat görme izniyle (M7 kalıbı); izin yoksa
  tutar sütunları maskeli (sıfır değil, "gizli").

## 3. İşlevler (öneri)

| İşlev | Ne yapar | Yetki |
|---|---|---|
| `stk2_satis_faturasi_yaz` | D1: kesin sevk satırlarından (kısmi) fatura; fiyat kaynak kalemden; bağ `sonradan` + `kesin`; cari tek satır | yeni `fatura.satis` (§6 K-8-6) + satış fiyatı görme |
| `stk2_sevk_yaz` genişletmesi ya da `stk2_sevk_faturali_yaz` | A1: sevk + fatura aynı işlem, `islem_grubu`, kapı | `stok.sevk` + fatura yetkisi |
| `stk2_alis_faturasi_yaz` | D2: kabul satırlarından fatura `bekleyen`; bağ `bekleyen` (Σ'ya sayılır) | `fatura.alis` |
| `stk2_alis_faturasi_onayla` | S1: bekleyen → kesin; bağ kesinleşir; cari satırı yazılır | S1 "muhasebe onayı" — kodda bugün yalnız hakediş için `hakedis.onayla` var; alış faturası onayının adı K-8-6 |
| `stk2_fatura_iptal` | yalnız bekleyen alış faturası ve (§6 K-8-4'e göre) kesin fatura | ilgili silme yetkisi |
| görünümler | fatura listesi / satırlar / "faturalanmayı bekliyor" (sevk ve kabul satırı) | §2 okuma kuralı |

Hepsi istek kimlikli (`stk2_istek` / `stk2_s3_grup_istek` kalıbı), belirsiz sonuç istemcide önce kaydedilir (`gonder` yolu).

## 4. Fiyat, KDV, kur — sunucu hesabı

- Satış: birim fiyat = sevk satırının bağlı olduğu satış kaleminin `siparis_kalemleri.fiyat`'ı (M7b2 korumalı sütun; okuma sunucuda
  security definer). Alış: kabul satırının bağlı olduğu alış kaleminin fiyatı. Kalem bağı A2 / A5 eşlemesinden (`stk2_kalem_esleme`).
- Fiyat yoksa (null) belge kesinleşmez: ret + hangi satır (fiyat değeri iletiye yazılmaz).
- Birim dönüşümü: fiyat kalemin biriminde; fatura miktarı ana birimde → `katsayi` eşlemeden.
- KDV oranı ve kur kaynağı §6'da (karar).

## 5. Kapsam dışı (bu dilimde)

- E-fatura / e-arşiv entegrasyonu (dışarıya veri gönderen servis — 7a kuralı gereği önerilmez).
- Satış iadesi faturası ve fiziksel iade girişi (K-5-4'ün iade belgesi) — ayrı adım; bu dilimde yalnız "kesin faturalı sevk geri alınamaz" ölçülür.
- Eski `faturalar` listesi (lst_kayit; 7b-3) — yeni faturayla karıştırılmaz; eski liste salt okur kalır.
- İskonto / satır dışı masraf (§6 K-8-7'ye göre).

## 6. Kararlar (kullanıcı, 17 Aralık — öneriler aşağıdaki netleştirmelerle kabul edildi)

| Kod | Karar | Uygulamadaki kural |
|---|---|---|
| K-8-1 | Fatura ekranında fiyat girilmez; sunucu kaynak kalemden alır. Eksik fiyat faturayı durdurur. Kısmen faturalanmış kalemin fiyatı sonradan değişirse eski kesin fatura değişmez; her faturada kullanılan fiyat sabitlenir. Açık 0 fiyatı eksik fiyatla karıştırılmaz. | Yükte `fiyat` → açık ret. Kalem fiyatı `null` → ret; `0` → geçerli, faturaya 0 olarak sabitlenir. Fatura satırı `birim_fiyat`'ı yazım anında kopyalar (kalem fiyatına bakan türetilmiş alan değil). |
| K-8-2 | Kalemdeki KDV, yoksa ürünün KDV'si; ikisi de yoksa ret. %0 geçerli orandır. Önizlemede oran ve kaynağı gösterilir; kesinleştirmede bayatlık denetlenir. | Satırda `kdv_orani` + `kdv_kaynak` (`kalem` / `urun`). Önizleme her satır için oran, kaynak ve kaynak izini (kalem fiyatı, oran) döndürür; yazım bu izi yükte geri ister, değiştiyse ret (bayat önizleme). |
| K-8-3 | Tek para birimi. TRY'de kur 1; dövizde pozitif kur zorunlu. Kurun tarihi ve kullanılan değer faturaya sabitlenir. Hesap ve yuvarlama sunucuda. | Faturada `para_birimi`, `kur`, `kur_tarihi`; TRY'de yükteki kur 1 dışıysa ret; dövizde kur > 0 ve tarih zorunlu. Satır tutarları ve cari TRY karşılığı sunucuda 2 haneye yuvarlanır. |
| K-8-4 | Kesin faturayı sıradan iptal/silme değiştirmez; mali düzeltme yolu açık iş olarak kalır. | Kesin fatura için iptal işlevi yok (M2509 kalıbı); yalnız bekleyen alış faturası iptal edilir. Mali düzeltme belgesi açık iş. |
| K-8-5 | Numaralar uygulamanın İÇ belge numarasıdır; alışta tedarikçinin belge numarası ayrıca tutulur. Resmî e-fatura numarasıyla karıştırılmaz. | `no` = `SF-`/`AF-` + yıl + sıra (iç). Alışta `tedarikci_belge_no` zorunlu, aynı cari için tekil (iptal edilmiş hariç). Ekranda ve yazdırmada "iç belge no" diye adlandırılır. |
| K-8-6 | Ayrı yetki adları uygun; mevcut belge ve tutar görme koşulları korunur. | `fatura.satis`, `fatura.alis`, `fatura.alis_onay`. Ek olarak kalemin fiyatını görme izni (M7b2: satış/alış fiyat görme) aranır; tutar sütunları M7 maskesiyle okunur. |
| K-8-7 | Bu dilimde ayrı iskonto ve masraf yok. Böyle alanlar yükte gelirse sessizce yok sayılmaz, açıkça reddedilir. | Yük anahtarları kapalı listeyle denetlenir; bilinmeyen her anahtar (iskonto, masraf, fiyat, tutar …) adıyla ret. |

**Resmî e-fatura ayrımı (kullanıcı):** bu dilimdeki fatura, uygulamanın iç mali kaydıdır (cari + stok bağı). Resmî e-fatura / e-arşiv
entegrasyonunun yapıldığı ya da tamamlandığı anlamına GELMEZ; o entegrasyon kapsam dışıdır (§5) ve hiçbir kabul kaydı bunu iddia etmez.

## 7. Sınama ölçütleri (yerel; taze zincir üstünde, oturumlu)

| No | Ölçüt |
|---|---|
| F8-1 | D1 kısmi satış faturası: Σ faturalanan ≤ sevk; ikinci fatura kalanı aşamaz; çok irsaliye tek fatura; yeni stok hareketi yok |
| F8-2 | A1 birlikte: sevk + fatura tek işlem; biri reddedilirse hiçbiri yazılmaz; aynı istek tekrarında tek kayıt |
| F8-3 | Fiyat sunucudan: yükte fiyat alanı reddedilir; fiyatsız kalem → ret; fiyatı görmeyen kullanıcı faturayı kesemez ama sevk eder |
| F8-4 | D2 alış: bekleyen fatura Σ'ya sayılır, cariye yazılmaz; onaysız kullanıcı onaylayamaz; onayla cari tek satır |
| F8-5 | Cari tek kayıt: fatura başına bir `car_hareket`; tutar sunucu hesabı (matrah + KDV, kur); gizlilikte maskeli |
| F8-6 | Kesin faturalı sevk geri alınamaz (M2529 kalıbı); bekleyen alış faturalı kabul satırı geri alınamaz (237 §7 açık maddesi) |
| F8-7 | Yarışma: aynı satıra iki eşzamanlı fatura kalanı aşmaz |
| F8-8 | Denetim görünümleri temiz (`stk2_s3_denetim_v`, `stk2_denetim_v`); dar kullanıcı iç işlevle aşamaz (dar-yetki kalıbı) |
| F8-9 | Ekran: fiyat görmeyen kullanıcıyla sevk + "faturalanmayı bekliyor"; yetkiliyle kısmi fatura; yazdırma; regresyon 285 AYNI |

## 8. Sıra

1. §6 kararları — verildi (17 Aralık). 2. Sunucu paketi `M8-fatura.sql` + geri alma + sınama (F8-1…F8-8). 3. Ekran + F8-9. 4. Zincire ekleme
(kur.sh §4b'den sonra), sina / dar-yetki yeniden. 208 eşdeğeri (241 A-2) dilim 8'den bağımsız açık iştir.

## 9. Uygulama sonucu — sunucu (17 Aralık; YALNIZ YEREL, app dalı `claude/model2-yerel`)

Durum: **D1 satış faturası + D2 alış faturası (bekleyen / onay / bekleyen iptal) sunucu paketi yerelde ölçüldü. Kabul kullanıcının.**
Bu, resmî e-fatura / e-arşiv entegrasyonunun yapıldığı ya da tamamlandığı anlamına GELMEZ; fatura uygulamanın iç mali kaydıdır.

Paket: `stok-v2/model2/M8-fatura.sql` (+ `M8-fatura-geri-al.sql`), zincirde M5'ten sonra, sıkılaştırmadan önce (`kur.sh` §4b-2).
Hata kodları M2800–M2813. Tablolar `stk2_fatura`, `stk2_fatura_satir` (fiyat, KDV oranı + kaynağı, tutarlar yazımda sabit), `stk2_fatura_sayac`.
Açık uçlar: `stk2_fatura_onizle`, `stk2_satis_faturasi_yaz`, `stk2_alis_faturasi_yaz`, `stk2_alis_faturasi_onayla`, `stk2_alis_faturasi_iptal`;
görünümler `stk2_fatura_v`, `stk2_fatura_satir_v`, `stk2_kabul_faturalanacak_v` (tutar maskeli), denetim `stk2_m8_denetim_v` (F1–F6).

| Ölçüm (taze kur.sh) | Sonuç | Kanıt |
|---|---|---|
| `f8.js` F8-1, F8-3 … F8-8 + K-8-1…7 maddeleri | **60 geçti / 0 kaldı** | `test/temiz-kurulum/cikti/f8.txt` |
| `m8-geri-al.sh` (kayıt varken durur; geri alınca şema M8'siz zincirle birebir; yeniden kurulunca ilk kurulumla birebir) | 3/0 | `cikti/m8-geri-al.txt` |
| `sina.js` (P-3 artık "fatura işlevleri kurulu"; davranış f8'de) | 45/0 | `cikti/sina.txt` |
| `dar-yetki.js` (iç işlev 281 → 288, hepsi dar kullanıcıya 42501; yazan açık uç 86 → 88, dar kabul 0) | 7/0 (D-7 açık) | `cikti/dar-yetki.txt` |
| `a5.js` (M8 sonrası A5 değişmedi) | 73/0 | `cikti/a5.txt` |

Kararların ölçülen karşılığı (f8.txt madde kodlarıyla): K-8-1 yükte fiyat → ret (F8-3c); eksik fiyat → M2804 (F8-3e); açık 0 fiyat geçerli,
0 olarak sabit (F8-1a); fiyat sonradan değişince eski kesin fatura ve cari satırı aynı kalır, yeni önizleme yeni fiyatla (F8-K1b).
K-8-2 kalem %10 (kalem) · ürün %20 (ürün) · %0 geçerli (F8-1a); ikisi de yok → M2805, kalemde bozuk oran → M2805 (ürüne düşülmez)
(F8-K2a/b); önizleme izi zorunlu ve fiyat / oran değişince bayat → M2810 (F8-1b, F8-K1a, F8-K2c); alış onayında kaynak değiştiyse onay reddi
(F8-4j). K-8-3 USD'de kur / kur tarihi zorunlu, TRY'de 1 dışı kur ret, TRY karşılığı sunucuda (F8-K3a–c). K-8-4 kesin faturanın para fişi
`fis_iptal` / `fis_iptal_toplu` (Yönetici) ve oturumsuz iptal / tutar / silmeyle değişmez; kesin alış faturası iptal edilemez; kesin faturalı
sevk ve faturalı kabul geri alınamaz (F8-K4a–d, F8-4i, F8-6a/b). K-8-5 iç numara `SF-/AF-yıl-sıra`; tedarikçi belge no zorunlu ve aynı caride
tekil (iptal edilen hariç) (F8-4b/d/l). K-8-6 fatura izni + kalemin fiyat görme izni; **mevcut b2 cari yazma koşulu (muhasebe / fişler / cari /
sipariş kaydetme) gevşetilmedi — fatura kesen ona da takılır** (F8-K6a); okuma: cari görüntüleyen belgeyi görür, tutar yalnız cari + tür
fiyat görme izniyle, gizlide NULL + `tutar_gizli` (F8-5a–e); cari satırının tutarı mevcut M7b1 sütun hakkıyla kapalı (F8-5f). K-8-7
iskonto / masraf adıyla ret (F8-3d).

Seçimler (kararı yok; kullanıcı değiştirebilir): cari satırı fatura para biriminde, TRY karşılığı ekte; para birimi eşlemesi ₺/TL/boş → TRY,
$ → USD, € → EUR; fatura tarihi verilmezse bugün, gelecek tarih ret; defter yükte zorunlu; satır matrahı = round(miktar × fiyat / katsayı, 2),
KDV satır başına yuvarlanır; bağ defterine fatura tablosuna yabancı anahtar eklenmedi (denetim F2/F4 tutarlılığı ölçer); onaylayan, faturayı
yazanla aynı kişi olabilir (iki izni birlikte taşıyorsa).

Yapılmayan / açık (o günkü durum; §10'da kapananlar işaretli): ~~F8-2 A1 birlikte~~; ~~F8-9 ekran~~; ~~yazdırma çıktısı~~; mali düzeltme /
iade faturası (K-8-4 açık iş); resmî e-fatura (kapsam dışı). 208 eşdeğeri, A1/A2 uyumsuzlukları, 184 sütun ve D-7 (241 §10.5 YÖ-1…4) açık.

## 10. Uçtan uca sonuç — faturalı sevk, ekranlar, gerçek ekran ölçümü (17 Aralık; YALNIZ YEREL, app sürümü 1.744.941)

Durum: **Dilim 8 sunucu + istemci + gerçek ekran zinciri yerelde ölçüldü. Kabul kullanıcının.** Fatura uygulamanın İÇ mali belgesidir;
resmî e-fatura / e-arşiv entegrasyonu yapılmadı ve bu sonuç onun tamamlandığı anlamına gelmez. **Mali düzeltme / iade faturası YOK:**
kesin fatura (satış ya da onaylı alış) ekrandan ve sunucudan değiştirilemez / iptal edilemez; ekranda bu sınır her fatura sekmesinde ve
kesin faturanın satırında yazılı (`STK2_FATURA_SINIR_NOTU`, `data-stk2-fl-kesin-not`), çıktının altında da basılı.

Kullanıcı talimatı (17 Aralık) → karşılığı:

| Talimat | Uygulama | Ölçüm |
|---|---|---|
| Seçilirse sevk + fatura aynı sunucu işleminde; biri reddedilirse hiçbiri | `stk2_sevk_faturali_yaz`: `stk2_sevk_yaz` aynı işlemde çağrılır (SEV fişi işlem grubuyla açılır — `stk2_a2_fis_ac` kancası), fatura bağı `birlikte` (S-3 grup kapısı) | F8-2c/g/h/i/l; ekran E-11/E-12 |
| Faturasız sevk ve sonradan fatura korunur | Sevk ekranında seçenek kapalıyken eski yol; Faturalar › Satış faturası sevk satırlarından | F8-2j; ekran E-1, E-3…E-8 |
| Tekrar gönderim / eşzamanlılıkta aynı miktar iki kez işlenmez | istek defteri (aynı istek → aynı sonuç, farklı içerik M2013); kalem kilidi + kalan (M2521), hareket kilidi + kalan (M2505); birlikte faturalanan satır sonradan faturalanamaz | F8-2d/e/f/k, F8-7 |
| Önizlemede fiyat, KDV, kur, tarih, defter, toplam açık; gizli ≠ 0 | `stk2_fatura_onizle` başlık + satır (fiyat, oran, kaynak) + toplamlar; liste / ayrıntı / çıktı `null` → «gizli» | ekran E-4, E-7, E-11, E-15 |
| Sipariş → sevk → kısmi → kalan → cari ekstre / bakiye | Faturaci ekranı; Cari kartı (Ali) | ekran E-1…E-6, E-14, E-16, E-17 |
| Mal kabul → bekleyen → onay; cari kayıt bir kez | Kabulcu siparişli kabul; AlisFat hazırla / iptal / onayla | ekran A-1…A-7; E-14 |

Seçimler (kullanıcının 17 Aralık tercihleriyle):
- **Cari satırı belge para biriminde** — kabul ÖLÇÜLEREK verildi: USD faturası (48 USD, kur 35,5) ekstrede `48 $` satırı olarak, koşan bakiye
  para birimi başına ayrı (TRY 1.375 → 4.500 → 4.860; USD 48), kart başlığında «+48 $ · +4.860 ₺» (toplanmadı, TRY'ye çevrilmedi) = sunucu
  `cari_bakiye_oku` {TRY 4860, USD 48} (E-16, E-17). Alışta −2.400 ₺ BORÇ = sunucu (A-7). Kur ve TRY karşılığı cari satırının `ek`'inde.
- **Tarih**: boş → bugün (İstanbul), gelecek tarih ret; **kur tarihi belge tarihinden ayrı sütun** (E-7: belge 16.12, kur 15.12).
- **Defter zorunlu** (önizleme düğmesi defter seçilmeden kapalı; sunucu da ister — K3g).
- **KDV satır başına yuvarlanır; belge toplamı yuvarlanmış satırların toplamı** (F8-R: 2 × 0,005 → 0,02; belgeden yuvarlansa 0,01 olurdu).
- **Hazırlayan kendi alış faturasını onaylayabilir** (iki izin birlikte); hazırlayan / onaylayan / iptal eden ayrı sütun + zaman (F8-4m, A-5).
- **Sıfır toplamlı belge** (açık 0 fiyat): fatura kesin + stok bağı yazılır; para fişi ve cari satırı YAZILMAZ; ekranda «cari hareketi yok»
  (F8-Z1/Z2, E-8, E-9; denetim F7 bunun tersini yakalar).

Ölçülen sınır (seçim değil, PostgreSQL davranışı): faturalı sevkte sevk yazıldıktan SONRA cari yazma koşulu (b2) reddederse her şey geri alınır
ama SEV sıra numarası tüketilir (dizi işlemle geri alınmaz) — F8-2l. Önlem: fatura yarısının bütün denetimleri (fiyat, KDV, kur, iz) sevk
yazılmadan ÖNCE çalışır, numara yalnız b2 gibi geç koşullarda boşa gider. Sıra numarasında boşluk «kayıt silindi» anlamına gelmez.

Ekran sırasında bulunan ve düzeltilen hata (dilim 8 dışı, A2): **Mal kabul › siparişli kabulün sipariş ve cari listesi temiz kurulumda
boştu** — liste `siparisler.olusturma` ile sıralanıyordu; bu sütun temiz kurulum şemasında yok (241 YÖ-3 sınıfı: canlı şemanın kaynağı
depoda yok), istek 400 dönüyor ve `Promise.all` cari listesini de düşürüyordu. Sıralama `tarih` sütununa çekildi (iki şemada da var);
A2 ekran sınaması `a2e-ekran.js` 41/0 (den210y tabanı), f8-ekran A-1 geçti. Temiz şemada `siparisler.olusturma`'nın eksik olması YÖ-3
listesine bulgu olarak eklenmeli (canlıda var mı — ölçülmedi; depodaki `test/sb/tohum-veri.sql` dökümünde sütun var).

| Ölçüm (taze kur.sh, 17 Aralık) | Sonuç | Kanıt |
|---|---|---|
| `f8.js` (F8-1…F8-8, F8-2 birlikte a–m, F8-Z, F8-R, F8-4m, F8-5g, K-8) | **81 / 0** | `test/temiz-kurulum/cikti/f8.txt` |
| `f8-ekran.js` (gerçek-pg-köprü + Chromium; 7 kullanıcı; satış + alış zinciri, cari ekstre / bakiye) | **27 / 0** | `cikti/f8-ekran.txt` |
| `m8-geri-al.sh` | 3 / 0 | `cikti/m8-geri-al.txt` |
| `sina.js` | 45 / 0 | `cikti/sina.txt` |
| `dar-yetki.js` (iç işlev 292, hepsi 42501; yazan açık uç 89, dar kabul 0) | 7 / 0 (D-7 AÇIK) | `cikti/dar-yetki.txt` |
| `a5.js`, `a5-ekran.js` | 73 / 0, 17 / 0 | `cikti/a5.txt`, `cikti/a5-ekran.txt` |
| `a2e-ekran.js` (Mal kabul düzeltmesi sonrası, den210y) | 41 / 0 | koşu günlüğü (çıktı dosyası yazmaz) |
| Tarayıcı senaryoları (287) | 285 AYNI; 2'sinin altın dosyası yok (`recete-kopya-sira-cari`, `yedek-fis-kilidi` — kendi denetimli, hata yok) | yerel koşu |
| `yap.sh` (tüm denetimler) | temiz | 1.744.941 |

**Dilim 8 sonrası (17 Aralık, 5. tur):** D-7 ve 208 eşdeğeri yerelde kapandı (241 §10.5 YÖ-4 / YÖ-1; kur.sh §4b-3 / §4b-4; dar-yetki 16/0,
k208 7/0). Bu iki paket zincire girdikten sonra dilim 8 sınamaları yeniden koşuldu (sonuç 241 §10.5 ve DEVAM-NOTU). **Kullanım sınırı
görünür kalır: mali düzeltme / iade faturası YOK** — kesin fatura değişmez; hatalı kesin fatura için bugün yol yok (ekranda ve çıktıda yazılı).

Açık kalanlar: mali düzeltme / iade faturası (K-8-4); resmî e-fatura (kapsam dışı);
A1/A2 uyumsuzlukları (YÖ-2); 184 sütun + `siparisler.olusturma` (YÖ-3). Canlı, main, yayın ve veri silme kapsam dışı.

**Güncelleme (17 Aralık, 7. tur):** K-8-4 açığı için E-1 yolu YEREL dalda eklendi ve ölçüldü — 244 (M9: ayrı düzeltme belgesi + ters cari satırı,
ayrı / birlikte fiziksel iade; istemci 1.744.942 adayı). Kesin fatura yine değişmez. Canlıda / yayında yok; kabul kullanıcının.
