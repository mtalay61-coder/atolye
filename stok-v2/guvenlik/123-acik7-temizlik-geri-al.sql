-- =====================================================================================================================
--  123-acik7-temizlik-geri-al.sql — CANLIYA YAZAR (2 Aralık). Yalnız 123-acik7-temizlik-uygula.sql GERİ alınmak istenirse, AYRI ONAYLA.
--  İki satırın renk kimliğini eski değerine (renk-mw7p2114-l7k6) geri koyar. Başka hiçbir alan / satır / ürün değişmez.
--  ŞİMDİKİ DEĞER DENETİMİ: her satır tam bir üründe, mamul rengi ve ad ("Standart") aynı, renk kimliği YOK olmalı (temizlik sonrası hâl).
--  Biri tutmazsa HİÇBİR ŞEY yazılmaz (hata). İkinci kez çalıştırılırsa kimlik zaten dolu → hata, değişiklik yok.
--  SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
do $$
declare
  h record; u record; e jsonb; n int;
begin
  for h in select * from (values
      ('recete-mx57c41f-kqkg', '1047 - BEJ NAPA', 'renk-mw7p2114-l7k6'),
      ('recete-mx57jlzr-bk39', '1069 - Haki Napa', 'renk-mw7p2114-l7k6')) v(satir, mamul, eski_kimlik)
  loop
    select count(*) into n from public.urunler p
     where exists (select 1 from jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) x where x ->> 'id' = h.satir);
    if n <> 1 then raise exception 'AÇIK-7 geri alma: % satırı % üründe bulundu (tam 1 olmalı) — hiçbir şey yazılmadı', h.satir, n; end if;
    select p.id, p.recete into u from public.urunler p
     where exists (select 1 from jsonb_array_elements(p.recete) x where x ->> 'id' = h.satir) for update;
    select x into e from jsonb_array_elements(u.recete) x where x ->> 'id' = h.satir;
    if e ->> 'mamulRenk' is distinct from h.mamul or not public.stk_yer_tutucu_mu(e ->> 'renk') then
      raise exception 'AÇIK-7 geri alma: % satırının mamul / hammadde rengi değişmiş ("%" / "%") — hiçbir şey yazılmadı', h.satir, e ->> 'mamulRenk', e ->> 'renk'; end if;
    if nullif(e ->> 'renkId', '') is not null then
      raise exception 'AÇIK-7 geri alma: % satırının renk kimliği dolu (%) — temizlik uygulanmamış ya da satır değişmiş; hiçbir şey yazılmadı', h.satir, e ->> 'renkId'; end if;
    update public.urunler p
       set recete = (select jsonb_agg(case when x ->> 'id' = h.satir then x || jsonb_build_object('renkId', h.eski_kimlik) else x end order by o) from jsonb_array_elements(p.recete) with ordinality t(x, o))
     where p.id = u.id;
    raise notice 'AÇIK-7 geri alma: % (%) · ürün % · renk kimliği % geri kondu', h.satir, h.mamul, u.id, h.eski_kimlik;
  end loop;
end $$;
select x ->> 'id' as satir, x ->> 'mamulRenk' as mamul, x ->> 'renk' as renk, coalesce(x ->> 'renkId', 'YOK') as renk_kimligi, p.surum
  from public.urunler p cross join lateral jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) x
 where x ->> 'id' in ('recete-mx57c41f-kqkg', 'recete-mx57jlzr-bk39') order by 1;
