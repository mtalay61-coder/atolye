-- 206 sunucu sınaması (yerel kopya; her durum ROLLBACK). Kaynak: 206 ekran koşusunun TUTULAN İC1 veritabanı (ZINCIR_TUT=1):
--   F1 (A teslim atama-1): deri çıkış 4 → rezervasyon 3/3, iz +3; F2 (eski B teslim atama-2): çıkış 2, "-İade" 1 → 206 hesabı fark 0 (iz 0).
-- 206'da fiş BİR KEZ hesaplanır (rez_sunucu_fis). S0: işlenmiş fişe yeniden çağrı hiçbir şey yapmaz (çift etki yok). S1–S5: hesabın
-- kendisi — F2'nin işaret ve izi işlem içinde silinir (fiş yeni kesilmiş gibi), çekirdek rez_sunucu_hesap doğrudan çağrılır.
-- F2 için bağımsız hesap (güncel tük T, net = F1 çıkışı 4): K = 3 − T, önceki = max(0, 4 − T), düş = min(K, 2), rezsiz = 2 − düş + önceki,
--   iadeR = min(T + düş, max(0, 1 − rezsiz)), sonuç = T + düş − iadeR.
\set ON_ERROR_STOP 0
select f.id as f2 from public.stk_fis f join public.stk_hareket h on h.fis_id = f.id
 where f.tur = 'Üretim' and not f.iptal and h.ek ->> 'uretimFisAdi' like '%-İade' order by f.olusturma desc limit 1 \gset
select id as rz, siparis_id as sid from public.stok_rezervasyonlari limit 1 \gset
\echo '== başlangıç'
select 'tuketilen=' || tuketilen::float || ' miktar=' || miktar::float from public.stok_rezervasyonlari;
select proname || ' md5 ' || md5(prosrc) from pg_proc where proname in ('rez_tuketim_uygula', 'rez_sunucu_hesap', 'fis_iptal_rez', 'rez_fis_iptal_tetik') order by 1;
select 'F2 işlenmiş: ' || exists (select 1 from public.rez_sunucu_fis where fis_id = :'f2');
\echo '== S0 işlenmiş F2 + bayat/yanlış istemci farkı (once 3 → sonra 2) ve sunucuda tük 1 → beklenen: hiçbir şey yazılmaz, tük 1, iz sayısı aynı'
begin; select set_config('rez.kapi','acik',true); update public.stok_rezervasyonlari set tuketilen = 1; select set_config('rez.kapi','',true);
select count(*) as iz_once from public.rez_tuketim_iz \gset
select public.rez_tuketim_uygula(array[:'f2'], jsonb_build_array(jsonb_build_object('id', :'rz', 'once', 3, 'sonra', 2)), 'kes') is not null as cagri;
select 'tuketilen=' || tuketilen::float || ' iz farkı=' || ((select count(*) from public.rez_tuketim_iz) - :iz_once) from public.stok_rezervasyonlari;
rollback;
\echo '== S1 F2 yeniden hesap, T 3 → beklenen tük 3 (K 0, önceki 1, düş 0, rezsiz 3, iadeR 0)'
begin; delete from public.rez_sunucu_fis where fis_id = :'f2'; delete from public.rez_tuketim_iz where fis_id = :'f2';
select public.rez_sunucu_hesap(array[:'f2'], :'sid') is not null as cagri;
select 'tuketilen=' || tuketilen::float from public.stok_rezervasyonlari;
rollback;
\echo '== S2 başka cihaz arada tük 1 yaptı: T 1 → beklenen tük 3 (K 2, önceki 3, düş 2, rezsiz 3, iadeR 0)'
begin; delete from public.rez_sunucu_fis where fis_id = :'f2'; delete from public.rez_tuketim_iz where fis_id = :'f2';
select set_config('rez.kapi','acik',true); update public.stok_rezervasyonlari set tuketilen = 1; select set_config('rez.kapi','',true);
select public.rez_sunucu_hesap(array[:'f2'], :'sid') is not null as cagri;
select 'tuketilen=' || tuketilen::float from public.stok_rezervasyonlari;
rollback;
\echo '== S3 ALIŞ rezervasyonu var + iadeli → beklenen KR161 (işlem atomik olarak reddedilir; bu akış henüz desteklenmiyor)'
begin; delete from public.rez_sunucu_fis where fis_id = :'f2'; delete from public.rez_tuketim_iz where fis_id = :'f2';
insert into public.siparisler (id, siparis_no, tip) values ('sp-alis-t', 'AL-T', 'Alış');
insert into public.siparis_kalemleri (id, siparis_id, urun_id, miktar, rezervasyonlar)
  select 'kl-alis-t', 'sp-alis-t', 'zc-deri', 5, jsonb_build_array(jsonb_build_object('siparisId', siparis_id, 'miktar', 1, 'tuketilen', 0))
    from public.stok_rezervasyonlari limit 1;
select public.rez_sunucu_hesap(array[:'f2'], :'sid');
rollback;
\echo '== S4 önceki teslim (F1) iptal edilmiş gibi, T 0: net 0 → beklenen tük 1 (K 3, önceki 0, düş 2, rezsiz 0, iadeR 1)'
begin; delete from public.rez_sunucu_fis where fis_id = :'f2'; delete from public.rez_tuketim_iz where fis_id = :'f2';
set local session_replication_role = replica;
update public.stk_fis set iptal = true where id <> :'f2' and tur = 'Üretim';
update public.stok_rezervasyonlari set tuketilen = 0;
set local session_replication_role = origin;
select public.rez_sunucu_hesap(array[:'f2'], :'sid') is not null as cagri;
select 'tuketilen=' || tuketilen::float from public.stok_rezervasyonlari;
rollback;
\echo '== S5 aynı fişe ikinci çağrı aynı işlemde → ikinci etki yok (beklenen S2 ile aynı: 3, iz F2 için tek satır)'
begin; delete from public.rez_sunucu_fis where fis_id = :'f2'; delete from public.rez_tuketim_iz where fis_id = :'f2';
select set_config('rez.kapi','acik',true); update public.stok_rezervasyonlari set tuketilen = 1; select set_config('rez.kapi','',true);
select public.rez_sunucu_hesap(array[:'f2'], :'sid') is not null as c1;
select public.rez_sunucu_hesap(array[:'f2'], :'sid') is not null as c2;
select 'tuketilen=' || tuketilen::float || ' F2 iz=' || (select count(*) from public.rez_tuketim_iz where fis_id = :'f2') from public.stok_rezervasyonlari;
rollback;
\echo '== son durum değişmedi'
select 'tuketilen=' || tuketilen::float from public.stok_rezervasyonlari;
select count(*) || ' iz satırı' from public.rez_tuketim_iz;
