#!/usr/bin/env python3
# TOPLU HAMMADDE BAĞ ONARIMI üretici (28 Kasım): 68-toplu-onarim-uygula.sql / -geri-al.sql / -onkosul-salt-okur.sql.
# Kural: tek do bloğu, yalnız düz `$$`. Değişiklikler aşağıdaki LİSTEDEN üretilir; her biri "beklenen önceki değer → yeni değer"dir.
# Dosya ATOMİKTİR: tek bir kayıt beklenen durumda değilse HİÇBİRİ uygulanmaz. Yalnız üç tür alan değişir:
#   R  reçete satırının renkId alanı        V  varyantın renk_id sütunu        O  varyantın olcu_id sütunu
# Varyant kimliği, miktar, hareket, barkod, ad metni değişmez; silme / birleştirme / yeni varyant yoktur.
import os, re
D = os.path.dirname(os.path.abspath(__file__))
SIYAH, KAHVE, KAHVE_PASIF, URUN = "renk-mw7p1ue2-b6wc", "renk-mwnqdfdn-lhy8", "renk-mvwf90xm-d04e", "stok-mwnj9g21-nyx6"
# (grup, tür, kayıt, alt, önce, sonra, açıklama, gerekçe)
L = [("Kahve", "V", "vry-414c381d2808416ba7aec74c6d77680a", "", KAHVE_PASIF, KAHVE, "ASTAR DANA · Kahve varyantı: renk kaydı bağı", "üretim kararı (28 Kasım): astar Kahve; varyant pasif Kahve kaydında, tabanla aynı etkin kayda bağlanır")]
L += [("Kahve", "R", URUN, str(i), SIYAH, KAHVE, f"27181 · reçete satırı {i}: renkId", "üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu") for i in (7, 84, 85, 86, 87, 88)]
TA = [("36", "vry-f1afa0598d2f464baa37f9aca719726b", "olcu-mvwf90xm-f30d", "olcu-mwngldrp-j8oh"), ("37", "vry-ddd8cbcbbac3438d85252ef99d0282ab", "olcu-mvwf90xm-aamo", "olcu-mwngldrp-wkwq"),
      ("38", "vry-93fb8745f97b40de80f665067dc95252", "olcu-mvwf90xm-k59x", "olcu-mwngldrp-58si"), ("39", "vry-749aa48caf9547068e0342bb157bfa06", "olcu-mvwf90xm-hfpg", "olcu-mwngldrp-gt2k"),
      ("40", "vry-1666208574f949ecb5698881b6a31aed", "olcu-mvwf90xm-qpqw", "olcu-mwngldrp-nwtx"), ("41", "vry-b1fde0f1627748dab6ead09b66146a8f", "olcu-mvwf90xm-07tn", "olcu-mwngldrp-192w"),
      ("42", "vry-52e47db113c54cb39f60090faf9e55a6", "olcu-mwdd947i-1b8s", "olcu-mwngldrp-xm78")]
if os.environ.get("TABAN_ASTARI", "1") == "1":
    L += [("TABAN ASTARI", "O", v, "", b, y, f"TABAN ASTARI · {ad} varyantı: ölçü kaydı bağı", "ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış") for ad, v, b, y in TA]
assert all("'" not in x for t in L for x in t)
DEGER = ",\n    ".join("(" + ", ".join(f"'{x}'" for x in (str(i + 1),) + t) + ")" for i, t in enumerate(L))
P = f"(values\n    {DEGER}) p(no, grup, tur, kayit, alt, once, sonra, aciklama, gerekce)"
# her değişikliğin ŞU ANKİ değeri (tek sorguda)
SIMDI = """case p.tur when 'V' then (select v.renk_id from public.stk_varyant v where v.id = p.kayit) when 'O' then (select v.olcu_id from public.stk_varyant v where v.id = p.kayit)
         else (select t.satir ->> 'renkId' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira) where u.id = p.kayit and t.sira = p.alt::bigint) end"""
def engel(hedef):   # hedef sütunu: p.sonra (ileri) / p.once (geri) — o değere geçiş güvenli mi
    return f"""case when p.tur in ('V', 'O') and not exists (select 1 from public.stk_varyant v where v.id = p.kayit) then 'varyant yok'
            when p.tur = 'V' and not exists (select 1 from public.stk_renk r where r.id = {hedef}) then 'hedef renk kaydı yok'
            when p.tur = 'O' and not exists (select 1 from public.stk_olcu o where o.id = {hedef}) then 'hedef ölçü kaydı yok'
            when p.tur = 'R' and not exists (select 1 from public.stk_renk r where r.id = {hedef}) then 'hedef renk kaydı yok'
            when p.tur = 'V' and exists (select 1 from public.stk_varyant v join public.stk_varyant x on x.urun_id = v.urun_id and x.id <> v.id and x.renk_id = {hedef} and coalesce(x.olcu_id, '') = coalesce(v.olcu_id, '') where v.id = p.kayit) then 'üründe hedef renge bağlı varyant zaten var (ikiz olurdu)'
            when p.tur = 'O' and exists (select 1 from public.stk_varyant v join public.stk_varyant x on x.urun_id = v.urun_id and x.id <> v.id and x.olcu_id = {hedef} and coalesce(x.renk_id, '') = coalesce(v.renk_id, '') where v.id = p.kayit) then 'üründe hedef ölçüye bağlı varyant zaten var (ikiz olurdu)'
            when p.tur = 'V' and (select public.stk_nrm(a.ad) is distinct from public.stk_nrm(b.ad) from public.stk_renk a, public.stk_renk b where a.id = p.once and b.id = p.sonra) then 'iki renk kaydının adı aynı değil'
            when p.tur = 'O' and (select public.stk_nrm(a.ad) is distinct from public.stk_nrm(b.ad) from public.stk_olcu a, public.stk_olcu b where a.id = p.once and b.id = p.sonra) then 'iki ölçü kaydının adı aynı değil'
            else '' end"""
ETIKET = """coalesce(case when d.tur = 'O' then (select o.ad || ' [' || o.tur || ']' from public.stk_olcu o where o.id = %s) else (select '"' || r.ad || '"' || case when r.aktif then '' else ' (pasif kayıt)' end from public.stk_renk r where r.id = %s) end, '?')"""
PLAN = f"""with p as (select * from {P}),
d as (select p.*, {SIMDI} as simdi, {engel('p.sonra')} as engel,
        case when p.tur = 'R' then '' else (select 'hareket ' || (select count(*) from public.stk_hareket h where h.varyant_id = p.kayit and not coalesce(h.iptal, false)) || ' geçerli / ' || (select count(*) from public.stk_hareket h where h.varyant_id = p.kayit and coalesce(h.iptal, false)) || ' iptal · net '
          || (select coalesce(sum(h.miktar) filter (where not coalesce(h.iptal, false)), 0) from public.stk_hareket h where h.varyant_id = p.kayit)) end as bag from p)
select d.no::int as no, d.grup, d.aciklama as degisiklik, coalesce(d.simdi, '(yok)') || ' → ' || {ETIKET % ('d.simdi', 'd.simdi')} as simdi, d.sonra || ' → ' || {ETIKET % ('d.sonra', 'd.sonra')} as plan, d.gerekce, d.bag as baglanti,
       case when d.simdi = d.sonra then 'zaten yapılmış' when d.simdi is distinct from d.once then 'ENGEL: beklenen önceki değer değil' when d.engel <> '' then 'ENGEL: ' || d.engel else 'hazır' end as durum
  from d
union all select 99, 'GENEL', (select count(*) from d)::text || ' değişiklik', '', '', '', '',
       case when (select bool_and(simdi = sonra) from d) then 'ZATEN UYGULANMIŞ' when (select bool_and(simdi = once and engel = '') from d) then 'HAZIR' else 'HAZIR DEĞİL — ENGEL satırlarını gönder; dosya çalıştırılırsa HİÇBİR ŞEY değişmez' end
order by 1;
"""
BASLIK = """-- =====================================================================================================================
--  68-toplu-onarim-%s.sql — ÜRETİLDİ (stok-v2/guvenlik/68-toplu-onarim-uret.py; ELLE DÜZENLENMEZ).
--  %s
--  SQL Editor: dosyanın TAMAMINI yapıştırıp bir kez Run. İlk ifade (do bloğu) ya bütünüyle uygulanır ya hiç; ikinci ifade salt okur.
--  ATOMİK: listedeki TEK bir kayıt beklenen durumda değilse HİÇBİR değişiklik yapılmaz. İkinci kez çalıştırmak zararsızdır.
-- =====================================================================================================================
"""
def blok(ileri):
    e, y = ("p.once", "p.sonra") if ileri else ("p.sonra", "p.once")
    s = "do $$\ndeclare\n  kyt record; n int; toplam int; nv int; nh int; sorun text;\nbegin\n"
    s += "  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then\n    raise exception 'Bu dosya postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;\n  end if;\n"
    s += f"  -- ilgili satırlar kilitlenir (denetim ile yazma arasında başka işlem araya girmesin)\n  perform 1 from public.urunler u where u.id in (select p.kayit from {P} where p.tur = 'R') order by u.id for update;\n"
    s += f"  perform 1 from public.stk_varyant v where v.id in (select p.kayit from {P} where p.tur in ('V', 'O')) order by v.id for update;\n"
    s += f"  select count(*), count(*) filter (where ({SIMDI}) = {y}) into toplam, n from {P};\n"
    s += "  if n = toplam then raise notice 'Zaten bu durumda — hiçbir şey değişmedi.'; return; end if;\n"
    if not ileri:
        # GERİ ALMA, ONARIMDAN SONRA HAREKET OLUŞMUŞSA DURUR. Hareket ve fiş satırları yalnız varyant kimliğini ve adları taşır (renk / ölçü
        # kimliği taşımaz), yani defter bozulmaz; ama bağ eski kayda dönünce sunucu o adı yine başka kayda çözer ve stok taşıyan varyant
        # adla BULUNAMAZ — sonraki işlem ikinci varyant açar ya da reddedilir. Bu durumda otomatik geri dönüş güvenli değildir.
        s += f"  select string_agg(p.aciklama || ' [' || p.kayit || ']: ' || q.n || ' hareket, net ' || q.net, ' | ') into sorun\n    from {P} join lateral (select count(*) as n, coalesce(sum(h.miktar) filter (where not coalesce(h.iptal, false)), 0) as net from public.stk_hareket h where h.varyant_id = p.kayit) q on true\n   where p.tur in ('V', 'O') and q.n > 0;\n"
        s += "  if sorun is not null then raise exception 'Geri dönüş BAŞLATILMADI — onarılan varyantlarda stok hareketi var; bağlar geri çevrilirse bu varyantlar adla bulunamaz. Paket Ö ve Paket V yerinde kalmalı. HİÇBİR ŞEY değişmedi: %', sorun; end if;\n"

    s += f"  select string_agg(p.no || ' ' || p.aciklama || ': ' || case when ({SIMDI}) is distinct from {e} then 'beklenen önceki değer değil (şimdi ' || coalesce({SIMDI}, 'yok') || ')' else {engel(y)} end, ' | ') into sorun\n    from {P} where ({SIMDI}) is distinct from {e} or {engel(y)} <> '';\n"
    s += "  if sorun is not null then raise exception 'Toplu onarım DURDU — kayıtlar beklenen durumda değil; HİÇBİR ŞEY değişmedi: %', sorun; end if;\n"
    s += "  select count(*) into nv from public.stk_varyant; select count(*) into nh from public.stk_hareket;\n"
    s += f"  for kyt in select p.*, {e} as eski, {y} as yeni from {P} order by p.no::int loop\n"
    s += "    if kyt.tur = 'V' then update public.stk_varyant set renk_id = kyt.yeni where id = kyt.kayit and renk_id = kyt.eski;\n"
    s += "    elsif kyt.tur = 'O' then update public.stk_varyant set olcu_id = kyt.yeni where id = kyt.kayit and olcu_id = kyt.eski;\n"
    s += "    else update public.urunler u set recete = (select jsonb_agg(case when t.sira = kyt.alt::bigint then jsonb_set(t.satir, '{renkId}', to_jsonb(kyt.yeni)) else t.satir end order by t.sira) from jsonb_array_elements(u.recete) with ordinality t(satir, sira))\n          where u.id = kyt.kayit and (select t.satir ->> 'renkId' from jsonb_array_elements(u.recete) with ordinality t(satir, sira) where t.sira = kyt.alt::bigint) = kyt.eski;\n    end if;\n"
    s += "    get diagnostics n = row_count;\n    if n <> 1 then raise exception 'Toplu onarım DURDU — % numaralı değişiklik uygulanamadı; tamamı geri alındı.', kyt.no; end if;\n  end loop;\n"
    s += "  if (select count(*) from public.stk_varyant) <> nv or (select count(*) from public.stk_hareket) <> nh then raise exception 'Varyant ya da hareket sayısı değişti — tamamı geri alındı.'; end if;\n"
    return s + "end $$;\n" + PLAN
N = len(L)
for ad, ic in (("68-toplu-onarim-uygula.sql", BASLIK % ("uygula", f"TOPLU HAMMADDE BAĞ ONARIMI — {N} değişiklik: reçete satırlarında renkId, varyantlarda renk_id / olcu_id. Başka hiçbir alan değişmez.\n--  Yeni varyant açılmaz; renk / ölçü kaydı silinmez, birleştirilmez; varyant kimliği, stok, hareket ve barkodlar aynı kalır.") + blok(True)),
               ("68-toplu-onarim-geri-al.sql", BASLIK % ("geri-al", f"GERİ ALMA (AYRI ONAYLA): aynı {N} bağ önceki değerine döner. Atomik: biri uymuyorsa hiçbiri dönmez.\n--  Onarılan varyantlardan birinde STOK HAREKETİ varsa DURUR ve hiçbir şeyi değiştirmez (o durumda geri dönüş elle planlanır).") + blok(False)),
               ("68-toplu-onarim-onkosul-salt-okur.sql", f"-- TOPLU HAMMADDE BAĞ ONARIMI — ÖNKOŞUL VE ÖNCE / SONRA PLANI, SALT OKUR. Hiçbir şey yazmaz.\n-- Her satır bir değişiklik: şimdiki değer → planlanan değer, gerekçe, varyanttaki hareket / stok. Bütün satırlar 'hazır', GENEL 'HAZIR' olmalı.\n" + PLAN)):
    assert len(re.findall(r"\$", ic)) in (0, 4), (ad, "dolar")
    open(os.path.join(D, ad), "w", encoding="utf8", newline="\n").write(ic); print(ad, len(ic), "bayt", f"({N} değişiklik)")

# --- GERİ DÖNÜŞ KOŞULU (Paket V ve Paket Ö geri alma dosyaları da bunu taşır; 59-v-uret.py ve 62-o-uret.py bu dosyayı okur) ---
VO = [t for t in L if t[1] in ("V", "O")]
VID = ", ".join(f"'{t[2]}'" for t in VO)
VDEG = ", ".join(f"('{t[2]}', '{t[6]}')" for t in VO)
def kosul(sira_denetimi):
    k = "  -- GERİ DÖNÜŞ KOŞULU: toplu onarımın dokunduğu varyantlar kilitlenir (denetim ile işlem arasına yeni hareket GİREMEZ: hareket eklemek\n"
    k += "  -- varyant satırına anahtar kilidi ister, bu kilit işlem bitene kadar onu bekletir); birinde stok hareketi varsa geri dönüş BAŞLAMAZ.\n"
    k += "  declare kosul_sorun text;\n  begin\n"
    k += f"    perform 1 from public.stk_varyant v where v.id in ({VID}) order by v.id for update;\n"
    k += f"    select string_agg(p.aciklama || ' [' || p.kayit || ']: ' || q.n || ' hareket, net ' || q.net, ' | ') into kosul_sorun\n      from (values {VDEG}) p(kayit, aciklama)\n      join lateral (select count(*) as n, coalesce(sum(h.miktar) filter (where not coalesce(h.iptal, false)), 0) as net from public.stk_hareket h where h.varyant_id = p.kayit) q on true where q.n > 0;\n"
    k += "    if kosul_sorun is not null then\n      raise exception 'Geri dönüş BAŞLATILMADI — onarılan varyantlarda stok hareketi var; Paket Ö ve Paket V yerinde kalmalı. HİÇBİR ŞEY değişmedi: %', kosul_sorun;\n    end if;\n"
    if sira_denetimi:
        odeg = ", ".join("('%s', '%s')" % (t[2], t[5]) for t in VO if t[1] == "O")
        k += "    if exists (select 1 from (values " + odeg + ") p(kayit, sonra) join public.stk_varyant v on v.id = p.kayit and v.olcu_id = p.sonra) then\n"
        k += "      raise exception 'Paket Ö geri alınamaz — toplu onarım hâlâ uygulanmış durumda (önce 68-toplu-onarim-geri-al.sql). Sıra: Paket V → toplu onarım → Paket Ö. HİÇBİR ŞEY değişmedi.';\n    end if;\n"
    return k + "  end;\n"
open(os.path.join(D, "68-geri-kosul-v.inc"), "w", encoding="utf8", newline="\n").write(kosul(False))
open(os.path.join(D, "68-geri-kosul-o.inc"), "w", encoding="utf8", newline="\n").write(kosul(True))
