-- =====================================================================================================================
--  158-hammadde-rezervasyon-dokum-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz (4 Aralık).
--  Durum (157 canlı sonucu): reçeteler silindi; 22 hammadde kartının 14'ü YALNIZ "stok rezervasyonu var" diye kullanımda (hiçbirinde stok
--  hareketi yok). Rezervasyon = üretim kararında ESKİ reçeteden hesaplanıp yazılan ihtiyaç satırı ({urun, renk, beden, miktar, tuketilen,
--  uretim_no}). Uygulama, üretimi listede olmayan rezervasyonu zaten "kapanmış" sayar (020 gecerliRezervasyonlar). 156'nın kilidi yalnız
--  açık-geçerli ve BELİRSİZ satırları sayar (yetim / kapanmış kilitlemez). Bu sorgu kart başına satırları ayırır:
--    acik_gecerli  kalan > 0 ve üretimi duruyor (ya da üretim no yok)  → gerçekten bekleyen ihtiyaç
--    yetim         üretim no var, o üretim YOK                          → uygulamada görünmez (silinmiş üretimden kalmış)
--    kapanmis      kalan = 0 (tamamen tüketilmiş)
--    belirsiz      numara birebir tutmuyor ama boşluk / büyük-küçük harf / baştaki sıfır atılınca bir üretimle tutuyor, numara birden çok
--                  üretimde geçiyor (canlı şemada siparis_no benzersizse oluşmaz), bir üretimin KİMLİĞİNE eşit ya da yalnız boşluk → bölüm 4'te tek tek listelenir. 156 bunları
--                  GÜVENLİ YÖNDE bağlı sayar (kartı kilitler). Otomatik eşleştirme / düzeltme / temizlik YOK.
--  Eşleşme anahtarı: üretimin GÖRÜNEN numarası (stok_rezervasyonlari.uretim_no ↔ uretim.siparis_no); rezervasyonda üretim kimliği alanı yok.
--  Ayrıca: rezervasyonun bağlı olduğu üretimlerin sayısı ve o üretimlerin mamullerinin bugün reçetesi var mı (yok → rezervasyon artık
--  hiçbir reçeteye dayanmıyor; reçete yeniden girilince yeni hesapla uyuşmayabilir).
--  SQL Editor: tamamını yapıştırıp Run. Tek tablo: sira | kart | ayrinti.
-- =====================================================================================================================
with r as (
  select s.id, s.urun_id, s.renk, s.beden, s.uretim_no, s.siparis_no, s.siparis_id,
         greatest(coalesce(s.miktar, 0) - coalesce(s.tuketilen, 0), 0) as kalan,
         (s.uretim_no is not null and btrim(s.uretim_no::text) = '' and s.uretim_no::text <> '') as yalniz_bosluk,
         (nullif(btrim(coalesce(s.uretim_no::text, '')), '') is not null) as no_var,
         (select count(*) from public.uretim u where u.siparis_no::text = s.uretim_no::text) as tam,
         (select count(*) from public.uretim u where u.siparis_no::text is distinct from s.uretim_no::text
             and lower(regexp_replace(btrim(u.siparis_no::text), '^0+', '')) = lower(regexp_replace(btrim(s.uretim_no::text), '^0+', ''))) as gevsek,
         (select count(*) from public.uretim u where u.id::text = btrim(s.uretim_no::text)) as kimlik_es
    from public.stok_rezervasyonlari s
),
s as (
  select r.*,
         case when r.kalan <= 0 then 'kapanmis'
              when r.yalniz_bosluk then 'belirsiz'
              when not r.no_var then 'acik_gecerli'
              when r.tam = 1 and r.gevsek = 0 and r.kimlik_es = 0 then 'acik_gecerli'
              when r.tam = 0 and r.gevsek = 0 and r.kimlik_es = 0 then 'yetim'
              else 'belirsiz' end as sinif,
         concat_ws(' · ',
           case when r.yalniz_bosluk then 'üretim numarası yalnız boşluk' end,
           case when r.tam > 1 then 'numara ' || r.tam || ' üretimde birebir geçiyor' end,
           case when r.tam = 0 and r.gevsek > 0 then 'numara birebir tutmuyor; boşluk / harf / baştaki sıfır atılınca ' || r.gevsek || ' üretimle tutuyor' end,
           case when r.tam > 0 and r.gevsek > 0 then 'birebir tutan dışında ' || r.gevsek || ' üretimle de gevşek tutuyor' end,
           case when r.kimlik_es > 0 then 'numara bir üretimin KİMLİĞİNE eşit' end) as belirsizlik
    from r
),
uret as (   -- rezervasyonun bağlı olduğu, duran üretimler ve mamullerinin bugünkü reçetesi
  select distinct s.urun_id, u.siparis_no, coalesce(jsonb_typeof(m.recete) = 'array' and jsonb_array_length(m.recete) > 0, false) as recete_var
    from s join public.uretim u on u.siparis_no::text = s.uretim_no::text left join public.urunler m on m.id = u.urun_id
   where s.sinif = 'acik_gecerli'
)
select 1 as sira, 'ÖZET' as kart,
       format('rezervasyon satırı %s · açık-geçerli %s · yetim (hiçbir biçimde üretime bağlanmıyor) %s · BELİRSİZ bağ %s (bölüm 4; kilitler) · kapanmış %s · açık-geçerlinin bağlı olduğu üretim %s (reçetesi BOŞ %s)',
              (select count(*) from s), (select count(*) from s where sinif = 'acik_gecerli'), (select count(*) from s where sinif = 'yetim'),
              (select count(*) from s where sinif = 'belirsiz'), (select count(*) from s where sinif = 'kapanmis'), (select count(distinct siparis_no) from uret),
              (select count(distinct siparis_no) from uret where not recete_var)) as ayrinti
union all
select 2, h.ad,
       format('açık-geçerli %s (kalan %s) · yetim %s · belirsiz %s · kapanmış %s · bağlı üretim %s · stok hareketi %s',
              count(*) filter (where s.sinif = 'acik_gecerli'), coalesce(sum(s.kalan) filter (where s.sinif = 'acik_gecerli'), 0),
              count(*) filter (where s.sinif = 'yetim'), count(*) filter (where s.sinif = 'belirsiz'), count(*) filter (where s.sinif = 'kapanmis'),
              (select count(distinct u.siparis_no) from uret u where u.urun_id = h.id),
              (select count(*) from public.stk_hareket x where x.urun_id = h.id and not x.iptal))
  from public.urunler h join s on s.urun_id = h.id
 where coalesce(h.kategori, '') <> 'Mamul'
 group by h.id, h.ad
union all
select 3, 'ÜRETİM ' || u.siparis_no, format('açık-geçerli rezervasyonu olan üretim · mamul reçetesi %s', case when bool_or(u.recete_var) then 'VAR' else 'BOŞ' end)
  from uret u group by u.siparis_no
union all
select 4, coalesce(h.ad, s.urun_id), format('BELİRSİZ BAĞ rezervasyon %s · üretim no [%s] · satış siparişi %s · kalan %s — %s',
       s.id, coalesce(s.uretim_no::text, ''), coalesce(s.siparis_no::text, s.siparis_id::text, '-'), s.kalan, s.belirsizlik)
  from s left join public.urunler h on h.id = s.urun_id where s.sinif = 'belirsiz'
order by 1, 2;
