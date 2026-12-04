-- =====================================================================================================================
--  159-hammadde-yapi-uyum-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz (4 Aralık). 156 kurulu olsun olmasın çalışır.
--  "Kilit yok" (157) yalnız kartın renk / ölçü YAPISININ DEĞİŞTİRİLEBİLECEĞİ demektir; mevcut varyantların ve reçete satırlarının her
--  seçeneğe UYDUĞU anlamına gelmez. 156 seçimi şu durumda reddeder: kartın bir varyantı (PASİF DAHİL) seçilen yapıya uymuyorsa (KR122).
--  Reçete satırı kartın belirlenmesini engellemez; ama uymayan satır, bir sonraki değişikliğinde (KR123) ya da tüketimde sorun çıkarır.
--  Kural 156 ile birebir (hy_varyant_uygun / hy_recete_koru; AD DEĞİL KİMLİK):
--    renksiz → renk kimliği yok (reçetede ayrıca: kimliksiz satırın renk adı yer tutucu/boş) · renkli → renk kimliği var ve kayıt var
--    ölçüsüz → ölçü kimliği yok (reçetede: kimliksiz satırın ölçü adı yer tutucu/boş) · beden / boyut → ölçü kaydı var ve türü o tür
--    "bu renkte kullanılmaz" işaretli reçete satırı denetlenmez.
--  Bölümler (tek tablo: sira | kart | konu | ayrinti):
--    1  kart başına: varyant sayısı (etkin/pasif), şu anki alan (156 kuruluysa), 6 seçeneğin her biri için uymayan VARYANT ve REÇETE SATIRI
--       sayısı → "uyan seçenekler" listesi. Hiçbir seçenek uymuyorsa kart KARIŞIK: belirlenmeden önce kullanıcı kararı gerekir.
--    2  KARIŞIK kartların BÜTÜN varyantları: renk (kimlik / kayıt adı / kayıt yok) · ölçü (kimlik / ad / tür) · etkin mi · stok miktarı.
--       Otomatik silme / birleştirme / düzeltme YOK — liste karar için.
--    3  alanı BELİRLENMİŞ kartlarda (156 kurulduktan sonra) yapıya UYMAYAN varyant ve reçete satırları — yalnız gerçek uyumsuzluklar.
--  SQL Editor: tamamını yapıştırıp Run.
-- =====================================================================================================================
with kart as (
  select u.id, u.ad, to_jsonb(u) ->> 'renk_kullanimi' as rk, to_jsonb(u) ->> 'olcu_kullanimi' as ok
    from public.urunler u where coalesce(u.kategori, '') <> 'Mamul'
),
secenek(rk, ok) as (values ('renksiz', 'olcusuz'), ('renksiz', 'beden'), ('renksiz', 'boyut'), ('renkli', 'olcusuz'), ('renkli', 'beden'), ('renkli', 'boyut')),
var as (   -- varyantın renk / ölçü sınıfı (kimlikten; ad yalnız gösterim)
  select v.id, v.urun_id, v.aktif, v.renk_id, v.olcu_id, r.ad as renk_ad, (r.id is not null) as renk_kayit_var,
         o.ad as olcu_ad, lower(coalesce(o.tur, '')) as olcu_tur, (o.id is not null) as olcu_kayit_var
    from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
),
rsat as (  -- reçete satırları (hammadde tarafı); kullanılmaz işaretliler hariç
  select m.id as mamul_id, m.ad as mamul_ad, x ->> 'hammaddeUrunId' as urun_id, x ->> 'id' as satir_id,
         nullif(btrim(coalesce(x ->> 'renkId', '')), '') as rid, x ->> 'renk' as renk, nullif(btrim(coalesce(x ->> 'olcuId', '')), '') as oid_, x ->> 'beden' as beden,
         public.stk_yer_tutucu_mu(x ->> 'renk') as renk_yt, public.stk_yer_tutucu_mu(x ->> 'beden') as beden_yt
    from public.urunler m, jsonb_array_elements(case when jsonb_typeof(m.recete) = 'array' then m.recete else '[]'::jsonb end) x
   where coalesce(x ->> 'kullanilmaz', '') <> 'true'
),
rsat2 as (
  select s.*, (s.rid is not null and exists (select 1 from public.stk_renk r where r.id = s.rid)) as renk_kayit_var,
         (select lower(coalesce(o.tur, '')) from public.stk_olcu o where o.id = s.oid_) as olcu_tur
    from rsat s
),
-- uyumsuzluk: sınıf × seçenek (NULL = uyar)
v_uy as (
  select v.*, s.rk as s_rk, s.ok as s_ok,
         case when s.rk = 'renksiz' and v.renk_id is not null then 'renk kaydına bağlı (' || coalesce(v.renk_ad, 'kayıt yok') || ')'
              when s.rk = 'renkli' and not v.renk_kayit_var then case when v.renk_id is null then 'renk kaydı yok (renksiz)' else 'renk kimliği kayıtsız' end end as renk_neden,
         case when s.ok = 'olcusuz' and v.olcu_id is not null then 'ölçü kaydına bağlı (' || coalesce(v.olcu_ad, '?') || ' · ' || coalesce(nullif(v.olcu_tur, ''), 'türsüz') || ')'
              when s.ok in ('beden', 'boyut') and not v.olcu_kayit_var then case when v.olcu_id is null then 'ölçü kaydı yok (ölçüsüz)' else 'ölçü kimliği kayıtsız' end
              when s.ok in ('beden', 'boyut') and v.olcu_tur <> s.ok then 'ölçüsü ' || coalesce(v.olcu_ad, '?') || ' · ' || coalesce(nullif(v.olcu_tur, ''), 'türsüz') end as olcu_neden
    from var v cross join secenek s
),
r_uy as (
  select r.*, s.rk as s_rk, s.ok as s_ok,
         case when s.rk = 'renksiz' and (r.rid is not null or not r.renk_yt) then 'satır renge bağlı (' || case when r.rid is not null then 'kimlik ' || r.rid else '"' || btrim(r.renk) || '"' end || ')'
              when s.rk = 'renkli' and not r.renk_kayit_var then 'satır renk kaydına bağlı değil' end as renk_neden,
         case when s.ok = 'olcusuz' and (r.oid_ is not null or not r.beden_yt) then 'satır ölçüye bağlı' || coalesce(' ("' || nullif(btrim(r.beden), '') || '")', '')
              when s.ok in ('beden', 'boyut') and (r.oid_ is null or r.olcu_tur is null) then 'satır ölçü kaydına bağlı değil'
              when s.ok in ('beden', 'boyut') and r.olcu_tur <> s.ok then 'satırın ölçüsü ' || coalesce(nullif(r.olcu_tur, ''), 'türsüz') end as olcu_neden
    from rsat2 r cross join secenek s
),
ozet as (
  select k.id, k.ad, k.rk, k.ok, s.rk as s_rk, s.ok as s_ok,
         (select count(*) from v_uy v where v.urun_id = k.id and v.s_rk = s.rk and v.s_ok = s.ok and (v.renk_neden is not null or v.olcu_neden is not null)) as v_uymaz,
         (select count(*) from r_uy r where r.urun_id = k.id and r.s_rk = s.rk and r.s_ok = s.ok and (r.renk_neden is not null or r.olcu_neden is not null)) as r_uymaz
    from kart k cross join secenek s
),
kart_ozet as (
  select o.id, o.ad, min(o.rk) as rk, min(o.ok) as ok,
         string_agg(case when o.v_uymaz = 0 then o.s_rk || '/' || o.s_ok || case when o.r_uymaz > 0 then ' (reçete ' || o.r_uymaz || ' uymaz)' else '' end end, ', '
                    order by o.s_rk desc, o.s_ok) as uyan,
         string_agg(o.s_rk || '/' || o.s_ok || ' v' || o.v_uymaz || ' r' || o.r_uymaz, ' · ' order by o.s_rk desc, o.s_ok) as tablo,
         bool_and(o.v_uymaz > 0) as karisik
    from ozet o group by o.id, o.ad
)
select 1 as sira, k.ad as kart, 'özet' as konu,
       format('varyant %s etkin / %s pasif · şu anki alan %s · UYAN seçenekler: %s · (uymayan varyant v / reçete satırı r) %s',
              (select count(*) from var v where v.urun_id = k.id and v.aktif), (select count(*) from var v where v.urun_id = k.id and not v.aktif),
              coalesce(k.rk, '∅') || '/' || coalesce(k.ok, '∅'),
              case when k.karisik then 'YOK — KARIŞIK, karar gerekir (bölüm 2)' else coalesce(k.uyan, '-') end, k.tablo) as ayrinti
  from kart_ozet k
union all
select 2, k.ad, 'varyant ' || coalesce(v.renk_ad, case when v.renk_id is null then '(renksiz)' else '(kayıtsız renk)' end) || ' / ' || coalesce(v.olcu_ad, case when v.olcu_id is null then '(ölçüsüz)' else '(kayıtsız ölçü)' end),
       format('renk: %s · ölçü: %s · %s · stok %s',
              case when v.renk_id is null then 'kimlik yok' when v.renk_kayit_var then 'kayıt ' || v.renk_id else 'kimlik KAYITSIZ ' || v.renk_id end,
              case when v.olcu_id is null then 'kimlik yok' when v.olcu_kayit_var then coalesce(nullif(v.olcu_tur, ''), 'türsüz') || ' kaydı ' || v.olcu_id else 'kimlik KAYITSIZ ' || v.olcu_id end,
              case when v.aktif then 'etkin' else 'PASİF' end,
              coalesce((select sum(h.miktar)::text from public.stk_hareket h where h.varyant_id = v.id and not h.iptal), '0'))
  from kart_ozet k join var v on v.urun_id = k.id where k.karisik
union all
select 3, k.ad, 'varyant ' || coalesce(v.renk_ad, case when v.renk_id is null then '(renksiz)' else '(kayıtsız renk)' end) || ' / ' || coalesce(v.olcu_ad, case when v.olcu_id is null then '(ölçüsüz)' else '(kayıtsız ölçü)' end),
       'alan ' || k.rk || '/' || k.ok || ' ile UYMAZ: ' || concat_ws(' · ', v.renk_neden, v.olcu_neden)
  from kart k join v_uy v on v.urun_id = k.id and v.s_rk = k.rk and v.s_ok = k.ok
 where k.rk is not null and (v.renk_neden is not null or v.olcu_neden is not null)
union all
select 3, k.ad, 'reçete ' || r.mamul_ad || ' satır ' || coalesce(r.satir_id, '(kimliksiz)'),
       'alan ' || k.rk || '/' || k.ok || ' ile UYMAZ: ' || concat_ws(' · ', r.renk_neden, r.olcu_neden)
  from kart k join r_uy r on r.urun_id = k.id and r.s_rk = k.rk and r.s_ok = k.ok
 where k.rk is not null and (r.renk_neden is not null or r.olcu_neden is not null)
order by 1, 2, 3;
