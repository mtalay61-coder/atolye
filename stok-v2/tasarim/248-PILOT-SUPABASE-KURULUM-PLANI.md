# 248 — Pilot Supabase kurulumu: dosya, sıra, doğrulama (18 Aralık 2026; paket 1.744.959 — HR-1 sonrası `276db505`, önce `42d8725b`)

Kullanıcı (18 Aralık): "yeni Supabase pilot kurulumunu hangi dosya, hangi sıra, hangi doğrulama şeklinde somutlaştır. Önce boş proje
kimliğini doğrula; eski projeye dokunma. Kurulumu henüz çalıştırma. Gerçek JWT/PostgREST, işlev hakları, yetkisiz erişim ve Realtime
kontrolleri pilot kabulünün önkoşulu olarak kalsın."

**Bu belge YALNIZ PLANDIR — hiçbir adım çalıştırılmadı.** 245 §A'yı (deneme projesi A1–A4) bu pakete göre somutlaştırır ve onun yerine
geçer; 245 §B (canlı geçiş), §C (silme) ve §D (yayın) aynen kapsam dışıdır. Pilot kurulumunun kabulü canlı geçiş, genel kullanım ya da
mali gizliliğin tamamı için kabul DEĞİLDİR.

## 0. İlkeler

- Claude projeye bağlanmaz, SQL çalıştırmaz, parola / gizli anahtar görmez. Her adımı kullanıcı çalıştırır; Claude çıktıları karşılaştırır.
- **Dokunulmayacak projeler** (hiçbirinde komut çalıştırılmaz, hiçbiri silinmez):
  - `mqdgucoomgqcvhvgixbl` — canlı (kur.sh supabase kipi bu kimliği adlarda görürse bağlanmadan durur);
  - `drtmnovafswzcmpacubl` — G-25 deneme projesi (kur.sh bu kimliği TANIMAZ; korumayı P-0a elle denetimi ve P-0b "boş mu" sağlar);
  - B4 yalıtılmış deneme projesi: **kimliği DOĞRULANAMADI** (18 Aralık; bütün uzak dallar ve git geçmişi `<20 harf>.supabase.co` için
    tarandı → yalnız canlı ve G-25 kimliği var; `27-b4-deneme` kimliği ortamdan alır, `PAKET-B4-YALITILMIS-DENEME.md` "hiçbir adım
    uygulanmadı" der; B4 projesinin açıldığına dair kayıt da yok). Kimlik UYDURULMAZ; pilot ref'i canlı ve G-25'ten farklı olmalı, B4
    ile çakışmadığı kullanıcı beyanıyla kaydedilir.
- Pilotta gerçek firma verisi yok. Main'e firma kodu / adres eklenmez; yayın yok; silme yok (gereken olursa ayrı onay).
- Paket SABİTTİR: pilot sırasında kaynak değişmez. Pilotta bir adım düşerse yarım projeye elle yama yapılmaz — sorun yerelde yeniden
  üretilir, düzeltme yeni sürümle pakete girer, pilot projesi kullanıcı kararıyla yeniden açılır.

## 1. Girdi — sabit paket

| Öğe | Değer | Kaynak |
|---|---|---|
| Paket commit'i | **`276db505`** (HR-1, §2.3; uygulama dalı `claude/model2-yerel`). İlk sabit paket `42d8725b` pilotta adım 75'te durdu — artık KULLANILMAZ | — |
| Manifest (HR-1) | `stok-v2/temiz-kurulum/PAKET-MANIFEST-1.744.959-hr1.txt` — 42d8725b'ye göre §1'de yalnız adım 74–80 değişti (önkoşul do bloğu sıralamasına `collate "C"`) | `ONCEKI=42d8725b paket-manifest.sh 276db505` |
| Manifest (ilk paket) | `stok-v2/temiz-kurulum/PAKET-MANIFEST-1.744.959.txt` — 107 adım, kip, kaynak, git blob, uygulanan sha256; Edge Function özetleri; istemci | `test/temiz-kurulum/paket-manifest.sh` |
| bc4b4b86 farkı | Pakette YALNIZ adım 95 (`M10-siparis-uretim.sql`, `service_role` revoke); taze kurulum şeması iki commit'te birebir | manifest başlığı + §5 |
| Beklenen kurulum özeti | açık dönem D1 · sürüm kapısı 1.744.959 · gizlilik cari / sipariş / teklif / ürünler açık · 140 tablo · 78 görünüm · 649 işlev · parmak izi `7c26f4b1f160d026a42181b4c8f5e391` · iş verisi 0 | yerel `tk_pm42` (42d8725b ağacından) = `tk_son` |
| Beklenen hak envanteri | `stok-v2/pilot/p2-hak-beklenen-1.744.959.txt` (1311 satır; anon yalnız `yonetici_mi`) | `stok-v2/pilot/p2-hak-envanteri-salt-okur.sql`, `tk_pm42` ve `tk_son` aynı |
| İstemci | `atolye-erp-v1.744.959.html` sha256 `cfdf48d3eae370af8a360ababfac6a90753ba2f70f1250ff34ebf86dc4705dc6` (iki derlemede aynı; commit'lenmedi) | manifest §4 |
| Yerel kabul kanıtı | 959 son aday koşusu (241 §10.11.3, §10.11.4) | — |

## 2. Sıra

| Adım | Kim / nerede | Dosya / komut | Doğrulama | DUR |
|---|---|---|---|---|
| **P-0a** proje kimliği | Kullanıcı: panelde YENİ proje açar (ad örn. `atolye-pilot`); proje kimliğini (ref) panelden okur ve Claude'a yazar (ref gizli değildir; parola / anahtar verilmez) | — | Claude: ref yasak listede (§0) DEĞİL; panel adresi ile bağlantı adresi aynı ref | ref yasak listede ya da iki yerde farklı |
| **P-0b** proje boş mu | Kullanıcı: yeni projenin SQL Editor'ü | `stok-v2/pilot/p0-bos-proje-salt-okur.sql` (salt okur) | 99 GENEL tamam = true: public'te tablo / görünüm / dizi / işlev / tür / tetikleyici / politika 0; `guvenlik` şeması yok; 3 Supabase rolü; `auth.users`, `auth.jwt()`, `auth.uid()` var; Realtime yayınında public tablo 0 | tek satır false |
| **P-1** paket doğrulama | Kullanıcı makinesi (git, bash, psql 16+, perl, awk, sha256sum) | boş klasöre `git archive 42d8725b \| tar -x`; sonra `ONCEKI=bc4b4b86 test/temiz-kurulum/paket-manifest.sh 42d8725b atolye-erp-v1.744.959.html` | çıktı `PAKET-MANIFEST-1.744.959.txt`'nin "## 1"den sonrasıyla `diff` → fark 0 | herhangi fark |
| **P-2** kurulum | Kullanıcı makinesi, P-1 klasöründe | `KUR_KIP=supabase YONETICI_EPOSTA=<pilot yöneticisi> PGHOST=<oturum havuzu ya da doğrudan bağlantı adresi> PGPORT=5432 PGUSER=<postgres.<ref> ya da postgres> PGSSLMODE=require stok-v2/temiz-kurulum/kur.sh postgres` → `KUR` yazılır; parolayı psql sorar. Çıktının tamamı `p2-kur-cikti.txt`'ye | 107 adım ✓; §6 özeti §1'deki beklenen özetle birebir (parmak izi dahil) | kur.sh'ın herhangi DUR satırı; özet farkı |
| **P-3** hak envanteri | Kullanıcı makinesi | `psql -X -At -v ON_ERROR_STOP=1 -f stok-v2/pilot/p2-hak-envanteri-salt-okur.sql > p2-gercek.txt` ; `diff stok-v2/pilot/p2-hak-beklenen-1.744.959.txt p2-gercek.txt` | fark 0 hedef. Yalnız `varsayilan\|` satırlarında fark olabilir (Supabase'in varsayılan kayıtları yerel taklitten farklı olabilir) — yine de her satır ayrı karar, kendiliğinden kabul yok | `islev` / `iliski` / `dizi` / `sutun` / `politika` / `sema` / `yayin` / `ozet` satırında herhangi fark |
| **P-3a** fazla hak daraltma — ZORUNLU SON KURULUM ADIMI | Kullanıcı makinesi | `stok-v2/pilot/p3-fazla-hak-daralt.sql` (uygulama dalı `dc159374`): önce yeni p2 envanteri (`p2-hak-envanteri-salt-okur.sql`, MAINTAIN'li), sonra `-v onay=DENE`, ayrı onayla `-v onay=UYGULA -v hedef_iz=<DENE izi>`, ardından P-3 yeniden | DENE izi beklenenle aynı (PG 17 + Supabase varsayılanı: `7d034def…`); sonra p2 = beklenen (PG 17: `p2-hak-beklenen-1.744.959-pg17.txt`) + yalnız §2.5 "açıklanmış fark" | envanter ya da iz farklı; korumalardan biri; UYGULA ayrı onaysız |
| **P-4** Edge Function | — | **KARAR (kullanıcı, 18 Aralık): pilotta Edge Function KURULMAZ; `service_role`'e geniş hak VERİLMEZ** (§6 B-1 seçenek a). Gün sonu ve site bildirimi devre dışı: işlev yüklenmez, `pg_cron` işi kurulmaz, Ayarlar'da gün sonu / site bildirimi açılmaz. Önceki durum: **bu paketle ENGELLİ (§6 B-1, yerelde ölçüldü):** kullanıcı işlevi `service_role` ile `tanimlar.veri` okur; pakette `service_role`'ün `tanimlar` hakkı yok. Gün sonu / site bildirimi işlevlerinin okuduğu `gun_sonu_gonderim`, `site_talepleri` tabloları pakette yok. `pg_cron` işleri kurulmaz. P-4 ATLANIR; kullanıcılar P-6'daki panel yoluyla açılır | panelde Edge Functions listesi boş | herhangi işlev yüklü |
| **P-5** pilot istemci | Kullanıcı makinesi | `atolye-erp-v1.744.959.html` (sha256 §1) + korumalı yerel sunucu `stok-v2/pilot/p5-pilot-sunucu.pl` (G-25 deseninin perl eşleniği — kullanıcı makinesinde node yok; uygulama dalı `c4a64fed`; istemci kopyası `stok-v2/pilot/istemci/`; yerel doğrulama 32 ✓ / 0 ✗, `cikti/p5-pilot-sunucu.txt`; pilot kimliği SABİT; yayın / surum.json değişmez): yalnız 127.0.0.1, sabit HTML sha'sı, CSP yalnız pilot ref + esm.sh, gizli anahtar ve yasak ref'ler reddedilir | sunucunun kendi denetim çıktısı; tarayıcıda yasak projeye istek ağa çıkmaz | sha farkı, CSP dışı istek |
| **P-6** kullanıcılar | Kullanıcı: (1) panel Authentication → kullanıcıyı e-posta + parola ile açar (kayıt / signup KAPALI); (2) SQL Editor'de `stok-v2/pilot/p6-kullanici-ekle.sql` (dört değer doldurulur; hesap yoksa / e-posta ya da kullanıcı adı yinelenirse / rol geçersizse DUR; yetkiler boş eklenir); (3) Yönetici uygulamada Tanımlar › Kullanıcılar'dan yetkileri verir. Uygulamadaki "Kullanıcı ekle / sil / şifre değiştir" `kullanici` işlevine bağlı → pilotta KULLANILMAZ (ekle "EKLENMEDİ" der, sil kaydı bırakır); parola ve hesap kapatma panelden. Yerelde ölçüldü (taklit `auth.users`); gerçek projede ÖLÇÜLMEDİ | ilk Yönetici = `YONETICI_EPOSTA` (kur.sh Tanımlar'a yazar); dar kullanıcılar: ücret görmeyen, alış / satış görmeyen, planlama, depo (dar-yetki ve K16 rollerinin eşleniği) | her kullanıcı giriş yapar; rolü ekranda doğru | giriş ya da rol çözümü tutmaz |
| **P-7** önkoşul kontrolleri | §3 | §3 | §3 | §3 |

Bağlantı seçimi: kur.sh çok deyimli dosyaları `psql -f` ile gönderir. İşlem havuzu (6543) kullanılmaz; oturum havuzu (5432) ya da
doğrudan bağlantı (seçim — Supabase'de ölçülmedi). Oturum havuzunda kullanıcı adı `postgres.<ref>` olduğundan kur.sh'ın eski canlı
kimliği denetimi kullanıcı adında da çalışır.

### 2.1 Edge Function'sız çalışma — yerel ölçüm (18 Aralık; kanıt uygulama dalında `test/inceleme/ef-yok-sonuc.txt`)

- Ekran takımları gerçek PG üzerinde, bütün `/functions/v1/*` istekleri 404 iken: su-uctan-uca 22/0, 7a-ekran 30/0, f8-ekran 27/0.
  Sayılan tek işlev isteği açılıştaki otomatik kur (`functions/kur`, 404, sessiz). `kullanici`, `eposta`, `gun-sonu`, `site-bildirim`
  hiç çağrılmadı. Giriş `auth/v1`, ERP okuma / yazmaları `rest/v1` — Edge Function kullanmaz (kod taraması: işlev çağıran 5 yer).
- p6 SQL'i: hesap yok → DUR; var → EKLENDİ; tekrar → DUR. Yönetici JWT'siyle yetki verme yazıldı, etkin yetki doğru; kullanıcının kendine
  yetki yazması `tanimlar_kullanici_koruma` ile reddedildi.
- **Pilotta çalışmayanlar (bilinçli):** e-posta gönderimi (fiş / mutabakat / gün sonu e-postası — PDF indirme ve yazdırma yerel çalışır),
  otomatik kur (kur elle girilir: kur rozeti), gün sonu sunucu gönderimi, site bildirimi, uygulama içinden kullanıcı ekle / sil / parola.
  Pilotta Tanımlar listesinden kullanıcı çıkarma yolu YOK (uygulama silmesi işlevsiz kaydı bırakır) — gerekirse ayrı SQL şablonu ve karar.
- **ÖLÇÜLMEDİ:** gerçek GoTrue girişi (yerelde Supabase yığını yok; takımlar sahte oturumla açılır) → K-1 açık kalır.

### 2.2 P-0a sonucu (18 Aralık)

- Kullanıcının verdiği panel adresinden çıkarılan pilot ref: **`pebqvacukggzgbdpnpab`** (20 küçük harf, Supabase ref biçimi).
- Canlı `mqdgucoomgqcvhvgixbl` ile FARKLI; G-25 `drtmnovafswzcmpacubl` ile FARKLI; depo geçmişinde (bütün dallar) hiç geçmiyor.
- B4 ile karşılaştırma YAPILAMADI: B4 kimliği **doğrulanamadı** olarak kalır. Bu satır kullanıcının B4'ü doğruladığı anlamına gelmez.
- Açık: "panel adresi ile bağlantı adresi aynı ref" denetimi P-2'de (bağlantı adresi / kullanıcı adı `postgres.pebqvacukggzgbdpnpab`).
- **P-0b sonucu (kullanıcı çalıştırdı, SQL Editor, 18 Aralık): BOŞ** — public tablo / işlev / tür / tetik / politika 0, `guvenlik` yok,
  3 Supabase rolü, `auth.users` + `auth.jwt()` / `auth.uid()` var, Realtime yayınında public tablo 0; 99 GENEL true.
- **Yeni bulgu — sunucu sürümü PostgreSQL 17.12.** Bütün yerel kurulum ve takımlar PostgreSQL 16 ile koştu; bu ortamda 17 YOK (Ubuntu
  24.04 deposunda yalnız 16) → paketin 17'de kurulumu ve davranışı ÖLÇÜLMEDİ. P-2'de görülür; P-2 özetindeki parmak izi / sayı farkı
  kendiliğinden kabul edilmez. P-2 makinesindeki psql istemcisi 16 ya da 17 olabilir (kur.sh 16+ ister).
- Sıradaki: kullanıcı kurulum onayı → P-1 (paket doğrulama) → P-2.
- **Kurulum onayı verildi (kullanıcı, 18 Aralık). P-1 Windows Git Bash'te BAŞARISIZ** (kullanıcı): manifest 40. adımda kesiliyor; önceki
  LF adımlarının uygulanan sha'ları farklı, kaynak blob kimlikleri aynı. Farklar KABUL EDİLMEDİ, P-2'ye geçilmedi.
  - **Yerelde yeniden üretildi (seçim değil ölçüm):** `core.autocrlf=true` iken `git archive` LF dosyaları CRLF'e çevirir (rls-yazma.sql:
    blob 0 CR → archive 142 CR). Bu ayarla (betiklerin CR'si ayrıca atılarak) manifest: 107 adımın TÜM `lf` adımları (2–17, 28, 29, 42,
    43, 47, 54–96, 100–103) farklı; `crlf` ve `sql` adımları aynı — kullanıcının gözlemiyle birebir. `autocrlf=false` → fark 0.
  - **40. adımdaki kesilme yerelde ÜRETİLEMEDİ** (Linux bash CR'li betiği hiç çalıştırmaz; Windows'a özgü). Tanı komutu verildi.
  - **P-2 için sonuç:** `autocrlf=true` ile alınmış çalışma kopyasından kur.sh çalıştırılırsa `lf` adımları veritabanına CRLF gider —
    işlev gövdeleri / md5 önkoşulları / parmak izi beklenenden sapar. P-2 böyle bir kopyadan YAPILMAZ. Çözüm seçeneği (karar
    bekliyor): `core.autocrlf=false` ile yeni klon ya da WSL / Linux ortamı; P-1 o ortamda fark 0 çıkmadan P-2 yok.

### 2.3 P-2 denemesi (18 Aralık) — adım 75'te DURDU; proje YARIM kurulu

- Ortam (kullanıcı, yeni bilgisayar): MSYS2 UCRT64, psql 19.0, git 2.56.1, `core.autocrlf=false` klonu. P-1 bu makinede fark 0
  (107 adım; §2 yalnız adım 1); `git archive 42d8725b` klasörü `stok-v2/pilot/agac-dogrula.pl` ile 3207 / 3207 birebir.
  Bağlantı: oturum havuzu 5432, `postgres.pebqvacukggzgbdpnpab`, sunucu 17.12, public boş.
- kur.sh supabase kipi: adım 1–74 ✓ (iki "iş verisi yok" denetimi dahil), **adım 75 `M3-uretim.sql` DUR:** "M3 önkoşulu: A1 + A2 işlevleri
  beklenen sürümde değil (parmak izi 8b1872dccbe9bc2ade7597ba27a76760)". M3'ün önkoşul do bloğu hata verdiği için M3'ten hiçbir şey
  kurulmadı; adım 1–74'ün kurdukları projede DURUYOR.
- **Kök neden (yerelde yeniden üretildi, ölçüm):** önkoşul `md5(string_agg(pg_get_functiondef(oid), … order by oid::regprocedure::text))`
  — sıralama veritabanının VARSAYILAN harmanlamasıyla yapılır. Yerel kurulumlar `lc_collate 'C.UTF-8'` ile açılır; Supabase `postgres`
  veritabanı C değil. Aynı 42d8725b ağacı yerelde (PG 16) ICU `en-US` varsayılan harmanlamalı yeni veritabanına kurulunca adım 75'te
  AYNI parmak iziyle (`8b1872dc…`) duruyor → işlev İÇERİKLERİ aynı, yalnız sıralama farklı. PG 17 / psql 19 farkı bu durmanın nedeni
  değil (ayrıca ölçülmedi). **Doğrulandı (kullanıcı, salt okur sorgu):** pilot `postgres` veritabanı `datlocprovider = i`,
  `datlocale = en-US`, `datcollate / datctype = en_US.UTF-8` — yeniden üretimdeki ICU en-US ile aynı sağlayıcı ve yerel. Fark: yerel
  denemede libc `lc_collate / lc_ctype` C.UTF-8 idi (en_US libc yereli bu ortamda yok); ICU varsayılanlı veritabanında sıralamayı ICU
  belirler, ctype farkının etkisi ölçülmedi.
- **Etki:** paket bugünkü hâliyle C olmayan harmanlamalı veritabanına kurulamaz. Aynı desen (`md5(string_agg(… order by …::text))`)
  kurulumda M2, M3, M4, M4-2…M4-5 önkoşullarında ve kur.sh §6 parmak izinde var (M2 geçti — sırası tesadüfen aynı). Paket SABİT
  olduğundan pilot projesine elle yama YAPILMAZ.
- **Karar (kullanıcı, 18 Aralık): (1) paket düzeltmesi — EVET; (2) yarım proje — "Karar sonra".** Yarım projeye hiçbir işlem yapılmadı.
- **HR-1 uygulandı (yalnız yerel):** uygulama dalı `276db505` (paket) + `345a7f40` (manifest). Adım 74–80'in önkoşul do bloklarında ve
  geri-al dosyalarında `order by p.oid::regprocedure::text collate "C"`; beklenen parmak izi değerleri değişmedi. kur.sh: yerel kipte
  `KUR_HARMANLAMA=C|en-US`, §6 özetine harmanlama satırı ve özet parmak izinde `collate "C"`; supabase kipinin adım sırası ve içeriği
  değişmedi. `p2-hak-envanteri-salt-okur.sql` sıralamaları da `collate "C"` (tk_pm42 çıktısı beklenen dosyayla aynı).
- **Ölçüm (yerel, PG 16 / psql 16):** C ve ICU en-US tabanda 107/107 adım; işlev parmak izi `7c26f4b1…` (649) ve şema + hak md5
  `2f879129…` iki harmanlamada ve 42d8725b kurulumunda aynı; p2 hak envanteri 0 fark. 27 kabul takımı iki harmanlamada rc=0, sayılar
  eşit; tek çıktı farkı en-US'ta dar-yetki işlev listesinin SIRASI (küme aynı). Kanıt: `test/temiz-kurulum/cikti/harmanlama-hr1.txt`.
  **Ölçülmedi:** PG 17 sunucu, psql 19, K17–K24 ve model2 a1–a4 en-US'ta, kosu.sh tam regresyon (src değişmedi), pilot projede hiçbir şey.
- **Yarım proje için bilgi (karar değil, ölçülmedi):** adım 1–73'ün uygulanan sha256'ları iki pakette aynı; adım 74'te (M2) değişen satır
  yalnız önkoşul do bloğunda olduğundan kalıcı nesne farkı beklenmez (kaynaktan çıkarım; pilotta ölçülmedi).
- **Sonraki (yarım proje kararından sonra):** P-0 (boş proje) → P-1 (276db505 manifest + `agac-dogrula.pl`) → P-2 kur.sh, adım adım.

### 2.4 Yarım kurulumun sıfırlanması (R-1 … R-3) — HAZIR, pilotta ÇALIŞTIRILMADI

Kullanıcı (18 Aralık): "Mevcut pilot pebqvacukggzgbdpnpab üzerinde temiz yeniden kurulum yolunu seçiyorum. Eski canlıya dokunulmayacak. … Supabase'in
yönettiği auth, storage, roller ve sistem şemaları silinmesin. … Henüz pilotta silme veya kurulum çalıştırma." Dosyalar uygulama dalında `57d899bd`.

| Adım | Ne | Dosya | Yazar mı |
|---|---|---|---|
| R-1 | Envanter: kurulu nesneler, iş verisi, dışa bağımlılık; beklenen = 42d8725b adım 74 durumu | `stok-v2/pilot/r1-envanter-salt-okur.sql` | HAYIR (salt okur) |
| R-2a | Sıfırlama provası: bütün denetimler + silme, sonunda GERİ ALIR | `r2-sifirla-74.sql`, `-v onay=DENE` | Hayır (işlem geri alınır) — yine de AYRI ONAY |
| R-2b | Sıfırlama | `r2-sifirla-74.sql`, `-v onay=SIFIRLA` | EVET — AYRI ONAY |
| R-3 | P-0b (`p0-bos-proje-salt-okur.sql`) → BOŞ | — | hayır |
| sonra | P-1 (276db505 manifest + `agac-dogrula.pl`) → P-2 kur.sh | §2 | P-2 yazar — ayrı onay |

**Silinecek kapsam (yalnız `public` şemasındaki uygulama nesneleri; yerel kopyada ölçülen sayılar, R-1 pilotta doğrular):** 75 tablo (dizinleri,
kısıtları, tetikleyicileri, RLS politikaları, TOAST eşleriyle), 35 görünüm, 19 dizi, 256 işlev, uygulama türleri — 360 üst düzey `drop … cascade`. Satır:
yalnız kurulumun 5 ayar satırı (degisiklik, kas_ayar, stk2_ayar, stk2_donem, stk_ayar); iş verisi 0 (varsa K3 durdurur).
**Dokunulmayan:** `public` şemasının kendisi ve hakları; `public` varsayılan hakları; auth (auth.users dahil), storage, realtime, extensions, graphql,
vault ve öteki bütün şemalar; roller; eklentiler; olay tetikleyicileri; yayınlar. Kurulumun `rls-kimlik.sql` ile varsayılan haklara yaptığı değişiklik
(anon'dan tablo / dizi varsayılanı alındı, authenticated'e verildi) GERİ ALINMAZ — Supabase'in özgün değeri bilinmiyor, tahminle hak açılmaz; 276db505
kurulumu aynı komutları yeniden uygular (yerelde: sıfırla + kur = taze kur, şema + hak dökümü birebir).
**Korumalar (biri tutmazsa hiçbir şey yapılmaz, tek işlem):** K1 onay sözcüğü; K2 public BİREBİR 74 durumu (sayılar + nesne kimliği md5 + işlev tanımı
md5; eski canlı ya da başka proje geçemez); K3 iş verisi yok; K4 public'e bağlı public dışı nesne / yayında public tablo / public işlevli olay
tetikleyicisi / yabancı sahipli ya da eklenti üyesi public nesnesi yok; K5 sonra public boş ve public DIŞI her şey öncesiyle aynı, değilse geri sarar.
**Yerel sınama (`test/temiz-kurulum/pilot-sifirla-sina.sh`, çıktı `cikti/pilot-sifirla-74.txt`, TEMİZ):** ICU en-US + Supabase taklidi + örnek Supabase
nesneleri üstünde 42d8725b adım 75'te pilotla aynı parmak iziyle durdu; R-1 74-DURUMU; dört koruma durdurdu ve değişiklik yapmadı; DENE geri aldı; SIFIRLA
→ P-0b BOŞ, storage satırı duruyor, şema dökümü kurulum öncesiyle aynı (tek fark iki varsayılan hak satırı); 276db505 107 ✓, parmak izi `7c26f4b1…`,
şema + hak dökümü taze kurulumla birebir, p2 hak envanteri beklenenle aynı.
**R-1 SONUCU (pilot, kullanıcı çalıştırdı, 18 Aralık):** dosya `57d899bd` blob `ccae3e40…` (kullanıcı `git hash-object` ile doğruladı). PostgreSQL 17.12,
ICU en-US. Satır 2–6 ve 8–10 `true`: 75 / 35 / 19 / 256, nesne kimliği 1064 · `a56dfa11…`, işlev tanımı `51a4a8a8…` (yerel PG 16 kopyasıyla BİREBİR — PG 17
pg_get_functiondef farkı bu proje için yok), M2 var / M3 yok, iş verisi yok (yalnız 5 ayar satırı), dışa bağımlılık / yayın / olay tetikleyicisi / yabancı
sahip 0. **99 GENEL: 74-DURUMU.** Öteki şemalar: auth extensions graphql graphql_public pgbouncer realtime storage vault; auth.users 0, storage.buckets 0.
**Gözlem (bilgi, sıfırlamayı etkilemez):** public varsayılan hakları yerel öykünmeden farklı — `postgres` rolü için işlev varsayılanı yalnız `postgres=X`
(anon / authenticated / service_role'e varsayılan EXECUTE yok); tablo varsayılanında service_role yalnız `Dxtm` (select / insert / update / delete yok);
anon'un tablo / dizi varsayılanı yok (bu kısım rls-kimlik.sql'den). Adım 1–74'te varsayılan haklara dokunan tek dosya `rls-kimlik.sql` (anon / authenticated,
tablo ve dizi) — işlev ve service_role kısmı kurulumdan DEĞİL; kaynağı doğrulanmadı (Supabase proje ayarı olabilir — tahmin). P-2 sonrası p2 hak envanteri
karşılaştırmasında etkisi ayrıca incelenecek.
**R-2 / R-3 SONUCU (pilot, kullanıcı çalıştırdı, 18 Aralık):** `r2-sifirla-74.sql` blob `04f910f8…` (kullanıcı doğruladı).
R-2a DENE (kullanıcı onayı "DENE provasını onayla"): 360 drop, public boş, public dışı 16 kalem öncesiyle aynı, "DENE — … GERİ ALINDI"; ardından R-1 yeniden:
bütün değerler ilk çalıştırmayla aynı, 74-DURUMU (geri alma doğrulandı). R-2b SIFIRLA (kullanıcı onayı "SIFIRLA onayla"): 360 drop, public boş, public dışı
16 kalem öncesiyle aynı, COMMIT, "R-2 TAMAM". R-3 P-0b (`p0-bos-proje-salt-okur.sql` blob `a34a0d47…`): satır 2–8 `t`, **99 GENEL: BOŞ**. Pilot şimdi
P-1 / P-2'ye (276db505) hazır. Not: MSYS2 penceresinde sunucu iletileri ve bazı tablo çıktılarında Türkçe karakterler bozuk görünüyor (yalnız gösterim;
karşılaştırılan değerler ASCII); nedeni ölçülmedi. P-2'de dosyalar UTF-8 okunsun diye `PGCLIENTENCODING=UTF8` verilecek; doğruluğu kur.sh'ın işlev
parmak izi satırı gösterir.
**P-1 / P-2 (276db505) SONUCU (pilot, kullanıcı çalıştırdı, 18 Aralık; kurulum onayı "P-2 kurulumunu onayla" + koşullu yazılı onay):**
P-1: `git checkout --detach 57d899bd`, `ONCEKI=42d8725b paket-manifest.sh 276db505` → 107 adım, `PAKET-MANIFEST-1.744.959-hr1.txt` ile §1–3 ve §5 FARK 0;
`~/pilot-276db505` `agac-dogrula.pl` 3218 / 3218 BİREBİR. Kurulumdan hemen önce P-0b yeniden BOŞ, klasör doğru. P-2: kur.sh supabase kipi
107 / 107 ✓ (DUR yok; tek "DUR" geçen satır 4d bölüm başlığı). **§6 özet sorgusu düştü** (`invalid byte sequence for encoding "UTF8": 0xe7 0xfd 0x6b`
= cp1254 "çık"): özet `psql -c "…"` ile komut satırından gider, Windows argümanı cp1254'e çevirir; komuta eklenen `PGCLIENTENCODING=UTF8` ile
sunucu reddetti (çıkarım; ölçülmedi) — kurulum adımları dosyayla (-f) gittiği için etkilenmedi. Özet ASCII sorguyla salt okur yeniden alındı:
D1, sürüm kapısı 1.744.959, gizlilik dördü açık, 140 tablo / 78 görünüm, **649 işlev parmak izi `7c26f4b1…` (yerelle aynı)**, iş verisi 0.
**P-3 hak envanteri:** pilot çıktısı CRLF (1312 satır, hepsi `\r`; ilk diff bu yüzden tam dosya). `--strip-trailing-cr` ile 149 fark satırı:
`islev` (649), `politika`, `sutun`, `dizi`, `sema`, `yayin`, `ozet` FARK YOK. Farklar: (a) 72 `iliski` satırında YALNIZ service_role'e ek TRUNCATE /
REFERENCES / TRIGGER (anon / authenticated aynı); (b) `varsayilan|public|S|r` satırlarında postgres'in kendi kayıtları + authenticated MAINTAIN + service_role
MAINTAIN / REFERENCES / TRIGGER / TRUNCATE; yeni `varsayilan|public|f|postgres=EXECUTE`. **Envanter boşluğu:** p2 envanteri PG 17 MAINTAIN hakkını
ölçmüyor; ayrı salt okur sayım: public 218 ilişkide MAINTAIN — anon 0, authenticated 25, service_role 72. Kaynak: Supabase varsayılan hakları
(R-1 satır 12: postgres:r service_role=Dxtm) + PG 17'de `grant all` MAINTAIN'i de kapsar (sonradan yerelde ölçüldü, §2.5). HİÇBİR FARK KABUL EDİLMEDİ — karar kullanıcıda.
**Ölçülmedi:** PG 17 / psql 19 üstünde R-1 / R-2 (pg_get_functiondef çıktısı farklıysa R-1 satır 4 false, R-2 K2'de durur — güvenli yön); gerçek Supabase
şemalarının arka plan DDL'i (K5'i tetiklerse işlem geri sarılır — güvenli yön); pilot varsayılan haklarının Supabase özgün değeri.

### 2.5 P-3a — beklenenden fazla hakların dar geri alınması — PİLOTTA UYGULANDI 18 Aralık (uygulama dalı `dc159374`)

Kullanıcı kararı (P-3 sonrası): "Yalnız beklenen tablodan fazla olan hakları kaldıran dar paketi hazırla"; SIUD hakları, politikalar, Supabase
sistem şemaları, başka nesne sahipleri ve veritabanı geneli DOKUNULMAZ; MAINTAIN envantere girer, betik sürümü tanır.

**Yerel öykünme (ölçüldü):** ayrı PG 17.12 kümesi (ICU en-US) + taban + Supabase benzeri varsayılan haklar (R-1 satır 12'den; çıkarım) + 276db505
→ pilotla aynı fark sınıfları, MAINTAIN anon 0 / authenticated 25 / service_role 72. Supabase varsayılanı OLMAYAN düz PG 17 kurulumunda da
authenticated 25 ilişkide MAINTAIN alır (rls-kimlik.sql `grant all … to authenticated` PG 17'de MAINTAIN'i kapsar — ölçüldü); service_role
T/R/G/M fazlası Supabase varsayılanından. Paket DEĞİŞTİRİLMEDİ (yeniden kurulumda aynı fazla yeniden doğar; ayrı karar).

**Kapsam (`stok-v2/pilot/p3-fazla-hak-daralt.sql`)** — yalnız şunlar geri alınır (HEDEF):
| | Rol | Haklar | Nerede |
|---|---|---|---|
| A | service_role | TRUNCATE, REFERENCES, TRIGGER, MAINTAIN | public'te sahibi postgres olan ilişkilerin doğrudan hakları (veren postgres) — 72 ilişki |
| A | authenticated | MAINTAIN | aynı — 25 ilişki (beklenen T / R / G KORUNUR) |
| B | service_role, authenticated | aynı haklar | `alter default privileges for role postgres in schema public … on tables` |
PG 17'de 318 kalem / 99 REVOKE / HEDEF izi `7d034defe78f982c5163beb5b2306123`; PG 16'da MAINTAIN hedef dışı (219 kalem / 73 REVOKE / `a06259ad…`).
Dokunulmayan: SIUD (her rolde), anon, PUBLIC, diziler, işlevler, sütun hakları, politikalar, public şema hakkı, global varsayılanlar, postgres'in
kendi varsayılan kayıtları, başka rollerin varsayılanları, public dışı her şey, veri. Yeni nesne eklenmez.
Korumalar: onay DENE / UYGULA; UYGULA DENE'nin HEDEF izini ister; rol postgres; 276db505 (649 / 140 / 78, `7c26f4b1…`); HEDEF boş değil; veren
postgres; SONRA hak kümesi = ÖNCE − HEDEF birebir; etkin SIUD sayıları, işlev tanımı, politika, nesne, her public tablonun satır md5'i,
public dışı (şema başına nesne / hak / tetikleyici / politika, roller, üyelikler, eklentiler, olay tetikleyicileri, yayınlar) aynı; tek işlem.
Geri alma: `p3-fazla-hak-daralt-geri-al.sql` (HEDEF listesi gömülü, iz `7d034def…`; listedeki haklardan biri bile varsa DUR; SONRA = ÖNCE ∪ LİSTE).

**Neden zorunlu son adım (kullanıcı kararı, 18 Aralık):** sabit paket (276db505) bu turda DEĞİŞTİRİLMEDİ; PG 17'de her yeniden kurulum authenticated MAINTAIN'i (paketin `grant all`'ı) ve Supabase varsayılanından service_role T / R / G / M'yi yeniden doğurur. Bu yüzden pilotta her kurulum / yeniden kurulum P-2 → P-3 → **P-3a** → P-3 sırasıyla biter; P-3a uygulanmadan kurulum TAMAM sayılmaz. Paketin kendisinin düzeltilmesi ayrı karar.

**AÇIKLANMIŞ FARK — uygulama rollerinin fazlalıklarından AYRI (kullanıcı kararı: dokunulmaz):**  yalnız postgres'in KENDİ varsayılan kayıtları — `varsayilan|public|S` ve `|r` içinde
`postgres=…`, yeni `varsayilan|public|f|postgres=EXECUTE`. Uygulama rollerine hak değil; dokunulmadı; kabul / kaldırma kararı kullanıcıda.

**Yerel sınama `test/temiz-kurulum/p3-hak-daralt-sina.sh` — TEMİZ (PG 16.15 ve PG 17.12; çıktı `cikti/p3-hak-daralt.txt`):** korumalar
(onaysız, yanlış onay, izsiz / yanlış izli UYGULA, daraltılmamış duruma geri alma) DUR ve p2 aynı; DENE iz bırakmadı; UYGULA → p2 = beklenen +
yukarıdaki kalan fark; yeni ACL satırı 0; giden satırların hepsi hedef türünden; SIUD aynı; 140 tablonun verisi aynı; işlev izi aynı; ikinci
çalıştırma DUR; geri alma DENE + GERIAL → p2 ve public ACL kümesi daraltma öncesiyle birebir. Önce / sonra p2: `cikti/p3-daralt-p2-{once,sonra}-pg17.txt`.
`pilot-sifirla-sina.sh` yeni p2 ile yine TEMİZ.

**Pilot adımları (onay sonrası, her biri ayrı):** (1) `dc159374`'ten dosyalar + blob hash denetimi; (2) yeni p2 ile P-3 → `cikti/p3-daralt-p2-once-pg17.txt`
ile karşılaştır (FARK 0 beklenir; değilse DUR); (3) DENE → HEDEF izi `7d034def…` olmalı (değilse UYGULA yok, inceleme); (4) UYGULA `-v hedef_iz=7d034def…`;
(5) P-3 yeniden → `cikti/p3-daralt-p2-sonra-pg17.txt` ile FARK 0. **Ölçülmedi:** gerçek Supabase'te HEDEF'in yerelle birebir aynı olduğu (adım 2–3 ölçer).

**P-3a PİLOT SONUCU (kullanıcı çalıştırdı, 18 Aralık; yazılı onaylar: 1–3 adımlar, ardından "UYGULA adımını onaylıyorum", iz `7d034def…`):**
(1) `dc159374`'e geçiş; (2) 6 dosyanın blob hash'i beklenen; (3) yeni p2 (MAINTAIN'li) pilotta 1385 satır, yerel öykünmenin `p3-daralt-p2-once-pg17.txt`
ile FARK 0; (4) DENE: HEDEF 318 kalem / 99 REVOKE / iz `7d034defe78f982c5163beb5b2306123` (yerelle aynı), K3 temiz, geri alındı. DENE'deki
"hak satırı önce 3875 / değişmez kalem 163" yereldeki 3825 / 159'dan farklıydı → salt okur döküm (4a) ile açıklandı: +50 = `sema:postgres` 1 +
`sema:service_role` 1 (public şema hakkı) + supabase_admin'in varsayılan kayıtları 4 rol × 12 (başka sahip — kapsam dışı, dokunulmadı); +4 = pilotta
11 / yerelde 7 public dışı şema (graphql, graphql_public, pgbouncer, vault). Öteki bütün sayımlar yerelle aynı. (5) UYGULA `hedef_iz=7d034def…`:
çıkış 0, 318 kalem / 99 REVOKE, K3 TEMİZ (3875 → 3557; yeni hak 0; hedef dışı giden 0; 163 kalem aynı; veri 140 tablo aynı), COMMIT.
(6) P-3 yeniden: 1313 satır, `p3-daralt-p2-sonra-pg17.txt` ile FARK 0; **MAINTAIN `anon=0,authenticated=0,service_role=0`**; beklenen PG 17 dosyasına
göre kalan fark YALNIZ açıklanmış fark (postgres'in kendi `public|S` / `public|r` kayıtları + `public|f|postgres=EXECUTE`; 1312 + 1 satır).
Kabul edilmiş fark yok; açıklanmış fark kullanıcı kararına açık. Geri alma dosyası kullanılmadı. Eski canlı / main / yayın / silme yok.

### 2.6 P-5a, P-6 ve K-1 (kısmi) — PİLOTTA ÇALIŞTIRILDI 18–19 Aralık (uygulama dalı `cfebe889`, `1c63966a`, `9e478b15`; kullanıcı çalıştırdı)

- **P-5a** `stok-v2/pilot/p5-yonetici-eposta.sql`: iki giriş ekranının ad üretimi farklı (bulut `<kadi>@atolye.local`, yerel liste tr-TR küçük harf);
  Yönetici kaydına `yonetici@atolye.local` yazıldı. DENE görüntü aynı; UYGULA COMMIT; yalnız tanimlar / stk_renk / stk_olcu sayaçları arttı (tanım aynası,
  deyim düzeyi — açıklanmış). Eski gerçek adresli hesap ve bekleyen demeti DOKUNULMADI.
- **P-6** `stok-v2/pilot/p6-dar-kullanici.sql`: ucretsiz, fiyatsiz, planlama, depo (Personel, auth hesabı panelden). 4 DENE + toplu UYGULA; liste 5;
  Yönetici kaydı ve auth değişmedi. Yetkiler uygulamadan (fiyat / geçmiş kapalı): ucretsiz stok.gör; fiyatsiz cari.gör+kaydet; planlama üretim.gör +
  sipariş.gör; depo stok.gör+kaydet.
- **K-1 sunucu betiği** `stok-v2/pilot/k1-sunucu-yetki-sina.sql` (sha256 `3ad458dc…`): yönetim bağlantısından rol taklidi — **gerçek tarayıcı–JWT–
  PostgREST sınamasının yerine geçmez**. 33/33 beklenenle uyumlu, ROLLBACK; önce / sonra tablo içeriği, sayaçlar, auth aynı; `islem_izi_id_seq` 15→19
  (açıklanmış fark).
- **K-1 gerçek giriş:** dört dar kullanıcı girdi; menüler kaynak kapılarıyla uyumlu. fiyatsiz uygulamadan 1 cari ekledi (pilotta kalıcı, kod 2):
  iz satırları fiyatsiz kimliğiyle, ad dolu (cari ekleme + cari kod sayacı) → **K-1 (b) Yönetici ve fiyatsiz için ölçüldü.** depo / planlama izinli
  işlemleri ve K-1 (c) sürüm kapısı pilotta HENÜZ ölçülmedi.
- **Açık yetki bulguları (geçti sayılmaz):** okuma modül yetkisine bağlı değil (sipariş / cari); stok kaydetmeli kullanıcı hızlı cari ekler (b3a2).
- **Yerel ek ölçümler** (uygulama dalı `test/temiz-kurulum/k1-uretim-yetki.js` 15/15, `k1-ekran*.js` 31 UYGUN / 7 BULGU): depo'da görünen yeni model
  üretim / sevk / kabul / ayırma işlemleri sunucuda reddediliyor (geçerli yük, yetkili olumlu kontrol). Ekran bulguları: başarı gibi görünen ret
  (planlama sipariş kaydı, depo "Farklı kaydet"), kalıcı ret (403) "inceleme" işaretlenmiyor, reddedilen unvan ekranda kalıyor; başkasının bekleyen
  yazması Yönetici girişinde gönderilmedi; gizli tutar sızıntısı görülmedi (dolu fiyat listesi + Excel / PDF, hareketli cari). İnceleme gerektiren:
  cari görmeyen cari kaydetmeli kullanıcı tutarlı "Ürünsüz kayıt" (alış fişi) yazabildi — kural kaynakla doğrulanmadı, kullanıcı kararına açık.
- **Düzeltme:** "ücret yetki kutuları yetki ekranında yok" ifadem YANLIŞTI; kutular Stk2YetkiEki'nde (159:689 / 720) var, pilotta görünür.

### 2.7 K-1 bulgularının yerel düzeltmesi (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI, kurulum onayı bekler)

- **M12 — elle mali fişte türe özel işlem yetkisi + tutar görme** (`stok-v2/model2/M12-mali-fis-yetkisi.sql`, geri alma `…-geri-al.sql`; kur.sh 4h).
  Kural: Alış → muhasebe / fişler kaydetme + cari ∧ alış görme; Satış → muhasebe / fişler / sipariş + cari ∧ satış; Tahsilat, Ödeme, Cari virmanı,
  çek türleri ve kasa-yalnız Virman / Gider / Gelir → muhasebe / fişler + cari görme. **Cari kaydetme tek başına hiçbir mali fişe yetmez** (186
  K1 / K2'deki "cari" üyeliği elle fiş yolunda kalktı — kullanıcının 19 Aralık kararı). Denetim car_hareket (186 tetiği yeniden tanımlandı) VE
  kas_hareket (yeni tetik) ekleme öncesi; tek işlem, ret 42501 ve hiçbir tablo değişmez. **Fatura yolu (M8 / M9 işlevleri) 186 kuralıyla birebir
  kaldı** — ilk sürüm onları da kesmişti (regresyonda e1 / f8 / s3 / e8 kırıldı), düzeltildi. Ölçülüp kapatılan yeni açık: ürünsüz (para) Satış
  fişine geçerli Satış siparişi kimliği yazılınca 186 muafiyet veriyordu → muafiyet artık yalnız stoklu fişte.
  Sınama `k1-mali-fis.js` 54/54 (9 kullanıcı × 6 deneme, geçerli kasa K1; ret = 42501 + fiş / cari / kasa / stok sayıları, K1 bakiyesi ve cariler
  md5'i aynı). Ekran (1.744.960 + M12 + kasa K1): fiyatsiz Ürünsüz kayıt ve Tahsilat 403 / 42501, DB 0, ekranda "kaydedilemedi". Sunucu regresyonu (taze kur.sh, M12 dahil) 16 takım temiz; e8-zincir Kasa kullanıcısına muhasebe kaydetme eklendi (tahsilat
  amacı değişmedi; eski hâli tam bu kuralın kapattığı durumdu). Hak envanteri farkı: iki yeni işlev, anon / authenticated çalıştıramaz.
- **Açık okuma sınıflaması** (`test/temiz-kurulum/k1-okuma.js`; yalnız ölçüm, izin değiştirilmedi): planlama / depo / fiyatsiz / yalnız-cari-görüntüleyen
  (a) **seçim asgarisi** — `cariler` id, unvan, kod, tip okunur (sipariş müşteri seçimi için meşru); (b) **tam cari kartı** — telefon, vergi no,
  adres ve `ek` (TC kimlik, e-posta, vergi dairesi, WhatsApp, il) modül izni OLMADAN tablodan okunur (RLS `true` + tüm sütun hakları) → **AÇIK
  BULGU, güvenli sayılmaz**; (c) **mali tutar** — car_hareket / kas_hareket / stk_fis tutarları 42501, okuma işlevleri tutarı `gizli` /
  `gizliAlanlar` ile maskeler; ancak **mali iz üst verisi** (hareket varlığı, fiş no, tarih, yön, işlem türü, kasa adı) modül izni olmadan okunur
  → bulgu; (d) **siparişler** tam satır her girişli kullanıcıya açık (önceki bulgu, sürüyor). Düzeltme tasarımı kullanıcı kararına sunuldu.
- **İstemci 1.744.960** (yanlış başarı + kalıcı ret): sunucunun yetki reddi (oturum açıkken 42501 dahil) kalıcı ret — defterde inceleme, otomatik
  yeniden gönderim yok, değişiklik silinmez; başarı iletisi yalnız sunucu kabulünde, retlerde "SUNUCUYA KAYDEDİLMEDİ", satırda kırmızı işaret
  (sipariş kaydı / güncellemesi, Fiyat Listesi Farklı kaydet / Kaydet, cari kartı). Ekran 37 UYGUN / 1 BULGU (kalan: B4 açık okuma).
  Değiştirilmeyen aynı türden iletiler ve ölçülmeyenler uygulama dalı DEVAM-NOTU "devamı 72"de.
- **Kurulacak fark (onay bekler; DENE → ayrı UYGULA):** M12 SQL + geri alma, pilot istemcisi `stok-v2/pilot/istemci/atolye-erp-v1.744.960.html`.
  Önkoşul: pilotta b2_fis_tur_yetki md5 = 186 (`45338431…`). Beklenen hak farkı: iki yeni işlev (anon / authenticated kapalı); P-3 beklenen dosyası
  M12 sonrası için yenilenir.

### 2.8 Açık okuma düzeltmesi M13 + istemci 1.744.961 (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI, kurulum onayı bekler)

Uygulama dalı `claude/model2-yerel`, DEVAM-NOTU "devamı 73". Kullanıcının son iletisi "Sipariş g…" diye kesik geldi; **sipariş güncelleme ve
Fiyat Listesi Kaydet ekran yolu olarak yorumlandı** (yorumu Claude yaptı).

**Kural (mevcut modül × görüntüleme; yeni izin anahtarı yok)**

| Veri | Kimde açık | Yol |
|---|---|---|
| Cari seçim asgarisi (id, unvan, tip, kod, pasif, para birimi, fiyat grubu, sürüm, barkod kodu, bağlı prosesler) | her girişli kullanıcı | sütun hakkı (doğrudan okuma) |
| Cari kişisel (telefon, vergi no, adres, ek iletişim / kimlik) | Cari görüntüleme; [S-1] Fişler görüntüleme fatura alıcı bilgisi; [S-2] Stok görüntüleme adres + şubeler; [S-3] Üretim / Sipariş görüntüleme resim | `cariler_oku` (gizli alan satırdan kalkar, `gizli_alanlar`) |
| Sipariş müşteri kodu / not / ek | Sipariş görüntüleme (seçim asgarisi + [S-4] defter / kur alanları herkese) | `siparisler_oku` |
| Sipariş kalemleri | [S-5] Sipariş / Üretim / Stok / Fişler görüntüleme (fiyat gizliliği M7b2 aynen) | RLS + `siparis_kalemleri_oku` |
| car_hareket | Cari / Muhasebe / Fişler; [S-6] üretim bağlı → Üretim, sipariş bağlı → Sipariş / Stok | RLS `m13_okuma` + okuma işlevleri |
| kas_hareket / kas_hesap / kas_cek | Muhasebe / Fişler | RLS + `muhasebe_oku` |
| stk_fis | para ailesi Cari / Muhasebe / Fişler, [S-7] Satış / siparişli + Sipariş, üretimli + Üretim; stok ailesi herhangi bir modül görüntüleme | RLS + `fis_listesi_oku` ([S-8] görmeyene hareketler kimlik + iptal düzeyinde) |

Tutar gizliliği (fiyat / mali görme) aynen; M13 yalnız ek süzgeç. Yazma koruması: görmeyen kullanıcı gizli cari alanını (`M1301`) ya da sipariş
müşteri kodu / not / ek'ini (`M1302`) değiştiremez (42501) — maskeli satırı geri yazarak silme kapalı. S-1 … S-8 Claude seçimi.

**İstemci 1.744.961:** cari / sipariş tam satırı işlevden (açılışta yazma kapısından muaf — ilk ekran koşusunda düşüyordu, düzeltildi); gizli alan
yükte yok; yazım sonucu sorgusu işleve düşer; sevk carisi okuması işleve düşer; kalan 11 erken başarı iletisi sunucu sonucuna bağlı.

**Sınama (yerel):** `k1-okuma-m13.js` gerçek PostgREST 195/195 (M13'süz ters kontrol 72/195); `k1-isaret-taklit.js` gerçek PostgREST 14/14 (stk2.m8 /
m9 işareti istemciden kurulamaz, sahte fatura isteği / kaynağı / ek reddedilir); taze kur.sh (109 adım) üstünde 18 sunucu takımı 0 kaldı; geri alma
envanteri birebir; birimler + kosu.sh 285 senaryo AYNI; ekran `k1-ekran.js` (M12 + M13) **68 UYGUN / 1 BULGU** — sipariş güncelleme (sipci, Yönetici)
gizli alanları korudu, Fiyat Listesi Kaydet sunucuya yazdı, dar kullanıcıların ekranında ve kendi cihaz kopyasında yasak değer yok.
**Kalan BULGU (M13 dışı, düzeltilmedi):** aynı cihazda başka kullanıcının park kaydı (Jut v1.556) tam cari satırını — kişisel alanlar dahil — cihaz
deposunda tutar; ekranda gösterilmez. Karar kullanıcıda (Jut gevşetilmedi).
**Ölçülmedi:** GoTrue jetonu, pg_graphql, Realtime; `stk_hareket` kapsam dışı; "yetkisiz hızlı cari ekleme" açık bulgusu sürüyor; sipariş / planlama
ekranında PDF / WhatsApp müşteri iletişim bilgisi artık Cari görüntüleme ister (sıkı öntanım — kullanıcı kararı).

**Kurulacak fark (onay bekler; DENE → ayrı UYGULA; Claude çalıştırmaz):** sıra M12 (`416a3a5e…`) → M13 `stok-v2/model2/M13-okuma-yetkisi.sql`
(`cff8522a…`; önkoşul M12 + altı okuma işlevinin bugünkü gövdesi) → pilot istemcisi `stok-v2/pilot/istemci/atolye-erp-v1.744.961.html`
(`0ab0b6b9…`; 960 yerine). Geri alma `M13-okuma-yetkisi-geri-al.sql` (`eaf9d621…`; cariler / siparisler tablo SELECT'i ve altı işlev gövdesi
geri gelir). Beklenen hak farkı: cariler / siparisler tablo SELECT → sütun hakkı, yeni işlevler, altı `m13_okuma` politikası; P-3 beklenen dosyası
M12 + M13 sonrası için yenilenir. Yayın / surum.json / main değişmez.

### 2.9 S-1 … S-8 tablosu, park küçültme tasarımı, stk_hareket, hak envanteri, istemci 1.744.962 (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI)

Ayrıntı: `stok-v2/tasarim/249-OKUMA-SECIMLERI-PARK-ASGARI.md`. Özet: seçim asgarisi ve S-1 … S-8 modül × alan × işlem tablosu (Claude seçimi,
onaya); park kaydı için "yalnız bekleyen kimlik + değişen alan + beklenen sürüm + önceki değer" tasarımı (KOD YOK; Jut, sahiplik, beklenen sürüm
koruması aynen; eski park kayıtları sessizce silinmez / dönüştürülmez); stk_hareket kapsam dışı gerekçesi ve yetkisiz okunabilen 21 sütun (ölçüldü);
hızlı cari ekleme ayrı karar maddesi K-249-4; M12 + M13 sonrası hak beklenen dosyaları (`p2-hak-beklenen-1.744.961-m12-m13.txt` `76f3bfaf…`,
`-pg17.txt` `3aad7f15…`; iki yoldan 0 fark, 959'a göre yalnız amaçlanan 51 satır). **P-3a** pilotta uygulandı (§2.5); K2 koruması M12 + M13'ten
sonra DUR der — yeniden koşulmaz, doğrulama P-3 ile yeni pg17 dosyasına göre. İstemci **1.744.962**: kalan üç erken başarı iletisi (koli silme,
kategori, teklif kopyalama) sunucu sonucuna bağlandı; hedefli birim sınaması temiz, ters denetim 9 ✗.

**Kurulacak farkta istemci değişti:** §2.8'deki 961 kopyası yerine `stok-v2/pilot/istemci/atolye-erp-v1.744.962.html` (`cd5802e4…`). Sunucu sırası
aynı: M12 → M13. Hak doğrulaması: `p2-hak-beklenen-1.744.961-m12-m13-pg17.txt`.

### 2.10 Park B uygulaması + istemci 1.744.963 (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI)

Ayrıntı 249 §9. Gönderilmemiş kayıt parkı defter ayrıntılıysa tam satır yerine alan farkı + beklenen sürüm + önceki değerler; güvenilir sunucu tabanı
yoksa tahmin yok, satır korunur ve incelemeye alınır; eski parklar dokunulmadan. Birim 33 ✓ + ilgili sekiz birim 0 ✗; üç ileti tarayıcıda 7 UYGUN.
Yeni karar maddesi K-249-6 (reddedilen liste değişikliği sonraki kabulle gidiyor — ölçüldü, düzeltilmedi).
**Kurulacak farkta istemci değişti:** 962 yerine `stok-v2/pilot/istemci/atolye-erp-v1.744.963.html` (`90e4fbd0…`). Sunucu sırası aynı: M12 → M13.

### 2.11 K-249-6 düzeltmesi + istemci 1.744.964 (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI)

Ayrıntı 249 §10. Kalıcı reddedilen liste / satır değişikliği incelemede kalır, aynı listedeki sonraki kabul edilen yazmayla gitmez; yeniden deneme
yalnız açık kullanıcı işlemiyle. Eski kod: birim 16 ✗, tarayıcı 8 BULGU; 964: birim 25 ✓, tarayıcı 13 UYGUN · 1 gözlem. Park B tam k1-ekran 69 UYGUN.
Çöp 403 nedeni ölçüldü (upsert'in `DO UPDATE` sütunları SELECT ister; M7-0b1 / M7b4 kaldırdı) — pilotta da aynı hak düzeni kuruluysa aynı 403
beklenir (çıkarım; pilotta ölçülmedi). Karar K-249-7.
**Kurulacak farkta istemci değişti:** 963 yerine `stok-v2/pilot/istemci/atolye-erp-v1.744.964.html` (`56f8ae8c…`). Sunucu sırası aynı: M12 → M13.

### 2.12 M14 çöp yazması + istemci 1.744.965 (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI)

Ayrıntı 249 §11 (K-249-7 kararı: yalnız çöp için dar sunucu işlevi). Eski yolda silme başarılı, çöp kaydı hep kayıp (ölçüldü). M14: `cop_yaz`
(oturumdan kimlik, silme yetkisi, sahiplik, tekrar = tek satır) + silmeyle aynı işlemde yayın tetiği; `cop` üzerinde authenticated INSERT/UPDATE
alındı. Gerçek PostgREST 31 UYGUN; birim 965 13 ✓ / 964 11 ✗; park / firma tarayıcı 964 ve 965+M14 ile 10 UYGUN.
**Kurulacak farkta:** sunucu sırası M12 → M13 → **M14** (`stok-v2/model2/M14-cop-yazma.sql`; geri alma `M14-cop-yazma-geri-al.sql`), istemci 964
yerine `stok-v2/pilot/istemci/atolye-erp-v1.744.965.html` (`550e16a1…`). Uygulamadan önce pilotta `cop` hak envanteri okunmalı (ölçülmedi).

### 2.13 M14 2. tur + istemci 1.744.966 (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI)

Ayrıntı 249 §12. `cop` üzerinde anon/authenticated yazma/silme/TRUNCATE hakkı kalmaz; silme `cop_sil` ile (yönetici > 30 gün, herkes > 90 gün,
geri yükleme `kaydetme` ile; sahibe yalnız bekleyen niyet iptali). Yokluk kanıt değil (24 saat + oturum eşleşmesi). Gerçek PostgREST 67 UYGUN.
Geri alma bekleyen niyette durur. **Kurmadan önce (salt okur):** `stok-v2/pilot/m14-hak-okuma-salt-okur.sql` → çıktı
`m14-hak-beklenen-oncesi.txt` ile `diff` (PG 17'de yalnız ilk satır `on|surum=17` farklı beklenir); fark = DUR. Kurulacak farkta M12 → M13 →
M14, istemci `stok-v2/pilot/istemci/atolye-erp-v1.744.966.html` (`cdffcbba…`), ardından aynı dosyanın çıktısı `-sonrasi.txt` ile.

### 2.14 M14 3. tur + istemci 1.744.967 (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI)

Ayrıntı 249 §13. İptal / hesap pasifleştirme silme ister (kaydetme yetmez; FIS-6 / muhasebe); yeni türler kasa, banka, kasaHareketi,
bankaHareketi; geri yükleme oturum izine bağlı (`m14_cop_geri`); geri alma cop'a hak vermez; istemci 967 M14'süz eski yola dönmez. Ölçüm:
81 UYGUN sunucu, 7 UYGUN tarayıcı. Dört tablo (onaylar, cek_gorselleri KULLANILIYOR; eski_gorevler, eski_modeller başvurusuz) ayrı karar.

**Salt okur hak kontrolü (adım adım; her komut ayrı; parola sorulur, yazılmaz):**
1. `git fetch origin claude/model2-yerel`
2. `git rev-parse origin/claude/model2-yerel` → `ebca296556a190bd4d7bf62fe24bd4e6c2bbb562` olmalı (ya da daha yeni bir commit bildirilmişse o); değilse DUR.
3. `git show ebca296556a190bd4d7bf62fe24bd4e6c2bbb562:stok-v2/pilot/m14-hak-okuma-salt-okur.sql > m14-hak-okuma.sql` (çalışma ağacından değil; CRLF dönüşümü olmaz)
4. `git show ebca296556a190bd4d7bf62fe24bd4e6c2bbb562:stok-v2/pilot/m14-hak-beklenen-oncesi.txt > m14-hak-beklenen-oncesi.txt`
5. `PGHOST=<P-2 oturum havuzu adresi> PGPORT=5432 PGUSER=postgres.pebqvacukggzgbdpnpab PGDATABASE=postgres PGSSLMODE=require psql -X -At -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -f m14-hak-okuma.sql > m14-gercek.txt`
6. `diff m14-hak-beklenen-oncesi.txt m14-gercek.txt` → yalnız `on|surum=17` beklenir; başka her fark DUR.
7. Aynı 3 ve 5. adım `dort-tablo-sayim-salt-okur.sql` için (`> dort-gercek.txt`); beklenen dosya yok, satır sayıları rapor edilir.
8. `unset PGPASSWORD` (ayarlandıysa).

Dosya "DUR" yazarsa bağlantı pilot değildir; hiçbir şey okunmamıştır.

### 2.15 M14 4. tur + istemci 1.744.968 (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI, kurulum YOK)

Ayrıntı 249 §14. Satır tablolarında kaynak silmesi zaten `silme_koruma` ile modül silme ister (3. tur iddiası düzeltildi; M14 bunu ve altı yetki
işlevinin gövdesini önkoşul yapar); liste iptali türün modülünde silme; görev silme yalnız veren kişi ya da Yönetici; tanım çöpü silinen tanım
türünün b3a2 kuralıyla; stok iptali üç yapılandırmada ölçüldü (pilot yapılandırmasında kapıya istemci yolu ulaşmaz). İstemci 968 M14 yokken kaynak
silmesini göndermez. Ölçüm: 110 UYGUN sunucu, 7 UYGUN tarayıcı. §2.14'teki adımlar YERİNE aşağıdakiler kullanılır (okuma dosyası ve beklenen
"öncesi" dosyası değişti: §10 önkoşul parmak izleri; dört tablo okumasına bağımlılık satırları).

**Salt okur hak ve tablo sayımı (adım adım; her komut ayrı; SQL kurulumu YOK; parola `-W` ile psql sorar, komuta/dosyaya yazılmaz):**
1. `git fetch origin claude/model2-yerel`
2. `git rev-parse origin/claude/model2-yerel` → `5fcc50eb6dab0a41bfa8111314f6f26c45c5f53b` olmalı (ya da daha yeni bir commit bildirilmişse o); değilse DUR.
3. `git show 5fcc50eb6dab0a41bfa8111314f6f26c45c5f53b:stok-v2/pilot/m14-hak-okuma-salt-okur.sql > m14-hak-okuma.sql`
4. `git show 5fcc50eb6dab0a41bfa8111314f6f26c45c5f53b:stok-v2/pilot/m14-hak-beklenen-oncesi.txt > m14-hak-beklenen-oncesi.txt`
5. `git show 5fcc50eb6dab0a41bfa8111314f6f26c45c5f53b:stok-v2/pilot/dort-tablo-sayim-salt-okur.sql > dort-tablo.sql`
6. `PGHOST=aws-1-eu-west-1.pooler.supabase.com PGPORT=5432 PGUSER=postgres.pebqvacukggzgbdpnpab PGDATABASE=postgres PGSSLMODE=require psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -f m14-hak-okuma.sql > m14-gercek.txt`
7. `diff m14-hak-beklenen-oncesi.txt m14-gercek.txt` → yalnız `on|surum=17` beklenir; başka her fark (özellikle `onk4|…` satırları) DUR.
8. `PGHOST=aws-1-eu-west-1.pooler.supabase.com PGPORT=5432 PGUSER=postgres.pebqvacukggzgbdpnpab PGDATABASE=postgres PGSSLMODE=require psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -f dort-tablo.sql > dort-gercek.txt`
9. `dort-gercek.txt` olduğu gibi bildirilir (beklenen dosya yok; satır sayıları ve bağımlılık sayıları projeye özgü).
10. `unset PGPASSWORD` (ayarlandıysa).

Dosya "DUR" yazarsa bağlantı pilot değildir; hiçbir şey okunmamıştır. Okumalar `begin transaction read only` içinde ve `rollback` ile biter.

### 2.16 Pilot salt okunur okuma sonucu + M15 / bakım engeli / istemci 1.744.969 (19 Aralık; pilota UYGULANMADI, kurulum YOK)

**§2.15 okuması (kullanıcı çalıştırdı ve çıktıyı yapıştırdı; benim doğrulamam değil):** üç dosyanın md5'i beklenenle aynı. Windows psql CRLF
yazdığı için 7. adım `diff --strip-trailing-cr` ile yapılmalı (bayraksız her satır farklı görünür). Bayrakla tek fark `on|surum=16` → `17`
(sunucunun PostgreSQL ana sürümü; beklenen). `onk4` satırları aynı. Dört tablo: `onaylar`, `cek_gorselleri`, `eski_gorevler`, `eski_modeller`
— 0 satır, RLS kapalı, politika 0, authenticated SIUDT; eski iki tablonun bağımlılığı 0. (Dört tablo komutunu sohbette bir kez `-v proje`
olmadan verdim; dosyanın koruması DUR dedi, okuma olmadı.)

**Yerelde yapılan (ayrıntı 249 §15):** M15 (`onaylar` / `cek_gorselleri` RLS + tetik, 40 UYGUN), M14 bakım yazma engeli + kaldırma dosyası
(113 UYGUN), istemci 1.744.969 (kaynak silme kapısı önbelleksiz; durum bilinmiyorsa ve M14 yokken silme incelemede kalır, yalnız "Yeniden dene"
ile gider). M14 geri alma sırası düzeltildi (249 §15.4): istemci kapısı yalnız kendi isteğini durdurur; geri alma ancak sunucu tarafı engelden
sonra. **Hiçbiri pilota kurulmadı;** pilotta M13 / M14 / M15 yok. Pilot istemci kopyası: `stok-v2/pilot/istemci/atolye-erp-v1.744.969.html`
(sha256 `dc965b19…`, tamamı 249 §15.5). Tam regresyon koşulmadı.

### 2.17 Son paket: M16 / M17 / M15 tarayıcı yolu / istemci 1.744.971 (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI, kurulum YOK)

Ayrıntı 249 §16. **M16** `tanimlar` için anon / authenticated DELETE, TRUNCATE, REFERENCES, TRIGGER haklarını alır (mevcut tetik Yönetici'ye
`tekil` satırı silme izni bırakıyordu — tetik YETERLİ DEĞİLDİ, ölçüm 49 UYGUN); M14 bakım engeli açıkken M16 ve geri alması DURUR. **M17**
boş ve bağımsız `eski_gorevler` / `eski_modeller`'in anon / authenticated haklarını kayıtla alır (tablo silinmez; 15 UYGUN). **M15**'e
`cek_gorselleri.surum` sütunu eklendi (önceden var olan yazma hatası; pilot sütunları okunmadı — çıkarım). **İstemci 1.744.971:** sunucuda
reddedilen onay kararı yerelde kalmaz, sonraki yazmayla gönderilmez, işlem uygulanmaz (tarayıcı yolu 12 UYGUN, gerçek-pg-köprü).
Kurulum sırası **M12 → M13 → M14 → M15 → M16 → M17**; hak envanteri ve geri dönüş sırası 249 §16.5'te sabit. Pilot istemci kopyası
`stok-v2/pilot/istemci/atolye-erp-v1.744.971.html` (sha256 `cd7d22bc…`). Kaynak: model2 commit `f4f51c89`. Tam regresyon (249 §16.6): 2. koşu rc=0, 285 AYNI. Pilota uygulama ayrı onayla.

### 2.18 Onay yanıt kaybı (istemci 1.744.972) + P-7 önkoşul / DENE (19 Aralık; YALNIZ YEREL — pilotta ÇALIŞTIRILMADI)

Ayrıntı 249 §16.7. 971'de onay kararı yanıtı kaybolup ardından satır okunamazsa sunucu Onaylandı iken işlem hiç uygulanmıyordu (ölçüldü,
3 BULGU); **1.744.972** kararı sahipli "belirsiz" kaydıyla tutar, sonucu sunucudan okuyup karar bizimse işlemi bir kez uygular (6 UYGUN).
Pilot istemcisi artık `stok-v2/pilot/istemci/atolye-erp-v1.744.972.html` (sha256 `fc091c2b…`). Kaynak commit **`b640d191`**; SQL paketi
`f4f51c89` ile aynı. Yeni dosyalar: `p7-onkosul-salt-okur.sql` (salt okur; `cek_gorselleri.surum` YOK denetimi dahil) ve
`p7-son-paket-dene.sql` (yalnız `-v onay=DENE`; M12–M17 kurulum + iki geri alma provası tek işlemde, sonunda rollback; commit yok).
Yerelde dört beklenenle 0 fark, rollback sonrası = öncesi. Sıra: ağaç doğrulama → önkoşul → DENE (ayrı onay) → UYGULA (dosyası yok; ayrı onay).

## 3. Pilot kabulünün önkoşulları (AÇIK — hepsi geçmeden pilot kabul edilmez)

| No | Kontrol | Nasıl | Geçme ölçütü |
|---|---|---|---|
| K-1 | Gerçek JWT / PostgREST — **KISMEN ÖLÇÜLDÜ (§2.6): giriş 5/5, iz (b) Yönetici + fiyatsiz; izinli depo / planlama ve (c) AÇIK** | (a) Yönetici ve her dar kullanıcıyla P-5 istemcisinden giriş; izinli bir işlem (ör. yetkili kullanıcı satış siparişi kaydeder) ve izinsiz bir işlem (ör. üretim yetkisi olmayan `siparis_uretim_planla`) — dar-yetki / K16 örneklerinden seçilmiş liste. (b) Bir yazmadan sonra `islem_izi.kullanici_ad` dolu mu (Yönetici, SQL Editor'de salt okur): M7b4 `iz_ad` e-postayı `auth.users`'tan okur — **yerel taklitte `auth.users` yok, bu dal yerelde HİÇ sınanmadı**. (c) Sürüm kapısı: sürüm başlığı eski / yok yazma AT001 | izinli kabul, izinsiz 42501 / ilgili ret kodu; iz satırında kişi adı; AT001 |
| K-2 | İşlev hakları | P-3 farkı 0; K-1 ve K-3'ten SONRA P-3 yeniden çalıştırılır (kullanımla hak değişmemeli) | iki koşu da beklenenle aynı |
| K-3 | Yetkisiz erişim | Publishable anahtarla OTURUMSUZ (anon) PostgREST: tablo okuma (`urunler`, `cariler`, `tanimlar`, `islem_izi`, ücret / maaş tabloları) ve RPC (`fis_kes`, `siparis_uretim_planla`, `maas_tahakkuk_kes` …); oturumlu dar kullanıcıyla gizli değer okuma (ücret, alış / satış fiyatı, maliyet). Komutlar curl ile — betiği **yazılacak**, yerelde HTTPS düzeneğiyle sınanır. Gizli (secret / service_role) anahtar KULLANILMAZ | anon: yalnız `yonetici_mi` çalışır, tablo okumaları ret / boş; dar kullanıcı: gizli değerler maskeli ya da ret |
| K-4 | Realtime | (a) P-3'te `yayin\|supabase_realtime\|public=0`; panelde yayına tablo eklenmez. (b) Oturumsuz ve dar kullanıcı istemcisiyle `postgres_changes` aboneliği açılır, başka kullanıcı yazar → olay GELMEZ (abonelik betiği **yazılacak**). (c) Uygulama Realtime kullanmaz (değişiklik sayacı yoklaması, 241 §10.8.9): iki cihazda bir değişiklik öteki cihazda yoklamayla görünür | olay yok; iki cihaz uyumlu |

O-B8: yerelde açık gözlem olarak kalır (959 koşusunda düşmedi; kök neden çözümü değil). Pilotta ya da yerel bir koşuda yeniden oluşursa
fark kanıtı (çıktı + taban dökümü) saklanır, temiz geçiş çözüm sayılmaz.

## 4. Kayıt ve geri dönüş

- Her adımın çıktısı (P-0b sonucu, P-1 diff, `p2-kur-cikti.txt`, P-3 diff, K-1…K-4 tutanağı) saklanır ve 241'e işlenir.
- Pilot projesinde veri yoktur; geri dönüş = pilot projesinin kullanıcı kararıyla silinip yeniden açılması (silme bu planda YAPILMAZ).
- Pilot kurulumu kabul edilse bile canlı geçiş (245 §B), yayın (§D) ve silme (§C) ayrı onaydır.

## 5. Pilot öncesi yerelde yapılacaklar (kurulum değil)

1. ~~P-5 korumalı pilot sunucusu~~ — YAZILDI ve yerelde sınandı (`c4a64fed`). B4 kimliği doğrulanamadığından yasak listede yalnız canlı + G-25; pilot kimliği sabit olduğu için B4 ile çakışma ancak kullanıcı beyanıyla dışlanır (§0).
2. K-3 yetkisiz erişim betiği (curl; yalnız publishable anahtar) ve K-4 abonelik betiği — yerel HTTPS düzeneğinde sınanır.
3. Pilot projesinin URL'si kullanıcıdan alınır; P-0a'da ref canlı ve G-25'ten farklı mı karşılaştırılır (B4 kimliği doğrulanamadı, §0).

## 6. Bulgu ve açık riskler

**B-1 (yerelde ÖLÇÜLDÜ, 18 Aralık — paket değiştirilmedi):** 42d8725b yerel kurulumunda `set role service_role` ile `tanimlar` ve
`mali_gizlilik` okuması `permission denied`; `muhasebe` okunuyor; `fis_gece_denetimi` çalıştırılabiliyor; `gun_sonu_gonderim` ve
`site_talepleri` tabloları pakette YOK. Edge Function'lar (`supabase-kullanici`, `-eposta`, `-gun-sonu`, `-site-bildirim`) `service_role`
ile bu tabloları okur → bu paketle kullanıcı açma işlevi büyük olasılıkla "Tanımlar okunamadı" ile döner; gün sonu ve site bildirimi
kurulamaz. Gerçek Supabase'in `service_role` hakları yerel taklitten farklıysa P-3'te görünür (ölçülmedi). **Karar gerekir (yeni kapsam,
bu turda açılmadı):** (a) pilotta Edge Function'sız kalmak (P-6 panel yolu), (b) `service_role`'e yalnız gereken tablo / sütunlarda
okuma hakkı veren ayrı paket, (c) işlevleri tanımlayıcı haklı dar RPC'lere bağlamak. **Pilot için (a) seçildi (kullanıcı, 18 Aralık);**
(b) / (c) pilot sonrasına; karar verilip yerelde sınanmadan Edge Function kurulmaz.

**Açık riskler (ölçülmedi):**

- Süper kullanıcı farkı: yerel kurulumlar `postgres` süper kullanıcısıyla koştu; Supabase'de `postgres` süper kullanıcı değil. 107 adımın
  statik taramasında süper kullanıcıya özgü deyim yalnız yerel taklitte (pilotta çalışmaz) bulundu; tarama kesin garanti değildir — P-2'de görülür.
- Supabase'in varsayılan hakları (959'da M10 yeniden kurulumunda görülen `service_role` düşmesi türü): taze kurulumda yerelde etkisiz;
  gerçek varsayılanlar P-3'te görülür.
- Oturum havuzunun `psql -f` ile çok deyimli dosyalardaki davranışı.
- `auth.users` üzerinden e-posta çözümü (K-1 b).
