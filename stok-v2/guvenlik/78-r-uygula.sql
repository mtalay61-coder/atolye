-- =====================================================================================================================
--  78-r-uygula.sql — ÜRETİLDİ (stok-v2/guvenlik/78-r-uret.py; ELLE DÜZENLENMEZ).
--  PAKET R — reçete satırındaki hammadde renk / ölçü kimliği sunucuda doğrulanır; reçeteye bağlı tüketimde eksik / çelişkili / pasif satır reddedilir.
--  VERİYE DOKUNMAZ: mevcut reçete satırları dönüştürülmez, doldurulmaz; yer tutucu satırlardaki kimlik alanı değiştirilmez (yok sayılır).
--  Yalnız bundan sonra DEĞİŞEN reçete satırına ve receteSatirId taşıyan tüketim satırına bakar; eski istemcinin yazmaları bugünkü gibi çalışır.
--  SQL Editor: dosyanın TAMAMINI yapıştırıp bir kez Run. İlk ifade (do bloğu) ya bütünüyle uygulanır ya hiç; ikinci ifade salt okur.
-- =====================================================================================================================
do $$
declare
  tanim text; n int;
begin
  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then
    raise exception 'Paket R postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;
  end if;
  if to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null or (select position('KR077' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_varyant_coz_k(jsonb)'))
     or to_regprocedure('public.stk_fis_kaydet(jsonb)') is null or to_regprocedure('public.stk_yaz(jsonb)') is null or to_regprocedure('public.stk_yer_tutucu_mu(text)') is null
     or not exists (select 1 from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'tanim_kimlik_koru' and g.tgrelid = 'public.uretim'::regclass) then
    raise exception 'Paket R önkoşulu eksik (Paket Y yer tutucu kuralıyla ve Paket S — üretim emrine kimlik yazan tetikleyici — kurulu olmalı). Hiçbir şey değişmedi.';
  end if;
  drop function if exists public.rct_satir_denetle(jsonb, jsonb);   -- önceki sürümlerin iki parametreli hâli
  create or replace function public.rct_satir_denetle(yeni jsonb, eski jsonb, mamul text) returns jsonb language plpgsql stable security definer set search_path = public as 'declare
  x jsonb := yeni;
  hid text := nullif(btrim(coalesce(yeni ->> ''hammaddeUrunId'', '''')), '''');
  rad text := yeni ->> ''renk''; rid text := nullif(btrim(coalesce(yeni ->> ''renkId'', '''')), '''');
  oad text := yeni ->> ''beden''; oid_ text := nullif(btrim(coalesce(yeni ->> ''olcuId'', '''')), '''');
  mrad text := yeni ->> ''mamulRenk''; mrid text := nullif(btrim(coalesce(yeni ->> ''mamulRenkId'', '''')), '''');
  mbad text := yeni ->> ''mamulBeden''; moid text := nullif(btrim(coalesce(yeni ->> ''mamulOlcuId'', '''')), '''');
  hadi text; tip text; k_ad text; k_tur text; n int; aday text; bayat boolean; h_ayni boolean; m_ayni boolean; madi text; mtip text;
begin
  -- DEĞİŞMEYEN TARAF DOĞRULANMAZ (eski, çelişkili de olsa kaydı engellemez). Satırın iki tarafı AYRI izlenir:
  --   hammadde tarafı: hammadde, renk adı / kimliği, ölçü adı / kimliği      mamul tarafı: mamul rengi adı / kimliği, mamul bedeni adı / kimliği
  -- Miktar, birim, proses, açıklama hiçbir tarafı değiştirmez. Mamul rengi yeniden adlandırılınca yalnız mamul tarafı doğrulanır.
  h_ayni := eski is not null and (eski ->> ''hammaddeUrunId'') is not distinct from (yeni ->> ''hammaddeUrunId'') and (eski ->> ''renk'') is not distinct from (yeni ->> ''renk'')
     and nullif(eski ->> ''renkId'', '''') is not distinct from rid and (eski ->> ''beden'') is not distinct from (yeni ->> ''beden'') and nullif(eski ->> ''olcuId'', '''') is not distinct from oid_;
  m_ayni := eski is not null and (eski ->> ''mamulRenk'') is not distinct from (yeni ->> ''mamulRenk'') and nullif(eski ->> ''mamulRenkId'', '''') is not distinct from mrid
     and (eski ->> ''mamulBeden'') is not distinct from (yeni ->> ''mamulBeden'') and nullif(eski ->> ''mamulOlcuId'', '''') is not distinct from moid;
  if h_ayni and m_ayni then return yeni; end if;
  if not h_ayni and hid is not null then   -- hammaddesi henüz seçilmemiş taslak satırda hammadde tarafı yok
  select ad, coalesce(nullif(btrim(olcu_tipi), ''''), ''Beden'') into hadi, tip from public.urunler where id = hid;
  if not found then raise exception ''KR080: Reçete satırındaki hammadde kayıtlı değil (%) — reçete kaydedilmedi.'', coalesce(yeni ->> ''hammaddeAd'', hid) using errcode = ''KR080''; end if;
  -- RENK. Adı yer tutucu ("Standart" / boş) satır renksizdir: kimlik alanı ne taşırsa taşısın doğrulanmaz, değiştirilmez.
  if rid is not null and not public.stk_yer_tutucu_mu(rad) then
    select ad into k_ad from public.stk_renk where id = rid;
    if not found or public.stk_nrm(k_ad) is distinct from public.stk_nrm(rad) then
      -- BAYAT KİMLİK: ad değişti, kimlik eski satırdakiyle aynı kaldı (kimliği güncellemeyen istemci). Reddedilmez; kimlik yeniden bulunur.
      bayat := eski is not null and nullif(eski ->> ''renkId'', '''') is not distinct from rid and (eski ->> ''renk'') is distinct from (yeni ->> ''renk'');
      if not bayat then
        if k_ad is null then raise exception ''KR084: "%" satırındaki renk kimliği kayıtlı değil — reçete kaydedilmedi. Sayfayı yenileyip rengi yeniden seçin.'', hadi using errcode = ''KR084''; end if;
        raise exception ''KR081: "%" satırında renk adı "%" ile kimliğin adı "%" çelişiyor — hangisi doğru belli değil, reçete kaydedilmedi.'', hadi, btrim(rad), k_ad using errcode = ''KR081'';
      end if;
      select count(distinct v.renk_id), min(v.renk_id) into n, aday from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = hid and public.stk_nrm(r.ad) = public.stk_nrm(rad);
      if n = 1 then x := jsonb_set(x, ''{renkId}'', to_jsonb(aday)); else x := x - ''renkId''; end if;
    end if;
  end if;
  -- YENİ PASİF BAĞLANTI ENGELLENİR (sürüm 6, inceleme bulgusu): yeni satırda ya da BAĞLANTISI DEĞİŞEN alanda (ad ya da kimlik eski satırdan
  -- farklı) kimlik pasif bir kayda çıkıyorsa reçete kaydedilmez. Eski satırın değişmeyen pasif bağlantısı (ör. yalnız ölçüsü ya da miktarı
  -- değişen satır) kaydı engellemez — o satırın engeli tüketimdedir.
  -- HAMMADDESİ DEĞİŞEN SATIR da yeni bağlantıdır (sürüm 7, inceleme bulgusu): renk / ölçü kimliği aynı kalsa bile bağ artık BAŞKA bir
  -- hammaddenin o rengine / ölçüsüne kurulur; pasifse reddedilir. Aynı hammaddede yalnız miktar düzenleme istisnası sürer.
  if (x ->> ''renkId'') is not null and not public.stk_yer_tutucu_mu(rad)
     and (eski is null or (eski ->> ''hammaddeUrunId'') is distinct from (yeni ->> ''hammaddeUrunId'')   -- sürüm 7: hammadde değişimi de YENİ bağlantıdır
          or (eski ->> ''renk'') is distinct from (yeni ->> ''renk'') or nullif(eski ->> ''renkId'', '''') is distinct from nullif(x ->> ''renkId'', ''''))
     and exists (select 1 from public.stk_renk r where r.id = x ->> ''renkId'' and not r.aktif) then
    raise exception ''KR082: "%" satırında "%" rengi PASİF bir kayda bağlı — pasif kayıtla yeni reçete bağlantısı kurulmaz, reçete kaydedilmedi. Kaydı Tanımlar''''da etkinleştirin ya da başka kayıt seçin.'', hadi, btrim(rad) using errcode = ''KR082''; end if;
  -- ÖLÇÜ (aynı kurallar + Beden / Boyut grubu).
  if oid_ is not null and not public.stk_yer_tutucu_mu(oad) then
    k_ad := null;
    select ad, tur into k_ad, k_tur from public.stk_olcu where id = oid_;
    if not found or public.stk_nrm(k_ad) is distinct from public.stk_nrm(oad) then
      bayat := eski is not null and nullif(eski ->> ''olcuId'', '''') is not distinct from oid_ and (eski ->> ''beden'') is distinct from (yeni ->> ''beden'');
      if not bayat then
        if k_ad is null then raise exception ''KR084: "%" satırındaki ölçü kimliği kayıtlı değil — reçete kaydedilmedi. Sayfayı yenileyip ölçüyü yeniden seçin.'', hadi using errcode = ''KR084''; end if;
        raise exception ''KR081: "%" satırında ölçü adı "%" ile kimliğin adı "%" çelişiyor — hangisi doğru belli değil, reçete kaydedilmedi.'', hadi, btrim(oad), k_ad using errcode = ''KR081'';
      end if;
      select count(distinct v.olcu_id), min(v.olcu_id) into n, aday from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = hid and public.stk_nrm(o.ad) = public.stk_nrm(oad);
      if n = 1 then x := jsonb_set(x, ''{olcuId}'', to_jsonb(aday)); else x := x - ''olcuId''; end if;
    elsif tip in (''Beden'', ''Boyut'') and k_tur in (''Beden'', ''Boyut'') and k_tur <> tip then
      raise exception ''KR062: "%" hammaddesinin ölçü tipi % ama reçete satırındaki "%" ölçüsü % grubunda — reçete kaydedilmedi.'', hadi, tip, k_ad, k_tur using errcode = ''KR062'';
    end if;
  end if;
  if (x ->> ''olcuId'') is not null and not public.stk_yer_tutucu_mu(oad)
     and (eski is null or (eski ->> ''hammaddeUrunId'') is distinct from (yeni ->> ''hammaddeUrunId'')
          or (eski ->> ''beden'') is distinct from (yeni ->> ''beden'') or nullif(eski ->> ''olcuId'', '''') is distinct from nullif(x ->> ''olcuId'', ''''))
     and exists (select 1 from public.stk_olcu o where o.id = x ->> ''olcuId'' and not o.aktif) then
    raise exception ''KR082: "%" satırında "%" ölçüsü PASİF bir kayda bağlı — pasif kayıtla yeni reçete bağlantısı kurulmaz, reçete kaydedilmedi.'', hadi, btrim(oad) using errcode = ''KR082''; end if;
  end if;
  -- MAMUL TARAFI (sürüm 5): satırın mamul rengi / bedeni kimliği kayıtlı olmalı ve adıyla uyuşmalı. "Tüm Bedenler" bir KAPSAMDIR, beden
  -- kaydı değildir: kimliği doğrulanmaz, değiştirilmez (yer tutucu alanla aynı kural). Bayat kimlik (ad değişti, kimlik eski kaldı)
  -- reddedilmez: MAMULÜN kendi varyantlarından yeniden bulunur, bulunamazsa boşaltılır.
  if not m_ayni and mamul is not null then
    select ad, coalesce(nullif(btrim(olcu_tipi), ''''), ''Beden'') into madi, mtip from public.urunler where id = mamul;
    madi := coalesce(madi, mamul);
    if mrid is not null and not public.stk_yer_tutucu_mu(mrad) then
      k_ad := null;
      select ad into k_ad from public.stk_renk where id = mrid;
      if not found or public.stk_nrm(k_ad) is distinct from public.stk_nrm(mrad) then
        bayat := eski is not null and nullif(eski ->> ''mamulRenkId'', '''') is not distinct from mrid and (eski ->> ''mamulRenk'') is distinct from (yeni ->> ''mamulRenk'');
        if not bayat then
          if k_ad is null then raise exception ''KR084: "%" reçetesinde mamul rengi kimliği kayıtlı değil ("%") — reçete kaydedilmedi. Sayfayı yenileyip yeniden deneyin.'', madi, btrim(coalesce(mrad, '''')) using errcode = ''KR084''; end if;
          raise exception ''KR081: "%" reçetesinde mamul rengi adı "%" ile kimliğin adı "%" çelişiyor — hangisi doğru belli değil, reçete kaydedilmedi.'', madi, btrim(mrad), k_ad using errcode = ''KR081'';
        end if;
        select count(distinct v.renk_id), min(v.renk_id) into n, aday from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = mamul and public.stk_nrm(r.ad) = public.stk_nrm(mrad);
        if n = 1 then x := jsonb_set(x, ''{mamulRenkId}'', to_jsonb(aday)); else x := x - ''mamulRenkId''; end if;
      end if;
    end if;
    if (x ->> ''mamulRenkId'') is not null and not public.stk_yer_tutucu_mu(mrad)
       and (eski is null or (eski ->> ''mamulRenk'') is distinct from (yeni ->> ''mamulRenk'') or nullif(eski ->> ''mamulRenkId'', '''') is distinct from nullif(x ->> ''mamulRenkId'', ''''))
       and exists (select 1 from public.stk_renk r where r.id = x ->> ''mamulRenkId'' and not r.aktif) then
      raise exception ''KR082: "%" reçetesinde mamul rengi "%" PASİF bir kayda bağlı — pasif kayıtla yeni reçete bağlantısı kurulmaz, reçete kaydedilmedi.'', madi, btrim(mrad) using errcode = ''KR082''; end if;
    if moid is not null and btrim(coalesce(mbad, '''')) <> ''Tüm Bedenler'' and not public.stk_yer_tutucu_mu(mbad) then
      k_ad := null; k_tur := null;
      select ad, tur into k_ad, k_tur from public.stk_olcu where id = moid;
      if not found or public.stk_nrm(k_ad) is distinct from public.stk_nrm(mbad) then
        bayat := eski is not null and nullif(eski ->> ''mamulOlcuId'', '''') is not distinct from moid and (eski ->> ''mamulBeden'') is distinct from (yeni ->> ''mamulBeden'');
        if not bayat then
          if k_ad is null then raise exception ''KR084: "%" reçetesinde mamul bedeni kimliği kayıtlı değil ("%") — reçete kaydedilmedi. Sayfayı yenileyip yeniden deneyin.'', madi, btrim(coalesce(mbad, '''')) using errcode = ''KR084''; end if;
          raise exception ''KR081: "%" reçetesinde mamul bedeni adı "%" ile kimliğin adı "%" çelişiyor — hangisi doğru belli değil, reçete kaydedilmedi.'', madi, btrim(mbad), k_ad using errcode = ''KR081'';
        end if;
        select count(distinct v.olcu_id), min(v.olcu_id) into n, aday from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = mamul and public.stk_nrm(o.ad) = public.stk_nrm(mbad);
        if n = 1 then x := jsonb_set(x, ''{mamulOlcuId}'', to_jsonb(aday)); else x := x - ''mamulOlcuId''; end if;
      elsif mtip in (''Beden'', ''Boyut'') and k_tur in (''Beden'', ''Boyut'') and k_tur <> mtip then
        raise exception ''KR062: "%" mamulünün ölçü tipi % ama reçete satırındaki mamul bedeni "%" % grubunda — reçete kaydedilmedi.'', madi, mtip, k_ad, k_tur using errcode = ''KR062'';
      end if;
    end if;
    if (x ->> ''mamulOlcuId'') is not null and btrim(coalesce(mbad, '''')) <> ''Tüm Bedenler'' and not public.stk_yer_tutucu_mu(mbad)
       and (eski is null or (eski ->> ''mamulBeden'') is distinct from (yeni ->> ''mamulBeden'') or nullif(eski ->> ''mamulOlcuId'', '''') is distinct from nullif(x ->> ''mamulOlcuId'', ''''))
       and exists (select 1 from public.stk_olcu o where o.id = x ->> ''mamulOlcuId'' and not o.aktif) then
      raise exception ''KR082: "%" reçetesinde mamul bedeni "%" PASİF bir kayda bağlı — pasif kayıtla yeni reçete bağlantısı kurulmaz, reçete kaydedilmedi.'', madi, btrim(mbad) using errcode = ''KR082''; end if;
  end if;
  return x;
end';
  revoke all on function public.rct_satir_denetle(yeni jsonb, eski jsonb, mamul text) from public, anon, authenticated;
  create or replace function public.rct_recete_koru() returns trigger language plpgsql volatile security definer set search_path = public as 'declare
  x jsonb; e jsonb; y jsonb; sonuc jsonb := ''[]''::jsonb; degisti boolean := false;
begin
  if new.recete is null or jsonb_typeof(new.recete) <> ''array'' then return new; end if;
  if tg_op = ''UPDATE'' and new.recete is not distinct from old.recete then return new; end if;
  if auth.jwt() is null then return new; end if;   -- yönetim bağlantısı (SQL Editor): elle düzeltme yolu, doğrulama yok
  for x in select * from jsonb_array_elements(new.recete) loop
    e := null;
    if tg_op = ''UPDATE'' and jsonb_typeof(old.recete) = ''array'' and coalesce(x ->> ''id'', '''') <> '''' then
      select o into e from jsonb_array_elements(old.recete) o where o ->> ''id'' = x ->> ''id'' limit 1;
    end if;
    y := public.rct_satir_denetle(x, e, new.id::text);
    if y is distinct from x then degisti := true; end if;
    sonuc := sonuc || jsonb_build_array(y);
  end loop;
  if degisti then new.recete := sonuc; end if;
  return new;
end';
  revoke all on function public.rct_recete_koru() from public, anon, authenticated;
  create or replace function public.rct_varyant_coz(s jsonb) returns text language plpgsql volatile security definer set search_path = public as 'declare
  rsid text := nullif(btrim(coalesce(s ->> ''receteSatirId'', '''')), '''');
  rurun text := nullif(btrim(coalesce(s ->> ''receteUrunId'', '''')), '''');
  g_vid text := nullif(btrim(coalesce(s ->> ''varyantId'', '''')), '''');
  g_rid text := nullif(btrim(coalesce(s ->> ''renkId'', '''')), '''');
  g_oid text := nullif(btrim(coalesce(s ->> ''olcuId'', '''')), '''');
  g_rad text := s ->> ''renk'';
  g_oad text := coalesce(s ->> ''olcu'', s ->> ''beden'');
  amb boolean := coalesce(s ->> ''ambalajRengi'', '''') = ''true'';
  x jsonb; hedef jsonb; vid text; mad text; hadi text; rid text; oid_ text; k_ad text; k_aktif boolean; v_aktif boolean; v_renk text; v_olcu text;
  u_urun text; u_renk text; u_no text; u_ek jsonb; u_bm jsonb; h_rid text; h_rad text; h_oid text; h_oad text; g_mik numeric; r_mik numeric; e_rid text; m_ad text; m_id text; m_n int; u_amb jsonb; a_kat text; a_tip text; a_renk text;
begin
  -- Reçete bağı taşımayan satır (eski istemci, reçetesiz hareket): Paket Y''nin doğrulamasından aynen geçer.
  if rsid is null and rurun is null then return public.stk_varyant_coz_k(s); end if;
  -- BAĞ İKİ ALANDIR (reçetenin ürünü + satır). Yalnız biri gelmişse satır "reçetesiz" sayılıp adla geçirilmez: yarım bağ reddedilir.
  -- DURDURMA KİPİ (geri alma hazırlığı; `78-r-durdur.sql`): paket KURULU kalır, reçeteye bağlı tüketim REDDEDİLİR. Paket kaldırılmadan
  -- önce açılır: açık sayfası yeni istemcide kalan cihaz tüketimi eski yoldan DENETİMSİZ geçiremez (paket yerinde ve reddediyor); istemci de
  -- `rct_surum()` 0 döndüğü için göndermez. Reçete bağı taşımayan satır (geri dönüş istemcisi, eski istemci) yukarıda Y yoluna gitti: etkilenmez.
  if public.rct_surum() < 7 then
    raise exception ''KR090: Reçeteye bağlı tüketim sunucuda geçici olarak DURDURULDU (uygulama sürümü değişiyor) — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyin; uygulama güncel sürüme geçince yeniden deneyin.'' using errcode = ''KR090''; end if;
  if rsid is null or rurun is null then
    raise exception ''KR085: Tüketim satırının reçete bağı eksik (% var, % yok) — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.'',
      case when rsid is null then ''reçetenin ürünü'' else ''reçete satırı'' end, case when rsid is null then ''reçete satırı'' else ''reçetenin ürünü'' end using errcode = ''KR085''; end if;
  select u.ad, r.x into mad, x from public.urunler u left join lateral (select e as x from jsonb_array_elements(case when jsonb_typeof(u.recete) = ''array'' then u.recete else ''[]''::jsonb end) e where e ->> ''id'' = rsid limit 1) r on true where u.id = rurun;
  if mad is null or x is null then
    raise exception ''KR084: Tüketim satırının bağlı olduğu reçete satırı "%" reçetesinde bulunamadı (reçete değişmiş ya da satır başka bir reçeteye ait) — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.'', coalesce(mad, rurun, ''?'') using errcode = ''KR084''; end if;
  hadi := coalesce(x ->> ''hammaddeAd'', ''?'');
  -- ÜRETİM EMRİ: reçeteye bağlı tüketim bir üretim emrinin tüketimidir. Emir kimliği gelmeli (yoksa bağ yarımdır — KR085), emir SUNUCUDA
  -- KAYITLI olmalı (yoksa KR086: istemci emri henüz kaydedememiş, emir silinmiş ya da kimlik başka bir firmanın veritabanına ait — firmalar
  -- ayrı veritabanıdır, burada olmayan emir bu firmanın emri değildir) ve reçete o emrin ÜRÜNÜNÜN reçetesi olmalı (KR083).
  if nullif(btrim(coalesce(s ->> ''uretimId'', '''')), '''') is null then
    raise exception ''KR085: Tüketim satırının reçete bağı eksik (üretim emri yok) — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.'' using errcode = ''KR085''; end if;
  select urun_id, renk, siparis_no, case when jsonb_typeof(ek) = ''object'' then ek else ''{}''::jsonb end, case when jsonb_typeof(beden_miktarlari) = ''array'' then beden_miktarlari else ''[]''::jsonb end, to_jsonb(ambalaj)
    into u_urun, u_renk, u_no, u_ek, u_bm, u_amb from public.uretim where id = s ->> ''uretimId'';
  if not found then
    raise exception ''KR086: Tüketim satırının üretim emri sunucuda kayıtlı değil — teslim kaydedilmedi, hiçbir şey yazılmadı. Emir henüz kaydedilmemiş ya da silinmiş olabilir; sayfayı yenileyip yeniden deneyin.'' using errcode = ''KR086''; end if;
  if u_urun is distinct from rurun then
    raise exception ''KR083: Tüketim satırı "%" reçetesine bağlı ama üretim emri başka bir ürünün — teslim kaydedilmedi, hiçbir şey yazılmadı.'', mad using errcode = ''KR083''; end if;
  -- KİMLİKSİZ (ESKİ) ÜRETİM EMRİ (kullanıcı kararı, 29 Kasım: "Kimliksiz emirle karşılaşılırsa açıklayıcı mesajla işlemi durdur; adla
  -- eşleştirme yolu ekleme"). Emrin rengi ve her bedeni kimliğiyle kayıtlı olmalı (Paket S yeni / değişen emre yazar: ek.renkId,
  -- ek.olcuIdleri). Kimliği yazılmamış emirde kimlikli tüketim YAPILMAZ; emir silinmez, değiştirilmez.
  if (not public.stk_yer_tutucu_mu(u_renk) and coalesce(u_ek ->> ''renkId'', '''') = '''')
     or exists (select 1 from jsonb_array_elements(u_bm) b where not public.stk_yer_tutucu_mu(b ->> ''beden'')
                  and coalesce(case when jsonb_typeof(u_ek -> ''olcuIdleri'') = ''object'' then u_ek -> ''olcuIdleri'' ->> (b ->> ''beden'') else null end, '''') = '''') then
    raise exception ''KR088: "%" üretim emri renk / beden KİMLİĞİ taşımıyor (kimlikler yazılmadan önce açılmış ya da rengi / bedeni tek bir kayda bağlanamamış emir) — teslim kaydedilmedi, hiçbir şey yazılmadı. Emir silinmedi, değiştirilmedi; durumu yöneticinize bildirin.'', coalesce(u_no, s ->> ''uretimId'') using errcode = ''KR088''; end if;
  -- SATIR EMRİN MAMULÜNE UYGUN MU (sürüm 5 — kullanıcı: "sunucu seçilen satırın emrin renk ve bedenine uygunluğunu doğrulasın … Yanlış
  -- mamul satırıyla tüketim reddedilsin"). Karşılaştırma KİMLİKLE: satırın mamul rengi kimliği emrin renk kimliği olmalı; beden satırıysa
  -- kimliği emrin bedenlerinden biri olmalı. Satırda kimlik henüz yazılı değilse (eski satır) adı MAMULÜN KENDİ varyantlarında tek kayda
  -- çıkmalı (emrin kimliği de aynı yolla yazıldı); çıkmıyorsa tahmin yok, ret. "Tüm Bedenler" kapsamdır: her bedende geçerli.
  e_rid := case when public.stk_yer_tutucu_mu(u_renk) then null else nullif(u_ek ->> ''renkId'', '''') end;
  m_ad := x ->> ''mamulRenk'';
  if public.stk_yer_tutucu_mu(m_ad) then m_id := null;
  else
    m_id := nullif(btrim(coalesce(x ->> ''mamulRenkId'', '''')), '''');
    if m_id is not null then
      select ad into k_ad from public.stk_renk where id = m_id;
      if not found or public.stk_nrm(k_ad) is distinct from public.stk_nrm(m_ad) then
        raise exception ''KR081: "%" reçetesinde "%" satırının mamul rengi adı "%" ile kimliği çelişiyor — teslim kaydedilmedi, hiçbir şey yazılmadı. Reçetede mamul rengini yeniden seçin.'', mad, hadi, btrim(m_ad) using errcode = ''KR081''; end if;
    else
      select count(distinct v.renk_id), min(v.renk_id) into m_n, m_id from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = rurun and public.stk_nrm(r.ad) = public.stk_nrm(m_ad);
      if m_n <> 1 then
        raise exception ''KR089: "%" reçetesinde "%" satırının mamul rengi ("%") üründe tek bir renk kaydına bağlanamıyor (% kayıt) — hangi mamul renginin satırı olduğu belli değil; teslim kaydedilmedi, hiçbir şey yazılmadı.'', mad, hadi, btrim(m_ad), m_n using errcode = ''KR089''; end if;
    end if;
  end if;
  if m_id is distinct from e_rid then
    raise exception ''KR089: "%" reçetesinde "%" satırı "%" mamul renginin satırı; "%" üretim emri "%" renginde — yanlış mamul satırıyla tüketim yapılmadı, teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.'',
      mad, hadi, coalesce(nullif(btrim(coalesce(m_ad, '''')), ''''), ''renksiz''), coalesce(u_no, s ->> ''uretimId''), coalesce(nullif(btrim(coalesce(u_renk, '''')), ''''), ''renksiz'') using errcode = ''KR089''; end if;
  m_ad := x ->> ''mamulBeden'';
  if btrim(coalesce(m_ad, '''')) <> ''Tüm Bedenler'' and not public.stk_yer_tutucu_mu(m_ad) then
    m_id := nullif(btrim(coalesce(x ->> ''mamulOlcuId'', '''')), '''');
    if m_id is not null then
      select ad into k_ad from public.stk_olcu where id = m_id;
      if not found or public.stk_nrm(k_ad) is distinct from public.stk_nrm(m_ad) then
        raise exception ''KR081: "%" reçetesinde "%" satırının mamul bedeni adı "%" ile kimliği çelişiyor — teslim kaydedilmedi, hiçbir şey yazılmadı.'', mad, hadi, btrim(m_ad) using errcode = ''KR081''; end if;
    else
      select count(distinct v.olcu_id), min(v.olcu_id) into m_n, m_id from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = rurun and public.stk_nrm(o.ad) = public.stk_nrm(m_ad);
      if m_n <> 1 then
        raise exception ''KR089: "%" reçetesinde "%" satırının mamul bedeni ("%") üründe tek bir beden kaydına bağlanamıyor (% kayıt) — teslim kaydedilmedi, hiçbir şey yazılmadı.'', mad, hadi, btrim(m_ad), m_n using errcode = ''KR089''; end if;
    end if;
    if not exists (select 1 from jsonb_each_text(case when jsonb_typeof(u_ek -> ''olcuIdleri'') = ''object'' then u_ek -> ''olcuIdleri'' else ''{}''::jsonb end) b where b.value = m_id) then
      raise exception ''KR089: "%" reçetesinde "%" satırı "%" bedeninin satırı; "%" üretim emrinde o beden yok — yanlış mamul satırıyla tüketim yapılmadı, teslim kaydedilmedi, hiçbir şey yazılmadı.'', mad, hadi, btrim(m_ad), coalesce(u_no, s ->> ''uretimId'') using errcode = ''KR089''; end if;
  end if;
  -- REÇETENİN GÖRÜLEN HÂLİ (bayat miktar / proses). Açık üretim emri reçeteyi DONDURMAZ: tüketim teslim anındaki GÜNCEL reçeteyle yapılır.
  -- İstemci hesabında kullandığı birim miktarı ve prosesi bildirir; sunucudaki satırla aynı değilse (reçete bu arada başka cihazda
  -- değişmiş) eski miktarla tüketim sessizce kabul EDİLMEZ — teslim reddedilir, kullanıcı yenileyip güncel reçeteyle teslim alır.
  begin g_mik := (s ->> ''receteMiktar'')::numeric; exception when others then g_mik := null; end;
  begin r_mik := (x ->> ''miktar'')::numeric; exception when others then r_mik := null; end;
  if g_mik is null or not (s ? ''receteProses'') then
    raise exception ''KR085: Tüketim satırının reçete bağı eksik (reçetenin görülen birim miktarı / prosesi yok) — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.'' using errcode = ''KR085''; end if;
  if g_mik is distinct from r_mik then
    raise exception ''KR087: "%" reçetesinde "%" satırının birim miktarı değişmiş (şimdi %, ekranda %) — eski miktarla tüketim yapılmadı, teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip güncel reçeteyle yeniden deneyin.'', mad, hadi, coalesce(r_mik::text, ''?''), g_mik using errcode = ''KR087''; end if;
  if btrim(coalesce(s ->> ''receteProses'', '''')) is distinct from btrim(coalesce(x ->> ''proses'', '''')) then
    raise exception ''KR087: "%" reçetesinde "%" satırının prosesi değişmiş (şimdi "%", ekranda "%") — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip güncel reçeteyle yeniden deneyin.'', mad, hadi, btrim(coalesce(x ->> ''proses'', '''')), btrim(coalesce(s ->> ''receteProses'', '''')) using errcode = ''KR087''; end if;
  if (x ->> ''hammaddeUrunId'') is distinct from (s ->> ''urunId'') then
    raise exception ''KR083: "%" reçetesindeki "%" satırı başka bir hammaddeye ait — teslim kaydedilmedi, hiçbir şey yazılmadı.'', mad, hadi using errcode = ''KR083''; end if;
  -- SATIRIN SAĞLIĞI. Adı yer tutucu olan alanın kimliği yok sayılır (canlıdaki "Standart" satırları).
  rid := case when public.stk_yer_tutucu_mu(x ->> ''renk'') then null else nullif(btrim(coalesce(x ->> ''renkId'', '''')), '''') end;
  oid_ := case when public.stk_yer_tutucu_mu(x ->> ''beden'') then null else nullif(btrim(coalesce(x ->> ''olcuId'', '''')), '''') end;
  if rid is not null then
    select ad, aktif into k_ad, k_aktif from public.stk_renk where id = rid;
    if not found then raise exception ''KR084: "%" reçetesinde "%" satırının renk kaydı YOK (silinmiş) — teslim kaydedilmedi, hiçbir şey yazılmadı. Reçetede rengi yeniden seçin.'', mad, hadi using errcode = ''KR084''; end if;
    if public.stk_nrm(k_ad) is distinct from public.stk_nrm(x ->> ''renk'') then
      raise exception ''KR081: "%" reçetesinde "%" satırının renk adı "%" ile kimliğin adı "%" çelişiyor — hangisinden düşüleceği belli değil, teslim kaydedilmedi, hiçbir şey yazılmadı.'', mad, hadi, btrim(x ->> ''renk''), k_ad using errcode = ''KR081''; end if;
    if not k_aktif and not amb then raise exception ''KR082: "%" reçetesinde "%" satırı PASİF renk kaydına ("%") bağlı — pasif renge tüketim yapılmadı, hiçbir şey yazılmadı.'', mad, hadi, k_ad using errcode = ''KR082''; end if;
  end if;
  if oid_ is not null then
    select ad, aktif into k_ad, k_aktif from public.stk_olcu where id = oid_;
    if not found then raise exception ''KR084: "%" reçetesinde "%" satırının ölçü kaydı YOK (silinmiş) — teslim kaydedilmedi, hiçbir şey yazılmadı.'', mad, hadi using errcode = ''KR084''; end if;
    if public.stk_nrm(k_ad) is distinct from public.stk_nrm(x ->> ''beden'') then
      raise exception ''KR081: "%" reçetesinde "%" satırının ölçü adı "%" ile kimliğin adı "%" çelişiyor — teslim kaydedilmedi, hiçbir şey yazılmadı.'', mad, hadi, btrim(x ->> ''beden''), k_ad using errcode = ''KR081''; end if;
    if not k_aktif then raise exception ''KR082: "%" reçetesinde "%" satırı PASİF ölçü kaydına ("%") bağlı — tüketim yapılmadı, hiçbir şey yazılmadı.'', mad, hadi, k_ad using errcode = ''KR082''; end if;
  end if;
  -- Tüketim satırındaki yer tutucu kaydın kimliği kimlik değildir (Paket Y ile aynı kural).
  if g_rid is not null and public.stk_yer_tutucu_mu(g_rad) and exists (select 1 from public.stk_renk r where r.id = g_rid and public.stk_yer_tutucu_mu(r.ad)) then g_rid := null; end if;
  if g_oid is not null and public.stk_yer_tutucu_mu(g_oad) and exists (select 1 from public.stk_olcu o where o.id = g_oid and public.stk_yer_tutucu_mu(o.ad)) then g_oid := null; end if;
  -- HEDEF VARYANT REÇETEDEN ÇÖZÜLÜR. Tüketim satırının gönderdiği renk / ölçü yalnız KARŞILAŞTIRILIR: reçeteden farklıysa (ekranda
  -- değiştirilmiş yük ya da istemcinin elindeki reçete BAYAT — satır bu arada başka cihazda değişmiş) tüketim reddedilir.
  if amb then
    -- SİPARİŞTE SEÇİLEN AMBALAJ RENGİ (055 ambalajRengiUygula): renk reçeteden değil emirdeki tercihten gelir. İSTEĞİN İŞARETİNE GÜVENİLMEZ
    -- (sürüm 6, inceleme bulgusu: işaret sıradan bir hammadde satırına eklenerek reçetenin renk denetimi aşılabiliyordu). Sunucu KENDİ
    -- verisinden doğrular: (1) satır değişken ambalaj mı — satırda `ambalajDegisken` true, ya da alan yoksa hammadde "Ambalaj" tipli ve
    -- mamul değil (istemcideki `ambalajDegiskenSatirMi` ile aynı kural); (2) emirde ambalaj tercihi var mı ve gönderilen renk O renk mi
    -- (tercih belirli bir ambalaj ürününe bağlıysa bu hammadde o ürün mü); (3) o renk hammaddenin ETKİN bir varyantı mı (izinli seçenek).
    select kategori, coalesce(malzeme_tipi, '''') into a_kat, a_tip from public.urunler where id = s ->> ''urunId'';
    if not (case when x ? ''ambalajDegisken'' then coalesce(x ->> ''ambalajDegisken'', '''') = ''true'' else coalesce(a_kat, '''') <> ''Mamul'' and a_tip = ''Ambalaj'' end) then
      raise exception ''KR083: "%" reçetesinde "%" satırı değişken ambalaj satırı DEĞİL — rengi siparişten gelemez; reçetedeki renkten başka renkle tüketim yapılmadı, teslim kaydedilmedi, hiçbir şey yazılmadı.'', mad, hadi using errcode = ''KR083''; end if;
    a_renk := nullif(btrim(coalesce(case when jsonb_typeof(u_amb) = ''object'' then u_amb ->> ''renk'' else null end, '''')), '''');
    if a_renk is null or public.stk_nrm(a_renk) is distinct from public.stk_nrm(g_rad)
       or (coalesce(u_amb ->> ''urunId'', '''') <> '''' and (u_amb ->> ''urunId'') is distinct from (s ->> ''urunId'')) then
      raise exception ''KR083: "%" üretim emrinin ambalaj tercihi "%"; tüketim satırı "%" rengini gösteriyor — siparişte seçilmemiş ambalaj rengiyle tüketim yapılmadı, teslim kaydedilmedi, hiçbir şey yazılmadı.'',
        coalesce(u_no, s ->> ''uretimId''), coalesce(a_renk, ''yok''), coalesce(nullif(btrim(coalesce(g_rad, '''')), ''''), ''renksiz'') using errcode = ''KR083''; end if;
    if not exists (select 1 from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = s ->> ''urunId'' and v.aktif and r.aktif
                     and public.stk_nrm(r.ad) = public.stk_nrm(g_rad) and (g_rid is null or r.id = g_rid)) then
      raise exception ''KR083: "%" ambalajının "%" renginde etkin bir stok kartı satırı yok — izinli olmayan ambalaj rengiyle tüketim yapılmadı, teslim kaydedilmedi, hiçbir şey yazılmadı.'', hadi, btrim(coalesce(g_rad, '''')) using errcode = ''KR083''; end if;
    -- (4) REÇETENİN İZİN LİSTESİ (sürüm 7, inceleme bulgusu): satırda DOLU bir `ambalajSecenekleri` listesi varsa renk o listede olmalı —
    -- stokta etkin ama reçetede izin verilmemiş renk, emrin tercihine yazılmış olsa da geçmez. Liste yoksa / boşsa / dizi değilse anlamı
    -- "hammaddenin güncel TÜM renkleri"dir (055 `ambalajRenkSecenekleri` ile aynı kural); o durumda (3) yeterlidir.
    if jsonb_typeof(x -> ''ambalajSecenekleri'') = ''array'' and jsonb_array_length(x -> ''ambalajSecenekleri'') > 0
       and not exists (select 1 from jsonb_array_elements_text(x -> ''ambalajSecenekleri'') i where public.stk_nrm(i) = public.stk_nrm(g_rad)) then
      raise exception ''KR083: "%" reçetesinde "%" ambalajı için "%" rengi izinli seçenekler arasında değil — reçetenin izin vermediği ambalaj rengiyle tüketim yapılmadı, teslim kaydedilmedi, hiçbir şey yazılmadı.'', mad, hadi, btrim(coalesce(g_rad, '''')) using errcode = ''KR083''; end if;
    h_rid := g_rid; h_rad := g_rad;
  else
    if (case when public.stk_yer_tutucu_mu(g_rad) then '''' else public.stk_nrm(g_rad) end) is distinct from (case when public.stk_yer_tutucu_mu(x ->> ''renk'') then '''' else public.stk_nrm(x ->> ''renk'') end)
       or (g_rid is not null and rid is not null and g_rid <> rid) then
      raise exception ''KR083: "%" reçetesinde "%" satırının rengi "%"; tüketim satırı başka bir renk gösteriyor ("%") — reçete değişmiş olabilir. Teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.'',
        mad, hadi, coalesce(nullif(btrim(coalesce(x ->> ''renk'', '''')), ''''), ''renksiz''), coalesce(nullif(btrim(coalesce(g_rad, '''')), ''''), ''renksiz'') using errcode = ''KR083''; end if;
    h_rid := coalesce(rid, g_rid);   -- reçetede yalnız ad varsa (kimlik henüz yazılmamış satır) adı uyuşan gönderilen kimlik kullanılır
    h_rad := case when public.stk_yer_tutucu_mu(x ->> ''renk'') then null else x ->> ''renk'' end;
  end if;
  if (case when public.stk_yer_tutucu_mu(g_oad) then '''' else public.stk_nrm(g_oad) end) is distinct from (case when public.stk_yer_tutucu_mu(x ->> ''beden'') then '''' else public.stk_nrm(x ->> ''beden'') end)
     or (g_oid is not null and oid_ is not null and g_oid <> oid_) then
    raise exception ''KR083: "%" reçetesinde "%" satırının ölçüsü "%"; tüketim satırı başka bir ölçü gösteriyor ("%") — reçete değişmiş olabilir. Teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.'',
      mad, hadi, coalesce(nullif(btrim(coalesce(x ->> ''beden'', '''')), ''''), ''ölçüsüz''), coalesce(nullif(btrim(coalesce(g_oad, '''')), ''''), ''ölçüsüz'') using errcode = ''KR083''; end if;
  h_oid := coalesce(oid_, g_oid);
  h_oad := case when public.stk_yer_tutucu_mu(x ->> ''beden'') then null else x ->> ''beden'' end;
  hedef := (s - ''varyantId'' - ''renkId'' - ''renk'' - ''olcuId'' - ''olcu'' - ''beden'') || jsonb_build_object(''renkId'', h_rid, ''renk'', h_rad, ''olcuId'', h_oid, ''olcu'', h_oad);
  vid := public.stk_varyant_coz_k(hedef);
  -- Gönderilen varyant kimliği reçetenin çıktığı varyant değilse (ekran başka varyantı göstermiş): ret.
  if g_vid is not null and g_vid <> vid then
    raise exception ''KR083: "%" reçetesinde "%" satırı başka bir varyanta çıkıyor; tüketim satırının gösterdiği varyant o değil — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.'', mad, hadi using errcode = ''KR083''; end if;
  -- PASİF RENGE / PASİF VARYANTA TÜKETİM REDDİ (kimlikli yolda da): düşülecek varyant ya da bağlı olduğu renk / ölçü kaydı pasifse.
  select v.aktif, r.ad, o.ad into v_aktif, v_renk, v_olcu from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id and not r.aktif left join public.stk_olcu o on o.id = v.olcu_id and not o.aktif where v.id = vid;
  if not coalesce(v_aktif, false) or v_renk is not null or v_olcu is not null then
    raise exception ''KR082: "%" reçetesinde "%" satırının düşeceği varyant ya da renk / ölçü kaydı PASİF — pasif kayda tüketim yapılmadı, hiçbir şey yazılmadı.'', mad, hadi using errcode = ''KR082''; end if;
  return vid;
end';
  revoke all on function public.rct_varyant_coz(s jsonb) from public, anon, authenticated;
  create or replace function public.rct_surum() returns integer language plpgsql stable security definer set search_path = public as 'begin return 7; end';
  revoke all on function public.rct_surum() from public, anon, authenticated;
  grant execute on function public.rct_surum() to authenticated;
  drop trigger if exists rct_recete_koru on public.urunler;
  create trigger rct_recete_koru before insert or update of recete on public.urunler for each row execute function public.rct_recete_koru();
  tanim := pg_get_functiondef(to_regprocedure('public.stk_yaz(jsonb)'));
  n := (length(tanim) - length(replace(tanim, 'public.stk_varyant_coz_k(s)', ''))) / length('public.stk_varyant_coz_k(s)');
  if n = 0 and (length(tanim) - length(replace(tanim, 'public.rct_varyant_coz(s)', ''))) / length('public.rct_varyant_coz(s)') = 2 then
    null;   -- zaten bu hâlde
  elsif n <> 2 then
    raise exception 'stk_yaz(jsonb) beklenen biçimde değil (% yer, beklenen 2). Hiçbir şey değişmedi — sonucu gönderin.', n;
  else
    execute replace(tanim, 'public.stk_varyant_coz_k(s)', 'public.rct_varyant_coz(s)');
  end if;
  tanim := pg_get_functiondef(to_regprocedure('public.stk_fis_kaydet(jsonb)'));
  n := (length(tanim) - length(replace(tanim, 'public.stk_varyant_coz_k(s)', ''))) / length('public.stk_varyant_coz_k(s)');
  if n = 0 and (length(tanim) - length(replace(tanim, 'public.rct_varyant_coz(s)', ''))) / length('public.rct_varyant_coz(s)') = 1 then
    null;   -- zaten bu hâlde
  elsif n <> 1 then
    raise exception 'stk_fis_kaydet(jsonb) beklenen biçimde değil (% yer, beklenen 1). Hiçbir şey değişmedi — sonucu gönderin.', n;
  else
    execute replace(tanim, 'public.stk_varyant_coz_k(s)', 'public.rct_varyant_coz(s)');
  end if;
end $$;
with satir as (
  select s.x ->> 'hammaddeUrunId' as hid, s.x ->> 'renk' as renk, nullif(btrim(coalesce(s.x ->> 'renkId', '')), '') as renk_id, s.x ->> 'beden' as beden, nullif(btrim(coalesce(s.x ->> 'olcuId', '')), '') as olcu_id, nullif(btrim(coalesce(s.x ->> 'mamulRenkId', '')), '') as mamul_renk_id, nullif(btrim(coalesce(s.x ->> 'mamulOlcuId', '')), '') as mamul_olcu_id, s.x ->> 'mamulBeden' as mamul_beden
    from public.urunler u cross join lateral jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) as s(x)
)
select 1 as no, 'reçete tetikleyicisi (urunler.recete)' as kontrol, (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'rct_recete_koru' and g.tgrelid = 'public.urunler'::regclass)::text || ' tetikleyici' as durum
union all select 2, 'fonksiyonlar (rct_satir_denetle, rct_recete_koru, rct_varyant_coz, rct_surum)', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('rct_satir_denetle', 'rct_recete_koru', 'rct_varyant_coz', 'rct_surum'))::text || ' / 4'
union all select 3, 'fiş yolu reçete denetiminden geçiyor (stk_yaz 2 yer, stk_fis_kaydet 1 yer → rct_varyant_coz)', (select case when (length(prosrc) - length(replace(prosrc, 'rct_varyant_coz(s)', ''))) / length('rct_varyant_coz(s)') = 2 then 'stk_yaz evet' else 'stk_yaz HAYIR' end from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
       || ' · ' || (select case when position('rct_varyant_coz(s)' in prosrc) > 0 then 'stk_fis_kaydet evet' else 'stk_fis_kaydet HAYIR' end from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
union all select 4, 'fonksiyonlar yalnız sunucu içinden çağrılır (anon / authenticated çalıştıramaz)', (select case when count(*) = 0 then '-' when bool_or(has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute')) then 'HAYIR — açık' else 'evet' end
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('rct_satir_denetle', 'rct_recete_koru', 'rct_varyant_coz'))
union all select 5, 'önkoşul: Paket Y yer tutucu kuralıyla kurulu', (select case when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null then 'Paket Y YOK' when (select position('KR077' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.stk_varyant_coz_k(jsonb)')) then 'evet' else 'Paket Y ESKİ sürüm (yer tutucu kuralı yok)' end)
union all select 6, 'reçete satırı (bilgi; paket mevcut satırlara dokunmaz)', (select count(*) from satir)::text || ' satır · renk kimliği dolu ' || (select count(*) from satir where renk_id is not null)::text || ' · ölçü kimliği dolu ' || (select count(*) from satir where olcu_id is not null)::text || ' · mamul rengi kimliği dolu ' || (select count(*) from satir where mamul_renk_id is not null)::text || ' · mamul bedeni kimliği dolu ' || (select count(*) from satir where mamul_olcu_id is not null)::text || ' · "Tüm Bedenler" kapsamlı ' || (select count(*) from satir where btrim(coalesce(mamul_beden, '')) = 'Tüm Bedenler')::text
       || ' · rengi yer tutucu olup kimlik alanı dolu (yok sayılır) ' || (select count(*) from satir where renk_id is not null and public.stk_yer_tutucu_mu(renk))::text
union all select 7, 'bugün tüketimi reddedilecek satır (bilgi): ad–kimlik çelişkili / kaydı yok / pasif renk', (select count(*) filter (where r.id is not null and public.stk_nrm(r.ad) is distinct from public.stk_nrm(s.renk))::text || ' / ' || count(*) filter (where r.id is null)::text || ' / ' || count(*) filter (where r.id is not null and not r.aktif)::text
       from satir s left join public.stk_renk r on r.id = s.renk_id where s.renk_id is not null and not public.stk_yer_tutucu_mu(s.renk))
union all select 9, 'önkoşul: Paket S (üretim emrine kimlik yazan tetikleyici)', (select case when count(*) = 1 then 'evet' else 'HAYIR' end from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'tanim_kimlik_koru' and g.tgrelid = 'public.uretim'::regclass)
union all select 10, 'kimlik taşımayan üretim emri (bilgi; bu emirlerde kimlikli tüketim KR088 ile durur — emirler silinmez, değiştirilmez)', (select count(*) filter (where k)::text || ' / ' || count(*)::text || ' emir' from (select (not public.stk_yer_tutucu_mu(u.renk) and coalesce(u.ek ->> 'renkId', '') = '')
       or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(u.beden_miktarlari) = 'array' then u.beden_miktarlari else '[]'::jsonb end) b where not public.stk_yer_tutucu_mu(b ->> 'beden') and coalesce(case when jsonb_typeof(u.ek -> 'olcuIdleri') = 'object' then u.ek -> 'olcuIdleri' ->> (b ->> 'beden') else null end, '') = '') as k from public.uretim u) q)
union all select 8, 'paket sürümü (istemci rct_surum ile sorar; yoksa / eskiyse reçeteye bağlı tüketimi göndermez)', (select case when to_regprocedure('public.rct_surum()') is null then 'ESKİ sürüm (rct_surum yok) — 78-r-uygula.sql yeniden çalıştırılmalı' else (select case when substring(p.prosrc from 'return ([0-9]+)') = '0' then 'DURDURULDU (rct_surum 0: reçeteye bağlı tüketim KR090 ile reddedilir; sürdürmek için 78-r-surdur.sql)' else 'sürüm ' || coalesce(substring(p.prosrc from 'return ([0-9]+)'), '?') end || ' · oturum açmış kullanıcı sorabilir: ' || case when has_function_privilege('authenticated', p.oid, 'execute') then 'evet' else 'HAYIR' end from pg_proc p where p.oid = to_regprocedure('public.rct_surum()')) end)
union all select 99, 'GENEL', case
    when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'rct_recete_koru') = 1
     and (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('rct_satir_denetle', 'rct_recete_koru', 'rct_varyant_coz', 'rct_surum')) = 4
     and (select position('rct_varyant_coz(s)' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
     and (select (length(prosrc) - length(replace(prosrc, 'rct_varyant_coz(s)', ''))) / length('rct_varyant_coz(s)') = 2 from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)')) then case when (select substring(prosrc from 'return ([0-9]+)') = '0' from pg_proc where oid = to_regprocedure('public.rct_surum()')) then 'KURULU — DURDURULDU' else 'KURULU' end
    when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'rct_recete_koru') = 0
     and (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('rct_satir_denetle', 'rct_recete_koru', 'rct_varyant_coz', 'rct_surum')) = 0
     and (select position('rct_varyant_coz' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
     and (select position('rct_varyant_coz' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)')) then 'KURULU DEĞİL' else 'YARIM — sonucu gönder' end
order by 1;
