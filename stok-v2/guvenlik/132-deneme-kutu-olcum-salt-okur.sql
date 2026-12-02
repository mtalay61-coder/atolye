-- =====================================================================================================================
--  132-deneme-kutu-olcum-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, fonksiyon kurmaz (2 Aralık).
--  Paket R sürüm 16 + istemci 1.744.106 ile AYRI DENEME ÜRETİMİNDE kutu denemesi (130 §9): kutu seçilmeden teslim engeli,
--  "Kutusuz" teslimde kutu düşmemesi, teslimin geri alınması. 114 ölçümünün aynısı + R16 kutu kuralları:
--    P · BEKLENEN (koddan, 1.744.106 + R16): kutu kartı emrin ambalajına göre — "Kutusuz" → düşülmez; renk seçili → o renk düşülür;
--        seçim yok → "Teslim Al" kapalı (istemci); "bu renkte kullanılmaz" satırı düşülmez. Verilen hammaddedeki kutu da aynı kurala uyar.
--    A · üretim (ambalaj, bölüm tahakkuku sayısı ve içeriği)   B · atamalar   C · fişler (iptaller DAHİL)   D · fiş satırları
--    E · reçete satırları (kutu / kullanılmaz işaretli)   S · STOK (mamul + reçete hammaddelerinin, kutu dahil, bütün varyantları)
--    K · CARİ (atamadaki personel bakiyesi + bu üretimin cari satırları)   X · bu üretim dışı hareket (son 1 gün)   Z · özet
--  Aynı dosya her ölçümde (Ö0, Ö1, Ö2, Ö3) çalıştırılır. TEK DEĞİŞTİRİLECEK YER: 'BURAYA-TAKIP-KODU'.
--  Kod bulunamazsa ya da birden çok üretime uyarsa yalnız "UYARI" satırı döner. Önkoşul: Paket R sürüm 16.
--  Ürün / cari / personel adları sizin verinizdir; paylaşmadan önce bakın. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with parametre as (select 'BURAYA-TAKIP-KODU'::text as kod),
aday as (select u.* from public.uretim u, parametre p where u.takip_kodu = p.kod or u.siparis_no = p.kod),
ur as (select * from aday where (select count(*) from aday) = 1),
fis as (
  select f.* from public.stk_fis f
   where f.uretim_id in (select id from ur)
      or exists (select 1 from public.stk_hareket x where x.fis_id = f.id and x.uretim_id in (select id from ur))
),
rec as (
  select s.x from public.urunler p join ur on ur.urun_id = p.id
   cross join lateral jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) as s(x)
),
urunler_k as (
  select urun_id as id from ur
  union select x ->> 'hammaddeUrunId' from rec where coalesce(x ->> 'hammaddeUrunId', '') <> ''
),
personel as (select distinct a.personel_id as id from public.uretim_atamalari a where a.uretim_id in (select id from ur) and coalesce(a.personel_id, '') <> ''),
cari_satir as (
  select c.* from public.car_hareket c
   where c.uretim_id in (select id from ur) or c.fis_no in (select id from fis)
),
-- BEKLENEN (koddan, yayındaki 1.744.90: 079-uretim-teslim `uretimProsesAtamaTeslimAl`, 310 `atamaHammaddeleri`, 015 `iscilikBolumu`).
u_dag as (select coalesce(jsonb_object_agg(e ->> 'beden', e -> 'miktar'), '{}'::jsonb) as dag from ur
           cross join lateral jsonb_array_elements(case when jsonb_typeof(ur.beden_miktarlari) = 'array' then ur.beden_miktarlari else '[]'::jsonb end) e),
adim as (select y.x ->> 'proses' as proses, y.n, count(*) over () as adim_sayisi, coalesce(y.x ->> 'araProsesMi', '') = 'true' as ara
           from ur cross join lateral jsonb_array_elements(case when jsonb_typeof(ur.proses_ilerleme) = 'array' then ur.proses_ilerleme else '[]'::jsonb end)
           with ordinality as y(x, n)),
-- Her adım için hedef: açık (verilmiş, teslim alınmamış, tamir olmayan) atama varsa ONUN beden dağılımı / personeli / verilen hammaddesi;
-- adıma hiç atama yapılmamışsa plan (üretimin bütün bedenleri, personel henüz yok). Teslim alınmış (açık ataması kalmamış) adım burada görünmez.
hedef as (
  select a2.n, a2.proses, a2.adim_sayisi, a2.ara, at.id as atama_id, at.personel_id, at.beden_miktarlari as dag, at.ek as aek
    from adim a2 join public.uretim_atamalari at on at.uretim_id = (select id from ur) and at.proses = a2.proses
   where coalesce(at.verildi_mi, false) and not coalesce(at.tamamlandi_mi, false) and not coalesce(at.tamir_mi, false)
  union all
  select a2.n, a2.proses, a2.adim_sayisi, a2.ara, null, null, (select dag from u_dag), '{}'::jsonb
    from adim a2
   where not exists (select 1 from public.uretim_atamalari at where at.uretim_id = (select id from ur) and at.proses = a2.proses)
),
hedef2 as (
  select h.*, (select coalesce(sum(case when jsonb_typeof(v) = 'number' then v::text::numeric else 0 end), 0) from jsonb_each(case when jsonb_typeof(h.dag) = 'object' then h.dag else '{}'::jsonb end) d(k, v)) as toplam,
         (select case when jsonb_typeof(p.proses_ucretleri -> h.proses) = 'number' then (p.proses_ucretleri ->> h.proses)::numeric
                      when jsonb_typeof(p.proses_ucretleri -> h.proses) = 'string' and (p.proses_ucretleri ->> h.proses) ~ '[0-9]'
                       and translate(p.proses_ucretleri ->> h.proses, '0123456789.', '') = '' and (p.proses_ucretleri ->> h.proses) not like '%.%.%'
                      then (p.proses_ucretleri ->> h.proses)::numeric else 0 end
            from public.urunler p where p.id = (select urun_id from ur)) as ucret,
         c.unvan as personel_ad, coalesce(c.ek ->> 'altTip', '') = 'Fasoncu' as fasoncu,
         (select b.x ->> 'ad' from public.tanimlar t cross join lateral jsonb_array_elements(case when jsonb_typeof(t.veri -> 'bolumler') = 'array' then t.veri -> 'bolumler' else '[]'::jsonb end) with ordinality b(x, i)
           where t.id = 'tekil' and h.personel_id is not null
             and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(b.x -> 'personel') = 'array' then b.x -> 'personel' else '[]'::jsonb end) pe where pe ->> 'cariId' = h.personel_id)
           order by b.i limit 1) as kisi_bolumu,
         (select b.x ->> 'ad' from public.tanimlar t cross join lateral jsonb_array_elements(case when jsonb_typeof(t.veri -> 'bolumler') = 'array' then t.veri -> 'bolumler' else '[]'::jsonb end) with ordinality b(x, i)
           where t.id = 'tekil' and jsonb_typeof(b.x -> 'prosesler') = 'array' and (b.x -> 'prosesler') ? h.proses
           order by b.i limit 1) as proses_bolumu
    from hedef h left join public.cariler c on c.id = h.personel_id
),
hedef3 as (select h.*, case when h.fasoncu then null else coalesce(h.kisi_bolumu, h.proses_bolumu) end as bolum from hedef2 h),
-- Reçete hesabı: proses = adım, mamul rengi üretimin rengine uyan (kimlikle; yoksa adla — rct_mamul_renk_uygun = istemci receteSatiriMamulRenginde),
-- adet = "Tüm Bedenler" ise toplam, değilse satırın bedenine düşen adet (rct_teslim_bedeni = istemci receteSatiriBedenAdi).
recete_hesap as (
  select h.n, h.proses, h.atama_id, x,
         public.rct_mamul_renk_uygun(x, (select urun_id from ur), (select renk from ur), (select ek ->> 'renkId' from ur)) as renk_uyar,
         case when x ->> 'mamulBeden' = 'Tüm Bedenler' then h.toplam
              else coalesce((h.dag ->> public.rct_teslim_bedeni(x, (select urun_id from ur), case when jsonb_typeof(h.dag) = 'object' then h.dag else '{}'::jsonb end, (select ek -> 'olcuIdleri' from ur)))::numeric, 0) end as adet,
         case when jsonb_typeof(x -> 'miktar') = 'number' then (x ->> 'miktar')::numeric else null end as birim_miktar,
         coalesce(x ->> 'kullanilmaz', '') = 'true' as kullanilmaz,
         case when x ? 'ambalajDegisken' then coalesce(x ->> 'ambalajDegisken', '') = 'true'
              else exists (select 1 from public.urunler hp where hp.id = x ->> 'hammaddeUrunId' and coalesce(hp.kategori, '') <> 'Mamul' and coalesce(hp.malzeme_tipi, '') = 'Ambalaj') end as kutu
    from hedef3 h cross join rec where coalesce(x ->> 'proses', '') = h.proses
),
amb as (select case when jsonb_typeof(to_jsonb(ur.ambalaj)) = 'object' then to_jsonb(ur.ambalaj) else '{}'::jsonb end as a from ur),
kutu_hid as (select distinct x ->> 'hammaddeUrunId' as hid from rec
              where case when x ? 'ambalajDegisken' then coalesce(x ->> 'ambalajDegisken', '') = 'true'
                         else exists (select 1 from public.urunler hp where hp.id = x ->> 'hammaddeUrunId' and coalesce(hp.kategori, '') <> 'Mamul' and coalesce(hp.malzeme_tipi, '') = 'Ambalaj') end),
beklenen as (
  select lpad(h.n::text, 2, '0') || ' ' || h.proses || ' · 0 · ' ||
         concat_ws(' · ', case when h.atama_id is null then 'PLAN (iş henüz verilmedi; personel yok)' else 'atama ' || h.atama_id || ' · personel ' || coalesce(h.personel_ad, h.personel_id, '-') end,
                   'teslim adedi ' || h.toplam::text || ' ' || coalesce(h.dag::text, '-'),
                   'adım ' || h.n || '/' || h.adim_sayisi || case when h.ara then ' (ara proses — iş verilirken kendiliğinden tamamlanır, bu ölçüm dışı)' else '' end) as satir
    from hedef3 h
  union all
  select lpad(h.n::text, 2, '0') || ' ' || h.proses || ' · 1 HAMMADDE (verilen — teslimde BU düşülür) · ' || coalesce((select hp.ad from public.urunler hp where hp.id = v ->> 'urunId'), v ->> 'ad', v ->> 'urunId', '?') || ' · '
         || coalesce(nullif(v ->> 'renk', ''), 'renksiz') || ' / ' || coalesce(nullif(v ->> 'beden', ''), 'ölçüsüz') || ' · çıkış −' || coalesce(v ->> 'verilen', '?')
         || ' ' || coalesce(v ->> 'birim', '') || ' (reçete beklentisi ' || coalesce(v ->> 'beklenen', '?') || case when (v ->> 'verilen') is distinct from (v ->> 'beklenen') then ' — ELLE DEĞİŞTİRİLMİŞ' else '' end || ')'
         || case when (v ->> 'urunId') not in (select hid from kutu_hid) then ''
                 when coalesce((select a ->> 'kutusuz' from amb), '') = 'true' then ' · KUTU: emir "Kutusuz" → bu satır DÜŞÜLMEZ'
                 when coalesce((select a ->> 'renk' from amb), '') = '' then ' · KUTU: emirde seçim YOK → "Teslim Al" kapalı (kutu seçilmeden teslim alınmaz)'
                 when coalesce(v ->> 'renk', '') = (select a ->> 'renk' from amb) then ' · KUTU: seçilen renk ile aynı → bu verilen miktar düşülür'
                 else ' · KUTU: seçilen renk "' || (select a ->> 'renk' from amb) || '" farklı → bu satır yerine reçete hesabıyla seçilen renk düşülür' end
    from hedef3 h cross join lateral jsonb_each(case when jsonb_typeof(h.aek -> 'verilenHammaddeler') = 'object' then h.aek -> 'verilenHammaddeler' else '{}'::jsonb end) e(k, v)
  union all
  select lpad(r.n::text, 2, '0') || ' ' || r.proses || ' · 2 reçete hesabı · ' || coalesce(hp.ad, x ->> 'hammaddeUrunId', '?') || ' · ' || coalesce(nullif(x ->> 'renk', ''), 'renksiz')
         || ' / ' || coalesce(nullif(x ->> 'beden', ''), 'ölçüsüz') || ' · satır ' || coalesce(x ->> 'id', '?') || ' · mamul ' || coalesce(x ->> 'mamulRenk', '-') || ' / ' || coalesce(x ->> 'mamulBeden', '-')
         || case when r.kutu then ' · [KUTU]' else '' end
         || ' · ' || case when not coalesce(r.renk_uyar, false) then 'mamul rengi UYMUYOR → düşülmez'
                          when r.kullanilmaz then '"bu renkte kullanılmaz" → düşülmez'
                          when r.kutu and coalesce((select a ->> 'kutusuz' from amb), '') = 'true' then 'emir "Kutusuz" → DÜŞÜLMEZ'
                          when r.kutu and coalesce((select a ->> 'renk' from amb), '') = '' and r.adet > 0 then 'kutu seçilmemiş → "Teslim Al" kapalı; seçim yapılınca hesaplanır'
                          when r.kutu and r.adet > 0 and r.birim_miktar is not null then 'seçilen renk "' || (select a ->> 'renk' from amb) || '" düşülür −' || round(r.birim_miktar * r.adet, 2)::text || ' (' || r.birim_miktar::text || ' × ' || r.adet::text || ')'
                          when r.adet = 0 then 'bu teslimde bu bedenden adet yok → düşülmez'
                          when r.birim_miktar is null then 'miktar sayı değil → ?'
                          else 'düşülür −' || round(r.birim_miktar * r.adet, 2)::text || ' (' || r.birim_miktar::text || ' × ' || r.adet::text || ')' end
    from recete_hesap r left join public.urunler hp on hp.id = x ->> 'hammaddeUrunId'
  union all
  select lpad(h.n::text, 2, '0') || ' ' || h.proses || ' · 3 MAMUL · ' ||
         case when h.ara then 'ara proses — ölçüm dışı'
              when h.n = h.adim_sayisi then 'GİRİŞ VAR (son proses): ' || coalesce((select string_agg((select renk from ur) || ' / ' || d.k || ' +' || d.v::text, ', ' order by d.k)
                                                                              from jsonb_each(case when jsonb_typeof(h.dag) = 'object' then h.dag else '{}'::jsonb end) d(k, v)), '-')
              else 'GİRİŞ YOK — son proses değil (adım ' || h.n || '/' || h.adim_sayisi || '); mamul yalnız son proseste girer' end
    from hedef3 h
  union all
  select lpad(h.n::text, 2, '0') || ' ' || h.proses || ' · 4 İŞÇİLİK · ' ||
         case when h.ucret <= 0 then 'YOK — ürünün bu proses ücreti 0 / tanımsız'
              when h.atama_id is null then 'ücret ' || h.ucret::text || ' × ' || h.toplam::text || ' = ' || (h.ucret * h.toplam)::text
                   || ' · personele göre: fasoncu ya da bölümsüz personel → cari ALACAK; bölüm üyesi ya da proses bölümü (' || coalesce(h.proses_bolumu, 'yok') || ') → cariye yazılmaz, bölüm tahakkuku'
              when h.bolum is not null then 'cari satırı YOK — bölüm "' || h.bolum || '" tahakkuku ' || h.ucret::text || ' × ' || h.toplam::text || ' = ' || (h.ucret * h.toplam)::text || ' (üretim kaydına)'
              else 'cari ALACAK ' || (h.ucret * h.toplam)::text || ' TRY → ' || coalesce(h.personel_ad, h.personel_id) || ' (' || h.ucret::text || ' × ' || h.toplam::text || ')' end
    from hedef3 h
  union all
  select lpad(h.n::text, 2, '0') || ' ' || h.proses || ' · 5 FİŞ · ' ||
         case when exists (select 1 from recete_hesap r where r.n = h.n and coalesce(r.renk_uyar, false) and r.adet > 0)
                or jsonb_typeof(h.aek -> 'verilenHammaddeler') = 'object' and h.aek -> 'verilenHammaddeler' <> '{}'::jsonb
                or (h.n = h.adim_sayisi and h.toplam > 0) then '1 ÜRT stok fişi (hammadde / mamul' || case when h.ucret > 0 and h.bolum is null and h.personel_id is not null then ' + işçilik' else '' end || ' satırları tek fişte)'
              when h.ucret > 0 and h.bolum is null and h.personel_id is not null then '1 ÜRT para fişi (yalnız işçilik)'
              else 'FİŞ KESİLMEZ — bu adım deneme için UYGUN DEĞİL' end
    from hedef3 h
),
sonuc as (
  select 0 as sira, 'UYARI' as bolum,
         'takip kodu ' || (select kod from parametre) || ' için ' || (select count(*) from aday) || ' üretim bulundu — tam 1 olmalı; kodu düzeltip yeniden çalıştırın' as satir
   where (select count(*) from aday) <> 1
  union all
  select 1, 'P · BEKLENEN (koddan)', satir from beklenen where (select count(*) from ur) = 1
  union all
  select 2, 'A · üretim',
         concat_ws(' · ', 'id ' || u.id, 'takip ' || coalesce(u.takip_kodu, u.siparis_no, '?'), 'ürün ' || coalesce(p.ad, u.urun_id), 'renk ' || coalesce(u.renk, '?'),
                   'adet ' || u.adet::text, 'bedenler ' || coalesce(u.beden_miktarlari::text, '-'), 'aşama ' || coalesce(u.asama, '?'),
                   'stoğa eklendi ' || coalesce(u.stoga_eklendi_mi::text, '-'), 'sipariş bağı ' || coalesce(nullif(u.rezervasyon_siparis_id, ''), 'YOK'),
                   'ambalaj ' || coalesce(nullif(nullif(u.ambalaj::text, 'null'), '""'), 'yok'), 'bölüm tahakkuku ' || coalesce(jsonb_array_length(case when jsonb_typeof(u.ek -> 'bolumTahakkuklari') = 'array' then u.ek -> 'bolumTahakkuklari' end), 0))
    from ur u left join public.urunler p on p.id = u.urun_id
  union all
  select 2, 'A · sunucu', 'Paket R sürüm ' || public.rct_surum()::text || ' (16 olmalı) · bölüm tahakkuku içeriği ' || coalesce((select u.ek -> 'bolumTahakkuklari' from ur u)::text, 'yok')
   where (select count(*) from ur) = 1
  union all
  select 3, 'A · adım',
         lpad(y.n::text, 2, '0') || ' · ' || coalesce(y.x ->> 'proses', '?') || case when y.x ->> 'araProsesMi' = 'true' then ' (ara)' else '' end
         || ' · verildi ' || coalesce(y.x ->> 'verildiMi', '-') || ' · tamamlandı ' || coalesce(y.x ->> 'tamamlandiMi', '-')
    from ur u cross join lateral jsonb_array_elements(case when jsonb_typeof(u.proses_ilerleme) = 'array' then u.proses_ilerleme else '[]'::jsonb end)
         with ordinality as y(x, n)
  union all
  select 4, 'B · atama',
         concat_ws(' · ', 'proses ' || a.proses, 'personel ' || coalesce(c.unvan, a.personel_id, '-'), 'miktar ' || a.miktar::text,
                   'bedenler ' || coalesce(a.beden_miktarlari::text, '-'), 'verildi ' || coalesce(a.verildi_mi::text, '-'),
                   'teslim ' || coalesce(a.tamamlandi_mi::text, '-'), 'teslim zamanı ' || coalesce(a.tamamlanma_tarihi::text, 'yok'), 'tamir ' || coalesce(a.tamir_mi::text, '-'),
                   'sonuc ' || coalesce(a.sonuc::text, 'yok'), 'fisNo ' || coalesce(a.ek ->> 'fisNo', 'yok'),
                   'verilen hammadde anahtarı ' || coalesce((select count(*) from jsonb_object_keys(case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end)), 0),
                   'atama ' || a.id)
    from public.uretim_atamalari a left join public.cariler c on c.id = a.personel_id where a.uretim_id in (select id from ur)
  union all
  select 5, 'C · stok fişi',
         concat_ws(' · ', 'fiş ' || f.id, 'tür ' || coalesce(f.tur, '?'), 'kaynak ' || coalesce(f.kaynak, '?'),
                   case when f.iptal then 'İPTAL ' || coalesce(to_char(f.iptal_zamani at time zone 'UTC', 'YYYY-MM-DD HH24:MI'), '') || ' UTC · sebep ' || coalesce(f.iptal_sebebi, '-')
                        else 'geçerli' end,
                   'işaret receteTuketimi ' || coalesce(f.ek ->> 'receteTuketimi', 'YOK'), 'eski ad ' || coalesce(f.ek ->> 'uretimFisAdi', '-'),
                   'satır ' || (select count(*) from public.stk_hareket h where h.fis_id = f.id)
                   || ' (iptal işaretli ' || (select count(*) from public.stk_hareket h where h.fis_id = f.id and h.iptal) || ')',
                   'oluşturma ' || to_char(f.olusturma at time zone 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC')
    from fis f
  union all
  select 6, 'D · stok satırı',
         concat_ws(' · ', 'fiş ' || h.fis_id, 'ürün ' || coalesce(p.ad, h.urun_id), coalesce(r.ad, 'renksiz') || ' / ' || coalesce(o.ad, 'ölçüsüz'),
                   'miktar ' || h.miktar::text, 'kaynak ' || coalesce(h.kaynak, '?'),
                   case when h.iptal or f.iptal then 'İPTAL' else 'geçerli' end,
                   'reçete satırı ' || coalesce(nullif(h.ek ->> 'receteSatirId', ''), 'YOK'), 'satır ' || h.id)
    from public.stk_hareket h join fis f on f.id = h.fis_id
    left join public.urunler p on p.id = h.urun_id left join public.stk_varyant v on v.id = h.varyant_id
    left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
  union all
  select 7, 'E · reçete satırı',
         concat_ws(' · ', 'satır ' || coalesce(x ->> 'id', '?'), 'hammadde ' || coalesce(hp.ad, x ->> 'hammaddeUrunId', '?'),
                   'renk ' || coalesce(x ->> 'renk', '-'), 'ölçü ' || coalesce(x ->> 'beden', '-'),
                   'mamul rengi ' || coalesce(x ->> 'mamulRenk', '-'), 'mamul bedeni ' || coalesce(x ->> 'mamulBeden', '-'),
                   'miktar (adet başı) ' || coalesce(x ->> 'miktar', '?'), 'proses ' || coalesce(x ->> 'proses', '-'),
                   case when x ->> 'hammaddeUrunId' in (select hid from kutu_hid) then 'KUTU' end, case when coalesce(x ->> 'kullanilmaz', '') = 'true' then 'KULLANILMAZ' end)
    from rec left join public.urunler hp on hp.id = x ->> 'hammaddeUrunId'
  union all
  select 8, 'S · stok',
         concat_ws(' · ', coalesce(p.ad, s.urun_id), coalesce(s.renk_ad, 'renksiz') || ' / ' || coalesce(s.olcu_ad, 'ölçüsüz'),
                   case when s.urun_id in (select urun_id from ur) then 'MAMUL' else 'hammadde' end,
                   'stok ' || s.miktar::text, 'varyant ' || s.varyant_id)
    from public.stk_stok s left join public.urunler p on p.id = s.urun_id where s.urun_id in (select id from urunler_k)
  union all
  select 9, 'K · cari bakiye',
         concat_ws(' · ', coalesce(c.unvan, pr.id), 'para ' || coalesce(nullif(h.para_birimi, ''), 'TRY'),
                   'Borç ' || coalesce(sum(h.tutar) filter (where h.yon = 'Borç'), 0)::text,
                   'Alacak ' || coalesce(sum(h.tutar) filter (where h.yon = 'Alacak'), 0)::text,
                   'net (Borç − Alacak) ' || (coalesce(sum(h.tutar) filter (where h.yon = 'Borç'), 0) - coalesce(sum(h.tutar) filter (where h.yon = 'Alacak'), 0))::text,
                   'geçerli satır ' || count(h.id))
    from personel pr left join public.cariler c on c.id = pr.id
    left join public.car_hareket h on h.cari_id = pr.id and not h.iptal
   group by c.unvan, pr.id, coalesce(nullif(h.para_birimi, ''), 'TRY')
  union all
  select 10, 'K · bu üretimin cari satırı',
         concat_ws(' · ', 'fiş ' || coalesce(h.fis_no, '-'), 'cari ' || coalesce(c.unvan, h.cari_id), 'yön ' || coalesce(h.yon, '?'),
                   'tutar ' || h.tutar::text || ' ' || coalesce(nullif(h.para_birimi, ''), 'TRY'), case when h.iptal then 'İPTAL' else 'geçerli' end,
                   'açıklama ' || coalesce(h.aciklama, '-'), 'satır ' || h.id)
    from cari_satir h left join public.cariler c on c.id = h.cari_id
  union all
  select 11, 'X · bu üretim DIŞI hareket (son 1 gün)',
         concat_ws(' · ', 'fiş ' || h.fis_id, coalesce(p.ad, h.urun_id), 'miktar ' || h.miktar::text, case when h.iptal or f.iptal then 'İPTAL' else 'geçerli' end,
                   to_char(h.tarih at time zone 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC')
    from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id left join public.urunler p on p.id = h.urun_id
   where h.urun_id in (select id from urunler_k) and h.tarih > now() - interval '1 day' and h.fis_id not in (select id from fis)
  union all
  select 12, 'Z · özet',
         concat_ws(' · ', 'fiş ' || (select count(*) from fis) || ' (geçerli ' || (select count(*) from fis where not iptal) || ', iptal ' || (select count(*) from fis where iptal) || ')',
                   'mamul geçerli hareket toplamı ' || coalesce((select sum(h.miktar) from public.stk_hareket h join fis f on f.id = h.fis_id
                                                              where not h.iptal and not f.iptal and h.urun_id in (select urun_id from ur)), 0)::text,
                   'hammadde geçerli hareket toplamı ' || coalesce((select sum(h.miktar) from public.stk_hareket h join fis f on f.id = h.fis_id
                                                              where not h.iptal and not f.iptal and h.urun_id not in (select urun_id from ur)), 0)::text,
                   'cari satır ' || (select count(*) from cari_satir) || ' (geçerli ' || (select count(*) from cari_satir where not iptal)
                   || ', toplam geçerli tutar ' || coalesce((select sum(tutar) from cari_satir where not iptal), 0)::text || ')')
   where (select count(*) from ur) = 1
)
select sira, bolum, satir from sonuc order by sira, satir;
