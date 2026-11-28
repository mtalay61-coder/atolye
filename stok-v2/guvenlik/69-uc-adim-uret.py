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
    if not ileri:
        s += "  -- BEKLEYEN YAZMA DENETİMİ: geri dönüş, kilit tutarken 2 saniye dinler; bu tablolara yazmak için SIRADA BEKLEYEN bir işlem varsa\n"
        s += "  -- (bir cihazda kayıt gönderiliyor demektir) geri dönüş İPTAL edilir — o yazma, korumalar kalkmış bir sisteme düşmesin.\n"
        s += "  perform pg_sleep(2);\n"
        s += "  if exists (select 1 from pg_locks l where not l.granted and l.locktype = 'relation' and l.relation in ('public.stk_varyant'::regclass, 'public.stk_hareket'::regclass, 'public.stk_fis'::regclass, 'public.urunler'::regclass)) then\n"
        s += "    raise exception 'Geri dönüş İPTAL — şu anda bu tablolara yazmak için bekleyen bir işlem var (bir cihaz kayıt gönderiyor). HİÇBİR ŞEY değişmedi; Paket Ö ve Paket V yerinde. Bütün cihazlar kapatıldıktan sonra yeniden denenir.';\n  end if;\n"
    s += f"  iz1 := {IZ};\n"
    s += "  select string_agg(a.key, ' ; ') into fark from jsonb_each(iz0) a join jsonb_each(iz1) b on b.key = a.key where a.value is distinct from b.value;\n"
    s += "  if fark is not null then raise exception 'Doğrulama tutmadı: korunması gereken veri değişti (%). Üç adımın TAMAMI geri alındı.', fark; end if;\n"
    return s + "end $$;\n" + SON
TA_URUN = "(select urun_id from public.stk_varyant where id = '%s')" % [t for t in m68.L if t[1] == "O"][0][2]
ODEG = ", ".join("('%s', '%s', '%s')" % (t[2], t[4], t[5]) for t in m68.L if t[1] == "O")
ONKOSUL = f"""-- ÜÇ ADIM TEK İŞLEM — CANLI ÖNKOŞUL, SALT OKUR (28 Kasım). Hiçbir şey yazmaz. 69-uc-adim-uygula.sql'den HEMEN ÖNCE çalıştırılır.
-- Beklenen: 1–10 "tamam", 11–13 BİLGİ, GENEL "HAZIR". Bir satır ENGEL ise dosya çalıştırılmaz (çalıştırılsa da hiçbir şey değiştirmeden durur).
with p as (select * from {P}),
d as (select p.*, {SIMDI} as simdi, {m68.engel('p.sonra')} as engel from p),
o(varyant, beden_kaydi, boyut_kaydi) as (values {ODEG}),
ta as (select u.* from public.urunler u where u.id = {TA_URUN}),
tb as (select x ->> 'id' as id, x ->> 'ad' as ad, coalesce(nullif(x ->> 'tip', ''), 'Beden') as tip,
              case when jsonb_typeof(x -> 'malzemeTipleri') = 'array' then x -> 'malzemeTipleri' when coalesce(x ->> 'malzemeTipi', '') <> '' then jsonb_build_array(x ->> 'malzemeTipi') else '[]'::jsonb end as tipler
         from public.tanimlar tn, jsonb_array_elements(case when jsonb_typeof(tn.veri -> 'bedenler') = 'array' then tn.veri -> 'bedenler' else '[]'::jsonb end) x where tn.id = 'tekil'),
ist as (select distinct t.r ->> 'beden' as ad from public.urunler m, ta, jsonb_array_elements(case when jsonb_typeof(m.recete) = 'array' then m.recete else '[]'::jsonb end) t(r) where t.r ->> 'hammaddeUrunId' = ta.id),
k(no, kontrol, beklenen, bulunan, tamam) as (
  select 1, 'Paket Ö kurulu değil (stk_varyant_coz sınanan eski gövde)', 'eski gövde', (select case {DURUM_O} when 0 then 'eski gövde' when 1 then 'ZATEN YENİ' else 'BEKLENMEYEN GÖVDE' end), {DURUM_O} = 0
  union all select 2, 'Paket V kurulu değil', 'kurulu değil', (select case {DURUM_V} when 0 then 'kurulu değil' when 1 then 'ZATEN KURULU' else 'YARIM' end), {DURUM_V} = 0
  union all select 3, '{N} eşleştirmenin tamamı beklenen ÖNCEKİ değerde', '{N} / {N}', (select count(*) filter (where simdi = once) || ' / ' || count(*) from d), (select bool_and(simdi = once) from d)
  union all select 4, 'hedefte çakışma / engel yok (ikiz varyant, eksik ya da farklı adlı hedef kayıt)', '0', (select count(*) filter (where engel <> '')::text || coalesce(' — ' || string_agg(aciklama || ': ' || engel, ' ; ') filter (where engel <> ''), '') from d), (select bool_and(engel = '') from d)
  union all select 5, 'onarılacak 8 varyantta stok hareketi yok (geçerli ya da iptal)', '0 hareket', (select count(*)::text || ' hareket' from public.stk_hareket h where h.varyant_id in ({VID})), not exists (select 1 from public.stk_hareket h where h.varyant_id in ({VID}))
  union all select 6, 'önceki korumalar yerinde (B3a tetikleyici · B3a-2 tetikleyici · B4 fonksiyon · B1 · Paket K fonksiyon / tetikleyici / yabancı anahtar)', '14 · 3 · 2 · var · 7 / 8 / 6',
         (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'b3a_yazma_koru' and g.tgenabled = 'O') || ' · ' || (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'b3a2_alan_koru' and g.tgenabled = 'O') || ' · '
           || (select count(*) from pg_proc pr join pg_namespace n on n.oid = pr.pronamespace where n.nspname = 'public' and left(pr.proname, 3) = 'b4_') || ' · ' || case when to_regprocedure('public.tanim_renk_ad_degistir(jsonb)') is not null then 'var' else 'YOK' end || ' · '
           || (select count(*) from pg_proc pr join pg_namespace n on n.oid = pr.pronamespace where n.nspname = 'public' and left(pr.proname, 2) = 'k_' and pr.proname like '%\\_koru' escape '\\') || ' / '
           || (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and left(g.tgname, 2) = 'k_') || ' / ' || (select count(*) from pg_constraint c where c.contype = 'f' and left(c.conname, 2) = 'k_'),
         (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'b3a_yazma_koru' and g.tgenabled = 'O') = 14 and (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'b3a2_alan_koru' and g.tgenabled = 'O') = 3
           and (select count(*) from pg_proc pr join pg_namespace n on n.oid = pr.pronamespace where n.nspname = 'public' and left(pr.proname, 3) = 'b4_') = 2 and to_regprocedure('public.tanim_renk_ad_degistir(jsonb)') is not null
           and (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and left(g.tgname, 2) = 'k_') = 8 and (select count(*) from pg_constraint c where c.contype = 'f' and left(c.conname, 2) = 'k_') = 6
  union all select 7, 'TABAN ASTARI · ürün kartının ölçü tipi Boyut (mevcut ayar)', 'Boyut', (select coalesce(olcu_tipi, '(boş)') from ta), (select olcu_tipi = 'Boyut' from ta)
  union all select 8, 'TABAN ASTARI · 7 hedef ölçü Tanımlar''da BOYUT tipinde tanımlı ve bu ürünün kartında seçenek (malzeme tipine göre)', '7 / 7',
         (select count(*) from o join tb on tb.id = o.boyut_kaydi and tb.tip = 'Boyut' cross join ta where jsonb_array_length(tb.tipler) = 0 or coalesce(ta.malzeme_tipi, '') = '' or tb.tipler ? ta.malzeme_tipi) || ' / 7',
         (select count(*) from o join tb on tb.id = o.boyut_kaydi and tb.tip = 'Boyut' cross join ta where jsonb_array_length(tb.tipler) = 0 or coalesce(ta.malzeme_tipi, '') = '' or tb.tipler ? ta.malzeme_tipi) = 7
  union all select 9, 'TABAN ASTARI · kullanım: ürünün Boyut grubunda başka varyantı var ve reçetelerin istediği her ölçü Boyut grubunda tanımlı', 'var · hepsi tanımlı',
         (select coalesce(string_agg(x.ad, ', '), 'YOK') from public.stk_varyant v join public.stk_olcu x on x.id = v.olcu_id, ta where v.urun_id = ta.id and x.tur = 'Boyut' and v.id not in (select varyant from o))
           || ' · reçetelerin istediği: ' || coalesce((select string_agg(ist.ad || case when exists (select 1 from public.stk_olcu x where x.tur = 'Boyut' and x.aktif and public.stk_nrm(x.ad) = public.stk_nrm(ist.ad)) then '' else ' (Boyut''ta YOK)' end, ', ' order by ist.ad) from ist), '-'),
         exists (select 1 from public.stk_varyant v join public.stk_olcu x on x.id = v.olcu_id, ta where v.urun_id = ta.id and x.tur = 'Boyut' and v.id not in (select varyant from o))
           and not exists (select 1 from ist where not public.stk_yer_tutucu_mu(ist.ad) and not exists (select 1 from public.stk_olcu x where x.tur = 'Boyut' and x.aktif and public.stk_nrm(x.ad) = public.stk_nrm(ist.ad)))
  union all select 10, 'şu anda bu tablolarda bekleyen kilit ya da 1 dakikadan uzun açık işlem yok', '0 · 0',
         (select count(*) from pg_locks l where not l.granted and l.locktype = 'relation' and l.relation in ('public.stk_varyant'::regclass, 'public.stk_hareket'::regclass, 'public.stk_fis'::regclass, 'public.urunler'::regclass)) || ' · '
           || (select count(*) from pg_stat_activity a where a.xact_start is not null and a.xact_start < now() - interval '1 minute' and a.pid <> pg_backend_pid()),
         not exists (select 1 from pg_locks l where not l.granted and l.locktype = 'relation' and l.relation in ('public.stk_varyant'::regclass, 'public.stk_hareket'::regclass, 'public.stk_fis'::regclass, 'public.urunler'::regclass))
           and not exists (select 1 from pg_stat_activity a where a.xact_start is not null and a.xact_start < now() - interval '1 minute' and a.pid <> pg_backend_pid())
  union all select 11, 'BİLGİ · TABAN ASTARI kullanıcı teyidi', '', 'kullanıcı, 28 Kasım: "Taban astarı beden girilmiş, yanlış" — ürün Boyut ile tutulur', true
  union all select 12, 'BİLGİ · son stok yazması (kimse kayıt girmiyorken çalıştırılmalı)', '', 'son hareket ' || coalesce((select to_char(max(h.tarih) at time zone 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI') from public.stk_hareket h), '-') || ' · son fiş kaydı ' || coalesce((select to_char(max(f.olusturma) at time zone 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI') from public.stk_fis f), '-')
           || ' · şu an: ' || to_char(now() at time zone 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI'), true
  union all select 13, 'BİLGİ · kapsam', '', 'varyant ' || (select count(*) from public.stk_varyant) || ' · stok hareketi ' || (select count(*) from public.stk_hareket) || ' · reçete satırı ' || (select count(*) from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) t), true
)
select no, kontrol, beklenen, bulunan, case when no >= 11 then 'bilgi' when tamam then 'tamam' else 'ENGEL' end as durum from k
union all select 99, 'GENEL', '', '', case when (select bool_and(coalesce(tamam, false)) from k) then 'HAZIR' else 'HAZIR DEĞİL — ENGEL satırlarını gönder' end
order by 1;
"""
for ad, icerik in (("69-uc-adim-uygula.sql", BASLIK % ("uygula", f"ÜÇ ADIM TEK İŞLEMDE: Paket Ö → {N} satırlık toplu onarım → Paket V. Her adımdan sonra durumu, sonunda korunan veriyi doğrular:\n--  varyant kimlikleri, stok hareketleri, bakiyeler, fişler, barkodlar ve reçete miktarları ÖNCEKİYLE AYNI değilse tamamı geri alınır.") + sar(True)),
                   ("69-uc-adim-geri-al.sql", BASLIK % ("geri-al", "ACİL GERİ DÖNÜŞ — OLAĞAN BİR ADIM DEĞİLDİR; AYRI AÇIK ONAY GEREKİR. Paket V → toplu onarım → Paket Ö birlikte geri alınır ve\n--  ESKİ RİSKLER YENİDEN AÇILIR (aynı adla ikinci varyant, Beden / Boyut karışması, reçetede ad–kimlik çelişkisi).\n--  Onarılan varyantlardan birinde STOK HAREKETİ varsa ya da bir cihaz o anda kayıt gönderiyorsa HİÇ BAŞLAMAZ: Paket Ö ve Paket V yerinde kalır.\n--  Önce bütün cihazlarda uygulama kapatılır; 69-uc-adim-durum-salt-okur.sql 'GERİ DÖNÜŞ: AÇIK' göstermelidir.") + sar(False)),
                   ("69-uc-adim-onkosul-salt-okur.sql", ONKOSUL),
                   ("69-uc-adim-durum-salt-okur.sql", "-- ÜÇ ADIMIN DURUMU VE GERİ DÖNÜLEBİLİRLİK — SALT OKUR. Hiçbir şey yazmaz. Her zaman (önce / sonra / geri dönüşten önce) çalıştırılabilir.\n" + SON)):
    assert len(re.findall(r"\$", icerik)) in (0, 4), (ad, "dolar")
    open(os.path.join(D, ad), "w", encoding="utf8", newline="\n").write(icerik); print(ad, len(icerik), "bayt")
