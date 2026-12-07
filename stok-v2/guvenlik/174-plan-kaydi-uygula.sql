-- 174 — PLAN KAYDI TEK SUNUCU İŞLEMİ (6 Aralık). YEREL HAZIRLIK — canlıya kurulum AYRI ONAY.
-- Kullanıcı: "Emir, sipariş kalem bağı ve rezervasyon birlikte yazılsın; biri reddedilirse hiçbiri yazılmasın. Yanıt kaybında aynı istek
-- çift emir oluşturmasın. İki cihaz aynı miktarı eşzamanlı planlayamasın. Kısmi planlama ve plan iptali/geri alma birlikte tutarlı olsun.
-- Gerekli sunucu paketi yoksa işlem açık nedenle dursun; sessizce eski parçalı yola dönmesin."
--
-- NEDEN: 1.744.219'e kadar Tedarik Planlama'dan üretim açmak ÜÇ AYRI istek (078 planlaUretim): üretim listesi (uretim), stok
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
-- RET KODLARI (yeni aralık KR130–KR144; KR120–KR126 başka pakette kullanılıyor; KR135–KR139 ve KR144 plan bağı koruması, dosya sonu):
--   KR130 sipariş / kalem yok (silinmiş)              KR131 kalem başka cihazda değişmiş / planlanmış (yenileyip yeniden deneyin)
--   KR132 yük tutarsız (istemci hatası; miktar korunumu, yer tutucu, sipariş bağı)
--   KR133 geri alınacak üretim bulunamadı / numarası bilinmiyor     KR134 üretim numarası çakıştı (eski istemci aynı anda numara verdi)
--   KR006 iptal edilmiş sipariş (fis_kes ile aynı kod).
--   KR140–KR143 sunucu doğrulamaları (kapanış 4): ürün uygunluğu, beden dağılımı, reçete onayı, rezervasyon miktarı — aşağıda.
--
-- ÖNKOŞUL: fis-defteri.sql (alt_yaz, fis_kalem_kilitle, fis_alt_karsilanansiz, uretim_sil) kurulu. Yoksa hiçbir şey değiştirmeden durur.
-- KURULUM SIRASI (6 Aralık; kapanış 3 ile güncellendi, 168 §6–7): eski istemci (1.744.221 öncesi (yayındaki 1.744.186 dahil) / geri dönüş 1.744.222) bu işlevleri çağırmaz ve
-- kilit / önceki hâl denetimi olmadan emri ve kalem bağını AYRI isteklerle yazar. Kapanış ölçümü (168 §6.4, O5): bayat eski cihaz yeni
-- emrin kalem bağını başka emre çevirip fazla üretim bıraktı. Dosyanın sonundaki PLAN BAĞI KORUMASI artık bu yazmaları açık KR koduyla
-- durdurur (eski istemcide planlama, emirden emre geçiş, planlı kalem silme, ayrı emir ve emir rezervasyonu; eski plan geri alma çalışır).
-- Bakım penceresi EK ÖNLEM olarak kalır: bu dosya ve 1.744.221 aynı pencerede, planlama durdurulmuşken kurulur; bütün cihazlar 221'e
-- geçene dek planlama yapılmaz (eski cihazdaki kullanıcı ret iletisiyle karşılaşmasın). 1.744.221 sunucuda bu işlevleri bulamazsa
-- planlama / geri alma YAPMAZ, açık iletiyle durur (eski parçalı yola dönmez).
-- SUNUCU DOĞRULAMALARI (kapanış 4, 168 §8): kurulumdan sonra planlama yalnız onaylı reçeteyle, sunucudaki kalan miktarla ve sunucunun
-- hesapladığı rezervasyonla yazılır (KR140–KR143). 174'ten önceki damgasız onaylar varlığıyla kabul edilir; ilk yeniden onayda damgalanır.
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

-- ══ SUNUCU DOĞRULAMALARI (6 Aralık, kapanış 4) ══════════════════════════════════════════════════════════════════════════════════════════
-- Kullanıcı: "Reçete onayı, ürün/renk/beden uygunluğu ve rezervasyon miktarı sunucuda doğrulansın. İstemciden gelen hesap doğrudan doğru
-- kabul edilmesin."
-- NEDEN: uretim_planla emri, bedenleri ve rezervasyonları istemcinin hesabıyla yazıyordu; yalnız kalem ↔ emir ürün / rengi ve miktar
-- korunumu denetleniyordu (KR132). Reçetesi onaysız / eksik ürüne, satın alınan ya da pasif ürüne emir; kalemlerle uyuşmayan beden dağılımı;
-- reçeteden fazla / eksik ya da reçetede olmayan hammaddeye rezervasyon sunucudan geçerdi. Şimdi üçü de yazmadan önce, kilit altında,
-- SUNUCUDAKİ satırlardan yeniden hesaplanır; uyuşmazsa açık ret, hiçbir kayıt yazılmaz:
--   KR140  ürün uygun değil: ürün kartı yok, Mamul değil, pasif ya da satın alınan (reçetesiz) ürün.
--   KR141  beden dağılımı: emrin beden_miktarlari, bağlanan kalemlerin (sunucudaki beden adı) planlanan miktarlarıyla birebir değil.
--   KR142  reçete onayı: reçete boş, miktarsız satır, onaylanmamış geçmişten gelen renk eşleşmesi, emrin rengine uyan satır yok, onay yok
--          ya da onaydan sonra reçete değişmiş (sunucu damgası, aşağıda).
--   KR143  rezervasyon: gönderilen rezervasyonlar, emrin reçetesinden istemcinin kuralıyla (078 uretimPlaniKur) yeniden hesaplanan
--          ihtiyaçla birebir değil (hammadde, etkin renk, boy, miktar — 6 hane).
-- REÇETE ONAYI NASIL DOĞRULANIR: istemcinin onay imzası (055 receteImzasi) JavaScript'in JSON.stringify sırasına ve sayı yazımına bağlı;
-- sunucuda birebir yeniden üretilemez (iç içe nesnelerde anahtar sırası jsonb'de değişir). Bu yüzden sunucu KENDİ damgasını tutar: ürün
-- satırına yeni bir onay yazıldığında (imza değişti ya da ilk onay) `pln_recete_onay_damga` tetikleyicisi o anki reçetenin özetini
-- (pln_recete_ozet: imza dışı alanlar istemcideki gibi çıkarılmış satırlar + hammaddesiz prosesler; sıra / sayı yazımı farkı özet
-- değiştirmez) onay kaydına `sunucuOzet` olarak ekler. Planlamada özet güncel reçeteyle aynı olmalı. Damgasız ESKİ onay (174 kurulmadan
-- önce verilmiş): onay kaydı ve imza dolu olmalı, bayatlığı sunucuda bilinemez — istemci kapısı (receteOnayDurumu) yerinde; ürün yeniden
-- onaylanınca damgalanır. 175 salt okur sorgusu damgasız onaylı ürünleri sayar.
-- KAPSAM: yalnız planlama (uretim_planla). Elle açılan bağsız (stoğa) emir, hurda telafisi ve numune bu yoldan geçmez (istemci kapısı).

-- Reçete özeti: satırlardan istemcinin imza dışı tuttuğu alanlar ve boş değerler çıkarılır; satırlar metinleriyle sıralanır (sıra farkı
-- değişiklik sayılmaz). Sayılar sondaki sıfırlardan arındırılır (trim_scale): jsonb 0.50'yi metinde 0.50 yazar, istemci aynı değeri 0.5
-- gönderir — yazım farkı reçete değişikliği sayılmasın (sınandı: D3).
create or replace function public.pln_recete_ozet(p_recete jsonb, p_ek jsonb) returns text
language sql immutable set search_path = public, pg_temp as $$
  select md5(jsonb_build_array(
    coalesce((select jsonb_agg(t.s order by t.s::text) from (
       select (select coalesce(jsonb_object_agg(kv.key, case when jsonb_typeof(kv.value) = 'number' then to_jsonb(trim_scale((kv.value #>> '{}')::numeric)) else kv.value end), '{}'::jsonb)
                 from jsonb_each(r) kv
                where kv.key not in ('id', 'eklemeId', 'eklemeTarihi', 'renkGecmisten', 'renkOnayli', 'hammaddeAd')
                  and jsonb_typeof(kv.value) <> 'null' and kv.value <> '""'::jsonb) s
         from jsonb_array_elements(case when jsonb_typeof(p_recete) = 'array' then p_recete else '[]'::jsonb end) r
        where jsonb_typeof(r) = 'object') t), '[]'::jsonb),
    coalesce((select jsonb_agg(e order by e::text) from jsonb_array_elements(
       case when jsonb_typeof(p_ek -> 'receteEkProsesler') = 'array' then p_ek -> 'receteEkProsesler' else '[]'::jsonb end) e), '[]'::jsonb))::text)
$$;
revoke all on function public.pln_recete_ozet(jsonb, jsonb) from public, anon, authenticated;

-- Onay damgası: yeni onay (imza ilk kez / değişti) → o anki reçetenin özeti onaya eklenir. Onay aynı kalıp reçete değişirse damga ESKİ
-- reçeteyi gösterir (planlamada KR142 "onaydan sonra değişti" — istemcinin "degisti" durumu). Bayat istemci onayı damgasız geri yazarsa
-- (imza aynı) eski damga korunur. Onay kaldırılırsa (null) dokunulmaz.
create or replace function public.pln_recete_onay_damga() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_yeni jsonb := case when jsonb_typeof(new.ek) = 'object' and jsonb_typeof(new.ek -> 'receteOnay') = 'object' then new.ek -> 'receteOnay' end;
  v_eski jsonb := case when tg_op = 'UPDATE' and jsonb_typeof(old.ek) = 'object' and jsonb_typeof(old.ek -> 'receteOnay') = 'object' then old.ek -> 'receteOnay' end;
begin
  if v_yeni is null or nullif(btrim(coalesce(v_yeni ->> 'imza', '')), '') is null then return new; end if;
  if v_eski is null or (v_yeni ->> 'imza') is distinct from (v_eski ->> 'imza') or (v_yeni - 'sunucuOzet') is distinct from (v_eski - 'sunucuOzet') then
    new.ek := jsonb_set(new.ek, '{receteOnay,sunucuOzet}', to_jsonb(public.pln_recete_ozet(new.recete, new.ek)));
  elsif v_eski ? 'sunucuOzet' then
    new.ek := jsonb_set(new.ek, '{receteOnay,sunucuOzet}', v_eski -> 'sunucuOzet');
  else
    -- Damgasız eski onay (174'ten önce verilmiş) aynı imzayla geri yazılıyor: damgayı YALNIZ sunucu koyar. İstemcinin gönderdiği
    -- sunucuOzet atılır — yoksa bir istemci değişmiş reçetenin özetini kendi yazıp onaysız reçeteyi onaylı gösterebilirdi.
    new.ek := new.ek #- '{receteOnay,sunucuOzet}';
  end if;
  return new;
end $$;
revoke all on function public.pln_recete_onay_damga() from public, anon, authenticated;
drop trigger if exists zz_pln_recete_onay_damga on public.urunler;
-- AD "zz_" ile başlar: PostgreSQL aynı olaydaki BEFORE tetikleyicilerini AD SIRASIYLA çalıştırır; rct_recete_koru reçete satırlarını
-- tamamlayabilir (new.recete := …). Damga EN SON çalışmalı ki kayda geçen reçetenin özetini alsın.
create trigger zz_pln_recete_onay_damga before insert or update of ek, recete on public.urunler
  for each row execute function public.pln_recete_onay_damga();

-- BEKLENEN REZERVASYON — istemcinin kuralıyla birebir (078 uretimPlaniKur "OTOMATİK HAMMADDE REZERVASYONU"; seçim / renk / boy işlevleri
-- teslim denetiminin istemciyle eşlenmiş işlevleri: rct_mamul_renk_uygun, rct_teslim_bedeni; tüketim kuralı 050 receteTuketimi =
-- round(round(katsayı, 6) × round(adet, 6), 6)). Yeni emirde istemci renk kimliği / ölçü kimliği taşımaz (u.renkId, u.olcuIdleri yok) →
-- ad karşılaştırmasına düşen aynı yol. Satırlar: kullanılmaz değil, kutusuz emirde değişken ambalaj değil, emrin mamul renginde.
-- Anahtar istemcideki gibi HAM metin (hammadde | etkin renk | boy; tanımsız = 'undefined'); dönen satırlarda renk / boy boşsa '' (istemci
-- boş değeri null yazar). Miktarı sıfır olan anahtar dönmez (istemci yazmaz).
create or replace function public.pln_rez_beklenen(p_urun text, p_renk text, p_bm jsonb, p_amb jsonb) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_rec jsonb; x jsonb; v_dag jsonb; v_toplam numeric; v_b text; v_adet numeric; v_hid text; v_kat text; v_tip text; v_degisken boolean;
  v_tercih jsonb := case when jsonb_typeof(p_amb) = 'object' then p_amb end; v_etkin text; v_anahtar text;
  v_ihtiyac jsonb := '{}'::jsonb; v_sonuc jsonb := '[]'::jsonb; v_k text; v_v jsonb;
begin
  select case when jsonb_typeof(u.recete) = 'array' then u.recete end into v_rec from public.urunler u where u.id = p_urun;
  if v_rec is null then return '[]'::jsonb; end if;
  select coalesce(jsonb_object_agg(z.bd, z.m), '{}'::jsonb), coalesce(sum(z.m), 0) into v_dag, v_toplam from (
    select y ->> 'beden' bd, sum(coalesce(public.rct_sayi(y -> 'miktar'), 0)) m
      from jsonb_array_elements(case when jsonb_typeof(p_bm) = 'array' then p_bm else '[]'::jsonb end) y
     where y ->> 'beden' is not null group by 1) z;
  for x in select r from jsonb_array_elements(v_rec) r where jsonb_typeof(r) = 'object' loop
    if coalesce(x ->> 'kullanilmaz', '') = 'true' then continue; end if;
    v_hid := x ->> 'hammaddeUrunId';
    select kategori, coalesce(malzeme_tipi, '') into v_kat, v_tip from public.urunler where id = v_hid;
    v_degisken := case when x ? 'ambalajDegisken' then coalesce(x ->> 'ambalajDegisken', '') = 'true' else coalesce(v_kat, '') <> 'Mamul' and coalesce(v_tip, '') = 'Ambalaj' end;
    if v_tercih is not null and coalesce(v_tercih ->> 'kutusuz', '') = 'true' and v_degisken then continue; end if;
    if not public.rct_mamul_renk_uygun(x, p_urun, p_renk, null) then continue; end if;
    if (x ->> 'mamulBeden') = 'Tüm Bedenler' then   -- istemci: r.mamulBeden === "Tüm Bedenler" (birebir)
      v_adet := v_toplam;
    else v_b := public.rct_teslim_bedeni(x, p_urun, v_dag, null); v_adet := case when v_b is null then 0 else coalesce(public.rct_sayi(v_dag -> v_b), 0) end; end if;
    if coalesce(v_adet, 0) = 0 then continue; end if;
    if v_tercih is null or coalesce(v_tercih ->> 'renk', '') = '' then v_etkin := public.rct_js(x -> 'renk');
    elsif coalesce(v_tercih ->> 'urunId', '') <> '' then v_etkin := case when v_hid = v_tercih ->> 'urunId' then v_tercih ->> 'renk' else public.rct_js(x -> 'renk') end;
    else v_etkin := case when v_degisken then v_tercih ->> 'renk' else public.rct_js(x -> 'renk') end; end if;
    v_anahtar := public.rct_js(x -> 'hammaddeUrunId') || '|' || v_etkin || '|' || public.rct_js(x -> 'beden');
    v_ihtiyac := jsonb_set(v_ihtiyac, array[v_anahtar], jsonb_build_object(
      'urun_id', coalesce(v_hid, ''),
      'renk', case when v_etkin in ('undefined', 'null') then '' else v_etkin end,
      'beden', case when public.rct_js(x -> 'beden') in ('undefined', 'null') then '' else public.rct_js(x -> 'beden') end,
      'miktar', round(coalesce(public.rct_sayi(v_ihtiyac -> v_anahtar -> 'miktar'), 0)
                      + round(round(coalesce(public.rct_sayi(x -> 'miktar'), 0), 6) * round(v_adet, 6), 6), 6)));
  end loop;
  for v_k, v_v in select key, value from jsonb_each(v_ihtiyac) loop
    if (v_v ->> 'miktar')::numeric > 0 then v_sonuc := v_sonuc || jsonb_build_array(v_v); end if;
  end loop;
  return v_sonuc;
end $$;
revoke all on function public.pln_rez_beklenen(text, text, jsonb, jsonb) from public, anon, authenticated;

-- Planlama doğrulaması (uretim_planla içinden, kilit altında, yazmadan önce). p_uretim / p_kalem / p_once / p_rez: uretim_planla'nın yükü.
create or replace function public.pln_plan_dogrula(p_uretim jsonb, p_kalem jsonb, p_once jsonb, p_rez jsonb) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  u jsonb; v_urun public.urunler; v_ek jsonb; v_onay jsonb; v_rec jsonb; v_ad text; v_hata text; v_bek text[]; v_gel text[];
begin
  for u in select e from jsonb_array_elements(p_uretim) e loop
    v_urun := null;
    select * into v_urun from public.urunler where id = u ->> 'urun_id';
    v_ad := coalesce(v_urun.ad, u ->> 'model', u ->> 'urun_id', '?');
    v_ek := case when jsonb_typeof(v_urun.ek) = 'object' then v_urun.ek else '{}'::jsonb end;
    -- KR140 ÜRÜN
    if v_urun.id is null then
      raise exception 'KR140: Üretim planlanamaz — ürün kartı sunucuda yok (%). Sayfayı yenileyin. Hiçbir kayıt değişmedi', v_ad using errcode = 'KR140'; end if;
    if coalesce(v_urun.kategori, '') <> 'Mamul' or coalesce(v_urun.pasif, false) or coalesce(v_ek ->> 'satinAlinan', '') = 'true' then
      raise exception 'KR140: Üretim planlanamaz — % üretilen bir mamul değil (%). Hiçbir kayıt değişmedi', v_ad,
        case when coalesce(v_ek ->> 'satinAlinan', '') = 'true' then 'satın alınan ürün: satın almaya gönderin' when coalesce(v_urun.pasif, false) then 'ürün pasif'
             else 'kategori ' || coalesce(v_urun.kategori, 'yok') end using errcode = 'KR140'; end if;
    -- KR141 BEDEN: emrin dağılımı = bağlanan kalemlerin planlanan miktarı (miktar − önceki teslim), SUNUCUDAKİ kalem bedeniyle
    select string_agg(coalesce(bd, '(boş)') || ' emirde ' || coalesce(e_m::text, '0') || ' kalemde ' || coalesce(k_m::text, '0'), ', ') into v_hata from (
      select coalesce(e.bd, k.bd) bd, e.m e_m, k.m k_m from
        (select coalesce(y ->> 'beden', '') bd, round(sum(coalesce(public.rct_sayi(y -> 'miktar'), 0)), 6) m   -- null ile "" aynı beden (inceleme küçük bulgu)
           from jsonb_array_elements(case when jsonb_typeof(u -> 'beden_miktarlari') = 'array' then u -> 'beden_miktarlari' else '[]'::jsonb end) y group by 1) e
        full join
        (select coalesce(sk.beden, '') bd, round(sum((x ->> 'miktar')::numeric - coalesce((o ->> 'karsilanan')::numeric, 0)), 6) m
           from jsonb_array_elements(p_kalem) x join jsonb_array_elements(p_once) o on o ->> 'id' = x ->> 'id'
           join public.siparis_kalemleri sk on sk.id::text = x ->> 'id'
          where x -> 'planlama' ->> 'referansNo' = u ->> 'siparis_no' group by 1) k on k.bd = coalesce(e.bd, '')
       where e.m is distinct from k.m) q;
    if v_hata is not null then
      raise exception 'KR141: % emrinin beden dağılımı bağlanan kalemlerle uyuşmuyor (%) — sayfayı yenileyip yeniden planlayın. Hiçbir kayıt değişmedi', v_ad, v_hata using errcode = 'KR141'; end if;
    -- KR142 REÇETE ONAYI
    v_rec := case when jsonb_typeof(v_urun.recete) = 'array' then v_urun.recete else '[]'::jsonb end;
    v_onay := case when jsonb_typeof(v_ek -> 'receteOnay') = 'object' then v_ek -> 'receteOnay' end;
    v_hata := case
      when jsonb_array_length(v_rec) = 0 then 'reçetede hiç hammadde yok'
      when exists (select 1 from jsonb_array_elements(v_rec) r where coalesce(r ->> 'kullanilmaz', '') <> 'true' and not coalesce(public.rct_sayi(r -> 'miktar'), 0) > 0)
        then 'miktarı girilmemiş satır var'
      when exists (select 1 from jsonb_array_elements(v_rec) r where coalesce(r ->> 'renkGecmisten', '') = 'true') then 'geçmişten gelen (kırmızı) renk eşleşmesi onaylanmadı'
      when not exists (select 1 from jsonb_array_elements(v_rec) r where public.rct_mamul_renk_uygun(r, v_urun.id, u ->> 'renk', null))
        then 'reçetede "' || coalesce(u ->> 'renk', '') || '" rengine bağlı satır yok'
      when v_onay is null or nullif(btrim(coalesce(v_onay ->> 'imza', '')), '') is null then 'reçete onaylanmamış'
      when v_onay ? 'sunucuOzet' and (v_onay ->> 'sunucuOzet') is distinct from public.pln_recete_ozet(v_urun.recete, v_ek) then 'reçete onaydan sonra değişti — yeniden onaylayın'
    end;
    if v_hata is not null then
      raise exception 'KR142: % için üretim planlanamaz — %. Ürün kartı › Reçete. Hiçbir kayıt değişmedi', v_ad, v_hata using errcode = 'KR142'; end if;
    -- KR143 REZERVASYON: beklenen ↔ gelen, çoklu küme olarak [hammadde, renk, boy, miktar 6 hane]. Anahtar JSON dizisi (kapanış 5,
    -- inceleme küçük bulgu): '|' ile birleştirmede "a|b" + "c" ile "a" + "b|c" aynı anahtar olurdu.
    select coalesce(array_agg(z order by z), '{}') into v_bek from (
      select jsonb_build_array(b ->> 'urun_id', b ->> 'renk', b ->> 'beden', round((b ->> 'miktar')::numeric, 6))::text z
        from jsonb_array_elements(public.pln_rez_beklenen(v_urun.id, u ->> 'renk', u -> 'beden_miktarlari', u -> 'ambalaj')) b) q;
    select coalesce(array_agg(z order by z), '{}') into v_gel from (
      select jsonb_build_array(coalesce(r ->> 'urun_id', ''), coalesce(r ->> 'renk', ''), coalesce(r ->> 'beden', ''),
                               round(coalesce(public.rct_sayi(r -> 'miktar'), 0), 6))::text z
        from jsonb_array_elements(p_rez) r where r ->> 'uretim_no' = u ->> 'siparis_no') q;
    if v_bek is distinct from v_gel or exists (select 1 from jsonb_array_elements(p_rez) r
                                                where r ->> 'uretim_no' = u ->> 'siparis_no' and coalesce(public.rct_sayi(r -> 'tuketilen'), 0) <> 0) then
      raise exception 'KR143: % emrinin hammadde rezervasyonu reçeteyle uyuşmuyor (sunucu: %; gelen: %) — sayfayı yenileyip yeniden planlayın. Hiçbir kayıt değişmedi', v_ad,
        coalesce(left(array_to_string(v_bek, ', '), 300), 'yok'), coalesce(left(array_to_string(v_gel, ', '), 300), 'yok') using errcode = 'KR143'; end if;
  end loop;
end $$;
revoke all on function public.pln_plan_dogrula(jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;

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
  perform public.pln_plan_dogrula(v_uretim, v_kalem, v_once, v_rez);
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
  perform set_config('pln.plan_islem', '', true);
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
revoke all on function public.uretim_plan_geri_al(jsonb) from public, anon;
grant execute on function public.uretim_plan_geri_al(jsonb) to authenticated;

-- ══ PLAN BAĞI KORUMASI (6 Aralık, kapanış 3) ══════════════════════════════════════════════════════════════════════════════════════════
-- Kullanıcı: "Eski istemcinin O5'te yaptığı bağ bozmayı engelleyen sunucu korumasını yerelde hazırla. Yalnız emirden emre geçişi değil;
-- bağın silinmesini, planlı kalemin yeniden planlanmasını ve eski yoldan ayrı emir açılmasını da değerlendir. Meşru plan geri alma işlemi
-- çalışmaya devam etsin. Amaç: eski istemci yeni planı bozamamalı veya fazla üretim oluşturamamalı; güvenli olmayan yazma açık hatayla
-- durmalı. Bakım penceresi ek önlem olarak kalsın."
--
-- NEDEN: 1.744.221 öncesi (yayındaki 1.744.186 dahil; geri dönüş 1.744.222) planlamayı üç ayrı REST isteğiyle yazar (POST uretim → rpc/alt_yaz siparis_kalemleri →
-- stok_rezervasyonlari), kilit ve önceki hâl denetimi yoktur. Ölçüm (168 §6.5, O5): bayat eski ekran, yeni istemcinin açtığı emrin
-- kalem bağını kendi açtığı emre çevirdi; sunucuda iki emir, siparişin iki katı üretim kaldı. Yeni istemcinin denetimi (kalemOnce, kilit)
-- yalnız uretim_planla içinde; eski yolun yazmasını göremez. Koruma bu yüzden TABLO düzeyinde: planlama bağını, siparişe bağlı emri ve
-- emir rezervasyonunu yalnız 174 işlevleri (işlem bayrağı `pln.plan_islem`) yazabilir; başka her istemci yazması açık KR koduyla durur.
--
-- KURALLAR (yalnız oturumlu istemci isteğinde — auth.jwt() boşsa SQL Editor / yönetici bakımı serbest; bayrak varsa serbest):
--   KR135  eski yoldan PLANLAMA: kalemde Üretim bağı yokken Üretim bağı yazılmak isteniyor (UPDATE, ya da yeni kalem satırı INSERT —
--          kısmi planlamada bölünen parça). Yeni planlama yalnız uretim_planla ile.
--   KR136  EMİRDEN EMRE / BAŞKA PLANA geçiş: Üretim bağlı kalemin bağı başka bir dolu referansa (başka emir ya da Satınalma) çevriliyor.
--          (O5'teki bozma tam olarak bu.)
--   KR012  (mevcut uretim_planlama_koru, dokunulmadı) bağ, emir dururken BOŞALTILIYOR.
--   KR137  PLANLI KALEMİN SİLİNMESİ: Üretim bağlı kalem satırı, bağlı emir hâlâ BU siparişe bağlıyken (rezervasyon_siparis_id = kalemin
--          siparişi) siliniyor. Sipariş silme / iptal (fis_bag_coz) önce emrin sipariş bağını çözer → o yol takılmaz.
--   KR138  ESKİ YOLDAN AYRI EMİR: siparişe bağlı (rezervasyon_siparis_id dolu) üretim emri uretim_planla dışından ekleniyor ya da var olan
--          emir sonradan bir siparişe bağlanıyor / başka siparişe çevriliyor. İstisna: hurda telafisi (hurda_telafisi_mi) — kaynak emrin
--          yerine geçen ek emirdir, planlama değildir (084, 221'de de REST ile açılır).
--   KR145  EMRİN SİPARİŞ BAĞINI ÇÖZMEK (dört bölüm kapanışı): siparişe bağlı emrin rezervasyon_siparis_id'si planlama / iptal dışından
--          boşaltılıyor — sipariş açık (İptal değil) ve kalemlerinden en az biri hâlâ bu emre Üretim bağlı. Ölçüldü (emir-bag-sina.js EB2c):
--          bağ çözülünce KR137 artık tetiklenmiyor; planlı kalem silinip aynı beden yeniden eklenince ikinci emir açılıyordu (3 yerine 5 çift).
--          Meşru yollar geçer: plan işlemi (uretim_planla / uretim_plan_geri_al bayrağı), sipariş iptali / silme (fis_bag_coz — o işlem
--          siparişin 'fis_siparis_iptal' danışma kilidini tutar; bu oturumda tutuluyorsa bağ çözülebilir), sipariş zaten İptal ya da yok,
--          hiçbir kalem bu emre bağlı değil (bağ yalnız iz), yönetici (JWT yok). Eski iptal sırası (önce emir bağı, sonra sipariş — yalnız fiş
--          defteri KURULU OLMAYAN sunucuda kullanılan yol) 174 kuruluyken oluşmaz: 174 fiş defterini (fis_kalem_kilitle) gerektirir.
--   KR139  ESKİ YOLDAN EMİR REZERVASYONU: üretim numaralı (uretim_no dolu) stok rezervasyonu satırı uretim_planla dışından ekleniyor ya da
--          var olan satırın emri / siparişi değiştiriliyor. (Eski yol emri açamasa da rezervasyonu ayrı istekle yollar; aynı numaralı emir
--          başka cihazda varsa ikinci kez rezerve ederdi.)
-- İLETİ BİÇİMİ: kalem kimliği iletide "(kalem <id>" biçiminde GEÇMEZ. 030 kuralReddiOku o biçimi görünce reddedilen satırı ayırıp AYNI
-- tablonun kalan satırlarını hemen yeniden gönderir (040); eski istemcinin kısmi planlamasında bu, bölünen kalan parçayı (bağsız yeni kalem)
-- tek başına yazıp sipariş miktarını şişirirdi. Biçim yoksa bütün yazma "inceleme gerekiyor"a alınır, otomatik yeniden denenmez, ekranda
-- hata şeridi çıkar (ölçüldü, 168 §7).
-- Var olan satırın "upsert"i (PostgREST / alt_yaz `insert … on conflict (id) do update`): BEFORE INSERT önerilen satırı görür, yalnız
-- gönderilen sütunlar dolu olur. Kimlik zaten varsa INSERT denetimi atlanır; asıl karar BEFORE UPDATE'te gerçek eski satırla verilir.
--
-- SERBEST KALAN (ölçüldü, 168 §7): 1.744.221'in plan kaydı ve plan geri alma işlevleri (bayrak); eski istemcinin plan geri alması
-- (rpc/uretim_sil → emir yok → bağı boşaltma serbest; rezervasyon silme serbest); sipariş düzenleme (bağ aynı kalır); teslim / proses /
-- İşi Ver (bağa dokunmaz; rezervasyonun yalnız tüketileni değişir); hurda telafisi; sipariş iptali ve silme (fis_bag_coz); geçersiz
-- (emri silinmiş) bağın temizlenmesi; bağsız (stoğa) üretim açma.
-- DURAN (bilinçli): çöpten PLANLI emir geri yükleme ve yedekten geri yükleme (siparişe bağlı emir / emir rezervasyonu / Üretim bağlı
-- kalem yeniden ekleniyor) — bağsız geri gelen emir aynı sipariş için ikinci üretim olur; açık KR iletisiyle durur, yönetici gerekirse
-- SQL Editor'den yapar. 174 geri alındığında (174-plan-kaydi-geri-al.sql) bu koruma da kalkar.
create or replace function public.pln_uretim_ref(p jsonb) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case when jsonb_typeof(p) = 'object' and p ->> 'tip' = 'Üretim' then nullif(btrim(coalesce(p ->> 'referansNo', '')), '') end
$$;
create or replace function public.pln_plan_islemi_mi() returns boolean
language sql stable set search_path = public, pg_temp as $$
  select coalesce(current_setting('pln.plan_islem', true), '') = '1'
$$;
revoke all on function public.pln_uretim_ref(jsonb) from public, anon, authenticated;
revoke all on function public.pln_plan_islemi_mi() from public, anon, authenticated;

create or replace function public.pln_bag_koru() returns trigger
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_eski text;
  v_yeni text;
  v_yeni_dolu boolean;
begin
  if auth.jwt() is null or public.pln_plan_islemi_mi() then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'INSERT' then
    if exists (select 1 from public.siparis_kalemleri k where k.id = new.id) then return new; end if;
    v_yeni := public.pln_uretim_ref(new.planlama);
    if v_yeni is not null then
      raise exception 'KR135: Eski sürümün planlama yolu durduruldu — kalem % yeni satır olarak üretim % bağıyla eklenemez. Planlama yalnız 1.744.221 ve sonrası ile, sunucu işlemiyle yapılır — uygulamayı yenileyip güncel sürüme geçin. Hiçbir kayıt değişmedi', new.id, v_yeni
        using errcode = 'KR135';
    end if;
    return new;
  end if;
  v_eski := public.pln_uretim_ref(old.planlama);
  if tg_op = 'DELETE' then
    if v_eski is not null and exists (select 1 from public.uretim u
                                       where btrim(u.siparis_no) = v_eski and u.rezervasyon_siparis_id::text = old.siparis_id::text) then
      raise exception 'KR137: Planlı kalem silinemez — kalem %, üretim % bu siparişe bağlı duruyor. Önce planı geri alın (Üretim → sil); eski sürümdeyseniz uygulamayı yenileyip 1.744.221 ve sonrasına geçin. Hiçbir kayıt değişmedi', old.id, v_eski
        using errcode = 'KR137';
    end if;
    return old;
  end if;
  -- UPDATE
  v_yeni := public.pln_uretim_ref(new.planlama);
  v_yeni_dolu := jsonb_typeof(new.planlama) = 'object' and nullif(btrim(coalesce(new.planlama ->> 'referansNo', '')), '') is not null;
  if v_eski is null and v_yeni is not null then
    raise exception 'KR135: Eski sürümün planlama yolu durduruldu — kalem % için üretim % bağı yalnız sunucu işlemiyle yazılır. Planlama yalnız 1.744.221 ve sonrası ile yapılır — uygulamayı yenileyip güncel sürüme geçin. Hiçbir kayıt değişmedi', new.id, v_yeni
      using errcode = 'KR135';
  end if;
  if v_eski is not null and v_yeni_dolu and v_yeni is distinct from v_eski then
    raise exception 'KR136: Kalemin üretim bağı başka plana çevrilemez — kalem %: sunucuda üretim %, gelen %. Bu ekran bayat ya da eski sürüm — sayfayı yenileyin; eski sürümdeyseniz 1.744.221 ve sonrasına geçin. Hiçbir kayıt değişmedi', new.id, v_eski,
      coalesce(new.planlama ->> 'tip', '?') || ' ' || coalesce(new.planlama ->> 'referansNo', '?')
      using errcode = 'KR136';
  end if;
  -- KR144 PLANLI KALEMİN İÇERİĞİ (kapanış 6, bağımsız inceleme #404 bulgu 1). Önce tetikleyici yalnız `planlama` sütununda çalışıyordu:
  -- eski istemci (ya da doğrudan REST alt_yaz) bağı aynı bırakıp planlı kalemin miktarını 10 → 5 yapabiliyor, ayrıca 5'lik bağsız kalem
  -- ekleyip onu yeniden planlatabiliyordu → 10'luk sipariş için 15 üretim. Ürün / renk / beden / sipariş değiştirmek de aynı sonucu verir
  -- (emir eski modeli üretirken talep başka modele geçer). Kural: kalemin Üretim bağı var VE o emir hâlâ BU siparişe bağlıysa
  -- (rezervasyon_siparis_id = kalemin siparişi) bu alanlar yalnız planlama işlevleriyle değişir. Emir silinmiş / siparişten çözülmüşse
  -- (eski istemcinin geri alması önce emri siler; sipariş iptali fis_bag_coz önce emir bağını çözer) serbest.
  -- RENK ADI DEĞİŞİKLİĞİ (tanim_renk_ad_degistir, B1): bütün kalemlerde rengi yeniden adlandırır; aynı işlemde ÖNCE tanim_ad_gecmisi'ne
  -- [eski_nrm → yeni_ad] yazar. Bu işlemde yazılmış (zaman = now(), işlem başlangıcı) ve tam bu eşlemeyi taşıyan kayıt varsa renk
  -- değişikliği serbest — ad değişikliği aynı rengin yeni adıdır, talep başka renge geçmez (emrin rengi de aynı işlemde değişir).
  if v_eski is not null
     and (new.miktar::numeric is distinct from old.miktar::numeric
          or new.urun_id::text is distinct from old.urun_id::text
          or lower(btrim(coalesce(new.beden, ''))) is distinct from lower(btrim(coalesce(old.beden, '')))
          or new.siparis_id::text is distinct from old.siparis_id::text
          or (lower(btrim(coalesce(new.renk, ''))) is distinct from lower(btrim(coalesce(old.renk, '')))
              and not (to_regclass('public.tanim_ad_gecmisi') is not null
                       and exists (select 1 from public.tanim_ad_gecmisi t
                                    where t.zaman = now() and t.eski_nrm = public.stk_nrm(old.renk) and t.yeni_ad = new.renk))))
     and exists (select 1 from public.uretim u where btrim(u.siparis_no) = v_eski and u.rezervasyon_siparis_id::text = old.siparis_id::text) then
    raise exception 'KR144: Planlı kalemin miktarı / ürünü / rengi / bedeni değiştirilemez — kalem %, üretim % bu siparişe bağlı (sunucuda % adet). Önce planı geri alın, sonra değiştirip yeniden planlayın; eski sürümdeyseniz uygulamayı yenileyip 1.744.221 ve sonrasına geçin. Hiçbir kayıt değişmedi',
      old.id, v_eski, old.miktar using errcode = 'KR144';
  end if;
  return new;
end $$;
revoke all on function public.pln_bag_koru() from public, anon, authenticated;
drop trigger if exists pln_bag_koru on public.siparis_kalemleri;
-- kapanış 6: sütun listesi yok — KR144 miktar / ürün / renk / beden / sipariş değişikliğini de görmeli (bağ aynı kalırken).
create trigger pln_bag_koru before insert or update or delete on public.siparis_kalemleri
  for each row execute function public.pln_bag_koru();

create or replace function public.pln_emir_koru() returns trigger
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_sid text;
  v_kilit bigint;
begin
  if auth.jwt() is null or public.pln_plan_islemi_mi() then
    return new;
  end if;
  -- KR145 (dört bölüm kapanışı): bağı ÇÖZMEK yalnız planlama / iptal yolundan — sipariş açık ve kalemleri bu emre bağlıyken eski cihaz çözemez.
  if new.rezervasyon_siparis_id is null then
    if tg_op = 'UPDATE' and old.rezervasyon_siparis_id is not null then
      v_sid := old.rezervasyon_siparis_id::text;
      v_kilit := hashtextextended('fis_siparis_iptal:' || v_sid, 0);
      if exists (select 1 from public.siparisler s where s.id::text = v_sid and s.durum is distinct from 'İptal')
         and exists (select 1 from public.siparis_kalemleri k
                      where k.siparis_id::text = v_sid and public.pln_uretim_ref(k.planlama) = btrim(old.siparis_no))
         -- fis_bag_coz (18) siparişin danışma kilidini işlem boyunca tutar: bu oturum tutuyorsa çağıran iptal / silme işlemidir.
         and not exists (select 1 from pg_locks l
                          where l.locktype = 'advisory' and l.pid = pg_backend_pid() and l.granted and l.objsubid = 1
                            and ((l.classid::bigint << 32) | l.objid::bigint) = v_kilit) then
        raise exception 'KR145: Üretim emrinin sipariş bağı çözülemez — üretim %, sipariş % açık ve kalemleri bu üretime bağlı. Bağ yalnız plan geri alma (Üretim → sil) ya da sipariş iptaliyle çözülür; bu ekran bayat ya da eski sürüm — sayfayı yenileyin, eski sürümdeyseniz 1.744.229 ve sonrasına geçin. Hiçbir kayıt değişmedi',
          coalesce(old.siparis_no, old.id::text), v_sid using errcode = 'KR145';
      end if;
    end if;
    return new;
  end if;
  if coalesce(new.hurda_telafisi_mi, false) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if exists (select 1 from public.uretim u where u.id = new.id) then return new; end if;
  elsif new.rezervasyon_siparis_id::text is not distinct from old.rezervasyon_siparis_id::text then
    return new;
  end if;
  raise exception 'KR138: Siparişe bağlı üretim emri yalnız planlama işlemiyle açılır / bağlanır (üretim %, sipariş %). Eski sürümün planlama yolu ya da çöpten / yedekten geri yükleme durduruldu: aynı sipariş için ikinci üretim oluşmasın. Siparişten yeniden planlayın; eski sürümdeyseniz uygulamayı yenileyip 1.744.221 ve sonrasına geçin. Hiçbir kayıt değişmedi',
    coalesce(new.siparis_no, new.id::text), new.rezervasyon_siparis_id
    using errcode = 'KR138';
end $$;
revoke all on function public.pln_emir_koru() from public, anon, authenticated;
drop trigger if exists pln_emir_koru on public.uretim;
create trigger pln_emir_koru before insert or update of rezervasyon_siparis_id on public.uretim
  for each row execute function public.pln_emir_koru();

create or replace function public.pln_rez_koru() returns trigger
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if auth.jwt() is null or public.pln_plan_islemi_mi() or nullif(btrim(coalesce(new.uretim_no, '')), '') is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if exists (select 1 from public.stok_rezervasyonlari r where r.id = new.id) then return new; end if;
  elsif new.uretim_no is not distinct from old.uretim_no and new.siparis_id::text is not distinct from old.siparis_id::text then
    return new;
  end if;
  raise exception 'KR139: Üretim rezervasyonu yalnız planlama işlemiyle yazılır (rezervasyon %, üretim %). Eski sürümün planlama yolu ya da geri yükleme durduruldu: aynı emir ikinci kez rezerve edilmesin. Eski sürümdeyseniz uygulamayı yenileyip 1.744.221 ve sonrasına geçin. Hiçbir kayıt değişmedi',
    new.id, new.uretim_no
    using errcode = 'KR139';
end $$;
revoke all on function public.pln_rez_koru() from public, anon, authenticated;
drop trigger if exists pln_rez_koru on public.stok_rezervasyonlari;
create trigger pln_rez_koru before insert or update of uretim_no, siparis_id on public.stok_rezervasyonlari
  for each row execute function public.pln_rez_koru();

commit;

-- Doğrulama (salt okur): select proname from pg_proc where proname in ('uretim_planla', 'uretim_plan_geri_al', 'pln_satir_ekle', 'pln_bag_koru', 'pln_emir_koru', 'pln_rez_koru') order by 1;
--   select tgname from pg_trigger where tgname in ('pln_bag_koru', 'pln_emir_koru', 'pln_rez_koru') order by 1;   -- 3 satır
