-- =====================================================================================================================
--  76-canli-recete-envanter-salt-okur.sql — REÇETE SATIRLARI KİMLİK ENVANTERİ (29 Kasım)
--  SALT OKUR: tek SELECT; hiçbir şey yazmaz, hiçbir şeyi değiştirmez. Supabase SQL Editor'e TAMAMI yapıştırılır, sonuç tablosu gönderilir.
--  Ne sayar: mamul ürünlerin reçete satırlarında HAMMADDE rengi ve ölçüsü, bugünkü kayıtlarla kimliğe çevrilebilir mi?
--    renk  : satırdaki renk ADI ve (varsa) renk KİMLİĞİ ↔ renk kayıtları ↔ hammaddenin kendi varyantları
--    ölçü  : satırdaki ölçü ADI (kimlik alanı yok) ↔ hammaddenin kendi varyantları ↔ Beden / Boyut grubu
--    mamul : satırın geçerli olduğu mamul rengi / bedeni ADI ↔ mamulün kendi varyantları
--  SÜRÜM 2 (29 Kasım, canlı sonucundan sonra): (a) rengi yer tutucu ("Standart") olup kimlik alanı dolu satır ayrı sınıf (R0b) — ilk sürüm
--  bunu "hammaddede bu renkle varyant yok" (R7) sayıyordu; (b) mamul bedeni "Tüm Bedenler" = bütün bedenler (M0) — ilk sürüm "eşleşmeyen" (M3)
--  sayıyordu; (c) bölüm 6: adı yer tutucu olan renk / ölçü KAYITLARI ve onlara bağlı varyantlar.
--  Bölüm 1 özet · 2 renk sınıfları · 3 ölçü sınıfları · 4 mamul tarafı · 5 bugün ADLA tüketim nereye düşer · 9 sorunlu satırların listesi (en çok 300).
-- =====================================================================================================================
with satir as (
  select u.id as urun_id, u.ad as urun_ad, coalesce(u.pasif, false) as urun_pasif, s.sira,
         s.x ->> 'hammaddeUrunId' as hid, s.x ->> 'hammaddeAd' as hammadde_ad_yazan,
         s.x ->> 'renk' as renk, nullif(btrim(coalesce(s.x ->> 'renkId', '')), '') as renk_id,
         s.x ->> 'beden' as beden, s.x ->> 'mamulRenk' as mamul_renk, s.x ->> 'mamulBeden' as mamul_beden
    from public.urunler u
   cross join lateral jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality as s(x, sira)
),
h as (
  select st.*, hu.ad as ham_ad, (hu.id is not null) as ham_var, coalesce(nullif(btrim(hu.olcu_tipi), ''), 'Beden') as ham_tip
    from satir st left join public.urunler hu on hu.id = st.hid
),
sinif as (
  select h.*,
    -- RENK
    case
      when not h.ham_var then 'A0 hammadde ürünü kayıtlı değil'
      when public.stk_yer_tutucu_mu(h.renk) and h.renk_id is null then 'R0 renksiz (yer tutucu) — kimlik gerekmez'
      when public.stk_yer_tutucu_mu(h.renk) then 'R0b renksiz (yer tutucu) ama kimlik alanı DOLU — kimlik yok sayılmalı'
      when h.renk_id is not null and not exists (select 1 from public.stk_renk r where r.id = h.renk_id) then 'R6 kimlik dolu ama renk kaydı YOK'
      when h.renk_id is not null and exists (select 1 from public.stk_renk r where r.id = h.renk_id and public.stk_nrm(r.ad) is distinct from public.stk_nrm(h.renk)) then 'R5 ID–ad ÇELİŞKİLİ'
      when h.renk_id is not null and exists (select 1 from public.stk_renk r where r.id = h.renk_id and not r.aktif) then 'R4 PASİF renk kaydına bağlı'
      when h.renk_id is not null and not exists (select 1 from public.stk_varyant v where v.urun_id = h.hid and v.renk_id = h.renk_id) then 'R7 kimlik tamam, hammaddede bu renkle varyant yok'
      when h.renk_id is not null and not exists (select 1 from public.stk_varyant v where v.urun_id = h.hid and v.renk_id = h.renk_id and v.aktif) then 'R4 PASİF varyanta bağlı'
      when h.renk_id is not null then 'R1 kesin eşleşen'
      else case (select count(distinct v.renk_id) from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = h.hid and public.stk_nrm(r.ad) = public.stk_nrm(h.renk))
        when 0 then 'R3 EŞLEŞMEYEN (kimlik yok; hammaddede bu adla varyant yok)'
        when 1 then case when exists (select 1 from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = h.hid and public.stk_nrm(r.ad) = public.stk_nrm(h.renk) and v.aktif and r.aktif)
                         then 'R2 doldurulabilir (kimlik yok; tek aday)' else 'R4 PASİF kayda bağlı (kimlik yok; tek aday pasif)' end
        else 'R8 ÇOKLU eşleşen (aynı ad birden çok renk kaydında)' end
    end as renk_durum,
    -- ÖLÇÜ (satırda kimlik alanı yok: ad üzerinden)
    case
      when not h.ham_var then 'A0 hammadde ürünü kayıtlı değil'
      when public.stk_yer_tutucu_mu(h.beden) then 'O0 ölçüsüz (yer tutucu) — kimlik gerekmez'
      else case (select count(distinct v.olcu_id) from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = h.hid and public.stk_nrm(o.ad) = public.stk_nrm(h.beden))
        when 0 then 'O3 EŞLEŞMEYEN (hammaddede bu adla ölçü yok)'
        when 1 then case
            when exists (select 1 from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = h.hid and public.stk_nrm(o.ad) = public.stk_nrm(h.beden)
                           and h.ham_tip in ('Beden', 'Boyut') and o.tur in ('Beden', 'Boyut') and o.tur <> h.ham_tip) then 'O5 GRUP ÇELİŞKİLİ (ürün ' || h.ham_tip || ', ölçü kaydı öbür grupta)'
            when not exists (select 1 from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = h.hid and public.stk_nrm(o.ad) = public.stk_nrm(h.beden) and v.aktif and o.aktif) then 'O4 PASİF kayda bağlı'
            else 'O2 doldurulabilir (tek aday)' end
        else 'O8 ÇOKLU eşleşen (aynı ad birden çok ölçü kaydında)' end
    end as olcu_durum,
    -- MAMUL TARAFI (satır hangi mamul rengi / bedeni için)
    case
      when public.stk_yer_tutucu_mu(h.mamul_renk) then 'M0 bütün renkler (boş)'
      else case (select count(distinct v.renk_id) from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = h.urun_id and public.stk_nrm(r.ad) = public.stk_nrm(h.mamul_renk))
        when 0 then 'M3 EŞLEŞMEYEN (mamulde bu adla renk yok)' when 1 then 'M2 doldurulabilir (tek aday)' else 'M8 ÇOKLU eşleşen' end
    end as mamul_renk_durum,
    case
      when public.stk_yer_tutucu_mu(h.mamul_beden) or public.stk_nrm(h.mamul_beden) = public.stk_nrm('Tüm Bedenler') then 'M0 bütün bedenler (boş / Tüm Bedenler)'
      else case (select count(distinct v.olcu_id) from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = h.urun_id and public.stk_nrm(o.ad) = public.stk_nrm(h.mamul_beden))
        when 0 then 'M3 EŞLEŞMEYEN (mamulde bu adla beden yok)' when 1 then 'M2 doldurulabilir (tek aday)' else 'M8 ÇOKLU eşleşen' end
    end as mamul_beden_durum,
    -- BUGÜN TÜKETİM (adla): renk adı + ölçü adı hammaddenin kaç varyantına denk geliyor
    case
      when not h.ham_var then 'T0 hammadde yok'
      else (select case count(*) when 0 then 'T3 hiç varyant yok — bugün tüketim yeni varyant açar ya da reddedilir'
                        when 1 then case when bool_and(v.aktif and coalesce(r.aktif, true) and coalesce(o.aktif, true)) then 'T1 tek ETKİN varyant' else 'T4 tek varyant ama PASİF (varyant ya da renk / ölçü kaydı) — bugün reddediliyor' end
                        else 'T8 aynı adlarla BİRDEN ÇOK varyant' end
              from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
             where v.urun_id = h.hid and coalesce(public.stk_nrm(r.ad), '') = coalesce(case when public.stk_yer_tutucu_mu(h.renk) then null else public.stk_nrm(h.renk) end, '')
               and coalesce(public.stk_nrm(o.ad), '') = coalesce(case when public.stk_yer_tutucu_mu(h.beden) then null else public.stk_nrm(h.beden) end, ''))
    end as tuketim_bugun
  from h
),
sorunlu as (
  select s.*, row_number() over (order by s.urun_ad, s.sira) as rn from sinif s
   where s.renk_durum !~ '^(R0|R0b|R1|R2) ' or s.olcu_durum !~ '^(O0|O2) ' or s.tuketim_bugun !~ '^T1 ' or s.mamul_renk_durum ~ '^M[38] ' or s.mamul_beden_durum ~ '^M[38] '
)
select 1 as bolum, 'ÖZET' as baslik, 'reçetesi olan ürün' as sinif, (select count(distinct urun_id) from satir)::text as adet, '' as ayrinti
union all select 1, 'ÖZET', 'reçete satırı (toplam)', (select count(*) from satir)::text, 'pasif üründeki satır: ' || (select count(*) from satir where urun_pasif)::text
union all select 1, 'ÖZET', 'renk kimliği DOLU satır', (select count(*) from satir where renk_id is not null)::text, 'renk adı olan satır: ' || (select count(*) from satir where not public.stk_yer_tutucu_mu(renk))::text
union all select 1, 'ÖZET', 'sorunlu satır (aşağıdaki sınıflardan en az biri)', (select count(*) from sorunlu)::text, 'etkilenen ürün: ' || (select count(distinct urun_id) from sorunlu)::text
union all select 2, 'HAMMADDE RENGİ', renk_durum, count(*)::text, 'ürün: ' || count(distinct urun_id)::text from sinif group by renk_durum
union all select 3, 'HAMMADDE ÖLÇÜSÜ', olcu_durum, count(*)::text, 'ürün: ' || count(distinct urun_id)::text from sinif group by olcu_durum
union all select 4, 'MAMUL RENGİ', mamul_renk_durum, count(*)::text, 'ürün: ' || count(distinct urun_id)::text from sinif group by mamul_renk_durum
union all select 4, 'MAMUL BEDENİ', mamul_beden_durum, count(*)::text, 'ürün: ' || count(distinct urun_id)::text from sinif group by mamul_beden_durum
union all select 5, 'BUGÜN TÜKETİM (adla)', tuketim_bugun, count(*)::text, 'ürün: ' || count(distinct urun_id)::text from sinif group by tuketim_bugun
union all select 6, 'YER TUTUCU ADLI KAYIT', 'renk kaydı "' || r.ad || '" [' || r.tur || case when r.aktif then '' else ', pasif' end || ']', (select count(*) from public.stk_varyant v where v.renk_id = r.id)::text,
       'bu kayda bağlı varyant sayısı (sıfırdan büyükse: renksiz sayılması gereken varyant bir renk kaydına bağlı)' from public.stk_renk r where public.stk_yer_tutucu_mu(r.ad)
union all select 6, 'YER TUTUCU ADLI KAYIT', 'ölçü kaydı "' || o.ad || '" [' || o.tur || case when o.aktif then '' else ', pasif' end || ']', (select count(*) from public.stk_varyant v where v.olcu_id = o.id)::text,
       'bu kayda bağlı varyant sayısı' from public.stk_olcu o where public.stk_yer_tutucu_mu(o.ad)
union all select 9, 'SORUNLU SATIR ' || lpad(rn::text, 3, '0'), s.urun_ad || ' · satır ' || s.sira || ' → ' || coalesce(s.ham_ad, s.hammadde_ad_yazan, '?'),
       'renk "' || coalesce(s.renk, '') || '"' || case when s.renk_id is not null then ' [kimlik: ' || coalesce((select r.ad || case when r.aktif then '' else ' (pasif)' end from public.stk_renk r where r.id = s.renk_id), 'KAYIT YOK') || ']' else '' end
         || ' · ölçü "' || coalesce(s.beden, '') || '" · mamul ' || coalesce(nullif(s.mamul_renk, ''), 'tümü') || ' / ' || coalesce(nullif(s.mamul_beden, ''), 'tümü'),
       s.renk_durum || ' | ' || s.olcu_durum || ' | ' || s.tuketim_bugun || case when s.mamul_renk_durum ~ '^M[38] ' or s.mamul_beden_durum ~ '^M[38] ' then ' | ' || s.mamul_renk_durum || ' / ' || s.mamul_beden_durum else '' end
  from sorunlu s where s.rn <= 300
order by 1, 2, 3;
