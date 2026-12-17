-- M7b4 GERİ ALMA — işlem izi paketini kaldırır (YALNIZ YEREL). Özgün işlevler M7b3 hâlindeki gövdelerine döner. İdempotent.
-- gunluk satırlarına, tekliflere, siparişlere dokunulmaz (veri silinmez); dönüşümün yazdığı sunucu iz satırları günlükte KALIR.
do $$ begin
  if to_regprocedure('public.lst_yaz__m7b4(jsonb)') is null then raise notice 'M7b4 kurulu değil; yapılacak bir şey yok.'; end if;
end $$;
do $$ begin
  if to_regprocedure('public.mali_gizlilik_ayarla__m7b4(text, boolean)') is not null then
    drop function if exists public.mali_gizlilik_ayarla(text, boolean); alter function public.mali_gizlilik_ayarla__m7b4(text, boolean) rename to mali_gizlilik_ayarla;
    grant execute on function public.mali_gizlilik_ayarla(text, boolean) to authenticated;
  end if;
end $$;
drop trigger if exists gunluk_kimlik_zorla on public.gunluk;
drop function if exists public.gunluk_kimlik_zorla();
grant select (kullanici_id, kullanici_ad) on public.gunluk to authenticated;
do $$ begin
  if to_regprocedure('public.lst_yaz__m7b4(jsonb)') is not null then
    drop function if exists public.lst_yaz(jsonb); alter function public.lst_yaz__m7b4(jsonb) rename to lst_yaz;
    grant execute on function public.lst_yaz(jsonb) to authenticated;
  end if;
  if to_regprocedure('public.teklif_oku__m7b4(text)') is not null then
    drop function if exists public.teklif_oku(text); alter function public.teklif_oku__m7b4(text) rename to teklif_oku;
    grant execute on function public.teklif_oku(text) to authenticated;
  end if;
  if to_regprocedure('public.arsiv_oku__m7b4(text, integer)') is not null then
    drop function if exists public.arsiv_oku(text, integer); alter function public.arsiv_oku__m7b4(text, integer) rename to arsiv_oku;
    grant execute on function public.arsiv_oku(text, integer) to authenticated;
  end if;
  if to_regprocedure('public.cop_oku__m7b4()') is not null then
    drop function if exists public.cop_oku(); alter function public.cop_oku__m7b4() rename to cop_oku;
    grant execute on function public.cop_oku() to authenticated;
  end if;
  if to_regprocedure('public.gunluk_oku__m7b4(integer)') is not null then
    drop function if exists public.gunluk_oku(integer); alter function public.gunluk_oku__m7b4(integer) rename to gunluk_oku;
    grant execute on function public.gunluk_oku(integer) to authenticated;
  end if;
end $$;
drop function if exists public.mg__damga_sil(jsonb, text, boolean);
drop function if exists public.mg__damga_anahtar(text);
drop function if exists public.iz_kisi();
-- M7b3 gövdeleri (tk_m7b3f'den alınan tam metinler).
CREATE OR REPLACE FUNCTION public.gorebilir(p_alan text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  t jsonb;
  eposta text;
  k jsonb;
  aday text;
  rol text;
begin
  -- M7b1-cari: 'cari' → yetkiler.fiyat.cariGor (seçim). Varsayılan ret; Yönetici her zaman görür.
  if p_alan not in ('alis', 'satis', 'cari') then
    raise exception 'gorebilir: bilinmeyen alan (%)', p_alan using errcode = '22023';
  end if;
  if auth.jwt() is null then return true; end if;
  rol := coalesce(auth.jwt() ->> 'role', '');
  if rol = 'service_role' then return true; end if;
  if rol <> 'authenticated' then return false; end if;
  select veri into t from public.tanimlar where id = 'tekil';
  if t is null or jsonb_typeof(t) <> 'object' or jsonb_typeof(t -> 'kullanicilar') is distinct from 'array' then return false; end if;
  if coalesce(t ->> 'girisAktifMi', '') <> 'true' then return false; end if;
  eposta := lower(coalesce(auth.jwt() ->> 'email', ''));
  if eposta = '' then return false; end if;
  for k in select jsonb_array_elements(t -> 'kullanicilar') loop
    aday := lower(coalesce(k ->> 'eposta', ''));
    if aday = '' then
      aday := regexp_replace(lower(translate(coalesce(k ->> 'kullaniciAdi', ''), 'ÇĞIİÖŞÜçğıöşü', 'CGIIOSUcgiosu')), '[^a-z0-9._-]', '', 'g') || '@atolye.local';
    end if;
    if aday <> eposta then continue; end if;
    if coalesce(k ->> 'rol', '') = 'Yönetici' then return true; end if;
    return coalesce(jsonb_typeof(k -> 'yetkiler' -> 'fiyat' -> (p_alan || 'Gor')) = 'boolean'
                    and (k -> 'yetkiler' -> 'fiyat' ->> (p_alan || 'Gor'))::boolean, false);
  end loop;
  return false;
end $function$
;

CREATE OR REPLACE FUNCTION public.teklif_siparise_cevir(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_tid text := p ->> 'teklif_id';
  v_imza text := p ->> 'imza';
  v_sid text := p ->> 'siparis_id';
  v_sno text := p ->> 'siparis_no';
  v_idler jsonb := public.stk_dizi(p -> 'kalem_idler');
  r public.lst_kayit%rowtype;
  t jsonb;
  k jsonb;
  i int := 0;
  v_say int;
  v_fiyat numeric;
  v_miktar numeric;
  v_kek jsonb;
  v_hek jsonb;
  v_simdi timestamptz := now();
  v_yeni_imza text;
  v_gor boolean;
begin
  perform public.mg__oturum_denetle();
  perform public.v2_yazma_acik('liste');
  perform public.stk_yetki(array['siparis'], 'kaydetme');
  if coalesce(v_tid, '') = '' or coalesce(v_imza, '') = '' or coalesce(v_sid, '') = '' or coalesce(v_sno, '') = '' then
    raise exception 'Dönüşüm isteğinde teklif, imza, sipariş kimliği ya da numarası eksik. Hiçbir şey değişmedi.' using errcode = '22023';
  end if;

  select * into r from public.lst_kayit where tablo = 'teklifler' and id = v_tid for update;
  if not found or r.iptal then
    raise exception 'Teklif bulunamadı (silinmiş olabilir). Hiçbir şey değişmedi.' using errcode = 'KR171';
  end if;
  -- Yanıtı kaybolan çağrının AYNI kimliklerle yeniden gönderimi: teklif zaten bu siparişe dönüşmüşse ikinci sipariş kurulmaz, var olan sonuç
  -- döner (tekrar = true). Başka bir sipariş kimliğiyle gelen ikinci dönüşüm aşağıda reddedilir.
  if r.veri ->> 'durum' = 'Siparişe dönüştü' and r.veri ->> 'siparisId' = v_sid and r.veri ->> 'siparisNo' = v_sno then
    return jsonb_build_object('teklif_id', v_tid, 'siparis_id', v_sid, 'siparis_no', v_sno,
      'kalem', (select count(*) from public.siparis_kalemleri where siparis_id = v_sid), 'tekrar', true,
      'imza', (extract(epoch from r.guncelleme) * 1000000)::bigint::text);
  end if;
  if (extract(epoch from r.guncelleme) * 1000000)::bigint::text is distinct from v_imza then
    raise exception 'Teklif, siz okuduktan sonra değişti; ekrandaki hâl bayat. Listeyi yenileyip kontrol ettikten sonra yeniden dönüştürün. Hiçbir şey değişmedi.'
      using errcode = 'KR169';
  end if;
  t := r.veri;
  -- Teklif notu / kalem notları görmeyen çağıran için maskelidir (fiyat içerebilir); sipariş notu herkese açık olduğundan bu notlar SİPARİŞE
  -- KOPYALANMAZ (teklifte kalır, görenler orada okur; sipariş `ek.teklifId` ile bağlı). Seçim — kaynak belge değişmez, veri kaybı yok.
  v_gor := public.mg_teklif_gorur();
  if t ->> 'durum' = 'Siparişe dönüştü' then
    raise exception 'Bu teklif zaten siparişe dönüştü. Hiçbir şey değişmedi.' using errcode = 'KR171';
  end if;
  if coalesce(t ->> 'cariId', '') = '' then
    raise exception 'Teklifin carisi yok. Hiçbir şey değişmedi.' using errcode = 'KR171';
  end if;
  if exists (select 1 from public.siparisler s where s.id::text = v_sid or s.siparis_no = v_sno) then
    raise exception 'Sipariş kimliği ya da numarası zaten var (%). Hiçbir şey değişmedi.', v_sno using errcode = 'KR171';
  end if;

  select count(*) into v_say from jsonb_array_elements(case when jsonb_typeof(t -> 'kalemler') = 'array' then t -> 'kalemler' else '[]'::jsonb end) x
   where coalesce(public.stk_sayi(x ->> 'miktar'), 0) > 0;
  if v_say = 0 then
    raise exception 'Teklifte miktarlı kalem yok. Hiçbir şey değişmedi.' using errcode = 'KR171';
  end if;
  if jsonb_array_length(v_idler) <> v_say then
    raise exception 'Kalem kimlikleri eksik: % kalem için % kimlik geldi. Hiçbir şey değişmedi.', v_say, jsonb_array_length(v_idler) using errcode = '22023';
  end if;

  -- Başlık: istemcinin 035 şeması ile aynı sütunlar; şema dışı alanlar `ek`e (belgeNo, sezon, teklif bağı, oluşturan).
  v_hek := jsonb_strip_nulls(jsonb_build_object('teklifId', v_tid, 'teklifNo', t -> 'teklifNo', 'olusturan', p -> 'olusturan',
             'belgeNo', nullif(t ->> 'belgeNo', ''), 'sezon', nullif(t ->> 'sezon', '')));
  insert into public.siparisler (id, siparis_no, tip, cari_id, tarih, teslim_tarihi, durum, musteri_kodu, defter_tercihi,
                                 kayit_para_birimi, kayit_kurlari, not_metni, olusturuldu, ek)
  values (v_sid, v_sno, 'Satış', t ->> 'cariId', coalesce(nullif(p ->> 'tarih', ''), to_char(v_simdi, 'YYYY-MM-DD')),
          nullif(t ->> 'teslimTarihi', ''), 'Bekliyor', nullif(t ->> 'musteriKodu', ''), coalesce(nullif(t ->> 'defterTercihi', ''), 'Genel'),
          nullif(t ->> 'kayitParaBirimi', ''), case when jsonb_typeof(t -> 'kayitKurlari') = 'object' then (t -> 'kayitKurlari')::text else '{}' end,
          case when v_gor then nullif(t ->> 'not', '') else null end, coalesce(p ->> 'olusturuldu', to_char(v_simdi, 'YYYY-MM-DD"T"HH24:MI:SS"Z"')), v_hek);

  for k in select x from jsonb_array_elements(t -> 'kalemler') x where coalesce(public.stk_sayi(x ->> 'miktar'), 0) > 0 loop
    v_miktar := public.stk_sayi(k ->> 'miktar');
    v_fiyat := public.stk_sayi(k ->> 'birimFiyat');
    if jsonb_typeof(k -> 'birimFiyat') not in ('number', 'string') or v_fiyat is null or v_fiyat < 0 then
      raise exception 'Teklif kaleminin fiyatı eksik ya da geçersiz (% · % · %). Fiyatsız sipariş oluşturulmaz. Hiçbir şey değişmedi.',
        coalesce(k ->> 'urunAd', '?'), coalesce(k ->> 'renk', '-'), coalesce(k ->> 'beden', '-') using errcode = 'KR170';
    end if;
    v_kek := k - array['id', 'urunId', 'urunAd', 'renk', 'beden', 'miktar', 'karsilanan', 'birimFiyat', 'paraBirimi', 'birim', 'planlama',
                       'ambalaj', 'rezervasyonlar', 'ek', 'siparisId', 'sira', 'surum', 'gizliAlanlar', 'fiyat']
             - case when v_gor then array[]::text[] else array['not', 'notlar', 'ozelNot', 'kalemNotu'] end;
    insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, fiyat, para_birimi, birim,
                                          planlama, ambalaj, rezervasyonlar, sira, ek)
    values (v_idler ->> i, v_sid, nullif(k ->> 'urunId', ''), k ->> 'urunAd', nullif(k ->> 'renk', ''), nullif(k ->> 'beden', ''), v_miktar, 0,
            v_fiyat, coalesce(nullif(k ->> 'paraBirimi', ''), 'TRY'), coalesce(nullif(k ->> 'birim', ''), 'çift'), null,
            case when jsonb_typeof(k -> 'ambalaj') = 'object' then k -> 'ambalaj' else null end, '[]'::jsonb, i,
            case when v_kek = '{}'::jsonb then null else v_kek end);
    i := i + 1;
  end loop;

  update public.lst_kayit
     set veri = veri || jsonb_build_object('durum', 'Siparişe dönüştü', 'siparisId', v_sid, 'siparisNo', v_sno,
                                           'durumZamani', to_char(v_simdi, 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
         guncelleme = v_simdi
   where tablo = 'teklifler' and id = v_tid;
  v_yeni_imza := (extract(epoch from v_simdi) * 1000000)::bigint::text;
  return jsonb_build_object('teklif_id', v_tid, 'siparis_id', v_sid, 'siparis_no', v_sno, 'kalem', i, 'imza', v_yeni_imza);
end $function$
;
