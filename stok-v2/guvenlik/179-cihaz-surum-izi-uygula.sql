-- 179 — CİHAZ SÜRÜM İZİ (6 Aralık, dört bölüm kapanışı). YEREL HAZIRLIK — canlıya kurulum AYRI ONAY. Veri DEĞİŞTİRMEZ; yalnız iz tutar.
-- Kullanıcı: "163 öncesinde cihazların uygun sürümde olduğunu doğrulama adımı bulunsun."
--
-- NEDEN: 163 (min_istemci_surum = 1.744.186) ve 178 (min_istemci_surum = 1.744.238) sürüm kapısını kapatır: daha eski uygulamayla yazan
-- cihaz AT001 "uygulamayı yenileyin" alır, kaydı DÜŞER (veri kaybı yok — işlem hiç yazılmaz, kullanıcı yenileyip yeniden dener). Kapıyı
-- kapatmadan önce "hâlâ eski sürümle yazan cihaz var mı" sorusunun KAYITTAN cevabı yoktu: stk_istemci_iz yalnız sürüm başlığı OLMAYAN
-- yazmayı tutar (1.744.36 öncesi), başlıklı eski sürümleri (ör. 1.744.229) göstermez.
--
-- YAPTIĞI: `stk_istemci_koru`nun bağlı olduğu HER tabloya ikinci bir satır tetikleyicisi (`stk_cihaz_iz`). Kullanıcı oturumunda (JWT var)
-- yapılan her yazma işleminde [e-posta, x-atolye-surum başlığı] çifti `stk_cihaz_surum`a işlenir (ilk / son zaman, yazma işlemi sayısı).
-- İşlem başına bir kez (aynı işlemdeki 30 satır tek sayılır). Başlık yoksa sürüm "başlıksız". SQL Editor / sunucu (JWT yok) yazılmaz.
-- Kapı kapalıyken eski sürüm yazamaz (AT001 işlemi geri alır) → reddedilen deneme izde GÖRÜNMEZ; iz kapıdan ÖNCEKİ durumu ölçer.
-- Sınır: cihaz değil OTURUM sahibi (e-posta) tutulur — aynı kullanıcının iki cihazı farklı sürümdeyse iki satır görünür (sürüm ayrı
-- anahtar); aynı sürümdeyse tek satır. Uygulama cihaz kimliği göndermiyor; bu paket istemciyi değiştirmez.
--
-- KULLANIM (167 on beşinci düzen, 163 sıra 0a / 178 öncesi): 179 kur → en az 7 gün (haftalık / ay sonu işlemleri olan kullanıcılar da
-- yazsın) → 179-cihaz-surum-izi-salt-okur.sql (ayar satırındaki eşik) = '1.744.186' (163 için) ya da '1.744.238' (178 için) → "EŞİK ALTI" satırı OLMAMALI
-- (özet "eşik altı 0"); boş değilse o kullanıcılar uygulamayı yenilesin (Ayarlar › sürüm / sayfayı yenile), sonra sorgu yeniden. Boşsa
-- min_istemci_surum yazılır, ardından 163 / 178. İz paketi açık kalabilir (sonraki kapılar için) ya da 179 geri al ile kaldırılır.
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok.
set client_min_messages = warning;
begin;

do $$
begin
  if to_regprocedure('public.stk_istemci_koru()') is null then
    raise exception '179: stk_istemci_koru (sürüm kapısı tetikleyicisi) kurulu değil — hiçbir şey değiştirilmedi.';
  end if;
end $$;

create table if not exists public.stk_cihaz_surum (
  eposta text not null,
  surum text not null,
  ilk timestamptz not null default now(),
  son timestamptz not null default now(),
  yazma bigint not null default 1,
  son_tablo text,
  primary key (eposta, surum)
);
alter table public.stk_cihaz_surum enable row level security;
revoke all on public.stk_cihaz_surum from public, anon, authenticated;

create or replace function public.stk_cihaz_iz_tetik() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_eposta text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_surum text;
  v_baslik jsonb;
  v_anahtar text;
begin
  if auth.jwt() is null or v_eposta = '' then return null; end if;
  begin v_baslik := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  exception when others then v_baslik := '{}'::jsonb; end;
  v_surum := coalesce(nullif(btrim(v_baslik ->> 'x-atolye-surum'), ''), 'başlıksız');
  if v_surum <> 'başlıksız' and v_surum !~ '\A[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\Z' then v_surum := 'geçersiz'; end if;
  v_anahtar := v_eposta || '|' || v_surum;
  if coalesce(current_setting('stk.cihaz_iz', true), '') = v_anahtar then return null; end if;
  perform set_config('stk.cihaz_iz', v_anahtar, true);
  insert into public.stk_cihaz_surum (eposta, surum, son_tablo) values (v_eposta, v_surum, tg_table_name)
  on conflict (eposta, surum) do update set son = now(), yazma = public.stk_cihaz_surum.yazma + 1, son_tablo = excluded.son_tablo;
  return null;
end $$;
revoke all on function public.stk_cihaz_iz_tetik() from public, anon, authenticated;

do $$
declare t regclass;
begin
  for t in select distinct tgrelid::regclass from pg_trigger where tgname = 'stk_istemci_koru' and not tgisinternal loop
    execute format('drop trigger if exists stk_cihaz_iz on %s', t);
    execute format('create trigger stk_cihaz_iz after insert or update or delete on %s for each row execute function public.stk_cihaz_iz_tetik()', t);
  end loop;
end $$;

commit;
