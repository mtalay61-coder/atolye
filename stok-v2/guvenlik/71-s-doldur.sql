-- =====================================================================================================================
--  71-s-doldur.sql — ÜRETİLDİ (stok-v2/guvenlik/71-s-uret.py; ELLE DÜZENLENMEZ).
--  PAKET S — MEVCUT VERİYİ DÖNÜŞTÜRME (AYRI ONAYLA): var olan sipariş kalemi, üretim ve rezervasyon satırlarında BOŞ kimlikler, belirsizlik yoksa doldurulur.
--  Yalnız kimlik alanları yazılır; ad, miktar, fiyat ve diğer alanlar AYNI kalır (dosya bunu kendi içinde karşılaştırır, tutmazsa tamamı geri alınır).
--  Belirsiz olanlar (aynı ada birden çok aday) BOŞ bırakılır; mevcut kimliklere ve ad–kimlik çelişkili satırlara dokunulmaz.
--  SQL Editor: dosyanın TAMAMINI yapıştırıp bir kez Run. İlk ifade (do bloğu) ya bütünüyle uygulanır ya hiç; ikinci ifade salt okur.
-- =====================================================================================================================
do $$
declare
  a0 text; a1 text; n1 int; n2 int; n3 int;
begin
  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then
    raise exception 'Paket S postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;
  end if;
  if to_regprocedure('public.s_kimlik_koru()') is null then raise exception 'Paket S kurulu değil. Hiçbir şey değişmedi.'; end if;
  lock table public.siparis_kalemleri, public.uretim, public.stok_rezervasyonlari in share row exclusive mode;
  a0 := (select md5(coalesce((select string_agg(md5((to_jsonb(k) - 'ek')::text || (coalesce(k.ek, '{}'::jsonb) - 'renkId' - 'olcuId' - 'kimlikIzi')::text), '' order by k.id) from public.siparis_kalemleri k), '') || coalesce((select string_agg(md5((to_jsonb(u) - 'ek' - 'surum')::text || (coalesce(u.ek, '{}'::jsonb) - 'renkId' - 'olcuIdleri' - 'kimlikIzi')::text), '' order by u.id) from public.uretim u), '') || coalesce((select string_agg(md5((to_jsonb(z) - 'renk_id' - 'olcu_id' - 'surum')::text), '' order by z.id) from public.stok_rezervasyonlari z), '')));
  -- Dokunma güncellemesi: tetikleyici boş kimlikleri doldurur. Jetonsuz bağlantıda doğrulama hatası verilmez; çelişkili satır olduğu gibi kalır.
  update public.siparis_kalemleri k set urun_id = k.urun_id where (not public.stk_yer_tutucu_mu(k.renk) and coalesce(k.ek ->> 'renkId', '') = '') or (not public.stk_yer_tutucu_mu(k.beden) and coalesce(k.ek ->> 'olcuId', '') = '');
  get diagnostics n1 = row_count;
  update public.uretim u set urun_id = u.urun_id where (not public.stk_yer_tutucu_mu(u.renk) and coalesce(u.ek ->> 'renkId', '') = '') or jsonb_typeof(u.ek -> 'olcuIdleri') is distinct from 'object';
  get diagnostics n2 = row_count;
  update public.stok_rezervasyonlari z set renk_id = z.renk_id where (not public.stk_yer_tutucu_mu(z.renk) and z.renk_id is null) or (not public.stk_yer_tutucu_mu(z.beden) and z.olcu_id is null);
  get diagnostics n3 = row_count;
  a1 := (select md5(coalesce((select string_agg(md5((to_jsonb(k) - 'ek')::text || (coalesce(k.ek, '{}'::jsonb) - 'renkId' - 'olcuId' - 'kimlikIzi')::text), '' order by k.id) from public.siparis_kalemleri k), '') || coalesce((select string_agg(md5((to_jsonb(u) - 'ek' - 'surum')::text || (coalesce(u.ek, '{}'::jsonb) - 'renkId' - 'olcuIdleri' - 'kimlikIzi')::text), '' order by u.id) from public.uretim u), '') || coalesce((select string_agg(md5((to_jsonb(z) - 'renk_id' - 'olcu_id' - 'surum')::text), '' order by z.id) from public.stok_rezervasyonlari z), '')));
  if a0 is distinct from a1 then raise exception 'Doğrulama tutmadı: kimlik dışındaki alanlar değişti. Tamamı geri alındı.'; end if;
  raise notice 'Dokunulan satır: sipariş kalemi %, üretim %, rezervasyon %', n1, n2, n3;
end $$;
with o as (
  select 'sipariş kalemi' as tablo, 'renk' as alan, count(*) filter (where not public.stk_yer_tutucu_mu(k.renk)) as adli, count(*) filter (where not public.stk_yer_tutucu_mu(k.renk) and coalesce(k.ek ->> 'renkId', '') <> '') as kimlikli,
         count(*) filter (where not public.stk_yer_tutucu_mu(k.renk) and coalesce(k.ek ->> 'renkId', '') = '' and public.s_coz('renk', k.urun_id::text, k.renk) is not null) as doldurulabilir,
         count(*) filter (where coalesce(k.ek ->> 'renkId', '') <> '' and not exists (select 1 from public.stk_renk r where r.id = k.ek ->> 'renkId' and public.stk_nrm(r.ad) = public.stk_nrm(k.renk))) as celiskili from public.siparis_kalemleri k
  union all select 'sipariş kalemi', 'ölçü', count(*) filter (where not public.stk_yer_tutucu_mu(k.beden)), count(*) filter (where not public.stk_yer_tutucu_mu(k.beden) and coalesce(k.ek ->> 'olcuId', '') <> ''),
         count(*) filter (where not public.stk_yer_tutucu_mu(k.beden) and coalesce(k.ek ->> 'olcuId', '') = '' and public.s_coz('olcu', k.urun_id::text, k.beden) is not null),
         count(*) filter (where coalesce(k.ek ->> 'olcuId', '') <> '' and not exists (select 1 from public.stk_olcu r where r.id = k.ek ->> 'olcuId' and public.stk_nrm(r.ad) = public.stk_nrm(k.beden))) from public.siparis_kalemleri k
  union all select 'üretim', 'renk', count(*) filter (where not public.stk_yer_tutucu_mu(u.renk)), count(*) filter (where not public.stk_yer_tutucu_mu(u.renk) and coalesce(u.ek ->> 'renkId', '') <> ''),
         count(*) filter (where not public.stk_yer_tutucu_mu(u.renk) and coalesce(u.ek ->> 'renkId', '') = '' and public.s_coz('renk', u.urun_id::text, u.renk) is not null),
         count(*) filter (where coalesce(u.ek ->> 'renkId', '') <> '' and not exists (select 1 from public.stk_renk r where r.id = u.ek ->> 'renkId' and public.stk_nrm(r.ad) = public.stk_nrm(u.renk))) from public.uretim u
  union all select 'üretim', 'ölçü (beden başına)', count(*), count(*) filter (where coalesce(u.ek -> 'olcuIdleri' ->> (x ->> 'beden'), '') <> ''),
         count(*) filter (where coalesce(u.ek -> 'olcuIdleri' ->> (x ->> 'beden'), '') = '' and public.s_coz('olcu', u.urun_id::text, x ->> 'beden') is not null),
         count(*) filter (where coalesce(u.ek -> 'olcuIdleri' ->> (x ->> 'beden'), '') <> '' and not exists (select 1 from public.stk_olcu r where r.id = u.ek -> 'olcuIdleri' ->> (x ->> 'beden') and public.stk_nrm(r.ad) = public.stk_nrm(x ->> 'beden')))
    from public.uretim u, jsonb_array_elements(case when jsonb_typeof(u.beden_miktarlari) = 'array' then u.beden_miktarlari else '[]'::jsonb end) x where not public.stk_yer_tutucu_mu(x ->> 'beden')
  union all select 'rezervasyon', 'renk', count(*) filter (where not public.stk_yer_tutucu_mu(z.renk)), count(*) filter (where not public.stk_yer_tutucu_mu(z.renk) and z.renk_id is not null),
         count(*) filter (where not public.stk_yer_tutucu_mu(z.renk) and z.renk_id is null and public.s_coz('renk', z.urun_id::text, z.renk) is not null),
         count(*) filter (where z.renk_id is not null and not exists (select 1 from public.stk_renk r where r.id = z.renk_id and public.stk_nrm(r.ad) = public.stk_nrm(z.renk))) from public.stok_rezervasyonlari z
  union all select 'rezervasyon', 'ölçü', count(*) filter (where not public.stk_yer_tutucu_mu(z.beden)), count(*) filter (where not public.stk_yer_tutucu_mu(z.beden) and z.olcu_id is not null),
         count(*) filter (where not public.stk_yer_tutucu_mu(z.beden) and z.olcu_id is null and public.s_coz('olcu', z.urun_id::text, z.beden) is not null),
         count(*) filter (where z.olcu_id is not null and not exists (select 1 from public.stk_olcu r where r.id = z.olcu_id and public.stk_nrm(r.ad) = public.stk_nrm(z.beden))) from public.stok_rezervasyonlari z
)
select 0 as no, 'Paket S' as tablo, 'kurulum' as alan, (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('s_bag', 's_coz', 's_kimlik', 's_kimlik_koru'))::text || ' fonksiyon · '
       || (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'tanim_kimlik_koru')::text || ' tetikleyici' as durum,
       case when (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('s_bag', 's_coz', 's_kimlik', 's_kimlik_koru')) = 4
             and (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'tanim_kimlik_koru') = 3 then 'KURULU' else 'EKSİK' end as sonuc
union all select row_number() over ()::int, o.tablo, o.alan, 'adı olan ' || o.adli || ' · kimlikli ' || o.kimlikli || ' · doldurulabilir ' || o.doldurulabilir || ' · belirsiz (boş kalır) ' || (o.adli - o.kimlikli - o.doldurulabilir) || ' · ad–kimlik çelişkili ' || o.celiskili,
       case when o.celiskili > 0 then 'ÇELİŞKİ VAR' when o.adli = o.kimlikli then 'tamamı kimlikli' else 'eksik var' end from o
order by 1;
