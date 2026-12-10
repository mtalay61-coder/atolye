-- 206 sunucu sınaması (yerel kopya; her durum ROLLBACK). Kaynak: 206 ekran koşusunun TUTULAN İC1 veritabanı (ZINCIR_TUT=1):
--   F1 (A teslim atama-1): deri çıkış 4 → rezervasyon 3/3, iz +3; F2 (eski B teslim atama-2): çıkış 2, "-İade" 1 → 206 hesabı fark 0 (iz 0).
-- 205'in E1/E3/E5/E7 durumlarının 206'daki karşılığı: istemcinin farkı ne olursa olsun sunucu GÜNCEL kayıtlardan hesaplar; alış varsa KR161.
-- F2 için bağımsız hesap (güncel tük T, net = F1 çıkışı 4): K = 3 − T, önceki = max(0, 4 − T), düş = min(K, 2), rezsiz = 2 − düş + önceki,
--   iadeR = min(T + düş, max(0, 1 − rezsiz)), sonuç = T + düş − iadeR.
\set ON_ERROR_STOP 0
select f.id as f2 from public.stk_fis f join public.stk_hareket h on h.fis_id = f.id
 where f.tur = 'Üretim' and not f.iptal and h.ek ->> 'uretimFisAdi' like '%-İade' order by f.olusturma desc limit 1 \gset
select id as rz from public.stok_rezervasyonlari limit 1 \gset
\echo '== başlangıç'
select 'tuketilen=' || tuketilen::float || ' miktar=' || miktar::float from public.stok_rezervasyonlari;
select 'gövde md5 ' || md5(prosrc) from pg_proc where oid = 'public.rez_tuketim_uygula(text[],jsonb,text)'::regprocedure;
\echo '== S1 yanlış yük (483 tarzı): once 3 → sonra 2 → beklenen: KR160 YOK, istemci farkı yok sayılır, tük 3 (T 3: K 0, önceki 1, rezsiz 3, iadeR 0)'
begin;
select public.rez_tuketim_uygula(array[:'f2'], jsonb_build_array(jsonb_build_object('id', :'rz', 'once', 3, 'sonra', 2)), 'kes') is not null as cagri;
select 'tuketilen=' || tuketilen::float from public.stok_rezervasyonlari;
rollback;
\echo '== S2 BAYAT yük: sunucuda tük 1 (başka cihaz), istemci once 3 → sonra 2 → beklenen tük 3 (T 1: K 2, önceki 3, düş 2, rezsiz 3, iadeR 0)'
begin; select set_config('rez.kapi','acik',true); update public.stok_rezervasyonlari set tuketilen = 1; select set_config('rez.kapi','',true);
select public.rez_tuketim_uygula(array[:'f2'], jsonb_build_array(jsonb_build_object('id', :'rz', 'once', 3, 'sonra', 2)), 'kes') is not null as cagri;
select 'tuketilen=' || tuketilen::float || ' (205: 178 farkı güncele ekler → 0; 206 güncelden hesaplar)' from public.stok_rezervasyonlari;
rollback;
\echo '== S3 ALIŞ rezervasyonu var → beklenen KR161, hiçbir şey yazılmaz'
begin;
insert into public.siparisler (id, siparis_no, tip) values ('sp-alis-t', 'AL-T', 'Alış');
insert into public.siparis_kalemleri (id, siparis_id, urun_id, miktar, rezervasyonlar)
  select 'kl-alis-t', 'sp-alis-t', 'zc-deri', 5, jsonb_build_array(jsonb_build_object('siparisId', siparis_id, 'miktar', 1, 'tuketilen', 0))
    from public.stok_rezervasyonlari limit 1;
select public.rez_tuketim_uygula(array[:'f2'], jsonb_build_array(jsonb_build_object('id', :'rz', 'once', 3, 'sonra', 3)), 'kes');
rollback;
\echo '== S4 önceki teslim (F1) iptal edilmiş gibi, tük 0: net 0 → beklenen tük 1 (K 3, düş 2, rezsiz 0, iadeR 1)'
begin;
set local session_replication_role = replica;
update public.stk_fis set iptal = true where id <> :'f2' and tur = 'Üretim';
update public.stok_rezervasyonlari set tuketilen = 0;
set local session_replication_role = origin;
select public.rez_tuketim_uygula(array[:'f2'], jsonb_build_array(jsonb_build_object('id', :'rz', 'once', 0, 'sonra', 0)), 'kes') is not null as cagri;
select 'tuketilen=' || tuketilen::float from public.stok_rezervasyonlari;
rollback;
\echo '== S5 yük YOK (boş dizi) → rez_tuketim_uygula hiçbir şey yapmaz (hesap ertelenmiş tetikleyicide; ekranda İC2 / İC2Y)'
begin;
select public.rez_tuketim_uygula(array[:'f2'], '[]'::jsonb, 'kes');
rollback;
\echo '== son durum değişmedi'
select 'tuketilen=' || tuketilen::float from public.stok_rezervasyonlari;
select count(*) || ' iz satırı' from public.rez_tuketim_iz;
