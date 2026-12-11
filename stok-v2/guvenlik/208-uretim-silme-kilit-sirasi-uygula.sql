-- 208 — AYNI ÜRETİME DOKUNAN YOLLARIN KİLİT SIRASI ORTAK DÜZENE (11 Aralık 2026, #427 K1). YEREL HAZIRLIK — canlıya kurulum AYRI ONAY.
-- Kullanıcı (11 Aralık): "uretim_plan_geri_al kilit sırasını ortak düzene uydur. Değişikliği ayrı, önkoşul kontrollü ve geri alma dosyası olan
-- bir SQL paketi olarak hazırla; eski 174 dosyasını sessizce değiştirme. Aynı üretim ve sipariş kalemine dokunan yolların kilit sırasını
-- birlikte kontrol et."
--
-- ORTAK DÜZEN (koddan çıkarıldı; yol yol tablo: test/inceleme/h1-h2-483/INCELEME-PAKETI.md §4d):
--   [istek danışma kilidi] → sipariş (danışma + satır) → kalem (fis_kalem_kilitle, kimlik sırası) → ÜRETİM satırı (for update)
--   → atama / kasa / fiş → rezervasyon (kimlik sırası) → ilk yazma (degisiklik sayacı). Üretim satırı kapı: aynı üretime dokunan iki işlem
--   orada sıraya girer; arkasındaki kilitlerin kendi arasındaki sırası bu yüzden kilitlenme doğurmaz.
--   Zaten uyanlar: teslim fis_kes / fis_kes_rez (b4_teslim_denetle), teslim iptali fis_iptal_rez (206), is_verme_iptal (196), alt_yaz.
--   Uymayanlar (bu dosyadan önce) — beşi de bu dosyada düzelir:
--     · uretim_plan_geri_al (174 + 199 gövdesi): kalem → REZERVASYON → uretim_sil (… → üretim).
--     · uretim_sil (plan geri alma da bunu çağırır): kalem → kasa → FİŞ → ÜRETİM.
--     · fis_iptal (istemci tek fiş geri alma: üretim silme 076, iş verme geri alma 080, fiş geri al 100): kasa → FİŞ → üretim (tetikleyici).
--     · fis_iptal_toplu (doğrudan çağrı; 485 istemcisinde yalnız fis_iptal_rez yokken): kasa → FİŞ → üretim.
--     · fis_bag_coz (sipariş iptali / silme zinciri 087): sipariş → kalem → FİŞ → ÜRETİM → rezervasyon.
--   Yalnız ilk ikisini değiştirmek YETMİYOR: uretim_sil üretim → fiş sırasına geçince fis_iptal / fis_iptal_toplu (fiş → üretim) ile yeni
--   bir ters çift doğuyor (ölçüldü). fis_bag_coz ↔ fis_iptal_rez kilitlenmesi 206'dan beri vardı (ölçüldü).
--   Ölçüm (sınama kopyasında pencere genişletilerek; tek gönderim, yeniden deneme yok): sql/sunucu-208-kilit-sirasi-yaris.js.
--
-- DEĞİŞEN: yalnız kilit SIRASI — beş işlevde üretim satırı kilidi kalemden hemen sonraya alındı (uretim_sil, fis_bag_coz: TAŞINDI;
--   uretim_plan_geri_al, fis_iptal, fis_iptal_toplu: EKLENDİ, aynı satırı sonra yeniden isteyen kilitler etkisiz). Denetimler, ret kodları,
--   yazmalar, dönüş değerleri, yetkiler AYNI. Gövdeler CR'siz kurulur (canlıdaki fis_iptal / fis_iptal_toplu / fis_bag_coz gövdesinde CR var;
--   38 / 41 / 207 sorguları zaten CR'siz md5 karşılaştırır).
--   174-plan-kaydi-uygula.sql DEĞİŞTİRİLMEDİ: 174 (ya da B4 dosyası 41'in kaynağı) yeniden çalıştırılırsa eski sıra geri gelir — 207 ön
--   kontrolü gövdeyi gösterir. 38 / 41 durum sorguları 208'den sonra fis_iptal / fis_iptal_toplu için "beklenen değil" der (bilgi; doğru).
-- ÖNKOŞUL: her işlev canlıya hizalı kopyadaki hâliyle ya da bu dosyanınkiyle (yeniden çalıştırma). Biri bile değilse hiçbir şey
--   değiştirilmeden durur. 206'ya bağlı değil (206'dan önce de sonra da kurulabilir).
-- PARMAK İZİ — önce (md5(replace(prosrc, chr(13), ''))):
--   uretim_sil           f4944ad29c228907ce9f4add44d07fea
--   uretim_plan_geri_al  fc6682ef4fc1f152359b50e6a22b1857
--   fis_iptal            eced3aba9d69309ad0712280744e4d13
--   fis_iptal_toplu      926db5f07e59a9cea6261e11eba02315
--   fis_bag_coz          2dc15b16292bd157c1924279359c3027
-- PARMAK İZİ — bu dosyadan sonra:
--   uretim_sil           28854064e69a08ec93f293250dbcbba7
--   uretim_plan_geri_al  ba347e5fc882b8c060446a56259113d9
--   fis_iptal            2aa4db5726d2173a196d7118c7f55c01
--   fis_iptal_toplu      0f7262e707329d3e40552cb9c3db6f84
--   fis_bag_coz          e275a6565780201360dbeb5e5e449405
-- GERİ ALMA: 208-uretim-silme-kilit-sirasi-geri-al.sql (gövdeler eski hâline döner; CR'siz).
begin;
do $$
declare
  v_kotu text;
begin
  -- Her işlev ya 208 öncesi (canlıya hizalı) ya da 208 gövdesinde olmalı; CR farkı yok sayılır. Biri bile değilse hiçbir şey değişmez.
  select string_agg(b.ad || ' ' || coalesce(left(md5(replace(p.prosrc, chr(13), '')), 8), 'YOK'), ', ' order by b.ad) into v_kotu
    from (values
    ('uretim_sil', 'f4944ad29c228907ce9f4add44d07fea', '28854064e69a08ec93f293250dbcbba7'),
    ('uretim_plan_geri_al', 'fc6682ef4fc1f152359b50e6a22b1857', 'ba347e5fc882b8c060446a56259113d9'),
    ('fis_iptal', 'eced3aba9d69309ad0712280744e4d13', '2aa4db5726d2173a196d7118c7f55c01'),
    ('fis_iptal_toplu', '926db5f07e59a9cea6261e11eba02315', '0f7262e707329d3e40552cb9c3db6f84'),
    ('fis_bag_coz', '2dc15b16292bd157c1924279359c3027', 'e275a6565780201360dbeb5e5e449405')) b(ad, m1, m2)
    left join pg_proc p on p.oid = to_regprocedure('public.' || b.ad || '(jsonb)')
   where p.oid is null or md5(replace(p.prosrc, chr(13), '')) not in (b.m1, b.m2);
  if v_kotu is not null then
    raise exception '208 önkoşulu: işlev gövdesi beklenen değil (%) — hiçbir şey değiştirilmedi', v_kotu;
  end if;
end $$;

CREATE OR REPLACE FUNCTION public.uretim_sil(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
declare
  v_id text := nullif(btrim(coalesce(p ->> 'id', '')), '');
  v_stk text[] := array(select jsonb_array_elements_text(public.stk_dizi(p -> 'stokIdler')));
  v_car text[] := array(select jsonb_array_elements_text(public.stk_dizi(p -> 'cariIdler')));
  v_kilitli text[];
  v_fisler text[];
  v_kalemler text[];
  v_fissiz text;
  v_yabanci text;
  v_iptal jsonb := null;
  kid text;
begin
  perform public.stk_yetki(array['uretim'], 'silme');
  if v_id is null then raise exception 'Üretim kimliği yok' using errcode = '22023'; end if;
  select array_agg(distinct x order by x) into v_kilitli from (
    select fis_id as x from public.stk_hareket where not iptal and (uretim_id = v_id or id = any(v_stk))
    union select fis_id from public.car_hareket where not iptal and fis_id is not null and (uretim_id = v_id or id = any(v_car))
    union select id from public.stk_fis where not iptal and uretim_id = v_id) a;
  select array_agg(distinct x order by x) into v_kilitli from (
    select unnest(coalesce(v_kilitli, '{}')) as x
    union select bagli_fis from public.stk_fis where id = any(coalesce(v_kilitli, '{}')) and bagli_fis is not null) a;
  v_kilitli := coalesce(v_kilitli, '{}');
  select array_agg(distinct coalesce(kalem_id, gecmis_kalem_id) order by coalesce(kalem_id, gecmis_kalem_id)) into v_kalemler
    from public.stk_hareket where fis_id = any(v_kilitli) and coalesce(kalem_id, gecmis_kalem_id) is not null;
  perform public.fis_kalem_kilitle(v_kalemler);
  -- 208 KİLİT SIRASI (11 Aralık): ÜRETİM, kasa ve fiş kilitlerinden ÖNCE. Önceki gövde fişleri (ve kasayı) önce, üretimi sonra kilitliyordu;
  -- teslim iptali (206 fis_iptal_rez) üretimi önce, fişi sonra kilitler → iki işlem arasındaki dar pencerede 40P01 (pencere sondası).
  -- Ortak düzen: sipariş → kalem → ÜRETİM → kasa → fiş → rezervasyon → ilk yazma. Kalem kümesi ve "üretim yoksa zaten yok" dönüşü aynı;
  -- fiş kümesi (v_kilitli) yine kilitten önce okunur, sonradan yazılan fiş aşağıdaki KR010 denetimine takılır (değişmedi).
  perform 1 from public.uretim where id = v_id for update;
  if not found then return jsonb_build_object('silindi', false, 'zatenYok', true, 'fisler', '[]'::jsonb); end if;
  for kid in select distinct cek_id from public.fis_cek_iz where fis_id = any(v_kilitli) order by cek_id loop
    perform pg_advisory_xact_lock(hashtextextended('kas_cek:' || kid, 0));
  end loop;
  perform public.kas_hesap_kilitle(jsonb_build_object('hesaplar', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'tur', a.tur, 'veri', a.veri)), '[]'::jsonb)
    from public.kas_hesap a where a.id in (select hesap_id from public.kas_hareket where fis_id = any(v_kilitli)))));
  perform 1 from public.stk_fis where id = any(v_kilitli) order by id for update;
  perform pg_advisory_xact_lock(hashtextextended('uretim:' || v_id, 0));
  select string_agg(id, ', ' order by id) into v_fissiz from public.car_hareket
   where not iptal and fis_id is null and (uretim_id = v_id or id = any(v_car));
  if v_fissiz is not null then
    raise exception 'KR010: Üretimin fiş kesilmeden yazılmış eski cari hareketi var (%) — üretim silinemez; hiçbir kayıt değişmedi', v_fissiz using errcode = 'KR010';
  end if;
  if p ? 'stokIdler' or p ? 'cariIdler' then
    select string_agg(id, ', ' order by id) into v_yabanci from (
      select id from public.stk_hareket where uretim_id = v_id and not iptal and not id = any(v_stk)
      union all select id from public.car_hareket where uretim_id = v_id and not iptal and not id = any(v_car)) g;
    if v_yabanci is not null then
      raise exception 'KR010: Üretimin bu ekranda görünmeyen hareketi var (%) — sayfayı yenileyip yeniden deneyin; hiçbir kayıt değişmedi', v_yabanci using errcode = 'KR010';
    end if;
  end if;
  select array_agg(distinct x order by x) into v_fisler from (
    select fis_id as x from public.stk_hareket where not iptal and (uretim_id = v_id or id = any(v_stk))
    union select fis_id from public.car_hareket where not iptal and fis_id is not null and (uretim_id = v_id or id = any(v_car))
    union select id from public.stk_fis where not iptal and uretim_id = v_id) a;
  select string_agg(x, ', ' order by x) into v_yabanci from unnest(coalesce(v_fisler, '{}')) x where not x = any(v_kilitli);
  if v_yabanci is not null then
    raise exception 'KR010: Silme sırasında üretime yeni fiş yazıldı (%) — sayfayı yenileyip yeniden deneyin; hiçbir kayıt değişmedi', v_yabanci using errcode = 'KR010';
  end if;
  select string_agg(f.id, ', ' order by f.id) into v_yabanci from public.stk_fis f
   where f.id = any(coalesce(v_fisler, '{}')) and not (f.istek is not null and f.uretim_id is not distinct from v_id) and (
     exists (select 1 from public.stk_hareket h where h.fis_id = f.id and not h.iptal and h.uretim_id is distinct from v_id and not h.id = any(v_stk))
     or exists (select 1 from public.car_hareket c where c.fis_id = f.id and not c.iptal and c.uretim_id is distinct from v_id and not c.id = any(v_car))
     or exists (select 1 from public.kas_hareket k where k.fis_id = f.id and not k.iptal));
  if v_yabanci is not null then
    raise exception 'KR010: % fişi bu üretimden başka kayıt da taşıyor — üretim silinemez; hiçbir kayıt değişmedi', v_yabanci using errcode = 'KR010';
  end if;
  perform set_config('uretim.sil_islemi', v_id, true);
  if coalesce(cardinality(v_fisler), 0) > 0 then
    v_iptal := public.fis_iptal_toplu(jsonb_build_object('fisler', to_jsonb(v_fisler), 'sebep', coalesce(nullif(p ->> 'sebep', ''), 'Üretim silindi')));
  end if;
  if exists (select 1 from public.stk_hareket where not iptal and (uretim_id = v_id or id = any(v_stk)))
     or exists (select 1 from public.car_hareket where not iptal and (uretim_id = v_id or id = any(v_car))) then
    raise exception 'KR010: Fiş iptalinden sonra üretimin geçerli hareketi kaldı (%) — hiçbir kayıt değişmedi', v_id using errcode = 'KR010';
  end if;
  delete from public.uretim where id = v_id;
  return jsonb_build_object('silindi', true, 'fisler', coalesce(to_jsonb(v_fisler), '[]'::jsonb), 'iptal', v_iptal);
end $$;

CREATE OR REPLACE FUNCTION public.uretim_plan_geri_al(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
declare
  v_istek text := nullif(btrim(coalesce(p ->> 'istek', '')), '');
  v_id text := nullif(btrim(coalesce(p ->> 'id', '')), '');
  v_once jsonb := public.stk_dizi(p -> 'kalemOnce');
  v_kalem jsonb := public.stk_dizi(p -> 'kalemSatirlari');
  v_sil text[] := array(select jsonb_array_elements_text(public.stk_dizi(p -> 'kalemSil')));
  v_onceki jsonb;
  v_onceki_ozet text;
  v_ozet text := md5((p - 'istemci')::text);
  v_no text;
  v_once_idler text[];
  v_kalem_idler text[];
  v_idler text[];
  v_siparisler text[];
  v_rez text[];
  v_hata text;
  v_sil_sonuc jsonb;
  v_sonuc jsonb;
  v_sid text;
  v_kalem_yaz jsonb;
begin
  if v_istek is null then
    raise exception 'İstek kimliği yok (yeniden gönderimde işlem iki kez uygulanmasın diye zorunlu) — hiçbir kayıt değişmedi' using errcode = '22023';
  end if;
  perform public.stk_yetki(array['uretim'], 'silme');
  perform public.stk_yetki(array['siparis'], 'kaydetme');
  perform pg_advisory_xact_lock(hashtext('uretim_plan_geri_al:' || v_istek));
  select sonuc, ozet into v_onceki, v_onceki_ozet from public.pln_istek where istek = v_istek;
  if found then
    if v_onceki_ozet is distinct from v_ozet then
      raise exception 'KR132: Aynı istek kimliği farklı içerikle gönderildi — hiçbir kayıt değişmedi' using errcode = 'KR132';
    end if;
    return v_onceki || jsonb_build_object('zatenVar', true);
  end if;
  -- PLAN BAĞI KORUMASI (dosya sonu): bu işlemin yazmaları korumadan geçer. Bayrak işlem yereldir (commit / rollback ile biter);
  -- istemci PostgREST'ten ayarlayamaz (set_config açık değil, her istek ayrı işlem).
  -- BAYRAĞIN ÖMRÜ (kapanış 5, bağımsız inceleme #404 bulgu 2): önce bayrak tekrar denetiminden ÖNCE konuyor ve işlem sonuna dek
  -- kalıyordu. Aynı işlemde bu işlevden sonra başka yazma çalışırsa (SQL Editor'de elle birden çok deyim, ileride çok işlemli bir
  -- uç) o yazma korumayı bayrakla atlardı. Şimdi bayrak yalnız bu işlevin kendi yazmalarını kapsar: tekrar dönüşü bayraksız,
  -- başarılı dönüşten hemen önce silinir; hata olursa işlem zaten geri alınır (bayrak dahil).
  perform set_config('pln.plan_islem', '1', true);
  if v_id is null then raise exception 'Üretim kimliği yok — hiçbir kayıt değişmedi' using errcode = '22023'; end if;
  select u.siparis_no into v_no from public.uretim u where u.id::text = v_id;
  if v_no is null then
    v_no := nullif(btrim(coalesce(p ->> 'uretimNo', '')), '');
    -- bulgu 5: üretim yok ama numarası BAŞKA bir üretimde → o üretimin bağ / rezervasyonuna dokunulmaz.
    if v_no is not null and exists (select 1 from public.uretim u where u.siparis_no = v_no) then
      raise exception 'KR133: Üretim % artık yok; aynı numara (%) başka bir üretimde — ona dokunulmadı. Sayfayı yenileyin. Hiçbir kayıt değişmedi', v_id, v_no
        using errcode = 'KR133';
    end if;
  end if;
  if v_no is null then
    raise exception 'KR133: Geri alınacak üretim bulunamadı ve numarası bilinmiyor (%) — hiçbir kayıt değişmedi', v_id using errcode = 'KR133';
  end if;

  -- YÜK DENETİMİ: her kalem tek kez, değişen / silinen her kalemin önceki hâli var, yeni kalem yok, kalan bağ bu üretime değil, miktar korunur.
  select coalesce(array_agg(distinct x ->> 'id' order by x ->> 'id'), '{}'::text[]) into v_once_idler from jsonb_array_elements(v_once) x;
  select coalesce(array_agg(distinct x ->> 'id' order by x ->> 'id'), '{}'::text[]) into v_kalem_idler from jsonb_array_elements(v_kalem) x;
  if cardinality(v_kalem_idler) <> jsonb_array_length(v_kalem) or cardinality(v_once_idler) <> jsonb_array_length(v_once)
     or exists (select 1 from unnest(v_kalem_idler) i where not i = any(v_once_idler))
     or exists (select 1 from unnest(v_sil) i where not i = any(v_once_idler) or i = any(v_kalem_idler))
     or exists (select 1 from unnest(v_once_idler) i where not (i = any(v_kalem_idler) or i = any(v_sil)))
     or exists (select 1 from jsonb_array_elements(v_kalem) x where jsonb_typeof(x -> 'planlama') = 'object' and btrim(x -> 'planlama' ->> 'referansNo') = v_no)
     or exists (select 1 from jsonb_array_elements(v_kalem) x where case when jsonb_typeof(x -> 'miktar') = 'number'
                then (x ->> 'miktar')::numeric <= 0 or (x ->> 'miktar')::numeric <> round((x ->> 'miktar')::numeric, 6) else true end) then
    raise exception 'KR132: Plan geri alma yükü tutarsız (kalem listesi / bağ) — hiçbir kayıt değişmedi' using errcode = 'KR132';
  end if;
  if (select round(coalesce(sum((x ->> 'miktar')::numeric), 0), 6) from jsonb_array_elements(v_kalem) x)
     <> (select round(coalesce(sum((x ->> 'miktar')::numeric), 0), 6) from jsonb_array_elements(v_once) x) then
    raise exception 'KR132: Birleştirmede kalem miktarı korunmuyor — hiçbir kayıt değişmedi' using errcode = 'KR132';
  end if;

  -- KİLİT SIRASI 2 — siparişler: kalemlerin, bu üretime bağlı kalemlerin, üretimin talep eden siparişinin ve rezervasyonların siparişi.
  select coalesce(array_agg(distinct s order by s), '{}'::text[]) into v_siparisler from (
    select k.siparis_id::text as s from public.siparis_kalemleri k
     where k.id::text = any(v_once_idler) or (jsonb_typeof(k.planlama) = 'object' and k.planlama ->> 'tip' = 'Üretim' and btrim(k.planlama ->> 'referansNo') = v_no)
    union all select u.rezervasyon_siparis_id::text from public.uretim u where u.id::text = v_id
    union all select r.siparis_id::text from public.stok_rezervasyonlari r where r.uretim_no = v_no) q
   where coalesce(s, '') <> '';
  -- Geri almada iptal edilmiş sipariş engel değildir (iptal edilen siparişin üretimi silinebilmeli): yalnız danışma + satır kilidi.
  foreach v_sid in array v_siparisler loop
    perform pg_advisory_xact_lock(hashtextextended('fis_siparis_iptal:' || v_sid, 0));
  end loop;
  perform 1 from public.siparisler s where s.id::text = any(v_siparisler) order by s.id for key share;
  -- KİLİT SIRASI 3 — kalemler: ekrandakiler + bu üretime bağlı olanlar + üretimin fişlerindeki kalemler (uretim_sil'in kilitleyeceği küme;
  -- birlikte, kimlik sırasıyla — uretim_sil aynılarını yeniden ister, beklemez).
  select coalesce(array_agg(distinct x order by x), '{}'::text[]) into v_idler from (
    select unnest(v_once_idler) as x
    union select k.id::text from public.siparis_kalemleri k
     where jsonb_typeof(k.planlama) = 'object' and k.planlama ->> 'tip' = 'Üretim' and btrim(k.planlama ->> 'referansNo') = v_no
    union select coalesce(h.kalem_id, h.gecmis_kalem_id)::text from public.stk_hareket h
     where h.fis_id in (select h2.fis_id from public.stk_hareket h2 where h2.uretim_id = v_id and not h2.iptal
                        union select f.id from public.stk_fis f where f.uretim_id = v_id and not f.iptal)
       and coalesce(h.kalem_id, h.gecmis_kalem_id) is not null) q;
  perform public.fis_kalem_kilitle(v_idler);
  -- 208 KİLİT SIRASI (11 Aralık) — ÜRETİM, rezervasyondan ve fişlerden ÖNCE. Ortak düzen: sipariş → kalem → ÜRETİM → (atama,
  -- kasa, fiş) → rezervasyon → ilk yazma. Teslim (fis_kes → b4_teslim_denetle) ve teslim iptali (fis_iptal_rez) üretimi böyle kilitler.
  -- 174 + 199 gövdesi rezervasyonu burada, üretimi ancak uretim_sil içinde istiyordu: teslim üretimi tutup fiş satırında rezervasyonu
  -- beklerken (206 rez_sunucu_kilit) plan geri alma rezervasyonu tutup üretimi bekliyordu → 40P01 (pencere sondası). Artık iki işlem
  -- üretim satırında sıraya girer; ikinci gelen birincinin sonucunu görür (teslim kaydedildiyse KR158, üretim silindiyse KR010).
  -- Üretim yoksa (yalnız numarayla geri alma, yukarıda) kilitlenecek satır yoktur; davranış değişmez.
  perform 1 from public.uretim u where u.id::text = v_id for update;
  perform public.pln_kalem_once_denetle(v_once);
  -- bulgu 4 (kilit altında, sunucudaki satıra göre): kalem siparişini değiştirmez; miktar SİPARİŞ BAŞINA korunur (siparişler arası taşınmaz);
  -- kalan bağ ya boşalır ya önceki bağıyla aynı kalır (geri alma başka üretime bağ kurmaz).
  if exists (select 1 from jsonb_array_elements(v_kalem) x join public.siparis_kalemleri k on k.id::text = x ->> 'id'
              where coalesce(x ->> 'siparis_id', '') <> k.siparis_id::text
                 or (jsonb_typeof(x -> 'planlama') = 'object' and nullif(x -> 'planlama' ->> 'referansNo', '') is not null
                     and btrim(x -> 'planlama' ->> 'referansNo') is distinct from (case when jsonb_typeof(k.planlama) = 'object' then btrim(k.planlama ->> 'referansNo') end)))
     or exists (
       select 1 from (
         -- kapanış 6 (inceleme #404 bulgu 3): korunum sipariş başına değil [sipariş, ürün, renk, beden] başına (sunucudaki kalemden) —
         -- birleştirme yalnız aynı modelin bölünmüş parçalarını toplar; miktarı başka ürün / renk / beden kalemine taşımak burada durur.
         select jsonb_build_array(k.siparis_id::text, k.urun_id::text, lower(btrim(coalesce(k.renk, ''))), lower(btrim(coalesce(k.beden, '')))) sid,
                round(sum((o ->> 'miktar')::numeric), 6) once_t, 0::numeric sonra_t
           from jsonb_array_elements(v_once) o join public.siparis_kalemleri k on k.id::text = o ->> 'id' group by 1
         union all
         select jsonb_build_array(k.siparis_id::text, k.urun_id::text, lower(btrim(coalesce(k.renk, ''))), lower(btrim(coalesce(k.beden, '')))),
                0, round(sum((x ->> 'miktar')::numeric), 6)
           from jsonb_array_elements(v_kalem) x join public.siparis_kalemleri k on k.id::text = x ->> 'id' group by 1) t
       group by sid having sum(once_t) <> sum(sonra_t)) then
    raise exception 'KR132: Plan geri alma yükü kalemleri siparişler arasında taşıyor ya da başka bir üretime bağlıyor — hiçbir kayıt değişmedi' using errcode = 'KR132';
  end if;
  -- BAŞKA PLANIN BAĞI (kapanış 5, bağımsız inceleme #404 bulgu 1). Önce: yalnız kalan bağın NUMARASI sunucuyla karşılaştırılıyordu; yükte
  -- başka bir emre (ya da satınalmaya) bağlı kalem kalemOnce / kalemSil ile gönderilirse silinebiliyor, bağı boşaltılabiliyor ya da aynı
  -- numarayla tipi Satınalma'ya çevrilebiliyordu — o emir bağsız kalır, sipariş yeniden planlanınca aynı miktar ikinci kez üretilirdi.
  -- Meşru istemci (076 + 075 `bekleyenKalemleriBirlestir`) bağı boşalan kalemleri birleştirirken AYNI plana bağlı bölünmüş parçaları da
  -- birleştirebilir (biri silinir, öteki miktarı alır) — bu yüzden kural kalem başına değil BAĞ GRUBU başına:
  --   (a) kalan kalemin dolu bağı sunucudaki bağıyla tip DAHİL aynı (numara yukarıda denetlendi);
  --   (b) geri alınan üretim dışındaki her bağ grubu [tip, numara] için sunucudaki toplam miktar (kalemOnce'deki kalemler) = yükte o bağla
  --       kalan toplam. Başka planın kalemini silmek, bağını boşaltmak, bağsız miktarı ona katmak ya da ondan almak burada durur.
  if exists (select 1 from jsonb_array_elements(v_kalem) x join public.siparis_kalemleri k on k.id::text = x ->> 'id'
              where jsonb_typeof(x -> 'planlama') = 'object' and nullif(btrim(coalesce(x -> 'planlama' ->> 'referansNo', '')), '') is not null
                and (jsonb_typeof(k.planlama) is distinct from 'object' or (x -> 'planlama' ->> 'tip') is distinct from (k.planlama ->> 'tip')))
     or exists (select 1 from (
         -- kapanış 6 (bulgu 3): grup [tip, numara, ürün, renk, beden] — sunucudaki kalemden; aynı plana bağlı farklı modelin miktarı
         -- birbirine aktarılamaz.
         select jsonb_build_array(k.planlama ->> 'tip', btrim(k.planlama ->> 'referansNo'), k.urun_id::text, lower(btrim(coalesce(k.renk, ''))), lower(btrim(coalesce(k.beden, '')))) g,
                k.miktar::numeric once_m, 0::numeric sonra_m
           from jsonb_array_elements(v_once) o join public.siparis_kalemleri k on k.id::text = o ->> 'id'
          where jsonb_typeof(k.planlama) = 'object' and nullif(btrim(coalesce(k.planlama ->> 'referansNo', '')), '') is not null
            and not (k.planlama ->> 'tip' = 'Üretim' and btrim(k.planlama ->> 'referansNo') = v_no)
         union all
         select jsonb_build_array(x -> 'planlama' ->> 'tip', btrim(x -> 'planlama' ->> 'referansNo'), k.urun_id::text, lower(btrim(coalesce(k.renk, ''))), lower(btrim(coalesce(k.beden, '')))),
                0, (x ->> 'miktar')::numeric
           from jsonb_array_elements(v_kalem) x join public.siparis_kalemleri k on k.id::text = x ->> 'id'
          where jsonb_typeof(x -> 'planlama') = 'object' and nullif(btrim(coalesce(x -> 'planlama' ->> 'referansNo', '')), '') is not null) t
       group by g having round(sum(once_m), 6) <> round(sum(sonra_m), 6)) then
    raise exception 'KR132: Plan geri alma yükü başka bir planın (üretim / satınalma) kalemine dokunuyor — bağı silinemez, boşaltılamaz, tipi ya da miktarı değiştirilemez. Hiçbir kayıt değişmedi'
      using errcode = 'KR132';
  end if;
  -- YALNIZ PLAN ALANLARI (kapanış — bayat ekran, B2): kalan kalemde miktar (birleşme) ve bağ (boşalır); fiyat / not / ad … sunucudaki hâliyle
  -- kalır. Kalemler önceki hâlleri gönderilmiş, kilitli ve sunucuda var olan satırlar (yeni kalem yukarıda reddedildi).
  select coalesce(jsonb_agg(jsonb_build_object('id', x -> 'id', 'siparis_id', k.siparis_id, 'miktar', x -> 'miktar', 'planlama', x -> 'planlama')
                            order by x ->> 'id'), '[]'::jsonb) into v_kalem_yaz
    from jsonb_array_elements(v_kalem) x join public.siparis_kalemleri k on k.id::text = x ->> 'id';
  if jsonb_array_length(v_kalem_yaz) <> jsonb_array_length(v_kalem) then
    raise exception 'KR130: Geri alınacak kalem sunucuda yok — siparişi yenileyip yeniden deneyin. Hiçbir kayıt değişmedi' using errcode = 'KR130';
  end if;
  select string_agg(k.id::text, ', ' order by k.id) into v_hata from public.siparis_kalemleri k
   where jsonb_typeof(k.planlama) = 'object' and k.planlama ->> 'tip' = 'Üretim' and btrim(k.planlama ->> 'referansNo') = v_no and not k.id::text = any(v_once_idler);
  if v_hata is not null then
    raise exception 'KR131: Üretim % için bu ekranda görünmeyen bağlı kalem var (kalem %) — siparişi yenileyip yeniden deneyin. Hiçbir kayıt değişmedi', v_no, v_hata
      using errcode = 'KR131';
  end if;
  -- Rezervasyonlar (bu üretimin hepsi), kimlik sırasıyla, ilk yazmadan önce — 208: üretim kilidinden SONRA.
  select coalesce(array_agg(id order by id), '{}'::text[]) into v_rez from (
    select r.id::text as id from public.stok_rezervasyonlari r where r.uretim_no = v_no order by r.id for update) q;

  -- YAZMALAR: önce üretim (fiş iptali + silme; uretim_planlama_koru bağın üretim dururken boşaltılmasını reddeder), sonra bağ, sonra rezervasyon.
  v_sil_sonuc := public.uretim_sil(jsonb_build_object('id', v_id, 'sebep', coalesce(nullif(p ->> 'sebep', ''), 'Üretim ' || v_no || ' silindi'))
    || case when p ? 'stokIdler' then jsonb_build_object('stokIdler', p -> 'stokIdler') else '{}'::jsonb end
    || case when p ? 'cariIdler' then jsonb_build_object('cariIdler', p -> 'cariIdler') else '{}'::jsonb end);
  if jsonb_array_length(v_kalem) > 0 or cardinality(v_sil) > 0 then
    perform public.alt_yaz(public.fis_alt_karsilanansiz(jsonb_build_object('siparis_kalemleri',
      jsonb_build_object('satirlar', v_kalem_yaz, 'sil', to_jsonb(v_sil)))));
  end if;
  delete from public.stok_rezervasyonlari r where r.id::text = any(v_rez);
  if exists (select 1 from public.siparis_kalemleri k
              where jsonb_typeof(k.planlama) = 'object' and k.planlama ->> 'tip' = 'Üretim' and btrim(k.planlama ->> 'referansNo') = v_no) then
    raise exception 'KR131: Üretim % silindi ama bağlı kalem kaldı — işlem geri alındı, hiçbir kayıt değişmedi; siparişi yenileyip yeniden deneyin', v_no
      using errcode = 'KR131';
  end if;

  v_sonuc := v_sil_sonuc || jsonb_build_object('zatenVar', false, 'uretimNo', v_no, 'rezSilinen', to_jsonb(v_rez),
    'kalemler', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'karsilanan', k.karsilanan) order by k.id), '[]'::jsonb)
                   from public.siparis_kalemleri k where k.id::text = any(v_kalem_idler)));
  insert into public.pln_istek (istek, islem, sonuc, ozet) values (v_istek, 'uretim_plan_geri_al', v_sonuc, v_ozet);
  perform set_config('pln.plan_islem', '', true);
  return v_sonuc;
end $$;

CREATE OR REPLACE FUNCTION public.fis_iptal(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare
  no text := nullif(btrim(coalesce(p ->> 'no', '')), '');
  eposta text := lower(auth.jwt() ->> 'email');
  f public.stk_fis;
  hedefler text[];
  h text;
  n int := 0;
  v_idler text[];
  v_once jsonb;
  v_kalem jsonb;
  v_bagli text;
  v_cek_iz record;
  v_cekler jsonb := '[]'::jsonb;
  v_zaten boolean;   -- B4 (28 Kasım): fiş (ve bağlısı) bu çağrıdan ÖNCE zaten iptal mi
begin
  perform public.stk_yetki(array['stok', 'fisler', 'siparis', 'uretim', 'cari', 'muhasebe'], 'silme');
  select coalesce(array_agg(distinct x order by x), '{}'::text[]) into v_idler from (
    select coalesce(hh.kalem_id, hh.gecmis_kalem_id) as x from public.stk_hareket hh
     where hh.fis_id in (select ff.id from public.stk_fis ff where ff.id = no union select ff.bagli_fis from public.stk_fis ff where ff.id = no)
       and coalesce(hh.kalem_id, hh.gecmis_kalem_id) is not null
    union all select unnest(public.fis_kalem_idleri(jsonb_build_object('alt', p -> 'alt')))) y;
  v_once := public.fis_kalem_kilitle(v_idler);
  select ff.bagli_fis into v_bagli from public.stk_fis ff where ff.id = no;
  -- 208 KİLİT SIRASI (11 Aralık): fişin (ve bağlısının) ÜRETİMİ, kasa ve fiş kilitlerinden ÖNCE. Önceki gövde üretimi ancak sonda —
  -- b4_iptal_denetle (yalnız alt yükü varsa) ya da iptal tetikleyicisinde (rez_fis_iptal_tetik) — istiyordu: fiş → üretim. 208'le plan
  -- geri alma ve uretim_sil üretim → fiş sırasına geçti; ikisi aynı fişte buluşunca 40P01 (pencere sondası; 206'da da plan geri almayla).
  -- Üretime bağlı olmayan fişte kilitlenecek satır yoktur; sonraki kilitler (b4 / tetikleyici) aynı satırı yeniden ister — etkisiz.
  perform 1 from public.uretim u where u.id in (select ff.uretim_id from public.stk_fis ff
      where (ff.id = no or ff.id = v_bagli) and ff.uretim_id is not null) order by u.id for update;
  for h in select distinct z.cek_id from public.fis_cek_iz z
      where z.fis_id in (no,v_bagli) order by z.cek_id loop
    perform pg_advisory_xact_lock(hashtextextended('kas_cek:'||h,0));
  end loop;
  perform public.kas_hesap_kilitle(jsonb_build_object('hesaplar',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'tur',a.tur,'veri',a.veri)),'[]'::jsonb)
    from public.kas_hesap a where a.id in(select hesap_id from public.kas_hareket where fis_id in(no,v_bagli)))));
  perform 1 from public.stk_fis ff where ff.id = no or ff.id = v_bagli order by ff.id for update;
  select * into f from public.stk_fis where id = no;
  if not found then
    raise exception 'Fiş bulunamadı: %', coalesce(no, '(yok)') using errcode = 'P0002';
  end if;
  hedefler := array[f.id] || case when f.bagli_fis is not null then array[f.bagli_fis] else '{}'::text[] end;
  -- B5: zaten iptal fişin yeniden iptalinde (bayat cihaz, yanıt kaybı tekrarı) atama / kalem farkı YAZILMAZ; geçerli fişte farktan önce
  -- teslim kilidi + bayat geri alma denetimi (b4_iptal_denetle). İptal ve fark aynı işlemde (bu fonksiyon).
  v_zaten := f.iptal and not exists (select 1 from public.stk_fis ff where ff.id = any(hedefler) and not ff.iptal);
  if jsonb_typeof(p -> 'alt') = 'object' and not v_zaten then
    perform public.b4_iptal_denetle(p, hedefler);
  end if;

  for v_cek_iz in select i.*,c.veri,c.iptal as cek_iptal from public.fis_cek_iz i
      join public.stk_fis ff on ff.id=i.fis_id join public.kas_cek c on c.id=i.cek_id
      where i.fis_id=any(hedefler) and not ff.iptal order by i.cek_id loop
    if v_cek_iz.cek_iptal or v_cek_iz.veri is distinct from v_cek_iz.sonraki then
      raise exception 'Çekin daha yeni işlemi var (%) — önce son işlemi geri alın',v_cek_iz.cek_id using errcode='KR008';
    end if;
    update public.kas_cek set veri=coalesce(v_cek_iz.onceki,veri),iptal=(v_cek_iz.onceki is null),
      iptal_zamani=case when v_cek_iz.onceki is null then now() else null end,
      iptal_eden=case when v_cek_iz.onceki is null then eposta else null end,guncelleme=now() where id=v_cek_iz.cek_id;
    v_cekler := v_cekler || jsonb_build_array(jsonb_build_object('id',v_cek_iz.cek_id,'veri',v_cek_iz.onceki));
  end loop;
  perform set_config('fis.kapi', 'acik', true);
  foreach h in array hedefler loop
    update public.stk_fis set iptal = true, iptal_zamani = now(), iptal_eden = eposta, iptal_sebebi = p ->> 'sebep'
     where id = h and not iptal;
    get diagnostics n = row_count;
    update public.stk_hareket set iptal = true, iptal_zamani = now(), iptal_eden = eposta where fis_id = h and not iptal;
    update public.car_hareket set iptal = true, iptal_zamani = now(), iptal_eden = eposta, guncelleme = now() where fis_id = h and not iptal;
    update public.kas_hareket set iptal = true, iptal_zamani = now(), iptal_eden = eposta, guncelleme = now() where fis_id = h and not iptal;
  end loop;
  if jsonb_typeof(p -> 'alt') = 'object' and not v_zaten then
    perform set_config('fis.kalem', 'acik', true);
    perform public.alt_yaz(public.fis_alt_karsilanansiz(p -> 'alt'));
    perform set_config('fis.kalem', '', true);
  end if;
  v_kalem := public.fis_kalem_karsilanan_yenile(v_idler, v_once, 'fis_iptal', f.id);
  perform set_config('fis.kapi', '', true);
  return jsonb_build_object('fisNo', f.id, 'bagliFisNo', f.bagli_fis, 'zatenIptal', f.iptal,
    'cekler',v_cekler,'kalemler', v_kalem -> 'kalemler', 'karsilananDuzeltme', v_kalem -> 'duzeltme');
end $$;

CREATE OR REPLACE FUNCTION public.fis_iptal_toplu(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare
  hedefler text[];
  kalemler text[];
  kid text;
  no text;
  sonuc jsonb := '[]'::jsonb;
  ilk boolean := true;
  v_alt boolean;   -- B4 (28 Kasım)
begin
  perform public.stk_yetki(array['stok','fisler','siparis','uretim','cari','muhasebe'],'silme');
  if jsonb_array_length(public.stk_dizi(p->'fisler')) not between 1 and 100 then
    raise exception 'Toplu iptalde 1–100 fiş gerekli' using errcode='KR009';
  end if;
  select array_agg(distinct id order by id) into hedefler from (
    select jsonb_array_elements_text(p->'fisler') as id
    union select bagli_fis from public.stk_fis where id in (select jsonb_array_elements_text(p->'fisler')) and bagli_fis is not null) a;
  select array_agg(distinct id order by id) into kalemler from (
    select coalesce(kalem_id,gecmis_kalem_id) as id from public.stk_hareket where fis_id=any(hedefler)
    union select unnest(public.fis_kalem_idleri(jsonb_build_object('alt',p->'alt')))) a where id is not null;
  perform public.fis_kalem_kilitle(kalemler);
  -- 208 KİLİT SIRASI (11 Aralık): hedef fişlerin ÜRETİMLERİ, kasa ve fiş kilitlerinden ÖNCE (fis_iptal ile aynı gerekçe). fis_iptal_rez
  -- (206) aynı satırları bu çağrıdan önce kilitler — orada etkisiz; uretim_sil de üretimi önce tutar. Doğrudan çağrıda (485 istemcisinde
  -- yalnız fis_iptal_rez yokken) eski sıra fiş → üretim idi.
  perform 1 from public.uretim u where u.id in (select f.uretim_id from public.stk_fis f
      where f.id = any(hedefler) and f.uretim_id is not null) order by u.id for update;
  for kid in select distinct cek_id from public.fis_cek_iz where fis_id=any(hedefler) order by cek_id loop
    perform pg_advisory_xact_lock(hashtextextended('kas_cek:'||kid,0));
  end loop;
  perform public.kas_hesap_kilitle(jsonb_build_object('hesaplar',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'tur',a.tur,'veri',a.veri)),'[]'::jsonb)
    from public.kas_hesap a where a.id in(select hesap_id from public.kas_hareket where fis_id=any(hedefler)))));
  perform 1 from public.stk_fis where id=any(hedefler) order by id for update;
  for no in select distinct jsonb_array_elements_text(p->'fisler') order by 1 loop
    -- B5: atama / kalem farkı zaten iptal fişe değil, iptal edilmemiş İLK fişe gider (zaten iptal fişte fis_iptal onu yazmaz)
    v_alt := ilk and not coalesce((select ff.iptal from public.stk_fis ff where ff.id = no), false);
    sonuc:=sonuc||jsonb_build_array(public.fis_iptal(jsonb_build_object('no',no,'sebep',p->>'sebep','alt',case when v_alt then p->'alt' else null end)));
    if v_alt then ilk:=false; end if;
  end loop;
  return jsonb_build_object('fisler',sonuc);
end $$;

CREATE OR REPLACE FUNCTION public.fis_bag_coz(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare
  sid text := nullif(btrim(coalesce(p ->> 'siparisId', '')), '');
  sno text := nullif(btrim(coalesce(p ->> 'siparisNo', '')), '');
  ino text;
  n_stok int := 0;
  n_cari int := 0;
  n_zincir int := 0;
  n int;
  v_idler text[];
begin
  perform public.stk_yetki(array['siparis', 'stok', 'cari'], 'kaydetme');
  if coalesce((p->>'sil')::boolean,false) then perform public.stk_yetki(array['siparis'],'silme'); end if;
  if sid is null then raise exception 'Sipariş kimliği yok' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('fis_siparis_iptal:' || sid, 0));
  select s.siparis_no into sno from public.siparisler s where s.id::text = sid for update;
  if not found then
    if coalesce((p->>'sil')::boolean,false) then return jsonb_build_object('baglarAtomik',true,'zatenSilinmis',true); end if;
    raise exception 'Sipariş bulunamadı (sipariş %)', sid using errcode = 'KR005';
  end if;
  ino := case when sno is null then null else sno || ' (iptal)' end;
  select coalesce(array_agg(distinct x order by x), '{}'::text[]) into v_idler from (
    select k.id::text as x from public.siparis_kalemleri k where k.siparis_id::text = sid
    union all select k.id::text from public.siparis_kalemleri k
      where exists(select 1 from jsonb_array_elements(public.stk_dizi(k.rezervasyonlar)) r where r->>'siparisId'=sid)
         or (sno is not null and k.planlama->>'referansNo'=sno)
    union all select h.kalem_id from public.stk_hareket h
     where h.kalem_id is not null and (h.siparis_id = sid or (h.siparis_id is null and sno is not null and h.siparis_no = sno))) y;
  perform public.fis_kalem_kilitle(v_idler);
  -- 208 KİLİT SIRASI (11 Aralık): rezervasyonu bu siparişe bağlı ÜRETİMLER, fişlerden ÖNCE (önceki gövdede fişlerden sonraydı). Üretim
  -- fişi bu fiş kümesine girer (hareketi rezervasyon_siparis_id = sipariş); teslim iptali (206 fis_iptal_rez) üretim → fiş sırasıyla
  -- gelince sipariş iptali fiş → üretim sırasıyla 40P01 veriyordu (pencere sondası). Satır kümesi ve sonraki kilitler aynı.
  perform 1 from public.uretim u where to_jsonb(u)->>'rezervasyon_siparis_id'=sid or u.ek->>'rezervasyonSiparisId'=sid order by u.id for update;
  perform 1 from public.stk_fis ff where ff.id in (
      select f.id from public.stk_fis f where f.siparis_id = sid or (f.siparis_id is null and sno is not null and f.siparis_no = sno)
      union select h.fis_id from public.stk_hareket h
       where h.siparis_id = sid or (h.siparis_id is null and sno is not null and h.siparis_no = sno) or h.rezervasyon_siparis_id = sid
      union select c.fis_id from public.car_hareket c
       where c.fis_id is not null and not c.iptal
         and ((c.ek ->> 'siparisId') = sid or ((c.ek ->> 'siparisId') is null and sno is not null and c.siparis_no = sno)
              or (c.ek ->> 'rezervasyonSiparisId') = sid))
    order by ff.id for update;
  perform 1 from public.lst_kayit l where l.tablo='koliler' and l.veri->>'siparisId'=sid order by l.id for update;
  if to_regclass('public.stok_rezervasyonlari') is not null then
    execute format('select 1 from public.stok_rezervasyonlari where siparis_id::text=%L order by id for update',sid);
  end if;
  perform set_config('fis.kapi', 'acik', true);
  perform set_config('fis.duzen', 'bag', true);
  update public.stk_hareket
     set gecmis_siparis_id = siparis_id, gecmis_kalem_id = kalem_id, bag_cozum_zamani = now(),
         siparis_id = null, kalem_id = null, siparis_no = ino
   where bag_cozum_zamani is null and (siparis_id = sid or (siparis_id is null and sno is not null and siparis_no = sno));
  get diagnostics n_stok = row_count;
  update public.stk_hareket set rezervasyon_siparis_id = null where not iptal and rezervasyon_siparis_id = sid;
  get diagnostics n_zincir = row_count;
  update public.car_hareket set siparis_no = ino, ek = ek - 'siparisId' - 'kalemId', guncelleme = now()
   where not iptal and ((ek ->> 'siparisId') = sid or ((ek ->> 'siparisId') is null and sno is not null and siparis_no = sno));
  get diagnostics n_cari = row_count;
  update public.car_hareket set ek = ek - 'rezervasyonSiparisId', guncelleme = now()
   where not iptal and (ek ->> 'rezervasyonSiparisId') = sid;
  get diagnostics n = row_count; n_zincir := n_zincir + n;
  update public.stk_fis set ek = ek || jsonb_build_object('siparisIptal', jsonb_build_object('no', sno, 'zaman', now()))
   where (siparis_id = sid or (siparis_id is null and sno is not null and siparis_no = sno)) and not (coalesce(ek, '{}'::jsonb) ? 'siparisIptal');
  perform set_config('fis.duzen', '', true);
  perform set_config('fis.kapi', '', true);
  update public.siparis_kalemleri k set
    rezervasyonlar=(select coalesce(jsonb_agg(r),'[]'::jsonb) from jsonb_array_elements(public.stk_dizi(k.rezervasyonlar)) r where r->>'siparisId' is distinct from sid),
    planlama=case when k.planlama->>'referansNo'=sno and (select tip from public.siparisler where id::text=sid)='Alış' then null else k.planlama end
    where k.id::text=any(v_idler) and (exists(select 1 from jsonb_array_elements(public.stk_dizi(k.rezervasyonlar)) r where r->>'siparisId'=sid)
      or (k.planlama->>'referansNo'=sno and (select tip from public.siparisler where id::text=sid)='Alış'));
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='uretim' and column_name='rezervasyon_siparis_id') then
    execute format('update public.uretim set rezervasyon_siparis_id=null where rezervasyon_siparis_id::text=%L',sid);
  end if;
  update public.siparisler s set ek=(coalesce(s.ek,'{}'::jsonb)-'rezervasyonSiparisId') ||
    case when jsonb_typeof(s.ek->'rezervasyonSiparisIdleri')='array' then jsonb_build_object('rezervasyonSiparisIdleri',
      (select coalesce(jsonb_agg(r),'[]'::jsonb) from jsonb_array_elements(s.ek->'rezervasyonSiparisIdleri') r where r<>to_jsonb(sid))) else '{}'::jsonb end
    where s.ek->>'rezervasyonSiparisId'=sid or coalesce(s.ek->'rezervasyonSiparisIdleri','[]'::jsonb) ? sid;
  update public.uretim set ek=ek-'rezervasyonSiparisId' where ek->>'rezervasyonSiparisId'=sid;
  update public.lst_kayit set veri=veri||jsonb_build_object('siparisId',null,'iptalSiparisNo',sno),guncelleme=now()
    where tablo='koliler' and veri->>'siparisId'=sid;
  if to_regclass('public.stok_rezervasyonlari') is not null then
    execute format('delete from public.stok_rezervasyonlari where siparis_id::text=%L',sid);
  end if;
  perform set_config('fis.siparis_iptal','acik',true);
  update public.siparisler set durum = 'İptal' where id::text = sid and durum is distinct from 'İptal';
  perform set_config('fis.siparis_iptal','',true);
  if coalesce((p->>'sil')::boolean,false) then
    if exists (select 1 from public.stk_hareket h where not h.iptal
                 and (h.gecmis_siparis_id = sid or h.siparis_id = sid
                      or h.gecmis_kalem_id in (select k.id::text from public.siparis_kalemleri k where k.siparis_id::text = sid)
                      or h.kalem_id in (select k.id::text from public.siparis_kalemleri k where k.siparis_id::text = sid))) then
      raise exception 'Bu siparişin iptal edilmemiş fişi var (sipariş %) — önce fişini silin (iptal edin), sonra siparişi silin; sipariş şimdilik iptal edilmiş olarak kalır', coalesce(sno, sid)
        using errcode = 'KR002';
    end if;
    perform set_config('fis.kapi', 'acik', true);
    perform set_config('fis.duzen', 'bag_sil', true);
    update public.stk_hareket h
       set ek = coalesce(h.ek, '{}'::jsonb) || jsonb_build_object('silinenSiparis', jsonb_build_object(
             'id', h.gecmis_siparis_id, 'kalemId', h.gecmis_kalem_id, 'no', sno, 'zaman', now())),
           gecmis_siparis_id = null, gecmis_kalem_id = null
     where h.iptal and (h.gecmis_siparis_id = sid
       or h.gecmis_kalem_id in (select k.id::text from public.siparis_kalemleri k where k.siparis_id::text = sid));
    perform set_config('fis.duzen', '', true);
    perform set_config('fis.kapi', '', true);
    delete from public.siparisler where id::text=sid;
  end if;
  return jsonb_build_object('stok', n_stok, 'cari', n_cari, 'zincir', n_zincir, 'durum', 'İptal', 'baglarAtomik',true,'kalemler', public.fis_kalem_durumlari(v_idler));
end $$;

commit;

-- Kurulumdan sonra (bilgi): select proname, md5(replace(prosrc, chr(13), '')) from pg_proc
--   where proname in ('uretim_plan_geri_al', 'uretim_sil', 'fis_iptal', 'fis_iptal_toplu', 'fis_bag_coz') order by 1;
