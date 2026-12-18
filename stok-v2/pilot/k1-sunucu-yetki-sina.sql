-- =====================================================================================================================
--  PİLOT K-1 / K-3 (oturumlu kısım) — DAR KULLANICILARIN SUNUCU YETKİSİ, HER ZAMAN GERİ ALINIR (18 Aralık 2026; plan wplan 248 K-1, K-3)
-- =====================================================================================================================
--  AMAÇ: menünün gizlenmesi ret kanıtı DEĞİL. Her dar kullanıcı için izinli / izinsiz okuma ve yazmayı SUNUCUDA dener. Oturum PostgREST'in
--  kurduğu gibi kurulur (rol authenticated, request.jwt.claims = gerçek auth kimliği + e-posta, sürüm başlığı x-atolye-surum) — yerel
--  dar-yetki / 7a / siparis-uretim sınamalarındaki oturum() ile aynı yöntem. HTTP katmanı (GoTrue jetonu, PostgREST) bu betikte YOK; o yol
--  uygulamadaki gerçek girişle ve K-3 curl kontrolüyle ölçülür.
--  GERİ ALMA: tek işlem; her deneme ayrıca kendi alt işleminde geri sarılır; dosya sonunda ROLLBACK. Hata olursa ON_ERROR_STOP işlemi
--  yarıda bırakır (COMMIT yok). Örnek veri (1 cari, 1 ürün, 1 ücretli ara proses) yalnız bu işlemde vardır.
--  ÖNKOŞUL (tutmazsa DUR, hiçbir deneme yapılmaz): listede u-yonetici + dört dar kullanıcı TAM pilot yetkileriyle; beşinin onaylı auth hesabı;
--  postgres oturumu authenticated rolüne geçebiliyor.
--  BEKLENENLER belgelerden: b3a (28-b3a-PAKET: listede + herhangi bir modülde yazma), b3a2 (29-b3a2-PAKET: cari hızlı ekleme / dolu kart /
--  alan değişikliği; ürün fiyat alanları), 7a (ücret ayrı tabloda, tanimlar_oku maskeler), 7b-2 (urunler_oku fiyat maskesi; KR167),
--  M10 (siparis_uretim_planla: üretimde kaydetme). BİLİNEN AÇIK (ret beklenmez): temel tablolarda okuma modül yetkisine bağlı değil
--  ("okuma hakları KAPATILMADI", DEVAM-NOTU 7-0a) — siparisler okuması bunu ölçer.
--  İŞLEM İZİ (K-1b) bu betikte ÖLÇÜLMEZ: tek işlemde bütün yazmalar aynı islem_no'ya düşer; dar kullanıcının iz satırı gerçek
--  uygulama yazmasıyla ölçülür. Çıktıda e-posta yazılmaz (kullanıcı adı yazılır).
--  ÇALIŞTIRMA: psql -X -At -v ON_ERROR_STOP=1 -f k1-sunucu-yetki-sina.sql
-- =====================================================================================================================
\set ON_ERROR_STOP on
begin;
create temp table k1_sonuc (no int, kim text, deneme text, beklenen text, sonuc text, uygun boolean) on commit drop;

create function pg_temp.k1(p_eposta text, p_sql text, p_kalici boolean default false) returns text language plpgsql as $f$
declare r text; v_sub text;
begin
  select id::text into v_sub from auth.users where lower(email) = lower(p_eposta);
  begin
    perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'email', p_eposta, 'sub', v_sub)::text, true);
    perform set_config('request.headers', json_build_object('x-atolye-surum', '1.744.959')::text, true);
    execute 'set local role authenticated';
    execute p_sql into r;
    execute 'reset role';
    perform set_config('request.jwt.claims', '', true);
    if p_kalici then return 'KABUL' || coalesce(' ' || left(r, 400), ''); end if;
    raise exception using errcode = 'P0K10', message = 'KABUL' || coalesce(' ' || left(r, 400), '');   -- denemeyi geri sar
  exception when sqlstate 'P0K10' then return sqlerrm;
    when others then return 'RET ' || sqlstate || ' ' || left(sqlerrm, 110);
  end;
end $f$;

do $on$
declare v_k jsonb; v_x int;
begin
  select veri -> 'kullanicilar' into v_k from public.tanimlar where id = 'tekil';
  if (select count(*) from jsonb_array_elements(v_k) k where
        (k ->> 'id' = 'u-yonetici' and k ->> 'rol' = 'Yönetici' and k ->> 'eposta' = 'yonetici@atolye.local')
     or (k ->> 'kullaniciAdi', k ->> 'rol', k -> 'yetkiler') in (
          ('ucretsiz', 'Personel', '{"stok": {"goruntuleme": true}}'::jsonb),
          ('fiyatsiz', 'Personel', '{"cari": {"kaydetme": true, "goruntuleme": true}}'::jsonb),
          ('planlama', 'Personel', '{"uretim": {"goruntuleme": true}, "siparis": {"goruntuleme": true}}'::jsonb),
          ('depo', 'Personel', '{"stok": {"kaydetme": true, "goruntuleme": true}}'::jsonb))
        and k ->> 'eposta' = (k ->> 'kullaniciAdi') || '@atolye.local') <> 5 then
    raise exception 'DUR — kullanıcı listesi / yetkiler pilot düzeniyle aynı değil; hiçbir deneme yapılmadı'; end if;
  select count(*) into v_x from auth.users where email_confirmed_at is not null and lower(email) in
    ('yonetici@atolye.local', 'ucretsiz@atolye.local', 'fiyatsiz@atolye.local', 'planlama@atolye.local', 'depo@atolye.local');
  if v_x <> 5 then raise exception 'DUR — beş onaylı auth hesabı beklendi, % var; hiçbir deneme yapılmadı', v_x; end if;
  if pg_temp.k1('yonetici@atolye.local', 'select current_user::text') <> 'KABUL authenticated' then
    raise exception 'DUR — oturum authenticated rolüne geçemiyor; hiçbir deneme yapılmadı'; end if;
end $on$;

-- Örnek veri (yalnız bu işlemde): jetonsuz (yönetim) cari + fiyatlı ürün; ücret Yönetici oturumuyla Tanımlar'a (7a tetikleyicisi ayırır).
insert into public.cariler (id, unvan, tip, kod, ek) values ('c-k1-ornek', 'K1 Ornek', 'Müşteri', 99901, '{}'::jsonb);
insert into public.urunler (id, ad, kategori, birim, olcu_tipi, alis_fiyati, alis_para_birimi, satis_fiyati, satis_para_birimi, kdv_orani, ek)
  values ('u-k1-ornek', 'K1 Ornek Urun', 'Mamul', 'Adet', 'Beden', 100, 'TRY', 250, 'TRY', 20, '{}'::jsonb);
-- Not: sonuç ile ücret tablosu AYRI deyimlerde okunur — aynı sorguda okunursa sorgu anlık görüntüsü tetikleyicinin yazdığı satırı görmez.
do $h$ declare v_r text; begin
  v_r := pg_temp.k1('yonetici@atolye.local', $q$update public.tanimlar set veri = (public.tanimlar_oku() -> 0 -> 'veri') || '{"araProsesler":[{"id":"ap-k1","ad":"K1 Ara","ucret":3}]}'::jsonb where id = 'tekil' returning 'ok'$q$, true);
  if v_r <> 'KABUL ok' then raise exception 'DUR — örnek ücret yazılamadı (%); deneme yapılmadı', v_r; end if;
  if not exists (select 1 from public.tnm_ucret_gizli) then raise exception 'DUR — örnek ücret gizli tabloya ayrılmadı; deneme yapılmadı'; end if;
end $h$;

do $d$
declare u text; n int := 0; r text;
begin
  -- Ö: Yönetici kontrol (değer gerçekten var)
  r := pg_temp.k1('yonetici@atolye.local', $q$select (public.tanimlar_oku() -> 0 -> 'veri' -> 'araProsesler')::text$q$);
  insert into k1_sonuc values (1, 'yonetici', 'tanimlar_oku: ara proses ücreti', 'KABUL, "ucret": 3 görünür (kontrol)', r, r ~ '^KABUL' and r ~ '"ucret": 3');
  r := pg_temp.k1('yonetici@atolye.local', $q$select public.urunler_oku(array['id','alis_fiyati','satis_fiyati'], 10, 0, array['u-k1-ornek'])::text$q$);
  insert into k1_sonuc values (2, 'yonetici', 'urunler_oku: alış / satış fiyatı', 'KABUL, 100 / 250 görünür (kontrol)', r, r ~ '"alis_fiyati": 100' and r ~ '"satis_fiyati": 250');
  n := 2;
  foreach u in array array['ucretsiz', 'fiyatsiz', 'planlama', 'depo'] loop
    r := pg_temp.k1(u || '@atolye.local', $q$select (public.tanimlar_oku() -> 0 -> 'veri' -> 'araProsesler')::text || ' gizli=' || coalesce((public.tanimlar_oku() -> 0 -> 'veri' -> '__gizliAlanlar')::text, '-')$q$);
    n := n + 1; insert into k1_sonuc values (n, u, 'tanimlar_oku: ara proses ücreti (7a)', 'KABUL, ücret YOK + gizli işareti', r,
      r ~ '^KABUL' and r !~ '"ucret"' and r ~ 'araProsesler\[ap-k1\]\.ucret');
    r := pg_temp.k1(u || '@atolye.local', 'select count(*)::text from public.tnm_ucret_gizli');
    n := n + 1; insert into k1_sonuc values (n, u, 'ücret tablosunu doğrudan okuma', 'RET 42501', r, r ~ '^RET 42501');
    r := pg_temp.k1(u || '@atolye.local', $q$select public.urunler_oku(array['id','alis_fiyati','satis_fiyati'], 10, 0, array['u-k1-ornek'])::text$q$);
    n := n + 1; insert into k1_sonuc values (n, u, 'urunler_oku: alış / satış fiyatı (7b-2)', 'KABUL, fiyat YOK + gizli_alanlar', r,
      r ~ '^KABUL' and r !~ '"alis_fiyati": ' and r !~ '"satis_fiyati": ' and r ~ '"alis_fiyati"' and r ~ '"satis_fiyati"');
    r := pg_temp.k1(u || '@atolye.local', $q$select alis_fiyati::text || '/' || satis_fiyati::text from public.urunler where id = 'u-k1-ornek'$q$);
    n := n + 1; insert into k1_sonuc values (n, u, 'urunler tablosunu doğrudan okuma', 'RET 42501', r, r ~ '^RET 42501');
    r := pg_temp.k1(u || '@atolye.local', 'select count(*)::text from public.islem_izi');
    n := n + 1; insert into k1_sonuc values (n, u, 'işlem izini doğrudan okuma', 'RET 42501', r, r ~ '^RET 42501');
  end loop;
  -- Bilinen açık (ret BEKLENMEZ): sipariş görüntülemesi olmayan kullanıcı siparis tablosunu okuyabilir.
  r := pg_temp.k1('ucretsiz@atolye.local', 'select count(*)::text from public.siparisler');
  n := n + 1; insert into k1_sonuc values (n, 'ucretsiz', 'siparisler okuma (sipariş görüntüleme YOK)', 'KABUL — BİLİNEN AÇIK (okuma kapatılmadı)', r, r ~ '^KABUL');
  -- Yazma: izinli / izinsiz
  r := pg_temp.k1('fiyatsiz@atolye.local', $q$select public.korumali_yaz('cariler', '[{"alanlar":{"id":"c-k1-y","unvan":"K1 Y","tip":"Müşteri","telefon":"555"}}]'::jsonb)::text$q$);
  n := n + 1; insert into k1_sonuc values (n, 'fiyatsiz', 'dolu cari kartı ekleme (cari kaydetme VAR)', 'KABUL (izinli)', r, r ~ '^KABUL');
  r := pg_temp.k1('fiyatsiz@atolye.local', $q$select public.korumali_yaz('cariler', '[{"alanlar":{"id":"c-k1-ornek","unvan":"K1 Degisti"}}]'::jsonb)::text$q$);
  n := n + 1; insert into k1_sonuc values (n, 'fiyatsiz', 'cari unvanı değiştirme (cari düzenleme YOK)', 'RET KR040', r, r ~ '^RET KR040');
  r := pg_temp.k1('depo@atolye.local', $q$select public.korumali_yaz('cariler', '[{"alanlar":{"id":"c-k1-y","unvan":"K1 Y","tip":"Müşteri","telefon":"555"}}]'::jsonb)::text$q$);
  n := n + 1; insert into k1_sonuc values (n, 'depo', 'dolu cari kartı ekleme (cari yetkisi YOK)', 'RET KR040', r, r ~ '^RET KR040');
  r := pg_temp.k1('depo@atolye.local', $q$select public.korumali_yaz('cariler', '[{"alanlar":{"id":"c-k1-ornek","unvan":"K1 Degisti"}}]'::jsonb)::text$q$);
  n := n + 1; insert into k1_sonuc values (n, 'depo', 'cari unvanı değiştirme (cari yetkisi YOK)', 'RET KR040', r, r ~ '^RET KR040');
  -- b3a2 TASARIMI (ret BEKLENMEZ): stok kaydetmesi olan kullanıcı yalnız unvan + tip ile hızlı cari ekleyebilir (29-b3a2-PAKET).
  r := pg_temp.k1('depo@atolye.local', $q$select public.korumali_yaz('cariler', '[{"alanlar":{"id":"c-k1-h","unvan":"K1 H","tip":"Tedarikçi"}}]'::jsonb)::text$q$);
  n := n + 1; insert into k1_sonuc values (n, 'depo', 'hızlı cari ekleme, yalnız unvan + tip (stok kaydetme VAR)', 'KABUL — b3a2 tasarımı (kısmi koruma)', r, r ~ '^KABUL');
  r := pg_temp.k1('depo@atolye.local', $q$select public.korumali_yaz('urunler', '[{"alanlar":{"id":"u-k1-y","ad":"K1 Y Urun","kategori":"Hammadde","birim":"Adet"}}]'::jsonb)::text$q$);
  n := n + 1; insert into k1_sonuc values (n, 'depo', 'ürün kartı ekleme (stok kaydetme VAR)', 'KABUL (izinli)', r, r ~ '^KABUL');
  r := pg_temp.k1('depo@atolye.local', $q$select public.korumali_yaz('urunler', '[{"alanlar":{"id":"u-k1-ornek","satis_fiyati":999}}]'::jsonb)::text$q$);
  n := n + 1; insert into k1_sonuc values (n, 'depo', 'ürün satış fiyatını değiştirme (fiyat görme YOK)', 'RET KR167', r, r ~ '^RET KR167');
  r := pg_temp.k1('ucretsiz@atolye.local', $q$select public.korumali_yaz('urunler', '[{"alanlar":{"id":"u-k1-y","ad":"K1 Y Urun","kategori":"Hammadde","birim":"Adet"}}]'::jsonb)::text$q$);
  n := n + 1; insert into k1_sonuc values (n, 'ucretsiz', 'ürün kartı ekleme (hiçbir modülde yazma YOK)', 'RET 42501', r, r ~ '^RET 42501');
  r := pg_temp.k1('planlama@atolye.local', $q$select public.siparis_uretim_planla('{"istek":"k1-plan-1"}'::jsonb)::text$q$);
  n := n + 1; insert into k1_sonuc values (n, 'planlama', 'siparis_uretim_planla (üretim kaydetme YOK)', 'RET 42501', r, r ~ '^RET 42501');
  r := pg_temp.k1('planlama@atolye.local', $q$insert into public.siparisler (id) values ('s-k1') returning id$q$);
  n := n + 1; insert into k1_sonuc values (n, 'planlama', 'siparis tablosuna doğrudan yazma', 'RET 42501', r, r ~ '^RET 42501');
end $d$;

select no || '|' || kim || '|' || deneme || '|' || beklenen || '|' || case when uygun then 'UYGUN' else 'FARKLI' end || '|' || sonuc from k1_sonuc order by no;
select 'K1 SUNUCU: ' || count(*) filter (where uygun) || '/' || count(*) || ' uygun' || case when bool_and(uygun) then ' — TEMİZ' else ' — FARK VAR' end from k1_sonuc;
-- Bir deneme beklenenden farklıysa çıkış kodu 3 olur (ON_ERROR_STOP); rc=0 yalnız 33/33 uygunken.
do $s$ begin if exists (select 1 from k1_sonuc where not uygun) then
  raise exception 'K1 — FARK VAR: yukarıdaki FARKLI satır(lar). İşlem geri alınıyor; hiçbir şey kalmadı.'; end if; end $s$;
rollback;
-- Geri alma sonrası salt okur doğrulama: örnek ve deneme kayıtlarından hiçbiri kalmadı.
select 'K1 KALAN: cariler=' || (select count(*) from public.cariler where id like 'c-k1-%')
    || ' urunler=' || (select count(*) from public.urunler where id like 'u-k1-%')
    || ' ap-k1=' || (select count(*) from public.tanimlar where veri::text like '%ap-k1%')
    || ' (hepsi 0 beklenir)';
\echo 'K1 — işlem geri alındı (ROLLBACK).'
