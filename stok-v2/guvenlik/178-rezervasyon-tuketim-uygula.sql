-- 178 — REZERVASYON TÜKETİMİ FİŞLE AYNI İŞLEMDE (6 Aralık, dört bölüm kapanışı Z3). YEREL HAZIRLIK — canlıya kurulum AYRI ONAY.
-- Kullanıcı: "Rezervasyon tüketimi, teslim fişi ve stok hareketleriyle aynı veritabanı işleminde yazılsın. Miktar ve bağ sunucuda doğrulansın.
-- Kısmi teslim, elle verilen toplamın ilk teslimde tüketilmesi ve rezervasyonu aşan tüketim kuralları korunsun. Aynı istek yeniden geldiğinde
-- rezervasyon ikinci kez tüketilmesin. Fiş iptali/geri alma rezervasyon etkisini de tutarlı geri alsın. Eski istemci sonradan rezervasyon
-- tüketimini gönderirse ikinci kez uygulanmasın. Tarayıcı kapanıp bir daha açılmasa bile başka cihaz doğru rezervasyon ve ihtiyacı görsün."
--
-- NEDEN (177 §3, zincir E1): teslim fişi (`fis_kes`) stok, atama, işçilik ve sipariş kalemlerini TEK işlemde yazıyor; hammadde rezervasyonunun
-- `tuketilen` artışı ise fiş yanıtı geldikten SONRA ayrı bir REST yazmasıyla gidiyordu. Yanıt yolda kalıp tarayıcı kapanınca bu yazma hiç
-- yapılmıyor (1.744.229 aynı cihaz yeniden açılınca tamamlıyor; açılmazsa sunucu eksik kalıyor, başka cihaz rezervasyonu açık görüyor:
-- serbest stok eksik, ihtiyaç fazla). Geri almada da aynı: fiş iptali bir işlem, rezervasyon iadesi ayrı yazma.
--
-- YAKLAŞIM — kural İSTEMCİDE kalır, sunucu DOĞRULAR ve AYNI İŞLEMDE YAZAR:
--   Hangi rezervasyondan ne kadar düşüleceğini (önce stok rezervasyonu FIFO, sonra alış; elle verilen toplam ilk teslimde; kısmi teslimde
--   o teslimin adedi; rezervasyonu aşan kısım rezervasyonsuz sayılır) istemci bugünkü koduyla hesaplar (020 stokRezervasyonTuket, 079 / 080)
--   ve farkı [{ id, once, sonra }] olarak fiş yüküyle birlikte gönderir. Sunucu (bu dosya):
--     · BAĞ: fiş bir üretim fişi, emri sunucuda var, emrin rezervasyon_siparis_id'si dolu ve her rezervasyonun siparis_id'si ONA eşit
--       (istemcinin söylediği değil, sunucudaki emir). Rezervasyonun ürünü ve (varsa) renk / ölçü kimliği fişin satırıyla uyuşur.
--     · MİKTAR: [ürün, renk kimliği, ölçü kimliği] başına tüketim artışı ≤ fişin (ve aynı iş vermenin önceki fişlerinin) reçete / elle verilen
--       ÇIKIŞ satırları toplamı; iade düşüşü ≤ "-İade" GİRİŞ satırları toplamı. "-EkMalzeme" çıkışı rezervasyondan düşmez (istemciyle aynı).
--     · DEĞER: satır kilidi altında güncel tuketilen istemcinin "once"suna eşitse "sonra" yazılır; değilse (arada başka cihaz düştü) fark
--       eklenir. Her durumda 0 ≤ tuketilen ≤ miktar (rezervasyonu aşan tüketim engellenmez — kırpılır; aşan kısım istemcide "rezervasyon dışı"
--       uyarısıdır). Sayılar en çok 6 ondalık.
--     · İZ: uygulanan her fark fiş başına `rez_tuketim_iz`e yazılır. Fiş iptal edilince (fis_iptal / fis_iptal_toplu / uretim_sil — hangi yoldan
--       olursa olsun) tetikleyici o izi AYNI işlemde tersine çevirir: geri alma tam olarak uygulanan kadardır, istemcinin yeniden hesabı değil.
--   Aynı istek ikinci kez gelirse fis_kes "zatenVar" döner, fark UYGULANMAZ (iz zaten var): ikinci tüketim yok.
--
-- İŞLEVLER (istemci 1.744.256+; yoksa istemci 1.744.229 yoluna — fis_kes + ayrı yazma — döner, aşağıda KURULUM):
--   fis_kes_rez(p)            = fis_kes(p − rez − rezFisler) + rezervasyon farkı, tek işlem. Dönüş fis_kes'inki + rez (güncel satırlar).
--   fis_iptal_rez(p)          = fis_iptal_toplu(p − rez) + izi olmayan (bu paketten ÖNCE kesilmiş) fişlerin geri alma farkı, tek işlem.
--   rez_tuketim_tamamla(p)    = { istek, rez, rezFisler? }: 178'siz yoldan (`fis_kes`) kesilmiş fişin farkı — açılış defteri (025
--                               `bekleyen:rezTuketim`) ya da 1.744.256'nın fişten hemen sonraki çağrısı (paket o arada kurulmuş olabilir).
--                               Fiş yoksa / iptalse / izi varsa hiçbir şey yazmaz; güncel değeri zaten "sonra" olan satıra dokunmaz.
-- KORUMA: uygulamanın (REST) stok_rezervasyonlari.tuketilen değişikliği yok sayılır (eski değer kalır, hata yok — sipariş kaleminin
--   karşılananındaki kuralla aynı, fis_kalem_karsilanan_koru). Tuketilen'in tek yazarı bu dosyanın işlevleri. Eski istemcinin bekleyen
--   (sonradan gelen) tuketilen yazması da, yeni istemcinin yeniden gönderdiği eski yazma da bu yüzden İKİNCİ KEZ uygulanamaz.
--
-- RET KODLARI: KR146 yük tutarsız (biçim, yinelenen kimlik, 6 haneden fazla ondalık) · KR147 bağ (fiş üretim fişi değil, emir yok / siparişe
--   bağlı değil, rezervasyon başka siparişin, ürün / renk / ölçü fişte yok, önceki fiş başka emrin) · KR148 miktar fişin satırlarını aşıyor ·
--   KR149 rezervasyon sunucuda yok (silinmiş — sayfayı yenileyin). Hepsinde HİÇBİR ŞEY yazılmaz (fiş dahil).
--
-- KURULUM ÖNKOŞULU — ESKİ İSTEMCİ: 1.744.256'dan eski istemci rezervasyonu fiş dışında yazar (1.744.238 de: "178 yok" sonucunu oturum
--   boyunca hatırlıyor, 178 açık oturumda kurulunca eski yoldan yazmaya devam ediyordu — 182 B-178); koruma o yazmayı yok sayacağı için
--   eski istemcide teslimin rezervasyon tüketimi KAYBOLURDU. Bu yüzden dosya `stk_ayar.min_istemci_surum` en az 1.744.256 değilse HİÇBİR
--   ŞEY değiştirmeden durur (eski istemci yazamaz: AT001 "uygulamayı yenileyin"). Sıra (167 on yedinci düzen; 247 hiç yayınlanmadı — 178 kurulurken geri almada iade kaybı ve iç 42883 hatası 256'da kapandı): istemci 1.744.256 yayında →
--   cihazlar 1.744.256+ (181 cihaz kimliğiyle, 179 kullanıcıyla) → min_istemci_surum = '1.744.256' → bu dosya. 1.744.256 her teslimde
--   işlevi yeniden dener ve fişi 178'siz yoldan kestiyse farkı önce `rez_tuketim_tamamla`ya gönderir: açık oturum sırasında kurulum güvenli.
--   Geri alma: 178-rezervasyon-tuketim-geri-al.sql (istemci 1.744.256 işlevi bulamayınca fis_kes + tamamla/REST yoluna döner; min_istemci_surum ayrıca
--   indirilmeden eski istemciye dönülmez). Veri DEĞİŞMEZ (geçmiş rezervasyonlar düzeltilmez; iz yalnız bu dosyadan sonraki fişler için).
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok, başka yerde dolar işareti yok.
begin;

do $$
declare
  v_min text;
begin
  if to_regprocedure('public.fis_kes(jsonb)') is null or to_regprocedure('public.fis_iptal_toplu(jsonb)') is null
     or to_regclass('public.stok_rezervasyonlari') is null or to_regclass('public.stk_varyant') is null then
    raise exception '178: fiş defteri (fis_kes, fis_iptal_toplu) ya da stok_rezervasyonlari kurulu değil — hiçbir şey değiştirilmedi.';
  end if;
  select min_istemci_surum into v_min from public.stk_ayar where id = 'tekil';
  if coalesce(v_min, '') !~ '\A[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\Z'
     or string_to_array(v_min, '.')::int[] < array[1, 744, 256] then
    raise exception '178: stk_ayar.min_istemci_surum en az 1.744.256 olmalı (şu an: %) — eski istemci rezervasyonu fiş dışında yazar; bu paketle o yazma yok sayılır ve tüketim kaybolurdu. Önce bütün cihazların 1.744.256+ olduğunu doğrulayın (179), sonra min_istemci_surum. Hiçbir şey değiştirilmedi.', coalesce(v_min, 'boş');
  end if;
end $$;

alter table public.stk_ayar add column if not exists rez_tuketim_kurulum timestamptz;

-- İZ: fiş başına uygulanan fark. yon: kes (fis_kes_rez / rez_tuketim_tamamla), iptal (tetikleyici — kes izinin tersi), iptal_eski (izi
-- olmayan eski fişin geri alması, fis_iptal_rez). artis = tuketilen'e eklenen (işaretli). Yalnız bu dosyanın işlevleri yazar / okur.
create table if not exists public.rez_tuketim_iz (
  id bigserial primary key,
  fis_id text not null,
  rez_id text not null,
  yon text not null check (yon in ('kes', 'iptal', 'iptal_eski')),
  artis numeric not null,
  once numeric,
  sonra numeric,
  geri_alindi boolean not null default false,
  zaman timestamptz not null default now(),
  kullanici text default lower(auth.jwt() ->> 'email')
);
create index if not exists rez_tuketim_iz_fis on public.rez_tuketim_iz (fis_id);
create index if not exists rez_tuketim_iz_rez on public.rez_tuketim_iz (rez_id);
alter table public.rez_tuketim_iz enable row level security;
revoke all on public.rez_tuketim_iz from public, anon, authenticated;
revoke all on sequence public.rez_tuketim_iz_id_seq from public, anon, authenticated;

-- Güncel satırlar (istemcinin ekranı ve fark tabanı için) — kimlik sırasıyla.
create or replace function public.rez_satirlari(p_idler text[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(r) order by r.id), '[]'::jsonb) from public.stok_rezervasyonlari r where r.id::text = any(p_idler)
$$;
revoke all on function public.rez_satirlari(text[]) from public, anon, authenticated;

-- ÇEKİRDEK — p_fisler: farkı doğrulayan fişler (sırayla; izin yazılacağı fişler), p_rez: [{id, once, sonra}], p_yon: kes | iptal_eski.
-- Çağıran fişleri yazmış / iptal etmiş olmalı (aynı işlem). Döner: dokunulan rezervasyonların güncel satırları.
create or replace function public.rez_tuketim_uygula(p_fisler text[], p_rez jsonb, p_yon text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_rez jsonb := public.stk_dizi(p_rez);
  v_uretim text;
  v_sid text;
  v_hata text;
  v_kap jsonb := '[]'::jsonb;     -- [{fis, urun, renk, olcu, tuk, iad}] — fiş sırasıyla
  v_k jsonb;
  v_i int;
  x jsonb;
  r public.stok_rezervasyonlari;
  v_once numeric; v_sonra numeric; v_d numeric; v_cur numeric; v_hedef numeric; v_a numeric;
  v_tur text; v_kalan numeric; v_m numeric; v_pay jsonb; v_kalan_a numeric;
  v_idler text[] := '{}';
  z record;
begin
  if p_yon not in ('kes', 'iptal_eski') then raise exception 'rez_tuketim_uygula: yön %', p_yon using errcode = '22023'; end if;
  if jsonb_array_length(v_rez) = 0 then return '[]'::jsonb; end if;
  -- KR146 BİÇİM: her girdi { id metin, once sayı ≥ 0, sonra sayı ≥ 0 }, en çok 6 ondalık, kimlik bir kez.
  if exists (select 1 from jsonb_array_elements(v_rez) e
              where jsonb_typeof(e) <> 'object' or coalesce(btrim(e ->> 'id'), '') = ''
                 or jsonb_typeof(e -> 'once') is distinct from 'number' or jsonb_typeof(e -> 'sonra') is distinct from 'number'
                 or (e ->> 'once')::numeric < 0 or (e ->> 'sonra')::numeric < 0
                 or (e ->> 'once')::numeric <> round((e ->> 'once')::numeric, 6) or (e ->> 'sonra')::numeric <> round((e ->> 'sonra')::numeric, 6))
     or (select count(*) from jsonb_array_elements(v_rez)) <> (select count(distinct e ->> 'id') from jsonb_array_elements(v_rez) e) then
    raise exception 'KR146: Rezervasyon tüketim yükü tutarsız (kimlik / önceki / sonraki değer; en çok 6 ondalık, kimlik bir kez). Hiçbir kayıt değişmedi'
      using errcode = 'KR146';
  end if;
  -- KR147 BAĞ — fişler: hepsi üretim fişi, aynı emir; emir sunucuda ve siparişe bağlı.
  select string_agg(distinct coalesce(fid, '?'), ', ') into v_hata from unnest(p_fisler) fid
   where not exists (select 1 from public.stk_fis f where f.id = fid and f.uretim_id is not null
                       and f.iptal = (p_yon = 'iptal_eski'));
  if v_hata is not null or coalesce(array_length(p_fisler, 1), 0) = 0 then
    raise exception 'KR147: Rezervasyon tüketimi bu fişe bağlanamaz (%: üretim fişi değil, emri yok ya da durumu uygun değil). Hiçbir kayıt değişmedi', coalesce(v_hata, 'fiş yok')
      using errcode = 'KR147';
  end if;
  select min(f.uretim_id), count(distinct f.uretim_id) into v_uretim, v_i from public.stk_fis f where f.id = any(p_fisler);
  if v_i <> 1 then
    raise exception 'KR147: Rezervasyon tüketiminin fişleri farklı emirlerin (%). Hiçbir kayıt değişmedi', array_to_string(p_fisler, ', ') using errcode = 'KR147';
  end if;
  select nullif(btrim(coalesce(u.rezervasyon_siparis_id::text, '')), '') into v_sid from public.uretim u where u.id::text = v_uretim;
  if v_sid is null then
    raise exception 'KR147: Emir (%) sunucuda yok ya da bir satış siparişine bağlı değil — rezervasyon tüketimi yazılamaz. Hiçbir kayıt değişmedi', v_uretim
      using errcode = 'KR147';
  end if;
  -- Rezervasyon satırları kimlik sırasıyla kilitlenir (KR149: yok).
  v_idler := array(select e ->> 'id' from jsonb_array_elements(v_rez) e order by e ->> 'id');
  perform 1 from public.stok_rezervasyonlari s where s.id::text = any(v_idler) order by s.id for update;
  select string_agg(i, ', ') into v_hata from unnest(v_idler) i where not exists (select 1 from public.stok_rezervasyonlari s where s.id::text = i);
  if v_hata is not null then
    raise exception 'KR149: Rezervasyon sunucuda yok (%) — bu arada silinmiş (plan geri alma / sipariş iptali). Sayfayı yenileyip yeniden deneyin. Hiçbir kayıt değişmedi', v_hata
      using errcode = 'KR149';
  end if;
  select string_agg(s.id::text || ' (sipariş ' || coalesce(s.siparis_id::text, 'yok') || ')', ', ') into v_hata
    from public.stok_rezervasyonlari s where s.id::text = any(v_idler) and s.siparis_id::text is distinct from v_sid;
  if v_hata is not null then
    raise exception 'KR147: Rezervasyon bu emrin siparişine (%) ait değil: %. Hiçbir kayıt değişmedi', v_sid, v_hata using errcode = 'KR147';
  end if;
  -- Fişlerin satır kapasitesi: [fiş, ürün, renk kimliği, ölçü kimliği] başına reçete / elle ÇIKIŞ (EkMalzeme hariç) ve "-İade" GİRİŞ.
  select coalesce(jsonb_agg(jsonb_build_object('fis', a.fis_id, 'urun', a.urun_id, 'renk', a.renk_id, 'olcu', a.olcu_id, 'tuk', a.tuk, 'iad', a.iad)
                            order by array_position(p_fisler, a.fis_id), a.urun_id, a.renk_id, a.olcu_id), '[]'::jsonb)
    into v_kap
    from (select h.fis_id, h.urun_id::text urun_id, v.renk_id::text renk_id, v.olcu_id::text olcu_id,
                 coalesce(sum(-h.miktar) filter (where h.miktar < 0 and coalesce(h.ek ->> 'uretimFisAdi', '') not like '%-EkMalzeme'), 0) tuk,
                 coalesce(sum(h.miktar) filter (where h.miktar > 0 and coalesce(h.ek ->> 'uretimFisAdi', '') like '%-İade'), 0) iad
            from public.stk_hareket h left join public.stk_varyant v on v.id = h.varyant_id
           where h.fis_id = any(p_fisler)
           group by 1, 2, 3, 4) a;
  -- DOLU KAPASİTE (yayın öncesi madde 3, 6 Aralık): bu fişlerin satırlarına daha önce BAŞKA bir çağrıda yazılmış, geri alınmamış tüketim izi
  -- varsa o kadarı doludur — aynı deri satırı iki rezervasyona birden sayılmaz. Bugün yalnız `rez_tuketim_tamamla`nın kısmi yolunda (önceki
  -- fişte başka rezervasyonun izi var) etkili: `fis_kes_rez` izi olan önceki fişi KR147 ile reddeder, yeni fişin izi yoktur; `iptal_eski`
  -- yalnız izi olmayan fişlerle çağrılır. İz satırı, dağıtımdaki eşleşme kuralıyla (ürün; renk / ölçü kimliği varsa) aynı fişin satırından düşülür.
  if p_yon = 'kes' then
    for z in select i.fis_id, i.artis, s.urun_id::text urun, s.renk_id::text renk, s.olcu_id::text olcu
               from public.rez_tuketim_iz i join public.stok_rezervasyonlari s on s.id::text = i.rez_id
              where i.fis_id = any(p_fisler) and i.yon = 'kes' and not i.geri_alindi and abs(i.artis) >= 0.000001 order by i.id loop
      v_tur := case when z.artis > 0 then 'tuk' else 'iad' end;
      v_kalan := abs(z.artis);
      for v_i in 0 .. jsonb_array_length(v_kap) - 1 loop
        exit when v_kalan < 0.000001;
        v_k := v_kap -> v_i;
        continue when v_k ->> 'fis' is distinct from z.fis_id or v_k ->> 'urun' is distinct from z.urun;
        continue when z.renk is not null and v_k ->> 'renk' is not null and v_k ->> 'renk' <> z.renk;
        continue when z.olcu is not null and v_k ->> 'olcu' is not null and v_k ->> 'olcu' <> z.olcu;
        v_m := least(v_kalan, (v_k ->> v_tur)::numeric);
        continue when v_m <= 0;
        v_kap := jsonb_set(v_kap, array[v_i::text, v_tur], to_jsonb((v_k ->> v_tur)::numeric - v_m));
        v_kalan := v_kalan - v_m;
      end loop;
    end loop;
  end if;

  perform set_config('rez.kapi', 'acik', true);
  for x in select e from jsonb_array_elements(v_rez) e order by e ->> 'id' loop
    select * into r from public.stok_rezervasyonlari s where s.id::text = x ->> 'id';
    v_once := (x ->> 'once')::numeric; v_sonra := (x ->> 'sonra')::numeric; v_d := v_sonra - v_once;
    if abs(v_d) < 0.000001 then continue; end if;
    -- Kapasite türü: kesimde artış tüketim, düşüş iade; eski fiş geri almasında tersi.
    v_tur := case when (p_yon = 'kes') = (v_d > 0) then 'tuk' else 'iad' end;
    v_kalan := abs(v_d);
    v_pay := '[]'::jsonb;
    for v_i in 0 .. jsonb_array_length(v_kap) - 1 loop
      exit when v_kalan < 0.000001;
      v_k := v_kap -> v_i;
      continue when v_k ->> 'urun' is distinct from r.urun_id::text;
      continue when r.renk_id is not null and v_k ->> 'renk' is not null and v_k ->> 'renk' <> r.renk_id::text;
      continue when r.olcu_id is not null and v_k ->> 'olcu' is not null and v_k ->> 'olcu' <> r.olcu_id::text;
      v_m := least(v_kalan, (v_k ->> v_tur)::numeric);
      continue when v_m <= 0;
      v_kap := jsonb_set(v_kap, array[v_i::text, v_tur], to_jsonb((v_k ->> v_tur)::numeric - v_m));
      v_pay := v_pay || jsonb_build_array(jsonb_build_object('fis', v_k ->> 'fis', 'm', v_m));
      v_kalan := v_kalan - v_m;
    end loop;
    if v_kalan >= 0.000001 then
      raise exception 'KR148: Rezervasyon % (%) için % % fişin satırlarını aşıyor (fiş: %, karşılanmayan %). Hiçbir kayıt değişmedi',
        r.id, coalesce(r.urun_ad, r.urun_id::text), case when v_tur = 'tuk' then 'tüketim' else 'iade' end, round(abs(v_d), 6),
        array_to_string(p_fisler, ', '), round(v_kalan, 6) using errcode = 'KR148';
    end if;
    v_cur := coalesce(r.tuketilen, 0);
    v_hedef := case when abs(v_cur - v_once) < 0.000001 then v_sonra else v_cur + v_d end;
    v_hedef := round(least(greatest(v_hedef, 0), coalesce(r.miktar, 0)), 6);
    v_a := v_hedef - v_cur;
    if abs(v_a) < 0.000001 then continue; end if;
    update public.stok_rezervasyonlari set tuketilen = v_hedef where id = r.id;
    -- İz fiş başına: uygulanan (kırpılmış olabilir) fark, kapasitenin kullanıldığı fişlere sırayla paylaştırılır.
    v_kalan_a := abs(v_a);
    for v_k in select y from jsonb_array_elements(v_pay) y loop
      exit when v_kalan_a < 0.000001;
      v_m := least(v_kalan_a, (v_k ->> 'm')::numeric);
      insert into public.rez_tuketim_iz (fis_id, rez_id, yon, artis, once, sonra)
      values (v_k ->> 'fis', r.id::text, p_yon, sign(v_a) * v_m, v_cur, v_hedef);
      v_kalan_a := v_kalan_a - v_m;
    end loop;
  end loop;
  perform set_config('rez.kapi', '', true);
  return public.rez_satirlari(v_idler);
end $$;
revoke all on function public.rez_tuketim_uygula(text[], jsonb, text) from public, anon, authenticated;

-- FİŞ + REZERVASYON — p = fis_kes yükü + rez: [{id, once, sonra}] + rezFisler: [aynı iş vermenin bu çağrıdan ÖNCE kesilmiş fişleri]
-- (080: ara proses kendiliğinden tamamlanınca her biri kendi fişini alır; iş vermenin rezervasyon farkı SON fişle gider, kapasitesi öncekilerin
-- satırlarını da kapsar). Önceki fiş: aynı emrin, iptal edilmemiş, bu paketten sonra ve son 30 dakikada kesilmiş, henüz izi olmayan fiş.
create or replace function public.fis_kes_rez(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_rez jsonb := public.stk_dizi(p -> 'rez');
  v_once text[] := array(select jsonb_array_elements_text(public.stk_dizi(p -> 'rezFisler')));
  v_kurulum timestamptz;
  r jsonb;
  v_fis text;
  v_hata text;
begin
  r := public.fis_kes(p - 'rez' - 'rezFisler');
  v_fis := r ->> 'fisNo';
  if jsonb_array_length(v_rez) = 0 then return r || jsonb_build_object('rez', '[]'::jsonb, 'rezSunucu', true); end if;
  -- AYNI İSTEK İKİNCİ KEZ (yanıt kaybı): fiş ilk çağrıda kesildi ve fark AYNI işlemde uygulandı — yeniden uygulanmaz.
  if coalesce((r ->> 'zatenVar')::boolean, false) then
    return r || jsonb_build_object('rez', public.rez_satirlari(array(select e ->> 'id' from jsonb_array_elements(v_rez) e)), 'rezSunucu', true,
      'rezZatenUygulandi', exists (select 1 from public.rez_tuketim_iz z where z.fis_id = any(v_once || v_fis) and z.yon = 'kes'));
  end if;
  select rez_tuketim_kurulum into v_kurulum from public.stk_ayar where id = 'tekil';
  select string_agg(o, ', ') into v_hata from unnest(v_once) o
   where not exists (select 1 from public.stk_fis f, public.stk_fis a where f.id = o and a.id = v_fis and f.uretim_id = a.uretim_id
                       and not f.iptal and f.olusturma >= greatest(coalesce(v_kurulum, now()), now() - interval '30 minutes'))
      or exists (select 1 from public.rez_tuketim_iz z where z.fis_id = o);
  if v_hata is not null then
    raise exception 'KR147: Önceki fiş (%) bu iş vermenin fişi olarak kullanılamaz (başka emrin, iptal, eski ya da rezervasyonu zaten uygulanmış). Hiçbir kayıt değişmedi', v_hata
      using errcode = 'KR147';
  end if;
  return r || jsonb_build_object('rez', public.rez_tuketim_uygula(v_once || v_fis, v_rez, 'kes'), 'rezSunucu', true);
end $$;
revoke all on function public.fis_kes_rez(jsonb) from public, anon;
grant execute on function public.fis_kes_rez(jsonb) to authenticated;

-- İPTAL + REZERVASYON — p = fis_iptal_toplu yükü + rez (istemcinin geri alma farkı). İzi olan fişlerin geri alması tetikleyicide (aşağıda,
-- tam olarak uygulanan kadar); istemcinin farkı YALNIZ izi olmayan (bu paketten önce kesilmiş) fişler için, o fişlerin satırlarıyla
-- doğrulanarak uygulanır. Döner: fis_iptal_toplu'nunki + rez (dokunulan rezervasyonların güncel satırları).
create or replace function public.fis_iptal_rez(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_rez jsonb := public.stk_dizi(p -> 'rez');
  r jsonb;
  v_hedef text[];
  v_eski text[];
  v_idler text[];
begin
  r := public.fis_iptal_toplu(p - 'rez');
  -- Bu çağrının iptal ettiği fişler (bağlı fiş dahil; "zaten iptal" olanlar hariç — onların etkisi önceki çağrıda).
  v_hedef := array(select distinct x from (
                select y ->> 'fisNo' x from jsonb_array_elements(public.stk_dizi(r -> 'fisler')) y where not coalesce((y ->> 'zatenIptal')::boolean, false)
                union all select y ->> 'bagliFisNo' from jsonb_array_elements(public.stk_dizi(r -> 'fisler')) y
                 where not coalesce((y ->> 'zatenIptal')::boolean, false)) q where x is not null);
  v_eski := array(select f from unnest(v_hedef) f where not exists (select 1 from public.rez_tuketim_iz z where z.fis_id = f and z.yon = 'kes')
                    and exists (select 1 from public.stk_fis s where s.id = f and s.uretim_id is not null));
  v_idler := array(select distinct z.rez_id from public.rez_tuketim_iz z where z.fis_id = any(v_hedef) and z.yon = 'iptal')
          || array(select e ->> 'id' from jsonb_array_elements(v_rez) e);
  if jsonb_array_length(v_rez) > 0 and coalesce(array_length(v_eski, 1), 0) > 0 then
    perform public.rez_tuketim_uygula(v_eski, v_rez, 'iptal_eski');
  end if;
  return r || jsonb_build_object('rez', public.rez_satirlari(v_idler), 'rezSunucu', true,
    'rezEskiUygulandi', jsonb_array_length(v_rez) > 0 and coalesce(array_length(v_eski, 1), 0) > 0);
end $$;
revoke all on function public.fis_iptal_rez(jsonb) from public, anon;
grant execute on function public.fis_iptal_rez(jsonb) to authenticated;

-- GEÇ TAMAMLAMA — 178'siz yoldan kesilmiş fişin rezervasyon farkı: 1.744.229+ açılış defteri (025 `bekleyen:rezTuketim`; yanıt kaybı, ya da
-- REST yazması 178 kurulduktan sonra gidip yok sayıldı) ve 1.744.256'nın fişten hemen sonraki çağrısı (fiş `fis_kes` ile kesildi çünkü o an
-- `fis_kes_rez` yoktu; bu arada kurulduysa fark burada uygulanır). p = { istek, rez, rezFisler? }.
--   Fiş yok → { fisYok } · iptal → { iptal } · bu fişe (ya da önceki fişlerinden birine) fark zaten uygulandıysa → { zatenUygulandi }.
--   ÇİFT TÜKETİME KARŞI (1.744.247, kullanıcı: "Normal çalışmada ve yanıt kaybında çift tüketim oluşmasın"): fiş 178'siz yoldan kesildiğinde
--   REST yazması 178'den ÖNCE tutmuş ama girdinin silinmesi kaybolmuş olabilir (sayfa yazma ile silme arasında kapandı) — güncel değer zaten
--   "sonra"dır; o satır ATLANIR (istemcinin 1.744.229 kuralıyla aynı: "zaten sonra ise dokunma"). Öteki satırlar bugünkü kuralla (güncel =
--   önce ise sonra, değilse fark eklenir; 0 ≤ tuketilen ≤ miktar), fişin satırlarıyla doğrulanarak.
--   `rezFisler` (080 ara proses, çok fişli iş verme): aynı emrin, iptal edilmemiş, izi olmayan ve ana fişten en çok 30 dakika önce kesilmiş
--   fişler — kapasiteye katılır (fis_kes_rez ile aynı); uymayan → KR147.
create or replace function public.rez_tuketim_tamamla(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_istek text := nullif(btrim(coalesce(p ->> 'istek', '')), '');
  f public.stk_fis;
  v_rez jsonb := public.stk_dizi(p -> 'rez');
  v_once text[] := array(select jsonb_array_elements_text(public.stk_dizi(p -> 'rezFisler')));
  v_idler text[];
  v_kapsanan text[];
  v_kalan jsonb;
  v_hata text;
begin
  perform public.stk_yetki(array['uretim', 'fisler', 'stok'], 'kaydetme');
  if v_istek is null then raise exception 'İstek kimliği yok' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('fis_kes:' || v_istek));
  select * into f from public.stk_fis s where s.istek = v_istek;
  if not found then return jsonb_build_object('fisYok', true); end if;
  if f.iptal then return jsonb_build_object('fisNo', f.id, 'iptal', true); end if;
  v_idler := array(select e ->> 'id' from jsonb_array_elements(v_rez) e where coalesce(e ->> 'id', '') <> '' order by e ->> 'id');
  -- ZATEN UYGULANDI — SATIR BAŞINA (yayın öncesi madde 3, 6 Aralık): eskiden bu fişlerden (ana fiş + rezFisler) HERHANGİ birinde HERHANGİ bir
  -- iz varsa bütün çağrı "zatenUygulandi" dönüyordu. Çok fişli iş vermede önceki fişte BAŞKA bir rezervasyonun izi varken (ör. o fişin kendi
  -- isteğiyle daha önce tamamlanmış) bu çağrının öteki rezervasyonları hiç uygulanmıyor, istemci yanıtı onay sayıp defter girdisini siliyordu
  -- → tüketim sessizce eksik (test/inceleme/uc-madde-sunucu.js M3, önce: REZ2 0 kaldı). Artık bir satır yalnız KENDİ rezervasyonunun bu
  -- fişlerde `kes` izi varsa kapsanmış sayılır; farkı olan her satır kapsanmışsa çağrı "zatenUygulandi" (yanıt kaybı / yeniden deneme — çift
  -- tüketim yok, eskisiyle aynı), değilse kapsanmayanlar uygulanır (kapsananlar atlanır), dolu kapasite düşülerek (rez_tuketim_uygula).
  v_kapsanan := array(select distinct z.rez_id from public.rez_tuketim_iz z where (z.fis_id = f.id or z.fis_id = any(v_once)) and z.yon = 'kes');
  if exists (select 1 from public.rez_tuketim_iz z where z.fis_id = f.id or z.fis_id = any(v_once))
     and not exists (select 1 from jsonb_array_elements(v_rez) e
                      where not ((e ->> 'id') = any(v_kapsanan))
                        and not (jsonb_typeof(e -> 'once') = 'number' and jsonb_typeof(e -> 'sonra') = 'number'
                                 and abs((e ->> 'sonra')::numeric - (e ->> 'once')::numeric) < 0.000001)) then
    return jsonb_build_object('fisNo', f.id, 'zatenUygulandi', true, 'rez', public.rez_satirlari(v_idler));
  end if;
  select string_agg(o, ', ') into v_hata from unnest(v_once) o
   where not exists (select 1 from public.stk_fis x where x.id = o and x.id <> f.id and x.uretim_id = f.uretim_id and not x.iptal
                       and x.olusturma between f.olusturma - interval '30 minutes' and f.olusturma);
  if v_hata is not null then
    raise exception 'KR147: Önceki fiş (%) bu iş vermenin fişi olarak kullanılamaz (başka emrin, iptal ya da eski). Hiçbir kayıt değişmedi', v_hata
      using errcode = 'KR147';
  end if;
  -- Zaten "sonra"da olan satırlar (yukarıdaki ÇİFT TÜKETİME KARŞI) satır kilidi altında ayıklanır; biçim / bağ / miktar denetimi kalanlarda.
  perform 1 from public.stok_rezervasyonlari s where s.id::text = any(v_idler) order by s.id for update;
  v_kalan := coalesce((select jsonb_agg(e) from jsonb_array_elements(v_rez) e
                        where not ((e ->> 'id') = any(v_kapsanan))
                          and not exists (select 1 from public.stok_rezervasyonlari s
                                           where s.id::text = e ->> 'id' and jsonb_typeof(e -> 'once') = 'number' and jsonb_typeof(e -> 'sonra') = 'number'
                                             and abs((e ->> 'sonra')::numeric - (e ->> 'once')::numeric) >= 0.000001
                                             and abs(coalesce(s.tuketilen, 0) - (e ->> 'sonra')::numeric) < 0.000001)), '[]'::jsonb);
  perform public.rez_tuketim_uygula(v_once || f.id, v_kalan, 'kes');
  return jsonb_build_object('fisNo', f.id, 'rez', public.rez_satirlari(v_idler),
    'atlanan', jsonb_array_length(v_rez) - jsonb_array_length(v_kalan));
end $$;
revoke all on function public.rez_tuketim_tamamla(jsonb) from public, anon;
grant execute on function public.rez_tuketim_tamamla(jsonb) to authenticated;

-- İPTALDE İZ TERSİNE (hangi yoldan iptal edilirse edilsin: fis_iptal, fis_iptal_toplu, uretim_sil). Uygulanan kadar geri; satır bu arada
-- silindiyse (plan geri alma) atlanır. Kilit: rezervasyon satırları kimlik sırasıyla.
create or replace function public.rez_fis_iptal_tetik() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  z record;
  v_cur numeric; v_miktar numeric; v_hedef numeric;
begin
  if not (new.iptal and not coalesce(old.iptal, false)) then return null; end if;
  perform 1 from public.stok_rezervasyonlari s
   where s.id::text in (select rez_id from public.rez_tuketim_iz where fis_id = new.id and yon = 'kes' and not geri_alindi)
   order by s.id for update;
  perform set_config('rez.kapi', 'acik', true);
  for z in select * from public.rez_tuketim_iz where fis_id = new.id and yon = 'kes' and not geri_alindi order by rez_id, id loop
    select coalesce(s.tuketilen, 0), coalesce(s.miktar, 0) into v_cur, v_miktar from public.stok_rezervasyonlari s where s.id::text = z.rez_id;
    if found then
      v_hedef := round(least(greatest(v_cur - z.artis, 0), v_miktar), 6);
      if abs(v_hedef - v_cur) >= 0.000001 then
        update public.stok_rezervasyonlari set tuketilen = v_hedef where id::text = z.rez_id;
      end if;
      insert into public.rez_tuketim_iz (fis_id, rez_id, yon, artis, once, sonra) values (new.id, z.rez_id, 'iptal', v_hedef - v_cur, v_cur, v_hedef);
    end if;
    update public.rez_tuketim_iz set geri_alindi = true where id = z.id;
  end loop;
  perform set_config('rez.kapi', '', true);
  return null;
end $$;
revoke all on function public.rez_fis_iptal_tetik() from public, anon, authenticated;
drop trigger if exists rez_fis_iptal on public.stk_fis;
create trigger rez_fis_iptal after update of iptal on public.stk_fis for each row execute function public.rez_fis_iptal_tetik();

-- KORUMA: uygulamanın tuketilen değişikliği yok sayılır (eski değer kalır). SQL Editor / sunucu fonksiyonu (jwt yok) ve bu dosyanın işlevleri
-- (rez.kapi) yazabilir. Yeni satır (planlama, çöpten geri yükleme) serbest.
create or replace function public.rez_tuketilen_koru() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tuketilen is distinct from old.tuketilen and auth.jwt() is not null
     and coalesce(current_setting('rez.kapi', true), '') <> 'acik'
     and exists (select 1 from public.stk_ayar where id = 'tekil' and rez_tuketim_kurulum is not null) then
    new.tuketilen := old.tuketilen;
  end if;
  return new;
end $$;
revoke all on function public.rez_tuketilen_koru() from public, anon, authenticated;
drop trigger if exists rez_tuketilen_koru on public.stok_rezervasyonlari;
create trigger rez_tuketilen_koru before update on public.stok_rezervasyonlari for each row execute function public.rez_tuketilen_koru();

update public.stk_ayar set rez_tuketim_kurulum = coalesce(rez_tuketim_kurulum, now()) where id = 'tekil';

commit;
