-- =====================================================================================================================
--  ESKİ PROJEYİ YAZMAYA KAPATMA (241 §8.8 O-4 · 245 Ö-5; 17 Aralık 2026) — YALNIZ ESKİ (canlı) projede, AYRI ONAYLA, kullanıcı çalıştırır.
-- =====================================================================================================================
--  NE YAPAR: uygulamanın sürüm kapısını (`stk_ayar.min_istemci_surum`, tetikleyici `stk_istemci_koru`) hiçbir istemcinin geçemeyeceği
--  '99999.0.0' değerine çeker → oturumlu (JWT) her uygulama yazması AT001 ile reddedilir; OKUMA açık kalır (eski proje salt okur arşiv).
--  Yeni projeye geçen istemci bundan etkilenmez (başka proje). SQL Editor / service_role (Edge Function) yazmaları kapıdan geçer —
--  bilerek (gün sonu vb. ayrıca kapatılır; 245 O-4).
--  GERİ AL: `eski-proje-yazma-kapat-geri-al.sql` — önceki değer bu betiğin kurduğu tek satırlık `eski_proje_kapi_yedek` tablosundan
--  geri yazılır, tablo kaldırılır.
--  KORUMALAR: tek işlem (hata → hiçbir şey değişmez); önkoşul yoksa (stk_ayar 'tekil' satırı, stk_istemci_koru, en az bir tetikleyici)
--  DURUR; zaten kapalıysa (yedek tablosu var) DURUR — ikinci çalıştırma önceki değeri '99999.0.0' ile ezmesin.
--  RAPOR: kapının kapsamadığı, oturumlu rolün yazabildiği tablolar adıyla listelenir (bunlar KAPANMAZ — karar O-4 adımında).
-- =====================================================================================================================
begin;

do $$
declare v_once text; v_tetik int;
begin
  if to_regclass('public.eski_proje_kapi_yedek') is not null then
    raise exception 'DUR: eski proje zaten kapatılmış (eski_proje_kapi_yedek var) — önce geri al ya da olduğu gibi bırak';
  end if;
  if to_regclass('public.stk_ayar') is null or to_regprocedure('public.stk_istemci_koru()') is null then
    raise exception 'DUR: sürüm kapısı yok (stk_ayar / stk_istemci_koru) — bu betik bu proje için değil';
  end if;
  select min_istemci_surum into v_once from public.stk_ayar where id = 'tekil';
  if not found then raise exception 'DUR: stk_ayar tekil satırı yok'; end if;
  select count(*) into v_tetik from pg_trigger where tgfoid = 'public.stk_istemci_koru'::regproc and not tgisinternal;
  if v_tetik = 0 then raise exception 'DUR: stk_istemci_koru hiçbir tabloda tetikleyici değil'; end if;
  create table public.eski_proje_kapi_yedek (id text primary key default 'tekil', onceki text, zaman timestamptz not null default now());
  revoke all on public.eski_proje_kapi_yedek from public, anon, authenticated;
  insert into public.eski_proje_kapi_yedek (onceki) values (v_once);
  update public.stk_ayar set min_istemci_surum = '99999.0.0' where id = 'tekil';
  raise notice 'eski proje yazmaya kapatıldı: kapı % → 99999.0.0 (% tabloda tetikleyici)', coalesce(v_once, '(boş)'), v_tetik;
end $$;

-- Rapor (salt okur): kapının kapsamadığı ve oturumlu rolün yazabildiği tablolar. Boş değilse O-4 kararı (hak kapatma / kabul).
select 'kapsanmayan yazılabilir tablo: ' || coalesce(string_agg(c.relname, ', ' order by c.relname), '(yok)') as rapor
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relname <> 'eski_proje_kapi_yedek'
   and (has_table_privilege('authenticated', c.oid, 'INSERT') or has_table_privilege('authenticated', c.oid, 'UPDATE')
        or has_table_privilege('authenticated', c.oid, 'DELETE'))
   and not exists (select 1 from pg_trigger t where t.tgrelid = c.oid and t.tgfoid = 'public.stk_istemci_koru'::regproc);

commit;
