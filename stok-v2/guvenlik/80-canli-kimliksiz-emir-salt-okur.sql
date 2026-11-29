-- =====================================================================================================================
--  80-canli-kimliksiz-emir-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, hiçbir paket gerektirmez (S, Y, R kurulu olmasa da çalışır).
--  AMAÇ: yeni istemci yayınlandığında "üretim emri renk / beden kimliği taşımıyor" mesajıyla DURACAK açık üretim emirlerini önceden saymak.
--  Kural (Paket R, KR088): emrin rengi ve her bedeni kimlikle kayıtlı olmalı (ek.renkId, ek.olcuIdleri). Kimliği Paket S yazar:
--  kurulduktan sonra emre yapılan her yazmada ya da ayrı onaylı doldurma dosyasıyla. Bu sorgu her açık emri üç sınıfa ayırır:
--    A  kimlikli            : bugün kimlik taşıyor (Paket S kurulmuş ve emre yazmış)
--    B  yazılabilir         : kimlik yok ama rengi ve her bedeni MAMULÜN kendi varyantlarında TEK kayda çıkıyor — Paket S ilk yazmada / doldurmada yazar
--    C  yazılamaz           : rengi ya da bir bedeni tek kayda çıkmıyor (kayıt yok ya da aynı adda birden çok) — Paket S de yazamaz; emir yeni istemcide durur
--  "Açık emir": mamulü stoğa eklenmemiş ve iptal edilmemiş emir. Çıktı yalnız SAYILARDIR (emir numarası, ürün adı dökülmez).
--  SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with yt as (select unnest(array['', 'standart']) as ad),
emir as (
  select u.id, u.urun_id, u.renk, coalesce(u.stoga_eklendi_mi, false) as bitti, coalesce(u.asama, '') as asama,
         case when jsonb_typeof(u.ek) = 'object' then u.ek else '{}'::jsonb end as ek,
         case when jsonb_typeof(u.beden_miktarlari) = 'array' then u.beden_miktarlari else '[]'::jsonb end as bm,
         exists (select 1 from public.uretim_atamalari a where a.uretim_id = u.id and coalesce(a.verildi_mi, false) and not coalesce(a.tamamlandi_mi, false)) as teslim_bekliyor
    from public.uretim u
),
acik as (select * from emir where not bitti and asama not in ('İptal', 'Tamamlandı')),
renk as (
  select a.id, lower(btrim(coalesce(a.renk, ''))) in (select ad from yt) as yer_tutucu, coalesce(a.ek ->> 'renkId', '') <> '' as kimlikli,
         (select count(distinct v.renk_id) from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id
           where v.urun_id = a.urun_id and lower(btrim(regexp_replace(r.ad, '\s+', ' ', 'g'))) = lower(btrim(regexp_replace(coalesce(a.renk, ''), '\s+', ' ', 'g')))) as aday
    from acik a
),
beden as (
  select a.id, b ->> 'beden' as ad,
         coalesce(case when jsonb_typeof(a.ek -> 'olcuIdleri') = 'object' then a.ek -> 'olcuIdleri' ->> (b ->> 'beden') else null end, '') <> '' as kimlikli,
         (select count(distinct v.olcu_id) from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id
           where v.urun_id = a.urun_id and lower(btrim(o.ad)) = lower(btrim(coalesce(b ->> 'beden', '')))) as aday
    from acik a cross join lateral jsonb_array_elements(a.bm) b
   where lower(btrim(coalesce(b ->> 'beden', ''))) not in (select ad from yt)
),
sinif as (
  select a.id, a.teslim_bekliyor,
         case when (r.yer_tutucu or r.kimlikli) and not exists (select 1 from beden b where b.id = a.id and not b.kimlikli) then 'A'
              when (r.yer_tutucu or r.kimlikli or r.aday = 1) and not exists (select 1 from beden b where b.id = a.id and not b.kimlikli and b.aday <> 1) then 'B'
              else 'C' end as s
    from acik a join renk r on r.id = a.id
)
select 1 as no, 'üretim emri (toplam / açık)' as kontrol, (select count(*) from emir)::text || ' / ' || (select count(*) from acik)::text as durum
union all select 2, 'A · açık ve KİMLİKLİ (yeni istemcide çalışır)', (select count(*) from sinif where s = 'A')::text
union all select 3, 'B · açık, kimlik YOK ama yazılabilir (Paket S ilk yazmada / doldurmada yazar; yazılana kadar yeni istemcide DURUR)', (select count(*) from sinif where s = 'B')::text
       || ' · bunlardan işi verilmiş, teslimi bekleyen: ' || (select count(*) from sinif where s = 'B' and teslim_bekliyor)::text
union all select 4, 'C · açık, kimlik YAZILAMAZ (renk / beden tek kayda çıkmıyor; yeni istemcide DURUR, Paket S de çözemez)', (select count(*) from sinif where s = 'C')::text
       || ' · bunlardan işi verilmiş, teslimi bekleyen: ' || (select count(*) from sinif where s = 'C' and teslim_bekliyor)::text
union all select 5, 'C ayrıntısı: rengi tek kayda çıkmayan / bir bedeni tek kayda çıkmayan emir', (select count(*) from renk r where not r.yer_tutucu and not r.kimlikli and r.aday <> 1)::text
       || ' / ' || (select count(distinct b.id) from beden b where not b.kimlikli and b.aday <> 1)::text
union all select 6, 'Paket S kurulu mu (bilgi)', case when exists (select 1 from pg_trigger g where not g.tgisinternal and g.tgname = 'tanim_kimlik_koru' and g.tgrelid = 'public.uretim'::regclass) then 'evet' else 'hayır — B sınıfı emirler kurulumdan sonra yazılabilir' end
union all select 99, 'ÖZET: yeni istemci bugün yayınlansa teslimi DURACAK açık emir (B + C)', (select count(*) from sinif where s in ('B', 'C'))::text
order by 1;
