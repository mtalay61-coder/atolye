-- =====================================================================================================================
--  59-v-geri-al.sql — ÜRETİLDİ (stok-v2/guvenlik/59-v-uret.py; ELLE DÜZENLENMEZ).
--  PAKET V — GERİ ALMA (AYRI ONAYLA): tetikleyici ve fonksiyon kalkar. Veriye dokunmaz.
--  Toplu onarımın dokunduğu varyantlarda stok hareketi varsa BAŞLAMAZ (koruma yerinde kalır).
--  SQL Editor: dosyanın TAMAMINI yapıştırıp bir kez Run. İlk ifade (do bloğu) ya bütünüyle uygulanır ya hiç; ikinci ifade salt okur.
-- =====================================================================================================================
do $$
begin
  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then
    raise exception 'Paket V postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;
  end if;
  -- GERİ DÖNÜŞ KOŞULU: toplu onarımın dokunduğu varyantlar kilitlenir (denetim ile işlem arasına yeni hareket GİREMEZ: hareket eklemek
  -- varyant satırına anahtar kilidi ister, bu kilit işlem bitene kadar onu bekletir); birinde stok hareketi varsa geri dönüş BAŞLAMAZ.
  declare kosul_sorun text;
  begin
    perform 1 from public.stk_varyant v where v.id in ('vry-414c381d2808416ba7aec74c6d77680a', 'vry-f1afa0598d2f464baa37f9aca719726b', 'vry-ddd8cbcbbac3438d85252ef99d0282ab', 'vry-93fb8745f97b40de80f665067dc95252', 'vry-749aa48caf9547068e0342bb157bfa06', 'vry-1666208574f949ecb5698881b6a31aed', 'vry-b1fde0f1627748dab6ead09b66146a8f', 'vry-52e47db113c54cb39f60090faf9e55a6') order by v.id for update;
    select string_agg(p.aciklama || ' [' || p.kayit || ']: ' || q.n || ' hareket, net ' || q.net, ' | ') into kosul_sorun
      from (values ('vry-414c381d2808416ba7aec74c6d77680a', 'ASTAR DANA · Kahve varyantı: renk kaydı bağı'), ('vry-f1afa0598d2f464baa37f9aca719726b', 'TABAN ASTARI · 36 varyantı: ölçü kaydı bağı'), ('vry-ddd8cbcbbac3438d85252ef99d0282ab', 'TABAN ASTARI · 37 varyantı: ölçü kaydı bağı'), ('vry-93fb8745f97b40de80f665067dc95252', 'TABAN ASTARI · 38 varyantı: ölçü kaydı bağı'), ('vry-749aa48caf9547068e0342bb157bfa06', 'TABAN ASTARI · 39 varyantı: ölçü kaydı bağı'), ('vry-1666208574f949ecb5698881b6a31aed', 'TABAN ASTARI · 40 varyantı: ölçü kaydı bağı'), ('vry-b1fde0f1627748dab6ead09b66146a8f', 'TABAN ASTARI · 41 varyantı: ölçü kaydı bağı'), ('vry-52e47db113c54cb39f60090faf9e55a6', 'TABAN ASTARI · 42 varyantı: ölçü kaydı bağı')) p(kayit, aciklama)
      join lateral (select count(*) as n, coalesce(sum(h.miktar) filter (where not coalesce(h.iptal, false)), 0) as net from public.stk_hareket h where h.varyant_id = p.kayit) q on true where q.n > 0;
    if kosul_sorun is not null then
      raise exception 'Geri dönüş BAŞLATILMADI — onarılan varyantlarda stok hareketi var; Paket Ö ve Paket V yerinde kalmalı. HİÇBİR ŞEY değişmedi: %', kosul_sorun;
    end if;
  end;
  drop trigger if exists v_ikiz_varyant_koru on public.stk_varyant;
  drop function if exists public.v_ikiz_varyant_koru();
end $$;
with ikiz as (
  select v.urun_id, coalesce(public.stk_nrm(r.ad), '') as ra, coalesce(public.stk_nrm(o.ad), '') as oa, count(*) as n
    from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
   group by 1, 2, 3 having count(*) > 1),
k(no, kontrol, beklenen, bulunan) as (
  select 1, 'koruma fonksiyonu (v_ikiz_varyant_koru)', '1', (select count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'v_ikiz_varyant_koru')
  union all select 2, 'etkin tetikleyici (stk_varyant, kayıt eklenirken)', '1', (select count(*)::text from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'v_ikiz_varyant_koru')
  union all select 3, 'fonksiyon authenticated / anon tarafından doğrudan çağrılamaz', 'evet',
     case when exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'v_ikiz_varyant_koru'
       and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))) then 'HAYIR' else 'evet' end
)
select no, kontrol, beklenen, bulunan, case when bulunan = beklenen then 'tamam' else 'EKSİK' end as durum from k
union all select 90, 'BİLGİ · bugün aynı üründe aynı adla birden çok varyant (paket bunlara dokunmaz)', '', (select count(*)::text || ' ad · ' || coalesce(sum(n), 0)::text || ' varyant' from ikiz), 'bilgi'
union all select 99, 'GENEL', '', '', case when (select bool_and(bulunan = beklenen) from k) then 'KURULU' when (select bool_and(bulunan in ('0', 'evet')) from k) then 'KURULU DEĞİL' else 'YARIM — sonucu gönder' end
order by 1;
