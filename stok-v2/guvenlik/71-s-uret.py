#!/usr/bin/env python3
# PAKET S üretici (28 Kasım): 71-s-uygula.sql / 71-s-geri-al.sql / 71-s-durum-salt-okur.sql / 71-s-doldur.sql (mevcut veriyi dönüştürme — AYRI ONAY).
# Sipariş kalemi, üretim ve stok rezervasyonunda renk / ölçü KİMLİĞİ sunucuda doğrulanır; istemci göndermediyse belirsizlik yoksa sunucu doldurur.
# Kimliklerin yeri (ad sütunları AYNEN kalır — geçiş ve geçmiş gösterimi için):
#   siparis_kalemleri : ek.renkId, ek.olcuId           (ek alanı eski istemcide de gidip gelir; şema değişmez)
#   uretim            : ek.renkId, ek.olcuIdleri {{beden adı: ölçü kimliği}}
#   stok_rezervasyonlari : renk_id, olcu_id SÜTUNLARI (bu tabloda ek alanı yok; iki boş geçilebilir sütun eklenir)
# Kural: tek do bloğu, yalnız düz `$$`.
import os, re
D = os.path.dirname(os.path.abspath(__file__))
def q(g): return "'" + g.strip("\n").replace("'", "''") + "'"
F = {
"s_bag": ("(p_tur text, p_urun text, p_id text, p_ad text)", "text", "stable", """
declare
  kad text; ktur text; kaktif boolean; tip text;
begin
  -- Bir renk / ölçü kimliğinin BU ürün ve BU ad için GEÇERLİ bağ olup olmadığı. Geçerliyse NULL, değilse "KOD|sebep" döner.
  -- Yalnız "üründe o adla tek varyant var" yetmez; hepsi aranır: kayıt var · adı satırdaki adla aynı · kayıt ETKİN · (ölçüde) grubu ürünün
  -- ölçü tipiyle (Beden / Boyut) aynı · (renkte) türü bilinen bir tür · kimlik ürünün VARYANTLARINDA geçiyor (ürün bağlantısı).
  if p_tur = 'renk' then select x.ad, x.tur, x.aktif into kad, ktur, kaktif from public.stk_renk x where x.id = p_id;
  else select x.ad, x.tur, x.aktif into kad, ktur, kaktif from public.stk_olcu x where x.id = p_id; end if;
  if kad is null then return 'KR070|kimlik (' || p_id || ') bulunamadı'; end if;
  if public.stk_nrm(kad) is distinct from public.stk_nrm(p_ad) then return 'KR071|ad "' || btrim(p_ad) || '" ama kimlik "' || kad || '" kaydını gösteriyor'; end if;
  if not kaktif then return 'KR074|"' || kad || '" kaydı pasif'; end if;
  if p_tur = 'renk' then
    if ktur not in ('renk', 'model', 'serbest') then return 'KR074|"' || kad || '" kaydının türü (' || ktur || ') renk olarak kullanılamaz'; end if;
    if not exists (select 1 from public.stk_varyant v where v.urun_id = p_urun and v.renk_id = p_id) then return 'KR073|"' || kad || '" bu ürünün varyantlarında yok'; end if;
  else
    select coalesce(nullif(btrim(u.olcu_tipi), ''), 'Beden') into tip from public.urunler u where u.id = p_urun;
    if tip in ('Beden', 'Boyut') and ktur in ('Beden', 'Boyut') and ktur <> tip then return 'KR072|ürünün ölçü tipi ' || tip || ' ama "' || kad || '" ölçüsü ' || ktur || ' grubunda'; end if;
    if not exists (select 1 from public.stk_varyant v where v.urun_id = p_urun and v.olcu_id = p_id) then return 'KR073|"' || kad || '" bu ürünün varyantlarında yok'; end if;
  end if;
  return null;
end
"""),
"s_coz": ("(p_tur text, p_urun text, p_ad text)", "text", "stable", """
declare
  n int; r text;
begin
  -- Kimliği verilmemiş adı kimliğe çevirir; tahmin yapmaz: ürünün KENDİ varyantlarında o adla TEK kayıt olmalı ve o kayıt s_bag
  -- denetiminden (ad, etkinlik, tür, Beden / Boyut, ürün bağlantısı) geçmeli. Aksi hâlde NULL (kimlik boş kalır, ad yerinde durur).
  if public.stk_yer_tutucu_mu(p_ad) or p_urun is null then return null; end if;
  if p_tur = 'renk' then
    select count(distinct v.renk_id), min(v.renk_id) into n, r from public.stk_varyant v join public.stk_renk x on x.id = v.renk_id where v.urun_id = p_urun and public.stk_nrm(x.ad) = public.stk_nrm(p_ad);
  else
    select count(distinct v.olcu_id), min(v.olcu_id) into n, r from public.stk_varyant v join public.stk_olcu x on x.id = v.olcu_id where v.urun_id = p_urun and public.stk_nrm(x.ad) = public.stk_nrm(p_ad);
  end if;
  if n = 1 and public.s_bag(p_tur, p_urun, r, p_ad) is null then return r; end if;
  return null;
end
"""),
"s_kimlik": ("(p_tur text, p_urun text, p_ad text, p_id text, p_eski_urun text, p_eski_ad text, p_eski_id text, p_iz jsonb, p_yer text)", "text", "stable", """
declare
  kid text := nullif(btrim(coalesce(p_id, '')), '');
  eid text := nullif(btrim(coalesce(p_eski_id, '')), '');
  ayni boolean := p_eski_urun is not null and p_urun is not distinct from p_eski_urun and public.stk_nrm(p_ad) is not distinct from public.stk_nrm(p_eski_ad);
  neden text;
begin
  -- Bir alanın (renk / ölçü) SON kimliği. İSTEMCİ SÜRÜMÜ ÖLÇÜT DEĞİLDİR; her yazmada aynı kural, saklanan bağ her zaman geçerlidir:
  --   · ad yer tutucu / boş → kimlik yok;
  --   · kimlik gönderilmemiş → ürün ve ad değişmediyse satırdaki kimlik kalır (kimlik silinemez), değiştiyse addan bulunur;
  --   · gönderilen kimlik satırın ŞİMDİKİ kimliği → ürün ve ad değişmediyse kalır; ÜRÜN ya da AD değiştiyse eski kimlik KORUNMAZ:
  --     yeni ürün / ad için geçerliyse kalır, değilse addan yeniden bulunur;
  --   · gönderilen kimlik bu satırın sunucuda kayıtlı ÖNCEKİ kimliklerinden biri (iz) → kimliği bilmeyen cihazın bayat kopyası: yok
  --     sayılır (yukarıdaki "gönderilmemiş" gibi). İz yalnız sunucunun kendi yazdığı kayıttan okunur; istemci uyduramaz;
  --   · başka her kimlik YENİ seçimdir → s_bag ile sıkı doğrulama; geçmezse hiçbiri seçilmez, kayıt reddedilir (KR070–KR074).
  if public.stk_yer_tutucu_mu(p_ad) then return null; end if;
  if kid is not null and kid is distinct from eid and jsonb_typeof(p_iz) = 'array' and p_iz ? kid then kid := null; end if;
  if kid is null then
    if ayni and eid is not null then return eid; end if;
    return public.s_coz(p_tur, p_urun, p_ad);
  end if;
  if kid is not distinct from eid then
    if ayni then return eid; end if;
    if public.s_bag(p_tur, p_urun, kid, p_ad) is null then return kid; end if;
    return public.s_coz(p_tur, p_urun, p_ad);
  end if;
  if auth.jwt() is null then return kid; end if;   -- yönetim bağlantısı (SQL Editor): elle düzeltme yolu, doğrulama yok
  neden := public.s_bag(p_tur, p_urun, kid, p_ad);
  if neden is not null then
    raise exception '%: % — % %; hiçbiri seçilmedi, hiçbir şey kaydedilmedi', split_part(neden, '|', 1), p_yer, case p_tur when 'renk' then 'renk:' else 'ölçü:' end, split_part(neden, '|', 2) using errcode = split_part(neden, '|', 1);
  end if;
  return kid;
end
"""),
"s_kimlik_koru": ("()", "trigger", "", """
declare
  o jsonb;   -- satırın ÖNCEKİ hâli (yoksa null)
  e jsonb; oe jsonb; rid text; oid_ text; b record; harita jsonb := '{}'::jsonb; eski jsonb; iz jsonb; yiz jsonb;
begin
  -- EKLE-YA-DA-GÜNCELLE (upsert) DE GÜNCELLEMEDİR: PostgreSQL önce BEFORE INSERT'i çalıştırır; aynı kimlikte satır varsa o "önceki hâl"dir.
  if tg_op = 'UPDATE' then o := to_jsonb(old);
  elsif tg_table_name = 'siparis_kalemleri' then select to_jsonb(x) into o from public.siparis_kalemleri x where x.id = new.id;
  elsif tg_table_name = 'uretim' then select to_jsonb(x) into o from public.uretim x where x.id = new.id;
  else select to_jsonb(x) into o from public.stok_rezervasyonlari x where x.id = new.id; end if;
  if tg_table_name = 'stok_rezervasyonlari' then   -- kimlikler sütunda; eski istemci bu sütunları hiç göndermez, bayat kopya olmaz (iz gerekmez)
    new.renk_id := public.s_kimlik('renk', new.urun_id::text, new.renk, new.renk_id, o ->> 'urun_id', o ->> 'renk', o ->> 'renk_id', null, 'rezervasyon');
    new.olcu_id := public.s_kimlik('olcu', new.urun_id::text, new.beden, new.olcu_id, o ->> 'urun_id', o ->> 'beden', o ->> 'olcu_id', null, 'rezervasyon');
    return new;
  end if;
  e := case when jsonb_typeof(new.ek) = 'object' then new.ek else '{}'::jsonb end;
  oe := case when jsonb_typeof(o -> 'ek') = 'object' then o -> 'ek' else '{}'::jsonb end;
  iz := case when jsonb_typeof(oe -> 'kimlikIzi') = 'object' then oe -> 'kimlikIzi' else '{}'::jsonb end;   -- yalnız ÖNCEKİ (sunucunun yazdığı) satırdan
  yiz := iz;
  if tg_table_name = 'siparis_kalemleri' then
    rid := public.s_kimlik('renk', new.urun_id::text, new.renk, e ->> 'renkId', o ->> 'urun_id', o ->> 'renk', oe ->> 'renkId', iz -> 'renk', 'sipariş kalemi');
    oid_ := public.s_kimlik('olcu', new.urun_id::text, new.beden, e ->> 'olcuId', o ->> 'urun_id', o ->> 'beden', oe ->> 'olcuId', iz -> 'olcu', 'sipariş kalemi');
    if coalesce(oe ->> 'olcuId', '') <> '' and oid_ is distinct from (oe ->> 'olcuId') then
      yiz := yiz || jsonb_build_object('olcu', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select distinct x from jsonb_array_elements_text(coalesce(iz -> 'olcu', '[]'::jsonb) || jsonb_build_array(oe ->> 'olcuId')) x limit 5) q));
    end if;
    e := (e - 'renkId' - 'olcuId') || case when rid is null then '{}'::jsonb else jsonb_build_object('renkId', rid) end || case when oid_ is null then '{}'::jsonb else jsonb_build_object('olcuId', oid_) end;
  else   -- uretim: tek renk; bedenler beden_miktarlari dizisinde, kimlikleri ek.olcuIdleri {beden adı: kimlik}
    rid := public.s_kimlik('renk', new.urun_id::text, new.renk, e ->> 'renkId', o ->> 'urun_id', o ->> 'renk', oe ->> 'renkId', iz -> 'renk', 'üretim');
    eski := case when jsonb_typeof(oe -> 'olcuIdleri') = 'object' then oe -> 'olcuIdleri' else '{}'::jsonb end;
    for b in select distinct x ->> 'beden' as ad from jsonb_array_elements(case when jsonb_typeof(new.beden_miktarlari) = 'array' then new.beden_miktarlari else '[]'::jsonb end) x
              where coalesce(x ->> 'beden', '') <> '' loop
      oid_ := public.s_kimlik('olcu', new.urun_id::text, b.ad, case when jsonb_typeof(e -> 'olcuIdleri') = 'object' then e -> 'olcuIdleri' ->> b.ad else null end,
                              case when eski ? b.ad then o ->> 'urun_id' else null end, b.ad, eski ->> b.ad, null, 'üretim');
      if oid_ is not null then harita := harita || jsonb_build_object(b.ad, oid_); end if;
    end loop;
    e := (e - 'renkId' - 'olcuIdleri') || case when rid is null then '{}'::jsonb else jsonb_build_object('renkId', rid) end || case when harita = '{}'::jsonb then '{}'::jsonb else jsonb_build_object('olcuIdleri', harita) end;
  end if;
  if coalesce(oe ->> 'renkId', '') <> '' and rid is distinct from (oe ->> 'renkId') then
    yiz := yiz || jsonb_build_object('renk', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select distinct x from jsonb_array_elements_text(coalesce(iz -> 'renk', '[]'::jsonb) || jsonb_build_array(oe ->> 'renkId')) x limit 5) q));
  end if;
  e := (e - 'kimlikIzi') || case when yiz = '{}'::jsonb then '{}'::jsonb else jsonb_build_object('kimlikIzi', yiz) end;   -- izi yalnız sunucu yazar
  if e is distinct from (case when jsonb_typeof(new.ek) = 'object' then new.ek else '{}'::jsonb end) then new.ek := e; end if;
  return new;
end
"""),
}
# Tetikleyici adı "tanim_kimlik_koru": B1'in tanim_ad_guncelle tetikleyicisinden SONRA çalışsın (ad önce güncel yazıma çevrilir, kimlik ona göre bulunur).
TET = [("siparis_kalemleri", "before insert or update of urun_id, renk, beden, ek"), ("uretim", "before insert or update of urun_id, renk, beden_miktarlari, ek"),
       ("stok_rezervasyonlari", "before insert or update of urun_id, renk, beden, renk_id, olcu_id")]
BASLIK = """-- =====================================================================================================================
--  71-s-%s.sql — ÜRETİLDİ (stok-v2/guvenlik/71-s-uret.py; ELLE DÜZENLENMEZ).
--  PAKET S — %s
--  SQL Editor: dosyanın TAMAMINI yapıştırıp bir kez Run. İlk ifade (do bloğu) ya bütünüyle uygulanır ya hiç; ikinci ifade salt okur.
-- =====================================================================================================================
"""
OZET = """  select 'sipariş kalemi' as tablo, 'renk' as alan, count(*) filter (where not public.stk_yer_tutucu_mu(k.renk)) as adli, count(*) filter (where not public.stk_yer_tutucu_mu(k.renk) and coalesce(k.ek ->> 'renkId', '') <> '') as kimlikli,
         count(*) filter (where not public.stk_yer_tutucu_mu(k.renk) and coalesce(k.ek ->> 'renkId', '') = '' and public.s_coz('renk', k.urun_id::text, k.renk) is not null) as doldurulabilir,
         count(*) filter (where coalesce(k.ek ->> 'renkId', '') <> '' and not exists (select 1 from public.stk_renk r where r.id = k.ek ->> 'renkId' and public.stk_nrm(r.ad) = public.stk_nrm(k.renk))) as celiskili from public.siparis_kalemleri k
  union all select 'sipariş kalemi', 'ölçü', count(*) filter (where not public.stk_yer_tutucu_mu(k.beden)), count(*) filter (where not public.stk_yer_tutucu_mu(k.beden) and coalesce(k.ek ->> 'olcuId', '') <> ''),
         count(*) filter (where not public.stk_yer_tutucu_mu(k.beden) and coalesce(k.ek ->> 'olcuId', '') = '' and public.s_coz('olcu', k.urun_id::text, k.beden) is not null),
         count(*) filter (where coalesce(k.ek ->> 'olcuId', '') <> '' and not exists (select 1 from public.stk_olcu r where r.id = k.ek ->> 'olcuId' and public.stk_nrm(r.ad) = public.stk_nrm(k.beden))) from public.siparis_kalemleri k
  union all select 'üretim', 'renk', count(*) filter (where not public.stk_yer_tutucu_mu(u.renk)), count(*) filter (where not public.stk_yer_tutucu_mu(u.renk) and coalesce(u.ek ->> 'renkId', '') <> ''),
         count(*) filter (where not public.stk_yer_tutucu_mu(u.renk) and coalesce(u.ek ->> 'renkId', '') = '' and public.s_coz('renk', u.urun_id::text, u.renk) is not null),
         count(*) filter (where coalesce(u.ek ->> 'renkId', '') <> '' and not exists (select 1 from public.stk_renk r where r.id = u.ek ->> 'renkId' and public.stk_nrm(r.ad) = public.stk_nrm(u.renk))) from public.uretim u
  union all select 'üretim', 'ölçü (beden başına)', count(*), count(*) filter (where coalesce(u.ek -> 'olcuIdleri' ->> (x ->> 'beden'), '') <> ''),
         count(*) filter (where coalesce(u.ek -> 'olcuIdleri' ->> (x ->> 'beden'), '') = '' and public.s_coz('olcu', u.urun_id::text, x ->> 'beden') is not null),
         count(*) filter (where coalesce(u.ek -> 'olcuIdleri' ->> (x ->> 'beden'), '') <> '' and not exists (select 1 from public.stk_olcu r where r.id = u.ek -> 'olcuIdleri' ->> (x ->> 'beden') and public.stk_nrm(r.ad) = public.stk_nrm(x ->> 'beden')))
    from public.uretim u, jsonb_array_elements(case when jsonb_typeof(u.beden_miktarlari) = 'array' then u.beden_miktarlari else '[]'::jsonb end) x where not public.stk_yer_tutucu_mu(x ->> 'beden')"""
REZ = """
  union all select 'rezervasyon', 'renk', count(*) filter (where not public.stk_yer_tutucu_mu(z.renk)), count(*) filter (where not public.stk_yer_tutucu_mu(z.renk) and z.renk_id is not null),
         count(*) filter (where not public.stk_yer_tutucu_mu(z.renk) and z.renk_id is null and public.s_coz('renk', z.urun_id::text, z.renk) is not null),
         count(*) filter (where z.renk_id is not null and not exists (select 1 from public.stk_renk r where r.id = z.renk_id and public.stk_nrm(r.ad) = public.stk_nrm(z.renk))) from public.stok_rezervasyonlari z
  union all select 'rezervasyon', 'ölçü', count(*) filter (where not public.stk_yer_tutucu_mu(z.beden)), count(*) filter (where not public.stk_yer_tutucu_mu(z.beden) and z.olcu_id is not null),
         count(*) filter (where not public.stk_yer_tutucu_mu(z.beden) and z.olcu_id is null and public.s_coz('olcu', z.urun_id::text, z.beden) is not null),
         count(*) filter (where z.olcu_id is not null and not exists (select 1 from public.stk_olcu r where r.id = z.olcu_id and public.stk_nrm(r.ad) = public.stk_nrm(z.beden))) from public.stok_rezervasyonlari z"""
DURUM = f"""with o as (
{OZET}{REZ}
)
select 0 as no, 'Paket S' as tablo, 'kurulum' as alan, (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('s_bag', 's_coz', 's_kimlik', 's_kimlik_koru'))::text || ' fonksiyon · '
       || (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'tanim_kimlik_koru')::text || ' tetikleyici' as durum,
       case when (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('s_bag', 's_coz', 's_kimlik', 's_kimlik_koru')) = 4
             and (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'tanim_kimlik_koru') = 3 then 'KURULU' else 'EKSİK' end as sonuc
union all select row_number() over ()::int, o.tablo, o.alan, 'adı olan ' || o.adli || ' · kimlikli ' || o.kimlikli || ' · doldurulabilir ' || o.doldurulabilir || ' · belirsiz (boş kalır) ' || (o.adli - o.kimlikli - o.doldurulabilir) || ' · ad–kimlik çelişkili ' || o.celiskili,
       case when o.celiskili > 0 then 'ÇELİŞKİ VAR' when o.adli = o.kimlikli then 'tamamı kimlikli' else 'eksik var' end from o
-- VARYANT GÖRÜNÜMLERİ: kimlik sütunları SONDA mı, eski altı sütun yerinde mi, yetkiler kurulum öncesindeki gibi mi (yalnız oturum açmış kullanıcı okur; görünüm çağıranın yetkisiyle çalışır).
union all select 100 + row_number() over (order by g.ad)::int, 'görünüm ' || g.ad, 'kimlik sütunları',
       'sütunlar: ' || coalesce((select string_agg(c.column_name, ', ' order by c.ordinal_position) from information_schema.columns c where c.table_schema = 'public' and c.table_name = g.ad), 'GÖRÜNÜM YOK'),
       case when (select string_agg(c.column_name, ',' order by c.ordinal_position) from information_schema.columns c where c.table_schema = 'public' and c.table_name = g.ad)
                 = 'urun_id,renk,renk_id,beden,miktar,min_stok,olcu_id,renk_kimlik,varyant_id,kimlik_sayisi' then 'TAMAM' else 'BEKLENEN DEĞİL' end
  from (values ('varyantlar'), ('stk_eski_varyantlar_g')) g(ad)
union all select 110 + row_number() over (order by g.ad)::int, 'görünüm ' || g.ad, 'yetkiler',
       'authenticated okur: ' || has_table_privilege('authenticated', 'public.' || g.ad, 'select')::text || ' · anon okur: ' || has_table_privilege('anon', 'public.' || g.ad, 'select')::text
       || ' · çağıranın yetkisiyle: ' || coalesce((select (c.reloptions @> array['security_invoker=true'])::text from pg_class c where c.oid = to_regclass('public.' || g.ad)), 'false'),
       case when has_table_privilege('authenticated', 'public.' || g.ad, 'select') and not has_table_privilege('anon', 'public.' || g.ad, 'select')
             and coalesce((select c.reloptions @> array['security_invoker=true'] from pg_class c where c.oid = to_regclass('public.' || g.ad)), false) then 'TAMAM' else 'BEKLENEN DEĞİL' end
  from (values ('varyantlar'), ('stk_eski_varyantlar_g')) g(ad)
union all select 120, 'doğrulama fonksiyonları', 'yetkiler', 'anon / authenticated doğrudan çalıştırabilir mi: ' || (select coalesce(bool_or(has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute')), false)::text
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('s_bag', 's_coz', 's_kimlik', 's_kimlik_koru')),
       case when (select coalesce(bool_or(has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute')), false)
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('s_bag', 's_coz', 's_kimlik', 's_kimlik_koru')) then 'AÇIK — beklenen değil' else 'TAMAM' end
union all select 121, 'görünümden okunan kimlik', 'tutarlılık', 'kimlikli satır ' || (select count(*) from public.varyantlar where varyant_id is not null)::text || ' · aynı adla birden çok varyant (kimlik boş verilir) ' || (select count(*) from public.varyantlar where kimlik_sayisi > 1)::text
       || ' · varyant tablosuyla uyuşmayan ' || (select count(*) from public.varyantlar g join public.stk_varyant v on v.id = g.varyant_id where v.urun_id is distinct from g.urun_id or v.renk_id is distinct from g.renk_kimlik or v.olcu_id is distinct from g.olcu_id)::text,
       case when (select count(*) from public.varyantlar g join public.stk_varyant v on v.id = g.varyant_id where v.urun_id is distinct from g.urun_id or v.renk_id is distinct from g.renk_kimlik or v.olcu_id is distinct from g.olcu_id) = 0 then 'TAMAM' else 'UYUŞMAZLIK' end
order by 1;
"""
KAPI = "  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then\n    raise exception 'Paket S postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;\n  end if;\n"
def uygula():
    s = BASLIK % ("uygula", "sipariş kalemi, üretim ve rezervasyonda renk / ölçü kimliği sunucuda doğrulanır; gönderilmemişse belirsizlik yoksa doldurulur.\n--  Ad sütunlarına DOKUNMAZ. MEVCUT SATIRLARI DÖNÜŞTÜRMEZ (o iş ayrı dosya, ayrı onay: 71-s-doldur.sql); yalnız bundan sonra yazılan satırlara bakar.")
    s += "do $$\ndeclare\n  tanim text;\nbegin\n" + KAPI
    s += "  if to_regprocedure('public.stk_varyant_coz(text,text,text,text,text)') is null or to_regprocedure('public.stk_yer_tutucu_mu(text)') is null or to_regprocedure('public.stk_nrm(text)') is null\n     or (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'v_ikiz_varyant_koru') <> 1 then\n    raise exception 'Paket S önkoşulu eksik (Paket Ö ve Paket V kurulu olmalı). Hiçbir şey değişmedi.';\n  end if;\n"
    s += "  alter table public.stok_rezervasyonlari add column if not exists renk_id text;\n  alter table public.stok_rezervasyonlari add column if not exists olcu_id text;\n"
    for ad, (arg, don, oyn, govde) in F.items():
        s += f"  create or replace function public.{ad}{arg} returns {don} language plpgsql {oyn} security definer set search_path = public as {q(govde)};\n"
        s += f"  revoke all on function public.{ad}{arg} from public, anon, authenticated;\n"
    for tablo, zaman in TET:
        s += f"  drop trigger if exists tanim_kimlik_koru on public.{tablo};\n  create trigger tanim_kimlik_koru {zaman} on public.{tablo} for each row execute function public.s_kimlik_koru();\n"
    # İSTEMCİNİN OKUDUĞU VARYANT GÖRÜNÜMÜNE KİMLİK SÜTUNLARI (yalnız SONA eklenir; mevcut sütunlar ve eski istemci aynen çalışır):
    #   olcu_id · renk_kimlik (her türden rengin kimliği; mevcut renk_id yalnız düz renkte dolu) · varyant_id · kimlik_sayisi.
    # Görünüm adla gruplar; aynı adla birden çok varyant varsa (kimlik_sayisi > 1) kimlikler BOŞ verilir — istemci tahmin etmesin.
    s += "  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'varyantlar' and column_name = 'varyant_id') then\n"
    s += "    tanim := pg_get_viewdef('public.stk_eski_varyantlar_g'::regclass, true);\n"
    s += "    if position('max(s.min_stok) AS min_stok' in tanim) = 0 or position('GROUP BY' in tanim) = 0 then\n      raise exception 'stk_eski_varyantlar_g görünümü beklenen biçimde değil. Hiçbir şey değişmedi — sonucu gönderin.';\n    end if;\n"
    s += "    tanim := replace(tanim, 'max(s.min_stok) AS min_stok', 'max(s.min_stok) AS min_stok, CASE WHEN count(*) = 1 THEN max(s.olcu_id) END AS olcu_id, CASE WHEN count(*) = 1 THEN max(s.renk_id) END AS renk_kimlik, CASE WHEN count(*) = 1 THEN max(s.varyant_id) END AS varyant_id, count(*)::integer AS kimlik_sayisi');\n"
    s += "    execute 'create or replace view public.stk_eski_varyantlar_g with (security_invoker = true) as ' || rtrim(btrim(tanim), ';');\n"
    s += "    execute 'create or replace view public.varyantlar with (security_invoker = true) as select urun_id, renk, renk_id, beden, miktar, min_stok, olcu_id, renk_kimlik, varyant_id, kimlik_sayisi from public.stk_eski_varyantlar_g';\n  end if;\n"
    return s + "end $$;\n" + DURUM
def geri():
    s = BASLIK % ("geri-al", "GERİ ALMA (AYRI ONAYLA): yalnız tetikleyiciler ve fonksiyonlar kalkar (doğrulama ve doldurma durur).\n--  KİMLİK BAĞLARI SİLİNMEZ: rezervasyondaki renk_id / olcu_id sütunları ve içerikleri, sipariş kalemi ve üretimde ek alanındaki kimlikler\n--  ve varyant görünümüne eklenen kimlik sütunları YERİNDE KALIR. Ad sütunlarına ve diğer verilere dokunmaz.")
    s += "do $$\nbegin\n" + KAPI
    # BAĞIMLILIK (29 Kasım): Paket R kimlikli tüketimde üretim emrinin kimliğini arar; o kimliği bu paketin tetikleyicisi yazar. R kuruluyken
    # S kalkarsa yeni emirler kimliksiz açılır ve teslimleri KR088 ile durur. Önce R geri alınır.
    s += "  if to_regprocedure('public.rct_varyant_coz(jsonb)') is not null or exists (select 1 from pg_trigger g where not g.tgisinternal and g.tgname = 'rct_recete_koru') then\n    raise exception 'Paket R (reçete) kurulu: Paket S ondan önce geri alınamaz — Paket R üretim emrinin kimliğini bu paketten bekler. Önce 78-r-geri-al.sql çalıştırılmalı. Hiçbir şey değişmedi.';\n  end if;\n"
    for tablo, zaman in TET: s += f"  drop trigger if exists tanim_kimlik_koru on public.{tablo};\n"
    for ad, (arg, don, oyn, govde) in reversed(list(F.items())): s += f"  drop function if exists public.{ad}{arg};\n"
    for eski in ("s_eski_istemci()", "s_renk_coz(text,text)", "s_olcu_coz(text,text)"): s += f"  drop function if exists public.{eski};\n"
    return s + "end $$;\nselect 'Paket S' as paket, case when to_regprocedure('public.s_kimlik_koru()') is null and not exists (select 1 from pg_trigger g where not g.tgisinternal and g.tgname = 'tanim_kimlik_koru') then 'KURULU DEĞİL (kimlik bağları yerinde)' else 'YARIM — sonucu gönder' end as durum,\n       (select count(*) from public.stok_rezervasyonlari z where z.renk_id is not null or z.olcu_id is not null) as kimlikli_rezervasyon;\n"
def doldur():
    s = BASLIK % ("doldur", "MEVCUT VERİYİ DÖNÜŞTÜRME (AYRI ONAYLA): var olan sipariş kalemi, üretim ve rezervasyon satırlarında BOŞ kimlikler, belirsizlik yoksa doldurulur.\n--  Yalnız kimlik alanları yazılır; ad, miktar, fiyat ve diğer alanlar AYNI kalır (dosya bunu kendi içinde karşılaştırır, tutmazsa tamamı geri alınır).\n--  Belirsiz olanlar (aynı ada birden çok aday) BOŞ bırakılır; mevcut kimliklere ve ad–kimlik çelişkili satırlara dokunulmaz.")
    s += "do $$\ndeclare\n  a0 text; a1 text; n1 int; n2 int; n3 int;\nbegin\n" + KAPI
    s += "  if to_regprocedure('public.s_kimlik_koru()') is null then raise exception 'Paket S kurulu değil. Hiçbir şey değişmedi.'; end if;\n"
    ozet = "(select md5(coalesce((select string_agg(md5((to_jsonb(k) - 'ek')::text || (coalesce(k.ek, '{}'::jsonb) - 'renkId' - 'olcuId' - 'kimlikIzi')::text), '' order by k.id) from public.siparis_kalemleri k), '') || coalesce((select string_agg(md5((to_jsonb(u) - 'ek' - 'surum')::text || (coalesce(u.ek, '{}'::jsonb) - 'renkId' - 'olcuIdleri' - 'kimlikIzi')::text), '' order by u.id) from public.uretim u), '') || coalesce((select string_agg(md5((to_jsonb(z) - 'renk_id' - 'olcu_id' - 'surum')::text), '' order by z.id) from public.stok_rezervasyonlari z), '')))"
    s += f"  lock table public.siparis_kalemleri, public.uretim, public.stok_rezervasyonlari in share row exclusive mode;\n  a0 := {ozet};\n"
    s += "  -- Dokunma güncellemesi: tetikleyici boş kimlikleri doldurur. Jetonsuz bağlantıda doğrulama hatası verilmez; çelişkili satır olduğu gibi kalır.\n"
    s += "  update public.siparis_kalemleri k set urun_id = k.urun_id where (not public.stk_yer_tutucu_mu(k.renk) and coalesce(k.ek ->> 'renkId', '') = '') or (not public.stk_yer_tutucu_mu(k.beden) and coalesce(k.ek ->> 'olcuId', '') = '');\n  get diagnostics n1 = row_count;\n"
    s += "  update public.uretim u set urun_id = u.urun_id where (not public.stk_yer_tutucu_mu(u.renk) and coalesce(u.ek ->> 'renkId', '') = '') or jsonb_typeof(u.ek -> 'olcuIdleri') is distinct from 'object';\n  get diagnostics n2 = row_count;\n"
    s += "  update public.stok_rezervasyonlari z set renk_id = z.renk_id where (not public.stk_yer_tutucu_mu(z.renk) and z.renk_id is null) or (not public.stk_yer_tutucu_mu(z.beden) and z.olcu_id is null);\n  get diagnostics n3 = row_count;\n"
    s += f"  a1 := {ozet};\n  if a0 is distinct from a1 then raise exception 'Doğrulama tutmadı: kimlik dışındaki alanlar değişti. Tamamı geri alındı.'; end if;\n"
    s += "  raise notice 'Dokunulan satır: sipariş kalemi %, üretim %, rezervasyon %', n1, n2, n3;\n"
    return s + "end $$;\n" + DURUM
for ad, ic in (("71-s-uygula.sql", uygula()), ("71-s-geri-al.sql", geri()), ("71-s-doldur.sql", doldur()), ("71-s-durum-salt-okur.sql", "-- PAKET S DURUMU — SALT OKUR. Hiçbir şey yazmaz. (Paket S kurulu değilken çalışmaz: sayım fonksiyonlarını kullanır.)\n" + DURUM)):
    assert len(re.findall(r"\$", ic)) in (0, 4), (ad, "dolar")
    open(os.path.join(D, ad), "w", encoding="utf8", newline="\n").write(ic); print(ad, len(ic), "bayt")
