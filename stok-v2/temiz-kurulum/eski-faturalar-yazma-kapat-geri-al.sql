-- =====================================================================================================================
--  eski-faturalar-yazma-kapat-geri-al.sql — eski-faturalar-yazma-kapat.sql'in tersi (YALNIZ YEREL).
--  Kapatmadan önceki ölçülmüş durumu geri kurar: authenticated → INSERT, UPDATE, DELETE (k23_taze / temiz kurulum, 17 Aralık ölçümü:
--  authenticated DELETE, INSERT, REFERENCES, SELECT, TRIGGER, UPDATE; anon hiç; TRUNCATE yalnız sahipte). anon'a ve PUBLIC'e hak VERİLMEZ
--  (önceden de yoktu). Tablo ve veri bu dosyada da değişmez. İdempotent; tablo yoksa DURUR.
-- =====================================================================================================================
begin;

do $$
begin
  if to_regclass('public.eski_faturalar') is null then
    raise exception 'DUR: public.eski_faturalar yok — hiçbir şey değişmedi';
  end if;
end $$;

grant insert, update, delete on public.eski_faturalar to authenticated;

commit;
