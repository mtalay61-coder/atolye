-- GERİ AL: eski-proje-yazma-kapat.sql (241 §8.9 (a) geri dönüş — eski proje yeniden yazmaya açılır). Tek işlem; yedek tablosu yoksa DURUR.
-- Kapı, kapatmadan önceki değerine (boş da olabilir) döner; `eski_proje_kapi_yedek` kaldırılır.
begin;
do $$
declare v_once text;
begin
  if to_regclass('public.eski_proje_kapi_yedek') is null then
    raise exception 'DUR: eski_proje_kapi_yedek yok — eski proje bu betikle kapatılmamış';
  end if;
  select onceki into v_once from public.eski_proje_kapi_yedek where id = 'tekil';
  if not found then raise exception 'DUR: yedek satırı yok'; end if;
  update public.stk_ayar set min_istemci_surum = v_once where id = 'tekil';
  drop table public.eski_proje_kapi_yedek;
  raise notice 'eski proje yeniden yazmaya açıldı: kapı 99999.0.0 → %', coalesce(v_once, '(boş)');
end $$;
commit;
