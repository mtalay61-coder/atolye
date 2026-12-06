-- 175 · CANLI DURUM + DÖRT BÖLÜM BÜTÜNLÜK TARAMASI — SALT OKUR (6 Aralık 2026). Kullanıcı: "Yayındaki istemciyi, canlı sunucu paketlerini
-- ve doğru proje kimliğini salt okur doğrula. 171 taramasını bu projeyle ilişkilendir. Geçmiş tutarsızlık varsa listele; otomatik
-- düzeltme yapma." + "stok, üretim, sipariş ve carinin aynı işlemde birbirini tuttuğunu kanıtlamak".
--
-- NE YAPMAZ: TEK SELECT — hiçbir tablo, işlev, hareket DEĞİŞMEZ (yazma deyimi yok). Çağrılan işlevler yalnız okur (rct_surum, hy_surum,
-- fis_gece_denetimi: "YALNIZ OKUR", stable). Geçmiş kayıtlar DÜZELTİLMEZ; her satır insan incelemesi ister. İsme dayalı tahmin yok:
-- eşleşmeler kimlikle (sipariş id, üretim numarası, fiş id, cari id).
--
-- ÇALIŞTIRMA: dosyanın tamamını Supabase SQL Editor'e yapıştırıp bir kez çalıştırın (tek sorgu). Aynı oturumda 171'i de çalıştırın.
-- 171 İLE İLİŞKİ: "0 PROJE" satırları 171'in "0 PROJE" satırlarıyla AYNI kimlikleri göstermeli (SAT-1013 siparişinin id'si, ona bağlı
-- üretimin id'si, 10033). Aynıysa iki sonuç aynı projeden gelmiştir. Proje kimliği SQL'den okunamaz: SQL Editor adres çubuğundaki
-- `/project/<ref>` uygulamanın bağlandığı `mqdgucoomgqcvhvgixbl` olmalı (yayındaki 1.744.186 bu adrese bağlanıyor; 6 Aralık'ta yayındaki
-- sayfadan okundu, sha256 1f16c7da…dfca = main'deki dosya) — sonuçla birlikte not edin.
--
-- SONUÇ SÜTUNLARI: bolum, sinif, guven, kimlik, ayrinti, sira.
--   bolum  0 PROJE · 1 PAKET (kurulu sunucu paketleri; beklenen değerle) · 2 PLAN (planlama bağı) · 3 STOK · 4 CARİ · 5 GECE (fis_gece_denetimi)
--   guven  kesin = kimlikle çelişki (bir kayıt var olmayan / iptal edilmiş bir kayda bakıyor) · karar = meşru açıklaması olabilir (eski sürüm
--          kaydı, bilinçli işlem) — insan incelemesi · bilgi = sayım / durum.
--   Her sınıfın ilk satırı "… ÖZET" (sayı); 0 satırları da yazılır — boş sınıf tek başına "kayıt yok" kanıtı değildir, sonucu saklayın.
-- Örnek satırlar sınıf başına 50 ile sınırlı; sayı gerçek sayıdır.
with
-- ── 2 PLAN ──
kalem_bag as (
  select k.id kalem_id, k.siparis_id, k.urun_id, k.renk, k.miktar, k.planlama ->> 'referansNo' ref
    from public.siparis_kalemleri k where jsonb_typeof(k.planlama) = 'object' and k.planlama ->> 'tip' = 'Üretim'
     and nullif(btrim(coalesce(k.planlama ->> 'referansNo', '')), '') is not null
),
p1 as (   -- kalem bağı var olmayan emri gösteriyor
  select 'P1 BAĞ → EMİR YOK'::text sinif, 'karar'::text guven, b.kalem_id kimlik,
         format('sipariş %s · kalem → üretim %s; uretim tablosunda bu numara yok (eski sürümün plan geri alması bağı temizlemedi ya da emir silindi)', b.siparis_id, b.ref) ayrinti
    from kalem_bag b where not exists (select 1 from public.uretim u where u.siparis_no = b.ref)
),
p2 as (   -- kalem bağı başka siparişin emrini gösteriyor (168 §6.4 O5 izi)
  select 'P2 BAĞ → BAŞKA SİPARİŞİN EMRİ', 'kesin', b.kalem_id,
         format('kalemin siparişi %s · bağlı üretim %s (id %s) sipariş bağı %s', b.siparis_id, b.ref, u.id, coalesce(u.rezervasyon_siparis_id, 'boş'))
    from kalem_bag b join public.uretim u on u.siparis_no = b.ref
   where u.rezervasyon_siparis_id is not null and u.rezervasyon_siparis_id::text <> b.siparis_id::text
),
p3 as (   -- siparişe bağlı emir, ama hiçbir kalem onu göstermiyor (bağsız emir: fazla üretim adayı)
  select 'P3 SİPARİŞE BAĞLI EMİR — KALEM BAĞI YOK', 'karar', u.id::text,
         format('üretim %s · sipariş %s · %s adet · aşama %s', u.siparis_no, u.rezervasyon_siparis_id, u.adet, coalesce(u.asama, '?'))
    from public.uretim u
   where u.rezervasyon_siparis_id is not null and not coalesce(u.hurda_telafisi_mi, false)
     and exists (select 1 from public.siparisler s where s.id::text = u.rezervasyon_siparis_id::text)
     and not exists (select 1 from kalem_bag b where b.ref = u.siparis_no and b.siparis_id::text = u.rezervasyon_siparis_id::text)
),
p4 as (   -- emrin sipariş bağı var olmayan siparişi gösteriyor
  select 'P4 EMİR → SİPARİŞ YOK', 'karar', u.id::text,
         format('üretim %s · rezervasyon_siparis_id %s siparisler tablosunda yok (sipariş silinmiş, emir bağı çözülmemiş)', u.siparis_no, u.rezervasyon_siparis_id)
    from public.uretim u where u.rezervasyon_siparis_id is not null and not exists (select 1 from public.siparisler s where s.id::text = u.rezervasyon_siparis_id::text)
),
p5 as (   -- sipariş + ürün + renk: bağlı emirlerin adedi kalemlerin miktarından fazla (fazla üretim)
  select 'P5 EMİR ADEDİ > SİPARİŞ MİKTARI', 'karar', e.siparis_id,
         format('ürün %s · renk %s · emirlerin toplamı %s (%s) · sipariş kalemleri %s', e.urun_id, coalesce(e.renk, ''), e.adet, e.nolar, coalesce(k.miktar, 0))
    from (select u.rezervasyon_siparis_id::text siparis_id, u.urun_id::text urun_id, coalesce(u.renk, '') renk, sum(u.adet) adet,
                 string_agg(u.siparis_no, ', ' order by u.siparis_no) nolar
            from public.uretim u where u.rezervasyon_siparis_id is not null and not coalesce(u.hurda_telafisi_mi, false) group by 1, 2, 3) e
    left join (select siparis_id::text siparis_id, urun_id::text urun_id, coalesce(renk, '') renk, sum(miktar) miktar
                 from public.siparis_kalemleri group by 1, 2, 3) k on k.siparis_id = e.siparis_id and k.urun_id = e.urun_id and k.renk = e.renk
   where e.adet > coalesce(k.miktar, 0)
),
p6 as (   -- emir rezervasyonu var olmayan emri gösteriyor
  select 'P6 REZERVASYON → EMİR YOK', 'karar', r.id::text,
         format('rezervasyon %s · üretim %s yok · sipariş %s · %s %s', r.id, r.uretim_no, coalesce(r.siparis_no, r.siparis_id), r.miktar, coalesce(r.urun_ad, r.urun_id))
    from public.stok_rezervasyonlari r where nullif(btrim(coalesce(r.uretim_no, '')), '') is not null
     and not exists (select 1 from public.uretim u where u.siparis_no = r.uretim_no)
),
p7 as (   -- aynı emir + hammadde + renk + boy için birden çok rezervasyon (çift talep)
  select 'P7 ÇİFT EMİR REZERVASYONU', 'kesin', min(r.id::text),
         format('üretim %s · %s / %s / %s · %s satır · toplam %s', r.uretim_no, r.urun_id, coalesce(r.renk, ''), coalesce(r.beden, ''), count(*), sum(r.miktar))
    from public.stok_rezervasyonlari r where nullif(btrim(coalesce(r.uretim_no, '')), '') is not null
   group by r.uretim_no, r.urun_id, coalesce(r.renk, ''), coalesce(r.beden, '') having count(*) > 1
),
-- ── 3 STOK ──
s1 as (   -- hareket var olmayan fişe bakıyor
  select 'S1 STOK HAREKETİ → FİŞ YOK'::text sinif, 'kesin'::text guven, h.id::text kimlik, format('hareket %s · fiş %s yok · %s', h.id, h.fis_id, h.miktar) ayrinti
    from public.stk_hareket h where h.fis_id is not null and not exists (select 1 from public.stk_fis f where f.id = h.fis_id)
),
s2 as (   -- fiş iptal ↔ hareket geçerli (ya da tersi)
  select 'S2 FİŞ / HAREKET İPTAL UYUŞMAZ', 'kesin', h.id::text,
         format('fiş %s iptal=%s · hareket %s iptal=%s', f.id, coalesce(f.iptal, false), h.id, coalesce(h.iptal, false))
    from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where coalesce(f.iptal, false) <> coalesce(h.iptal, false)
),
s3 as (   -- üretime bağlı hareket var olmayan üretimi gösteriyor
  select 'S3 STOK HAREKETİ → ÜRETİM YOK', 'karar', h.id::text, format('hareket %s · üretim kimliği %s yok (emir silinmiş; fiş iptal edilmemiş)', h.id, h.uretim_id)
    from public.stk_hareket h where h.uretim_id is not null and not coalesce(h.iptal, false) and not exists (select 1 from public.uretim u where u.id = h.uretim_id)
),
-- ── 4 CARİ ──
c1 as (
  select 'C1 CARİ HAREKETİ → FİŞ YOK'::text sinif, 'kesin'::text guven, c.id::text kimlik, format('cari hareket %s · fiş %s yok · %s %s', c.id, c.fis_id, c.tutar, c.para_birimi) ayrinti
    from public.car_hareket c where c.fis_id is not null and not exists (select 1 from public.stk_fis f where f.id = c.fis_id)
),
c2 as (
  select 'C2 FİŞ / CARİ İPTAL UYUŞMAZ', 'kesin', c.id::text,
         format('fiş %s iptal=%s · cari hareket %s iptal=%s · %s %s', f.id, coalesce(f.iptal, false), c.id, coalesce(c.iptal, false), c.tutar, c.para_birimi)
    from public.car_hareket c join public.stk_fis f on f.id = c.fis_id where coalesce(f.iptal, false) <> coalesce(c.iptal, false)
),
c3 as (
  select 'C3 CARİ HAREKETİ → CARİ YOK', 'kesin', c.id::text, format('cari hareket %s · cari %s yok · %s %s', c.id, c.cari_id, c.tutar, c.para_birimi)
    from public.car_hareket c where c.cari_id is not null and not coalesce(c.iptal, false) and not exists (select 1 from public.cariler x where x.id = c.cari_id)
),
c4 as (   -- para birimi boş ya da TRY / USD / EUR dışında (para birimlerinin karışmaması için her satır kendi birimini taşımalı)
  select 'C4 CARİ PARA BİRİMİ BOŞ / TANIMSIZ', 'karar', c.id::text, format('cari hareket %s · para birimi "%s" · %s · defter %s', c.id, coalesce(c.para_birimi, ''), c.tutar, coalesce(c.defter, ''))
    from public.car_hareket c where not coalesce(c.iptal, false) and coalesce(c.para_birimi, '') not in ('TRY', 'USD', 'EUR')
),
c5 as (   -- aynı fişin cari satırları farklı para birimlerinde (fişin tek para birimi olmalı; döviz tahsilatı ayrı fiştir)
  select 'C5 FİŞTE KARIŞIK PARA BİRİMİ', 'karar', c.fis_id, format('fiş %s · cari satır para birimleri %s', c.fis_id, string_agg(distinct coalesce(c.para_birimi, '?'), ', '))
    from public.car_hareket c where c.fis_id is not null and not coalesce(c.iptal, false) group by c.fis_id having count(distinct coalesce(c.para_birimi, '?')) > 1
),
sinif as (
  select '2 PLAN' bolum, * from p1 union all select '2 PLAN', * from p2 union all select '2 PLAN', * from p3 union all select '2 PLAN', * from p4
  union all select '2 PLAN', * from p5 union all select '2 PLAN', * from p6 union all select '2 PLAN', * from p7
  union all select '3 STOK', * from s1 union all select '3 STOK', * from s2 union all select '3 STOK', * from s3
  union all select '4 CARİ', * from c1 union all select '4 CARİ', * from c2 union all select '4 CARİ', * from c3 union all select '4 CARİ', * from c4
  union all select '4 CARİ', * from c5
),
siniflar(bolum, sinif) as (values
  ('2 PLAN', 'P1 BAĞ → EMİR YOK'), ('2 PLAN', 'P2 BAĞ → BAŞKA SİPARİŞİN EMRİ'), ('2 PLAN', 'P3 SİPARİŞE BAĞLI EMİR — KALEM BAĞI YOK'),
  ('2 PLAN', 'P4 EMİR → SİPARİŞ YOK'), ('2 PLAN', 'P5 EMİR ADEDİ > SİPARİŞ MİKTARI'), ('2 PLAN', 'P6 REZERVASYON → EMİR YOK'),
  ('2 PLAN', 'P7 ÇİFT EMİR REZERVASYONU'), ('3 STOK', 'S1 STOK HAREKETİ → FİŞ YOK'), ('3 STOK', 'S2 FİŞ / HAREKET İPTAL UYUŞMAZ'),
  ('3 STOK', 'S3 STOK HAREKETİ → ÜRETİM YOK'), ('4 CARİ', 'C1 CARİ HAREKETİ → FİŞ YOK'), ('4 CARİ', 'C2 FİŞ / CARİ İPTAL UYUŞMAZ'),
  ('4 CARİ', 'C3 CARİ HAREKETİ → CARİ YOK'), ('4 CARİ', 'C4 CARİ PARA BİRİMİ BOŞ / TANIMSIZ'), ('4 CARİ', 'C5 FİŞTE KARIŞIK PARA BİRİMİ')
),
fn(ad, imza) as (values
  ('fis_kes', 'public.fis_kes(jsonb)'), ('fis_iptal', 'public.fis_iptal(jsonb)'), ('alt_yaz', 'public.alt_yaz(jsonb)'), ('uretim_sil', 'public.uretim_sil(jsonb)'),
  ('fis_gece_denetimi', 'public.fis_gece_denetimi(text)'), ('uretim_planla (174 — beklenen YOK, kurulmadı)', 'public.uretim_planla(jsonb)'),
  ('uretim_plan_geri_al (174 — beklenen YOK)', 'public.uretim_plan_geri_al(jsonb)'), ('pln_plan_dogrula (174 kapanış 4 — beklenen YOK)', 'public.pln_plan_dogrula(jsonb,jsonb,jsonb,jsonb)')
)
select '0 PROJE' bolum, 'SAT-1013 siparişi' sinif, 'bilgi' guven, s.id::text kimlik, format('siparis_no %s · cari %s · durum %s (171 "0 PROJE" ile aynı kimlik olmalı)', s.siparis_no, s.cari_id, s.durum) ayrinti, 1 sira
  from public.siparisler s where s.siparis_no = 'SAT-1013'
union all
select '0 PROJE', 'SAT-1013 siparişi', 'bilgi', null, 'YOK — bu projede SAT-1013 numaralı sipariş bulunamadı', 1
 where not exists (select 1 from public.siparisler s where s.siparis_no = 'SAT-1013')
union all
select '0 PROJE', 'SAT-1013''e bağlı üretim', 'bilgi', u.id::text, format('üretim %s · aşama %s · %s adet', u.siparis_no, u.asama, u.adet), 2
  from public.uretim u join public.siparisler s on s.siparis_no = 'SAT-1013' and u.rezervasyon_siparis_id::text = s.id::text
union all
select '0 PROJE', 'Üretim 10033', 'bilgi', u.id::text, format('aşama %s · sipariş bağı %s', u.asama, coalesce(u.rezervasyon_siparis_id, 'boş')), 3 from public.uretim u where u.siparis_no = '10033'
union all
select '0 PROJE', 'Sayımlar', 'bilgi', null,
       format('sipariş %s · kalem %s · üretim %s · rezervasyon %s · stok fişi %s · stok hareketi %s · cari hareketi %s · cari %s · ürün %s',
              (select count(*) from public.siparisler), (select count(*) from public.siparis_kalemleri), (select count(*) from public.uretim),
              (select count(*) from public.stok_rezervasyonlari), (select count(*) from public.stk_fis), (select count(*) from public.stk_hareket),
              (select count(*) from public.car_hareket), (select count(*) from public.cariler), (select count(*) from public.urunler)), 4
union all
-- ── 1 PAKET ──
select '1 PAKET', 'Bulut sürüm kaydı (surum tablosu)', 'bilgi', null,
       format('%s — istemci surum.json 1.744.186 ile birlikte okur, yüksek olanı alır (167); bu kayıt geri dönüş numarasından yüksekse geri dönüş etkisiz kalır', coalesce((select string_agg(veri ->> 'surum', ', ') from public.surum), 'kayıt yok')), 10
union all
select '1 PAKET', 'Paket R (rct_surum)', 'bilgi', null,
       format('%s — beklenen 17 (163 / R18 KURULMADI). Teslim tüketim gövdesi md5 %s (R17 bilinen 01741961…, R18 yerel 03c1278f…)',
              case when to_regprocedure('public.rct_surum()') is null then 'YOK' else (xpath('//row/v/text()', query_to_xml('select public.rct_surum()::text v', false, false, '')))[1]::text end,
              coalesce((select string_agg(left(md5(replace(p.prosrc, chr(13), '')), 8), ', ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                         where n.nspname = 'public' and p.proname = 'rct_teslim_fis_denetle'), 'işlev yok')), 11
union all
select '1 PAKET', 'Hammadde yapı paketi (hy_surum, 156 / 162)', 'bilgi', null,
       case when to_regprocedure('public.hy_surum()') is null then 'YOK' else (xpath('//row/v/text()', query_to_xml('select public.hy_surum()::text v', false, false, '')))[1]::text end, 12
union all
select '1 PAKET', 'Fiş defteri yolu (stk_ayar.fis_aktif)', 'bilgi', null,
       coalesce((select format('fis_aktif=%s · açılış %s', a.fis_aktif, a.fis_aktif_zamani) from public.stk_ayar a where a.id = 'tekil'), 'stk_ayar kaydı yok'), 13
union all
select '1 PAKET', 'İşlev: ' || fn.ad, 'bilgi', null,
       case when to_regprocedure(fn.imza) is null then 'YOK' else 'VAR · authenticated çalıştırabilir: ' || has_function_privilege('authenticated', fn.imza, 'execute')::text end, 14
  from fn
union all
select '1 PAKET', 'Plan bağı koruması / onay damgası tetikleyicileri (174 — beklenen 0)', 'bilgi', null,
       coalesce((select string_agg(t.tgname, ', ') from pg_trigger t where not t.tgisinternal and t.tgname in ('pln_bag_koru', 'pln_emir_koru', 'pln_rez_koru', 'zz_pln_recete_onay_damga')), 'yok (0)'), 15
union all
select '1 PAKET', 'Onaylı reçeteler (174 kurulunca damgalanır)', 'bilgi', null,
       format('reçete onayı olan ürün %s · sunucu damgalı %s · damgasız %s (damgasız onay 174 sonrası planlamada yalnız varlığıyla kabul edilir; ürün yeniden onaylanınca damgalanır)',
              count(*) filter (where jsonb_typeof(u.ek -> 'receteOnay') = 'object'),
              count(*) filter (where u.ek -> 'receteOnay' ? 'sunucuOzet'),
              count(*) filter (where jsonb_typeof(u.ek -> 'receteOnay') = 'object' and not (u.ek -> 'receteOnay' ? 'sunucuOzet'))), 16
  from public.urunler u
union all
-- ── 2–4 SINIFLAR: özet + örnekler ──
select x.bolum, x.sinif || ' — ÖZET', 'bilgi', null,
       format('kesin %s · karar %s', count(s.sinif) filter (where s.guven = 'kesin'), count(s.sinif) filter (where s.guven = 'karar')), 20
  from siniflar x left join sinif s on s.bolum = x.bolum and s.sinif = x.sinif group by x.bolum, x.sinif
union all
select bolum, sinif, guven, kimlik, ayrinti, 30 from (select s.*, row_number() over (partition by s.sinif order by s.kimlik) n from sinif s) q where n <= 50
union all
-- ── 5 GECE: fiş defterinin kendi denetimi (fişsiz cari / kasa, satırsız fiş, iptal tutarsız, tutar farkı, karşılanan hayalet / fark) ──
select '5 GECE', 'fis_gece_denetimi() — ' || kv.key, 'bilgi', null, left(kv.value::text, 900), 40
  from jsonb_each(case when to_regprocedure('public.fis_gece_denetimi(text)') is null then jsonb_build_object('durum', 'fis_gece_denetimi kurulu değil')
                       else ((xpath('//row/v/text()', query_to_xml('select public.fis_gece_denetimi()::text v', false, false, '')))[1]::text)::jsonb end) kv
 where kv.key <> 'gun'
order by 1, 6, 2, 4;
