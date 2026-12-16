-- M5 GERİ ALMA (YALNIZ YEREL). M5-satis-sevki.sql'in eklediklerini kaldırır, değiştirdiklerini M5 öncesi tanımlarına döndürür.
-- VERİ SİLMEZ: A5 kaydı (SEV fişi, irsaliye, satış kalemi eşlemesi) varsa HİÇBİR ŞEY yapmadan durur — o kayıtlar ancak geri alınarak / ayrı
-- onaylı bir silme planıyla kaldırılabilir. Kalan satış ihtiyaçları (A2'nin stk2_ihtiyac_ac'ı da açabiliyordu) dokunulmadan kalır.
-- Doğrulama: a5-geri-al sınaması (M5 kur → geri al → şema, M5'siz zincirle birebir; bkz. test/temiz-kurulum/a5-geri-al.sh).

begin;

do $$
begin
  if to_regclass('public.stk2_sevk') is null then raise exception 'M5 kurulu değil — geri alma yapılmadı'; end if;
  if exists (select 1 from public.stk2_fis where tur = 'SEV') then
    raise exception 'SEV fişi var — geri alma yapılmadı (veri silinmez)';
  end if;
  if exists (select 1 from public.stk2_kalem_esleme e join public.siparisler s on s.id = e.siparis_id where s.tip = 'Satış') then
    raise exception 'Satış kalemi eşlemesi var — geri alma yapılmadı (veri silinmez)';
  end if;
end $$;

drop view public.stk2_a5_denetim_v;
drop view public.stk2_satis_kalem_v;
drop view public.stk2_sevk_v;
drop view public.stk2_sevk_satir_v;

drop trigger stk2_a5_fis_koru on public.stk2_fis;
drop trigger stk2_a5_siparis_iptal_koru on public.siparisler;
drop function public.stk2_a5_fis_koru();
drop function public.stk2_a5_siparis_iptal_koru();
drop function public.stk2_sevk_bilgi(jsonb);
drop function public.stk2_sevk_yaz(jsonb);
drop function public.stk2_satis_ihtiyac_ac(jsonb);
drop function public.stk2_satis_kalem_esle(jsonb);
drop function public.stk2_a5_esleme_al(text, text);
drop function public.stk2_a5_ihtiyac_esitle(text, public.stk2_kalem_esleme, text);
drop function public.stk2_a5_esleme_yaz(public.siparis_kalemleri, text, text, text, text);
drop function public.stk2_a5_kalem_kimlik_denetle(public.siparis_kalemleri, text, text);

-- stk2_s3_bagla: satış faturası koşulu yalnız CIK'e döner.
do $$
declare
  v_govde text := pg_get_functiondef('public.stk2_s3_bagla(jsonb)'::regprocedure);
  v_yeni text := replace(v_govde, 'h.tur in (''CIK'', ''SEV'') and h.miktar < 0', 'h.tur = ''CIK'' and h.miktar < 0');
begin
  if v_yeni = v_govde then raise exception 'stk2_s3_bagla M5 koşulunu taşımıyor — geri alma yapılmadı'; end if;
  execute v_yeni;
end $$;

-- stk2_ihtiyac_v: sevk_edilen sütunu kaldırılacağı için görünüm yeniden kurulur (bağımlı görünüm yok; erişim aşağıda yeniden verilir).
drop view public.stk2_ihtiyac_v;
create view public.stk2_ihtiyac_v as
  select i.id, i.donem_id, i.sahip_tur, i.sahip_id, i.adim_id, i.varyant_id, i.urun_id, u.ad as urun_ad, r.ad as renk_ad, o.ad as olcu_ad, i.miktar,
    coalesce(t.ayrilan, 0) as ayrilan, coalesce(y.yolda, 0) as yolda,
    greatest(i.miktar - coalesce(t.ayrilan, 0) - coalesce(y.yolda, 0) - coalesce(ub.ustada, 0) - coalesce(uh.kullanilan, 0), 0) as eksik,
    i.iptal
  from public.stk2_ihtiyac i
    join public.stk2_ayar a on a.id = 'tekil' and i.donem_id = a.acik_donem
    left join public.stk_varyant v on v.id = i.varyant_id
    left join public.urunler u on u.id = i.urun_id
    left join public.stk_renk r on r.id = v.renk_id
    left join public.stk_olcu o on o.id = v.olcu_id
    left join (select ihtiyac_id, sum(miktar) ayrilan from public.stk2_tahsis_bakiye group by ihtiyac_id) t on t.ihtiyac_id = i.id
    left join (select ihtiyac_id, sum(miktar) yolda from public.stk2_yolda_bakiye group by ihtiyac_id) y on y.ihtiyac_id = i.id
    left join (select ihtiyac_id, sum(miktar) ustada from public.stk2_usta_bakiye group by ihtiyac_id) ub on ub.ihtiyac_id = i.id
    left join (select ihtiyac_id, -sum(miktar) kullanilan from public.stk2_usta_hareket where not iptal and satir_turu in ('tuketim', 'fire')
               group by ihtiyac_id) uh on uh.ihtiyac_id = i.id;
-- Yeni görünüm varsayılan yetkileri alır (Supabase: anon / authenticated / service_role'e ALL); M5 öncesindeki gibi yalnız authenticated okur.
revoke all on public.stk2_ihtiyac_v from public;
do $$
declare
  r text;
begin
  for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role') loop
    execute format('revoke all on public.stk2_ihtiyac_v from %I', r);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then execute 'grant select on public.stk2_ihtiyac_v to authenticated'; end if;
end $$;

create or replace function public.stk2_a3_ih_toplam(p_ihtiyac text, p_donem text) returns numeric
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select sum(miktar) from public.stk2_tahsis_bakiye where donem_id = p_donem and ihtiyac_id = p_ihtiyac), 0)
       + coalesce((select sum(miktar) from public.stk2_yolda_bakiye where donem_id = p_donem and ihtiyac_id = p_ihtiyac), 0)
       + coalesce((select sum(miktar) from public.stk2_usta_bakiye where donem_id = p_donem and ihtiyac_id = p_ihtiyac), 0)
       + coalesce((select -sum(miktar) from public.stk2_usta_hareket where donem_id = p_donem and ihtiyac_id = p_ihtiyac and not iptal
                   and satir_turu in ('tuketim', 'fire')), 0)
$$;
drop function public.stk2_a5_sevk_edilen(text, text);
drop function public.stk2_a5_kalem_sevk(text, text);

drop table public.stk2_sevk_satir;
drop table public.stk2_sevk;
drop function public.stk2_a5_okur();

drop trigger stk2_a5_ihtiyac_miktar_koru on public.stk2_ihtiyac;
drop function public.stk2_a5_ihtiyac_miktar_koru();
drop trigger stk2_a2_defter_koru on public.stk2_ihtiyac;
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_ihtiyac
  for each row execute function public.stk2_a2_defter_koru('iptal,iptal_zamani');
drop index public.stk2_ihtiyac_satis_tekil;

alter table public.stk2_istek drop constraint stk2_istek_islem_check;
alter table public.stk2_istek add constraint stk2_istek_islem_check
  check (islem in ('fis', 'geri_al', 'tahsis', 'tahsis_transfer', 'yolda', 'esleme', 'kabul', 'kabul_tartim', 'kabul_sayim', 'kabul_onay',
                   'uretim_baslat', 'is_ver', 'teslim_al', 'iade_al', 'aktar', 'malzeme_kapat', 'is_iptal', 'uretim_geri_al', 'eksikle_kapat',
                   'yolda_bayat_coz', 'recete_dogrula', 'hurda_telafi', 'hurda_akibet', 'hurda_durum', 'usta_fason'));
alter table public.stk2_fis drop constraint stk2_fis_tur_check;
alter table public.stk2_fis add constraint stk2_fis_tur_check
  check (tur in ('GIR', 'CIK', 'TRF', 'SAY', 'ACL', 'ACD', 'AYR', 'COZ', 'DEV', 'YOL', 'ALG', 'UST', 'TUK', 'IAD', 'AKT', 'KAP', 'MAM', 'YCZ'));

commit;
