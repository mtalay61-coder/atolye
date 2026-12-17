-- M7b4 GERİ ALMA — işlem izi paketini kaldırır (YALNIZ YEREL). Özgün işlevler M7b3 hâlindeki gövdelerine döner. İdempotent.
-- gunluk satırlarına, tekliflere, siparişlere dokunulmaz (veri silinmez); dönüşümün yazdığı sunucu iz satırları günlükte KALIR.
do $$ begin
  if to_regprocedure('public.lst_yaz__m7b4(jsonb)') is null then raise notice 'M7b4 kurulu değil; yapılacak bir şey yok.'; end if;
end $$;
-- 8/9 geri alma (önce görünümler: iz_goster / iz_fis'e bağlılar).
create or replace view public.fis_listesi with (security_invoker=true) as
SELECT id,
    olusturma,
    iptal,
    jsonb_build_object('id', id, 'fisNo', id, 'aile', aile, 'tip', tur, 'kaynak', kaynak, 'onek', onek, 'cariId', cari_id, 'siparisId', siparis_id, 'siparisNo', siparis_no, 'uretimId', uretim_id, 'zaman', olusturma, 'tarih', tarih, 'defter', defter, 'kullanici', kullanici, 'olusturan', olusturan, 'kasaHesapId', kasa_hesap_id, 'paraBirimi', para_birimi, 'kur', kur, 'tutar', tutar, 'kdv', kdv, 'aciklama', aciklama, 'ek', ek, 'kalemler', kalemler, 'bagliFis', bagli_fis, 'iptal', iptal, 'iptalZamani', iptal_zamani, 'iptalEden', iptal_eden, 'iptalSebebi', iptal_sebebi, 'stokHareketleri', COALESCE(( SELECT jsonb_agg(jsonb_build_object('id', h.id, 'urunId', h.urun_id, 'varyantId', h.varyant_id, 'renk', COALESCE(r.ad, 'Standart'::text), 'beden', COALESCE(o.ad, 'Standart'::text), 'miktar', h.miktar, 'kaynak', h.kaynak, 'tarih', h.tarih, 'siparisId', h.siparis_id, 'kalemId', h.kalem_id, 'cariId', h.cari_id, 'uretimId', h.uretim_id, 'iptal', h.iptal, 'ek', h.ek) ORDER BY h.id) AS jsonb_agg
           FROM (((stk_hareket h
             JOIN stk_varyant v ON ((v.id = h.varyant_id)))
             LEFT JOIN stk_renk r ON ((r.id = v.renk_id)))
             LEFT JOIN stk_olcu o ON ((o.id = v.olcu_id)))
          WHERE (h.fis_id = f.id)), '[]'::jsonb), 'cariHareketleri', COALESCE(( SELECT jsonb_agg(((to_jsonb(c.*) - 'olusturan'::text) - 'goc'::text) ORDER BY c.id) AS jsonb_agg
           FROM car_hareket c
          WHERE (c.fis_id = f.id)), '[]'::jsonb), 'kasaHareketleri', COALESCE(( SELECT jsonb_agg((jsonb_build_object('id', k.id, 'hesapId', k.hesap_id, 'iptal', k.iptal) || k.veri) ORDER BY k.id) AS jsonb_agg
           FROM kas_hareket k
          WHERE (k.fis_id = f.id)), '[]'::jsonb)) AS veri
   FROM stk_fis f;
create or replace view public.stk2_fatura_v with (security_barrier=true) as
SELECT f.id,
    f.no,
    f.tur,
    f.durum,
    f.cari_id,
    c.unvan AS cari_ad,
    f.fatura_tarihi,
    f.para_birimi,
    f.kur,
    f.kur_tarihi,
    f.defter,
    f.tedarikci_belge_no,
    f.aciklama,
    f.stk_fis_id,
    (f.car_hareket_id IS NOT NULL) AS cari_hareketi,
    f.islem_grubu,
    f.sevk_fis_id,
    sf.no AS sevk_fis_no,
    f.olusturan_eposta,
    f.olusturma,
    f.onaylayan_eposta,
    f.onay_zamani,
    f.iptal_eden_eposta,
    f.iptal_zamani,
    f.iptal_nedeni,
    ( SELECT count(*) AS count
           FROM stk2_fatura_satir s
          WHERE (s.fatura_id = f.id)) AS satir_sayisi,
    (NOT stk2_m8_tutar_gorur(f.tur)) AS tutar_gizli,
        CASE
            WHEN stk2_m8_tutar_gorur(f.tur) THEN f.matrah
            ELSE NULL::numeric
        END AS matrah,
        CASE
            WHEN stk2_m8_tutar_gorur(f.tur) THEN f.kdv_tutari
            ELSE NULL::numeric
        END AS kdv_tutari,
        CASE
            WHEN stk2_m8_tutar_gorur(f.tur) THEN f.toplam
            ELSE NULL::numeric
        END AS toplam,
        CASE
            WHEN stk2_m8_tutar_gorur(f.tur) THEN f.toplam_try
            ELSE NULL::numeric
        END AS toplam_try
   FROM ((stk2_fatura f
     LEFT JOIN cariler c ON ((c.id = f.cari_id)))
     LEFT JOIN stk2_fis sf ON ((sf.id = f.sevk_fis_id)))
  WHERE stk2_m8_okur(f.tur);
create or replace view public.stk2_fatura_duzeltme_v with (security_barrier=true) as
SELECT d.id,
    d.no,
    d.kaynak_fatura_id,
    f.no AS kaynak_no,
    d.tur,
    d.kip,
    d.durum,
    d.cari_id,
    c.unvan AS cari_ad,
    d.belge_tarihi,
    d.para_birimi,
    d.kur,
    d.kur_tarihi,
    d.defter,
    d.gerekce,
    d.fiziksel_iade,
    d.iade_fis_id,
    ( SELECT x.no
           FROM stk2_fis x
          WHERE (x.id = d.iade_fis_id)) AS iade_fis_no,
    d.stk_fis_id,
    (d.car_hareket_id IS NOT NULL) AS cari_hareketi,
    d.olusturan_eposta AS hazirlayan,
    d.olusturma,
    d.onaylayan_eposta AS onaylayan,
    d.onay_zamani,
    ((NOT (d.olusturan IS DISTINCT FROM d.onaylayan)) AND (d.onaylayan IS NOT NULL)) AS hazirlayan_ayni,
    d.iptal_eden_eposta AS iptal_eden,
    d.iptal_zamani,
    d.iptal_nedeni,
        CASE
            WHEN (d.tur = 'satis'::text) THEN 'Alacak'::text
            ELSE 'Borç'::text
        END AS cari_yon,
    (NOT stk2_m8_tutar_gorur(d.tur)) AS tutar_gizli,
        CASE
            WHEN stk2_m8_tutar_gorur(d.tur) THEN d.matrah
            ELSE NULL::numeric
        END AS matrah,
        CASE
            WHEN stk2_m8_tutar_gorur(d.tur) THEN d.kdv_tutari
            ELSE NULL::numeric
        END AS kdv_tutari,
        CASE
            WHEN stk2_m8_tutar_gorur(d.tur) THEN d.toplam
            ELSE NULL::numeric
        END AS toplam,
        CASE
            WHEN stk2_m8_tutar_gorur(d.tur) THEN d.toplam_try
            ELSE NULL::numeric
        END AS toplam_try
   FROM ((stk2_fatura_duzeltme d
     JOIN stk2_fatura f ON ((f.id = d.kaynak_fatura_id)))
     LEFT JOIN cariler c ON ((c.id = d.cari_id)))
  WHERE stk2_m8_okur(d.tur);
create or replace view public.stk2_fatura_iade_v with (security_barrier=true) as
SELECT i.id,
    i.kaynak_fatura_id,
    f.no AS fatura_no,
    f.tur,
    i.kaynak_satir_no,
    i.miktar,
    i.iade_fis_id,
    x.no AS iade_fis_no,
    x.tur AS iade_fis_tur,
    i.duzeltme_id,
    d.no AS duzeltme_no,
    i.olusturan_eposta AS yazan,
    i.olusturma,
    i.cozuldu,
    i.cozulme_zamani
   FROM (((stk2_fatura_iade i
     JOIN stk2_fatura f ON ((f.id = i.kaynak_fatura_id)))
     JOIN stk2_fis x ON ((x.id = i.iade_fis_id)))
     LEFT JOIN stk2_fatura_duzeltme d ON ((d.id = i.duzeltme_id)))
  WHERE stk2_m9_iade_okur(f.tur);

do $$
declare t text;
begin
  foreach t in array array['tanimlar', 'urunler', 'cariler', 'siparisler', 'siparis_kalemleri', 'uretim', 'uretim_atamalari', 'stok_rezervasyonlari',
                           'stk_varyant', 'pln_istek', 'onaylar', 'lst_kayit', 'kas_hesap', 'kas_hareket', 'kas_cek', 'car_hareket', 'stk_hareket', 'stk_fis'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop trigger if exists iz_islem_ekle on public.%I', t);
    execute format('drop trigger if exists iz_islem_guncelle on public.%I', t);
  end loop;
end $$;
drop function if exists public.iz_islem_yaz();
drop function if exists public.iz__kendi_izli_baglam();
drop trigger if exists a0_kullanici_maske_geri on public.tanimlar;
drop function if exists public.a0_kullanici_maske_geri();
drop function if exists public.tanimlar_oku();
drop function if exists public.iz__kullanicilar_maskele(jsonb);
drop policy if exists iz_teklif_dogrudan on public.lst_kayit;
-- islem_izi tablosu ve satırları KALIR (iz silinmez); yeniden kurulum "if not exists" ile aynı tabloyu kullanır.
drop trigger if exists iz_cop_silen_zorla on public.cop;
drop function if exists public.iz_cop_silen_zorla();
do $$ begin
  if to_regprocedure('public.lst_belge__m7b4(text)') is not null then
    drop function if exists public.lst_belge(text); alter function public.lst_belge__m7b4(text) rename to lst_belge;
    grant execute on function public.lst_belge(text) to authenticated, service_role;
  end if;
end $$;
-- Sütun hakları: kaydedilen değişiklikler geri verilir, sonra M7-0b1 / M7b1 hak kurucuları güncel bayraklarla yeniden çalışır
-- (yönettikleri tablolarda M7b3 hâliyle birebir).
do $$
declare r record;
begin
  if to_regclass('public.iz_hak_degisiklik') is null then return; end if;
  for r in select h.tablo, h.rol, bool_or(h.tablo_duzeyi) td,
                  (select array_agg(distinct s) from public.iz_hak_degisiklik h2, unnest(h2.sutunlar) s where h2.tablo = h.tablo and h2.rol = h.rol) ss,
                  (select array_agg(distinct s) from public.iz_hak_degisiklik h2, unnest(h2.verilen) s where h2.tablo = h.tablo and h2.rol = h.rol and h2.tablo_duzeyi) vv,
                  (select array_agg(distinct s) from public.iz_hak_degisiklik h2, unnest(h2.onceki) s where h2.tablo = h.tablo and h2.rol = h.rol and h2.tablo_duzeyi) oo
             from public.iz_hak_degisiklik h group by h.tablo, h.rol loop
    if to_regclass(r.tablo) is null then continue; end if;
    if r.td then
      execute format('grant select on %s to %I', r.tablo, r.rol);
      -- çevirmede verilen (önceden olmayan) sütun hakları geri çekilir; tablo hakkı bunları zaten kapsar.
      if exists (select 1 from unnest(r.vv) x where not (x = any (coalesce(r.oo, '{}')))) then
        execute format('revoke select (%s) on %s from %I', (select string_agg(quote_ident(x), ', ') from unnest(r.vv) x where not (x = any (coalesce(r.oo, '{}')))), r.tablo, r.rol);
      end if;
    else execute format('grant select (%s) on %s to %I', (select string_agg(quote_ident(x), ', ') from unnest(r.ss) x), r.tablo, r.rol); end if;
  end loop;
  perform public.mg__haklari_uygula(coalesce((select etkin from public.mali_gizlilik where tablo = 'urunler'), false));
  perform public.mg__cari_haklari_uygula(coalesce((select etkin from public.mali_gizlilik where tablo = 'cari'), false));
  perform public.mg__siparis_haklari_uygula(coalesce((select etkin from public.mali_gizlilik where tablo = 'siparis'), false));
  perform public.mg__ortak_haklari_uygula();
end $$;
drop table if exists public.iz_hak_degisiklik;
drop function if exists public.stk2_iz(text, text);
drop function if exists public.iz__lst_teklif_belge(text);
drop function if exists public.iz_haklari_uygula();
drop function if exists public.iz_fis(text);
drop function if exists public.iz_jsonb_maskele(jsonb, boolean, integer);
drop function if exists public.iz_ben(text);
drop function if exists public.iz_goster(text, boolean);
drop function if exists public.iz_ad(text);
drop function if exists public.iz__eposta_ad(text);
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
