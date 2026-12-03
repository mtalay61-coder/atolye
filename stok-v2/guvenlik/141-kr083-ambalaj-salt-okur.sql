-- =====================================================================================================================
--  141-kr083-ambalaj-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, fonksiyon kurmaz (3 Aralık).
--  Konu: 10001 üretiminin 10001-3 "Temizleme" teslimi KR083 ile reddedildi (Pelur Kağıdı satırı "Tanca" rengiyle gönderildi).
--  Soru: emirdeki TEK ambalaj tercihi (uretim.ambalaj) reçetedeki BÜTÜN değişken ambalaj satırlarına mı uygulanıyor (istemci 055
--  ambalajRengiUygula), ve sunucu (Paket R 17, rct satır denetimi) o rengi HER satır için ayrı mı denetliyor?
--  Bölümler (sira):
--    0 UYARI · 1 Ö ÖZET · 2 A EMİR (ambalaj tercihi, kimlikler) · 3 S SİPARİŞ / KALEM ambalajı (tercihin kaynağı)
--    4 R REÇETE ambalaj satırları + TAHMİN (istemcinin göndereceği renk; sunucunun hangi KR083 dalına düşeceği)
--    5 V AMBALAJ HAMMADDELERİNİN renk kayıtları (etkin / pasif, stok)   6 B ATAMALAR (barkod, durum, verilen hammadde anahtarları)
--    7 C FİŞLER (iptal dahil) · 8 D AMBALAJ FİŞ SATIRLARI (önceki teslimlerde hangi renkten düşüldü)
--    9 T TAHAKKUK (bölüm tahakkuku + bu üretimin cari satırları) · 10 Y SON DEĞİŞİKLİK ANLARI (reddedilen denemeden sonra bir şey yazıldı mı)
--  TEK DEĞİŞTİRİLECEK YER yok: takip '10001' sabit. Başka üretim için yalnız aşağıdaki '10001'i değiştirin.
--  Ürün / cari adları sizin verinizdir; paylaşmadan önce bakın. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with parametre as (select '10001'::text as kod),
aday as (select u.* from public.uretim u, parametre p where u.takip_kodu = p.kod or u.siparis_no = p.kod),
ur as (select * from aday where (select count(*) from aday) = 1),
amb as (select case when jsonb_typeof(to_jsonb(ur.ambalaj)) = 'object' then to_jsonb(ur.ambalaj) else '{}'::jsonb end as a from ur),
rec as (
  select s.x, s.n from public.urunler p join ur on ur.urun_id = p.id
   cross join lateral jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) with ordinality as s(x, n)
),
-- Ambalaj satırı: hammadde "Ambalaj" tipli ya da satırda ambalajDegisken alanı var. Değişken kuralı istemci (055 ambalajDegiskenSatirMi) ve
-- sunucu (R17) ile AYNI: alan varsa yalnız true değişken; alan yoksa hammadde Mamul değil ve malzeme tipi "Ambalaj" ise değişken.
amb_satir as (
  select r.n, r.x, h.id as hid, h.ad as had, h.kategori, coalesce(h.malzeme_tipi, '') as mtip,
         (r.x ? 'ambalajDegisken') as bayrak_var, r.x ->> 'ambalajDegisken' as bayrak,
         case when r.x ? 'ambalajDegisken' then coalesce(r.x ->> 'ambalajDegisken', '') = 'true'
              else coalesce(h.kategori, '') <> 'Mamul' and coalesce(h.malzeme_tipi, '') = 'Ambalaj' end as degisken,
         case when jsonb_typeof(r.x -> 'ambalajSecenekleri') = 'array' and jsonb_array_length(r.x -> 'ambalajSecenekleri') > 0 then r.x -> 'ambalajSecenekleri' else null end as secenek,
         public.rct_mamul_renk_uygun(r.x, (select urun_id from ur), (select renk from ur), (select ek ->> 'renkId' from ur)) as renk_uyar
    from rec r join public.urunler h on h.id = r.x ->> 'hammaddeUrunId'
   -- Ambalaj dışı satırlarda da "ambalajDegisken": false açıkça yazılı olabilir (reçete editörü her satıra yazar) — onlar alınmaz:
   -- yalnız değişken işaretli (true) satırlar ve ambalaj tipli hammaddeler (işaret ne olursa olsun) listelenir.
   where coalesce(r.x ->> 'ambalajDegisken', '') = 'true' or (coalesce(h.kategori, '') <> 'Mamul' and coalesce(h.malzeme_tipi, '') = 'Ambalaj')
),
tahmin as (
  select s.*, (select a ->> 'renk' from amb) as t_renk, nullif((select a ->> 'urunId' from amb), '') as t_urun,
         coalesce((select a ->> 'kutusuz' from amb), '') = 'true' as t_kutusuz
    from amb_satir s
),
tahmin2 as (
  select t.*,
         -- İstemcinin teslimde göndereceği renk (055 ambalajRengiUygula): tercih yoksa reçete rengi; urunId'li eski tercih yalnız o üründe;
         -- değilse değişken satırda tercih rengi.
         case when coalesce(t.t_renk, '') = '' then t.x ->> 'renk'
              when t.t_urun is not null then case when t.t_urun = t.hid then t.t_renk else t.x ->> 'renk' end
              when t.degisken then t.t_renk else t.x ->> 'renk' end as gonderilen,
         exists (select 1 from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id
                  where v.urun_id = t.hid and v.aktif and r.aktif and public.stk_nrm(r.ad) = public.stk_nrm(t.t_renk)) as tercih_etkin_varyant,
         case when t.secenek is null then null
              else exists (select 1 from jsonb_array_elements_text(t.secenek) i where public.stk_nrm(i) = public.stk_nrm(t.t_renk)) end as tercih_secenekte
    from tahmin t
),
fis as (
  select f.* from public.stk_fis f
   where f.uretim_id in (select id from ur)
      or exists (select 1 from public.stk_hareket x where x.fis_id = f.id and x.uretim_id in (select id from ur))
),
amb_hid as (select distinct hid from amb_satir),
cari_satir as (select c.* from public.car_hareket c where c.uretim_id in (select id from ur) or c.fis_no in (select id from fis)),
sonuc as (
  select 0 as sira, 'UYARI' as bolum,
         'takip kodu ' || (select kod from parametre) || ' için ' || (select count(*) from aday) || ' üretim bulundu — tam 1 olmalı' as satir
   where (select count(*) from aday) <> 1
  union all
  select 1, 'Ö · özet',
         concat_ws(' · ', 'Paket R sürüm ' || public.rct_surum()::text,
                   'emir ambalaj tercihi ' || coalesce(nullif((select a::text from amb), '{}'), 'YOK'),
                   'ambalaj satırı ' || (select count(*) from amb_satir) || ' (değişken ' || (select count(*) from amb_satir where degisken) || ')',
                   'değişken ambalaj HAMMADDESİ ' || (select count(distinct hid) from amb_satir where degisken)
                   || ' [' || coalesce((select string_agg(distinct had, ', ') from amb_satir where degisken), '-') || ']',
                   'tercih rengi etkin varyantı OLMAYAN değişken hammadde ' || coalesce((select string_agg(distinct had, ', ') from tahmin2 where degisken and coalesce(t_renk, '') <> '' and not tercih_etkin_varyant), 'yok'))
   where (select count(*) from ur) = 1
  union all
  select 2, 'A · emir',
         concat_ws(' · ', 'id ' || u.id, 'takip ' || coalesce(u.takip_kodu, '-'), 'no ' || coalesce(u.siparis_no, '-'), 'ürün ' || coalesce(p.ad, u.urun_id) || ' (' || u.urun_id || ')',
                   'renk ' || coalesce(u.renk, '?') || ' (renkId ' || coalesce(u.ek ->> 'renkId', 'YOK') || ')', 'bedenler ' || coalesce(u.beden_miktarlari::text, '-'),
                   'olcuIdleri ' || coalesce((u.ek -> 'olcuIdleri')::text, 'YOK'), 'aşama ' || coalesce(u.asama, '?'),
                   'ambalaj ' || coalesce(nullif(nullif(to_jsonb(u.ambalaj)::text, 'null'), '""'), 'YOK'),
                   'sipariş bağı ' || coalesce(nullif(u.rezervasyon_siparis_id, ''), 'YOK'),
                   'bölüm tahakkuku ' || coalesce(jsonb_array_length(case when jsonb_typeof(u.ek -> 'bolumTahakkuklari') = 'array' then u.ek -> 'bolumTahakkuklari' end), 0),
                   'surum ' || coalesce(to_jsonb(u) ->> 'surum', '-'), 'güncelleme ' || coalesce(to_jsonb(u) ->> 'guncelleme', to_jsonb(u) ->> 'guncellendi', '-'))
    from ur u left join public.urunler p on p.id = u.urun_id
  union all
  select 2, 'A · adım',
         lpad(y.n::text, 2, '0') || ' · ' || coalesce(y.x ->> 'proses', '?') || case when y.x ->> 'araProsesMi' = 'true' then ' (ara)' else '' end
         || ' · verildi ' || coalesce(y.x ->> 'verildiMi', '-') || ' · tamamlandı ' || coalesce(y.x ->> 'tamamlandiMi', '-')
    from ur u cross join lateral jsonb_array_elements(case when jsonb_typeof(u.proses_ilerleme) = 'array' then u.proses_ilerleme else '[]'::jsonb end) with ordinality as y(x, n)
  union all
  select 3, 'S · sipariş',
         concat_ws(' · ', 'sipariş ' || s.id, 'no ' || coalesce(to_jsonb(s) ->> 'siparis_no', '-'), 'ambalaj ' || coalesce(nullif(nullif(to_jsonb(s.ambalaj)::text, 'null'), '""'), 'YOK'))
    from public.siparisler s where s.id = (select rezervasyon_siparis_id from ur)
  union all
  select 3, 'S · sipariş kalemi',
         concat_ws(' · ', 'kalem ' || k.id, 'ürün ' || coalesce(k.urun_ad, k.urun_id), 'renk ' || coalesce(k.renk, '-'), 'beden ' || coalesce(k.beden, '-'), 'miktar ' || k.miktar::text,
                   'ambalaj ' || coalesce(nullif(nullif(to_jsonb(k.ambalaj)::text, 'null'), '""'), 'YOK'), case when k.urun_id = (select urun_id from ur) then 'BU ÜRÜN' end)
    from public.siparis_kalemleri k where k.siparis_id = (select rezervasyon_siparis_id from ur)
  union all
  select 4, 'R · reçete ambalaj satırı',
         concat_ws(' · ', lpad(t.n::text, 2, '0'), 'satır ' || coalesce(t.x ->> 'id', '?'), t.had || ' (' || t.hid || ', tip ' || coalesce(nullif(t.mtip, ''), '-') || ', kategori ' || coalesce(t.kategori, '-') || ')',
                   'proses ' || coalesce(t.x ->> 'proses', '-'), 'mamul ' || coalesce(t.x ->> 'mamulRenk', '-') || ' / ' || coalesce(t.x ->> 'mamulBeden', '-')
                   || case when coalesce(t.renk_uyar, false) then '' else ' (emrin rengine UYMUYOR — bu emirde kullanılmaz)' end,
                   'reçete rengi ' || coalesce(nullif(t.x ->> 'renk', ''), 'renksiz') || ' (renkId ' || coalesce(t.x ->> 'renkId', '-') || ')', 'ölçü ' || coalesce(t.x ->> 'beden', '-'),
                   'ambalajDegisken ' || case when t.bayrak_var then coalesce(t.bayrak, 'null') else 'ALAN YOK (tipten: ' || case when t.degisken then 'değişken' else 'sabit' end || ')' end,
                   'izinli renkler ' || coalesce(t.secenek::text, 'liste yok = hammaddenin tüm renkleri'),
                   case when coalesce(t.x ->> 'kullanilmaz', '') = 'true' then 'KULLANILMAZ' end,
                   'TAHMİN: gönderilecek renk ' || coalesce(nullif(t.gonderilen, ''), 'renksiz') || ' → '
                   || case when not coalesce(t.renk_uyar, false) then 'satır bu emirde yok'
                           when coalesce(t.x ->> 'kullanilmaz', '') = 'true' then 'tüketilmez'
                           when t.degisken and t.t_kutusuz then 'emir Kutusuz → tüketilmez'
                           when coalesce(t.gonderilen, '') = coalesce(t.x ->> 'renk', '') then 'reçete rengi; ambalaj işareti yok → KR083 beklenmez'
                           when not t.degisken then 'KR083 (1) "değişken ambalaj satırı DEĞİL"'
                           when not t.tercih_etkin_varyant then 'KR083 (3) "' || t.had || ' ambalajının ' || t.t_renk || ' renginde etkin bir stok kartı satırı yok"'
                           when t.tercih_secenekte is false then 'KR083 (4) "' || t.had || ' için ' || t.t_renk || ' rengi izinli seçenekler arasında değil"'
                           else 'geçer (tercih rengi bu hammaddede etkin ve izinli)' end)
    from tahmin2 t
  union all
  select 5, 'V · ambalaj hammaddesi renk kaydı',
         concat_ws(' · ', coalesce(p.ad, v.urun_id), coalesce(r.ad, 'renksiz') || ' (' || coalesce(v.renk_id, '-') || ')', 'ölçü ' || coalesce(o.ad, '-'),
                   'varyant ' || case when v.aktif then 'etkin' else 'PASİF' end, 'renk kaydı ' || case when r.id is null then '-' when r.aktif then 'etkin' else 'PASİF' end,
                   'stok ' || coalesce((select s.miktar::text from public.stk_stok s where s.varyant_id = v.id), '0'), 'varyant ' || v.id)
    from public.stk_varyant v left join public.urunler p on p.id = v.urun_id left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
   where v.urun_id in (select hid from amb_hid)
  union all
  select 6, 'B · atama',
         concat_ws(' · ', 'barkod ' || coalesce(a.barkod, '-'), 'proses ' || a.proses, 'personel ' || coalesce(c.unvan, a.personel_id, '-'), 'miktar ' || a.miktar::text,
                   'bedenler ' || coalesce(a.beden_miktarlari::text, '-'), 'verildi ' || coalesce(a.verildi_mi::text, '-') || ' ' || coalesce(a.verilme_tarihi::text, ''),
                   'teslim ' || coalesce(a.tamamlandi_mi::text, '-') || ' ' || coalesce(a.tamamlanma_tarihi::text, ''), 'tamir ' || coalesce(a.tamir_mi::text, '-'),
                   'fisNo ' || coalesce(a.ek ->> 'fisNo', 'yok'),
                   'verilen ' || coalesce((select string_agg(e.k || ' = ' || coalesce(e.v ->> 'verilen', '?'), ' ; ' order by e.k)
                                            from jsonb_each(case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end) e(k, v)), 'yok'),
                   'düşülen ' || coalesce((a.ek -> 'dusulenHammaddeler')::text, 'yok'), 'atama ' || a.id)
    from public.uretim_atamalari a left join public.cariler c on c.id = a.personel_id where a.uretim_id in (select id from ur)
  union all
  select 7, 'C · stok fişi',
         concat_ws(' · ', 'fiş ' || f.id, 'tür ' || coalesce(f.tur, '?'),
                   case when f.iptal then 'İPTAL ' || coalesce(to_char(f.iptal_zamani at time zone 'UTC', 'YYYY-MM-DD HH24:MI'), '') else 'geçerli' end,
                   'satır ' || (select count(*) from public.stk_hareket h where h.fis_id = f.id), 'oluşturma ' || to_char(f.olusturma at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') || ' UTC')
    from fis f
  union all
  select 8, 'D · ambalaj fiş satırı',
         concat_ws(' · ', 'fiş ' || h.fis_id, coalesce(p.ad, h.urun_id), coalesce(r.ad, 'renksiz') || ' / ' || coalesce(o.ad, '-'), 'miktar ' || h.miktar::text,
                   case when h.iptal or f.iptal then 'İPTAL' else 'geçerli' end, 'reçete satırı ' || coalesce(h.ek ->> 'receteSatirId', 'YOK'),
                   'ambalajRengi ' || coalesce(h.ek ->> 'ambalajRengi', '-'), to_char(h.tarih at time zone 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC')
    from public.stk_hareket h join fis f on f.id = h.fis_id
    left join public.urunler p on p.id = h.urun_id left join public.stk_varyant v on v.id = h.varyant_id
    left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
   where h.urun_id in (select hid from amb_hid)
  union all
  select 9, 'T · tahakkuk', 'bölüm tahakkuku içeriği ' || coalesce((select (u.ek -> 'bolumTahakkuklari')::text from ur u), 'yok')
   where (select count(*) from ur) = 1
  union all
  select 9, 'T · cari satırı',
         concat_ws(' · ', 'fiş ' || coalesce(h.fis_no, '-'), 'cari ' || coalesce(c.unvan, h.cari_id), 'yön ' || coalesce(h.yon, '?'), 'tutar ' || h.tutar::text,
                   case when h.iptal then 'İPTAL' else 'geçerli' end, 'satır ' || h.id)
    from cari_satir h left join public.cariler c on c.id = h.cari_id
  union all
  select 10, 'Y · son değişiklik',
         concat_ws(' · ',
           'son fiş ' || coalesce((select to_char(max(olusturma) at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') from fis), 'yok') || ' UTC',
           'son ambalaj hareketi (her üretim) ' || coalesce((select to_char(max(h.tarih) at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') from public.stk_hareket h where h.urun_id in (select hid from amb_hid)), 'yok') || ' UTC',
           'geçerli fiş ' || (select count(*) from fis where not iptal) || ' / ' || (select count(*) from fis),
           'teslim alınmış atama ' || (select count(*) filter (where tamamlandi_mi) || ' / ' || count(*) from public.uretim_atamalari where uretim_id in (select id from ur)),
           'cari satır ' || (select count(*) from cari_satir) || ' (geçerli tutar ' || coalesce((select sum(tutar) from cari_satir where not iptal), 0)::text || ')',
           'şimdi ' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') || ' UTC')
   where (select count(*) from ur) = 1
)
select sira, bolum, satir from sonuc order by sira, bolum, satir;
