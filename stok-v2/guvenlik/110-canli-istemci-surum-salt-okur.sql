-- =====================================================================================================================
--  110-canli-istemci-surum-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, fonksiyon kurmaz (1 Aralık). AÇIK-2 hazırlığı.
--  Soru: (1) sunucunun istemci sürüm kapısı (stk_ayar.min_istemci_surum, stk_istemci_koru tetikleyicisi) bugün ne durumda; (2) son
--  zamanda hangi istemci kuşakları yazdı?
--  ÖNEMLİ SINIR: istemcinin TAM sürümü sunucuda SAKLANMAZ. Her istek `x-atolye-surum` başlığı ve fis_kes yükünde `istemci.surum` taşır;
--  tetikleyici yalnız kapıyla karşılaştırır, fis_kes bunu kaydetmez. Saklanan iki iz vardır ve bu sorgu yalnız onları okur:
--    a) stk_istemci_iz — sürüm başlığı GÖNDERMEYEN uygulama yazması (1.743 öncesi; site tabloları ayrı)
--    b) üretim teslim fişi (ÜRT-…) eki `receteTuketimi` — işaretli = 1.744.69+ istemci, işaretsiz = 1.744.69 öncesi istemci (ya da tüketimsiz
--       eski yol). Yalnız ÜRT fişleri için; öteki fiş türlerinde istemci kuşağı izlenemez.
--  Ürün / kullanıcı adları sizin verinizdir. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
select 1 as sira, 'KAPI · mevcut ayar' as bolum,
       'min_istemci_surum = ' || coalesce(nullif(a.min_istemci_surum, ''), 'BOŞ (kapı kapalı)')
       || ' · fiş kuralları açık = ' || coalesce((select (s.fis_aktif or nullif(s.min_istemci_surum, '') is not null)::text from public.stk_ayar s where s.id = 'tekil'), '?') as deger
  from public.stk_ayar a where a.id = 'tekil'
union all
select 2, 'KAPI · tetikleyici (stk_istemci_koru) bağlı tablo sayısı',
       count(*)::text || ' tablo: ' || coalesce(string_agg(c.relname, ', ' order by c.relname), '-')
  from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid
 where not t.tgisinternal and p.proname = 'stk_istemci_koru' and t.tgenabled <> 'D'
union all
select 3, 'BAŞLIKSIZ YAZMA (≤1.743) · son 30 gün', coalesce(string_agg(x, ' | '), 'yok')
  from (select to_char(date_trunc('day', zaman), 'YYYY-MM-DD') || ' ' || tablo || ' ' || islem || ' × ' || count(*) as x
          from public.stk_istemci_iz where zaman > now() - interval '30 days' and tablo not like 'site\_%'
         group by date_trunc('day', zaman), tablo, islem order by 1 desc limit 20) z
union all
select 4, 'BAŞLIKSIZ YAZMA (≤1.743) · en son', coalesce(max(zaman)::text, 'hiç yok') from public.stk_istemci_iz where tablo not like 'site\_%'
union all
select 5, 'ÜRT fişi · istemci kuşağı · gün', to_char(date_trunc('day', f.olusturma at time zone 'UTC'), 'YYYY-MM-DD') || ' · '
       || case when f.ek ->> 'receteTuketimi' = 'true' then 'işaretli (1.744.69+)' else 'İŞARETSİZ (1.744.69 öncesi)' end
       || ' · ' || count(*) || ' fiş (iptal ' || count(*) filter (where f.iptal) || ') · son ' || to_char(max(f.olusturma) at time zone 'UTC', 'HH24:MI')
       || ' UTC · kullanıcı ' || string_agg(distinct coalesce(f.kullanici, f.olusturan, '?'), ', ')
  from public.stk_fis f where f.id like 'ÜRT-%' and f.olusturma > now() - interval '30 days'
 group by date_trunc('day', f.olusturma at time zone 'UTC'), (f.ek ->> 'receteTuketimi' = 'true')
union all
select 6, 'ÜRT fişi · 1.744.90 yayınından (2026-12-01 11:21 UTC) SONRA işaretsiz', count(*)::text
       || coalesce(' · ' || string_agg(f.id || ' ' || to_char(f.olusturma at time zone 'UTC', 'HH24:MI') || case when f.iptal then ' (iptal)' else '' end, ', '), '')
  from public.stk_fis f where f.id like 'ÜRT-%' and f.olusturma >= timestamptz '2026-12-01 11:21:00+00' and coalesce(f.ek ->> 'receteTuketimi', '') <> 'true'
order by 1, 3;
