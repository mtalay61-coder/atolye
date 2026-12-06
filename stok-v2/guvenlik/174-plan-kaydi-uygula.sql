-- 174 — PLAN KAYDI TEK SUNUCU İŞLEMİ (6 Aralık). YEREL HAZIRLIK — canlıya kurulum AYRI ONAY.
-- Kullanıcı: "Emir, sipariş kalem bağı ve rezervasyon birlikte yazılsın; biri reddedilirse hiçbiri yazılmasın. Yanıt kaybında aynı istek
-- çift emir oluşturmasın. İki cihaz aynı miktarı eşzamanlı planlayamasın. Kısmi planlama ve plan iptali/geri alma birlikte tutarlı olsun.
-- Gerekli sunucu paketi yoksa işlem açık nedenle dursun; sessizce eski parçalı yola dönmesin."
--
-- NEDEN: 1.744.193'e kadar Tedarik Planlama'dan üretim açmak ÜÇ AYRI istek (078 planlaUretim): üretim listesi (uretim), stok
-- rezervasyonları (stok_rezervasyonlari), sipariş kalemleri (siparis_kalemleri, planlama bağı + kısmi bölme). Arada sekme kapanırsa ya da biri
-- reddedilirse sunucuda bağsız emir, emirsiz bağ ya da rezervasyonsuz emir kalıyordu. Numarayı da istemci veriyordu (yerel listenin en
-- büyüğü + 1): iki cihaz aynı anda aynı numarayı üretebiliyor, aynı kalemi ikisi birden planlayabiliyordu (kalem kilidi yok). Plan geri alma
-- (üretim silme, 076) da uretim_sil'den SONRA kalem bağını ve rezervasyonları ayrı isteklerle yazıyordu; bağı temizlemeyen eski yolda silinmiş
-- üretimin rezervasyonu kalıyordu.
--
-- İKİ İŞLEV, İKİSİ DE TEK İŞLEM (ya hepsi ya hiçbiri):
--   uretim_planla(p)        — emir(ler) + kalem bağı / kısmi bölme + hammadde rezervasyonları; numarayı SUNUCU verir.
--   uretim_plan_geri_al(p)  — uretim_sil (fiş iptali + üretim silme) + kalem bağı temizliği / birleştirme + o emrin bütün rezervasyonları.
-- Her ikisi fis_kes desenini izler: istek kimliği zorunlu (yoksa HİÇBİR ŞEY yazmadan 22023 — yoklama yanıtı), aynı istek ikinci kez gelirse
-- ilk sonucu döner (pln_istek), kilitler İLK YAZMADAN ÖNCE ve sabit sırayla alınır (fis-defteri.sql "KİLİT SIRASI": istek → sipariş
-- (danışma kilidi fis_siparis_iptal + satır) → kalemler kimlik sırasıyla (fis_kalem_kilitle) → yazmalar).
--
-- BAYAT EKRAN / İKİ CİHAZ: istemci dokunduğu her kalemin ÖNCEKİ hâlini gönderir (kalemOnce: miktar, karşılanan, planlama referansı). Kalem
-- kilidi altında sunucudaki hâl farklıysa (başka cihaz aynı kalemi planlamış, teslim yazmış, miktarı değiştirmiş) → KR131, hiçbir şey yazılmaz.
-- İkinci cihaz aynı kalemi bekler, ilk işlem bitince bağı dolu görür ve reddedilir: aynı miktar iki kez planlanamaz.
--
-- RET KODLARI (yeni aralık KR130–KR134; KR120–KR126 başka pakette kullanılıyor):
--   KR130 sipariş / kalem yok (silinmiş)              KR131 kalem başka cihazda değişmiş / planlanmış (yenileyip yeniden deneyin)
--   KR132 yük tutarsız (istemci hatası; miktar korunumu, yer tutucu, sipariş bağı)
--   KR133 geri alınacak üretim bulunamadı / numarası bilinmiyor     KR134 üretim numarası çakıştı (eski istemci aynı anda numara verdi)
--   KR006 iptal edilmiş sipariş (fis_kes ile aynı kod).
--
-- ÖNKOŞUL: fis-defteri.sql (alt_yaz, fis_kalem_kilitle, fis_alt_karsilanansiz, uretim_sil) kurulu. Yoksa hiçbir şey değiştirmeden durur.
-- KURULUM SIRASI (6 Aralık, kapanış ölçümüyle düzeltildi, 168 §6): eski istemci (≤ 1.744.193 / geri dönüş 1.744.198) bu işlevleri çağırmaz ve
-- kilit / önceki hâl denetimi olmadan emri ve kalem bağını AYRI isteklerle yazar; bu paket onu durdurmaz. Yeni istemcinin koruması eski
-- istemcinin yazmasına karşı GEÇERLİ DEĞİL (ölçüldü: bayat eski cihaz yeni emrin kalem bağını başka emre çevirip fazla üretim bıraktı).
-- Bu yüzden bu dosya ve 1.744.197 AYNI bakım penceresinde, planlama durdurulmuşken kurulur; bütün cihazlar 197'ye geçene dek planlama
-- yapılmaz. 1.744.197 sunucuda bu işlevleri bulamazsa planlama / geri alma YAPMAZ, açık iletiyle durur (eski parçalı yola dönmez).
-- Tekrar çalıştırılabilir. Geri alma: 174-plan-kaydi-geri-al.sql. Veri DEĞİŞMEZ (geçmiş kayıtlar düzeltilmez).
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok, başka yerde dolar işareti yok.
begin;

do $$ begin
  if to_regprocedure('public.alt_yaz(jsonb)') is null or to_regprocedure('public.fis_kalem_kilitle(text[])') is null
     or to_regprocedure('public.fis_alt_karsilanansiz(jsonb)') is null or to_regprocedure('public.uretim_sil(jsonb)') is null
     or to_regprocedure('public.stk_yetki(text[],text)') is null then
    raise exception '174: fiş defteri (fis-defteri.sql: alt_yaz, fis_kalem_kilitle, uretim_sil) kurulu değil — hiçbir şey değiştirilmedi.';
  end if;
end $$;

-- İSTEK DEFTERİ: aynı istek kimliğiyle gelen ikinci çağrı (yanıtı yolda kaybolmuş ilk çağrının yeniden gönderimi) ilk sonucu alır.
-- Yalnız bu dosyanın işlevleri (security definer) okur / yazar; istemciye kapalı.
create table if not exists public.pln_istek (
  istek text primary key,
  islem text not null,
  sonuc jsonb not null,
  olusturma timestamptz not null default now()
);
-- YÜK ÖZETİ (bağımsız inceleme bulgu 10): aynı istek kimliği FARKLI yükle gelirse ilk sonuç dönmez, ret (KR132) — eski numaralar yeni plana
-- uygulanıp ekranda sunucuda olmayan emir görünmesin. Yeniden gönderim gövdesi aynıdır (istemci aynı gövdeyi yollar).
alter table public.pln_istek add column if not exists ozet text;
alter table public.pln_istek enable row level security;
revoke all on public.pln_istek from public, anon, authenticated;

-- YALNIZ EKLEME (saf yardımcı): satırları kimlik sırasıyla ekler; YALNIZ var olan sütunlar (alt_yaz ile aynı kural — tanınmayan alan
-- reddedilir, sessizce düşürülmez). Üzerine yazma yok: aynı kimlik varsa yük tutarsızdır (yeni emir yeni kimlik taşır).
create or replace function public.pln_satir_ekle(p_tablo text, p_satirlar jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare
  v jsonb;
  sutunlar text;
  n int := 0;
begin
  if p_tablo not in ('uretim', 'stok_rezervasyonlari') then
    raise exception 'Bu tablo pln_satir_ekle ile yazılamaz: %', p_tablo using errcode = '42501';
  end if;
  for v in select x from jsonb_array_elements(public.stk_dizi(p_satirlar)) x order by x ->> 'id' loop
    if coalesce(v ->> 'id', '') = '' then
      raise exception 'KR132: % satırında kimlik yok — hiçbir kayıt değişmedi', p_tablo using errcode = 'KR132';
    end if;
    if exists (select 1 from jsonb_object_keys(v) a where not exists (select 1 from information_schema.columns c
                where c.table_schema = 'public' and c.table_name = p_tablo and c.column_name = a)) then
      raise exception 'KR132: % satırında tanınmayan alan var — hiçbir kayıt değişmedi', p_tablo using errcode = 'KR132';
    end if;
    select string_agg(quote_ident(c.column_name), ', ' order by c.ordinal_position) into sutunlar
      from information_schema.columns c
     where c.table_schema = 'public' and c.table_name = p_tablo and c.column_name in (select jsonb_object_keys(v));
    execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, %L::jsonb)',
      p_tablo, sutunlar, sutunlar, p_tablo, v::text);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.pln_satir_ekle(text, jsonb) from public, anon, authenticated;

-- KALEM ÖNCEKİ HÂL DENETİMİ (kilit ALTINDA çağrılır): p_once = [{ id, miktar, karsilanan, referansNo }]. Sunucudaki hâl farklıysa KR131,
-- kalem yoksa KR130. referansNo: kalemin planlama bağı (tip fark etmez) — null = bağsız.
create or replace function public.pln_kalem_once_denetle(p_once jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  r record;
begin
  for r in select x ->> 'id' as id, x -> 'miktar' as m, x -> 'karsilanan' as kr, nullif(btrim(coalesce(x ->> 'referansNo', '')), '') as ref,
                  k.id as kid, k.miktar, k.karsilanan, nullif(btrim(coalesce(case when jsonb_typeof(k.planlama) = 'object' then k.planlama ->> 'referansNo' end, '')), '') as kref
             from jsonb_array_elements(public.stk_dizi(p_once)) x
             left join public.siparis_kalemleri k on k.id::text = x ->> 'id'
            order by x ->> 'id' loop
    if r.kid is null then
      raise exception 'KR130: Sipariş kalemi bulunamadı (kalem %) — başka cihazda silinmiş olabilir; siparişi yenileyip yeniden deneyin. Hiçbir kayıt değişmedi', r.id
        using errcode = 'KR130';
    end if;
    if r.kref is distinct from r.ref then
      raise exception 'KR131: Kalemin planlaması başka cihazda değişmiş (kalem %: bu ekranda %, sunucuda %) — siparişi yenileyip yeniden deneyin. Hiçbir kayıt değişmedi',
        r.id, coalesce(r.ref, 'planlanmamış'), coalesce(r.kref, 'planlanmamış') using errcode = 'KR131';
    end if;
    if jsonb_typeof(r.m) <> 'number' or r.miktar <> (r.m #>> '{}')::numeric
       or coalesce(r.karsilanan, 0) <> coalesce((case when jsonb_typeof(r.kr) = 'number' then r.kr #>> '{}' end)::numeric, 0) then
      raise exception 'KR131: Kalemin miktarı / teslim edileni başka cihazda değişmiş (kalem %: bu ekranda % / %, sunucuda % / %) — siparişi yenileyip yeniden deneyin. Hiçbir kayıt değişmedi',
        r.id, r.m, coalesce(r.kr, '0'::jsonb), r.miktar, coalesce(r.karsilanan, 0) using errcode = 'KR131';
    end if;
  end loop;
end $$;
revoke all on function public.pln_kalem_once_denetle(jsonb) from public, anon, authenticated;

-- SİPARİŞ KİLİTLERİ (fis_kes ile aynı anahtar ve sıra): danışma kilidi (sipariş iptali / teslim ile sıraya girer) + satır FOR SHARE (başlık
-- düzenlemesiyle sıraya girer; yeni bağ hedefi siparis_canli_bag_koru'nun da istediği kilit — İLK YAZMADAN ÖNCE alınır). İptal → KR006.
create or replace function public.pln_siparis_kilitle(p_idler text[]) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_sid text;
  v_eksik text;
begin
  foreach v_sid in array (select coalesce(array_agg(distinct x order by x), '{}'::text[]) from unnest(coalesce(p_idler, '{}'::text[])) x where coalesce(x, '') <> '') loop
    perform pg_advisory_xact_lock(hashtextextended('fis_siparis_iptal:' || v_sid, 0));
  end loop;
  perform 1 from public.siparisler s where s.id::text = any(p_idler) order by s.id for share;
  select string_agg(s.id::text, ', ' order by s.id) into v_eksik from public.siparisler s where s.id::text = any(p_idler) and s.durum = 'İptal';
  if v_eksik is not null then
    raise exception 'İptal edilmiş siparişe üretim planlanamaz / planı değiştirilemez (sipariş %) — siparişi yenileyin. Hiçbir kayıt değişmedi', v_eksik using errcode = 'KR006';
  end if;
end $$;
revoke all on function public.pln_siparis_kilitle(text[]) from public, anon, authenticated;

-- ÜRETİM PLANLA — p = {
--   istek, siparisId, noTaban (istemcinin gördüğü en büyük numara, çöp dahil — yalnız alt sınır),
--   kalemOnce:      [{ id, miktar, karsilanan, referansNo:null }]  — planlanan kalemlerin ÖNCEKİ hâli,
--   kalemSatirlari: [siparis_kalemleri satırı]  — planlanan kalemlerin yeni hâli (planlama {tip:'Üretim', referansNo:'«URTn»'}) + kısmi
--                   planlamada bölünen YENİ kalem (planlama null). Var olan kalemde YALNIZ miktar + planlama yazılır,
--   kalemKaynak:    { yeniKalemId: kaynakKalemId } — bölünen yeni kalem, plan dışı alanlarını kaynağın SUNUCUDAKİ hâlinden alır,
--   uretim:         [uretim satırı]  — siparis_no / takip_kodu '«URTn»', rezervasyon_siparis_id = siparisId,
--   rezervasyonlar: [stok_rezervasyonlari satırı]  — uretim_no '«URTn»', siparis_id = siparisId }
-- Döner: { zatenVar, numaralar: {'«URT1»': '10007', …}, uretimIdler, kalemler: [{id, karsilanan}] }.
create or replace function public.uretim_planla(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_istek text := nullif(btrim(coalesce(p ->> 'istek', '')), '');
  v_sid text := nullif(btrim(coalesce(p ->> 'siparisId', '')), '');
  v_once jsonb := public.stk_dizi(p -> 'kalemOnce');
  v_uretim jsonb := public.stk_dizi(p -> 'uretim');
  v_kalem jsonb := public.stk_dizi(p -> 'kalemSatirlari');
  v_rez jsonb := public.stk_dizi(p -> 'rezervasyonlar');
  v_kaynak jsonb := case when jsonb_typeof(p -> 'kalemKaynak') = 'object' then p -> 'kalemKaynak' else '{}'::jsonb end;
  v_kalem_yaz jsonb;
  v_onceki jsonb;
  v_onceki_ozet text;
  v_ozet text := md5((p - 'istemci')::text);
  v_yerler text[];
  v_once_idler text[];
  v_kalem_idler text[];
  v_siparisler text[];
  v_hata text;
  v_no bigint;
  v_aday bigint;
  v_yer text;
  v_harita jsonb := '{}'::jsonb;
  v_metin text;
  v_yeni jsonb;
  v_sonuc jsonb;
begin
  if v_istek is null then
    raise exception 'İstek kimliği yok (yeniden gönderimde çift üretim emri olmasın diye zorunlu) — hiçbir kayıt değişmedi' using errcode = '22023';
  end if;
  -- KİLİT SIRASI 1 — aynı istek eşzamanlı: ikincisi birinciyi bekler, sonra onun sonucunu alır.
  -- Yetki önce (bulgu 10: kayıtlı sonuç yetkisiz çağırana dönmesin).
  perform public.stk_yetki(array['uretim'], 'kaydetme');
  perform public.stk_yetki(array['siparis'], 'kaydetme');
  perform pg_advisory_xact_lock(hashtext('uretim_planla:' || v_istek));
  select sonuc, ozet into v_onceki, v_onceki_ozet from public.pln_istek where istek = v_istek;
  if found then
    if v_onceki_ozet is distinct from v_ozet then
      raise exception 'KR132: Aynı istek kimliği farklı içerikle gönderildi — hiçbir kayıt değişmedi' using errcode = 'KR132';
    end if;
    return v_onceki || jsonb_build_object('zatenVar', true);
  end if;
  if v_sid is null then raise exception 'Sipariş kimliği yok — hiçbir kayıt değişmedi' using errcode = '22023'; end if;
  if jsonb_array_length(v_uretim) = 0 or jsonb_array_length(v_once) = 0 then
    raise exception 'Planlanacak üretim / kalem yok — hiçbir kayıt değişmedi' using errcode = '22023';
  end if;

  -- YÜK DENETİMİ (yazmadan önce): istemci hatası sessizce yazılmaz.
  select coalesce(array_agg(x ->> 'siparis_no' order by x ->> 'siparis_no'), '{}'::text[]) into v_yerler from jsonb_array_elements(v_uretim) x;
  select string_agg(coalesce(x ->> 'id', '?'), ', ') into v_hata from jsonb_array_elements(v_uretim) x
   where coalesce(x ->> 'id', '') = '' or coalesce(x ->> 'siparis_no', '') !~ '\A«URT[0-9]{1,4}»\Z'
      or coalesce(x ->> 'rezervasyon_siparis_id', '') <> v_sid
      or (x ? 'takip_kodu' and x ->> 'takip_kodu' is distinct from x ->> 'siparis_no');
  if v_hata is not null or cardinality(v_yerler) <> (select count(distinct y) from unnest(v_yerler) y) then
    raise exception 'KR132: Üretim satırı tutarsız (%) — numara yer tutucusu / sipariş bağı beklenen biçimde değil. Hiçbir kayıt değişmedi', coalesce(v_hata, 'aynı yer tutucu iki kez')
      using errcode = 'KR132';
  end if;
  select coalesce(array_agg(distinct x ->> 'id' order by x ->> 'id'), '{}'::text[]) into v_once_idler from jsonb_array_elements(v_once) x;
  select coalesce(array_agg(distinct x ->> 'id' order by x ->> 'id'), '{}'::text[]) into v_kalem_idler from jsonb_array_elements(v_kalem) x;
  if exists (select 1 from jsonb_array_elements(v_once) x where nullif(btrim(coalesce(x ->> 'referansNo', '')), '') is not null)
     or exists (select 1 from unnest(v_once_idler) i where not i = any(v_kalem_idler))
     or exists (select 1 from jsonb_array_elements(v_kalem) x where coalesce(x ->> 'id', '') = '' or coalesce(x ->> 'siparis_id', '') <> v_sid)
     or cardinality(v_kalem_idler) <> jsonb_array_length(v_kalem)
     -- bulgu 1: aynı kalemin önceki hâli iki kez gelirse korunum / adet iki kez sayılırdı (sipariş miktarı şişer).
     or cardinality(v_once_idler) <> jsonb_array_length(v_once)
     -- bulgu 2: sıfır / eksi / sayı olmayan miktarla korunum atlatılamasın (−5'lik kalem, siparişten büyük emir).
     or exists (select 1 from jsonb_array_elements(v_kalem) x where jsonb_typeof(x -> 'miktar') is distinct from 'number' or (x ->> 'miktar')::numeric <= 0) then
    raise exception 'KR132: Kalem satırları tutarsız — planlanan kalem önceden bağsız olmalı, her kalem bu siparişin, tek kez ve sıfırdan büyük miktarla gönderilmeli. Hiçbir kayıt değişmedi'
      using errcode = 'KR132';
  end if;
  -- Bağ yalnız bu yükün yer tutucularına, tipi Üretim; yeni (bölünen) kalem bağsız.
  select string_agg(x ->> 'id', ', ') into v_hata from jsonb_array_elements(v_kalem) x
   where (jsonb_typeof(x -> 'planlama') = 'object' and (x -> 'planlama' ->> 'tip' is distinct from 'Üretim' or not (x -> 'planlama' ->> 'referansNo') = any(v_yerler)))
      or (jsonb_typeof(x -> 'planlama') is distinct from 'object' and (x ->> 'id') = any(v_once_idler))
      or (jsonb_typeof(x -> 'planlama') = 'object' and not (x ->> 'id') = any(v_once_idler));
  if v_hata is not null then
    raise exception 'KR132: Kalem planlama bağı tutarsız (kalem %) — hiçbir kayıt değişmedi', v_hata using errcode = 'KR132';
  end if;
  -- BÖLÜNEN YENİ KALEMİN KAYNAĞI (kapanış — bayat ekran): yeni kalemin plan dışı alanları (fiyat, para birimi, ad, not …) istemcinin ekranından
  -- değil, kaynak kalemin SUNUCUDAKİ güncel hâlinden kurulur. Kaynak, bu yükün planlanan (önceki hâli gönderilen) kalemlerinden biri olmalı;
  -- her yeni kalemin tam bir kaynağı var, kaynak eşlemesinde yeni olmayan kalem yok.
  if exists (select 1 from jsonb_array_elements(v_kalem) x
              where not (x ->> 'id') = any(v_once_idler) and not coalesce(v_kaynak ->> (x ->> 'id'), '') = any(v_once_idler))
     or exists (select 1 from jsonb_object_keys(v_kaynak) a where a = any(v_once_idler) or not a = any(v_kalem_idler)) then
    raise exception 'KR132: Bölünen kalemin kaynağı bildirilmemiş ya da bu planın kalemi değil — hiçbir kayıt değişmedi' using errcode = 'KR132';
  end if;
  select string_agg(coalesce(x ->> 'id', '?'), ', ') into v_hata from jsonb_array_elements(v_rez) x
   where coalesce(x ->> 'id', '') = '' or coalesce(x ->> 'siparis_id', '') <> v_sid or not coalesce(x ->> 'uretim_no', '') = any(v_yerler);
  if v_hata is not null then
    raise exception 'KR132: Rezervasyon satırı tutarsız (%) — hiçbir kayıt değişmedi', v_hata using errcode = 'KR132';
  end if;
  -- MİKTAR KORUNUMU: bölme miktar yaratmaz / yok etmez — yeni satırların toplamı önceki toplamla aynı (6 hane: istemcinin kayıt hassasiyeti,
  -- 2,5 − 1,2 gibi ondalık bölmede kayan nokta artığı yanlış ret üretmesin).
  if (select round(coalesce(sum((x ->> 'miktar')::numeric), 0), 6) from jsonb_array_elements(v_kalem) x)
     <> (select round(coalesce(sum((x ->> 'miktar')::numeric), 0), 6) from jsonb_array_elements(v_once) x) then
    raise exception 'KR132: Kısmi planlamada kalem miktarı korunmuyor (önce %, sonra %) — hiçbir kayıt değişmedi',
      (select round(coalesce(sum((x ->> 'miktar')::numeric), 0), 6) from jsonb_array_elements(v_once) x),
      (select round(coalesce(sum((x ->> 'miktar')::numeric), 0), 6) from jsonb_array_elements(v_kalem) x) using errcode = 'KR132';
  end if;
  -- EMİR ADEDİ = bağlanan kalemlerin planlanan miktarı (miktar − önceki teslim).
  select string_agg(u ->> 'siparis_no', ', ') into v_hata from jsonb_array_elements(v_uretim) u
   where round(coalesce((u ->> 'adet')::numeric, 0), 6) <> (select round(coalesce(sum((x ->> 'miktar')::numeric - coalesce((o ->> 'karsilanan')::numeric, 0)), 0), 6)
       from jsonb_array_elements(v_kalem) x join jsonb_array_elements(v_once) o on o ->> 'id' = x ->> 'id'
      where x -> 'planlama' ->> 'referansNo' = u ->> 'siparis_no');
  if v_hata is not null then
    raise exception 'KR132: Üretim adedi bağlanan kalemlerle uyuşmuyor (%) — hiçbir kayıt değişmedi', v_hata using errcode = 'KR132';
  end if;
  if exists (select 1 from public.uretim u where u.id::text in (select x ->> 'id' from jsonb_array_elements(v_uretim) x))
     or exists (select 1 from public.stok_rezervasyonlari r where r.id::text in (select x ->> 'id' from jsonb_array_elements(v_rez) x))
     or exists (select 1 from public.siparis_kalemleri k where k.id::text = any(v_kalem_idler) and not k.id::text = any(v_once_idler)) then
    raise exception 'KR132: Yeni kayıt kimliği zaten var — hiçbir kayıt değişmedi' using errcode = 'KR132';
  end if;

  -- KİLİT SIRASI 2 — sipariş(ler): bu sipariş + kalemlerin siparişi + yeni kalem satırının bağ hedefleri (rezervasyonlar).
  select coalesce(array_agg(distinct s order by s), '{}'::text[]) into v_siparisler from (
    select v_sid as s
    union all select k.siparis_id::text from public.siparis_kalemleri k where k.id::text = any(v_once_idler)
    union all select unnest(public.siparis_bag_hedefleri('siparis_kalemleri', x)) from jsonb_array_elements(v_kalem) x) q
   where coalesce(s, '') <> '';
  perform public.pln_siparis_kilitle(v_siparisler);
  if not exists (select 1 from public.siparisler s where s.id::text = v_sid) then
    raise exception 'KR130: Sipariş bulunamadı (sipariş %) — silinmiş olabilir. Hiçbir kayıt değişmedi', v_sid using errcode = 'KR130';
  end if;
  -- KİLİT SIRASI 3 — kalemler kimlik sırasıyla; ÖNCEKİ HÂL kilit altında denetlenir (iki cihaz / bayat ekran → KR131).
  perform public.fis_kalem_kilitle(v_once_idler);
  if exists (select 1 from public.siparis_kalemleri k where k.id::text = any(v_once_idler) and k.siparis_id::text <> v_sid) then
    raise exception 'KR132: Kalem bu siparişin değil — hiçbir kayıt değişmedi' using errcode = 'KR132';
  end if;
  perform public.pln_kalem_once_denetle(v_once);
  -- bulgu 2: emir, bağlandığı kalemlerin ürün ve rengini taşır (başka modelin emrine bağ kurulmasın) — kilit altında, SUNUCUDAKİ satıra göre.
  select string_agg(x ->> 'id', ', ') into v_hata from jsonb_array_elements(v_kalem) x
    join public.siparis_kalemleri k on k.id::text = x ->> 'id'
    join jsonb_array_elements(v_uretim) u on u ->> 'siparis_no' = x -> 'planlama' ->> 'referansNo'
   where jsonb_typeof(x -> 'planlama') = 'object'
     and (k.urun_id::text is distinct from (u ->> 'urun_id') or coalesce(k.renk, '') is distinct from coalesce(u ->> 'renk', ''));
  if v_hata is not null then
    raise exception 'KR132: Kalem ile bağlandığı emrin ürün / rengi farklı (kalem %) — hiçbir kayıt değişmedi', v_hata using errcode = 'KR132';
  end if;
  -- YALNIZ PLAN ALANLARI (kapanış — bayat ekran). Kullanıcı (6 Aralık): "Planlama işlevi yalnız değiştirmesi gereken alanları yazsın; başka
  -- cihazın notunu, fiyatını ve diğer güncel alanlarını korusun. Çakışmada sessizce ezmek yerine açık ret versin."
  -- ÖLÇÜLEN (sonuc-plan-kaydi-sina-ONCE-bayat.txt, B1/B2): istemci kalemin TAM satırını (035 `cikar`) bayat ekrandan gönderiyor, alt_yaz hepsini
  -- yazıyordu — B'nin az önce yazdığı fiyat / para birimi / ad / not A'nın eski değerleriyle eziliyordu. Şimdi: var olan kalemde yalnız miktar
  -- ve planlama bağı yazılır (ikisi de yukarıda kilit altında önceki hâlle karşılaştırıldı — farklıysa KR131, açık ret); bölünen yeni kalem
  -- kaynağın sunucudaki satırının kopyasıdır, yalnız kimlik / miktar / sıra yükten, bağ boş, karşılanan yazılmaz (tek yazarı fiş defteri).
  select coalesce(jsonb_agg(case when (x ->> 'id') = any(v_once_idler)
           then jsonb_build_object('id', x -> 'id', 'siparis_id', v_sid, 'miktar', x -> 'miktar', 'planlama', x -> 'planlama')
           else (to_jsonb(k) - 'id' - 'karsilanan' - 'planlama' - 'miktar' - 'sira')
                || jsonb_build_object('id', x -> 'id', 'siparis_id', v_sid, 'miktar', x -> 'miktar', 'planlama', null,
                                      'sira', coalesce(x -> 'sira', to_jsonb(k.sira))) end order by x ->> 'id'), '[]'::jsonb)
    into v_kalem_yaz
    from jsonb_array_elements(v_kalem) x
    left join public.siparis_kalemleri k on not (x ->> 'id') = any(v_once_idler) and k.id::text = v_kaynak ->> (x ->> 'id');

  -- KİLİT SIRASI 4 — NUMARA: tek yazar. Alt sınır: istemcinin gördüğü (çöp dahil), sunucudaki en büyük, çöpteki ve silinen arşivindeki.
  perform pg_advisory_xact_lock(hashtext('uretim_no_ver'));
  -- noTaban en çok 12 hane (bulgu 11: 15 haneli taban 16 haneli numara üretir, aşağıdaki 15 hane süzgeci onu görmez → hep KR134).
  v_no := case when coalesce(p ->> 'noTaban', '') ~ '\A[0-9]{1,12}\Z' then (p ->> 'noTaban')::bigint else 0 end;
  select coalesce(max(u.siparis_no::bigint), 0) into v_aday from public.uretim u where u.siparis_no ~ '\A[0-9]{1,15}\Z';
  v_no := greatest(v_no, v_aday);
  if to_regclass('public.cop') is not null then
    execute 'select coalesce(max((veri ->> ''siparisNo'')::bigint), 0) from public.cop where tur = ''uretim'' and veri ->> ''siparisNo'' ~ ''\A[0-9]{1,15}\Z''' into v_aday;
    v_no := greatest(v_no, v_aday);
  end if;
  if to_regclass('public.silinen_arsiv') is not null then
    execute 'select coalesce(max((veri ->> ''siparis_no'')::bigint), 0) from public.silinen_arsiv where tablo = ''uretim'' and veri ->> ''siparis_no'' ~ ''\A[0-9]{1,15}\Z''' into v_aday;
    v_no := greatest(v_no, v_aday);
  end if;
  for v_yer in select y from unnest(v_yerler) y order by substring(y from '[0-9]+')::int loop
    v_no := v_no + 1;
    v_harita := v_harita || jsonb_build_object(v_yer, v_no::text);
  end loop;
  v_metin := jsonb_build_object('u', v_uretim, 'k', v_kalem_yaz, 'r', v_rez)::text;
  for v_yer in select key from jsonb_each_text(v_harita) loop
    v_metin := replace(v_metin, v_yer, v_harita ->> v_yer);
  end loop;
  v_yeni := v_metin::jsonb;

  -- YAZMALAR (ilk yazmayla 'tekil'; buradan sonra yeni satır kilidi alınmaz — hepsi yukarıda alındı).
  begin
    perform public.pln_satir_ekle('uretim', v_yeni -> 'u');
  exception when unique_violation then
    raise exception 'KR134: Üretim numarası başka bir kayıtla çakıştı (eski sürümde bir cihaz aynı anda üretim açmış olabilir) — yeniden deneyin. Hiçbir kayıt değişmedi'
      using errcode = 'KR134';
  end;
  -- Kalem: yalnız plan alanları (yukarıda v_kalem_yaz) + bölünen yeni kalem; karşılanan ÇIKAR (tek yazarı fiş defteri).
  perform public.alt_yaz(public.fis_alt_karsilanansiz(jsonb_build_object('siparis_kalemleri', jsonb_build_object('satirlar', v_yeni -> 'k'))));
  if jsonb_array_length(v_yeni -> 'r') > 0 then
    perform public.pln_satir_ekle('stok_rezervasyonlari', v_yeni -> 'r');
  end if;

  v_sonuc := jsonb_build_object('zatenVar', false, 'numaralar', v_harita,
    'uretimIdler', (select coalesce(jsonb_agg(x -> 'id' order by x ->> 'id'), '[]'::jsonb) from jsonb_array_elements(v_uretim) x),
    'kalemler', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'karsilanan', k.karsilanan) order by k.id), '[]'::jsonb)
                   from public.siparis_kalemleri k where k.id::text = any(v_kalem_idler)));
  insert into public.pln_istek (istek, islem, sonuc, ozet) values (v_istek, 'uretim_planla', v_sonuc, v_ozet);
  return v_sonuc;
end $$;
revoke all on function public.uretim_planla(jsonb) from public, anon;
grant execute on function public.uretim_planla(jsonb) to authenticated;

-- PLAN GERİ AL (üretim silme) — p = {
--   istek, id (üretim kimliği), uretimNo (istemcinin bildiği numara — üretim sunucuda zaten yoksa bağ temizliği bununla),
--   sebep, stokIdler, cariIdler (uretim_sil'e aynen: bu ekranda görünen hareketler),
--   kalemOnce:      [{ id, miktar, karsilanan, referansNo }] — değişecek / silinecek bütün kalemlerin ÖNCEKİ hâli,
--   kalemSatirlari: [siparis_kalemleri satırı] — kalanların yeni hâli (bağ temizlenmiş, birleştirilmiş), kalemSil: [kimlik] — birleştirmede düşen }
-- Bu üretime bağlı ve bu ekranda görünmeyen bir kalem varsa KR131 (başka cihaz bağ kurmuş). Üretimin BÜTÜN rezervasyonları silinir (silinmiş
-- emrin hammadde talebi anlamsızdır; eskiden yalnız ekrandaki liste temizleniyordu). Döner: uretim_sil sonucu + { rezSilinen, kalemler }.
create or replace function public.uretim_plan_geri_al(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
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
     or exists (select 1 from jsonb_array_elements(v_kalem) x where jsonb_typeof(x -> 'planlama') = 'object' and x -> 'planlama' ->> 'referansNo' = v_no)
     or exists (select 1 from jsonb_array_elements(v_kalem) x where jsonb_typeof(x -> 'miktar') is distinct from 'number' or (x ->> 'miktar')::numeric <= 0) then
    raise exception 'KR132: Plan geri alma yükü tutarsız (kalem listesi / bağ) — hiçbir kayıt değişmedi' using errcode = 'KR132';
  end if;
  if (select round(coalesce(sum((x ->> 'miktar')::numeric), 0), 6) from jsonb_array_elements(v_kalem) x)
     <> (select round(coalesce(sum((x ->> 'miktar')::numeric), 0), 6) from jsonb_array_elements(v_once) x) then
    raise exception 'KR132: Birleştirmede kalem miktarı korunmuyor — hiçbir kayıt değişmedi' using errcode = 'KR132';
  end if;

  -- KİLİT SIRASI 2 — siparişler: kalemlerin, bu üretime bağlı kalemlerin, üretimin talep eden siparişinin ve rezervasyonların siparişi.
  select coalesce(array_agg(distinct s order by s), '{}'::text[]) into v_siparisler from (
    select k.siparis_id::text as s from public.siparis_kalemleri k
     where k.id::text = any(v_once_idler) or (jsonb_typeof(k.planlama) = 'object' and k.planlama ->> 'tip' = 'Üretim' and k.planlama ->> 'referansNo' = v_no)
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
     where jsonb_typeof(k.planlama) = 'object' and k.planlama ->> 'tip' = 'Üretim' and k.planlama ->> 'referansNo' = v_no
    union select coalesce(h.kalem_id, h.gecmis_kalem_id)::text from public.stk_hareket h
     where h.fis_id in (select h2.fis_id from public.stk_hareket h2 where h2.uretim_id = v_id and not h2.iptal
                        union select f.id from public.stk_fis f where f.uretim_id = v_id and not f.iptal)
       and coalesce(h.kalem_id, h.gecmis_kalem_id) is not null) q;
  perform public.fis_kalem_kilitle(v_idler);
  perform public.pln_kalem_once_denetle(v_once);
  -- bulgu 4 (kilit altında, sunucudaki satıra göre): kalem siparişini değiştirmez; miktar SİPARİŞ BAŞINA korunur (siparişler arası taşınmaz);
  -- kalan bağ ya boşalır ya önceki bağıyla aynı kalır (geri alma başka üretime bağ kurmaz).
  if exists (select 1 from jsonb_array_elements(v_kalem) x join public.siparis_kalemleri k on k.id::text = x ->> 'id'
              where coalesce(x ->> 'siparis_id', '') <> k.siparis_id::text
                 or (jsonb_typeof(x -> 'planlama') = 'object' and nullif(x -> 'planlama' ->> 'referansNo', '') is not null
                     and (x -> 'planlama' ->> 'referansNo') is distinct from (case when jsonb_typeof(k.planlama) = 'object' then k.planlama ->> 'referansNo' end)))
     or exists (
       select 1 from (
         select k.siparis_id::text sid, round(sum((o ->> 'miktar')::numeric), 6) once_t, 0::numeric sonra_t
           from jsonb_array_elements(v_once) o join public.siparis_kalemleri k on k.id::text = o ->> 'id' group by k.siparis_id
         union all
         select k.siparis_id::text, 0, round(sum((x ->> 'miktar')::numeric), 6)
           from jsonb_array_elements(v_kalem) x join public.siparis_kalemleri k on k.id::text = x ->> 'id' group by k.siparis_id) t
       group by sid having sum(once_t) <> sum(sonra_t)) then
    raise exception 'KR132: Plan geri alma yükü kalemleri siparişler arasında taşıyor ya da başka bir üretime bağlıyor — hiçbir kayıt değişmedi' using errcode = 'KR132';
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
   where jsonb_typeof(k.planlama) = 'object' and k.planlama ->> 'tip' = 'Üretim' and k.planlama ->> 'referansNo' = v_no and not k.id::text = any(v_once_idler);
  if v_hata is not null then
    raise exception 'KR131: Üretim % için bu ekranda görünmeyen bağlı kalem var (kalem %) — siparişi yenileyip yeniden deneyin. Hiçbir kayıt değişmedi', v_no, v_hata
      using errcode = 'KR131';
  end if;
  -- Rezervasyonlar (bu üretimin hepsi), kimlik sırasıyla, ilk yazmadan önce.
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
              where jsonb_typeof(k.planlama) = 'object' and k.planlama ->> 'tip' = 'Üretim' and k.planlama ->> 'referansNo' = v_no) then
    raise exception 'KR131: Üretim % silindi ama bağlı kalem kaldı — işlem geri alındı, hiçbir kayıt değişmedi; siparişi yenileyip yeniden deneyin', v_no
      using errcode = 'KR131';
  end if;

  v_sonuc := v_sil_sonuc || jsonb_build_object('zatenVar', false, 'uretimNo', v_no, 'rezSilinen', to_jsonb(v_rez),
    'kalemler', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'karsilanan', k.karsilanan) order by k.id), '[]'::jsonb)
                   from public.siparis_kalemleri k where k.id::text = any(v_kalem_idler)));
  insert into public.pln_istek (istek, islem, sonuc, ozet) values (v_istek, 'uretim_plan_geri_al', v_sonuc, v_ozet);
  return v_sonuc;
end $$;
revoke all on function public.uretim_plan_geri_al(jsonb) from public, anon;
grant execute on function public.uretim_plan_geri_al(jsonb) to authenticated;

commit;

-- Doğrulama (salt okur): select proname from pg_proc where proname in ('uretim_planla', 'uretim_plan_geri_al', 'pln_satir_ekle') order by 1;
