-- =====================================================================================================================
--  urun-renk-gorselleri-geri-al.sql — RENK AÇI FOTOĞRAFLARINI KAPAT (urun-renk-gorselleri.sql'in geri alması)
--  SQL Editor: dosyanın TAMAMI, bir kez Run. Do bloğu ya bütünüyle uygulanır ya hiç; son ifade salt okur doğrulama.
-- =====================================================================================================================
--  Tablo SİLİNMEZ: adı `urun_renk_gorselleri_kapali` olur ve authenticated'ın yetkileri kaldırılır. Uygulama (1.744.385) tabloyu
--  bulamaz → kartta ve katalogda "açı fotoğrafları kapalı" yazar; ana renk fotoğrafları ve bütün öteki ekranlar etkilenmez.
--  Fotoğraflar kapalı tabloda durur. Yeniden açmak için (aynı veriyle):
--    alter table public.urun_renk_gorselleri_kapali rename to urun_renk_gorselleri;
--    grant select, insert, update, delete on public.urun_renk_gorselleri to authenticated;
--  Kalıcı silmek ayrı karardır (drop table) — bu dosya yapmaz.
do $$
begin
  if to_regclass('public.urun_renk_gorselleri') is null then
    raise exception 'urun_renk_gorselleri yok (kurulmamış ya da zaten kapatılmış). Hiçbir şey değişmedi.';
  end if;
  if to_regclass('public.urun_renk_gorselleri_kapali') is not null then
    raise exception 'urun_renk_gorselleri_kapali zaten var — önce onu inceleyin. Hiçbir şey değişmedi.';
  end if;
  revoke all on public.urun_renk_gorselleri from authenticated;
  alter table public.urun_renk_gorselleri rename to urun_renk_gorselleri_kapali;
end $$;

select 'açık tablo' as kontrol, case when to_regclass('public.urun_renk_gorselleri') is null then 'yok (doğru)' else 'VAR' end as durum
union all
select 'kapalı tablo satır sayısı', (select count(*)::text from public.urun_renk_gorselleri_kapali)
union all
select 'authenticated yetkisi (kapalı tablo)', count(*)::text
  from information_schema.role_table_grants
 where table_schema = 'public' and table_name = 'urun_renk_gorselleri_kapali' and grantee = 'authenticated';
