-- PAKET S ÖNKOŞUL / ENVANTER — SALT OKUR (28 Kasım). Hiçbir şey yazmaz; Paket S kurulu OLMADAN çalışır.
-- Sipariş kalemi, üretim ve stok rezervasyonundaki her renk / ölçü alanı, Paket S'nin kuralıyla sınıflandırılır:
--   kesin eşleşen        : kimlik yok; ürünün varyantlarında o adla TEK kayıt var ve kayıt geçerli (etkin, grubu uygun) → doldurulabilir
--   eşleşmeyen           : kimlik yok; ürünün varyantlarında o adla kayıt YOK (ya da ürün bulunamadı) → kimlik boş kalır
--   çoklu eşleşen        : kimlik yok; ürünün varyantlarında o adla BİRDEN ÇOK kayıt var → kimlik boş kalır (tahmin yok)
--   pasif kayda bağlı    : tek aday / mevcut kimlik PASİF bir renk / ölçü kaydı
--   Beden/Boyut çelişkili: tek aday / mevcut kimlik ürünün ölçü tipinden başka grupta
--   ID–ad çelişkili      : kimlik dolu ama kayıt yok ya da kaydın adı satırdaki addan farklı
--   kimlikli · geçerli   : kimlik dolu ve geçerli
-- A: sınıf başına sayılar.   B: "kesin eşleşen" ve "kimlikli · geçerli" DIŞINDAKİ her satırın ayrıntısı.   C: Paket S'nin önkoşulları.
with u as (select id::text as id, ad, coalesce(nullif(btrim(olcu_tipi), ''), 'Beden') as tip from public.urunler),
a(tablo, satir, alan, urun_id, ad, kimlik) as (
  select 'sipariş kalemi', k.id::text, 'renk', k.urun_id::text, k.renk, nullif(k.ek ->> 'renkId', '') from public.siparis_kalemleri k
  union all select 'sipariş kalemi', k.id::text, 'ölçü', k.urun_id::text, k.beden, nullif(k.ek ->> 'olcuId', '') from public.siparis_kalemleri k
  union all select 'üretim', x.id::text, 'renk', x.urun_id::text, x.renk, nullif(x.ek ->> 'renkId', '') from public.uretim x
  union all select 'üretim', x.id::text || ' · beden ' || (b ->> 'beden'), 'ölçü', x.urun_id::text, b ->> 'beden', nullif(x.ek -> 'olcuIdleri' ->> (b ->> 'beden'), '')
    from public.uretim x, jsonb_array_elements(case when jsonb_typeof(x.beden_miktarlari) = 'array' then x.beden_miktarlari else '[]'::jsonb end) b
  union all select 'rezervasyon', z.id::text, 'renk', z.urun_id::text, z.renk, nullif(to_jsonb(z) ->> 'renk_id', '') from public.stok_rezervasyonlari z
  union all select 'rezervasyon', z.id::text, 'ölçü', z.urun_id::text, z.beden, nullif(to_jsonb(z) ->> 'olcu_id', '') from public.stok_rezervasyonlari z
),
d as (
  select a.*, u.ad as urun, u.tip,
         c.n as aday_sayisi, c.adaylar, c.tek,
         coalesce(r.ad, o.ad) as kayit_ad, coalesce(r.aktif, o.aktif) as kayit_aktif, o.tur as olcu_tur,
         (case when a.alan = 'renk' then exists (select 1 from public.stk_varyant v where v.urun_id = a.urun_id and v.renk_id = coalesce(a.kimlik, c.tek))
               else exists (select 1 from public.stk_varyant v where v.urun_id = a.urun_id and v.olcu_id = coalesce(a.kimlik, c.tek)) end) as urunde_var
    from a left join u on u.id = a.urun_id
    left join lateral (
      select count(distinct q.kid) as n, min(q.kid) as tek, string_agg(distinct q.kid || case when q.aktif then '' else ' (pasif)' end, ' ; ') as adaylar from (
        select v.renk_id as kid, x.aktif from public.stk_varyant v join public.stk_renk x on x.id = v.renk_id where a.alan = 'renk' and v.urun_id = a.urun_id and public.stk_nrm(x.ad) = public.stk_nrm(a.ad)
        union all
        select v.olcu_id, x.aktif from public.stk_varyant v join public.stk_olcu x on x.id = v.olcu_id where a.alan = 'ölçü' and v.urun_id = a.urun_id and public.stk_nrm(x.ad) = public.stk_nrm(a.ad)) q) c on true
    left join public.stk_renk r on a.alan = 'renk' and r.id = coalesce(a.kimlik, case when c.n = 1 then c.tek end)
    left join public.stk_olcu o on a.alan = 'ölçü' and o.id = coalesce(a.kimlik, case when c.n = 1 then c.tek end)
   where not public.stk_yer_tutucu_mu(a.ad)
),
s as (
  select d.*, case
      when d.kimlik is not null and (d.kayit_ad is null or public.stk_nrm(d.kayit_ad) is distinct from public.stk_nrm(d.ad)) then '6 ID–ad çelişkili'
      when d.kimlik is null and d.aday_sayisi = 0 then '2 eşleşmeyen'
      when d.kimlik is null and d.aday_sayisi > 1 then '3 çoklu eşleşen'
      when not d.kayit_aktif then '4 pasif kayda bağlı'
      when d.alan = 'ölçü' and d.tip in ('Beden', 'Boyut') and d.olcu_tur in ('Beden', 'Boyut') and d.olcu_tur <> d.tip then '5 Beden/Boyut çelişkili'
      when d.kimlik is not null and not d.urunde_var then '6 ID–ad çelişkili'
      when d.kimlik is not null then '7 kimlikli · geçerli'
      else '1 kesin eşleşen' end as sinif
    from d
),
cikti(bolum, sira, tablo, alan, sinif, bilgi) as (
  select 'A özet', row_number() over (order by s.tablo, s.alan, s.sinif), s.tablo, s.alan, substr(s.sinif, 3), count(*)::text || ' satır' from s group by s.tablo, s.alan, s.sinif
  union all
  select 'A özet', 900 + row_number() over (order by x.tablo), x.tablo, 'renk / ölçü adı boş ya da yer tutucu (kimlik gerekmez)', '', count(*)::text || ' alan' from a x where public.stk_yer_tutucu_mu(x.ad) group by x.tablo
  union all
  select 'B ayrıntı', row_number() over (order by s.sinif, s.tablo, s.satir), s.tablo || ' · ' || s.satir, s.alan || ' "' || coalesce(s.ad, '') || '"', substr(s.sinif, 3),
         'ürün ' || coalesce(s.urun, '(ürün yok) ' || coalesce(s.urun_id, '-')) || ' [ölçü tipi ' || coalesce(s.tip, '-') || ']' || coalesce(' · mevcut kimlik ' || s.kimlik || ' → "' || coalesce(s.kayit_ad, 'KAYIT YOK') || '"', '')
           || ' · üründeki adaylar: ' || coalesce(s.adaylar, 'yok') || case when s.alan = 'ölçü' and s.olcu_tur is not null then ' · kaydın grubu ' || s.olcu_tur else '' end
    from s where s.sinif not in ('1 kesin eşleşen', '7 kimlikli · geçerli')
  union all
  select 'C önkoşul', 1, 'Paket Ö', '', case when exists (select 1 from pg_proc p where p.oid = to_regprocedure('public.stk_varyant_coz(text,text,text,text,text)') and p.prosrc like '%KR062%') then 'kurulu' else 'KURULU DEĞİL' end, ''
  union all select 'C önkoşul', 2, 'Paket V', '', case when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'v_ikiz_varyant_koru') = 1 then 'kurulu' else 'KURULU DEĞİL' end, ''
  union all select 'C önkoşul', 3, 'Paket S', '', case when to_regprocedure('public.s_kimlik_koru()') is null and not exists (select 1 from pg_trigger g where not g.tgisinternal and g.tgname = 'tanim_kimlik_koru') then 'kurulu değil (beklenen)' else 'KURULU ya da YARIM' end,
         'rezervasyonda kimlik sütunu: ' || case when exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'stok_rezervasyonlari' and c.column_name = 'renk_id') then 'var' else 'yok (kurulumda eklenir)' end
  union all select 'C önkoşul', 4, 'aynı adlı tetikleyici / fonksiyon çakışması', '', case when exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('s_bag', 's_coz', 's_kimlik', 's_kimlik_koru')) then 'VAR' else 'yok' end, ''
  union all select 'C önkoşul', 5, 'kapsam', '', '', 'sipariş kalemi ' || (select count(*) from public.siparis_kalemleri) || ' · üretim ' || (select count(*) from public.uretim) || ' · rezervasyon ' || (select count(*) from public.stok_rezervasyonlari)
)
select bolum, tablo, alan, sinif, bilgi from cikti order by bolum, sira;
