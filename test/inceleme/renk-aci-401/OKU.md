# Renk açı fotoğrafları — inceleme düzeltmesi: aday 1.744.401 / geri dönüş 1.744.402 (9 Aralık)

> **GEÇERSİZ KILINDI (9 Aralık, 1.744.417):** §1'deki "satır yok → ulaşmadı (doğrulandı), kaydedilmedi" ve "satır var → silme
> ulaşmadı, fotoğraf duruyor (doğrulandı)" satırları YANLIŞTI. İlk yazma sunucuda kilitte beklerken doğrulama okuması önce
> dönebiliyor; okuma yalnız olumlu sonucu kanıtlar. 417'de bu durumlar "şu an görünmüyor / görünüyor — sonuç belirsiz" + arka planda
> yeniden denetim oldu. 401 / 402 yayınlanmaz (terk). Güncel belge: `test/inceleme/renk-aci-417/OKU.md`. Bu belge kayıt için duruyor.

Önceki hâl: `test/inceleme/renk-aci-385/OKU.md` (aday 385 / geri dönüş 386, commit `4a051f4`, PR #421 taslak). Bu klasör, PR #421
incelemesinde istenen üç değişikliği ve kanıtlarını tutar:

1. Yanıt kaybında ekleme / silme sonucu **sunucudan okunarak doğrulanır**. Doğrulanamazsa ekranda "**Sonuç belirsiz**" yazar, kesin
   başarısızlık bildirilmez. Yeniden deneme çift kayıt üretmez.
2. Tablo yetkileri gereken işlemlerle sınırlandı. **TRUNCATE, REFERENCES ve TRIGGER açıkça kaldırıldı.** Bu, gerçek `authenticated`
   rolüyle önce / sonra sınandı.
3. **Okumanın giriş yapmış bütün hesaplara açık olması AYRI bir erişim kararı olarak AÇIK kaldı.** Kabul edilmiş sayılmaz (§4).

Canlı SQL çalıştırılmadı. Birleştirme, `surum.json` ve etkinleştirme yapılmadı. Commit'li 385 / 386 HTML'leri değiştirilmedi.

## 1. Yanıt kaybı: ne değişti (`src/116-renk-aci-gorsel.jsx`)

`supabaseIstek` (030) yazmayı 3 kez yeniden dener: 700 / 1500 / 3000 ms. İki tür hata "sonuç bilinmiyor" sayılır (`renkAciBelirsizMi`):

- `agHatasi`: istek ya da yanıt ağda düştü.
- `agGecidi`: 5xx döndü ve veritabanı kodu yok, yani ağ geçidi düştü.

Bu iki durumda istek sunucuda işlenmiş olabilir. 385 bunu "kaydedilmedi" diye bildiriyordu. Ölçümde satır sunucudaydı (§5, Y1b).

**Ekleme** (`renkAciEkle`): POST hata verirse ve hata belirsizse ya da `23505` ise, satır **kendi id'siyle** okunur (`renkAciSatirOku`).

| Sunucudan okuma | Önceki hata | Ekran |
|---|---|---|
| satır var | belirsiz / 23505 | Kart eklenir. Bilgi: `"X" sunucuya kaydedildi (yanıt gecikti; kayıt sunucudan doğrulandı).` |
| satır yok | 23505 | Özgün hata gösterilir: başka bir satır aynı adı tutuyor, yani gerçek ret. |
| satır yok | belirsiz | `"X" sunucuya ulaşmadı — sunucuda bu kayıt yok (doğrulandı), kaydedilmedi. Bağlantıyı kontrol edip yeniden deneyin.` |
| okuma da düştü | belirsiz | **`Sonuç belirsiz: "X" gönderildi ama sunucudan yanıt alınamadı ve kayıt doğrulanamadı — sunucuya kaydedilmiş olabilir. Bağlantı gelince bu pencereyi kapatıp yeniden açın (liste sunucudan okunur). Aynı açıyı yeniden eklemek çift kayıt oluşturmaz.`** Ekran değişmez. |

**Silme** (`renkAciSil`): DELETE belirsiz hata verirse satır id'siyle okunur.

| Sunucudan okuma | Ekran |
|---|---|
| satır yok | Kart düşer. Bilgi: `"X" silindi (yanıt gecikti; sunucudan doğrulandı).` |
| satır var | `Silme sunucuya ulaşmadı — fotoğraf sunucuda duruyor (doğrulandı)…` |
| okuma da düştü | `Sonuç belirsiz: silme gönderildi ama … fotoğraf silinmiş olabilir…` Ekran değişmez. |

DELETE 0 satır döndürürse (satır yok) artık hata sayılmaz. Yanıtı kaybolmuş bir önceki deneme ya da başka bir cihaz onu silmiştir.
Kart bellekten düşer, liste yeniden okunur ve şu bilgi çıkar: `"X" sunucuda artık yok (silinmiş) — liste yenilendi.`

**Pencere her açılışta listeyi sunucudan okur** (`useEffect(…, [urun.id])` → `renkAciListeYukle(urun.id, true)`). "Sonuç belirsiz"
iletisinin "kapatıp yeniden açın" önerisi buna dayanır.

Korunanlar:
- Bekleyen yazma defterine bu tablo DÜŞMEZ. Bu, önceki kullanıcı kararı: onay gelmeden gösterilmez. Ekran sınamasında C8 bunu
  denetler.
- Çevrimdışı kilit ve yazma kapısı aynen duruyor. Bu değişiklik onlara dokunmadı.

### Neden çift kayıt olmaz

- Satır kimliği (`urg-…`) **istemcide bir kez** üretilir. `supabaseIstek` yeniden denemelerinde **aynı gövde, aynı id** gider. İlk
  istek sunucuda işlendiyse sonraki deneme birincil anahtardan (`urun_renk_gorselleri_pkey`) `23505` alır. İstemci bu hatayı "zaten
  var mı?" diye okur ve satırı bulur.
- Kullanıcı aynı açıyı elle yeniden eklerse yeni bir id oluşur. Bu durumda tekil indeks `urg_tek_aci (urun_id, renk_anahtar,
  lower(aci))` ikinci satırı reddeder.
- Ölçüm (§5 Y1): köprüye ulaşan istekler şunlardı: `POST 201` (yanıt düşürüldü), yeniden deneme `POST 409 23505 pkey`, doğrulama `GET
  200`. Sunucuda **tek** "Yandan" satırı var.
- Ekran sınamasında C3: belirsiz kalan "Arkadan" yeniden eklendi, ama sunucuda ikinci satır oluşmadı (1 satır).

## 2. Tablo yetkileri (`urun-renk-gorselleri.sql`)

Supabase'in varsayılan ayrıcalıkları yeni tabloya `anon`, `authenticated` ve `service_role` için **ALL** verir. 385'in dosyası `anon`'u
kaldırıyor ama `authenticated`'a `ALL` bırakıyordu. TRUNCATE satır tetikleyicilerini (`arsiv_silinen`, `urg_satir_koru`) ve RLS'i
**atlar**. Giriş yapmış herhangi bir hesap tabloyu arşivsiz boşaltabiliyordu (ÖNCE Y4: 0 satır kaldı, arşivde 1 satır vardı).

Yeni hâl:

```sql
revoke all on public.urun_renk_gorselleri from public, anon, authenticated;
grant select, insert, update, delete on public.urun_renk_gorselleri to authenticated;
-- service_role varsa: revoke all + yalnız aynı dört yetki
```

Kurulumun son `select`'ine iki doğrulama satırı eklendi:

- `authenticated yetkisi (beklenen DELETE,INSERT,SELECT,UPDATE)`
- `TRUNCATE / REFERENCES / TRIGGER yetkisi olan rol (sahip hariç)` = 0

`GENEL KURULU` artık bu iki koşulu da ister.

### Gerçek rolle sınama: `yetki-sinama.sh` + `yetki-sinama.sql`, çıktı `yetki-sinama-cikti.txt`

Sınama yerel PostgreSQL'de yapıldı. Supabase rolleri gerçek adlarıyla kuruldu: `anon`, `authenticated`, `service_role`. Tablo
sahibi `postgres`. Her denemede `set role authenticated` ve `request.jwt.claims` ayarlandı. Sınama önce 4a051f4'ün SQL'iyle (ÖNCE),
sonra bu dalınkiyle (SONRA) koşuldu.

| Denetim | ÖNCE (4a051f4) | SONRA (401) |
|---|---|---|
| Y1 `authenticated` yetkileri | DELETE,INSERT,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE | **DELETE,INSERT,SELECT,UPDATE** |
| Y1 `service_role` | (yok) | DELETE,INSERT,SELECT,UPDATE |
| Y2 `has_table_privilege` matrisi (3 rol × 7 yetki) | authenticated 7/7 | authenticated 4/7; TRUNCATE / REFERENCES / TRIGGER `f` |
| Y3 authenticated (Yönetici) ekle / oku / güncelle / sil | olur | **olur** (uygulamanın ihtiyacı bozulmadı) |
| Y4 authenticated `TRUNCATE` | **tablo boşaldı (0), arşiv 1** | **`permission denied`**, 2 satır duruyor |
| Y6 yetkisiz hesap (yalnız üretim) okuma | okur | okur (**açık erişim kararı**, §4) |
| Y7 yetkisiz hesap yazma | 42501 (satır kuralı) | 42501 |
| Y8 anon okuma | `permission denied` | `permission denied` |

REFERENCES'ı geçici tabloyla deneyen bir adım (Y5) geçersiz çıktı: PostgreSQL geçici tablodan kalıcı tabloya yabancı anahtara izin
vermez. Bu adım kaldırıldı. REFERENCES'ın kalktığı Y1 / Y2 matrisinde görülüyor.

Not: bu sınama canlı Supabase üzerinde DEĞİL, yerel PostgreSQL'de yapıldı. Canlıda kurulum çıktısındaki iki yeni doğrulama satırı
aynı şeyi gösterir.

## 3. Geri alma (`urun-renk-gorselleri-geri-al.sql`, değişmedi) — `olcum/dokum-geri-al.sh` → `olcum/dokum-geri-al.txt`

Geri alma şunları KALDIRIR:
- `authenticated` yetkileri.
- Tablo adı `urun_renk_gorselleri` olmaktan çıkar ve `urun_renk_gorselleri_kapali` olur. İstemci "kapalı" yazar.

Geri alma şunları KORUR:
- satırlar
- indeksler (`urg_tek_aci`, `urg_urun`, pkey)
- kısıtlar
- RLS ve `giris_yapmis_hersey` politikası
- tetikleyiciler ve `urg_satir_koru` işlevi
- silme arşivi (`cop_kutusu`) satırları
- **`service_role`'ün dört yetkisi `_kapali` tabloda kalır**: SELECT / INSERT / UPDATE / DELETE. Yalnız sunucu anahtarıyla
  erişilebilir; istemci bu anahtarı taşımaz. Kaldırılması istenirse ayrı bir satır gerekir. Bu değişikliğe eklenmedi.

Döküm: `pg_dump` tablo satırlarını görsellerle birlikte içerir. Arşivde silinen görsel durur. Ayrıntı `renk-aci-385/OKU.md`
"Yedek" bölümünde.

## 4. AÇIK ERİŞİM KARARI: okuma (kabul edilmedi, kullanıcıda)

Politika `giris_yapmis_hersey` `authenticated`'a okuma verir. Bu yüzden **giriş yapmış her hesap bütün ürünlerin açı fotoğraflarını
okuyabilir.** Buna stok yetkisi olmayan ya da kullanıcı listesinde bulunmayan hesaplar da dahil:
- `olcum/yanit-kaybi-*.txt` Y4: Yönetici, yalnız-üretim ve listede olmayan hesabın üçü de 200 aldı. Jetonsuz istek 403 aldı.
- `yetki-sinama` Y6 aynı sonucu verdi.

Yazma satır kuralıyla (`urg_satir_koru`) stok modülünde kaydetme / düzenleme yetkisine bağlı.

Bu, uygulamanın öteki tablolarıyla aynı model. Ana renk fotoğrafı `urunler.renk_resimleri` de böyle. Yine de bu bir **erişim
kararıdır** ve bu değişiklikte **kabul edilmiş sayılmadı**. Kurulum dosyasının başında da "AÇIK ERİŞİM KARARI (kabul edilmedi,
kullanıcıda)" diye yazılı.

Seçenekler (karar kullanıcının):
- (a) Bugünkü gibi kalsın.
- (b) Okuma da satır kuralıyla stok okuma yetkisine bağlansın. Bu, politika değişikliği ve yeni sınama gerektirir.

Ölçüm notu: Y4'teki "(fikstürdeki roller)" satırı, ölçüm betiğinin var olmayan bir tabloyu (`stk_kullanicilar`) sorgulamasından gelen
zararsız bir hata. Hesapların rolleri fikstürden okunamadı. Sonuç satırları köprünün gerçek yanıtlarıdır.

## 5. Ölçümler (`olcum/`)

| Dosya | Ne |
|---|---|
| `olcum-yanit-kaybi.js` | Gerçek PG köprüsüyle çalışır. Köprü isteği işler, yanıtı tarayıcıya **vermez** (`__yanitla`). Y1: ekleme yanıtı düşer. Y1b: yanıt düşer, ardından yeniden denemeler de düşer. Y2 / Y2b: aynısı silme için. Y3: arşiv. Y4: okuma yetkisi. |
| `yanit-kaybi-once-385.txt` | 385 ile. Y1: "aynı adlı açı zaten var" hatası (kendi satırı!). Y1b: "kaydedilmedi", ama satır sunucuda. Y2: "bulunamadı" hatası. Y2b: "kaydedilmedi", ama satır silinmiş. |
| `yanit-kaybi-sonra-401.txt` | 401 ile. Dört durumda da hata yok, "doğrulandı" / "artık yok" bilgisi çıkıyor. Ekran = sunucu. Yeniden açınca aynı. |
| `olcum-yayin-paketi.js` | **Commit'li yayın HTML'ini** açar (sha denetimli, React esm.sh'tan). Kart ve katalog açılır, açı tablosuna istek sayılır. |
| `yayin-paketi-402.txt`, `yayin-paketi-386.txt` | Başlık doğru. Açı düğmesi 0, katalogda şerit yok, açı tablosuna 0 istek. Tablodaki satırlar değişmedi. Sayfa hatası 0, dış istek 0. |
| `dokum-geri-al.sh` / `.txt` | Döküm içeriği ve geri almanın kaldırdıkları / korudukları (§3). |
| `maskele.sh` | Çıktılardan geçici yolları, ev dizinini, test e-postalarını ve ANSI kodlarını siler. |

Ekran görüntüleri (`olcum/goruntu/`):
- `ekran-C2-sonuc-belirsiz.png`: "Sonuç belirsiz" iletisi, ekran değişmemiş.
- `yanit-kaybi-Y1b-385.png` (385: "kaydedilmedi") ve `yanit-kaybi-Y1b-401.png` (401: "doğrulandı").
- `yayin-386-kart.png`, `yayin-386-katalog.png`, `yayin-402-kart.png`, `yayin-402-katalog.png`.

## 6. Sürümler

29. düzen. Ayrıntı `stok-v2/guvenlik/167-YAYIN-SIRASI.md`, denetim `test/birim-surum-sirasi.js` (0 kaldı).

| Numara | Ne | sha256 |
|---|---|---|
| 1.744.401 | aday (bu dal) | `f08b2a84c50ace132014ceafebec9e07726a1ab945c71a259e63c43171582aad` |
| 1.744.402 | geri dönüş = 370 kodu (`3d63b45` + yalnız sürüm alanları; `fark-370-402.diff`, 9 satır) | `d53c307b1d0fad0096b3f44cc28b3f81cf210a4f26ae8bc45055aaaa3a240362` |
| 1.744.385 / 386 | **terk**: derlendi, yayınlanmadı, HTML'leri değiştirilmedi | `90ffe24c…67cc` / `06b9533d…2e6f` |
| 387–400 | terk (hiç derlenmedi) | — |
| 403 / 404 | ambalaj (geri dönüş kodu 401) | derlenmedi |
| 405–416 | derin (370→405, 356→406, … 124→416; 411 = 283 ayrılmış) | derlenmedi |

`urun-renk-gorselleri.sql` sha256 `b320cce2c322a4ce58ca34914a07edc845d5ca627b7e7deca516dd75d137097b`. Geri alma dosyası değişmedi
(`d19eca5d…9adbd`).

Derleme çıktıları: `yap-401.txt`, `yap-402.txt`. 402, main `3d63b45`'ten ayrı bir çalışma ağacında yalnız `015` değiştirilerek derlendi.

## 7. Testler

- `test/ekran/ekran-renk-aci.js` → `ekran-renk-aci.txt` (maskeli): **34 geçti, 0 kaldı.** Bu dosya için yeni C aşaması eklendi:
  yanıt kaybı. Ayrı DB, yeniden deneme 30 ms. C1–C8 şunları kapsar:
  - C1: ekleme doğrulandı, tek satır.
  - C2: ekleme belirsiz kaldı, "kaydedilmedi" denmedi; yeniden açınca satır görünüyor.
  - C3: aynı açı yeniden eklenince ikinci satır oluşmadı.
  - C4: ekleme sunucuya ulaşmadı; "kaydedilmedi (doğrulandı)".
  - C5: silme doğrulandı.
  - C6: silme belirsiz kaldı; yeniden açınca satır yok.
  - C7: silme sunucuya ulaşmadı; "sunucuda duruyor (doğrulandı)".
  - C8: bekleyen yazma defterinde bu tablo yok.

  B6'nın beklentisi bilerek değişti. Eski "Sunucuya ulaşılamadı — kaydedilmedi" yerine artık doğrulanmış "sunucuda bu kayıt yok
  (doğrulandı), kaydedilmedi" bekleniyor.
- **Oynaklık:** ilk tam ekran koşusu 4 denemenin 1'inde C aşamasının `pencereAc` adımında zaman aşımına düştü. Ekran görüntüsü
  alınamadı, sebep bilinmiyor. Sonraki 3 tam koşu 34/0 verdi. Kanıt olmadığı için "çözüldü" denmiyor.
- `test/birim-surum-sirasi.js`: 0 kaldı.
- Tam koşu (`test/kosu.sh`, KOSU_IS=6, 401 kodu) → `kosu-401.txt` (maskeli): **285 senaryonun 285'i AYNI** (`standart-form` dahil; 385'te güncellenen altınla). Birim testlerinde `✗` yok. `surum-sirasi 0 kaldı`, `rc=0`, "tarayıcı testleri temiz".
