-- 184 · 163 SONRASI CANLI DURUM — SALT OKUR (6 Aralık 2026, 185 CANLI GEÇİŞ PLANI adım A). Kullanıcı: "163'ü ChatGPT canlıya kurdu …
-- Paket R18, teslim işlevi parmak izi 03c1278f65ad00c45fb84b81442da431, sürüm kapısı 1.744.186. Bunları salt okur doğrula; 163'ü yeniden kurma."
--
-- NE YAPAR: tek SELECT; hiçbir tablo / işlev / ayar DEĞİŞMEZ. Her satır: kontrol, beklenen, bulunan, sonuç (TAMAM / FARKLI).
-- Parmak izi iki biçimde: ham gövde (164 "0 PARMAK İZİ" ile aynı) ve satır sonu CR'siz (175 ile aynı). Yerel R18 kurulumunda ikisi de
-- 03c1278f65ad00c45fb84b81442da431 (pk174k ve b17_156_r18 şablonlarında ölçüldü). Biri FARKLI çıkarsa sonraki adıma GEÇİLMEZ.
-- Beklenenler 185 planının A adımına göre: 174 / 178 / 180 henüz KURULU DEĞİL. Plan ilerledikçe bu satırların beklenen değeri değişir
-- (185'te her adımın "doğrulama" sütunu hangi satırın ne olacağını yazar).
-- ÇALIŞTIRMA: Supabase SQL Editor, adres çubuğunda /project/mqdgucoomgqcvhvgixbl; tek sorgu.
with y as (select to_jsonb(a) j from public.stk_ayar a where a.id = 'tekil'),
t as (select p.prosrc s from pg_proc p where p.oid = to_regprocedure('public.rct_teslim_fis_denetle(jsonb,jsonb,jsonb)')),
k(sira, kontrol, beklenen, bulunan) as (
  select 1, 'Paket R sürümü (rct_surum)', '18', (select public.rct_surum()::text)
  union all select 2, 'rct_teslim_fis_denetle md5 (ham gövde)', '03c1278f65ad00c45fb84b81442da431', (select md5(s) from t)
  union all select 3, 'rct_teslim_fis_denetle md5 (CR''siz)', '03c1278f65ad00c45fb84b81442da431', (select md5(replace(s, chr(13), '')) from t)
  union all select 4, 'Sürüm kapısı min_istemci_surum', '1.744.186', (select coalesce(nullif(j ->> 'min_istemci_surum', ''), 'YOK') from y)
  union all select 5, 'Fiş defteri etkin (fis_aktif) — bilgi, 175 / 181 ile aynı olmalı', 'bilgi', (select coalesce(j ->> 'fis_aktif', 'YOK') from y)
  union all select 6, '174 uretim_planla', 'YOK', (select coalesce(to_regprocedure('public.uretim_planla(jsonb)')::text, 'YOK'))
  union all select 7, '174 uretim_plan_geri_al', 'YOK', (select coalesce(to_regprocedure('public.uretim_plan_geri_al(jsonb)')::text, 'YOK'))
  union all select 8, '178 kurulum damgası (rez_tuketim_kurulum)', 'YOK', (select coalesce(j ->> 'rez_tuketim_kurulum', 'YOK') from y)
  union all select 9, '180 kurulum damgası (car_tutar_kurulum)', 'YOK', (select coalesce(j ->> 'car_tutar_kurulum', 'YOK') from y)
  union all select 10, 'Sürüm kapılı tablo sayısı (stk_istemci_koru)', '38',
    (select count(distinct t.tgrelid)::text from pg_trigger t where t.tgname = 'stk_istemci_koru' and not t.tgisinternal)
  -- 168 §6.5 geçiş sonrası denetimi: sipariş kaynaklı (rezervasyon_siparis_id dolu) ama hiçbir kalemin planlama.referansNo'sunun
  -- göstermediği üretim emri. Her adımda 0 beklenir; çıkan emir otomatik düzeltilmez, numarasıyla listelenir (bulunan sütununda).
  union all select 11, 'Bağsız sipariş emri (168 §6.5)', '0',
    (select case when count(*) = 0 then '0' else count(*) || ': ' || string_agg(u.siparis_no || ' (' || u.adet || ')', ', ' order by u.siparis_no) end
       from public.uretim u where u.rezervasyon_siparis_id is not null
        and not exists (select 1 from public.siparis_kalemleri k where k.planlama ->> 'referansNo' = u.siparis_no))
)
select sira, kontrol, beklenen, coalesce(bulunan, 'YOK') bulunan,
       case when beklenen = 'bilgi' then 'BİLGİ' when coalesce(bulunan, 'YOK') = beklenen then 'TAMAM' else 'FARKLI' end sonuc
  from k order by sira;
