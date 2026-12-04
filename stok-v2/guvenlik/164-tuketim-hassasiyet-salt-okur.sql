-- 164 — REÇETE TÜKETİMİ HASSASİYET TARAMASI (SALT OKUR, 4 Aralık). Hiçbir şey yazmaz; SQL Editor'de olduğu gibi çalıştırılır.
-- Amaç: canlıdaki reçeteye bağlı tüketim hareketlerini ORTAK KURALLA (163 / istemci v1.744.128) yeniden hesaplayıp gerçekte düşülenle
-- karşılaştırmak; satır başına 2 haneye yuvarlamanın yarattığı FAZLA ve EKSİK düşümü varyant varyant göstermek. Geçmiş hareket
-- DÜZELTİLMEZ (kullanıcı kararı); bu yalnız ölçümdür.
--
-- ORTAK KURAL: doğru satır tüketimi = round(round(receteMiktar, 6) × adet, 6)
--   receteMiktar: hareketin ek'inde teslim anında GÖRÜLEN birim miktar (reçete sonradan değişse de teslimdeki değer).
--   adet: teslim edilen işin sonucu (sağlam + tamir + hurda; R17 "dag" ile aynı) — reçete satırı bir bedene aitse o bedenin adedi,
--         "Tüm Bedenler" ise toplam. İş kaydı bulunamayan fişte (ara proses vb.) fişteki mamul girişleri kullanılır (hurda görünmez).
--   Elle verilen hammadde (işte verilenHammaddeler) reçeteden hesaplanmaz → ayrı işaretlenir, fark sütunları onun için anlamsızdır.
--
-- SINIRLAR (tahmin yapılmaz, işaretlenir):
--   * Satırın hangi bedene ait olduğu GÜNCEL reçeteden (mamulBeden) okunur; satır silinmiş ya da bedeni değişmişse "reçete satırı yok".
--   * Eksik düşüm (B bölümü) güncel reçeteden aranır: teslimden sonra eklenen satır yanlışlıkla "eksik" görünebilir; renk uygunluğu
--     sunucunun kendi işleviyle (rct_mamul_renk_uygun) denetlenir. Kutu tercihi / tamir seçimi / kısmi teslimde önceden düşülmüş
--     (dusulenHammaddeler) satırlar B'de dışarıda bırakılır.
--   * İade (artan hammaddenin geri alınması) ayrı fiştir, reçete bağı taşımaz; burada sayılmaz.
--
-- Çıktı: A) varyant özeti (fazla / eksik toplam), B) hiç yazılmamış satırlar (yuvarlamayla sıfıra inen), C) 6 haneden uzun katsayılar,
--        D) satır dökümü (yalnız farklı olanlar). Her bölüm ayrı sorgudur; Editor son sonucu gösterir — sırayla seçip çalıştırın.

-- ───────────── A) VARYANT ÖZETİ: düşülen ↔ ortak kural ─────────────
with fis as (
  select f.id, f.uretim_id, coalesce(f.ek ->> 'proses', '') as proses, f.ek ->> 'uretimFisAdi' as fis_adi, f.tarih
    from public.stk_fis f
   where not f.iptal and f.uretim_id is not null
     and exists (select 1 from public.stk_hareket h where h.fis_id = f.id and not h.iptal and h.ek ? 'receteSatirId')),
is_ as (   -- teslim edilen iş (aynı üretim + proses + fiş adı); sonuç yoksa null
  select fis.id as fis_id, a.ek as a_ek,
         (select coalesce(jsonb_object_agg(bd, m), '{}'::jsonb) from (
            select bd, sum(m) m from (
              select kv.key bd, (kv.value #>> '{}')::numeric m from jsonb_each(case when jsonb_typeof(a.sonuc -> 'saglam') = 'object' then a.sonuc -> 'saglam' else '{}'::jsonb end) kv
              union all select y ->> 'beden', (y ->> 'miktar')::numeric from jsonb_array_elements(case when jsonb_typeof(a.sonuc -> 'tamir') = 'array' then a.sonuc -> 'tamir' else '[]'::jsonb end) y
              union all select y ->> 'beden', (y ->> 'miktar')::numeric from jsonb_array_elements(case when jsonb_typeof(a.sonuc -> 'hurda') = 'array' then a.sonuc -> 'hurda' else '[]'::jsonb end) y
            ) w where coalesce(bd, '') <> '' group by bd having sum(m) > 0) z) as dag
    from fis
    left join lateral (select * from public.uretim_atamalari a
                        where a.uretim_id = fis.uretim_id and coalesce(a.proses, '') = fis.proses and a.tamamlandi_mi
                          and a.ek ->> 'fisNo' = fis.fis_adi
                        order by a.tamamlanma_tarihi desc nulls last limit 1) a on true),
mamul as (  -- iş kaydı yoksa: fişteki mamul girişleri (beden adıyla)
  select fis.id as fis_id, coalesce(jsonb_object_agg(o.ad, m.adet) filter (where o.ad is not null), '{}'::jsonb) as dag
    from fis
    join public.uretim u on u.id = fis.uretim_id
    left join lateral (select v.olcu_id, sum(h.miktar) adet from public.stk_hareket h join public.stk_varyant v on v.id = h.varyant_id
                        where h.fis_id = fis.id and not h.iptal and h.urun_id = u.urun_id and h.miktar > 0 group by v.olcu_id) m on true
    left join public.stk_olcu o on o.id = m.olcu_id
   group by fis.id),
satir as (
  select h.id as hareket_id, fis.id as fis_id, fis.uretim_id, fis.proses, fis.tarih, h.urun_id, h.varyant_id,
         -h.miktar as dusulen, (h.ek ->> 'receteMiktar')::numeric as k, h.ek ->> 'receteSatirId' as rsid, h.ek ->> 'receteUrunId' as rurun,
         coalesce(i.dag, m.dag) as dag, (i.dag is null) as is_yok,
         exists (select 1 from jsonb_object_keys(case when jsonb_typeof(i.a_ek -> 'verilenHammaddeler') = 'object' then i.a_ek -> 'verilenHammaddeler' else '{}'::jsonb end) kk
                  where kk like h.urun_id || '|%') as elle,
         r.x as rsat
    from fis
    join public.stk_hareket h on h.fis_id = fis.id and not h.iptal and h.ek ? 'receteSatirId'
    left join is_ i on i.fis_id = fis.id
    left join mamul m on m.fis_id = fis.id
    left join public.urunler ru on ru.id = h.ek ->> 'receteUrunId'
    left join lateral (select e as x from jsonb_array_elements(case when jsonb_typeof(ru.recete) = 'array' then ru.recete else '[]'::jsonb end) e
                        where e ->> 'id' = h.ek ->> 'receteSatirId' limit 1) r on true),
hesap as (
  select s.*,
         case when s.rsat is null then null
              when btrim(coalesce(s.rsat ->> 'mamulBeden', '')) = 'Tüm Bedenler' then (select coalesce(sum((value #>> '{}')::numeric), 0) from jsonb_each(s.dag))
              else coalesce((s.dag ->> btrim(coalesce(s.rsat ->> 'mamulBeden', '')))::numeric, 0) end as adet
    from satir s),
son as (
  select h.*, case when h.adet is null or h.elle then null else round(round(h.k, 6) * h.adet, 6) end as dogru from hesap h)
select u.ad as hammadde, coalesce(r.ad, '') as renk, coalesce(o.ad, '') as olcu,
       count(*) as satir,
       count(*) filter (where elle) as elle_verilen_satir,
       count(*) filter (where dogru is null and not elle) as hesaplanamayan_satir,
       sum(dusulen) filter (where dogru is not null) as dusulen,
       sum(dogru) as ortak_kural,
       sum(greatest(dusulen - dogru, 0)) as fazla_dusum,
       sum(greatest(dogru - dusulen, 0)) as eksik_dusum,
       sum(dusulen - dogru) as net_fark,
       count(*) filter (where dogru is not null and dusulen <> dogru) as farkli_satir,
       min(tarih)::date as ilk, max(tarih)::date as son
  from son s
  join public.urunler u on u.id = s.urun_id
  left join public.stk_varyant v on v.id = s.varyant_id
  left join public.stk_renk r on r.id = v.renk_id
  left join public.stk_olcu o on o.id = v.olcu_id
 group by u.ad, r.ad, o.ad
 order by abs(coalesce(sum(dusulen - dogru), 0)) desc, u.ad, r.ad, o.ad;

-- ───────────── B) HİÇ YAZILMAMIŞ SATIRLAR (eksik düşüm: 2 haneye yuvarlanınca 0) ─────────────
-- Fişin prosesinde, emrin rengine uyan, bu teslimde adedi olan reçete satırı; round(k × adet, 2) = 0 ama ortak kuralla > 0 ve fişte
-- o satırdan hareket yok. Elle verilen / önceden düşülen hammadde dışarıda.
with fis as (
  select f.id, f.uretim_id, coalesce(f.ek ->> 'proses', '') as proses, f.ek ->> 'uretimFisAdi' as fis_adi, f.tarih
    from public.stk_fis f
   where not f.iptal and f.uretim_id is not null and coalesce(f.ek ->> 'receteTuketimi', '') = 'true'),
is_ as (
  select fis.*, a.ek as a_ek,
         (select coalesce(jsonb_object_agg(bd, m), '{}'::jsonb) from (
            select bd, sum(m) m from (
              select kv.key bd, (kv.value #>> '{}')::numeric m from jsonb_each(case when jsonb_typeof(a.sonuc -> 'saglam') = 'object' then a.sonuc -> 'saglam' else '{}'::jsonb end) kv
              union all select y ->> 'beden', (y ->> 'miktar')::numeric from jsonb_array_elements(case when jsonb_typeof(a.sonuc -> 'tamir') = 'array' then a.sonuc -> 'tamir' else '[]'::jsonb end) y
              union all select y ->> 'beden', (y ->> 'miktar')::numeric from jsonb_array_elements(case when jsonb_typeof(a.sonuc -> 'hurda') = 'array' then a.sonuc -> 'hurda' else '[]'::jsonb end) y
            ) w where coalesce(bd, '') <> '' group by bd having sum(m) > 0) z) as dag,
         coalesce(a.tamir_mi, false) as tamir
    from fis
    join lateral (select * from public.uretim_atamalari a
                   where a.uretim_id = fis.uretim_id and coalesce(a.proses, '') = fis.proses and a.tamamlandi_mi and a.ek ->> 'fisNo' = fis.fis_adi
                   order by a.tamamlanma_tarihi desc nulls last limit 1) a on true),
aday as (
  select i.id as fis_id, i.uretim_id, i.proses, i.tarih, u.urun_id as mamul, u.renk as mamul_renk, x,
         case when btrim(coalesce(x ->> 'mamulBeden', '')) = 'Tüm Bedenler' then (select coalesce(sum((value #>> '{}')::numeric), 0) from jsonb_each(i.dag))
              else coalesce((i.dag ->> btrim(coalesce(x ->> 'mamulBeden', '')))::numeric, 0) end as adet,
         (x ->> 'miktar')::numeric as k
    from is_ i
    join public.uretim u on u.id = i.uretim_id
    join public.urunler m on m.id = u.urun_id
    cross join lateral jsonb_array_elements(case when jsonb_typeof(m.recete) = 'array' then m.recete else '[]'::jsonb end) x
   where nullif(btrim(coalesce(x ->> 'id', '')), '') is not null and coalesce(x ->> 'proses', '') = i.proses
     and exists (select 1 from public.urunler h where h.id = x ->> 'hammaddeUrunId')
     and not i.tamir
     and coalesce(x ->> 'kullanilmaz', '') <> 'true'
     and public.rct_mamul_renk_uygun(x, u.urun_id, u.renk, nullif(btrim(coalesce(u.ek ->> 'renkId', '')), ''))
     and not exists (select 1 from jsonb_object_keys(case when jsonb_typeof(i.a_ek -> 'verilenHammaddeler') = 'object' then i.a_ek -> 'verilenHammaddeler' else '{}'::jsonb end) kk
                      where kk like (x ->> 'hammaddeUrunId') || '|%')
     and not exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(i.a_ek -> 'dusulenHammaddeler') = 'array' then i.a_ek -> 'dusulenHammaddeler' else '[]'::jsonb end) kk
                      where kk like (x ->> 'hammaddeUrunId') || '|%'))
select a.tarih::date as tarih, a.fis_id, a.uretim_id, a.proses, hm.ad as hammadde, x ->> 'renk' as renk, x ->> 'mamulBeden' as mamul_beden,
       a.k as katsayi, a.adet, round(round(a.k, 6) * a.adet, 6) as dusulmesi_gereken, 0 as dusulen
  from aday a
  left join public.urunler hm on hm.id = a.x ->> 'hammaddeUrunId'
 where a.adet > 0 and a.k is not null and a.k > 0
   and round(a.k * a.adet, 2) = 0 and round(round(a.k, 6) * a.adet, 6) > 0
   and not exists (select 1 from public.stk_hareket h where h.fis_id = a.fis_id and not h.iptal and h.ek ->> 'receteSatirId' = a.x ->> 'id')
 order by hm.ad, a.tarih, a.fis_id;

-- ───────────── C) 6 HANEDEN UZUN KATSAYILAR (ortak kural 6. haneye yuvarlar) ─────────────
select u.ad as mamul, x ->> 'hammaddeAd' as hammadde, x ->> 'renk' as renk, x ->> 'mamulBeden' as mamul_beden, x ->> 'proses' as proses,
       x ->> 'miktar' as katsayi, round((x ->> 'miktar')::numeric, 6) as alti_hane
  from public.urunler u
  cross join lateral jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) x
 where jsonb_typeof(x -> 'miktar') = 'number'
   and (x ->> 'miktar')::numeric <> round((x ->> 'miktar')::numeric, 6)
 order by u.ad, x ->> 'hammaddeAd';

-- ───────────── D) SATIR DÖKÜMÜ (yalnız ortak kuraldan farklı olanlar ve hesaplanamayanlar) ─────────────
with fis as (
  select f.id, f.uretim_id, coalesce(f.ek ->> 'proses', '') as proses, f.ek ->> 'uretimFisAdi' as fis_adi, f.tarih
    from public.stk_fis f
   where not f.iptal and f.uretim_id is not null
     and exists (select 1 from public.stk_hareket h where h.fis_id = f.id and not h.iptal and h.ek ? 'receteSatirId')),
is_ as (
  select fis.id as fis_id, a.ek as a_ek,
         (select coalesce(jsonb_object_agg(bd, m), '{}'::jsonb) from (
            select bd, sum(m) m from (
              select kv.key bd, (kv.value #>> '{}')::numeric m from jsonb_each(case when jsonb_typeof(a.sonuc -> 'saglam') = 'object' then a.sonuc -> 'saglam' else '{}'::jsonb end) kv
              union all select y ->> 'beden', (y ->> 'miktar')::numeric from jsonb_array_elements(case when jsonb_typeof(a.sonuc -> 'tamir') = 'array' then a.sonuc -> 'tamir' else '[]'::jsonb end) y
              union all select y ->> 'beden', (y ->> 'miktar')::numeric from jsonb_array_elements(case when jsonb_typeof(a.sonuc -> 'hurda') = 'array' then a.sonuc -> 'hurda' else '[]'::jsonb end) y
            ) w where coalesce(bd, '') <> '' group by bd having sum(m) > 0) z) as dag
    from fis
    left join lateral (select * from public.uretim_atamalari a
                        where a.uretim_id = fis.uretim_id and coalesce(a.proses, '') = fis.proses and a.tamamlandi_mi and a.ek ->> 'fisNo' = fis.fis_adi
                        order by a.tamamlanma_tarihi desc nulls last limit 1) a on true),
mamul as (
  select fis.id as fis_id, coalesce(jsonb_object_agg(o.ad, m.adet) filter (where o.ad is not null), '{}'::jsonb) as dag
    from fis
    join public.uretim u on u.id = fis.uretim_id
    left join lateral (select v.olcu_id, sum(h.miktar) adet from public.stk_hareket h join public.stk_varyant v on v.id = h.varyant_id
                        where h.fis_id = fis.id and not h.iptal and h.urun_id = u.urun_id and h.miktar > 0 group by v.olcu_id) m on true
    left join public.stk_olcu o on o.id = m.olcu_id
   group by fis.id),
satir as (
  select h.id as hareket_id, fis.id as fis_id, fis.uretim_id, fis.proses, fis.tarih, h.urun_id, h.varyant_id,
         -h.miktar as dusulen, (h.ek ->> 'receteMiktar')::numeric as k, coalesce(i.dag, m.dag) as dag, (i.dag is null) as is_yok,
         exists (select 1 from jsonb_object_keys(case when jsonb_typeof(i.a_ek -> 'verilenHammaddeler') = 'object' then i.a_ek -> 'verilenHammaddeler' else '{}'::jsonb end) kk
                  where kk like h.urun_id || '|%') as elle,
         r.x as rsat
    from fis
    join public.stk_hareket h on h.fis_id = fis.id and not h.iptal and h.ek ? 'receteSatirId'
    left join is_ i on i.fis_id = fis.id
    left join mamul m on m.fis_id = fis.id
    left join public.urunler ru on ru.id = h.ek ->> 'receteUrunId'
    left join lateral (select e as x from jsonb_array_elements(case when jsonb_typeof(ru.recete) = 'array' then ru.recete else '[]'::jsonb end) e
                        where e ->> 'id' = h.ek ->> 'receteSatirId' limit 1) r on true),
hesap as (
  select s.*,
         case when s.rsat is null then null
              when btrim(coalesce(s.rsat ->> 'mamulBeden', '')) = 'Tüm Bedenler' then (select coalesce(sum((value #>> '{}')::numeric), 0) from jsonb_each(s.dag))
              else coalesce((s.dag ->> btrim(coalesce(s.rsat ->> 'mamulBeden', '')))::numeric, 0) end as adet
    from satir s)
select h.tarih::date as tarih, h.fis_id, h.uretim_id, h.proses, u.ad as hammadde, coalesce(r.ad, '') as renk, coalesce(o.ad, '') as olcu,
       h.rsat ->> 'mamulBeden' as mamul_beden, h.k as katsayi, h.adet, h.dusulen,
       case when h.adet is null or h.elle then null else round(round(h.k, 6) * h.adet, 6) end as ortak_kural,
       case when h.adet is null or h.elle then null else h.dusulen - round(round(h.k, 6) * h.adet, 6) end as fark,
       case when h.elle then 'elle verilen (reçeteden hesaplanmaz)'
            when h.rsat is null then 'reçete satırı yok (silinmiş / değişmiş) — hesaplanamadı'
            when h.is_yok then 'iş kaydı bulunamadı — adet fişteki mamul girişinden (hurda görünmez)'
            else '' end as not_
  from hesap h
  join public.urunler u on u.id = h.urun_id
  left join public.stk_varyant v on v.id = h.varyant_id
  left join public.stk_renk r on r.id = v.renk_id
  left join public.stk_olcu o on o.id = v.olcu_id
 where h.elle or h.adet is null or h.dusulen <> round(round(h.k, 6) * h.adet, 6) or h.is_yok
 order by h.tarih, h.fis_id, u.ad;
