-- =====================================================================================================================
--  143 — SİPARİŞTE DEĞİŞEN HAMMADDE: ETKİ TARAMASI — SALT OKUR. Hiçbir şey yazmaz, fonksiyon kurmaz, kısıt / tercih değiştirmez (3 Aralık).
--  Sürüm 2 (3 Aralık): 2 R'ye "Ç · kart değişken / satır açık sabit" ÇELİŞKİ listesi eklendi (kart işareti henüz yoksa ADAY: bugün
--  değişken sayılan ya da "Ambalaj" tipli hammaddenin açıkça sabit satırı); 4 E satırlarına reçete satırı kimliği ve mamul bedeni eklendi
--  (aynı emir × hammadde birden çok beden satırıyla geçer — tekrar değil). Sürüm 1'in öteki bölümleri ve sayımları değişmedi.
--  Amaç: 142 tasarımı (henüz kesinleşmedi) uygulanmadan önce bugünkü veride kaç kart / reçete / sipariş / emir / atamanın etkileneceğini
--  saymak. Bugünkü kurallar (R17 + istemci 1.744.114) ile ölçer; yeni kuralı VARSAYMAZ, yalnız "yeni kuralda neye bakılacağını" listeler.
--  Tek sonuç tablosu: sira | bolum | anahtar | ayrinti.  SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
--  Bölümler:
--    0 Ö   ÖZET (sayılar)
--    1 K   KART ADAYLARI — bugün değişken sayılan ya da "Ambalaj" tipli hammaddeler: satır işaretleri, karışık kullanım, etkin renk sayısı,
--          kartta yeni işaretlerin (siparisteDegisen / sipariseCikarilabilir) şimdiden bulunup bulunmadığı
--    2 R   REÇETE KISITLARI — izinli renk listesi olan satırlar, "Ambalaj" tipli ama açıkça SABİT satırlar, değişken satırda yazılı reçete rengi
--    2 Ç   ÇELİŞKİ / ADAY — aday kartın (kartta siparisteDegisen = true, ya da bugün değişken / "Ambalaj" tipli) AÇIKÇA SABİT satırları.
--          142 kuralı: bu satırların bugünkü davranışı (reçete rengi) kendiliğinden DEĞİŞTİRİLMEZ; geçiş kararı bu listeye göre verilir.
--    3 P   TERCİH BİÇİMLERİ — açık sipariş, kalem ve emirlerde ambalaj kaydının biçimi (yok / renk / renk+urunId / kutusuz / başka)
--    4 E   AÇIK EMİR × DEĞİŞKEN HAMMADDE (adımı bitmemiş) — bugünkü tercihle R17'de ne olur; verilmiş / tüketilmiş (kilit adayı) mı
--    5 V   AÇIK ATAMALARDA VERİLEN ↔ TERCİH UYUŞMAZLIĞI — elle verilen değişken hammaddenin rengi emrin tercihinden farklı
--    6 G   AÇIK SİPARİŞTE ORTAK RENK ÖNİZLEMESİ — her değişken hammadde için siparişteki kalemlerin seçeneklerinin kesişimi (boş → uyarı)
--  "Açık sipariş": tip Alış değil, durum İptal / Tamamlandı değil. "Açık emir": aşama Tamamlandı değil.
--  "Değişken" bugünkü kural: satırda ambalajDegisken varsa yalnız true; yoksa hammadde Mamul değil ve malzeme tipi "Ambalaj" (055 / R17 aynı).
--  "Seçenek" bugünkü kural: hammaddenin etkin renk + etkin varyantı; satırda dolu izinli liste varsa onunla süzülür; satırın ölçüsü varsa o
--  ölçüde varyantı olmayan renk çıkar (ölçü süzgeci bugün sunucuda YOK — 142'nin önerisi; burada yalnız bilgi için ayrı sütunda).
--  Ürün / cari adları sizin verinizdir; sonucu paylaşmadan önce bakın.
-- =====================================================================================================================
with
rec as (
  select p.id as urun_id, p.ad as urun_ad, s.x, s.n
    from public.urunler p
   cross join lateral jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) with ordinality as s(x, n)
   where coalesce(p.pasif, false) = false
),
satir as (
  select r.urun_id, r.urun_ad, r.n, r.x, h.id as hid, h.ad as had, coalesce(h.kategori, '') as kat, coalesce(h.malzeme_tipi, '') as mtip,
         case when jsonb_typeof(h.ek) = 'object' then h.ek else '{}'::jsonb end as hek,
         (r.x ? 'ambalajDegisken') as bayrak_var, r.x ->> 'ambalajDegisken' as bayrak,
         case when r.x ? 'ambalajDegisken' then coalesce(r.x ->> 'ambalajDegisken', '') = 'true'
              else coalesce(h.kategori, '') <> 'Mamul' and coalesce(h.malzeme_tipi, '') = 'Ambalaj' end as degisken,
         case when jsonb_typeof(r.x -> 'ambalajSecenekleri') = 'array' and jsonb_array_length(r.x -> 'ambalajSecenekleri') > 0 then r.x -> 'ambalajSecenekleri' end as secenek,
         nullif(btrim(coalesce(r.x ->> 'olcuId', '')), '') as s_oid,
         case when public.stk_yer_tutucu_mu(r.x ->> 'beden') then null else nullif(btrim(coalesce(r.x ->> 'beden', '')), '') end as s_oad,
         coalesce(r.x ->> 'kullanilmaz', '') = 'true' as kullanilmaz
    from rec r join public.urunler h on h.id = r.x ->> 'hammaddeUrunId'
),
-- Ambalaj ilgisi olan satırlar: bugün değişken sayılanlar + "Ambalaj" tipli hammadde satırları (işaret ne olursa olsun).
amb as (select * from satir where degisken or (kat <> 'Mamul' and mtip = 'Ambalaj')),
kart as (
  select hid, max(had) as had, max(mtip) as mtip, max(kat) as kat, (array_agg(hek))[1] as hek,
         count(distinct urun_id) as urun_say,
         count(*) filter (where degisken) as d_say,
         count(*) filter (where bayrak_var and coalesce(bayrak, '') <> 'true') as sabit_say,
         count(*) filter (where not bayrak_var) as bayraksiz_say,
         count(*) filter (where secenek is not null) as liste_say
    from amb group by hid
),
aday_hid as (
  select hid from kart
  union
  select h.id from public.urunler h where jsonb_typeof(h.ek) = 'object' and coalesce(h.ek ->> 'siparisteDegisen', '') = 'true'
),
celiski as (
  select s.*, coalesce(s.hek ->> 'siparisteDegisen', '') = 'true' as kart_isaretli
    from satir s where s.hid in (select hid from aday_hid) and s.bayrak_var and coalesce(s.bayrak, '') <> 'true'
),
etkin_renk as (
  select v.urun_id as hid, r.id as rid, r.ad as rad, public.stk_nrm(r.ad) as rnrm, v.olcu_id, o.ad as oad
    from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
   where v.aktif and r.aktif and v.urun_id in (select hid from kart)
),
-- TERCİH BİÇİMİ: tek ifade, üç kaynakta aynı.
sip as (
  select s.* from public.siparisler s where coalesce(s.tip, '') <> 'Alış' and coalesce(s.durum, '') not in ('İptal', 'Tamamlandı')
),
emir as (select u.* from public.uretim u where coalesce(u.asama, '') <> 'Tamamlandı'),
tercih as (
  select 'sipariş' as kaynak, s.id, coalesce(s.siparis_no, s.id) as etiket, to_jsonb(s.ambalaj) as a from sip s
  union all
  select 'kalem', k.id, coalesce(s.siparis_no, s.id) || ' / ' || coalesce(k.urun_ad, k.urun_id) || ' ' || coalesce(k.renk, '') || ' ' || coalesce(k.beden, ''), to_jsonb(k.ambalaj)
    from public.siparis_kalemleri k join sip s on s.id = k.siparis_id
  union all
  select 'emir', u.id, coalesce(u.takip_kodu, u.siparis_no, u.id), to_jsonb(u.ambalaj) from emir u
),
tercih_b as (
  select t.*,
         case when t.a is null or jsonb_typeof(t.a) = 'null' or t.a = '{}'::jsonb or t.a = '""'::jsonb then 'yok'
              when jsonb_typeof(t.a) <> 'object' then 'başka (nesne değil)'
              when t.a ->> 'surum' = '2' then 'yeni biçim (surum 2)'
              when coalesce(t.a ->> 'kutusuz', '') = 'true' then 'kutusuz'
              when coalesce(t.a ->> 'renk', '') <> '' and coalesce(t.a ->> 'urunId', '') <> '' then 'renk + urunId'
              when coalesce(t.a ->> 'renk', '') <> '' then 'tek renk'
              else 'başka: ' || left(t.a::text, 60) end as bicim
    from tercih t
),
-- AÇIK EMİR × DEĞİŞKEN SATIR (adımı bitmemiş, emrin rengine uyan, kullanılmaz işaretsiz).
es as (
  select u.id as uid, coalesce(u.takip_kodu, u.siparis_no, u.id) as uetiket, u.renk as urenk, d.*,
         case when jsonb_typeof(to_jsonb(u.ambalaj)) = 'object' then to_jsonb(u.ambalaj) else '{}'::jsonb end as ua,
         exists (select 1 from jsonb_array_elements(case when jsonb_typeof(u.proses_ilerleme) = 'array' then u.proses_ilerleme else '[]'::jsonb end) y
                  where coalesce(y ->> 'proses', '') = coalesce(d.x ->> 'proses', '') and coalesce(y ->> 'tamamlandiMi', '') = 'true') as adim_bitti
    from emir u join satir d on d.urun_id = u.urun_id and d.degisken and not d.kullanilmaz
   where public.rct_mamul_renk_uygun(d.x, u.urun_id, u.renk, nullif(btrim(coalesce(u.ek ->> 'renkId', '')), ''))
),
es2 as (
  select e.*,
         nullif(btrim(coalesce(e.ua ->> 'renk', '')), '') as t_renk, nullif(e.ua ->> 'urunId', '') as t_urun, coalesce(e.ua ->> 'kutusuz', '') = 'true' as t_kutusuz,
         -- KİLİT ADAYI: bu emirde bu hammadde için elle verilen kayıt ya da geçerli tüketim fişi satırı (renkleriyle).
         (select string_agg(distinct split_part(z.k, '|', 2), ', ')
            from public.uretim_atamalari a
           cross join lateral jsonb_object_keys(case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end) z(k)
           where a.uretim_id = e.uid and z.k like e.hid || '|%') as verilen_renk,
         (select string_agg(distinct coalesce(r.ad, 'renksiz'), ', ')
            from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
            left join public.stk_varyant v on v.id = h.varyant_id left join public.stk_renk r on r.id = v.renk_id
           where h.uretim_id = e.uid and h.urun_id = e.hid and not coalesce(h.iptal, false) and not coalesce(f.iptal, false)) as tuketim_renk
    from es e
),
es3 as (
  select e.*,
         case when e.adim_bitti then 'adım bitmiş — etkilenmez'
              when e.t_kutusuz then 'emir Kutusuz → bugün bu satır tüketilmez (Pelur / Koli dahil her değişken satır)'
              when e.t_renk is null then 'tercih yok → R17 KR099 / istemci kutu kapısı'
              when e.t_urun is not null and e.t_urun <> e.hid then 'tercih başka ambalaja bağlı → reçete rengi gönderilir'
              when not exists (select 1 from etkin_renk k where k.hid = e.hid and k.rnrm = public.stk_nrm(e.t_renk)) then 'KR083 (3): ' || e.t_renk || ' bu hammaddede etkin değil'
              when e.secenek is not null and not exists (select 1 from jsonb_array_elements_text(e.secenek) i where public.stk_nrm(i) = public.stk_nrm(e.t_renk))
                then 'KR083 (4): ' || e.t_renk || ' izinli listede değil'
              else 'geçer (' || e.t_renk || ')' end as bugun
    from es2 e
),
-- AÇIK ATAMA verilen ↔ tercih.
va as (
  select a.id as aid, a.barkod, a.proses, u.id as uid, coalesce(u.takip_kodu, u.siparis_no, u.id) as uetiket,
         case when jsonb_typeof(to_jsonb(u.ambalaj)) = 'object' then to_jsonb(u.ambalaj) else '{}'::jsonb end as ua,
         z.k, split_part(z.k, '|', 1) as hid, split_part(z.k, '|', 2) as vrenk
    from public.uretim_atamalari a join emir u on u.id = a.uretim_id
   cross join lateral jsonb_object_keys(case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end) z(k)
   where coalesce(a.verildi_mi, false) and not coalesce(a.tamamlandi_mi, false)
     and split_part(z.k, '|', 1) in (select hid from satir where degisken)
),
va2 as (
  select v.*, (select max(had) from satir s where s.hid = v.hid) as had,
         case when coalesce(v.ua ->> 'kutusuz', '') = 'true' then 'emir Kutusuz ama verilmiş'
              when coalesce(v.ua ->> 'renk', '') = '' then 'emirde tercih yok'
              when public.stk_nrm(v.ua ->> 'renk') is distinct from public.stk_nrm(v.vrenk) then 'tercih ' || (v.ua ->> 'renk') || ' ≠ verilen ' || coalesce(nullif(v.vrenk, ''), 'renksiz')
              else null end as uyusmazlik
    from va v
),
-- ORTAK RENK ÖNİZLEMESİ: açık siparişin her kalemi × kalem ürününün değişken satırı (kalemin rengine uyan) → seçenek kümesi.
ks as (
  select s.id as sid, coalesce(s.siparis_no, s.id) as setiket, k.id as kid, d.hid, d.had, d.secenek, d.s_oid, d.s_oad, d.urun_id
    from sip s join public.siparis_kalemleri k on k.siparis_id = s.id
    join satir d on d.urun_id = k.urun_id and d.degisken and not d.kullanilmaz
   where public.rct_mamul_renk_uygun(d.x, k.urun_id, k.renk, nullif(btrim(coalesce(case when jsonb_typeof(k.ek) = 'object' then k.ek ->> 'renkId' end, '')), ''))
),
ks_renk as (
  select distinct ks.sid, ks.setiket, ks.kid, ks.hid, ks.had, er.rnrm, er.rad,
         -- ölçü süzgeci (bilgi): satırın ölçüsü yoksa her renk geçer
         (ks.s_oid is null and ks.s_oad is null) or er.olcu_id = ks.s_oid
           or (ks.s_oid is null and public.stk_nrm(er.oad) = public.stk_nrm(ks.s_oad)) as olcu_uygun
    from ks join etkin_renk er on er.hid = ks.hid
   where ks.secenek is null or exists (select 1 from jsonb_array_elements_text(ks.secenek) i where public.stk_nrm(i) = er.rnrm)
),
ortak as (
  select k.sid, k.setiket, k.hid, max(k.had) as had,
         (select count(distinct kid) from ks where ks.sid = k.sid and ks.hid = k.hid) as kalem_say,
         (select string_agg(x.rad, ', ' order by x.rad) from (
             select min(r.rad) as rad from ks_renk r where r.sid = k.sid and r.hid = k.hid group by r.rnrm
             having count(distinct r.kid) = (select count(distinct kid) from ks where ks.sid = k.sid and ks.hid = k.hid)) x) as ortak_renk,
         (select string_agg(x.rad, ', ' order by x.rad) from (
             select min(r.rad) as rad from ks_renk r where r.sid = k.sid and r.hid = k.hid and r.olcu_uygun group by r.rnrm
             having count(distinct r.kid) = (select count(distinct kid) from ks where ks.sid = k.sid and ks.hid = k.hid)) x) as ortak_olculu
    from ks k group by k.sid, k.setiket, k.hid
),
sonuc as (
  select 0 as sira, 'Ö · özet' as bolum, 'Paket R' as anahtar, 'sürüm ' || public.rct_surum()::text || ' · tarama ' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC' as ayrinti
  union all select 0, 'Ö · özet', '1 kart adayı',
         (select count(*) from kart)::text || ' hammadde (değişken satırı olan ' || (select count(*) from kart where d_say > 0)::text
         || ', hem değişken hem açık sabit satırı olan ' || (select count(*) from kart where d_say > 0 and sabit_say > 0)::text
         || ', kartında yeni işaret şimdiden olan ' || (select count(*) from kart where hek ? 'siparisteDegisen' or hek ? 'sipariseCikarilabilir')::text || ')'
  union all select 0, 'Ö · özet', '2 reçete kısıtı',
         'izinli listeli satır ' || (select count(*) from amb where secenek is not null)::text
         || ' · Ambalaj tipli açık sabit satır ' || (select count(*) from amb where mtip = 'Ambalaj' and bayrak_var and coalesce(bayrak, '') <> 'true')::text
         || ' · reçete rengi yazılı değişken satır ' || (select count(*) from amb where degisken and coalesce(nullif(btrim(x ->> 'renk'), ''), '') <> '')::text
  union all select 0, 'Ö · özet', '2 çelişki',
         'kart işaretli + satır açık sabit (ÇELİŞKİ) ' || (select count(*) from celiski where kart_isaretli)::text
         || ' · kart henüz işaretsiz, aday kartın açık sabit satırı (ADAY) ' || (select count(*) from celiski where not kart_isaretli)::text
  union all select 0, 'Ö · özet', '3 tercih biçimi',
         (select string_agg(kaynak || ' ' || bicim || ': ' || n::text, ' · ' order by kaynak, bicim) from (select kaynak, bicim, count(*) n from tercih_b group by 1, 2) q)
  union all select 0, 'Ö · özet', '4 açık emir',
         (select count(distinct uid) from es3 where not adim_bitti)::text || ' emirde değişken adımı bitmemiş · satır sonucu: '
         || coalesce((select string_agg(b || ' ' || n::text, ' · ') from (select regexp_replace(bugun, ':.*', '') b, count(*) n from es3 where not adim_bitti group by 1) q), '-')
         || ' · kilit adayı (verilmiş / tüketilmiş) emir×hammadde ' || (select count(*) from es3 where verilen_renk is not null or tuketim_renk is not null)::text
         || ' · karışık tüketim ' || (select count(*) from es3 where tuketim_renk like '%,%')::text
  union all select 0, 'Ö · özet', '5 verilen uyuşmazlığı', (select count(*) from va2 where uyusmazlik is not null)::text || ' anahtar (' || (select count(*) from va2)::text || ' değişken verilen anahtarından)'
  union all select 0, 'Ö · özet', '6 ortak renk',
         (select count(*) from ortak)::text || ' sipariş×hammadde · ortak rengi BOŞ ' || (select count(*) from ortak where ortak_renk is null)::text
         || ' · ölçü süzgeciyle boşalan ' || (select count(*) from ortak where ortak_renk is not null and ortak_olculu is null)::text
  union all
  select 1, 'K · kart adayı', had || ' (' || hid || ')',
         concat_ws(' · ', 'tip ' || coalesce(nullif(mtip, ''), '-'), 'kategori ' || coalesce(nullif(kat, ''), '-'), urun_say || ' ürün',
                   'değişken satır ' || d_say, 'açık sabit satır ' || sabit_say, 'işaretsiz satır ' || bayraksiz_say, 'izinli listeli ' || liste_say,
                   case when d_say > 0 and sabit_say > 0 then 'KARIŞIK (kart tek kaynak olursa sabit satırlar değişir)' end,
                   'etkin renk ' || (select count(distinct rnrm) from etkin_renk e where e.hid = k.hid) || ' ['
                     || coalesce((select string_agg(distinct rad, ', ') from etkin_renk e where e.hid = k.hid), '-') || ']',
                   'kartta siparisteDegisen ' || coalesce(hek ->> 'siparisteDegisen', 'yok') || ', sipariseCikarilabilir ' || coalesce(hek ->> 'sipariseCikarilabilir', 'yok'))
    from kart k
  union all
  select 2, 'R · izinli listeli satır', had || ' · ' || urun_ad, 'satır ' || coalesce(x ->> 'id', n::text) || ' · proses ' || coalesce(x ->> 'proses', '-') || ' · liste ' || secenek::text
    from amb where secenek is not null
  union all
  select 2, 'R · Ambalaj tipli açık sabit satır', had || ' · ' || urun_ad,
         'satır ' || coalesce(x ->> 'id', n::text) || ' · proses ' || coalesce(x ->> 'proses', '-') || ' · reçete rengi ' || coalesce(nullif(x ->> 'renk', ''), 'renksiz')
    from amb where mtip = 'Ambalaj' and bayrak_var and coalesce(bayrak, '') <> 'true'
  union all
  select 2, 'R · değişken satırda reçete rengi', had || ' · ' || urun_ad, 'satır ' || coalesce(x ->> 'id', n::text) || ' · reçete rengi ' || (x ->> 'renk') || ' (bugün tercih yoksa bu düşülür)'
    from amb where degisken and coalesce(nullif(btrim(x ->> 'renk'), ''), '') <> ''
  union all
  select 2, 'Ç · kart değişken / satır açık sabit', had || ' · ' || urun_ad,
         concat_ws(' · ', case when kart_isaretli then 'ÇELİŞKİ (kart işaretli)' else 'ADAY (kart henüz işaretsiz)' end,
                   'satır ' || coalesce(x ->> 'id', n::text), 'proses ' || coalesce(x ->> 'proses', '-'),
                   'mamul ' || coalesce(x ->> 'mamulRenk', '-') || ' / ' || coalesce(x ->> 'mamulBeden', '-'),
                   'reçete rengi ' || coalesce(nullif(x ->> 'renk', ''), 'renksiz'), 'ambalajDegisken ' || coalesce(bayrak, 'null'),
                   'bugünkü davranış: reçete rengi düşülür (değiştirilmeyecek)')
    from celiski
  union all
  select 3, 'P · tercih (' || kaynak || ')', bicim, etiket || ' · ' || coalesce(a::text, 'null')
    from tercih_b where bicim <> 'yok'
  union all
  select 4, 'E · açık emir değişken satırı', uetiket || ' · ' || had,
         concat_ws(' · ', 'ürün ' || urun_ad, 'emir rengi ' || coalesce(urenk, '?'), 'proses ' || coalesce(x ->> 'proses', '-'),
                   'satır ' || coalesce(x ->> 'id', n::text) || ' (mamul bedeni ' || coalesce(x ->> 'mamulBeden', '-') || ', ölçü ' || coalesce(x ->> 'beden', '-') || ')',
                   'tercih ' || coalesce(nullif(ua::text, '{}'), 'yok'), 'bugün: ' || bugun,
                   case when verilen_renk is not null then 'VERİLMİŞ (' || coalesce(nullif(verilen_renk, ''), 'renksiz') || ')' end,
                   case when tuketim_renk is not null then 'TÜKETİLMİŞ (' || tuketim_renk || ')' || case when tuketim_renk like '%,%' then ' KARIŞIK' else '' end end)
    from es3 where not adim_bitti or verilen_renk is not null or tuketim_renk is not null
  union all
  select 5, 'V · verilen ↔ tercih', uetiket || ' · ' || coalesce(had, hid), 'barkod ' || coalesce(barkod, '-') || ' · proses ' || proses || ' · anahtar ' || k || ' · ' || uyusmazlik
    from va2 where uyusmazlik is not null
  union all
  select 6, 'G · ortak renk', setiket || ' · ' || had,
         kalem_say || ' kalem · ortak ' || coalesce(ortak_renk, 'YOK — seçim yapılamaz, satır bazında çözülmeli')
         || ' · ölçüyle ' || coalesce(ortak_olculu, 'YOK')
    from ortak
)
select sira, bolum, anahtar, ayrinti from sonuc order by sira, bolum, anahtar, ayrinti;
