# Paket R sürüm 15 — uygulama ve geri alma paketi (1 Aralık 2026)

**Hiçbiri yapılmadı.** Bu belge onay için hazırlık; canlıya yazma, main, `surum.json` ve yayın ayrı açık onay ister. Paket yalnız SUNUCUDUR;
istemci yayını (1.744.94) bundan bağımsız ayrı bir karardır. Sürüm kapısı (`min_istemci_surum`) ve fiş kuralları (`fis_aktif`) DEĞİŞMEZ
(110: ikisi de kapalı; AÇIK-2 kullanıcı kararıyla "B" yoluyla, sürüm başlığından bağımsız kapandı).

## 1. Paket R sürüm 15 neyi içerir (canlıda R11 kurulu → tek adımda 15)

| Kural | Kod | Ne zaman reddeder |
|---|---|---|
| Sürüm 12 | KR094 | adımın reçete satırı var, hiçbiri emrin rengine uymuyor |
| Sürüm 13 | KR095 | ürünün reçetesinde satır var, hiçbiri emrin rengine uymuyor (adım adına bakılmaz; varsayılan "Üretim" adımı dahil) |
| Sürüm 14 | KR096 | bu teslimde adedi olan bir bedenin, adımın bir hammadde grubunda kapsamı yok (kimlikle; yalnız bu teslimin bedenleri; elle verilen / düşülen anahtar muaf) |
| Sürüm 15 | KR097 | üretim fişi işaretsiz (eski istemci, sürüm başlığından bağımsız), üretim bağı boş / kayıtsız, satır başka üretime bağlı, ya da türü değiştirilmiş fişle iş teslim alınıyor |

Hepsi `fis_kes` içinde, satır kurallarından SONRA, alt kayıtlardan (atama) ÖNCE: ret = tek işlem, hiçbir fiş / hareket / atama / miktar
yazılmaz. Fiş iptali (geri alma) bu yoldan geçmez. İletilerin önemli kısmı ilk 160 karakterde (istemcinin gösterdiği).

## 2. Dosyalar (dal `claude/paket-r-s15`, kod `5834330`, sınama `e8624fd`)

| Dosya | Rol | SHA-256 |
|---|---|---|
| `stok-v2/guvenlik/78-r-uygula.sql` | **UYGULA** (sürüm 15) | `684360b69c71cc7662b719c0cc6a37a688df626b609b3d649166ecab831f0c41` |
| `stok-v2/guvenlik/78-r-durum-salt-okur.sql` | genel durum (salt okur; R11 ile aynı dosya) | `de311258d2440c87f327a717bdbe0b80bdfa19da7bd24d0d33b8c1213925365d` |
| `stok-v2/guvenlik/112-r15-dogrula-salt-okur.sql` (`claude/paket-r-recete`) | yeni kuralların doğrulaması (salt okur) | `a5f261fae562ec79cb799806e56a1cf09172bca11504bd38834d2502a26c68ab` |
| R11 `stok-v2/guvenlik/78-r-uygula.sql` (`5de7526`) | **GERİ İNİŞ** R15 → R11 | `92857e1a62b947630c1356a3b388e7f3b7b3701a3a4712856f21b7eb6f061f9d` |
| `stok-v2/guvenlik/78-r-durdur.sql` (sürüm 15) | durdurma kipi (tümden kaldırma öncesi) | `2246125e7bff12ba9cc3aa5c334beceb6b5c6eff2b627024f10daac0e132452a` |
| `stok-v2/guvenlik/78-r-surdur.sql` (sürüm 15) | durdurmayı kaldır | `b9412a0f08c396e55269a9b15186da620c8822102c17a56dcb5435e0cd0a1736` |
| `stok-v2/guvenlik/78-r-geri-al.sql` | paketi tümden kaldır (R11 ile aynı dosya) | `a9f067c1ebeb1de5604af848d3b38929402cf9efeefed5fb3b50d03df7c724cf` |

Uygula dosyası koşulludur: postgres rolü değilse, Paket R sürüm 8 önkoşulu (fis_kes / B4) yoksa ya da `stk_yaz` / `stk_fis_kaydet` /
`fis_kes` beklenen biçimde değilse "Hiçbir şey değişmedi" ile durur; zaten kuruluysa aynı yamayı ikinci kez yapmaz. İlk ifade (do bloğu)
ya bütünüyle uygulanır ya hiç.

## 3. Sıra ve her adımdaki doğrulama (her adım ayrı onay)

| # | Adım | Doğrulama — beklenen |
|---|---|---|
| 0 | ÖNCE (salt okur): `78-r-durum-salt-okur.sql` + `112-r15-dogrula-salt-okur.sql` + `107` | durum `99|GENEL|KURULU`; 112: sürüm **11**, KR094–KR097 **yok**, teslim denetimi çağrısı 1, dışarıdan çağrılamaz "evet", kapı BOŞ · false; 107: açık üretim ve açılış engeli (bugün 0 / 0) |
| 1 | Taze yedek (gece yedeği iş akışı) | koşu success; "SINAMA TAMAM … canlıyla AYNI"; OneDrive "bayt bayt aynı" |
| 2 | UYGULA: `78-r-uygula.sql` (sürüm 15) SQL Editor'da tamamı, bir kez Run | çıktı hatasız; aynı dosyanın sonundaki durum sorgusu `99|GENEL|KURULU` |
| 3 | SONRA (salt okur): `112` + `78-r-durum-salt-okur.sql` | 112: sürüm **15**, KR094 / KR095 / KR096 / KR097 hepsi **var**, teslim denetimi çağrısı **1**, dışarıdan çağrılamaz **evet**, kapı **BOŞ · false** (değişmedi); durum KURULU |
| 4 | Cihazda deneme (ayrı onay): yayındaki 1.744.90 ile reçetesi tam bir ürünün bir adımını teslim al, sonra geri al | teslim kabul; fişte tüketim reçeteye göre; geri alma kabul ve stok başa döner. (Reçete eksik bir rengi / bedeni teslim etmek ret iletisini gösterir — isteğe bağlı) |
| 5 | Gözlem: 110 / 107 bir gün sonra | yayından sonra işaretsiz ÜRT fişi 0; beklenmeyen ret bildirimi yok |

## 4. Geri dönüş

- **Sorunda R11'e geri iniş:** R11'in `78-r-uygula.sql`'i (`5de7526`, SHA yukarıda) çalıştırılır → 112: sürüm 11, KR094–KR097 **yok**;
  işlevler R11 kurulumuyla **birebir** (zincirde 11 → 15 → 11 sınandı: `sonuc-s15/OZET.txt` "geri iniş"). Veri değişmez (paket yalnız yeni
  teslimi reddeder, mevcut kayda dokunmaz).
- **Tümden kaldırma (gerekirse):** `78-r-durdur.sql` → `78-r-geri-al.sql` → durum `KURULU DEĞİL`, bütün public işlevleri özgün (zincirde
  dört LF / CRLF sırası). Durdurma kipinde 1.744.69+ istemci reçeteli teslimi göndermez (103 §4b) — yalnız kaldırma öncesi kısa ara.
- İstemci tarafı değişmez; 1.744.94 yayını ayrı kararsa geri dönüşü 1.744.95'tir (108).

## 5. Sınama özeti (yerel; `claude/paket-r-s15` `e8624fd`, `test/inceleme/sonuc-s15/OZET.txt`)

| Sınama | R15 | Önce |
|---|---|---|
| `r-isaretsiz` (yeni): işaretsiz teslim / ara proses / işçilik (I1–I4), bağ boş / kayıtsız / başka üretim / tür değiştirme / tüketimsiz kapatma (B1–B6), işaretli ama tüketim eksik / yanlış (T1–T7), geçerli akışlar (G0–G7, eski işaretsiz teslimin geri alınması dahil), sınır (S1) | **32 / 32** | R14 27 / 27 (I ve B **kabul** ediliyordu) |
| `r-kismi-32`: 20 + 12 = 32 çift (elle yok / tamamı elle / karma / R14 muafiyeti / muafiyet yok) | 24 / 24 | R13 23 / 23 (M4 kabul = açık) |
| `r-beden-kapsam` · `r-recete-acik` · `r-teslim-beden` · `r-yerine` · `r-sunucu` · `y` · `s` · `surum-kapisi` | 14 · 24 · 64 · 28 · 149 · 38 · 30 · 10 — hepsi tam | — |
| kurulum / geri alma LF·CRLF dört sıra · yükseltme 9 → 15, 14 → 15 · geri iniş 15 → 11 | özgün / birebir | — |
| Ekran 1.744.94 (aday) | çıkan 14/14 · açılış 4/4 · reçete 12/12 · emir 8/8 · teslim × beden 5/5 · kısmi 8/8 · ürün kartı 11/11 | — |
| Ekran 1.744.95 (= yayındaki 1.744.90 kodu) | reçete / emir / teslim × beden / kısmi / ürün kartı tam; çıkan 9/14 ve açılış 1/4 BEKLENEN (eski gösterim, kapı yok); durdurma 2/3 (R'den bağımsız) | — |
| Ekran 1.744.91 (işaretsiz eski istemci) | uyumlu teslim KR097 ile durdu, hiçbir tabloda değişiklik yok → durdurma 3/3 (sınama güncellendi); reçete rengi 2/3 (bilinen yol 3) | R14'te teslim geçiyordu |
| `r-api` (yerel Supabase, gerçek giriş) | 29/29 + 67/67 | — |

**Gerekçeli beklenti değişiklikleri (bu turda):** işaretsiz (eski istemci) teslim maddeleri sürüm ≥ 15'te KR097 bekler (`r-recete-acik` C1 /
K3 / K4 / K9, `r-beden-kapsam` B10, `r-teslim-beden` E1, `surum-kapisi` T2, `ekran-recete-renk-tuketim` eski istemci uyumlu teslim);
`r-recete-acik` K6 / K7 işaretli yüke çevrildi (ölçtükleri KR095, eski istemci değil). Hepsi R14'te eski beklentiyle de geçiyor.

## 6. Sınırlar ve açık kalanlar

- **S1:** bağsız genel stok girişi (Giriş fişi; üretim bağı ve iş teslimi yok) teslim sayılmaz, kabul edilir — normal stok işlemi.
- Fiş kuralları (9) kapalıyken tablolara fis_kes dışından doğrudan yazma bu paketin kapsamı dışında (110: başlıksız yazma hiç yok).
- Ek malzeme / artan iadesi satırları reçete bağı taşımaz; teslim yükünün tasarımı gereği kabul edilir (bağlı tüketim ayrıca denetlenir).
- AÇIK-3 (tamir seçimi, eski kalan iş, durdurma kipi), ürün kartı 5a ön koşul sertleştirmesi, K1, `recete-genis`, SF-261130001 — açık.
- 1.744.91 dalı main'e girmemeli; R15 kurulduktan sonra açılsa bile üretim teslimi KR097 ile durur (sürümden bağımsız).

## 7. Uygulama günlüğü (1 Aralık)

- Kullanıcı onayı: ön doğrulama + taze yedek; koşullar sağlanırsa YALNIZ `78-r-uygula.sql` (SHA-256 `684360b6…1f0c41`) kurulumu. Main,
  `surum.json`, yayın, canlı deneme teslimi kapsam dışı.
- **Adım 1 · taze yedek:** koşu `46730084015` (19:46 UTC) success — döküm 84 sn, 45 tablo · "SINAMA TAMAM … canlıyla AYNI" · OneDrive
  `2026-12-01-2247` 12 dosya "bayt bayt aynı" · 20 klasör, 0 silindi.
- **Adım 0 · ön doğrulama:** canlıda SQL çalıştırma erişimi yok (gizli anahtar kullanılmaz); `78-r-durum-salt-okur.sql` (de311258…) ve
  `112-r15-dogrula-salt-okur.sql` (a5f261fa…) kullanıcıya gönderildi, sonuç bekleniyor. Kurulum dosyası ön doğrulama koşulları sağlanınca
  gönderilecek.
- **Adım 0 · ön doğrulama sonucu (kullanıcının çıktısı):** durum `99|GENEL|KURULU`, sürüm 11, Paket Y / S önkoşulları evet, işlevler
  dışarıdan çağrılamaz, bugün reddedilecek satır 0 / 0 / 0, kimliksiz emir 0 / 1. 112: sürüm 11 · KR094–KR097 yok · teslim denetimi
  çağrısı 1 · dışarıdan çağrılamaz evet · kapı BOŞ · fiş kuralları false · açık üretim 0. **Bütün koşullar sağlandı** → kurulum dosyası
  (`684360b6…1f0c41`, yeniden denetlendi) kullanıcıya gönderildi.
- **Adım 2 · kurulum:** kullanıcı `78-r-uygula.sql` (`684360b6…1f0c41`) dosyasını SQL Editor'de çalıştırdı.
- **Adım 3 · kurulum sonrası genel durum (kullanıcının çıktısı):** `99|GENEL|KURULU` · satır 8 **sürüm 15** (oturumlu kullanıcı sorabilir
  evet) · tetikleyici 1 · işlevler 4/4 · fiş yolu stk_yaz / stk_fis_kaydet evet · dışarıdan çağrılamaz evet · Paket Y / S önkoşulları evet ·
  reçete satırı 222 (bilgi değerleri kurulum öncesiyle aynı) · reddedilecek 0 / 0 / 0 · kimliksiz emir 0 / 1. Beklentiyle uyumlu.
  112 kurulum sonrası çıktısı (dört kural, çağrı sayısı, kapı) bekleniyor.
