-- M14 GERİ ALMA (2. revizyon, 19 Aralık 2026) — çöp yazma / silme işlevleri, yayın tetikleri ve niyet tablosu kaldırılır; cop'ta authenticated'ın
-- INSERT / UPDATE / DELETE hakkı M14 öncesine döner. İdempotent. Yayınlanmış çöp kayıtları (cop satırları) KALIR.
--
-- BEKLEYEN NİYET KORUMASI (kullanıcı: "Bekleyen `cop_niyet` varken geri alma sessizce bunları silmesin; dursun veya açık bir koruma yolu
-- kullansın."): yayınlanmamış niyet (kaynağı henüz silinmemiş çöp kaydı) varsa geri alma HİÇBİR ŞEY DEĞİŞTİRMEDEN DURUR (55000).
--   Açık koruma yolu — aynı oturumda, bu dosyadan HEMEN ÖNCE:
--     select set_config('m14.bekleyen_niyet', 'arsivle', false);
--   Bu durumda bekleyen niyetler m14_cop_niyet_arsiv tablosuna (istemci rolüne hak YOK, RLS açık) taşınır, sonra geri alma sürer. Arşiv
--   tablosu geri almada SİLİNMEZ; M14 yeniden kurulursa elle incelenir (otomatik geri yükleme yok).
--   Bekleyen sayıyı önce görmek için: select count(*) from public.cop_niyet where yayin is null;
-- HAKLAR: M14 öncesi ACL authenticated=awdDxt idi. Geri alma INSERT / UPDATE / DELETE'i geri verir; TRUNCATE / REFERENCES / TRIGGER'ı
--   GERİ VERMEZ (seçim: PostgREST bunları kullanmaz; TRUNCATE satır tetiklerini — b3a, arşiv — atlar; açmak güvenlik gerilemesi olurdu).
-- 965/966 istemcisi M14 kaldırılınca: cop_yaz / cop_sil → PGRST202 → oturum boyunca eski yol (POST cop upsert → 42501, 249 §10.4 bulgusu
--   geri gelir; silmeler doğrudan DELETE ile — geri verilen DELETE hakkıyla çalışır).

do $$
declare b int := 0; kip text := coalesce(current_setting('m14.bekleyen_niyet', true), '');
begin
  if to_regclass('public.cop_niyet') is not null then
    execute 'select count(*) from public.cop_niyet where yayin is null' into b;
  end if;
  if b > 0 and kip <> 'arsivle' then
    raise exception 'M14 geri alma DURDU: % bekleyen çöp niyeti var (kaynağı henüz silinmemiş). Hiçbir şey değişmedi. Arşivleyerek sürdürmek için önce: select set_config(''m14.bekleyen_niyet'', ''arsivle'', false);', b
      using errcode = '55000';
  end if;
  if b > 0 then
    create table if not exists public.m14_cop_niyet_arsiv (like public.cop_niyet, arsivleme timestamptz not null default now());
    alter table public.m14_cop_niyet_arsiv enable row level security;
    revoke all on public.m14_cop_niyet_arsiv from public, anon, authenticated;
    execute 'insert into public.m14_cop_niyet_arsiv select n.*, now() from public.cop_niyet n where n.yayin is null';
    raise notice 'M14 geri alma: % bekleyen niyet m14_cop_niyet_arsiv tablosuna taşındı.', b;
  end if;
end $$;

do $$
declare t text;
begin
  foreach t in array array['urunler', 'cariler', 'siparisler', 'uretim', 'lst_kayit', 'stk_hareket', 'car_hareket', 'kas_cek'] loop
    execute format('drop trigger if exists m14_cop_yayinla on public.%I', t);
  end loop;
  drop trigger if exists m14_cop_tanim_yayinla on public.tanimlar;
end $$;
drop function if exists public.cop_sil(jsonb);
drop function if exists public.cop_yaz(jsonb);
drop function if exists public.m14_cop_tanim_yayinla();
drop function if exists public.m14_cop_yayinla();
drop function if exists public.m14__tetik_yayinla(text);
drop function if exists public.m14__yayinla(text);
drop function if exists public.m14__kanit(text, text);
drop function if exists public.m14__ben(text);
drop function if exists public.m14__tanimda(jsonb, text);
drop function if exists public.m14__kaynak(jsonb);
drop function if exists public.m14__tur(text);
drop table if exists public.cop_niyet;
grant insert, update, delete on public.cop to authenticated;
