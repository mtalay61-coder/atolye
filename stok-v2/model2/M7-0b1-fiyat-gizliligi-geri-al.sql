-- M7-0b1 GERİ AL (YALNIZ YEREL). Önce bayrağı kapatıp tablo düzeyi okuma haklarını geri verir, sonra paketin kurduklarını kaldırır.
-- Veri DEĞİŞTİRMEZ: `mali_gizlilik_gunluk` kayıtları ve tablolar korunur (yeniden kurulumda geçmiş kalsın — kullanıcı kuralı: kayıt
-- silinmez). Tablolar istenirse ayrıca, elle düşürülür. `korumali_yaz` M7-0a'daki gibi SECURITY INVOKER'a döner.
begin;
do $$ begin
  if to_regprocedure('public.mg__haklari_uygula(boolean)') is not null then
    perform public.mg__haklari_uygula(false);
  end if;
  if to_regclass('public.mali_gizlilik') is not null then
    update public.mali_gizlilik set etkin = false, degistiren = 'geri-al', zaman = now() where etkin;
  end if;
end $$;
drop trigger if exists a0_urun_fiyat_gizlilik on public.urunler;
drop trigger if exists a0_cop_fiyat_gizlilik on public.cop;
drop function if exists public.a0_urun_fiyat_gizlilik();
drop function if exists public.a0_cop_fiyat_gizlilik();
drop function if exists public.mg__korumali_on(text, jsonb, jsonb);   -- M7-0a korumali_yaz kancayı yalnız varsa çağırır
drop function if exists public.mg__son_arsiv(text);
drop function if exists public.gunluk_oku(int);
drop function if exists public.mg_gunluk_metni(text, boolean, boolean);
drop function if exists public.arsiv_oku(text, int);
drop function if exists public.cop_oku();
drop function if exists public.urunler_oku(text[], int, int, text[]);
drop function if exists public.mg__oturum_denetle();
drop function if exists public.mali_gizlilik_gecmisi();
drop function if exists public.mali_gizlilik_ayarla(text, boolean);
drop function if exists public.mg__haklari_uygula(boolean);
drop function if exists public.mg_dizi_koru(jsonb, jsonb, boolean, text, text);
drop function if exists public.mg_cop_veri_maskele(jsonb, boolean, boolean);
drop function if exists public.mg_urun_maskele(jsonb, boolean, boolean, text);
drop function if exists public.mg__ek_fiyat_dizileri();
drop function if exists public.mg_kume(jsonb);
drop function if exists public.mg_tip_suz(jsonb, boolean);
drop function if exists public.gorebilir(text);
drop function if exists public.mali_gizlilik_etkin(text);
alter function public.korumali_yaz(text, jsonb) security invoker;
commit;
