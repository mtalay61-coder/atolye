-- 178 GERİ ALMA — rezervasyon tüketimini fiş işlemine bağlayan işlevler, iptal tetikleyicisi ve tuketilen koruması kalkar. YEREL HAZIRLIK —
-- canlıda AYRI ONAY. Sonra istemci 1.744.247 `fis_kes_rez`i bulamaz ve fis_kes + ayrı rezervasyon yazması yoluna (onarım defteri; her fişte yeniden dener)
-- döner. İz tablosu (rez_tuketim_iz) ve içindeki kayıtlar SİLİNMEZ (geçmiş; yeniden kurulunca iptal tetikleyicisi bunları yine tersine
-- çevirir). Rezervasyon değerleri DEĞİŞMEZ. min_istemci_surum'a dokunulmaz (eski istemciye dönülecekse ayrıca, bu dosyadan SONRA indirilir).
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok, başka yerde dolar işareti yok.
begin;
drop trigger if exists rez_tuketilen_koru on public.stok_rezervasyonlari;
drop trigger if exists rez_fis_iptal on public.stk_fis;
drop function if exists public.rez_tuketilen_koru();
drop function if exists public.rez_fis_iptal_tetik();
drop function if exists public.fis_kes_rez(jsonb);
drop function if exists public.fis_iptal_rez(jsonb);
drop function if exists public.rez_tuketim_tamamla(jsonb);
drop function if exists public.rez_tuketim_uygula(text[], jsonb, text);
drop function if exists public.rez_satirlari(text[]);
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'stk_ayar' and column_name = 'rez_tuketim_kurulum') then
    update public.stk_ayar set rez_tuketim_kurulum = null where id = 'tekil';
  end if;
end $$;
commit;
