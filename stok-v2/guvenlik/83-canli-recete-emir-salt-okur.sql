-- =====================================================================================================================
--  83-canli-recete-emir-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz. Paket R GEREKTİRMEZ (Paket R geri alındıktan sonra, 30 Kasım).
--  Gerekenler canlıda kurulu: stk_nrm, stk_yer_tutucu_mu (Paket Ö / Y), stk_renk, stk_olcu, stk_varyant.
--  AMAÇ: reçete satırlarının ve üretim emirlerinin kimlik durumunu TEK TEK sınıflamak. 78-r-durum'un 7. satırı (0 / 0 / 0) YALNIZ renk
--  kimliği DOLU satırlarda ad–kimlik çelişkisini, kayıtsız kimliği ve pasif rengi sayar; kimliği boş satırları, kimliğin hammaddenin
--  varyantlarında olup olmadığını, mamul rengi / bedeni tarafını, satır kimliği tekrarını, proses ve miktarı sınamaz. "Doğru veri" demek değildir.
--  ÇIKTI: bölüm · no · kontrol · durum. Önce sayımlar, sonra sorun görülen her reçete satırı (ürün adı, satır, hammadde, ad, kimlik), sonra
--  her üretim emri. Ürün ve hammadde adları sizin verinizdir; sonucu paylaşmadan önce bakın.
--  SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with s as (
  select u.id as urun_id, u.ad as urun_ad, o.ord, o.x
    from public.urunler u
    cross join lateral jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality o(x, ord)
),
r as (
  select s.urun_id, s.urun_ad, s.ord, s.x,
         nullif(btrim(coalesce(s.x ->> 'id', '')), '') as sid,
         nullif(btrim(coalesce(s.x ->> 'hammaddeUrunId', '')), '') as hid,
         s.x ->> 'renk' as rad, nullif(btrim(coalesce(s.x ->> 'renkId', '')), '') as rid,
         s.x ->> 'mamulRenk' as mrad, nullif(btrim(coalesce(s.x ->> 'mamulRenkId', '')), '') as mrid,
         s.x ->> 'mamulBeden' as mbad, nullif(btrim(coalesce(s.x ->> 'mamulOlcuId', '')), '') as moid,
         nullif(btrim(coalesce(s.x ->> 'proses', '')), '') as proses,
         case when jsonb_typeof(s.x -> 'miktar') = 'number' then (s.x ->> 'miktar')::numeric
              when btrim(coalesce(s.x ->> 'miktar', '')) ~ '^-?[0-9]+([.][0-9]+)?\Z' then btrim(s.x ->> 'miktar')::numeric end as miktar
    from s
),
h as (
  select r.*,
         (select u.ad from public.urunler u where u.id = r.hid) as hammadde_ad,
         public.stk_yer_tutucu_mu(r.rad) as r_yt,
         (select k.ad from public.stk_renk k where k.id = r.rid) as k_ad,
         (select k.aktif from public.stk_renk k where k.id = r.rid) as k_aktif,
         exists (select 1 from public.stk_varyant v where v.urun_id = r.hid and v.renk_id = r.rid) as r_bag,
         (select count(distinct v.renk_id) from public.stk_varyant v join public.stk_renk k on k.id = v.renk_id
           where v.urun_id = r.hid and public.stk_nrm(k.ad) = public.stk_nrm(r.rad)) as r_aday,
         public.stk_yer_tutucu_mu(r.mrad) as m_yt,
         (select count(distinct v.renk_id) from public.stk_varyant v join public.stk_renk k on k.id = v.renk_id
           where v.urun_id = r.urun_id and public.stk_nrm(k.ad) = public.stk_nrm(r.mrad)) as m_aday,
         btrim(coalesce(r.mbad, '')) = 'Tüm Bedenler' as mb_tum, public.stk_yer_tutucu_mu(r.mbad) as mb_yt,
         (select count(distinct v.olcu_id) from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id
           where v.urun_id = r.urun_id and public.stk_nrm(o.ad) = public.stk_nrm(r.mbad)) as mb_aday,
         (select count(*) from r r2 where r2.urun_id = r.urun_id and r2.sid = r.sid) as sid_tekrar
    from r
),
c as (
  select h.*,
    case when h.hid is null or h.hammadde_ad is null then 'H0 hammadde kaydı yok'
         when h.r_yt then 'H1 renk yer tutucu (Standart / boş) — kimlik yok sayılır'
         when h.rid is null and h.r_aday = 1 then 'H2 renk kimliği BOŞ · ad hammaddenin varyantlarında tek kayda çıkıyor'
         when h.rid is null and h.r_aday = 0 then 'H3 renk kimliği BOŞ · ad hammaddenin varyantlarında YOK'
         when h.rid is null then 'H4 renk kimliği BOŞ · ad birden çok kayda çıkıyor (belirsiz)'
         when h.k_ad is null then 'H5 renk kimliği KAYITSIZ'
         when public.stk_nrm(h.k_ad) is distinct from public.stk_nrm(h.rad) then 'H6 renk adı ile kimliğin adı ÇELİŞKİLİ'
         when not h.k_aktif then 'H7 renk kimliği PASİF kayıtta'
         when not h.r_bag then 'H8 renk kimliği hammaddenin varyantlarında YOK'
         else 'H9 tamam' end as r_sinif,
    case when h.m_yt then 'M1 mamul rengi yer tutucu'
         when h.mrid is not null then 'M2 mamul rengi kimliği DOLU (beklenmiyor: canlıda hiç yoktu)'
         when h.m_aday = 1 then 'M3 mamul rengi adı mamulün varyantlarında tek kayıt'
         when h.m_aday = 0 then 'M4 mamul rengi adı mamulün varyantlarında YOK'
         else 'M5 mamul rengi adı birden çok kayda çıkıyor' end as m_sinif,
    case when h.mb_tum then 'B1 Tüm Bedenler'
         when h.mb_yt then 'B2 mamul bedeni yer tutucu'
         when h.moid is not null then 'B3 mamul bedeni kimliği DOLU (beklenmiyor)'
         when h.mb_aday = 1 then 'B4 mamul bedeni adı mamulün varyantlarında tek kayıt'
         when h.mb_aday = 0 then 'B5 mamul bedeni adı mamulün varyantlarında YOK'
         else 'B6 mamul bedeni adı birden çok kayda çıkıyor' end as b_sinif
    from h
),
e as (
  select u.id, u.siparis_no, u.urun_id, (select p.ad from public.urunler p where p.id = u.urun_id) as urun_ad, u.renk,
         coalesce(u.stoga_eklendi_mi, false) as bitti, coalesce(u.asama, '') as asama,
         case when jsonb_typeof(u.ek) = 'object' then u.ek else '{}'::jsonb end as ek,
         case when jsonb_typeof(u.beden_miktarlari) = 'array' then u.beden_miktarlari else '[]'::jsonb end as bm,
         (select count(*) from public.uretim_atamalari a where a.uretim_id = u.id) as atama,
         (select count(*) from public.uretim_atamalari a where a.uretim_id = u.id and coalesce(a.tamamlandi_mi, false)) as teslim,
         u.olusturuldu
    from public.uretim u
)
select 'A · reçete' as bolum, 1 as no, 'reçete satırı / reçeteli ürün' as kontrol,
       (select count(*) from c)::text || ' satır · ' || (select count(distinct urun_id) from c)::text || ' ürün' as durum
union all select 'A · reçete', 2, 'hammadde rengi sınıfları', coalesce((select string_agg(r_sinif || ': ' || n, ' · ' order by r_sinif) from (select r_sinif, count(*) n from c group by 1) z), '-')
union all select 'A · reçete', 3, 'mamul rengi sınıfları', coalesce((select string_agg(m_sinif || ': ' || n, ' · ' order by m_sinif) from (select m_sinif, count(*) n from c group by 1) z), '-')
union all select 'A · reçete', 4, 'mamul bedeni sınıfları', coalesce((select string_agg(b_sinif || ': ' || n, ' · ' order by b_sinif) from (select b_sinif, count(*) n from c group by 1) z), '-')
union all select 'A · reçete', 5, 'satır kimliği: boş / aynı reçetede tekrarlı',
       (select count(*) from c where sid is null)::text || ' / ' || (select count(*) from c where sid is not null and sid_tekrar > 1)::text
union all select 'A · reçete', 6, 'proses boş / miktar boş, sayı değil ya da ≤ 0',
       (select count(*) from c where proses is null)::text || ' / ' || (select count(*) from c where miktar is null or miktar <= 0)::text
union all select 'B · sorunlu satır', 100 + (row_number() over (order by urun_ad, ord))::int,
       coalesce(urun_ad, urun_id) || ' · satır ' || coalesce(sid, '(kimliksiz #' || ord || ')'),
       'hammadde ' || coalesce(hammadde_ad, hid, '?') || ' · renk "' || coalesce(rad, '') || '" kimlik ' || coalesce(rid, '—')
         || coalesce(' (kayıt adı "' || k_ad || '")', '') || ' · model ' || coalesce(mrad, '?') || ' / ' || coalesce(mbad, '?')
         || ' · proses ' || coalesce(proses, '—') || ' · miktar ' || coalesce(miktar::text, '—') || ' → ' || r_sinif
         || case when m_sinif not like 'M1%' and m_sinif not like 'M3%' then ' · ' || m_sinif else '' end
         || case when b_sinif not like 'B1%' and b_sinif not like 'B2%' and b_sinif not like 'B4%' then ' · ' || b_sinif else '' end
         || case when sid is not null and sid_tekrar > 1 then ' · satır kimliği tekrarlı' else '' end
  from c
 where r_sinif not like 'H1%' and r_sinif not like 'H9%'
    or (m_sinif not like 'M1%' and m_sinif not like 'M3%')
    or (b_sinif not like 'B1%' and b_sinif not like 'B2%' and b_sinif not like 'B4%')
    or sid is null or sid_tekrar > 1 or proses is null or miktar is null or miktar <= 0
union all select 'C · üretim emri', 500, 'üretim emri (toplam / açık)',
       (select count(*) from e)::text || ' / ' || (select count(*) from e where not bitti and asama not in ('İptal', 'Tamamlandı'))::text
union all select 'C · üretim emri', 500 + (row_number() over (order by e.olusturuldu nulls last, e.id))::int,
       coalesce(e.siparis_no, e.id) || ' · ' || coalesce(e.urun_ad, e.urun_id, '?'),
       'renk "' || coalesce(e.renk, '') || '" kimlik ' || coalesce(nullif(e.ek ->> 'renkId', ''), '—')
         || coalesce(' (kayıt adı "' || (select k.ad from public.stk_renk k where k.id = e.ek ->> 'renkId') || '")', '')
         || case when public.stk_yer_tutucu_mu(e.renk) then ' · renk yer tutucu'
                 when nullif(e.ek ->> 'renkId', '') is null then ' · RENK KİMLİĞİ YOK'
                 when not exists (select 1 from public.stk_renk k where k.id = e.ek ->> 'renkId') then ' · RENK KİMLİĞİ KAYITSIZ'
                 when public.stk_nrm((select k.ad from public.stk_renk k where k.id = e.ek ->> 'renkId')) is distinct from public.stk_nrm(e.renk) then ' · RENK ADI / KİMLİK ÇELİŞKİLİ'
                 when not exists (select 1 from public.stk_varyant v where v.urun_id = e.urun_id and v.renk_id = e.ek ->> 'renkId') then ' · renk kimliği mamulün varyantlarında YOK'
                 else ' · renk tamam' end
         || ' · bedenler: ' || coalesce((select string_agg(coalesce(b ->> 'beden', '?') || '×' || coalesce(b ->> 'miktar', '?') || ' '
              || case when public.stk_yer_tutucu_mu(b ->> 'beden') then '(yer tutucu)'
                      when nullif(e.ek -> 'olcuIdleri' ->> (b ->> 'beden'), '') is null then '(KİMLİK YOK)'
                      when not exists (select 1 from public.stk_olcu o where o.id = e.ek -> 'olcuIdleri' ->> (b ->> 'beden')) then '(KİMLİK KAYITSIZ)'
                      when public.stk_nrm((select o.ad from public.stk_olcu o where o.id = e.ek -> 'olcuIdleri' ->> (b ->> 'beden'))) is distinct from public.stk_nrm(b ->> 'beden') then '(AD / KİMLİK ÇELİŞKİLİ)'
                      when not exists (select 1 from public.stk_varyant v where v.urun_id = e.urun_id and v.olcu_id = e.ek -> 'olcuIdleri' ->> (b ->> 'beden')) then '(mamul varyantında yok)'
                      else '(tamam)' end, ', ') from jsonb_array_elements(e.bm) b), '—')
         || ' · iş ' || e.atama || ' (teslim ' || e.teslim || ') · ' || case when e.bitti then 'stoğa eklendi' else 'açık' end || ' · aşama ' || coalesce(nullif(e.asama, ''), '—')
  from e
order by 2;
