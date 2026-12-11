# A0 + A1 yerel uygulama raporu (11 Aralık)

Plan: `stok-v2/tasarim/221-YEREL-UYGULAMA-PLANI.md` 2. sürüm (dal `claude/485-gecis-plani`). Bu dal: `claude/model2-yerel`
(main `0d299f0`, istemci 1.744.485 üzerinden). **Yalnız yerel PostgreSQL 16 kopyaları.** Deneme projesi, canlı SQL, mevcut siparişler,
main, `surum.json` ve yayın KAPSAM DIŞI — hiçbirine dokunulmadı. `src/` DEĞİŞMEDİ (A1-E başlamadı).

Yerel taban: `den210` (canlıya hizalı 485 + 210 şeması; canlı veri yok — 2 ürün, 6 varyant, 0 hareket). Her sınama grubu bu tabandan
kendi kopyasını açar, bitince siler.

## 1. Değişen / eklenen nesneler

Kurulum `stok-v2/model2/M1-temel.sql` (md5 `b4429682948f7cc472065666e999718c`), geri alma `M1-temel-geri-al.sql`
(md5 `354e0f939577080b34bd1d6e983d5f9c`). İkisi de `begin … commit`, yalnız düz `$$` (Y3).

**Mevcut nesnelerde tek değişiklik:** `stk_fis`, `stk_hareket`, `stok_rezervasyonlari` tablolarına BEFORE satır tetikleyicisi
`aa_stk2_eski_yol_koru` (ad sırası eski tetikleyicilerden önce çalışsın, ret iletisi bizim olsun diye `aa_`). Sütun eklenmedi; hiçbir
mevcut işlev / görünüm gövdesi değişmedi; mevcut tablolara INSERT / UPDATE / DELETE yok (Ö-7a/b/c, Y3).

**Yeni tablolar (13):** `stk2_donem`, `stk2_ayar` (tek satır: açık dönem + durdurma), `stk_depo`, `birim`, `birim_donusum`,
`urun_stok_ayar`, `urun_birim`, `stk2_neden`, `stk2_istek` (istek kimliği → içerik özeti + sonuç), `stk2_fis`, `stk2_hareket`,
`stk_bakiye` (dönem × varyant × depo, `miktar >= 0`), `stk_kaynak_bag`. Dizi `stk2_fis_no_seq`.

**Yeni işlevler (23):** yetki `stk2_yetki`, `stk2_yonetici`; kapı `stk2_kapi`; tetikleyici işlevleri `stk2_eski_yol_koru`,
`stk2_defter_koru`, `stk2_depo_koru`, `stk2_urun_ayar_koru`, `stk2_urun_birim_koru`; tanım `stk2_depo_ekle / _guncelle / _aktif / _sil`,
`stk2_birim_ekle / _guncelle`, `stk2_birim_donusum_tanimla`, `stk2_urun_stok_ayar`, `stk2_urun_birim_tanimla`, `stk2_neden_ekle`;
dönem / durdurma `stk2_donem_ac` (yalnız yerel sınama), `stk2_durdurma`; hesap `stk2_cevir`; yazma `stk2_fis_yaz`, `stk2_geri_al`.

**Yeni görünümler (5):** `stk2_bakiye_v` (açık dönem), `stk2_eski_bakiye_v` (D0 = `stk_stok`), `stk2_acik_donem_v`,
`stk2_birim_eslesme_onerisi` (yalnız öneri, ürüne yazmaz), `stk2_denetim_v` (D1–D9).

**Erişim:** yeni tablolarda RLS + yalnız `authenticated` okuması; yazma yalnız `security definer` işlevlerle ve işlem içi bayrakla
(doğrudan yazma — sahibi bile — M2010). Kullanıcıya açık işlevler `authenticated`'a, iç işlevler kimseye açık değil.

**Sınama dosyaları:** `test/model2/a1-sinama.js` (A0 + A1 kabul sınaması), `test/model2/ortak.js` (A0 araçları: şema özeti,
değişmezlik, iki bağlantılı "tut" yöntemi), `test/model2/eski-yol-yuk-uret.js` → `eski-yol-yuk.json` (eski yolun gerçek istemci yükleri,
istemcinin kendi `stokFisiYuku` / `paraFisiYuku` işlevleriyle üretildi). Çıktılar `test/model2/cikti/`.

## 2. Dört netliğin karşılığı

| Netlik | Uygulama | Sınama (hepsi ✓) |
|---|---|---|
| Aynı istek + aynı içerik → önceki sonuç; farklı içerik → ret | `stk2_istek`: istek kimliği danışma kilidi altında; içerik özeti `md5(yük − istek)`; aynıysa kayıtlı sonuç aynen döner (ikinci etki yok), farklıysa M2013. Başarısız istek kayıt bırakmaz → aynı kimlikle yeniden denenebilir. Geri almada da aynı kural | F-2a/b/c, F-2 geri alma (iki), F-2d (eşzamanlı aynı içerik → tek fiş, aynı sonuç), F-2e (eşzamanlı farklı içerik → ret) |
| Anahtar kapalıyken yeni yol yazamaz, açıkken eski yol yazamaz; ara durum yok | Anahtar = `stk2_ayar.acik_donem`. D0 → `stk2_kapi` M2001 (işlevler) + `stk2_defter_koru` (doğrudan yazma); D1 → `aa_stk2_eski_yol_koru` M2003 (para fişi hariç). İki yol aynı satırı FOR SHARE, dönem açma FOR UPDATE alır → biri ötekini bekler | Ö-1a…d, Ö-2a…c, Ö-2a-1…5 (iki sırada eşzamanlı: eski yazma ↔ açma, açma ↔ eski / yeni yazma, açma geri alınınca, D1→D2), Ö-3a/b |
| "Eski satırlar değişmedi" yalnız dokunulmaz tablolarda; yeni kayıtlar ayrıca doğrulanır | Dokunulmaz liste = kurulumdan ÖNCE var olan bütün public tablolar (50); her grup sonunda satır sayısı + içerik md5. Yeni tablolar V-1 ile birebir beklenen kayıtla | A0-2a/b, Ö-7c, her grubun "Değişmezlik" satırı; V-1 (fiş başlığı, her satır, bakiye tablosu tam, bağ tablosu tam — fazla satır yok), K-2c (1000 adım sonunda bakiye + 734 bağ benzetimle satır satır aynı) |
| Geri alma örnek hareketli kopyada da; veri kaybettirecek geri alma sessizce çalışmasın | Geri alma dosyası önce 11 veri tablosunu, fazladan dönemi ve açık dönemi sayar; bir şey varsa `stk2.geri_al_onay = 'VERILER-SILINSIN'` olmadan REDDEDER ve kaybolacakları listeler | Y2a (boş: şema A1 öncesiyle aynı), Y2b (hareketli: onaysız ret, hiçbir şey değişmez), Y2c (yanlış onay metni: ret), Y2d (açık onayla çalışır, şema aynı, dokunulmaz içerik aynı), Y2e (yalnız dönem açılmış kopya da ret) |

## 3. Kabul ölçütleri

Son koşu: `test/model2/cikti/a1-sinama.txt` — **126 ✓ / 0 ✗**. Bağımsız tekrar: `a1-sinama-tekrar.txt` — **126 ✓ / 0 ✗**.

| Ölçüt | Sonuç | Satırlar |
|---|---|---|
| A0-1…3 | geçti | A0-1, A0-2a/b, A0-3 |
| D-1…6 | geçti | D-1a/b, D-2, D-3, D-4a/b, D-5, D-6a/b |
| B-1…8 | geçti | B-1a/b/c, B-2, B-3a…d, B-4, B-4b, B-5a/b, B-6, B-7, B-8 |
| Ö-1…7 + Ö-2a | geçti | Ö-1a…d, Ö-2a…c, Ö-2a-1…5, Ö-3a/b, Ö-4, Ö-4b/c, Ö-5, Ö-6 (D-6b, Ö-6b, K-2), Ö-7a/b/c |
| F-1…6 | geçti | F-1, F-2a…e, F-3a/b, F-4a/b, F-5, F-6a/b |
| K-1…7 | geçti | K-1/K-2 (1000 rastgele işlem, her adımda denetim), K-2b/c, K-3 (V-1 bağ tablosu), K-4a/b, K-5a/b/c, K-6.1…6.7 (iki sıra), K-6.8 (100× ters TRF, kilitlenme 0), K-6.9 (4×150 karışık, kilitlenme 0), K-7 |
| S-1…2 | geçti | S-1a/b/c, S-2a/b/c |
| S-3 | **A1'de yok** — aşağıda kalan eksikler | — |
| V-1 | geçti | V-1 satırları |
| Y1 | bkz. §4 | |
| Y2 | geçti | Y2a, Y2a', Y2a'', Y2b…e |
| Y3 | geçti | iki dosya × (mevcut tablolara yazma yok, `$` yalnız düz `$$`) |

## 4. Y1 — A1 kurulu, model kapalı (D0)

| Sınama | Taban | Sonuç | 210 tabanındaki sonuç | Çıktı |
|---|---|---|---|---|
| Koruma takımı `sunucu-210-koruma.js` | `rzc_178` + M1, `rzc_210` + M1 | **47 / 0** | 47 / 0 | `cikti/y1-sunucu-210-koruma-m1.txt` |
| Dört bölüm zinciri `zincir-dort-bolum.js` | `den210` + M1 | **750 / 0** | 750 / 0 | `cikti/y1-zincir-den210-m1.txt` |
| `./yap.sh` | — | bütün denetimler TEMİZ; paketleme adımı "1.744.485 zaten yayında — SURUM'u artır" korumasıyla durdu (src değişmedi, sürüm artırmak src değişikliği olurdu → yapılmadı) | | `cikti/y1-yap.txt` |
| `./test/kosu.sh` (KOSU_IS=6) | — | birim 2960 ✓ / 0 ✗, tarayıcı senaryoları 302 AYNI, FARKLI yok. Not: senaryolar PG kullanmaz — M1'den bağımsızdır, yalnız istemcinin değişmediğini gösterir | | `cikti/y1-kosu.txt` |

## 5. İlk başarısız koşular ve düzeltmeler (ölçüt gevşetilmedi)

Geliştirme sırasındaki duman sınamaları (kayıt dosyası yok, düzeltmeler):
- `stk2_defter_koru`: `stk_bakiye` güncellemesinde `record "old" has no field "iptal"` — plpgsql alanı koşul yanlışken de çözer. Tabloya göre iç içe blok + `to_jsonb` ile düzeldi.
- D1'de eski `stk_fis` yazmasını önce eski `fis_baslik_koru` reddediyordu (bizim ileti değil). Tetikleyici `aa_` ile yeniden adlandırıldı.
- `stk2_cevir`: `found` yanlış sorgudan sonra okunuyordu — sıra düzeltildi.

Kabul sınamasının ilk tam koşusundaki kalanlar (ilk koşunun çıktısı dosyaya yazılmadı; aşağıdakiler o koşunun ✗ satırlarıdır):
- **A0-1 / A0-3 ✗** — araç hatası: `pg_dump` her çalışmada rastgele `\restrict` anahtarı basıyor; şema özetinden yalnız bu iki satır çıkarıldı.
- **A0-2b ✗** — beklenti dardı: bozulan `stk_varyant` satırını araç yakaladı, eski tetikleyicinin `degisiklik` sayacını da (gerçek ikinci değişiklik). Ölçüt "bozulan tablo farkta" oldu; fark listesi çıktıda.
- **Ö-2b ✗** — sınama yükü: istemciden üretilen para yükünde cari satır kimliği sabitti; ikinci para fişi birinciyle çakıştı. Gerçek istemci her fişte yeni kimlik üretir; sınama her çağrıda tekil kimlik verir. Yan bulgu aşağıda (Y-1).
- Y1 zincirinin ilk koşusu tarayıcı yolu yüzünden hiç başlamadı (0 ölçüm; `cikti/y1-zincir-den210-m1-ilk-tarayici-yok.txt`), `PW_CHROMIUM` ile yeniden koşuldu.

## 6. Kalan eksikler / açık konular

1. **S-3** (stok satırı içeren grubun mali yarısı ayrıca yazılamaz): A1'de mali fiş yok, `stk2_fis_yaz` cariye yazmaz. Planın "A1'de kural yeri ve sınaması hazırlanır" kısmı YAPILMADI; ölçüt A4'te.
2. **Depo silme çöpe bağlı değil**: `stk2_depo_sil` yalnız hareketsiz, TRF'siz, varsayılan olmayan depoyu siler; çöp (`silinen_arsiv`) bir mevcut tabloya yazmak olacağından A1'de bağlanmadı.
3. **Birim pasife alma işlevi yok**: `birim.aktif` ve `urun_birim.aktif` var, fiş pasif birimi reddeder (M2049 / M2053); ayrı "birim pasif" işlevi yazılmadı.
4. **Alış kalemi rezervasyonları** eski yol korumasına alınmadı (yalnız `stok_rezervasyonlari`); D1'deki durumu A2/A3 kapsamında.
5. **Gerçek dönem açma / kesim** kapsam dışı: `stk2_donem_ac` yalnız yerel sınama içindir (açılış fişi, sayım, arşiv yok).
6. **Y-1 yan bulgu (mevcut kod, dokunulmadı):** `fis_satir_koru` 44. satırındaki `bag_sil` koşulu `car_hareket` üzerinde çalıştığında (ör. aynı kimlikli cari satırı `on conflict` güncellemesi) `record "new" has no field "gecmis_siparis_id"` hatası verir; yazma yine reddedilir ama ileti amaçlanan "Hareket değiştirilemez" değildir. Gerçek istemci yeni kimlik ürettiği için olağan akışta görünmez.
7. **A1-E** (ekranlar) BAŞLAMADI; sonraki aşamalara geçilmedi.
