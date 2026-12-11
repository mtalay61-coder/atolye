-- 214 — TEK ÜRETİM FİŞİNİN REZERVASYON İZİ, SALT OKUR (11 Aralık). Hiçbir şey YAZMAZ: tek SELECT, işlem / kilit / işlev çağrısı yok.
-- Kullanıcı (11 Aralık, 210 kurulumundan sonraki ilk canlı teslim): "ÜRT-261211001 için sipariş bağını, rez_sunucu_fis kaydını, tüketim
-- izlerini ve ilgili rezervasyonların miktar/tüketilen/kalan değerlerini gösteren salt okur sorguyu hazırla. Fişteki malzeme çıkış ve iade
-- satırlarını da göster."
--
-- NEDEN: teslim iletisi ("artan stoğa döndü: Astar Dana 4 Desi", rezervasyonsuz / kapandı parçası yok) sunucu hesabının (210) bu fişi işleyip
--   işlemediğini söylemez. Sunucu yalnız üretim fişini (uretim_id dolu, iptal değil) ve yalnız üretim bir satış siparişine REZERVASYONLA
--   bağlıysa (uretim.rezervasyon_siparis_id) hesaplar; işlerse rez_sunucu_fis'e satır ve siparişin o ürünlerdeki HER stok rezervasyonuna
--   yon='kes' izi yazar (fark 0 olsa da).
--
-- FİŞ KİMLİĞİ: stk_fis.id = fiş numarası (fis_no_al: önek-YYAAGG-sıra). Başka fiş için yalnız aşağıdaki "hedef" satırındaki değeri değiştir.
-- KİŞİ ADI YOK: stk_fis.kullanici / olusturan, rez_tuketim_iz.kullanici, cari adları bilerek seçilmez.
--
-- BÖLÜMLER (sira):
--   1 FİŞ           — fiş başlığı (tür, üretim, sipariş no, iptal, proses, eski usul ad)
--   2 ÜRETİM        — üretim satırı ve rezervasyon bağı (rezervasyon_siparis_id)
--   3 SİPARİŞ       — bağlı satış siparişi (no, tip, durum); bağ yoksa sunucu hesabı bu fişte devreye GİRMEZ (beklenen)
--   4 SUNUCU        — rez_sunucu_fis kaydı (VAR / YOK)
--   5 HAREKET       — fişin stok satırları: malzeme çıkışı / ek malzeme çıkışı / artan iadesi / giriş; ürün, renk, ölçü, miktar
--   6 İZ            — rez_tuketim_iz satırları (bu fiş): rezervasyon, yön, artış, önce → sonra, geri alındı mı
--   7 REZERVASYON   — bağlı siparişin, fişte geçen ürünlerdeki stok rezervasyonları: miktar, tüketilen, kalan, bu fişin izi
--   8 AYNI ÜRETİM   — aynı üretimin diğer fişleri ve sunucu kaydı (önceki adımlar 210'dan önce mi sonra mı işlendi)
-- Alış rezervasyonları (siparis_kalemleri.rezervasyonlar JSON) bu sorgunun kapsamı DEĞİL.
-- Supabase SQL Editor kuralı: dolar işareti yok.
with hedef as (select 'ÜRT-261211001'::text fis_id),
f as (select x.* from public.stk_fis x join hedef on x.id = hedef.fis_id),
u as (select x.* from public.uretim x join f on x.id = f.uretim_id),
sp as (select x.* from public.siparisler x join u on x.id = u.rezervasyon_siparis_id),
h as (
  select x.id, x.urun_id, x.miktar, coalesce(x.iptal, false) iptal, x.ek ->> 'uretimFisAdi' fis_adi,
         coalesce(ur.ad, '(ürün ' || x.urun_id || ')') urun_ad, ur.birim, rn.ad renk_ad, ol.ad olcu_ad,
         v.renk_id, v.olcu_id,
         case when x.miktar < 0 and coalesce(x.ek ->> 'uretimFisAdi', '') like '%-EkMalzeme' then 'ek malzeme çıkışı'
              when x.miktar < 0 then 'malzeme çıkışı'
              when x.miktar > 0 and coalesce(x.ek ->> 'uretimFisAdi', '') like '%-İade' then 'artan iadesi'
              when x.miktar > 0 then 'giriş'
              else 'sıfır' end tur
    from public.stk_hareket x join f on x.fis_id = f.id
    left join public.stk_varyant v on v.id = x.varyant_id
    left join public.urunler ur on ur.id::text = x.urun_id
    left join public.stk_renk rn on rn.id = v.renk_id
    left join public.stk_olcu ol on ol.id = v.olcu_id),
iz as (select z.* from public.rez_tuketim_iz z join f on z.fis_id = f.id),
rz as (
  select s.* from public.stok_rezervasyonlari s join u on s.siparis_id = u.rezervasyon_siparis_id
   where s.urun_id in (select urun_id from h)
      or s.id in (select rez_id from iz)),
satir as (
  -- 0 HEDEF
  select 0 sira, 0 alt, 'HEDEF' bolum, 'fiş' kalem,
         (select fis_id from hedef) || case when exists (select 1 from f) then ' — bulundu' else ' — FİŞ YOK (kimliği denetle)' end deger
  -- 1 FİŞ
  union all select 1, 1, '1 FİŞ', 'tür · kaynak · tarih (UTC)', coalesce(f.tur, '—') || ' · ' || coalesce(f.kaynak, '—') || ' · ' || to_char(f.tarih at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') from f
  union all select 1, 2, '1 FİŞ', 'üretim kimliği · sipariş no', coalesce(f.uretim_id, '(boş — üretim fişi değil, sunucu hesaplamaz)') || ' · ' || coalesce(f.siparis_no, '—') from f
  union all select 1, 3, '1 FİŞ', 'iptal', case when coalesce(f.iptal, false) then 'İPTAL (' || coalesce(to_char(f.iptal_zamani at time zone 'UTC', 'YYYY-MM-DD HH24:MI'), '?') || ')' else 'hayır' end from f
  union all select 1, 4, '1 FİŞ', 'proses · eski usul ad · reçete işareti', coalesce(f.ek ->> 'proses', '—') || ' · ' || coalesce(f.ek ->> 'uretimFisAdi', '—') || ' · ' || coalesce(f.ek ->> 'receteTuketimi', '—') from f
  -- 2 ÜRETİM
  union all select 2, 1, '2 ÜRETİM', 'üretim', case when exists (select 1 from u) then 'VAR' else 'YOK' end
  union all select 2, 2, '2 ÜRETİM', 'sipariş no · model · adet · aşama', coalesce(u.siparis_no, '—') || ' · ' || coalesce(u.model, '—') || ' · ' || coalesce(u.adet::text, '—') || ' · ' || coalesce(u.asama, '—') from u
  union all select 2, 3, '2 ÜRETİM', 'rezervasyon bağı (rezervasyon_siparis_id)', coalesce(u.rezervasyon_siparis_id, '(boş — siparişe rezervasyonla bağlı değil; sunucu hesabı bu fişte devreye girmez)') from u
  -- 3 SİPARİŞ
  union all select 3, 1, '3 SİPARİŞ', 'bağlı sipariş', case when not exists (select 1 from u where rezervasyon_siparis_id is not null) then '(bağ yok)'
                                                            when exists (select 1 from sp) then 'VAR' else 'BAĞ VAR AMA SİPARİŞ YOK' end
  union all select 3, 2, '3 SİPARİŞ', 'no · tip · durum · tarih', coalesce(sp.siparis_no, '—') || ' · ' || coalesce(sp.tip, '—') || ' · ' || coalesce(sp.durum, '—') || ' · ' || coalesce(sp.tarih::text, '—') from sp
  -- 4 SUNUCU
  union all select 4, 1, '4 SUNUCU', 'rez_sunucu_fis',
         coalesce((select 'VAR · ' || to_char(r.zaman at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') || ' UTC' from public.rez_sunucu_fis r join f on r.fis_id = f.id),
                  'YOK' || case when not exists (select 1 from u where rezervasyon_siparis_id is not null) then ' (beklenen: rezervasyon bağı yok)' else ' (bağ var — incelenmeli)' end)
  -- 5 HAREKET
  union all select 5, row_number() over (order by h.tur, h.urun_ad, h.id)::int, '5 HAREKET',
         h.tur || ' · ' || h.urun_ad || coalesce(' · ' || h.renk_ad, '') || coalesce(' · ' || h.olcu_ad, '') || case when h.iptal then ' · İPTAL' else '' end,
         h.miktar::text || coalesce(' ' || h.birim, '') || ' · ' || coalesce(h.fis_adi, '—') || ' · ' || h.id from h
  union all select 5, 0, '5 HAREKET', 'satır sayısı (çıkış / ek / iade / giriş)',
         (select count(*) filter (where tur = 'malzeme çıkışı') || ' / ' || count(*) filter (where tur = 'ek malzeme çıkışı') || ' / '
               || count(*) filter (where tur = 'artan iadesi') || ' / ' || count(*) filter (where tur = 'giriş') from h)
  -- 6 İZ
  union all select 6, 0, '6 İZ', 'iz sayısı (geri alınmamış / geri alınmış)',
         (select count(*) filter (where not geri_alindi) || ' / ' || count(*) filter (where geri_alindi) from iz)
  union all select 6, row_number() over (order by iz.id)::int, '6 İZ',
         'rez ' || iz.rez_id || coalesce(' · ' || r.urun_ad, '') || coalesce(' · ' || r.renk, '') || coalesce(' · ' || r.beden, ''),
         iz.yon || ' · artış ' || iz.artis::text || ' · ' || coalesce(iz.once::text, '—') || ' → ' || coalesce(iz.sonra::text, '—')
           || case when iz.geri_alindi then ' · GERİ ALINDI' else '' end || ' · ' || to_char(iz.zaman at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') || ' UTC'
    from iz left join public.stok_rezervasyonlari r on r.id = iz.rez_id
  -- 7 REZERVASYON
  union all select 7, 0, '7 REZERVASYON', 'satır sayısı', (select count(*)::text from rz)
  union all select 7, row_number() over (order by rz.urun_ad, rz.tarih, rz.id)::int, '7 REZERVASYON',
         'rez ' || rz.id || ' · ' || coalesce(rz.urun_ad, rz.urun_id) || coalesce(' · ' || rz.renk, '') || coalesce(' · ' || rz.beden, ''),
         'miktar ' || coalesce(rz.miktar, 0)::text || ' · tüketilen ' || coalesce(rz.tuketilen, 0)::text
           || ' · kalan ' || greatest(coalesce(rz.miktar, 0) - coalesce(rz.tuketilen, 0), 0)::text || coalesce(' ' || rz.birim, '')
           || ' · bu fişin izi ' || coalesce((select sum(z.artis) filter (where not z.geri_alindi) from iz z where z.rez_id = rz.id)::text, 'yok')
    from rz
  -- 8 AYNI ÜRETİM
  union all select 8, row_number() over (order by x.tarih, x.id)::int, '8 AYNI ÜRETİM',
         x.id || ' · ' || coalesce(x.ek ->> 'proses', '—') || case when coalesce(x.iptal, false) then ' · İPTAL' else '' end,
         to_char(x.tarih at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') || ' UTC · sunucu kaydı '
           || coalesce((select 'VAR' from public.rez_sunucu_fis r where r.fis_id = x.id), 'YOK')
           || ' · iz ' || (select count(*) from public.rez_tuketim_iz z where z.fis_id = x.id and not z.geri_alindi)::text
    from public.stk_fis x join u on x.uretim_id = u.id
)
select bolum, kalem, deger, sira, alt from satir order by sira, alt;
