-- =====================================================================================================================
--  PİLOT P-6 — DAR KULLANICIYI TANIMLAR'IN KULLANICI LİSTESİNE EKLE, psql ile, KORUMALI (18 Aralık 2026; plan wplan 248 P-6)
-- =====================================================================================================================
--  p6-kullanici-ekle.sql'in (SQL Editor, elle doldurulan) psql sürümü: değerler -v ile verilir, dosya düzenlenmez; DENE / UYGULA.
--  NEDEN AYRI: 1.744.959'un ilk (bulut) giriş ekranı e-postayı HER ZAMAN kullanıcı adından türetir (`<kadi>@atolye.local`, P-5a
--  bulgusu, pilotta yaşandı). Bu yüzden kullanıcı adı ASCII küçük harf / rakam / . _ - olmak ZORUNDA ve e-posta ondan türetilir;
--  elle e-posta verilmez (iki ekranın da aynı hesabı bulması için tek yol).
--  KAPSAM: YALNIZ public.tanimlar (id 'tekil') → veri.kullanicilar dizisinin SONUNA bir öğe: {id 'u-'+md5(e-posta)[1..12], ad, kullaniciAdi,
--  eposta, rol, yetkiler {}, bulutHesabi true, kayitKaynagi 'kullanici'} (p6-kullanici-ekle.sql ile aynı biçim). Yetkiler BOŞ: Yönetici
--  uygulamada Tanımlar › Kullanıcılar'dan verir. Auth hesabı AÇMAZ / DEĞİŞTİRMEZ (panelde açılır); hak, başka tablo değişmez.
--  KORUMALAR (biri tutmazsa HİÇBİR ŞEY değişmez):
--   · -v onay=DENE|UYGULA, -v kadi, -v ad, -v rol (Personel | Kullanıcı — Yönetici bu dosyayla EKLENMEZ);
--   · kadi ^[a-z0-9._-]{2,32}$; e-posta = kadi@atolye.local; panelde bu hesap VAR ve onaylı;
--   · listede u-yonetici var; e-posta, kullanıcı adı (büyük/küçük harf duyarsız) ve id listede YOK;
--   · SONRA: liste = önceki liste + yalnız bu öğe; veri'nin kullanicilar dışı her yeri aynı; tanimlar dışındaki public tablo verisi aynı
--     (satır md5'i); degisiklik'te yalnız tanimlar / stk_renk / stk_olcu sayaçları artar (tanım aynası, P-5a'da ölçüldü).
--  Parola bu dosyaya, komuta, Tanımlar'a GİRMEZ.
--  ÇALIŞTIRMA: psql -X -v ON_ERROR_STOP=1 -v onay=DENE -v kadi=depo -v ad='Pilot Depo' -v rol=Personel -f p6-dar-kullanici.sql
-- =====================================================================================================================
\set ON_ERROR_STOP on
\if :{?onay}
\else
  do $d$ begin raise exception 'DUR — onay verilmedi (-v onay=DENE ya da UYGULA). Hiçbir şey yapılmadı.'; end $d$;
\endif
\if :{?kadi}
\else
  do $d$ begin raise exception 'DUR — -v kadi verilmedi. Hiçbir şey yapılmadı.'; end $d$;
\endif
\if :{?ad}
\else
  do $d$ begin raise exception 'DUR — -v ad verilmedi. Hiçbir şey yapılmadı.'; end $d$;
\endif
\if :{?rol}
\else
  do $d$ begin raise exception 'DUR — -v rol verilmedi. Hiçbir şey yapılmadı.'; end $d$;
\endif
begin;
select set_config('p6d.onay', :'onay', true) as onay, set_config('p6d.kadi', :'kadi', true) as kadi,
       set_config('p6d.ad', :'ad', true) is not null as ad_verildi, set_config('p6d.rol', :'rol', true) as rol;

create function pg_temp.p6d_veri() returns text language plpgsql as $f$
declare r record; x text; t text := '';
begin
  for r in select c.oid::regclass t, c.relname n from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
             and c.relname not in ('tanimlar', 'degisiklik') order by c.relname collate "C" loop
    execute format('select count(*) || '':'' || coalesce(md5(string_agg(md5(x::text), '''' order by md5(x::text) collate "C")), ''-'') from %s x', r.t) into x;
    t := t || r.n || '=' || x || ';';
  end loop;
  return md5(t);
end $f$;

do $p6d$
declare
  onay text := current_setting('p6d.onay');
  v_kadi text := btrim(current_setting('p6d.kadi'));
  v_ad text := btrim(current_setting('p6d.ad'));
  v_rol text := btrim(current_setting('p6d.rol'));
  v_eposta text; v_id text; v_oge jsonb;
  v_once jsonb; v_sonra jsonb; v_liste jsonb; v_veri_once text; v_x int; v_say_once jsonb; v_say_sonra jsonb;
begin
  if onay not in ('DENE', 'UYGULA') then raise exception 'DUR — onay yalnız DENE ya da UYGULA; hiçbir şey yapılmadı'; end if;
  if v_kadi !~ '^[a-z0-9._-]{2,32}$' then
    raise exception 'DUR — kullanıcı adı yalnız küçük ASCII harf, rakam, . _ - (2–32): "%"; hiçbir şey yapılmadı', v_kadi; end if;
  if v_ad = '' then raise exception 'DUR — ad boş; hiçbir şey yapılmadı'; end if;
  if v_rol not in ('Personel', 'Kullanıcı') then raise exception 'DUR — rol yalnız Personel ya da Kullanıcı; hiçbir şey yapılmadı'; end if;
  v_eposta := v_kadi || '@atolye.local';
  v_id := 'u-' || substr(md5(v_eposta), 1, 12);
  if to_regclass('auth.users') is null then raise exception 'DUR — auth.users yok; hiçbir şey yapılmadı'; end if;
  execute 'select count(*) from auth.users where lower(email) = $1'
    || case when exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'email_confirmed_at')
            then ' and email_confirmed_at is not null' else '' end into v_x using v_eposta;
  if v_x <> 1 then raise exception 'DUR — panelde % hesabı yok ya da onaysız (bulunan %); önce Authentication > Users > Add user (Auto Confirm); hiçbir şey yapılmadı', v_eposta, v_x; end if;

  select veri into v_once from public.tanimlar where id = 'tekil' for update;
  if v_once is null then raise exception 'DUR — tanimlar tekil satırı yok; hiçbir şey yapılmadı'; end if;
  v_liste := coalesce(v_once -> 'kullanicilar', '[]'::jsonb);
  if jsonb_typeof(v_liste) <> 'array' then raise exception 'DUR — kullanıcı listesi dizi değil; hiçbir şey yapılmadı'; end if;
  if not exists (select 1 from jsonb_array_elements(v_liste) k where k ->> 'id' = 'u-yonetici' and k ->> 'rol' = 'Yönetici') then
    raise exception 'DUR — listede u-yonetici (Yönetici) yok; hiçbir şey yapılmadı'; end if;
  if exists (select 1 from jsonb_array_elements(v_liste) k
             where lower(coalesce(k ->> 'eposta', '')) = v_eposta or k ->> 'id' = v_id
                or lower(coalesce(k ->> 'kullaniciAdi', '')) = v_kadi) then
    raise exception 'DUR — % (e-posta, kullanıcı adı ya da id) listede zaten var; hiçbir şey yapılmadı', v_kadi; end if;

  v_veri_once := pg_temp.p6d_veri();
  select coalesce(jsonb_object_agg(id, sayaclar), '{}') into v_say_once from public.degisiklik;
  v_oge := jsonb_build_object('id', v_id, 'ad', v_ad, 'kullaniciAdi', v_kadi, 'eposta', v_eposta, 'rol', v_rol,
                              'yetkiler', '{}'::jsonb, 'bulutHesabi', true, 'kayitKaynagi', 'kullanici');

  update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', v_liste || jsonb_build_array(v_oge)) where id = 'tekil';

  select veri into v_sonra from public.tanimlar where id = 'tekil';
  if (v_sonra - 'kullanicilar') is distinct from (v_once - 'kullanicilar') then
    raise exception 'DUR — kullanicilar dışında da değişiklik oldu (tetikleyici?); geri sarıldı'; end if;
  if (v_sonra -> 'kullanicilar') is distinct from (v_liste || jsonb_build_array(v_oge)) then
    raise exception 'DUR — liste beklenen değil (önceki liste + yalnız yeni öğe); geri sarıldı'; end if;
  if pg_temp.p6d_veri() is distinct from v_veri_once then raise exception 'DUR — tanimlar dışındaki veri değişti; geri sarıldı'; end if;
  select coalesce(jsonb_object_agg(id, sayaclar), '{}') into v_say_sonra from public.degisiklik;
  if (select coalesce(jsonb_object_agg(k, v - 'tanimlar' - 'stk_renk' - 'stk_olcu'), '{}') from jsonb_each(v_say_sonra) e(k, v))
     is distinct from (select coalesce(jsonb_object_agg(k, v - 'tanimlar' - 'stk_renk' - 'stk_olcu'), '{}') from jsonb_each(v_say_once) e(k, v)) then
    raise exception 'DUR — değişiklik sayaçlarında beklenmeyen değişiklik; geri sarıldı'; end if;
  if exists (select 1 from jsonb_each(v_say_once) o(k, v), unnest(array['tanimlar', 'stk_renk', 'stk_olcu']) a(t)
             where coalesce((v_say_sonra -> o.k ->> a.t)::bigint, 0) < coalesce((o.v ->> a.t)::bigint, 0)) then
    raise exception 'DUR — bir değişiklik sayacı azaldı; geri sarıldı'; end if;
  raise notice 'P-6 TEMİZ — % eklendi (id %, rol %, yetkiler boş); liste % öğe; öteki alanlar ve tablolar aynı',
    v_eposta, v_id, v_rol, jsonb_array_length(v_sonra -> 'kullanicilar');
  if onay = 'DENE' then raise exception 'DENE — denetimler geçti; işlem GERİ ALINDI, değişiklik YOK (uygulamak için onay=UYGULA)'; end if;
end $p6d$;
drop function pg_temp.p6d_veri();
commit;
\echo 'P-6 TAMAM — giriş: Kullanıcı Adı = verilen kadi, parola panelde verilen; yetkileri Yönetici Tanımlar > Kullanıcılar''dan verir.'
