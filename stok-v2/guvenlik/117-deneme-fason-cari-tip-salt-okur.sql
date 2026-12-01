-- =====================================================================================================================
--  117-deneme-fason-cari-tip-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz (1 Aralık).
--  Soru: 10003'ün Kesim ataması (atama-mx55rdqs-zk4f) "Deneme Fason"a verildi, ama 114'ün P bölümü işçiliği KESİMHANE tahakkuku
--  gösteriyor → kod bu personeli fasoncu saymıyor (015 iscilikBolumu: alt tip TAM OLARAK "Fasoncu" olmalı). Carinin kaydı ne diyor?
--  Cari, atamadaki personel KİMLİĞİYLE bulunur (adla değil). Karşılaştırma için alt tipi "Fasoncu" olan bütün cariler ve Tanımlar'daki
--  cari tipleri de listelenir. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
select 1 as sira, 'atamadaki personel' as bolum,
       concat_ws(' · ', 'cari ' || c.id, 'unvan ' || c.unvan, 'tip ' || coalesce(c.tip, '-'),
                 'alt tip ' || coalesce('"' || (c.ek ->> 'altTip') || '"', 'YOK'), 'bağlı prosesler ' || coalesce(c.bagli_prosesler::text, '-'),
                 'para ' || coalesce(c.para_birimi, '-'), 'pasif ' || coalesce(c.pasif::text, '-')) as satir
  from public.uretim_atamalari a join public.cariler c on c.id = a.personel_id where a.id = 'atama-mx55rdqs-zk4f'
union all
select 2, 'alt tipi Fasoncu olan cari',
       concat_ws(' · ', 'cari ' || c.id, 'unvan ' || c.unvan, 'tip ' || coalesce(c.tip, '-'), 'bağlı prosesler ' || coalesce(c.bagli_prosesler::text, '-'))
  from public.cariler c where c.ek ->> 'altTip' = 'Fasoncu'
union all
select 3, 'Tanımlar · cari tipleri', coalesce(t.veri -> 'cariTipleri', '"tanımsız (varsayılan: Fasoncu = Personel gibi)"'::jsonb)::text
  from public.tanimlar t where t.id = 'tekil'
order by 1, 3;
