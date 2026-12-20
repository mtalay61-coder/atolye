-- =====================================================================================================================
--  PİLOT P-9 — SON PAKET (M12–M20) ÖNKOŞUL OKUMASI (SALT OKUR; 20 Aralık 2026, plan wplan 249 §16.17)
-- =====================================================================================================================
--  P-8 önkoşulunun (p8-onkosul-salt-okur.sql, 16 satır — pilotta 19 Aralık'ta çalıştı: fark=0) AYNISI + 2 satır; 01–16 DEĞİŞMEDİ
--  (P-8 dosyası ve çıktısı kanıt olarak durur, bu dosya onun yerine geçmez, yanında durur).
--    17 M20 nesneleri YOK (m20__fis_hareket_kis, m20__siparis_defter_maskele, m20__stk2_uretim_geri_engel_ic işlevleri; m20__*_ic
--       görünümleri; m20_okuma politikaları).
--    18 G-5 sütun hakları — kullanıcı (20 Aralık): "Önce G-5'in sütun haklarını ölç; açık olduğunu varsayma." Yerel pilot kopyasında
--       (k26_k1) ölçülen: stk2_fis tablo düzeyi SELECT YOK; sütun SELECT 16 sütun (olusturan / iptal_eden YOK). Pilotta farklıysa DUR:
--       M20'nin stk2_fis kısıtlayıcı politikası ve testlerin beklentisi bu hakka göre kuruldu.
--  Hiçbir şey yazmaz (salt okur işlem, sonunda rollback). Her satır: onk|<denetim>|beklenen=<…>|gercek=<…>|UYGUN ya da FARK.
--  Beklenen = pilotun bugünkü hâli (959 = 276db505 kurulumu + P-3a; M12–M20 KURULU DEĞİL). FARK varsa son satırdan sonra hata verir
--  (psql çıkış kodu ≠ 0) — DUR: DENE çalıştırılmaz, fark incelenir. Beklenen kendiliğinden güncellenmez.
--  Bilgi satırları (bilgi|…) beklenenle karşılaştırılmaz.
--  Bağlantı koruması: `-v proje=pebqvacukggzgbdpnpab` + kullanıcı / adres proje kimliğini içermeli. Yerel sınama: `-v yerel_beklenen=evet`.
--  Çalıştırma:  psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -f p9-onkosul-salt-okur.sql
-- =====================================================================================================================
\set ON_ERROR_STOP 1
\set QUIET 1
\if :{?proje}
\else
  \set proje ''
\endif
\if :{?yerel_beklenen}
\else
  \set yerel_beklenen hayir
\endif
select (:'yerel_beklenen' = 'evet')
    or (:'proje' = 'pebqvacukggzgbdpnpab'
        and (position('pebqvacukggzgbdpnpab' in :'USER') > 0 or position('pebqvacukggzgbdpnpab' in :'HOST') > 0)
        and exists (select 1 from pg_roles where rolname = 'supabase_admin')) as baglanti_dogru \gset
\if :baglanti_dogru
\else
  \echo 'DUR: bu bağlantı pilot proje (pebqvacukggzgbdpnpab) değil ya da -v proje=pebqvacukggzgbdpnpab verilmedi — hiçbir şey okunmadı.'
  do $$ begin raise exception 'p9-onkosul: bağlantı pilot projeye değil — DUR'; end $$;
\endif
-- Salt okur işlem: geçici görünüm bile açılmaz (read only işlemde CREATE VIEW reddedilir; katalog yazması da istenmez) — tüm denetimler
-- tek sorguda, satırlar string_agg ile psql değişkenine alınıp basılır.
begin transaction read only;
with
iz as (select count(*) n, md5(string_agg(md5(pg_get_functiondef(oid)), '' order by oid::regprocedure::text collate "C")) iz
       from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f'),
sy as (select count(*) filter (where relkind = 'r') tablo, count(*) filter (where relkind = 'v') gorunum from pg_class where relnamespace = 'public'::regnamespace),
fn as (select string_agg(x, ',' order by x collate "C") v from (values ('m12_mali_fis_karar'), ('m13__gorur'), ('cop_yaz'), ('cop_sil'), ('m15_onay_koru')) f(x)
       where exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = f.x)),
tb as (select string_agg(x, ',' order by x collate "C") v from (values ('m14_bakim_engeli'), ('m17_eski_tablo_hak'), ('cop_niyet')) t(x)
       where to_regclass('public.' || t.x) is not null),
d(sira, ad, beklenen, gercek) as (
  values
  (1, 'rol', 'postgres', current_user::text),
  (2, 'sunucu_pg17', 'evet', case when current_setting('server_version_num')::int >= 170000 or :'yerel_beklenen' = 'evet' then 'evet' else 'hayir:' || current_setting('server_version') end),
  (3, 'public_islev_sayi_iz', '649|7c26f4b1f160d026a42181b4c8f5e391', (select n || '|' || iz from iz)),
  (4, 'public_tablo_gorunum', '140|78', (select tablo || '|' || gorunum from sy)),
  (5, 'M12_M13_M14_M15_islevleri', 'yok', coalesce((select v from fn), 'yok')),
  (6, 'M14_M17_kayit_tablolari_ve_bakim_engeli', 'yok', coalesce((select v from tb), 'yok')),
  (7, 'onaylar_rls_politika', 'rls=-|politika=0', (select 'rls=' || case when c.relrowsecurity then 'a' else '-' end || '|politika=' || (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = 'onaylar')
                                                    from pg_class c where c.oid = to_regclass('public.onaylar'))),
  (8, 'cek_gorselleri_rls_politika', 'rls=-|politika=0', (select 'rls=' || case when c.relrowsecurity then 'a' else '-' end || '|politika=' || (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = 'cek_gorselleri')
                                                    from pg_class c where c.oid = to_regclass('public.cek_gorselleri'))),
  -- M15 SURUM SÜTUNU: M15 öncesi YOK (istemci yazması 42703 alır — temiz kurulumda ölçüldü; pilotta bu satır ölçer). M15 sonrası beklenen:
  -- arka_yuz,id,on_yuz,surum (surum integer, varsayılan 1). Sütun ZATEN varsa M15 `add column if not exists` dokunmaz — yine de FARK
  -- sayılır: tanımı (tür / varsayılan) incelenmeden DENE'ye geçilmez.
  (9, 'cek_gorselleri_sutunlari', 'arka_yuz,id,on_yuz', (select string_agg(column_name::text, ',' order by column_name collate "C") from information_schema.columns
                                                         where table_schema = 'public' and table_name = 'cek_gorselleri')),
  -- Beklenen p2-hak-beklenen-1.744.959-pg17.txt satır 248'den (authenticated=-IUD-RG: DELETE var, TRUNCATE YOK) — M16 DELETE'i alır.
  (10, 'tanimlar_authenticated_DELETE_TRUNCATE', 'D=evet|T=hayir', (select 'D=' || case when has_table_privilege('authenticated', 'public.tanimlar', 'delete') then 'evet' else 'hayir' end
                                                     || '|T=' || case when has_table_privilege('authenticated', 'public.tanimlar', 'truncate') then 'evet' else 'hayir' end)),
  (11, 'eski_tablolar_satir', 'eski_gorevler=0|eski_modeller=0', (select 'eski_gorevler=' || (select count(*) from public.eski_gorevler) || '|eski_modeller=' || (select count(*) from public.eski_modeller))),
  -- M18 (onay_karar_uygula): işlev, kayıt tablosu ve geri alma arşivi YOK olmalı (arşiv varsa daha önce kurulup geri alınmış demektir — incelenir).
  (13, 'M18_nesneleri', 'yok', coalesce((select string_agg(x, ',' order by x collate "C") from (values ('onay_karar_uygula'), ('onay_uygulama'), ('m18_onay_uygulama_arsiv')) t(x)
                                          where to_regclass('public.' || t.x) is not null
                                             or exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = t.x)), 'yok')),
  -- M19 (belge bağlı okuma, hızlı cari, stok hareketi okuması): nesneler YOK olmalı.
  (14, 'M19_nesneleri', 'yok', coalesce((select string_agg(x, ',' order by x collate "C") from (values ('m19__belge_carileri'), ('m19__stk2_fis_gorur'), ('m19_cari_ekleme_koru')) t(x)
                                          where exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = t.x)), 'yok')),
  (15, 'stk_hareket_satir', '0', (select count(*)::text from public.stk_hareket)),
  (16, 'stk_fis_stok_ailesi_satir', '0', (select count(*)::text from public.stk_fis where aile is distinct from 'para')),
  -- M20 (stok / sipariş defteri / cari hareket / fiş hareketi okuma daraltması): nesneler YOK olmalı.
  (17, 'M20_nesneleri', 'yok', coalesce((select string_agg(x, ',' order by x collate "C") from (
                                            select p.proname::text x from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'm20\_\_%'
                                            union all select c.relname::text from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname like 'm20\_\_%'
                                            union all select 'politika:' || polname::text from pg_policy where polname like 'm20\_%') q), 'yok')),
  (18, 'G5_stk2_fis_authenticated_hak', 'tablo=hayir|sutun=aciklama,donem_id,hedef_depo_id,id,iptal,iptal_aciklama,iptal_istek,iptal_neden_id,iptal_zamani,islem_grubu,istek,kaynak_depo_id,neden_id,no,olusturma,tur',
       (select 'tablo=' || case when has_table_privilege('authenticated', 'public.stk2_fis', 'select') then 'evet' else 'hayir' end
               || '|sutun=' || coalesce((select string_agg(a.attname::text, ',' order by a.attname collate "C") from pg_attribute a
                                          where a.attrelid = 'public.stk2_fis'::regclass and a.attnum > 0 and not a.attisdropped
                                            and has_column_privilege('authenticated', 'public.stk2_fis', a.attname, 'select')), '-'))),
  (12, 'eski_tablolar_bagimlilik', '0', (select (count(distinct r.ev_class) + (select count(*) from pg_constraint k where k.confrelid in ('public.eski_gorevler'::regclass, 'public.eski_modeller'::regclass))
                                                + (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ~ '\m(eski_gorevler|eski_modeller)\M')
                                                + (select count(*) from pg_publication_rel pr where pr.prrelid in ('public.eski_gorevler'::regclass, 'public.eski_modeller'::regclass)))::text
                                          from pg_depend d join pg_rewrite r on r.oid = d.objid
                                          where d.classid = 'pg_rewrite'::regclass and d.refobjid in ('public.eski_gorevler'::regclass, 'public.eski_modeller'::regclass) and r.ev_class not in ('public.eski_gorevler'::regclass, 'public.eski_modeller'::regclass)))
)
select string_agg('onk|' || lpad(sira::text, 2, '0') || '|' || ad || '|beklenen=' || beklenen || '|gercek=' || coalesce(gercek, 'NULL') || '|'
                  || case when gercek is not distinct from beklenen then 'UYGUN' else 'FARK' end, E'\n' order by sira) as p9_satirlar,
       count(*) filter (where gercek is distinct from beklenen) as p9_fark,
       count(*) filter (where gercek is distinct from beklenen) > 0 as p9_fark_var
from d \gset
\echo :p9_satirlar
select 'bilgi|satir|onaylar=' || (select count(*) from public.onaylar) || '|cek_gorselleri=' || (select count(*) from public.cek_gorselleri) as s;
-- Bilgi: aynı veritabanında çalışan / işlem içinde bekleyen başka istemci oturumu (Supabase'in kendi servisleri de sayılabilir — karşılaştırılmaz;
-- DENE kilit tutar, kullanıcılar dışarıdayken çalıştırılır).
select 'bilgi|baska_oturum|active=' || count(*) filter (where state = 'active') || '|idle_in_transaction=' || count(*) filter (where state like 'idle in transaction%') as s
  from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and backend_type = 'client backend';
select 'onk|SONUC|fark=' || :p9_fark as s;
rollback;
\if :p9_fark_var
  \echo 'DUR: önkoşul FARK var — DENE çalıştırılmaz; fark satırları incelenir (satır 15/16 farkı: ayrı karar; satır 18 farkı: G-5 yeniden ölçülür).'
  do $$ begin raise exception 'p9-onkosul: FARK var — DUR'; end $$;
\endif
