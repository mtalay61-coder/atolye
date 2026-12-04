-- 156 — HAMMADDE RENK / ÖLÇÜ KULLANIMI: SUNUCU PAKETİ (4 Aralık; tasarım 155). YEREL HAZIRLIK — canlıya kurulum ayrı onay.
-- Kullanıcı kararları (4 Aralık): "Hammadde baştan belirlensin, renk beden kullanımını onaylıyorum" · kilit: "kullanılmadıysa
-- düzeltilebilir" · ölçü: "her kart tek tür" (Ölçüsüz / Beden / Boyut).
-- Ne yapar:
--   1. urunler.renk_kullanimi ('renkli' | 'renksiz') ve urunler.olcu_kullanimi ('olcusuz' | 'beden' | 'boyut'). NULL = belirlenmemiş
--      (eski kart): bugünkü davranış AYNEN sürer. Hiçbir karta değer YAZILMAZ (otomatik sınıflama yok).
--   2. stk_varyant tetikleyicisi (hy_varyant_koru): alanı dolu hammaddede kartın yapısına aykırı varyant açılmaz / değiştirilmez (KR120).
--      Varyant tek kapıdan açılsa da (stk_varyant_coz) kural tabloda: doğrudan ekleme dahil BÜTÜN yollar.
--   3. urunler tetikleyicisi (hy_kart_koru): alanın değişmesi — boş → değer yalnız mevcut varyantlar uyuyorsa (KR122); değer → başka
--      değer yalnız kart hiç kullanılmamışsa (KR121) ve varyantlar uyuyorsa (KR122); istemciden değer → boş GERİ ALINMAZ (bayat cihaz
--      eski değeri sessizce korur — toplu yazma bu yüzden reddedilmez). Mamulde alanlar boş tutulur (kapsam dışı).
--   4. urunler tetikleyicisi (rct_recete_koru_hy — ad sırası R17'nin rct_recete_koru'sundan SONRA çalışmasını sağlar): YENİ ya da hammadde
--      tarafı DEĞİŞEN reçete satırı, hammaddenin alanı doluysa kartın yapısına uymalı (KR123). Değişmeyen eski satıra dokunulmaz.
-- Yönetim bağlantısı (SQL Editor, auth.jwt() boş) denetlenmez — R17 ve öteki paketlerle aynı elle düzeltme yolu.
-- Tekrar çalıştırılabilir (create or replace / if not exists). Geri alma: 156-hammadde-renk-olcu-geri-al.sql.
begin;

do $$
begin
  if to_regproc('public.stk_yer_tutucu_mu') is null or to_regproc('public.rct_satir_denetle') is null
     or not exists (select 1 from pg_trigger where tgname = 'rct_recete_koru' and tgrelid = 'public.urunler'::regclass) then
    raise exception '156: önkoşul yok — Paket Y (stk_yer_tutucu_mu) ve Paket R (rct_recete_koru) kurulu olmalı; hiçbir şey değişmedi';
  end if;
end $$;

alter table public.urunler add column if not exists renk_kullanimi text;
alter table public.urunler add column if not exists olcu_kullanimi text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'urunler_renk_kullanimi_kontrol') then
    alter table public.urunler add constraint urunler_renk_kullanimi_kontrol check (renk_kullanimi in ('renkli', 'renksiz'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'urunler_olcu_kullanimi_kontrol') then
    alter table public.urunler add constraint urunler_olcu_kullanimi_kontrol check (olcu_kullanimi in ('olcusuz', 'beden', 'boyut'));
  end if;
end $$;
comment on column public.urunler.renk_kullanimi is '155: hammaddenin renk kullanımı (renkli / renksiz); NULL = belirlenmemiş eski kart';
comment on column public.urunler.olcu_kullanimi is '155: hammaddenin ölçü kullanımı (olcusuz / beden / boyut); NULL = belirlenmemiş eski kart';

-- Bir varyantın (renk kaydı, ölçü kaydı) kartın yapısına uyup uymadığı. Uyuyorsa NULL, uymuyorsa kullanıcıya gösterilecek kısa neden.
-- "Standart" / boş ADLI gerçek kayıt renk ya da ölçü sayılmaz (rapor 152): renkli / ölçülü kartta kullanılamaz.
create or replace function public.hy_varyant_uygun(p_renk text, p_olcu text, p_rk text, p_ok text) returns text
language plpgsql stable security definer set search_path = public as $$
declare o_ad text; o_tur text; r_ad text;
begin
  if p_rk = 'renksiz' and p_renk is not null then return 'kart RENKSİZ, varyant bir renge bağlı'; end if;
  if p_rk = 'renkli' then
    if p_renk is null then return 'kart RENKLİ, varyantın rengi yok'; end if;
    select ad into r_ad from public.stk_renk where id = p_renk;
    if public.stk_yer_tutucu_mu(r_ad) then return 'kart RENKLİ, varyant adı "Standart" olan kayda bağlı (renk sayılmaz)'; end if;
  end if;
  if p_ok = 'olcusuz' and p_olcu is not null then return 'kart ÖLÇÜSÜZ, varyant bir ölçüye bağlı'; end if;
  if p_ok in ('beden', 'boyut') then
    if p_olcu is null then return 'kart ' || upper(p_ok) || ' kullanıyor, varyantın ölçüsü yok'; end if;
    select ad, tur into o_ad, o_tur from public.stk_olcu where id = p_olcu;
    if public.stk_yer_tutucu_mu(o_ad) then return 'kart ' || upper(p_ok) || ' kullanıyor, varyant adı "Standart" olan ölçü kaydına bağlı'; end if;
    if lower(coalesce(o_tur, '')) <> p_ok then return 'kart ' || upper(p_ok) || ' kullanıyor, varyantın ölçüsü "' || coalesce(o_ad, '?') || '" ' || coalesce(o_tur, 'türsüz'); end if;
  end if;
  return null;
end $$;

create or replace function public.hy_varyant_koru() returns trigger
language plpgsql security definer set search_path = public as $$
declare k_kat text; k_ad text; k_rk text; k_ok text; neden text;
begin
  if auth.jwt() is null then return new; end if;
  select kategori, ad, renk_kullanimi, olcu_kullanimi into k_kat, k_ad, k_rk, k_ok from public.urunler where id = new.urun_id;
  if not found or coalesce(k_kat, '') = 'Mamul' or (k_rk is null and k_ok is null) then return new; end if;
  neden := public.hy_varyant_uygun(new.renk_id, new.olcu_id, k_rk, k_ok);
  if neden is not null then
    raise exception 'KR120: "%" hammaddesinde bu varyant açılamaz — %. Hiçbir şey kaydedilmedi.', k_ad, neden using errcode = 'KR120';
  end if;
  return new;
end $$;
drop trigger if exists hy_varyant_koru on public.stk_varyant;
create trigger hy_varyant_koru before insert or update of urun_id, renk_id, olcu_id on public.stk_varyant
  for each row execute function public.hy_varyant_koru();

-- Kart kullanılmış mı (154 ile aynı tanım): iptal edilmemiş stok hareketi, herhangi bir reçetede hammadde olarak geçmesi, stok rezervasyonu.
create or replace function public.hy_kart_kullanilmis(p_urun text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.stk_hareket h where h.urun_id = p_urun and not h.iptal)
      or exists (select 1 from public.stok_rezervasyonlari s where s.urun_id = p_urun)
      or exists (select 1 from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) x
                  where x ->> 'hammaddeUrunId' = p_urun)
$$;

create or replace function public.hy_kart_koru() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; ornek text;
begin
  -- Mamul kapsam dışı: alanlar boş tutulur (her zaman renkli + beden; mevcut kurallar).
  if coalesce(new.kategori, '') = 'Mamul' then new.renk_kullanimi := null; new.olcu_kullanimi := null; return new; end if;
  if auth.jwt() is null then return new; end if;
  -- Yeni kart: varyantı yok, her değer serbest. Toplu yazma (POST merge-duplicates) var olan satırda önce INSERT tetikleyicisini
  -- çalıştırır, sonra UPDATE'e döner: asıl denetim UPDATE'te.
  if tg_op = 'INSERT' then return new; end if;
  -- Bayat / eski cihaz değeri BOŞALTAMAZ: istemciden gelen boş, eski değeri korur (ret değil — toplu yazma düşmesin).
  if new.renk_kullanimi is null and old.renk_kullanimi is not null then new.renk_kullanimi := old.renk_kullanimi; end if;
  if new.olcu_kullanimi is null and old.olcu_kullanimi is not null then new.olcu_kullanimi := old.olcu_kullanimi; end if;
  if new.renk_kullanimi is not distinct from old.renk_kullanimi and new.olcu_kullanimi is not distinct from old.olcu_kullanimi then return new; end if;
  -- Belirlenmiş değer BAŞKA değere: yalnız kart hiç kullanılmamışsa (kullanıcı kararı: "kullanılmadıysa düzeltilebilir").
  if ((old.renk_kullanimi is not null and new.renk_kullanimi is distinct from old.renk_kullanimi)
      or (old.olcu_kullanimi is not null and new.olcu_kullanimi is distinct from old.olcu_kullanimi))
     and public.hy_kart_kullanilmis(new.id) then
    raise exception 'KR121: "%" hammaddesi kullanılmış (stok hareketi, reçete ya da rezervasyon var) — renk / ölçü kullanımı artık değiştirilemez. Hiçbir şey kaydedilmedi.', new.ad using errcode = 'KR121';
  end if;
  -- Yeni yapı mevcut BÜTÜN varyantlara (pasifler dahil — yeniden etkinleştirilebilirler) uymalı.
  select count(*), min(coalesce(public.hy_varyant_uygun(v.renk_id, v.olcu_id, new.renk_kullanimi, new.olcu_kullanimi), ''))
    into n, ornek
    from public.stk_varyant v where v.urun_id = new.id and public.hy_varyant_uygun(v.renk_id, v.olcu_id, new.renk_kullanimi, new.olcu_kullanimi) is not null;
  if n > 0 then
    raise exception 'KR122: "%" hammaddesinin % varyantı seçilen renk / ölçü kullanımına uymuyor (ör. %) — önce varyantları düzeltin. Hiçbir şey kaydedilmedi.', new.ad, n, ornek using errcode = 'KR122';
  end if;
  return new;
end $$;
drop trigger if exists hy_kart_koru on public.urunler;
create trigger hy_kart_koru before insert or update on public.urunler
  for each row execute function public.hy_kart_koru();

-- Reçete satırı (hammadde tarafı) kartın yapısına uymalı. R17 normalleştirmesinden SONRA çalışır (tetikleyici adı sırası).
create or replace function public.hy_recete_koru() returns trigger
language plpgsql security definer set search_path = public as $$
declare x jsonb; e jsonb; k_kat text; k_ad text; k_rk text; k_ok text; o_tur text; neden text;
begin
  if auth.jwt() is null or new.recete is null or jsonb_typeof(new.recete) <> 'array' then return new; end if;
  if tg_op = 'UPDATE' and new.recete is not distinct from old.recete then return new; end if;
  for x in select * from jsonb_array_elements(new.recete) loop
    continue when nullif(btrim(coalesce(x ->> 'hammaddeUrunId', '')), '') is null;
    -- "Bu renkte kullanılmaz" satırı (v1.744.102) tüketilmez; rengi bilerek boş.
    continue when coalesce(x -> 'kullanilmaz' = 'true'::jsonb, false);
    e := null;
    if tg_op = 'UPDATE' and jsonb_typeof(old.recete) = 'array' and coalesce(x ->> 'id', '') <> '' then
      select o into e from jsonb_array_elements(old.recete) o where o ->> 'id' = x ->> 'id' limit 1;
    end if;
    -- Hammadde tarafı DEĞİŞMEYEN eski satır denetlenmez (mevcut veri bu katmanda değişmez).
    continue when e is not null and (e ->> 'hammaddeUrunId') is not distinct from (x ->> 'hammaddeUrunId')
      and (e ->> 'renk') is not distinct from (x ->> 'renk') and nullif(e ->> 'renkId', '') is not distinct from nullif(x ->> 'renkId', '')
      and (e ->> 'beden') is not distinct from (x ->> 'beden') and nullif(e ->> 'olcuId', '') is not distinct from nullif(x ->> 'olcuId', '');
    select kategori, ad, renk_kullanimi, olcu_kullanimi into k_kat, k_ad, k_rk, k_ok from public.urunler where id = x ->> 'hammaddeUrunId';
    continue when not found or coalesce(k_kat, '') = 'Mamul' or (k_rk is null and k_ok is null);
    neden := null;
    if k_rk = 'renksiz' and not public.stk_yer_tutucu_mu(x ->> 'renk') then
      neden := 'hammadde RENKSİZ, satırda renk var ("' || btrim(x ->> 'renk') || '")';
    elsif k_rk = 'renkli' and (public.stk_yer_tutucu_mu(x ->> 'renk') or nullif(btrim(coalesce(x ->> 'renkId', '')), '') is null) then
      neden := 'hammadde RENKLİ, satırın rengi seçilmemiş ya da renk kaydına bağlı değil';
    elsif k_ok = 'olcusuz' and not public.stk_yer_tutucu_mu(x ->> 'beden') then
      neden := 'hammadde ÖLÇÜSÜZ, satırda ölçü var ("' || btrim(x ->> 'beden') || '")';
    elsif k_ok in ('beden', 'boyut') then
      if public.stk_yer_tutucu_mu(x ->> 'beden') or nullif(btrim(coalesce(x ->> 'olcuId', '')), '') is null then
        neden := 'hammadde ' || upper(k_ok) || ' kullanıyor, satırın ölçüsü seçilmemiş ya da ölçü kaydına bağlı değil';
      else
        select tur into o_tur from public.stk_olcu where id = x ->> 'olcuId';
        if lower(coalesce(o_tur, '')) <> k_ok then neden := 'hammadde ' || upper(k_ok) || ' kullanıyor, satırın ölçüsü ' || coalesce(o_tur, 'türsüz'); end if;
      end if;
    end if;
    if neden is not null then
      raise exception 'KR123: "%" reçetesinde "%" satırı hammaddenin renk / ölçü kullanımına uymuyor — %. Reçete kaydedilmedi.', new.ad, k_ad, neden using errcode = 'KR123';
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists rct_recete_koru_hy on public.urunler;
create trigger rct_recete_koru_hy before insert or update of recete on public.urunler
  for each row execute function public.hy_recete_koru();

revoke all on function public.hy_varyant_uygun(text, text, text, text), public.hy_kart_kullanilmis(text) from public, anon;
grant execute on function public.hy_varyant_uygun(text, text, text, text), public.hy_kart_kullanilmis(text) to authenticated;

commit;
