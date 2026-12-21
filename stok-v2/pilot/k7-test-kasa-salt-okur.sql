-- =====================================================================================================================
--  PİLOT K-7 — "K5 Test Kasa 977" EKRAN ZİNCİRİ İÇİN SALT OKUR SUNUCU GÖRÜNTÜSÜ (21 Aralık 2026; wplan 249 §16.32)
-- =====================================================================================================================
--  Hiçbir şey yazmaz: geçici tablo + tek "read only" işlem, sonunda rollback. Ekran zincirinin (giriş → kasa aç → düzenle → sil →
--  yenile → çıkış / giriş → çöp kontrolü) HER aşamasından sonra çalıştırılır; çıktı ekranda görülenle karşılaştırılır.
--  Basılır: adı "K5 Test Kasa 977" ile başlayan kasa(lar)ın kimliği / türü / aktifliği / adı / para birimi / hareket sayısı; bunların çöp
--  niyetleri ve çöp satırları (içerik basılmaz, md5); 21 Aralık 08:12:30 UTC'den (iki kasa onarımı) SONRAKİ işlem izleri — ERP kullanıcı
--  ADI (sunucu bunu JWT'den türetir: ekrandaki kullanıcıyla aynı olmalı), tablo / işlem / adet; kas_hesap için kimlikler.
--  Onarılmış iki kasanın özeti (tekrar silinmediğinin kanıtı). Basılmaz: e-posta, Supabase kullanıcı kimliği, jeton, IP, kayıt içeriği.
--  Çalıştırma (kullanıcı; parola komutta / dosyada yok, -W sorar), uygulama klonunun stok-v2/pilot klasöründen:
--    PGSSLMODE=require psql -X -At -W -h aws-1-eu-west-1.pooler.supabase.com -p 5432 -U postgres.pebqvacukggzgbdpnpab -d postgres \
--      -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -f k7-test-kasa-salt-okur.sql > ~/k7-<aşama>.txt 2>&1 ; echo rc=$?
--  Yerel sınama: -v yerel=evet (supabase_admin rolü olmayan veritabanında).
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
        and exists (select 1 from pg_roles where rolname = 'supabase_admin')) as k7_baglanti \gset
\if :k7_baglanti
\else
  \echo 'DUR: bağlantı pilot proje değil ya da -v proje=pebqvacukggzgbdpnpab verilmedi — hiçbir şey okunmadı.'
  do $$ begin raise exception 'k7-test-kasa: bağlantı — DUR'; end $$;
\endif
create temporary table k7_satir (sira int, metin text);
create temporary table k7_kasa (id text);
begin transaction read only;

-- Test kasaları: adı "K5 Test Kasa 977" ile başlayan (düzenlemede ad sonuna ek yapılır, baş korunur) ya da çöp / niyet içeriğinde bu ad.
insert into k7_kasa
select h.id from public.kas_hesap h where coalesce(h.veri ->> 'ad', '') like 'K5 Test Kasa 977%'
union
select n.kaynak_id from public.cop_niyet n where n.kaynak_tablo = 'kas_hesap' and coalesce(n.icerik -> 'veri' ->> 'ad', '') like 'K5 Test Kasa 977%'
union
select c.veri -> 'veri' ->> 'id' from public.cop c where c.tur = 'kasa' and coalesce(c.veri -> 'veri' ->> 'ad', '') like 'K5 Test Kasa 977%';

insert into k7_satir
select 10, format('test_kasa|%s|tur=%s|aktif=%s|ad=%s|para=%s|guncelleme=%s|hareket=%s|veri_md5=%s', h.id, h.tur, h.aktif, h.veri ->> 'ad',
                  coalesce(h.veri ->> 'paraBirimi', h.veri ->> 'para_birimi', h.veri ->> 'doviz', '-'),
                  to_char(h.guncelleme at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                  (select count(*) from public.kas_hareket x where x.hesap_id = h.id), md5(h.veri::text))
  from public.kas_hesap h where h.id in (select id from k7_kasa);

insert into k7_satir
select 20, format('test_niyet|%s|kaynak=%s|olusturma=%s|yayin=%s|cop_silindi=%s|ozet_tutarli=%s|icerik_ad=%s',
                  n.id, n.kaynak_id, to_char(n.olusturma at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                  coalesce(to_char(n.yayin at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), '-'),
                  coalesce(to_char(n.cop_silindi at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), '-'),
                  n.ozet = md5(n.icerik::text), n.icerik -> 'veri' ->> 'ad')
  from public.cop_niyet n where n.kaynak_tablo = 'kas_hesap' and n.kaynak_id in (select id from k7_kasa);

insert into k7_satir
select 30, format('test_cop|%s|tur=%s|kaynak=%s|ad=%s|olusturma=%s', c.id, c.tur, c.veri -> 'veri' ->> 'id', c.veri -> 'veri' ->> 'ad',
                  to_char(c.olusturma at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
  from public.cop c where c.veri -> 'veri' ->> 'id' in (select id from k7_kasa);

-- İki kasa onarımından (A, 08:12:29.809Z) sonraki bütün işlem izleri. kas_hesap kimlikleri yazılır; diğer tablolar yalnız ad / işlem / adet.
insert into k7_satir
select 40, format('iz|%s|islem_no=%s|zaman=%s|kullanici=%s|%s', i.id, i.islem_no, to_char(i.zaman at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                  coalesce(i.kullanici_ad, '-'),
                  (select string_agg(t.key || ':' || o.key || '=' ||
                          case when t.key = 'kas_hesap' then o.value::text else jsonb_array_length(o.value)::text end, ' ' order by t.key, o.key)
                     from jsonb_each(i.tablolar) t, jsonb_each(t.value) o))
  from public.islem_izi i where i.zaman > timestamptz '2026-12-21 08:12:30+00';

insert into k7_satir
select 50, format('onarilan|%s|aktif=%s|hareket=%s|niyet=%s|yayinli=%s|cop=%s', h.id, h.aktif,
                  (select count(*) from public.kas_hareket x where x.hesap_id = h.id),
                  (select count(*) from public.cop_niyet n where n.kaynak_tablo = 'kas_hesap' and n.kaynak_id = h.id),
                  (select count(*) from public.cop_niyet n where n.kaynak_tablo = 'kas_hesap' and n.kaynak_id = h.id and n.yayin is not null),
                  (select count(*) from public.cop c where c.veri -> 'veri' ->> 'id' = h.id))
  from public.kas_hesap h where h.id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9');

insert into k7_satir
select 60, format('genel|test_kasa=%s|test_aktif=%s|test_niyet=%s|test_bekleyen_niyet=%s|test_cop=%s|kas_hesap_bekleyen_niyet=%s|tum_bekleyen_niyet=%s|pasif_cop_suz_kasa=%s|m21_kurulu=%s|iz_onarim_sonrasi=%s',
  (select count(*) from public.kas_hesap where id in (select id from k7_kasa)),
  (select count(*) from public.kas_hesap where id in (select id from k7_kasa) and aktif),
  (select count(*) from public.cop_niyet where kaynak_tablo = 'kas_hesap' and kaynak_id in (select id from k7_kasa)),
  (select count(*) from public.cop_niyet where kaynak_tablo = 'kas_hesap' and kaynak_id in (select id from k7_kasa) and yayin is null),
  (select count(*) from public.cop where veri -> 'veri' ->> 'id' in (select id from k7_kasa)),
  (select count(*) from public.cop_niyet where kaynak_tablo = 'kas_hesap' and yayin is null),
  (select count(*) from public.cop_niyet where yayin is null),
  (select count(*) from public.kas_hesap h where not h.aktif and not exists (select 1 from public.cop c where (c.veri -> 'veri') ->> 'id' = h.id)),
  exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'kasa_hesap_sil'),
  (select count(*) from public.islem_izi where zaman > timestamptz '2026-12-21 08:12:30+00'));

select metin from k7_satir order by sira, metin;
select 'k7|OZET|satir=' || count(*) || '|md5=' || md5(string_agg(metin, E'\n' order by sira, metin)) from k7_satir;
rollback;
