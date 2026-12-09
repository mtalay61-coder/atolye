-- RENK AÇI TABLOSU — YETKİ SINAMASI (9 Aralık, inceleme #421). Yerel PG, gerçek `authenticated` / `anon` rolleriyle (set role) —
-- köprü değil, doğrudan veritabanı. `yetki-sinama.sh` aynı dosyayı iki kopyada koşar: ÖNCE (4a051f4'teki kurulum dosyası) ve SONRA
-- (bu daldaki kurulum dosyası). Beklenen SONRA: authenticated yalnız SELECT/INSERT/UPDATE/DELETE; TRUNCATE / REFERENCES / TRIGGER yok.
\set ON_ERROR_STOP 0
\pset footer off
update tanimlar set veri = jsonb_set(jsonb_set(veri, '{girisAktifMi}', 'true'), '{kullanicilar}',
  '[{"kullaniciAdi":"ali","rol":"Yönetici"},{"kullaniciAdi":"can","rol":"Personel","yetkiler":{"uretim":{"kaydetme":true}}}]')
 where id = 'tekil';
create or replace function pg_temp.ol(e text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('role','authenticated','email',e)::text, false) $$;
\echo '== Y1. tablo yetkileri (information_schema, rol başına)'
select grantee, string_agg(privilege_type, ',' order by privilege_type) as yetkiler
  from information_schema.role_table_grants where table_schema = 'public' and table_name = 'urun_renk_gorselleri'
 group by grantee order by grantee;
\echo '== Y2. has_table_privilege matrisi'
select r.rol, p.yetki, has_table_privilege(r.rol, 'public.urun_renk_gorselleri', p.yetki) as var
  from (values ('anon'), ('authenticated'), ('service_role')) r(rol)
 cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) p(yetki)
 order by r.rol, p.yetki;
\echo '== Y3. authenticated (ali, Yönetici): 2 satır ekle / oku / güncelle / sil (beklenen: hepsi olur)'
select pg_temp.ol('ali@atolye.local');
set role authenticated;
select current_user as rol;
insert into urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, sira, gorsel) values
  ('y1','U1','R1','Siyah','Önden',0,'data:image/jpeg;base64,AA'), ('y2','U1','R1','Siyah','Yandan',1,'data:image/jpeg;base64,AA'),
  ('y3','U1','R1','Siyah','Arkadan',2,'data:image/jpeg;base64,AA');
select count(*) as okunan from urun_renk_gorselleri;
update urun_renk_gorselleri set sira = 5 where id = 'y2';
delete from urun_renk_gorselleri where id = 'y3';
select count(*) as kalan from urun_renk_gorselleri;
\echo '== Y4. authenticated TRUNCATE (beklenen SONRA: HATA permission denied; ÖNCE: tetikleyicisiz, arşivsiz siler)'
truncate urun_renk_gorselleri;
reset role;
select count(*) as truncate_sonrasi_satir, (select count(*) from silinen_arsiv where tablo = 'urun_renk_gorselleri') as arsiv_satiri
  from urun_renk_gorselleri;
-- REFERENCES / TRIGGER: authenticated `public`'te tablo açamaz ve tetikleyici yalnız sahip kurar; bu iki yetki Y2 matrisinde ölçülür.
\echo '== Y6. yetkisiz hesap (can, yalnız üretim) OKUMA — AÇIK ERİŞİM KARARI: bugün okuyabilir (beklenen: satır sayısı, hata yok)'
select pg_temp.ol('can@atolye.local');
set role authenticated;
select count(*) as can_okunan from urun_renk_gorselleri;
\echo '== Y7. yetkisiz hesap (can) yazma (beklenen: HATA 42501, satır kuralı)'
insert into urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, gorsel) values ('c9','U1','R1','Siyah','Alttan','data:image/jpeg;base64,AA');
reset role;
\echo '== Y8. anon okuma (beklenen: HATA permission denied)'
set role anon;
select count(*) from urun_renk_gorselleri;
reset role;
