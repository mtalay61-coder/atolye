-- ╔══ KURULMAYACAK (11 Aralık, kullanıcı: "Eski 205/206 dosyalarını kurulabilir seçenek olarak sunma.") ════════════════════════════╗
-- ║ Bu dosya BIRAKILDI ve canlıya KURULMAYACAK. Gövdeleri ESKİ 178 rez_tuketim_uygula'nın (4b1d8062) üstüne yazılmıştı; canlıdaki 178    ║
-- ║ (348a156: DOLU KAPASİTE + satır başına geç tamamlama, 11 Aralık 207 ile doğrulandı) üstüne kurulsaydı DOLU KAPASİTE'yi silerdi,     ║
-- ║ geri alması da onu geri getirmezdi. Yerine 210-rez-sunucu-hesap-uygula.sql / 210-rez-sunucu-hesap-geri-al.sql. Yanlışlıkla          ║
-- ║ çalıştırılırsa aşağıdaki ilk blok HİÇBİR ŞEY değiştirmeden durur (işlem geri alınır). Dosya yalnız kayıt ve önceki sınamaların       ║
-- ║ yeniden üretimi için duruyor; yerel betik gerekirse ilk bloğun "raise" satırını yalnız yerel kopyada kaldırır.                       ║
-- ╚════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
-- 205 GERİ AL — rez_tuketim_uygula 178 gövdesine (md5 4b1d80621b5982f4f9a4f5df90013271) döner. YEREL HAZIRLIK — canlıda AYRI ONAY.
-- Yalnız gövde bu paketinkiyse (8f98a96fb8ee0539c263a2472d2efd51) çalışır; başka gövdede hiçbir şey değiştirmeden durur. Veri değişmez.
-- Geri dönüş istemcisi (1.744.486 = 467 kodu) bu dosyadan SONRA yayına alınır; min_istemci_surum değişmez (486 ≥ 485).
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok, başka yerde dolar işareti yok.
begin;

do $$
begin
  raise exception '205 geri al KURULMAYACAK (11 Aralık kararı): yerine 210-rez-sunucu-hesap-uygula.sql / 210-rez-sunucu-hesap-geri-al.sql — hiçbir şey değiştirilmedi.';
  if to_regprocedure('public.rez_tuketim_uygula(text[],jsonb,text)') is null
     or (select md5(prosrc) from pg_proc where oid = 'public.rez_tuketim_uygula(text[],jsonb,text)'::regprocedure) <> '8f98a96fb8ee0539c263a2472d2efd51' then
    raise exception '205 geri al: rez_tuketim_uygula 205 gövdesi değil — hiçbir şey değiştirilmedi.';
  end if;
end $$;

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

commit;
