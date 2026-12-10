-- =====================================================================================================================
--  urun-renk-gorselleri.sql — RENK AÇI FOTOĞRAFLARI TABLOSU (9 Aralık, istemci 1.744.385)
--  SQL Editor: dosyanın TAMAMI, bir kez Run. İlk ifade (do bloğu) ya bütünüyle uygulanır ya hiç; son ifade salt okur doğrulama.
--  Geri alma: urun-renk-gorselleri-geri-al.sql (tabloyu SİLMEZ, adını değiştirip kapatır — fotoğraflar kaybolmaz).
-- =====================================================================================================================
--  KULLANICI İSTEĞİ: "Stok kartında renklere 1'er tane foto ekleyebiliyor, bunu artıralım: 1 rengin 5 açısını yandan, üstten, önden
--  v.s. şekilde fotolarını ekleyebilelim." Karar (kullanıcı): AYRI TABLO, açı adı sabit listeden (Önden / Yandan / Arkadan / Üstten /
--  Alttan) ya da serbest yazı, renk başına en fazla 5 açı; kartta ve katalogda görünür.
--
--  NEDEN AYRI TABLO (urunler'e sütun DEĞİL): uygulama açılışta `urunler?select=*` okuyor. Açı fotoğrafları ürün satırına girseydi
--  her açılışta, her cihazda bütün fotoğraflar inerdi (renk × 5 × ~50 KB). Ayrı tabloda yalnız ürün kartı / katalog açılınca, yalnız
--  o ürünün satırları okunur. Eski sürümler (371 dahil) bu tabloyu bilmez; hiçbir davranışları değişmez.
--  Mevcut renk fotoğrafı (`urunler.renk_resimleri`) "ana fotoğraf" olarak AYNEN kalır; bütün öteki ekranlar onu kullanmaya devam eder.
--
--  SATIR: bir ürünün bir renginin bir açısı. Renk bağı `renk_id` (Tanımlar renk kimliği — ad değişince bağ kopmaz); kimliksiz eski
--  varyantlarda ad (`renk`) yedek anahtardır. `renk_anahtar` ikisinden ÜRETİLİR (elle yazılmaz).
--  KURALLAR (sunucuda — istemci atlansa da geçerli):
--    · aynı ürün + renk + açı adı (büyük/küçük harf farkı yok sayılır) bir kez;
--    · ürün + renk başına en fazla 5 açı (eşzamanlı iki ekleme aynı anda 6. satırı yazamaz: renk anahtarına işlem kilidi);
--    · görsel `data:image/` ile başlar ve en çok 2 000 000 karakter (istemci ~50–300 KB'a küçültüyor);
--    · açı adı boş olamaz, en çok 40 karakter.
--  YETKİ: tablo yetkisi yalnız select / insert / update / delete (authenticated; TRUNCATE, REFERENCES, TRIGGER açıkça alınır); anon'a
--  hiçbir yetki yok. AÇIK ERİŞİM KARARI (kabul edilmedi, kullanıcıda): OKUMA giriş yapmış BÜTÜN hesaplara açık (stok yetkisi aranmaz) —
--  ERP'nin öteki tablolarıyla aynı model (`giris_yapmis_hersey`), ama bu tablo için ayrıca karar verilecek. Ek olarak
--  satır düzeyinde: ekleme / değiştirme → stok modülünde "kaydetme" ya da "düzenleme"; silme → stok "silme" ya da "düzenleme"
--  (`yetki_var_mi`, rls-yazma.sql — Yönetici her zaman, giriş sistemi kapalıysa herkes). B3a tetikleyicisi (`b3a_yazma_koru`) kuruluysa
--  bu tabloya da takılır. Sunucu silme arşivi (`arsive_kopyala_silinen`, silinen-arsiv.sql) kuruluysa silinen açı fotoğrafı arşive düşer.
--  ÜRÜN SİLİNİNCE: yabancı anahtar YOK — ürün çöpe gidip geri yüklenebiliyor; bağlı açılar ürünle birlikte durur (ürün kalıcı silinse de
--  satırlar kalır, hiçbir ekran onları ürünsüz okumaz). Renk üründen kaldırılınca da satırlar kalır; renk geri eklenirse açıları yine görünür.
-- =====================================================================================================================
do $$
begin
  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then
    raise exception 'urun-renk-gorselleri postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;
  end if;
  if to_regprocedure('public.yetki_var_mi(text[],text)') is null then
    raise exception 'Önkoşul: yetki_var_mi(text[], text) yok (rls-yazma.sql). Hiçbir şey değişmedi.';
  end if;
  if to_regclass('public.urun_renk_gorselleri') is not null then
    raise exception 'urun_renk_gorselleri zaten var — dosya ikinci kez çalıştırılmaz (doğrulama için yalnız son select''i çalıştırın). Hiçbir şey değişmedi.';
  end if;

  create table public.urun_renk_gorselleri (
    id text primary key,
    urun_id text not null,
    renk_id text,
    renk text not null default '',
    renk_anahtar text generated always as (coalesce(nullif(renk_id, ''), 'ad:' || renk)) stored,
    aci text not null,
    sira int not null default 0,
    gorsel text not null,
    ekleyen text,
    olusturuldu timestamptz not null default now(),
    constraint urg_aci_gecerli check (length(btrim(aci)) between 1 and 40),
    constraint urg_gorsel_gecerli check (gorsel like 'data:image/%' and length(gorsel) <= 2000000),
    constraint urg_renk_var check (coalesce(nullif(renk_id, ''), nullif(renk, '')) is not null)
  );
  create unique index urg_tek_aci on public.urun_renk_gorselleri (urun_id, renk_anahtar, lower(btrim(aci)));
  create index urg_urun on public.urun_renk_gorselleri (urun_id);

  -- SATIR KURALI: yetki + renk başına en fazla 5. Kilit renk anahtarına: aynı renge eşzamanlı iki ekleme sırayla sayılır.
  create or replace function public.urg_satir_koru()
  returns trigger
  language plpgsql
  security definer
  set search_path = public
  as '
  declare
    v_adet int;
    v_jetonlu boolean := auth.jwt() is not null and coalesce(auth.jwt() ->> ''role'', '''') = ''authenticated'';
  begin
    if tg_op = ''DELETE'' then
      if v_jetonlu and not (public.yetki_var_mi(array[''stok''], ''silme'') or public.yetki_var_mi(array[''stok''], ''duzenleme'')) then
        raise exception ''Bu işlem için yetkiniz yok: açı fotoğrafı silmek stok modülünde silme ya da düzenleme yetkisi ister. Hiçbir şey değişmedi.''
          using errcode = ''42501'';
      end if;
      return old;
    end if;
    if v_jetonlu and not (public.yetki_var_mi(array[''stok''], ''kaydetme'') or public.yetki_var_mi(array[''stok''], ''duzenleme'')) then
      raise exception ''Bu işlem için yetkiniz yok: açı fotoğrafı eklemek stok modülünde kaydetme ya da düzenleme yetkisi ister. Hiçbir şey değişmedi.''
        using errcode = ''42501'';
    end if;
    new.aci := btrim(new.aci);
    if v_jetonlu then new.ekleyen := coalesce(auth.jwt() ->> ''email'', new.ekleyen); end if;
    perform pg_advisory_xact_lock(hashtext(''urg|'' || new.urun_id || ''|'' || coalesce(nullif(new.renk_id, ''''), ''ad:'' || new.renk)));
    select count(*) into v_adet from public.urun_renk_gorselleri
     where urun_id = new.urun_id
       and renk_anahtar = coalesce(nullif(new.renk_id, ''''), ''ad:'' || new.renk)
       and (tg_op = ''INSERT'' or id <> new.id);
    if v_adet >= 5 then
      raise exception ''Bu renge en fazla 5 açı fotoğrafı eklenebilir (şu an %). Önce birini silin. Hiçbir şey değişmedi.'', v_adet
        using errcode = ''23514'';
    end if;
    return new;
  end ';
  revoke all on function public.urg_satir_koru() from public, anon, authenticated;
  create trigger urg_satir_koru before insert or update or delete on public.urun_renk_gorselleri
    for each row execute function public.urg_satir_koru();

  alter table public.urun_renk_gorselleri enable row level security;
  create policy "giris_yapmis_hersey" on public.urun_renk_gorselleri for all to authenticated using (true) with check (true);
  -- YETKİ YALNIZ GEREKEN İŞLEMLER (9 Aralık, inceleme #421). Supabase `public` şemasının varsayılan yetkileri yeni tabloya anon /
  -- authenticated / service_role için HEPSİNİ verir (TRUNCATE, REFERENCES, TRIGGER dahil). TRUNCATE satır tetikleyicisini (yetki, 5
  -- sınırı, arşiv) ve RLS'yi atlar. İlk sürüm yalnız anon'dan alıp authenticated'a 4 yetki "ekliyordu" — varsayılanlar authenticated'da
  -- kalıyordu (yerel kopyada ölçüldü). Şimdi önce HEPSİ açıkça alınır, sonra yalnız uygulamanın kullandığı 4 işlem verilir.
  revoke all on public.urun_renk_gorselleri from public, anon, authenticated;
  grant select, insert, update, delete on public.urun_renk_gorselleri to authenticated;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    revoke all on public.urun_renk_gorselleri from service_role;
    grant select, insert, update, delete on public.urun_renk_gorselleri to service_role;
  end if;

  if to_regprocedure('public.b3a_yazma_koru()') is not null then
    create trigger b3a_yazma_koru before insert or update or delete on public.urun_renk_gorselleri
      for each statement execute function public.b3a_yazma_koru();
  end if;
  if to_regprocedure('public.arsive_kopyala_silinen()') is not null then
    create trigger arsiv_silinen before delete on public.urun_renk_gorselleri
      for each row execute function public.arsive_kopyala_silinen();
  end if;
end $$;

select 'tablo' as kontrol, case when to_regclass('public.urun_renk_gorselleri') is null then 'yok' else 'var' end as durum
union all
select 'politika — ' || coalesce(string_agg(policyname || ' ' || roles::text, ', '), ''), count(*)::text
  from pg_policies where schemaname = 'public' and tablename = 'urun_renk_gorselleri'
union all
select 'anon yetkisi', count(*)::text
  from information_schema.role_table_grants where table_schema = 'public' and table_name = 'urun_renk_gorselleri' and grantee = 'anon'
union all
select 'authenticated yetkisi (beklenen DELETE,INSERT,SELECT,UPDATE)',
       coalesce(string_agg(privilege_type, ',' order by privilege_type), '')
  from information_schema.role_table_grants where table_schema = 'public' and table_name = 'urun_renk_gorselleri' and grantee = 'authenticated'
union all
select 'TRUNCATE / REFERENCES / TRIGGER yetkisi olan rol (sahip hariç)', count(*)::text
  from information_schema.role_table_grants
 where table_schema = 'public' and table_name = 'urun_renk_gorselleri' and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER')
   and grantee <> (select tableowner from pg_tables where schemaname = 'public' and tablename = 'urun_renk_gorselleri')
union all
select 'tetikleyici — ' || coalesce(string_agg(g.tgname, ', ' order by g.tgname), ''), count(*)::text
  from pg_trigger g where g.tgrelid = to_regclass('public.urun_renk_gorselleri') and not g.tgisinternal
union all
select 'GENEL', case when to_regclass('public.urun_renk_gorselleri') is not null
                      and exists (select 1 from pg_trigger where tgname = 'urg_satir_koru' and tgenabled = 'O')
                      and not exists (select 1 from information_schema.role_table_grants
                                       where table_schema = 'public' and table_name = 'urun_renk_gorselleri' and grantee = 'anon')
                      and (select string_agg(privilege_type, ',' order by privilege_type) from information_schema.role_table_grants
                            where table_schema = 'public' and table_name = 'urun_renk_gorselleri' and grantee = 'authenticated')
                          = 'DELETE,INSERT,SELECT,UPDATE'
                      and not exists (select 1 from information_schema.role_table_grants
                                       where table_schema = 'public' and table_name = 'urun_renk_gorselleri'
                                         and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER')
                                         and grantee <> (select tableowner from pg_tables where schemaname = 'public' and tablename = 'urun_renk_gorselleri'))
                 then 'KURULU' else 'KURULU DEĞİL' end;
