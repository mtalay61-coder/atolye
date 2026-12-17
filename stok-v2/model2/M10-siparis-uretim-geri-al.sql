-- M10 GERİ ALMA (YALNIZ YEREL). Aktif sipariş kökeni varken DURUR (korumalar kalkarsa planlı kalem / emir serbestçe değişir — 174'ün
-- D1'deki boşluğu geri gelir). Köken tablosu satır taşıyorsa (geri alınmış planların izi) tablo KALIR; boşsa kaldırılır.
-- mg__siparis_yazma_denetlenir M7b2b hâline döner.
begin;
do $$
begin
  if to_regclass('public.stk2_uretim_koken') is not null and exists (select 1 from public.stk2_uretim_koken where not iptal) then
    raise exception 'M10 geri alınamaz: aktif sipariş kökeni var (önce planları geri alın) — hiçbir şey değişmedi' using errcode = '55000';
  end if;
end $$;
drop trigger if exists pln_koken_kalem_koru on public.siparis_kalemleri;
drop trigger if exists pln_koken_uretim_koru on public.uretim;
drop trigger if exists pln_koken_siparis_koru on public.siparisler;
drop function if exists public.stk2_teslim_al_ayir(jsonb);
drop function if exists public.siparis_uretim_plan_geri_al(jsonb);
drop function if exists public.siparis_uretim_planla(jsonb);
drop function if exists public.m10_kalem_acik_denetle(jsonb, jsonb, jsonb, text);
drop function if exists public.m10_koken_kalem_koru();
drop function if exists public.m10_koken_uretim_koru();
drop function if exists public.m10_koken_siparis_koru();
drop view if exists public.stk2_uretim_koken_v;
drop function if exists public.m10_okur();
create or replace function public.mg__siparis_yazma_denetlenir()
returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_ctx text;
begin
  if not public.mg__siparis_bayrak() or auth.jwt() is null then return false; end if;
  get diagnostics v_ctx = pg_context;
  return v_ctx !~ 'function (public\.)?(uretim_planla|teklif_siparise_cevir|satinalma_planla)\(jsonb\)';
end $$;
revoke all on function public.mg__siparis_yazma_denetlenir() from public, anon, authenticated;
do $$
begin
  if to_regclass('public.stk2_uretim_koken') is not null and not exists (select 1 from public.stk2_uretim_koken) then
    drop table public.stk2_uretim_koken;
  end if;
  if to_regclass('public.stk2_uretim_koken') is null then
    drop function if exists public.m10_uretim_ad(text);
  else
    raise notice 'stk2_uretim_koken geri alınmış plan izi taşıyor — tablo bırakıldı (m10_uretim_ad da)';
  end if;
end $$;
commit;
