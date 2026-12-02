-- =====================================================================================================================
--  136-verilen-satir-etki-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz (3 Aralık). İstemci 1.744.112 öncesi / sonrası etki taraması.
--  Bulgu (Deneme Ürün 10006, KR089): iş verilirken yazılan "verilen hammadde" toplamı (anahtar hammadde | renk | boy) teslimde anahtarın
--  reçetedeki İLK satırına bağlanıyor. Bedenli kartta (ör. kutu 36–40 aynı boy) ilk satırın bedeni emirde yoksa sunucu KR089 ile reddeder.
--  Listeler: AÇIK (verilmiş, teslim alınmamış) işlerde, verilen miktarı > 0 olan ve henüz düşülmemiş her anahtar için:
--    A  anahtarın İLK satırının bedeni EMİRDE YOK        → bugün (1.744.110) teslim KR089 ile durur; 1.744.112 işin bedeninin satırına bağlar
--    B  anahtarın hiçbir satırı bu İŞİN bedenlerinde yok   → 1.744.112 açıklayıcı iletiyle durdurur (reçete iş verildikten sonra değişmiş olabilir)
--  Kural istemcideki gibi: satır adımın prosesinde, mamul rengi emre uyar (rct_mamul_renk_uygun), "kullanılmaz" değil, kutusuz emirde kutu
--  değil, tamirde yalnız seçilen hammaddeler; anahtarın rengi kutu için emirdeki kutu rengi. Eski kalan iş (düşülen listesi yok) muaf.
--  SQL Editor: tamamını yapıştırıp Run. Tek sonuç tablosu: sira | bolum | anahtar | ayrinti.
-- =====================================================================================================================
with is_ as (
  select a.id as atama_id, a.proses, u.id as uretim_id, u.siparis_no, u.urun_id, u.renk, nullif(btrim(coalesce(u.ek ->> 'renkId', '')), '') as renk_id,
         coalesce(u.ek -> 'olcuIdleri', '{}'::jsonb) as olcu_idleri,
         case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end as verilen,
         case when jsonb_typeof(a.ek -> 'dusulenHammaddeler') = 'array' then a.ek -> 'dusulenHammaddeler' else '[]'::jsonb end as dusulen,
         case when jsonb_typeof(a.beden_miktarlari) = 'object' then a.beden_miktarlari else '{}'::jsonb end as is_dag,
         (select coalesce(jsonb_object_agg(e ->> 'beden', e -> 'miktar'), '{}'::jsonb) from jsonb_array_elements(case when jsonb_typeof(u.beden_miktarlari) = 'array' then u.beden_miktarlari else '[]'::jsonb end) e) as emir_dag,
         coalesce(a.tamir_mi, false) as tamir, case when jsonb_typeof(a.tamir_hammaddeler) = 'array' then a.tamir_hammaddeler else '[]'::jsonb end as tamir_h,
         case when jsonb_typeof(to_jsonb(u.ambalaj)) = 'object' then to_jsonb(u.ambalaj) else '{}'::jsonb end as amb,
         (coalesce(a.ek ->> 'hammaddeDusuldu', '') = 'true' and jsonb_typeof(a.ek -> 'dusulenHammaddeler') is distinct from 'array') as eski_kalan
    from public.uretim_atamalari a join public.uretim u on u.id = a.uretim_id
   where coalesce(a.verildi_mi, false) and not coalesce(a.tamamlandi_mi, false) and u.urun_id is not null
     and jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' and a.ek -> 'verilenHammaddeler' <> '{}'::jsonb
),
satir as (
  select i.*, r.x, r.n, h.ad as hammadde_ad,
         (case when r.x ? 'ambalajDegisken' then coalesce(r.x ->> 'ambalajDegisken', '') = 'true' else coalesce(h.kategori, '') <> 'Mamul' and coalesce(h.malzeme_tipi, '') = 'Ambalaj' end) as kutu
    from is_ i join public.urunler p on p.id = i.urun_id
    cross join lateral jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) with ordinality as r(x, n)
    join public.urunler h on h.id = r.x ->> 'hammaddeUrunId'
   where not i.eski_kalan and coalesce(r.x ->> 'proses', '') = coalesce(i.proses, '')
     and coalesce(r.x ->> 'kullanilmaz', '') <> 'true'
     and public.rct_mamul_renk_uygun(r.x, i.urun_id, i.renk, i.renk_id)
     and (not i.tamir or i.tamir_h ? (r.x ->> 'hammaddeUrunId'))
),
anahtarli as (
  select s.*,
         (s.x ->> 'hammaddeUrunId') || '|' || case when s.kutu and coalesce(s.amb ->> 'renk', '') <> '' then s.amb ->> 'renk' else coalesce(s.x ->> 'renk', '') end
           || '|' || coalesce(s.x ->> 'beden', 'undefined') as anahtar,
         case when coalesce(s.x ->> 'mamulBeden', '') = 'Tüm Bedenler' then 'Tüm Bedenler'
              else public.rct_teslim_bedeni(s.x, s.urun_id, s.emir_dag, s.olcu_idleri) end as emir_bedeni,
         case when coalesce(s.x ->> 'mamulBeden', '') = 'Tüm Bedenler' then 'Tüm Bedenler'
              else public.rct_teslim_bedeni(s.x, s.urun_id, s.is_dag, s.olcu_idleri) end as is_bedeni
    from satir s
   where not (s.kutu and coalesce(s.amb ->> 'kutusuz', '') = 'true')
),
gecerli as (   -- verilen > 0, henüz düşülmemiş anahtarların satırları
  select k.* from anahtarli k
   where k.verilen ? k.anahtar and coalesce(public.rct_sayi(k.verilen -> k.anahtar -> 'verilen'), 0) > 0 and not (k.dusulen ? k.anahtar)
),
ozet as (
  select atama_id, siparis_no, renk, proses, anahtar, min(hammadde_ad) as hammadde_ad,
         (array_agg(coalesce(x ->> 'mamulBeden', '?') order by n))[1] as ilk_satir_bedeni,
         -- bedeni çözülemeyen satır (rct_teslim_bedeni null) "yok" sayılır: coalesce(…, false)
         coalesce(bool_or(n = (select min(n) from gecerli g2 where g2.atama_id = g.atama_id and g2.anahtar = g.anahtar)
                 and coalesce(emir_bedeni = 'Tüm Bedenler' or coalesce(public.rct_sayi(emir_dag -> emir_bedeni), 0) > 0, false)), false) as ilk_emirde,
         coalesce(bool_or(coalesce(is_bedeni = 'Tüm Bedenler' or coalesce(public.rct_sayi(is_dag -> is_bedeni), 0) > 0, false)), false) as iste_satir_var,
         max(public.rct_sayi(verilen -> anahtar -> 'verilen')) as verilen_miktar, min(is_dag::text) as is_dag
    from gecerli g group by atama_id, siparis_no, renk, proses, anahtar
)
select 0 as sira, 'ÖZET' as bolum, 'sürüm' as anahtar,
       'Paket R ' || public.rct_surum()::text || ' · verilenli açık iş ' || (select count(*) from is_)::text
       || ' · A (bugün KR089) ' || (select count(*) from ozet where not ilk_emirde and iste_satir_var)::text
       || ' · B (1.744.112 durdurur) ' || (select count(*) from ozet where not iste_satir_var)::text as ayrinti
union all select 1, 'A · ilk satırın bedeni emirde yok — bugün KR089, 1.744.112 düzeltir', coalesce(siparis_no, '-') || ' · ' || coalesce(renk, '?') || ' · ' || proses || ' · iş ' || atama_id,
       hammadde_ad || ' · anahtar ' || anahtar || ' · verilen ' || verilen_miktar::text || ' · ilk satır bedeni ' || ilk_satir_bedeni || ' · iş ' || is_dag
  from ozet where not ilk_emirde and iste_satir_var
union all select 2, 'B · anahtarın hiçbir satırı işin bedenlerinde yok — 1.744.112 açıklayıcı iletiyle durdurur', coalesce(siparis_no, '-') || ' · ' || coalesce(renk, '?') || ' · ' || proses || ' · iş ' || atama_id,
       hammadde_ad || ' · anahtar ' || anahtar || ' · verilen ' || verilen_miktar::text || ' · iş ' || is_dag
  from ozet where not iste_satir_var
order by 1, 3, 4;
