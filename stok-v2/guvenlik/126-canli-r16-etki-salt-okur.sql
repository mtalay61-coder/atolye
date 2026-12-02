-- =====================================================================================================================
--  126 — PAKET R SÜRÜM 16 CANLI ETKİ TARAMASI (sürüm 2: kart bazlı, pozisyon kuralı, kutu dahil) — SALT OKUR. Hiçbir şey yazmaz.
--  Canlıda Paket R sürüm 15 kurulu (rct_mamul_renk_uygun var). Sürüm 16 kurulsaydı:
--    A  açık (verilmiş, teslim alınmamış) işlerden hangisi KR098 ile dururdu — adımdaki bir KART emrin rengine eşleştirilmemiş
--    B  reçete kart açıkları (ürün × mamul rengi × adım × kart) — yeni üretimde o adımın teslimi durur
--    C  açık işlerden hangisi KR099 ile dururdu — kutu adımında, emirde kutu rengi de "kutusuz" da seçilmemiş
--    D  reçetede "bu renkte kullanılmaz" satırı (1.744.104 öncesi 0 olmalı)
--    E  bilgi: kutu adımına henüz gelmemiş açık üretimlerden kutu seçimi olmayanlar (şimdi durmaz; kutu adımında seçilmeli)
--  Kural sunucudakiyle aynı: satır kimlikli, hammaddesi kayıtlı, prosesi adım; KART = hammadde + açıklama + eklemeId; "N. Renk" kartı yalnız
--  N'inci bileşeni olan renkte; renk uyumu rct_mamul_renk_uygun; tamirde yalnız seçilenler; önceki kısmi teslimde düşülen elle verilen muaf;
--  eski kalan iş muaf; emir "kutusuz" ise kutu kartı aranmaz. Değişken ambalaj (kutu) ARTIK MUAF DEĞİL.
--  SQL Editor: tamamını yapıştırıp Run. Tek sonuç tablosu: sira | bolum | anahtar | ayrinti.
-- =====================================================================================================================
with rec as (
  select u.id as urun_id, u.ad as urun_ad, r.x
    from public.urunler u cross join lateral jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) as r(x)
   where nullif(btrim(coalesce(r.x ->> 'id', '')), '') is not null
     and exists (select 1 from public.urunler h where h.id = r.x ->> 'hammaddeUrunId')
),
kart as (
  select rec.urun_id, rec.urun_ad, coalesce(rec.x ->> 'proses', '') as proses, (rec.x ->> 'hammaddeUrunId') as hid, coalesce(rec.x ->> 'aciklama', '') as aciklama,
         coalesce(rec.x ->> 'eklemeId', '') as ekleme,
         bool_or(case when rec.x ? 'ambalajDegisken' then coalesce(rec.x ->> 'ambalajDegisken', '') = 'true'
                      else coalesce(h.kategori, '') <> 'Mamul' and coalesce(h.malzeme_tipi, '') = 'Ambalaj' end) as kutu,
         min(h.ad) as hammadde_ad
    from rec join public.urunler h on h.id = rec.x ->> 'hammaddeUrunId'
   group by 1, 2, 3, 4, 5, 6
),
acik_is as (
  select a.id as atama_id, a.proses, coalesce(a.tamir_mi, false) as tamir,
         case when jsonb_typeof(a.tamir_hammaddeler) = 'array' then a.tamir_hammaddeler else '[]'::jsonb end as tamir_h,
         case when jsonb_typeof(a.ek -> 'dusulenHammaddeler') = 'array' then a.ek -> 'dusulenHammaddeler' else '[]'::jsonb end as dusulen,
         case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end as verilen,
         (coalesce(a.ek ->> 'hammaddeDusuldu', '') = 'true' and jsonb_typeof(a.ek -> 'dusulenHammaddeler') is distinct from 'array') as eski_kalan,
         u.id as uretim_id, u.siparis_no, u.urun_id, u.renk, nullif(btrim(coalesce(u.ek ->> 'renkId', '')), '') as renk_id,
         case when jsonb_typeof(to_jsonb(u.ambalaj)) = 'object' then to_jsonb(u.ambalaj) else '{}'::jsonb end as amb
    from public.uretim_atamalari a join public.uretim u on u.id = a.uretim_id
   where coalesce(a.verildi_mi, false) and not coalesce(a.tamamlandi_mi, false) and u.urun_id is not null
),
a_acik as (
  select i.siparis_no, k.urun_ad, i.renk, i.proses, k.hammadde_ad, k.aciklama, i.atama_id
    from acik_is i join kart k on k.urun_id = i.urun_id and k.proses = coalesce(i.proses, '')
   where not i.eski_kalan
     and (not i.tamir or i.tamir_h ? k.hid)
     and not (k.kutu and coalesce(i.amb ->> 'kutusuz', '') = 'true')
     and (not (k.aciklama similar to '[0-9]+. Renk')
          or case when coalesce(i.renk, '') ~ '^[0-9]+\s*-\s*\S'
                  then coalesce(array_length(string_to_array(substring(btrim(coalesce(i.renk, '')) from '^.+ - (.+)'), '/'), 1), 0) >= substring(k.aciklama from '^[0-9]+')::int
                  else substring(k.aciklama from '^[0-9]+')::int = 1 end)
     and not exists (select 1 from jsonb_array_elements_text(i.dusulen) z where z like k.hid || '|%')
     and not exists (select 1 from rec r where r.urun_id = k.urun_id and coalesce(r.x ->> 'proses', '') = k.proses and r.x ->> 'hammaddeUrunId' = k.hid
                       and coalesce(r.x ->> 'aciklama', '') = k.aciklama and coalesce(r.x ->> 'eklemeId', '') = k.ekleme
                       and public.rct_mamul_renk_uygun(r.x, k.urun_id, i.renk, i.renk_id))
),
mamul_renk as (
  select distinct v.urun_id, r.ad as renk, r.id as renk_id
    from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id
   where coalesce(v.aktif, true) and exists (select 1 from public.urunler m where m.id = v.urun_id and m.kategori = 'Mamul')
),
b_acik as (
  select k.urun_ad, m.renk, k.proses, k.hammadde_ad, k.aciklama, k.kutu
    from kart k join mamul_renk m on m.urun_id = k.urun_id
   where (not (k.aciklama similar to '[0-9]+. Renk')
          or case when coalesce(m.renk, '') ~ '^[0-9]+\s*-\s*\S'
                  then coalesce(array_length(string_to_array(substring(btrim(coalesce(m.renk, '')) from '^.+ - (.+)'), '/'), 1), 0) >= substring(k.aciklama from '^[0-9]+')::int
                  else substring(k.aciklama from '^[0-9]+')::int = 1 end)
     and not exists (select 1 from rec r where r.urun_id = k.urun_id and coalesce(r.x ->> 'proses', '') = k.proses and r.x ->> 'hammaddeUrunId' = k.hid
                       and coalesce(r.x ->> 'aciklama', '') = k.aciklama and coalesce(r.x ->> 'eklemeId', '') = k.ekleme
                       and public.rct_mamul_renk_uygun(r.x, k.urun_id, m.renk, m.renk_id))
),
c_kutu as (   -- kutu adımındaki açık iş, emirde seçim yok
  select distinct i.siparis_no, k.urun_ad, i.renk, i.proses, k.hammadde_ad, i.atama_id
    from acik_is i join kart k on k.urun_id = i.urun_id and k.proses = coalesce(i.proses, '') and k.kutu
   where not i.eski_kalan and (not i.tamir or i.tamir_h ? k.hid)
     and coalesce(i.amb ->> 'kutusuz', '') <> 'true' and coalesce(i.amb ->> 'renk', '') = ''
     and not exists (select 1 from jsonb_object_keys(i.verilen) z where z like k.hid || '|%')
     and exists (select 1 from rec r where r.urun_id = k.urun_id and coalesce(r.x ->> 'proses', '') = k.proses and r.x ->> 'hammaddeUrunId' = k.hid
                   and coalesce(r.x ->> 'kullanilmaz', '') <> 'true' and public.rct_mamul_renk_uygun(r.x, k.urun_id, i.renk, i.renk_id))
),
e_kutu as (   -- kutu adımı henüz tamamlanmamış, kutu seçimi yok (bilgi)
  select distinct u.siparis_no, u.renk, k.proses, k.hammadde_ad, p.ad as urun_ad
    from public.uretim u join public.urunler p on p.id = u.urun_id join kart k on k.urun_id = u.urun_id and k.kutu
   where coalesce(case when jsonb_typeof(to_jsonb(u.ambalaj)) = 'object' then to_jsonb(u.ambalaj) ->> 'kutusuz' end, '') <> 'true'
     and coalesce(case when jsonb_typeof(to_jsonb(u.ambalaj)) = 'object' then to_jsonb(u.ambalaj) ->> 'renk' end, '') = ''
     and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(u.proses_ilerleme) = 'array' then u.proses_ilerleme else '[]'::jsonb end) y
                  where coalesce(y ->> 'proses', '') = k.proses and coalesce(y ->> 'tamamlandiMi', '') <> 'true')
     and exists (select 1 from rec r where r.urun_id = k.urun_id and coalesce(r.x ->> 'proses', '') = k.proses and r.x ->> 'hammaddeUrunId' = k.hid
                   and coalesce(r.x ->> 'kullanilmaz', '') <> 'true' and public.rct_mamul_renk_uygun(r.x, k.urun_id, u.renk, nullif(btrim(coalesce(u.ek ->> 'renkId', '')), '')))
)
select 0 as sira, 'ÖZET' as bolum, 'sürüm' as anahtar, 'Paket R ' || public.rct_surum()::text || ' · açık iş ' || (select count(*) from acik_is)::text as ayrinti
union all select 1, 'A · KR098 ile DURACAK açık iş', 'toplam', (select count(distinct atama_id) from a_acik)::text || ' iş · ' || (select count(*) from a_acik)::text || ' kart açığı'
union all select 2, 'A · KR098 ile DURACAK açık iş', siparis_no || ' · ' || urun_ad || ' · ' || coalesce(renk, '?') || ' · ' || proses || ' · iş ' || atama_id, hammadde_ad || case when aciklama <> '' then ' (' || aciklama || ')' else '' end || ' — bu renge eşleştirilmemiş'
  from a_acik
union all select 3, 'B · reçete kart açığı (yeni üretimde durur)', 'toplam', (select count(*) from b_acik)::text || ' açık · ' || (select count(distinct urun_ad) from b_acik)::text || ' ürün · kutu kartı ' || (select count(*) from b_acik where kutu)::text
union all select 4, 'B · reçete kart açığı (yeni üretimde durur)', urun_ad || ' · ' || renk || ' · ' || proses, hammadde_ad || case when aciklama <> '' then ' (' || aciklama || ')' else '' end || case when kutu then ' [kutu]' else '' end
  from b_acik
union all select 5, 'C · KR099 ile DURACAK açık iş (kutu seçilmemiş)', 'toplam', (select count(*) from c_kutu)::text
union all select 6, 'C · KR099 ile DURACAK açık iş (kutu seçilmemiş)', siparis_no || ' · ' || urun_ad || ' · ' || coalesce(renk, '?') || ' · ' || proses || ' · iş ' || atama_id, hammadde_ad
  from c_kutu
union all select 7, 'D · "bu renkte kullanılmaz" satırı', 'toplam', (select count(*) from rec where coalesce(x ->> 'kullanilmaz', '') = 'true')::text
union all select 8, 'E · kutu adımı önünde, kutu seçimi yok (bilgi; şimdi durmaz)', 'toplam', (select count(distinct siparis_no) from e_kutu)::text || ' üretim'
union all select 9, 'E · kutu adımı önünde, kutu seçimi yok (bilgi; şimdi durmaz)', coalesce(siparis_no, '-') || ' · ' || urun_ad || ' · ' || coalesce(renk, '?'), proses || ' · ' || hammadde_ad
  from e_kutu
order by 1, 3, 4;
