-- 198a · 196 KURULUMU ÖNCESİ CANLI DURUM — SALT OKUR (8 Aralık 2026). Tek SELECT; hiçbir tablo / işlev / ayar DEĞİŞMEZ.
-- Supabase SQL Editor'de, adres çubuğunda /project/mqdgucoomgqcvhvgixbl iken BİR KEZ çalıştırın. Sonucu saklayın: 198b (kurulum sonrası)
-- "veri özeti" satırlarını bununla karşılaştırır.
--
-- Satır başına: kontrol, beklenen, bulunan, sonuç. TAMAM = beklenenle aynı; FARKLI = DUR, 196 kurulmaz, bana bildirin; bilgi = beklenen
-- yok, yalnız kayda geçer. Beklenenler 192 geçiş listesinin (A2 174, A3 kapı 283, A4 178, A5 180) yapıldığı varsayımıyla yazıldı;
-- canlıdan ölçülmüş değil — FARKLI çıkarsa varsayım yanlıştır, 196'ya geçilmez.
-- Cihaz bölümü günlükten okunur: yalnız işlem yapan ve 1.744.16'dan yeni cihazlar görünür; cihazdaki bekleyen / inceleme kaydını
-- sunucu GÖREMEZ — o, her cihazın "Kayıt Durumu" ekranından ayrıca kontrol edilir. Yedek durumu da SQL'den görünmez (panel).
with y as (select to_jsonb(a) j from public.stk_ayar a where a.id = 'tekil'),
g as (
  select k.ayrinti ->> 'cihaz' cihaz, max(k.zaman) son, (array_agg(k.ayrinti ->> 'surum' order by k.zaman desc))[1] surum
    from public.gunluk k where k.zaman > now() - interval '7 days' and k.ayrinti ? 'cihaz' group by 1
),
k(sira, kontrol, beklenen, bulunan) as (
  select 0, 'Zaman (UTC) · veritabanı', 'bilgi', to_char(now() at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') || ' · ' || current_database()
  union all select 1, 'Sürüm kapısı min_istemci_surum', '1.744.283', (select coalesce(nullif(j ->> 'min_istemci_surum', ''), 'YOK') from y)
  union all select 2, 'Bulut sürüm kaydı (public.surum)', 'bilgi', (select coalesce(string_agg(veri ->> 'surum', ', '), 'YOK') from public.surum)
  union all select 3, 'Paket R sürümü (rct_surum)', 'bilgi', (select public.rct_surum()::text)
  union all select 4, '174 uretim_planla', 'var', (select case when to_regprocedure('public.uretim_planla(jsonb)') is null then 'YOK' else 'var' end)
  union all select 5, '174 uretim_plan_geri_al', 'var', (select case when to_regprocedure('public.uretim_plan_geri_al(jsonb)') is null then 'YOK' else 'var' end)
  union all select 6, '178 kurulum damgası (rez_tuketim_kurulum)', 'var', (select case when coalesce(j ->> 'rez_tuketim_kurulum', '') = '' then 'YOK' else 'var' end from y)
  union all select 7, '180 kurulum damgası (car_tutar_kurulum)', 'var', (select case when coalesce(j ->> 'car_tutar_kurulum', '') = '' then 'YOK' else 'var' end from y)
  union all select 8, '196 önkoşulları: uretim, uretim_atamalari, stk_yetki(text[],text), stk_dizi(jsonb)', 'hepsi var',
    (select case when to_regclass('public.uretim') is not null and to_regclass('public.uretim_atamalari') is not null
                  and to_regprocedure('public.stk_yetki(text[],text)') is not null and to_regprocedure('public.stk_dizi(jsonb)') is not null
                 then 'hepsi var' else 'EKSİK' end)
  union all select 9, '196 is_verme_iptal(jsonb) — henüz kurulu değil', 'YOK', (select coalesce(to_regprocedure('public.is_verme_iptal(jsonb)')::text, 'YOK'))
  union all select 10, '196 uis_adim_atamalari', 'YOK',
    (select case when exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'uis_adim_atamalari') then 'var' else 'YOK' end)
  union all select 11, '196 istek defteri uis_istek', 'YOK', (select coalesce(to_regclass('public.uis_istek')::text, 'YOK'))
  union all select 12, '196 KR156 işlevi + tetikleyicisi', 'YOK',
    (select case when exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'uis_iptal_atama_koru')
                   or exists (select 1 from pg_trigger t where t.tgname = 'uis_iptal_atama_koru' and not t.tgisinternal) then 'var' else 'YOK' end)
  union all select 13, 'uretim_atamalari tetikleyicileri (kurulumdan sonra yalnız uis_iptal_atama_koru eklenmeli)', 'bilgi',
    (select coalesce(string_agg(t.tgname || ':' || t.tgenabled::text, ', ' order by t.tgname), '-') from pg_trigger t
      where t.tgrelid = 'public.uretim_atamalari'::regclass and not t.tgisinternal)
  union all select 14, 'Sürüm kapılı tablo sayısı (stk_istemci_koru)', 'bilgi',
    (select count(distinct t.tgrelid)::text from pg_trigger t where t.tgname = 'stk_istemci_koru' and not t.tgisinternal)
  union all select 15, 'Cihazlar (son 7 gün, günlük) — sürüme göre', 'bilgi',
    (select coalesce(string_agg(s || ': ' || n, ' · ' order by s), 'kayıt yok') from (select coalesce(surum, '?') s, count(*)::text n from g group by 1) x)
  union all select 16, 'Cihazlar (son 7 gün) — 1.744.283 altı (kapı bunları zaten reddeder)', 'bilgi',
    (select count(*)::text from g where coalesce(surum, '?') ~ '[^0-9.]' or coalesce(surum, '?') !~ '^[0-9]+[.][0-9]+[.][0-9]+' or string_to_array(surum, '.')::int[] < array[1, 744, 283])
  union all select 17, 'Son günlük kaydı (UTC) — iş durmuş mu', 'bilgi',
    (select coalesce(to_char(max(zaman) at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS'), '-') from public.gunluk)
  union all select 20, 'veri özeti: uretim (satır · sürüm özeti)', 'bilgi',
    (select count(*)::text || ' · ' || coalesce(md5(string_agg(u.id || ':' || coalesce(u.surum::text, '-'), ',' order by u.id)), '-') from public.uretim u)
  union all select 21, 'veri özeti: uretim_atamalari (satır · içerik özeti)', 'bilgi',
    (select count(*)::text || ' · ' || coalesce(md5(string_agg(a.id || ':' || a.miktar::text || ':' || coalesce(a.verildi_mi::text, '-') || ':' ||
            coalesce(a.tamamlandi_mi::text, '-'), ',' order by a.id)), '-') from public.uretim_atamalari a)
  union all select 22, 'Açık iş: verilmiş, teslim alınmamış atama (satır · adet)', 'bilgi',
    (select count(*)::text || ' · ' || coalesce(sum(a.miktar), 0)::text from public.uretim_atamalari a where a.verildi_mi and not coalesce(a.tamamlandi_mi, false))
)
select sira, kontrol, beklenen, bulunan,
       case when beklenen = 'bilgi' then 'bilgi' when beklenen = bulunan then 'TAMAM' else 'FARKLI' end as sonuc
  from k order by sira;
