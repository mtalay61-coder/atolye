-- M14 — ÇÖP KAYDI YALNIZ DAR SUNUCU İŞLEVLERİYLE YAZILIR / SİLİNİR; KAYNAK SİLMESİYLE AYNI İŞLEMDE YAYINLANIR (19 Aralık 2026, 4. revizyon;
-- YALNIZ YEREL — pilota / canlıya kurulmadı).
-- Önkoşul: M7b4 (iz_kisi, iz_cop_silen_zorla; cop.veri / cop.silen doğrudan SELECT hakkı kaldırılmış), yetki_var_mi, yonetici_mi,
-- silinen_arsiv.silen / zaman, lst_kayit / stk_hareket / car_hareket / kas_cek / kas_hareket iptal_eden + iptal_zamani, stk_hareket /
-- car_hareket / kas_hareket fis_id, kas_hesap.aktif, stk_fis.iptal. kur.sh'ta M13'ten sonra.
-- Geri alma: M14-cop-yazma-geri-al.sql (bekleyen niyet varsa DURUR). İdempotent.
--
-- NEDEN (249 §10.4, ölçüldü): istemci çöp kaydını `POST cop` + `Prefer: resolution=merge-duplicates` ile yazıyordu. PostgREST bunu
--   `INSERT … ON CONFLICT (id) DO UPDATE SET veri = EXCLUDED.veri, silen = EXCLUDED.silen …` yapar; DO UPDATE bu sütunları OKUMAK ister,
--   M7-0b1 / M7b4 o sütunlarda SELECT'i kaldırdı → her giriş yapmış kullanıcıda 42501 (403). Üstelik çöp kaydı kaynak silmeden AYRI istekle
--   gidiyordu: kaynak siliniyor, çöp kaydı HER ZAMAN düşüyordu. Doğrudan INSERT / UPDATE / DELETE hakkı da herkesin başka kullanıcının çöp
--   kaydını değiştirebilmesi / silebilmesi demekti.
-- KULLANICI (19 Aralık, 1. tur): "Yalnız çöp yazmasına özel dar bir sunucu işlevi hazırla. Genel tablo yazma yetkisi veya gizli sütunlara
--   SELECT açma. … Asıl silme başarılı, çöp kaydı başarısız kalabiliyor mu incele. Gerekliyse ikisini aynı işlemde tamamla."
-- KULLANICI (19 Aralık, 3. tur): "Tür–modül tablosundaki virgüllerin “ve” mi “veya” mı olduğunu açıklaştır … Kaydetme yetkisiyle iptal ile
--   silme yetkisi isteyen çöp kaydı arasındaki tutarsızlığı gider; yetkiyi sessizce genişletme. Geri yükleme sonrası çöp kaydını kaldırırken
--   yalnız kaynak kaydın varlığını değil, doğru kaydın başarıyla geri yüklendiğini doğrula. M14 kaldırılınca istemcinin eski güvensiz DELETE
--   yoluna dönmesi yerine güvenli biçimde durmasını sağla …"
-- 4. TUR DEĞİŞİKLİKLERİ (kullanıcı, 19 Aralık: "Ürün, cari, sipariş, üretim ve liste kayıtlarında kaynağı silme yetkisi sunucuda
--   doğrulansın. Çöp yazmasını reddetmekle yetinme. Görev silmede herhangi bir modül yetkisi yerine görevi veren kişi veya Yönetici kuralını
--   uygula. Tanımlarda tek geniş kural yerine, silinen tanım türünün mevcut yetki kuralını kullan.")
--   · SATIR TABLOLARI: kaynak silmesi zaten sunucuda modül SİLME ister — mevcut `silme_koruma` tetikleri (BEFORE DELETE, yazma_yetkisi_koruma:
--     urunler 'stok', cariler 'cari', siparisler 'siparis', uretim 'uretim'; çöp eşlemesiyle AYNI). 3. tur raporundaki "sunucu çöpten gevşek"
--     ifadesi bu tablolar için YANLIŞTI (b3a_yazma_koru deyim düzeyi genel kapı; satır düzeyi silme kapısı ayrıca var — 4. turda ölçüldü).
--     M14 bunları DEĞİŞTİRMEZ; önkoşul olarak varlıklarını ve argümanlarını denetler (yoksa kurulum durur).
--   · LİSTE KAYITLARI (koliler / teklifler / modeller / gorevler): `lst_yaz` iptalinde modül denetimi YOKTU (herhangi bir modülde yazma yeterdi).
--     m14_silme_kapisi artık lst_kayit iptaline de bağlı: koli stok VEYA sipariş silme, teklif sipariş VEYA cari silme, model üretim VEYA stok
--     silme; GÖREV: görevi veren kişi (lst_kayit.veri.atayanId = oturumun ERP kullanıcı kimliği) ya da Yönetici — istemci 370 `gorevSil` kuralı.
--     Fatura / fiş defteri / mesaj listelerine dokunulmaz (çöp türü yok; kendi kuralları var).
--   · GÖREV ÇÖP KAYDI: 7 modülün VEYA'sı kaldırıldı → aynı veren / Yönetici kuralı; veren bilgisi istemcinin gönderdiği içerikten DEĞİL
--     sunucudaki görev satırından okunur (içerik taklit edilemez). Geri yükleme de aynı kuralı ister (seçim).
--   · TANIM ÇÖP KAYDI: ["tanimlar","stok"] silme kaldırıldı → silinen öğenin ALANINA göre mevcut sunucu kuralı (b3a2_tanimlar ÇIKARMA dalı +
--     tanimlar_kullanici_koruma; m14__tanim_yetki). Önceki geniş kural yalnız stok silme yetkilisine çöp kaydını açıyordu ama kaynak çıkarmayı
--     sunucu zaten reddediyordu (b3a2: liste öğesi çıkarma tanımlar: silme ister). Geri yükleme b3a2 EKLEME dalının kuralını ister. Kural iki
--     yerde durduğu için (b3a2_tanimlar + bu dosya) önkoşul b3a2_tanimlar / tanimlar_kullanici_koruma gövdelerinin parmak izini denetler:
--     gövde değişmişse kurulum durur (eşleme gözden geçirilmeden kurulmaz).
-- 3. TUR DEĞİŞİKLİKLERİ
--   · VİRGÜL = VEYA: tür → modül listesindeki modüllerden HERHANGİ BİRİNDE yetki yeterli (yetki_var_mi döngüsü ilk eşleşmede `true` döner).
--   · İPTAL SİLME KAPISI (m14_silme_kapisi, BEFORE UPDATE): stk_hareket / car_hareket / kas_hareket / kas_cek satırının iptale geçişi ve
--     kas_hesap'ın pasife geçişi artık SİLME ister — kaydetme yetmez. Hareket / çek: fiş iptaliyle AYNI altı modül (stok, fisler, siparis,
--     uretim, cari, muhasebe; sunucu fis_iptal'i ve istemci 094 FIS_IPTAL_MODULLERI — kullanıcı kararı 27 Kasım: "fiş iptali ve Geri Al
--     silme yetkisi ister; kaydetme yetkisi buna GENİŞLETİLMEZ"); kasa / banka hesabı: muhasebe (istemci 205 hesapSil). Önceden stk_yaz /
--     car_yaz iptali 7 modülün birinde, kas_yaz iptal / hesap silme muhasebe-fisler-cari'nin birinde KAYDETME ile geçiyordu (istemci bu
--     yollara silme yetkisi olmayanı göndermiyor, onay sistemine düşürüyor — 152 / 205 / 094). Kapı oturumsuz (bakım) çağrıya ve fişi
--     ZATEN iptal edilmiş satıra karışmaz (fis_iptal silmeyi kendi denetler; stk_yaz iptal fişine satır yayılımı). Çöp eşlemesi bu
--     türlerde kapıyla AYNI liste: kaynağı silebilen çöp kaydını da yazabilir, kaydetmeli kullanıcı ikisini de yapamaz.
--   · YENİ TÜRLER: kasaHareketi / bankaHareketi (kas_hareket, iptalli), kasa / banka (kas_hesap, pasif; iz yok → yalnız aynı işlemde yayın).
--     2. turda bu dört tür eşlemede yoktu → CP000 (istemci 205 / 396 bu türleri üretiyor; ölçülmemiş boşluktu).
--   · GERİ YÜKLEME DOĞRULAMASI: m14_cop_geri tablosu. Kaynak geri geldiğinde (satır tabloları INSERT; liste / iptalli iptal → false; tanım
--     öğesi yeniden belirdi) tetik, çöp kaydındaki kayıtla KİMLİK + ayırt edici alanlar eşleşiyorsa (m14__eslesir) o işlemde iz yazar (kim,
--     ne zaman). cop_sil geri_yukleme yolunu ancak: tür geri yüklenebilir, iz çöp kaydından SONRA ve BU oturumca yazılmış, kaynak şu an duruyor
--     ve hâlâ eşleşiyor, tür modüllerinde kaydetme var. Kaynağın varlığı tek başına yetmez (CS003).
--   · GERİ ALMA cop'a istemci yazma / silme hakkını GERİ VERMEZ (2. turda veriyordu): M14'süz projede eski istemcinin DELETE / PATCH'i 42501
--     ile durur; istemci 1.744.967 cop_sil / cop_yaz yoksa eski yola hiç dönmez.
-- KULLANICI (19 Aralık, 2. tur): "1. Çöp silme yetkisini daralt. Başkasının çöp kaydını yetkisiz kullanıcı silemesin. … 2. “Kayıt yok”
--   durumunu silme kanıtı sayma. Tanım ve hareket yollarında kaynak, oturum ve silme işlemi güvenilir biçimde eşleşsin. Kanıt kurulamıyorsa
--   işlem reddedilsin. 3. … çöp yazma hatasında kaynak silmesinin geri alınmasını doğrula. … 6. … Bekleyen `cop_niyet` varken geri alma
--   sessizce bunları silmesin."
--
-- TASARIM
--   YAZMA — cop_yaz(p {kayitlar:[<istemcinin çöp nesnesi>]}) (definer; authenticated EXECUTE). Her kayıt için:
--     · oturum: authenticated JWT + ERP kullanıcısı (iz_kisi) şart; değilse tüm çağrı 42501.
--     · tür → modül + kaynak (m14__tur; tablo aşağıda): o modüllerden birinde `silme` yetkisi (yetki_var_mi) yoksa CP001.
--     · kimlik = tekrar anahtarı. Başka kullanıcının niyeti / çöp kaydıysa CP002. Aynı kullanıcı + aynı içerik → ikinci kayıt YOK (`zaten` /
--       `bekliyor`); aynı kullanıcı + farklı içerik → CP004.
--     · KANIT (m14__kanit) — "kayıt yok" HİÇBİR yolda kanıt değildir:
--         duruyor  → niyet saklanır, çöp kaydı YAZILMAZ (`bekliyor`); kaynak bu oturumda silinince AYNI veritabanı işleminde yayınlanır.
--         silindi  → yalnız silme işleminin oturuma bağlı izi varsa ve son 24 saat (KANIT PENCERESİ, seçim) içindeyse:
--                    satır tabloları: satır yok VE en son silinen_arsiv DELETE kaydı silen = auth.uid();
--                    iptalli kaynaklar (liste kaydı, stok / cari hareketi, çek): satır VAR, iptal VE iptal_eden ∈ {oturum e-postası, auth.uid()};
--                    tanım: YOK — tanımlar tek satırlı bir JSON; silme izi tutulmuyor. Tanım çöp kaydı YALNIZ silmeyle aynı işlemde yayınlanır.
--         kanitsiz → CP003 (ret; niyet silinir). Satır hiç yoksa, başkası sildiyse, iz eskiyse, tanım sonradan bildirildiyse.
--     · Kullanıcı / zaman oturumdan (veri.kullaniciAd / kullaniciId = iz_kisi, silinmeTarihi = sunucu zamanı; cop.silen iz_cop_silen_zorla).
--     · Mali görme koruması (a0_cop_fiyat_gizlilik, KR167) niyette DENEME yazmasıyla (geri alınan alt işlem) önceden uygulanır.
--   AYNI İŞLEM — m14_cop_yayinla: AFTER DELETE urunler / cariler / siparisler / uretim; AFTER UPDATE OF iptal (iptal'e geçişte) lst_kayit /
--     stk_hareket / car_hareket / kas_cek. m14_cop_tanim_yayinla: AFTER UPDATE tanimlar (öğe ESKİ satırda var, YENİ satırda yok). Kaynağı
--     silen oturumun bekleyen niyetleri o işlemde çöpe yazılır. YAYIN HATASI KAYNAK SİLMESİNİ GERİ ALDIRIR (CP005 fırlatılır; 1. turda
--     yakalanıp niyette bırakılıyordu — kaynak gider, çöp kalmazdı).
--   SİLME — cop_sil(p {idler:[…]}) (definer; authenticated EXECUTE). Kimlik başına (alt işlem) koşullar SIRAYLA:
--     · çöp kaydı yok: kendi bekleyen niyetin → niyet silinir (`iptal`); başkasının bekleyen niyeti → CS002; hiçbiri → `yok` (tekrar güvenli).
--     · (a) GERİ YÜKLEME DOĞRULANDI (3. tur): tür geri yüklenebilir, kaynak duruyor VE çöp kaydıyla eşleşiyor (m14__eslesir), bu oturumun
--       çöp kaydından sonra yazılmış geri yükleme izi var (m14_cop_geri) VE tür modüllerinde `kaydetme` → `silindi` / geri_yukleme; kaynak
--       duruyor ama bunlardan biri tutmuyorsa CS003 (neden yazılır);
--     · (b) kayıt 90 günden eski (sunucu `olusturma`) → her ERP kullanıcısı (saklama süresi doldu; istemci budaması) → `silindi` / sure;
--     · (c) yönetici (yonetici_mi) VE 30 günden eski → `silindi` / kalici;
--     · (d) diğer her durum → CS001 (sebep yazılır). Kayıt sahibinin (silen) yayınlanmış kayıt üstünde EK hakkı yok (seçim; "silip
--       çöpten de silme" kapısı kapalı kalsın).
--     Silinen çöp kaydının niyeti içeriği boşaltılarak kalır (`cop_silindi`): eski bir cop_yaz tekrarı kaydı yeniden açmaz (`zaten`).
--   HAKLAR: cop'ta authenticated / anon'un INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER hakları KALDIRILIR; yalnız SELECT kalır
--     (veri / silen sütunları zaten kapalı). service_role'a dokunulmaz (Supabase varsayılanı; istemci kullanmaz — envanterde ayrıca).
--     cop_niyet: istemci rolüne hak yok, RLS açık + politika yok. Yardımcı işlevlerin EXECUTE hakkı public / anon / authenticated'dan alınır.
-- SEÇİMLER (Claude; kurulum öncesi onaya sunulur): tür → modül eşlemesi; kanıt penceresi 24 saat; cop_sil süreleri 30 / 90 gün (istemcinin
--   COP_EN_AZ_GUN / COP_SAKLAMA_GUN değerleri) ve sunucu `olusturma` sütunu (taşınmış eski kayıtlarda taşıma zamanı — daha geç, güvenli yön);
--   geri yükleme için `kaydetme`; niyet içerik sınırı 2 MB; yayınlanmamış niyet 30 gün sonra budanır.
-- BİLİNEN SINIRLAR: (1) cop_yaz'ın SONRADAN kanıtla yayınında (kaynak önceden silinmiş) yayın düşerse kaynak artık geri alınamaz → CP005
--   ret döner (başarı varsayılmaz). (2) service_role cop'ta tam yetkili (Supabase varsayılanı; istemcide yok). (3) Kanıt penceresi bir
--   yaklaşıklıktır: aynı kullanıcının 24 saat içindeki kendi silmesi kanıt sayılır (eşleşme kaynak kimliği + oturum + iz zamanı).

do $$
begin
  if to_regprocedure('public.iz_kisi()') is null or to_regprocedure('public.yetki_var_mi(text[], text)') is null
     or to_regprocedure('public.yonetici_mi()') is null
     or to_regprocedure('public.iz_cop_silen_zorla()') is null or to_regprocedure('public.a0_cop_fiyat_gizlilik()') is null then
    raise exception 'M14 önkoşulu eksik: M7b4 / M7-0b1 / yetki_var_mi / yonetici_mi yok. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  if (select count(*) from information_schema.columns where table_schema = 'public'
        and ((table_name = 'silinen_arsiv' and column_name in ('silen', 'zaman'))
          or (table_name in ('lst_kayit', 'stk_hareket', 'car_hareket', 'kas_cek', 'kas_hareket') and column_name in ('iptal', 'iptal_eden', 'iptal_zamani'))
          or (table_name in ('stk_hareket', 'car_hareket', 'kas_hareket') and column_name = 'fis_id')
          or (table_name = 'kas_hesap' and column_name = 'aktif') or (table_name = 'stk_fis' and column_name = 'iptal'))) <> 22 then
    raise exception 'M14 önkoşulu eksik: silinen_arsiv.silen/zaman, iptal / iptal_eden / iptal_zamani (lst_kayit, stk_hareket, car_hareket, kas_cek, kas_hareket), fis_id, kas_hesap.aktif ya da stk_fis.iptal yok. Hiçbir şey değişmedi.'
      using errcode = '55000';
  end if;
  if has_column_privilege('authenticated', 'public.cop', 'veri', 'SELECT') or has_column_privilege('authenticated', 'public.cop', 'silen', 'SELECT') then
    raise exception 'M14 önkoşulu tutmuyor: authenticated cop.veri / cop.silen okuyabiliyor (M7b4 kurulu değil). Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  -- 4. tur: satır tablolarının kaynak silme kapısı (M14 kurmaz, dayanır) — dört tablo, doğru modül, BEFORE DELETE satır tetiği.
  if (select count(*) from pg_trigger t where not t.tgisinternal and t.tgname = 'silme_koruma' and t.tgenabled <> 'D'
        and pg_get_triggerdef(t.oid) in (
          'CREATE TRIGGER silme_koruma BEFORE DELETE ON public.urunler FOR EACH ROW EXECUTE FUNCTION yazma_yetkisi_koruma(''stok'', ''silme'')',
          'CREATE TRIGGER silme_koruma BEFORE DELETE ON public.cariler FOR EACH ROW EXECUTE FUNCTION yazma_yetkisi_koruma(''cari'', ''silme'')',
          'CREATE TRIGGER silme_koruma BEFORE DELETE ON public.siparisler FOR EACH ROW EXECUTE FUNCTION yazma_yetkisi_koruma(''siparis'', ''silme'')',
          'CREATE TRIGGER silme_koruma BEFORE DELETE ON public.uretim FOR EACH ROW EXECUTE FUNCTION yazma_yetkisi_koruma(''uretim'', ''silme'')')) <> 4 then
    raise exception 'M14 önkoşulu tutmuyor: urunler / cariler / siparisler / uretim silme_koruma tetiği (modül silme) eksik ya da farklı. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  -- 4. tur: tanım kuralı b3a2_tanimlar / tanimlar_kullanici_koruma / yazma_yetkisi_koruma gövdelerinin KOPYASIDIR (m14__tanim_yetki); gövde
  -- değişmişse eşleme gözden geçirilmeden kurulmaz. Parmak izi CR'siz gövde md5'i (Windows yapıştırması CR ekleyebilir).
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
        and (p.proname, md5(replace(p.prosrc, chr(13), ''))) in (('b3a2_tanimlar', 'e2a32d9d9aa691628aab95eb84e110d6'),
          ('tanimlar_kullanici_koruma', '9a1eee0fa5e4e283f01660363341cd6d'), ('yazma_yetkisi_koruma', 'edfddb3f595cc05d31005c70c118f8f2'),
          ('b3a2_serbest', '0e8cf1e7a84a897225d713b8a83cc942'), ('b3a2_y', '36da19ced2fdadc863c7c650c60ecad7'),
          ('b3a2_yazar', 'd6192aa38e1cae75ffc057ec15df3324'))) <> 6 then
    raise exception 'M14 önkoşulu tutmuyor: b3a2_tanimlar / tanimlar_kullanici_koruma / yazma_yetkisi_koruma / b3a2_serbest / b3a2_y / b3a2_yazar gövdesi beklenenden farklı (tanım silme kuralının kopyası güncel değil). Hiçbir şey değişmedi.'
      using errcode = '55000';
  end if;
end $$;

-- NİYET: silinmesi beklenen kaynağın çöp kaydı. Kimlik = çöp kaydı kimliği (istemci uid) = tekrar anahtarı.
create table if not exists public.cop_niyet (
  id            text primary key,
  sahip         uuid not null,          -- auth.uid() — yalnız bu oturumun silmesi yayınlar
  kaynak_tablo  text not null,          -- urunler / cariler / siparisler / uretim / lst:<liste> / tanimlar / stk_hareket / car_hareket / kas_cek
  kaynak_id     text not null,
  icerik        jsonb not null,         -- istemcinin çöp nesnesi (yayında kimlik / zaman alanları oturumdan yazılır); çöp kaydı silinince '{}'
  ozet          text not null,          -- md5(icerik) — aynı kimlikle farklı içerik ayrımı (silinince de kalır)
  olusturma     timestamptz not null default now(),
  yayin         timestamptz,
  cop_silindi   timestamptz             -- cop_sil ile silindi: tekrar eden cop_yaz kaydı yeniden açmaz
);
alter table public.cop_niyet add column if not exists cop_silindi timestamptz;
alter table public.cop_niyet drop column if exists son_hata;      -- 1. tur: yayın hatası artık silmeyi geri aldırır, niyette saklanmaz
create index if not exists cop_niyet_kaynak on public.cop_niyet (kaynak_tablo, kaynak_id) where yayin is null;
alter table public.cop_niyet enable row level security;
revoke all on public.cop_niyet from public, anon, authenticated;

-- GERİ YÜKLEME İZİ (3. tur): çöp kaydının kaynağı, çöp kaydıyla eşleşen içerikle geri yazıldı. Yazan: m14_cop_geri_izle tetiği (geri yüklemeyle
-- aynı işlemde → iz varsa yazma kalıcılaştı). Okuyan: cop_sil. İstemci hakkı yok.
create table if not exists public.m14_cop_geri (
  cop_id   text primary key,
  zaman    timestamptz not null,
  eden     uuid
);
alter table public.m14_cop_geri enable row level security;
revoke all on public.m14_cop_geri from public, anon, authenticated;
-- Kaynak → çöp kaydı araması (geri yükleme tetiği her eklemede çalışır; tam tarama olmasın).
create index if not exists cop_m14_kaynak on public.cop (tur, ((veri -> 'veri') ->> 'id'));

-- TÜR → modül listesi + kaynak (SEÇİM; 3. tur gerekçeleri 249 §13). Modül anahtarları tanimlar.kullanicilar[].yetkiler.<modül>.<işlem>.
--   "mod" dizisi VEYA'dır: yetki_var_mi(dizi, işlem) dizideki modüllerden birinde yetki varsa true. Yönetici ve "giriş kapalı" her zaman true.
--   liste: lst_kayit.tablo; iptalli: kaynak satırı silinmez, iptal edilir (fiş / kasa yolu); pasif: kas_hesap.aktif = false (iz yok).
--   geri: istemcide çöpten geri yüklenebilen tür (077 TUR + 100 ekGeriYukleRef); anahtar: geri yüklemede eşleşmesi gereken ayırt edici alanlar.
--   kural (4. tur): "veren" → görevi veren kişi ya da Yönetici (sunucudaki görev satırından); "tanim" → silinen öğenin alanına göre mevcut
--   tanım kuralı (m14__tanim_yetki). Kurallı türlerde "mod" boştur; yetki m14__yetkili'den geçer.
create or replace function public.m14__tur(p_tur text) returns jsonb
language sql immutable set search_path = public as $$
  select case p_tur
    when 'urun'          then '{"mod":["stok"],"tablo":"urunler","geri":true,"anahtar":[["ad","ad"]]}'
    when 'cari'          then '{"mod":["cari"],"tablo":"cariler","geri":true,"anahtar":[["unvan","unvan"]]}'
    when 'siparis'       then '{"mod":["siparis"],"tablo":"siparisler","geri":true,"anahtar":[["siparis_no","siparisNo"],["cari_id","cariId"]]}'
    when 'uretim'        then '{"mod":["uretim"],"tablo":"uretim","geri":true,"anahtar":[["siparis_no","siparisNo"],["urun_id","urunId"]]}'
    when 'koli'          then '{"mod":["stok","siparis"],"liste":"koliler"}'
    when 'teklif'        then '{"mod":["siparis","cari"],"liste":"teklifler","geri":true,"anahtar":[["teklifNo","teklifNo"]]}'
    when 'model'         then '{"mod":["uretim","stok"],"liste":"modeller","geri":true,"anahtar":[["kod","kod"],["ad","ad"]]}'
    when 'gorev'         then '{"mod":[],"kural":"veren","liste":"gorevler","geri":true,"anahtar":[["baslik","baslik"],["metin","metin"]]}'
    when 'tanim'         then '{"mod":[],"kural":"tanim","tanim":true,"geri":true}'
    when 'stokHareketi'  then '{"mod":["stok","fisler","siparis","uretim","cari","muhasebe"],"tablo":"stk_hareket","iptalli":true}'
    when 'cariHareketi'  then '{"mod":["stok","fisler","siparis","uretim","cari","muhasebe"],"tablo":"car_hareket","iptalli":true}'
    when 'cek'           then '{"mod":["stok","fisler","siparis","uretim","cari","muhasebe"],"tablo":"kas_cek","iptalli":true}'
    when 'kasaHareketi'  then '{"mod":["stok","fisler","siparis","uretim","cari","muhasebe"],"tablo":"kas_hareket","iptalli":true}'
    when 'bankaHareketi' then '{"mod":["stok","fisler","siparis","uretim","cari","muhasebe"],"tablo":"kas_hareket","iptalli":true}'
    when 'kasa'          then '{"mod":["muhasebe"],"tablo":"kas_hesap","pasif":true}'
    when 'banka'         then '{"mod":["muhasebe"],"tablo":"kas_hesap","pasif":true}'
  end::jsonb
$$;

-- TANIM KURALI (4. tur): silinen (p_islem 'silme') ya da geri eklenen ('ekleme') tanım öğesine, ALANINA göre bugünkü sunucu kuralı —
-- b3a2_tanimlar ÇIKARMA / EKLEME dalları + tanimlar_kullanici_koruma ile BİREBİR (önkoşul gövde parmak izini denetler). Yönetici / oturumsuz
-- (b3a2_serbest) serbest. Tanımlar için çöp kaydı yazmak, öğeyi çıkarabilmekle aynı yetkiyi ister; fazlası da azı da değil.
create or replace function public.m14__tanim_yetki(p_alan text, p_kayit jsonb, p_islem text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v_td boolean; v_kim text[]; v_ok boolean;
begin
  if public.b3a2_serbest() then return true; end if;
  if p_alan in ('kullanicilar', 'girisAktifMi') then return false; end if;       -- tanimlar_kullanici_koruma: yalnız Yönetici
  v_td := public.b3a2_y('tanimlar', 'duzenleme');
  if p_alan in ('renkler', 'renkKombinasyonlari', 'hammaddeTipleri', 'mamulTipleri', 'bedenler', 'asortiler', 'bedenGruplari', 'prosesler',
                'araProsesler', 'birimler', 'fireSebepleri', 'siparisSezonlari', 'ozelKodAlanlari', 'cariTipleri', 'receteSablonlari',
                'giderKartlari', 'giderGruplari', 'genelGiderler') then
    if p_islem = 'silme' then return public.b3a2_y('tanimlar', 'silme'); end if;
    v_ok := case
         when p_alan in ('renkler', 'renkKombinasyonlari', 'hammaddeTipleri', 'mamulTipleri', 'receteSablonlari') then public.b3a2_y('stok', 'kaydetme')
         when p_alan = 'cariTipleri' then public.b3a2_y('cari', 'kaydetme')
         when p_alan in ('giderKartlari', 'giderGruplari', 'genelGiderler') then public.b3a2_y('muhasebe', 'kaydetme')
         else false end;
    return v_td or v_ok;
  elsif p_alan = 'fiyatGruplari' then
    v_ok := case when coalesce(p_kayit ->> 'tip', 'Satış') = 'Alış' then public.b3a2_y('muhasebe', 'duzenleme') else public.b3a2_y('siparis', 'duzenleme') end;
    return v_ok and (p_islem <> 'silme' or public.b3a2_y('tanimlar', 'silme'));
  elsif p_alan = 'raporlar' then
    if v_td then return true; end if;
    select array[u ->> 'ad', u ->> 'kullaniciAdi'] into v_kim from public.tanimlar t, jsonb_array_elements(t.veri -> 'kullanicilar') u
     where t.id = 'tekil' and lower(coalesce(nullif(u ->> 'eposta', ''),
             regexp_replace(lower(translate(coalesce(u ->> 'kullaniciAdi', ''), 'ÇĞIİÖŞÜçğıöşü', 'CGIIOSUcgiosu')), '[^a-z0-9._-]', '', 'g') || '@atolye.local'))
           = lower(coalesce(auth.jwt() ->> 'email', '')) limit 1;
    return coalesce(p_kayit ->> 'kapsam', 'ortak') = 'kisisel' and coalesce((p_kayit ->> 'sahip') = any(array_remove(coalesce(v_kim, '{}'::text[]), null)), false)
           and public.b3a2_yazar();
  elsif p_alan in ('bolumler', 'mesaiAyar') then
    return public.b3a2_yazar();                                                   -- b3a2'de kural yok (açık bulgu B6): genel yazma kapısı
  elsif p_alan = 'prosesGiderKartlari' or p_alan like '%GiderKartId' or p_alan like '%GelirKartId' then
    return v_td or public.b3a2_y('muhasebe', 'duzenleme');
  elsif p_alan in ('kapasite', 'aylikUretimHedefi') then
    return v_td or public.b3a2_y('uretim', 'duzenleme') or public.b3a2_y('muhasebe', 'duzenleme');
  end if;
  return v_td;                                                                    -- ekranDuzenleri, firmaBilgileri, bilinmeyen anahtar …
end $$;

-- GÖREV KURALI (4. tur): görevi veren kişi (SUNUCUDAKİ görev satırının veri.atayanId = oturumun ERP kullanıcı kimliği) ya da Yönetici /
-- "giriş kapalı" (yetki_var_mi boş modül listesiyle yalnız bu ikisinde true). Satır yoksa ya da veren boşsa yalnız Yönetici.
create or replace function public.m14__gorev_veren(p_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.yetki_var_mi('{}'::text[], 'silme')
      or coalesce((select nullif(l.veri ->> 'atayanId', '') = (public.iz_kisi() ->> 'id') from public.lst_kayit l
                    where l.tablo = 'gorevler' and l.id = p_id), false)
$$;

-- TEK YETKİ KAPISI (4. tur): bu çöp kaydının kaynağını silebilir mi ('silme') / geri yükleyebilir mi ('kaydetme'). cop_yaz ve cop_sil buradan
-- sorar; kurallı türler (görev, tanım) kendi kurallarına, öbürleri tür modüllerinin VEYA'sına (yetki_var_mi) gider.
create or replace function public.m14__yetkili(c jsonb, p_islem text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare t jsonb := public.m14__tur(c ->> 'tur'); v jsonb := c -> 'veri';
begin
  if t is null then return false; end if;
  if t ->> 'kural' = 'tanim' then
    return jsonb_typeof(v) = 'object' and coalesce(v ->> 'alan', '') <> ''
       and public.m14__tanim_yetki(v ->> 'alan', v -> 'kayit', case when p_islem = 'silme' then 'silme' else 'ekleme' end);
  elsif t ->> 'kural' = 'veren' then
    return jsonb_typeof(v) = 'object' and public.m14__gorev_veren(v ->> 'id');
  end if;
  return public.yetki_var_mi(array(select jsonb_array_elements_text(t -> 'mod')), p_islem);
end $$;

-- Kaynak anahtarı: {tablo, id} — tanımda id = '<alan>/<öğe kimliği ya da değeri>'.
create or replace function public.m14__kaynak(c jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare t jsonb := public.m14__tur(c ->> 'tur'); v jsonb := c -> 'veri'; k jsonb;
begin
  if t is null or jsonb_typeof(v) is distinct from 'object' then return null; end if;
  if t ? 'tanim' then
    k := v -> 'kayit';
    if coalesce(v ->> 'alan', '') = '' or k is null then return null; end if;
    return jsonb_build_object('tablo', 'tanimlar', 'id', (v ->> 'alan') || '/' || coalesce(case when jsonb_typeof(k) = 'object' then k ->> 'id' end, k #>> '{}'));
  end if;
  if coalesce(v ->> 'id', '') = '' then return null; end if;
  return jsonb_build_object('tablo', case when t ? 'liste' then 'lst:' || (t ->> 'liste') else t ->> 'tablo' end, 'id', v ->> 'id');
end $$;

-- Tanım öğesi bu JSON'da var mı (nesne → id, düz değer → değer). p_id = '<alan>/<öğe>'.
create or replace function public.m14__tanimda(p_veri jsonb, p_id text) returns boolean
language sql immutable set search_path = public as $$
  select coalesce(jsonb_typeof(p_veri -> split_part(p_id, '/', 1)) = 'array'
     and exists (select 1 from jsonb_array_elements(p_veri -> split_part(p_id, '/', 1)) e(x)
                  where (jsonb_typeof(x) = 'object' and x ->> 'id' = substr(p_id, length(split_part(p_id, '/', 1)) + 2))
                     or (jsonb_typeof(x) in ('string', 'number') and x #>> '{}' = substr(p_id, length(split_part(p_id, '/', 1)) + 2))), false)
$$;

-- iptal_eden bu oturum mu: istemci yolları e-postayı (lower), stk2 geri alma yolları auth.uid()'i yazar.
create or replace function public.m14__ben(p_eden text) returns boolean
language sql stable set search_path = public as $$
  select coalesce(p_eden, '') <> '' and (lower(p_eden) = lower(coalesce(auth.jwt() ->> 'email', '')) or p_eden = coalesce(auth.uid()::text, ''))
$$;

-- KANIT: 'silindi' | 'duruyor' | 'kanitsiz'. "Satır yok" tek başına HİÇBİR yolda 'silindi' değildir. Definer (kaynak / arşiv okuması).
create or replace function public.m14__kanit(p_tablo text, p_id text) returns text
language plpgsql stable security definer set search_path = public as $$
declare var boolean; a record; i_var boolean; i_iptal boolean; i_eden text; i_zaman timestamptz; pencere constant interval := interval '24 hours';
begin
  if p_tablo in ('urunler', 'cariler', 'siparisler', 'uretim') then
    execute format('select exists (select 1 from public.%I where id::text = $1)', p_tablo) into var using p_id;
    if var then return 'duruyor'; end if;
    select s.silen, s.zaman into a from public.silinen_arsiv s where s.tablo = p_tablo and s.satir_id = p_id and s.islem = 'DELETE' order by s.id desc limit 1;
    if not found then return 'kanitsiz'; end if;
    return case when a.silen = auth.uid() and a.zaman > now() - pencere then 'silindi' else 'kanitsiz' end;
  elsif p_tablo like 'lst:%' or p_tablo in ('stk_hareket', 'car_hareket', 'kas_cek', 'kas_hareket') then
    if p_tablo like 'lst:%' then
      select true, k.iptal, k.iptal_eden, k.iptal_zamani into i_var, i_iptal, i_eden, i_zaman
        from public.lst_kayit k where k.tablo = substr(p_tablo, 5) and k.id = p_id;
    else
      execute format('select true, iptal, iptal_eden, iptal_zamani from public.%I where id = $1', p_tablo) into i_var, i_iptal, i_eden, i_zaman using p_id;
    end if;
    if i_var is null then return 'kanitsiz'; end if;                       -- satır yok: iptal yolunda yokluk kanıt değil
    if not i_iptal then return 'duruyor'; end if;
    return case when public.m14__ben(i_eden) and i_zaman > now() - pencere then 'silindi' else 'kanitsiz' end;
  elsif p_tablo = 'tanimlar' then
    select public.m14__tanimda(t.veri, p_id) into var from public.tanimlar t where t.id = 'tekil';
    return case when var then 'duruyor' else 'kanitsiz' end;               -- tanım silme izi yok: yalnız aynı işlemde yayın
  elsif p_tablo = 'kas_hesap' then
    select h.aktif into var from public.kas_hesap h where h.id = p_id;
    return case when var then 'duruyor' else 'kanitsiz' end;               -- pasife alma izi yok (kim / ne zaman): yalnız aynı işlemde yayın
  end if;
  return 'kanitsiz';
end $$;

-- YAYIN: niyeti çöp kaydına çevirir (kimlik / zaman oturumdan). Çağıran: cop_yaz ve yayın tetikleri. cop'un kendi tetikleri (sürüm, b3a,
-- mali görme maskesi, silen zorlaması) olağan biçimde çalışır.
create or replace function public.m14__yayinla(p_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n public.cop_niyet; z jsonb := public.iz_kisi(); v jsonb; zaman text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  select * into n from public.cop_niyet where id = p_id for update;
  if not found or n.yayin is not null then return null; end if;
  v := n.icerik || jsonb_build_object('kullaniciAd', coalesce(z ->> 'ad', '—'), 'kullaniciId', z ->> 'id', 'silinmeTarihi', zaman);
  insert into public.cop (id, tur, baslik, veri) values (n.id, v ->> 'tur', v ->> 'baslik', v);
  update public.cop_niyet set yayin = now() where id = p_id;
  return jsonb_build_object('kullaniciAd', v ->> 'kullaniciAd', 'kullaniciId', v ->> 'kullaniciId', 'silinmeTarihi', zaman);
end $$;

-- Tek niyet yayını; hata CP005 olarak YUKARI fırlar → tetikte kaynak silmesi / iptali de geri alınır.
create or replace function public.m14__tetik_yayinla(p_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.m14__yayinla(p_id);
exception when others then
  raise exception 'CP005: çöp kaydı yazılamadı (% %) — kaynak silmesi de geri alındı; hiçbir kayıt değişmedi', sqlstate, left(sqlerrm, 200)
    using errcode = 'CP005';
end $$;

-- SATIR / İPTAL TETİĞİ: kaynağı silen (iptal eden) oturumun bekleyen niyetleri AYNI işlemde yayınlanır.
create or replace function public.m14_cop_yayinla() returns trigger
language plpgsql security definer set search_path = public as $$
declare t text; kid text; nid text;
begin
  if auth.uid() is null then return null; end if;
  if tg_table_name = 'lst_kayit' then t := 'lst:' || new.tablo; kid := new.id;
  elsif tg_op = 'UPDATE' then t := tg_table_name; kid := new.id::text;
  else t := tg_table_name; kid := old.id::text; end if;
  for nid in select id from public.cop_niyet where kaynak_tablo = t and kaynak_id = kid and sahip = auth.uid() and yayin is null order by olusturma, id loop
    perform public.m14__tetik_yayinla(nid);
  end loop;
  return null;
end $$;

-- TANIM TETİĞİ: tanımlar tek satır (id 'tekil'). Öğe ESKİ satırda var, YENİ satırda yoksa bu oturumun o öğe için bekleyen niyeti yayınlanır.
create or replace function public.m14_cop_tanim_yayinla() returns trigger
language plpgsql security definer set search_path = public as $$
declare n record;
begin
  if auth.uid() is null or new.id is distinct from 'tekil' then return null; end if;
  for n in select id, kaynak_id from public.cop_niyet where kaynak_tablo = 'tanimlar' and sahip = auth.uid() and yayin is null order by olusturma, id loop
    if public.m14__tanimda(old.veri, n.kaynak_id) and not public.m14__tanimda(new.veri, n.kaynak_id) then
      perform public.m14__tetik_yayinla(n.id);
    end if;
  end loop;
  return null;
end $$;

-- İPTAL SİLME KAPISI (3. tur): iptale / pasife geçiş SİLME ister (kaydetme yetmez). Liste kapıyla çöp eşlemesinin AYNISI (m14__tur).
-- Karışmaz: oturumsuz çağrı (bakım / SQL Editor); fişi ZATEN iptal edilmiş satır (fis_iptal silmeyi kendi denetledi; stk_yaz'ın iptal
-- fişine yayılımı yeni bir silme kararı değil). Ret 42501 → istemci yetki reddi / kalıcı ret (inceleme), kayıt değişmez.
create or replace function public.m14_silme_kapisi() returns trigger
language plpgsql security definer set search_path = public as $$
declare mods text[]; tur text;
begin
  if auth.jwt() is null then return new; end if;
  -- 4. tur: LİSTE KAYDI (lst_yaz iptali). Çöp türü olan dört liste; kural çöp eşlemesiyle AYNI (m14__tur), görev veren / Yönetici.
  if tg_table_name = 'lst_kayit' then
    tur := case new.tablo when 'koliler' then 'koli' when 'teklifler' then 'teklif' when 'modeller' then 'model' when 'gorevler' then 'gorev' end;
    if tur is null then return new; end if;
    if tur = 'gorev' then
      if public.m14__gorev_veren(old.id) then return new; end if;
      raise exception 'Görev silinemedi: görevi yalnız veren kişi ya da Yönetici silebilir (%). Hiçbir şey değişmedi.', old.id using errcode = '42501';
    end if;
    mods := array(select jsonb_array_elements_text(public.m14__tur(tur) -> 'mod'));
    if public.yetki_var_mi(mods, 'silme') then return new; end if;
    raise exception '% silinemedi: bu işlem silme yetkisi ister (% modüllerinden birinde) — kaydetme yetkisi yetmez. Hiçbir şey değişmedi.',
      case tur when 'koli' then 'Koli' when 'teklif' then 'Teklif' else 'Model' end, array_to_string(mods, ', ') using errcode = '42501';
  end if;
  if tg_table_name = 'kas_hesap' then
    mods := array['muhasebe'];
  else
    if tg_table_name <> 'kas_cek' then     -- kas_cek'te fis_id yok; alan yalnız fişli tablolarda okunur (iç içe: AND kısa devre garanti değil)
      if new.fis_id is not null and exists (select 1 from public.stk_fis f where f.id = new.fis_id and f.iptal) then
        return new;
      end if;
    end if;
    mods := array['stok', 'fisler', 'siparis', 'uretim', 'cari', 'muhasebe'];
  end if;
  if not public.yetki_var_mi(mods, 'silme') then
    raise exception '% silinemedi: bu işlem silme yetkisi ister (% modüllerinden birinde) — kaydetme yetkisi yetmez. Hiçbir şey değişmedi.',
      case tg_table_name when 'stk_hareket' then 'Stok hareketi' when 'car_hareket' then 'Cari hareketi' when 'kas_hareket' then 'Kasa / banka hareketi'
                         when 'kas_cek' then 'Çek' else 'Kasa / banka hesabı' end, array_to_string(mods, ', ')
      using errcode = '42501';
  end if;
  return new;
end $$;

-- EŞLEŞME (3. tur): kaynak şu an, çöp kaydındaki kayıtla aynı kayıt mı (kimlik + ayırt edici alanlar; m14__tur "anahtar"). Satır
-- tablolarında sütun = kayıt alanı; listede lst_kayit.veri alanı; tanımda öğe (nesnede kimlik + ad, düz değerde değer). Definer.
create or replace function public.m14__eslesir(c jsonb) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare t jsonb := public.m14__tur(c ->> 'tur'); v jsonb := c -> 'veri'; kay jsonb := public.m14__kaynak(c); satir jsonb; a jsonb; k jsonb; tv jsonb;
begin
  if t is null or kay is null or not coalesce((t ->> 'geri')::boolean, false) then return false; end if;
  if t ? 'tanim' then
    select x.veri -> (v ->> 'alan') into tv from public.tanimlar x where x.id = 'tekil';
    k := v -> 'kayit';
    return coalesce(jsonb_typeof(tv) = 'array' and exists (select 1 from jsonb_array_elements(tv) e(x) where
             case when jsonb_typeof(k) = 'object' then jsonb_typeof(x) = 'object' and x ->> 'id' = k ->> 'id' and (x ->> 'ad') is not distinct from (k ->> 'ad')
                  else x = k end), false);
  end if;
  if t ? 'liste' then
    select l.veri into satir from public.lst_kayit l where l.tablo = t ->> 'liste' and l.id = kay ->> 'id' and not l.iptal;
  else
    execute format('select to_jsonb(x) from public.%I x where x.id::text = $1', t ->> 'tablo') into satir using kay ->> 'id';
  end if;
  if satir is null then return false; end if;
  for a in select x from jsonb_array_elements(t -> 'anahtar') e(x) loop
    if (satir ->> (a ->> 0)) is distinct from (v ->> (a ->> 1)) then return false; end if;
  end loop;
  return true;
end $$;

-- GERİ YÜKLEME İZİ TETİĞİ (3. tur): kaynak geri geldiğinde ona ait, EŞLEŞEN çöp kayıtlarına iz yazar (aynı işlemde).
create or replace function public.m14_cop_geri_izle() returns trigger
language plpgsql security definer set search_path = public as $$
declare c record; turler text[]; kid text;
begin
  if tg_table_name = 'tanimlar' then
    if new.id is distinct from 'tekil' then return null; end if;
    for c in select v.id, v.tur, v.veri from public.cop v where v.tur = 'tanim' loop
      kid := public.m14__kaynak(case when jsonb_typeof(c.veri) = 'object' then c.veri else '{}'::jsonb end || jsonb_build_object('tur', c.tur)) ->> 'id';
      if kid is not null and not public.m14__tanimda(old.veri, kid) and public.m14__tanimda(new.veri, kid)
         and public.m14__eslesir(c.veri || jsonb_build_object('tur', c.tur)) then
        insert into public.m14_cop_geri (cop_id, zaman, eden) values (c.id, now(), auth.uid())
          on conflict (cop_id) do update set zaman = excluded.zaman, eden = excluded.eden;
      end if;
    end loop;
    return null;
  end if;
  if tg_table_name = 'lst_kayit' then      -- new.tablo yalnız lst_kayit'ta var: ayrı dal
    turler := case new.tablo when 'teklifler' then array['teklif'] when 'modeller' then array['model'] when 'gorevler' then array['gorev'] end;
  else
    turler := case tg_table_name when 'urunler' then array['urun'] when 'cariler' then array['cari'] when 'siparisler' then array['siparis']
                                 when 'uretim' then array['uretim'] end;
  end if;
  if turler is null then return null; end if;
  for c in select v.id, v.tur, v.veri from public.cop v where v.tur = any(turler) and (v.veri -> 'veri') ->> 'id' = new.id::text loop
    if public.m14__eslesir(c.veri || jsonb_build_object('tur', c.tur)) then
      insert into public.m14_cop_geri (cop_id, zaman, eden) values (c.id, now(), auth.uid())
        on conflict (cop_id) do update set zaman = excluded.zaman, eden = excluded.eden;
    end if;
  end loop;
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['urunler', 'cariler', 'siparisler', 'uretim'] loop
    execute format('drop trigger if exists m14_cop_yayinla on public.%I', t);
    execute format('create trigger m14_cop_yayinla after delete on public.%I for each row execute function public.m14_cop_yayinla()', t);
    execute format('drop trigger if exists m14_cop_geri_izle on public.%I', t);
    execute format('create trigger m14_cop_geri_izle after insert on public.%I for each row execute function public.m14_cop_geri_izle()', t);
  end loop;
  foreach t in array array['lst_kayit', 'stk_hareket', 'car_hareket', 'kas_cek', 'kas_hareket'] loop
    execute format('drop trigger if exists m14_cop_yayinla on public.%I', t);
    execute format('create trigger m14_cop_yayinla after update of iptal on public.%I for each row
                      when (new.iptal and not old.iptal) execute function public.m14_cop_yayinla()', t);
  end loop;
  foreach t in array array['lst_kayit', 'stk_hareket', 'car_hareket', 'kas_cek', 'kas_hareket'] loop
    execute format('drop trigger if exists m14_silme_kapisi on public.%I', t);
    execute format('create trigger m14_silme_kapisi before update of iptal on public.%I for each row
                      when (new.iptal and not old.iptal) execute function public.m14_silme_kapisi()', t);
  end loop;
  drop trigger if exists m14_cop_yayinla on public.kas_hesap;
  create trigger m14_cop_yayinla after update of aktif on public.kas_hesap for each row
    when (old.aktif and not new.aktif) execute function public.m14_cop_yayinla();
  drop trigger if exists m14_silme_kapisi on public.kas_hesap;
  create trigger m14_silme_kapisi before update of aktif on public.kas_hesap for each row
    when (old.aktif and not new.aktif) execute function public.m14_silme_kapisi();
  drop trigger if exists m14_cop_geri_izle on public.lst_kayit;
  create trigger m14_cop_geri_izle after update of iptal on public.lst_kayit for each row
    when (old.iptal and not new.iptal) execute function public.m14_cop_geri_izle();
  drop trigger if exists m14_cop_tanim_yayinla on public.tanimlar;
  create trigger m14_cop_tanim_yayinla after update on public.tanimlar for each row execute function public.m14_cop_tanim_yayinla();
  drop trigger if exists m14_cop_geri_izle on public.tanimlar;
  create trigger m14_cop_geri_izle after update on public.tanimlar for each row execute function public.m14_cop_geri_izle();
end $$;

-- YAZMA GİRİŞ NOKTASI. Döner: [{id, durum: yayinlandi|zaten|bekliyor|ret, kod?, sebep?, kayit?}] — kayıtlar birbirinden bağımsız (alt işlem).
create or replace function public.cop_yaz(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  z jsonb := public.iz_kisi();
  c jsonb; kid text; tur jsonb; kay jsonb; n public.cop_niyet; kanit text; ozet text; sonuc jsonb := '[]'::jsonb; r jsonb; k jsonb;
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' or auth.uid() is null or z is null then
    raise exception 'Çöp kaydı yazılamadı: oturum ERP kullanıcısı değil. Hiçbir şey değişmedi.' using errcode = '42501';
  end if;
  if jsonb_typeof(p -> 'kayitlar') is distinct from 'array' or jsonb_array_length(p -> 'kayitlar') > 200 then
    raise exception 'Çöp kaydı yükü bozuk (kayitlar dizisi, en çok 200). Hiçbir şey değişmedi.' using errcode = '22023';
  end if;
  -- Bakım: 30 günden eski, yayınlanmamış niyetler (kaynak hiç silinmedi) budanır.
  delete from public.cop_niyet where yayin is null and olusturma < now() - interval '30 days';
  for c in select x from jsonb_array_elements(p -> 'kayitlar') e(x) loop
    kid := c ->> 'id';
    begin
      if jsonb_typeof(c) is distinct from 'object' or coalesce(kid, '') !~ '^[A-Za-z0-9_.:-]{1,100}$' then
        raise exception 'CP000: çöp kaydının kimliği bozuk' using errcode = 'CP000';
      end if;
      tur := public.m14__tur(c ->> 'tur');
      kay := public.m14__kaynak(c);
      if tur is null or kay is null then
        raise exception 'CP000: çöp kaydının türü (%) ya da kaynağı tanınmıyor', coalesce(c ->> 'tur', '—') using errcode = 'CP000';
      end if;
      if pg_column_size(c) > 2 * 1024 * 1024 then
        raise exception 'CP000: çöp kaydı çok büyük (2 MB sınırı)' using errcode = 'CP000';
      end if;
      if not public.m14__yetkili(c, 'silme') then     -- 4. tur: kaynağı silme kuralıyla AYNI (görev: veren / Yönetici; tanım: alan kuralı)
        raise exception 'CP001: bu kaydı silme yetkiniz yok (%); çöp kaydı yazılmadı', c ->> 'tur' using errcode = 'CP001';
      end if;
      ozet := md5(c::text);
      select * into n from public.cop_niyet where id = kid;
      if found then
        if n.sahip <> auth.uid() then
          raise exception 'CP002: bu çöp kaydı başka bir kullanıcıya ait; değiştirilmedi' using errcode = 'CP002';
        end if;
        if n.ozet <> ozet then
          raise exception 'CP004: aynı kimlikle farklı içerik; mevcut çöp kaydı değiştirilmedi' using errcode = 'CP004';
        end if;
        if n.yayin is not null then
          -- Yayınlanmış (belki sonradan cop_sil ile silinmiş) kayıt: tekrar ikinci kayıt açmaz.
          select jsonb_build_object('kullaniciAd', v.veri ->> 'kullaniciAd', 'kullaniciId', v.veri ->> 'kullaniciId', 'silinmeTarihi', v.veri ->> 'silinmeTarihi')
            into k from public.cop v where v.id = kid;
          r := jsonb_build_object('id', kid, 'durum', 'zaten', 'kayit', k)
               || case when n.cop_silindi is not null then '{"copSilindi":true}'::jsonb else '{}'::jsonb end;
          sonuc := sonuc || jsonb_build_array(r); n := null; continue;
        end if;
      else
        if exists (select 1 from public.cop where id = kid) then
          raise exception 'CP002: bu kimlikle sahibi doğrulanamayan bir çöp kaydı var; değiştirilmedi' using errcode = 'CP002';
        end if;
        -- Mali görme koruması DENEMESİ (KR167 vb. burada çıksın, silme tetiğinde değil): geri alınan alt işlem.
        begin
          insert into public.cop (id, tur, baslik, veri) values (kid, c ->> 'tur', c ->> 'baslik', c);
          raise exception using errcode = 'CPDNM';
        exception when sqlstate 'CPDNM' then null;
        end;
      end if;
      kanit := public.m14__kanit(kay ->> 'tablo', kay ->> 'id');
      if kanit = 'kanitsiz' then
        -- Hata fırlatılmaz (alt işlem budamayı da geri alırdı): bekleyen niyet silinir, ret döner.
        delete from public.cop_niyet where id = kid and yayin is null;
        r := jsonb_build_object('id', kid, 'durum', 'ret', 'kod', 'CP003', 'sebep',
               case when kay ->> 'tablo' = 'tanimlar'
                 then 'CP003: tanım öğesi bu çöp kaydıyla aynı işlemde silinmedi — tanım silmesi sonradan kanıtlanamaz; çöp kaydı yazılmadı'
               when kay ->> 'tablo' = 'kas_hesap'
                 then 'CP003: hesap bu çöp kaydıyla aynı işlemde pasife alınmadı — pasife alma sonradan kanıtlanamaz; çöp kaydı yazılmadı'
                 else 'CP003: kaynak kaydın bu oturumda (son 24 saatte) silindiği kanıtlanamadı (başkası silmiş, hiç yok ya da iz eski); çöp kaydı yazılmadı' end);
      elsif n.id is null then
        insert into public.cop_niyet (id, sahip, kaynak_tablo, kaynak_id, icerik, ozet) values (kid, auth.uid(), kay ->> 'tablo', kay ->> 'id', c, ozet);
      end if;
      if kanit = 'silindi' then
        begin
          k := public.m14__yayinla(kid);
        exception when others then
          raise exception 'CP005: kaynak önceden silinmiş, çöp kaydı yayınlanamadı (% %)', sqlstate, left(sqlerrm, 200) using errcode = 'CP005';
        end;
        r := jsonb_build_object('id', kid, 'durum', 'yayinlandi', 'kayit', k);
      elsif kanit = 'duruyor' then
        r := jsonb_build_object('id', kid, 'durum', 'bekliyor');
      end if;
    exception when others then
      r := jsonb_build_object('id', kid, 'durum', 'ret', 'kod', sqlstate, 'sebep', left(sqlerrm, 300));
    end;
    sonuc := sonuc || jsonb_build_array(r);
    n := null;
  end loop;
  return sonuc;
end $$;

-- SİLME GİRİŞ NOKTASI. Döner: [{id, durum: silindi|iptal|yok|ret, neden?, kod?, sebep?}] — kimlikler birbirinden bağımsız (alt işlem).
create or replace function public.cop_sil(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  z jsonb := public.iz_kisi();
  kid text; c record; n public.cop_niyet; tur jsonb; kay jsonb; mods text[]; kanit text; neden text; yon boolean; g public.m14_cop_geri; eslesir boolean;
  yetkili boolean;
  sonuc jsonb := '[]'::jsonb; r jsonb;
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' or auth.uid() is null or z is null then
    raise exception 'Çöp kaydı silinemedi: oturum ERP kullanıcısı değil. Hiçbir şey değişmedi.' using errcode = '42501';
  end if;
  if jsonb_typeof(p -> 'idler') is distinct from 'array' or jsonb_array_length(p -> 'idler') > 500 then
    raise exception 'Çöp silme yükü bozuk (idler dizisi, en çok 500). Hiçbir şey değişmedi.' using errcode = '22023';
  end if;
  yon := coalesce(public.yonetici_mi(), false);
  for kid in select x from jsonb_array_elements_text(p -> 'idler') e(x) loop
    begin
      neden := null; kanit := null;
      if coalesce(kid, '') !~ '^[A-Za-z0-9_.:-]{1,100}$' then
        raise exception 'CS000: çöp kaydının kimliği bozuk' using errcode = 'CS000';
      end if;
      select v.id, v.tur, v.veri, v.olusturma into c from public.cop v where v.id = kid for update;
      if not found then
        select * into n from public.cop_niyet where id = kid and yayin is null for update;
        if not found then
          r := jsonb_build_object('id', kid, 'durum', 'yok');
        elsif n.sahip = auth.uid() then
          delete from public.cop_niyet where id = kid;
          r := jsonb_build_object('id', kid, 'durum', 'iptal');
        else
          raise exception 'CS002: bu bekleyen çöp kaydı başka bir kullanıcıya ait; kaldırılmadı' using errcode = 'CS002';
        end if;
      else
        tur := public.m14__tur(c.tur);
        -- cop.veri istemcinin BÜTÜN çöp nesnesidir ({id, tur, baslik, veri:<kaynak>, …}; M14 öncesi upsert de böyle yazıyordu).
        kay := public.m14__kaynak(case when jsonb_typeof(c.veri) = 'object' then c.veri else '{}'::jsonb end || jsonb_build_object('tur', c.tur));
        mods := case when tur is null then '{}'::text[] else array(select jsonb_array_elements_text(tur -> 'mod')) end;
        if kay is not null then kanit := public.m14__kanit(kay ->> 'tablo', kay ->> 'id'); end if;
        -- GERİ YÜKLEME (3. tur): kaynağın varlığı YETMEZ — bu oturumun, çöp kaydından SONRA, eşleşen içerikle yaptığı geri yüklemenin izi
        -- (m14_cop_geri) olmalı ve kaynak şu an da eşleşmeli.
        select * into g from public.m14_cop_geri where cop_id = kid;
        eslesir := kanit = 'duruyor' and coalesce((tur ->> 'geri')::boolean, false)
                   and public.m14__eslesir(case when jsonb_typeof(c.veri) = 'object' then c.veri else '{}'::jsonb end || jsonb_build_object('tur', c.tur));
        yetkili := public.m14__yetkili(case when jsonb_typeof(c.veri) = 'object' then c.veri else '{}'::jsonb end || jsonb_build_object('tur', c.tur), 'kaydetme');
        if eslesir and g.cop_id is not null and g.eden = auth.uid() and g.zaman >= c.olusturma and yetkili then
          neden := 'geri_yukleme';
        elsif c.olusturma < now() - interval '90 days' then
          neden := 'sure';
        elsif yon and c.olusturma < now() - interval '30 days' then
          neden := 'kalici';
        elsif yon then
          raise exception 'CS001: çöp kaydı 30 günden yeni — yönetici de ancak 30 gün sonra kalıcı siler; silinmedi' using errcode = 'CS001';
        elsif kanit = 'duruyor' and not yetkili then
          raise exception 'CS001: kaynak geri yüklenmiş ama bu türde (%) kaydetme yetkiniz yok; çöp kaydı silinmedi', c.tur using errcode = 'CS001';
        elsif kanit = 'duruyor' then
          raise exception 'CS003: geri yükleme doğrulanamadı — % ; çöp kaydı silinmedi', case
              when not coalesce((tur ->> 'geri')::boolean, false) then 'bu tür çöpten geri yüklenmez'
              when not eslesir then 'duran kayıt çöp kaydındakiyle eşleşmiyor (başka içerik)'
              when g.cop_id is null then 'bu çöp kaydı için geri yükleme izi yok'
              when g.eden is distinct from auth.uid() then 'geri yüklemeyi başka oturum yaptı'
              else 'geri yükleme izi çöp kaydından eski' end using errcode = 'CS003';
        else
          raise exception 'CS001: çöp kaydını yalnız yönetici (30 gün sonra) kalıcı siler; 90 gün dolmadan başka kullanıcı silemez; silinmedi'
            using errcode = 'CS001';
        end if;
        delete from public.cop where id = kid;
        delete from public.m14_cop_geri where cop_id = kid;
        update public.cop_niyet set icerik = '{}'::jsonb, cop_silindi = now() where id = kid;
        r := jsonb_build_object('id', kid, 'durum', 'silindi', 'neden', neden);
      end if;
    exception when others then
      r := jsonb_build_object('id', kid, 'durum', 'ret', 'kod', sqlstate, 'sebep', left(sqlerrm, 300));
    end;
    sonuc := sonuc || jsonb_build_array(r);
  end loop;
  return sonuc;
end $$;

-- HAKLAR. Çöpe yalnız cop_yaz yazar, yalnız cop_sil siler; SELECT değişmez (veri / silen kapalı kalır).
revoke insert, update, delete, truncate, references, trigger on public.cop from authenticated;
revoke insert, update, delete, truncate, references, trigger on public.cop from anon;
revoke all on function public.m14__tur(text), public.m14__kaynak(jsonb), public.m14__tanimda(jsonb, text), public.m14__ben(text),
  public.m14__kanit(text, text), public.m14__yayinla(text), public.m14__tetik_yayinla(text), public.m14_cop_yayinla(),
  public.m14_cop_tanim_yayinla(), public.m14_silme_kapisi(), public.m14__eslesir(jsonb), public.m14_cop_geri_izle(),
  public.m14__tanim_yetki(text, jsonb, text), public.m14__gorev_veren(text), public.m14__yetkili(jsonb, text) from public, anon, authenticated;
revoke all on function public.cop_yaz(jsonb), public.cop_sil(jsonb) from public, anon;
grant execute on function public.cop_yaz(jsonb), public.cop_sil(jsonb) to authenticated;
