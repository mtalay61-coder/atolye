#!/usr/bin/env python3
# PAKET Y ÜRETİCİSİ — STOK YAZMA YOLLARINDA KİMLİK DOĞRULAMASI (28 Kasım). Çıktı: 73-y-uygula.sql · 73-y-geri-al.sql · 73-y-durum-salt-okur.sql
# Kullanıcı: "Mevcut varyant seçildiyse sunucu varyant ID'sini esas alıp ürün, renk, ölçü ve etkinlik bağlarını doğrulasın. Çelişen yük
# reddedilsin. İlk varyant açılışında ürün ID + renk ID + ölçü ID kullanılsın; eşzamanlı iki giriş ikiz oluşturamasın. stk_yaz dahil bu
# akışın bütün yazma yolları aynı kimlik doğrulamasından geçsin."
# Yöntem: stok satırını varyanta çeviren TEK fonksiyon (stk_varyant_coz_k) eklenir; fiş kesici (stk_fis_kaydet), köprü (stk_yaz) ve varyant
# açma (stk_varyant_ac) içindeki dört çağrı bu fonksiyona çevrilir. Kimlik taşımayan (yalnız adla gelen) satır BUGÜNKÜ kuraldan geçer
# (Paket Ö + V) — eski istemci aynen çalışır. Sürüm başlığı ölçüt değildir: kural yükün içeriğine bakar.
import os, re
D = os.path.dirname(os.path.abspath(__file__))
def q(g): return "'" + g.strip("\n").replace("'", "''") + "'"
GOVDE = r"""
declare
  urun text := s ->> 'urunId';
  vid text := nullif(btrim(coalesce(s ->> 'varyantId', '')), '');
  rid text := nullif(btrim(coalesce(s ->> 'renkId', '')), '');
  oid_ text := nullif(btrim(coalesce(s ->> 'olcuId', '')), '');
  rad text := s ->> 'renk';
  oad text := coalesce(s ->> 'olcu', s ->> 'beden');
  mik numeric;
  uad text; tip text;
  r_ad text; r_aktif boolean; o_ad text; o_tur text; o_aktif boolean;
  v_urun text; v_renk text; v_olcu text; v_aktif boolean; v_yeni boolean;
  sonuc text;
begin
  -- YER TUTUCU ADLI KAYIT KİMLİK DEĞİLDİR (29 Kasım — canlıda adı "Standart" olan bir renk kaydı var ve 90 reçete satırı onun kimliğini
  -- taşıyor; o kimlik gönderilirse renksiz varyantın yanında "Standart" kaydına bağlı YENİ varyant açılıyordu). Gönderilen renk / ölçü
  -- kimliği adı yer tutucu ("Standart" / boş) olan bir kaydı gösteriyorsa ve satırın adı da yer tutucuysa (ya da boşsa) kimlik YOK
  -- SAYILIR: satır renksiz / ölçüsüzdür (bugünkü adlı yolun sonucu). Satırın adı başka bir şeyse aşağıda ad–kimlik çelişkisi (KR071).
  -- Bu, GEÇERLİ kimlikle birlikte boş ad gönderilmesinden farklıdır: orada kayıt gerçek bir renktir ve kimlik aynen kullanılır.
  if rid is not null and public.stk_yer_tutucu_mu(rad) and exists (select 1 from public.stk_renk r where r.id = rid and public.stk_yer_tutucu_mu(r.ad)) then rid := null; end if;
  if oid_ is not null and public.stk_yer_tutucu_mu(oad) and exists (select 1 from public.stk_olcu o where o.id = oid_ and public.stk_yer_tutucu_mu(o.ad)) then oid_ := null; end if;
  -- Kimlik taşımayan satır: bugünkü kural (ad → ürünün varyantı / grubu; Paket Ö ve V korumaları) aynen.
  if vid is null and rid is null and oid_ is null then
    return public.stk_varyant_coz(urun, null, rad, null, oad);
  end if;
  begin mik := (s ->> 'miktar')::numeric; exception when others then mik := null; end;
  select ad, coalesce(nullif(btrim(olcu_tipi), ''), 'Beden') into uad, tip from public.urunler where id = urun;
  if not found then raise exception 'Ürün bulunamadı: %', urun using errcode = 'P0002'; end if;
  -- 1) VERİLEN HER KİMLİK VAR OLMALI; ad da verilmişse kimliğin adıyla uyuşmalı. Eskiden bilinmeyen kimlik sessizce ada düşüyordu.
  if rid is not null then
    select ad, aktif into r_ad, r_aktif from public.stk_renk where id = rid;
    if not found then raise exception 'KR070: Gönderilen renk kimliği (%) kayıtlı değil — hiçbir şey kaydedilmedi. Sayfayı yenileyip yeniden deneyin.', rid using errcode = 'KR070'; end if;
    if not public.stk_yer_tutucu_mu(rad) and public.stk_nrm(r_ad) is distinct from public.stk_nrm(rad) then
      raise exception 'KR071: Renk adı "%" ile gönderilen kimliğin adı "%" uyuşmuyor — hiçbir şey kaydedilmedi. Sayfayı yenileyip yeniden deneyin.', btrim(rad), r_ad using errcode = 'KR071'; end if;
  end if;
  if oid_ is not null then
    select ad, tur, aktif into o_ad, o_tur, o_aktif from public.stk_olcu where id = oid_;
    if not found then raise exception 'KR070: Gönderilen ölçü kimliği (%) kayıtlı değil — hiçbir şey kaydedilmedi. Sayfayı yenileyip yeniden deneyin.', oid_ using errcode = 'KR070'; end if;
    if not public.stk_yer_tutucu_mu(oad) and public.stk_nrm(o_ad) is distinct from public.stk_nrm(oad) then
      raise exception 'KR071: Ölçü adı "%" ile gönderilen kimliğin adı "%" uyuşmuyor — hiçbir şey kaydedilmedi. Sayfayı yenileyip yeniden deneyin.', btrim(oad), o_ad using errcode = 'KR071'; end if;
    if tip in ('Beden', 'Boyut') and o_tur in ('Beden', 'Boyut') and o_tur <> tip then
      raise exception 'KR062: "%" ürününün ölçü tipi % ama gönderilen "%" ölçüsü % grubunda — hiçbir şey kaydedilmedi.', uad, tip, o_ad, o_tur using errcode = 'KR062'; end if;
  end if;
  -- 2) MEVCUT VARYANT SEÇİLMİŞ: varyant kimliği esastır; ürün, renk ve ölçü bağı yükle BİREBİR uyuşmalı.
  if vid is not null then
    select urun_id, renk_id, olcu_id, aktif into v_urun, v_renk, v_olcu, v_aktif from public.stk_varyant where id = vid;
    if not found then raise exception 'KR075: Seçilen varyant (%) kayıtlı değil — hiçbir şey kaydedilmedi. Sayfayı yenileyip yeniden deneyin.', vid using errcode = 'KR075'; end if;
    if v_urun is distinct from urun then raise exception 'KR075: Seçilen varyant "%" ürününe ait değil — hiçbir şey kaydedilmedi.', uad using errcode = 'KR075'; end if;
    if v_renk is distinct from rid or (rid is null and not public.stk_yer_tutucu_mu(rad)) then
      raise exception 'KR076: Seçilen varyantın rengi gönderilen renkle uyuşmuyor ("%" ürünü) — hiçbir şey kaydedilmedi. Sayfayı yenileyip yeniden deneyin.', uad using errcode = 'KR076'; end if;
    if v_olcu is distinct from oid_ or (oid_ is null and not public.stk_yer_tutucu_mu(oad)) then
      raise exception 'KR076: Seçilen varyantın ölçüsü gönderilen ölçüyle uyuşmuyor ("%" ürünü) — hiçbir şey kaydedilmedi. Sayfayı yenileyip yeniden deneyin.', uad using errcode = 'KR076'; end if;
    -- Etkinlik: pasif varyanta ya da pasif renk / ölçü kaydına GİRİŞ yapılmaz. Çıkış serbest: elde kalan stok düşülebilsin.
    if coalesce(mik, 0) > 0 and (not v_aktif or coalesce(r_aktif, true) = false or coalesce(o_aktif, true) = false) then
      raise exception 'KR074: "%" ürününde seçilen varyant ya da renk / ölçü kaydı pasif — pasif kayda giriş yapılmadı, hiçbir şey kaydedilmedi.', uad using errcode = 'KR074'; end if;
    return vid;
  end if;
  -- 3) VARYANT KİMLİĞİ YOK, RENK / ÖLÇÜ KİMLİĞİ VAR (ilk varyant ya da kimlik taşıyan satır): ürün + renk kimliği + ölçü kimliği.
  --    Eşzamanlı iki istek: stk_varyant_tekil dizini (ürün, renk kimliği, ölçü kimliği) ve Paket V kilidi tek varyant bırakır.
  sonuc := public.stk_varyant_coz(urun, rid, rad, oid_, oad);
  select (olusturma >= transaction_timestamp()) into v_yeni from public.stk_varyant where id = sonuc;
  -- Son güvence: hangi yoldan gelirse gelsin, adı yer tutucu olan renk / ölçü kaydına bağlı YENİ varyant açılmaz.
  if v_yeni and exists (select 1 from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
                         where v.id = sonuc and ((v.renk_id is not null and public.stk_yer_tutucu_mu(r.ad)) or (v.olcu_id is not null and public.stk_yer_tutucu_mu(o.ad)))) then
    raise exception 'KR077: "%" ürününde adı yer tutucu ("Standart") olan renk / ölçü kaydı kimlik olarak kullanılamaz — yeni varyant açılmadı, hiçbir şey kaydedilmedi.', uad using errcode = 'KR077'; end if;
  if v_yeni and (coalesce(r_aktif, true) = false or coalesce(o_aktif, true) = false) then
    raise exception 'KR074: "%" ürününde pasif renk / ölçü kaydıyla yeni varyant açılmadı — hiçbir şey kaydedilmedi.', uad using errcode = 'KR074'; end if;
  return sonuc;
end
"""
ESKI_S = "public.stk_varyant_coz(s ->> 'urunId', s ->> 'renkId', s ->> 'renk', s ->> 'olcuId', coalesce(s ->> 'olcu', s ->> 'beden'))"
ESKI_P = "public.stk_varyant_coz(p ->> 'urunId', p ->> 'renkId', p ->> 'renk', p ->> 'olcuId', coalesce(p ->> 'olcu', p ->> 'beden'))"
YAMA = [("stk_fis_kaydet(jsonb)", ESKI_S, "public.stk_varyant_coz_k(s)", 1), ("stk_yaz(jsonb)", ESKI_S, "public.stk_varyant_coz_k(s)", 2), ("stk_varyant_ac(jsonb)", ESKI_P, "public.stk_varyant_coz_k(p)", 1)]
BASLIK = """-- =====================================================================================================================
--  73-y-%s.sql — PAKET Y: STOK YAZMA YOLLARINDA KİMLİK DOĞRULAMASI (28 Kasım)
--  %s
--  Supabase SQL Editor'e TAMAMI yapıştırılır; tek blok, ya hep ya hiç. Beklenmeyen durumda hiçbir şey değişmez ve açık hata verir.
-- =====================================================================================================================
"""
DURUM = """select 1 as no, 'doğrulama fonksiyonu stk_varyant_coz_k' as kontrol, case when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null then 'yok' else 'var' end as durum
union all select 2, 'fiş kesici (stk_fis_kaydet) doğrulamadan geçiyor', (select case when position('stk_varyant_coz_k(s)' in prosrc) > 0 then 'evet' when position('rct_varyant_coz(s)' in prosrc) > 0 then 'evet (Paket R sarmalayıcısı üzerinden)' else 'hayır' end from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
union all select 3, 'köprü (stk_yaz) doğrulamadan geçiyor', (select case when (length(prosrc) - length(replace(prosrc, 'stk_varyant_coz_k(s)', ''))) / length('stk_varyant_coz_k(s)') = 2 then 'evet (2 yer)' when (length(prosrc) - length(replace(prosrc, 'rct_varyant_coz(s)', ''))) / length('rct_varyant_coz(s)') = 2 then 'evet (2 yer, Paket R sarmalayıcısı üzerinden)' else 'hayır' end from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
union all select 4, 'varyant açma (stk_varyant_ac) doğrulamadan geçiyor', (select case when position('stk_varyant_coz_k(p)' in prosrc) > 0 then 'evet' else 'hayır' end from pg_proc where oid = to_regprocedure('public.stk_varyant_ac(jsonb)'))
union all select 5, 'doğrulama fonksiyonu yalnız sunucu içinden çağrılır (anon / authenticated çalıştıramaz)', (select case when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null then '-' when has_function_privilege('anon', 'public.stk_varyant_coz_k(jsonb)', 'execute') or has_function_privilege('authenticated', 'public.stk_varyant_coz_k(jsonb)', 'execute') then 'HAYIR — açık' else 'evet' end)
union all select 6, 'aynı üründe aynı renk ve ölçü kimliğiyle ikinci varyantı engelleyen tekil dizin (stk_varyant_tekil)', (select case when count(*) = 1 then 'var' else 'YOK' end from pg_indexes where schemaname = 'public' and indexname = 'stk_varyant_tekil')
union all select 7, 'yer tutucu adlı renk / ölçü kaydı kimlik sayılmıyor (KR077 son güvence dahil)', (select case when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null then '-' when position('KR077' in prosrc) > 0 then 'evet' else 'HAYIR — eski sürüm' end from pg_proc where oid = to_regprocedure('public.stk_varyant_coz_k(jsonb)'))
union all select 99, 'GENEL', case when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is not null
    and (select position('stk_varyant_coz_k(s)' in prosrc) > 0 or position('rct_varyant_coz(s)' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
    and (select (length(prosrc) - length(replace(prosrc, 'stk_varyant_coz_k(s)', ''))) / length('stk_varyant_coz_k(s)') = 2 or (length(prosrc) - length(replace(prosrc, 'rct_varyant_coz(s)', ''))) / length('rct_varyant_coz(s)') = 2 from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
    and (select position('stk_varyant_coz_k(p)' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.stk_varyant_ac(jsonb)')) then 'KURULU'
  when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null
    and (select position('stk_varyant_coz_k' in prosrc) = 0 and position('rct_varyant_coz' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
    and (select position('stk_varyant_coz_k' in prosrc) = 0 and position('rct_varyant_coz' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
    and (select position('stk_varyant_coz_k' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_varyant_ac(jsonb)')) then 'KURULU DEĞİL' else 'YARIM — sonucu gönder' end
order by 1;
"""
KAPI = "  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then\n    raise exception 'Paket Y postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;\n  end if;\n"
def yama(geri):
    s = ""
    for fn, eski, yeni, adet in YAMA:
        a, b = (yeni, eski) if geri else (eski, yeni)
        s += f"  tanim := pg_get_functiondef(to_regprocedure('public.{fn}'));\n  n := (length(tanim) - length(replace(tanim, {q(a)}, ''))) / length({q(a)});\n"
        s += f"  if n = 0 and (length(tanim) - length(replace(tanim, {q(b)}, ''))) / length({q(b)}) = {adet} then\n    null;   -- zaten bu hâlde\n"
        s += f"  elsif n <> {adet} then\n    raise exception '{fn} beklenen biçimde değil (% yer, beklenen {adet}). Hiçbir şey değişmedi — sonucu gönderin.', n;\n"
        s += f"  else\n    execute replace(tanim, {q(a)}, {q(b)});\n  end if;\n"
    return s
def uygula():
    s = BASLIK % ("uygula", "Stok satırını varyanta çeviren tek doğrulama fonksiyonu eklenir; fiş kesici, köprü (stk_yaz) ve varyant açma ona bağlanır.\n--  VERİYE DOKUNMAZ: tablo, satır, görünüm ve yetki değişmez. Kimlik taşımayan (adla gelen) yazmalar bugünkü kuraldan geçer.")
    s += "do $$\ndeclare\n  tanim text; n int;\nbegin\n" + KAPI
    s += "  if to_regprocedure('public.stk_varyant_coz(text,text,text,text,text)') is null or to_regprocedure('public.stk_fis_kaydet(jsonb)') is null or to_regprocedure('public.stk_yaz(jsonb)') is null or to_regprocedure('public.stk_varyant_ac(jsonb)') is null\n     or (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'v_ikiz_varyant_koru') <> 1\n     or (select count(*) from pg_indexes where schemaname = 'public' and indexname = 'stk_varyant_tekil') <> 1\n     or (select position('KR062' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_varyant_coz(text,text,text,text,text)')) then\n    raise exception 'Paket Y önkoşulu eksik (Paket Ö ve Paket V kurulu, stk_varyant_tekil dizini yerinde olmalı). Hiçbir şey değişmedi.';\n  end if;\n"
    s += f"  create or replace function public.stk_varyant_coz_k(s jsonb) returns text language plpgsql volatile security definer set search_path = public as {q(GOVDE)};\n"
    s += "  revoke all on function public.stk_varyant_coz_k(jsonb) from public, anon, authenticated;\n"
    return s + yama(False) + "end $$;\n" + DURUM
def geri():
    s = BASLIK % ("geri-al", "GERİ ALMA (AYRI ONAYLA): üç yazma yolu önceki çağrıya döner, doğrulama fonksiyonu kalkar.\n--  VERİYE DOKUNMAZ: bu arada yazılan hareketler, varyantlar ve kimlik bağları yerinde kalır. Paket Ö ve V korumaları yerinde kalır.")
    s += "do $$\ndeclare\n  tanim text; n int;\nbegin\n" + KAPI
    s += "  if to_regprocedure('public.rct_varyant_coz(jsonb)') is not null then\n    raise exception 'Paket R (reçete) kurulu: önce o geri alınmalı (78-r-geri-al.sql). Hiçbir şey değişmedi.';\n  end if;\n"
    return s + yama(True) + "  drop function if exists public.stk_varyant_coz_k(jsonb);\nend $$;\n" + DURUM
for ad, ic in (("73-y-uygula.sql", uygula()), ("73-y-geri-al.sql", geri()), ("73-y-durum-salt-okur.sql", "-- PAKET Y DURUMU — SALT OKUR. Hiçbir şey yazmaz.\n" + DURUM)):
    assert len(re.findall(r"\$", ic)) in (0, 4), (ad, "dolar", len(re.findall(r"\$", ic)))
    open(os.path.join(D, ad), "w", encoding="utf8", newline="\n").write(ic); print(ad, len(ic), "bayt")
