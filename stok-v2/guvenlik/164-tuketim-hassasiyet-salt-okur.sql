-- 164 — REÇETE TÜKETİMİ YUVARLAMA FARKI TARAMASI (SALT OKUR, 4 Aralık). TEK SORGU: dosyanın tamamını SQL Editor'e yapıştırıp bir kez
-- çalıştırın; sonuç tek tablo, "bolum" sütunuyla ayrılır. Yalnız SELECT; hiçbir tablo, işlev, hareket DEĞİŞMEZ (yazma deyimi yok;
-- çağrılan iki işlev — rct_surum, rct_mamul_renk_uygun — yalnız okur). Geçmiş hareketler DÜZELTİLMEZ (kullanıcı kararı); bu yalnız ölçümdür.
--
-- NE ÖLÇER: canlıdaki reçeteye bağlı tüketim satırlarını ORTAK KURALLA (istemci v1.744.128 / 163 Paket R 18) yeniden hesaplar ve gerçekte
-- düşülenle karşılaştırır. Fark = SATIR BAŞINA 2 HANEYE YUVARLAMA FARKI (fazla ya da eksik düşüm). Bu NET STOK KAYBI DEĞİLDİR: sayım
-- farkı, iade, fire, elle düzeltme gibi başka hareketler bu taramanın dışındadır; yalnız "reçeteden düşülmesi gereken ile düşülen"
-- arasındaki yuvarlama farkı ölçülür.
--   ortak kural: satır tüketimi = round(round(receteMiktar, 6) × adet, 6)
--   receteMiktar: hareketin ek'inde teslim anında GÖRÜLEN birim miktar (reçete sonradan değişse de teslimdeki değer).
--   adet: teslim edilen işin sonucu (sağlam + tamir + hurda; sunucu denetimiyle aynı) — reçete satırı bir bedene aitse o bedenin
--         adedi, "Tüm Bedenler" ise toplam. İş kaydı bulunamayan fişte fişteki mamul girişleri kullanılır (hurda görünmez → işaretli).
-- HARİÇ (yuvarlama farkına KATILMAZ, ayrı sayılır):
--   * ELLE VERİLEN hammadde (işte verilenHammaddeler): reçeteden hesaplanmaz, verilen miktar düşülür.
--   * İADE / ek alınan: ayrı fiştir, reçete bağı taşımaz.
--   * Reçete satırı sonradan silinmiş / bedeni değişmiş satır: hesaplanamaz.
-- SINIRLAR: satırın bedeni ve eksik (hiç yazılmamış) satır adayları GÜNCEL reçeteden okunur — teslimden sonra eklenen satır yanlışlıkla
-- "yazılmamış" görünebilir; renk uygunluğu sunucunun kendi işleviyle denetlenir; tamir işleri ve önceden düşülmüş (dusulenHammaddeler)
-- hammaddeler eksik aramasından çıkarılır.
--
-- BÖLÜMLER (bolum sütunu):
--   0 PARMAK İZİ     Paket R sürümü ve rct_teslim_fis_denetle gövde parmak izi (163 kurulumu bunu bekler).
--   1 ÖZET           hammadde / renk / ölçü başına: hesaplanan satır, yuvarlama fazla, yuvarlama eksik, net yuvarlama farkı.
--   2 HARİÇ          elle verilen / hesaplanamayan / iş kaydı bulunamayan satır sayıları (farka katılmadı).
--   3 YAZILMAMIŞ     2 haneye yuvarlanınca 0 olduğu için hiç yazılmamış satırlar (eksik düşüm).
--   4 FARKLI SATIR   ortak kuraldan farklı yazılmış satırlar (en çok 500).
--   5 UZUN KATSAYI   reçetede 6 haneden uzun katsayılar (ortak kural 6. haneye yuvarlar).

with
fis as (
  select f.id, f.uretim_id, coalesce(f.ek ->> 'proses', '') as proses, f.ek ->> 'uretimFisAdi' as fis_adi, f.tarih
    from public.stk_fis f
   where not f.iptal and f.uretim_id is not null
     and (coalesce(f.ek ->> 'receteTuketimi', '') = 'true'
          or exists (select 1 from public.stk_hareket h where h.fis_id = f.id and not h.iptal and h.ek ? 'receteSatirId'))),
is_ as (   -- teslim edilen iş: aynı üretim + proses + fiş adı (iş kaydındaki ek.fisNo)
  select fis.id as fis_id, a.id as atama_id, a.ek as a_ek, coalesce(a.tamir_mi, false) as tamir,
         (select coalesce(jsonb_object_agg(bd, m), '{}'::jsonb) from (
            select bd, sum(m) m from (
              select kv.key bd, (kv.value #>> '{}')::numeric m from jsonb_each(case when jsonb_typeof(a.sonuc -> 'saglam') = 'object' then a.sonuc -> 'saglam' else '{}'::jsonb end) kv
              union all select y ->> 'beden', (y ->> 'miktar')::numeric from jsonb_array_elements(case when jsonb_typeof(a.sonuc -> 'tamir') = 'array' then a.sonuc -> 'tamir' else '[]'::jsonb end) y
              union all select y ->> 'beden', (y ->> 'miktar')::numeric from jsonb_array_elements(case when jsonb_typeof(a.sonuc -> 'hurda') = 'array' then a.sonuc -> 'hurda' else '[]'::jsonb end) y
            ) w where coalesce(bd, '') <> '' group by bd having sum(m) > 0) z) as dag
    from fis
    join lateral (select * from public.uretim_atamalari a
                   where a.uretim_id = fis.uretim_id and coalesce(a.proses, '') = fis.proses and a.tamamlandi_mi and a.ek ->> 'fisNo' = fis.fis_adi
                   order by a.tamamlanma_tarihi desc nulls last limit 1) a on true),
mamul as (  -- iş kaydı yoksa: fişteki mamul girişleri (beden adıyla)
  select fis.id as fis_id, coalesce(jsonb_object_agg(o.ad, m.adet) filter (where o.ad is not null), '{}'::jsonb) as dag
    from fis
    join public.uretim u on u.id = fis.uretim_id
    left join lateral (select v.olcu_id, sum(h.miktar) adet from public.stk_hareket h join public.stk_varyant v on v.id = h.varyant_id
                        where h.fis_id = fis.id and not h.iptal and h.urun_id = u.urun_id and h.miktar > 0 group by v.olcu_id) m on true
    left join public.stk_olcu o on o.id = m.olcu_id
   group by fis.id),
yazilan as (  -- yazılmış reçete bağlı tüketim satırları
  select h.id as hareket_id, fis.id as fis_id, fis.uretim_id, fis.proses, fis.tarih, h.urun_id,
         coalesce(r.ad, '') as renk, coalesce(o.ad, '') as olcu,
         -h.miktar as dusulen, (h.ek ->> 'receteMiktar')::numeric as k,
         coalesce(i.dag, m.dag) as dag, (i.fis_id is null) as is_yok,
         exists (select 1 from jsonb_object_keys(case when jsonb_typeof(i.a_ek -> 'verilenHammaddeler') = 'object' then i.a_ek -> 'verilenHammaddeler' else '{}'::jsonb end) kk
                  where kk like h.urun_id || '|%') as elle,
         rs.x as rsat
    from fis
    join public.stk_hareket h on h.fis_id = fis.id and not h.iptal and h.ek ? 'receteSatirId'
    left join is_ i on i.fis_id = fis.id
    left join mamul m on m.fis_id = fis.id
    left join public.stk_varyant v on v.id = h.varyant_id
    left join public.stk_renk r on r.id = v.renk_id
    left join public.stk_olcu o on o.id = v.olcu_id
    left join public.urunler ru on ru.id = h.ek ->> 'receteUrunId'
    left join lateral (select e as x from jsonb_array_elements(case when jsonb_typeof(ru.recete) = 'array' then ru.recete else '[]'::jsonb end) e
                        where e ->> 'id' = h.ek ->> 'receteSatirId' limit 1) rs on true),
yazilan_h as (
  select y.*,
         case when y.rsat is null or y.elle then null
              when btrim(coalesce(y.rsat ->> 'mamulBeden', '')) = 'Tüm Bedenler' then (select coalesce(sum((value #>> '{}')::numeric), 0) from jsonb_each(y.dag))
              else coalesce((y.dag ->> btrim(coalesce(y.rsat ->> 'mamulBeden', '')))::numeric, 0) end as adet
    from yazilan y),
yazilan_s as (
  select y.*, case when y.adet is null then null else round(round(y.k, 6) * y.adet, 6) end as dogru from yazilan_h y),
yazilmamis as (  -- 2 haneye yuvarlanınca 0 olduğu için hiç yazılmamış satırlar
  select i.fis_id, fis.uretim_id, fis.proses, fis.tarih, x ->> 'hammaddeUrunId' as urun_id,
         coalesce(x ->> 'renk', '') as renk, case when coalesce(x ->> 'beden', '') in ('', 'Standart') then '' else x ->> 'beden' end as olcu,
         x ->> 'mamulBeden' as mamul_beden, (x ->> 'miktar')::numeric as k,
         case when btrim(coalesce(x ->> 'mamulBeden', '')) = 'Tüm Bedenler' then (select coalesce(sum((value #>> '{}')::numeric), 0) from jsonb_each(i.dag))
              else coalesce((i.dag ->> btrim(coalesce(x ->> 'mamulBeden', '')))::numeric, 0) end as adet,
         x ->> 'id' as rsid
    from is_ i
    join fis on fis.id = i.fis_id
    join public.uretim u on u.id = fis.uretim_id
    join public.urunler mu on mu.id = u.urun_id
    cross join lateral jsonb_array_elements(case when jsonb_typeof(mu.recete) = 'array' then mu.recete else '[]'::jsonb end) x
   where not i.tamir
     and nullif(btrim(coalesce(x ->> 'id', '')), '') is not null and coalesce(x ->> 'proses', '') = fis.proses
     and coalesce(x ->> 'kullanilmaz', '') <> 'true' and jsonb_typeof(x -> 'miktar') = 'number'
     and exists (select 1 from public.urunler h where h.id = x ->> 'hammaddeUrunId')
     and public.rct_mamul_renk_uygun(x, u.urun_id, u.renk, nullif(btrim(coalesce(u.ek ->> 'renkId', '')), ''))
     and not exists (select 1 from jsonb_object_keys(case when jsonb_typeof(i.a_ek -> 'verilenHammaddeler') = 'object' then i.a_ek -> 'verilenHammaddeler' else '{}'::jsonb end) kk
                      where kk like (x ->> 'hammaddeUrunId') || '|%')
     and not exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(i.a_ek -> 'dusulenHammaddeler') = 'array' then i.a_ek -> 'dusulenHammaddeler' else '[]'::jsonb end) kk
                      where kk like (x ->> 'hammaddeUrunId') || '|%')
     and not exists (select 1 from public.stk_hareket h where h.fis_id = i.fis_id and not h.iptal and h.ek ->> 'receteSatirId' = x ->> 'id')),
yazilmamis_s as (
  select w.*, round(round(w.k, 6) * w.adet, 6) as dogru from yazilmamis w
   where w.adet > 0 and w.k > 0 and round(w.k * w.adet, 2) = 0 and round(round(w.k, 6) * w.adet, 6) > 0),
hesap as (   -- farka katılan satırlar: yazılmış + hesaplanabilen + elle değil  ∪  hiç yazılmamış
  select urun_id, renk, olcu, dusulen, dogru, tarih from yazilan_s where dogru is not null
  union all select urun_id, renk, olcu, 0, dogru, tarih from yazilmamis_s),
sonuc as (
  -- 0 PARMAK İZİ
  select '0 PARMAK İZİ' as bolum, 'Paket R ' || public.rct_surum() as hammadde, '' as renk, '' as olcu,
         null::bigint as satir, null::numeric as dusulen, null::numeric as ortak_kural, null::numeric as yuvarlama_fazla,
         null::numeric as yuvarlama_eksik, null::numeric as net_yuvarlama_farki,
         '' as fis, '' as uretim, '' as mamul_beden, null::numeric as katsayi, null::numeric as adet,
         'rct_teslim_fis_denetle md5 ' || md5(p.prosrc) || ' — ' ||
           case md5(p.prosrc) when '01741961d41f811f01c4c0b064bf5832' then 'BİLİNEN R17 gövdesi (163 kurulabilir)'
                              when '03c1278f65ad00c45fb84b81442da431' then '163 R18 gövdesi (kurulu)'
                              else 'BİLİNMEYEN gövde — 163 kurulmaz, durumu bildirin' end as aciklama,
         null::date as ilk, null::date as son, 0 as sira
    from pg_proc p where p.oid = 'public.rct_teslim_fis_denetle(jsonb,jsonb,jsonb)'::regprocedure
  union all
  -- 1 ÖZET
  select '1 ÖZET', u.ad, h.renk, h.olcu, count(*), sum(h.dusulen), sum(h.dogru),
         sum(greatest(h.dusulen - h.dogru, 0)), sum(greatest(h.dogru - h.dusulen, 0)), sum(h.dusulen - h.dogru),
         '', '', '', null, null,
         count(*) filter (where h.dusulen <> h.dogru) || ' satır farklı (yuvarlama farkı; net stok kaybı değil)',
         min(h.tarih)::date, max(h.tarih)::date, 1
    from hesap h join public.urunler u on u.id = h.urun_id
   group by u.ad, h.renk, h.olcu
  union all
  -- 2 HARİÇ
  select '2 HARİÇ', u.ad, y.renk, y.olcu, count(*), sum(y.dusulen), null, null, null, null, '', '', '', null, null,
         case when y.elle then 'elle verilen — reçeteden hesaplanmaz, farka katılmadı'
              when y.rsat is null then 'reçete satırı yok (silinmiş / değişmiş) — hesaplanamadı'
              else 'iş kaydı bulunamadı — adet fişteki mamul girişinden (hurda görünmez); farka katıldı, kontrol edin' end,
         min(y.tarih)::date, max(y.tarih)::date, 2
    from yazilan_s y join public.urunler u on u.id = y.urun_id
   where y.elle or y.rsat is null or y.is_yok
   group by u.ad, y.renk, y.olcu, y.elle, y.rsat is null
  union all
  -- 3 YAZILMAMIŞ
  select '3 YAZILMAMIŞ', u.ad, w.renk, w.olcu, 1, 0, w.dogru, 0, w.dogru, -w.dogru, w.fis_id, w.uretim_id, w.mamul_beden, w.k, w.adet,
         'satır 2 haneye yuvarlanınca 0 → hiç düşülmedi (eksik düşüm)', w.tarih::date, w.tarih::date, 3
    from yazilmamis_s w join public.urunler u on u.id = w.urun_id
  union all
  -- 4 FARKLI SATIR
  select * from (
    select '4 FARKLI SATIR', u.ad, y.renk, y.olcu, 1::bigint, y.dusulen, y.dogru, greatest(y.dusulen - y.dogru, 0), greatest(y.dogru - y.dusulen, 0),
           y.dusulen - y.dogru, y.fis_id, y.uretim_id, y.rsat ->> 'mamulBeden', y.k, y.adet,
           case when y.is_yok then 'iş kaydı yok — adet fişteki mamul girişinden' else '' end, y.tarih::date, y.tarih::date, 4
      from yazilan_s y join public.urunler u on u.id = y.urun_id
     where y.dogru is not null and y.dusulen <> y.dogru
     order by y.tarih desc limit 500) d
  union all
  -- 5 UZUN KATSAYI
  select '5 UZUN KATSAYI', coalesce(x ->> 'hammaddeAd', x ->> 'hammaddeUrunId'), coalesce(x ->> 'renk', ''), coalesce(x ->> 'beden', ''),
         null, null, null, null, null, null, '', mu.ad, x ->> 'mamulBeden', (x ->> 'miktar')::numeric, null,
         'proses ' || coalesce(x ->> 'proses', '') || ' · 6 haneye: ' || round((x ->> 'miktar')::numeric, 6), null, null, 5
    from public.urunler mu
    cross join lateral jsonb_array_elements(case when jsonb_typeof(mu.recete) = 'array' then mu.recete else '[]'::jsonb end) x
   where jsonb_typeof(x -> 'miktar') = 'number' and (x ->> 'miktar')::numeric <> round((x ->> 'miktar')::numeric, 6))
select bolum, hammadde, renk, olcu, satir, dusulen, ortak_kural, yuvarlama_fazla, yuvarlama_eksik, net_yuvarlama_farki,
       fis, uretim, mamul_beden, katsayi, adet, aciklama, ilk, son
  from sonuc
 order by sira, abs(coalesce(net_yuvarlama_farki, 0)) desc, hammadde, renk, olcu, son desc nulls last;
