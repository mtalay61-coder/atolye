-- =====================================================================================================================
--  PİLOT K-5 — ANLIK GÖRÜNTÜ (SALT OKUR) — M12–M20 davranış kabul sınamaları için önce / sonra karşılaştırması (20 Aralık 2026; wplan 249 §16.26)
-- =====================================================================================================================
--  NE YAPAR: tek "read only" işlemde, hiçbir şey yazmadan şu satırları basar (sıralı; iki çıktı `diff --strip-trailing-cr` ile karşılaştırılır):
--    is|<tablo>|<satır>|<md5>      public şemasındaki her İŞ tablosu: satır sayısı + içerik özeti (her satırın md5'i sıralanıp özetlenir).
--    iz|<tablo>|<satır>|<md5>      izleme / sayaç tabloları (islem_izi, degisiklik, gunluk, mali_gizlilik_gunluk, iz_hak_degisiklik, stk_istemci_iz)
--                                  — reddedilen yazmanın İŞ tablolarını değiştirmediği bunlardan AYRI görülsün.
--    dizi|<ad>|<son_değer>|<çağrıldı>   sıra sayaçları (geri alınan işlemde de ilerleyebilir — açıklanır, iş verisi değildir).
--    ayar|onaySistemiAcik=<değer|yok>  onay sistemi ayarı (önceki değer kaydı ve geri getirme denetimi için).
--    yetki|<kullanıcı adı>|<modül.işlem listesi>   dört pilot dar kullanıcısının izin anahtarları (yalnız açık olanlar; ad / e-posta BASILMAZ).
--    k5|…                          yalnız "K5" ile başlayan sınama kayıtlarının sayıları / durumları (değer, tutar, kişisel alan BASILMAZ).
--  KİŞİSEL VERİ / JETON BASMAZ: tablo içeriği yalnız md5 özeti olarak çıkar; kullanıcı satırlarında yalnız kullanıcı adı ve izin anahtarı.
--  Bağlantı koruması: -v proje=pebqvacukggzgbdpnpab + kullanıcı / adres proje kimliğini içermeli + Supabase sunucusu (yerel sınama: -v yerel=evet).
--  Çalıştırma (klonun stok-v2/pilot klasöründe; parola yalnız -W sorusuna):
--    PGHOST=aws-1-eu-west-1.pooler.supabase.com PGPORT=5432 PGUSER=postgres.pebqvacukggzgbdpnpab PGDATABASE=postgres PGSSLMODE=require \
--      psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -f k5-anlik-salt-okur.sql > k5-anlik-<ad>.txt 2>&1; echo "rc=$?"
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
        and exists (select 1 from pg_roles where rolname = 'supabase_admin')) as k5_baglanti \gset
\if :k5_baglanti
\else
  \echo 'DUR: bağlantı pilot proje değil ya da -v proje=pebqvacukggzgbdpnpab verilmedi — hiçbir şey okunmadı.'
  do $$ begin raise exception 'k5-anlik: bağlantı — DUR'; end $$;
\endif
begin transaction read only;
-- Okuyan rol satır kuralını aşıyor mu (aşmıyorsa sayılar kuralla süzülmüş olur; iki görüntü yine aynı rolle karşılaştırılır).
select 'rol|rlsi_asar=' || rolbypassrls || '|ust_kullanici=' || rolsuper from pg_roles where rolname = current_user;
-- İş / iz tabloları: her tablo için bir sorgu üretilir ve \gexec ile çalıştırılır (hepsi SELECT; işlem salt okur).
select format($q$select %L || '|' || %L || '|' || count(*) || '|' || coalesce(md5(string_agg(h, '' order by h collate "C")), '-')
                 from (select md5(t::text) h from public.%I t) x$q$,
              case when c.relname in ('islem_izi', 'degisiklik', 'gunluk', 'mali_gizlilik_gunluk', 'iz_hak_degisiklik', 'stk_istemci_iz')
                   then 'iz' else 'is' end, c.relname, c.relname)
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
 order by c.relname collate "C" \gexec
select format($q$select 'dizi|' || %L || '|' || last_value || '|' || is_called from public.%I$q$, c.relname, c.relname)
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'S'
 order by c.relname collate "C" \gexec
select 'ayar|onaySistemiAcik=' || coalesce((select veri ->> 'onaySistemiAcik' from public.tanimlar where id = 'tekil'), 'yok');
select satir from (select 'yetki|' || (k ->> 'kullaniciAdi') || '|' ||
       coalesce((select string_agg(m.key || '.' || i.key, ',' order by m.key || '.' || i.key collate "C")
                   from jsonb_each(coalesce(k -> 'yetkiler', '{}')) m, jsonb_each(case when jsonb_typeof(m.value) = 'object' then m.value else '{}' end) i
                  where i.value = 'true'::jsonb), '-')
  from public.tanimlar, jsonb_array_elements(veri -> 'kullanicilar') k
 where id = 'tekil' and k ->> 'kullaniciAdi' in ('ucretsiz', 'fiyatsiz', 'planlama', 'depo')) y(satir)
 order by satir collate "C";
-- K5 sınama kayıtları (yalnız sayı / durum).
select 'k5|cari|' || count(*) || '|pasif=' || count(*) filter (where pasif) from public.cariler where unvan like 'K5 %';
select 'k5|urun|' || count(*) || '|pasif=' || count(*) filter (where pasif) from public.urunler where ad like 'K5 %';
select 'k5|kasa|' || count(*) || '|aktif=' || count(*) filter (where aktif) from public.kas_hesap where veri ->> 'ad' like 'K5 %';
select 'k5|cari_hareket|' || count(*) from public.car_hareket h where h.cari_id in (select id from public.cariler where unvan like 'K5 %');
select 'k5|stk_fis|' || count(*) from public.stk_fis f where f.cari_id in (select id from public.cariler where unvan like 'K5 %');
select 'k5|kas_hareket|' || count(*) from public.kas_hareket h where h.hesap_id in (select id from public.kas_hesap where veri ->> 'ad' like 'K5 %');
select 'k5|onay|' || coalesce(string_agg(o.durum || ':' || coalesce(u.durum, '-'), ',' order by o.id collate "C"), '-') || '|istek=' || count(*)
  from public.onaylar o left join public.onay_uygulama u on u.onay_id = o.id where o.veri ->> 'aciklama' like '%K5 %';
select 'k5|onay_uygulama|' || count(*) from public.onay_uygulama u where u.onay_id in (select id from public.onaylar where veri ->> 'aciklama' like '%K5 %');
select 'k5|cop|' || count(*) || '|' || coalesce(string_agg(tur, ',' order by tur collate "C"), '-') from public.cop where baslik like '%K5 %';
select 'k5|cop_onay|' || count(*) from public.cop where id in (select 'cop-onay-' || id from public.onaylar where veri ->> 'aciklama' like '%K5 %');
select 'k5|cop_niyet|' || count(*) || '|yayinsiz=' || count(*) filter (where yayin is null) from public.cop_niyet
 where kaynak_id in (select id from public.urunler where ad like 'K5 %' union all select id from public.kas_hesap where veri ->> 'ad' like 'K5 %'
                     union all select id from public.cariler where unvan like 'K5 %');
rollback;
