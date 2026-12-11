-- 211 · 485 GEÇİŞİ — CİHAZ SÜRÜMÜ + BEKLEYEN / İNCELEME İZLERİ — SALT OKUR (11 Aralık 2026)
-- Kullanıcı: "Kullanılan cihazlarda sürüm ile bekleyen/inceleme kayıtlarını kontrol et; kullanılmayanlar için açık devre dışı
-- kararı kaydet."
--
-- NE GÖSTERİR: son 30 günde günlüğe yazan her cihaz (günlükteki rastgele cihaz kimliğinin ilk 8 hanesi) için son sürüm, tarayıcı
-- tarifi (ör. "Chrome · telefon"), ilk/son görülme, kaç gün önce görüldüğü, kayıt sayısı, kaç farklı kullanıcı adıyla yazdığı
-- (ADLAR YAZILMAZ — çıktı paylaşılabilsin) ve o cihazın günlüğe düşürdüğü BEKLEYEN / İNCELEME izleri:
--   inceleme    = "… inceleme gerekiyor" (sunucu kalıcı reddetti / başka cihazda değişmiş / 178 iadesi-tüketimi işlenmedi)
--   bekliyor    = "… cihazda bekliyor" (üretim teslimi buluta yazılamadı, bekleyen defterde)
--   belirsiz    = "… doğrulanamadı" / "YARIM görünüyor" (iş verme iptali sonucu)
--   birakildi   = "İnceleme bırakıldı" / "Bekleyen yazma bırakıldı" (Yönetici bilerek bıraktı)
--
-- SINIR (önemli): bekleyen kayıt defteri ve inceleme listesi CİHAZIN KENDİ TARAYICISINDA durur (localStorage "bekleyen:yazma",
-- "bekleyen:kayitlar", "bekleyen:inceleme"); sunucu onları göremez. Bu sorgu yalnız cihazın günlüğe yazdığı izleri sayar —
-- "iz 0" bekleyen kayıt yok demek DEĞİLDİR. Kesin kontrol cihazın ekranındadır: üstteki turuncu şerit (tablo çipleri, "inceleme
-- gerekiyor (kendiliğinden denenmez)", "Yeniden dene") görünmemeli. Çevrimdışı / hiç yazmayan / 30 günden eski cihaz burada
-- görünmez; onların güvencesi sunucudaki sürüm kapısıdır (min_istemci_surum).
--
-- NE YAPMAZ: TEK SELECT — hiçbir tablo, işlev, ayar DEĞİŞMEZ. "Kullanılmıyor / devre dışı" kararını sorgu VERMEZ; "gün önce"
-- sütunu yalnız bilgi. Kararı kullanıcı cihaz cihaz verir.
-- ÇALIŞTIRMA: Supabase SQL Editor'e yapıştırıp bir kez. Proje kimliği 207'nin "0 PROJE" satırlarıyla aynı sekmede doğrulanır.
with ayar as (select '1.744.485'::text esik, interval '30 days' pencere),
g as (
  select k.zaman, k.kullanici_ad, k.eylem, k.ayrinti ->> 'cihaz' cihaz, k.ayrinti ->> 'cihazTarifi' tarif, k.ayrinti ->> 'surum' surum
    from public.gunluk k, ayar a where k.zaman > now() - a.pencere
),
iz as (
  select g.*,
         (g.eylem ilike '%inceleme gerekiyor%') inceleme,
         (g.eylem ilike '%cihazda bekliyor%') bekliyor,
         (g.eylem ilike '%doğrulanamadı%' or g.eylem ilike '%YARIM görünüyor%') belirsiz,
         (g.eylem ilike 'İnceleme bırakıldı%' or g.eylem ilike 'Bekleyen yazma bırakıldı%') birakildi
    from g
),
cihaz as (
  select left(i.cihaz, 8) kimlik,
         (array_agg(i.surum order by i.zaman desc))[1] son_surum,
         (array_agg(i.tarif order by i.zaman desc))[1] tarif,
         min(i.zaman) ilk, max(i.zaman) son, count(*) kayit,
         count(distinct coalesce(nullif(i.kullanici_ad, ''), '(girişsiz)')) kullanici_sayisi,
         count(*) filter (where i.inceleme) inceleme, count(*) filter (where i.bekliyor) bekliyor,
         count(*) filter (where i.belirsiz) belirsiz, count(*) filter (where i.birakildi) birakildi,
         max(i.zaman) filter (where i.inceleme or i.bekliyor or i.belirsiz) son_iz
    from iz i where nullif(i.cihaz, '') is not null group by left(i.cihaz, 8)
)
select c.kimlik "cihaz (ilk 8)",
       coalesce(c.son_surum, '?') "son sürüm",
       case when coalesce(c.son_surum, '') !~ '\A[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\Z' then 'SÜRÜM OKUNAMADI'
            when string_to_array(c.son_surum, '.')::int[] < string_to_array(a.esik, '.')::int[] then 'EŞİK ALTI'
            else 'TAMAM' end "485 durumu",
       coalesce(c.tarif, '') tarif,
       to_char(c.ilk, 'YYYY-MM-DD') "ilk",
       to_char(c.son, 'YYYY-MM-DD HH24:MI') "son görülme",
       extract(day from now() - c.son)::int "gün önce",
       c.kayit "kayıt", c.kullanici_sayisi "kullanıcı sayısı",
       c.inceleme "iz: inceleme", c.bekliyor "iz: bekliyor", c.belirsiz "iz: belirsiz", c.birakildi "iz: bırakıldı",
       coalesce(to_char(c.son_iz, 'YYYY-MM-DD HH24:MI'), '—') "son iz"
  from cihaz c, ayar a
 union all
select '(kimliksiz)', '—', 'BİLGİ', 'cihaz kimliği olmayan günlük kaydı (1.744.16 öncesi ya da kimlik okunamadı)', '—', '—', null,
       (select count(*) from g where nullif(g.cihaz, '') is null), null, null, null, null, null, '—'
 order by 7 nulls last, 1;
