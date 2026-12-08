-- 186 KURULUM DOĞRULAMASI — SALT OKUR (8 Aralık). Paket: 186-KURULUM-PAKETI.md. Kurulumdan SONRA, cihazlar açılmadan çalıştırılır.
-- Beklenen: 1 | 45338431c58e5a5ee1a74daec66f0212 | true | 4042 | false | true | true | 1 | true | true | true | 1 | true
-- (govde_md5 = main 6567457'deki 186-b2-fis-tur-yetkisi-uygula.sql [sha256 006bc36f…fe0cb5] kurulunca oluşan işlev gövdesinin md5'i;
--  CRLF ile yapıştırılmışsa c5db3b7d6f177f0138b7d0fa3a5ac463 — mantığı bozmaz ama doğrulamadan geçmiş sayılmaz, birlikte bakılır).
with f as (
  select p.oid, p.prosrc, p.prosecdef, p.proconfig, l.lanname, p.prorettype::regtype::text as donus
    from pg_proc p join pg_language l on l.oid = p.prolang
   where p.oid = to_regprocedure('public.b2_fis_tur_yetki()')
),
t as (
  select tg.tgenabled, tg.tgtype, tg.tgfoid from pg_trigger tg
   where tg.tgrelid = 'public.car_hareket'::regclass and tg.tgname = 'b2_fis_tur_yetki' and not tg.tgisinternal
)
select
  (select count(*) from f)                                                       as islev_sayisi,           -- 1
  (select md5(prosrc) from f)                                                    as govde_md5,              -- 45338431c58e5a5ee1a74daec66f0212
  coalesce((select md5(prosrc) = '45338431c58e5a5ee1a74daec66f0212' from f), false) as govde_ayni,          -- true
  (select length(prosrc) from f)                                                 as govde_uzunluk,          -- 4042
  (select position(chr(13) in prosrc) > 0 from f)                                as govdede_cr,             -- false
  coalesce((select prosecdef and proconfig = array['search_path=public'] and lanname = 'plpgsql' and donus = 'trigger' from f), false) as islev_nitelik, -- true
  to_regprocedure('public.yetki_var_mi(text[],text)') is not null               as yetki_islevi_var,       -- true
  (select count(*) from t)                                                       as tetik_sayisi,           -- 1
  coalesce((select bool_and(tgenabled = 'O') from t), false)                     as tetik_etkin,            -- true
  coalesce((select bool_and(tgtype = 7) from t), false)                          as before_insert_satir,    -- true (7 = ROW + BEFORE + INSERT)
  coalesce((select bool_and(tgfoid = (select oid from f)) from t), false)        as dogru_isleve_bagli,     -- true
  (select count(*) from pg_trigger where tgfoid = (select oid from f) and not tgisinternal) as isleve_bagli_tetik, -- 1
  coalesce((select not has_function_privilege('anon', oid, 'execute')
                   and not has_function_privilege('authenticated', oid, 'execute') from f), false) as istemciye_kapali; -- true
