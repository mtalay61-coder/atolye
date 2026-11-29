-- PAKET R — GERİ DÖNÜŞ GEÇİŞİNDE YARDIMCI GÖZLEM — SALT OKUR. Hiçbir şey yazmaz. Paket gerektirmez (yoksa 1. satır "yok" der).
-- Ne gösterir: reçete bağı GÖNDEREN (yeni istemci) ve GÖNDERMEYEN üretim tüketimleri, kullanıcı kullanıcı; saatler UTC.
-- NE KANITLAR: yalnız OLUMSUZ yönde. 2. satır > 0 ya da bir kullanıcının son tüketimi "REÇETE BAĞLI" ise o cihaz HÂLÂ yeni istemcidedir.
-- NE KANITLAMAZ: "bağsız" tüketim, cihazın geri dönüş sürümüne GEÇTİĞİNİ göstermez (reçetesiz hareket, eski kayıt, başka cihaz, hiç işlem
-- yapmamış açık sayfa aynı görünür). Cihazların sürümü EKRANDAN doğrulanır (kullanıcı menüsünün altındaki "v1.744.x" satırı); Paket R,
-- açık cihazların tamamı ekrandan doğrulanmadan geri alınmaz. Bu sorgu o doğrulamanın yerine geçmez.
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
union all select 4, 'son bağsız üretim tüketimi (zaman · kullanıcı) — yalnız gözlem, geçiş kanıtı DEĞİL', coalesce((select to_char(olusturma, 'YYYY-MM-DD HH24:MI:SS') || ' · ' || kim from tuk where not bagli order by olusturma desc limit 1), 'son 7 günde yok')
union all select 10 + (row_number() over (order by k.kim))::int, 'kullanıcı ' || k.kim, 'son tüketim ' || to_char(k.son, 'YYYY-MM-DD HH24:MI:SS') || ' · ' || case when k.son_bagli then 'REÇETE BAĞLI — cihaz hâlâ yeni istemcide' else 'bağsız — geçiş kanıtı değil; cihaz ekrandan doğrulanmalı' end
  from (select kim, max(olusturma) as son, (array_agg(bagli order by olusturma desc))[1] as son_bagli from tuk group by kim) k
order by 1;
