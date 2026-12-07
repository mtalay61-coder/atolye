-- 181 · YAYIN ÖNCESİ CİHAZ + SÜRÜM KAPISI DOĞRULAMASI — SALT OKUR (6 Aralık 2026, 178 YAYIN KARAR RAPORU). Kullanıcı: "179 için yedi gün
-- beklemek tek başına cihaz güvenliği kanıtı değildir. Kullanılan cihazları listele, sürümlerini doğrula; görünmeyen / eski cihazların
-- sunucudaki sürüm kapısıyla engellendiğini göster."
--
-- NEDEN AYRI SORGU: 179'un izi (stk_cihaz_surum) OTURUM (e-posta) + sürüm başına tutulur, CİHAZ başına değil. Aynı kullanıcının iki
-- cihazı varsa biri 1.744.283'e geçip yazınca öteki (eski) cihazın satırı "sonra yeniledi" görünür — 179 tek başına cihazı kanıtlamaz.
-- Cihaz kimliği yalnız `gunluk.ayrinti` içinde var (1.744.16'dan beri her günlük kaydına tarayıcının rastgele kimliği `cihaz`, kısa
-- tarifi `cihazTarifi` ve uygulama `surum`u yazılır — 025 gunlukYaz). Bu sorgu cihazları oradan listeler. SINIR: günlük istemcinin
-- kendi yazdığı kayıttır (çevrimdışı / hiç işlem yapmayan / 1.744.16'dan eski cihaz görünmez) — görünmeyen cihazın tek güvencesi
-- sunucudaki sürüm kapısıdır (`min_istemci_surum`, stk_istemci_koru tetikleyicisi). "2 KAPI" bölümü kapının hangi tablolarda olduğunu,
-- "3 BAŞLIKSIZ" bölümü sürüm başlığı göndermeyen (çok eski) uygulamanın hâlâ yazıp yazmadığını gösterir.
--
-- NE YAPMAZ: TEK SELECT — hiçbir tablo, işlev, ayar DEĞİŞMEZ. Geçmiş kayıt düzeltilmez. İsimden tahmin yok: cihaz = günlükteki kimlik.
-- ÇALIŞTIRMA: Supabase SQL Editor'e yapıştırıp bir kez (tek sorgu). Aynı sekmede 171 ve 180 salt okur dosyalarını da çalıştırın; adres
-- çubuğundaki `/project/<ref>` `mqdgucoomgqcvhvgixbl` olmalı ve "0 PROJE" satırları 171 / 175'in "0 PROJE" kimlikleriyle aynı olmalı.
-- EŞİK: aşağıdaki `esik` — 163 öncesi '1.744.186', 178 öncesi (4a) '1.744.283' (yirminci düzen; 238, 247, 256, 265 ve 274 terk). PENCERE: son 30 gün (değiştirilebilir).
--
-- KARAR (kapıyı yükseltmeden ÖNCE): "1 CİHAZ" bölümünde durum = "EŞİK ALTI" satırı kalmamalı; kalan her cihazın sahibi uygulamayı
-- yenilemeli ya da cihaz bilinçli olarak devre dışı sayılmalı (kullanıcı kararı). "kimliksiz" satırları (cihaz kimliği yok) ayrıca
-- incelenir. Kapı yükseltildikten SONRA aynı sorgu yeniden çalıştırılır: "3 BAŞLIKSIZ" ve eşik altı cihazlardan YENİ kayıt gelmemeli
-- (kapı yazmayı reddeder; günlük kaydı yine düşebilir çünkü `gunluk` tablosu da kapılıdır — bkz. "2 KAPI").
with ayar as (select '1.744.186'::text esik, interval '30 days' pencere),
g as (
  select k.zaman, k.kullanici_ad, k.ayrinti ->> 'cihaz' cihaz, k.ayrinti ->> 'cihazTarifi' tarif, k.ayrinti ->> 'surum' surum
    from public.gunluk k, ayar a where k.zaman > now() - a.pencere
),
cihaz as (
  select g.cihaz,
         string_agg(distinct coalesce(nullif(g.kullanici_ad, ''), '(girişsiz)'), ', ') kullanicilar,
         (array_agg(g.tarif order by g.zaman desc))[1] tarif,
         (array_agg(g.surum order by g.zaman desc))[1] son_surum,
         string_agg(distinct coalesce(g.surum, '?'), ', ') surumler,
         min(g.zaman) ilk, max(g.zaman) son, count(*) kayit
    from g where nullif(g.cihaz, '') is not null group by g.cihaz
),
cihaz_d as (
  select c.*, (coalesce(c.son_surum, '') !~ '\A[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\Z'
               or string_to_array(c.son_surum, '.')::int[] < string_to_array(a.esik, '.')::int[]) eski
    from cihaz c, ayar a
),
kapili as (
  select distinct t.tgrelid from pg_trigger t where t.tgname = 'stk_istemci_koru' and not t.tgisinternal
),
yazilabilir as (
  select c.oid, c.relname,
         concat_ws(',', case when has_table_privilege('authenticated', c.oid, 'insert') then 'insert' end,
                        case when has_table_privilege('authenticated', c.oid, 'update') then 'update' end,
                        case when has_table_privilege('authenticated', c.oid, 'delete') then 'delete' end) yetki
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
     and (has_table_privilege('authenticated', c.oid, 'insert') or has_table_privilege('authenticated', c.oid, 'update')
          or has_table_privilege('authenticated', c.oid, 'delete'))
)
-- ── 0 PROJE (171 / 175 ile aynı kimlikler) ──
select '0 PROJE' bolum, 'SAT-1013 siparişi' sinif, s.id::text kimlik, format('siparis_no %s · durum %s', s.siparis_no, s.durum) ayrinti, 1 sira
  from public.siparisler s where s.siparis_no = 'SAT-1013'
union all
select '0 PROJE', 'SAT-1013 siparişi', null, 'YOK — bu projede SAT-1013 bulunamadı', 1 where not exists (select 1 from public.siparisler where siparis_no = 'SAT-1013')
union all
select '0 PROJE', 'SAT-1013''e bağlı üretim', u.id::text, format('üretim %s · aşama %s', u.siparis_no, u.asama), 2
  from public.uretim u join public.siparisler s on s.siparis_no = 'SAT-1013' and u.rezervasyon_siparis_id::text = s.id::text
union all
select '0 PROJE', 'Üretim 10033', u.id::text, format('aşama %s · sipariş bağı %s', u.asama, coalesce(u.rezervasyon_siparis_id, 'boş')), 3
  from public.uretim u where u.siparis_no = '10033'
-- ── 1 CİHAZ (günlükteki cihaz kimliği; son sürüm eşikle karşılaştırılır) ──
union all
select '1 CİHAZ ÖZET', 'eşik ' || a.esik, null,
       format('pencere %s · cihaz %s · EŞİK ALTI %s · uygun %s · kimliksiz günlük kaydı %s', a.pencere, count(d.cihaz),
              count(d.cihaz) filter (where d.eski), count(d.cihaz) filter (where not d.eski),
              (select count(*) from g where nullif(g.cihaz, '') is null)), 10
  from ayar a left join cihaz_d d on true group by a.esik, a.pencere
union all
select '1 CİHAZ', case when d.eski then 'EŞİK ALTI' else 'uygun' end, d.cihaz,
       format('son sürüm %s · görülen sürümler %s · kullanıcı %s · cihaz %s · ilk %s · son %s · %s kayıt', coalesce(d.son_surum, 'yok'),
              d.surumler, d.kullanicilar, coalesce(d.tarif, '?'), to_char(d.ilk, 'YYYY-MM-DD HH24:MI'), to_char(d.son, 'YYYY-MM-DD HH24:MI'), d.kayit),
       case when d.eski then 11 else 12 end
  from cihaz_d d
union all
select '1 CİHAZ', 'kimliksiz', null,
       format('sürüm %s · kullanıcı %s · %s kayıt · son %s', coalesce(g.surum, 'yok'),
              string_agg(distinct coalesce(nullif(g.kullanici_ad, ''), '(girişsiz)'), ', '), count(*), to_char(max(g.zaman), 'YYYY-MM-DD HH24:MI')), 13
  from g where nullif(g.cihaz, '') is null group by g.surum
-- ── 2 KAPI (sunucudaki sürüm kapısı) ──
union all
select '2 KAPI', 'min_istemci_surum', null,
       format('şu an %s · fis_aktif %s · 178 kurulum %s · 180 kurulum %s', coalesce(nullif(y.min_istemci_surum, ''), 'YOK (kapı kapalı)'), y.fis_aktif,
              coalesce((to_jsonb(y) ->> 'rez_tuketim_kurulum'), 'yok'), coalesce((to_jsonb(y) ->> 'car_tutar_kurulum'), 'yok')), 20
  from public.stk_ayar y where y.id = 'tekil'
union all
select '2 KAPI', 'kapılı tablo', null,
       format('%s tablo stk_istemci_koru taşıyor; authenticated''ın yazabildiği %s tablodan kapısız: %s', (select count(*) from kapili),
              (select count(*) from yazilabilir), coalesce((select string_agg(w.relname || ' (' || w.yetki || ')', ', ' order by w.relname)
                                                              from yazilabilir w where w.oid not in (select tgrelid from kapili)), 'yok')), 21
-- ── 3 BAŞLIKSIZ (sürüm başlığı göndermeyen uygulama yazması — kapı kapalıyken stk_istemci_koru kaydeder) ──
union all
select '3 BAŞLIKSIZ', i.tablo, null, format('%s yazma · son %s', count(*), to_char(max(i.zaman), 'YYYY-MM-DD HH24:MI')), 30
  from public.stk_istemci_iz i, ayar a where i.zaman > now() - a.pencere group by i.tablo
union all
select '3 BAŞLIKSIZ', 'ÖZET', null, format('son %s içinde başlıksız yazma %s', a.pencere, (select count(*) from public.stk_istemci_iz i where i.zaman > now() - a.pencere)), 29
  from ayar a
order by sira, bolum, sinif, kimlik;
