-- M18 ONAYLANAN MALİ İŞLEM SUNUCUDA UYGULANIR (19 Aralık 2026) — YALNIZ YEREL; pilota ayrı onayla.
--
-- Kullanıcı: "Mali onayları ekranın açık olmasına bağlı olmaktan çıkar. … Onaylanan içerik ve sürüm sabit kalsın; sonradan değişmiş
-- kayıt eski onayla işlenmesin. İşlem başlamadan kalıcı kayda alınsın; sunucu sonucu doğrulanmadan tamamlandı sayılmasın. … Yenileme,
-- ekranın kapalı olması, yanıt kaybı ve iki ayrı cihazda aynı işlemin tamamlanması mükerrer mali hareket üretmesin. Bu güvence sunucuda
-- sağlansın." Onay koşulları: eski çek tahsiline bağlı hareket onayla silinmez (çek geri alma yolu); değişmiş hedefte eski onay
-- uygulanmaz ("istek açıldıktan sonra kayıt değişti"); ürün/cari 973 yolunda kalır; M18, M12–M17 ile aynı son pakete girer.
--
-- NE YAPAR
--   1) `onay_uygulama` (onay başına tek satır): istek AÇILIRKEN (onaylar INSERT tetiği) hedefin GÜVENİLİR GÖRÜNTÜSÜ sunucu kayıtlarından
--      alınır (hedef satır + kararın sonucunu etkileyen fiş, cari karşılığı, virman ayağı, çek bağı) ve özeti saklanır. Uygulanınca aynı
--      satır `uygulandi` olur: istek kimliği (onaya bağlı, `ou:<onay>`), karar zamanı (istemcinin), uygulayan, sunucu zamanı, sonuç.
--      İstemci rolüne YAZMA hakkı yok; okuma yalnız isteği görebilen oturuma (Yönetici ya da isteyen — M15 kuralı) ve yalnız durum sütunları.
--   2) `onay_karar_uygula(p)`: Yönetici kararı + işlem TEK İŞLEMDE. Sabit kilit sırası: onay (danışma + satır) → onay_uygulama satırı →
--      çek danışma kilitleri → hesap danışma kilitleri → kasa hesabı / kasa hareketi / cari hareketi / çek satırları (kimlik sırasıyla).
--      Fiş yolu: onay kilidinden sonra mevcut `fis_iptal` kendi sırasıyla kilitler (fiş satırları değişmez; araya giren iptal
--      "zatenIptal" ile yakalanır ve işlem geri döner). Kilitlerden SONRA görüntü yeniden alınır; istek anındakinden farklıysa hiçbir şey
--      yapılmaz (M1806). Aynı onay ikinci kez (yeniden deneme, yanıt kaybı, ikinci cihaz) gelirse işlem YAPILMAZ, kayıtlı sonuç döner
--      (`zaten`). Hata olursa karar, mali hareket ve çöp kaydı dahil hiçbir şey kalmaz (tek işlem).
--   3) `m18_onay_karar_koru` (onaylar BEFORE UPDATE): bu altı türde "Onaylandı" kararı yalnız onay_karar_uygula içinden yazılabilir —
--      doğrudan PATCH (eski istemci) reddedilir (M1809). "Reddedildi" eskisi gibi PATCH ile.
--
-- TÜRLER: muhasebeHareketSil, muhasebeHareketGuncelle, muhasebeHesapSil, muhasebeCekSil — sunucuda uygulanır. siparisSil / uretimSil:
--   güncel istemcide bu istekleri AÇAN yol yok (yalnız eski kayıt olabilir); sunucu bunları UYGULAMAZ, "inceleme" döner (tekrar denemenin
--   farklı işlem yapabildiği yerel yol böylece kapanır). Ürün / cari silme bu dosyanın dışında (973 yolu).
--
-- MEVCUT SUNUCU KURALIYLA SINIR (fis_satir_koru; fiş kuralı etkin — pilot hâli, `fis_kural_aktif()` = doğru): kasa / cari satırının
--   tutarı, tarihi, açıklaması hiçbir yoldan değişmez ("düzeltme = fiş iptali + yeni fiş", v1.737); fişsiz (eski usul) satır yalnız fiş
--   kapısından iptal edilir. M18 bu kapıyı AÇMAZ. Sonuç: onaylı DÜZELTME uygulanmaz (M1813); fişsiz satırın onaylı SİLMESİ uygulanmaz
--   (M1820). Bugünkü istemcide de bu iki yol sunucuda reddediliyordu (yerel değişiklik + KR009 → inceleme). M18 hiçbir tutar / kur /
--   cari karşılığı HESAPLAMAZ; fişli silmede satırlar mevcut `fis_iptal` ile, kayıtlı hâlleriyle iptal edilir.
-- MEVCUT İSTEMCİ DAVRANIŞINDAN FARKLAR (bilerek; belgede ayrıca): çek bağı fişin çek izinde olmayan (geçmişinde ya da giriş / ciro
--   alanında anılan) hareket onayla silinmez (M1810, kullanıcı koşulu). Fişli harekette yalnız saf mali fiş (para ailesi; stok satırı /
--   sipariş / üretim / fatura / hakediş / ayırma / maaş bağı yok) iptal edilir; diğerleri reddedilir (M1808) — istemci karışık fişi de
--   yerelde hesaplanan alt yükle iptal edebiliyordu. Fişsiz cari harekete bağlı çek onayla silinmez (M1819; istemci fisGeriAl ile
--   siliyordu). Çöp kaydı sunucuda, sunucu satırından kurulur (özette para sembolü / yerel sayı biçimi yok).

-- İŞLEM DENETİMİ YOK (begin / commit / psql meta komutu bu dosyada bilerek yok — P-7 DENE dosyayı kendi tek işleminin içinde koşar;
--   commit olsaydı DENE'nin rollback'i M18'i geri alamazdı). Tek başına koşulacaksa: psql -1 -v ON_ERROR_STOP=1 -f M18-onay-uygula.sql

create table if not exists public.onay_uygulama (
  onay_id          text primary key references public.onaylar(id) on delete cascade,
  tip              text not null,
  durum            text not null default 'bekliyor' check (durum in ('bekliyor', 'uygulandi')),
  hedef            jsonb,                 -- istek anındaki güvenilir görüntü (null: alınamadı → inceleme)
  hedef_ozet       text,
  goruntu_hatasi   text,
  goruntu_zamani   timestamptz not null default now(),
  istek_id         text,                  -- 'ou:' || onay_id — onaya bağlı kalıcı istek kimliği
  karar_tarihi     text,                  -- istemcinin karar zamanı (onaylar.veri.kararTarihi ile aynı)
  uygulayan        text,
  uygulama_zamani  timestamptz,
  sonuc            jsonb
);
alter table public.onay_uygulama enable row level security;
revoke all on public.onay_uygulama from public, anon, authenticated;

create or replace function public.m18__tipler() returns text[] language sql immutable set search_path = public as $f$
  select array['muhasebeHareketSil', 'muhasebeHareketGuncelle', 'muhasebeHesapSil', 'muhasebeCekSil', 'siparisSil', 'uretimSil']
$f$;

create or replace function public.m18__onay_gorur(p_onay text) returns boolean
language sql stable security definer set search_path = public as $f$
  select coalesce((select public.m15__onay_gorur(o.veri) from public.onaylar o where o.id = p_onay), false)
$f$;

drop policy if exists m18_onay_uygulama_oku on public.onay_uygulama;
create policy m18_onay_uygulama_oku on public.onay_uygulama for select to authenticated using (public.m18__onay_gorur(onay_id));
grant select (onay_id, tip, durum, istek_id, karar_tarihi, uygulama_zamani, sonuc) on public.onay_uygulama to authenticated;
-- Politika ifadesi sorgulayanın hakkıyla çalışır: m18__onay_gorur authenticated'a açık kalır (yalnız evet/hayır döner).

-- Hareket kimliklerinden herhangi birini anan, iptal edilmemiş çekler (giriş `hareketId`, eski ciro `ciroHareketId`, geçmiş satırlarının
-- `hareketId` / `hesapHareketId`'si). Geri alınmış geçmiş satırı da sayılır (bilerek dar: anılan hareket onayla silinmez).
create or replace function public.m18__cek_anan(p_idler text[]) returns jsonb
language sql stable security definer set search_path = public as $f$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'veri', c.veri, 'iptal', c.iptal) order by c.id), '[]'::jsonb)
    from public.kas_cek c
   where not c.iptal and cardinality(p_idler) > 0
     and (c.veri ->> 'hareketId' = any(p_idler) or c.veri ->> 'ciroHareketId' = any(p_idler)
          or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(c.veri -> 'gecmis') = 'array' then c.veri -> 'gecmis' else '[]'::jsonb end) g
                      where g ->> 'hareketId' = any(p_idler) or g ->> 'hesapHareketId' = any(p_idler)))
$f$;

-- Fiş (ve bağlı fişi) görüntüsü: fiş satırları + kasa/cari satırları + fiş çek izi (çekin güncel hâliyle).
create or replace function public.m18__fis_goruntu(p_fis text) returns jsonb
language sql stable security definer set search_path = public as $f$
  with f as (select x.id from public.stk_fis x where x.id = p_fis
             union select x.bagli_fis from public.stk_fis x where x.id = p_fis and x.bagli_fis is not null)
  select jsonb_build_object(
    'fisler', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'bagli', s.bagli_fis, 'iptal', s.iptal, 'aile', s.aile, 'tur', s.tur,
                 'siparis', s.siparis_id, 'uretim', s.uretim_id) order by s.id), '[]'::jsonb) from public.stk_fis s where s.id in (select id from f)),
    'stok', (select count(*) from public.stk_hareket h where h.fis_id in (select id from f) and not h.iptal),
    'kasa', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'hesap', k.hesap_id, 'veri', k.veri, 'iptal', k.iptal) order by k.id), '[]'::jsonb)
               from public.kas_hareket k where k.fis_id in (select id from f)),
    'cari', (select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'cari', h.cari_id, 'tutar', h.tutar, 'pb', h.para_birimi, 'iptal', h.iptal) order by h.id), '[]'::jsonb)
               from public.car_hareket h where h.fis_id in (select id from f)),
    'cek', (select coalesce(jsonb_agg(jsonb_build_object('cek', z.cek_id, 'fis', z.fis_id, 'veri', c.veri, 'iptal', c.iptal) order by z.cek_id, z.fis_id), '[]'::jsonb)
              from public.fis_cek_iz z join public.kas_cek c on c.id = z.cek_id where z.fis_id in (select id from f)))
$f$;

-- Saf mali fiş mi (onaylı silmede yalnız bu iptal edilir). null = uygun; metin = neden.
create or replace function public.m18__fis_saf_mali(p_fis text) returns text
language plpgsql stable security definer set search_path = public as $f$
declare f text[];
begin
  select array_agg(id) into f from (select x.id from public.stk_fis x where x.id = p_fis
    union select x.bagli_fis from public.stk_fis x where x.id = p_fis and x.bagli_fis is not null) a;
  if f is null then return 'fiş bulunamadı'; end if;
  if exists (select 1 from public.stk_fis s where s.id = any(f) and (s.aile <> 'para' or s.siparis_id is not null or s.uretim_id is not null or s.tur = 'Maaş')) then
    return 'fiş (ya da bağlı fişi) stok / sipariş / üretim / maaş fişi';
  end if;
  if exists (select 1 from public.stk_hareket h where h.fis_id = any(f)) then return 'fişte stok satırı var'; end if;
  if exists (select 1 from public.stk2_mali_fis m where m.stk_fis_id = any(f))
     or exists (select 1 from public.stk2_mali_duzeltme_fis m where m.stk_fis_id = any(f))
     or exists (select 1 from public.stk2_fatura m where m.stk_fis_id = any(f) or m.sevk_fis_id = any(f))
     or exists (select 1 from public.stk2_fatura_duzeltme m where m.stk_fis_id = any(f) or m.iade_fis_id = any(f))
     or exists (select 1 from public.stk2_fatura_iade m where m.iade_fis_id = any(f))
     or exists (select 1 from public.stk2_hakedis m where m.mali_fis_id = any(f))
     or exists (select 1 from public.rez_sunucu_fis m where m.fis_id = any(f))
     or exists (select 1 from public.rez_tuketim_iz m where m.fis_id = any(f))
     or exists (select 1 from public.fis_karsilanan_iz m where m.fis_no = any(f)) then
    return 'fiş fatura / hakediş / ayırma / sipariş karşılama kaydına bağlı';
  end if;
  return null;
end $f$;

-- GÜVENİLİR GÖRÜNTÜ: kararın sonucunu etkileyen sunucu satırları (içerik; zaman damgası değil). Aynı istek için istek anında ve
-- uygulamada (kilitlerden sonra) aynı işlevle alınır; özet farklıysa kayıt değişmiştir.
create or replace function public.m18__goruntu(p_tip text, p_par jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $f$
declare
  h public.kas_hareket; kas_idler text[]; car_idler text[]; c public.kas_cek; ch public.car_hareket;
begin
  if p_tip in ('muhasebeHareketSil', 'muhasebeHareketGuncelle') then
    select * into h from public.kas_hareket where id = p_par ->> 'hareketId';
    if not found then return jsonb_build_object('tip', p_tip, 'par', p_par, 'hareket', null); end if;
    -- Çek anışı: hareketin kendisi + (fişliyse) fişin bütün kasa / cari satırları.
    kas_idler := array[h.id] || coalesce((select array_agg(k.id) from public.kas_hareket k where h.fis_id is not null
                   and k.fis_id in (select h.fis_id union select f.bagli_fis from public.stk_fis f where f.id = h.fis_id)), '{}');
    car_idler := coalesce((select array_agg(y.id) from public.car_hareket y where h.fis_id is not null
                   and y.fis_id in (select h.fis_id union select f.bagli_fis from public.stk_fis f where f.id = h.fis_id)), '{}');
    return jsonb_build_object('tip', p_tip, 'par', p_par,
      'hareket', jsonb_build_object('id', h.id, 'hesap', h.hesap_id, 'veri', h.veri, 'iptal', h.iptal, 'fis', h.fis_id),
      'hesap', (select jsonb_build_object('id', a.id, 'tur', a.tur, 'aktif', a.aktif, 'pb', a.veri ->> 'paraBirimi', 'ad', a.veri ->> 'ad') from public.kas_hesap a where a.id = h.hesap_id),
      'cek', public.m18__cek_anan(kas_idler || car_idler),
      'fis', case when h.fis_id is not null then public.m18__fis_goruntu(h.fis_id) end,
      'kural', public.fis_kural_aktif(),
      'donem', (select t.veri -> 'firmaBilgileri' ->> 'donemKapanis' from public.tanimlar t where t.id = 'tekil'));
  elsif p_tip = 'muhasebeHesapSil' then
    return jsonb_build_object('tip', p_tip, 'par', p_par,
      'hesap', (select jsonb_build_object('id', a.id, 'tur', a.tur, 'aktif', a.aktif, 'veri', a.veri) from public.kas_hesap a where a.id = p_par ->> 'id'),
      'hareket', (select count(*) from public.kas_hareket k where k.hesap_id = p_par ->> 'id' and not k.iptal));
  elsif p_tip = 'muhasebeCekSil' then
    select * into c from public.kas_cek where id = p_par ->> 'id';
    if not found then return jsonb_build_object('tip', p_tip, 'par', p_par, 'cek', null); end if;
    select * into ch from public.car_hareket where id = c.veri ->> 'hareketId';
    return jsonb_build_object('tip', p_tip, 'par', p_par,
      'cek', jsonb_build_object('id', c.id, 'veri', c.veri, 'iptal', c.iptal),
      'bagli', case when ch.id is not null then jsonb_build_object('id', ch.id, 'cari', ch.cari_id, 'tutar', ch.tutar, 'pb', ch.para_birimi, 'iptal', ch.iptal,
                 'fis', ch.fis_id, 'ek', ch.ek) end,
      'fis', case when ch.fis_id is not null then public.m18__fis_goruntu(ch.fis_id) end);
  end if;
  return null;   -- siparisSil / uretimSil: güvenilir sunucu uygulaması yok
end $f$;

-- İSTEK AÇILIRKEN GÖRÜNTÜ (onaylar AFTER INSERT). Görüntü alınamazsa istek yine açılır; satır `hedef` boş, neden yazılı → uygulamada inceleme.
create or replace function public.m18_onay_goruntu() returns trigger
language plpgsql security definer set search_path = public as $f$
declare v_tip text := new.veri ->> 'uygulaTipi'; g jsonb; hata text;
begin
  if v_tip is null or not (v_tip = any(public.m18__tipler())) then return null; end if;
  begin
    g := public.m18__goruntu(v_tip, coalesce(new.veri -> 'uygulaParametreleri', '{}'::jsonb));
    if g is null then hata := 'tur-desteklenmiyor'; end if;
  exception when others then g := null; hata := left(sqlstate || ' ' || sqlerrm, 300);
  end;
  insert into public.onay_uygulama (onay_id, tip, hedef, hedef_ozet, goruntu_hatasi)
  values (new.id, v_tip, g, case when g is not null then md5(g::text) end, hata)
  on conflict (onay_id) do nothing;
  return null;
end $f$;
drop trigger if exists m18_onay_goruntu on public.onaylar;
create trigger m18_onay_goruntu after insert on public.onaylar for each row execute function public.m18_onay_goruntu();

-- DOĞRUDAN "Onaylandı" KAPISI (onaylar BEFORE UPDATE; m15_onay_koru'dan sonra çalışır — ad sırası).
create or replace function public.m18_onay_karar_koru() returns trigger
language plpgsql security definer set search_path = public as $f$
begin
  if public.m15__bakim() then return new; end if;
  if new.durum = 'Onaylandı' and old.durum is distinct from 'Onaylandı'
     and coalesce(old.veri ->> 'uygulaTipi', '') = any(public.m18__tipler())
     and not exists (select 1 from public.onay_uygulama u where u.onay_id = new.id and u.durum = 'uygulandi') then
    raise exception 'M1809: bu onay türü (%) yalnız sunucuda uygulanarak onaylanır (onay_karar_uygula) — karar yazılmadı', old.veri ->> 'uygulaTipi'
      using errcode = '42501';
  end if;
  return new;
end $f$;
drop trigger if exists m18_onay_karar_koru on public.onaylar;
create trigger m18_onay_karar_koru before update on public.onaylar for each row execute function public.m18_onay_karar_koru();

-- SABİT KİLİT SIRASI (onay kilidinden sonra): çek danışma → hesap danışma → kasa hesabı → kasa hareketi → cari hareketi → çek satırı.
create or replace function public.m18__kilitle(p_tip text, p_par jsonb) returns void
language plpgsql security definer set search_path = public as $f$
declare
  h public.kas_hareket; hesaplar text[] := '{}'; cekler text[] := '{}'; x text; c public.kas_cek; v_fis text;
begin
  -- Fişli yol: fis_iptal'in kendi sırası (kalem → üretim → çek → hesap → fiş). Saf mali fişte kalem / üretim yok; çek ve hesap danışma
  -- kilitleri burada AYNI sırayla önceden alınır (fis_iptal yeniden ister — aynı işlemde etkisiz), fiş satırı fis_iptal'de.
  if p_tip in ('muhasebeHareketSil', 'muhasebeHareketGuncelle') then
    select * into h from public.kas_hareket where id = p_par ->> 'hareketId';
    if not found then return; end if;
    perform 1 from public.tanimlar t where t.id = 'tekil' for share;   -- dönem kapanışı kontrolle uygulama arasında değişmesin
    v_fis := h.fis_id;
    hesaplar := array[h.hesap_id];
  elsif p_tip = 'muhasebeHesapSil' then
    hesaplar := array[p_par ->> 'id'];
  elsif p_tip = 'muhasebeCekSil' then
    cekler := array[p_par ->> 'id'];
    select * into c from public.kas_cek where id = p_par ->> 'id';
    if found then select y.fis_id into v_fis from public.car_hareket y where y.id = c.veri ->> 'hareketId'; end if;
  end if;
  if v_fis is not null then
    cekler := cekler || coalesce((select array_agg(z.cek_id) from public.fis_cek_iz z
                where z.fis_id in (select v_fis union select f.bagli_fis from public.stk_fis f where f.id = v_fis)), '{}');
    hesaplar := hesaplar || coalesce((select array_agg(k.hesap_id) from public.kas_hareket k
                where k.fis_id in (select v_fis union select f.bagli_fis from public.stk_fis f where f.id = v_fis)), '{}');
  end if;
  for x in select distinct v from unnest(cekler) v where v is not null order by 1 loop
    perform pg_advisory_xact_lock(hashtextextended('kas_cek:' || x, 0));
  end loop;
  for x in select distinct v from unnest(hesaplar) v where v is not null order by 1 loop
    perform pg_advisory_xact_lock(hashtextextended('kas_hesap:' || x, 0));
  end loop;
  if p_tip = 'muhasebeHesapSil' then perform 1 from public.kas_hesap a where a.id = any(hesaplar) order by a.id for update; end if;
  perform 1 from public.kas_cek k where k.id = any(cekler) order by k.id for update;
end $f$;

create or replace function public.m18__hata(p_kod text, p_ileti text) returns void
language plpgsql volatile set search_path = public as $f$
begin
  raise exception '%: % Hiçbir şey değişmedi.', p_kod, p_ileti using errcode = p_kod;
end $f$;

-- ÇÖP KAYDI (istemci copaAt biçimi; kimlik onaya bağlı → tekrar denemede aynı kayıt). Kaynak silinmeden ÖNCE yazılır (niyet), kaynak
-- iptal / pasif olunca M14 tetiği AYNI işlemde yayınlar. Yazılamazsa hata — işlem bütünüyle geri döner.
create or replace function public.m18__cop(p_onay text, p_tur text, p_baslik text, p_veri jsonb, p_ozet text, p_ust jsonb, p_yan boolean)
returns text language plpgsql security definer set search_path = public as $f$
declare r jsonb; z jsonb := public.iz_kisi(); kid text := 'cop-onay-' || p_onay;
begin
  r := public.cop_yaz(jsonb_build_object('kayitlar', jsonb_build_array(jsonb_build_object(
    'id', kid, 'tur', p_tur, 'baslik', p_baslik, 'ozet', coalesce(p_ozet, ''), 'veri', p_veri, 'ustKayit', p_ust,
    'yanEtkiliMi', p_yan, 'geriAlinabilirMi', false, 'kullaniciAd', coalesce(z ->> 'ad', '—'), 'kullaniciId', z ->> 'id',
    'onayId', p_onay))));
  if coalesce(r -> 0 ->> 'durum', '') not in ('bekliyor', 'yayinlandi', 'zaten') then
    perform public.m18__hata('M1816', format('çöp kaydı yazılamadı (%s)', left(coalesce(r -> 0 ->> 'sebep', r::text), 200)));
  end if;
  return kid;
end $f$;

create or replace function public.onay_karar_uygula(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  v_id text := nullif(btrim(coalesce(p ->> 'onay_id', '')), '');
  v_istek text := p ->> 'istek_id';
  v_karar text := p ->> 'karar_tarihi';
  eposta text := lower(auth.jwt() ->> 'email');
  o public.onaylar; u public.onay_uygulama; v_tip text; v_par jsonb; g jsonb;
  h public.kas_hareket; a public.kas_hesap; c public.kas_cek; ch public.car_hareket;
  v_neden text; v_cop text; r jsonb; v_sonuc jsonb; v_donem text;
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' or not public.yonetici_mi() then
    raise exception 'M1801: onaylanan işlemi yalnız Yönetici uygular. Hiçbir şey değişmedi.' using errcode = '42501';
  end if;
  if v_id is null or v_istek is distinct from 'ou:' || v_id or coalesce(v_karar, '') !~ '^\d{4}-\d{2}-\d{2}T' then
    raise exception 'M1802: onay kimliği, istek kimliği (ou:<onay>) ya da karar zamanı geçersiz. Hiçbir şey değişmedi.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('onay_uygula:' || v_id, 0));
  select * into o from public.onaylar where id = v_id for update;
  if not found then perform public.m18__hata('M1803', 'onay isteği bulunamadı.'); end if;
  v_tip := o.veri ->> 'uygulaTipi';
  v_par := coalesce(o.veri -> 'uygulaParametreleri', '{}'::jsonb);
  if v_tip is null or not (v_tip = any(public.m18__tipler())) then
    perform public.m18__hata('M1804', format('bu onay türü (%s) bu yoldan uygulanmaz.', coalesce(v_tip, '—')));
  end if;
  select * into u from public.onay_uygulama where onay_id = v_id for update;
  -- EŞGÜÇLÜLÜK: uygulanmış onay ikinci kez uygulanmaz (yeniden deneme / yanıt kaybı / ikinci cihaz) — kayıtlı sonuç döner.
  if found and u.durum = 'uygulandi' then
    return jsonb_build_object('durum', 'zaten', 'onay_id', v_id, 'istek_id', u.istek_id, 'karar_tarihi', u.karar_tarihi,
                              'uygulama_zamani', u.uygulama_zamani, 'sonuc', u.sonuc);
  end if;
  if o.durum = 'Reddedildi' then perform public.m18__hata('M1805', 'istek reddedilmiş — uygulanmaz.'); end if;
  -- ESKİ BİÇİM: sunucu kaydı olmadan "Onaylandı" (M18 öncesi karar) — uygulanıp uygulanmadığı kanıtlanamaz; sessizce tamamlanmaz.
  if o.durum is distinct from 'Bekliyor' then
    return jsonb_build_object('durum', 'inceleme', 'neden', 'eski-onay', 'onay_id', v_id,
      'ileti', 'Bu onay M18 öncesi verilmiş; işlemin uygulanıp uygulanmadığı sunucuda kayıtlı değil. İlgili kaydı elle inceleyin; bu yoldan uygulanmaz.');
  end if;
  if v_tip in ('siparisSil', 'uretimSil') then
    return jsonb_build_object('durum', 'inceleme', 'neden', 'tur-desteklenmiyor', 'onay_id', v_id,
      'ileti', 'Sipariş / üretim silme onayla uygulanmaz (güvenilir sunucu yolu yok). İsteği reddedin; işlem yetkili kullanıcıca ilgili ekrandan yapılır.');
  end if;
  if u.onay_id is null or u.hedef is null then
    return jsonb_build_object('durum', 'inceleme', 'neden', 'goruntu-yok', 'onay_id', v_id,
      'ileti', 'İstek açılırken hedefin güvenilir görüntüsü alınmamış (M18 öncesi istek ya da görüntü hatası). İsteği reddedin; gerekiyorsa yeni istek açılsın.');
  end if;

  perform public.m18__kilitle(v_tip, v_par);
  g := public.m18__goruntu(v_tip, v_par);
  if g is null or md5(g::text) is distinct from u.hedef_ozet then
    perform public.m18__hata('M1806', 'istek açıldıktan sonra kayıt değişti — eski onay uygulanmadı; yeni istek gerekir.');
  end if;

  if v_tip in ('muhasebeHareketSil', 'muhasebeHareketGuncelle') then
    select * into h from public.kas_hareket where id = v_par ->> 'hareketId';
    if not found or h.iptal then perform public.m18__hata('M1807', 'hareket bulunamadı ya da zaten iptal.'); end if;
    if h.hesap_id is distinct from v_par ->> 'hesapId' then perform public.m18__hata('M1806', 'istek açıldıktan sonra kayıt değişti (hesap).'); end if;
    -- MEVCUT SUNUCU KURALI (fis_satir_koru, fiş kuralı etkin — pilot hâli): kasa / cari satırının tutarı, tarihi, açıklaması değişmez;
    -- düzeltme = fiş iptali + yeni fiş (v1.737 kararı). Fişsiz (eski usul) satır da yalnız fiş kapısından iptal edilir — M18 bu kapıyı
    -- açmaz. Bu yüzden onaylı DÜZELTME hiç uygulanmaz; fişsiz satırın onaylı SİLMESİ de reddedilir.
    if v_tip = 'muhasebeHareketGuncelle' then
      perform public.m18__hata('M1813', case when h.fis_id is not null
        then 'sunucu fişinin satırı düzenlenmez — fiş iptal edilip (silme) doğrusu yeni fişle girilir.'
        else 'kasa hareketi düzenlenmez (fiş kuralı) — silinip doğrusu yeni fişle girilir.' end);
    end if;
    if h.fis_id is null then
      perform public.m18__hata('M1820', 'fişsiz (eski usul) hareket sunucu kuralı gereği yalnız fiş kapısından iptal edilir — onaylı silme uygulanmaz; kayıt elle incelenmeli.');
    end if;
    -- ÇEK BAĞI (kullanıcı koşulu: eski çek tahsiline bağlı hareket onayla silinmez). Fişin çek izindeki çekler fis_iptal ile geri alınır
    -- (mevcut sunucu yolu); izde olmayan her çek anışı → ret.
    if exists (select 1 from jsonb_array_elements(g -> 'cek') e
                where (e ->> 'id') not in (select x ->> 'cek' from jsonb_array_elements(coalesce(g -> 'fis' -> 'cek', '[]'::jsonb)) x)) then
      perform public.m18__hata('M1810', 'hareket bir çek işlemine bağlı — onayla silinmez; çekin "son işlemi geri al" yolu kullanılmalı.');
    end if;
    v_donem := g ->> 'donem';
    if v_donem is not null and left(coalesce(h.veri ->> 'tarih', ''), 10) <> '' and left(h.veri ->> 'tarih', 10) <= v_donem then
      perform public.m18__hata('M1812', format('hareket kapalı dönemde (%s ve öncesi).', v_donem));
    end if;
    v_neden := public.m18__fis_saf_mali(h.fis_id);
    if v_neden is not null then
      perform public.m18__hata('M1808', format('hareketin fişi onayla iptal edilemez: %s. Fiş, yetkili kullanıcıca Fişler ekranından iptal edilir.', v_neden));
    end if;
    r := public.fis_iptal(jsonb_build_object('no', h.fis_id, 'sebep', 'Onaylı kasa / banka hareketi silme (' || v_id || ')'));
    if coalesce((r ->> 'zatenIptal')::boolean, false) then
      perform public.m18__hata('M1806', 'istek açıldıktan sonra kayıt değişti (fiş zaten iptal).');
    end if;
    v_sonuc := jsonb_build_object('islem', 'fisIptal', 'fisNo', r ->> 'fisNo', 'bagliFisNo', r ->> 'bagliFisNo',
               'cek', coalesce((select jsonb_agg(x ->> 'id') from jsonb_array_elements(r -> 'cekler') x), '[]'::jsonb));
  elsif v_tip = 'muhasebeHesapSil' then
    select * into a from public.kas_hesap where id = v_par ->> 'id';
    if not found or not a.aktif then perform public.m18__hata('M1807', 'hesap bulunamadı ya da zaten kapalı.'); end if;
    if (g ->> 'hareket')::int > 0 then
      perform public.m18__hata('M1815', format('hesapta %s hareket kayıtlı — hareket gören hesap silinemez.', g ->> 'hareket'));
    end if;
    v_cop := public.m18__cop(v_id, case when a.tur = 'kasa' then 'kasa' else 'banka' end, coalesce(a.veri ->> 'ad', a.id),
      a.veri || jsonb_build_object('id', a.id, 'hareketler', '[]'::jsonb), 'hareketsiz', null, false);
    perform public.kas_yaz(jsonb_build_object('hesapSil', jsonb_build_array(a.id)));
    if not exists (select 1 from public.cop where id = v_cop) then
      perform public.m18__hata('M1816', 'çöp kaydı kaynakla aynı işlemde yayınlanmadı.');
    end if;
    v_sonuc := jsonb_build_object('islem', 'hesapPasif', 'hesap', a.id, 'cop', v_cop);
  elsif v_tip = 'muhasebeCekSil' then
    select * into c from public.kas_cek where id = v_par ->> 'id';
    if not found or c.iptal then perform public.m18__hata('M1807', 'çek bulunamadı ya da zaten silinmiş.'); end if;
    -- 200 cekSilinebilirMi ile aynı: portföyde ve etkin geçmişi yok (geri alma satırı ve geri alınan satır sayılmaz).
    if coalesce(c.veri ->> 'durum', 'Portföyde') <> 'Portföyde' then
      perform public.m18__hata('M1817', format('çek "%s" aşamasında — portföyden çıkmış çek silinemez.', c.veri ->> 'durum'));
    end if;
    if exists (select 1 from jsonb_array_elements(case when jsonb_typeof(c.veri -> 'gecmis') = 'array' then c.veri -> 'gecmis' else '[]'::jsonb end) e
                where not coalesce((e ->> 'geriAlma')::boolean, false)
                  and coalesce(e ->> 'id', '') not in (select coalesce(x ->> 'geriAlinanSatirId', '') from jsonb_array_elements(c.veri -> 'gecmis') x
                                                       where nullif(x ->> 'geriAlinanSatirId', '') is not null)) then
      perform public.m18__hata('M1817', 'bu çekin işlem geçmişi var — geçmişi olan çek silinemez.');
    end if;
    select * into ch from public.car_hareket where id = nullif(c.veri ->> 'hareketId', '') and not iptal;
    if ch.id is not null and ch.fis_id is not null then
      -- 100 cekHareketiyleSil → removeHareketEverywhere: sunucu fişi BÜTÜN iptal edilir (çek, fiş çek iziyle geri alınır).
      v_neden := public.m18__fis_saf_mali(ch.fis_id);
      if v_neden is not null then
        perform public.m18__hata('M1808', format('çeke bağlı hareketin fişi onayla iptal edilemez: %s.', v_neden));
      end if;
      r := public.fis_iptal(jsonb_build_object('no', ch.fis_id, 'sebep', 'Onaylı çek silme (' || v_id || ')'));
      if coalesce((r ->> 'zatenIptal')::boolean, false) then
        perform public.m18__hata('M1806', 'istek açıldıktan sonra kayıt değişti (fiş zaten iptal).');
      end if;
      if exists (select 1 from public.kas_cek k where k.id = c.id and not k.iptal) then
        perform public.m18__hata('M1818', 'fiş iptal edildi ama çek fiş iziyle geri alınmadı (eski fiş) — işlem geri alındı; elle incelenmeli.');
      end if;
      v_sonuc := jsonb_build_object('islem', 'fisIptal', 'fisNo', r ->> 'fisNo', 'bagliFisNo', r ->> 'bagliFisNo', 'cek', jsonb_build_array(c.id));
    elsif ch.id is not null then
      perform public.m18__hata('M1819', 'eski kayıt: çek fişsiz bir cari hareketine bağlı — onayla silinmez; çek ve hareketi Cari ekranından silinir.');
    else
      v_cop := public.m18__cop(v_id, 'cek', btrim(coalesce(c.veri ->> 'cekNo', 'Çek') || ' · ' || coalesce(c.veri ->> 'kesideci', '')),
        c.veri || jsonb_build_object('id', c.id),
        concat_ws(' ', c.veri ->> 'tutar', c.veri ->> 'paraBirimi') || ' · vade ' || coalesce(c.veri ->> 'vadeTarihi', '—') || ' · ' || coalesce(c.veri ->> 'durum', ''),
        null, false);
      perform public.kas_yaz(jsonb_build_object('cekIptal', jsonb_build_array(c.id), 'cekOnceki', jsonb_build_object(c.id, c.veri)));
      if not exists (select 1 from public.cop where id = v_cop) then
        perform public.m18__hata('M1816', 'çöp kaydı kaynakla aynı işlemde yayınlanmadı.');
      end if;
      v_sonuc := jsonb_build_object('islem', 'cekIptal', 'cek', jsonb_build_array(c.id), 'cop', v_cop);
    end if;
  end if;

  -- Önce sunucu kaydı (karar kapısı bunu arar), sonra karar.
  update public.onay_uygulama set durum = 'uygulandi', istek_id = v_istek, karar_tarihi = v_karar, uygulayan = eposta,
         uygulama_zamani = now(), sonuc = v_sonuc
   where onay_id = v_id;
  update public.onaylar set durum = 'Onaylandı', veri = veri || jsonb_build_object('durum', 'Onaylandı', 'kararTarihi', v_karar), surum = surum + 1
   where id = v_id;
  return jsonb_build_object('durum', 'uygulandi', 'onay_id', v_id, 'istek_id', v_istek, 'karar_tarihi', v_karar, 'sonuc', v_sonuc);
end $f$;

revoke all on function public.onay_karar_uygula(jsonb) from public, anon;
grant execute on function public.onay_karar_uygula(jsonb) to authenticated;
do $d$ declare f text; begin
  foreach f in array array['m18__tipler()', 'm18__cek_anan(text[])', 'm18__fis_goruntu(text)', 'm18__fis_saf_mali(text)',
    'm18__goruntu(text,jsonb)', 'm18_onay_goruntu()', 'm18_onay_karar_koru()', 'm18__kilitle(text,jsonb)', 'm18__hata(text,text)',
    'm18__cop(text,text,text,jsonb,text,jsonb,boolean)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  revoke all on function public.m18__onay_gorur(text) from public, anon;
  grant execute on function public.m18__onay_gorur(text) to authenticated;
end $d$;

