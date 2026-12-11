-- ╔══ KURULMAYACAK (11 Aralık, kullanıcı: "Eski 205/206 dosyalarını kurulabilir seçenek olarak sunma.") ════════════════════════════╗
-- ║ Bu dosya BIRAKILDI ve canlıya KURULMAYACAK. Gövdeleri ESKİ 178 rez_tuketim_uygula'nın (4b1d8062) üstüne yazılmıştı; canlıdaki 178    ║
-- ║ (348a156: DOLU KAPASİTE + satır başına geç tamamlama, 11 Aralık 207 ile doğrulandı) üstüne kurulsaydı DOLU KAPASİTE'yi silerdi,     ║
-- ║ geri alması da onu geri getirmezdi. Yerine 210-rez-sunucu-hesap-uygula.sql / 210-rez-sunucu-hesap-geri-al.sql. Yanlışlıkla          ║
-- ║ çalıştırılırsa aşağıdaki ilk blok HİÇBİR ŞEY değiştirmeden durur (işlem geri alınır). Dosya yalnız kayıt ve önceki sınamaların       ║
-- ║ yeniden üretimi için duruyor; yerel betik gerekirse ilk bloğun "raise" satırını yalnız yerel kopyada kaldırır.                       ║
-- ╚════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
-- 206 GERİ AL — sunucu hesabı kaldırılır: rez_tuketim_uygula 205 gövdesine (8f98a96fb8ee0539c263a2472d2efd51), fis_kes_rez ve
-- rez_fis_iptal_tetik 178 gövdelerine (ef764b01263487d95e6e9bd494b8b2cd, f7e2edd55b159602292fe6b91f8b410d), fis_iptal_rez 178 gövdesine
-- (a35d2794c78c1b562b3840baf1ab6ce2) döner; tetikleyici rez_sunucu_hesap,
-- tetikleyici rez_sunucu_kilit, işlevler rez_sunucu_hesap / rez_sunucu_tetik / rez_sunucu_kilit ve tablo rez_sunucu_fis silinir.
-- YEREL HAZIRLIK — canlıda AYRI ONAY. Yalnız dört gövde de 206'nınkiyse çalışır; değilse hiçbir şey değiştirmeden durur. İstemci değişmez.
-- Veri değişmez: 206'nın yazdığı izler (fark 0 olanlar dahil) kalır; fiş iptali onları 205'te de aynı biçimde tersine çevirir.
-- BEDELİ: İC1, İC2, İCİ yeniden AÇILIR — rezervasyon doğruluğu yine istemcinin yüküne kalır; KR161 / KR162 kalkar (stok + alış rezervasyonlu
-- siparişte iadeli teslim 205'in istemci hesabıyla yeniden kaydedilir). Geri almadan önce kesilmiş, sunucunun işlediği ara proses fişi
-- sonraki iş vermede rezFisler olarak gelirse 178'in KR147'si döner (izi var) — iş verme o an yeniden denenir. Teslim ile önceki teslimin
-- iptali AYNI ANDA gelirse kilitlenme (40P01) yeniden olası olur (205'te ölçüldü; PostgreSQL birini geri alır, yarım kayıt kalmaz).
-- 178'e dönmek için bundan SONRA 205-rez-iade-mahsup-geri-al.sql.
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok, başka yerde dolar işareti yok.
begin;

do $$
begin
  raise exception '206 geri al KURULMAYACAK (11 Aralık kararı): yerine 210-rez-sunucu-hesap-uygula.sql / 210-rez-sunucu-hesap-geri-al.sql — hiçbir şey değiştirilmedi.';
  if to_regprocedure('public.rez_sunucu_hesap(text[],text)') is null
     or (select md5(prosrc) from pg_proc where oid = 'public.rez_tuketim_uygula(text[],jsonb,text)'::regprocedure) <> '071ddb5543752a9026909d05ea24baa9'
     or (select md5(prosrc) from pg_proc where oid = 'public.fis_kes_rez(jsonb)'::regprocedure) <> '9d71a7a9f9b7f7f2906f8e13ebc93ed8'
     or (select md5(prosrc) from pg_proc where oid = 'public.rez_fis_iptal_tetik()'::regprocedure) <> 'fb39c643d8fc466f41580be551a22f2e'
     or (select md5(prosrc) from pg_proc where oid = 'public.fis_iptal_rez(jsonb)'::regprocedure) <> '5decbaba07943dde802494825e4d7ec7' then
    raise exception '206 geri al: kurulu gövdeler 206 değil — hiçbir şey değiştirilmedi.';
  end if;
end $$;

drop trigger if exists rez_sunucu_hesap on public.stk_fis;
drop trigger if exists rez_sunucu_kilit on public.stk_fis;
drop function if exists public.rez_sunucu_kilit();
drop function if exists public.rez_sunucu_tetik();
drop function if exists public.rez_sunucu_hesap(text[], text);
drop table if exists public.rez_sunucu_fis;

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
  g record; v_tuk numeric; v_iad numeric; v_rmik numeric; v_rtuk numeric; v_rkal numeric; v_dus numeric; v_rz numeric; v_iadeR numeric; v_bek numeric;   -- 204
  v_net numeric; v_onc numeric;   -- 205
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

  -- 204 — İADE ÖNCE AYNI TÜKETİMİN REZERVASYONSUZ KISMINA MAHSUP (denetim 467 H2, istemci 1.744.483 `teslimRezervasyonHesapla` ile AYNI).
  -- Hata: elle 4 m verilen 6 çiftlik işte (rezervasyon 3 m) teslim 4 m düşüyor — 3 m rezervasyondan, 1 m rezervasyonsuz; formun
  -- önerdiği 1 m artan "-İade" olarak dönünce istemci onu REZERVASYONA iade ediyordu: tüketilen 2, emir bitince 1 m hayalet ayrılmış.
  -- Kural: bu çağrının fişlerindeki "-İade" girişi önce aynı çağrının rezervasyonu aşan (rezervasyonsuz) çıkışına mahsup edilir,
  -- yalnız artanı rezervasyona döner. Sunucu bu kez yalnız sınır değil SONUCU denetler: anahtar (ürün, renk, ölçü) başına
  --   K = Σ max(0, miktar − tüketilen) siparişin o anahtardaki bütün stok rezervasyonlarında (güncel, kilitli), T0 = Σ tüketilen
  --   düş = min(K, çıkış) · rezsiz = çıkış − düş · iadeRez = min(T0 + düş, max(0, iade − rezsiz)) · beklenen net = düş − iadeRez
  -- ve istemcinin o anahtardaki rezervasyon farklarının toplamı bununla EŞİT değilse KR160 (hiçbir şey yazılmaz — fiş dahil).
  -- Kapsam (bilerek dar; yanlış ret üretmemek için):
  --   · yalnız 'kes' yönü ve çağrıda o anahtar için "-İade" girişi VARSA (iadesiz teslimin kuralı değişmedi, sınır denetimi aynı);
  --   · istemcinin bütün "once" değerleri sunucudaki güncel tüketilene eşitse (arada başka cihaz yazdıysa bugünkü ek-fark kuralı);
  --   · siparişin bu ürün için ALIŞ rezervasyonu yoksa (alış rezervasyonu siparis_kalemleri.rezervasyonlar içinde, ad eşleşmesiyle;
  --     sunucu onu hesaba katmaz — o durumda yalnız bugünkü sınır denetimi).
  -- 205 — ÖNCEKİ TESLİMLER (H3, istemci 1.744.485 `oncekiRezervasyonsuzHesapla` ile AYNI): artan artık önceden doldurulmuyor; fazla verilen
  -- malzeme ilk (kısmi) teslimde rezervasyonsuz tüketilir, fiziksel olarak SONRAKİ teslimde döner. Havuza siparişin önceki teslimlerinden
  -- kalan rezervasyonsuz kısım da girer: net = Σ çıkış (EkMalzeme hariç) − Σ "-İade" — siparişe bağlı bütün emirlerin (uretim.rezervasyon_
  -- siparis_id) iptal edilmemiş üretim hareketlerinde, bu çağrının fişleri hariç; önceki = max(0, net − T0); rezsiz = çıkış − düş + önceki.
  if p_yon = 'kes' then
    for g in select s.urun_id::text urun, s.renk_id::text renk, s.olcu_id::text olcu,
                    sum((e ->> 'sonra')::numeric - (e ->> 'once')::numeric) d,
                    bool_and(abs(coalesce(s.tuketilen, 0) - (e ->> 'once')::numeric) < 0.000001) taze
               from jsonb_array_elements(v_rez) e join public.stok_rezervasyonlari s on s.id::text = e ->> 'id'
              group by 1, 2, 3 loop
      v_tuk := 0; v_iad := 0;
      for v_i in 0 .. jsonb_array_length(v_kap) - 1 loop
        v_k := v_kap -> v_i;
        continue when v_k ->> 'urun' is distinct from g.urun;
        continue when g.renk is not null and v_k ->> 'renk' is not null and v_k ->> 'renk' <> g.renk;
        continue when g.olcu is not null and v_k ->> 'olcu' is not null and v_k ->> 'olcu' <> g.olcu;
        v_tuk := v_tuk + (v_k ->> 'tuk')::numeric; v_iad := v_iad + (v_k ->> 'iad')::numeric;
      end loop;
      continue when v_iad < 0.000001 or not g.taze;
      continue when exists (select 1 from public.siparis_kalemleri k join public.siparisler sp on sp.id = k.siparis_id
                             where sp.tip = 'Alış' and k.urun_id::text = g.urun and jsonb_typeof(k.rezervasyonlar) = 'array'
                               and exists (select 1 from jsonb_array_elements(k.rezervasyonlar) re where re ->> 'siparisId' = v_sid));
      select coalesce(sum(greatest(coalesce(s.miktar, 0) - coalesce(s.tuketilen, 0), 0)), 0), coalesce(sum(s.tuketilen), 0) into v_rmik, v_rtuk from public.stok_rezervasyonlari s
       where s.siparis_id::text = v_sid and s.urun_id::text = g.urun
         and s.renk_id::text is not distinct from g.renk and s.olcu_id::text is not distinct from g.olcu;
      -- 205: siparişin önceki teslimlerinden kalan rezervasyonsuz tüketim (renk / ölçü kimliği boşsa eşleşir — v_kap ile aynı kural).
      select coalesce(sum(case when h.miktar < 0 and coalesce(h.ek ->> 'uretimFisAdi', '') not like '%-EkMalzeme' then -h.miktar
                               when h.miktar > 0 and coalesce(h.ek ->> 'uretimFisAdi', '') like '%-İade' then -h.miktar else 0 end), 0)
        into v_net
        from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
             join public.uretim u on u.id::text = h.uretim_id::text
             left join public.stk_varyant v on v.id = h.varyant_id
       where u.rezervasyon_siparis_id::text = v_sid and h.urun_id::text = g.urun
         and not coalesce(f.iptal, false) and not coalesce(h.iptal, false) and f.uretim_id is not null
         and h.fis_id <> all(p_fisler)
         and (g.renk is null or v.renk_id is null or v.renk_id::text = g.renk)
         and (g.olcu is null or v.olcu_id is null or v.olcu_id::text = g.olcu);
      v_onc := greatest(v_net - v_rtuk, 0);
      v_rkal := v_rmik;   -- satır satır kalan (istemci stokRezervasyonTuket de satır başına max(0, miktar − tüketilen) alır)
      v_dus := least(v_rkal, v_tuk);
      v_rz := v_tuk - v_dus + v_onc;
      v_iadeR := least(v_rtuk + v_dus, greatest(v_iad - v_rz, 0));
      v_bek := round(v_dus - v_iadeR, 6);
      if abs(g.d - v_bek) >= 0.000001 then
        raise exception 'KR160: Rezervasyon tüketimi iade kuralıyla uyuşmuyor (ürün %): çıkış %, iade %, rezervasyon kalanı %, önceki teslimlerin rezervasyonsuzu % → beklenen net %, gönderilen %. İade önce rezervasyonu aşan tüketime mahsup edilir; uygulamayı yenileyin (1.744.485+). Hiçbir kayıt değişmedi',
          g.urun, round(v_tuk, 6), round(v_iad, 6), round(v_rkal, 6), round(v_onc, 6), v_bek, round(g.d, 6) using errcode = 'KR160';
      end if;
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

commit;
