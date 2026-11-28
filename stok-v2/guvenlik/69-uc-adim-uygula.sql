-- =====================================================================================================================
--  69-uc-adim-uygula.sql — ÜRETİLDİ (stok-v2/guvenlik/69-uc-adim-uret.py; ELLE DÜZENLENMEZ).
--  ÜÇ ADIM TEK İŞLEMDE: Paket Ö → 14 satırlık toplu onarım → Paket V. Her adımdan sonra durumu, sonunda korunan veriyi doğrular:
--  varyant kimlikleri, stok hareketleri, bakiyeler, fişler, barkodlar ve reçete miktarları ÖNCEKİYLE AYNI değilse tamamı geri alınır.
--  SQL Editor: dosyanın TAMAMINI yapıştırıp bir kez Run. TEK İŞLEM: üç adımın tamamı uygulanır ya da hiçbiri (ara durum oluşmaz).
--  Herhangi bir denetim ya da doğrulama tutmazsa hata verir ve HİÇBİR ŞEY değişmez. İkinci kez çalıştırmak zararsızdır.
-- =====================================================================================================================
do $$
declare
  d_o int; d_t int; d_v int; iz0 jsonb; iz1 jsonb; fark text;
begin
  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then
    raise exception 'Bu dosya postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;
  end if;
  -- İŞLEM BOYUNCA KİLİT: varyant, hareket ve ürün tablolarına başka işlem YAZAMAZ (okuma sürer). Kilit işlem bitince kendiliğinden kalkar.
  -- Bekleyen bir yazma varsa en çok 10 saniye beklenir; alınamazsa dosya hiçbir şey yapmadan hata verir (yeniden çalıştırılır).
  set local lock_timeout = '10s';
  lock table public.stk_varyant, public.stk_hareket, public.stk_fis, public.urunler in share row exclusive mode;
  d_o := (select case md5(btrim(regexp_replace(p.prosrc, '\s+', ' ', 'g'))) when '8420a7f901793cc7441eb9f895c46698' then 1 when 'c4356478fc7cb2346bf8ca4e0cacbed2' then 0 else -1 end from pg_proc p where p.oid = to_regprocedure('public.stk_varyant_coz(text,text,text,text,text)')); d_t := (select case when count(*) filter (where (case p.tur when 'V' then (select v.renk_id from public.stk_varyant v where v.id = p.kayit) when 'O' then (select v.olcu_id from public.stk_varyant v where v.id = p.kayit)
         else (select t.satir ->> 'renkId' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira) where u.id = p.kayit and t.sira = p.alt::bigint) end) = p.sonra) = count(*) then 1 when count(*) filter (where (case p.tur when 'V' then (select v.renk_id from public.stk_varyant v where v.id = p.kayit) when 'O' then (select v.olcu_id from public.stk_varyant v where v.id = p.kayit)
         else (select t.satir ->> 'renkId' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira) where u.id = p.kayit and t.sira = p.alt::bigint) end) = p.once) = count(*) then 0 else -1 end from (values
    ('1', 'Kahve', 'V', 'vry-414c381d2808416ba7aec74c6d77680a', '', 'renk-mvwf90xm-d04e', 'renk-mwnqdfdn-lhy8', 'ASTAR DANA · Kahve varyantı: renk kaydı bağı', 'üretim kararı (28 Kasım): astar Kahve; varyant pasif Kahve kaydında, tabanla aynı etkin kayda bağlanır'),
    ('2', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '7', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 7: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('3', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '84', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 84: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('4', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '85', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 85: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('5', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '86', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 86: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('6', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '87', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 87: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('7', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '88', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 88: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('8', 'TABAN ASTARI', 'O', 'vry-f1afa0598d2f464baa37f9aca719726b', '', 'olcu-mvwf90xm-f30d', 'olcu-mwngldrp-j8oh', 'TABAN ASTARI · 36 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('9', 'TABAN ASTARI', 'O', 'vry-ddd8cbcbbac3438d85252ef99d0282ab', '', 'olcu-mvwf90xm-aamo', 'olcu-mwngldrp-wkwq', 'TABAN ASTARI · 37 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('10', 'TABAN ASTARI', 'O', 'vry-93fb8745f97b40de80f665067dc95252', '', 'olcu-mvwf90xm-k59x', 'olcu-mwngldrp-58si', 'TABAN ASTARI · 38 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('11', 'TABAN ASTARI', 'O', 'vry-749aa48caf9547068e0342bb157bfa06', '', 'olcu-mvwf90xm-hfpg', 'olcu-mwngldrp-gt2k', 'TABAN ASTARI · 39 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('12', 'TABAN ASTARI', 'O', 'vry-1666208574f949ecb5698881b6a31aed', '', 'olcu-mvwf90xm-qpqw', 'olcu-mwngldrp-nwtx', 'TABAN ASTARI · 40 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('13', 'TABAN ASTARI', 'O', 'vry-b1fde0f1627748dab6ead09b66146a8f', '', 'olcu-mvwf90xm-07tn', 'olcu-mwngldrp-192w', 'TABAN ASTARI · 41 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('14', 'TABAN ASTARI', 'O', 'vry-52e47db113c54cb39f60090faf9e55a6', '', 'olcu-mwdd947i-1b8s', 'olcu-mwngldrp-xm78', 'TABAN ASTARI · 42 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış')) p(no, grup, tur, kayit, alt, once, sonra, aciklama, gerekce)); d_v := (select case when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'v_ikiz_varyant_koru') = 1 and to_regprocedure('public.v_ikiz_varyant_koru()') is not null then 1 when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'v_ikiz_varyant_koru') = 0 and to_regprocedure('public.v_ikiz_varyant_koru()') is null then 0 else -1 end);
  if d_o = 1 and d_t = 1 and d_v = 1 then raise notice 'Üç adım da zaten bu durumda — hiçbir şey değişmedi.'; return; end if;
  if d_o is distinct from 0 or d_t is distinct from 0 or d_v is distinct from 0 then
    raise exception 'Üç adım aynı başlangıç durumunda değil (Paket Ö %, toplu onarım %, Paket V %; beklenen hepsi 0; -1 = beklenmeyen / yarım). HİÇBİR ŞEY değişmedi — sonucu gönderin.', d_o, d_t, d_v;
  end if;
  iz0 := jsonb_build_object(
      'varyant sayısı', (select count(*) from public.stk_varyant),
      'varyant kimlikleri ve bağ dışı sütunlar', (select md5(string_agg(md5((to_jsonb(x) - 'renk_id' - 'olcu_id')::text), '' order by x.id)) from public.stk_varyant x),
      'stok hareketleri', (select count(*) || ':' || coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by x.id)), '-') from public.stk_hareket x),
      'stok bakiyesi', (select coalesce(md5(string_agg(v || ':' || m, ',' order by v)), '-') from (select h.varyant_id v, sum(h.miktar)::text m from public.stk_hareket h where not coalesce(h.iptal, false) group by h.varyant_id) q),
      'fişler', (select count(*) || ':' || coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by x.id)), '-') from public.stk_fis x),
      'ürünlerin reçete ve sürüm sayacı dışındaki alanları (barkodlar dahil)', (select md5(string_agg(md5((to_jsonb(x) - 'recete' - 'surum')::text), '' order by x.id)) from public.urunler x),
      'reçete satırlarının renkId dışındaki alanları (miktarlar dahil)', (select md5(string_agg(md5(u.id || t.sira::text || (t.satir - 'renkId')::text), '' order by u.id, t.sira)) from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira)),
      'renk kayıtları', (select md5(string_agg(md5(to_jsonb(x)::text), '' order by x.id)) from public.stk_renk x),
      'ölçü kayıtları', (select md5(string_agg(md5(to_jsonb(x)::text), '' order by x.id)) from public.stk_olcu x));
  -- ───────── Paket Ö (62-o-uygula.sql gövdesi, aynen) ─────────

  declare
    o text;
  begin
    if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then
      raise exception 'Paket Ö postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;
    end if;
    select md5(btrim(regexp_replace(p.prosrc, '\s+', ' ', 'g'))) into o from pg_proc p where p.oid = to_regprocedure('public.stk_varyant_coz(text,text,text,text,text)');
    if o is null then raise exception 'stk_varyant_coz bulunamadı. Hiçbir şey değişmedi.'; end if;
    if o not in ('8420a7f901793cc7441eb9f895c46698', 'c4356478fc7cb2346bf8ca4e0cacbed2') then
      raise exception 'stk_varyant_coz gövdesi beklenen iki sürümden biri değil (özet %). Hiçbir şey değişmedi — sonucu gönderin.', o;
    end if;
    create or replace function public.stk_varyant_coz(p_urun_id text, p_renk_id text, p_renk text, p_olcu_id text, p_olcu text) returns text language plpgsql volatile security definer set search_path = public as '
  declare
    rid text := public.stk_renk_coz(p_renk_id, p_renk);
    oid_ text;
    v text;
    u record;
    tip text;
    o_id text; o_ad text; o_tur text;
    n int; m int;
  begin
    select id, ad, coalesce(nullif(btrim(olcu_tipi), ''''), ''Beden'') as olcu_tipi into u from public.urunler where id = p_urun_id;
    if not found then
      raise exception ''Ürün bulunamadı: %'', p_urun_id using errcode = ''P0002'';
    end if;
    tip := u.olcu_tipi;
    -- ÖLÇÜ, ÜRÜNÜN GRUBUNDA VE MEVCUT KİMLİKLERİ ÜZERİNDEN ÇÖZÜLÜR (Paket Ö). Eskiden yalnız ADA bakılırdı (stk_olcu_coz: etkin olan, sonra
    -- kimlik sırası): "36" hem Beden hem Boyut grubunda tanımlıyken Boyut ölçülü ürüne gelen işlem Beden kaydına çözülüyor, üründe
    -- aynı adla İKİNCİ varyant açılıyordu (ölçüm: SÜNGER''e ekrandan stok girişi). Sıra:
    --   1. kimlik verilmiş ve kayıt varsa o kayıt;
    --   2. ürünün bu adla zaten varyantı varsa ONUN ölçü kaydı (birden çok kimlik varsa hata — sunucu seçmez);
    --   3. yoksa ürünün grubundaki (Beden / Boyut) aynı adlı ölçü kaydı;
    --   4. grubu olmayan (Serbest) üründe ya da o adla hiç kayıt yokken eski kural (stk_olcu_coz) aynen sürer.
    -- Ürünün grubu ile bulunan ölçü kaydının grubu çelişirse (Beden ↔ Boyut) hiçbiri seçilmez: açık hata, hiçbir şey yazılmaz.
    if public.stk_yer_tutucu_mu(p_olcu) and coalesce(p_olcu_id, '''') = '''' then
      oid_ := null;
    else
      if coalesce(p_olcu_id, '''') <> '''' then select id, ad, tur into o_id, o_ad, o_tur from public.stk_olcu where id = p_olcu_id; end if;
      if o_id is null and not public.stk_yer_tutucu_mu(p_olcu) then
        select count(distinct sv.olcu_id) into n from public.stk_varyant sv join public.stk_olcu x on x.id = sv.olcu_id
         where sv.urun_id = p_urun_id and public.stk_nrm(x.ad) = public.stk_nrm(p_olcu);
        if n > 1 then
          raise exception ''KR061: "%" ürününde "%" ölçüsü birden çok ölçü kaydına bağlı — hangisinin kullanılacağı belirsiz; hiçbir şey kaydedilmedi. Önce ölçü kayıtları düzeltilmeli.'', u.ad, btrim(p_olcu) using errcode = ''KR061'';
        elsif n = 1 then
          select x.id, x.ad, x.tur into o_id, o_ad, o_tur from public.stk_varyant sv join public.stk_olcu x on x.id = sv.olcu_id
           where sv.urun_id = p_urun_id and public.stk_nrm(x.ad) = public.stk_nrm(p_olcu) limit 1;
        elsif tip in (''Beden'', ''Boyut'') then
          select count(*) filter (where x.aktif), count(*) into n, m from public.stk_olcu x where public.stk_nrm(x.ad) = public.stk_nrm(p_olcu) and x.tur = tip;
          if n > 1 or (n = 0 and m > 1) then
            raise exception ''KR061: "%" ölçüsü % grubunda birden çok kayıtla tanımlı — hangisinin kullanılacağı belirsiz; hiçbir şey kaydedilmedi.'', btrim(p_olcu), tip using errcode = ''KR061'';
          elsif m >= 1 then
            select x.id, x.ad, x.tur into o_id, o_ad, o_tur from public.stk_olcu x where public.stk_nrm(x.ad) = public.stk_nrm(p_olcu) and x.tur = tip order by x.aktif desc, x.id limit 1;
          elsif exists (select 1 from public.stk_olcu x where public.stk_nrm(x.ad) = public.stk_nrm(p_olcu) and x.tur in (''Beden'', ''Boyut'')) then
            raise exception ''KR062: "%" ürünü % grubunda; "%" ölçüsü yalnız başka grupta tanımlı — başka grubun kaydı kullanılmadı, hiçbir şey kaydedilmedi. Ölçü Tanımlar''''da % grubuna eklenmeli ya da ürünün ölçü tipi düzeltilmeli.'',
              u.ad, tip, btrim(p_olcu), tip using errcode = ''KR062'';
          end if;
        end if;
      end if;
      if o_id is not null then
        if tip in (''Beden'', ''Boyut'') and o_tur in (''Beden'', ''Boyut'') and o_tur <> tip then
          raise exception ''KR062: "%" ürününün ölçü tipi % ama "%" ölçüsü % grubundaki kayda bağlı — ikisinden biri sessizce seçilmedi, hiçbir şey kaydedilmedi. Ürünün ölçü tipi ya da ölçü kaydı düzeltilmeli.'',
            u.ad, tip, o_ad, o_tur using errcode = ''KR062'';
        end if;
        oid_ := o_id;
      else
        oid_ := public.stk_olcu_coz(p_olcu_id, p_olcu);   -- eski kural: grubu olmayan ürün ya da o adla hiç kayıt yok (serbest ölçü açılır)
      end if;
    end if;
    select id into v from public.stk_varyant
     where urun_id = p_urun_id and coalesce(renk_id, '''') = coalesce(rid, '''') and coalesce(olcu_id, '''') = coalesce(oid_, '''');
    if v is null then
      insert into public.stk_varyant (urun_id, renk_id, olcu_id) values (p_urun_id, rid, oid_)
      on conflict do nothing
      returning id into v;
      if v is null then   -- aynı anda başka işlem açtı
        select id into v from public.stk_varyant
         where urun_id = p_urun_id and coalesce(renk_id, '''') = coalesce(rid, '''') and coalesce(olcu_id, '''') = coalesce(oid_, '''');
      end if;
    end if;
    return v;
  end ';
  end;
  if not coalesce((select case md5(btrim(regexp_replace(p.prosrc, '\s+', ' ', 'g'))) when '8420a7f901793cc7441eb9f895c46698' then 1 when 'c4356478fc7cb2346bf8ca4e0cacbed2' then 0 else -1 end from pg_proc p where p.oid = to_regprocedure('public.stk_varyant_coz(text,text,text,text,text)')) = 1, false) then raise exception 'Doğrulama tutmadı: Paket Ö beklenen durumda değil. Üç adımın TAMAMI geri alındı.'; end if;
  -- ───────── toplu onarım (68-toplu-onarim-uygula.sql gövdesi, aynen) ─────────

  declare
    kyt record; n int; toplam int; nv int; nh int; sorun text;
  begin
    if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then
      raise exception 'Bu dosya postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;
    end if;
    -- ilgili satırlar kilitlenir (denetim ile yazma arasında başka işlem araya girmesin)
    perform 1 from public.urunler u where u.id in (select p.kayit from (values
      ('1', 'Kahve', 'V', 'vry-414c381d2808416ba7aec74c6d77680a', '', 'renk-mvwf90xm-d04e', 'renk-mwnqdfdn-lhy8', 'ASTAR DANA · Kahve varyantı: renk kaydı bağı', 'üretim kararı (28 Kasım): astar Kahve; varyant pasif Kahve kaydında, tabanla aynı etkin kayda bağlanır'),
      ('2', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '7', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 7: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('3', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '84', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 84: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('4', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '85', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 85: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('5', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '86', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 86: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('6', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '87', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 87: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('7', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '88', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 88: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('8', 'TABAN ASTARI', 'O', 'vry-f1afa0598d2f464baa37f9aca719726b', '', 'olcu-mvwf90xm-f30d', 'olcu-mwngldrp-j8oh', 'TABAN ASTARI · 36 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('9', 'TABAN ASTARI', 'O', 'vry-ddd8cbcbbac3438d85252ef99d0282ab', '', 'olcu-mvwf90xm-aamo', 'olcu-mwngldrp-wkwq', 'TABAN ASTARI · 37 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('10', 'TABAN ASTARI', 'O', 'vry-93fb8745f97b40de80f665067dc95252', '', 'olcu-mvwf90xm-k59x', 'olcu-mwngldrp-58si', 'TABAN ASTARI · 38 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('11', 'TABAN ASTARI', 'O', 'vry-749aa48caf9547068e0342bb157bfa06', '', 'olcu-mvwf90xm-hfpg', 'olcu-mwngldrp-gt2k', 'TABAN ASTARI · 39 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('12', 'TABAN ASTARI', 'O', 'vry-1666208574f949ecb5698881b6a31aed', '', 'olcu-mvwf90xm-qpqw', 'olcu-mwngldrp-nwtx', 'TABAN ASTARI · 40 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('13', 'TABAN ASTARI', 'O', 'vry-b1fde0f1627748dab6ead09b66146a8f', '', 'olcu-mvwf90xm-07tn', 'olcu-mwngldrp-192w', 'TABAN ASTARI · 41 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('14', 'TABAN ASTARI', 'O', 'vry-52e47db113c54cb39f60090faf9e55a6', '', 'olcu-mwdd947i-1b8s', 'olcu-mwngldrp-xm78', 'TABAN ASTARI · 42 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış')) p(no, grup, tur, kayit, alt, once, sonra, aciklama, gerekce) where p.tur = 'R') order by u.id for update;
    perform 1 from public.stk_varyant v where v.id in (select p.kayit from (values
      ('1', 'Kahve', 'V', 'vry-414c381d2808416ba7aec74c6d77680a', '', 'renk-mvwf90xm-d04e', 'renk-mwnqdfdn-lhy8', 'ASTAR DANA · Kahve varyantı: renk kaydı bağı', 'üretim kararı (28 Kasım): astar Kahve; varyant pasif Kahve kaydında, tabanla aynı etkin kayda bağlanır'),
      ('2', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '7', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 7: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('3', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '84', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 84: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('4', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '85', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 85: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('5', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '86', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 86: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('6', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '87', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 87: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('7', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '88', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 88: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('8', 'TABAN ASTARI', 'O', 'vry-f1afa0598d2f464baa37f9aca719726b', '', 'olcu-mvwf90xm-f30d', 'olcu-mwngldrp-j8oh', 'TABAN ASTARI · 36 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('9', 'TABAN ASTARI', 'O', 'vry-ddd8cbcbbac3438d85252ef99d0282ab', '', 'olcu-mvwf90xm-aamo', 'olcu-mwngldrp-wkwq', 'TABAN ASTARI · 37 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('10', 'TABAN ASTARI', 'O', 'vry-93fb8745f97b40de80f665067dc95252', '', 'olcu-mvwf90xm-k59x', 'olcu-mwngldrp-58si', 'TABAN ASTARI · 38 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('11', 'TABAN ASTARI', 'O', 'vry-749aa48caf9547068e0342bb157bfa06', '', 'olcu-mvwf90xm-hfpg', 'olcu-mwngldrp-gt2k', 'TABAN ASTARI · 39 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('12', 'TABAN ASTARI', 'O', 'vry-1666208574f949ecb5698881b6a31aed', '', 'olcu-mvwf90xm-qpqw', 'olcu-mwngldrp-nwtx', 'TABAN ASTARI · 40 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('13', 'TABAN ASTARI', 'O', 'vry-b1fde0f1627748dab6ead09b66146a8f', '', 'olcu-mvwf90xm-07tn', 'olcu-mwngldrp-192w', 'TABAN ASTARI · 41 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('14', 'TABAN ASTARI', 'O', 'vry-52e47db113c54cb39f60090faf9e55a6', '', 'olcu-mwdd947i-1b8s', 'olcu-mwngldrp-xm78', 'TABAN ASTARI · 42 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış')) p(no, grup, tur, kayit, alt, once, sonra, aciklama, gerekce) where p.tur in ('V', 'O')) order by v.id for update;
    select count(*), count(*) filter (where (case p.tur when 'V' then (select v.renk_id from public.stk_varyant v where v.id = p.kayit) when 'O' then (select v.olcu_id from public.stk_varyant v where v.id = p.kayit)
           else (select t.satir ->> 'renkId' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira) where u.id = p.kayit and t.sira = p.alt::bigint) end) = p.sonra) into toplam, n from (values
      ('1', 'Kahve', 'V', 'vry-414c381d2808416ba7aec74c6d77680a', '', 'renk-mvwf90xm-d04e', 'renk-mwnqdfdn-lhy8', 'ASTAR DANA · Kahve varyantı: renk kaydı bağı', 'üretim kararı (28 Kasım): astar Kahve; varyant pasif Kahve kaydında, tabanla aynı etkin kayda bağlanır'),
      ('2', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '7', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 7: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('3', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '84', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 84: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('4', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '85', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 85: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('5', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '86', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 86: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('6', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '87', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 87: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('7', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '88', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 88: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('8', 'TABAN ASTARI', 'O', 'vry-f1afa0598d2f464baa37f9aca719726b', '', 'olcu-mvwf90xm-f30d', 'olcu-mwngldrp-j8oh', 'TABAN ASTARI · 36 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('9', 'TABAN ASTARI', 'O', 'vry-ddd8cbcbbac3438d85252ef99d0282ab', '', 'olcu-mvwf90xm-aamo', 'olcu-mwngldrp-wkwq', 'TABAN ASTARI · 37 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('10', 'TABAN ASTARI', 'O', 'vry-93fb8745f97b40de80f665067dc95252', '', 'olcu-mvwf90xm-k59x', 'olcu-mwngldrp-58si', 'TABAN ASTARI · 38 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('11', 'TABAN ASTARI', 'O', 'vry-749aa48caf9547068e0342bb157bfa06', '', 'olcu-mvwf90xm-hfpg', 'olcu-mwngldrp-gt2k', 'TABAN ASTARI · 39 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('12', 'TABAN ASTARI', 'O', 'vry-1666208574f949ecb5698881b6a31aed', '', 'olcu-mvwf90xm-qpqw', 'olcu-mwngldrp-nwtx', 'TABAN ASTARI · 40 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('13', 'TABAN ASTARI', 'O', 'vry-b1fde0f1627748dab6ead09b66146a8f', '', 'olcu-mvwf90xm-07tn', 'olcu-mwngldrp-192w', 'TABAN ASTARI · 41 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('14', 'TABAN ASTARI', 'O', 'vry-52e47db113c54cb39f60090faf9e55a6', '', 'olcu-mwdd947i-1b8s', 'olcu-mwngldrp-xm78', 'TABAN ASTARI · 42 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış')) p(no, grup, tur, kayit, alt, once, sonra, aciklama, gerekce);
    if n = toplam then raise exception 'Beklenmeyen durum: iç adım zaten uygulanmış görünüyor. Tamamı geri alındı.'; end if;
    select string_agg(p.no || ' ' || p.aciklama || ': ' || case when (case p.tur when 'V' then (select v.renk_id from public.stk_varyant v where v.id = p.kayit) when 'O' then (select v.olcu_id from public.stk_varyant v where v.id = p.kayit)
           else (select t.satir ->> 'renkId' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira) where u.id = p.kayit and t.sira = p.alt::bigint) end) is distinct from p.once then 'beklenen önceki değer değil (şimdi ' || coalesce(case p.tur when 'V' then (select v.renk_id from public.stk_varyant v where v.id = p.kayit) when 'O' then (select v.olcu_id from public.stk_varyant v where v.id = p.kayit)
           else (select t.satir ->> 'renkId' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira) where u.id = p.kayit and t.sira = p.alt::bigint) end, 'yok') || ')' else case when p.tur in ('V', 'O') and not exists (select 1 from public.stk_varyant v where v.id = p.kayit) then 'varyant yok'
              when p.tur = 'V' and not exists (select 1 from public.stk_renk r where r.id = p.sonra) then 'hedef renk kaydı yok'
              when p.tur = 'O' and not exists (select 1 from public.stk_olcu o where o.id = p.sonra) then 'hedef ölçü kaydı yok'
              when p.tur = 'R' and not exists (select 1 from public.stk_renk r where r.id = p.sonra) then 'hedef renk kaydı yok'
              when p.tur = 'V' and exists (select 1 from public.stk_varyant v join public.stk_varyant x on x.urun_id = v.urun_id and x.id <> v.id and x.renk_id = p.sonra and coalesce(x.olcu_id, '') = coalesce(v.olcu_id, '') where v.id = p.kayit) then 'üründe hedef renge bağlı varyant zaten var (ikiz olurdu)'
              when p.tur = 'O' and exists (select 1 from public.stk_varyant v join public.stk_varyant x on x.urun_id = v.urun_id and x.id <> v.id and x.olcu_id = p.sonra and coalesce(x.renk_id, '') = coalesce(v.renk_id, '') where v.id = p.kayit) then 'üründe hedef ölçüye bağlı varyant zaten var (ikiz olurdu)'
              when p.tur = 'V' and (select public.stk_nrm(a.ad) is distinct from public.stk_nrm(b.ad) from public.stk_renk a, public.stk_renk b where a.id = p.once and b.id = p.sonra) then 'iki renk kaydının adı aynı değil'
              when p.tur = 'O' and (select public.stk_nrm(a.ad) is distinct from public.stk_nrm(b.ad) from public.stk_olcu a, public.stk_olcu b where a.id = p.once and b.id = p.sonra) then 'iki ölçü kaydının adı aynı değil'
              else '' end end, ' | ') into sorun
      from (values
      ('1', 'Kahve', 'V', 'vry-414c381d2808416ba7aec74c6d77680a', '', 'renk-mvwf90xm-d04e', 'renk-mwnqdfdn-lhy8', 'ASTAR DANA · Kahve varyantı: renk kaydı bağı', 'üretim kararı (28 Kasım): astar Kahve; varyant pasif Kahve kaydında, tabanla aynı etkin kayda bağlanır'),
      ('2', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '7', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 7: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('3', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '84', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 84: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('4', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '85', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 85: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('5', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '86', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 86: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('6', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '87', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 87: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('7', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '88', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 88: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('8', 'TABAN ASTARI', 'O', 'vry-f1afa0598d2f464baa37f9aca719726b', '', 'olcu-mvwf90xm-f30d', 'olcu-mwngldrp-j8oh', 'TABAN ASTARI · 36 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('9', 'TABAN ASTARI', 'O', 'vry-ddd8cbcbbac3438d85252ef99d0282ab', '', 'olcu-mvwf90xm-aamo', 'olcu-mwngldrp-wkwq', 'TABAN ASTARI · 37 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('10', 'TABAN ASTARI', 'O', 'vry-93fb8745f97b40de80f665067dc95252', '', 'olcu-mvwf90xm-k59x', 'olcu-mwngldrp-58si', 'TABAN ASTARI · 38 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('11', 'TABAN ASTARI', 'O', 'vry-749aa48caf9547068e0342bb157bfa06', '', 'olcu-mvwf90xm-hfpg', 'olcu-mwngldrp-gt2k', 'TABAN ASTARI · 39 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('12', 'TABAN ASTARI', 'O', 'vry-1666208574f949ecb5698881b6a31aed', '', 'olcu-mvwf90xm-qpqw', 'olcu-mwngldrp-nwtx', 'TABAN ASTARI · 40 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('13', 'TABAN ASTARI', 'O', 'vry-b1fde0f1627748dab6ead09b66146a8f', '', 'olcu-mvwf90xm-07tn', 'olcu-mwngldrp-192w', 'TABAN ASTARI · 41 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('14', 'TABAN ASTARI', 'O', 'vry-52e47db113c54cb39f60090faf9e55a6', '', 'olcu-mwdd947i-1b8s', 'olcu-mwngldrp-xm78', 'TABAN ASTARI · 42 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış')) p(no, grup, tur, kayit, alt, once, sonra, aciklama, gerekce) where (case p.tur when 'V' then (select v.renk_id from public.stk_varyant v where v.id = p.kayit) when 'O' then (select v.olcu_id from public.stk_varyant v where v.id = p.kayit)
           else (select t.satir ->> 'renkId' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira) where u.id = p.kayit and t.sira = p.alt::bigint) end) is distinct from p.once or case when p.tur in ('V', 'O') and not exists (select 1 from public.stk_varyant v where v.id = p.kayit) then 'varyant yok'
              when p.tur = 'V' and not exists (select 1 from public.stk_renk r where r.id = p.sonra) then 'hedef renk kaydı yok'
              when p.tur = 'O' and not exists (select 1 from public.stk_olcu o where o.id = p.sonra) then 'hedef ölçü kaydı yok'
              when p.tur = 'R' and not exists (select 1 from public.stk_renk r where r.id = p.sonra) then 'hedef renk kaydı yok'
              when p.tur = 'V' and exists (select 1 from public.stk_varyant v join public.stk_varyant x on x.urun_id = v.urun_id and x.id <> v.id and x.renk_id = p.sonra and coalesce(x.olcu_id, '') = coalesce(v.olcu_id, '') where v.id = p.kayit) then 'üründe hedef renge bağlı varyant zaten var (ikiz olurdu)'
              when p.tur = 'O' and exists (select 1 from public.stk_varyant v join public.stk_varyant x on x.urun_id = v.urun_id and x.id <> v.id and x.olcu_id = p.sonra and coalesce(x.renk_id, '') = coalesce(v.renk_id, '') where v.id = p.kayit) then 'üründe hedef ölçüye bağlı varyant zaten var (ikiz olurdu)'
              when p.tur = 'V' and (select public.stk_nrm(a.ad) is distinct from public.stk_nrm(b.ad) from public.stk_renk a, public.stk_renk b where a.id = p.once and b.id = p.sonra) then 'iki renk kaydının adı aynı değil'
              when p.tur = 'O' and (select public.stk_nrm(a.ad) is distinct from public.stk_nrm(b.ad) from public.stk_olcu a, public.stk_olcu b where a.id = p.once and b.id = p.sonra) then 'iki ölçü kaydının adı aynı değil'
              else '' end <> '';
    if sorun is not null then raise exception 'Toplu onarım DURDU — kayıtlar beklenen durumda değil; HİÇBİR ŞEY değişmedi: %', sorun; end if;
    select count(*) into nv from public.stk_varyant; select count(*) into nh from public.stk_hareket;
    for kyt in select p.*, p.once as eski, p.sonra as yeni from (values
      ('1', 'Kahve', 'V', 'vry-414c381d2808416ba7aec74c6d77680a', '', 'renk-mvwf90xm-d04e', 'renk-mwnqdfdn-lhy8', 'ASTAR DANA · Kahve varyantı: renk kaydı bağı', 'üretim kararı (28 Kasım): astar Kahve; varyant pasif Kahve kaydında, tabanla aynı etkin kayda bağlanır'),
      ('2', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '7', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 7: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('3', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '84', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 84: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('4', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '85', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 85: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('5', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '86', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 86: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('6', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '87', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 87: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('7', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '88', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 88: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
      ('8', 'TABAN ASTARI', 'O', 'vry-f1afa0598d2f464baa37f9aca719726b', '', 'olcu-mvwf90xm-f30d', 'olcu-mwngldrp-j8oh', 'TABAN ASTARI · 36 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('9', 'TABAN ASTARI', 'O', 'vry-ddd8cbcbbac3438d85252ef99d0282ab', '', 'olcu-mvwf90xm-aamo', 'olcu-mwngldrp-wkwq', 'TABAN ASTARI · 37 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('10', 'TABAN ASTARI', 'O', 'vry-93fb8745f97b40de80f665067dc95252', '', 'olcu-mvwf90xm-k59x', 'olcu-mwngldrp-58si', 'TABAN ASTARI · 38 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('11', 'TABAN ASTARI', 'O', 'vry-749aa48caf9547068e0342bb157bfa06', '', 'olcu-mvwf90xm-hfpg', 'olcu-mwngldrp-gt2k', 'TABAN ASTARI · 39 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('12', 'TABAN ASTARI', 'O', 'vry-1666208574f949ecb5698881b6a31aed', '', 'olcu-mvwf90xm-qpqw', 'olcu-mwngldrp-nwtx', 'TABAN ASTARI · 40 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('13', 'TABAN ASTARI', 'O', 'vry-b1fde0f1627748dab6ead09b66146a8f', '', 'olcu-mvwf90xm-07tn', 'olcu-mwngldrp-192w', 'TABAN ASTARI · 41 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
      ('14', 'TABAN ASTARI', 'O', 'vry-52e47db113c54cb39f60090faf9e55a6', '', 'olcu-mwdd947i-1b8s', 'olcu-mwngldrp-xm78', 'TABAN ASTARI · 42 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış')) p(no, grup, tur, kayit, alt, once, sonra, aciklama, gerekce) order by p.no::int loop
      if kyt.tur = 'V' then update public.stk_varyant set renk_id = kyt.yeni where id = kyt.kayit and renk_id = kyt.eski;
      elsif kyt.tur = 'O' then update public.stk_varyant set olcu_id = kyt.yeni where id = kyt.kayit and olcu_id = kyt.eski;
      else update public.urunler u set recete = (select jsonb_agg(case when t.sira = kyt.alt::bigint then jsonb_set(t.satir, '{renkId}', to_jsonb(kyt.yeni)) else t.satir end order by t.sira) from jsonb_array_elements(u.recete) with ordinality t(satir, sira))
            where u.id = kyt.kayit and (select t.satir ->> 'renkId' from jsonb_array_elements(u.recete) with ordinality t(satir, sira) where t.sira = kyt.alt::bigint) = kyt.eski;
      end if;
      get diagnostics n = row_count;
      if n <> 1 then raise exception 'Toplu onarım DURDU — % numaralı değişiklik uygulanamadı; tamamı geri alındı.', kyt.no; end if;
    end loop;
    if (select count(*) from public.stk_varyant) <> nv or (select count(*) from public.stk_hareket) <> nh then raise exception 'Varyant ya da hareket sayısı değişti — tamamı geri alındı.'; end if;
  end;
  if not coalesce((select case when count(*) filter (where (case p.tur when 'V' then (select v.renk_id from public.stk_varyant v where v.id = p.kayit) when 'O' then (select v.olcu_id from public.stk_varyant v where v.id = p.kayit)
         else (select t.satir ->> 'renkId' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira) where u.id = p.kayit and t.sira = p.alt::bigint) end) = p.sonra) = count(*) then 1 when count(*) filter (where (case p.tur when 'V' then (select v.renk_id from public.stk_varyant v where v.id = p.kayit) when 'O' then (select v.olcu_id from public.stk_varyant v where v.id = p.kayit)
         else (select t.satir ->> 'renkId' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira) where u.id = p.kayit and t.sira = p.alt::bigint) end) = p.once) = count(*) then 0 else -1 end from (values
    ('1', 'Kahve', 'V', 'vry-414c381d2808416ba7aec74c6d77680a', '', 'renk-mvwf90xm-d04e', 'renk-mwnqdfdn-lhy8', 'ASTAR DANA · Kahve varyantı: renk kaydı bağı', 'üretim kararı (28 Kasım): astar Kahve; varyant pasif Kahve kaydında, tabanla aynı etkin kayda bağlanır'),
    ('2', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '7', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 7: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('3', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '84', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 84: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('4', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '85', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 85: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('5', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '86', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 86: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('6', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '87', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 87: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('7', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '88', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 88: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('8', 'TABAN ASTARI', 'O', 'vry-f1afa0598d2f464baa37f9aca719726b', '', 'olcu-mvwf90xm-f30d', 'olcu-mwngldrp-j8oh', 'TABAN ASTARI · 36 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('9', 'TABAN ASTARI', 'O', 'vry-ddd8cbcbbac3438d85252ef99d0282ab', '', 'olcu-mvwf90xm-aamo', 'olcu-mwngldrp-wkwq', 'TABAN ASTARI · 37 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('10', 'TABAN ASTARI', 'O', 'vry-93fb8745f97b40de80f665067dc95252', '', 'olcu-mvwf90xm-k59x', 'olcu-mwngldrp-58si', 'TABAN ASTARI · 38 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('11', 'TABAN ASTARI', 'O', 'vry-749aa48caf9547068e0342bb157bfa06', '', 'olcu-mvwf90xm-hfpg', 'olcu-mwngldrp-gt2k', 'TABAN ASTARI · 39 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('12', 'TABAN ASTARI', 'O', 'vry-1666208574f949ecb5698881b6a31aed', '', 'olcu-mvwf90xm-qpqw', 'olcu-mwngldrp-nwtx', 'TABAN ASTARI · 40 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('13', 'TABAN ASTARI', 'O', 'vry-b1fde0f1627748dab6ead09b66146a8f', '', 'olcu-mvwf90xm-07tn', 'olcu-mwngldrp-192w', 'TABAN ASTARI · 41 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('14', 'TABAN ASTARI', 'O', 'vry-52e47db113c54cb39f60090faf9e55a6', '', 'olcu-mwdd947i-1b8s', 'olcu-mwngldrp-xm78', 'TABAN ASTARI · 42 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış')) p(no, grup, tur, kayit, alt, once, sonra, aciklama, gerekce)) = 1, false) then raise exception 'Doğrulama tutmadı: toplu onarım beklenen durumda değil. Üç adımın TAMAMI geri alındı.'; end if;
  -- ───────── Paket V (59-v-uygula.sql gövdesi, aynen) ─────────

  begin
    if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then
      raise exception 'Paket V postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;
    end if;
    if to_regclass('public.stk_varyant') is null or to_regprocedure('public.stk_nrm(text)') is null then
      raise exception 'Paket V önkoşulu eksik. Hiçbir şey değişmedi.';
    end if;
    create or replace function public.v_ikiz_varyant_koru() returns trigger language plpgsql security definer set search_path = public as 'declare
    ra text; oa text; w record; u text;
  begin
    -- İKİZ VARYANT: sunucu renk / ölçü ADINI bütün kayıtlar içinde arar (stk_renk_coz, stk_olcu_coz: etkin olan önce). Ürünün o adla
    -- bir varyantı BAŞKA bir renk / ölçü kaydına bağlıysa (pasif kayıt, aynı adlı ikinci kayıt, Beden / Boyut grubunda aynı ad) eşleşme
    -- bulunamıyor ve AYNI ADLA İKİNCİ bir varyant sessizce açılıyordu: sayılan stok eskisinde kalıyor, tüketim yenisinde eksiye
    -- düşüyordu (ölçüm: ekran-recete-renk-tuketim). Ekranda ikisi aynı adla göründüğü için fark edilmiyor.
    -- Kural: bir üründe aynı renk adı + aynı ölçü adı tek varyantta olur. İkincisi açılmaz; işlem bütünüyle reddedilir, hangi kaydın
    -- doğru olduğuna SUNUCU KARAR VERMEZ. Var olan varyantlara ve stoklarına dokunulmaz. Jetonsuz (yönetim) bağlantı serbest.
    if auth.jwt() is null then return new; end if;
    -- EŞZAMANLILIK: aynı ürüne aynı anda iki varyant açan iki işlem birbirinin henüz işlenmemiş satırını göremez; ürün başına işlem
    -- kilidiyle sıraya girerler — ikincisi birincinin sonucunu görerek denetlenir (kilit işlem bitince kendiliğinden kalkar).
    perform pg_advisory_xact_lock(hashtextextended(''v_ikiz_varyant:'' || new.urun_id, 0));
    -- stk_nrm boş metinde NULL döner: renksiz / ölçüsüz varyant ('''' ile) karşılaştırılabilsin diye coalesce DIŞTA.
    select coalesce(public.stk_nrm((select r.ad from public.stk_renk r where r.id = new.renk_id)), ''''),
           coalesce(public.stk_nrm((select o.ad from public.stk_olcu o where o.id = new.olcu_id)), '''') into ra, oa;
    select v.id, v.renk_id, v.olcu_id, v.aktif,
           (select r.ad || case when r.aktif then '''' else '' — pasif renk kaydı'' end from public.stk_renk r where r.id = v.renk_id) as renk,
           (select o.ad || '' ['' || o.tur || '']'' from public.stk_olcu o where o.id = v.olcu_id) as olcu into w
      from public.stk_varyant v
     where v.urun_id = new.urun_id
       and coalesce(public.stk_nrm((select r.ad from public.stk_renk r where r.id = v.renk_id)), '''') = ra
       and coalesce(public.stk_nrm((select o.ad from public.stk_olcu o where o.id = v.olcu_id)), '''') = oa
       and (coalesce(v.renk_id, '''') <> coalesce(new.renk_id, '''') or coalesce(v.olcu_id, '''') <> coalesce(new.olcu_id, ''''))
     order by v.aktif desc, v.id limit 1;
    if not found then return new; end if;
    select ad into u from public.urunler where id = new.urun_id;
    raise exception ''KR060: "%" ürününde "%" / "%" adlı varyant zaten var ama başka bir renk ya da ölçü kaydına bağlı — aynı adla ikinci varyant açılmadı, hiçbir şey kaydedilmedi. Önce renk / ölçü kaydı düzeltilmeli.'',
      coalesce(u, new.urun_id), coalesce(w.renk, ''-''), coalesce(w.olcu, ''-'') using errcode = ''KR060'';
  end';
    revoke all on function public.v_ikiz_varyant_koru() from public, anon, authenticated;
    drop trigger if exists v_ikiz_varyant_koru on public.stk_varyant;
    create trigger v_ikiz_varyant_koru before insert on public.stk_varyant for each row execute function public.v_ikiz_varyant_koru();
  end;
  if not coalesce((select case when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'v_ikiz_varyant_koru') = 1 and to_regprocedure('public.v_ikiz_varyant_koru()') is not null then 1 when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'v_ikiz_varyant_koru') = 0 and to_regprocedure('public.v_ikiz_varyant_koru()') is null then 0 else -1 end) = 1, false) then raise exception 'Doğrulama tutmadı: Paket V beklenen durumda değil. Üç adımın TAMAMI geri alındı.'; end if;
  iz1 := jsonb_build_object(
      'varyant sayısı', (select count(*) from public.stk_varyant),
      'varyant kimlikleri ve bağ dışı sütunlar', (select md5(string_agg(md5((to_jsonb(x) - 'renk_id' - 'olcu_id')::text), '' order by x.id)) from public.stk_varyant x),
      'stok hareketleri', (select count(*) || ':' || coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by x.id)), '-') from public.stk_hareket x),
      'stok bakiyesi', (select coalesce(md5(string_agg(v || ':' || m, ',' order by v)), '-') from (select h.varyant_id v, sum(h.miktar)::text m from public.stk_hareket h where not coalesce(h.iptal, false) group by h.varyant_id) q),
      'fişler', (select count(*) || ':' || coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by x.id)), '-') from public.stk_fis x),
      'ürünlerin reçete ve sürüm sayacı dışındaki alanları (barkodlar dahil)', (select md5(string_agg(md5((to_jsonb(x) - 'recete' - 'surum')::text), '' order by x.id)) from public.urunler x),
      'reçete satırlarının renkId dışındaki alanları (miktarlar dahil)', (select md5(string_agg(md5(u.id || t.sira::text || (t.satir - 'renkId')::text), '' order by u.id, t.sira)) from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira)),
      'renk kayıtları', (select md5(string_agg(md5(to_jsonb(x)::text), '' order by x.id)) from public.stk_renk x),
      'ölçü kayıtları', (select md5(string_agg(md5(to_jsonb(x)::text), '' order by x.id)) from public.stk_olcu x));
  select string_agg(a.key, ' ; ') into fark from jsonb_each(iz0) a join jsonb_each(iz1) b on b.key = a.key where a.value is distinct from b.value;
  if fark is not null then raise exception 'Doğrulama tutmadı: korunması gereken veri değişti (%). Üç adımın TAMAMI geri alındı.', fark; end if;
end $$;
select 1 as no, 'Paket Ö (ölçü grubu)' as adim, case (select case md5(btrim(regexp_replace(p.prosrc, '\s+', ' ', 'g'))) when '8420a7f901793cc7441eb9f895c46698' then 1 when 'c4356478fc7cb2346bf8ca4e0cacbed2' then 0 else -1 end from pg_proc p where p.oid = to_regprocedure('public.stk_varyant_coz(text,text,text,text,text)')) when 1 then 'KURULU' when 0 then 'kurulu değil' else 'BEKLENMEYEN' end as durum
union all select 2, 'toplu onarım (14 bağ)', case (select case when count(*) filter (where (case p.tur when 'V' then (select v.renk_id from public.stk_varyant v where v.id = p.kayit) when 'O' then (select v.olcu_id from public.stk_varyant v where v.id = p.kayit)
         else (select t.satir ->> 'renkId' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira) where u.id = p.kayit and t.sira = p.alt::bigint) end) = p.sonra) = count(*) then 1 when count(*) filter (where (case p.tur when 'V' then (select v.renk_id from public.stk_varyant v where v.id = p.kayit) when 'O' then (select v.olcu_id from public.stk_varyant v where v.id = p.kayit)
         else (select t.satir ->> 'renkId' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira) where u.id = p.kayit and t.sira = p.alt::bigint) end) = p.once) = count(*) then 0 else -1 end from (values
    ('1', 'Kahve', 'V', 'vry-414c381d2808416ba7aec74c6d77680a', '', 'renk-mvwf90xm-d04e', 'renk-mwnqdfdn-lhy8', 'ASTAR DANA · Kahve varyantı: renk kaydı bağı', 'üretim kararı (28 Kasım): astar Kahve; varyant pasif Kahve kaydında, tabanla aynı etkin kayda bağlanır'),
    ('2', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '7', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 7: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('3', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '84', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 84: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('4', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '85', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 85: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('5', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '86', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 86: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('6', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '87', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 87: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('7', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '88', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 88: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('8', 'TABAN ASTARI', 'O', 'vry-f1afa0598d2f464baa37f9aca719726b', '', 'olcu-mvwf90xm-f30d', 'olcu-mwngldrp-j8oh', 'TABAN ASTARI · 36 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('9', 'TABAN ASTARI', 'O', 'vry-ddd8cbcbbac3438d85252ef99d0282ab', '', 'olcu-mvwf90xm-aamo', 'olcu-mwngldrp-wkwq', 'TABAN ASTARI · 37 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('10', 'TABAN ASTARI', 'O', 'vry-93fb8745f97b40de80f665067dc95252', '', 'olcu-mvwf90xm-k59x', 'olcu-mwngldrp-58si', 'TABAN ASTARI · 38 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('11', 'TABAN ASTARI', 'O', 'vry-749aa48caf9547068e0342bb157bfa06', '', 'olcu-mvwf90xm-hfpg', 'olcu-mwngldrp-gt2k', 'TABAN ASTARI · 39 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('12', 'TABAN ASTARI', 'O', 'vry-1666208574f949ecb5698881b6a31aed', '', 'olcu-mvwf90xm-qpqw', 'olcu-mwngldrp-nwtx', 'TABAN ASTARI · 40 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('13', 'TABAN ASTARI', 'O', 'vry-b1fde0f1627748dab6ead09b66146a8f', '', 'olcu-mvwf90xm-07tn', 'olcu-mwngldrp-192w', 'TABAN ASTARI · 41 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('14', 'TABAN ASTARI', 'O', 'vry-52e47db113c54cb39f60090faf9e55a6', '', 'olcu-mwdd947i-1b8s', 'olcu-mwngldrp-xm78', 'TABAN ASTARI · 42 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış')) p(no, grup, tur, kayit, alt, once, sonra, aciklama, gerekce)) when 1 then 'UYGULANMIŞ' when 0 then 'uygulanmamış' else 'YARIM / BEKLENMEYEN' end
union all select 3, 'Paket V (ikiz varyant)', case (select case when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'v_ikiz_varyant_koru') = 1 and to_regprocedure('public.v_ikiz_varyant_koru()') is not null then 1 when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'v_ikiz_varyant_koru') = 0 and to_regprocedure('public.v_ikiz_varyant_koru()') is null then 0 else -1 end) when 1 then 'KURULU' when 0 then 'kurulu değil' else 'BEKLENMEYEN' end
union all select 4, 'onarılan varyantlardaki stok hareketi', (select count(*)::text || ' hareket · ' || count(distinct h.varyant_id)::text || ' varyant' from public.stk_hareket h where h.varyant_id in ('vry-414c381d2808416ba7aec74c6d77680a', 'vry-f1afa0598d2f464baa37f9aca719726b', 'vry-ddd8cbcbbac3438d85252ef99d0282ab', 'vry-93fb8745f97b40de80f665067dc95252', 'vry-749aa48caf9547068e0342bb157bfa06', 'vry-1666208574f949ecb5698881b6a31aed', 'vry-b1fde0f1627748dab6ead09b66146a8f', 'vry-52e47db113c54cb39f60090faf9e55a6'))
union all select 9, 'GERİ DÖNÜŞ', case when (select case md5(btrim(regexp_replace(p.prosrc, '\s+', ' ', 'g'))) when '8420a7f901793cc7441eb9f895c46698' then 1 when 'c4356478fc7cb2346bf8ca4e0cacbed2' then 0 else -1 end from pg_proc p where p.oid = to_regprocedure('public.stk_varyant_coz(text,text,text,text,text)')) = 0 and (select case when count(*) filter (where (case p.tur when 'V' then (select v.renk_id from public.stk_varyant v where v.id = p.kayit) when 'O' then (select v.olcu_id from public.stk_varyant v where v.id = p.kayit)
         else (select t.satir ->> 'renkId' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira) where u.id = p.kayit and t.sira = p.alt::bigint) end) = p.sonra) = count(*) then 1 when count(*) filter (where (case p.tur when 'V' then (select v.renk_id from public.stk_varyant v where v.id = p.kayit) when 'O' then (select v.olcu_id from public.stk_varyant v where v.id = p.kayit)
         else (select t.satir ->> 'renkId' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira) where u.id = p.kayit and t.sira = p.alt::bigint) end) = p.once) = count(*) then 0 else -1 end from (values
    ('1', 'Kahve', 'V', 'vry-414c381d2808416ba7aec74c6d77680a', '', 'renk-mvwf90xm-d04e', 'renk-mwnqdfdn-lhy8', 'ASTAR DANA · Kahve varyantı: renk kaydı bağı', 'üretim kararı (28 Kasım): astar Kahve; varyant pasif Kahve kaydında, tabanla aynı etkin kayda bağlanır'),
    ('2', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '7', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 7: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('3', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '84', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 84: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('4', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '85', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 85: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('5', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '86', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 86: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('6', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '87', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 87: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('7', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '88', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 88: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('8', 'TABAN ASTARI', 'O', 'vry-f1afa0598d2f464baa37f9aca719726b', '', 'olcu-mvwf90xm-f30d', 'olcu-mwngldrp-j8oh', 'TABAN ASTARI · 36 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('9', 'TABAN ASTARI', 'O', 'vry-ddd8cbcbbac3438d85252ef99d0282ab', '', 'olcu-mvwf90xm-aamo', 'olcu-mwngldrp-wkwq', 'TABAN ASTARI · 37 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('10', 'TABAN ASTARI', 'O', 'vry-93fb8745f97b40de80f665067dc95252', '', 'olcu-mvwf90xm-k59x', 'olcu-mwngldrp-58si', 'TABAN ASTARI · 38 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('11', 'TABAN ASTARI', 'O', 'vry-749aa48caf9547068e0342bb157bfa06', '', 'olcu-mvwf90xm-hfpg', 'olcu-mwngldrp-gt2k', 'TABAN ASTARI · 39 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('12', 'TABAN ASTARI', 'O', 'vry-1666208574f949ecb5698881b6a31aed', '', 'olcu-mvwf90xm-qpqw', 'olcu-mwngldrp-nwtx', 'TABAN ASTARI · 40 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('13', 'TABAN ASTARI', 'O', 'vry-b1fde0f1627748dab6ead09b66146a8f', '', 'olcu-mvwf90xm-07tn', 'olcu-mwngldrp-192w', 'TABAN ASTARI · 41 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('14', 'TABAN ASTARI', 'O', 'vry-52e47db113c54cb39f60090faf9e55a6', '', 'olcu-mwdd947i-1b8s', 'olcu-mwngldrp-xm78', 'TABAN ASTARI · 42 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış')) p(no, grup, tur, kayit, alt, once, sonra, aciklama, gerekce)) = 0 and (select case when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'v_ikiz_varyant_koru') = 1 and to_regprocedure('public.v_ikiz_varyant_koru()') is not null then 1 when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'v_ikiz_varyant_koru') = 0 and to_regprocedure('public.v_ikiz_varyant_koru()') is null then 0 else -1 end) = 0 then 'gerek yok — hiçbir adım uygulanmamış'
       when (select case md5(btrim(regexp_replace(p.prosrc, '\s+', ' ', 'g'))) when '8420a7f901793cc7441eb9f895c46698' then 1 when 'c4356478fc7cb2346bf8ca4e0cacbed2' then 0 else -1 end from pg_proc p where p.oid = to_regprocedure('public.stk_varyant_coz(text,text,text,text,text)')) <> 1 or (select case when count(*) filter (where (case p.tur when 'V' then (select v.renk_id from public.stk_varyant v where v.id = p.kayit) when 'O' then (select v.olcu_id from public.stk_varyant v where v.id = p.kayit)
         else (select t.satir ->> 'renkId' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira) where u.id = p.kayit and t.sira = p.alt::bigint) end) = p.sonra) = count(*) then 1 when count(*) filter (where (case p.tur when 'V' then (select v.renk_id from public.stk_varyant v where v.id = p.kayit) when 'O' then (select v.olcu_id from public.stk_varyant v where v.id = p.kayit)
         else (select t.satir ->> 'renkId' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(satir, sira) where u.id = p.kayit and t.sira = p.alt::bigint) end) = p.once) = count(*) then 0 else -1 end from (values
    ('1', 'Kahve', 'V', 'vry-414c381d2808416ba7aec74c6d77680a', '', 'renk-mvwf90xm-d04e', 'renk-mwnqdfdn-lhy8', 'ASTAR DANA · Kahve varyantı: renk kaydı bağı', 'üretim kararı (28 Kasım): astar Kahve; varyant pasif Kahve kaydında, tabanla aynı etkin kayda bağlanır'),
    ('2', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '7', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 7: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('3', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '84', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 84: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('4', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '85', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 85: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('5', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '86', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 86: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('6', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '87', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 87: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('7', 'Kahve', 'R', 'stok-mwnj9g21-nyx6', '88', 'renk-mw7p1ue2-b6wc', 'renk-mwnqdfdn-lhy8', '27181 · reçete satırı 88: renkId', 'üretim kararı (28 Kasım): astar ve taban Kahve; satırda ad KAHVE yazıyor, kimlik Siyah kaydını gösteriyordu'),
    ('8', 'TABAN ASTARI', 'O', 'vry-f1afa0598d2f464baa37f9aca719726b', '', 'olcu-mvwf90xm-f30d', 'olcu-mwngldrp-j8oh', 'TABAN ASTARI · 36 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('9', 'TABAN ASTARI', 'O', 'vry-ddd8cbcbbac3438d85252ef99d0282ab', '', 'olcu-mvwf90xm-aamo', 'olcu-mwngldrp-wkwq', 'TABAN ASTARI · 37 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('10', 'TABAN ASTARI', 'O', 'vry-93fb8745f97b40de80f665067dc95252', '', 'olcu-mvwf90xm-k59x', 'olcu-mwngldrp-58si', 'TABAN ASTARI · 38 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('11', 'TABAN ASTARI', 'O', 'vry-749aa48caf9547068e0342bb157bfa06', '', 'olcu-mvwf90xm-hfpg', 'olcu-mwngldrp-gt2k', 'TABAN ASTARI · 39 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('12', 'TABAN ASTARI', 'O', 'vry-1666208574f949ecb5698881b6a31aed', '', 'olcu-mvwf90xm-qpqw', 'olcu-mwngldrp-nwtx', 'TABAN ASTARI · 40 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('13', 'TABAN ASTARI', 'O', 'vry-b1fde0f1627748dab6ead09b66146a8f', '', 'olcu-mvwf90xm-07tn', 'olcu-mwngldrp-192w', 'TABAN ASTARI · 41 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış'),
    ('14', 'TABAN ASTARI', 'O', 'vry-52e47db113c54cb39f60090faf9e55a6', '', 'olcu-mwdd947i-1b8s', 'olcu-mwngldrp-xm78', 'TABAN ASTARI · 42 varyantı: ölçü kaydı bağı', 'ürün kartının ölçü tipi Boyut; varyant aynı adlı Beden kaydına bağlı açılmış')) p(no, grup, tur, kayit, alt, once, sonra, aciklama, gerekce)) <> 1 or (select case when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'v_ikiz_varyant_koru') = 1 and to_regprocedure('public.v_ikiz_varyant_koru()') is not null then 1 when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'v_ikiz_varyant_koru') = 0 and to_regprocedure('public.v_ikiz_varyant_koru()') is null then 0 else -1 end) <> 1 then 'OTOMATİK DEĞİL — adımlar aynı durumda değil; sonucu gönder'
       when exists (select 1 from public.stk_hareket h where h.varyant_id in ('vry-414c381d2808416ba7aec74c6d77680a', 'vry-f1afa0598d2f464baa37f9aca719726b', 'vry-ddd8cbcbbac3438d85252ef99d0282ab', 'vry-93fb8745f97b40de80f665067dc95252', 'vry-749aa48caf9547068e0342bb157bfa06', 'vry-1666208574f949ecb5698881b6a31aed', 'vry-b1fde0f1627748dab6ead09b66146a8f', 'vry-52e47db113c54cb39f60090faf9e55a6')) then 'KAPALI — onarılan varyantlarda hareket var; Paket Ö ve Paket V yerinde kalır'
       else 'AÇIK — 69-uc-adim-geri-al.sql üçünü birlikte geri alır' end
order by 1;
