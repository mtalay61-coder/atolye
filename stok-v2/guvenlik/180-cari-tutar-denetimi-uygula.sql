-- 180 — CARİ FİŞ BAŞLIĞI ↔ CARİ SATIRLARI TUTAR DENETİMİ (6 Aralık, dört bölüm kapanışı #136). YEREL HAZIRLIK — canlıya kurulum AYRI ONAY.
-- Kullanıcı: "Cari başlık–hareket tutarı kontrolü için de yerel tasarım ve test hazırla. Para birimi, defter, KDV ve bağlı peşin makbuz
-- ayrımlarını dikkate al; farklı toplamları körlemesine eşitleme."
--
-- NEDEN (177 §4 R5): fis_kes cari satırlarını başlıkla karşılaştırmıyor — değiştirilmiş yük (cari satırı 999 EUR, başlık 70 TRY) 200 ile
-- kabul edildi. Meşru istemci tutarsız kayıt üretmiyor (cari-kapanis K: 24 fişte 0); açık yalnız bozuk / değiştirilmiş istemcide.
--
-- KURALLAR İSTEMCİNİN YAZDIĞI GİBİ (kod: 089 stokFisiSunucuYuku, 081 siparisTeslimSunucuYuku, 078 paraFisiYuku, 079 uretimTeslimSunucuYuku,
-- 078-fisyaz KDV / peşin). Sınıf fişin ailesi ve önekinden; her sınıfın kendi eşitliği var, ÜSTÜNE başka eşitlik konmaz:
--   S  ÜRÜNLÜ ALIŞ / SATIŞ ve SİPARİŞ TESLİMİ (aile stok, önek AF / SF): başlık tutarı = Resmi OLMAYAN cari satırlarının toplamı (istemci
--      `h.defter !== "Resmi"` ile toplar). BULGU B-R: Resmi defterli fişte bütün satırlar Resmi olduğundan istemci başlığa 0 yazar
--      (stokYuvarla(0)). Bu bir gösterim / rapor hatası olabilir ama veri kaybı değil; sunucu iki toplamı da kabul eder (Resmi olmayan
--      satırların toplamı — bugünkü istemci — ya da bütün satırların toplamı — istemci düzeltilirse). Başka hiçbir değer kabul edilmez.
--      Satırların para birimi başlığınkiyle, defteri başlığınkiyle aynı. Başlıkta birim yoksa (siparişin kayıt birimi boş: kalem kendi
--      biriminde kalır) ve satırlar KARIŞIK birimdeyse toplam anlamsızdır → toplam DENETLENMEZ (farklı birimler toplanmaz).
--      Peşin ödeme / tahsilat bu fişte DEĞİL: bağlı makbuz (aşağıda P) — ana fişin toplamına katılmaz, ondan düşülmez.
--   P  PARA FİŞİ (aile para: TH / ÖD / ürünsüz AF / SF / MS / MAŞ / İŞ / CVR / çek … ve bağlı peşin makbuzu): her YÖNÜN satır toplamı =
--      başlık tutarı (tek satırlı fişte o satır; cari virmanında iki ayak, ikisi de başlık tutarında). Birim ve defter başlığınkiyle aynı.
--      Muhasebe defterindeki `ek.resmiTutar` (Resmi'nin ayrı birimi) başlıkla KARŞILAŞTIRILMAZ — başka birimde, başka bir tutar.
--   U  ÜRETİM FİŞİ (önek ÜRT): başlık tutarı = işçilik satırlarının toplamı (yoksa boş). Defter KARŞILAŞTIRILMAZ (başlık Genel; işçilik
--      satırı firma ayarındaki işçilik defterinde — Resmi / Muhasebe olabilir). Satırlar karışık birimdeyse toplam denetlenmez.
--   KDV (her sınıf): `ek.kdvOrani` SAYI olan satırda (istemci `typeof k.kdvOrani === "number"`; işçilik satırı alanı null taşır — denetlenmez) tutar = matrah + KDV ve KDV = matrah × oran / 100 (ikisi de kuruşa yuvarlı; 0,01 pay).
--   KUR (kasa / banka ayağı olan fiş): kasa satırı `kur` ve `cariTutar` taşıyorsa cariTutar × kur, 2 haneye yuvarlanınca kasa tutarı
--      (0,011 pay) ve `cariPB` fişin bir cari satırının birimi. Kur yazılmamışsa (1.744.229'dan eski istemci) denetlenmez.
--   KASA (tahsilat / ödeme makbuzu TH / ÖD — cari kartından ya da satış / alış fişine BAĞLI peşin makbuz): kasa / banka ayağı cariye
--      işlenenle aynı para. Kasa satırları `cariTutar` taşıyorsa (farklı birim: 1.744.238 peşin, cari kartı) Σ cariTutar = başlık; hiçbiri
--      taşımıyorsa ve cari satırı aynı birimli hesap bildiriyorsa (`ek.hesapPB` = satırın birimi, `ek.hesapTutar` sayı) Σ kasa tutarı =
--      başlık. Farklı birimli ve `cariTutar`sız (1.744.238'den eski peşin) kasa ayağı DENETLENMEZ — kur yazılmamış, karşılaştırılamaz.
--      Bağlı makbuz ayrı fiştir: ana satış / alış fişinin toplamına KATILMAZ (S kuralı makbuzu görmez), makbuz kendi başlığıyla denetlenir.
--   Sınıfı bilinmeyen fiş (cari satırlı başka önek) DENETLENMEZ — salt okur sınıflamada "sınıf dışı" diye ayrıca sayılır.
--
-- UYGULAMA: stk_fis'e ERTELENMİŞ kısıt tetikleyicisi (işlem sonunda, cari / kasa satırları yazıldıktan sonra). fis_kes'e dokunulmaz.
-- Yalnız bu dosyadan SONRA kesilen ve kullanıcı oturumunda (JWT var) yazılan fişler; SQL Editor / sunucu (JWT yok) ve geçmiş fişler
-- denetlenmez (geçmiş veri düzeltilmez; durumunu 180-cari-tutar-siniflama-salt-okur.sql gösterir). Ret: KR150 — fiş hiç yazılmaz.
-- İstemci önkoşulu YOK: kurallar 1.744.186+ istemcinin yazdığı biçimin aynısı (cari-tutar-sina.js eski / yeni istemci yükleriyle sınar).
-- Geri alma: 180-cari-tutar-denetimi-geri-al.sql. Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok.
begin;

do $$
begin
  if to_regclass('public.stk_fis') is null or to_regclass('public.car_hareket') is null or to_regclass('public.kas_hareket') is null
     or to_regprocedure('public.fis_kes(jsonb)') is null then
    raise exception '180: fiş defteri (stk_fis, car_hareket, kas_hareket, fis_kes) kurulu değil — hiçbir şey değiştirilmedi.';
  end if;
end $$;

alter table public.stk_ayar add column if not exists car_tutar_kurulum timestamptz;

-- ÇEKİRDEK: bir fişin bulguları (boş dizi = tutarlı). Sınıf: S / P / U / dış / yok (cari satırı yok). Salt okur sınıflamadaki sorgu
-- aynı ifadeleri kullanır (cari-tutar-sina.js ikisinin aynı sonucu verdiğini sınar).
create or replace function public.car_tutar_bulgu(p_fis text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  f public.stk_fis;
  v_sinif text;
  v_n int; v_pb int;
  v_top numeric; v_top_resmisiz numeric;
  v_b jsonb := '[]'::jsonb;
  x record;
begin
  select * into f from public.stk_fis where id = p_fis;
  if not found or f.iptal then return jsonb_build_object('sinif', 'yok', 'bulgu', '[]'::jsonb); end if;
  select count(*), count(distinct coalesce(para_birimi, '')), coalesce(sum(tutar), 0), coalesce(sum(tutar) filter (where coalesce(defter, 'Genel') <> 'Resmi'), 0)
    into v_n, v_pb, v_top, v_top_resmisiz
    from public.car_hareket where fis_id = p_fis and not iptal;
  if v_n = 0 then return jsonb_build_object('sinif', 'yok', 'bulgu', '[]'::jsonb); end if;
  v_sinif := case when f.onek = 'ÜRT' then 'U'
                  when f.aile = 'stok' and f.onek in ('AF', 'SF') then 'S'
                  when f.aile = 'para' then 'P'
                  else 'dış' end;
  -- KDV (her sınıf)
  for x in select h.id from public.car_hareket h
            where h.fis_id = p_fis and not h.iptal and jsonb_typeof(h.ek -> 'kdvOrani') = 'number'
              and (public.stk_sayi(h.ek ->> 'matrah') is null or public.stk_sayi(h.ek ->> 'kdvTutari') is null
                   or abs(public.stk_sayi(h.ek ->> 'matrah') + public.stk_sayi(h.ek ->> 'kdvTutari') - h.tutar) > 0.01
                   or abs(public.stk_sayi(h.ek ->> 'kdvTutari') - round(public.stk_sayi(h.ek ->> 'matrah') * coalesce(public.stk_sayi(h.ek ->> 'kdvOrani'), 0) / 100, 2)) > 0.01) loop
    v_b := v_b || jsonb_build_array('KDV ' || x.id || ': tutar ≠ matrah + KDV ya da KDV ≠ matrah × oran');
  end loop;
  -- KUR (kasa ayağı)
  for x in select m.id from public.kas_hareket m
            where m.fis_id = p_fis and not m.iptal and public.stk_sayi(m.veri ->> 'kur') is not null and public.stk_sayi(m.veri ->> 'cariTutar') is not null
              and (abs(round(public.stk_sayi(m.veri ->> 'cariTutar') * public.stk_sayi(m.veri ->> 'kur'), 2) - public.stk_sayi(m.veri ->> 'tutar')) > 0.011
                   or not exists (select 1 from public.car_hareket h where h.fis_id = p_fis and not h.iptal
                                   and h.para_birimi is not distinct from coalesce(m.veri ->> 'cariPB', h.para_birimi))) loop
    v_b := v_b || jsonb_build_array('KUR ' || x.id || ': cariTutar × kur ≠ kasa tutarı ya da cariPB fişin cari birimi değil');
  end loop;
  -- KASA (makbuz): kasa ayağı = başlık (yukarıdaki iki durumda; öteki durum denetlenmez)
  if v_sinif = 'P' and f.onek in ('TH', 'ÖD') and exists (select 1 from public.kas_hareket m where m.fis_id = p_fis and not m.iptal) then
    select count(*) n, count(*) filter (where public.stk_sayi(m.veri ->> 'cariTutar') is not null) n_ct,
           coalesce(sum(public.stk_sayi(m.veri ->> 'cariTutar')), 0) top_ct, coalesce(sum(public.stk_sayi(m.veri ->> 'tutar')), 0) top_t
      into x from public.kas_hareket m where m.fis_id = p_fis and not m.iptal;
    if x.n = x.n_ct and (f.tutar is null or abs(f.tutar - x.top_ct) > 0.00001) then
      v_b := v_b || jsonb_build_array('KASA: kasa ayağının cariTutar toplamı ' || x.top_ct || ' ≠ başlık ' || coalesce(f.tutar::text, 'boş'));
    elsif x.n_ct = 0 and not exists (select 1 from public.car_hareket h where h.fis_id = p_fis and not h.iptal
                                          and (public.stk_sayi(h.ek ->> 'hesapTutar') is null or h.ek ->> 'hesapPB' is distinct from h.para_birimi))
          and (f.tutar is null or abs(f.tutar - x.top_t) > 0.00001) then
      v_b := v_b || jsonb_build_array('KASA: aynı birimli kasa ayağı ' || x.top_t || ' ≠ başlık ' || coalesce(f.tutar::text, 'boş'));
    end if;
  end if;
  if v_sinif in ('S', 'P') then
    if f.para_birimi is not null and exists (select 1 from public.car_hareket where fis_id = p_fis and not iptal and para_birimi is distinct from f.para_birimi) then
      v_b := v_b || jsonb_build_array('BİRİM: cari satırı başlığın birimi (' || f.para_birimi || ') dışında');
    end if;
    if exists (select 1 from public.car_hareket where fis_id = p_fis and not iptal and coalesce(defter, 'Genel') <> coalesce(f.defter, 'Genel')) then
      v_b := v_b || jsonb_build_array('DEFTER: cari satırı başlığın defteri (' || coalesce(f.defter, 'Genel') || ') dışında');
    end if;
  end if;
  if v_sinif = 'S' and v_pb = 1 then
    if f.tutar is null or (abs(f.tutar - round(v_top_resmisiz, 6)) > 0.00001 and abs(f.tutar - round(v_top, 6)) > 0.00001) then
      v_b := v_b || jsonb_build_array('TOPLAM: başlık ' || coalesce(f.tutar::text, 'boş') || ' ≠ Resmi olmayan satırlar ' || round(v_top_resmisiz, 6) || ' / bütün satırlar ' || round(v_top, 6));
    end if;
  elsif v_sinif = 'U' and v_pb = 1 then
    if abs(coalesce(f.tutar, 0) - round(v_top, 6)) > 0.00001 then
      v_b := v_b || jsonb_build_array('TOPLAM: başlık ' || coalesce(f.tutar::text, 'boş') || ' ≠ işçilik satırları ' || round(v_top, 6));
    end if;
  elsif v_sinif = 'P' then
    for x in select yon, sum(tutar) t from public.car_hareket where fis_id = p_fis and not iptal group by yon loop
      if f.tutar is null or abs(f.tutar - x.t) > 0.00001 then
        v_b := v_b || jsonb_build_array('TOPLAM: ' || coalesce(x.yon, '?') || ' satırları ' || x.t || ' ≠ başlık ' || coalesce(f.tutar::text, 'boş'));
      end if;
    end loop;
  end if;
  return jsonb_build_object('sinif', v_sinif, 'karisikBirim', v_pb > 1, 'bulgu', v_b);
end $$;
revoke all on function public.car_tutar_bulgu(text) from public, anon, authenticated;

create or replace function public.car_tutar_tetik() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_k timestamptz;
  r jsonb;
begin
  if auth.jwt() is null then return null; end if;
  select car_tutar_kurulum into v_k from public.stk_ayar where id = 'tekil';
  if v_k is null then return null; end if;
  r := public.car_tutar_bulgu(new.id);
  if jsonb_array_length(r -> 'bulgu') > 0 then
    raise exception 'KR150: Fiş % cari tutarları tutarsız — %. Hiçbir kayıt değişmedi', new.id,
      (select string_agg(b, ' · ') from jsonb_array_elements_text(r -> 'bulgu') b) using errcode = 'KR150';
  end if;
  return null;
end $$;
revoke all on function public.car_tutar_tetik() from public, anon, authenticated;
drop trigger if exists car_tutar_denetle on public.stk_fis;
create constraint trigger car_tutar_denetle after insert on public.stk_fis
  deferrable initially deferred for each row execute function public.car_tutar_tetik();

update public.stk_ayar set car_tutar_kurulum = coalesce(car_tutar_kurulum, now()) where id = 'tekil';

commit;
