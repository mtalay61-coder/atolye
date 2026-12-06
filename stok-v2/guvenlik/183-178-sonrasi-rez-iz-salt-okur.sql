-- 183 · 178 KURULUMU SONRASI REZERVASYON İZİ — SALT OKUR (6 Aralık 2026, yayın karar raporu 182 adım 4.7). YALNIZ 178 kurulduktan
-- SONRA çalışır (rez_tuketim_iz tablosu 178 ile gelir; kurulu değilse "relation does not exist" verir — bu da bilgi: 178 yok).
--
-- NEDEN: 1.744.238, 178'in işlevini (fis_kes_rez) oturum başına BİR KEZ yoklar ve sonucu hatırlar (078 `_rezSunucuYolu`). 178'den ÖNCE
-- açılmış ve o arada teslim yapmış bir oturum "işlev yok" diye hatırlar, 178 kurulduktan sonra da eski yoldan (fiş + ayrı REST
-- rezervasyon yazması) devam eder; 178'in koruması (`rez_tuketilen_koru`) o REST yazmasını YOK SAYAR → o teslimin rezervasyon tüketimi
-- kaydedilmez (hayalet rezervasyon). 1.744.247 (on altıncı düzen) bunu istemcide kapattı: işlevi her fişte yeniden dener, onarım
-- kaydını yazma sunucuda ETKİLİ olana dek tutar (182 §3 G1–G4). Bu sorgu yine de ölçer: 178 kurulumundan sonra kesilen, rezervasyonu
-- olan üretimin teslim fişi (ÜRT) için iz satırı yoksa listeler (kapıyı aşan eski / değiştirilmiş istemci ya da beklenmeyen bir yol).
-- SINIR: 178'den ÖNCE kesilmiş fişin tüketimi (kapıya takılıp 178'den sonra gelen eski bekleyen yazma — 182 §3 K2 / K4) burada
-- GÖRÜNMEZ; o satırı istemci inceleme şeridine alır (REZ178) ve günlüğe "Rezervasyon tüketimi sunucuya işlenmedi" yazar.
-- Güven "karar": fark 0 olan meşru teslim de izsiz olur (rezervasyon önceki teslimde tamamen tüketilmiş / elle verilen ilk teslimde
-- bitmiş). Her satır insan incelemesi ister; hiçbir kayıt DÜZELTİLMEZ.
-- ÇALIŞTIRMA: SQL Editor'de tek sorgu; proje `mqdgucoomgqcvhvgixbl`.
with k as (select rez_tuketim_kurulum t from public.stk_ayar where id = 'tekil'),
f as (
  select f.id, f.tarih, f.olusturma, f.uretim_id, u.siparis_no uretim_no, f.kullanici
    from public.stk_fis f join public.uretim u on u.id::text = f.uretim_id::text, k
   where f.onek = 'ÜRT' and not f.iptal and k.t is not null and f.olusturma >= k.t
),
r as (
  select f.id fis_id, count(z.*) rez_sayisi, coalesce(sum(z.miktar - coalesce(z.tuketilen, 0)), 0) kalan
    from f join public.stok_rezervasyonlari z on z.uretim_no::text = f.uretim_no::text group by f.id
)
select '0 ÖZET' sinif, null::text fis, format('178 kurulum %s · sonrası ÜRT fişi %s · rezervasyonlu %s · izli %s · İZSİZ %s',
       coalesce((select t::text from k), 'YOK'), (select count(*) from f), (select count(*) from r where rez_sayisi > 0),
       (select count(distinct i.fis_id) from public.rez_tuketim_iz i join f on f.id = i.fis_id),
       (select count(*) from f join r on r.fis_id = f.id where r.rez_sayisi > 0 and not exists (select 1 from public.rez_tuketim_iz i where i.fis_id = f.id))) ayrinti
union all
select 'İZSİZ TESLİM (karar)', f.id, format('üretim %s · %s · kullanıcı %s · rezervasyon %s satır, tüketilmemiş %s', f.uretim_no,
       to_char(f.olusturma, 'YYYY-MM-DD HH24:MI'), coalesce(f.kullanici, '?'), r.rez_sayisi, r.kalan)
  from f join r on r.fis_id = f.id
 where r.rez_sayisi > 0 and not exists (select 1 from public.rez_tuketim_iz i where i.fis_id = f.id)
order by 1, 2;
