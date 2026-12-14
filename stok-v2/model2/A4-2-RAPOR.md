# A4 dilim 2 — hakediş taslağı: Ö-1 ölçümü + sunucu uygulaması (14 Aralık 2026; YALNIZ YEREL)

Kapsam belgesi: `stok-v2/tasarim/231-A4-2-HAKEDIS-TASLAGI-KAPSAMI.md` (dal `claude/485-gecis-plani`; 2. sürüm bu turda).
Kullanıcı talimatı (14 Aralık): "Önce Ö-1'i ölç … güvenilir değilse tahminle dahil etme. Ayrımın teslim anında kimlikle sabitlenmesini
öner. Sonra bu kararlarla yalnız 2. dilimin sunucu uygulamasını ve sınamalarını yerelde yap. Taslak cari veya mali fiş oluşturmasın.
Uygunluk, kısmi miktar, çift ayırma, eşzamanlılık, iptal ve yanıt kaybını sına. Ekranlara, 3. dilime, ücret taşımaya, canlıya, main'e
ve yayına geçme."

**Durum:** sunucu paketi ve sınamaları YEREL. Ekran YOK, dilim 3 (onay / cari) YOK, ücret taşıma YOK, canlı SQL / main / surum.json /
yayın YOK. Hakediş tamamlanmadı; dilim 2 kabul edilmedi — karar kullanıcıda.

## 1. Ö-1 — maaşlı bölüm / parça başı / fason ayrımı ölçümü

| Taraf | Model 2'de ayrım nasıl taşınıyor | Güvenilir mi |
|---|---|---|
| Fason | İşi Ver anında `stk2_usta_rol(tip, fason)` sunucuda cari KİMLİĞİYLE (`stk2_usta_fason`, geçmişli) karar verir; rol `stk2_atama.usta_rol`'a, teslimde `stk2_iscilik_kayit.usta_rol`'a kopyalanır. Sonradan etiket / tip değişse de kayıt değişmez. | **Evet** |
| Personel (cari tipi `Personel`) | Model 1'in kuralı (`src/015-sabitler.jsx` `iscilikBolumu`): (1) Fasoncu etiketi; (2) `tanimlar.bolumler[].personel[].cariId` listesi (kimlik ama teslimde SABİTLENMİYOR, sonradan değişir); (3) `prosesBolumu`: bölüme bağlı proses **ADI** ile. Model 2 işçilik kaydı bölüm üyeliğini de bölüm–proses bağını da taşımıyor. | **Hayır** — 'personel' rollü bir kaydın maaşlı bölüm işi mi parça başı mı olduğu kayıttan ayırt edilemez |
| Yerel veri | den210 / den210_208: `tanimlar.veri->'bolumler'` boş (0 bölüm, 0 personel bağı), Personel tipli ve Fasoncu cari 0. Canlı dağılım ÖLÇÜLMEDİ (canlıya bağlanılmadı). | — |

**Sonuç (uygulandı):** dilim 2 yalnız `usta_rol = 'fason'` kayıtları alır. Personel kaydı — `sabit` olsa bile — "çalışan türü belirsiz"
(M2431) ile nedenli reddedilir; aday listesinde `alinabilir=false, neden=calisan_belirsiz`. Tahminle dahil edilmez (H-U6).

**Öneri (UYGULANMADI, kod yok):** ayrım teslim anında kimlikle sabitlensin —
1. Kimlikli çalışan türü tablosu (`stk2_usta_fason` kalıbı): `cari_id → 'parca_basi' | 'maasli_bolum'`, geçmişli, gerekçeli, kendi yetkisiyle.
2. Bölüm–proses bağı proses KİMLİĞİYLE (ad değil); bölüm personeli de kimlikle ve geçmişli.
3. Teslimde işçilik kaydına `hakedis_sinifi` (fason / parça başı / maaşlı bölüm) sabitlenir; sonradan değişen tanım geçmiş kaydı değiştirmez.
4. Dilim 2'nin uygunluk kuralı o zaman `usta_rol = 'fason' or hakedis_sinifi = 'parca_basi'` olur. Geçmiş (sınıfsız) kayıtlar için tahmin
   yok — açık, tek tek doğrulamalı bir eşleme gerekir (dilim 1 öneri onayı kalıbı).

**İsteğe bağlı canlı sayım:** `stok-v2/model2/A4-2-O1-calisan-turu-sayim-salt-okur.sql` (sha256 `10d704443ef5b188…`) — `begin
transaction read only … rollback`; ad / unvan / kimlik dökmez, yalnız sayar: cari tip × Fasoncu × bölümde; bölüm sayısı, personel bağı,
kopuk bağ, adı tanımlı proseslerde olmayan bölüm prosesi, aynı proses adının birden çok bölümde olması; iki çelişki satırı. Yerelde
den210_208'de (hepsi 0) ve yapay bölüm verili kopyada (çelişkiler 1) denendi. Kullanıcı çalıştırır; Claude çalıştırmaz.

## 2. Dosyalar

| Dosya | sha256 (ilk 16) | Not |
|---|---|---|
| `stok-v2/model2/M4-2-hakedis-taslak.sql` | `14d299b9e77a6a2a` | Tek işlem. Önkoşul: M4 kurulu, A1–A4 işlev parmak izi `8ecb384dd5231fd3850b8acb455aa541`, yeni nesneler yok. Kurulum sonrası parmak izi `c6ac63dd836d6d1f055715cf2e54b17f`. |
| `stok-v2/model2/M4-2-hakedis-taslak-geri-al.sql` | `4c41a4c10d8e1966` | Veri varsa hiçbir şey değiştirmeden durur. Sonunda parmak izi `8ecb384d…`'e dönmeli; dönmezse tümü geri döner. M4-2 geri alınmadan M4 geri alınamaz (yabancı anahtar / tetikleyici; H-K5). |
| `stok-v2/model2/A4-2-O1-calisan-turu-sayim-salt-okur.sql` | `10d704443ef5b188` | Ö-1 canlı sayımı (isteğe bağlı). |
| `test/model2/a4h-sinama.js` | — | 66 ölçüt, 9 grup. `M42_YOL` ile başka paket (bozma denemesi) sınanabilir. |
| `test/model2/a4-sinama.js` | — | `A4_M42=1` ile fikstüre M4-2 de kurulur (dilim 1 regresyonu). Varsayılan davranış değişmedi. |

M4-2 mevcut hiçbir işlevin gövdesini değiştirmez; M4'e yalnız `stk2_iscilik_kayit` üzerinde bir AFTER UPDATE OF iptal tetikleyicisi ekler.

## 3. Kararların uygulanışı (231 §9 → kod)

| Karar | Uygulama |
|---|---|
| K-H1 | Yeni anahtar `hakedis.hazirla`. Her uç sırayla: hazırla → `ucret.gor` → `stk2_a4_iscilik_belge` (Üretim + Cari görüntüleme). Hazırlama ücret tanımlama / tamamlama / ücretsiz doğrulama / tabloya yazma vermez (H-O3). Onay ve ödeme ucu bu dilimde YOK. |
| K-H2 | Taslak başlangıç / bitiş tarihiyle açılır (hızlı seçim ekranın işi). Teslim günü `olusturma` Europe/Istanbul günüdür (**benim seçimim**). Dönem dışı kayıt yalnız `donem_disi_gerekce` ile alınır, satırda `donem_disi=true`, listede ayrı sayı; dönem içine gerekçe gönderilmez (M2435). |
| K-H3 | Kişi başına birden çok açık taslak. Bekleyen = adet − Σ(taslaklardaki geçerli satır) − kesin (dilim 2'de 0; formül şimdiden "taslak + kesin"). Kayıt `for update` ile kilitlenerek denetlenir. |
| K-H4 | Silme yok. Taslak iptali: gerekçe zorunlu, başlık `iptal`, etkin satırlar `taslak_iptal`, pay serbest; satır çıkarma: gerekçe zorunlu, satır `cikarildi`. İz tablosu değişmez. |
| K-H5 | Kayıtta ayrı birim alanı yok → hassasiyet kaydın kendi adedinden: `scale(trim_scale(miktar)) ≤ scale(trim_scale(adet))`, aşan M2436 (**benim yorumum**). Ara parça `trunc(miktar × birim, 2)`; kaydı tamamlayan parça `tutar − Σ(diğer parçalar)` → Σ ≤ kaynak tutar her zaman, tamamlanınca eşit. |
| K-H6 | `stk2_a4h_kayit_iptal`: kaydın geçerli satırı varsa aynı işlemde satır `dustu`, başlık `degisti=true` + neden, sürüm +1, iz `satir_dustu`. Taslak dışı başlıkta etkin pay varsa geri alma M2437 ile durur (kesin hakediş yolu; düzeltme dilim 4). İşaret `stk2_hakedis_gozden_gecir` ile kalkar. |
| K-H7 | Sunucu tarafı: ayrı istek defteri `stk2_hakedis_istek` (aynı istek + aynı içerik → ilk sonuç; farklı → M2426) ve `stk2_hakedis_istek_sonuc`. İstemcinin ayrı belirsiz kaydı ekran turunun işi. |
| K-H8 | `stk2_hakedis_onizle({kayit_id, miktar})`: kaydetmeden önce aynı hesapla miktar, tutar, son parça, önce / sonra bekleyen. Yazmaz, kilit almaz; kayıt anında hesap kilit altında yeniden yapılır. "Kalanın tamamını al" ekranın işi. |

## 4. Nesneler

- Tablolar: `stk2_hakedis` (başlık; `surum` bayat ekran denetimi), `stk2_hakedis_satir` (pay; birim ücret kayıttan dondurulmuş),
  `stk2_hakedis_iz`, `stk2_hakedis_istek`. RLS açık, uygulama rollerine hak yok; yazma koruması `stk2_a4h_yazma_koru` (bayrak `stk2.a4h`;
  silme yok; başlıkta değişmez sütunlar + sürüm tam bir artar + iptal başlık değişmez; satırda yalnız geçerli → çıkarıldı / düştü / taslak
  iptal).
- Yazma uçları (dönüşte tutar yok): `stk2_hakedis_taslak_ac`, `_satir_ekle`, `_satir_cikar`, `_taslak_iptal`, `_gozden_gecir`.
- Okuma uçları: `stk2_hakedis_adaylari(kişi, baş, bit)`, `_onizle`, `_taslaklari`, `_ayrinti` (yapan kimliği dönmez, `yapan_ben`),
  `_istek_sonuc`.
- Denetim: `stk2_a4h_denetim_v` (MB-3 ayrılan > adet; parça tutarları > kaynak; tamamlanan kayıtta tutar ≠; iptal kayda etkin pay; uygun
  olmayan kayda etkin pay; iptal taslakta etkin satır; ücret farkı; başka çalışanın kaydı). Uygulama rollerine kapalı.
- Uygunluk tek kaynak: dilim 1'in `stk2_a4_hakedise_uygun` işlevi çağrılır (kural kopyalanmaz), üstüne Ö-1 kuralı.
- Kilit sırası (her yol): işçilik kaydı(ları) kimlik sırasıyla → başlık → satır. Teslim geri alma: işlem → kayıt (M4) → başlık (M4-2).
- Hata kodları: M2430 uygun değil, M2431 çalışan türü belirsiz, M2432 miktar / bekleyen / aynı taslakta var, M2433 taslak / satır yok ya
  da iptal / başka çalışan, M2434 bayat sürüm, M2435 dönem dışı gerekçe, M2436 hassasiyet, M2437 taslak dışı başlık. Dilim 1 kodları
  (M2420 yük, M2424 gerekçe, M2425 doğrudan yazma, M2426 istek) aynı anlamla.

## 5. Sınamalar (`test/model2/a4h-sinama.js`)

| Koşu | Sonuç | Çıktı |
|---|---|---|
| a4h, şablon den210_208 | **66 ✓ / 0 ✗**, rc=0 | `test/model2/cikti/a4h-sinama.txt` |
| a4h, şablon den210 | **66 ✓ / 0 ✗**, rc=0 | `test/model2/cikti/a4h-sinama-den210.txt` |
| a4 (dilim 1), M4-2 kurulu fikstür (`A4_M42=1`), den210_208 | **115 ✓ / 0 ✗**, rc=0 | `test/model2/cikti/a4-sinama-m42kurulu.txt` |
| Bozma: satır eklemede kayıt kilidi kaldırılmış paket (`M42_YOL`), grup E | **4 ✓ / 5 ✗**, rc=1 (BEKLENEN) | `test/model2/cikti/a4h-bozma-kilitsiz.txt` |

İlk koşu hataları (kayıtta): fikstür üretim adedi 20 aşıldı (sınama adetleri düşürüldü; ürün davranışı değil); H-U8'de üç çağrı aynı
bağlantıda `Promise.all` ile koşturulmuştu (25P02; sıralı yapıldı). İkisi de sınama yazım hatası, paket değişmedi.

Bozma denemesi: kilitsiz sürümde iki eşzamanlı ekleme aynı 3 adetlik kayda 5 ayırdı (H-E1 "pay 5"), geri alma açıkken iptal kayda pay
yazıldı (H-E6), denetim görünümü MB-3 ve tutar aşımı satırları verdi (H-E9). Yani E grubu kilit kuralını gerçekten sınıyor.

Gruplar ve kullanıcının istediği başlıklar:
- **Uygunluk** (U): tanımsız M2430 → E2'de tamamlanınca kabul; çakışmalı M2430 → ücretliye çözülünce kabul, ücretsize çözülünce M2430;
  iptal kayıt M2430; personel (Ö-1) sabit olsa da M2431; başka çalışan M2433; istemci tutar / birim ücret / uygunluk alanı M2420; aday
  listesi nedenli.
- **Kısmi miktar** (M): 10 adetten 4 + 6, +1 M2432; aynı taslakta ikinci kez M2432; 1,5 M2436, 0 / eksi M2432, metin M2420; 3 × 3,3333 →
  3,33 + 3,33 + 3,34 = 10,00; 10 × 3,3333 → 13,33 + 20,00 = 33,33; önizleme aynı hesap; dönem dışı gerekçe; ayrıntı yapan kimliği vermez.
- **Çift ayırma** (M1, S1, E1, E8): dolu kayıt ikinci taslağa giremez; iki oturum aynı son miktarı ister → biri M2432, Σ = adet.
- **Eşzamanlılık** (E, iki bağlantı, kilit beklemesi `pg_stat_activity` ile doğrulanır): son miktar; aynı taslağa aynı sürümle iki ekleme
  (M2434, kayıp güncelleme yok); ilk işlem geri sarılırsa ikincisi geçer; aynı istek eşzamanlı → ilk sonuç; ekleme ↔ teslim geri alma iki
  sırada; taslak iptali ↔ ekleme; çıkarma ↔ başka taslağa ekleme.
- **İptal** (S, G): çıkarma ve taslak iptali gerekçeli, pay serbest, silme yok, iptal başlığa hiçbir yazma girmez; teslim geri alma payı
  düşürür (tam ve kısmi; iptal taslaktaki eski satır değişmez; hakedişsiz geri alma değişmedi).
- **Yanıt kaybı** (R): işlendi → sonuç sorgusu ilk sonucu verir, yeniden gönderim ikinci kez yazmaz; işlenmedi (geri sarıldı) → sorgu null,
  yeniden gönderim işlenir; farklı içerik M2426; bayat sürüm M2434.
- **Taslak cari / mali fiş oluşturmaz** (H-C1): taslak aç / ekle / çıkar / iptal boyunca hakediş dışındaki 65 tablonun (cariler,
  car_hareket, stk_fis, stk2_* fiş / hareket / işçilik kaydı, tanimlar …) sayı + içerik özeti birebir aynı.
- **Gizlilik / erişim** (K6, O): Yönetici oturumu bile tablolar / görünüm / iç işlevlere 42501; authenticated'a yalnız 10 uç; dört eksik
  yetkili rol 8 ucun hepsinde 42501; bayraksız ve bayraklı izinsiz yazmalar M2425; iletilerde ve dönüşlerde tutar yok (kaynak taraması).
- **Kurulum** (K): M4 yokken kurulmaz; M4 işlevi değişmişse kurulmaz; geri al şema dökümünü birebir geri getirir; veri varken durur.
- **Denetim** (D): bozuk veride görünüm satır verir; taslak dışı başlıkta etkin pay varken teslim geri alma M2437 ile durur.

## 6. Bilinen sınırlar / açık kalanlar

- Personel (parça başı) hakedişi bu dilimde YOK — Ö-1 önerisi karar bekliyor (kimlikle sabitleme yeni şema + teslim değişikliği ister).
- "Kesin" miktar her yerde 0: dilim 3 gelince `stk2_a4h_dagilim` kesin hakedişi de sayacak; M2437 dalı bugün yalnız bozuk veriyle
  (D2) sınanabiliyor.
- Hakediş taslağı için ekran yok (A4-2E); K-H2 hızlı seçim, K-H7 istemci belirsiz kaydı, K-H8 "kalanın tamamı" düğmesi ekran turunda.
- Teslim günü saat dilimi ve hassasiyet yorumu benim seçimlerim (yukarıda işaretli); kullanıcı farklı isterse değişir.
- Canlı dağılım ölçülmedi; isteğe bağlı salt okur sayım sorgusu hazır.
