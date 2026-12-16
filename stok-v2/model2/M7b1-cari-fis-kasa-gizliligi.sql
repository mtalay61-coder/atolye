-- M7b1-fk — AYNI CARİ TUTARININ ÖTEKİ YOLLARI: FİŞ BAŞLIĞI, KASA, FİŞ DEFTERİ, TEKİL BELGE (mali gizlilik 7b-1 devamı; YALNIZ YEREL).
-- Canlıya / deneme projesine kurulmaz. Plan: wplan stok-v2/tasarim/240 §24.7 (ara aşama), §25. Önkoşul: M7b1-cari (bu dosya onun
-- üstüne kurulur; değiştirdiği üç işlevin md5'i M7b1-cari'nin kurduğu hâlle aynı olmalı). Geri alma: M7b1-cari-fis-kasa-gizliligi-geri-al.sql
-- (üç işlevi birebir döndürür, sarmalanan üç işlevin adını geri verir, satır kuralını ve tetikleyiciyi kaldırır). İdempotent.
--
-- NEDEN: M7b1-cari car_hareket'in tutarını kapattı; AYNI tutar fiş başlığından (stk_fis.tutar / kdv / kur / kalemler), fiş listesinden
-- (fis_listesi görünümü), kasa aynasından (kas_hareket.veri — cari hareketinin kopyası, `muhasebe` görünümü), çekten (kas_cek.veri) ve
-- eski fiş defterinden (lst_kayit tablo='fis_defteri', `fis_defteri` tekil belgesi) okunabiliyordu (240 §24.5, kullanıcı 16 Aralık:
-- "7b-1 henüz kabul edilecek bütünlükte değil").
--
-- YAPILAN (bayrak 'cari' açıkken; bayrak kapalıyken taban hakları bugünkü gibi):
--   1. Sütun hakkı: stk_fis (tutar, kdv, kur, kalemler, aciklama, ek, iptal_sebebi), kas_hareket.veri, kas_cek.veri — authenticated / anon
--      için SELECT kalkar (car_hareket / eski_cari_hareketleri M7b1-cari'deki gibi). Görünümler (fis_listesi, muhasebe, kas_muhasebe_g)
--      security_invoker → doğrudan okuma 42501 (Yönetici dahil); okuma maskeli işlevlerle: fis_listesi_oku, muhasebe_oku.
--   2. Fiş defteri: lst_kayit satır kuralı (lst_okuma) tablo='fis_defteri' satırlarını yalnız "tam gören" oturuma açar
--      (mg_fis_defteri_tam: bayrak kapalı ya da cari ∧ alış ∧ satış); lst_belge('fis_defteri') tam görmeyene 42501 verir (sessiz boş
--      liste değil); okuma fis_defteri_oku (kayıt başına maske). Öteki listeler (teklifler, faturalar, koliler…) DEĞİŞMEZ.
--   3b. fis_iptal (937 turu; kullanıcı kararı 17 Aralık): mali etkili fiş (car / kas / çek izi olan) iptali silme yetkisine EK OLARAK görme izni ister (S-3; kullanıcı
--       kararı (b)); yalnız stok fişinde işlem yetkisi değişmez; yanıttaki çek veri'si cari izni olmayana maskeli.
--   3. Yazma kapısı (KR168, değerden bağımsız): görünmeyen MEVCUT kayda yazma reddedilir — kas_yaz (hareket, çek, çek iptali), lst_yaz
--      (fiş defteri kaydı), fis_bilgi (açıklama / güvenli olmayan ek anahtarı), eski_cari_hareketleri (doğrudan REST güncelleme / silme;
--      tetikleyici). Gerekçe: bu yollar veri'yi BÜTÜNÜYLE değiştirir (maskeli kopyayla yazılırsa değer kaybolur) ve yanıtları "değişti mi"
--      sayısı / önceki çek karşılaştırması verir (tahmin kâhini). Yeni kayıt (ekleme) ve iptal işareti dokunulmaz.
--   4. Günlük: cari bayrağından bağımsız olarak, cari görme izni olmayan oturuma yalnız envanterle "cari tutar taşımaz" diye sınıflanan
--      kapsamların (oturum, tanimlar, modelhane, koli) metni döner; ÖTEKİ HER KAPSAMDA eylem "(ayrıntı gizli)", ayrıntı null. M7b1-cari'nin
--      "ilk ':' sonrasını kes" yöntemi güvence sayılmadı (kullanıcı, 16 Aralık) ve kaldırıldı.
--
-- KARARLAR (kullanıcı): S-1 serbest açıklama yetkisize tümden gizli; S-2 bakiye / toplam kısmi görünürlükte gizli; S-3 fiş kaynaklı
-- toplam / KDV / kur / cari etkisi cari ∧ ilgili alış / satış izni; K-6 yeni izin Yönetici olmayanlara kendiliğinden verilmez.
-- SEÇİMLER (Claude; kullanıcı kararı değil):
--   * Fiş satır kuralı = M7b1-cari mg_cari_satir_gorur (fiş başına; stok fişi AF → +alış, SF → +satış, öteki önek → ikisi; para fişi
--     Alış / Satış → ilgili, öteki → yalnız cari). Carisi olmayan stok fişi de bu kurala tabidir (fazla gizleme, sızıntı değil).
--   * Kasa hareketi: fiş kimliği varsa o fişin kuralı; yoksa yalnız cari izni. Çek: yalnız cari izni.
--   * Fiş defteri kaydı (eski yol): tip 'Alış' → cari ∧ alış, 'Satış' → cari ∧ satış, öteki → üçü.
--   * Güvenli anahtar listeleri (aşağıda): listede olmayan her anahtar gizli (bilinmeyen = gizli). Serbest metin (aciklama, not,
--     iptalSebebi, virmanSebebi, sebep) gizli. Kasa hesabı (kas_hesap.veri: ad, banka, IBAN, para birimi) ve kur tablosu (kas_ayar)
--     tutar taşımadığı için açık kalır.
--   * Günlük kapsam listesi kaynak envanteriyle (bu depo, gunlukYaz çağrıları); eski sürümlerin yazdığı satırlar envantere girmez →
--     o kapsamlarda da yalnız envanterli dört kapsam açık, gerisi kapalı.
-- KAPSAM DIŞI (AÇIK; 240 §25 tek liste): teklifler / faturalar / sipariş kalemi fiyatı (birim fiyat × miktar türetilmiş tutarı),
--   stk_hareket.ek / aciklama (bugünkü yazarlar tutar koymuyor — eski satırlar ölçülmedi), gün sonu sunucu işlevi (service_role),
--   Realtime, istemcinin yerel kopyaları, kurulum ÖNCESİ cihazda kalmış tam kopyalar.

-- 0) ÖNKOŞUL — hiçbir şey değişmeden durur.
do $$
declare
  beklenen jsonb := '{"mg__cari_haklari_uygula":"ac957869e6af6c451bf8ce1196bbd74a","gunluk_oku":"af3c901c03a32bda3315f3347ac5995c",
    "lst_belge":"69f932659c2be8ca7815a0b6af772bf2"}';
  ad text; v text; isaretli boolean;
begin
  if position('M7b1-cari:' in coalesce((select prosrc from pg_proc where oid = 'public.gorebilir'::regproc), '')) = 0
     or to_regprocedure('public.car_yaz__m7b1c(jsonb)') is null or to_regprocedure('public.mg_cari_satir_gorur(text, boolean, boolean, boolean)') is null then
    raise exception 'M7b1-fk önkoşulu eksik: M7b1-cari kurulu olmalı. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  if (to_regprocedure('public.kas_yaz(jsonb)') is null and to_regprocedure('public.kas_yaz__m7b1fk(jsonb)') is null)
     or (to_regprocedure('public.lst_yaz(jsonb)') is null and to_regprocedure('public.lst_yaz__m7b1fk(jsonb)') is null)
     or (to_regprocedure('public.fis_bilgi(jsonb)') is null and to_regprocedure('public.fis_bilgi__m7b1fk(jsonb)') is null)
     or to_regclass('public.fis_listesi') is null or to_regclass('public.kas_muhasebe_g') is null or to_regclass('public.lst_kayit') is null
     or not exists (select 1 from pg_policy where polrelid = 'public.lst_kayit'::regclass and polname = 'lst_okuma') then
    raise exception 'M7b1-fk önkoşulu eksik: kasa / liste / fiş işlevleri, görünümleri ya da lst_okuma kuralı yok. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  isaretli := position('M7b1-fk:' in coalesce((select prosrc from pg_proc where oid = 'public.gunluk_oku'::regproc), '')) > 0;
  if not isaretli then
    for ad in select jsonb_object_keys(beklenen) loop
      select md5(pg_get_functiondef(p.oid)) into v from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = ad;
      if v is distinct from beklenen ->> ad then
        raise exception 'M7b1-fk önkoşulu: % gövdesi M7b1-cari hâlinden farklı (md5 %). Hiçbir şey değişmedi.', ad, v using errcode = '55000';
      end if;
    end loop;
  end if;
  if exists (select 1 from public.mali_gizlilik where etkin) then
    raise exception 'M7b1-fk: bir mali gizlilik bayrağı açıkken kurulmaz (önce kapatın). Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
end $$;

-- 1) GÜVENLİ ANAHTAR LİSTELERİ VE GENEL SÜZGEÇ ----------------------------------------------------------------------------------
-- Fiş başlığı (fis_listesi veri biçimi). Gizli: tutar, kdv, kur, aciklama, iptalSebebi; kalemler / ek / hareket dizileri ayrı süzülür.
create or replace function public.mg__fis_guvenli()
returns text[] language sql immutable as $$
  select array['id', 'fisNo', 'aile', 'tip', 'kaynak', 'onek', 'cariId', 'siparisId', 'siparisNo', 'uretimId', 'zaman', 'tarih', 'defter',
               'kullanici', 'olusturan', 'kasaHesapId', 'paraBirimi', 'bagliFis', 'bagliFisNo', 'iptal', 'iptalZamani', 'iptalEden',
               'stokTarihi', 'cariTarihi']
$$;
-- Fiş kalemi (stk_fis.kalemler, defter kalemleri). Gizli: birimFiyat, tutar, kdv, kur, iskonto… (listede olmayan her şey).
create or replace function public.mg__kalem_guvenli()
returns text[] language sql immutable as $$
  select array['urunId', 'urunAd', 'renk', 'beden', 'birim', 'miktar', 'kalemId', 'hareketId', 'varyantId', 'siparisId', 'siparisNo',
               'fazlaGonderim', 'rezervasyonSiparisId']
$$;
-- Stok hareketi (fis_listesi stokHareketleri ve defter kopyası). ek ayrıca mg__cari_ek_guvenli ile süzülür.
create or replace function public.mg__stok_hareket_guvenli()
returns text[] language sql immutable as $$
  select array['id', 'urunId', 'varyantId', 'renk', 'beden', 'miktar', 'kaynak', 'tarih', 'siparisId', 'siparisNo', 'kalemId', 'cariId',
               'uretimId', 'iptal', 'fisNo', 'zaman', 'urunAd', 'rezervasyonSiparisId', 'fazlaGonderim', 'kullanici', 'birim', 'surum']
$$;
-- Kasa / banka hareketi (kas_hareket.veri; cari hareketinin kopyası olabilir: tutar, kur, karşı tutar, cari tutarı… hepsi gizli).
create or replace function public.mg__kasa_guvenli()
returns text[] language sql immutable as $$
  select array['id', 'hesapId', 'iptal', 'tarih', 'zaman', 'yon', 'tip', 'islemTipi', 'defter', 'kullanici', 'fisNo', 'fisId', 'cariId',
               'cariAd', 'muhasebeBagId', 'cekId', 'cekNo', 'giderKartId', 'karsiCariId', 'virmanMi', 'paraBirimi', 'hesapAd', 'hesapPB',
               'bolumId', 'demirbasId', 'faturaNo', 'faturaId', 'yazimKimligi', 'esId', 'odemeSekli', 'vade', 'siparisId', 'siparisNo',
               'uretimId', 'surum']
$$;
-- Çek (kas_cek.veri). Gizli: tutar, tlKarsiligi, kur, cariTutar, cariKur, not, islemler (her adımın tutarı)…
create or replace function public.mg__cek_guvenli()
returns text[] language sql immutable as $$
  select array['id', 'tip', 'cekNo', 'cariId', 'cariAd', 'vadeTarihi', 'paraBirimi', 'cariPB', 'banka', 'sube', 'iban', 'kesideci',
               'sahiplik', 'durum', 'defter', 'kullanici', 'tarih', 'zaman', 'bankaId', 'bankaAd', 'surum']
$$;
-- Cari hareketi uygulama kopyası (defterin cariHareketleri) — M7b1-cari mg_cari_kopya_hareket_maskele ile AYNI liste.
create or replace function public.mg__cari_kopya_guvenli()
returns text[] language sql immutable as $$
  select public.mg__cari_ek_guvenli() || array['id', 'cariId', 'tarih', 'zaman', 'yon', 'paraBirimi', 'odemeSekli', 'vade', 'defter', 'fisNo',
               'siparisNo', 'uretimId', 'urunAd', 'renk', 'fisId', 'surum']
$$;

-- Genel süzgeç: nesnede yalnız güvenli anahtarlar kalır; `ek` nesnesi varsa mg__cari_ek_guvenli (+ irsaliye, islem) ile süzülür. Gizlenen
-- anahtarlar `gizliAlanlar` dizisine yazılır (ek içindekiler 'ek.<ad>'). Nesne değilse dokunulmaz.
create or replace function public.mg__nesne_suz(j jsonb, p_guvenli text[])
returns jsonb language plpgsql immutable set search_path = public as $$
declare
  ek_guvenli text[] := public.mg__cari_ek_guvenli() || array['irsaliye', 'islem'];
  sonuc jsonb; gizli jsonb; ek jsonb; ek_gizli jsonb;
begin
  if jsonb_typeof(j) is distinct from 'object' then return j; end if;
  select coalesce(jsonb_object_agg(e.key, e.value) filter (where e.key = any (p_guvenli) and e.key <> 'ek'), '{}'::jsonb),
         coalesce(jsonb_agg(to_jsonb(e.key) order by e.key) filter (where not (e.key = any (p_guvenli)) and e.key not in ('ek', 'gizliAlanlar')), '[]'::jsonb)
    into sonuc, gizli from jsonb_each(j) e;
  if jsonb_typeof(j -> 'ek') = 'object' then
    select coalesce(jsonb_object_agg(e.key, e.value) filter (where e.key = any (ek_guvenli)), '{}'::jsonb),
           coalesce(jsonb_agg(to_jsonb('ek.' || e.key) order by e.key) filter (where not (e.key = any (ek_guvenli))), '[]'::jsonb)
      into ek, ek_gizli from jsonb_each(j -> 'ek') e;
    sonuc := sonuc || jsonb_build_object('ek', ek);
    gizli := gizli || ek_gizli;
  elsif j ? 'ek' then
    gizli := gizli || '["ek"]'::jsonb;
  end if;
  return sonuc || jsonb_build_object('gizliAlanlar', gizli);
end $$;

create or replace function public.mg__dizi_suz(d jsonb, p_guvenli text[])
returns jsonb language sql immutable set search_path = public as $$
  select case when jsonb_typeof(d) = 'array'
              then (select coalesce(jsonb_agg(public.mg__nesne_suz(x, p_guvenli) order by o), '[]'::jsonb) from jsonb_array_elements(d) with ordinality y(x, o))
              else d end
$$;

-- 2) GÖRME KURALLARI -------------------------------------------------------------------------------------------------------------
-- Fiş listesi kaydı (fis_listesi veri biçimi) maskesi; kural dışarıda (mg_cari_satir_gorur) hesaplanır.
create or replace function public.mg_fis_veri_maskele(v jsonb)
returns jsonb language plpgsql immutable set search_path = public as $$
declare r jsonb;
begin
  if jsonb_typeof(v) is distinct from 'object' then return v; end if;
  r := public.mg__nesne_suz(v - array['kalemler', 'stokHareketleri', 'cariHareketleri', 'kasaHareketleri'], public.mg__fis_guvenli());
  if v ? 'kalemler' then r := r || jsonb_build_object('kalemler', public.mg__dizi_suz(v -> 'kalemler', public.mg__kalem_guvenli())); end if;
  if v ? 'stokHareketleri' then r := r || jsonb_build_object('stokHareketleri', public.mg__dizi_suz(v -> 'stokHareketleri', public.mg__stok_hareket_guvenli())); end if;
  if v ? 'kasaHareketleri' then r := r || jsonb_build_object('kasaHareketleri', public.mg__dizi_suz(v -> 'kasaHareketleri', public.mg__kasa_guvenli())); end if;
  if jsonb_typeof(v -> 'cariHareketleri') = 'array' then
    r := r || jsonb_build_object('cariHareketleri', (select coalesce(jsonb_agg(public.mg_cari_hareket_maskele(x, false) order by o), '[]'::jsonb)
                                                       from jsonb_array_elements(v -> 'cariHareketleri') with ordinality y(x, o)));
  end if;
  return r;
end $$;

-- Eski fiş defteri kaydı (uygulama biçimi) görünür mü / maskesi.
create or replace function public.mg_defter_kaydi_gorur(v jsonb, c boolean, a boolean, s boolean)
returns boolean language sql immutable as $$
  select c and case coalesce(v ->> 'tip', '') when 'Alış' then a when 'Satış' then s else a and s end
$$;
create or replace function public.mg_defter_kaydi_maskele(v jsonb)
returns jsonb language plpgsql immutable set search_path = public as $$
declare r jsonb;
begin
  if jsonb_typeof(v) is distinct from 'object' then return v; end if;
  r := public.mg__nesne_suz(v - array['kalemler', 'stokHareketleri', 'cariHareketleri', 'kasaHareketleri'], public.mg__fis_guvenli());
  if v ? 'kalemler' then r := r || jsonb_build_object('kalemler', public.mg__dizi_suz(v -> 'kalemler', public.mg__kalem_guvenli())); end if;
  if v ? 'stokHareketleri' then r := r || jsonb_build_object('stokHareketleri', public.mg__dizi_suz(v -> 'stokHareketleri', public.mg__stok_hareket_guvenli())); end if;
  if v ? 'kasaHareketleri' then r := r || jsonb_build_object('kasaHareketleri', public.mg__dizi_suz(v -> 'kasaHareketleri', public.mg__kasa_guvenli())); end if;
  if v ? 'cariHareketleri' then r := r || jsonb_build_object('cariHareketleri', public.mg__dizi_suz(v -> 'cariHareketleri', public.mg__cari_kopya_guvenli())); end if;
  return r;
end $$;

-- Fiş defterini "tam" görür mü (satır kuralı + lst_belge kapısı): bayrak kapalı, kimliksiz sunucu çağrısı, service_role ya da üç izin.
-- Satır kuralında her satır için çağrılır → STABLE, definer (mali_gizlilik / tanimlar okunur; yalnız oturumun kendi iznini söyler).
create or replace function public.mg_fis_defteri_tam()
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.mali_gizlilik where tablo = 'cari' and etkin) then return true; end if;
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') = 'service_role' then return true; end if;
  return public.gorebilir('cari') and public.gorebilir('alis') and public.gorebilir('satis');
end $$;
revoke all on function public.mg_fis_defteri_tam() from public, anon;
grant execute on function public.mg_fis_defteri_tam() to authenticated;

-- 3) HAK GEÇİŞİ (M7b1-cari gövdesinin yerine; car_hareket / eski_cari_hareketleri aynen + yeni üç tablo) --------------------------------
create or replace function public.mg__cari_haklari_uygula(p_etkin boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  t text;
  gizli text[];
  v_acik text;
  v_tum text;
  harita jsonb := '{"car_hareket":["tutar","aciklama","ek"],"eski_cari_hareketleri":["tutar","aciklama","ek"],
                    "stk_fis":["tutar","kdv","kur","kalemler","aciklama","ek","iptal_sebebi"],"kas_hareket":["veri"],"kas_cek":["veri"]}';
begin
  -- M7b1-fk: stk_fis / kas_hareket / kas_cek eklendi (aynı cari tutarının fiş başlığı ve kasa yolları).
  for t in select jsonb_object_keys(harita) loop
    select array(select jsonb_array_elements_text(harita -> t)) into gizli;
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_tum
      from information_schema.columns where table_schema = 'public' and table_name = t;
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_acik
      from information_schema.columns where table_schema = 'public' and table_name = t and not (column_name = any (gizli));
    if p_etkin then
      execute format('revoke select on public.%I from authenticated, anon', t);
      execute format('grant select (%s) on public.%I to authenticated', v_acik, t);
    else
      execute format('revoke select (%s) on public.%I from authenticated', v_tum, t);
      execute format('grant select on public.%I to authenticated', t);
    end if;
  end loop;
end $$;
revoke all on function public.mg__cari_haklari_uygula(boolean) from public, anon, authenticated;

-- 4) FİŞ DEFTERİ: SATIR KURALI VE BELGE KAPISI -----------------------------------------------------------------------------------
drop policy if exists lst_okuma on public.lst_kayit;
create policy lst_okuma on public.lst_kayit for select to authenticated using (tablo <> 'fis_defteri' or public.mg_fis_defteri_tam());

create or replace function public.lst_belge(p_tablo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
begin
  -- M7b1-fk: fiş defteri tam görmeyen oturuma doğrudan dönmez (satır kuralı zaten süzer; sessiz boş liste yerine açık ret → istemci
  -- fis_defteri_oku'ya geçer). Öteki listeler aynı.
  if p_tablo = 'fis_defteri' and not public.mg_fis_defteri_tam() then
    raise exception 'permission denied: fiş defteri mali alanları maskeli okunur (fis_defteri_oku)' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(x.veri order by x.sira, x.id) from public.lst_kayit x where x.tablo = p_tablo and not x.iptal),
                  '[]'::jsonb);
end $function$;

-- 5) OKUMA İŞLEVLERİ (maskeli; bayrak kapalıyken de yetkiye göre maskeler — urunler_oku / cari_hareketleri_oku gibi) ------------------
-- fis_listesi_oku: REST `fis_listesi?select=veri&order=olusturma.desc` yerine. Satır: {id, olusturma, iptal, veri}; sıra olusturma desc, id.
create or replace function public.fis_listesi_oku(p_sinir int default null, p_atla int default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c boolean; a boolean; s boolean;
begin
  perform public.mg__oturum_denetle();
  c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'olusturma', x.olusturma, 'iptal', x.iptal,
                                     'veri', case when public.mg_cari_satir_gorur(x.id, c, a, s) then x.veri else public.mg_fis_veri_maskele(x.veri) end)
                                     order by x.olusturma desc, x.id)
    from (select v.id, v.olusturma, v.iptal, v.veri from public.fis_listesi v order by v.olusturma desc, v.id
           offset greatest(coalesce(p_atla, 0), 0) limit p_sinir) x), '[]'::jsonb);
end $$;
revoke all on function public.fis_listesi_oku(int, int) from public, anon;
grant execute on function public.fis_listesi_oku(int, int) to authenticated;

-- muhasebe_oku: REST `muhasebe?select=*` yerine; kas_muhasebe_g ile AYNI biçim, satır başına maske. Dönüş: [{id:'tekil', veri}].
create or replace function public.muhasebe_oku()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c boolean; a boolean; s boolean; v jsonb;
begin
  perform public.mg__oturum_denetle();
  c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
  select coalesce((select ay.veri from public.kas_ayar ay where ay.id = 'tekil'), '{}'::jsonb)
    || jsonb_build_object(
      'kasalar', coalesce((select jsonb_agg(h.veri || jsonb_build_object('id', h.id, 'hareketler', coalesce((
          select jsonb_agg(case when public.mg_cari_satir_gorur(coalesce(x.fis_id, x.veri ->> 'fisNo'), c, a, s) then x.veri
                                else public.mg__nesne_suz(x.veri, public.mg__kasa_guvenli()) end order by x.sira desc, x.id)
            from public.kas_hareket x where x.hesap_id = h.id and not x.iptal), '[]'::jsonb)) order by h.sira, h.id)
        from public.kas_hesap h where h.tur = 'kasa' and h.aktif), '[]'::jsonb),
      'bankalar', coalesce((select jsonb_agg(h.veri || jsonb_build_object('id', h.id, 'hareketler', coalesce((
          select jsonb_agg(case when public.mg_cari_satir_gorur(coalesce(x.fis_id, x.veri ->> 'fisNo'), c, a, s) then x.veri
                                else public.mg__nesne_suz(x.veri, public.mg__kasa_guvenli()) end order by x.sira desc, x.id)
            from public.kas_hareket x where x.hesap_id = h.id and not x.iptal), '[]'::jsonb)) order by h.sira, h.id)
        from public.kas_hesap h where h.tur = 'banka' and h.aktif), '[]'::jsonb),
      'cekler', coalesce((select jsonb_agg(case when c then k.veri else public.mg__nesne_suz(k.veri, public.mg__cek_guvenli()) end
                                           order by k.sira desc, k.id)
        from public.kas_cek k where not k.iptal), '[]'::jsonb))
    into v;
  return jsonb_build_array(jsonb_build_object('id', 'tekil', 'veri', v));
end $$;
revoke all on function public.muhasebe_oku() from public, anon;
grant execute on function public.muhasebe_oku() to authenticated;

-- fis_defteri_oku: REST `fis_defteri?select=*` yerine. Dönüş: [{id:'tekil', veri:[kayıtlar]}]; görünmeyen kayıt maskeli.
create or replace function public.fis_defteri_oku()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c boolean; a boolean; s boolean;
begin
  perform public.mg__oturum_denetle();
  c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
  return jsonb_build_array(jsonb_build_object('id', 'tekil', 'veri', coalesce((
    select jsonb_agg(case when public.mg_defter_kaydi_gorur(x.veri, c, a, s) then x.veri else public.mg_defter_kaydi_maskele(x.veri) end
                     order by x.sira, x.id)
      from public.lst_kayit x where x.tablo = 'fis_defteri' and not x.iptal), '[]'::jsonb)));
end $$;
revoke all on function public.fis_defteri_oku() from public, anon;
grant execute on function public.fis_defteri_oku() to authenticated;

-- 6) YAZMA KAPILARI (KR168; sarmalayıcı — özgün gövde __m7b1fk adıyla, değişmez) -------------------------------------------------
-- Ortak koşul: cari bayrağı açık, kimlikli kullanıcı oturumu (service_role değil), üç izin birden yok.
create or replace function public.mg__yazma_kapisi_acik()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.mali_gizlilik where tablo = 'cari' and etkin) and auth.jwt() is not null
     and coalesce(auth.jwt() ->> 'role', '') <> 'service_role'
     and not (public.gorebilir('cari') and public.gorebilir('alis') and public.gorebilir('satis'))
$$;
revoke all on function public.mg__yazma_kapisi_acik() from public, anon, authenticated;

do $$ begin
  if to_regprocedure('public.kas_yaz__m7b1fk(jsonb)') is null and to_regprocedure('public.kas_yaz(jsonb)') is not null then
    alter function public.kas_yaz(jsonb) rename to kas_yaz__m7b1fk;
    revoke all on function public.kas_yaz__m7b1fk(jsonb) from public, anon, authenticated;
  end if;
  if to_regprocedure('public.lst_yaz__m7b1fk(jsonb)') is null and to_regprocedure('public.lst_yaz(jsonb)') is not null then
    alter function public.lst_yaz(jsonb) rename to lst_yaz__m7b1fk;
    revoke all on function public.lst_yaz__m7b1fk(jsonb) from public, anon, authenticated;
  end if;
  if to_regprocedure('public.fis_bilgi__m7b1fk(jsonb)') is null and to_regprocedure('public.fis_bilgi(jsonb)') is not null then
    alter function public.fis_bilgi(jsonb) rename to fis_bilgi__m7b1fk;
    revoke all on function public.fis_bilgi__m7b1fk(jsonb) from public, anon, authenticated;
  end if;
end $$;

-- kas_yaz: görünmeyen MEVCUT hareket (hareketler) ya da çek (cekler, cekIptal — kas_cek_kilitle "önceki" karşılaştırması tahmin kâhini
-- olurdu) gelirse değerden bağımsız ret. Yeni kimlik, hesap, kur ayarı ve hareket iptali dokunulmaz. fis_kes / fis_yaz içinden de geçer.
create or replace function public.kas_yaz(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c boolean; a boolean; s boolean; v_id text;
begin
  -- M7b1-fk sarmalayıcısı
  if public.mg__yazma_kapisi_acik() then
    c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
    select k.id into v_id
      from jsonb_array_elements(public.stk_dizi(p -> 'hareketler')) x
      join public.kas_hareket k on k.id = x ->> 'id'
     where not public.mg_cari_satir_gorur(coalesce(k.fis_id, k.veri ->> 'fisNo'), c, a, s)
     limit 1;
    if v_id is null and not c then
      select k.id into v_id from public.kas_cek k
       where k.id in (select x ->> 'id' from jsonb_array_elements(public.stk_dizi(p -> 'cekler')) x
                      union all select jsonb_array_elements_text(public.stk_dizi(p -> 'cekIptal')))
       limit 1;
    end if;
    if v_id is not null then
      raise exception 'Bu kasa / çek kaydının tutarını görme yetkiniz yok; kayıt bu yoldan değiştirilemez (%). Hiçbir şey değişmedi.', v_id
        using errcode = 'KR168';
    end if;
  end if;
  return public.kas_yaz__m7b1fk(p);
end $$;
revoke all on function public.kas_yaz(jsonb) from public, anon;
grant execute on function public.kas_yaz(jsonb) to authenticated;

-- lst_yaz: fiş defterinde görünmeyen MEVCUT kayıt yazılamaz (veri bütünüyle değişir; maskeli kopya değer kaybettirirdi; "yaz" sayısı
-- tahmin kâhiniydi). Yeni kayıt ve iptal listesi dokunulmaz; öteki listeler aynı.
create or replace function public.lst_yaz(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c boolean; a boolean; s boolean; v_id text;
begin
  -- M7b1-fk sarmalayıcısı
  if p ->> 'tablo' = 'fis_defteri' and public.mg__yazma_kapisi_acik() then
    c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
    select k.id into v_id
      from jsonb_array_elements(public.stk_dizi(p -> 'kayitlar')) x
      join public.lst_kayit k on k.tablo = 'fis_defteri' and k.id = x ->> 'id'
     where not public.mg_defter_kaydi_gorur(k.veri, c, a, s)
     limit 1;
    if v_id is not null then
      raise exception 'Bu fiş defteri kaydının tutarını görme yetkiniz yok; kayıt bu yoldan değiştirilemez (%). Hiçbir şey değişmedi.', v_id
        using errcode = 'KR168';
    end if;
  end if;
  return public.lst_yaz__m7b1fk(p);
end $$;
revoke all on function public.lst_yaz(jsonb) from public, anon;
grant execute on function public.lst_yaz(jsonb) to authenticated;

-- fis_bilgi: görünmeyen fişin açıklaması ya da güvenli listede olmayan ek anahtarı yazılamaz (açıklama bütünüyle değişir; ek anahtarı
-- gizli değerin üstüne yazılırdı). İrsaliye no (istemcinin tek kullanımı) ve güvenli ek anahtarları açık.
create or replace function public.fis_bilgi(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c boolean; a boolean; s boolean; no text := nullif(btrim(coalesce(p ->> 'no', '')), '');
begin
  -- M7b1-fk sarmalayıcısı
  if public.mg__yazma_kapisi_acik() and exists (select 1 from public.stk_fis where id = no) then
    c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
    if not public.mg_cari_satir_gorur(no, c, a, s)
       and (p ? 'aciklama' or exists (select 1 from jsonb_object_keys(case when jsonb_typeof(p -> 'ek') = 'object' then p -> 'ek' else '{}'::jsonb end) k
                                      where not (k = any (public.mg__cari_ek_guvenli() || array['irsaliye'])))) then
      raise exception 'Bu fişin tutarını görme yetkiniz yok; açıklaması ve mali ek alanları bu yoldan değiştirilemez (%). Hiçbir şey değişmedi.', no
        using errcode = 'KR168';
    end if;
  end if;
  return public.fis_bilgi__m7b1fk(p);
end $$;
revoke all on function public.fis_bilgi(jsonb) from public, anon;
grant execute on function public.fis_bilgi(jsonb) to authenticated;

-- fis_iptal: MALİ ETKİLİ FİŞİN İPTALİ GÖRME İZNİ İSTER (kullanıcı kararı (b), 17 Aralık: "tutarını göremeyen kullanıcı mali fişi iptal
-- edemesin. İptal borcu ve bakiyeyi değiştiriyor; yalnız uyarı göstermek yeterli değil."). Kapı iki katlı:
--   1) Önceden kararlaştırılmış işlem yetkisi AYNEN: stk_yetki(…, 'silme') — özgün gövdedeki ile aynı çağrı, ÖNCE yapılır (silme yetkisi
--      olmayan, fiş gizli olsun olmasın aynı 42501'i alır; gizlilik ayrı bir hata kodundan okunamaz).
--   2) Bayrak açık + kimlikli oturum + service_role değil + üç izin birden yok (mg__yazma_kapisi_acik) ise: iptal edilecek fiş ve bağlı fişi
--      içinden MALİ ETKİLİ olan her biri için mg_cari_satir_gorur (S-3: cari ∧ alış fişinde alış / satış fişinde satış izni; öteki para fişi
--      yalnız cari) şart; değilse KR168 ve hiçbir şey değişmez (özgün gövde çağrılmaz).
--   MALİ ETKİLİ (SEÇİM): fişe bağlı car_hareket, kas_hareket ya da fis_cek_iz satırı var (iptal durumuna bakılmaz). Bunların hiçbiri olmayan
--   fiş (yalnız stok hareketi) için 2. kat UYGULANMAZ — mevcut işlem yetkisi değişmez (kullanıcı: "mali etkisi bulunmayan fişlerde mevcut
--   işlem yetkisini değiştirme").
-- fis_iptal_toplu, fis_iptal_rez (toplu üstünden) ve uretim_sil (toplu üstünden) public.fis_iptal'i çağırır → aynı kural; toplu işlemde
-- tek fişin reddi bütün işlemi geri alır (hepsi ya da hiçbiri).
-- YANIT (937): iptalle eski hâline dönen çekin veri'si cari izni olmayana mg__cek_guvenli ile süzülür. 2. kat yüzünden cari görmeyen
-- kullanıcı artık çekli (mali) fişi iptal edemez; maske, kuralın dışında kalan bir yol için ikinci savunma olarak kalır.
-- Öteki iptal biçimli yollar fiş kapısından geçemez (fis_satir_koru / fis_baslik_koru): stk_fis_iptal, car_yaz 'iptal', kas_yaz
-- 'hareketIptal', stk_yaz — K12F F9'da ölçülür.
do $$ begin
  if to_regprocedure('public.fis_iptal__m7b1fk(jsonb)') is null and to_regprocedure('public.fis_iptal(jsonb)') is not null then
    alter function public.fis_iptal(jsonb) rename to fis_iptal__m7b1fk;
    revoke all on function public.fis_iptal__m7b1fk(jsonb) from public, anon, authenticated;
  end if;
end $$;

-- Fiş mali etkili mi (yukarıdaki SEÇİM). Kimlik yoksa false.
create or replace function public.mg_fis_mali_etkili(p_fis text)
returns boolean language sql stable security definer set search_path = public as $$
  select p_fis is not null and (exists (select 1 from public.car_hareket where fis_id = p_fis)
      or exists (select 1 from public.kas_hareket where fis_id = p_fis)
      or exists (select 1 from public.fis_cek_iz where fis_id = p_fis))
$$;
revoke all on function public.mg_fis_mali_etkili(text) from public, anon, authenticated;

create or replace function public.fis_iptal(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r jsonb; c boolean; a boolean; s boolean; v_id text;
  no text := nullif(btrim(coalesce(p ->> 'no', '')), '');
begin
  -- M7b1-fk sarmalayıcısı. 1) işlem yetkisi (özgün gövdedekiyle aynı; önce)
  perform public.stk_yetki(array['stok', 'fisler', 'siparis', 'uretim', 'cari', 'muhasebe'], 'silme');
  -- 2) mali etkili fiş → görme izni
  if public.mg__yazma_kapisi_acik() then
    c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
    select x into v_id
      from (select no as x union all select f.bagli_fis from public.stk_fis f where f.id = no and f.bagli_fis is not null) h
     where public.mg_fis_mali_etkili(x) and not public.mg_cari_satir_gorur(x, c, a, s)
     order by x limit 1;
    if v_id is not null then
      raise exception 'Bu fişin tutarını görme yetkiniz yok; mali etkili fiş iptal edilemez (%). Hiçbir şey değişmedi.', v_id
        using errcode = 'KR168';
    end if;
  end if;
  r := public.fis_iptal__m7b1fk(p);
  -- Yanıt maskesi (937; ikinci savunma)
  if exists (select 1 from public.mali_gizlilik where tablo = 'cari' and etkin) and auth.jwt() is not null
     and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and not public.gorebilir('cari')
     and jsonb_typeof(r -> 'cekler') = 'array' then
    r := jsonb_set(r, '{cekler}', coalesce((select jsonb_agg(case when jsonb_typeof(x -> 'veri') = 'object'
                                                              then jsonb_set(x, '{veri}', public.mg__nesne_suz(x -> 'veri', public.mg__cek_guvenli()))
                                                              else x end order by o)
                                              from jsonb_array_elements(r -> 'cekler') with ordinality t(x, o)), '[]'::jsonb));
  end if;
  return r;
end $$;
revoke all on function public.fis_iptal(jsonb) from public, anon;
grant execute on function public.fis_iptal(jsonb) to authenticated;

-- eski_cari_hareketleri: authenticated'ın doğrudan INSERT / UPDATE / DELETE hakkı var (istemci artık bu tabloyu kullanmıyor). Bayrak
-- açıkken SELECT kapalı ama kör PATCH tutarı / açıklamayı ezebilirdi (değer kaybı) — okuma kapatılmadan yazma korunur: görünmeyen satırda
-- (fiş no yoksa cari izni; varsa o fişin kuralı) GÜNCELLEME ve SİLME reddedilir. Yeni satır eklemek dokunulmaz (ekleyen değeri bilir).
create or replace function public.mg_eski_cari_koru()
returns trigger language plpgsql security definer set search_path = public as $$
declare c boolean; a boolean; s boolean;
begin
  if public.mg__yazma_kapisi_acik() then
    c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
    if not public.mg_cari_satir_gorur(old.fis_no, c, a, s) then
      raise exception 'Bu eski cari hareketinin tutarını görme yetkiniz yok; satır bu yoldan değiştirilemez / silinemez (%). Hiçbir şey değişmedi.', old.id
        using errcode = 'KR168';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
revoke all on function public.mg_eski_cari_koru() from public, anon, authenticated;
drop trigger if exists mg_eski_cari_koru on public.eski_cari_hareketleri;
create trigger mg_eski_cari_koru before update or delete on public.eski_cari_hareketleri for each row execute function public.mg_eski_cari_koru();

-- 7) GÜNLÜK — sınıflandırılamayan mali metin yetkisize tümden gizli ------------------------------------------------------------------
create or replace function public.gunluk_oku(p_sinir int default 300)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  a boolean;
  s boolean;
  c boolean;
  acik_kapsam text[] := array['oturum', 'tanimlar', 'modelhane', 'koli'];
begin
  -- M7b1-fk: cari izni yoksa yalnız envanterle "cari tutar taşımaz" sınıflanan kapsamların metni döner; öteki her kapsamda eylem
  -- "(ayrıntı gizli)", ayrinti null. (M7b1-cari'nin "ilk ':' sonrası kes" yöntemi kaldırıldı — güvence sayılmadı.) urunler (alış / satış)
  -- maskesi M7-0b1 ile aynı, açık kapsamlarda da uygulanır.
  perform public.mg__oturum_denetle();
  a := public.gorebilir('alis');
  s := public.gorebilir('satis');
  c := public.gorebilir('cari');
  return coalesce((select jsonb_agg(x order by x ->> 'zaman' desc) from (
    select case when c or g.kapsam = any (acik_kapsam) then y
                else jsonb_set(jsonb_set(y, '{eylem}', to_jsonb('(ayrıntı gizli)'::text)), '{ayrinti}', 'null'::jsonb) end as x
      from (select g0.*, case when a and s then to_jsonb(g0)
                else jsonb_set(jsonb_set(to_jsonb(g0), '{eylem}', to_jsonb(public.mg_gunluk_metni(g0.eylem, a, s))),
                               '{ayrinti}',
                               case when jsonb_typeof(g0.ayrinti -> 'degisiklikler') = 'string'
                                    then jsonb_set(g0.ayrinti, '{degisiklikler}', to_jsonb(public.mg_gunluk_metni(g0.ayrinti ->> 'degisiklikler', a, s)))
                                    else coalesce(g0.ayrinti, 'null'::jsonb) end) end y
              from public.gunluk g0
             order by g0.zaman desc
             limit greatest(least(coalesce(p_sinir, 300), 1000), 1)) g) q), '[]'::jsonb);
end $$;
revoke all on function public.gunluk_oku(int) from public, anon;
grant execute on function public.gunluk_oku(int) to authenticated;
