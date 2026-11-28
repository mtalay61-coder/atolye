#!/usr/bin/env python3
# ÜÇ ADIM TEK İŞLEMDE üretici (28 Kasım): 69-uc-adim-uygula.sql / 69-uc-adim-geri-al.sql / 69-uc-adim-durum-salt-okur.sql.
# Paket Ö + 14 satırlık toplu onarım + Paket V TEK do bloğunda (tek veritabanı işlemi) çalışır: ya üçü birden uygulanır ya hiçbiri.
# Böylece adımlar arasında "Ö kurulu, onarım yapılmamış" gibi bir ara durum hiç oluşmaz; araya başka kayıt giremez.
# Gövdeler ayrı dosyalardan (62-o, 68-toplu-onarim, 59-v) AYNEN alınır — bu üretici onları yeniden yazmaz, yalnız sarar ve doğrular.
import os, re, importlib.util
D = os.path.dirname(os.path.abspath(__file__))
def yukle(ad):
    sp = importlib.util.spec_from_file_location(ad.replace("-", "_"), os.path.join(D, ad)); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m
m68 = yukle("68-toplu-onarim-uret.py"); m59 = yukle("59-v-uret.py"); m62 = yukle("62-o-uret.py")   # sıra önemli: 68 koşul parçalarını üretir
def ic(dosya):
    s = open(os.path.join(D, dosya), encoding="utf8").read(); g = s[s.index("do $$\n") + 6: s.index("\nend $$;")]
    g = g.replace("raise notice 'Zaten bu durumda — hiçbir şey değişmedi.'; return;", "raise exception 'Beklenmeyen durum: iç adım zaten uygulanmış görünüyor. Tamamı geri alındı.';")
    assert "return;" not in g and "$" not in g, dosya
    return "  ".join(("\n" + g + "\nend;\n").splitlines(True))
OZ, IMZA, YENI, ESKI = m62.OZ_SQL, m62.IMZA, m62.oz(m62.YENI), m62.oz(m62.ESKI)
P, SIMDI, N = m68.P, m68.SIMDI, len(m68.L)
VID = m68.VID
# üç adımın durumu: 0 = uygulanmamış · 1 = uygulanmış · -1 = beklenmeyen / yarım
DURUM_O = f"(select case {OZ} when '{YENI}' then 1 when '{ESKI}' then 0 else -1 end from pg_proc p where p.oid = to_regprocedure('{IMZA}'))"
DURUM_T = f"(select case when count(*) filter (where ({SIMDI}) = p.sonra) = count(*) then 1 when count(*) filter (where ({SIMDI}) = p.once) = count(*) then 0 else -1 end from {P})"
DURUM_V = "(select case when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'v_ikiz_varyant_koru') = 1 and to_regprocedure('public.v_ikiz_varyant_koru()') is not null then 1 when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'v_ikiz_varyant_koru') = 0 and to_regprocedure('public.v_ikiz_varyant_koru()') is null then 0 else -1 end)"
# korunması gereken her şeyin özeti (bağ alanları HARİÇ): önce ve sonra AYNI çıkmalı
IZ = """jsonb_build_object(
      'varyant sayısı', (select count(*) from public.stk_varyant),
      'varyant kimlikleri ve bağ dışı sütunlar', (select md5(string_agg(md5((to_jsonb(x) - 'renk_id' - 'olcu_id')::text), '' order by x.id)) from public.stk_varyant x),
      'stok hareketleri', (select count(*) || ':' || coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by x.id)), '-') from public.stk_hareket x),
      'stok bakiyesi', (select coalesce(md5(string_agg(v || ':' || m, ',' order by v)), '-') from (select h.varyant_id v, sum(h.miktar)::text m from public.stk_hareket h where not coalesce(h.iptal, false) group by h.varyant_id) q),
      'fişler', (select count(*) || ':' || coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by x.id)), '-') from public.stk_fis x),
      'ürünlerin reçete ve sürüm sayacı dışındaki alanları (barkodlar dahil)', (select md5(string_agg(md5((to_jsonb(x) - 'recete' - 'surum')::text), '' order by x.id)) from public.urunler x),
      'reçete satırlarının renkId dışındaki alanları (miktarlar dahil)', (select md5(string_agg(md5(u.id || t.sira::text || (t.satir - 'renkId')::text), '' order by u.id, t.sira)) from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira)),
      'renk kayıtları', (select md5(string_agg(md5(to_jsonb(x)::text), '' order by x.id)) from public.stk_renk x),
      'ölçü kayıtları', (select md5(string_agg(md5(to_jsonb(x)::text), '' order by x.id)) from public.stk_olcu x))"""
BASLIK = """-- =====================================================================================================================
--  69-uc-adim-%s.sql — ÜRETİLDİ (stok-v2/guvenlik/69-uc-adim-uret.py; ELLE DÜZENLENMEZ).
--  %s
--  SQL Editor: dosyanın TAMAMINI yapıştırıp bir kez Run. TEK İŞLEM: üç adımın tamamı uygulanır ya da hiçbiri (ara durum oluşmaz).
--  Herhangi bir denetim ya da doğrulama tutmazsa hata verir ve HİÇBİR ŞEY değişmez. İkinci kez çalıştırmak zararsızdır.
-- =====================================================================================================================
"""
SON = f"""select 1 as no, 'Paket Ö (ölçü grubu)' as adim, case {DURUM_O} when 1 then 'KURULU' when 0 then 'kurulu değil' else 'BEKLENMEYEN' end as durum
union all select 2, 'toplu onarım ({N} bağ)', case {DURUM_T} when 1 then 'UYGULANMIŞ' when 0 then 'uygulanmamış' else 'YARIM / BEKLENMEYEN' end
union all select 3, 'Paket V (ikiz varyant)', case {DURUM_V} when 1 then 'KURULU' when 0 then 'kurulu değil' else 'BEKLENMEYEN' end
union all select 4, 'onarılan varyantlardaki stok hareketi', (select count(*)::text || ' hareket · ' || count(distinct h.varyant_id)::text || ' varyant' from public.stk_hareket h where h.varyant_id in ({VID}))
union all select 9, 'GERİ DÖNÜŞ', case when {DURUM_O} = 0 and {DURUM_T} = 0 and {DURUM_V} = 0 then 'gerek yok — hiçbir adım uygulanmamış'
       when {DURUM_O} <> 1 or {DURUM_T} <> 1 or {DURUM_V} <> 1 then 'OTOMATİK DEĞİL — adımlar aynı durumda değil; sonucu gönder'
       when exists (select 1 from public.stk_hareket h where h.varyant_id in ({VID})) then 'KAPALI — onarılan varyantlarda hareket var; Paket Ö ve Paket V yerinde kalır'
       else 'AÇIK — 69-uc-adim-geri-al.sql üçünü birlikte geri alır' end
order by 1;
"""
def sar(ileri):
    adimlar = [("Paket Ö", "62-o-uygula.sql"), ("toplu onarım", "68-toplu-onarim-uygula.sql"), ("Paket V", "59-v-uygula.sql")] if ileri else [("Paket V", "59-v-geri-al.sql"), ("toplu onarım", "68-toplu-onarim-geri-al.sql"), ("Paket Ö", "62-o-geri-al.sql")]
    once, sonra = (0, 1) if ileri else (1, 0)
    s = "do $$\ndeclare\n  d_o int; d_t int; d_v int; iz0 jsonb; iz1 jsonb; fark text;\nbegin\n"
    s += "  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then\n    raise exception 'Bu dosya postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;\n  end if;\n"
    s += "  -- İŞLEM BOYUNCA KİLİT: varyant, hareket ve ürün tablolarına başka işlem YAZAMAZ (okuma sürer). Kilit işlem bitince kendiliğinden kalkar.\n"
    s += "  -- Bekleyen bir yazma varsa en çok 10 saniye beklenir; alınamazsa dosya hiçbir şey yapmadan hata verir (yeniden çalıştırılır).\n"
    s += "  set local lock_timeout = '10s';\n  lock table public.stk_varyant, public.stk_hareket, public.stk_fis, public.urunler in share row exclusive mode;\n"
    s += f"  d_o := {DURUM_O}; d_t := {DURUM_T}; d_v := {DURUM_V};\n"
    s += f"  if d_o = {sonra} and d_t = {sonra} and d_v = {sonra} then raise notice 'Üç adım da zaten bu durumda — hiçbir şey değişmedi.'; return; end if;\n"
    s += f"  if d_o is distinct from {once} or d_t is distinct from {once} or d_v is distinct from {once} then\n    raise exception 'Üç adım aynı başlangıç durumunda değil (Paket Ö %, toplu onarım %, Paket V %; beklenen hepsi {once}; -1 = beklenmeyen / yarım). HİÇBİR ŞEY değişmedi — sonucu gönderin.', d_o, d_t, d_v;\n  end if;\n"
    if not ileri: s += open(os.path.join(D, "68-geri-kosul-v.inc"), encoding="utf8").read()
    s += f"  iz0 := {IZ};\n"
    for ad, dosya in adimlar:
        s += f"  -- ───────── {ad} ({dosya} gövdesi, aynen) ─────────\n" + ic(dosya)
        kosul = {"Paket Ö": f"{DURUM_O} = {sonra}", "toplu onarım": f"{DURUM_T} = {sonra}", "Paket V": f"{DURUM_V} = {sonra}"}[ad]
        s += f"  if not coalesce({kosul}, false) then raise exception 'Doğrulama tutmadı: {ad} beklenen durumda değil. Üç adımın TAMAMI geri alındı.'; end if;\n"
    s += f"  iz1 := {IZ};\n"
    s += "  select string_agg(a.key, ' ; ') into fark from jsonb_each(iz0) a join jsonb_each(iz1) b on b.key = a.key where a.value is distinct from b.value;\n"
    s += "  if fark is not null then raise exception 'Doğrulama tutmadı: korunması gereken veri değişti (%). Üç adımın TAMAMI geri alındı.', fark; end if;\n"
    return s + "end $$;\n" + SON
for ad, icerik in (("69-uc-adim-uygula.sql", BASLIK % ("uygula", f"ÜÇ ADIM TEK İŞLEMDE: Paket Ö → {N} satırlık toplu onarım → Paket V. Her adımdan sonra durumu, sonunda korunan veriyi doğrular:\n--  varyant kimlikleri, stok hareketleri, bakiyeler, fişler, barkodlar ve reçete miktarları ÖNCEKİYLE AYNI değilse tamamı geri alınır.") + sar(True)),
                   ("69-uc-adim-geri-al.sql", BASLIK % ("geri-al", "GERİ DÖNÜŞ TEK İŞLEMDE (AYRI ONAYLA): Paket V → toplu onarım → Paket Ö birlikte geri alınır.\n--  Onarılan varyantlardan birinde STOK HAREKETİ varsa HİÇ BAŞLAMAZ: Paket Ö ve Paket V yerinde kalır, hiçbir şey değişmez.") + sar(False)),
                   ("69-uc-adim-durum-salt-okur.sql", "-- ÜÇ ADIMIN DURUMU VE GERİ DÖNÜLEBİLİRLİK — SALT OKUR. Hiçbir şey yazmaz. Her zaman (önce / sonra / geri dönüşten önce) çalıştırılabilir.\n" + SON)):
    assert len(re.findall(r"\$", icerik)) in (0, 4), (ad, "dolar")
    open(os.path.join(D, ad), "w", encoding="utf8", newline="\n").write(icerik); print(ad, len(icerik), "bayt")
