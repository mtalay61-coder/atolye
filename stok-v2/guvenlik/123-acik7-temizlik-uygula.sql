-- =====================================================================================================================
--  123-acik7-temizlik-uygula.sql — CANLIYA YAZAR (2 Aralık). AYRI KULLANICI ONAYI OLMADAN ÇALIŞTIRILMAZ.
--  AÇIK-7 temizliği: YALNIZ aşağıdaki iki reçete satırının çelişkili renk kimliği (`renkId`) silinir. Başka hiçbir alan, satır, ürün değişmez.
--    recete-mx57c41f-kqkg · Deneme Ürün · 1047 - BEJ NAPA · DENEME HAMMADDE · ad "Standart" · kimlik renk-mw7p2114-l7k6 (Bej)
--    recete-mx57jlzr-bk39 · Deneme Ürün · 1069 - Haki Napa · DENEME HAMMADDE · ad "Standart" · kimlik renk-mw7p2114-l7k6 (Bej)
--  Neden güvenli: sunucu (Paket R) adı yer tutucu olan alanın kimliğini tüketimde ZATEN yok sayıyor (tüketim renksiz varyanta) — silmek tüketimi
--  değiştirmez; yalnız kaydın söylediğini adla tutarlı yapar. Tanımlar'daki gerçek "Standart" kaydına bağlı 89 satır KAPSAM DIŞI (kullanıcı kararı).
--  ESKİ DEĞER DENETİMİ: her satır için (1) tam bir üründe bulunmalı, (2) mamul rengi, (3) ad "Standart" (yer tutucu), (4) kimlik tam olarak
--  renk-mw7p2114-l7k6, (5) o kimliğin kaydı adı yer tutucu OLMAYAN gerçek bir renk (çelişki) olmalı. Biri tutmazsa HİÇBİR ŞEY yazılmaz (hata).
--  İkinci kez çalıştırılırsa (4) tutmaz → hata, değişiklik yok. Geri alma: 123-acik7-temizlik-geri-al.sql.
--  Ürün satırı güncellenince sürüm / değişiklik izi tetikleyicileri çalışır: açık uygulamalar ürünü yeniden okur.
--  SQL Editor: dosyanın tamamını yapıştırıp bir kez Run. Sonunda durum tablosu görünür.
-- =====================================================================================================================
do $$
declare
  h record; u record; e jsonb; n int; k_ad text;
begin
  for h in select * from (values
      ('recete-mx57c41f-kqkg', '1047 - BEJ NAPA', 'renk-mw7p2114-l7k6'),
      ('recete-mx57jlzr-bk39', '1069 - Haki Napa', 'renk-mw7p2114-l7k6')) v(satir, mamul, eski_kimlik)
  loop
    select count(*) into n from public.urunler p
     where exists (select 1 from jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) x where x ->> 'id' = h.satir);
    if n <> 1 then raise exception 'AÇIK-7 temizlik: % satırı % üründe bulundu (tam 1 olmalı) — hiçbir şey yazılmadı', h.satir, n; end if;
    select p.id, p.recete into u from public.urunler p
     where exists (select 1 from jsonb_array_elements(p.recete) x where x ->> 'id' = h.satir) for update;
    select x into e from jsonb_array_elements(u.recete) x where x ->> 'id' = h.satir;
    if e ->> 'mamulRenk' is distinct from h.mamul then
      raise exception 'AÇIK-7 temizlik: % satırının mamul rengi "%" (beklenen "%") — hiçbir şey yazılmadı', h.satir, e ->> 'mamulRenk', h.mamul; end if;
    if not public.stk_yer_tutucu_mu(e ->> 'renk') then
      raise exception 'AÇIK-7 temizlik: % satırının hammadde rengi "%" (beklenen "Standart") — hiçbir şey yazılmadı', h.satir, e ->> 'renk'; end if;
    if e ->> 'renkId' is distinct from h.eski_kimlik then
      raise exception 'AÇIK-7 temizlik: % satırının renk kimliği % (beklenen %) — zaten temizlenmiş ya da değişmiş; hiçbir şey yazılmadı', h.satir, coalesce(e ->> 'renkId', 'YOK'), h.eski_kimlik; end if;
    select ad into k_ad from public.stk_renk where id = h.eski_kimlik;
    if k_ad is null or public.stk_yer_tutucu_mu(k_ad) then
      raise exception 'AÇIK-7 temizlik: % kimliğinin kaydı "%" — çelişki değil (gerçek Standart kaydı ya da kayıt yok); hiçbir şey yazılmadı', h.eski_kimlik, coalesce(k_ad, 'YOK'); end if;
    update public.urunler p
       set recete = (select jsonb_agg(case when x ->> 'id' = h.satir then x - 'renkId' else x end order by o) from jsonb_array_elements(p.recete) with ordinality t(x, o))
     where p.id = u.id;
    raise notice 'AÇIK-7 temizlik: % (%) · ürün % · renk kimliği % silindi', h.satir, h.mamul, u.id, h.eski_kimlik;
  end loop;
end $$;
select x ->> 'id' as satir, x ->> 'mamulRenk' as mamul, x ->> 'renk' as renk, coalesce(x ->> 'renkId', 'YOK') as renk_kimligi, p.surum
  from public.urunler p cross join lateral jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) x
 where x ->> 'id' in ('recete-mx57c41f-kqkg', 'recete-mx57jlzr-bk39') order by 1;
