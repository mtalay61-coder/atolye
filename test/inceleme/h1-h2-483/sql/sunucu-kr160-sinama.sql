-- 204 KR160 sunucu sınaması (yerel kopya; her durum ROLLBACK). Başlangıç: H2A teslim fişi ÜRT-261210001 (çıkış 4, iade 1), rez 3/3, iz +3.
\set ON_ERROR_STOP 0
\echo '== D1 sonra=2 (eski istemci hesabı: iade rezervasyona) → KR160 bekleniyor'
begin; select set_config('rez.kapi','acik',true); delete from public.rez_tuketim_iz; update public.stok_rezervasyonlari set tuketilen = 0;
select public.rez_tuketim_uygula(array['ÜRT-261210001'], jsonb_build_array(jsonb_build_object('id','srez-mxhtkqkv-qud6','once',0,'sonra',2)), 'kes');
rollback;
\echo '== D2 sonra=3 (yeni istemci: iade rezsize mahsup) → kabul, tüketilen 3'
begin; select set_config('rez.kapi','acik',true); delete from public.rez_tuketim_iz; update public.stok_rezervasyonlari set tuketilen = 0;
select public.rez_tuketim_uygula(array['ÜRT-261210001'], jsonb_build_array(jsonb_build_object('id','srez-mxhtkqkv-qud6','once',0,'sonra',3)), 'kes') is not null as cagri;
select 'tuketilen=' || tuketilen::float from public.stok_rezervasyonlari;
rollback;
\echo '== D3 sonra=4 (rezervasyon miktarını aşan) → sınır / KR160 reddi bekleniyor'
begin; select set_config('rez.kapi','acik',true); delete from public.rez_tuketim_iz; update public.stok_rezervasyonlari set tuketilen = 0;
select public.rez_tuketim_uygula(array['ÜRT-261210001'], jsonb_build_array(jsonb_build_object('id','srez-mxhtkqkv-qud6','once',0,'sonra',4)), 'kes');
rollback;
\echo '== D4 bayat istemci (once 0, sunucuda 0,5) sonra=2 → KR160 denetimi atlanır (bugünkü sınır kuralı)'
begin; select set_config('rez.kapi','acik',true); delete from public.rez_tuketim_iz; update public.stok_rezervasyonlari set tuketilen = 0.5;
select public.rez_tuketim_uygula(array['ÜRT-261210001'], jsonb_build_array(jsonb_build_object('id','srez-mxhtkqkv-qud6','once',0,'sonra',2)), 'kes') is not null as cagri;
select 'tuketilen=' || tuketilen::float from public.stok_rezervasyonlari;
rollback;
\echo '== D5 siparişin bu ürün için ALIŞ rezervasyonu var, sonra=2 → KR160 denetimi atlanır'
begin; select set_config('rez.kapi','acik',true); delete from public.rez_tuketim_iz; update public.stok_rezervasyonlari set tuketilen = 0;
insert into public.siparisler (id, siparis_no, tip) values ('sp-alis-t', 'AL-T', 'Alış');
insert into public.siparis_kalemleri (id, siparis_id, urun_id, miktar, rezervasyonlar) values ('kl-alis-t', 'sp-alis-t', 'zc-deri', 5,
  jsonb_build_array(jsonb_build_object('siparisId','sp-inc-1','miktar',1,'tuketilen',0))) returning 'alış kalemi eklendi ' || id;
select public.rez_tuketim_uygula(array['ÜRT-261210001'], jsonb_build_array(jsonb_build_object('id','srez-mxhtkqkv-qud6','once',0,'sonra',2)), 'kes') is not null as cagri;
rollback;
\echo '== D6 son durum değişmedi'
select 'tuketilen=' || tuketilen::float from public.stok_rezervasyonlari;
select count(*) || ' iz satırı' from public.rez_tuketim_iz;
