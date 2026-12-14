-- M4-2 GERİ AL — M4-2-hakedis-taslak.sql'in kurduğu her şeyi kaldırır (YALNIZ YEREL).
--
-- VERİ KAYBI KORUMASI: hakediş taslağı kaydı varsa (başlık, satır, iz, istek) dosya HİÇBİR ŞEY DEĞİŞTİRMEDEN durur ve kayıtları sayar.
-- Onayla silme yolu YOKTUR; yol: yerel veritabanı kopyasını yeniden açmak.
-- M4-2 mevcut hiçbir işlevin gövdesini değiştirmez; yalnız stk2_iscilik_kayit'e bir tetikleyici ekler. Sonunda A1–A4 işlevlerinin parmak izi
-- M4 kurulumundakiyle aynı olmalı (8ecb384d…); değilse tüm dosya geri döner.
-- SIRA: M4-2 geri alınmadan M4 geri alınamaz (M4-2'nin yabancı anahtarı ve tetikleyicisi M4'ün tablosuna bağlı; M4 geri alması hata verir).

begin;

do $$
declare
  t text;
  v_sayi bigint;
  v_liste text[] := '{}';
  v_iz text;
begin
  if to_regclass('public.stk2_hakedis') is null then
    raise exception 'M4-2 kurulu değil (stk2_hakedis yok) — geri alınacak bir şey yok';
  end if;
  foreach t in array array['stk2_hakedis', 'stk2_hakedis_satir', 'stk2_hakedis_iz', 'stk2_hakedis_istek'] loop
    execute format('select count(*) from public.%I', t) into v_sayi;
    if v_sayi > 0 then v_liste := v_liste || format('%s %s satır', t, v_sayi); end if;
  end loop;
  if cardinality(v_liste) > 0 then
    raise exception 'M4-2 geri alınamaz: hakediş taslağı kayıtları var (%) — hiçbir şey değişmedi', array_to_string(v_liste, ', ');
  end if;

  drop trigger stk2_a4h_kayit_iptal on public.stk2_iscilik_kayit;
  drop view public.stk2_a4h_denetim_v;

  drop function public.stk2_hakedis_istek_sonuc(text);
  drop function public.stk2_hakedis_ayrinti(text);
  drop function public.stk2_hakedis_taslaklari(text, boolean);
  drop function public.stk2_hakedis_onizle(jsonb);
  drop function public.stk2_hakedis_adaylari(text, date, date);
  drop function public.stk2_hakedis_gozden_gecir(jsonb);
  drop function public.stk2_hakedis_taslak_iptal(jsonb);
  drop function public.stk2_hakedis_satir_cikar(jsonb);
  drop function public.stk2_hakedis_satir_ekle(jsonb);
  drop function public.stk2_hakedis_taslak_ac(jsonb);

  drop table public.stk2_hakedis_iz;
  drop table public.stk2_hakedis_satir;
  drop table public.stk2_hakedis_istek;
  drop table public.stk2_hakedis;

  drop function public.stk2_a4h_kayit_iptal();
  drop function public.stk2_a4h_miktar(jsonb, numeric);
  drop function public.stk2_a4h_parca(numeric, numeric, numeric, numeric, numeric, numeric);
  drop function public.stk2_a4h_dagilim(text);
  drop function public.stk2_a4h_engel_metni(text);
  drop function public.stk2_a4h_engel(text);
  drop function public.stk2_a4h_gun(timestamptz);
  drop function public.stk2_a4h_surum(jsonb);
  drop function public.stk2_a4h_metin(jsonb, text, text);
  drop function public.stk2_a4h_istek_kapat(jsonb, text, jsonb);
  drop function public.stk2_a4h_istek(jsonb, text, text[]);
  drop function public.stk2_a4h_yetki();
  drop function public.stk2_a4h_yazma_koru();

  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and (p.proname like 'stk2_a4h%' or p.proname like 'stk2_hakedis%')) then
    raise exception 'M4-2 geri alma: kaldırılmamış işlev kaldı — hiçbir şey değişmedi';
  end if;
  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text)) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from '8ecb384dd5231fd3850b8acb455aa541' then
    raise exception 'M4-2 geri alma: işlev parmak izi M4 hâline dönmedi (%) — hiçbir şey değişmedi', v_iz;
  end if;
end $$;

commit;
