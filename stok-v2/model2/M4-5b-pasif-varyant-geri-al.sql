-- M4-5b GERİ AL — pasif varyant kuralını kaldırır (YALNIZ YEREL). Veri tablosu yoktur; mevcut hiçbir gövde değişmediği için geri yazılacak
-- gövde de yoktur. Kaldırıldıktan sonra model 2 yazıcıları pasif varyantı yeniden REDDETMEZ (15 Aralık R-4 ölçümündeki durum).
-- M4-5 geri alınmadan ÖNCE bu dosya çalıştırılmalı (ertelenmiş denetim stk2_s3_iade_bag'i okur).

begin;

do $$
begin
  if to_regprocedure('public.stk2_pv_koru()') is null then
    raise exception 'M4-5b kurulu değil (stk2_pv_koru yok) — geri alınacak bir şey yok';
  end if;
end $$;

drop trigger stk2_pv_koru on public.stk2_hareket;
drop trigger stk2_pv_koru on public.stk_tahsis;
drop trigger stk2_pv_koru on public.stk_yolda_bag;
drop trigger stk2_pv_koru on public.stk2_usta_hareket;
drop trigger stk2_pv_iade_denetle on public.stk2_hareket;
drop function public.stk2_pv_koru();
drop function public.stk2_pv_iade_denetle();

commit;
