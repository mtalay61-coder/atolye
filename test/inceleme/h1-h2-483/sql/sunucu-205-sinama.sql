-- 205 sunucu sınaması (yerel kopya; her durum ROLLBACK). Başlangıç: H3D sonu (485 istemcisi + 205, den485):
--   teslim 1 (kısmi 2): fiş F1 çıkış 4 → rezervasyon 3/3, iz +3; teslim 2 (kalan 4): fiş F2 yalnız "-İade" 1 → rezervasyon değişmedi.
-- Amaç: (1) 205'in sonraki teslimde beklenen neti denetlediğini, (2) bayat istemci ve alış rezervasyonu durumlarında denetimin ATLANDIĞINI
-- ve yanlış bir mahsubun geçtiğini, (3) atlanınca kalan korumanın 178 sınırı olduğunu (düşüş ≤ bu çağrının iadesi, tüketilen 0..miktar)
-- göstermek. Kimlikler veritabanından okunur.
\set ON_ERROR_STOP 0
select f.id as f2 from public.stk_fis f join public.stk_hareket h on h.fis_id = f.id
 where f.tur = 'Üretim' and not f.iptal and h.ek ->> 'uretimFisAdi' like '%-İade' order by f.olusturma desc limit 1 \gset
select id as rz from public.stok_rezervasyonlari limit 1 \gset
\echo '== başlangıç'
select 'tuketilen=' || tuketilen::float || ' miktar=' || miktar::float from public.stok_rezervasyonlari;
select 'iz: ' || coalesce(string_agg(fis_id || ' ' || yon || ' ' || artis::float, ' | ' order by id), 'yok') from public.rez_tuketim_iz;
select 'gövde md5 ' || md5(prosrc) from pg_proc where oid = 'public.rez_tuketim_uygula(text[],jsonb,text)'::regprocedure;

\echo '== E1 483 istemcisi F2 için: once 3 → sonra 2 (iade rezervasyona) → KR160 bekleniyor (beklenen net 0: önceki teslimin rezervasyonsuzu 1)'
begin; select set_config('rez.kapi','acik',true);
select public.rez_tuketim_uygula(array[:'f2'], jsonb_build_array(jsonb_build_object('id', :'rz', 'once', 3, 'sonra', 2)), 'kes');
rollback;
\echo '== E2 485 istemcisi: once 3 → sonra 3 (mahsup, değişiklik yok) → kabul'
begin; select set_config('rez.kapi','acik',true);
select public.rez_tuketim_uygula(array[:'f2'], jsonb_build_array(jsonb_build_object('id', :'rz', 'once', 3, 'sonra', 3)), 'kes') is not null as cagri;
select 'tuketilen=' || tuketilen::float from public.stok_rezervasyonlari;
rollback;
\echo '== E3 BAYAT istemci: sunucuda tüketilen 2,5 (başka cihaz yazdı), istemci once 3 → sonra 2 → KR160 denetimi ATLANIR; 178 farkı (−1) güncele ekler'
begin; select set_config('rez.kapi','acik',true); update public.stok_rezervasyonlari set tuketilen = 2.5;
select public.rez_tuketim_uygula(array[:'f2'], jsonb_build_array(jsonb_build_object('id', :'rz', 'once', 3, 'sonra', 2)), 'kes') is not null as cagri;
select 'tuketilen=' || tuketilen::float || ' (205 denetleseydi beklenen net 0 → 2,5 kalırdı; yanlış mahsup GEÇTİ)' from public.stok_rezervasyonlari;
rollback;
\echo '== E4 BAYAT istemci, sınırı aşan: once 3 → sonra 1 (düşüş 2 > bu fişin iadesi 1) → KR148 (178 sınırı)'
begin; select set_config('rez.kapi','acik',true); update public.stok_rezervasyonlari set tuketilen = 2.5;
select public.rez_tuketim_uygula(array[:'f2'], jsonb_build_array(jsonb_build_object('id', :'rz', 'once', 3, 'sonra', 1)), 'kes');
rollback;
\echo '== E5 ALIŞ rezervasyonu var (siparişin bu ürün için): once 3 → sonra 2 → KR160 denetimi ATLANIR, kabul'
begin; select set_config('rez.kapi','acik',true);
insert into public.siparisler (id, siparis_no, tip) values ('sp-alis-t', 'AL-T', 'Alış');
insert into public.siparis_kalemleri (id, siparis_id, urun_id, miktar, rezervasyonlar)
  select 'kl-alis-t', 'sp-alis-t', 'zc-deri', 5, jsonb_build_array(jsonb_build_object('siparisId', siparis_id, 'miktar', 1, 'tuketilen', 0))
    from public.stok_rezervasyonlari limit 1;
select public.rez_tuketim_uygula(array[:'f2'], jsonb_build_array(jsonb_build_object('id', :'rz', 'once', 3, 'sonra', 2)), 'kes') is not null as cagri;
select 'tuketilen=' || tuketilen::float || ' (yanlış mahsup GEÇTİ)' from public.stok_rezervasyonlari;
rollback;
\echo '== E6 ALIŞ rezervasyonu var, sınırı aşan: once 3 → sonra 1 → KR148 (178 sınırı)'
begin; select set_config('rez.kapi','acik',true);
insert into public.siparisler (id, siparis_no, tip) values ('sp-alis-t', 'AL-T', 'Alış');
insert into public.siparis_kalemleri (id, siparis_id, urun_id, miktar, rezervasyonlar)
  select 'kl-alis-t', 'sp-alis-t', 'zc-deri', 5, jsonb_build_array(jsonb_build_object('siparisId', siparis_id, 'miktar', 1, 'tuketilen', 0))
    from public.stok_rezervasyonlari limit 1;
select public.rez_tuketim_uygula(array[:'f2'], jsonb_build_array(jsonb_build_object('id', :'rz', 'once', 3, 'sonra', 1)), 'kes');
rollback;
\echo '== E7 önceki teslim (F1) iptal edilmiş gibi: F1 net''e girmez → önceki 0 → beklenen −1; once 3 → sonra 3 → KR160'
begin; select set_config('rez.kapi','acik',true);
-- Fiş başlığı tetiği (fis_baslik_koru) iptali yalnız fis_iptal yoluna bırakır; burada amaç yalnız
-- 205'in net sorgusunun iptal fişi dışladığını görmek, bu yüzden YEREL ve GERİ ALINAN işlemde tetik
-- atlanır (session_replication_role, üstkullanıcı). Çağrıdan önce origin'e dönülür: 205 olağan koşar.
set local session_replication_role = replica;
update public.stk_fis set iptal = true where id <> :'f2' and tur = 'Üretim';
set local session_replication_role = origin;
select public.rez_tuketim_uygula(array[:'f2'], jsonb_build_array(jsonb_build_object('id', :'rz', 'once', 3, 'sonra', 3)), 'kes');
rollback;
\echo '== son durum değişmedi'
select 'tuketilen=' || tuketilen::float from public.stok_rezervasyonlari;
select count(*) || ' iz satırı' from public.rez_tuketim_iz;
