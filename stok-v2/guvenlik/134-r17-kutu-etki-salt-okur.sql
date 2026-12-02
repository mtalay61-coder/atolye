-- =====================================================================================================================
--  134-r17-kutu-etki-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz (2 Aralık). Paket R sürüm 17 kurulmadan ÖNCE canlıda çalıştırılır.
--  Sürüm 17'nin tek değişikliği: iş verilirken "verilen hammadde"ye yazılmış kutu (çoğu "İşi Ver"in dokunulmayan hücreye otomatik yazdığı
--  reçete VARSAYILAN rengi) artık kutu SEÇİMİ sayılmaz; seçim yalnız emirdeki ambalaj kaydı (renk ya da "Kutusuz").
--  Listeler: kutunun düştüğü adımda AÇIK (verilmiş, teslim alınmamış) işler, emirde kutu seçimi YOK:
--    V  verilen hammaddede kutu VAR  → bugün (R16) varsayılan / verilen kutu düşerek teslim alınabilir; R17'de KR099 ile durur (kutu seçilmeli)
--    Y  verilen hammaddede kutu YOK  → bugün de (R16) KR099 ile durur; R17 bunu değiştirmez
--  Verilen kaydın otomatik mi elle mi yazıldığı kayıttan ANLAŞILAMAZ; sorgu tahmin etmez, yalnız kaydı (renk, verilen, reçete beklentisi) gösterir.
--  Kural sunucudakiyle aynı: değişken ambalaj (ambalajDegisken; alan yoksa malzeme tipi Ambalaj ve kategori Mamul değil), satır emrin rengine uyar
--  (rct_mamul_renk_uygun), "kullanılmaz" değil; tamirde yalnız seçilen hammaddeler; eski kalan iş (hammaddeDusuldu, düşülen listesi yok) muaf.
--  SQL Editor: tamamını yapıştırıp Run. Tek sonuç tablosu: sira | bolum | anahtar | ayrinti.
-- =====================================================================================================================
with rec as (
  select u.id as urun_id, u.ad as urun_ad, r.x
    from public.urunler u cross join lateral jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) as r(x)
   where nullif(btrim(coalesce(r.x ->> 'id', '')), '') is not null
     and exists (select 1 from public.urunler h where h.id = r.x ->> 'hammaddeUrunId')
),
kutu as (
  select distinct rec.urun_id, rec.urun_ad, coalesce(rec.x ->> 'proses', '') as proses, rec.x ->> 'hammaddeUrunId' as hid, h.ad as hammadde_ad
    from rec join public.urunler h on h.id = rec.x ->> 'hammaddeUrunId'
   where case when rec.x ? 'ambalajDegisken' then coalesce(rec.x ->> 'ambalajDegisken', '') = 'true'
              else coalesce(h.kategori, '') <> 'Mamul' and coalesce(h.malzeme_tipi, '') = 'Ambalaj' end
),
acik_is as (
  select a.id as atama_id, a.proses, coalesce(a.tamir_mi, false) as tamir,
         case when jsonb_typeof(a.tamir_hammaddeler) = 'array' then a.tamir_hammaddeler else '[]'::jsonb end as tamir_h,
         case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end as verilen,
         (coalesce(a.ek ->> 'hammaddeDusuldu', '') = 'true' and jsonb_typeof(a.ek -> 'dusulenHammaddeler') is distinct from 'array') as eski_kalan,
         u.id as uretim_id, u.siparis_no, u.urun_id, u.renk, nullif(btrim(coalesce(u.ek ->> 'renkId', '')), '') as renk_id,
         case when jsonb_typeof(to_jsonb(u.ambalaj)) = 'object' then to_jsonb(u.ambalaj) else '{}'::jsonb end as amb
    from public.uretim_atamalari a join public.uretim u on u.id = a.uretim_id
   where coalesce(a.verildi_mi, false) and not coalesce(a.tamamlandi_mi, false) and u.urun_id is not null
),
liste as (
  select distinct i.atama_id, i.siparis_no, k.urun_ad, i.renk, i.proses, k.hammadde_ad, k.hid, i.verilen
    from acik_is i join kutu k on k.urun_id = i.urun_id and k.proses = coalesce(i.proses, '')
   where not i.eski_kalan and (not i.tamir or i.tamir_h ? k.hid)
     and coalesce(i.amb ->> 'kutusuz', '') <> 'true' and coalesce(i.amb ->> 'renk', '') = ''
     and exists (select 1 from rec r where r.urun_id = k.urun_id and coalesce(r.x ->> 'proses', '') = k.proses and r.x ->> 'hammaddeUrunId' = k.hid
                   and coalesce(r.x ->> 'kullanilmaz', '') <> 'true' and public.rct_mamul_renk_uygun(r.x, k.urun_id, i.renk, i.renk_id))
),
siniflı as (
  select l.*, exists (select 1 from jsonb_object_keys(l.verilen) z where z like l.hid || '|%') as verilende,
         (select string_agg(coalesce(v ->> 'renk', split_part(z, '|', 2)) || ' · verilen ' || coalesce(v ->> 'verilen', '?') || ' / reçete ' || coalesce(v ->> 'beklenen', '?'), '; ')
            from jsonb_each(l.verilen) e(z, v) where z like l.hid || '|%') as verilen_kutu
    from liste l
)
select 0 as sira, 'ÖZET' as bolum, 'sürüm' as anahtar,
       'Paket R ' || public.rct_surum()::text || ' · V (R17 ile durur) ' || (select count(*) from siniflı where verilende)::text
       || ' · Y (bugün de durur) ' || (select count(*) from siniflı where not verilende)::text as ayrinti
union all select 1, 'V · verilende kutu var, emirde seçim yok — R16 kabul eder, R17 KR099', coalesce(siparis_no, '-') || ' · ' || urun_ad || ' · ' || coalesce(renk, '?') || ' · ' || proses || ' · iş ' || atama_id,
       hammadde_ad || ' · ' || coalesce(verilen_kutu, '-')
  from siniflı where verilende
union all select 2, 'Y · verilende kutu yok, emirde seçim yok — R16 de KR099', coalesce(siparis_no, '-') || ' · ' || urun_ad || ' · ' || coalesce(renk, '?') || ' · ' || proses || ' · iş ' || atama_id,
       hammadde_ad
  from siniflı where not verilende
order by 1, 3;
