-- 197'nin kapı adımı (seçim): 197 bilgi iletisi için `public.surum` (sitenin bulut sürüm tablosu) okur; o tablo yerel tabanda yok.
-- Önkoşullar 197 ile aynı (196 KR157'li kurulu, mevcut kapı 283); yalnız bilgi okuması atlanır.
do $$ begin
  if position('KR157' in pg_get_functiondef('public.is_verme_iptal(jsonb)'::regprocedure)) = 0 then raise exception '196 eski/kurulu değil'; end if;
  if (select min_istemci_surum from public.stk_ayar where id = 'tekil') is distinct from '1.744.283' then raise exception 'kapı 283 değil'; end if;
  update public.stk_ayar set min_istemci_surum = '1.744.293' where id = 'tekil';
end $$;
