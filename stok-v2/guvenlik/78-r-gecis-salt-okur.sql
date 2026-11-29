-- PAKET R — GERİ DÖNÜŞ GEÇİŞ DENETİMİ — SALT OKUR. Hiçbir şey yazmaz. Paket gerektirmez (yoksa 1. satır "yok" der).
-- Ne gösterir: yeni istemci (reçete bağı GÖNDEREN) ile geri dönüş / eski istemcinin (bağ GÖNDERMEYEN) üretim tüketimleri, kullanıcı kullanıcı.
-- Paket R kaldırılmadan önce beklenen: durdurma açık (1. satır), durdurmadan sonra reçete bağlı tüketim YOK (2. satır 0); her üretim
-- kullanıcısının SON tüketimi "bağsız" (geri dönüş istemcisi) ya da durdurmadan önce. Sunucu hiç işlem yapmayan açık cihazı GÖREMEZ:
-- o cihazlar ekrandan (Tanımlar > sürüm) doğrulanır; doğrulanamayan cihazda da durdurma açıkken reçeteye bağlı tüketim geçmez.
with tuk as (
  select f.id, f.olusturma, coalesce(nullif(f.kullanici, ''), nullif(f.olusturan, ''), '?') as kim,
         exists (select 1 from public.stk_hareket h where h.fis_id = f.id and coalesce(h.ek ->> 'receteSatirId', '') <> '') as bagli
    from public.stk_fis f
   where f.olusturma > now() - interval '7 days'
     and exists (select 1 from public.stk_hareket h where h.fis_id = f.id and h.miktar < 0 and (h.uretim_id is not null or f.uretim_id is not null))
)
select 1 as sira, 'paket durumu' as konu, (select case when to_regprocedure('public.rct_surum()') is null then 'Paket R yok'
         when (select substring(prosrc from 'return ([0-9]+)') = '0' from pg_proc where oid = to_regprocedure('public.rct_surum()')) then 'DURDURULDU — reçeteye bağlı tüketim reddediliyor'
         else 'AÇIK — reçeteye bağlı tüketim kabul ediliyor (kaldırmadan önce 78-r-durdur.sql)' end) as deger
union all select 2, 'son 15 dakikada reçete bağlı (yeni istemci) üretim tüketimi', (select count(*)::text from tuk where bagli and olusturma > now() - interval '15 minutes')
union all select 3, 'son reçete bağlı üretim tüketimi (zaman · kullanıcı)', coalesce((select to_char(olusturma, 'YYYY-MM-DD HH24:MI:SS') || ' · ' || kim from tuk where bagli order by olusturma desc limit 1), 'son 7 günde yok')
union all select 4, 'son bağsız (geri dönüş / eski istemci) üretim tüketimi (zaman · kullanıcı)', coalesce((select to_char(olusturma, 'YYYY-MM-DD HH24:MI:SS') || ' · ' || kim from tuk where not bagli order by olusturma desc limit 1), 'son 7 günde yok')
union all select 10 + (row_number() over (order by k.kim))::int, 'kullanıcı ' || k.kim, 'son tüketim ' || to_char(k.son, 'YYYY-MM-DD HH24:MI:SS') || ' · ' || case when k.son_bagli then 'REÇETE BAĞLI (yeni istemci)' else 'bağsız (geri dönüş / eski istemci)' end
  from (select kim, max(olusturma) as son, (array_agg(bagli order by olusturma desc))[1] as son_bagli from tuk group by kim) k
order by 1;
