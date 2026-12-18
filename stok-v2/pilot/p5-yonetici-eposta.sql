-- =====================================================================================================================
--  PİLOT P-5a — İLK YÖNETİCİNİN GİRİŞ KİMLİĞİNİ yonetici@atolye.local YAP (18 Aralık 2026; plan wplan 248 P-5). YALNIZ KULLANICI ONAYIYLA.
-- =====================================================================================================================
--  NEDEN (kaynakta ölçüldü, pilotta yaşandı): 1.744.959'un ilk açılış ekranı (065 BulutGirisEkrani — veri okunmadan önce gelir) "Kullanıcı
--  Adı" alanından e-postayı HER ZAMAN `<kullanıcıadı>@atolye.local` olarak türetir (`kullaniciEposta`), '@' dahil izinsiz karakterleri siler.
--  kur.sh'ın ilk Yönetici kaydı (id u-yonetici, kullanıcı adı "Yönetici") ise YONETICI_EPOSTA'yı (gerçek adres) taşır → bu sürümün ilk giriş
--  ekranından giriş YAPILAMAZ. Paket sabit (bu turda değişmez); düzeltme yalnız pilot VERİSİNDE: kaydın e-postası, ekranın "Yönetici"
--  kullanıcı adından türettiği adrese (yonetici@atolye.local) çevrilir ve panelde bu adresle hesap açılır. Gerçek adres Tanımlar'dan çıkar.
--  KAPSAM: YALNIZ public.tanimlar (id 'tekil') → veri.kullanicilar içindeki id 'u-yonetici' öğesinin `eposta` alanı. Başka hiçbir alan,
--  satır, tablo, hak, auth hesabı değişmez (eski gerçek adresli auth hesabına DOKUNULMAZ — silme yok; kullanıcı ayrıca karar verir).
--  KORUMALAR (biri tutmazsa HİÇBİR ŞEY değişmez; tek işlem):
--   · -v onay=DENE ya da UYGULA (DENE her şeyi yapar, denetler, GERİ ALIR);
--   · listede TAM BİR öğe var: id u-yonetici, kullanıcı adı "Yönetici", rol Yönetici, e-postası henüz yonetici@atolye.local DEĞİL;
--   · auth.users'ta yonetici@atolye.local hesabı VAR ve onaylı (önce panelde açılır);
--   · SONRA: veri'nin bu tek alan dışındaki her yeri (öteki anahtarlar, öğenin öteki alanları) ÖNCESİYLE birebir; Yönetici listede 1, e-postası
--     yonetici@atolye.local; tanimlar dışındaki public tablo verisi değişmedi (satır md5'i; stk_renk/stk_olcu dahil) — tek beklenen yan
--     etki: degisiklik tablosundaki `tanimlar`, `stk_renk`, `stk_olcu` sayaçları. Ölçüldü (k26_p5y): tanım aynası (stk_tanim_aynasi →
--     stk_tanim_esitle) her tanimlar güncellemesinde stk_renk'e 5, stk_olcu'ya 3 deyim çalıştırır (INSERT…ON CONFLICT hem INSERT hem
--     UPDATE deyim tetikleyicisini ateşler) ve degisiklik_izle deyim düzeyinde olduğundan SATIR DEĞİŞMESE de sayaç artar. Bu üç sayaç
--     dışındaki sayaçlar ve satır kümesi aynı kalmalı; üç sayaç yalnız ARTABİLİR (azalma = DUR).
--  Çıktı gerçek e-posta adresi YAZMAZ.
--  ÇALIŞTIRMA: psql -X -v ON_ERROR_STOP=1 -v onay=DENE|UYGULA -f p5-yonetici-eposta.sql
-- =====================================================================================================================
\set ON_ERROR_STOP on
\if :{?onay}
\else
  -- \quit rc 0 verirdi (çıkış kodu "tamam" gibi okunmasın): hata ile dur.
  do $d$ begin raise exception 'DUR — onay verilmedi (-v onay=DENE ya da -v onay=UYGULA). Hiçbir şey yapılmadı.'; end $d$;
\endif
begin;
select set_config('p5a.onay', :'onay', true) as onay;
set local client_min_messages = notice;

create function pg_temp.p5a_veri() returns text language plpgsql as $f$
declare r record; x text; t text := '';
begin
  for r in select c.oid::regclass t, c.relname n from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
             and c.relname not in ('tanimlar', 'degisiklik') order by c.relname collate "C" loop
    execute format('select count(*) || '':'' || coalesce(md5(string_agg(md5(x::text), '''' order by md5(x::text) collate "C")), ''-'') from %s x', r.t) into x;
    t := t || r.n || '=' || x || ';';
  end loop;
  return md5(t);
end $f$;

do $p5a$
declare
  onay text := current_setting('p5a.onay');
  v_yeni constant text := 'yonetici@atolye.local';
  v_once jsonb; v_sonra jsonb; v_liste jsonb; v_oge jsonb; v_veri_once text; v_x int; v_say_once jsonb; v_say_sonra jsonb;
begin
  if onay not in ('DENE', 'UYGULA') then raise exception 'DUR — onay yalnız DENE ya da UYGULA; hiçbir şey yapılmadı'; end if;
  select veri into v_once from public.tanimlar where id = 'tekil' for update;
  if v_once is null then raise exception 'DUR — tanimlar tekil satırı yok; hiçbir şey yapılmadı'; end if;
  v_liste := coalesce(v_once -> 'kullanicilar', '[]'::jsonb);
  if jsonb_typeof(v_liste) <> 'array' or jsonb_array_length(v_liste) <> 1 then
    raise exception 'DUR — kullanıcı listesinde tam 1 öğe beklendi, % var; hiçbir şey yapılmadı', jsonb_array_length(v_liste); end if;
  v_oge := v_liste -> 0;
  if v_oge ->> 'id' is distinct from 'u-yonetici' or v_oge ->> 'kullaniciAdi' is distinct from 'Yönetici' or v_oge ->> 'rol' is distinct from 'Yönetici' then
    raise exception 'DUR — öğe kurulumun ilk Yönetici kaydı değil (id / kullanıcı adı / rol); hiçbir şey yapılmadı'; end if;
  if lower(coalesce(v_oge ->> 'eposta', '')) = v_yeni then
    raise exception 'DUR — Yönetici e-postası zaten %; hiçbir şey yapılmadı', v_yeni; end if;
  if to_regclass('auth.users') is null then raise exception 'DUR — auth.users yok; hiçbir şey yapılmadı'; end if;
  execute 'select count(*) from auth.users where lower(email) = $1'
    || case when exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'email_confirmed_at')
            then ' and email_confirmed_at is not null' else '' end into v_x using v_yeni;
  if v_x <> 1 then raise exception 'DUR — panelde % hesabı yok ya da onaysız (bulunan %); önce Authentication > Users > Add user (Auto Confirm); hiçbir şey yapılmadı', v_yeni, v_x; end if;
  v_veri_once := pg_temp.p5a_veri();
  select coalesce(jsonb_object_agg(id, sayaclar), '{}') into v_say_once from public.degisiklik;

  update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar,0,eposta}', to_jsonb(v_yeni)) where id = 'tekil';

  select veri into v_sonra from public.tanimlar where id = 'tekil';
  if (v_sonra #- '{kullanicilar,0,eposta}') is distinct from (v_once #- '{kullanicilar,0,eposta}') then
    raise exception 'DUR — e-posta dışında da değişiklik oldu (tetikleyici?); geri sarıldı'; end if;
  if jsonb_array_length(v_sonra -> 'kullanicilar') <> 1 or v_sonra #>> '{kullanicilar,0,eposta}' is distinct from v_yeni then
    raise exception 'DUR — sonuç beklenen değil; geri sarıldı'; end if;
  if pg_temp.p5a_veri() is distinct from v_veri_once then raise exception 'DUR — tanimlar dışındaki veri değişti; geri sarıldı'; end if;
  -- degisiklik: istemcilerin "tablo değişti" sayaçları (degisiklik_izle, deyim düzeyi). YALNIZ tanimlar ve tanım aynasının iki tablosu
  -- (stk_renk, stk_olcu — verileri yukarıda md5 ile aynı çıktı) artabilir; öteki sayaçlar ve satır kümesi birebir aynı olmalı.
  select coalesce(jsonb_object_agg(id, sayaclar), '{}') into v_say_sonra from public.degisiklik;
  if (select coalesce(jsonb_object_agg(k, v - 'tanimlar' - 'stk_renk' - 'stk_olcu'), '{}') from jsonb_each(v_say_sonra) e(k, v))
     is distinct from (select coalesce(jsonb_object_agg(k, v - 'tanimlar' - 'stk_renk' - 'stk_olcu'), '{}') from jsonb_each(v_say_once) e(k, v)) then
    raise exception 'DUR — değişiklik sayaçlarında beklenmeyen değişiklik; geri sarıldı'; end if;
  if exists (select 1 from jsonb_each(v_say_once) o(k, v), unnest(array['tanimlar', 'stk_renk', 'stk_olcu']) a(t)
             where coalesce((v_say_sonra -> o.k ->> a.t)::bigint, 0) < coalesce((o.v ->> a.t)::bigint, 0)) then
    raise exception 'DUR — bir değişiklik sayacı azaldı; geri sarıldı'; end if;
  raise notice 'P-5a TEMİZ — Yönetici (u-yonetici) e-postası % oldu; öteki alanlar ve öteki tablolar aynı', v_yeni;
  if onay = 'DENE' then raise exception 'DENE — denetimler geçti; işlem GERİ ALINDI, değişiklik YOK (uygulamak için onay=UYGULA)'; end if;
end $p5a$;
drop function pg_temp.p5a_veri();
commit;
\echo 'P-5a TAMAM — giriş ekranında Kullanıcı Adı: Yönetici, parola: panelde yonetici@atolye.local için verilen.'
