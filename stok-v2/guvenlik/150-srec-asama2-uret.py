#!/usr/bin/env python3
# 150 — SİPARİŞ REÇETESİ AŞAMA 2 — kurulum / geri alma dosyalarını ÜRETİR (elle düzenlenmez; kaynak: 146 çekirdeği + 150 gövdesi).
#   150-srec-asama2-uygula.sql  : tek işlem. Önkoşul (postgres rolü, Paket R sürüm 17 kurulu ve açık) → 146 çekirdeği → 150 gövdesi →
#                                 R17'nin iki teslim işlevine SABİT REÇETE YAMASI (kurulu gövdeden, tek satırlık kalıpla, yer sayısı denetimli).
#   150-srec-asama2-geri-al.sql : AYRI ONAYLA; kendiliğinden çalıştırılmaz. Yeni yapıda kayıt varsa REDDEDER (veri silinmez). R17 gövdeleri
#                                 yamasız hâline döner; 150'nin tetikleyici / işlev / tablo / sütunları kalkar. 146 çekirdeği (saf hesap
#                                 işlevleri, veri tutmaz) yerinde kalır.
# R17 KAYNAĞI KOPYALANMAZ: yama kurulu gövdeyi pg_get_functiondef ile okuyup tek satırlık kalıpları değiştirir (Paket R'nin fis_kes yamasıyla
# aynı yöntem; canlı gövde CRLF ile yapıştırılmış olsa da eşleşir). Kalıp beklenen sayıda bulunmazsa HİÇBİR ŞEY DEĞİŞMEZ.
import os, re
D = os.path.dirname(os.path.abspath(__file__))
def oku(ad): return open(os.path.join(D, ad), encoding="utf8").read().replace("\r\n", "\n")
def q(g): return "'" + g.replace("'", "''") + "'"

CEKIRDEK = oku("146-sonuc-recete-cekirdek.sql")
GOVDE = oku("150-srec-asama2-govde.sql")

# ---- R17 YAMALARI (işlev, kalıp, eklenen, beklenen yer sayısı, ekleme yeri: önce / sonra) -----------------------------------------
# rct_varyant_coz: KR090 (durdurma), KR091 (yalnız fis_kes), KR085 (yarım bağ) denetimlerinden SONRA, ürün reçetesinde satır aramadan (KR084)
#   ÖNCE: emir sabit reçeteliyse satır EMRİN reçetesinden çözülür (srec_varyant_coz). Sabit reçetesiz emir: R17 yolu aynen.
# rct_teslim_fis_denetle: ürün reçetesinin okunduğu İKİ yerde (KR095 bloğu ve ana denetim) emir sabit reçeteliyse rec = sabit reçete
#   (srec_teslim_rec; KR109 bütünlük denetimiyle). Gövdenin geri kalanı (KR092–KR099, kalan iş, elle verilen) aynı kurallarla sabit satırları okur.
YAMALAR = [
    ("rct_varyant_coz(jsonb)",
     "  select u.ad, r.x into mad, x from public.urunler u left join lateral",
     "  if nullif(btrim(coalesce(s ->> 'uretimId', '')), '') is not null and public.srec_sabit_mi(s ->> 'uretimId') then return public.srec_varyant_coz(s); end if;   -- 150: sabit sipariş reçetesi",
     1, "once"),
    ("rct_teslim_fis_denetle(jsonb,jsonb,jsonb)",
     "select u0.ad, case when jsonb_typeof(u0.recete) = 'array' then u0.recete else '[]'::jsonb end into mad, rec from public.urunler u0 where u0.id = u_urun;",
     "      if public.srec_sabit_mi(coalesce(uid_, f ->> 'uretimId')) then rec := public.srec_teslim_rec(coalesce(uid_, f ->> 'uretimId')); end if;   -- 150: sabit sipariş reçetesi",
     2, "sonra"),
]

def yama_ileri():
    s = ""
    for fn, kalip, ek, adet, yer in YAMALAR:
        s += f"  tanim := pg_get_functiondef(to_regprocedure('public.{fn}'));\n"
        s += f"  if position({q(ek)} in tanim) > 0 then\n    raise exception '150 yaması {fn} içinde zaten var — paket kurulu görünüyor. Hiçbir şey değişmedi.';\n  end if;\n"
        s += f"  n := (length(tanim) - length(replace(tanim, {q(kalip)}, ''))) / length({q(kalip)});\n"
        s += f"  if n <> {adet} then\n    raise exception '{fn} beklenen biçimde değil (kalıp % yerde, beklenen {adet}) — Paket R sürüm 17 gövdesi değil. Hiçbir şey değişmedi.', n;\n  end if;\n"
        if yer == "once":
            s += f"  execute replace(tanim, {q(kalip)}, {q(ek)} || chr(10) || {q(kalip)});\n"
        else:
            # kalıp satır içinde ("into mad, rec ... u_urun;") biter; ekleme yeni satıra
            s += f"  execute replace(tanim, {q(kalip)}, {q(kalip)} || chr(10) || {q(ek)});\n"
    return s

def yama_geri():
    s = ""
    for fn, kalip, ek, adet, yer in YAMALAR:
        s += f"  tanim := pg_get_functiondef(to_regprocedure('public.{fn}'));\n"
        if yer == "once":
            s += f"  tanim := replace(replace(tanim, {q(ek)} || chr(13) || chr(10), ''), {q(ek)} || chr(10), '');\n"
        else:
            s += f"  tanim := replace(replace(tanim, chr(13) || chr(10) || {q(ek)}, ''), chr(10) || {q(ek)}, '');\n"
        s += f"  if position({q(ek)} in tanim) > 0 then\n    raise exception '{fn}: 150 yaması kaldırılamadı (gövde beklenen biçimde değil). Hiçbir şey değişmedi.';\n  end if;\n"
        s += "  execute tanim;\n"
    return s

KAPI = ("  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then\n"
        "    raise exception '150 postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;\n  end if;\n")
ONKOSUL = (KAPI +
    "  if to_regprocedure('public.rct_surum()') is null or public.rct_surum() <> 17\n"
    "     or to_regprocedure('public.rct_varyant_coz(jsonb)') is null or to_regprocedure('public.rct_teslim_fis_denetle(jsonb,jsonb,jsonb)') is null then\n"
    "    raise exception '150 önkoşulu: Paket R sürüm 17 kurulu ve AÇIK olmalı (durdurma kipinde değil). Hiçbir şey değişmedi.';\n  end if;\n"
    "  if to_regclass('public.uretim_siparis_bag') is not null or exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'uretim' and column_name = 'recete_sabit') then\n"
    "    raise exception '150 zaten kurulu (uretim_siparis_bag / uretim.recete_sabit var). Hiçbir şey değişmedi.';\n  end if;\n")

# Gövdenin işlevleri (geri almada kaldırılacak): ad + parametre türleri
def islevler(metin):
    out = []
    for m in re.finditer(r"create or replace function public\.([a-z_]+)\(([^)]*)\)", metin):
        ad, arg = m.group(1), m.group(2).strip()
        turler = ", ".join(p.strip().split()[-1] for p in arg.split(",")) if arg else ""
        out.append(f"{ad}({turler})")
    return out
GOVDE_ISLEV = islevler(GOVDE)
TABLOLAR = ["srec_istek", "srec_asim_onay", "uretim_siparis_bag", "siparis_recete_degisiklik", "srec_kalem"]
TETIK = [("srec_tablo_koru", t) for t in TABLOLAR] + [("srec_uretim_koru", "uretim"), ("srec_siparis_satir_koru", "siparis_kalemleri"),
         ("srec_rezervasyon_koru", "stok_rezervasyonlari"), ("srec_is_verme_koru", "uretim_atamalari")]

BASLIK = """-- =====================================================================================================================
--  150 — SİPARİŞ REÇETESİ AŞAMA 2 — %s
--  ÜRETİLMİŞ DOSYA (150-srec-asama2-uret.py) — elle düzenlenmez. YALNIZ YEREL SINAMA İÇİN; canlıda kurulum ayrı onay ister.
--  %s
--  SQL Editor'e olduğu gibi yapıştırılabilir (LF / CRLF); tek işlem: hata olursa hiçbir şey değişmez.
-- =====================================================================================================================
"""

def uygula():
    s = BASLIK % ("UYGULA", "Kurar: 146 çekirdeği, 150 tabloları / kapı / tetikleyiciler / yazma işlevleri, R17 teslim işlevlerine sabit reçete yaması.\n--  VERİYE DOKUNMAZ: eski emir, eski sipariş satırı ve ürün reçeteleri dönüştürülmez; yeni yapıya yalnız açık işlemle (srec_kalem_olustur) girilir.")
    s += "begin;\n\ndo $$\nbegin\n" + ONKOSUL + "end\n$$;\n\n"
    s += "-- ---------------- 146 ÇEKİRDEĞİ ----------------\n" + CEKIRDEK.rstrip() + "\n\n"
    s += "-- ---------------- 150 GÖVDESİ ----------------\n" + GOVDE.rstrip() + "\n\n"
    s += "-- yetkiler: yazma işlevleri giriş yapmış kullanıcıya açık (içeride yetki denetimi); yardımcılar yalnız sunucu içinden\n"
    s += "do $$\ndeclare f text;\nbegin\n"
    s += "  foreach f in array array[" + ", ".join(q(x) for x in GOVDE_ISLEV) + "] loop\n"
    s += "    execute 'revoke all on function public.' || f || ' from public';\n"
    s += "    if exists (select 1 from pg_roles where rolname = 'anon') then execute 'revoke all on function public.' || f || ' from anon'; end if;\n"
    s += "    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute 'grant execute on function public.' || f || ' to authenticated'; end if;\n"
    s += "  end loop;\nend\n$$;\n\n"
    s += "-- ---------------- R17 TESLİM İŞLEVLERİNE YAMA ----------------\n"
    s += "do $$\ndeclare tanim text; n int;\nbegin\n" + yama_ileri() + "end\n$$;\n\ncommit;\n"
    return s

def geri():
    s = BASLIK % ("GERİ AL (AYRI ONAYLA)", "Yeni yapıda kayıt varsa reddeder (hiçbir şey silinmez). R17 teslim işlevleri yamasız hâline döner; 150 nesneleri kalkar. 146 çekirdeği kalır.")
    s += "begin;\n\ndo $$\ndeclare tanim text;\nbegin\n" + KAPI
    s += "  if to_regclass('public.uretim_siparis_bag') is null then\n    raise exception '150 kurulu değil. Hiçbir şey değişmedi.';\n  end if;\n"
    s += "  if exists (select 1 from public.srec_kalem) or exists (select 1 from public.siparis_recete_degisiklik) or exists (select 1 from public.uretim_siparis_bag)\n"
    s += "     or exists (select 1 from public.uretim where recete_sabit is not null or recete_sabit_bilgi is not null)\n"
    s += "     or exists (select 1 from public.siparis_kalemleri where jsonb_typeof(ek) = 'object' and ek ? 'srecKalemId')\n"
    s += "     or exists (select 1 from public.stok_rezervasyonlari where id like 'srez-%') then\n"
    s += "    raise exception '150 geri alınamaz: sipariş reçetesi kayıtları var (kalem / değişiklik / bağ / sabit emir / rezervasyon). Veri silinmez; önce kullanıcı kararı. Hiçbir şey değişmedi.';\n  end if;\n"
    s += yama_geri()
    for t, tab in TETIK: s += f"  drop trigger if exists {t} on public.{tab};\n"
    for f in reversed(GOVDE_ISLEV): s += f"  drop function if exists public.{f};\n"
    for t in TABLOLAR: s += f"  drop table if exists public.{t};\n"
    s += "  alter table public.uretim drop column if exists recete_sabit_bilgi;\n  alter table public.uretim drop column if exists recete_sabit;\n"
    return s + "end\n$$;\n\ncommit;\n"

for ad, ic in (("150-srec-asama2-uygula.sql", uygula()), ("150-srec-asama2-geri-al.sql", geri())):
    tek = re.findall(r"(?<!\$)\$(?!\$)", ic)
    assert not tek, (ad, "tek dolar", len(tek))
    open(os.path.join(D, ad), "w", encoding="utf8", newline="\n").write(ic); print(ad, len(ic), "bayt")
