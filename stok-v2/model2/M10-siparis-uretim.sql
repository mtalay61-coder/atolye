-- M10 — D1 SİPARİŞ → ÜRETİM AKIŞI (sipariş kökeni, planlama, plan geri alma, köken korumaları, Teslim Al + kaynak siparişe ayırma).
-- YALNIZ YEREL. Canlıya / deneme projesine kurulmaz. Tasarım: wplan stok-v2/tasarim/246-D1-SIPARIS-URETIM-AKISI.md. Hata kodları M2600–M2619
-- (+ 174'ün KR137 / KR144 / KR145 kodları köken bağı için aynı anlamla). Ölçüm: test/temiz-kurulum/siparis-uretim.js.
-- Önkoşul: 174 plan kaydı, M3 (Teslim Al), M5 (satış ihtiyacı), M7b2b (satinalma_planla + pln_istek.kullanici) kurulu. Geri alma:
-- M10-siparis-uretim-geri-al.sql. Dosya tek işlem; tekrar çalıştırılabilir (create or replace / if not exists).
-- 959 (son aday, a5-geri-al G-3): işlev hakları `service_role`'den de AÇIKÇA geri alınır. İlk zincir kurulumunda (16-varsayilan-yetki-kapat
-- ÖNCESİ) bu işlevlerde service_role hakkı zaten yoktu; geri alma + yeniden kurulumda 16'nın varsayılanı (authenticated + service_role)
-- 9 işleve `service_role ALL` bırakıyor, şema ilk kurulumla birebir olmuyordu. Sonuç artık kurulum anındaki varsayılan haklara bağlı değil
-- (ilk kurulumun sonucu değişmez; güvenlik etkisi yoktu — service_role zaten tam yetkili sunucu rolü).
--
-- NEDEN (B-1c, 17 Aralık ölçümü — M2130): D1'de siparişten üretim açan desteklenen yol YOKTU. 174 `uretim_planla` emri siparişe
-- `uretim.rezervasyon_siparis_id` ile bağlar ve `stok_rezervasyonlari`na yazar; ikisi de D1'de kapalı (stk2_a2_uretim_rez_koru M2130,
-- stk2_eski_yol_koru). D1'de bağımsız açılan emirde ise 174'ün kalem korumaları (KR137 / KR144) hiç tetiklenmez: koşulları
-- "emir rezervasyon bağıyla bu siparişe bağlı" — bağ D1'de hep boş.
--
-- KULLANICI KARARLARI (17 Aralık):
--   * K-1: köken AYRI TABLO (stk2_uretim_koken). Köken bağı TAHSİS SAYILMAZ: stok, ihtiyaç ve eksik hesaplarına girmez (çift sayım yok).
--   * K-2 / K-4 mevcut kural: karışık (üretim + satın alma) onay ATOMİK — tek sunucu işlemi (`satinalma` alt yükü aynı işlemde).
--   * K-3: Teslim Al ekranında kaynak sipariş / kalem gösterilir; kullanıcı "bu miktarı kaynak siparişe ayır"ı AÇIKÇA seçer. Seçilirse mamul
--     girişi (MAM) ve ayırma (AYR) AYNI sunucu işleminde; ayırma reddedilirse teslim de yazılmaz. Ayrılabilen ≤ bu teslimde o depoya giren
--     mamul ve ≤ siparişin açık ihtiyacı; fazla üretim serbest stokta kalır, başka kaleme aktarılmaz. Ayırma yetkisi (stok · ayirma) sunucuda
--     ayrıca aranır; teslim yetkisi tek başına ayırma yetkisi vermez.
--   * "KR137 / KR144 / KR145 korumalarını yeni köken bağına genişlet."
-- SEÇİMLER (Claude; kullanıcı kararı değil — 246 §9'a işlendi):
--   * İşlev adları `siparis_uretim_planla` / `siparis_uretim_plan_geri_al` (stk2_ öneki YOK): M7b4 genel işlem izi bu adlara uygulanır
--     (stk2_ adlılar "kendi izli" sayılır ve iz yazmazdı — bu işlevler stk2 fişi yazmıyor). Teslim + ayır `stk2_teslim_al_ayir`: içindeki
--     iki yazma stk2 fişidir (kendi izli).
--   * Yük 174 `uretim_planla` ile aynı biçim (istemci aynı plan hesabını kullanır), farkları: emirde rezervasyon bağı BOŞ, `rezervasyonlar`
--     YOK (gelirse ret), isteğe bağlı `satinalma`. 174'ün bütün doğrulamaları (KR130–KR143) gövdenin kopyasıyla aynen çalışır.
--   * Plan geri alma yalnız başlamamış emirde (stk2_uretim satırı yok, iş verilmemiş); başlamışsa önce stk2_uretim_geri_al. Bölünen kalemler
--     geri almada BİRLEŞTİRİLMEZ (bağ temizlenir; iki kalem kalır).
--   * Aktif kökeni olan sipariş İPTAL EDİLEMEZ / SİLİNEMEZ: "önce planı geri alın" (M2528 kalıbı). 246 §4.4'teki "iptalde plan kendiliğinden
--     geri alınsın" önerisi uygulanmadı — iptal sessizce üretim emri silmesin.
--   * Eşlemesi / satış ihtiyacı olan kalem BÖLÜNEREK planlanamaz (bölme miktarı değiştirir, eşleme bayatlar) — M2603.

begin;

-- 0) ÖNKOŞUL — hiçbir şey değişmeden durur.
do $$
declare ad text;
begin
  foreach ad in array array['public.uretim_planla(jsonb)', 'public.satinalma_planla(jsonb)', 'public.pln_plan_dogrula(jsonb,jsonb,jsonb,jsonb)',
    'public.pln_rez_beklenen(text,text,jsonb,jsonb)', 'public.pln_siparis_kilitle(text[])', 'public.fis_kalem_kilitle(text[])',
    'public.stk2_teslim_al(jsonb)', 'public.stk2_tahsis_yaz(jsonb)', 'public.stk2_satis_ihtiyac_ac(jsonb)', 'public.stk2_a3_ih_toplam(text,text)',
    'public.stk2_a5_kalem_sevk(text,text)', 'public.uretim_sil(jsonb)', 'public.pln_uretim_ref(jsonb)', 'public.pln_plan_islemi_mi()',
    'public.mg__oturum_denetle()', 'public.mg__siparis_yazma_denetlenir()'] loop
    if to_regprocedure(ad) is null then raise exception 'M10 önkoşulu eksik: % — kurulum yapılmadı', ad using errcode = '55000'; end if;
  end loop;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'pln_istek' and column_name = 'kullanici') then
    raise exception 'M10 önkoşulu: pln_istek.kullanici yok (M7b2b B-1c) — kurulum yapılmadı' using errcode = '55000';
  end if;
  if pg_get_functiondef('public.mg__siparis_yazma_denetlenir()'::regprocedure) !~ 'satinalma_planla' then
    raise exception 'M10 önkoşulu: mg__siparis_yazma_denetlenir M7b2b hâlinde değil — kurulum yapılmadı' using errcode = '55000';
  end if;
end $$;

-- 1) KÖKEN TABLOSU. Bir kalemin en çok bir AKTİF kökeni olur (kalem bir kez planlanır). Geri alınan köken silinmez, iptal işaretlenir.
-- Emir ve kalem için yabancı anahtar YOK (bilinçli): geri alınan planın emri uretim_sil ile silinir, iptal köken izi kalır.
create table if not exists public.stk2_uretim_koken (
  id bigint generated always as identity primary key,
  uretim_id text not null,
  kalem_id text not null,
  siparis_id text not null,
  miktar numeric not null check (miktar > 0),
  istek text not null,
  kullanici uuid,
  olusturma timestamptz not null default now(),
  iptal boolean not null default false,
  iptal_zamani timestamptz,
  iptal_istek text,
  check (iptal = (iptal_zamani is not null))
);
create unique index if not exists stk2_uretim_koken_aktif_kalem on public.stk2_uretim_koken (kalem_id) where not iptal;
create index if not exists stk2_uretim_koken_uretim on public.stk2_uretim_koken (uretim_id) where not iptal;
create index if not exists stk2_uretim_koken_siparis on public.stk2_uretim_koken (siparis_id) where not iptal;
alter table public.stk2_uretim_koken enable row level security;
revoke all on public.stk2_uretim_koken from public, anon, authenticated;
revoke all on sequence public.stk2_uretim_koken_id_seq from public, anon, authenticated;

-- Okuma: üretim ya da sipariş görüntüleme yetkisi (Teslim Al ekranı ve üretim listesi kaynak siparişi gösterir). Yazma yok.
create or replace function public.m10_okur() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') = 'service_role'
      or coalesce(public.yetki_var_mi(array['uretim'], 'goruntuleme'), false) or coalesce(public.yetki_var_mi(array['siparis'], 'goruntuleme'), false)
$$;
revoke all on function public.m10_okur() from public, anon, service_role;
grant execute on function public.m10_okur() to authenticated;
drop view if exists public.stk2_uretim_koken_v;
create view public.stk2_uretim_koken_v with (security_barrier) as
  select c.id, c.uretim_id, u.siparis_no as uretim_no, c.kalem_id, c.siparis_id, s.siparis_no, s.cari_id, k.urun_id, k.urun_ad, k.renk, k.beden,
    c.miktar, c.olusturma, c.iptal, c.iptal_zamani
  from public.stk2_uretim_koken c
    left join public.uretim u on u.id = c.uretim_id
    left join public.siparisler s on s.id = c.siparis_id
    left join public.siparis_kalemleri k on k.id = c.kalem_id
  where public.m10_okur();
revoke all on public.stk2_uretim_koken_v from public, anon, authenticated;
grant select on public.stk2_uretim_koken_v to authenticated;

-- 2) YAZMA KAPISI (M7b2 fiyat koruması): planlama işlevlerinin sipariş kalemi yazmaları da muaf (bölünen kalem fiyatı sunucudaki satırdan).
create or replace function public.mg__siparis_yazma_denetlenir()
returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_ctx text;
begin
  if not public.mg__siparis_bayrak() or auth.jwt() is null then return false; end if;
  get diagnostics v_ctx = pg_context;
  return v_ctx !~ 'function (public\.)?(uretim_planla|teklif_siparise_cevir|satinalma_planla|siparis_uretim_planla|siparis_uretim_plan_geri_al)\(jsonb\)';
end $$;
revoke all on function public.mg__siparis_yazma_denetlenir() from public, anon, authenticated;

-- 3) KURAL 7 / ÇİFT SAYIM (planlama yardımcısı; kalem kilidi çağıranda).
create or replace function public.m10_kalem_acik_denetle(p_once jsonb, p_kalem jsonb, p_kaynak jsonb, p_donem text) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  r record;
  v_ih public.stk2_ihtiyac;
  v_dolu numeric;
  v_ana numeric;
begin
  for r in select o ->> 'id' as id, (x ->> 'miktar')::numeric - coalesce((o ->> 'karsilanan')::numeric, 0) as plan, k.miktar::numeric as kmiktar
             from jsonb_array_elements(p_once) o join jsonb_array_elements(p_kalem) x on x ->> 'id' = o ->> 'id'
             join public.siparis_kalemleri k on k.id::text = o ->> 'id' loop
    v_ih := null; v_ana := null;
    select * into v_ih from public.stk2_ihtiyac where sahip_tur = 'satis_kalem' and sahip_id = r.id and not iptal;
    if v_ih.id is not null then
      v_dolu := public.stk2_a3_ih_toplam(v_ih.id, p_donem); v_ana := v_ih.miktar;
    else
      v_dolu := public.stk2_a5_kalem_sevk(r.id, p_donem);
      select e.ana_miktar into v_ana from public.stk2_kalem_esleme e where e.kalem_id = r.id and e.donem_id = p_donem order by e.id desc limit 1;
    end if;
    if v_ana is not null and exists (select 1 from jsonb_each_text(coalesce(p_kaynak, '{}'::jsonb)) e where e.value = r.id) then
      raise exception 'M2603: Kalem % yeni modelde eşlenmiş / satış ihtiyacı açık: bölünerek (kısmi) planlanamaz (bölme kalem miktarını değiştirir, eşleme bayatlar). Tamamını planlayın ya da önce ayırmayı çözün. Hiçbir kayıt değişmedi',
        public.stk2_a2_kalem_ad(r.id) using errcode = 'M2603';
    end if;
    if coalesce(v_dolu, 0) > 0 and v_ana is not null and r.kmiktar > 0 and r.plan * (v_ana / r.kmiktar) > v_ana - v_dolu then
      raise exception 'M2602: Kalem % için planlanan (% ana) açık kısmı aşıyor: ihtiyaç %, ayrılan + sevk edilen % — ayrılmış / sevk edilmiş mal yeniden üretime planlanmaz (kural 7). Hiçbir kayıt değişmedi',
        public.stk2_a2_kalem_ad(r.id), trim_scale(round(r.plan * (v_ana / r.kmiktar), 6)), trim_scale(v_ana), trim_scale(v_dolu) using errcode = 'M2602';
    end if;
  end loop;
end $$;
revoke all on function public.m10_kalem_acik_denetle(jsonb, jsonb, jsonb, text) from public, anon, authenticated, service_role;

-- 4) PLANLAMA (174 `uretim_planla` gövdesinin kopyası; farklar işaretli). Döner: 174 sonucu + { koken: [...], satinalma: <satinalma_planla sonucu | null> }.
-- p = { istek, siparisId, noTaban?, kalemOnce, kalemSatirlari, kalemKaynak?, uretim (rezervasyon_siparis_id BOŞ), satinalma? }
create or replace function public.siparis_uretim_planla(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_istek text := nullif(btrim(coalesce(p ->> 'istek', '')), '');
  v_sid text := nullif(btrim(coalesce(p ->> 'siparisId', '')), '');
  v_once jsonb := public.stk_dizi(p -> 'kalemOnce');
  v_uretim jsonb := public.stk_dizi(p -> 'uretim');
  v_kalem jsonb := public.stk_dizi(p -> 'kalemSatirlari');
  -- D1 (M10): hammadde rezervasyonu YAZILMAZ (stok_rezervasyonlari D1'de kapalı; malzeme ayırması yeni modelde tahsisle). KR143 reçete
  -- denetimi için beklenen rezervasyon aşağıda SUNUCUDA kurulur (istemciden gelmez).
  v_rez jsonb := '[]'::jsonb;
  v_sa jsonb := p -> 'satinalma';
  v_sa_sonuc jsonb;
  v_donem text;
  v_onceki_islem text;
  v_onceki_kullanici uuid;
  v_koken jsonb;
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
  perform public.mg__oturum_denetle();
  if v_istek is null then
    raise exception 'İstek kimliği yok (yeniden gönderimde çift üretim emri olmasın diye zorunlu) — hiçbir kayıt değişmedi' using errcode = '22023';
  end if;
  -- Tanınmayan alan sessizce yok sayılmaz (özellikle eski yolun `rezervasyonlar`ı: D1'de yazılmaz, gelirse açık ret).
  select string_agg(a, ', ') into v_hata from jsonb_object_keys(p) a
   where a not in ('istek', 'siparisId', 'noTaban', 'kalemOnce', 'kalemSatirlari', 'kalemKaynak', 'uretim', 'satinalma', 'istemci');
  if v_hata is not null then
    raise exception 'KR132: Planlama yükünde tanınmayan alan (%) — hiçbir kayıt değişmedi', v_hata using errcode = 'KR132';
  end if;
  -- KİLİT SIRASI 1 — aynı istek eşzamanlı: ikincisi birinciyi bekler, sonra onun sonucunu alır.
  -- Yetki önce (bulgu 10: kayıtlı sonuç yetkisiz çağırana dönmesin).
  perform public.stk_yetki(array['uretim'], 'kaydetme');
  perform public.stk_yetki(array['siparis'], 'kaydetme');
  -- YALNIZ D1 (yeni model açık dönem). D0'da sipariş → üretim 174 `uretim_planla` ile (rezervasyon bağı + eski rezervasyon defteri).
  select acik_donem into v_donem from public.stk2_ayar where id = 'tekil';
  if v_donem is null or v_donem = 'D0' then
    raise exception 'M2600: Bu planlama yolu yalnız yeni stok modelinde (D1) çalışır; açık dönem %. Hiçbir kayıt değişmedi', coalesce(v_donem, 'yok')
      using errcode = 'M2600';
  end if;
  perform pg_advisory_xact_lock(hashtext('siparis_uretim_planla:' || v_istek));
  select sonuc, ozet, islem, kullanici into v_onceki, v_onceki_ozet, v_onceki_islem, v_onceki_kullanici from public.pln_istek where istek = v_istek;
  if found then
    -- SAHİPLİK ÖNCE (M7b2b B-1c kuralı): başkasının istek kimliğiyle ne sonuç ne içerik bilgisi döner.
    if auth.uid() is not null and v_onceki_kullanici is distinct from auth.uid() then
      raise exception 'M2426: Bu istek kimliği başka bir kullanıcıya ait — sonuç döndürülmedi, kayıt yapılmadı' using errcode = 'M2426';
    end if;
    if v_onceki_islem is distinct from 'siparis_uretim_planla' or v_onceki_ozet is distinct from v_ozet then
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
  if v_sid is null then raise exception 'Sipariş kimliği yok — hiçbir kayıt değişmedi' using errcode = '22023'; end if;
  if jsonb_array_length(v_uretim) = 0 or jsonb_array_length(v_once) = 0 then
    raise exception 'Planlanacak üretim / kalem yok — hiçbir kayıt değişmedi' using errcode = '22023';
  end if;
  -- KARIŞIK ONAY (K-4, mevcut kural "her kullanıcı işlemi tek sunucu işlemi"): satın alma parçası AYNI işlemde satinalma_planla ile yazılır.
  -- Yük satinalma_planla'nınki (istek / sipariş hariç: ikisi bu işlemden türetilir); kalemleri üretim kalemlerinden AYRI olmalı.
  if v_sa is not null and jsonb_typeof(v_sa) <> 'null' then
    if jsonb_typeof(v_sa) <> 'object' or v_sa ? 'istek' or (v_sa ? 'siparisId' and v_sa ->> 'siparisId' is distinct from v_sid)
       or exists (select 1 from jsonb_array_elements(public.stk_dizi(v_sa -> 'kalemler')) y
                   where y ->> 'id' in (select o ->> 'id' from jsonb_array_elements(v_once) o union all select x ->> 'id' from jsonb_array_elements(v_kalem) x)) then
      raise exception 'KR132: Satın alma parçası tutarsız — nesne olmalı, istek kimliği taşımamalı, aynı siparişin olmalı ve üretim kalemlerinden ayrı kalemler içermeli. Hiçbir kayıt değişmedi'
        using errcode = 'KR132';
    end if;
  else
    v_sa := null;
  end if;

  -- YÜK DENETİMİ (yazmadan önce): istemci hatası sessizce yazılmaz.
  select coalesce(array_agg(x ->> 'siparis_no' order by x ->> 'siparis_no'), '{}'::text[]) into v_yerler from jsonb_array_elements(v_uretim) x;
  select string_agg(coalesce(x ->> 'id', '?'), ', ') into v_hata from jsonb_array_elements(v_uretim) x
   where coalesce(x ->> 'id', '') = '' or coalesce(x ->> 'siparis_no', '') !~ '\A«URT[0-9]{1,4}»\Z'
      -- D1 (M10): emir siparişe rezervasyon bağıyla BAĞLANMAZ (M2130 — eski yol kapalı); sipariş kökeni ayrı tabloda (stk2_uretim_koken).
      or coalesce(x ->> 'rezervasyon_siparis_id', '') <> ''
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
     -- kapanış 6 (bulgu 5): miktar en çok 6 ondalık (istemcinin kayıt hassasiyeti). 1e-7 gibi artık 6 haneli korunum / adet denetiminde
     -- görünmez ama tabloya tam yazılırdı — denetlenen ile yazılan aynı sayı olsun.
     or exists (select 1 from jsonb_array_elements(v_kalem) x where case when jsonb_typeof(x -> 'miktar') = 'number'
                then (x ->> 'miktar')::numeric <= 0 or (x ->> 'miktar')::numeric <> round((x ->> 'miktar')::numeric, 6) else true end) then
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
  -- SAYI TİPLERİ VE YENİ SATIRIN DURUMU (kapanış 5, bağımsız inceleme #404 bulgu 3). Önce: sayı alanları metin olarak da geçiyordu —
  -- rezervasyonda tuketilen "1e3" denetimde (rct_sayi metni okumaz → 0) sıfır sayılıp tabloya 1000 olarak yazılıyordu; emir de hurda
  -- telafisi / stoğa eklendi / tamamlanmış proses işaretiyle açılabiliyordu (hurda telafisi işaretli siparişe bağlı emir sonradan KR138'i
  -- atlar). Şimdi: emir adedi, beden miktarları ve rezervasyon miktarı JSON SAYISI ve sıfırdan büyük; tuketilen yok / boş / 0; yeni emir
  -- hurda telafisi değil, stoğa eklenmemiş, prosesleri başlamamış (tamamlanan adım ya da atama yok). Adet > 0 aynı zamanda kalemsiz
  -- (0 adetli) emri de durdurur (inceleme küçük bulgu). Her denetim `case` içinde: metin değer sayıya çevrilmeye çalışılmaz.
  select string_agg(coalesce(u ->> 'siparis_no', '?'), ', ') into v_hata from jsonb_array_elements(v_uretim) u
   -- KAPANIŞ 6 (inceleme #404 bulgu 4–5): işaretler JSON türüyle — "false" METNİ (->> ile 'false' okunur) önceki denetimden geçiyordu;
   -- adımda personel / tamamlanma tarihi dolu emir "başlamış" sayılır. Yeni emrin aşaması "Planlandı" (078 uretimPlaniKur), ek alanında
   -- yalnız istemcinin beden metni (`beden`) olur. Sayılar en çok 6 ondalık.
   where case when jsonb_typeof(u -> 'adet') = 'number' then (u ->> 'adet')::numeric <= 0 or (u ->> 'adet')::numeric <> round((u ->> 'adet')::numeric, 6) else true end
      or case when jsonb_typeof(u -> 'beden_miktarlari') = 'array' and jsonb_array_length(u -> 'beden_miktarlari') > 0
              then exists (select 1 from jsonb_array_elements(u -> 'beden_miktarlari') y
                            where case when jsonb_typeof(y -> 'miktar') = 'number'
                                       then (y ->> 'miktar')::numeric <= 0 or (y ->> 'miktar')::numeric <> round((y ->> 'miktar')::numeric, 6) else true end)
              else true end
      or (coalesce(jsonb_typeof(u -> 'hurda_telafisi_mi'), 'null') <> 'null' and u -> 'hurda_telafisi_mi' <> 'false'::jsonb)
      or nullif(btrim(coalesce(u ->> 'hurda_kaynak_uretim_no', '')), '') is not null
      or (coalesce(jsonb_typeof(u -> 'stoga_eklendi_mi'), 'null') <> 'null' and u -> 'stoga_eklendi_mi' <> 'false'::jsonb)
      -- aşama yok / boş ya da "Planlandı": başka her değer (Kesimde, Tamamlandı …) başlamış emir demek.
      or (coalesce(jsonb_typeof(u -> 'asama'), 'null') <> 'null' and u -> 'asama' <> to_jsonb('Planlandı'::text))
      or case when coalesce(jsonb_typeof(u -> 'ek'), 'null') = 'null' then false
              when jsonb_typeof(u -> 'ek') = 'object' then exists (select 1 from jsonb_object_keys(u -> 'ek') e where e <> 'beden')
              else true end
      or case when jsonb_typeof(u -> 'proses_ilerleme') = 'array'
              then exists (select 1 from jsonb_array_elements(u -> 'proses_ilerleme') a
                            where jsonb_typeof(a) <> 'object'
                               or (coalesce(jsonb_typeof(a -> 'tamamlandiMi'), 'null') <> 'null' and a -> 'tamamlandiMi' <> 'false'::jsonb)
                               or coalesce(jsonb_typeof(a -> 'personelId'), 'null') <> 'null'
                               or coalesce(jsonb_typeof(a -> 'tamamlanmaTarihi'), 'null') <> 'null'
                               or (jsonb_typeof(a -> 'atamalar') = 'array' and jsonb_array_length(a -> 'atamalar') > 0)
                               or (a ? 'atamalar' and jsonb_typeof(a -> 'atamalar') not in ('array', 'null')))
              else coalesce(jsonb_typeof(u -> 'proses_ilerleme'), 'null') <> 'null' end;
  if v_hata is not null then
    raise exception 'KR132: Yeni üretim emri satırı geçersiz (%) — adet / beden miktarı sayı ve sıfırdan büyük olmalı; hurda telafisi, stoğa eklenmiş, başlamış proses, «Planlandı» dışı aşama ya da beden dışı ek alan olamaz; sayılar en çok 6 ondalık. Hiçbir kayıt değişmedi', v_hata
      using errcode = 'KR132';
  end if;
  select string_agg(coalesce(x ->> 'id', '?'), ', ') into v_hata from jsonb_array_elements(v_rez) x
   where case when jsonb_typeof(x -> 'miktar') = 'number' then (x ->> 'miktar')::numeric <= 0 or (x ->> 'miktar')::numeric <> round((x ->> 'miktar')::numeric, 6) else true end
      or case when coalesce(jsonb_typeof(x -> 'tuketilen'), 'null') = 'null' then false
              when jsonb_typeof(x -> 'tuketilen') = 'number' then (x ->> 'tuketilen')::numeric <> 0 else true end;
  if v_hata is not null then
    raise exception 'KR132: Rezervasyon satırı geçersiz (%) — miktar sayı ve sıfırdan büyük, tüketilen boş ya da 0 olmalı; miktar en çok 6 ondalık. Hiçbir kayıt değişmedi', v_hata
      using errcode = 'KR132';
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
  -- SUNUCU DOĞRULAMALARI (kapanış 4): ürün (KR140), beden (KR141), reçete onayı (KR142), rezervasyon (KR143) — sunucudaki satırlardan.
  -- KR143 için beklenen rezervasyon SUNUCUDA (reçeteden) kurulur: denetim KR140–KR142'yi (ürün, beden, reçete onayı) olduğu gibi yapar;
  -- rezervasyon karşılaştırması kendiliğinden tutar. Rezervasyon YAZILMAZ.
  select coalesce(jsonb_agg(b || jsonb_build_object('uretim_no', u ->> 'siparis_no')), '[]'::jsonb) into v_rez
    from jsonb_array_elements(v_uretim) u
    join public.urunler ur on ur.id::text = u ->> 'urun_id'
    cross join lateral jsonb_array_elements(public.pln_rez_beklenen(ur.id, u ->> 'renk', u -> 'beden_miktarlari', u -> 'ambalaj')) b;
  perform public.pln_plan_dogrula(v_uretim, v_kalem, v_once, v_rez);
  v_rez := '[]'::jsonb;
  -- KURAL 7 / ÇİFT SAYIM (D1): kalemin yeni modelde ayrılmış + sevk edilmiş kısmı yeniden üretime planlanamaz; planlanan ≤ açık kısım.
  -- Bölme (kısmi planlama) kalem miktarını değiştirir → eşleme / satış ihtiyacı bayatlar: eşlemesi olan kalem bölünemez (seçim; tamamını
  -- planlayın ya da önce ayırmayı çözün).
  perform public.m10_kalem_acik_denetle(v_once, v_kalem, v_kaynak, v_donem);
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
  -- SİPARİŞ KÖKENİ (K-1: ayrı tablo; tahsis DEĞİL — stok ve ihtiyaç hesaplarına girmez, çift sayım yok).
  insert into public.stk2_uretim_koken (uretim_id, kalem_id, siparis_id, miktar, istek, kullanici)
  select u ->> 'id', x ->> 'id', v_sid, (x ->> 'miktar')::numeric - coalesce((o ->> 'karsilanan')::numeric, 0), v_istek, auth.uid()
    from jsonb_array_elements(v_yeni -> 'k') x
    join jsonb_array_elements(v_once) o on o ->> 'id' = x ->> 'id'
    join jsonb_array_elements(v_yeni -> 'u') u on u ->> 'siparis_no' = x -> 'planlama' ->> 'referansNo';
  select coalesce(jsonb_agg(jsonb_build_object('uretim_id', c.uretim_id, 'kalem_id', c.kalem_id, 'miktar', c.miktar) order by c.kalem_id), '[]'::jsonb)
    into v_koken from public.stk2_uretim_koken c where c.istek = v_istek and not c.iptal;
  -- KARIŞIK: satın alma parçası aynı işlemde (ret → üretim dahil hepsi geri alınır).
  if v_sa is not null then
    v_sa_sonuc := public.satinalma_planla(v_sa || jsonb_build_object('istek', v_istek || '/satinalma', 'siparisId', v_sid));
  end if;

  v_sonuc := jsonb_build_object('zatenVar', false, 'numaralar', v_harita,
    'uretimIdler', (select coalesce(jsonb_agg(x -> 'id' order by x ->> 'id'), '[]'::jsonb) from jsonb_array_elements(v_uretim) x),
    'kalemler', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'karsilanan', k.karsilanan) order by k.id), '[]'::jsonb)
                   from public.siparis_kalemleri k where k.id::text = any(v_kalem_idler)));
  v_sonuc := v_sonuc || jsonb_build_object('koken', v_koken, 'satinalma', v_sa_sonuc);
  insert into public.pln_istek (istek, islem, sonuc, ozet, kullanici) values (v_istek, 'siparis_uretim_planla', v_sonuc, v_ozet, auth.uid());
  perform set_config('pln.plan_islem', '', true);
  return v_sonuc;
end $$;
revoke all on function public.siparis_uretim_planla(jsonb) from public, anon, service_role;
grant execute on function public.siparis_uretim_planla(jsonb) to authenticated;

-- 5) PLAN GERİ ALMA — p = { istek, uretimId }. Yalnız BAŞLAMAMIŞ emir (stk2_uretim satırı yok, iş verilmemiş). Köken iptal işaretlenir,
-- emir uretim_sil ile silinir (silinen arşivine), bağlı kalemlerin planlama bağı temizlenir (bölünen kalemler birleştirilmez — seçim).
-- Döner: { zatenVar, uretimId, uretimNo, kalemler: [kimlik] }.
create or replace function public.siparis_uretim_plan_geri_al(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_istek text := nullif(btrim(coalesce(p ->> 'istek', '')), '');
  v_uid text := nullif(btrim(coalesce(p ->> 'uretimId', '')), '');
  v_ozet text := md5((p - 'istemci')::text);
  v_onceki jsonb;
  v_onceki_ozet text;
  v_onceki_islem text;
  v_onceki_kullanici uuid;
  v_donem text;
  v_hata text;
  v_sid text;
  v_no text;
  v_kalemler text[];
  v_sonuc jsonb;
begin
  perform public.mg__oturum_denetle();
  if v_istek is null then
    raise exception 'İstek kimliği yok (yeniden gönderimde işlem iki kez uygulanmasın diye zorunlu) — hiçbir kayıt değişmedi' using errcode = '22023';
  end if;
  select string_agg(a, ', ') into v_hata from jsonb_object_keys(p) a where a not in ('istek', 'uretimId', 'istemci');
  if v_hata is not null then
    raise exception 'KR132: Yükte tanınmayan alan (%) — hiçbir kayıt değişmedi', v_hata using errcode = 'KR132';
  end if;
  perform public.stk_yetki(array['uretim'], 'silme');
  perform public.stk_yetki(array['siparis'], 'kaydetme');
  select acik_donem into v_donem from public.stk2_ayar where id = 'tekil';
  if v_donem is null or v_donem = 'D0' then
    raise exception 'M2600: Bu geri alma yolu yalnız yeni stok modelinde (D1) çalışır; açık dönem %. Hiçbir kayıt değişmedi', coalesce(v_donem, 'yok')
      using errcode = 'M2600';
  end if;
  perform pg_advisory_xact_lock(hashtext('siparis_uretim_plan_geri_al:' || v_istek));
  select sonuc, ozet, islem, kullanici into v_onceki, v_onceki_ozet, v_onceki_islem, v_onceki_kullanici from public.pln_istek where istek = v_istek;
  if found then
    if auth.uid() is not null and v_onceki_kullanici is distinct from auth.uid() then
      raise exception 'M2426: Bu istek kimliği başka bir kullanıcıya ait — sonuç döndürülmedi, kayıt yapılmadı' using errcode = 'M2426';
    end if;
    if v_onceki_islem is distinct from 'siparis_uretim_plan_geri_al' or v_onceki_ozet is distinct from v_ozet then
      raise exception 'KR132: Aynı istek kimliği farklı içerikle gönderildi — hiçbir kayıt değişmedi' using errcode = 'KR132';
    end if;
    return v_onceki || jsonb_build_object('zatenVar', true);
  end if;
  if v_uid is null then raise exception 'Üretim kimliği yok — hiçbir kayıt değişmedi' using errcode = '22023'; end if;
  perform set_config('pln.plan_islem', '1', true);
  -- KİLİT SIRASI (174 / 208 ile aynı yön): sipariş → kalem → üretim.
  select min(siparis_id) into v_sid from public.stk2_uretim_koken where uretim_id = v_uid and not iptal;
  if v_sid is null then
    raise exception 'M2604: Bu üretim emrinin aktif sipariş kökeni yok (sipariş planından açılmamış ya da plan zaten geri alınmış) — hiçbir kayıt değişmedi'
      using errcode = 'M2604';
  end if;
  perform public.pln_siparis_kilitle(array[v_sid]);
  select array_agg(kalem_id order by kalem_id) into v_kalemler from public.stk2_uretim_koken where uretim_id = v_uid and not iptal;
  perform public.fis_kalem_kilitle(v_kalemler);
  select siparis_no into v_no from public.uretim where id = v_uid for update;
  if not found then
    raise exception 'M2604: Üretim emri bulunamadı (%) — hiçbir kayıt değişmedi', v_uid using errcode = 'M2604';
  end if;
  if exists (select 1 from public.stk2_uretim where uretim_id = v_uid)
     or (to_regclass('public.uretim_atamalari') is not null and exists (select 1 from public.uretim_atamalari a where a.uretim_id = v_uid)) then
    raise exception 'M2605: Üretim % başlatılmış (yeni modelde üretim kaydı / iş var) — plan geri alınamaz. Önce üretimi geri alın (Üretim › Geri al), sonra planı. Hiçbir kayıt değişmedi',
      coalesce(v_no, v_uid) using errcode = 'M2605';
  end if;
  select string_agg(c.kalem_id, ', ') into v_hata from public.stk2_uretim_koken c
    left join public.siparis_kalemleri k on k.id = c.kalem_id
   where c.uretim_id = v_uid and not c.iptal and (k.id is null or public.pln_uretim_ref(k.planlama) is distinct from btrim(v_no));
  if v_hata is not null then
    raise exception 'M2606: Kökendeki kalem (%) bu emre bağlı görünmüyor — kayıtlar tutarsız, elle düzeltme yapılmadı. Hiçbir kayıt değişmedi', v_hata
      using errcode = 'M2606';
  end if;
  update public.stk2_uretim_koken set iptal = true, iptal_zamani = now(), iptal_istek = v_istek where uretim_id = v_uid and not iptal;
  perform public.uretim_sil(jsonb_build_object('id', v_uid, 'sebep', 'Sipariş planı geri alındı'));
  update public.siparis_kalemleri set planlama = null where id = any(v_kalemler);
  v_sonuc := jsonb_build_object('zatenVar', false, 'uretimId', v_uid, 'uretimNo', v_no, 'kalemler', to_jsonb(v_kalemler));
  insert into public.pln_istek (istek, islem, sonuc, ozet, kullanici) values (v_istek, 'siparis_uretim_plan_geri_al', v_sonuc, v_ozet, auth.uid());
  perform set_config('pln.plan_islem', '', true);
  return v_sonuc;
end $$;
revoke all on function public.siparis_uretim_plan_geri_al(jsonb) from public, anon, service_role;
grant execute on function public.siparis_uretim_plan_geri_al(jsonb) to authenticated;

-- 6) KÖKEN KORUMALARI (174 KR137 / KR144 / KR145'in köken bağı karşılığı). 174'ün gövdeleri DEĞİŞMEDİ; ayrı tetikleyiciler.
-- Kalem: aktif kökeni olan kalem silinemez (KR137); miktar / ürün / renk / beden / sipariş değişemez (KR144; renk adı değişikliği 174 ile
-- aynı istisna); üretim bağı (planlama) temizlenemez / değiştirilemez (KR145 karşılığı — bağ çözülürse kalem yeniden planlanıp aynı talep için
-- ikinci emir açılırdı). Muaf: plan işlemi bayrağı (yalnız planlama / geri alma işlevleri) ve oturumsuz bakım (174 ile aynı).
create or replace function public.m10_koken_kalem_koru() returns trigger
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  c public.stk2_uretim_koken;
begin
  if auth.jwt() is null or public.pln_plan_islemi_mi() then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  select * into c from public.stk2_uretim_koken where kalem_id = old.id::text and not iptal;
  if c.id is null then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'DELETE' then
    raise exception 'KR137: Planlı kalem silinemez — kalem %, üretim emri % bu kalem için açıldı (sipariş kökeni). Önce planı geri alın (Üretim › Planı geri al). Hiçbir kayıt değişmedi',
      old.id, public.m10_uretim_ad(c.uretim_id) using errcode = 'KR137';
  end if;
  if public.pln_uretim_ref(new.planlama) is distinct from public.pln_uretim_ref(old.planlama) then
    raise exception 'KR145: Kalemin üretim bağı çözülemez / değiştirilemez — kalem %, üretim emri % bu kalem için açıldı (sipariş kökeni). Bağ yalnız plan geri alma ile çözülür; bu ekran bayat ya da eski sürüm — sayfayı yenileyin. Hiçbir kayıt değişmedi',
      old.id, public.m10_uretim_ad(c.uretim_id) using errcode = 'KR145';
  end if;
  if new.miktar::numeric is distinct from old.miktar::numeric
     or new.urun_id::text is distinct from old.urun_id::text
     or lower(btrim(coalesce(new.beden, ''))) is distinct from lower(btrim(coalesce(old.beden, '')))
     or new.siparis_id::text is distinct from old.siparis_id::text
     or (lower(btrim(coalesce(new.renk, ''))) is distinct from lower(btrim(coalesce(old.renk, '')))
         and not (to_regclass('public.tanim_ad_gecmisi') is not null
                  and exists (select 1 from public.tanim_ad_gecmisi t
                               where t.zaman = now() and t.eski_nrm = public.stk_nrm(old.renk) and t.yeni_ad = new.renk))) then
    raise exception 'KR144: Planlı kalemin miktarı / ürünü / rengi / bedeni değiştirilemez — kalem %, üretim emri % bu kalem için % adet açıldı (sipariş kökeni). Önce planı geri alın, sonra değiştirip yeniden planlayın. Hiçbir kayıt değişmedi',
      old.id, public.m10_uretim_ad(c.uretim_id), trim_scale(c.miktar) using errcode = 'KR144';
  end if;
  return new;
end $$;
create or replace function public.m10_uretim_ad(p_id text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select nullif(btrim(siparis_no), '') from public.uretim where id = p_id), p_id)
$$;
revoke all on function public.m10_koken_kalem_koru() from public, anon, authenticated, service_role;
revoke all on function public.m10_uretim_ad(text) from public, anon, authenticated, service_role;
drop trigger if exists pln_koken_kalem_koru on public.siparis_kalemleri;
create trigger pln_koken_kalem_koru before update or delete on public.siparis_kalemleri
  for each row execute function public.m10_koken_kalem_koru();

-- Emir: aktif kökeni olan emir silinemez (plan geri alma köken iptaliyle başlar — muafiyet yok, oturumsuz bakım dahil: sahipsiz köken
-- kalmasın); ürün / renk / adet / beden dağılımı plan işlemi dışında değişemez (KR144'ün emir tarafı — talep ile emir ayrışmasın).
create or replace function public.m10_koken_uretim_koru() returns trigger
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  c public.stk2_uretim_koken;
begin
  select * into c from public.stk2_uretim_koken where uretim_id = old.id::text and not iptal limit 1;
  if c.id is null then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'DELETE' then
    raise exception 'M2607: Üretim emri % sipariş planından açıldı (kalem %): silinemez — Üretim › Planı geri al ile geri alın. Hiçbir kayıt değişmedi',
      coalesce(old.siparis_no, old.id::text), c.kalem_id using errcode = 'M2607';
  end if;
  if auth.jwt() is null or public.pln_plan_islemi_mi() then return new; end if;
  if new.urun_id::text is distinct from old.urun_id::text or coalesce(new.renk, '') is distinct from coalesce(old.renk, '')
     or new.adet::numeric is distinct from old.adet::numeric or new.beden_miktarlari::jsonb is distinct from old.beden_miktarlari::jsonb then
    raise exception 'KR144: Sipariş planından açılan emrin ürünü / rengi / adedi / beden dağılımı değiştirilemez — üretim %, kalem %. Önce planı geri alın. Hiçbir kayıt değişmedi',
      coalesce(old.siparis_no, old.id::text), c.kalem_id using errcode = 'KR144';
  end if;
  return new;
end $$;
revoke all on function public.m10_koken_uretim_koru() from public, anon, authenticated, service_role;
drop trigger if exists pln_koken_uretim_koru on public.uretim;
create trigger pln_koken_uretim_koru before update or delete on public.uretim
  for each row execute function public.m10_koken_uretim_koru();

-- Sipariş: aktif kökeni varken iptal edilemez / silinemez (M2528 kalıbı; plan sessizce silinmez).
create or replace function public.m10_koken_siparis_koru() returns trigger
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_liste text;
begin
  if tg_op = 'UPDATE' and (new.durum is distinct from 'İptal' or old.durum is not distinct from 'İptal') then return new; end if;
  select string_agg(distinct public.m10_uretim_ad(c.uretim_id), ', ') into v_liste from public.stk2_uretim_koken c where c.siparis_id = old.id::text and not c.iptal;
  if v_liste is not null then
    raise exception 'M2608: Sipariş % % — bu siparişten açılmış üretim emri var (%). Önce planı geri alın (Üretim › Planı geri al). Hiçbir kayıt değişmedi',
      coalesce(old.siparis_no, old.id::text), case when tg_op = 'DELETE' then 'silinemez' else 'iptal edilemez' end, v_liste using errcode = 'M2608';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
revoke all on function public.m10_koken_siparis_koru() from public, anon, authenticated, service_role;
drop trigger if exists pln_koken_siparis_koru on public.siparisler;
create trigger pln_koken_siparis_koru before update of durum or delete on public.siparisler
  for each row execute function public.m10_koken_siparis_koru();

-- 7) TESLİM AL + KAYNAK SİPARİŞE AYIR (K-3) — p = { istek, teslim: <stk2_teslim_al yükü, istek'siz>, ayir?: { kalem_id, depo_id, miktar } }.
-- `ayir` yoksa / null: yalnız teslim (mal serbest stoğa girer). `ayir.miktar` ANA birimde (MAM ana miktarıyla aynı birim).
-- İç istekler: '<istek>/teslim' (stk2_teslim_al) ve '<istek>/ayir' (stk2_tahsis_yaz AYR) — aynı işlemde; biri reddedilirse ikisi de yazılmaz.
-- Döner: { zatenVar, teslim: <teslim sonucu>, ayir: <tahsis sonucu | null>, ihtiyac_id? }.
create or replace function public.stk2_teslim_al_ayir(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_istek text;
  v_teslim jsonb;
  v_ayir jsonb;
  v_t_istek text;
  v_a_istek text;
  v_sahip uuid;
  v_var boolean;
  v_a_var boolean;
  v_donem text;
  v_kalem text;
  v_depo text;
  v_miktar numeric;
  v_uretim text;
  v_kk public.stk2_uretim_koken;
  v_ih jsonb;
  i public.stk2_ihtiyac;
  v_acik numeric;
  v_mam numeric;
  v_t jsonb;
  v_a jsonb;
  v_anahtar text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Yük nesne olmalı' using errcode = 'M2012'; end if;
  select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(p) k where k not in ('istek', 'teslim', 'ayir');
  if v_anahtar is not null then raise exception 'Tanınmayan alan: % — istek reddedildi (sessizce yok sayılmaz)', v_anahtar using errcode = 'M2012'; end if;
  v_istek := btrim(coalesce(p ->> 'istek', ''));
  if v_istek = '' or length(v_istek) > 190 then raise exception 'İstek kimliği zorunlu (en çok 190 karakter)' using errcode = 'M2012'; end if;
  v_teslim := p -> 'teslim';
  if jsonb_typeof(v_teslim) is distinct from 'object' or v_teslim ? 'istek' then
    raise exception 'Teslim yükü nesne olmalı ve kendi istek kimliğini taşımamalı' using errcode = 'M2012';
  end if;
  v_ayir := case when jsonb_typeof(p -> 'ayir') = 'object' then p -> 'ayir' end;
  if p ? 'ayir' and jsonb_typeof(p -> 'ayir') not in ('object', 'null') then raise exception 'Ayırma yükü nesne ya da boş olmalı' using errcode = 'M2012'; end if;
  if v_ayir is not null then
    select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(v_ayir) k where k not in ('kalem_id', 'depo_id', 'miktar');
    if v_anahtar is not null then raise exception 'Ayırma yükünde tanınmayan alan: %', v_anahtar using errcode = 'M2012'; end if;
    v_kalem := nullif(btrim(coalesce(v_ayir ->> 'kalem_id', '')), '');
    v_depo := nullif(btrim(coalesce(v_ayir ->> 'depo_id', '')), '');
    if v_kalem is null or v_depo is null or jsonb_typeof(v_ayir -> 'miktar') is distinct from 'number'
       or (v_ayir ->> 'miktar')::numeric <= 0 or (v_ayir ->> 'miktar')::numeric <> round((v_ayir ->> 'miktar')::numeric, 6) then
      raise exception 'M2610: Ayırma için kalem, depo ve sıfırdan büyük miktar (sayı, en çok 6 ondalık) gerekli — kayıt yapılmadı' using errcode = 'M2610';
    end if;
    v_miktar := (v_ayir ->> 'miktar')::numeric;
  end if;
  v_t_istek := v_istek || '/teslim';
  v_a_istek := v_istek || '/ayir';
  -- SAHİPLİK (M2426, M4 / M7b2b kuralı): başkasının istek kimliğiyle kayıtlı sonuç dönmez.
  perform pg_advisory_xact_lock(hashtextextended('stk2:' || v_t_istek, 0));
  select kullanici into v_sahip from public.stk2_istek where istek = v_t_istek;
  v_var := found;
  if v_var and auth.uid() is not null and v_sahip is distinct from auth.uid() then
    raise exception 'M2426: Bu istek kimliği başka bir kullanıcıya ait — sonuç döndürülmedi, kayıt yapılmadı' using errcode = 'M2426';
  end if;
  v_a_var := exists (select 1 from public.stk2_istek where istek = v_a_istek);
  if v_var then
    -- TEKRAR: iki iç istek de kendi defterinden döner (gövde farklıysa M2013). Ayırma seçimi değiştiyse açık ret.
    if (v_ayir is not null) is distinct from v_a_var then
      raise exception 'Aynı istek kimliği farklı içerikle geldi (ayırma seçimi farklı) — kayıt yapılmadı' using errcode = 'M2013';
    end if;
    v_t := public.stk2_teslim_al(v_teslim || jsonb_build_object('istek', v_t_istek));
    if v_ayir is not null then
      v_a := public.stk2_tahsis_yaz(jsonb_build_object('istek', v_a_istek, 'tur', 'AYR', 'aciklama', 'Teslim Al — kaynak siparişe ayırma',
        'satirlar', jsonb_build_array(jsonb_build_object('ihtiyac_id', (select sonuc -> 'tahsis' -> 0 ->> 'ihtiyac_id' from public.stk2_istek where istek = v_a_istek),
                                                         'depo_id', v_depo, 'girilen_miktar', v_ayir -> 'miktar'))));
    end if;
    return jsonb_build_object('zatenVar', true, 'teslim', v_t, 'ayir', v_a);
  end if;
  if v_a_var then
    raise exception 'Ayırma isteği teslimsiz kayıtlı (%) — tutarsız; kayıt yapılmadı', v_a_istek using errcode = 'M2013';
  end if;
  if v_ayir is not null then
    -- Teslim yetkisi tek başına ayırma yetkisi vermez: ayırma yetkisi HİÇBİR ŞEY YAZILMADAN aranır.
    perform public.stk2_yetki(array['stok'], 'ayirma');
    v_donem := public.stk2_kapi();
    select a.uretim_id into v_uretim from public.stk2_atama a where a.id = v_teslim ->> 'atama_id';
    if v_uretim is null then raise exception 'İş (atama) bulunamadı: %', coalesce(v_teslim ->> 'atama_id', '(boş)') using errcode = 'M2012'; end if;
    select * into v_kk from public.stk2_uretim_koken where uretim_id = v_uretim and kalem_id = v_kalem and not iptal;
    if v_kk.id is null then
      raise exception 'M2611: Bu emir bu sipariş kalemi için açılmadı (aktif sipariş kökeni yok) — mal yalnız kaynak sipariş kalemine ayrılabilir; teslim yazılmadı'
        using errcode = 'M2611';
    end if;
  end if;
  v_t := public.stk2_teslim_al(v_teslim || jsonb_build_object('istek', v_t_istek));
  if v_ayir is null then
    return jsonb_build_object('zatenVar', false, 'teslim', v_t, 'ayir', null);
  end if;
  v_ih := public.stk2_satis_ihtiyac_ac(jsonb_build_object('kalem_id', v_kalem));
  select * into i from public.stk2_ihtiyac where id = v_ih ->> 'ihtiyac_id';
  -- Ayrılabilen ≤ bu teslimde O DEPOYA giren, ihtiyacın varyantındaki mamul (MAM fişi).
  select coalesce(sum(h.miktar), 0) into v_mam from public.stk2_hareket h
   where not h.iptal and h.miktar > 0 and h.varyant_id = i.varyant_id and h.depo_id = v_depo
     and h.fis_id in (select f ->> 'fis_id' from jsonb_array_elements(coalesce(v_t -> 'fisler', '[]'::jsonb)) f where f ->> 'tur' = 'MAM');
  if v_miktar > v_mam then
    raise exception 'M2612: Ayrılmak istenen (%) bu teslimde % deposuna giren mamulü (%) aşıyor — teslim de yazılmadı',
      trim_scale(v_miktar), public.stk2_ad('depo', v_depo), trim_scale(v_mam) using errcode = 'M2612';
  end if;
  v_acik := i.miktar - public.stk2_a3_ih_toplam(i.id, v_donem);
  if v_miktar > v_acik then
    raise exception 'M2613: Ayrılmak istenen (%) siparişin açık ihtiyacını (%) aşıyor — fazlası serbest stokta kalmalı; başka kaleme aktarılmaz. Teslim de yazılmadı',
      trim_scale(v_miktar), trim_scale(greatest(v_acik, 0)) using errcode = 'M2613';
  end if;
  v_a := public.stk2_tahsis_yaz(jsonb_build_object('istek', v_a_istek, 'tur', 'AYR', 'aciklama', 'Teslim Al — kaynak siparişe ayırma',
    'satirlar', jsonb_build_array(jsonb_build_object('ihtiyac_id', i.id, 'depo_id', v_depo, 'girilen_miktar', v_ayir -> 'miktar'))));
  return jsonb_build_object('zatenVar', false, 'teslim', v_t, 'ayir', v_a, 'ihtiyac_id', i.id);
end $$;
revoke all on function public.stk2_teslim_al_ayir(jsonb) from public, anon, service_role;
grant execute on function public.stk2_teslim_al_ayir(jsonb) to authenticated;

commit;

-- Doğrulama (salt okur): select proname from pg_proc where proname in ('siparis_uretim_planla', 'siparis_uretim_plan_geri_al', 'stk2_teslim_al_ayir',
--   'm10_koken_kalem_koru', 'm10_koken_uretim_koru', 'm10_koken_siparis_koru') order by 1;   -- 6 satır
