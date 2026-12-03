-- =====================================================================================================================
--  148 — O15: REÇETE SATIRI KİMLİK TARAMASI — SALT OKUR. Hiçbir şey yazmaz, fonksiyon kurmaz, hiçbir kaydı düzeltmez (3 Aralık).
--  SÜRÜM 2 (O18, 3 Aralık): renksiz / ölçüsüz malzeme artık satırdaki AÇIK işaretle belirtilir (renkYok / olcuYok = JSON true).
--  Ad ("Standart", "Renksiz", boş, yalnız boşluk) hiçbir şey ifade etmez. 1. sürüm yalnız ADI DOLU kimliksiz satırı sayıyordu; bu sürüm
--  ADI BOŞ kimliksiz satırı da sayar (eski reçetelerde işaret hiç yok, yani kimliği boş her satır bulgudur) ve işaret + kimlik
--  çelişkisini (*_CELISKI) ayrıca listeler. "Ad tek kayda çıkıyor" sütunu yine yalnız bilgidir; hiçbir şey yazılmaz.
--  Kullanıcı: "O15 salt okur taramasını hazırla; eski reçeteleri düzeltme. Eksik kimliklerin hangi yeni işlemleri durduracağını açıkça
--  göster." Bu sorgu yalnız SAYAR ve LİSTELER; satırlar olduğu gibi kalır.
--
--  Neye göre: yeni sonuç reçetesi çekirdeği (src/056-siparis-recete.jsx, srecBedenSonucu / 146 srec_beden_sonucu) kimliksiz satırı
--  tahminle bağlamaz ve sessizce de düşürmez; hata verir. Hata sonuç reçetesinin parçası olduğu için şu YENİ işlemler durur:
--    (a) sipariş onayı            (b) planlamada emir sabitleme
--    (c) başlamamış emrin onaylı reçete güncellemesi            (d) başlamamış, yeni yapıdaki emre iş verme
--  DURMAYANLAR: başlamış emir (sabit reçetesiyle sürer), eski kayıtlar (sabit reçetesi olmayan emir / eski sipariş — bugünkü akışta
--  kalır), MRP (hesaplanır, hatalı kalemi ayrıca listeler). Bugünkü uygulama bu satırları ADLA çalıştırmaya devam eder; değişen bir şey yok.
--
--  Kodlar (yeni çekirdekteki adlarıyla):
--    SATIR_KIMLIKSIZ / id        satır kimliği yok                       → ürünün HER kalemi durur
--    SATIR_KIMLIKSIZ / renk      mamul renk kimliği (mamulRenkId) yok     → ürünün HER kalemi durur (hangi renge ait olduğu bilinmez)
--    SATIR_KIMLIKSIZ / beden     mamul beden kimliği yok ("Tüm Bedenler" değil) → ürünün O RENKTEKİ kalemleri durur
--    SATIR_RENK_KIMLIKSIZ        renkId yok ve renkYok işareti yok (ad ne olursa olsun, boş dahil) → o renk + bedendeki kalem durur
--                                (kalemde satır kaldırılır / değiştirilirse durmaz)
--    SATIR_OLCU_KIMLIKSIZ        olcuId yok ve olcuYok işareti yok        → aynı kapsam
--    SATIR_RENK_CELISKI          renkYok işareti VAR ama renkId de dolu   → aynı kapsam (hangisinin doğru olduğu tahmin edilmez)
--    SATIR_OLCU_CELISKI          olcuYok işareti VAR ama olcuId de dolu   → aynı kapsam
--    VARYANT_YOK                 kimlikler dolu ama etkin varyant yok / hammadde kartı yok → aynı kapsam
--  Durdurmayan ama SESSİZ kayıp riski olan (UYARI):
--    MAMUL_RENK_YOK              mamulRenkId mamulün kendi varyantlarında yok → satır hiçbir kaleme uygulanmaz
--    MAMUL_BEDEN_YOK             mamulOlcuId mamulün kendi varyantlarında yok → satır o bedene uygulanmaz
--  Hiçbir kaleme uymayan satırda (MAMUL_RENK_YOK) hammadde tarafı ayrıca listelenmez: o satır hiçbir kalemde tüketilmez.
--  Bilgi: HAMMADDESIZ           hammaddeUrunId boş → yeni yapıda yok sayılır (bugün de tüketmez)
--  "Ad tek kayda çıkıyor" sütunu yalnız BİLGİDİR (ileride kimlik yazmak tek anlamlı olur mu); hiçbir şey yazılmaz.
--
--  Tek sonuç tablosu: sira | bolum | anahtar | ayrinti.  SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
--  Bölümler: 0 Ö özet · 1 Ü ürün başına (durdurduğu işlemlerle) · 2 S satır listesi · 3 A açık sipariş / emir bağlamı (bilgi)
--  Ürün / renk adları sizin verinizdir; sonucu paylaşmadan önce bakın.
-- =====================================================================================================================
with
urun as (
  select p.id, p.ad, p.recete from public.urunler p
   where coalesce(p.pasif, false) = false and jsonb_typeof(p.recete) = 'array' and jsonb_array_length(p.recete) > 0
),
rec as (
  select u.id as urun_id, u.ad as urun_ad, s.n, s.x
    from urun u cross join lateral jsonb_array_elements(u.recete) with ordinality as s(x, n)
   where jsonb_typeof(s.x) = 'object'
),
-- Mamulün KENDİ varyantlarındaki renk / ölçü kimlikleri (yeni çekirdek mamul kimliğini yalnız bunlarla eşler).
mamul_renk as (
  select distinct v.urun_id, v.renk_id, r.ad as rad from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id
   where v.urun_id in (select id from urun) and v.renk_id is not null
),
mamul_olcu as (
  select distinct v.urun_id, v.olcu_id, o.ad as oad from public.stk_varyant v left join public.stk_olcu o on o.id = v.olcu_id
   where v.urun_id in (select id from urun) and v.olcu_id is not null
),
satir as (
  select r.urun_id, r.urun_ad, r.n, r.x,
         nullif(r.x ->> 'id', '') as sid,
         nullif(r.x ->> 'hammaddeUrunId', '') as hid,
         nullif(r.x ->> 'mamulRenkId', '') as mrid, coalesce(r.x ->> 'mamulRenk', '') as mrad,
         nullif(r.x ->> 'mamulOlcuId', '') as moid, coalesce(r.x ->> 'mamulBeden', '') as mbad,
         coalesce(r.x ->> 'mamulBeden', '') = 'Tüm Bedenler' as tum_beden,
         coalesce(r.x ->> 'renkId', '') as rid, coalesce(r.x ->> 'renk', '') as rad,
         coalesce(r.x ->> 'olcuId', '') as oid, coalesce(r.x ->> 'beden', '') as oad,
         coalesce(r.x -> 'renkYok' = 'true'::jsonb, false) as renk_yok,   -- O18: YALNIZ tam JSON true işarettir
         coalesce(r.x -> 'olcuYok' = 'true'::jsonb, false) as olcu_yok,
         translate(coalesce(r.x ->> 'renk', ''), E' \t\n\r', '') = '' as renk_adsiz,   -- yalnız bilgi sütunu için
         translate(coalesce(r.x ->> 'beden', ''), E' \t\n\r', '') = '' as olcu_adsiz,
         coalesce(r.x ->> 'kullanilmaz', '') = 'true' as kullanilmaz
    from rec r
),
-- Her satıra bulgular (bir satır birden çok bulgu taşıyabilir; mamul kimliği eksikse hammadde tarafı ayrıca listelenmez).
bulgu as (
  select s.*, 'HAMMADDESIZ' as kod, 'bilgi' as derece, 'yok sayılır (tüketmez)' as durdurur, null::text as tek_kayit from satir s where s.hid is null
  union all
  select s.*, 'SATIR_KIMLIKSIZ / id', 'durdurur', 'ürünün HER kalemi: (a)(b)(c)(d)', null from satir s where s.hid is not null and s.sid is null
  union all
  select s.*, 'SATIR_KIMLIKSIZ / renk', 'durdurur', 'ürünün HER kalemi: (a)(b)(c)(d)',
         (select case count(distinct m.renk_id) when 1 then 'tek kayda çıkıyor' when 0 then 'adla bulunamıyor' else 'BELİRSİZ (' || count(distinct m.renk_id) || ' kayıt)' end
            from mamul_renk m where m.urun_id = s.urun_id and public.stk_nrm(m.rad) = public.stk_nrm(s.mrad))
    from satir s where s.hid is not null and s.sid is not null and s.mrid is null
  union all
  select s.*, 'SATIR_KIMLIKSIZ / beden', 'durdurur', 'ürünün bu renkteki kalemleri: (a)(b)(c)(d)',
         (select case count(distinct m.olcu_id) when 1 then 'tek kayda çıkıyor' when 0 then 'adla bulunamıyor' else 'BELİRSİZ (' || count(distinct m.olcu_id) || ' kayıt)' end
            from mamul_olcu m where m.urun_id = s.urun_id and public.stk_nrm(m.oad) = public.stk_nrm(s.mbad))
    from satir s where s.hid is not null and s.sid is not null and s.mrid is not null and not s.tum_beden and s.moid is null
  union all
  select s.*, 'MAMUL_RENK_YOK', 'UYARI', 'durdurmaz — satır hiçbir kaleme uygulanmaz (sessiz eksik)', null
    from satir s where s.hid is not null and s.sid is not null and s.mrid is not null
     and not exists (select 1 from mamul_renk m where m.urun_id = s.urun_id and m.renk_id = s.mrid)
  union all
  select s.*, 'MAMUL_BEDEN_YOK', 'UYARI', 'durdurmaz — satır bu bedene uygulanmaz (sessiz eksik)', null
    from satir s where s.hid is not null and s.sid is not null and s.mrid is not null and not s.tum_beden and s.moid is not null
     and not exists (select 1 from mamul_olcu m where m.urun_id = s.urun_id and m.olcu_id = s.moid)
  union all
  select s.*, 'SATIR_RENK_KIMLIKSIZ', 'durdurur', 'bu renk + bedendeki kalem: (a)(b)(c)(d) — kalemde kaldırılır / değiştirilirse durmaz',
         case when s.renk_adsiz then 'ad yok' else (select case count(distinct v.renk_id) when 1 then 'tek kayda çıkıyor' when 0 then 'adla bulunamıyor' else 'BELİRSİZ (' || count(distinct v.renk_id) || ' kayıt)' end
            from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = s.hid and public.stk_nrm(r.ad) = public.stk_nrm(s.rad)) end
    from satir s where s.hid is not null and s.sid is not null and s.mrid is not null and not s.kullanilmaz
     and exists (select 1 from mamul_renk m where m.urun_id = s.urun_id and m.renk_id = s.mrid) and not s.renk_yok and s.rid = ''
  union all
  select s.*, 'SATIR_RENK_CELISKI', 'durdurur', 'bu renk + bedendeki kalem: (a)(b)(c)(d) — kalemde kaldırılır / değiştirilirse durmaz', null
    from satir s where s.hid is not null and s.sid is not null and s.mrid is not null and not s.kullanilmaz
     and exists (select 1 from mamul_renk m where m.urun_id = s.urun_id and m.renk_id = s.mrid) and s.renk_yok and s.rid <> ''
  union all
  select s.*, 'SATIR_OLCU_KIMLIKSIZ', 'durdurur', 'bu renk + bedendeki kalem: (a)(b)(c)(d) — kalemde kaldırılır / değiştirilirse durmaz',
         case when s.olcu_adsiz then 'ad yok' else (select case count(distinct v.olcu_id) when 1 then 'tek kayda çıkıyor' when 0 then 'adla bulunamıyor' else 'BELİRSİZ (' || count(distinct v.olcu_id) || ' kayıt)' end
            from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = s.hid and public.stk_nrm(o.ad) = public.stk_nrm(s.oad)) end
    from satir s where s.hid is not null and s.sid is not null and s.mrid is not null and not s.kullanilmaz
     and exists (select 1 from mamul_renk m where m.urun_id = s.urun_id and m.renk_id = s.mrid) and not s.olcu_yok and s.oid = ''
  union all
  select s.*, 'SATIR_OLCU_CELISKI', 'durdurur', 'bu renk + bedendeki kalem: (a)(b)(c)(d) — kalemde kaldırılır / değiştirilirse durmaz', null
    from satir s where s.hid is not null and s.sid is not null and s.mrid is not null and not s.kullanilmaz
     and exists (select 1 from mamul_renk m where m.urun_id = s.urun_id and m.renk_id = s.mrid) and s.olcu_yok and s.oid <> ''
  union all
  select s.*, 'VARYANT_YOK', 'durdurur', 'bu renk + bedendeki kalem: (a)(b)(c)(d) — kalemde kaldırılır / değiştirilirse durmaz', null
    from satir s where s.hid is not null and s.sid is not null and s.mrid is not null and not s.kullanilmaz
     and exists (select 1 from mamul_renk m where m.urun_id = s.urun_id and m.renk_id = s.mrid)
     and (s.renk_yok = (s.rid = '')) and (s.olcu_yok = (s.oid = ''))   -- kimlik / işaret hatası yoksa varyant aranır
     and not exists (select 1 from public.stk_varyant v where v.urun_id = s.hid and v.aktif
                       and coalesce(v.renk_id, '') = s.rid and coalesce(v.olcu_id, '') = s.oid)
),
sip as (select s.id from public.siparisler s where coalesce(s.tip, '') <> 'Alış' and coalesce(s.durum, '') not in ('İptal', 'Tamamlandı')),
acik_kalem as (select k.urun_id, count(*) as n from public.siparis_kalemleri k where k.siparis_id in (select id from sip) group by k.urun_id),
acik_emir as (select u.urun_id, count(*) as n from public.uretim u where coalesce(u.asama, '') <> 'Tamamlandı' group by u.urun_id),
urun_ozet as (
  select b.urun_id, max(b.urun_ad) as urun_ad,
         count(*) filter (where b.kod like 'SATIR_KIMLIKSIZ / id' or b.kod like 'SATIR_KIMLIKSIZ / renk') as tum_kalem,
         count(*) filter (where b.kod = 'SATIR_KIMLIKSIZ / beden') as renk_kalem,
         count(*) filter (where b.kod in ('SATIR_RENK_KIMLIKSIZ', 'SATIR_OLCU_KIMLIKSIZ', 'SATIR_RENK_CELISKI', 'SATIR_OLCU_CELISKI', 'VARYANT_YOK')) as beden_kalem,
         count(*) filter (where b.derece = 'UYARI') as uyari, count(*) filter (where b.derece = 'bilgi') as bilgi,
         string_agg(distinct b.kod, ', ') as kodlar,
         string_agg(distinct coalesce(nullif(b.mrad, ''), '?'), ', ') filter (where b.kod = 'SATIR_KIMLIKSIZ / beden' or b.kod in ('SATIR_RENK_KIMLIKSIZ', 'SATIR_OLCU_KIMLIKSIZ', 'SATIR_RENK_CELISKI', 'SATIR_OLCU_CELISKI', 'VARYANT_YOK')) as renkler
    from bulgu b group by b.urun_id
)
select 0 as sira, 'Ö' as bolum, 'reçeteli etkin ürün / satır' as anahtar, (select count(*) from urun)::text || ' / ' || (select count(*) from satir)::text as ayrinti
union all select 1, 'Ö', 'bulgulu satır (durdurur / UYARI / bilgi)',
  (select count(distinct (urun_id, n)) from bulgu where derece = 'durdurur')::text || ' / ' || (select count(distinct (urun_id, n)) from bulgu where derece = 'UYARI')::text
  || ' / ' || (select count(distinct (urun_id, n)) from bulgu where derece = 'bilgi')::text
union all select 2, 'Ö', 'yeni yapıda HER kalemi duracak ürün', (select count(*) from urun_ozet where tum_kalem > 0)::text
union all select 3, 'Ö', 'yalnız bazı renk / bedenleri duracak ürün', (select count(*) from urun_ozet where tum_kalem = 0 and (renk_kalem + beden_kalem) > 0)::text
union all select 4, 'Ö', 'hiç durmayacak ama UYARI taşıyan ürün', (select count(*) from urun_ozet where tum_kalem + renk_kalem + beden_kalem = 0 and uyari > 0)::text
union all select 5 + rn, 'Ö', 'kod: ' || kod, n::text from (select kod, count(*) as n, row_number() over (order by kod) as rn from bulgu group by kod) q
union all
select 100 + row_number() over (order by (o.tum_kalem > 0) desc, o.urun_ad), 'Ü', coalesce(o.urun_ad, o.urun_id) || ' [' || o.urun_id || ']',
       case when o.tum_kalem > 0 then 'DURUR: ürünün HER kalemi — (a) sipariş onayı, (b) emir sabitleme, (c) onaylı güncelleme, (d) iş verme (başlamamış, yeni yapı)'
            when o.renk_kalem + o.beden_kalem > 0 then 'DURUR: yalnız şu renklerin kalemleri — ' || coalesce(o.renkler, '?') || ' — (a)(b)(c)(d)'
            else 'durmaz' end
       || ' · bulgu: ' || o.kodlar || ' · uyarı ' || o.uyari || ' · bilgi ' || o.bilgi
       || ' · açık kalem ' || coalesce((select n from acik_kalem a where a.urun_id = o.urun_id), 0) || ', açık emir ' || coalesce((select n from acik_emir a where a.urun_id = o.urun_id), 0)
  from urun_ozet o
union all
select 10000 + row_number() over (order by b.urun_ad, b.n, b.kod), 'S', coalesce(b.urun_ad, b.urun_id) || ' · satır ' || b.n || ' · ' || coalesce(b.sid, '(kimliksiz)'),
       b.kod || ' [' || b.derece || '] → ' || b.durdurur
       || ' · mamul ' || coalesce(nullif(b.mrad, ''), '-') || ' (' || coalesce(b.mrid, 'kimlik yok') || ') / ' || coalesce(nullif(b.mbad, ''), '-') || ' (' || coalesce(b.moid, case when b.tum_beden then 'tüm' else 'kimlik yok' end) || ')'
       || ' · hammadde ' || coalesce((select h.ad from public.urunler h where h.id = b.hid), coalesce(b.hid, '-')) || ' renk "' || b.rad || '" (' || coalesce(nullif(b.rid, ''), 'kimlik yok') || ')'
       || ' ölçü "' || b.oad || '" (' || coalesce(nullif(b.oid, ''), 'kimlik yok') || ')'
       || coalesce(' · ad: ' || b.tek_kayit, '')
  from bulgu b
union all
select 90000, 'A', 'not', 'Açık sipariş / emir sayıları yalnız bağlamdır: eski kayıtlar yeni kurala girmez ve DEĞİŞTİRİLMEZ. Durma, bu ürünlerle YENİ yapıda açılan siparişlerde olur.'
order by 1;
