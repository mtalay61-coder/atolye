-- M14 BAKIM YAZMA ENGELİ (19 Aralık 2026) — YALNIZ YEREL; pilota uygulanmadı.
-- Kullanıcı: "968 yalnız o istemcinin silme isteklerini durdurur; M14 kaldırılmış sunucudaki açığı kapatmaz. Bakım sırasında diğer istemciler
-- ve doğrudan API erişimi de engellenmeli veya sunucu koruması yerinde kalmalı."
-- NE ZAMAN: yalnız M14 geri alınacaksa (M14-cop-yazma-geri-al.sql başlığı, adım 1), kullanıcılar dışarıdayken, geri almadan ÖNCE. M14
-- yeniden kurulup hak okuması temiz çıktıktan SONRA M14-bakim-yazma-engeli-kaldir.sql ile kaldırılır. Tercih yine geri almamaktır.
-- NE YAPAR: oturum açmış istemci rolünün (authenticated) M14'ün koruduğu kaynak silme / iptal yollarını kapatır — istemci sürümünden ve
-- doğrudan API'den bağımsız (yetki veritabanında). Kapsam M14 kapısının kapsamıyla aynı:
--   · satır tablolarında DELETE: urunler, cariler, siparisler, uretim;
--   · tanımlar UPDATE (öğe çıkarma tek satır güncellemesidir — bakımda tanım değişikliği de durur);
--   · tanımlar DELETE (19 Aralık, 5. tur eki: M16 kurulu değilse Yönetici oturumu tek tanım satırını doğrudan API ile silebiliyordu; M16 kuruluysa
--     hak zaten yoktur, kayda girmez ve kaldırmada geri verilmez);
--   · liste / hareket / kasa / fiş / üretim yazma işlevleri (iptal bunların içinde; bakımda bu yazmaların tümü durur): lst_yaz, stk_yaz,
--     car_yaz, kas_yaz, fis_iptal, uretim_sil.
-- Sonuç: bakım aralığında bu işlemler 42501 alır (kalıcı ret → istemcide inceleme; kayıt yerinde). Diğer okumalar sürer.
-- İdempotent. Önce durum kaydı: engel konmadan önceki haklar m14_bakim_engeli tablosuna yazılır; kaldırma dosyası yalnız oradaki hakları
-- geri verir (önceden olmayan hak verilmez).
do $$
begin
  if to_regclass('public.m14_bakim_engeli') is not null then
    raise notice 'M14 bakım engeli zaten konmuş (m14_bakim_engeli var) — yeniden kaydedilmedi; REVOKE''lar yine uygulanır.';
  else
    create table public.m14_bakim_engeli (nesne text not null, tur text not null, hak text not null, kondu timestamptz not null default now(), primary key (nesne, hak));
    alter table public.m14_bakim_engeli enable row level security;
    revoke all on public.m14_bakim_engeli from public, anon, authenticated;
    insert into public.m14_bakim_engeli (nesne, tur, hak)
      select 'public.' || t, 'tablo', 'DELETE' from unnest(array['urunler', 'cariler', 'siparisler', 'uretim']) t
        where has_table_privilege('authenticated', 'public.' || t, 'DELETE')
      union all select 'public.tanimlar', 'tablo', 'UPDATE' where has_table_privilege('authenticated', 'public.tanimlar', 'UPDATE')
      union all select 'public.tanimlar', 'tablo', 'DELETE' where has_table_privilege('authenticated', 'public.tanimlar', 'DELETE')
      union all select f, 'islev', 'EXECUTE' from unnest(array['public.lst_yaz(jsonb)', 'public.stk_yaz(jsonb)', 'public.car_yaz(jsonb)',
          'public.kas_yaz(jsonb)', 'public.fis_iptal(jsonb)', 'public.uretim_sil(jsonb)']) f
        where to_regprocedure(f) is not null and has_function_privilege('authenticated', f, 'EXECUTE');
  end if;
end $$;
revoke delete on public.urunler, public.cariler, public.siparisler, public.uretim from authenticated;
revoke update, delete on public.tanimlar from authenticated;
do $$
declare f text;
begin
  foreach f in array array['public.lst_yaz(jsonb)', 'public.stk_yaz(jsonb)', 'public.car_yaz(jsonb)', 'public.kas_yaz(jsonb)', 'public.fis_iptal(jsonb)', 'public.uretim_sil(jsonb)'] loop
    if to_regprocedure(f) is not null then execute format('revoke execute on function %s from authenticated', f); end if;
    -- PUBLIC'e açık kalırsa authenticated yine çağırır: dur.
    if to_regprocedure(f) is not null and has_function_privilege('authenticated', f, 'EXECUTE') then
      raise exception 'M14 bakım engeli: % hâlâ çağrılabilir (PUBLIC hakkı?) — incele', f using errcode = '55000';
    end if;
  end loop;
end $$;
