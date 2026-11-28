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
ISTEMCI = "1.744.51"   # renk / ölçü kimliğini bilen ve gönderen ilk istemci sürümü
def q(g): return "'" + g.strip("\n").replace("'", "''") + "'"
F = {
"s_eski_istemci": ("()", "boolean", "stable", """
declare
  b jsonb; s text;
begin
  -- Kimlik alanlarını BİLMEYEN istemci: sürüm başlığı (x-atolye-surum) yok / biçimsiz ya da %s sürümünden eski. Böyle bir istemcinin
  -- satırla birlikte taşıdığı kimlikler YETKİLİ SAYILMAZ (ek alanını olduğu gibi geri gönderir; sunucunun düzelttiği kimliği bilmez).
  if auth.jwt() is null then return false; end if;
  begin b := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb; exception when others then b := '{}'::jsonb; end;
  s := b ->> 'x-atolye-surum';
  if coalesce(s, '') !~ '\\A[0-9]{1,5}\\.[0-9]{1,5}\\.[0-9]{1,5}\\Z' then return true; end if;
  return string_to_array(s, '.')::int[] < string_to_array('%s', '.')::int[];
end
""" % (ISTEMCI, ISTEMCI)),
"s_renk_coz": ("(p_urun text, p_ad text)", "text", "stable", """
declare
  n int; r text;
begin
  -- Kimliği verilmemiş renk adını BELİRSİZLİK YOKSA kimliğe çevirir; tahmin yapmaz. Önce ürünün KENDİ varyantları (o adla tek renk kaydı),
  -- yoksa bütün ETKİN renk kayıtları içinde o adın tek karşılığı. Birden çok aday varsa NULL döner (kimlik boş kalır, ad yerinde durur).
  if public.stk_yer_tutucu_mu(p_ad) then return null; end if;
  select count(distinct v.renk_id), min(v.renk_id) into n, r from public.stk_varyant v join public.stk_renk x on x.id = v.renk_id
   where v.urun_id = p_urun and public.stk_nrm(x.ad) = public.stk_nrm(p_ad);
  if n = 1 then return r; elsif n > 1 then return null; end if;
  select count(*), min(x.id) into n, r from public.stk_renk x where x.aktif and public.stk_nrm(x.ad) = public.stk_nrm(p_ad);
  if n = 1 then return r; end if;
  return null;
end
"""),
"s_olcu_coz": ("(p_urun text, p_ad text)", "text", "stable", """
declare
  n int; r text; tip text;
begin
  -- Ölçü: önce ürünün kendi varyantları; yoksa ürünün ölçü grubundaki (Beden / Boyut) o adın tek etkin kaydı. Yalnız ada göre seçim yapılmaz:
  -- grubu belli olmayan (Serbest) üründe ya da ad grupta tanımlı değilse NULL döner.
  if public.stk_yer_tutucu_mu(p_ad) then return null; end if;
  select count(distinct v.olcu_id), min(v.olcu_id) into n, r from public.stk_varyant v join public.stk_olcu x on x.id = v.olcu_id
   where v.urun_id = p_urun and public.stk_nrm(x.ad) = public.stk_nrm(p_ad);
  if n = 1 then return r; elsif n > 1 then return null; end if;
  select coalesce(nullif(btrim(u.olcu_tipi), ''), 'Beden') into tip from public.urunler u where u.id = p_urun;
  if tip is null or tip not in ('Beden', 'Boyut') then return null; end if;
  select count(*), min(x.id) into n, r from public.stk_olcu x where x.aktif and x.tur = tip and public.stk_nrm(x.ad) = public.stk_nrm(p_ad);
  if n = 1 then return r; end if;
  return null;
end
"""),
"s_kimlik": ("(p_tur text, p_urun text, p_ad text, p_id text, p_eski_ad text, p_eski_id text, p_yer text)", "text", "stable", """
declare
  kid text := nullif(btrim(coalesce(p_id, '')), '');
  eid text := nullif(btrim(coalesce(p_eski_id, '')), '');
  kad text; ktur text; tip text; jetonlu boolean := auth.jwt() is not null;
begin
  -- Bir alanın (renk ya da ölçü) SON kimliğini verir. Sıra:
  --   · ad yer tutucu / boş → kimlik yok;
  --   · kimlik verilmemiş → s_renk_coz / s_olcu_coz (belirsizlik yoksa dolar, varsa boş kalır);
  --   · kimlik ESKİ satırdakiyle aynı ama AD değişmiş → kimliği bilmeyen istemci eski kimliği taşıyor olabilir: kimlik yeni ada uyuyorsa
  --     kalır, uymuyorsa bayat sayılır ve addan yeniden bulunur (ret YOK — eski istemcinin renk / beden düzeltmesi engellenmez);
  --   · kimlik YENİ ya da değişmiş → sıkı doğrulama: kayıt var mı (KR070), adı satırdaki adla aynı mı (KR071), ölçüde grubu ürünün ölçü
  --     tipiyle uyuşuyor mu (KR072). Uymuyorsa hiçbiri seçilmez, kayıt reddedilir.
  if public.stk_yer_tutucu_mu(p_ad) then return null; end if;
  -- ESKİ İSTEMCİ: gönderdiği kimliğe bakılmaz. Ad değişmediyse satırdaki (sunucunun bildiği) kimlik korunur; ad değiştiyse ya da kimlik
  -- hiç yoksa addan bulunur. Böylece eski sürüm hiçbir durumda kimlik yüzünden reddedilmez ve doğru kimliği bozamaz.
  if public.s_eski_istemci() then
    if eid is not null and public.stk_nrm(p_ad) is not distinct from public.stk_nrm(p_eski_ad) then return eid; end if;
    return case p_tur when 'renk' then public.s_renk_coz(p_urun, p_ad) else public.s_olcu_coz(p_urun, p_ad) end;
  end if;
  if kid is null then
    if eid is not null and public.stk_nrm(p_ad) is not distinct from public.stk_nrm(p_eski_ad) then return eid; end if;   -- kimlik silinemez: ad aynıysa mevcut kimlik kalır
    return case p_tur when 'renk' then public.s_renk_coz(p_urun, p_ad) else public.s_olcu_coz(p_urun, p_ad) end;
  end if;
  if p_tur = 'renk' then select x.ad, x.tur into kad, ktur from public.stk_renk x where x.id = kid;
  else select x.ad, x.tur into kad, ktur from public.stk_olcu x where x.id = kid; end if;
  if kid is not distinct from eid and public.stk_nrm(p_ad) is distinct from public.stk_nrm(p_eski_ad) then
    if kad is not null and public.stk_nrm(kad) = public.stk_nrm(p_ad) then return kid; end if;
    return case p_tur when 'renk' then public.s_renk_coz(p_urun, p_ad) else public.s_olcu_coz(p_urun, p_ad) end;
  end if;
  if kid is not distinct from eid and public.stk_nrm(p_ad) is not distinct from public.stk_nrm(p_eski_ad) then return kid; end if;   -- satırın bu alanı değişmedi
  if not jetonlu then return kid; end if;   -- yönetim bağlantısı: doğrulama yok (elle düzeltme yolu)
  if kad is null then
    raise exception 'KR070: % — gönderilen % kimliği (%) bulunamadı; hiçbir şey kaydedilmedi', p_yer, case p_tur when 'renk' then 'renk' else 'ölçü' end, kid using errcode = 'KR070';
  end if;
  if public.stk_nrm(kad) is distinct from public.stk_nrm(p_ad) then
    raise exception 'KR071: % — % adı "%" ama gönderilen kimlik "%" kaydını gösteriyor; ikisinden biri sessizce seçilmedi, hiçbir şey kaydedilmedi', p_yer, case p_tur when 'renk' then 'renk' else 'ölçü' end, btrim(p_ad), kad using errcode = 'KR071';
  end if;
  if p_tur = 'olcu' then
    select coalesce(nullif(btrim(u.olcu_tipi), ''), 'Beden') into tip from public.urunler u where u.id = p_urun;
    if tip in ('Beden', 'Boyut') and ktur in ('Beden', 'Boyut') and ktur <> tip then
      raise exception 'KR072: % — ürünün ölçü tipi % ama gönderilen "%" ölçüsü % grubunda; hiçbir şey kaydedilmedi', p_yer, tip, kad, ktur using errcode = 'KR072';
    end if;
  end if;
  return kid;
end
"""),
"s_kimlik_koru": ("()", "trigger", "", """
declare
  o jsonb;   -- satırın ÖNCEKİ hâli (yoksa null)
  e jsonb; oe jsonb; rid text; oid_ text; b record; harita jsonb := '{}'::jsonb; eski jsonb;
begin
  -- EKLE-YA-DA-GÜNCELLE (upsert) DE GÜNCELLEMEDİR: alt_yaz ve istemcinin tablo yazması var olan satırı "insert … on conflict do update" ile
  -- yazar; PostgreSQL önce BEFORE INSERT'i çalıştırır (tg_op = INSERT). Aynı kimlikte satır varsa o "önceki hâl" sayılır — yoksa kimliği
  -- bilmeyen istemcinin renk / beden düzeltmesi "yeni kayıt, kimlik uymuyor" diye reddedilirdi (s-sunucu-sina S7).
  if tg_op = 'UPDATE' then o := to_jsonb(old);
  elsif tg_table_name = 'siparis_kalemleri' then select to_jsonb(x) into o from public.siparis_kalemleri x where x.id = new.id;
  elsif tg_table_name = 'uretim' then select to_jsonb(x) into o from public.uretim x where x.id = new.id;
  else select to_jsonb(x) into o from public.stok_rezervasyonlari x where x.id = new.id; end if;
  if tg_table_name = 'stok_rezervasyonlari' then
    new.renk_id := public.s_kimlik('renk', new.urun_id::text, new.renk, new.renk_id, o ->> 'renk', o ->> 'renk_id', 'rezervasyon');
    new.olcu_id := public.s_kimlik('olcu', new.urun_id::text, new.beden, new.olcu_id, o ->> 'beden', o ->> 'olcu_id', 'rezervasyon');
    return new;
  end if;
  e := case when jsonb_typeof(new.ek) = 'object' then new.ek else '{}'::jsonb end;
  oe := case when jsonb_typeof(o -> 'ek') = 'object' then o -> 'ek' else '{}'::jsonb end;
  if tg_table_name = 'siparis_kalemleri' then
    rid := public.s_kimlik('renk', new.urun_id::text, new.renk, e ->> 'renkId', o ->> 'renk', oe ->> 'renkId', 'sipariş kalemi');
    oid_ := public.s_kimlik('olcu', new.urun_id::text, new.beden, e ->> 'olcuId', o ->> 'beden', oe ->> 'olcuId', 'sipariş kalemi');
    e := (e - 'renkId' - 'olcuId') || case when rid is null then '{}'::jsonb else jsonb_build_object('renkId', rid) end || case when oid_ is null then '{}'::jsonb else jsonb_build_object('olcuId', oid_) end;
  else   -- uretim: tek renk; bedenler beden_miktarlari dizisinde, kimlikleri ek.olcuIdleri {beden adı: kimlik}
    rid := public.s_kimlik('renk', new.urun_id::text, new.renk, e ->> 'renkId', o ->> 'renk', oe ->> 'renkId', 'üretim');
    eski := case when jsonb_typeof(oe -> 'olcuIdleri') = 'object' then oe -> 'olcuIdleri' else '{}'::jsonb end;
    for b in select distinct x ->> 'beden' as ad from jsonb_array_elements(case when jsonb_typeof(new.beden_miktarlari) = 'array' then new.beden_miktarlari else '[]'::jsonb end) x
              where coalesce(x ->> 'beden', '') <> '' loop
      oid_ := public.s_kimlik('olcu', new.urun_id::text, b.ad, case when jsonb_typeof(e -> 'olcuIdleri') = 'object' then e -> 'olcuIdleri' ->> b.ad else null end,
                              case when eski ? b.ad then b.ad else null end, eski ->> b.ad, 'üretim');
      if oid_ is not null then harita := harita || jsonb_build_object(b.ad, oid_); end if;
    end loop;
    e := (e - 'renkId' - 'olcuIdleri') || case when rid is null then '{}'::jsonb else jsonb_build_object('renkId', rid) end || case when harita = '{}'::jsonb then '{}'::jsonb else jsonb_build_object('olcuIdleri', harita) end;
  end if;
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
         count(*) filter (where not public.stk_yer_tutucu_mu(k.renk) and coalesce(k.ek ->> 'renkId', '') = '' and public.s_renk_coz(k.urun_id::text, k.renk) is not null) as doldurulabilir,
         count(*) filter (where coalesce(k.ek ->> 'renkId', '') <> '' and not exists (select 1 from public.stk_renk r where r.id = k.ek ->> 'renkId' and public.stk_nrm(r.ad) = public.stk_nrm(k.renk))) as celiskili from public.siparis_kalemleri k
  union all select 'sipariş kalemi', 'ölçü', count(*) filter (where not public.stk_yer_tutucu_mu(k.beden)), count(*) filter (where not public.stk_yer_tutucu_mu(k.beden) and coalesce(k.ek ->> 'olcuId', '') <> ''),
         count(*) filter (where not public.stk_yer_tutucu_mu(k.beden) and coalesce(k.ek ->> 'olcuId', '') = '' and public.s_olcu_coz(k.urun_id::text, k.beden) is not null),
         count(*) filter (where coalesce(k.ek ->> 'olcuId', '') <> '' and not exists (select 1 from public.stk_olcu r where r.id = k.ek ->> 'olcuId' and public.stk_nrm(r.ad) = public.stk_nrm(k.beden))) from public.siparis_kalemleri k
  union all select 'üretim', 'renk', count(*) filter (where not public.stk_yer_tutucu_mu(u.renk)), count(*) filter (where not public.stk_yer_tutucu_mu(u.renk) and coalesce(u.ek ->> 'renkId', '') <> ''),
         count(*) filter (where not public.stk_yer_tutucu_mu(u.renk) and coalesce(u.ek ->> 'renkId', '') = '' and public.s_renk_coz(u.urun_id::text, u.renk) is not null),
         count(*) filter (where coalesce(u.ek ->> 'renkId', '') <> '' and not exists (select 1 from public.stk_renk r where r.id = u.ek ->> 'renkId' and public.stk_nrm(r.ad) = public.stk_nrm(u.renk))) from public.uretim u
  union all select 'üretim', 'ölçü (beden başına)', count(*), count(*) filter (where coalesce(u.ek -> 'olcuIdleri' ->> (x ->> 'beden'), '') <> ''),
         count(*) filter (where coalesce(u.ek -> 'olcuIdleri' ->> (x ->> 'beden'), '') = '' and public.s_olcu_coz(u.urun_id::text, x ->> 'beden') is not null),
         count(*) filter (where coalesce(u.ek -> 'olcuIdleri' ->> (x ->> 'beden'), '') <> '' and not exists (select 1 from public.stk_olcu r where r.id = u.ek -> 'olcuIdleri' ->> (x ->> 'beden') and public.stk_nrm(r.ad) = public.stk_nrm(x ->> 'beden')))
    from public.uretim u, jsonb_array_elements(case when jsonb_typeof(u.beden_miktarlari) = 'array' then u.beden_miktarlari else '[]'::jsonb end) x where not public.stk_yer_tutucu_mu(x ->> 'beden')"""
REZ = """
  union all select 'rezervasyon', 'renk', count(*) filter (where not public.stk_yer_tutucu_mu(z.renk)), count(*) filter (where not public.stk_yer_tutucu_mu(z.renk) and z.renk_id is not null),
         count(*) filter (where not public.stk_yer_tutucu_mu(z.renk) and z.renk_id is null and public.s_renk_coz(z.urun_id::text, z.renk) is not null),
         count(*) filter (where z.renk_id is not null and not exists (select 1 from public.stk_renk r where r.id = z.renk_id and public.stk_nrm(r.ad) = public.stk_nrm(z.renk))) from public.stok_rezervasyonlari z
  union all select 'rezervasyon', 'ölçü', count(*) filter (where not public.stk_yer_tutucu_mu(z.beden)), count(*) filter (where not public.stk_yer_tutucu_mu(z.beden) and z.olcu_id is not null),
         count(*) filter (where not public.stk_yer_tutucu_mu(z.beden) and z.olcu_id is null and public.s_olcu_coz(z.urun_id::text, z.beden) is not null),
         count(*) filter (where z.olcu_id is not null and not exists (select 1 from public.stk_olcu r where r.id = z.olcu_id and public.stk_nrm(r.ad) = public.stk_nrm(z.beden))) from public.stok_rezervasyonlari z"""
DURUM = f"""with o as (
{OZET}{REZ}
)
select 0 as no, 'Paket S' as tablo, 'kurulum' as alan, (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('s_eski_istemci', 's_renk_coz', 's_olcu_coz', 's_kimlik', 's_kimlik_koru'))::text || ' fonksiyon · '
       || (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'tanim_kimlik_koru')::text || ' tetikleyici' as durum,
       case when (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('s_eski_istemci', 's_renk_coz', 's_olcu_coz', 's_kimlik', 's_kimlik_koru')) = 5
             and (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'tanim_kimlik_koru') = 3 then 'KURULU' else 'EKSİK' end as sonuc
union all select row_number() over ()::int, o.tablo, o.alan, 'adı olan ' || o.adli || ' · kimlikli ' || o.kimlikli || ' · doldurulabilir ' || o.doldurulabilir || ' · belirsiz (boş kalır) ' || (o.adli - o.kimlikli - o.doldurulabilir) || ' · ad–kimlik çelişkili ' || o.celiskili,
       case when o.celiskili > 0 then 'ÇELİŞKİ VAR' when o.adli = o.kimlikli then 'tamamı kimlikli' else 'eksik var' end from o
order by 1;
"""
KAPI = "  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then\n    raise exception 'Paket S postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;\n  end if;\n"
def uygula():
    s = BASLIK % ("uygula", "sipariş kalemi, üretim ve rezervasyonda renk / ölçü kimliği sunucuda doğrulanır; gönderilmemişse belirsizlik yoksa doldurulur.\n--  Ad sütunlarına DOKUNMAZ. MEVCUT SATIRLARI DÖNÜŞTÜRMEZ (o iş ayrı dosya, ayrı onay: 71-s-doldur.sql); yalnız bundan sonra yazılan satırlara bakar.")
    s += "do $$\nbegin\n" + KAPI
    s += "  if to_regprocedure('public.stk_varyant_coz(text,text,text,text,text)') is null or to_regprocedure('public.stk_yer_tutucu_mu(text)') is null or to_regprocedure('public.stk_nrm(text)') is null\n     or (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'v_ikiz_varyant_koru') <> 1 then\n    raise exception 'Paket S önkoşulu eksik (Paket Ö ve Paket V kurulu olmalı). Hiçbir şey değişmedi.';\n  end if;\n"
    s += "  alter table public.stok_rezervasyonlari add column if not exists renk_id text;\n  alter table public.stok_rezervasyonlari add column if not exists olcu_id text;\n"
    for ad, (arg, don, oyn, govde) in F.items():
        s += f"  create or replace function public.{ad}{arg} returns {don} language plpgsql {oyn} security definer set search_path = public as {q(govde)};\n"
        s += f"  revoke all on function public.{ad}{arg} from public, anon, authenticated;\n"
    for tablo, zaman in TET:
        s += f"  drop trigger if exists tanim_kimlik_koru on public.{tablo};\n  create trigger tanim_kimlik_koru {zaman} on public.{tablo} for each row execute function public.s_kimlik_koru();\n"
    return s + "end $$;\n" + DURUM
def geri():
    s = BASLIK % ("geri-al", "GERİ ALMA (AYRI ONAYLA): tetikleyiciler, fonksiyonlar ve rezervasyondaki iki kimlik sütunu kalkar.\n--  Ad sütunlarına ve diğer verilere dokunmaz. Sipariş kalemi ve üretimde ek alanına yazılmış kimlikler YERİNDE KALIR (zararsız; ad esas alınır).")
    s += "do $$\nbegin\n" + KAPI
    for tablo, zaman in TET: s += f"  drop trigger if exists tanim_kimlik_koru on public.{tablo};\n"
    for ad, (arg, don, oyn, govde) in reversed(list(F.items())): s += f"  drop function if exists public.{ad}{arg};\n"
    s += "  alter table public.stok_rezervasyonlari drop column if exists renk_id;\n  alter table public.stok_rezervasyonlari drop column if exists olcu_id;\n"
    return s + "end $$;\nselect 'Paket S' as paket, case when to_regprocedure('public.s_kimlik_koru()') is null and not exists (select 1 from pg_trigger g where not g.tgisinternal and g.tgname = 'tanim_kimlik_koru') then 'KURULU DEĞİL' else 'YARIM — sonucu gönder' end as durum;\n"
def doldur():
    s = BASLIK % ("doldur", "MEVCUT VERİYİ DÖNÜŞTÜRME (AYRI ONAYLA): var olan sipariş kalemi, üretim ve rezervasyon satırlarında BOŞ kimlikler, belirsizlik yoksa doldurulur.\n--  Yalnız kimlik alanları yazılır; ad, miktar, fiyat ve diğer alanlar AYNI kalır (dosya bunu kendi içinde karşılaştırır, tutmazsa tamamı geri alınır).\n--  Belirsiz olanlar (aynı ada birden çok aday) BOŞ bırakılır; mevcut kimliklere ve ad–kimlik çelişkili satırlara dokunulmaz.")
    s += "do $$\ndeclare\n  a0 text; a1 text; n1 int; n2 int; n3 int;\nbegin\n" + KAPI
    s += "  if to_regprocedure('public.s_kimlik_koru()') is null then raise exception 'Paket S kurulu değil. Hiçbir şey değişmedi.'; end if;\n"
    ozet = "(select md5(coalesce((select string_agg(md5((to_jsonb(k) - 'ek')::text || (coalesce(k.ek, '{}'::jsonb) - 'renkId' - 'olcuId')::text), '' order by k.id) from public.siparis_kalemleri k), '') || coalesce((select string_agg(md5((to_jsonb(u) - 'ek' - 'surum')::text || (coalesce(u.ek, '{}'::jsonb) - 'renkId' - 'olcuIdleri')::text), '' order by u.id) from public.uretim u), '') || coalesce((select string_agg(md5((to_jsonb(z) - 'renk_id' - 'olcu_id' - 'surum')::text), '' order by z.id) from public.stok_rezervasyonlari z), '')))"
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
