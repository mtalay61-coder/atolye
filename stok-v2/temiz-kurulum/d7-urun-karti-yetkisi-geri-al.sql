-- d7-urun-karti-yetkisi-geri-al.sql — D-7 ürün kartı yetkisini kaldırır (YALNIZ YEREL). Veri değiştirmez; yalnız tetikleyici ve iki işlev.
-- Sonrası: ürün kartı yine B3a (herhangi bir modülde yazma) + B3a-2 (fiyat alanları) kuralına döner.
drop trigger if exists zz_d7_urun_kart_koru on public.urunler;
drop trigger if exists d7_urun_kart_koru on public.urunler;
drop function if exists public.d7_urun_kart_koru();
drop function if exists public.d7_bos(jsonb);
do $$
begin
  if to_regprocedure('public.d7_urun_kart_koru()') is not null or exists (select 1 from pg_trigger where tgname in ('d7_urun_kart_koru', 'zz_d7_urun_kart_koru')) then
    raise exception 'D-7 geri alma doğrulanamadı';
  end if;
end $$;
