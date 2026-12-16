-- M7b1 27 DAL SINAMASI (16 Aralık; yalnız yerel sınama kopyası — den210y_m70a kopyası, önce / sonra M7b1).
-- Her deneme: satır önce md5 → fiş kapısı açık + `fis.duzen` → UPDATE / DELETE → satır işlem içinde md5 → ZORLA geri alma (P0M7B) →
-- satır yeniden md5. Çıktı: tablo · deneme · sonuç (SQLSTATE + iletinin başı ya da GEÇTİ) · satır aynı / SATIR DEĞİŞTİ.
-- "GEÇTİ" yalnız korumanın o değişikliğe izin verdiğini gösterir (ortak `bag`, stok `varyant` / `bag_sil` istisnaları); deneme her
-- durumda geri alınır. Sonda üç tablonun tamamının md5'i: denemelerden önce ve sonra aynı olmalı.
-- Ret iletisi hangi korumanın reddettiğini söyler (fis_satir_koru: "Hareket silinmez / değiştirilemez / geri açılamaz"); 42703 =
-- fis_satir_koru'nun car / kas satırında var olmayan alana erişmesi (M7b1'in düzelttiği hata).
\set ON_ERROR_STOP 1
set session_replication_role = replica;
insert into public.stk_fis (id, tur, cari_id) values ('m7b1-f', 'SAT', 'ekr-musteri');
insert into public.stk_varyant (id, urun_id, olcu_id) values ('m7b1-v1', 'ekr-bot', 'm7b1-o1'), ('m7b1-v2', 'ekr-bot', 'm7b1-o2');
insert into public.car_hareket (id, cari_id, tarih, yon, tutar, para_birimi, siparis_no, aciklama, ek, fis_id, iptal) values
  ('m7b1-c1', 'ekr-musteri', '2026-12-16', 'borc', 100, 'TRY', 'S-1', 'M7b1 satış', '{"siparisId":"s1","resmiTutar":100}', 'm7b1-f', false),
  ('m7b1-c2', 'ekr-musteri', '2026-12-16', 'borc', 50, 'TRY', null, 'M7b1 iptal', '{}', 'm7b1-f', true);
insert into public.kas_hareket (id, hesap_id, veri, fis_id, iptal) values
  ('m7b1-k1', 'kasa-1', '{"tutar":100,"aciklama":"M7b1 tahsilat"}', 'm7b1-f', false),
  ('m7b1-k2', 'kasa-1', '{"tutar":40}', 'm7b1-f', true);
insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, siparis_id, siparis_no, ek, iptal, gecmis_siparis_id, gecmis_kalem_id) values
  ('m7b1-s1', 'm7b1-f', 'm7b1-v1', 'ekr-bot', -2, 's1', 'S-1', '{}', false, null, null),
  ('m7b1-s2', 'm7b1-f', 'm7b1-v1', 'ekr-bot', -3, null, null, '{}', true, 's1', 'k1'),
  ('m7b1-s3', 'm7b1-f', 'm7b1-v1', 'ekr-bot', -4, null, null, '{}', false, 's1', 'k1');
set session_replication_role = origin;

create function pg_temp.dene(p_tablo text, p_id text, p_deneme text, p_duzen text, p_sql text) returns text language plpgsql as $$
declare once text; ici text; sonra text; st text; msg text;
begin
  execute format('select md5(t::text) from public.%I t where id = $1', p_tablo) into once using p_id;
  begin
    perform set_config('fis.kapi', 'acik', true);
    perform set_config('fis.duzen', p_duzen, true);
    execute p_sql;
    execute format('select md5(t::text) from public.%I t where id = $1', p_tablo) into ici using p_id;
    raise exception using errcode = 'P0M7B', message = case when ici is not distinct from once then 'işlem içinde satır aynı' else 'işlem içinde satır değişti' end;
  exception when others then
    get stacked diagnostics st = returned_sqlstate, msg = message_text;
  end;
  perform set_config('fis.duzen', '', true);
  perform set_config('fis.kapi', '', true);
  execute format('select md5(t::text) from public.%I t where id = $1', p_tablo) into sonra using p_id;
  return format('%s · %s · %s · %s', p_tablo, p_deneme,
    case when st = 'P0M7B' then 'GEÇTİ (' || msg || '; geri alındı)' else st || ' ' || left(regexp_replace(msg, '\s+', ' ', 'g'), 90) end,
    case when sonra is not distinct from once then 'satır aynı' else 'SATIR DEĞİŞTİ' end);
end $$;

create temp table toplam_once as select (select md5(string_agg(t::text, '|' order by id)) from public.car_hareket t) c,
  (select md5(string_agg(t::text, '|' order by id)) from public.kas_hareket t) k, (select md5(string_agg(t::text, '|' order by id)) from public.stk_hareket t) s;

select 'fis_satir_koru: ' || case when pg_get_functiondef('public.fis_satir_koru()'::regprocedure) like '%M7b1:%' then 'M7b1' else 'den210 (md5 ' || md5(pg_get_functiondef('public.fis_satir_koru()'::regprocedure)) || ')' end as gövde;
select x from (values
  -- car_hareket (12)
  (1,  pg_temp.dene('car_hareket', 'm7b1-c1', 'C1 tutar 100→0, düzen yok', '', $q$update public.car_hareket set tutar = 0 where id = 'm7b1-c1'$q$)),
  (2,  pg_temp.dene('car_hareket', 'm7b1-c1', 'C2 tutar 100→0, düzen bag', 'bag', $q$update public.car_hareket set tutar = 0 where id = 'm7b1-c1'$q$)),
  (3,  pg_temp.dene('car_hareket', 'm7b1-c1', 'C3 tutar 100→0, düzen varyant', 'varyant', $q$update public.car_hareket set tutar = 0 where id = 'm7b1-c1'$q$)),
  (4,  pg_temp.dene('car_hareket', 'm7b1-c1', 'C4 tutar 100→0, düzen bag_sil', 'bag_sil', $q$update public.car_hareket set tutar = 0 where id = 'm7b1-c1'$q$)),
  (5,  pg_temp.dene('car_hareket', 'm7b1-c1', 'C5 açıklama, düzen bag_sil', 'bag_sil', $q$update public.car_hareket set aciklama = 'değişti' where id = 'm7b1-c1'$q$)),
  (6,  pg_temp.dene('car_hareket', 'm7b1-c1', 'C6 ek.resmiTutar 100→0, düzen bag', 'bag', $q$update public.car_hareket set ek = ek || '{"resmiTutar":0}' where id = 'm7b1-c1'$q$)),
  (7,  pg_temp.dene('car_hareket', 'm7b1-c1', 'C7 tarih, düzen varyant', 'varyant', $q$update public.car_hareket set tarih = '2026-01-01' where id = 'm7b1-c1'$q$)),
  (8,  pg_temp.dene('car_hareket', 'm7b1-c1', 'C8 sipariş bağı kaldır (siparis_no + ek.siparisId), düzen bag', 'bag', $q$update public.car_hareket set siparis_no = null, ek = ek - 'siparisId' where id = 'm7b1-c1'$q$)),
  (9,  pg_temp.dene('car_hareket', 'm7b1-c1', 'C9 sipariş bağı + tutar, düzen bag', 'bag', $q$update public.car_hareket set siparis_no = null, tutar = 0 where id = 'm7b1-c1'$q$)),
  (10, pg_temp.dene('car_hareket', 'm7b1-c2', 'C10 iptal satırı, ek.silinenSiparis, düzen bag_sil', 'bag_sil', $q$update public.car_hareket set ek = ek || '{"silinenSiparis":"s1"}' where id = 'm7b1-c2'$q$)),
  (11, pg_temp.dene('car_hareket', 'm7b1-c2', 'C11 iptal geri açma, düzen yok', '', $q$update public.car_hareket set iptal = false where id = 'm7b1-c2'$q$)),
  (12, pg_temp.dene('car_hareket', 'm7b1-c1', 'C12 DELETE', '', $q$delete from public.car_hareket where id = 'm7b1-c1'$q$)),
  -- kas_hareket (4)
  (13, pg_temp.dene('kas_hareket', 'm7b1-k1', 'K1 veri.tutar 100→0, düzen yok', '', $q$update public.kas_hareket set veri = veri || '{"tutar":0}' where id = 'm7b1-k1'$q$)),
  (14, pg_temp.dene('kas_hareket', 'm7b1-k1', 'K2 veri.tutar 100→0, düzen bag_sil', 'bag_sil', $q$update public.kas_hareket set veri = veri || '{"tutar":0}' where id = 'm7b1-k1'$q$)),
  (15, pg_temp.dene('kas_hareket', 'm7b1-k2', 'K3 iptal satırı veri, düzen varyant', 'varyant', $q$update public.kas_hareket set veri = veri || '{"aciklama":"x"}' where id = 'm7b1-k2'$q$)),
  (16, pg_temp.dene('kas_hareket', 'm7b1-k1', 'K4 DELETE', '', $q$delete from public.kas_hareket where id = 'm7b1-k1'$q$)),
  -- stk_hareket (11)
  (17, pg_temp.dene('stk_hareket', 'm7b1-s1', 'S1 miktar, düzen yok', '', $q$update public.stk_hareket set miktar = -1 where id = 'm7b1-s1'$q$)),
  (18, pg_temp.dene('stk_hareket', 'm7b1-s1', 'S2 yalnız varyant_id, düzen varyant', 'varyant', $q$update public.stk_hareket set varyant_id = 'm7b1-v2' where id = 'm7b1-s1'$q$)),
  (19, pg_temp.dene('stk_hareket', 'm7b1-s1', 'S3 varyant_id + miktar, düzen varyant', 'varyant', $q$update public.stk_hareket set varyant_id = 'm7b1-v2', miktar = -1 where id = 'm7b1-s1'$q$)),
  (20, pg_temp.dene('stk_hareket', 'm7b1-s1', 'S4 sipariş bağı kaldır, düzen bag', 'bag', $q$update public.stk_hareket set siparis_id = null, siparis_no = null where id = 'm7b1-s1'$q$)),
  (21, pg_temp.dene('stk_hareket', 'm7b1-s1', 'S5 miktar, düzen bag', 'bag', $q$update public.stk_hareket set miktar = -1 where id = 'm7b1-s1'$q$)),
  (22, pg_temp.dene('stk_hareket', 'm7b1-s2', 'S6 iptal satırı geçmiş bağ sil + ek.silinenSiparis, düzen bag_sil', 'bag_sil', $q$update public.stk_hareket set gecmis_siparis_id = null, gecmis_kalem_id = null, ek = ek || '{"silinenSiparis":"s1"}' where id = 'm7b1-s2'$q$)),
  (23, pg_temp.dene('stk_hareket', 'm7b1-s2', 'S7 iptal satırı geçmiş bağ sil + miktar, düzen bag_sil', 'bag_sil', $q$update public.stk_hareket set gecmis_siparis_id = null, gecmis_kalem_id = null, miktar = -1 where id = 'm7b1-s2'$q$)),
  (24, pg_temp.dene('stk_hareket', 'm7b1-s3', 'S8 iptal OLMAYAN satırda geçmiş bağ sil, düzen bag_sil', 'bag_sil', $q$update public.stk_hareket set gecmis_siparis_id = null, gecmis_kalem_id = null where id = 'm7b1-s3'$q$)),
  (25, pg_temp.dene('stk_hareket', 'm7b1-s2', 'S9 yalnız gecmis_siparis_id sil (kalem kalır), düzen bag_sil', 'bag_sil', $q$update public.stk_hareket set gecmis_siparis_id = null where id = 'm7b1-s2'$q$)),
  (26, pg_temp.dene('stk_hareket', 'm7b1-s2', 'S10 iptal geri açma, düzen yok', '', $q$update public.stk_hareket set iptal = false where id = 'm7b1-s2'$q$)),
  (27, pg_temp.dene('stk_hareket', 'm7b1-s1', 'S11 DELETE', '', $q$delete from public.stk_hareket where id = 'm7b1-s1'$q$))
) v(n, x) order by n;

select 'üç tablo md5 (denemelerden önce = sonra): ' || case when (o.c, o.k, o.s) is not distinct from
  ((select md5(string_agg(t::text, '|' order by id)) from public.car_hareket t), (select md5(string_agg(t::text, '|' order by id)) from public.kas_hareket t),
   (select md5(string_agg(t::text, '|' order by id)) from public.stk_hareket t)) then 'AYNI' else 'FARKLI' end from toplam_once o;
