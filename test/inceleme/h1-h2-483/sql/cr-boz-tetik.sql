create or replace function public.rez_fis_iptal_tetik() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  z record;
  v_cur numeric; v_miktar numeric; v_hedef numeric;
begin
  if not (new.iptal and not coalesce(old.iptal, false)) then return null; end if;
  perform 1 from public.stok_rezervasyonlari s
   where s.id::text in (select rez_id from public.rez_tuketim_iz where fis_id = new.id and yon = 'kes' and not geri_alindi)
   order by s.id for update;
  perform set_config('rez.kapi', 'acik', true);
  for z in select * from public.rez_tuketim_iz where fis_id = new.id and yon = 'kes' and not geri_alindi order by rez_id, id loop
    select coalesce(s.tuketilen, 0), coalesce(s.miktar, 0) into v_cur, v_miktar from public.stok_rezervasyonlari s where s.id::text = z.rez_id;
    if found then
      v_hedef := round(least(greatest(v_cur - z.artis, 0), v_miktar), 6);
      if abs(v_hedef - v_cur) >= 0.000001 then
        update public.stok_rezervasyonlari set tuketilen = v_hedef where id::text = z.rez_id;
      end if;
      insert into public.rez_tuketim_iz (fis_id, rez_id, yon, artis, once, sonra) values (new.id, z.rez_id, 'iptal', v_hedef - v_cur, v_cur, v_hedef);
    end if;
    update public.rez_tuketim_iz set geri_alindi = true where id = z.id;
  end loop;
  perform set_config('rez.kapi', '', true);
  return null; 
end $$;
