-- K-6b PİLOT İKİ KASA ONARIMI — GERİ ALMA (21 Aralık 2026). YALNIZ AYRI ONAYLA. KENDİSİ BİR SİLMEDİR.
-- Ne yapar: k6b-iki-kasa-onarim-UYGULA.sql'in yazdığı üç şeyi geri alır, onarım öncesi hâle (kanıt-1b) döner:
--   1. `cop`'tan iki satır silinir: `cop-mxwcjrbt-jrk0` (Kasa TL) ve `cop-k6b-kasa-mxwchwbj-col9` (KASA USD).
--   2. `cop_niyet`'ten USD niyeti silinir: `cop-k6b-kasa-mxwchwbj-col9`.
--   3. Kasa TL niyeti `cop-mxwcjrbt-jrk0` yeniden "bekliyor" olur (`yayin` boşaltılır).
-- NE DEĞİŞMEZ: kas_hesap, kas_hareket ve diğer her şey. Yönetim bağlantısı: islem_izi satırı yazılmaz.
-- YAN ETKİ (yerelde ölçüldü, kasıtlı olarak AÇIK bırakıldı): `cop` silme tetiği iki silinen satırı `silinen_arsiv`'e yazar (tablo=cop,
--   islem=DELETE, 2 satır) — projenin "kayıtsız silme olmaz" koruması; bu dosya onu kapatmaz. Bu yüzden geri almadan sonra kanıt, kanıt-1b ile
--   `arsiv|` satırları DIŞINDA birebir aynıdır; `arsiv|` satırları: `arsiv|tablo=cop|islem=DELETE|adet=2` ve `arsiv|toplam=2`.
-- Koşullar (biri tutmazsa DUR, hiçbir şey değişmez): iki kasa pasif + hareketsiz; bu kasalara ait çöp satırı TAM bu iki kimlik ve
--   zamanları UYGULA'nın yazdığı gibi (TL = niyetin oluşma anı, USD = işlem izi islem_no 3016 anı); bu kasalara ait niyet TAM bu iki kimlik,
--   ikisi de yayınlanmış, çöpten silinmemiş. Çöp kaydı uygulamadan geri yüklendiyse / silindiyse ya da yeni niyet varsa → DUR (elle inceleme).
-- Kipler: -v onay=DENE → aynı işlem, sonunda ROLLBACK (prova); -v onay=GERIAL → COMMIT (kalıcı). Başka değer → hiçbir şey açılmaz.
-- Çalıştırma (kullanıcı; parola komutta / dosyada yok, -W sorar), plan klonunun bu klasöründen:
--   PGSSLMODE=require psql -X -W -h aws-1-eu-west-1.pooler.supabase.com -p 5432 -U postgres.pebqvacukggzgbdpnpab -d postgres \
--     -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -v onay=DENE -f k6b-iki-kasa-onarim-GERI-AL.sql > ~/k6b-geri-al-dene.txt 2>&1 ; echo rc=$?
-- Sonra: kanıt (k6-kasa-kanit-salt-okur.sql) — GERIAL commit'inden sonra kanıt-1b ile `arsiv|` satırları dışında birebir aynı olmalı.
\set ON_ERROR_STOP 1
\pset pager off
\if :{?onay}
\else
  \set onay ''
\endif
\if :{?proje}
\else
  \set proje ''
\endif
\if :{?yerel}
\else
  \set yerel hayir
\endif
select :'onay' in ('DENE', 'GERIAL') as k6g_onay, :'onay' = 'GERIAL' as k6g_kalici \gset
\if :k6g_onay
\else
  \echo 'DUR: -v onay=DENE ya da -v onay=GERIAL verilmedi — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'k6b-geri-al: onay — DUR'; end $$;
\endif
select (:'yerel' = 'evet' and not exists (select 1 from pg_roles where rolname = 'supabase_admin'))
    or (:'proje' = 'pebqvacukggzgbdpnpab'
        and (position('pebqvacukggzgbdpnpab' in :'USER') > 0 or position('pebqvacukggzgbdpnpab' in :'HOST') > 0)
        and exists (select 1 from pg_roles where rolname = 'supabase_admin')) as k6g_baglanti \gset
\if :k6g_baglanti
\else
  \echo 'DUR: bağlantı pilot proje değil ya da -v proje=pebqvacukggzgbdpnpab verilmedi — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'k6b-geri-al: bağlantı — DUR'; end $$;
\endif
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- 0. ÖN DURUM (salt okur)
select 'once' as asama, c.id, c.olusturma, c.veri ->> 'kullaniciAd' as kullanici, (c.veri -> 'veri') ->> 'id' as kaynak
  from public.cop c where (c.veri -> 'veri') ->> 'id' in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9')
     or c.id in ('cop-mxwcjrbt-jrk0', 'cop-k6b-kasa-mxwchwbj-col9') order by c.id;
select 'niyet' as asama, n.id, n.kaynak_id, n.olusturma, n.yayin is not null as yayinli, n.cop_silindi is not null as cop_silindi
  from public.cop_niyet n where n.kaynak_tablo = 'kas_hesap' and n.kaynak_id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9') order by n.id;

-- 1. KOŞULLAR
do $$
declare a int; ntl public.cop_niyet; nusd public.cop_niyet; i16 public.islem_izi; ctl public.cop; cusd public.cop;
begin
  perform 1 from public.kas_hesap where id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9') for update;
  select count(*) into a from public.kas_hesap where id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9') and not aktif and tur = 'kasa';
  if a <> 2 then raise exception 'DUR: iki kasa pasif değil (ya da yok) — %', a; end if;
  select count(*) into a from public.kas_hareket where hesap_id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9');
  if a <> 0 then raise exception 'DUR: kasalarda % hareket var', a; end if;
  select count(*) into a from public.cop where (veri -> 'veri') ->> 'id' in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9')
     or id in ('cop-mxwcjrbt-jrk0', 'cop-k6b-kasa-mxwchwbj-col9');
  if a <> 2 then raise exception 'DUR: bu kasalara ait çöp satırı % (2 olmalı — geri yüklenmiş / silinmiş olabilir)', a; end if;
  select * into ctl from public.cop where id = 'cop-mxwcjrbt-jrk0' for update;
  select * into cusd from public.cop where id = 'cop-k6b-kasa-mxwchwbj-col9' for update;
  if ctl.id is null or cusd.id is null then raise exception 'DUR: çöp kimlikleri beklenen değil'; end if;
  if (ctl.veri -> 'veri') ->> 'id' is distinct from 'kasa-mxwchq1p-yfv4' or (cusd.veri -> 'veri') ->> 'id' is distinct from 'kasa-mxwchwbj-col9' then
    raise exception 'DUR: çöp satırlarının kaynağı beklenen kasa değil'; end if;
  select count(*) into a from public.cop_niyet where kaynak_tablo = 'kas_hesap' and kaynak_id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9');
  if a <> 2 then raise exception 'DUR: bu kasalara ait niyet % (2 olmalı)', a; end if;
  select * into ntl from public.cop_niyet where id = 'cop-mxwcjrbt-jrk0' and kaynak_id = 'kasa-mxwchq1p-yfv4' for update;
  select * into nusd from public.cop_niyet where id = 'cop-k6b-kasa-mxwchwbj-col9' and kaynak_id = 'kasa-mxwchwbj-col9' for update;
  if ntl.id is null or nusd.id is null then raise exception 'DUR: niyet kimlikleri beklenen değil'; end if;
  if ntl.yayin is null or nusd.yayin is null or ntl.cop_silindi is not null or nusd.cop_silindi is not null then
    raise exception 'DUR: niyetler yayınlanmış / çöpte değil'; end if;
  select * into i16 from public.islem_izi where islem_no = 3016;
  if i16.id is null then raise exception 'DUR: işlem izi 3016 yok'; end if;
  if ctl.olusturma <> ntl.olusturma or cusd.olusturma <> i16.zaman or nusd.olusturma <> i16.zaman then
    raise exception 'DUR: çöp / niyet zamanları UYGULA''nın yazdığıyla aynı değil'; end if;
  raise notice 'koşullar tamam';
end $$;

-- 2. GERİ ALMA
delete from public.cop where id in ('cop-mxwcjrbt-jrk0', 'cop-k6b-kasa-mxwchwbj-col9');
delete from public.cop_niyet where id = 'cop-k6b-kasa-mxwchwbj-col9';
update public.cop_niyet set yayin = null where id = 'cop-mxwcjrbt-jrk0';

-- 3. SONRAKİ DURUM — beklenen: onarım öncesi (çöp 0; TL niyeti 1 bekliyor; USD niyeti 0; kasalar pasif).
do $$
declare a int;
begin
  select count(*) into a from public.kas_hesap where id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9') and not aktif;
  if a <> 2 then raise exception 'DUR: kasa durumu değişti'; end if;
  select count(*) into a from public.cop where (veri -> 'veri') ->> 'id' in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9')
     or id in ('cop-mxwcjrbt-jrk0', 'cop-k6b-kasa-mxwchwbj-col9');
  if a <> 0 then raise exception 'DUR: çöp satırı kaldı (%)', a; end if;
  select count(*) into a from public.cop_niyet where kaynak_tablo = 'kas_hesap' and kaynak_id = 'kasa-mxwchq1p-yfv4' and id = 'cop-mxwcjrbt-jrk0' and yayin is null and cop_silindi is null;
  if a <> 1 then raise exception 'DUR: Kasa TL niyeti bekliyor değil'; end if;
  select count(*) into a from public.cop_niyet where kaynak_tablo = 'kas_hesap' and kaynak_id = 'kasa-mxwchwbj-col9';
  if a <> 0 then raise exception 'DUR: KASA USD niyeti kaldı'; end if;
  raise notice 'onarım öncesi duruma dönüldü';
end $$;
\if :k6g_kalici
select 'GERİ ALMA SONU — kalıcı (commit)' as sonuc;
commit;
\else
select 'GERİ ALMA DENE SONU — değişiklikler geri alınıyor' as sonuc;
rollback;
\endif
