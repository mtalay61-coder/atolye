-- A4-1 — CANLI İŞLEV GÖVDESİ TAM METNİ (SALT OKUR; yalnız pg_catalog). YALNIZ GEREKİRSE: A4-1-canli-govde-salt-okur.sql'de bir işlevin
-- md5_crsiz değeri yereldeki hiçbir adayla eşleşmezse (gerçek kod farkı), farkın ne olduğunu görmek için çalıştırılır.
-- Kişi / cari / kullanıcı verisi yok; yalnız iki işlevin kaynak kodu, CR'siz, satır satır.
select p.proname as islev, x.n as sira, x.l as satir
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public',
       unnest(string_to_array(replace(pg_get_functiondef(p.oid), chr(13), ''), chr(10))) with ordinality x(l, n)
 where p.proname in ('fis_iptal', 'fis_kes_rez')
 order by 1, 2;
