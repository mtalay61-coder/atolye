-- =====================================================================================================================
--  123-acik7-temizlik-on-son-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz (2 Aralık). AÇIK-7 temizliğinden ÖNCE ve SONRA çalıştırılır.
--  Hedef YALNIZ iki satır (satır kimliğiyle): Deneme Ürün'ün 1047 - BEJ NAPA ve 1069 - Haki Napa DENEME HAMMADDE satırları — ad "Standart",
--  renk kimliği Bej (renk-mw7p2114-l7k6): ÇELİŞKİ (yeni renge kopyada örnek satırdan kalmış). Öteki 89 "Standart" satırı Tanımlar'daki GERÇEK
--  "Standart" kaydına bağlı (renk-mwbwi57k-hftl) — kullanıcı kararıyla ("gerçek bir renk kaydının yalnız adı Standart olduğu için bağı
--  silinmemeli") temizlik kapsamı DIŞINDA; burada yalnız sayılır.
--  Beklenen — ÖNCE: iki satır "durum ÖNCE (uygulanabilir)" · SONRA: iki satır "durum SONRA (kimlik silinmiş)" · gerçek Standart 89 (değişmez).
--  SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with hedef(satir, mamul, eski_kimlik) as (values
  ('recete-mx57c41f-kqkg', '1047 - BEJ NAPA', 'renk-mw7p2114-l7k6'),
  ('recete-mx57jlzr-bk39', '1069 - Haki Napa', 'renk-mw7p2114-l7k6')),
bul as (
  select h.satir, h.mamul, h.eski_kimlik, p.id as urun_id, p.ad as urun_ad, p.surum, x
    from hedef h left join public.urunler p on exists (select 1 from jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) e where e ->> 'id' = h.satir)
    left join lateral (select e as x from jsonb_array_elements(p.recete) e where e ->> 'id' = h.satir limit 1) q on true
),
tum as (
  select s.x, r.ad as k_ad from public.urunler p cross join lateral jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) s(x)
    left join public.stk_renk r on r.id = nullif(s.x ->> 'renkId', '')
   where public.stk_yer_tutucu_mu(s.x ->> 'renk') and nullif(s.x ->> 'renkId', '') is not null
)
select 1 as sira, 'hedef satır' as bolum,
       concat_ws(' · ', b.satir, 'ürün ' || coalesce(b.urun_ad || ' (' || b.urun_id || ', sürüm ' || b.surum || ')', 'BULUNAMADI'),
                 'bulunduğu ürün sayısı ' || (select count(*) from bul b2 where b2.satir = b.satir and b2.urun_id is not null),
                 'mamul "' || coalesce(b.x ->> 'mamulRenk', '-') || '"', 'hammadde ' || coalesce(b.x ->> 'hammaddeUrunId', '-'),
                 'renk "' || coalesce(b.x ->> 'renk', '-') || '"', 'renk kimliği ' || coalesce(b.x ->> 'renkId', 'YOK'),
                 'durum ' || case when b.x is null then 'SATIR YOK — DUR'
                                  when b.x ->> 'mamulRenk' is distinct from b.mamul or not public.stk_yer_tutucu_mu(b.x ->> 'renk') then 'BEKLENMEYEN AD — DUR'
                                  when b.x ->> 'renkId' = b.eski_kimlik then 'ÖNCE (uygulanabilir)'
                                  when nullif(b.x ->> 'renkId', '') is null then 'SONRA (kimlik silinmiş)'
                                  else 'BEKLENMEYEN KİMLİK — DUR' end) as satir
  from bul b
union all
select 2, 'eski kimliğin kaydı', concat_ws(' · ', h.eski_kimlik, coalesce('"' || r.ad || '"', 'KAYIT YOK'), 'yer tutucu adlı mı ' || coalesce(public.stk_yer_tutucu_mu(r.ad)::text, '-'))
  from (select distinct eski_kimlik from hedef) h left join public.stk_renk r on r.id = h.eski_kimlik
union all
select 3, '"Standart" + kimlik satırları (bilgi)', 'gerçek Standart kaydına bağlı ' || count(*) filter (where public.stk_yer_tutucu_mu(k_ad))
       || ' (temizlik DIŞI) · başka renge bağlı (çelişki) ' || count(*) filter (where k_ad is not null and not public.stk_yer_tutucu_mu(k_ad))
       || ' · kaydı yok ' || count(*) filter (where k_ad is null)
  from tum
order by 1, 3;
