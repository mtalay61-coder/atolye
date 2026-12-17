-- M7b3 — TEKLİF / FATURA (eski liste) MALİ ALAN GİZLİLİĞİ + SUNUCUDAN GÜVENLİ TEKLİF → SİPARİŞ DÖNÜŞÜMÜ
-- (mali gizlilik dilim 7b-3; YALNIZ YEREL). Canlıya / deneme projesine kurulmaz.
-- Plan: wplan stok-v2/tasarim/240 §29.2 (somutlaştırma), 241 §10.8.10 (K-E4-2: "şimdilik dönüşümü durdur … sunucudan güvenli
-- dönüşüm 7b-3 içinde tamamlansın"). Ölçüm: test/inceleme/k19-teklif-fatura-sunucu.js.
-- Önkoşul: M7b1-cari, M7b1-fk, M7b2 kurulu (alt_yaz__m7b2, lst_yaz__m7b1fk var); hiçbir mali gizlilik bayrağı açık değil;
-- değiştirilen üç işlevin md5'i M7b2 hâliyle aynı. Geri alma: M7b3-teklif-fatura-gizliligi-geri-al.sql. İdempotent.
--
-- YENİ İZİN AİLESİ YOK: görme kuralı mevcut `gor.satis` / `gor.alis` / `gor.cari` izinleridir (gorebilir()). Yeni olan tek şey 'teklif'
-- bayrağıdır (mali_gizlilik satırı — 'siparis' bayrağıyla aynı türden; yalnız bu iki liste için açılıp kapanır).
--
-- KAPSAM: lst_kayit tablo='teklifler' (kalem birimFiyat / kdvOrani / kayitKurlari; serbest metin not / redSebebi / kalem notu) ve
-- tablo='faturalar' (kur / not). Birebir kopyalar: `cop` (tur 'teklif' / 'fatura'), `silinen_arsiv` (tablo 'lst_kayit').
-- KAPSAM DIŞI (AÇIK — bu paket kurulu ve bayrak açıkken bile "teklif / fatura gizli" ya da "mali gizlilik tamamlandı" DENMEZ):
--   fatura tutarı fiş / yeni fatura (M8) tarafında ayrı maskelidir (7b-1 / M8); realtime; istemcinin yerel kopyası (istemci dilimi);
--   gerçek Supabase; `kdvOrani` dışındaki kalem anahtarlarından biri tutar taşıyorsa (bilinen yazıcılarda yok) maskelenmez.
--
-- KARARLAR (kullanıcı): teklif satış belgesidir → `gor.satis` (240 §29.2-1); serbest metin tümden gizli (S-1); fatura türü belirsiz →
--   en sıkı (cari ∧ alış ∧ satış; eski liste kayıtlarında tür alanı yok); dönüşümde fiyat sunucudaki KAYNAK belgeden alınır, istemciden
--   gelen fiyat kullanılmaz; fiyat gerçekten eksikse açık ret; kaynak belge değişmişse bayat önizleme reddedilir; yeni izin ailesi açılmaz.
-- SEÇİMLER (Claude; kullanıcı kararı değil):
--   * Bayrak açıkken lst_belge('teklifler' / 'faturalar') YÖNETİCİ DAHİL 42501 verir (siparis_kalemleri select=* ile aynı kural):
--     herkes `teklif_oku`dan okur; böylece kaynak imzası (kayıt güncelleme damgası) her oturuma ulaşır. Satır kuralı (lst_okuma) görmeyene
--     tablodan doğrudan okumayı da kapatır.
--   * Görmeyen kullanıcı VAR OLAN teklif / fatura kaydını yazamaz / iptal edemez (KR168; belge bütün yazıldığı için maskeli kopya değer
--     kaybettirirdi — fiş defteri gerekçesi aynen). YENİ kimlikli kayıt yazabilir (kendi girdiği fiyatı bilir).
--   * Kaynak imzası = lst_kayit.guncelleme (mikrosaniye epoch). İçerikten türetilmez (fiyat özeti sızdırmasın). Her değişiklik imzayı
--     değiştirir (durum değişikliği dahil): dönüşüm için kullanıcının okuduğu hâl ile sunucudaki hâl aynı olmalı.
--   * Dönüşüm sıfır fiyatı REDDETMEZ (açık "0" kullanıcının yazdığı değerdir); fiyat yok / null / sayı değil / negatif → KR170.
--   * Dönüşüm Yönetici olmayan, fiyat görme izni olmayan kullanıcıya da açıktır (fiyat onun adına sunucuda kopyalanır; kendisine dönmez).
--     Sipariş oluşturma izni (siparis · kaydetme) şarttır.
--   * Dönüşüm hatalarının kodları: KR169 kaynak bayat · KR170 fiyat eksik · KR171 dönüştürülemez (zaten dönüştü / silinmiş / kalem yok /
--     numara çakışması). KR168 yetkisiz yazma (öteki 7b yazma kapıları ile aynı).

-- 0) ÖNKOŞUL — hiçbir şey değişmeden durur.
do $$
declare
  beklenen jsonb := '{"lst_belge":"6a686b86b9a8c001fb6947586597d10a","mali_gizlilik_ayarla":"4959d257bc1846667b131194f43e9e85",
    "mg__siparis_yazma_denetlenir":"8de65f56366241e211e2dea06c0202fc"}';
  ad text; v text;
begin
  if to_regprocedure('public.alt_yaz__m7b2(jsonb)') is null or to_regprocedure('public.lst_yaz__m7b1fk(jsonb)') is null then
    raise exception 'M7b3 önkoşulu eksik: M7b2 (sipariş fiyat gizliliği) ve M7b1 fiş / kasa kurulu olmalı. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  if to_regprocedure('public.lst_yaz__m7b3(jsonb)') is null then
    for ad in select jsonb_object_keys(beklenen) loop
      select md5(pg_get_functiondef(p.oid)) into v from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = ad;
      if v is distinct from beklenen ->> ad then
        raise exception 'M7b3 önkoşulu: % gövdesi M7b2 hâlinden farklı (md5 %). Hiçbir şey değişmedi.', ad, v using errcode = '55000';
      end if;
    end loop;
  end if;
  if exists (select 1 from public.mali_gizlilik where etkin) then
    raise exception 'M7b3: bir mali gizlilik bayrağı açıkken kurulmaz (önce kapatın). Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
end $$;

-- 1) BAYRAK SATIRI ----------------------------------------------------------------------------------------------------------------
alter table public.mali_gizlilik drop constraint if exists mali_gizlilik_tablo_check;
alter table public.mali_gizlilik add constraint mali_gizlilik_tablo_check check (tablo in ('urunler', 'cari', 'siparis', 'teklif'));
insert into public.mali_gizlilik (tablo, etkin) values ('teklif', false) on conflict (tablo) do nothing;

create or replace function public.mg__teklif_bayrak()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select etkin from public.mali_gizlilik where tablo = 'teklif'), false)
$$;
revoke all on function public.mg__teklif_bayrak() from public, anon, authenticated;

create or replace function public.mali_gizlilik_ayarla(p_tablo text, p_etkin boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_kim text := coalesce(auth.jwt() ->> 'email', 'sunucu');
  v_onceki boolean;
begin
  -- M7b3: 'teklif' eklendi (tablo hakkı değişmez: koruma satır kuralı + işlevlerle); öteki yollar M7b2 ile aynı.
  if auth.jwt() is not null and not public.yonetici_mi() then
    raise exception 'Mali gizlilik ayarını yalnız Yönetici değiştirebilir. Hiçbir şey değişmedi.' using errcode = '42501';
  end if;
  if p_tablo is null or p_tablo not in ('urunler', 'cari', 'siparis', 'teklif') then
    raise exception 'Mali gizlilik bu sürümde yalnız urunler, cari, siparis ve teklif için açılabilir (%).', p_tablo using errcode = '22023';
  end if;
  if p_etkin and coalesce((select veri ->> 'girisAktifMi' from public.tanimlar where id = 'tekil'), '') <> 'true' then
    raise exception 'Mali gizlilik giriş kapalıyken açılamaz (kimlik yok, kimse fiyat göremezdi). Hiçbir şey değişmedi.' using errcode = '22023';
  end if;
  select etkin into v_onceki from public.mali_gizlilik where tablo = p_tablo for update;
  update public.mali_gizlilik set etkin = p_etkin, degistiren = v_kim, zaman = now() where tablo = p_tablo;
  if p_tablo = 'urunler' then perform public.mg__haklari_uygula(p_etkin);
  elsif p_tablo = 'cari' then perform public.mg__cari_haklari_uygula(p_etkin); perform public.mg__ortak_haklari_uygula();
  elsif p_tablo = 'teklif' then null;
  else perform public.mg__siparis_haklari_uygula(p_etkin); perform public.mg__ortak_haklari_uygula(); end if;
  insert into public.mali_gizlilik_gunluk (tablo, etkin, degistiren) values (p_tablo, p_etkin, v_kim);
  return jsonb_build_object('tablo', p_tablo, 'etkin', p_etkin, 'onceki', v_onceki);
end $$;

-- 2) GÖRME KURALLARI ----------------------------------------------------------------------------------------------------------------
-- Teklif: satış izni. Fatura (eski liste, tür alanı yok): cari ∧ alış ∧ satış. Bayrak kapalı / sunucu oturumu → herkes (bugünkü davranış).
create or replace function public.mg_teklif_gorur()
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  if not public.mg__teklif_bayrak() then return true; end if;
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') = 'service_role' then return true; end if;
  return public.gorebilir('satis');
end $$;
revoke all on function public.mg_teklif_gorur() from public, anon;
grant execute on function public.mg_teklif_gorur() to authenticated;

create or replace function public.mg_fatura_gorur()
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  if not public.mg__teklif_bayrak() then return true; end if;
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') = 'service_role' then return true; end if;
  return public.gorebilir('cari') and public.gorebilir('alis') and public.gorebilir('satis');
end $$;
revoke all on function public.mg_fatura_gorur() from public, anon;
grant execute on function public.mg_fatura_gorur() to authenticated;

-- lst_belge (security invoker) bayrağı doğrudan okuyamaz; "doğrudan okuma kapalı mı" sorusu tek işlevde.
create or replace function public.mg_teklif_dogrudan_kapali(p_tablo text)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  return p_tablo in ('teklifler', 'faturalar') and public.mg__teklif_bayrak()
     and auth.jwt() is not null and coalesce(auth.jwt() ->> 'role', '') <> 'service_role';
end $$;
revoke all on function public.mg_teklif_dogrudan_kapali(text) from public, anon;
grant execute on function public.mg_teklif_dogrudan_kapali(text) to authenticated;

-- 3) MASKE İŞLEVLERİ ---------------------------------------------------------------------------------------------------------------
-- Kalemde fiyat yok + `gizliAlanlar` ["fiyat", …]: istemci `siparisFiyatGizliMi` bunu tanır (sıfıra çevirmez, "gizli" yazar).
create or replace function public.mg__teklif_maskele(v jsonb)
returns jsonb language plpgsql immutable set search_path = public as $$
declare r jsonb;
begin
  if jsonb_typeof(v) is distinct from 'object' then return v; end if;
  r := v - array['kayitKurlari', 'not', 'redSebebi'];
  if jsonb_typeof(v -> 'kalemler') = 'array' then
    r := jsonb_set(r, '{kalemler}', coalesce((
      select jsonb_agg((k - array['birimFiyat', 'fiyat', 'kdvOrani', 'tutar', 'toplam', 'indirim', 'not', 'notlar', 'ozelNot', 'kalemNotu'])
                       || jsonb_build_object('gizliAlanlar', jsonb_build_array('fiyat', 'kdv', 'not')) order by n)
        from jsonb_array_elements(v -> 'kalemler') with ordinality e(k, n) where jsonb_typeof(k) = 'object'), '[]'::jsonb));
  end if;
  return r || jsonb_build_object('gizliAlanlar', jsonb_build_array('fiyat', 'kdv', 'kur', 'not'));
end $$;

create or replace function public.mg__fatura_maskele(v jsonb)
returns jsonb language plpgsql immutable set search_path = public as $$
begin
  if jsonb_typeof(v) is distinct from 'object' then return v; end if;
  return (v - array['kur', 'not']) || jsonb_build_object('gizliAlanlar', jsonb_build_array('kur', 'not'));
end $$;

-- 4) OKUMA --------------------------------------------------------------------------------------------------------------------------
-- 4a) Satır kuralı: görmeyene tablodan doğrudan okuma da kapalı (fiş defteri deseni).
drop policy if exists lst_okuma on public.lst_kayit;
create policy lst_okuma on public.lst_kayit for select to authenticated
  using ((tablo <> 'fis_defteri' or public.mg_fis_defteri_tam())
     and (tablo <> 'teklifler' or public.mg_teklif_gorur())
     and (tablo <> 'faturalar' or public.mg_fatura_gorur()));

-- 4b) lst_belge: bayrak açıkken bu iki liste doğrudan okunmaz (sessiz boş liste yerine açık ret → istemci teklif_oku'ya geçer).
create or replace function public.lst_belge(p_tablo text)
returns jsonb language plpgsql stable set search_path = public as $$
begin
  -- M7b1-fk: fiş defteri tam görmeyen oturuma doğrudan dönmez. M7b3: teklif / fatura bayrak açıkken kimseye doğrudan dönmez.
  if p_tablo = 'fis_defteri' and not public.mg_fis_defteri_tam() then
    raise exception 'permission denied: fiş defteri mali alanları maskeli okunur (fis_defteri_oku)' using errcode = '42501';
  end if;
  if public.mg_teklif_dogrudan_kapali(p_tablo) then
    raise exception 'permission denied: % maskeli okunur (teklif_oku)', p_tablo using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(x.veri order by x.sira, x.id) from public.lst_kayit x where x.tablo = p_tablo and not x.iptal),
                  '[]'::jsonb);
end $$;

-- 4c) teklif_oku: [{id:'tekil', veri:[kayıtlar], imzalar:{kayitId: imza}}]. Görmeyene kayıt başına maske; imza = güncelleme damgası.
create or replace function public.teklif_oku(p_tablo text default 'teklifler')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare g boolean;
begin
  perform public.mg__oturum_denetle();
  if p_tablo not in ('teklifler', 'faturalar') then
    raise exception 'teklif_oku yalnız teklifler / faturalar içindir (%)', p_tablo using errcode = '22023';
  end if;
  g := case p_tablo when 'teklifler' then public.mg_teklif_gorur() else public.mg_fatura_gorur() end;
  return jsonb_build_array(jsonb_build_object('id', 'tekil',
    'veri', coalesce((select jsonb_agg(case when g then x.veri when p_tablo = 'teklifler' then public.mg__teklif_maskele(x.veri)
                                            else public.mg__fatura_maskele(x.veri) end order by x.sira, x.id)
                        from public.lst_kayit x where x.tablo = p_tablo and not x.iptal), '[]'::jsonb),
    'imzalar', coalesce((select jsonb_object_agg(x.id, (extract(epoch from x.guncelleme) * 1000000)::bigint::text)
                           from public.lst_kayit x where x.tablo = p_tablo and not x.iptal), '{}'::jsonb)));
end $$;
revoke all on function public.teklif_oku(text) from public, anon;
grant execute on function public.teklif_oku(text) to authenticated;

-- 4d) Silinen arşivi + çöp: aynı maskeyle (M7b2 sarmalayıcı deseni).
do $$ begin
  if to_regprocedure('public.arsiv_oku__m7b3(text, integer)') is null then alter function public.arsiv_oku(text, integer) rename to arsiv_oku__m7b3; end if;
  if to_regprocedure('public.cop_oku__m7b3()') is null then alter function public.cop_oku() rename to cop_oku__m7b3; end if;
  revoke all on function public.arsiv_oku__m7b3(text, integer) from public, anon, authenticated;
  revoke all on function public.cop_oku__m7b3() from public, anon, authenticated;
end $$;

create or replace function public.arsiv_oku(p_tablo text default null, p_sinir integer default 500)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v jsonb; t boolean; f boolean;
begin
  -- M7b3
  v := public.arsiv_oku__m7b3(p_tablo, p_sinir);
  if not public.mg__teklif_bayrak() then return v; end if;
  t := public.mg_teklif_gorur(); f := public.mg_fatura_gorur();
  return coalesce((select jsonb_agg(case
           when not t and x ->> 'tablo' = 'lst_kayit' and x -> 'veri' ->> 'tablo' = 'teklifler' and jsonb_typeof(x -> 'veri' -> 'veri') = 'object'
             then jsonb_set(x, '{veri,veri}', public.mg__teklif_maskele(x -> 'veri' -> 'veri'))
           when not f and x ->> 'tablo' = 'lst_kayit' and x -> 'veri' ->> 'tablo' = 'faturalar' and jsonb_typeof(x -> 'veri' -> 'veri') = 'object'
             then jsonb_set(x, '{veri,veri}', public.mg__fatura_maskele(x -> 'veri' -> 'veri'))
           else x end order by n) from jsonb_array_elements(v) with ordinality e(x, n)), '[]'::jsonb);
end $$;
revoke all on function public.arsiv_oku(text, integer) from public, anon;
grant execute on function public.arsiv_oku(text, integer) to authenticated;

create or replace function public.cop_oku()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v jsonb; t boolean; f boolean;
begin
  -- M7b3
  v := public.cop_oku__m7b3();
  if not public.mg__teklif_bayrak() then return v; end if;
  t := public.mg_teklif_gorur(); f := public.mg_fatura_gorur();
  return coalesce((select jsonb_agg(case
           when not t and x ->> 'tur' = 'teklif' and jsonb_typeof(x -> 'veri') = 'object'
             then jsonb_set(x, '{veri}', case when jsonb_typeof(x -> 'veri' -> 'veri') = 'object'
                                              then jsonb_set(x -> 'veri', '{veri}', public.mg__teklif_maskele(x -> 'veri' -> 'veri'))
                                              else public.mg__teklif_maskele(x -> 'veri') end)
           when not f and x ->> 'tur' = 'fatura' and jsonb_typeof(x -> 'veri') = 'object'
             then jsonb_set(x, '{veri}', case when jsonb_typeof(x -> 'veri' -> 'veri') = 'object'
                                              then jsonb_set(x -> 'veri', '{veri}', public.mg__fatura_maskele(x -> 'veri' -> 'veri'))
                                              else public.mg__fatura_maskele(x -> 'veri') end)
           else x end order by n) from jsonb_array_elements(v) with ordinality e(x, n)), '[]'::jsonb);
end $$;
revoke all on function public.cop_oku() from public, anon;
grant execute on function public.cop_oku() to authenticated;

-- 5) YAZMA — lst_yaz SARMALAYICISI -------------------------------------------------------------------------------------------------
do $$ begin
  if to_regprocedure('public.lst_yaz__m7b3(jsonb)') is null then alter function public.lst_yaz(jsonb) rename to lst_yaz__m7b3; end if;
  revoke all on function public.lst_yaz__m7b3(jsonb) from public, anon, authenticated;
end $$;

create or replace function public.lst_yaz(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  t text := p ->> 'tablo';
  v_id text;
  g boolean;
  r jsonb;
begin
  -- M7b3: görmeyen oturum teklif / fatura kaydının VAR OLANINI yazamaz / iptal edemez (bütün belge yazılır; maskeli kopya kaybettirirdi).
  if t in ('teklifler', 'faturalar') and public.mg__teklif_bayrak() and auth.jwt() is not null
     and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    g := case t when 'teklifler' then public.mg_teklif_gorur() else public.mg_fatura_gorur() end;
    if not g then
      select k.id into v_id from public.lst_kayit k
       where k.tablo = t and k.id in (select x ->> 'id' from jsonb_array_elements(public.stk_dizi(p -> 'kayitlar')) x
                                      union select jsonb_array_elements_text(public.stk_dizi(p -> 'iptal')))
       limit 1;
      if v_id is not null then
        raise exception 'Bu % kaydının tutarını görme yetkiniz yok; kayıt bu yoldan değiştirilemez (%). Hiçbir şey değişmedi.',
          case t when 'teklifler' then 'teklif' else 'fatura' end, v_id using errcode = 'KR168';
      end if;
    end if;
  end if;
  r := public.lst_yaz__m7b3(p);
  -- Yazılan tekliflerin yeni imzaları dönülür: istemci bir sonraki dönüşümde kendi yazmasından sonraki hâli bilir (bayat sayılmaz).
  if t = 'teklifler' and jsonb_typeof(r) = 'object' then
    r := r || jsonb_build_object('imzalar', coalesce((
      select jsonb_object_agg(k.id, (extract(epoch from k.guncelleme) * 1000000)::bigint::text)
        from public.lst_kayit k
       where k.tablo = 'teklifler' and not k.iptal and k.id in (select x ->> 'id' from jsonb_array_elements(public.stk_dizi(p -> 'kayitlar')) x)), '{}'::jsonb));
  end if;
  return r;
end $$;
revoke all on function public.lst_yaz(jsonb) from public, anon;
grant execute on function public.lst_yaz(jsonb) to authenticated;

-- 6) SUNUCUDAN GÜVENLİ DÖNÜŞÜM -----------------------------------------------------------------------------------------------------
-- M7b2 yazma kapısı, bu işlevin içinden gelen sipariş / kalem yazmasını denetlemez (fiyat sunucudaki kaynak belgeden gelir; çağıran
-- fiyatı görmese de siparişin kalemleri kaynak fiyatla yazılır). Çağrı yığıyla tanınır (uretim_planla ile aynı yöntem).
create or replace function public.mg__siparis_yazma_denetlenir()
returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_ctx text;
begin
  if not public.mg__siparis_bayrak() or auth.jwt() is null then return false; end if;
  get diagnostics v_ctx = pg_context;
  return v_ctx !~ 'function (public\.)?(uretim_planla|teklif_siparise_cevir)\(jsonb\)';
end $$;
revoke all on function public.mg__siparis_yazma_denetlenir() from public, anon, authenticated;

-- teklif_siparise_cevir(p): p = { teklif_id, imza, siparis_id, siparis_no, kalem_idler:[…miktarlı kalem sayısı kadar yeni kimlik],
--   tarih, olusturuldu, olusturan }. SİPARİŞİN BÜTÜN İÇERİĞİ (cari, kalemler, miktar, fiyat, KDV, kur, not) kaynak tekliften sunucuda
-- kurulur; istemciden yalnız yeni kimlikler / numara / tarih gelir. Tek işlem: ya sipariş + kalemler + teklif durumu birlikte, ya hiçbiri.
create or replace function public.teklif_siparise_cevir(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_tid text := p ->> 'teklif_id';
  v_imza text := p ->> 'imza';
  v_sid text := p ->> 'siparis_id';
  v_sno text := p ->> 'siparis_no';
  v_idler jsonb := public.stk_dizi(p -> 'kalem_idler');
  r public.lst_kayit%rowtype;
  t jsonb;
  k jsonb;
  i int := 0;
  v_say int;
  v_fiyat numeric;
  v_miktar numeric;
  v_kek jsonb;
  v_hek jsonb;
  v_simdi timestamptz := now();
  v_yeni_imza text;
  v_gor boolean;
begin
  perform public.mg__oturum_denetle();
  perform public.v2_yazma_acik('liste');
  perform public.stk_yetki(array['siparis'], 'kaydetme');
  if coalesce(v_tid, '') = '' or coalesce(v_imza, '') = '' or coalesce(v_sid, '') = '' or coalesce(v_sno, '') = '' then
    raise exception 'Dönüşüm isteğinde teklif, imza, sipariş kimliği ya da numarası eksik. Hiçbir şey değişmedi.' using errcode = '22023';
  end if;

  select * into r from public.lst_kayit where tablo = 'teklifler' and id = v_tid for update;
  if not found or r.iptal then
    raise exception 'Teklif bulunamadı (silinmiş olabilir). Hiçbir şey değişmedi.' using errcode = 'KR171';
  end if;
  -- Yanıtı kaybolan çağrının AYNI kimliklerle yeniden gönderimi: teklif zaten bu siparişe dönüşmüşse ikinci sipariş kurulmaz, var olan sonuç
  -- döner (tekrar = true). Başka bir sipariş kimliğiyle gelen ikinci dönüşüm aşağıda reddedilir.
  if r.veri ->> 'durum' = 'Siparişe dönüştü' and r.veri ->> 'siparisId' = v_sid and r.veri ->> 'siparisNo' = v_sno then
    return jsonb_build_object('teklif_id', v_tid, 'siparis_id', v_sid, 'siparis_no', v_sno,
      'kalem', (select count(*) from public.siparis_kalemleri where siparis_id = v_sid), 'tekrar', true,
      'imza', (extract(epoch from r.guncelleme) * 1000000)::bigint::text);
  end if;
  if (extract(epoch from r.guncelleme) * 1000000)::bigint::text is distinct from v_imza then
    raise exception 'Teklif, siz okuduktan sonra değişti; ekrandaki hâl bayat. Listeyi yenileyip kontrol ettikten sonra yeniden dönüştürün. Hiçbir şey değişmedi.'
      using errcode = 'KR169';
  end if;
  t := r.veri;
  -- Teklif notu / kalem notları görmeyen çağıran için maskelidir (fiyat içerebilir); sipariş notu herkese açık olduğundan bu notlar SİPARİŞE
  -- KOPYALANMAZ (teklifte kalır, görenler orada okur; sipariş `ek.teklifId` ile bağlı). Seçim — kaynak belge değişmez, veri kaybı yok.
  v_gor := public.mg_teklif_gorur();
  if t ->> 'durum' = 'Siparişe dönüştü' then
    raise exception 'Bu teklif zaten siparişe dönüştü. Hiçbir şey değişmedi.' using errcode = 'KR171';
  end if;
  if coalesce(t ->> 'cariId', '') = '' then
    raise exception 'Teklifin carisi yok. Hiçbir şey değişmedi.' using errcode = 'KR171';
  end if;
  if exists (select 1 from public.siparisler s where s.id::text = v_sid or s.siparis_no = v_sno) then
    raise exception 'Sipariş kimliği ya da numarası zaten var (%). Hiçbir şey değişmedi.', v_sno using errcode = 'KR171';
  end if;

  select count(*) into v_say from jsonb_array_elements(case when jsonb_typeof(t -> 'kalemler') = 'array' then t -> 'kalemler' else '[]'::jsonb end) x
   where coalesce(public.stk_sayi(x ->> 'miktar'), 0) > 0;
  if v_say = 0 then
    raise exception 'Teklifte miktarlı kalem yok. Hiçbir şey değişmedi.' using errcode = 'KR171';
  end if;
  if jsonb_array_length(v_idler) <> v_say then
    raise exception 'Kalem kimlikleri eksik: % kalem için % kimlik geldi. Hiçbir şey değişmedi.', v_say, jsonb_array_length(v_idler) using errcode = '22023';
  end if;

  -- Başlık: istemcinin 035 şeması ile aynı sütunlar; şema dışı alanlar `ek`e (belgeNo, sezon, teklif bağı, oluşturan).
  v_hek := jsonb_strip_nulls(jsonb_build_object('teklifId', v_tid, 'teklifNo', t -> 'teklifNo', 'olusturan', p -> 'olusturan',
             'belgeNo', nullif(t ->> 'belgeNo', ''), 'sezon', nullif(t ->> 'sezon', '')));
  insert into public.siparisler (id, siparis_no, tip, cari_id, tarih, teslim_tarihi, durum, musteri_kodu, defter_tercihi,
                                 kayit_para_birimi, kayit_kurlari, not_metni, olusturuldu, ek)
  values (v_sid, v_sno, 'Satış', t ->> 'cariId', coalesce(nullif(p ->> 'tarih', ''), to_char(v_simdi, 'YYYY-MM-DD')),
          nullif(t ->> 'teslimTarihi', ''), 'Bekliyor', nullif(t ->> 'musteriKodu', ''), coalesce(nullif(t ->> 'defterTercihi', ''), 'Genel'),
          nullif(t ->> 'kayitParaBirimi', ''), case when jsonb_typeof(t -> 'kayitKurlari') = 'object' then (t -> 'kayitKurlari')::text else '{}' end,
          case when v_gor then nullif(t ->> 'not', '') else null end, coalesce(p ->> 'olusturuldu', to_char(v_simdi, 'YYYY-MM-DD"T"HH24:MI:SS"Z"')), v_hek);

  for k in select x from jsonb_array_elements(t -> 'kalemler') x where coalesce(public.stk_sayi(x ->> 'miktar'), 0) > 0 loop
    v_miktar := public.stk_sayi(k ->> 'miktar');
    v_fiyat := public.stk_sayi(k ->> 'birimFiyat');
    if jsonb_typeof(k -> 'birimFiyat') not in ('number', 'string') or v_fiyat is null or v_fiyat < 0 then
      raise exception 'Teklif kaleminin fiyatı eksik ya da geçersiz (% · % · %). Fiyatsız sipariş oluşturulmaz. Hiçbir şey değişmedi.',
        coalesce(k ->> 'urunAd', '?'), coalesce(k ->> 'renk', '-'), coalesce(k ->> 'beden', '-') using errcode = 'KR170';
    end if;
    v_kek := k - array['id', 'urunId', 'urunAd', 'renk', 'beden', 'miktar', 'karsilanan', 'birimFiyat', 'paraBirimi', 'birim', 'planlama',
                       'ambalaj', 'rezervasyonlar', 'ek', 'siparisId', 'sira', 'surum', 'gizliAlanlar', 'fiyat']
             - case when v_gor then array[]::text[] else array['not', 'notlar', 'ozelNot', 'kalemNotu'] end;
    insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, fiyat, para_birimi, birim,
                                          planlama, ambalaj, rezervasyonlar, sira, ek)
    values (v_idler ->> i, v_sid, nullif(k ->> 'urunId', ''), k ->> 'urunAd', nullif(k ->> 'renk', ''), nullif(k ->> 'beden', ''), v_miktar, 0,
            v_fiyat, coalesce(nullif(k ->> 'paraBirimi', ''), 'TRY'), coalesce(nullif(k ->> 'birim', ''), 'çift'), null,
            case when jsonb_typeof(k -> 'ambalaj') = 'object' then k -> 'ambalaj' else null end, '[]'::jsonb, i,
            case when v_kek = '{}'::jsonb then null else v_kek end);
    i := i + 1;
  end loop;

  update public.lst_kayit
     set veri = veri || jsonb_build_object('durum', 'Siparişe dönüştü', 'siparisId', v_sid, 'siparisNo', v_sno,
                                           'durumZamani', to_char(v_simdi, 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
         guncelleme = v_simdi
   where tablo = 'teklifler' and id = v_tid;
  v_yeni_imza := (extract(epoch from v_simdi) * 1000000)::bigint::text;
  return jsonb_build_object('teklif_id', v_tid, 'siparis_id', v_sid, 'siparis_no', v_sno, 'kalem', i, 'imza', v_yeni_imza);
end $$;
revoke all on function public.teklif_siparise_cevir(jsonb) from public, anon;
grant execute on function public.teklif_siparise_cevir(jsonb) to authenticated;
