-- =====================================================================================================================
--  84-canli-recete-olcu-kimliksiz-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz. Paket R GEREKTİRMEZ (30 Kasım; 83'ün tamamlayıcısı).
--  Gerekenler canlıda kurulu: stk_nrm, stk_yer_tutucu_mu (Paket Ö / Y), stk_olcu, stk_renk, stk_varyant.
--  A · RENK KİMLİĞİ TAŞIMAYAN HER SATIR, doğrudan: satır kimliği, renk adı, `renkId` alanının HAM hâli (anahtar yok / null / boş metin /
--      değer) ve adın yer tutucu olup olmadığı. (83 yalnız sınıf sayısı verir; yer tutucu satırları listelemez.)
--  B · HAMMADDE ÖLÇÜSÜ (beden / olcuId) — 83 bu tarafı KAPSAMAZ. Paket R'nin satır kuralıyla aynı sınıflar: yer tutucu; kimlik boşsa adın
--      hammaddenin varyantlarında tek / hiç / birden çok kayda çıkması; kimlik doluysa kayıtsız, adla çelişkili, pasif, varyantta yok, ölçü
--      grubu (Beden / Boyut) hammaddenin ölçü tipine uymuyor (KR062), tamam. Sorunlu her satır tek tek listelenir.
--  Sonuç "veri doğru" demek değildir: yalnız kimlik / ad / kayıt / varyant tutarlılığına bakar; miktarın, hammadde seçiminin ya da
--  prosesin işletme açısından doğruluğunu sınamaz. Ürün ve hammadde adları sizin verinizdir; paylaşmadan önce bakın.
--  SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with s as (
  select u.id as urun_id, u.ad as urun_ad, o.ord, o.x
    from public.urunler u
    cross join lateral jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality o(x, ord)
),
r as (
  select s.*, nullif(btrim(coalesce(s.x ->> 'id', '')), '') as sid,
         nullif(btrim(coalesce(s.x ->> 'hammaddeUrunId', '')), '') as hid,
         (select u.ad from public.urunler u where u.id = s.x ->> 'hammaddeUrunId') as hammadde_ad,
         (select coalesce(nullif(btrim(u.olcu_tipi), ''), 'Beden') from public.urunler u where u.id = s.x ->> 'hammaddeUrunId') as h_tip,
         s.x ->> 'renk' as rad,
         case when not (s.x ? 'renkId') then 'anahtar yok' when jsonb_typeof(s.x -> 'renkId') = 'null' then 'null'
              when btrim(coalesce(s.x ->> 'renkId', '')) = '' then 'boş metin' else 'değer: ' || (s.x ->> 'renkId') end as rid_ham,
         nullif(btrim(coalesce(s.x ->> 'renkId', '')), '') as rid,
         s.x ->> 'beden' as oad, nullif(btrim(coalesce(s.x ->> 'olcuId', '')), '') as oid_,
         case when not (s.x ? 'olcuId') then 'anahtar yok' when jsonb_typeof(s.x -> 'olcuId') = 'null' then 'null'
              when btrim(coalesce(s.x ->> 'olcuId', '')) = '' then 'boş metin' else 'değer: ' || (s.x ->> 'olcuId') end as oid_ham
    from s
),
o as (
  select r.*,
         public.stk_yer_tutucu_mu(r.oad) as o_yt,
         (select k.ad from public.stk_olcu k where k.id = r.oid_) as k_ad,
         (select k.tur from public.stk_olcu k where k.id = r.oid_) as k_tur,
         (select k.aktif from public.stk_olcu k where k.id = r.oid_) as k_aktif,
         exists (select 1 from public.stk_varyant v where v.urun_id = r.hid and v.olcu_id = r.oid_) as o_bag,
         (select count(distinct v.olcu_id) from public.stk_varyant v join public.stk_olcu k on k.id = v.olcu_id
           where v.urun_id = r.hid and public.stk_nrm(k.ad) = public.stk_nrm(r.oad)) as o_aday
    from r
),
c as (
  select o.*,
    case when o.hid is null or o.hammadde_ad is null then 'Ö0 hammadde kaydı yok'
         when o.o_yt then 'Ö1 ölçü yer tutucu (Standart / boş) — kimlik yok sayılır'
         when o.oid_ is null and o.o_aday = 1 then 'Ö2 ölçü kimliği BOŞ · ad hammaddenin varyantlarında tek kayda çıkıyor'
         when o.oid_ is null and o.o_aday = 0 then 'Ö3 ölçü kimliği BOŞ · ad hammaddenin varyantlarında YOK'
         when o.oid_ is null then 'Ö4 ölçü kimliği BOŞ · ad birden çok kayda çıkıyor (belirsiz)'
         when o.k_ad is null then 'Ö5 ölçü kimliği KAYITSIZ'
         when public.stk_nrm(o.k_ad) is distinct from public.stk_nrm(o.oad) then 'Ö6 ölçü adı ile kimliğin adı ÇELİŞKİLİ'
         when not o.k_aktif then 'Ö7 ölçü kimliği PASİF kayıtta'
         when o.h_tip in ('Beden', 'Boyut') and o.k_tur in ('Beden', 'Boyut') and o.k_tur <> o.h_tip then 'Ö8 ölçü grubu hammaddenin ölçü tipine uymuyor (KR062)'
         when not o.o_bag then 'Ö9 ölçü kimliği hammaddenin varyantlarında YOK'
         else 'Ö10 tamam' end as o_sinif
    from o
)
select 'A · renk kimliği yok' as bolum, 1 as no, 'renk kimliği taşımayan satır (toplam / adı yer tutucu / adı gerçek renk)' as kontrol,
       (select count(*) from c where rid is null)::text || ' / ' || (select count(*) from c where rid is null and public.stk_yer_tutucu_mu(rad))::text
       || ' / ' || (select count(*) from c where rid is null and not public.stk_yer_tutucu_mu(rad))::text as durum
union all select 'A · renk kimliği yok', 10 + (row_number() over (order by urun_ad, ord))::int,
       coalesce(urun_ad, urun_id) || ' · satır ' || coalesce(sid, '(kimliksiz #' || ord || ')'),
       'hammadde ' || coalesce(hammadde_ad, hid, '?') || ' · renk "' || coalesce(rad, '') || '" · renkId alanı: ' || rid_ham
       || ' · ad yer tutucu mu: ' || case when public.stk_yer_tutucu_mu(rad) then 'EVET (kimlik gerekmez, yok sayılır)' else 'HAYIR (gerçek renk adı)' end
       || ' · ölçü "' || coalesce(oad, '') || '" olcuId alanı: ' || oid_ham
  from c where rid is null
union all select 'B · hammadde ölçüsü', 200, 'ölçü kimliği (olcuId) dolu satır / toplam', (select count(*) from c where oid_ is not null)::text || ' / ' || (select count(*) from c)::text
union all select 'B · hammadde ölçüsü', 201, 'hammadde ölçüsü sınıfları', coalesce((select string_agg(o_sinif || ': ' || n, ' · ' order by o_sinif) from (select o_sinif, count(*) n from c group by 1) z), '-')
union all select 'B · hammadde ölçüsü', 201 + (row_number() over (order by urun_ad, ord))::int,
       coalesce(urun_ad, urun_id) || ' · satır ' || coalesce(sid, '(kimliksiz #' || ord || ')'),
       'hammadde ' || coalesce(hammadde_ad, hid, '?') || ' (ölçü tipi ' || coalesce(h_tip, '?') || ') · ölçü "' || coalesce(oad, '') || '" olcuId alanı: ' || oid_ham
       || coalesce(' (kayıt adı "' || k_ad || '", grubu ' || coalesce(k_tur, '?') || ')', '') || ' → ' || o_sinif
  from c where o_sinif not like 'Ö1 %' and o_sinif not like 'Ö10 %'
order by 2;
