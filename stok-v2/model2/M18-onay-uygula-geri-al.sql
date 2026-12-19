-- M18 GERİ ALMA (19 Aralık 2026) — onay_karar_uygula, görüntü / karar tetikleri ve onay_uygulama kaldırılır. İdempotent.
-- SIRA: M15 geri alınacaksa ÖNCE bu dosya (politika m15__onay_gorur'a dayanır).
-- KAYIT KORUMASI (M14 geri alma deseni): onay_uygulama'da satır varsa (uygulanmış onayların sunucu kaydı ya da bekleyen görüntüler)
--   sessizce silinmez; m18_onay_uygulama_arsiv tablosuna (istemci rolüne hak YOK, RLS açık) taşınır, sonra tablo düşer.
--   Önce görmek için: select durum, count(*) from public.onay_uygulama group by 1;
-- DİKKAT: geri alma sonrası mali onaylar yeniden eski yoldan (karar PATCH + yönetici ekranında yerel uygulama) yürür — M18 öncesi açık.

-- İŞLEM DENETİMİ YOK (P-7 DENE geri alma provası dosyayı dış işlemin içinde koşar). Tek başına: psql -1 -v ON_ERROR_STOP=1 -f M18-onay-uygula-geri-al.sql
drop trigger if exists m18_onay_goruntu on public.onaylar;
drop trigger if exists m18_onay_karar_koru on public.onaylar;
do $d$ declare b bigint; begin
  if to_regclass('public.onay_uygulama') is not null then
    execute 'select count(*) from public.onay_uygulama' into b;
    if b > 0 then
      create table if not exists public.m18_onay_uygulama_arsiv (like public.onay_uygulama, arsivleme timestamptz not null default now());
      alter table public.m18_onay_uygulama_arsiv enable row level security;
      revoke all on public.m18_onay_uygulama_arsiv from public, anon, authenticated;
      execute 'insert into public.m18_onay_uygulama_arsiv select u.*, now() from public.onay_uygulama u';
      raise notice 'M18 geri alma: % onay_uygulama satırı m18_onay_uygulama_arsiv tablosuna taşındı.', b;
    end if;
  end if;
end $d$;
drop function if exists public.onay_karar_uygula(jsonb);
drop function if exists public.m18__cop(text, text, text, jsonb, text, jsonb, boolean);
drop function if exists public.m18__hata(text, text);
drop function if exists public.m18__kilitle(text, jsonb);
drop function if exists public.m18_onay_karar_koru();
drop function if exists public.m18_onay_goruntu();
drop function if exists public.m18__goruntu(text, jsonb);
drop function if exists public.m18__fis_saf_mali(text);
drop function if exists public.m18__fis_goruntu(text);
drop function if exists public.m18__cek_anan(text[]);
drop policy if exists m18_onay_uygulama_oku on public.onay_uygulama;
drop table if exists public.onay_uygulama;
drop function if exists public.m18__onay_gorur(text);
drop function if exists public.m18__tipler();
