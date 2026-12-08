-- 197 CANLI KABUL TESTİ — SALT OKUR (yalnız SELECT; hiçbir şey yazmaz). Kullanıcı Supabase SQL Editor'de çalıştırır; sonuç kullanıcı ve
-- personel adlarını içerebilir, depoya konmaz. Ayrıntı ve adımlar: 197-I3-196-INCELEME-GECIS.md §6.
--
-- NEDEN TEK SORGU: SQL Editor yalnız son ifadenin sonucunu gösterir. Bütün bölümler tek sonuç tablosunda (sira, bolum, deger) döner.
-- NE ZAMAN: kabul testinin her adımından ÖNCE ve SONRA aynı sorgu çalıştırılır (A0 başlangıç, A1 teslim geri alındıktan sonra, A3 iptalden
-- sonra); çıktılar yan yana karşılaştırılır.
-- ÖNKOŞUL: 196 kurulu olmalı. Kurulu değilse sorgu "relation public.uis_istek does not exist" ile durur — bu da bir ölçümdür: 293 o
-- durumda iş verme iptalini yapmaz (açık iletiyle durur), kabul testi başlamaz.
--
-- PARAMETRE: aşağıdaki iki değeri değiştirin. emir_no = YENİ, yalnız bu test için açılmış emrin numarası (ekrandaki emir no; uretim.siparis_no).
-- ÖNCEKİ TEST KAYITLARI (eski test emri ve atamaları) KULLANILMAZ ve geri yazılmaz. proses = iptal edilecek işin prosesi (ekrandaki ad).
--
-- "basit kalan" = emir adedi − o prosesteki tamir olmayan atamaların toplamı. Proses Planlama (274 prosesAdimKalani) beden beden ve tamir
-- payıyla hesaplar; beden dağılımlı, tamirsiz, tek kısmi atamalı test emrinde ikisi AYNI olmalı (yerel prova KP: sunucu 2 = ekran 2).
-- Farklıysa fark kaydedilir, "eşleşti" denmez.
with p as (select '<YENİ-TEST-EMİR>'::text as emir_no, 'Üretim'::text as proses),
u as (select x.* from public.uretim x, p where x.siparis_no = p.emir_no),
a as (select x.* from public.uretim_atamalari x where x.uretim_id in (select id from u)),
satir as (
  select 0 as sira, 'kontrol' as bolum,
         'emir bulundu: ' || (select count(*) from u)::text || ' (1 olmalı) · kapı min_istemci_surum: ' ||
         coalesce((select min_istemci_surum from public.stk_ayar where id = 'tekil'), '-') ||
         ' · is_verme_iptal işlevi: ' || case when to_regprocedure('public.is_verme_iptal(jsonb)') is null then 'YOK' else 'var' end ||
         ' · KR156 tetikleyicisi: ' || case when exists (select 1 from pg_trigger where tgname = 'uis_iptal_atama_koru' and not tgisinternal) then 'var' else 'YOK' end ||
         ' · zaman (UTC): ' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') as deger
  union all
  select 1, 'emir',
         'id ' || u.id || ' · adet ' || u.adet::text || ' · aşama ' || coalesce(u.asama, '-') || ' · stoğa ' || coalesce(u.stoga_eklendi_mi::text, '-') ||
         ' · sürüm ' || coalesce(u.surum::text, '-') || ' · bedenler ' || coalesce(u.beden_miktarlari::text, '-')
  from u
  union all
  select 2, 'adım',
         coalesce(e ->> 'proses', '?') || ' · verildiMi ' || coalesce(e ->> 'verildiMi', '-') || ' · tamamlandiMi ' || coalesce(e ->> 'tamamlandiMi', '-') ||
         case when e ? 'atamalar' then ' · JSON atama ' || jsonb_array_length(case when jsonb_typeof(e -> 'atamalar') = 'array' then e -> 'atamalar' else '[]'::jsonb end)::text else '' end
  from u, jsonb_array_elements(case when jsonb_typeof(u.proses_ilerleme) = 'array' then u.proses_ilerleme else '[]'::jsonb end) e
  union all
  select 3, 'atama',
         a.id || ' · ' || coalesce(a.proses, '?') || ' · personel ' || coalesce(a.personel_id, '-') || ' · miktar ' || a.miktar::text ||
         ' · verildi ' || coalesce(a.verildi_mi::text, '-') || ' · teslim ' || coalesce(a.tamamlandi_mi::text, '-') || ' · tamir ' || coalesce(a.tamir_mi::text, 'false') ||
         ' · bedenler ' || coalesce(a.beden_miktarlari::text, '-')
  from a
  union all
  select 4, 'kalan (sunucu)',
         p.proses || ': adet ' || (select adet from u)::text ||
         ' · atanan (tamirsiz) ' || coalesce((select sum(miktar) from a where a.proses = p.proses and not coalesce(a.tamir_mi, false)), 0)::text ||
         ' · basit kalan ' || ((select adet from u) - coalesce((select sum(miktar) from a where a.proses = p.proses and not coalesce(a.tamir_mi, false)), 0))::text ||
         ' · açık iş (verildi, teslimsiz) ' || coalesce((select sum(miktar) from a where a.proses = p.proses and a.verildi_mi and not coalesce(a.tamamlandi_mi, false)), 0)::text ||
         ' · teslim alınan ' || coalesce((select sum(miktar) from a where a.proses = p.proses and coalesce(a.tamamlandi_mi, false)), 0)::text
  from p
  union all
  select 5, 'istek defteri (196)',
         to_char(i.olusturma at time zone 'UTC', 'HH24:MI:SS') || ' UTC · ' || i.islem || ' · atama ' || coalesce(i.atama_id, '-') ||
         ' · kullanıcı ' || coalesce(i.kullanici, '-') || ' · miktar ' || coalesce(i.sonuc ->> 'miktar', '-')
  from public.uis_istek i where i.uretim_id in (select id from u)
  union all
  select 6, 'silinen arşivi',
         to_char(s.zaman at time zone 'UTC', 'HH24:MI:SS') || ' UTC · ' || s.tablo || ' ' || s.islem || ' · ' || s.satir_id ||
         ' · miktar ' || coalesce(s.veri ->> 'miktar', '-') || ' · verildi ' || coalesce(s.veri ->> 'verildi_mi', '-') || ' · teslim ' || coalesce(s.veri ->> 'tamamlandi_mi', '-')
  from public.silinen_arsiv s
  where (s.tablo = 'uretim_atamalari' and s.veri ->> 'uretim_id' in (select id from u)) or (s.tablo = 'uretim' and s.satir_id in (select id from u))
  union all
  select 7, 'fiş',
         f.id || ' · ' || coalesce(f.tur, '-') || ' · ' || to_char(f.olusturma at time zone 'UTC', 'HH24:MI:SS') || ' UTC · iptal ' || coalesce(f.iptal::text, 'false')
  from public.stk_fis f where f.uretim_id in (select id from u)
  union all
  select 8, 'rezervasyon',
         r.id || ' · ' || coalesce(r.urun_ad, '-') || ' · miktar ' || r.miktar::text || ' · tüketilen ' || coalesce(r.tuketilen, 0)::text ||
         ' · açık ' || (r.miktar - coalesce(r.tuketilen, 0))::text
  from public.stok_rezervasyonlari r, p where r.uretim_no = p.emir_no
  union all
  select 9, 'günlük',
         to_char(g.zaman at time zone 'UTC', 'HH24:MI:SS') || ' UTC · ' || left(g.eylem, 120) || ' · sonuç ' || coalesce(g.ayrinti ->> 'sonuc', '-') ||
         ' · kod ' || coalesce(g.ayrinti ->> 'kod', '-')
  from public.gunluk g, p
  where g.kapsam = 'uretim' and g.eylem like '%' || p.emir_no || '%' and (g.eylem ilike '%verme%' or g.eylem ilike '%teslim%' or g.eylem ilike '%geri%')
)
select sira, bolum, deger from satir order by sira, deger;
