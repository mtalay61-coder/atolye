-- 186 SONRASI YÖNETİCİ YETKİ KARARI — SALT OKUR (8 Aralık). Paket: 186-KURULUM-PAKETI.md.
-- KAPSAM: veritabanındaki yetki KARARINI (public.yetki_var_mi) sınar. Gerçek uygulama oturumu ve uçtan uca fiş işlemi testi DEĞİLDİR.
-- 186 SONRASI YÖNETİCİ DAVRANIŞI — SALT OKUR. 186 yetki kararını public.yetki_var_mi(text[], text) işlevine bırakır; Yönetici geçişi
-- oradadır. Bu sorgu her kullanıcı için o işlevi, kullanıcının oturum kimliği (JWT e-postası) varmış gibi çağırır: set_config(..., true)
-- yalnız bu sorgunun işlemi süresince geçerlidir, kalıcı değildir; hiçbir tabloya yazılmaz. E-posta / ad gösterilmez, yalnız rol ve sonuç.
-- Beklenen: her Yönetici satırında alis_yetkisi = true ve satis_yetkisi = true. Son satır (kayıtsız deneme kimliği): ikisi de false.
with t as (select veri from public.tanimlar where id = 'tekil'),
e as (
  select coalesce(x ->> 'rol', '(rolsüz)') as rol,
         coalesce(nullif(lower(x ->> 'eposta'), ''),
                  regexp_replace(lower(translate(coalesce(x ->> 'kullaniciAdi', ''), 'ÇĞIİÖŞÜçğıöşü', 'CGIIOSUcgiosu')), '[^a-z0-9._-]', '', 'g') || '@atolye.local') as eposta,
         1 as sira
    from t, jsonb_array_elements(coalesce(t.veri -> 'kullanicilar', '[]'::jsonb)) x
  union all
  select '(kayıtsız deneme kimliği)', 'b2-kayitsiz-deneme@atolye.invalid', 2
)
select e.sira, e.rol,
       (select public.yetki_var_mi(array['muhasebe', 'fisler', 'cari'], 'kaydetme')
          from (select set_config('request.jwt.claims', json_build_object('email', e.eposta)::text, true)) s) as alis_yetkisi,
       (select public.yetki_var_mi(array['muhasebe', 'fisler', 'cari', 'siparis'], 'kaydetme')
          from (select set_config('request.jwt.claims', json_build_object('email', e.eposta)::text, true)) s) as satis_yetkisi,
       (select md5(prosrc) from pg_proc where oid = to_regprocedure('public.yetki_var_mi(text[],text)')) as yetki_islevi_md5
  from e order by e.sira, e.rol;
