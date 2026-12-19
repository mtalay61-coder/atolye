-- M17 ESKİ İKİ TABLONUN İSTEMCİ HAKLARINI KALDIRMA (19 Aralık 2026) — YALNIZ YEREL; pilota uygulanmadı. TABLO SİLİNMEZ.
-- Kullanıcı: "Pilotta boş ve bağımlılıksız olduğu doğrulanan `eski_gorevler` ve `eski_modeller` için tablo silmeden, anon/authenticated
-- haklarını kaldıran geri alınabilir fark hazırla."
-- Dayanak: pilot salt okur okuması (kullanıcının çalıştırıp yapıştırdığı, 19 Aralık): iki tablo 0 satır, RLS kapalı, politika 0, authenticated
-- SIUDT; görünüm / dış anahtar / işlev metni / yayın bağımlılığı 0. İstemci kaynağında (src/) iki tablo adı geçmiyor. (REFERENCES / TRIGGER
-- hakları pilotta okunmadı — ölçülmedi; bu yüzden geri alma sabit bir liste değil, kurulum anındaki hakları KAYITTAN geri verir.)
-- NE YAPAR: önkoşullar bu dosyada YENİDEN denetlenir (satır 0, bağımlılık 0; değilse 55000 ile durur, hiçbir şey değişmez). Önceki anon /
-- authenticated tablo hakları `m17_eski_tablo_hak` kayıt tablosuna yazılır, sonra iki rolden TÜM tablo hakları alınır. Tablolar, tetikleri ve
-- sahibin hakları yerinde kalır. İdempotent (kayıt varsa yeniden yazılmaz).
-- Geri alma: M17-eski-tablo-haklari-geri-al.sql — yalnız kayıttaki hakları geri verir, kayıt tablosunu kaldırır.
do $$
declare t text; n bigint; o oid;
begin
  foreach t in array array['eski_gorevler', 'eski_modeller'] loop
    o := to_regclass('public.' || t);
    if o is null then raise exception 'M17: public.% yok — beklenmeyen taban, DUR', t using errcode = '55000'; end if;
    execute format('select count(*) from public.%I', t) into n;
    if n <> 0 then raise exception 'M17: public.% boş değil (% satır) — hak alınmadı, DUR (karar kullanıcıda)', t, n using errcode = '55000'; end if;
    if exists (select 1 from pg_depend d join pg_rewrite r on r.oid = d.objid where d.classid = 'pg_rewrite'::regclass and d.refobjid = o and r.ev_class <> o)
       or exists (select 1 from pg_constraint k where k.confrelid = o)
       or exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ~ ('\m' || t || '\M'))
       or exists (select 1 from pg_publication_rel pr where pr.prrelid = o) then
      raise exception 'M17: public.% için bağımlı nesne var (görünüm / dış anahtar / işlev / yayın) — DUR', t using errcode = '55000';
    end if;
  end loop;
  if to_regclass('public.m17_eski_tablo_hak') is null then
    create table public.m17_eski_tablo_hak (tablo text not null, rol text not null, hak text not null, kondu timestamptz not null default now(),
      primary key (tablo, rol, hak));
    alter table public.m17_eski_tablo_hak enable row level security;
    revoke all on public.m17_eski_tablo_hak from public, anon, authenticated;
    insert into public.m17_eski_tablo_hak (tablo, rol, hak)
      select 'public.' || x.ad, y.rol, z.hak from unnest(array['eski_gorevler', 'eski_modeller']) x(ad), unnest(array['anon', 'authenticated']) y(rol),
        unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) z(hak)
      where has_table_privilege(y.rol, 'public.' || x.ad, z.hak);
  else
    raise notice 'M17: kayıt zaten var — yeniden yazılmadı; REVOKE yine uygulanır.';
  end if;
end $$;
revoke all on public.eski_gorevler, public.eski_modeller from anon, authenticated;
do $$
begin
  if exists (select 1 from unnest(array['public.eski_gorevler', 'public.eski_modeller']) t, unnest(array['anon', 'authenticated']) r,
               unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) h where has_table_privilege(r, t, h)) then
    raise exception 'M17: eski tablolarda istemci hakkı hâlâ açık (PUBLIC hakkı?) — incele' using errcode = '55000';
  end if;
end $$;
