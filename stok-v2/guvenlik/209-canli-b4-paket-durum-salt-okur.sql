-- =====================================================================================================================
--  209-canli-b4-paket-durum-salt-okur.sql — YALNIZ OKUR. Hiçbir şeyi değiştirmez. 38 ve 41'in YERİNE geçer (11 Aralık, #427).
--
--  NEDEN YENİ DOSYA: 38-canli-b4-durum-salt-okur.sql ve 41-canli-paket-durum-salt-okur.sql 27 Kasım durumunu bekler. Canlıya hizalı
--  yerel kopyada (den467) 208'den ÖNCE de "DUR" veriyorlar — yanlış alarm, üç nedenle (ölçüldü):
--    · fis_kes gövdesi sonraki paketlerle değişti: 5e4f82cc… → 7d5732a2… (207 de bu değeri bekler);
--    · b3a_yazma_koru 14 değil 15 tabloda (467'de eklenen urun_renk_gorselleri);
--    · 38'in 8. satırı "B3a / B3a-2 kurulu değil" bekler — ikisi de kurulu; 9. satır 117 işlev bekler (bilgi satırı).
--  208 kurulunca fis_iptal ve fis_iptal_toplu da 38 / 41'de "FARKLI" görünür. 38 ve 41 kayıt için DEĞİŞTİRİLMEDİ; bundan sonra bu
--  dosya koşulur.
--
--  GEVŞETME YOK: her işlev için yalnız açıkça adı konmuş TAM değer(ler) kabul edilir. İki değer kabul edilen tek yer 208'in beş
--  işlevi: "208 öncesi" ya da "208". Beşi AYNI durumda olmalı (karışık = yarım kurulum → DUR). CR dışındaki her fark "FARKLI — DUR".
--  Beklenen değerlerin kaynağı: canlı şema dökümünden kurulan yerel kopya (den467) ve 208 dosyası. Canlıda başka bir değer çıkarsa
--  DUR — nedeni araştırılmadan devam edilmez (otomatik düzeltme yok).
--  Satır sonundan bağımsız: gövdeler CR atılarak karşılaştırılır. Bu sorgu CRLF ile de yapıştırılabilir (satıra yayılan metin sabiti yok).
-- =====================================================================================================================
with b(sira, grup, imza, md5_a, ad_a, md5_b, ad_b) as (values
  (1,  'B4',   'public.fis_kes(jsonb)',                    '7d5732a2d8cb50d28d1178c85df6533e', 'canlı', null, null),
  (2,  'B4',   'public.fis_iptal(jsonb)',                  'eced3aba9d69309ad0712280744e4d13', '208 öncesi', '2aa4db5726d2173a196d7118c7f55c01', '208'),
  (3,  'B4',   'public.fis_iptal_toplu(jsonb)',            '926db5f07e59a9cea6261e11eba02315', '208 öncesi', '0f7262e707329d3e40552cb9c3db6f84', '208'),
  (4,  'B4',   'public.b4_teslim_denetle(jsonb)',          '651dda83e5328bba55672c2639bafa83', 'canlı', null, null),
  (5,  'B4',   'public.b4_iptal_denetle(jsonb,text[])',    'ab0ac07c123aa26555fc54670aa231dc', 'canlı', null, null),
  (6,  '208',  'public.uretim_sil(jsonb)',                 'f4944ad29c228907ce9f4add44d07fea', '208 öncesi', '28854064e69a08ec93f293250dbcbba7', '208'),
  (7,  '208',  'public.uretim_plan_geri_al(jsonb)',        'fc6682ef4fc1f152359b50e6a22b1857', '208 öncesi', 'ba347e5fc882b8c060446a56259113d9', '208'),
  (8,  '208',  'public.fis_bag_coz(jsonb)',                '2dc15b16292bd157c1924279359c3027', '208 öncesi', 'e275a6565780201360dbeb5e5e449405', '208'),
  (9,  'B3a',  'public.b3a_yazma_koru()',                  'fea7214d3ef07bfe97a8fbb82ec58ed4', 'canlı', null, null),
  (10, 'B3a-2','public.b3a2_bos(jsonb)',                   '22d8397f6e8bfc9c26d631f7456d62a2', 'canlı', null, null),
  (11, 'B3a-2','public.b3a2_cariler()',                    '85ce6acc0c1f605fd228c70ea2e19d03', 'canlı', null, null),
  (12, 'B3a-2','public.b3a2_kurallar(jsonb,boolean)',      '1ea1c9f51f77e938408f5cfbcd690893', 'canlı', null, null),
  (13, 'B3a-2','public.b3a2_liste_fark(jsonb,jsonb)',      'd7f869398928a0d9deacae994ce01b52', 'canlı', null, null),
  (14, 'B3a-2','public.b3a2_red(text,text)',               'e2caef1f976419b66306c8627bfbe55d', 'canlı', null, null),
  (15, 'B3a-2','public.b3a2_serbest()',                    '0e8cf1e7a84a897225d713b8a83cc942', 'canlı', null, null),
  (16, 'B3a-2','public.b3a2_tanimlar()',                   'e2a32d9d9aa691628aab95eb84e110d6', 'canlı', null, null),
  (17, 'B3a-2','public.b3a2_urunler()',                    '7fb415d33b55f385aadfdfbfeb409da4', 'canlı', null, null),
  (18, 'B3a-2','public.b3a2_y(text,text)',                 '36da19ced2fdadc863c7c650c60ecad7', 'canlı', null, null),
  (19, 'B3a-2','public.b3a2_yazar()',                      'd6192aa38e1cae75ffc057ec15df3324', 'canlı', null, null),
  (20, '31',   'public.stk_yetki(text[],text)',            '4de398638778b6b961b9ca410f5c7a4e', 'canlı (yeni ileti)', null, null)),
g as (
  select b.*, p.oid, md5(replace(p.prosrc, chr(13), '')) as bulunan
    from b left join pg_proc p on p.oid = to_regprocedure(b.imza)),
k as (
  select g.*, case when g.oid is null then null
                   when g.bulunan = g.md5_a then g.ad_a
                   when g.bulunan = g.md5_b then g.ad_b end as durum_adi
    from g),
-- 208 durumu: beş işlev (fis_iptal, fis_iptal_toplu, uretim_sil, uretim_plan_geri_al, fis_bag_coz) aynı durumda mı.
s208 as (
  select count(*) filter (where durum_adi = '208') as yeni, count(*) filter (where durum_adi = '208 öncesi') as eski, count(*) as n
    from k where ad_b = '208'),
-- B3a tetikleyicisi: tam olarak bu 15 tabloda, hepsi etkin.
t3 as (
  select string_agg(tgrelid::regclass::text, ',' order by tgrelid::regclass::text) as tablolar,
         count(*) filter (where tgenabled = 'O') as etkin, count(*) as hepsi
    from pg_trigger where tgname = 'b3a_yazma_koru'),
t32 as (
  select count(*) filter (where tgenabled = 'O') as etkin, count(*) as hepsi from pg_trigger where tgname = 'b3a2_alan_koru'),
d as (
  select k.sira, k.imza || ' kodu' as kontrol,
         case when k.oid is null then 'YOK — DUR'
              when k.durum_adi is null then 'FARKLI — DUR: ' || k.bulunan
              else 'AYNI (' || k.durum_adi || ')' end as durum
    from k
  union all
  select 30, '208 kilit sırası: beş işlev aynı durumda',
         case when (select yeni from s208) = 5 then '208 KURULU (beşi de 208 gövdesi)'
              when (select eski from s208) = 5 then '208 kurulu değil (beşi de 208 öncesi gövde)'
              else 'YARIM — DUR: ' || (select yeni from s208) || ' işlev 208, ' || (select eski from s208) || ' işlev 208 öncesi, '
                   || ((select n from s208) - (select yeni from s208) - (select eski from s208)) || ' işlev ikisi de değil' end
  union all
  select 31, 'B3a tetikleyicisi: 15 tabloda, hepsi etkin',
         case when (select tablolar from t3) = 'cariler,cek_gorselleri,cekler,cop,hesap_hareketleri,hesaplar,onaylar,siparis_kalemleri,siparisler,stok_rezervasyonlari,tanimlar,uretim,uretim_atamalari,urun_renk_gorselleri,urunler'
                   and (select etkin from t3) = 15 and (select hepsi from t3) = 15 then 'evet'
              else 'FARKLI — DUR: ' || coalesce((select etkin from t3), 0) || ' etkin / ' || coalesce((select hepsi from t3), 0) || ' · ' || coalesce((select tablolar from t3), 'yok') end
  union all
  select 32, 'B3a-2 tetikleyicisi (cariler, tanimlar, urunler): 3, hepsi etkin',
         case when (select etkin from t32) = 3 and (select hepsi from t32) = 3 then 'evet'
              else 'FARKLI — DUR: ' || (select etkin from t32) || ' etkin / ' || (select hepsi from t32) end
  union all
  select 33, 'fis_kes / fis_iptal / fis_iptal_toplu: authenticated çalıştırabilir, anon çalıştıramaz',
         case when has_function_privilege('authenticated', 'public.fis_kes(jsonb)', 'execute')
               and has_function_privilege('authenticated', 'public.fis_iptal(jsonb)', 'execute')
               and has_function_privilege('authenticated', 'public.fis_iptal_toplu(jsonb)', 'execute')
               and not has_function_privilege('anon', 'public.fis_kes(jsonb)', 'execute')
               and not has_function_privilege('anon', 'public.fis_iptal(jsonb)', 'execute')
               and not has_function_privilege('anon', 'public.fis_iptal_toplu(jsonb)', 'execute') then 'evet' else 'HAYIR — DUR' end
  union all
  select 34, 'b4_* / b3a* iç işlevleri: authenticated ve anon doğrudan çağıramaz',
         case when not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'b4\_%' or p.proname like 'b3a\_%' or p.proname like 'b3a2\_%')
                                  and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))) then 'evet' else 'HAYIR — DUR' end
  union all
  select 35, 'önkoşul: yetki_var_mi(text[], text) ve yonetici_mi()',
         case when to_regprocedure('public.yetki_var_mi(text[],text)') is not null and to_regprocedure('public.yonetici_mi()') is not null then 'var' else 'EKSİK — DUR' end
  union all
  select 36, 'G-25 nesnesi (canlıda 0 olmalı)',
         case when (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname like 'g25\_%') = 0 then '0'
              else 'VAR — DUR: ' || (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname like 'g25\_%') end
  union all
  select 37, 'giriş sistemi (true olmalı)',
         case when (select veri ->> 'girisAktifMi' from public.tanimlar where id = 'tekil') = 'true' then 'true'
              else 'DUR: ' || coalesce((select veri ->> 'girisAktifMi' from public.tanimlar where id = 'tekil'), 'tanimlar satırı yok') end
  union all
  select 40, 'BİLGİ — kullanıcılar: Yönetici · Yönetici olmayan',
         coalesce((select count(*) filter (where u ->> 'rol' = 'Yönetici') || ' · ' || count(*) filter (where coalesce(u ->> 'rol', '') <> 'Yönetici')
                     from public.tanimlar tn, jsonb_array_elements(coalesce(tn.veri -> 'kullanicilar', '[]'::jsonb)) u where tn.id = 'tekil'), '0 · 0')
  union all
  select 41, 'BİLGİ — public işlev sayısı (yerel: 197 = 206 öncesi, 200 = 206 sonrası; 208 sayıyı değiştirmez)',
         (select count(*) from pg_proc where pronamespace = 'public'::regnamespace)::text)
select sira, kontrol, durum from d
union all
select 99, 'GENEL', case when exists (select 1 from d where durum like '%DUR%') then 'DUR — yukarıdaki satırı incele'
                         else 'tutarlı — ' || (select case when yeni = 5 then '208 kurulu' else '208 kurulu değil' end from s208) end
order by 1;
