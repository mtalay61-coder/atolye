# A4 dilim 2 — hakediş taslağı: sunucu uygulaması, 2. tur (14 Aralık 2026; YALNIZ YEREL)

Kapsam belgesi: `stok-v2/tasarim/231-A4-2-HAKEDIS-TASLAGI-KAPSAMI.md` (dal `claude/485-gecis-plani`; 3. sürüm bu turda).

**1. tur talimatı (14 Aralık):** "Önce Ö-1'i ölç … güvenilir değilse tahminle dahil etme. … yalnız 2. dilimin sunucu uygulamasını ve
sınamalarını yerelde yap. Taslak cari veya mali fiş oluşturmasın." → 66/0 (fason akışı).

**2. tur talimatı (14 Aralık, kullanıcı):**
- "Miktar hassasiyeti kaydın sayısından çıkarılmamalı. … Birim ve miktar adımı teslimde sabitlenmeli; taslak bunu kullanmalı."
- "Ara tutarları sürekli aşağı kesmek yerine para biriminin belirlenmiş yuvarlama kuralı uygulanmalı. Son parça kalan kuruş farkını
  kapatmalı; satır çıkarma/iptal ve yeniden paylaştırmada toplam kaynak tutarı aşmamalı." "İstanbul saatine göre teslim günü uygundur."
- "Ö-1 önerisini kabul ediyoruz: çalışan için kimlikli, geçmişli ücretlendirme sınıfı kur — fason / parça başı / maaşlı bölüm. Bölüm–proses
  bağı kimlikle tutulsun. Sınıf teslim anında işçilik kaydına sabitlensin; sonraki değişiklik geçmiş teslimi değiştirmesin. Fason ve parça
  başı kayıtlar uygunluk koşullarıyla hakedişe girebilsin; maaşlı bölüm kayıtları bu hakedişe girmesin. Eski personel kayıtlarını tahminle
  sınıflandırma; açık doğrulama gereksin."
- "Önce bu sınırlı sunucu tamamlamasını ve sınamalarını raporla. Ekranlara, 3. dilime, ücret taşımaya, canlıya, main'e ve yayına geçme."

**Durum:** sunucu paketi ve sınamaları YEREL. Ekran YOK, dilim 3 (onay / cari) YOK, ücret taşıma YOK, canlı SQL / main / surum.json /
yayın YOK. Dilim 2 kabul edilmedi — karar kullanıcıda. Sınamalar ölçülen akışları destekler; parça başı hakedişin bütün kapsamının
(ekran, eski kayıtların gerçek doğrulaması, canlı bölüm verisi) tamamlandığı anlamına gelmez (§6).

## 1. 2. turda değişenler (özet)

| Konu | 1. tur | 2. tur |
|---|---|---|
| Miktar hassasiyeti | Kaydın adedinin ondalık sayısından (`scale(trim_scale(adet))`) — **yanlış varsayım** ("10" yalnız tam sayı kanıtlamaz) | Teslimde ürünün yeni stok ayarından (`urun_stok_ayar`: ana birim + `adim`, yoksa `10^-ondalik`) **birim + miktar adımı** işçilik kaydının ekine yazılır, bir daha değişmez. Miktar adımın tam katı olmalı (M2436, yuvarlanmaz; iletide en yakın iki geçerli değer). Ürün ayarı yoksa birim boş → açık doğrulama. |
| Ara parça tutarı | `trunc(miktar × birim, 2)` (sürekli aşağı kesme) | Para biriminin kuralı `stk2_a4h_para_yuvarla`: TRY = 2 ondalık, yarım yukarı (`round(·, 2)`; M4'teki kayıt tutarının kuralıyla aynı). Tanımsız para birimi → hata (sessiz varsayım yok). |
| Σ ≤ kaynak | trunc sayesinde kendiliğinden | Ara parça kalan kaynağı (kaynak − bugün etkin diğer parçalar) aşarsa **kalanla sınırlanır** (satırda ve izde `sinirlandi=true`, önizlemede görünür). Kaydı tamamlayan parça kalanı alır (kuruş farkı burada kapanır). Hesap her eklemede kayıt kilidi altında yeniden yapılır; çıkarma / iptal toplamı yalnız azaltır. |
| Çalışan türü | Yalnız `usta_rol='fason'`; personel her zaman M2431 | Kimlikli, geçmişli ücretlendirme sınıfı + kimlikli bölüm–proses bağı + teslimde sabitlenen sınıf (§2). Fason ve parça başı alınır; maaşlı bölüm alınmaz (M2431); belirsiz / eski kayıt açık doğrulama ister (M2431). |
| Teslim günü | Europe/Istanbul (benim seçimim) | Kullanıcı onayladı. Değişiklik yok. |

## 2. Ücretlendirme sınıfı (Ö-1 kararı) — nasıl kuruldu

**Tablolar** (hepsi silinmez, RLS açık, uygulama rollerine kapalı, yazma koruması `stk2_a4h_yazma_koru`):
- `stk2_calisan_sinif`: cari KİMLİĞİ → `fason | parca_basi | maasli_bolum`; maaşlı bölümde bölüm kimliği zorunlu (Tanımlar `bolumler[].id`,
  tanımlamada var olduğu denetlenir). Geçmişli: değişiklik = yeni satır (`onceki_id` zinciri, gerekçe zorunlu) + eskinin geçersiz
  kılınması, aynı işlemde; içerik asla güncellenmez. Bir çalışanın aynı anda en çok bir geçerli sınıfı (kısmi tekil dizin + çalışan
  başına danışma kilidi).
- `stk2_bolum_proses`: bölüm kimliği ↔ (adım türü, proses KİMLİĞİ). Proses `stk2_a4_proses_ad` ile kimlikle denetlenir — **ad eşlemesi
  yok** (Model 1'in `bolumler[].prosesler` ad listesi kullanılmaz). Bir proses aynı anda en çok bir bölümde. Aynı geçmişli kalıp.
- `stk2_iscilik_sinif` (işçilik kaydının **teslim eki**): M4'ün `stk2_iscilik_kayit` tablosu ve teslim işlevi DEĞİŞMEDİ; ek, kaydın
  yazıldığı aynı işlemde AFTER INSERT tetikleyicisi `stk2_a4h_kayit_sabitle` ile doğar. Alanlar: birim, miktar adımı, para birimi (TRY),
  sınıf + kaynağı (`usta_rol | calisan_sinif | dogrulama`), çalışan sınıfı kaydı, maaşlı bölüm, prosesin teslim anındaki bölümü + bağ
  kaydı, belirsizlik nedeni, `teslimde` (true = teslim anında; false = eski kayda sonradan doğrulamayla). Dolu alan asla değişmez; tek
  istisna, teslimde BOŞ kalan alanların açık doğrulamayla BİR KEZ doldurulması.

**Teslimde sınıf kuralı** (tahmin yok; belirsizse sınıf boş + neden):

| İşin rolü (A3, kimlikle) | Çalışanın geçerli sınıfı | Bölüm–proses bağı | Ek |
|---|---|---|---|
| fason | yok ya da fason | — | `fason` (kaynak usta_rol) |
| fason | parça başı / maaşlı | — | boş, `celiski_fason_rol` |
| personel | yok | — | boş, `sinif_tanimsiz` |
| personel | fason | — | boş, `celiski_fason_rol` |
| personel | maaşlı bölüm | — | `maasli_bolum` + bölüm → hakedişe girmez |
| personel | parça başı | proses kimlikle bir bölüme bağlı | boş, `celiski_bolum_proses` (Model 1 bu işi bölüme yazardı; hangisi olduğu tahmin edilmez) |
| personel | parça başı | bağ yok | `parca_basi` |

**Açık doğrulama** `stk2_iscilik_sinif_dogrula({istek, kayit_id, sinif?, bolum_id?, birim_id?, miktar_adim?, gerekce})`:
- Eki olmayan (M4-2'den önceki) kayıt — fason dahil: sınıf + birim + miktar adımı BİRLİKTE, gerekçeyle; ek `teslimde=false` yazılır.
- Eki olan kayıt: yalnız teslimde boş kalan alanlar ve hepsi tek doğrulamada (doğrulama bir kez); dolu alanı yeniden vermek M2439;
  doğrulanacak boş alan yoksa M2439. Belirsizlik nedeni geçmiş olarak kalır.
- Rol kuralı: fason yalnız iş fason rolüyle verildiyse; parça başı / maaşlı yalnız personel rolünde (M2438). Maaşlı → bölüm zorunlu.
  Teslim adedi adımın tam katı olmalı (M2436). Kilit: işçilik kaydı → ek.
- `stk2_iscilik_sinif_bekleyenler(kişi?)`: doğrulama bekleyen kayıtlar, nedenleriyle; bugünkü sınıf / bölüm / birim / adım YALNIZ
  bilgi olarak döner (sunucu bunları kendiliğinden yazmaz). Tutar dönmez.

**Yetki — BENİM SEÇİMİM:** yeni anahtar `hakedis.sinif_yonet` + Üretim ve Cari görüntüleme (işçilik belge kuralı). Hazırlama yetkisi
sınıf yönetemez; sınıf yöneten taslak hazırlayamaz, aday / tutar göremez (H-P1). Kullanıcı farklı isterse değişir.

## 3. Dosyalar

| Dosya | sha256 (ilk 16) | Not |
|---|---|---|
| `stok-v2/model2/M4-2-hakedis-taslak.sql` | `d2fd9d93657b5b0e` | Tek işlem. Önkoşul: M4 kurulu, `urun_stok_ayar` / `birim` var, A1–A4 işlev parmak izi `8ecb384dd5231fd3850b8acb455aa541`, yeni nesneler yok. Kurulum sonrası parmak izi `3f03de1665c957051af03137a39916ff` (1. turdaki `c6ac63dd…` artık geçersiz). |
| `stok-v2/model2/M4-2-hakedis-taslak-geri-al.sql` | `3a47e822124f932e` | Hakediş, sınıf, bağ ya da **teslim eki** satırı varsa hiçbir şey değiştirmeden durur (teslim eki de veridir: teslim anında sabitlenen değer yeniden üretilemez → M4-2 kurulduktan sonra teslim yapılmışsa geri alınamaz; H-K7). İşlevler ad kalıbıyla düşürülür; sonunda parmak izi `8ecb384d…`'e dönmeli. M4-2 geri alınmadan M4 geri alınamaz (H-K5). |
| `stok-v2/model2/A4-2-O1-calisan-turu-sayim-salt-okur.sql` | `10d704443ef5b188` | Ö-1 canlı sayımı (isteğe bağlı, değişmedi). Kullanıcı çalıştırır. |
| `test/model2/a4h-sinama.js` | — | 86 ölçüt, 11 grup (yeni: Y yuvarlama, P sınıf, H-K7). `M42_YOL` ile başka paket (bozma) sınanabilir. |
| `test/model2/a4-sinama.js` | — | `A4_M42=1` ile fikstüre M4-2 de kurulur (dilim 1 regresyonu). Bu turda değişmedi. |

M4-2 mevcut hiçbir işlevin gövdesini değiştirmez; `stk2_iscilik_kayit` üzerine iki tetikleyici ekler (iptal → taslaktan düşme; teslim eki).

## 4. Nesneler ve hata kodları

- Yazma uçları (10, dönüşte tutar yok): taslak `stk2_hakedis_taslak_ac`, `_satir_ekle`, `_satir_cikar`, `_taslak_iptal`,
  `_gozden_gecir`; sınıf `stk2_calisan_sinif_tanimla`, `stk2_calisan_sinif_kaldir`, `stk2_bolum_proses_bagla`, `stk2_bolum_proses_kaldir`,
  `stk2_iscilik_sinif_dogrula`. Hepsi istek defteri (aynı istek + aynı içerik → ilk sonuç; farklı içerik M2426).
- Okuma uçları (8): `stk2_hakedis_adaylari` (yeni sütunlar `birim_id`, `birim_ad`, `miktar_adim`, `ucret_sinifi`), `_onizle` (yeni
  `sinirlandi`, birim, adım, sınıf), `_taslaklari`, `_ayrinti` (satırda `sinirlandi`, birim, adım, sınıf), `_istek_sonuc`;
  `stk2_calisan_siniflari(geçmiş)`, `stk2_bolum_prosesleri(geçmiş)`, `stk2_iscilik_sinif_bekleyenler(kişi)`.
- authenticated'a yalnız bu 18 uç açık; iç işlevler, tablolar, denetim görünümü kapalı (H-K6).
- Uygunluk sırası (`stk2_a4h_engel`): dilim 1 `stk2_a4_hakedise_uygun` (tek kaynak, kopyalanmaz) → ek var mı → sınıf (belirsiz / maaşlı
  M2431) → birim + adım (M2436) → teslim adedi adıma oturuyor mu (M2436).
- Denetim görünümüne eklenenler: satır miktarı adımın katı değil; ara parça yuvarlanmış değerden büyük; fason / parça başı olmayan kayda
  etkin pay; geçerli sınıf zinciri bozuk.
- Kilit sırası değişmedi (işçilik kaydı → başlık → satır); sınıf / bağ yazımı çalışan / proses başına danışma kilidiyle sıralanır.
- Kodlar: M2430 uygun değil, **M2431 sınıf doğrulanmamış / tanımsız / çelişkili / maaşlı bölüm**, M2432 miktar, M2433 bulunamadı / iptal,
  M2434 bayat (sürüm ya da `onceki_id`), M2435 dönem dışı, **M2436 birim tanımsız / adım uyumsuz**, M2437 kaynak aşımı / taslak dışı başlık
  / para kuralı yok, **M2438 sınıf–rol çelişkisi, bölüm / proses yok, değişiklik yok**, **M2439 doğrulanmış / dolu alan**. Dilim 1 kodları
  (M2420 yük, M2424 gerekçe, M2425 doğrudan yazma, M2426 istek) aynı anlamla.

## 5. Sınamalar

| Koşu | Sonuç | Çıktı |
|---|---|---|
| a4h, şablon den210_208 | **86 ✓ / 0 ✗**, rc=0 | `test/model2/cikti/a4h-sinama.txt` |
| a4h, şablon den210 | **86 ✓ / 0 ✗**, rc=0 | `test/model2/cikti/a4h-sinama-den210.txt` |
| a4 (dilim 1), M4-2 kurulu fikstür (`A4_M42=1`), den210_208 | **115 ✓ / 0 ✗**, rc=0 | `test/model2/cikti/a4-sinama-m42kurulu.txt` |
| Bozma: satır ekleme ve doğrulamada kayıt kilidi kaldırılmış paket (`M42_YOL`), grup E | **4 ✓ / 5 ✗**, rc=1 (BEKLENEN; kilitsiz sürüm 3 adetlik kayda 5 ayırdı) | `test/model2/cikti/a4h-bozma-kilitsiz.txt` |

Bu turda bilerek uyarlanan 1. tur ölçütleri: H-U6 (personel → `sinif_tanimsiz`, M2431), H-M2 (açıklama: yuvarlama), H-M4 (1,5 →
"adımının (1) katı değil … 1 / 2"), H-K6 (18 uç), H-O5 (10 yazma ucu). İlk koşuda bir ölçüt (H-P6) sınamanın kendi süzgecinden düştü
(`birim_id` anahtarını tutar sandı); süzgeç düzeltildi, paket değişmedi.

**Y — yuvarlama** (iki fikstür kopyası):
- H-Y1: kaynak 3 × 1,005 = 3,015 → **3,02**; ara parçalar 1,01 + 1,01 (aşağı kesme 1,00 verirdi), son parça 1,00; Σ = 3,02; önizleme aynı.
- H-Y2: ara parça çıkarılınca Σ 2,01; yeniden eklenen tamamlayan parça kalanı alır (1,01); Σ = 3,02.
- H-Y3: taslak iptali + başka taslağa yeniden paylaştırma; her adımda Σ ≤ 3,02, sonunda tam.
- H-Y4: 4 × 1,005 = 4,02; 3 adetlik ara parça 3,015 → 3,02; son 1,00.
- H-Y6: kaynak 4 × 0,0055 = 0,02; parçalar 0,01 + 0,01 + **0 (sinirlandi)** + 0 (son); satır, iz ve önizleme `sinirlandi`; Σ hiç aşmaz.
- H-Y7: sınırlanmış durumda çıkar + yeniden ekle → Σ 0,01 → 0,02, aşım yok. H-Y5 / H-Y8 denetim temiz.

**P — sınıf, bağ, teslim eki, doğrulama:**
- H-P1 yetki ayrımı (hazırlayıcı / ücret görücü / belgesiz sınıf yöneticisi 42501; sınıf yöneticisi taslak açamaz, aday göremez).
- H-P2 parça başı: ek aynı işlemde (sınıf, birim, adım 1, `teslimde`); hakedişe girer.
- H-P3 maaşlı bölüme geçiş: `onceki_id`'siz M2434, gerekçesiz M2424, bölümsüz M2420, olmayan bölüm M2438; geçmiş 2 satır; aynı sınıf
  M2438; **eski teslim parça başı kalır**, yeni teslim maaşlı → M2431.
- H-P4 bağ (olmayan proses / bölüm M2438, ikinci bağ `onceki_id`'siz M2434); bağlı proseste parça başı → `celiski_bolum_proses` → M2431;
  doğrulamada fason M2438, sabit birim M2439, gerekçesiz M2424; doğrulanınca alınır; ikinci doğrulama M2439.
- H-P5 bağ kaldırılınca yeni teslim parça başı; eski ek değişmez; bağ geçmişi proses adıyla okunur.
- H-P6 / H-P7 eski kayıt (tetikleyici kapalıyken teslim — fason dahil): M2431 «eski kayıt»; bekleyen listesi; eksik / uymayan / olmayan
  birim / ince adım / rol çelişkisi reddi; doğru doğrulama → `teslimde=false` ek, alınır; bekleyen kalmaz.
- H-P8 ürün ayarı ondalık 0 → 2 teslimden SONRA: eski kaydın adımı 1 kalır (1,5 M2436), yeni kaydın adımı 0,01 (1,5 ve 0,25 kabul).
- H-P9 iki oturum aynı çalışana aynı anda sınıf: ikinci çalışan kilidinde bekler, M2434; tek geçerli satır.
- H-P10 doğrudan yazma: bayrakla bile ekin dolu alanı, sınıf satırının içeriği değişmez, ek silinmez (M2425).
- H-K7 teslim eki varken geri al durur.

1. turun bütün grupları (U, M, S/C, R, E, G, O, D) yeni eklerle birlikte yeniden geçti; H-C1 artık sınıf / bağ / ek tablolarının da
taslak işlemleri boyunca değişmediğini gösteriyor.

## 6. Bilinen sınırlar / açık kalanlar

- **Ekran yok** (sınıf yönetimi, bağ, doğrulama, taslak). Uçlar yalnız sunucuda sınandı. Yetki düzenleyicisine (istemci)
  `hakedis.hazirla` / `hakedis.sinif_yonet` eklenmedi.
- **Canlıda eski kayıtlar:** M4-2 kurulduğunda o ana kadarki bütün işçilik kayıtları (fason dahil) ekisizdir ve tek tek açık doğrulama
  ister; toplu / tahmini doğrulama yolu bilerek yok. Sayı ölçülmedi (A4 dilim 1 canlıda değil).
- **Bölüm verisi:** yerel tabanlarda Tanımlar'da bölüm yok; sınamalar iki yapay bölümle yapıldı. Model 1'deki bölüm üyeliği / ad tabanlı
  proses listesi taşınmadı ve otomatik eşlenmeyecek (tahmin yok); sınıflar ve bağlar elle tanımlanacak.
- **Ürün ayarı yoksa** (`urun_stok_ayar` satırı olmayan ürün) teslim eki birimsiz yazılır → kayıt açık doğrulama ister. Canlıda ayarı
  olmayan ürün sayısı ölçülmedi.
- **Para birimi:** ücret tanımları yalnız TRY; başka para birimi eklenirse `stk2_a4h_para_yuvarla`'ya kuralı açıkça eklenmeli (yoksa hata).
- "Kesin" miktar her yerde 0 (dilim 3 yok); M2437 taslak dışı başlık dalı yalnız bozuk veriyle (D2) sınanıyor.
- Benim seçimlerim: yetki anahtarı `hakedis.sinif_yonet`; bekleyenler listesinde bugünkü değerlerin yalnız bilgi olarak gösterilmesi;
  bir proses aynı anda tek bölümde; doğrulamanın tek seferlik olması.

## Ek — Ö-1 ölçümü (1. tur; değişmedi)


| Taraf | Model 2'de ayrım nasıl taşınıyor | Güvenilir mi |
|---|---|---|
| Fason | İşi Ver anında `stk2_usta_rol(tip, fason)` sunucuda cari KİMLİĞİYLE (`stk2_usta_fason`, geçmişli) karar verir; rol `stk2_atama.usta_rol`'a, teslimde `stk2_iscilik_kayit.usta_rol`'a kopyalanır. Sonradan etiket / tip değişse de kayıt değişmez. | **Evet** |
| Personel (cari tipi `Personel`) | Model 1'in kuralı (`src/015-sabitler.jsx` `iscilikBolumu`): (1) Fasoncu etiketi; (2) `tanimlar.bolumler[].personel[].cariId` listesi (kimlik ama teslimde SABİTLENMİYOR, sonradan değişir); (3) `prosesBolumu`: bölüme bağlı proses **ADI** ile. Model 2 işçilik kaydı bölüm üyeliğini de bölüm–proses bağını da taşımıyor. | **Hayır** — 'personel' rollü bir kaydın maaşlı bölüm işi mi parça başı mı olduğu kayıttan ayırt edilemez |
| Yerel veri | den210 / den210_208: `tanimlar.veri->'bolumler'` boş (0 bölüm, 0 personel bağı), Personel tipli ve Fasoncu cari 0. Canlı dağılım ÖLÇÜLMEDİ (canlıya bağlanılmadı). | — |

**Sonuç (1. tur; 2. turda §2 ile değişti):** dilim 2 yalnız `usta_rol = 'fason'` kayıtları alır. Personel kaydı — `sabit` olsa bile — "çalışan türü belirsiz"
(M2431) ile nedenli reddedilir; aday listesinde `alinabilir=false, neden=calisan_belirsiz`. Tahminle dahil edilmez (H-U6).

**Öneri (1. tur; 2. turda kabul edildi ve §2 olarak uygulandı):** ayrım teslim anında kimlikle sabitlensin —
1. Kimlikli çalışan türü tablosu (`stk2_usta_fason` kalıbı): `cari_id → 'parca_basi' | 'maasli_bolum'`, geçmişli, gerekçeli, kendi yetkisiyle.
2. Bölüm–proses bağı proses KİMLİĞİYLE (ad değil); bölüm personeli de kimlikle ve geçmişli.
3. Teslimde işçilik kaydına `hakedis_sinifi` (fason / parça başı / maaşlı bölüm) sabitlenir; sonradan değişen tanım geçmiş kaydı değiştirmez.
4. Dilim 2'nin uygunluk kuralı o zaman `usta_rol = 'fason' or hakedis_sinifi = 'parca_basi'` olur. Geçmiş (sınıfsız) kayıtlar için tahmin
   yok — açık, tek tek doğrulamalı bir eşleme gerekir (dilim 1 öneri onayı kalıbı).

**İsteğe bağlı canlı sayım:** `stok-v2/model2/A4-2-O1-calisan-turu-sayim-salt-okur.sql` (sha256 `10d704443ef5b188…`) — `begin
transaction read only … rollback`; ad / unvan / kimlik dökmez, yalnız sayar: cari tip × Fasoncu × bölümde; bölüm sayısı, personel bağı,
kopuk bağ, adı tanımlı proseslerde olmayan bölüm prosesi, aynı proses adının birden çok bölümde olması; iki çelişki satırı. Yerelde
den210_208'de (hepsi 0) ve yapay bölüm verili kopyada (çelişkiler 1) denendi. Kullanıcı çalıştırır; Claude çalıştırmaz.

