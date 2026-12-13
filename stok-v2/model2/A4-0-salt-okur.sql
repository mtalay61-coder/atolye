-- =====================================================================================================================
--  A4-0-salt-okur.sql — A4 dilim 0: ücret kimlik eşleme adayları, mevcut ücret işleyişi ve ücret kopyaları (SALT OKUR)
--  SQL Editor: dosyanın TAMAMI, bir kez Run. TEK bir SELECT'tir (hiçbir şey yazmaz); sonuç tek tablo: bolum | satir (jsonb).
-- =====================================================================================================================
--  KİM ÇALIŞTIRIR: yalnız kullanıcı, istediği zaman. Claude canlıya bağlanmadı, bu dosyayı canlıda çalıştırmadı.
--  Yerelde sınandı (a3s708_e kopyası + elle konmuş sahte ücret verisi): A4-0-RAPOR §3.
--  KİŞİ BİLGİSİ YOK: cari / kullanıcı / personel adı, unvanı, e-postası SEÇİLMEZ. Tutarların kendisi listelenmez (yalnız sınıf
--  ve sayı). Çıkan adlar yalnız PROSES adlarıdır (ürünün proses ücreti anahtarı ve Tanımlar'daki proses kaydı).
--  NEDEN: 485 istemcisi ana proses ücretini urunler.proses_ucretleri içinde proses ADIYLA tutar (079:908
--  `urun.prosesUcretleri[prosesAdi] || 0`). Model 2 adımları proses KİMLİĞİYLE çalışır (Tanımlar prosesler[].id). Dilim 1'in ücret
--  kimliği için her (ürün, anahtar) çiftinin kaç aday kimliğe düştüğü bilinmeli: K-A4-3 "tek aday önerilir, kullanıcı doğrular;
--  belirsiz durur". Bu sorgu hiçbir şeyi EŞLEMEZ, yalnız sayar.
--
--  BÖLÜMLER
--   S0  özet sayılar
--   S1  (ürün, anahtar) sınıfı × değer sınıfı sayımı
--         tek_aday_tam   anahtar tam olarak bir PROSES kaydının adına birebir eşit, aynı adda ara proses yok
--         tek_aday_bicim birebir yok; yalnız boşluk kırpma + lower() ile tek proses kaydı — ÖNERİ adayı, kullanıcı doğrulamadan eşlenmez
--         belirsiz       birden çok kayıt (aynı adda iki proses kaydı, ya da proses + ara proses, ya da yalnız ara proses adı)
--         adaysiz        hiçbir kayıt yok (silinmiş / yeniden adlandırılmış proses)
--       değer: pozitif / sifir / negatif / sayi_degil. 485'te tanımsız anahtar ile 0 aynı sonuç verir (ücret > 0 değilse cari satırı
--       hiç yazılmaz, 079:922) — model 2'de "ücret tanımsız" ile "ücretsiz" ayrı tutulacak (K-A4-4 / K-A4-8).
--   S2  tek_aday_tam DIŞINDAKİ her (ürün kimliği, proses adı) satırı + aday kimlikler
--   S3  Tanımlar'da aynı adı taşıyan birden çok kayıt
--   S4a ara proses tanımları: ücretli / carili / carisi silinmiş sayısı
--   S4b aynı ara proses adında birden çok tanım: kaç tanım, kaç ayrı cari, kaç ayrı ücret (değer değil SAYI)
--   S4c ürüne özel ara proses ücreti / cari değişikliği anahtarları: tanımı var mı
--   S5  MEVCUT İŞLEYİŞ: aynı ürün + aynı proses için yazılmış işçilik satırlarında birim ücret cariye göre ayrışmış mı (SAYI)
--   S6  ücret / tutar / fiyat kopyaları (A4-8 gizlilik envanteri; SAYI)
--   S7  fiş yazıcı işlevlerinin md5 özeti (canlı ↔ yerel kaynak eşitliği)
with
tn as (select coalesce((select veri from public.tanimlar where id = 'tekil'), '{}'::jsonb) as veri),
dizi as (
  select coalesce(case when jsonb_typeof(veri -> 'prosesler') = 'array' then veri -> 'prosesler' end, '[]'::jsonb) as prs,
         coalesce(case when jsonb_typeof(veri -> 'araProsesler') = 'array' then veri -> 'araProsesler' end, '[]'::jsonb) as ara,
         coalesce(case when jsonb_typeof(veri -> 'receteSablonlari') = 'array' then veri -> 'receteSablonlari' end, '[]'::jsonb) as sab,
         coalesce(case when jsonb_typeof(veri -> 'bolumler') = 'array' then veri -> 'bolumler' end, '[]'::jsonb) as bol,
         coalesce(case when jsonb_typeof(veri -> 'fiyatGruplari') = 'array' then veri -> 'fiyatGruplari' end, '[]'::jsonb) as fg
    from tn),
aday as (
  select p ->> 'id' as id, p ->> 'ad' as ad, 'proses'::text as tur from dizi, jsonb_array_elements(dizi.prs) p
  union all
  select p ->> 'id', p ->> 'ad', 'ara_proses' from dizi, jsonb_array_elements(dizi.ara) p),
anahtar as (
  select u.id as urun_id, k.key as anahtar,
    case when jsonb_typeof(k.value) <> 'number' then 'sayi_degil'
         when (k.value #>> '{}')::numeric > 0 then 'pozitif' when (k.value #>> '{}')::numeric = 0 then 'sifir' else 'negatif' end as deger_sinifi,
    (select count(*) from aday a where a.tur = 'proses' and a.ad = k.key) as tam_proses,
    (select count(*) from aday a where a.tur = 'ara_proses' and a.ad = k.key) as tam_ara,
    (select count(*) from aday a where a.tur = 'proses' and lower(btrim(a.ad)) = lower(btrim(k.key))) as bicim_proses,
    (select string_agg(a.id, ',' order by a.id) from aday a where lower(btrim(a.ad)) = lower(btrim(k.key))) as aday_kimlik
  from public.urunler u,
       jsonb_each(case when jsonb_typeof(u.proses_ucretleri) = 'object' then u.proses_ucretleri else '{}'::jsonb end) k),
sinif as (
  select *, case
      when tam_proses = 1 and tam_ara = 0 then 'tek_aday_tam'
      when tam_proses + tam_ara >= 1 then 'belirsiz'
      when bicim_proses = 1 then 'tek_aday_bicim'
      when bicim_proses > 1 then 'belirsiz'
      else 'adaysiz' end as sinif
  from anahtar),
-- S5 kaynağı: 485 teslim işçilik satırı (079:939-947) ek.islemTipi = 'İşçilik', ek.birimFiyat, fis_no '<siparişNo>-<proses>-İşçilik'.
-- Ara proses satırı fis_no '<siparişNo>-<ara proses>' (080:445) — '-İşçilik' ile bitmez, burada sayılmaz (S4b ara prosesi ayrıca sayar).
-- Açıklamasında 'tamir' geçenler dışarıda (tamir ücreti atamaya özel ve elle, 079:903-907).
is5 as (
  select h.cari_id, ur.urun_id,
         substr(h.fis_no, length(ur.siparis_no) + 2, length(h.fis_no) - length(ur.siparis_no) - 1 - length('-İşçilik')) as proses,
         h.ek ->> 'birimFiyat' as birim
    from public.car_hareket h join public.uretim ur on ur.id = h.uretim_id
   where not coalesce(h.iptal, false) and h.ek ->> 'islemTipi' = 'İşçilik'
     and ur.siparis_no is not null and h.fis_no like ur.siparis_no || '-%-İşçilik'
     and coalesce(h.aciklama, '') !~* 'tamir'),
g5 as (
  select urun_id, proses, count(*) as satir, count(distinct cari_id) as cari, count(distinct birim) as ucret,
    (select count(*) from (select 1 from is5 x where x.urun_id is not distinct from is5.urun_id and x.proses = is5.proses
                           group by x.cari_id having count(distinct x.birim) > 1) z) as cari_icinde_degisen
    from is5 group by urun_id, proses),
cikti as (
  select 0 as s, 'S0' as bolum, jsonb_build_object(
      'urun', (select count(*) from public.urunler),
      'proses_ucretli_urun', (select count(*) from public.urunler where coalesce(proses_ucretleri, '{}'::jsonb) not in ('{}'::jsonb, 'null'::jsonb)),
      'ucret_anahtari', (select count(*) from anahtar),
      'tanim_proses', (select jsonb_array_length(prs) from dizi),
      'tanim_ara_proses', (select jsonb_array_length(ara) from dizi)) as satir
  union all
  select 1, 'S1', jsonb_build_object('sinif', sinif, 'deger', deger_sinifi, 'anahtar', count(*), 'urun', count(distinct urun_id))
    from sinif group by sinif, deger_sinifi
  union all
  select 2, 'S2', jsonb_build_object('urun_id', urun_id, 'proses_adi', anahtar, 'sinif', sinif, 'deger', deger_sinifi,
                                     'tam_proses', tam_proses, 'tam_ara', tam_ara, 'aday_kimlik', aday_kimlik)
    from sinif where sinif <> 'tek_aday_tam'
  union all
  select 3, 'S3', jsonb_build_object('ad', ad, 'kayit', count(*), 'turler', string_agg(distinct tur, ','), 'kimlikler', string_agg(id, ',' order by id))
    from aday group by ad having count(*) > 1
  union all
  select 4, 'S4a', jsonb_build_object('ara_tanim', count(*),
      'ucretli', count(*) filter (where jsonb_typeof(p -> 'ucret') = 'number' and (p ->> 'ucret')::numeric > 0),
      'carili', count(*) filter (where coalesce(p ->> 'cariId', '') <> ''),
      'carisi_yok', count(*) filter (where coalesce(p ->> 'cariId', '') <> '' and not exists (select 1 from public.cariler c where c.id = p ->> 'cariId')))
    from dizi, jsonb_array_elements(dizi.ara) p
  union all
  select 5, 'S4b', jsonb_build_object('ara_proses_adi', p ->> 'ad', 'tanim', count(*), 'cari_sayisi', count(distinct p ->> 'cariId'),
      'farkli_ucret_sayisi', count(distinct p ->> 'ucret'))
    from dizi, jsonb_array_elements(dizi.ara) p group by p ->> 'ad' having count(*) > 1
  union all
  select 6, 'S4c', jsonb_build_object('alan', alan, 'anahtar', count(*),
      'tanimi_var', count(*) filter (where exists (select 1 from aday a where a.tur = 'ara_proses' and a.id = x.key)),
      'yetim', count(*) filter (where not exists (select 1 from aday a where a.tur = 'ara_proses' and a.id = x.key)))
    from (select 'araProsesUcretleri' as alan, k.key from public.urunler u,
            jsonb_each(case when jsonb_typeof(u.ek -> 'araProsesUcretleri') = 'object' then u.ek -> 'araProsesUcretleri' else '{}'::jsonb end) k
          union all
          select 'araProsesCariOverride', k.key from public.urunler u,
            jsonb_each(case when jsonb_typeof(u.ek -> 'araProsesCariOverride') = 'object' then u.ek -> 'araProsesCariOverride' else '{}'::jsonb end) k) x
    group by alan
  union all
  -- Tarihçe ücret değişikliğini de içerir: "birden çok ücret" kişiye bağlı demek DEĞİLDİR. ucret_cariye_gore_ayrisan = birden çok cari,
  -- birden çok ücret, ama her cari kendi içinde tek ücret — yalnız bakılacak grupları gösterir, kural çıkarmaz.
  select 7, 'S5', jsonb_build_object('iscilik_satiri', (select count(*) from is5), 'urun_proses_grubu', count(*),
      'birden_cok_cari', count(*) filter (where cari > 1), 'birden_cok_ucret', count(*) filter (where ucret > 1),
      'cok_cari_cok_ucret', count(*) filter (where cari > 1 and ucret > 1),
      'ucret_cariye_gore_ayrisan', count(*) filter (where cari > 1 and ucret > 1 and cari_icinde_degisen = 0))
    from g5
  union all
  select 8, 'S6', jsonb_build_object(
      'urunler.proses_ucretleri', (select count(*) from public.urunler where coalesce(proses_ucretleri, '{}'::jsonb) not in ('{}'::jsonb, 'null'::jsonb)),
      'urunler.ek.araProsesUcretleri', (select count(*) from public.urunler where coalesce(ek -> 'araProsesUcretleri', '{}'::jsonb) not in ('{}'::jsonb, 'null'::jsonb)),
      'urunler.alis_satis_fiyati', (select count(*) from public.urunler where coalesce(alis_fiyati, 0) > 0 or coalesce(satis_fiyati, 0) > 0),
      'urunler.fiyat_kurallari', (select count(*) from public.urunler where coalesce(fiyat_kurallari, '[]'::jsonb) not in ('[]'::jsonb, '{}'::jsonb, 'null'::jsonb)),
      'tanimlar.receteSablonlari.iscilik', (select count(*) from dizi, jsonb_array_elements(dizi.sab) s
          where coalesce(s -> 'iscilik' -> 'prosesUcretleri', '{}'::jsonb) not in ('{}'::jsonb, 'null'::jsonb)
             or coalesce(s -> 'iscilik' -> 'araProsesUcretleri', '{}'::jsonb) not in ('{}'::jsonb, 'null'::jsonb)),
      'tanimlar.bolumler.personel.maas', (select count(*) from dizi, jsonb_array_elements(dizi.bol) b,
          jsonb_array_elements(coalesce(case when jsonb_typeof(b -> 'personel') = 'array' then b -> 'personel' end, '[]'::jsonb)) p
          where coalesce(p ->> 'maas', '') not in ('', '0')),
      'tanimlar.fiyatGruplari', (select jsonb_array_length(fg) from dizi),
      'uretim.ek.prosesUcretleri', (select count(*) from public.uretim where coalesce(ek -> 'prosesUcretleri', '{}'::jsonb) not in ('{}'::jsonb, 'null'::jsonb)),
      'uretim.ek.bolumTahakkuklari', (select count(*) from public.uretim where jsonb_typeof(ek -> 'bolumTahakkuklari') = 'array' and jsonb_array_length(ek -> 'bolumTahakkuklari') > 0),
      'uretim_atamalari.tamir_ucret', (select count(*) from public.uretim_atamalari where coalesce(tamir_ucret, 0) > 0),
      'siparis_kalemleri.fiyat', (select count(*) from public.siparis_kalemleri where coalesce(fiyat, 0) > 0),
      'car_hareket.iscilik', (select count(*) from public.car_hareket where not coalesce(iptal, false) and ek ->> 'islemTipi' = 'İşçilik'),
      'car_hareket.iscilik_aciklamada_tutar', (select count(*) from public.car_hareket where not coalesce(iptal, false) and ek ->> 'islemTipi' = 'İşçilik' and aciklama like '%₺%'),
      'cariler.ek.maas', (select count(*) from public.cariler where coalesce(ek ->> 'maas', '') not in ('', '0')),
      -- teklifler tablosu kurulmamış olabilir (015:339): dinamik sayım, tablo yoksa -1.
      'teklifler', case when to_regclass('public.teklifler') is null then -1
                        else (xpath('/row/n/text()', query_to_xml('select count(*) as n from public.teklifler', false, true, '')))[1]::text::int end)
  union all
  -- S7: fiş yazıcılarının gövde özeti (229 §8 dilim 0: canlı ↔ yerel kaynak eşitliği). Yerel değerler A4-0-RAPOR §2a'da.
  select 9, 'S7', jsonb_build_object('islev', p.oid::regprocedure::text, 'md5', md5(pg_get_functiondef(p.oid)), 'secdef', p.prosecdef)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('fis_kes', 'fis_kes_rez', 'fis_tek_kes', 'fis_iptal'))
select bolum, satir from cikti order by s, satir::text;
