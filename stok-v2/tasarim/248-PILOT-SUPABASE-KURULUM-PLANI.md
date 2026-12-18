# 248 — Pilot Supabase kurulumu: dosya, sıra, doğrulama (18 Aralık 2026; paket 1.744.959 / `42d8725b`)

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
  - B4 yalıtılmış deneme projesi (kimliği depoda yok; kullanıcıdan alınıp yasak listeye eklenir).
- Pilotta gerçek firma verisi yok. Main'e firma kodu / adres eklenmez; yayın yok; silme yok (gereken olursa ayrı onay).
- Paket SABİTTİR: pilot sırasında kaynak değişmez. Pilotta bir adım düşerse yarım projeye elle yama yapılmaz — sorun yerelde yeniden
  üretilir, düzeltme yeni sürümle pakete girer, pilot projesi kullanıcı kararıyla yeniden açılır.

## 1. Girdi — sabit paket

| Öğe | Değer | Kaynak |
|---|---|---|
| Paket commit'i | `42d8725b` (uygulama dalı `claude/model2-yerel`) | — |
| Manifest | `stok-v2/temiz-kurulum/PAKET-MANIFEST-1.744.959.txt` — 107 adım, kip, kaynak, git blob, uygulanan sha256; Edge Function özetleri; istemci | `test/temiz-kurulum/paket-manifest.sh` |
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
| **P-4** Edge Function | Kullanıcı: panel | manifest §3'teki dosyalar ve sha256'ları. **Bu paketle ENGELLİ (§6 B-1, yerelde ölçüldü):** kullanıcı işlevi `service_role` ile `tanimlar.veri` okur; pakette `service_role`'ün `tanimlar` hakkı yok. Gün sonu / site bildirimi işlevlerinin okuduğu `gun_sonu_gonderim`, `site_talepleri` tabloları pakette yok. `pg_cron` işleri kurulmaz. Karar verilene kadar P-4 ATLANIR; kullanıcılar P-6'daki panel yoluyla açılır | — | — |
| **P-5** pilot istemci | Kullanıcı makinesi | `atolye-erp-v1.744.959.html` (sha256 §1) + korumalı yerel sunucu (G-25 `korumali-sunucu.js` deseninin pilot kimliği parametreli eşleniği — **yazılacak**, yerelde sınanır): yalnız 127.0.0.1, sabit HTML sha'sı, CSP yalnız pilot ref + esm.sh, gizli anahtar ve yasak ref'ler reddedilir | sunucunun kendi denetim çıktısı; tarayıcıda yasak projeye istek ağa çıkmaz | sha farkı, CSP dışı istek |
| **P-6** kullanıcılar | Kullanıcı: panel Authentication (kayıt / signup KAPALI; kullanıcı panelden e-posta + parola ile açılır) + uygulamada Yönetici'nin Tanımlar kullanıcı listesine kaydı (Edge Function'sız yol; bu yolun gerçek projede çalıştığı ÖLÇÜLMEDİ) | ilk Yönetici = `YONETICI_EPOSTA` (kur.sh Tanımlar'a yazar); dar kullanıcılar: ücret görmeyen, alış / satış görmeyen, planlama, depo (dar-yetki ve K16 rollerinin eşleniği) | her kullanıcı giriş yapar; rolü ekranda doğru | giriş ya da rol çözümü tutmaz |
| **P-7** önkoşul kontrolleri | §3 | §3 | §3 | §3 |

Bağlantı seçimi: kur.sh çok deyimli dosyaları `psql -f` ile gönderir. İşlem havuzu (6543) kullanılmaz; oturum havuzu (5432) ya da
doğrudan bağlantı (seçim — Supabase'de ölçülmedi). Oturum havuzunda kullanıcı adı `postgres.<ref>` olduğundan kur.sh'ın eski canlı
kimliği denetimi kullanıcı adında da çalışır.

## 3. Pilot kabulünün önkoşulları (AÇIK — hepsi geçmeden pilot kabul edilmez)

| No | Kontrol | Nasıl | Geçme ölçütü |
|---|---|---|---|
| K-1 | Gerçek JWT / PostgREST | (a) Yönetici ve her dar kullanıcıyla P-5 istemcisinden giriş; izinli bir işlem (ör. yetkili kullanıcı satış siparişi kaydeder) ve izinsiz bir işlem (ör. üretim yetkisi olmayan `siparis_uretim_planla`) — dar-yetki / K16 örneklerinden seçilmiş liste. (b) Bir yazmadan sonra `islem_izi.kullanici_ad` dolu mu (Yönetici, SQL Editor'de salt okur): M7b4 `iz_ad` e-postayı `auth.users`'tan okur — **yerel taklitte `auth.users` yok, bu dal yerelde HİÇ sınanmadı**. (c) Sürüm kapısı: sürüm başlığı eski / yok yazma AT001 | izinli kabul, izinsiz 42501 / ilgili ret kodu; iz satırında kişi adı; AT001 |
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

1. P-5 korumalı pilot sunucusu (G-25 deseni, ref parametreli, yasak ref listesi: canlı + G-25 + B4).
2. K-3 yetkisiz erişim betiği (curl; yalnız publishable anahtar) ve K-4 abonelik betiği — yerel HTTPS düzeneğinde sınanır.
3. B4 deneme projesinin kimliği kullanıcıdan alınıp §0 yasak listesine eklenir.

## 6. Bulgu ve açık riskler

**B-1 (yerelde ÖLÇÜLDÜ, 18 Aralık — paket değiştirilmedi):** 42d8725b yerel kurulumunda `set role service_role` ile `tanimlar` ve
`mali_gizlilik` okuması `permission denied`; `muhasebe` okunuyor; `fis_gece_denetimi` çalıştırılabiliyor; `gun_sonu_gonderim` ve
`site_talepleri` tabloları pakette YOK. Edge Function'lar (`supabase-kullanici`, `-eposta`, `-gun-sonu`, `-site-bildirim`) `service_role`
ile bu tabloları okur → bu paketle kullanıcı açma işlevi büyük olasılıkla "Tanımlar okunamadı" ile döner; gün sonu ve site bildirimi
kurulamaz. Gerçek Supabase'in `service_role` hakları yerel taklitten farklıysa P-3'te görünür (ölçülmedi). **Karar gerekir (yeni kapsam,
bu turda açılmadı):** (a) pilotta Edge Function'sız kalmak (P-6 panel yolu), (b) `service_role`'e yalnız gereken tablo / sütunlarda
okuma hakkı veren ayrı paket, (c) işlevleri tanımlayıcı haklı dar RPC'lere bağlamak. Karar verilip yerelde sınanmadan P-4 yapılmaz.

**Açık riskler (ölçülmedi):**

- Süper kullanıcı farkı: yerel kurulumlar `postgres` süper kullanıcısıyla koştu; Supabase'de `postgres` süper kullanıcı değil. 107 adımın
  statik taramasında süper kullanıcıya özgü deyim yalnız yerel taklitte (pilotta çalışmaz) bulundu; tarama kesin garanti değildir — P-2'de görülür.
- Supabase'in varsayılan hakları (959'da M10 yeniden kurulumunda görülen `service_role` düşmesi türü): taze kurulumda yerelde etkisiz;
  gerçek varsayılanlar P-3'te görülür.
- Oturum havuzunun `psql -f` ile çok deyimli dosyalardaki davranışı.
- `auth.users` üzerinden e-posta çözümü (K-1 b).
