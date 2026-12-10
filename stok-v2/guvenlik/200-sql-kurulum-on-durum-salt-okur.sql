-- 200 SQL KURULUM ÖN / SON DURUM — SALT OKUR (10 Aralık; 200-SQL-KURULUM-KONTROL-LISTESI.md). Hiçbir şey yazmaz.
-- Renk açı tablosu (urun-renk-gorselleri.sql) ve 199 üretim silme koruması kurulmadan ÖNCE ve her adımdan SONRA SQL Editor'da çalıştırılır.
-- Tek satır döner; sütunların beklenen değerleri kontrol listesinde. Kişisel veri döndürmez.
select
  to_regclass('public.urun_renk_gorselleri') is not null           as renk_tablosu_var,
  to_regclass('public.urun_renk_gorselleri_kapali') is not null    as renk_kapali_tablo_var,
  to_regprocedure('public.yetki_var_mi(text[],text)') is not null  as onkosul_yetki_var_mi,
  to_regprocedure('public.uretim_silme_koru()') is not null        as onkosul_12_uretim_silme_koru,
  to_regclass('public.uretim_atamalari') is not null               as onkosul_uretim_atamalari,
  exists (select 1 from pg_proc where proname = 'is_verme_iptal')  as k196_is_verme_iptal,
  to_regprocedure('public.uretim_hareketli_silme_koru()') is not null as k199_kurulu,
  (select min_istemci_surum from public.stk_ayar where id = 'tekil') as surum_kapisi;
