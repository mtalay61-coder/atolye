-- =====================================================================================================================
--  PİLOT K-6 — İKİ KASA + BEKLEYEN NİYETLER: ONARIM / M21 ÖNCESİ SALT OKUR KANIT (21 Aralık 2026; wplan 249 §16.28)
-- =====================================================================================================================
--  Hiçbir şey yazmaz: tek "read only" işlem, sonunda rollback. Amaç: K-6b onarım DENE'si ve M21 kurulumundan ÖNCE iki kasanın ve
--  çöp niyetlerinin bugünkü hâlini dosyaya saklamak; sonraki her adım bu dosyayla karşılaştırılır (`kanit|OZET|…` satırı).
--  Basılır: kasa kimliği / adı / durumu / zamanları, niyet kimliği / zamanları / içerik özeti (md5; içerik basılmaz), çöp satırı, işlem izi
--  (ERP kullanıcı ADI — pilot hesap adı), silme arşivi SAYISI. Basılmaz: e-posta, Supabase kullanıcı kimliği (uuid), jeton, IP, içerik.
--  Niyet sahibi uuid yerine "sahip = iz 3032 / 3016 kullanıcısı mı" evet / hayır olarak basılır (ERP listesindeki e-posta → auth.users).
--  DÜZELTME (21 Aralık, kanıt-1 sonrası): 3016 / 3032 işlem izinin `islem_no` değeridir (k5 aracı `islem_no` bastı), `id` DEĞİL.
--  İlk sürüm `id = 3016 / 3032` arıyordu → pilotta iz bulunamadı (iz3016_usd=f, iz3032_tl=f, sahip=olculemedi). Pilotta id'ler 23 / 24.
--  Çalıştırma (kullanıcı; parola komutta / dosyada yok, -W sorar), plan klonunun bu klasöründen:
--    psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -f k6-kasa-kanit-salt-okur.sql > ~/k6-kasa-kanit-1.txt 2>&1 ; echo rc=$?
--  Beklenen: rc=0; son satır `kanit|OZET|…`. Yerel sınama: -v yerel=evet (supabase_admin rolü olmayan veritabanında).
-- =====================================================================================================================
\set ON_ERROR_STOP 1
\set QUIET 1
\if :{?proje}
\else
  \set proje ''
\endif
\if :{?yerel}
\else
  \set yerel hayir
\endif
select (:'yerel' = 'evet' and not exists (select 1 from pg_roles where rolname = 'supabase_admin'))
    or (:'proje' = 'pebqvacukggzgbdpnpab'
        and (position('pebqvacukggzgbdpnpab' in :'USER') > 0 or position('pebqvacukggzgbdpnpab' in :'HOST') > 0)
        and exists (select 1 from pg_roles where rolname = 'supabase_admin')) as k6_baglanti \gset
\if :k6_baglanti
\else
  \echo 'DUR: bağlantı pilot proje değil ya da -v proje=pebqvacukggzgbdpnpab verilmedi — hiçbir şey okunmadı.'
  do $$ begin raise exception 'k6-kasa-kanit: bağlantı — DUR'; end $$;
\endif
-- Oturuma özel geçici tablo, salt okur işlemden ÖNCE açılır (read only işlemde CREATE yasak; geçici tabloya INSERT serbest).
-- Kalıcı hiçbir tabloya yazılmaz; oturum kapanınca geçici tablo da gider.
create temporary table k6_satir (sira int, metin text);
begin transaction read only;

insert into k6_satir
select 10, format('kasa|%s|tur=%s|aktif=%s|ad=%s|guncelleme=%s|veri_md5=%s|hareket=%s', h.id, h.tur, h.aktif, h.veri ->> 'ad',
                  to_char(h.guncelleme at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), md5(h.veri::text),
                  (select count(*) from public.kas_hareket x where x.hesap_id = h.id))
  from public.kas_hesap h where h.id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9');

-- İki kasanın niyetleri (her durum) + iki çöp kimliği.
with es(id, eposta) as (
  select x ->> 'id', lower(coalesce(nullif(x ->> 'eposta', ''),
         regexp_replace(lower(translate(coalesce(x ->> 'kullaniciAdi', ''), 'ÇĞIİÖŞÜçğıöşü', 'CGIIOSUcgiosu')), '[^a-z0-9._-]', '', 'g') || '@atolye.local'))
    from public.tanimlar t, jsonb_array_elements(t.veri -> 'kullanicilar') x where t.id = 'tekil'),
iz(no, uid) as (
  select i.islem_no, (select u.id from auth.users u join es on lower(u.email) = es.eposta where es.id = i.kullanici_id limit 1)
    from public.islem_izi i where i.islem_no in (3016, 3032))
insert into k6_satir
select 20, format('niyet|%s|kaynak=%s|olusturma=%s|yayin=%s|cop_silindi=%s|ozet_tutarli=%s|icerik_md5=%s|kaynak_id_icerikte=%s|sahip_iz3032=%s|sahip_iz3016=%s',
                  n.id, n.kaynak_id, to_char(n.olusturma at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                  coalesce(to_char(n.yayin at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), '-'),
                  coalesce(to_char(n.cop_silindi at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), '-'),
                  n.ozet = md5(n.icerik::text), md5(n.icerik::text), (n.icerik -> 'veri') ->> 'id',
                  coalesce((select n.sahip = iz.uid from iz where iz.no = 3032)::text, 'olculemedi'),
                  coalesce((select n.sahip = iz.uid from iz where iz.no = 3016)::text, 'olculemedi'))
  from public.cop_niyet n
 where (n.kaynak_tablo = 'kas_hesap' and n.kaynak_id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9'))
    or n.id in ('cop-mxwcjrbt-jrk0', 'cop-mxwci7hf-6vmu', 'cop-k6b-kasa-mxwchwbj-col9');

insert into k6_satir
select 30, format('cop|%s|tur=%s|kaynak=%s|olusturma=%s', c.id, c.tur, (c.veri -> 'veri') ->> 'id',
                  to_char(c.olusturma at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
  from public.cop c
 where (c.veri -> 'veri') ->> 'id' in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9')
    or c.id in ('cop-mxwcjrbt-jrk0', 'cop-mxwci7hf-6vmu', 'cop-k6b-kasa-mxwchwbj-col9');

insert into k6_satir
select 40, format('iz|%s|islem_no=%s|zaman=%s|kullanici=%s|kas_hesap=%s', i.id, i.islem_no, to_char(i.zaman at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                  coalesce(i.kullanici_ad, '-'), coalesce((i.tablolar -> 'kas_hesap')::text, '-'))
  from public.islem_izi i
 where i.tablolar -> 'kas_hesap' is not null
   and ((i.tablolar -> 'kas_hesap' -> 'guncelleme') ?| array['kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9']
        or (i.tablolar -> 'kas_hesap' -> 'ekleme') ?| array['kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9']);

insert into k6_satir
select 50, format('arsiv|tablo=%s|islem=%s|adet=%s', s.tablo, s.islem, count(*))
  from public.silinen_arsiv s
 where s.satir_id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9', 'cop-mxwcjrbt-jrk0', 'cop-mxwci7hf-6vmu', 'cop-k6b-kasa-mxwchwbj-col9')
    or (s.tablo = 'cop' and (s.veri -> 'veri' -> 'veri') ->> 'id' in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9'))
 group by s.tablo, s.islem;
insert into k6_satir select 51, 'arsiv|toplam=' || count(*) from public.silinen_arsiv s
 where s.satir_id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9', 'cop-mxwcjrbt-jrk0', 'cop-mxwci7hf-6vmu', 'cop-k6b-kasa-mxwchwbj-col9');

-- Genel: tüm kas_hesap kaynaklı bekleyen niyetler ve M21 kurulu mu (onarım / kurulum sırası için).
insert into k6_satir
select 60, format('genel|kas_hesap_bekleyen_niyet=%s|tum_bekleyen_niyet=%s|m21_kurulu=%s|pasif_cop_suz_kasa=%s',
  (select count(*) from public.cop_niyet where kaynak_tablo = 'kas_hesap' and yayin is null),
  (select count(*) from public.cop_niyet where yayin is null),
  exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'kasa_hesap_sil'),
  (select count(*) from public.kas_hesap h where not h.aktif
      and not exists (select 1 from public.cop c where (c.veri -> 'veri') ->> 'id' = h.id)));

-- K-6b DENE koşullarının salt okur ön izlemesi (DENE de aynısını denetler; burada yalnız evet / hayır).
insert into k6_satir
select 70, format('k6b_kosul|tl_pasif=%s|usd_pasif=%s|hareket_0=%s|tl_niyet_1_bekliyor=%s|usd_niyet_0=%s|cop_0=%s|iz3016_usd=%s|iz3032_tl=%s|tl_niyet_iz3032_ayni_an=%s|usd_3016_sonrasi_guncelleme_yok=%s',
  (select not aktif from public.kas_hesap where id = 'kasa-mxwchq1p-yfv4'),
  (select not aktif from public.kas_hesap where id = 'kasa-mxwchwbj-col9'),
  not exists (select 1 from public.kas_hareket where hesap_id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9')),
  (select count(*) = 1 and bool_and(id = 'cop-mxwcjrbt-jrk0' and yayin is null and cop_silindi is null) from public.cop_niyet where kaynak_tablo = 'kas_hesap' and kaynak_id = 'kasa-mxwchq1p-yfv4'),
  not exists (select 1 from public.cop_niyet where kaynak_tablo = 'kas_hesap' and kaynak_id = 'kasa-mxwchwbj-col9'),
  not exists (select 1 from public.cop where (veri -> 'veri') ->> 'id' in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9') or id in ('cop-mxwcjrbt-jrk0', 'cop-k6b-kasa-mxwchwbj-col9')),
  coalesce((select (tablolar -> 'kas_hesap' -> 'guncelleme') ? 'kasa-mxwchwbj-col9' from public.islem_izi where islem_no = 3016), false),
  coalesce((select (tablolar -> 'kas_hesap' -> 'guncelleme') ? 'kasa-mxwchq1p-yfv4' from public.islem_izi where islem_no = 3032), false),
  coalesce((select abs(extract(epoch from (n.olusturma - i.zaman))) <= 1 from public.cop_niyet n, public.islem_izi i where n.id = 'cop-mxwcjrbt-jrk0' and i.islem_no = 3032), false),
  not exists (select 1 from public.islem_izi i where i.id > (select id from public.islem_izi where islem_no = 3016) and coalesce((i.tablolar -> 'kas_hesap' -> 'guncelleme') ? 'kasa-mxwchwbj-col9', false)));

select metin from k6_satir order by sira, metin;
select 'kanit|OZET|satir=' || count(*) || '|md5=' || md5(string_agg(metin, E'\n' order by sira, metin)) from k6_satir;
rollback;
