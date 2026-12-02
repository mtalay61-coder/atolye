-- =====================================================================================================================
--  126 — PAKET R SÜRÜM 16 (KR098, AÇIK-8) CANLI ETKİ TARAMASI — SALT OKUR. Hiçbir şey yazmaz, değiştirmez.
--  Canlıda Paket R sürüm 15 kurulu (rct_mamul_renk_uygun var). Sürüm 16 kurulsaydı:
--    A  açık (verilmiş, teslim alınmamış) işlerden hangisi KR098 ile dururdu — adımın bir hammadde grubu emrin rengine eşleştirilmemiş
--    B  reçete düzeyinde grup açıkları (ürün × mamul rengi × adım × hammadde grubu) — yeni üretimde teslimi durduracak olanlar
--    C  MUAF tutulan değişken ambalaj açıkları (bilgi; karar maddesi)
--    D  reçetede "bu renkte kullanılmaz" satırı (1.744.102 öncesi 0 olmalı)
--  Kural sunucudakiyle aynı: satır kimlikli, hammaddesi kayıtlı, prosesi adım; grup = hammadde + açıklama; renk uyumu rct_mamul_renk_uygun;
--  tamir işinde yalnız seçilen hammaddeler; önceki kısmi teslimde düşülen elle verilen hammadde muaf; eski kalan iş (liste yok) muaf.
--  SQL Editor: tamamını yapıştırıp Run. Tek sonuç tablosu: bolum | anahtar | ayrinti.
-- =====================================================================================================================
with rec as (
  select u.id as urun_id, u.ad as urun_ad, r.x
    from public.urunler u cross join lateral jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) as r(x)
   where nullif(btrim(coalesce(r.x ->> 'id', '')), '') is not null
     and exists (select 1 from public.urunler h where h.id = r.x ->> 'hammaddeUrunId')
),
grp as (   -- adım × hammadde grubu; değişken ambalaj işareti grup başına
  select rec.urun_id, rec.urun_ad, coalesce(rec.x ->> 'proses', '') as proses, (rec.x ->> 'hammaddeUrunId') as hid, coalesce(rec.x ->> 'aciklama', '') as aciklama,
         bool_or(case when rec.x ? 'ambalajDegisken' then coalesce(rec.x ->> 'ambalajDegisken', '') = 'true'
                      else coalesce(h.kategori, '') <> 'Mamul' and coalesce(h.malzeme_tipi, '') = 'Ambalaj' end) as degisken,
         min(h.ad) as hammadde_ad
    from rec join public.urunler h on h.id = rec.x ->> 'hammaddeUrunId'
   group by 1, 2, 3, 4, 5
),
acik_is as (
  select a.id as atama_id, a.proses, coalesce(a.tamir_mi, false) as tamir,
         case when jsonb_typeof(a.tamir_hammaddeler) = 'array' then a.tamir_hammaddeler else '[]'::jsonb end as tamir_h,
         case when jsonb_typeof(a.ek -> 'dusulenHammaddeler') = 'array' then a.ek -> 'dusulenHammaddeler' else '[]'::jsonb end as dusulen,
         (coalesce(a.ek ->> 'hammaddeDusuldu', '') = 'true' and jsonb_typeof(a.ek -> 'dusulenHammaddeler') is distinct from 'array') as eski_kalan,
         u.id as uretim_id, u.siparis_no, u.urun_id, u.renk, nullif(btrim(coalesce(u.ek ->> 'renkId', '')), '') as renk_id
    from public.uretim_atamalari a join public.uretim u on u.id = a.uretim_id
   where coalesce(a.verildi_mi, false) and not coalesce(a.tamamlandi_mi, false) and u.urun_id is not null
),
a_acik as (
  select i.siparis_no, g.urun_ad, i.renk, i.proses, g.hammadde_ad, g.aciklama, i.atama_id, g.degisken
    from acik_is i join grp g on g.urun_id = i.urun_id and g.proses = coalesce(i.proses, '')
   where not i.eski_kalan
     and (not i.tamir or i.tamir_h ? g.hid)
     and not exists (select 1 from jsonb_array_elements_text(i.dusulen) k where k like g.hid || '|%')
     and not exists (select 1 from rec r where r.urun_id = g.urun_id and coalesce(r.x ->> 'proses', '') = g.proses and r.x ->> 'hammaddeUrunId' = g.hid
                       and coalesce(r.x ->> 'aciklama', '') = g.aciklama and public.rct_mamul_renk_uygun(r.x, g.urun_id, i.renk, i.renk_id))
),
mamul_renk as (   -- mamulün kendi renkleri (stok varyantları; renk kaydı adıyla ve kimliğiyle)
  select distinct v.urun_id, r.ad as renk, r.id as renk_id
    from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id
   where coalesce(v.aktif, true) and exists (select 1 from public.urunler m where m.id = v.urun_id and m.kategori = 'Mamul')
),
b_acik as (
  select g.urun_ad, m.renk, g.proses, g.hammadde_ad, g.aciklama, g.degisken
    from grp g join mamul_renk m on m.urun_id = g.urun_id
   where not exists (select 1 from rec r where r.urun_id = g.urun_id and coalesce(r.x ->> 'proses', '') = g.proses and r.x ->> 'hammaddeUrunId' = g.hid
                       and coalesce(r.x ->> 'aciklama', '') = g.aciklama and public.rct_mamul_renk_uygun(r.x, g.urun_id, m.renk, m.renk_id))
)
select 0 as sira, 'ÖZET' as bolum, 'sürüm' as anahtar, 'Paket R ' || public.rct_surum()::text || ' · açık iş ' || (select count(*) from acik_is)::text as ayrinti
union all select 1, 'A · R16 ile DURACAK açık iş', 'toplam', (select count(distinct atama_id) from a_acik where not degisken)::text || ' iş · ' || (select count(*) from a_acik where not degisken)::text || ' grup açığı'
union all select 2, 'A · R16 ile DURACAK açık iş', siparis_no || ' · ' || urun_ad || ' · ' || coalesce(renk, '?') || ' · ' || proses || ' · iş ' || atama_id, hammadde_ad || case when aciklama <> '' then ' (' || aciklama || ')' else '' end || ' — bu renge eşleştirilmemiş'
  from a_acik where not degisken
union all select 3, 'B · reçete grup açığı (yeni üretimde durur)', 'toplam', (select count(*) from b_acik where not degisken)::text || ' açık · ' || (select count(distinct urun_ad) from b_acik where not degisken)::text || ' ürün'
union all select 4, 'B · reçete grup açığı (yeni üretimde durur)', urun_ad || ' · ' || renk || ' · ' || proses, hammadde_ad || case when aciklama <> '' then ' (' || aciklama || ')' else '' end
  from b_acik where not degisken
union all select 5, 'C · MUAF değişken ambalaj açığı (bilgi)', 'toplam', (select count(*) from b_acik where degisken)::text || ' reçete açığı · ' || (select count(*) from a_acik where degisken)::text || ' açık iş'
union all select 6, 'D · "bu renkte kullanılmaz" satırı', 'toplam', (select count(*) from rec where coalesce(x ->> 'kullanilmaz', '') = 'true')::text
order by 1, 3, 4;
