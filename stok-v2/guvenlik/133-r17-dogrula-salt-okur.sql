-- =====================================================================================================================
--  133-r17-dogrula-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz (2 Aralık; 127'nin sürüm 17 hâli: satır 55 eklendi). Paket R sürüm 17
--  kurulumundan ÖNCE ve SONRA çalıştırılır;
--  78-r-durum-salt-okur.sql'in (genel kurulum durumu) YANINA, yeni kuralların gövdede olduğunu ve sürüm kapısının DEĞİŞMEDİĞİNİ gösterir.
--  Beklenen — kurulumdan ÖNCE (canlı bugün, R16): sürüm 16 · KR094–KR097 ve 51–54 "var" · 55 "yok" · çağrı 1 · kapı BOŞ · false.
--             kurulumdan SONRA (R17):          sürüm 17 · 51–55 "var" · teslim denetimi fis_kes'te 1 kez · kapı BOŞ · false.
--             R16'ya geri inişten SONRA:       sürüm 16 · 55 "yok".
--  SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with f as (select prosrc from pg_proc where oid = to_regprocedure('public.rct_teslim_fis_denetle(jsonb,jsonb,jsonb)')),
     k as (select prosrc from pg_proc where oid = to_regprocedure('public.fis_kes(jsonb)'))
select 1 as sira, 'paket sürümü (rct_surum)' as kontrol,
       coalesce((select substring(prosrc from 'return ([0-9]+)') from pg_proc where oid = to_regprocedure('public.rct_surum()')), 'rct_surum YOK') as deger
union all select 2, 'KR094 adım düzeyi renk açığı (sürüm 12)', case when (select position('KR094' in prosrc) > 0 from f) then 'var' else 'yok' end
union all select 3, 'KR095 ürün düzeyi renk açığı (sürüm 13)', case when (select position('KR095' in prosrc) > 0 from f) then 'var' else 'yok' end
union all select 4, 'KR096 beden kapsamı (sürüm 14)', case when (select position('KR096' in prosrc) > 0 from f) then 'var' else 'yok' end
union all select 5, 'KR097 işaretsiz / bağsız üretim fişi (sürüm 15)', case when (select position('KR097' in prosrc) > 0 from f) then 'var' else 'yok' end
union all select 51, 'KR098 hammadde grubu renk kapsamı (sürüm 16)', case when (select position('KR098' in prosrc) > 0 from f) then 'var' else 'yok' end
union all select 52, '"bu renkte kullanılmaz" satırı tüketim beklemez (sürüm 16)', case when (select position('kullanilmaz' in prosrc) > 0 from f) then 'var' else 'yok' end
union all select 53, 'KR099 kutu seçimi / bilinçli kutusuz (sürüm 16)', case when (select position('KR099' in prosrc) > 0 and position('kutusuz' in prosrc) > 0 from f) then 'var' else 'yok' end
union all select 54, 'kart bazlı kapsam (eklemeId) ve pozisyon kuralı (sürüm 16)', case when (select position('eklemeId' in prosrc) > 0 and position('similar to' in prosrc) > 0 from f) then 'var' else 'yok' end
union all select 55, 'otomatik / iş verilirken yazılan kutu seçim sayılmaz — yalnız emirdeki kutu seçimi (sürüm 17)', case when (select position('OTOMATİK KUTU SEÇİM SAYILMAZ' in prosrc) > 0 from f) then 'var' else 'yok' end
union all select 6, 'fis_kes teslim denetimi çağrısı (1 olmalı)',
       coalesce((select ((length(prosrc) - length(replace(prosrc, 'rct_teslim_denetle(p)', ''))) / length('rct_teslim_denetle(p)'))::text from k), 'fis_kes YOK')
union all select 7, 'teslim denetimi işlevleri dışarıdan çağrılamaz (anon / authenticated)',
       case when bool_or(has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute')) then 'ÇAĞRILABİLİYOR — sonucu gönderin' else 'evet' end
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('rct_teslim_fis_denetle', 'rct_teslim_denetle')
union all select 8, 'sürüm kapısı (bu paket DEĞİŞTİRMEZ)', 'min_istemci_surum = ' || coalesce(nullif(min_istemci_surum, ''), 'BOŞ') || ' · fiş kuralları açık = '
       || (fis_aktif or nullif(min_istemci_surum, '') is not null)::text from public.stk_ayar where id = 'tekil'
union all select 9, 'açık üretim (tamamlanmamış adımı olan)', count(*)::text from public.uretim u
 where exists (select 1 from jsonb_array_elements(case when jsonb_typeof(u.proses_ilerleme) = 'array' then u.proses_ilerleme else '[]'::jsonb end) y
                where coalesce(y ->> 'tamamlandiMi', '') <> 'true')
order by 1;
