# A4 dilim 5 — S-3 tam bütünlüğü: ortak sunucu altyapısı (YALNIZ YEREL) — ALTYAPI SINAMASI raporu

Tarih: 15 Aralık 2026. Dal: `claude/model2-yerel`. Kapsam belgesi: wplan `stok-v2/tasarim/237-A4-5-S3-BUTUNLUK-KAPSAMI.md` (2. sürüm, 3321663e).

**Bu bir ALTYAPI SINAMASIDIR.** Gerçek satış sevkiyatı (A5) ve gerçek satış / alış faturası yazıcısı (dilim 8) yoktur; onların
yerine sınama dosyasının kendi kurduğu sınama yazıcıları kullanıldı. Gerçek satış / fatura bütünlüğü A5 ve 8. dilimde ayrıca
ölçülecek. Canlıya, main'e, yayına, ücret taşımaya geçilmedi. 6–8. dilimlere ve A5'e başlanmadı. Hiçbir ekran yazılmadı.

## 1. Teslim edilenler

| Dosya | md5 | Ne |
|---|---|---|
| `stok-v2/model2/M4-5-s3-butunluk.sql` (504 satır) | `663d0220…` | Kurulum paketi (tek işlem). Önkoşul: M4-4 kurulu ve stk2 işlev parmak izi `0804273908275a4a110e88861a2697e9` |
| `stok-v2/model2/M4-5-s3-butunluk-geri-al.sql` (45 satır) | `654ffbbc…` | Geri alma: kayıt varsa yapılmaz; sonra parmak izi M4-4'e döndüğünü doğrular |
| `test/model2/a4s3-sinama.js` (736 satır) | `8e79e6a4…` | Altyapı sınaması (11 grup) + sınama yazıcıları (yalnız bu dosyada) |
| `test/model2/cikti/a4s3-sinama.txt`, `a4s3-sinama-den210.txt` | — | İki şablonda tam çıktı |
| `test/model2/cikti/a3-sinama-m45.txt`, `a4d-sinama-m45.txt` | — | M4-5 kuruluyken regresyon çıktıları |
| `test/model2/a3-sinama.js`, `a4d-sinama.js` | — | Yalnız regresyon anahtarı eklendi (`A3_M45=1`, `A4_M45=1`); öntanımlı davranış aynı |

**Paketin içeriği** (hiçbir mevcut yazıcının gövdesi değişmedi — 5-K-1d parmak izi ölçümü):

1. `stk2_s3_bag` — mali satır ↔ stok satırı bağı. Yalnız `satis_faturasi` / `alis_faturasi` (öteki her tür M2504). `birlikte`
   (aynı işlem, aynı grup, aynı kullanıcı; `stk2_mali_grup_kapi` burada çağrılır) / `sonradan` (önceki işlemde kesinleşmiş satır;
   kapı yok; aynı işlemdeki satıra M2508). Durum `bekleyen` → `kesin` / `cozuldu`; kesin bağ çözülmez (M2509). Miktar tekilliği:
   Σ etkin bağ + Σ etkin iade ≤ |satır| (M2505), satır kilidiyle.
2. `stk2_s3_iade_bag` — kaynağa bağlı iade: aynı işlemde yazılan GİR satırı → önceki ÇIK satırı, aynı varyant, iade ≤ faturalanmamış
   kalan (M2511).
3. `stk2_s3_grup_istek` — birlikte yazan yazıcının BÜTÜN işlemi için tekrar gönderim anahtarı (aynı istek + içerik + kullanıcı →
   kayıtlı sonuç; aksi M2513).
4. `stk2_s3_hareket_koru` — `stk2_hareket` iptal tetikleyicisi: kesin bağ M2501, bekleyen bağ M2502, etkin iade M2503; iade satırı geri
   alınınca iade bağı çözülür. Bütün geri alma yolları satırı iptal ettiği için koruma yoldan bağımsızdır (5-G-2).
5. `stk2_s3_bekleyen_coz_fis` — fişin bekleyen bağlarını aynı işlemde çözer, etkilenen mali belgeleri döndürür (yeniden inceleme).
6. `stk2_s3_denetim_v` — MB-7: dokuz bozulma türü adıyla.
7. Erişim: RLS açık, ilke yok; tablolar / görünüm / bütün `stk2_s3_` işlevleri anon / authenticated / service_role'e kapalı; pakette
   `grant` yok.

Hata kodu aralığı M2500–M2513 (önceden M25xx yoktu).

## 2. Sınama yazıcıları neden kurulum paketinde değil (kullanıcı şartı)

`sinama5` şeması, `sinama5.mali_belge` tablosu ve beş yazıcı (`sevk_fatura_yaz`, `mali_yari_yaz`, `sonradan_fatura`, `iade_yaz`,
`bekleyen_coz_geri_al`) + yarış yardımcısı `olarak` YALNIZ `a4s3-sinama.js` içinde, her kopyada sınama başında kurulur. Çağırabilen tek
rol sınamanın NOLOGIN rolü `sinama5_rol`. Ölçüldü: 5-K-3a (anon / authenticated / service_role'ün şemaya ve işlevlere hakkı yok),
5-K-3b (authenticated ile çağrı 42501), 5-K-3c (kurulum ve geri alma dosyalarında `sinama5` geçmiyor, `grant` yok).
`sinama5.mali_belge` bir mali belge tablosunun YERİNE GEÇER; `car_hareket` yazılmadı (gerçek cari yazımı dilim 8).

## 3. Sonuçlar

| Koşu | Şablon | Sonuç |
|---|---|---|
| `a4s3-sinama.js` (K,A,S,Y,T,E,B,D,G,M,H) | den210_208 | **99 ✓ / 0 ✗** (37 sn) — altyapı sınaması |
| `a4s3-sinama.js` aynı | den210 | **99 ✓ / 0 ✗** (40 sn) — altyapı sınaması |
| `a3-sinama.js` tam, `A3_M4=1 A3_M44=1 A3_M45=1` | den210_208 | **260 ✓ / 0 ✗ / 0 ⚠** |
| `a4d-sinama.js` tam, `A4_M45=1` | den210_208 | **95 ✓ / 0 ✗** |

Grup başına (den210_208): K 13, A 10, S 10, Y 8, T 6, E 9, B 4, D 9, G 13, M 11, H 6.

## 4. Kapsamla karşılaştırma (237 §4)

| Ölçüt | Durum | Ölçen satırlar / açık kalan |
|---|---|---|
| 5-K1 yollar A/B/C/D, B'de bağ = 0 | **Kısmen** | B türlerinin bağı 5-B-1 (8 tür, birlikte + sonradan → M2504). Statik yazıcı taraması bu turda **yeniden koşulmadı** (237 §1 envanteri geçerli); A türü gerçek yazıcı henüz yok → "kapıyı atlayan A yazıcısı = 0" A5 / dilim 8'de ölçülecek |
| 5-K2 stok tarafı reddi → hiçbir parça | **Kısmen** | Neden yok (5-A-4), varyant yok (5-A-5), stok yetkisi yok (5-Y-2), hata enjeksiyonu (5-A-9); bütün public tablolar + sınama mali tablosu önce/sonra aynı. Yetersiz stok, kapalı dönem, pasif varyant **ölçülmedi** |
| 5-K3 mali taraf reddi → stok yok, tahsilat yok | **Kısmen** | Cari yok (5-A-6), mali yetki yok (5-Y-1), fazla fatura miktarı (5-A-7), tahsilat reddi (5-A-8). Pasif cari, defter ayarı, kur **ölçülmedi** (gerçek fatura yazıcısı dilim 8) |
| 5-K4 ayrı mali yarı kapıyı aşamaz (i–vii) | **Ölçüldü** (firma hariç) | (i) 5-S-1, (ii) 5-S-2, (iii) 5-S-1/3/4, (iv) 5-S-8, (v) başka kullanıcı 5-Y-5 — başka **firma ölçülmedi** (tek firmalı fikstür), (vi) 5-K-4 / 5-K-3b, (vii) 5-S-9. Ek: stok reddinden sonra mali yarı 5-S-7, `sonradan` ile atlatma 5-S-6b |
| 5-K5 tekrar gönderim | **Ölçüldü (sınama yazıcısıyla)** | 5-T-1 (yanıt kaybı → tek fiş / fatura / tahsilat / bağ, bütün tablolar aynı), 5-T-2/3 farklı içerik, 5-Y-6 başka kullanıcı, 5-E-1 eşzamanlı. **Fark (seçim):** 237'deki "aynı istek + başka grup → M2013" yerine grup düzeyinde ayrı kod **M2513** kullanıldı; stok isteği tek başına tekrarlanırsa kapının AÇILMADIĞI 5-T-4'te ölçüldü (grup isteğinin gerekçesi) |
| 5-K6 bağ A ya da D şartını sağlar | **Kısmen** | B'ye bağ 5-B-1, iptal / olmayan satır 5-D-6, başka grup 5-S-4, yön 5-D-5. "Mal taşıyan bağsız fatura satırı ret" fatura yazıcısının kuralıdır → dilim 8 |
| 5-K7 B kapısız, tahsilat isteğe bağlı | **Ölçüldü** | Tahsilatsız sevk + fatura 5-A-3, tahsilat bağsız 5-A-2, eski yol para / Ödeme D1'de 5-B-2, M4-3 onay (5-H) ve M4-4 regresyonu (a4d 95/0) |
| 5-K8 sonradan fatura | **Ölçüldü (sınama yazıcısıyla)** | 5-D-1 (değişen yalnız bağ + mali belge; stok fişi / satır / bakiye yok), çok irsaliye 5-D-2, çift fatura 5-D-3, A + D toplamı 5-D-4, aynı çağrıda toplam 5-D-7, 5-D-8. "İkinci cari kaydı yok" gerçek cari yazımıyla dilim 8'de |
| 5-K9 kesin faturalı sevk geri alınmaz | **Ölçüldü** (bir eksik) | 5-G-1/2, eşzamanlı 5-E-3/4, faturasız sevk 5-G-8, iade 5-G-3…7. **Eşzamanlı iki geri alma bu turda ölçülmedi** (stk2_geri_al'ın kendi davranışı değişmedi) |
| 5-K10 MB-7 | **Ölçüldü** | 5-M-0 (9 tür 0), dokuz bozma türünün her biri adıyla, 5-M-10 |
| 5-K11 eşzamanlılık | **Ölçüldü** | 5-E-1…7; 14 sonuçta 40P01 = 0 (5-E-8). Kilit sırasının 208'e uyduğu kanıtlanmadı, yalnız bu yarışlarda kilitlenme görülmedi |
| 5-K12 yeni mali kayıt cari / ekstre / bakiyede bir kez | **Hakediş için ölçüldü; fatura / makbuz için ölçülmedi** | §5. Yeni fatura / makbuz cari kaydı gerçek yazıcı olmadan ölçülemez; dilim 8 kabul şartı olarak kalır |
| 5-K13 regresyon | **Kısmen** | A3 260/0 ve a4d 95/0 M4-5 kuruluyken. A1 / A2 / a4o M4-5 ile **ölçülmedi**: M4-5 M4-4 ister, bu takımların fikstürü onu kurmuyor; A1'in S-3 kuralı yerine 5-B-3 (eski grup M2003, ayrı mali yarı M2080) M4-5 kuruluyken ölçüldü |

## 5. Hakediş cari kaydı tek kez (hedefli; 5-H)

Fikstürde `cari_hareketleri` bir görünüm (`car_eski_hareketler_g` üstünde, 5-H-1). Bir hakediş onayından sonra:
`car_hareket` kimlikle 1, fişle 1; `car_eski_hareketler_g` 1; `cari_hareketleri` 1 (5-H-2). İstemcinin kendi kaynak işlevleri
(`src/200-cari-sabit.jsx` `cariDefterHareketleri` / `cariBakiyeleri`, görünüm satırları üstünde): ekstrede 1 satır, görünüm satır sayısı
0 → 1 (5-H-3); bakiye farkı −25 = −tutar, yön Alacak (5-H-4); sunucunun `stk2_a4d_bakiye` sonucu aynı (5-H-5); yeniden onay M2440,
satır sayısı değişmedi (5-H-6). Cari kartı ekranı bu turda **ölçülmedi** (istemcinin hesap işlevleri doğrudan koşuldu).

## 6. Dilim 8'e bırakılan iki konu (15 Aralık kararları) — altyapıda ne var, ne yok

1. **Kısmen faturalanmış sevk.** Altyapı: tamamı sıradan geri alınamaz (M2501, 5-G-1, yoldan bağımsız 5-G-2); faturalanmamış kısmın
   fiziksel dönüşü kaynağa bağlı iade belgesiyle (5-G-3), iade ≤ faturalanmamış kalan (M2511, 5-G-4); faturalanmış miktar ve mali kayıt
   iadede aynen (5-G-3, bağ ve belge satırı birebir). Dilim 8'de tasarlanacak: iade belgesinin ekranı, faturalanmış kısım için iade
   faturası / mali düzeltme belgesi.
2. **Onay bekleyen fatura.** Altyapı: bekleyen bağ kesin değildir — kendi kodu M2502 (M2501 değil, 5-G-9); `stk2_s3_bekleyen_coz_fis`
   aynı işlemde çözer ve belge listesini döndürür; sınama yazıcısında fatura "yeniden_incele"ye düşer, bağ silinmez (`cozuldu`, 5-G-10);
   kesin bağı da olan fişte hiçbir şey çözülmez (5-G-11); bekleyen reddedilince bağ çözülür, kesin çözülemez (5-G-12); kesinleştirme ↔
   çözme yarışı 5-E-7. Kesin faturaya ait kurallar bekleyene otomatik uygulanmadı. Dilim 8'de tasarlanacak: bekleyen faturanın durum
   modeli, "yeniden incele" akışı ve ekranı, kabulün geri alınmasının kullanıcıya gösterimi.

## 7. Seçimler (Claude'un; kullanıcı onayına açık)

- Geri alma koruması tek yerde, `stk2_hareket` tetikleyicisinde (yazıcı gövdelerine dokunmamak ve her yolu kapsamak için).
- Birlikte bağda sahiplik: fişi yazan = bağı kuran (`olusturan = auth.uid()`), M2507.
- Grup isteği ayrı tablo ve ayrı kod (M2513); stok isteği (`stk2_istek`) ile karışmasın.
- Mali belge kimliği metin; dilim 8 tablosu gelince yabancı anahtar eklenecek.
- İade yalnız ÇIK → GİR (satış iadesi). Alış iadesi (kabul → çıkış) bu turda yok; gerekirse dilim 8 / A5'te.

## 8. Bu raporun söylemedikleri

Gerçek satış / fatura bütünlüğü, A5 sevk belgesi, dilim 8 fatura yazıcısı, cari kartı ekranı, canlı uygunluğu ölçülmedi. Bu sonuçlar
"genel stok denetimi", "A3" ya da "mali düzeltme" tamamlandı anlamına gelmez.
