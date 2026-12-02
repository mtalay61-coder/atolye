# 124 · Yayın paketi 1.744.98 — AÇIK-7 (2 Aralık) — ONAY BEKLİYOR

**Durum:** hazır, YAYINLANMADI. Main birleştirmesi, `surum.json` değişikliği, yayın ve canlı temizlik **ayrı onay** bekler. Canlı veriye
dokunulmadı; canlıdaki 91 satır değişmedi; deneme kayıtları duruyor.
Canlıda bugün: istemci **1.744.94** (`surum.json` 1.744.94, main `224bc48`), sunucu **Paket R sürüm 15** (bu yayın sunucuya dokunmaz).

| | |
|---|---|
| Yayın dalı | `claude/yayin-1744-98` (taban main `224bc48`; `claude/acik7-renk-kimlik` + bu paket) |
| Aday | `atolye-erp-v1.744.98.html` · SHA-256 **`2e5dd3832882fbd3d27ed077e55abdf2362ab12f662075da271ffe77d53f3404`** — testlerin koştuğu dosyanın KENDİSİ (yap.sh bir kez, `2c91712`); yayın dalında yeniden derleme aynı SHA'yı verdi, dosya commit'li baytlarla bırakıldı |
| Geri dönüş | `atolye-erp-v1.744.99.html` · SHA-256 **`913c23ba28851506d4bded612120210dabb746b89e026ab7d712c9368c331dc2`** (= 1.744.94 kodu, yalnız sürüm sabitleri; dal `claude/geri-donus-1744-99` `1af164f`) |
| Yayındaki | `atolye-erp-v1.744.94.html` · SHA-256 `5a2e3f74f9c52fc78be6e8748f3f78e0dd2d9d55779fdb7c7c353fe8b8021751` |

## 1. Ne değişiyor (kullanıcı kararlarıyla)

Canlı bulgu: Deneme Ürün'e 1047 / 1069 eklenince DENEME HAMMADDE satırı Bordo Süet satırından kopyalandı; ad "Standart", renk kimliği Bej.

1. **Yeni renge kopyalanan satır eski rengin kimliğini taşımaz** (055 `receteSatirKimlikTemizle`, `grupYeniRenkSatirlari`, 100 model rengi
   kopyası): adı değişen alanın kimliği düşer; kayıtta adın tek kaydı yazılır (çok kayıt → kullanıcıya sorulur; uydurma yok).
2. **Yeni renk kendi kimliğini taşır**: aynı tıklamada açılan model renginin kaydı (083 / 100 / 152) varyanta ve reçete satırına yazılır;
   depoda / Tanımlar'da henüz olmayan renk için ürünün kendi varyantında tek kimlik varsa o (045).
3. **Renksiz ile gerçek "Standart" kaydı AYRI** (045 `receteKimlikleriniYaz`, kullanıcı: "gerçek bir renk kaydının yalnız adı Standart olduğu
   için bağı silinmemeli"):

   | Satırın hammadde rengi "Standart" ve… | 1.744.98 |
   |---|---|
   | kimlik YOK | **renksiz** — kimlik yazılmaz; Tanımlar'daki "Standart" kaydına ad aramasıyla BAĞLANMAZ |
   | kimlik, adı "Standart" olan GERÇEK kayda çıkıyor | tutarlı — **bağ korunur** (yalnız adı yüzünden silinmez) |
   | kimlik, adı BAŞKA olan kayda çıkıyor (Bej) | **çelişki** — yeni / değişen satırda bağ silinir (satır renksiz) |
   | kimliğin kaydı okunamıyor | çelişki kanıtlanamaz — dokunulmaz (tahmin yok) |
   | satır değişmedi | **hiçbir durumda dokunulmaz** (mevcut veri bu katmanda değişmez) |

   Sunucu (Paket R) yer tutucu adlı alanın kimliğini tüketimde yok sayar (KR077): tüketim her durumda renksiz varyanta düşer. Bağ yalnız
   kayıttır; doğru tutulması kaydın yalan söylememesi içindir.
4. **Seçici**: kimliksiz / çelişkili hücre **"Renksiz"**, gerçek Standart kaydına bağlı hücre **"Standart (kayıt)"** yazar (`data-recete-renk-tur`;
   ipucu tüketimin renksize düştüğünü söyler). Değer ikisinde de "Standart".
5. **Renk adı değişikliğinde kimlik korunur** (046 + 045 yeniden adlandırma; kod değişmedi, birim testle doğrulandı).

`SURUM_NOTU` (1.744.98): "Yeni renk eklenince ya da reçete satırı kopyalanınca eski rengin kimliği taşınmıyor; adı "Standart" olup başka bir renge
bağlı satır renksiz oluyor, Tanımlar'daki gerçek "Standart" kaydına bağlı satırın bağı korunuyor; seçicide "Renksiz" ve "Standart (kayıt)" ayrı görünüyor"

## 2. Renksiz / gerçek "Standart" ayrımının testi

`test/birim-recete-renk-kimlik.js` · "RENKSİZ ile GERÇEK "Standart" KAYDI ayrımı (v1.744.98)" — hepsi ✓:

| # | Durum | Beklenen = sonuç |
|---|---|---|
| A1 | YENİ satır "Standart" + gerçek Standart KAYDI (r-standart) | bağ **korunur** |
| A2 | YENİ satır "Standart" + BAŞKA renk kaydı (Bej) | çelişki — bağ **silinir** |
| A3 | YENİ satır "Standart", kimlik yok (Tanımlar'da Standart kaydı var) | renksiz kalır — **bağlanmaz** |
| A4 | YENİ satır "Standart" + kaydı okunamayan kimlik | **dokunulmaz** |
| A5 | eski satırda hücre Bej → "Standart" + kullanıcı gerçek Standart kaydını seçti | bağ **korunur** |
| A6 | gerçek Standart kaydı yalnız Tanımlar listesinde (depoda yok) | bağ **korunur** |
| A7 | yeni mamul rengi, kaynak satırlar gerçek Standart kaydına bağlı | yeni satır aynı bağı **taşır**, mamul kimliği taşınmaz |

Ayrıca: `birim-recete-kimlik` özgün beklentisine döndü ("kopyalanan satırın gerçek Standart KAYDINA bağı korunur"); ekran sınaması
`ekran-recete-renk-kimlik` E3 (Taba satırının gerçek Standart bağı korundu) ve E4 (seçicide "Renksiz" ile "Standart (kayıt)" ayrı) — §3.

## 3. Sınama sonuçları

| Sınama | 1.744.94 (yayındaki) | 1.744.98 |
|---|---|---|
| `birim-recete-renk-kimlik` | 8 madde kaldı (1.744.97 dönemi ölçümü) | **26 / 26** |
| `ekran-recete-renk-kimlik` (PG, R15, gerçek "Renk ekle") | **2 geçti · 3 kaldı** — yeni satır `Standart/r-bej` (canlı hatanın kopyası), yeni rengin kimliği yok, seçicide ayrım yok | **5 / 5** |
| R15 ekran zinciri | — | Çıkan 14 · açılış kapısı 4 · reçete zinciri 12 · emir kimlik zinciri 8 · teslim × beden 5 · kısmi teslim 8 · ürün kartı 11 · teslim ölçümü (madde yok) · renksiz varyant 9 · reçete renk kimliği 5 — **hepsi temiz** |
| `./yap.sh` | — | bütün denetimler temiz, derleme OK; yayın dalında yeniden derleme **aynı SHA** |
| `./test/kosu.sh` | — | **275 senaryo · 275 AYNI · 0 FARKLI · 0 HATALI · 0 diğer**; birim ✗ yok; altın değişmedi |
| 1.744.99 `kosu.sh` (geri dönüş) | — | **275 senaryo · 275 AYNI · 0 FARKLI · 0 HATALI**; birim ✗ yok (`claude/geri-donus-1744-99`) |

Kayıtlar: `test/inceleme/kosu-1.744.98/kosu.log`, `test/inceleme/sonuc-1.744.98-r15/` (önce: `ONCE-1.744.94-recete_renk_kimligi.txt`).

## 4. Main'e girecek dosyalar

Dal main'in üzerine doğrusal (main'de dal dışı commit yok). **`surum.json` DEĞİŞMEZ** (1.744.94) — birleştirme kullanıcıya hiçbir şey değiştirmez.

| Dosya | Ne |
|---|---|
| `src/015-sabitler.jsx` | sürüm 1.744.98, not, geçmiş |
| `src/045-oku.jsx` | kayıt katmanı: renksiz / gerçek Standart / çelişki kuralı, `recetKimlikKaydiAdi`, ürünün kendi varyantından tek kimlik |
| `src/055-recete.jsx` | `receteSatirKimlikTemizle`; yeni renk kopyasında kullanılır |
| `src/083-mamul-renk-kodlama.jsx`, `src/100-app.jsx`, `src/152-stok.jsx` | model rengi kaydının kimliği varyanta / satıra |
| `src/160-urunkarti.jsx` | seçici "Renksiz" / "Standart (kayıt)" |
| `src/.satir-haritasi.json` | üretilen satır haritası |
| `atolye-erp-v1.744.98.html` | aday (SHA yukarıda) |
| `atolye-erp-v1.744.99.html` | geri dönüş (SHA yukarıda) |
| `test/birim-recete-renk-kimlik.js` (yeni), `test/birim-recete-kimlik.js`, `test/derle.js`, `test/kosu.sh` | birim testleri ve takım |
| `test/inceleme/ekran-recete-renk-kimlik.js` (yeni) + sonuç kayıtları | ekran sınaması ve çıktıları |
| `stok-v2/guvenlik/122-…`, `123-…` (temizlik SQL'leri ve belgesi), bu rapor | belgeler; **123 SQL'leri birleştirmeyle ÇALIŞMAZ** (kullanıcı elle, ayrı onayla) |
| `DEVAM-NOTU.md` | 1.744.98 kaydı |

Eski sürüm HTML'leri (1.744.48 / 83 / 85 / 87 / 89 / 90 / 94 / 95) olduğu gibi kalır; dalda kalan ara derlemeler (1.744.96 / 97) main'e girmez.

## 5. Yayın adımları (her biri ayrı onayla)

1. **Main birleştirmesi:** `claude/yayin-1744-98` → main (PR). `surum.json` 1.744.94 kalır. Doğrulama: main'de iki HTML'in SHA-256'sı yukarıdaki değerler.
2. **Geçiş:** main'de yalnız `surum.json`:
   ```json
   {"surum": "1.744.98", "url": "atolye-erp-v1.744.98.html", "not": "<SURUM_NOTU>"}
   ```
   Doğrulama: main ve sitedeki `surum.json` 1.744.98; siteden indirilen HTML SHA-256 `2e5dd383…3f3404`; Pages dağıtımı success.
3. **Cihazda:** sürüm 1.744.98; bir deneme ürününe yeni renk ekleyince reçete satırı renksiz ve seçicide "Renksiz"; gerçek Standart kaydına
   bağlı satırlarda (27001 / 27181) seçici "Standart (kayıt)" yazar ve bağ korunur.

## 6. Geri dönüş: 1.744.99

1. main'de yalnız `surum.json`:
   ```json
   {"surum": "1.744.99", "url": "atolye-erp-v1.744.99.html", "not": "Önceki sağlam sürüme (1.744.94) dönüş — işlev aynı, yalnız sürüm numarası yüksek"}
   ```
   HTML main'de **zaten hazır** (birleştirmeyle gelir) → geri dönüş yalnız bu dosya.
2. 1.744.99 > 1.744.98: cihazlar kendiliğinden geçer.
3. **Etki:** 1.744.94 davranışı — yeni renk kopyasında eski kimlik yine taşınabilir (bugünkü durum), seçicide "Standart" yazar. Veri dönüşümü
   yok; 1.744.98'in yazdığı kayıtlar 1.744.94 tarafından okunur (yalnız alan silinmiş / doğru kimlik yazılmış satırlar).
4. **R15 ile uyum:** 1.744.94 kodu R15 ile canlıda çalışıyor. Sunucu geri alınmaz.
5. **Sınama:** 1.744.99 `kosu.sh` 275 senaryo · 275 AYNI · 0 FARKLI · 0 HATALI; birim ✗ yok; yap.sh temiz.

## 7. Canlı temizlik — ayrı onay (`123-ACIK7-TEMIZLIK.md`)

- Kapsam **yalnız 2 çelişkili satır** (`recete-mx57c41f-kqkg`, `recete-mx57jlzr-bk39` — Deneme Ürün 1047 / 1069, ad "Standart", kimlik Bej).
  **89 satır gerçek "Standart" kaydına bağlı → ayrım kuralı gereği kapsam DIŞI.**
- Dosyalar (SHA-256): ön / son salt okur `7304b1340a78bea9c0e9b52bde20be5858fec062655e12727f4b80b480135ccc`, uygula
  `651e5a5695e6a4c0c3950e8e634d5b1569b7bf82af73fbf098b47ce9e613bce4`, geri al `b8245b11a646d1354b05512b9cd996e937823a2a448127958d7283b739a34833`
  — satır kimlikli, eski değer denetimli, tek işlem; yerelde T1–T8 temiz (tekrar, uyuşmazlık, geri alma birebir, CRLF).
- Temizlik tüketimi değiştirmez (sunucu bu kimliği zaten yok sayıyor). Yayından bağımsızdır; önce ya da sonra yapılabilir.

## 8. Açık kalanlar

AÇIK-5 (geri alma kalıntı alanları), AÇIK-6 (fasoncular iş verme listesinde yok), AÇIK-3, K1, `recete-genis`, SF-261130001; kural (3) (karışık
hammaddede renksiz önerisi — seçici artık "Renksiz" diye açıkça gösteriyor); deneme kayıtlarının temizliği (kullanıcı kararı).

## 9. Günlük — 2 Aralık 2026: HTML'ler main'de (adım 1 tamam)

Kullanıcı onayı: yayın dalını PR ile main'e birleştir; `surum.json` 1.744.94'te kalsın; 1.744.98'e geçiş ve 123 temizliği kapsam dışı.

- Birleştirme öncesi: dal HEAD `d44a234499bf6e3ac8818d7550a66945a6e92b33`, main `224bc488…` dalın atası.
  Daldaki özetler bu raporla aynı (98 `2e5dd383…3f404`, 99 `913c23ba…31dc2`). PR dosya listesinde (52 dosya) `surum.json` yok.
- PR mtalay61-coder/atolye#377, `merge` yöntemi, baş SHA'ya sabitlenerek birleştirildi → main `a6b75da72454d6a8993cdaa633e1b0ece3356be2`.
- Pages "pages build and deployment" (run 46833118960) → completed/success.

| Dosya | main SHA-256 | site (HTTP 200) SHA-256 |
|---|---|---|
| `atolye-erp-v1.744.98.html` | `2e5dd3832882fbd3d27ed077e55abdf2362ab12f662075da271ffe77d53f3404` | aynı |
| `atolye-erp-v1.744.99.html` | `913c23ba28851506d4bded612120210dabb746b89e026ab7d712c9368c331dc2` | aynı |

- `surum.json` main'de ve sitede `{"surum": "1.744.94", "url": "atolye-erp-v1.744.94.html", …}`: kullanıcılar 1.744.94'te.
- Canlı veriye dokunulmadı. Sıradaki adımlar (surum.json → 1.744.98, 123 temizliği) ayrı onay bekliyor.

## 10. Günlük — 2 Aralık 2026: surum.json → 1.744.98 (adım 2 tamam)

Kullanıcı onayı: yalnız `surum.json` ve yayını; canlıdaki iki reçete satırına (123) dokunulmaz; 1.744.99'a geri geçiş ayrı onayla.

- Dal `claude/surum-1744-98` (main `a6b75da` üstüne), tek değişiklik `surum.json`; `not` = 1.744.98'in `SURUM_NOTU`'su.
- PR mtalay61-coder/atolye#378 (dosya listesi yalnız `surum.json`), baş `4231846` sabitlenerek birleştirildi → main `1d66bd36dd47edcab8061fb24726f72719a0eef2`.
- Pages run 46834738141 → completed/success.
- main ve site `surum.json` bayt bayt aynı: `{"surum": "1.744.98", "url": "atolye-erp-v1.744.98.html", …}`.
- Hedef HTML sitede HTTP 200, SHA-256 `2e5dd3832882fbd3d27ed077e55abdf2362ab12f662075da271ffe77d53f3404` (main ile ve §3'teki sınanan dosyayla aynı), içinde `SURUM = "1.744.98"`.
- Canlı veriye dokunulmadı; 123 temizliği ve geri dönüş ayrı onay bekliyor.
