-- RENK AÇI FOTOĞRAFLARI — SUNUCU SINAMASI (yerel PG, urun-renk-gorselleri.sql kurulu kopya). Her adım beklenen sonucu yazar.
\set ON_ERROR_STOP 0
\pset footer off
-- Giriş açık; ali Yönetici, veli yalnız stok kaydetme, can yalnız üretim kaydetme.
update tanimlar set veri = jsonb_set(jsonb_set(veri, '{girisAktifMi}', 'true'), '{kullanicilar}',
  '[{"kullaniciAdi":"ali","rol":"Yönetici"},{"kullaniciAdi":"veli","rol":"Personel","yetkiler":{"stok":{"kaydetme":true}}},{"kullaniciAdi":"can","rol":"Personel","yetkiler":{"uretim":{"kaydetme":true}}}]')
 where id = 'tekil';
create or replace function pg_temp.ol(e text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('role','authenticated','email',e)::text, false) $$;
\echo '== 1. ali: R1 rengine 5 açı (beklenen: 5 satır)'
select pg_temp.ol('ali@atolye.local'); set role authenticated;
insert into urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, sira, gorsel) values
 ('a1','U1','R1','Siyah','Önden',0,'data:image/jpeg;base64,AA'), ('a2','U1','R1','Siyah','Yandan',1,'data:image/jpeg;base64,AA'),
 ('a3','U1','R1','Siyah','Arkadan',2,'data:image/jpeg;base64,AA'), ('a4','U1','R1','Siyah','Üstten',3,'data:image/jpeg;base64,AA'),
 ('a5','U1','R1','Siyah','Alttan',4,'data:image/jpeg;base64,AA');
select count(*) as r1_adet from urun_renk_gorselleri where urun_id='U1' and renk_id='R1';
\echo '== 2. 6. açı (beklenen: HATA 23514 en fazla 5)'
insert into urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, gorsel) values ('a6','U1','R1','Siyah','Taban','data:image/jpeg;base64,AA');
\echo '== 3. başka renk (R2) aynı açı adı (beklenen: eklenir)'
insert into urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, gorsel) values ('b1','U1','R2','Kahve','Önden','data:image/jpeg;base64,AA');
\echo '== 4. aynı renk, aynı açı farklı yazım " önden " (R2) (beklenen: HATA unique)'
insert into urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, gorsel) values ('b2','U1','R2','Kahve',' önden ','data:image/jpeg;base64,AA');
\echo '== 5. geçersiz görsel / boş açı (beklenen: iki HATA check)'
insert into urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, gorsel) values ('b3','U1','R2','Kahve','Yandan','http://x/y.jpg');
insert into urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, gorsel) values ('b4','U1','R2','Kahve','   ','data:image/jpeg;base64,AA');
\echo '== 6. kimliksiz eski renk (ad anahtarı) (beklenen: eklenir, renk_anahtar ad:Bej)'
insert into urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, gorsel) values ('c1','U1',null,'Bej','Önden','data:image/jpeg;base64,AA');
select id, renk_anahtar, aci, ekleyen from urun_renk_gorselleri where id in ('b1','c1') order by id;
reset role;
\echo '== 7. veli (stok kaydetme): ekler (beklenen: eklenir), siler (beklenen: HATA 42501)'
select pg_temp.ol('veli@atolye.local'); set role authenticated;
insert into urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, gorsel) values ('v1','U1','R2','Kahve','Yandan','data:image/jpeg;base64,AA');
delete from urun_renk_gorselleri where id = 'v1';
reset role;
\echo '== 8. can (yalnız üretim): ekleme (beklenen: HATA 42501)'
select pg_temp.ol('can@atolye.local'); set role authenticated;
insert into urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, gorsel) values ('k1','U1','R2','Kahve','Arkadan','data:image/jpeg;base64,AA');
reset role;
\echo '== 9. listede olmayan hesap: ekleme (beklenen: HATA 42501)'
select pg_temp.ol('yabanci@x.com'); set role authenticated;
insert into urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, gorsel) values ('y1','U1','R2','Kahve','Arkadan','data:image/jpeg;base64,AA');
reset role;
\echo '== 10. anon okuma (beklenen: HATA permission denied)'
select set_config('request.jwt.claims', '{"role":"anon"}', false); set role anon;
select count(*) from urun_renk_gorselleri;
reset role;
\echo '== 11. ali siler → silinen_arsiv kaydı (beklenen: silinen 1, arşiv 1)'
select pg_temp.ol('ali@atolye.local'); set role authenticated;
with s as (delete from urun_renk_gorselleri where id = 'a5' returning id) select count(*) as silinen from s;
reset role;
select count(*) as arsiv from silinen_arsiv where tablo = 'urun_renk_gorselleri' and satir_id = 'a5';
\echo '== 12. silinen yerine 5. açı yeniden (beklenen: eklenir, R1 = 5)'
select pg_temp.ol('ali@atolye.local'); set role authenticated;
insert into urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, gorsel) values ('a7','U1','R1','Siyah','Taban','data:image/jpeg;base64,AA');
select count(*) as r1_adet from urun_renk_gorselleri where urun_id='U1' and renk_id='R1';
\echo '== 13. update ile başka (dolu) renge taşıma (beklenen: HATA en fazla 5)'
update urun_renk_gorselleri set renk_id = 'R1' where id = 'b1';
reset role;
