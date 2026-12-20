-- =====================================================================================================================
--  PİLOT K-5 OLAY İNCELEMESİ — İKİ KASA: oluşturma / pasife alma / çöp niyeti / çöp kaydı / işlem izi / oturum izi (SALT OKUR)
--  (20 Aralık 2026; wplan 249 §16.27). Hiçbir şey yazmaz: tek "read only" işlem, sonunda rollback.
-- =====================================================================================================================
--  SORU: iki kasa oluşturulup silindi; çöp kutusunda görünen kayıtlar sonra kayboldu. Çöp sunucuda GERÇEKTEN silindi mi (silinen_arsiv'de
--  'cop' silme izi), hiç yayınlanmadı mı (niyet / çöp satırı yok), yoksa sunucuda duruyor da okuma / oturum yüzünden mi görünmüyor (çöp satırı
--  VAR, silme izi YOK)? Bu dosya yalnız sunucudaki izleri yan yana basar; karar satırı (`karar|`) yalnız tabloların ne gösterdiğini adlandırır.
--  Pencere: -v baslangic='2026-12-20 00:00+03' (verilmezse son 24 saat). Kasa kimliği "kasa-<ms base36>-xxxx": oluşturma anı kimlikten çözülür.
--  Basılmaz: e-posta, ad-soyad, jeton, IP. Kullanıcılar yalnız bilinen pilot kullanıcı adıyla (yonetici, ucretsiz, fiyatsiz, planlama, depo),
--  ötekiler "baska". Kasa adı (iş etiketi) basılır.
--  Çalıştırma: k5-anlik-salt-okur.sql ile aynı (psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab [-v baslangic=…] -f …).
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
\if :{?baslangic}
\else
  \set baslangic ''
\endif
select (:'yerel' = 'evet' and not exists (select 1 from pg_roles where rolname = 'supabase_admin'))
    or (:'proje' = 'pebqvacukggzgbdpnpab'
        and (position('pebqvacukggzgbdpnpab' in :'USER') > 0 or position('pebqvacukggzgbdpnpab' in :'HOST') > 0)
        and exists (select 1 from pg_roles where rolname = 'supabase_admin')) as k5_baglanti \gset
\if :k5_baglanti
\else
  \echo 'DUR: bağlantı pilot proje değil ya da -v proje=pebqvacukggzgbdpnpab verilmedi — hiçbir şey okunmadı.'
  do $$ begin raise exception 'k5-kasa-olay: bağlantı — DUR'; end $$;
\endif
-- Oturum izi tabloları (Supabase'de var; yerelde yok) — yoksa ya da okunamıyorsa "ölçülemedi" basılır, sorgu düşmez.
select coalesce(to_regclass('auth.users') is not null and has_table_privilege('auth.users', 'select'), false) as k5_kullanicilar,
       coalesce(to_regclass('auth.audit_log_entries') is not null and has_table_privilege('auth.audit_log_entries', 'select'), false) as k5_denetim,
       coalesce(to_regclass('auth.sessions') is not null and has_table_privilege('auth.sessions', 'select'), false) as k5_oturum,
       coalesce(to_regclass('auth.refresh_tokens') is not null and has_table_privilege('auth.refresh_tokens', 'select'), false) as k5_yenileme \gset
begin transaction read only;
select 'pencere|baslangic=' || to_char(coalesce(nullif(:'baslangic', '')::timestamptz, now() - interval '24 hours') at time zone 'Europe/Istanbul', 'YYYY-MM-DD HH24:MI:SS')
       || '|simdi=' || to_char(now() at time zone 'Europe/Istanbul', 'YYYY-MM-DD HH24:MI:SS') || '|saat=Europe/Istanbul';
-- Ortak yardımcı ifadeler (her sorguda CTE olarak): bas = pencere başı; ku = ERP kullanıcı kimliği → kullanıcı adı (yalnız bilinen pilot adları).
\set bas 'coalesce(nullif(:''baslangic'', '''')::timestamptz, now() - interval ''24 hours'')'
\set tz '''Europe/Istanbul'''
\set ku 'select k ->> ''id'' as kid, k ->> ''ad'' as kad, k ->> ''kullaniciAdi'' as kka, lower(k ->> ''eposta'') as kep, case when k ->> ''kullaniciAdi'' in (''ucretsiz'', ''fiyatsiz'', ''planlama'', ''depo'') then k ->> ''kullaniciAdi'' when k ->> ''rol'' = ''Yönetici'' then ''yonetici'' else ''baska'' end as ad from public.tanimlar, jsonb_array_elements(veri -> ''kullanicilar'') k where id = ''tekil'''
\if :k5_kullanicilar
  \set au 'select u.id as uid, case when split_part(lower(u.email), ''@'', 1) in (''yonetici'', ''ucretsiz'', ''fiyatsiz'', ''planlama'', ''depo'') and split_part(lower(u.email), ''@'', 2) = ''atolye.local'' then split_part(lower(u.email), ''@'', 1) else ''baska'' end as ad from auth.users u'
\else
  \set au 'select null::uuid as uid, null::text as ad where false'
\endif
-- 1) KASALAR: pencerede oluşturulan (kimlikten) ya da güncellenen ya da pencerenin işlem izinde geçen kasa / banka hesapları.
with b as (select :bas as t),
iz as (select distinct x as id from public.islem_izi i, b, jsonb_array_elements_text(coalesce(i.tablolar -> 'kas_hesap' -> 'guncelleme', '[]') || coalesce(i.tablolar -> 'kas_hesap' -> 'ekleme', '[]')) x where i.zaman >= b.t),
h as (select h.*, (select sum((strpos('0123456789abcdefghijklmnopqrstuvwxyz', substr(m[1], g, 1)) - 1)::numeric * power(36::numeric, length(m[1]) - g))
                     from generate_series(1, length(m[1])) g) as ms
        from public.kas_hesap h left join lateral regexp_match(h.id, '^(?:kasa|banka)-([0-9a-z]+)-') m on true)
select 'kasa|' || h.id || '|tur=' || h.tur || '|ad=' || coalesce(h.veri ->> 'ad', '-') || '|aktif=' || coalesce(h.aktif::text, 'null')
       || '|olusturma_kimlikten=' || coalesce(to_char(to_timestamp(h.ms / 1000) at time zone :tz, 'YYYY-MM-DD HH24:MI:SS.MS'), '?')
       || '|guncelleme=' || coalesce(to_char(h.guncelleme at time zone :tz, 'YYYY-MM-DD HH24:MI:SS.MS'), '-')
       || '|hareket=' || (select count(*) from public.kas_hareket x where x.hesap_id = h.id)
       || '|olusturan=' || coalesce((select ad from (:ku) u where h.olusturan in (u.kid, u.kad, u.kka, u.kep) limit 1), case when h.olusturan is null then '-' else 'baska' end)
  from h, b
 where to_timestamp(h.ms / 1000) >= b.t or h.guncelleme >= b.t or h.id in (select id from iz)
 order by h.ms nulls last, h.id;
-- 2) ÇÖP NİYETLERİ (kas_hesap kaynaklı, pencerede ya da yukarıdaki kasalara ait). CP003 reddinde niyet HİÇ yazılmaz → satır yoksa bu da bir sonuçtur.
with b as (select :bas as t)
select 'niyet|' || n.id || '|kaynak=' || n.kaynak_id || '|olusturma=' || to_char(n.olusturma at time zone :tz, 'YYYY-MM-DD HH24:MI:SS.MS')
       || '|yayin=' || coalesce(to_char(n.yayin at time zone :tz, 'YYYY-MM-DD HH24:MI:SS.MS'), '-')
       || '|cop_silindi=' || coalesce(to_char(n.cop_silindi at time zone :tz, 'YYYY-MM-DD HH24:MI:SS.MS'), '-')
       || '|sahip=' || coalesce((select ad from (:au) a where a.uid = n.sahip), 'olculemedi')
       || '|cop_satiri=' || case when exists (select 1 from public.cop c where c.id = n.id) then 'var' else 'yok' end
  from public.cop_niyet n, b
 where n.kaynak_tablo = 'kas_hesap' and (n.olusturma >= b.t or n.yayin >= b.t or n.cop_silindi >= b.t)
 order by n.olusturma, n.id;
-- 3) ÇÖP SATIRLARI (kasa / banka türü): pencerede oluşan ya da kaynağı yukarıdaki kasalardan biri olan.
with b as (select :bas as t)
select 'cop|' || c.id || '|tur=' || c.tur || '|kaynak=' || coalesce(c.veri -> 'veri' ->> 'id', '-') || '|baslik=' || coalesce(c.baslik, '-')
       || '|olusturma=' || to_char(c.olusturma at time zone :tz, 'YYYY-MM-DD HH24:MI:SS.MS')
       || '|niyet=' || case when exists (select 1 from public.cop_niyet n where n.id = c.id) then 'var' else 'yok' end
       || '|silen=' || coalesce((select ad from (:ku) u where c.silen in (u.kid, u.kad, u.kka, u.kep) limit 1), case when c.silen is null then '-' else 'baska' end)
  from public.cop c, b
 where c.tur in ('kasa', 'banka') and c.olusturma >= b.t
 order by c.olusturma, c.id;
-- 4) SİLME ARŞİVİ: çöp satırı / kasa satırı gerçekten SİLİNDİ mi (silinen_arsiv tetiği her DELETE'te kopya alır).
with b as (select :bas as t)
select 'arsiv|' || s.tablo || '|' || coalesce(s.satir_id, '-') || '|islem=' || s.islem || '|zaman=' || to_char(s.zaman at time zone :tz, 'YYYY-MM-DD HH24:MI:SS.MS')
       || '|silen=' || coalesce((select ad from (:au) a where a.uid = s.silen), case when s.silen is null then '-' else 'baska' end)
       || case when s.tablo = 'cop' then '|cop_turu=' || coalesce(s.veri ->> 'tur', '-') else '' end
  from public.silinen_arsiv s, b
 where s.zaman >= b.t and s.tablo in ('cop', 'cop_niyet', 'kas_hesap', 'kas_hareket')
 order by s.zaman, s.id;
-- 5) İŞLEM İZİ: pencerede kas_hesap / kas_hareket satırına dokunan işlemler (kimlikler + kim + zaman). Çöp yayını tetikle aynı işlemdeyse
--    çöp satırının olusturma'sı bu satırın zamanına EŞİT olur (ikisi de işlem başlangıcı).
with b as (select :bas as t)
select 'iz|' || i.islem_no || '|zaman=' || to_char(i.zaman at time zone :tz, 'YYYY-MM-DD HH24:MI:SS.MS')
       || '|kullanici=' || coalesce((select ad from (:ku) u where u.kid = i.kullanici_id), case when i.kullanici_id is null then '-' else 'baska' end)
       || '|sayi=' || i.sayi || '|kas_hesap=' || coalesce((i.tablolar -> 'kas_hesap')::text, '-') || '|kas_hareket_sayisi='
       || coalesce((select count(*) from jsonb_each(i.tablolar -> 'kas_hareket') o, jsonb_array_elements(o.value) x)::text, '0')
       || '|diger_tablolar=' || coalesce((select string_agg(k, ',' order by k collate "C") from jsonb_object_keys(i.tablolar) k where k not in ('kas_hesap', 'kas_hareket')), '-')
  from public.islem_izi i, b
 where i.zaman >= b.t and (i.tablolar ? 'kas_hesap' or i.tablolar ? 'kas_hareket')
 order by i.zaman, i.islem_no;
-- 6) İSTEMCİ İZİ (eski istemci koruması) ve günlük: pencerede kasa / çöp tabloları — yalnız zaman / tablo / işlem / sürüm.
with b as (select :bas as t)
select 'istemci_iz|' || to_char(z.zaman at time zone :tz, 'YYYY-MM-DD HH24:MI:SS.MS') || '|' || z.tablo || '|' || z.islem || '|surum=' || coalesce(z.surum, '-')
  from public.stk_istemci_iz z, b where z.zaman >= b.t and z.tablo in ('cop', 'cop_niyet', 'kas_hesap', 'kas_hareket') order by z.zaman, z.id;
with b as (select :bas as t)
select 'gunluk|' || g.zaman || '|kapsam=' || coalesce(g.kapsam, '-') || '|kullanici=' || coalesce((select ad from (:ku) u where u.kid = g.kullanici_id), '-')
       || '|eylem_kasa_cop=' || case when g.eylem ~* '(kasa|çöp|cop|hesap)' then 'evet' else 'hayir' end
  from public.gunluk g, b
 where g.zaman >= to_char(b.t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') and (g.kapsam in ('guvenlik', 'muhasebe', 'cop') or g.eylem ~* '(kasa|çöp|hesap)')
 order by g.zaman;
-- 7) OTURUM İZİ (Supabase Auth): giriş / çıkış / jeton yenileme / iptal olayları — yalnız zaman, olay, kullanıcı adı. Başarısız parola
--    denemeleri bu tabloda TUTULMAYABİLİR (Supabase panelinin Auth günlüğünde görülür) — burada yoksa "olmadı" denmez.
\if :k5_denetim
with b as (select :bas as t)
select 'auth|' || to_char(e.created_at at time zone :tz, 'YYYY-MM-DD HH24:MI:SS.MS') || '|olay=' || coalesce(e.payload ->> 'action', '-')
       || '|tur=' || coalesce(e.payload ->> 'log_type', '-')
       || '|kullanici=' || case when split_part(lower(coalesce(e.payload ->> 'actor_username', '')), '@', 1) in ('yonetici', 'ucretsiz', 'fiyatsiz', 'planlama', 'depo')
                                 and split_part(lower(e.payload ->> 'actor_username'), '@', 2) = 'atolye.local'
                                then split_part(lower(e.payload ->> 'actor_username'), '@', 1) when coalesce(e.payload ->> 'actor_username', '') = '' then '-' else 'baska' end
  from auth.audit_log_entries e, b where e.created_at >= b.t order by e.created_at;
\else
select 'auth|olculemedi|audit_log_entries okunamadı';
\endif
\if :k5_oturum
with b as (select :bas as t)
select 'oturum|' || coalesce((select ad from (:au) a where a.uid = s.user_id), 'baska') || '|basla=' || to_char(s.created_at at time zone :tz, 'YYYY-MM-DD HH24:MI:SS')
       || '|son=' || coalesce(to_char(s.updated_at at time zone :tz, 'YYYY-MM-DD HH24:MI:SS'), '-')
       || '|son_yenileme=' || coalesce(to_char(s.refreshed_at at time zone :tz, 'YYYY-MM-DD HH24:MI:SS'), '-')
  from auth.sessions s, b where s.created_at >= b.t or s.updated_at >= b.t order by s.created_at;
\else
select 'oturum|olculemedi|auth.sessions okunamadı';
\endif
\if :k5_yenileme
with b as (select :bas as t)
select 'yenileme|' || coalesce((select ad from (:au) a where a.uid::text = r.user_id), 'baska') || '|oturum_sira=' || dense_rank() over (order by r.session_id)
       || '|olusturma=' || to_char(r.created_at at time zone :tz, 'YYYY-MM-DD HH24:MI:SS') || '|guncelleme=' || to_char(r.updated_at at time zone :tz, 'YYYY-MM-DD HH24:MI:SS')
       || '|iptal=' || r.revoked || '|ust_var=' || (r.parent is not null)
  from auth.refresh_tokens r, b where r.created_at >= b.t or r.updated_at >= b.t order by r.session_id, r.created_at;
\else
select 'yenileme|olculemedi|auth.refresh_tokens okunamadı';
\endif
-- 8) KARAR: her pencere kasası için sunucu izlerinin birleşimi (yalnız tabloların gösterdiği; neden DEĞİL).
with b as (select :bas as t),
h as (select h.id, h.aktif from public.kas_hesap h, b
       where h.guncelleme >= b.t or h.id in (select x from public.islem_izi i, jsonb_array_elements_text(coalesce(i.tablolar -> 'kas_hesap' -> 'guncelleme', '[]')) x where i.zaman >= b.t)
          or h.id ~ '^(kasa|banka)-'
             and to_timestamp((select sum((strpos('0123456789abcdefghijklmnopqrstuvwxyz', substr(m[1], g, 1)) - 1)::numeric * power(36::numeric, length(m[1]) - g))
                                 from regexp_match(h.id, '^(?:kasa|banka)-([0-9a-z]+)-') m, generate_series(1, length(m[1])) g) / 1000) >= b.t),
d as (select h.id, h.aktif,
             (select count(*) from public.cop_niyet n where n.kaynak_tablo = 'kas_hesap' and n.kaynak_id = h.id) niyet,
             (select count(*) from public.cop c where c.tur in ('kasa', 'banka') and c.veri -> 'veri' ->> 'id' = h.id) cop,
             (select count(*) from public.silinen_arsiv s where s.tablo = 'cop' and s.veri -> 'veri' -> 'veri' ->> 'id' = h.id) cop_silme,
             (select count(*) from public.silinen_arsiv s where s.tablo = 'cop' and s.veri -> 'veri' ->> 'id' = h.id) cop_silme_duz
        from h)
select 'karar|' || id || '|aktif=' || coalesce(aktif::text, 'null') || '|niyet=' || niyet || '|cop=' || cop || '|cop_silme_izi=' || (cop_silme + cop_silme_duz) || '|'
       || case when aktif then 'KASA_AKTIF (silme sunucuya ulaşmamış ya da geri alınmış)'
               when cop > 0 and (cop_silme + cop_silme_duz) = 0 then 'COP_SUNUCUDA_VAR (kaybolma okuma / oturum / ekran tarafında)'
               when cop = 0 and (cop_silme + cop_silme_duz) > 0 then 'COP_SILINDI (silme arşivinde iz var)'
               when cop = 0 and niyet = 0 then 'COP_HIC_YAYINLANMADI (niyet de yok: CP003 ya da çöp yazması sunucuya ulaşmadı)'
               when cop = 0 and niyet > 0 then 'NIYET_VAR_COP_YOK (yayın bekliyor ya da yayınlanmış ama silme izi yok — incele)'
               else 'BELIRSIZ' end
  from d order by id;
rollback;
