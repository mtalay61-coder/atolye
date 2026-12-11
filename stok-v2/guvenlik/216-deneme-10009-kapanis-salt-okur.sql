-- 216 — DENEME SİPARİŞİ SAT-1020 / ÜRETİM 10009 KAPANIŞ DURUMU, SALT OKUR (11 Aralık). Hiçbir şey YAZMAZ: tek SELECT, işlem / kilit /
-- işlev çağrısı yok. Her adımdan ÖNCE ve SONRA aynı dosya çalıştırılır; beklenen değerler 212 "Deneme 10009 kapanış planı" bölümünde.
-- Kullanıcı (11 Aralık): "Deneme siparişi ve 10009'a şimdilik dokunma. Olağan geri alma yoluyla kapatmak için önce/sonra kontrollerini ve
-- beklenen stok–rezervasyon bakiyelerini hazırla; onay gelmeden uygulama."
--
-- OLAĞAN YOL (ekrandan, sunucu işlevleriyle; bu dosya yalnız ölçer):
--   A  Üretim kartı · Kesim · "Teslimi geri al"     → fis_iptal_rez: ÜRT-261211002 ve 12 satırı iptal, iz tersine (210 rez_fis_iptal_tetik)
--   B  Üretim kartı · Kesim · "İş vermeyi iptal et" → is_verme_iptal: Kesim ataması kalkar (stok / rezervasyon değişmez)
--   C  Üretim kartı · "Üretimi sil"                  → uretim_plan_geri_al: üretim silinir, 28 rezervasyon silinir, kalem bağı boşalır
--   D  SAT-1020 · onay penceresinin önerdiği yol (sil ya da iptal) — ayrı karar
-- KİMLİKLER SABİT (215 / 214 çıktılarından): üretim silindikten sonra da ölçebilmek için ad yerine kimlikle aranır.
-- KİŞİ ADI YOK: kullanıcı / oluşturan / personel / cari adları bilerek seçilmez; cari hareketi yalnız sayı ve tutar.
--
-- BÖLÜMLER (sira):
--   0 HEDEF        — üç kimlik ve bulundu / yok
--   1 ÜRETİM       — var / yok, aşama, rezervasyon bağı
--   2 ATAMA        — üretimin atamaları: proses · verildi · teslim alındı (personel yok)
--   3 FİŞ          — ÜRT-261211002 iptal mi; üretimin bütün fişleri (geçerli / iptal sayısı); sunucu kaydı
--   4 İZ           — ÜRT-261211002 izleri: kes (geri alınmamış / geri alınmış), iptal izi sayısı
--   5 REZERVASYON  — SAT-1020'nin stok rezervasyonları: satır sayısı, toplam tüketilen; Kesim'in 9 satırı tek tek
--   6 STOK         — fişte geçen 9 varyant: şimdiki stok · bu fişin GEÇERLİ net etkisi · fiş geri alınınca beklenen stok
--   7 CARİ         — üretime bağlı cari hareketleri (işçilik vb.): geçerli / iptal sayısı ve tutar
--   8 SİPARİŞ      — SAT-1020: var / yok, durum, kalem sayısı, planlama bağı dolu kalem sayısı
--   9 BAĞ          — SAT-1020'ye rezervasyonla / siparişle bağlı geçerli stok hareketi ve alış rezervasyonu sayısı
-- Supabase SQL Editor kuralı: dolar işareti yok.
with hedef as (select 'uretim-mxjdgxhs-vosn'::text uretim_id, 'sip-mxjdb9il-x3l6'::text sip_id, 'ÜRT-261211002'::text fis_id),
u as (select x.* from public.uretim x join hedef on x.id = hedef.uretim_id),
sp as (select x.* from public.siparisler x join hedef on x.id = hedef.sip_id),
f as (select x.* from public.stk_fis x join hedef on x.id = hedef.fis_id),
uf as (select x.* from public.stk_fis x join hedef on x.uretim_id = hedef.uretim_id),
iz as (select z.* from public.rez_tuketim_iz z join hedef on z.fis_id = hedef.fis_id),
rz as (select s.* from public.stok_rezervasyonlari s join hedef on s.siparis_id = hedef.sip_id),
fh as (select x.* from public.stk_hareket x join hedef on x.fis_id = hedef.fis_id),
var as (
  select fh.varyant_id, min(fh.urun_id) urun_id,
         sum(fh.miktar) net_hepsi,
         coalesce(sum(fh.miktar) filter (where not coalesce(fh.iptal, false) and not coalesce(f.iptal, false)), 0) net_gecerli
    from fh cross join f group by fh.varyant_id),
st as (
  select var.*, coalesce(ss.miktar, 0) stok, coalesce(ur.ad, '(ürün ' || var.urun_id || ')') urun_ad, ur.birim,
         coalesce(ss.renk_ad, '—') renk_ad, coalesce(ss.olcu_ad, '—') olcu_ad
    from var left join public.stk_stok ss on ss.varyant_id = var.varyant_id
    left join public.urunler ur on ur.id::text = var.urun_id),
ch as (select x.* from public.car_hareket x join hedef on x.uretim_id = hedef.uretim_id),
satir as (
  -- 0 HEDEF
  select 0 sira, 0 alt, 'HEDEF' bolum, 'üretim · sipariş · fiş' kalem,
         (select uretim_id from hedef) || case when exists (select 1 from u) then ' VAR' else ' YOK' end || ' · '
           || (select sip_id from hedef) || case when exists (select 1 from sp) then ' VAR' else ' YOK' end || ' · '
           || (select fis_id from hedef) || case when exists (select 1 from f) then ' VAR' else ' YOK' end deger
  -- 1 ÜRETİM
  union all select 1, 1, '1 ÜRETİM', 'üretim', case when exists (select 1 from u) then 'VAR' else 'YOK (silinmiş)' end
  union all select 1, 2, '1 ÜRETİM', 'no · aşama · rezervasyon bağı',
         coalesce(u.siparis_no, '—') || ' · ' || coalesce(u.asama, '—') || ' · ' || coalesce(u.rezervasyon_siparis_id, '(boş)') from u
  -- 2 ATAMA
  union all select 2, 0, '2 ATAMA', 'atama sayısı', (select count(*) from public.uretim_atamalari a join hedef on a.uretim_id = hedef.uretim_id)::text
  union all select 2, row_number() over (order by a.proses, a.id)::int, '2 ATAMA', 'atama ' || a.id || ' · ' || coalesce(a.proses, '—'),
         'verildi ' || case when coalesce(a.verildi_mi, false) then 'evet' else 'hayır' end
           || ' · teslim alındı ' || case when coalesce(a.tamamlandi_mi, false) then 'evet' else 'hayır' end
           || ' · miktar ' || coalesce(a.miktar::text, '—')
    from public.uretim_atamalari a join hedef on a.uretim_id = hedef.uretim_id
  -- 3 FİŞ
  union all select 3, 1, '3 FİŞ', 'ÜRT-261211002',
         case when not exists (select 1 from f) then 'YOK'
              when coalesce((select iptal from f), false) then 'İPTAL (' || coalesce((select to_char(iptal_zamani at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') from f), '?') || ' UTC)'
              else 'GEÇERLİ' end
           || ' · satır ' || (select count(*) from fh)::text || ' (iptal işaretli ' || (select count(*) from fh where coalesce(iptal, false))::text || ')'
           || ' · sunucu kaydı ' || case when exists (select 1 from public.rez_sunucu_fis r join hedef on r.fis_id = hedef.fis_id) then 'VAR' else 'YOK' end
  union all select 3, 2, '3 FİŞ', 'üretimin bütün fişleri (geçerli / iptal)',
         (select count(*) from uf where not coalesce(iptal, false))::text || ' / ' || (select count(*) from uf where coalesce(iptal, false))::text
  -- 4 İZ
  union all select 4, 1, '4 İZ', 'kes izi (geri alınmamış / geri alınmış) · iptal izi',
         (select count(*) from iz where yon = 'kes' and not geri_alindi)::text || ' / ' || (select count(*) from iz where yon = 'kes' and geri_alindi)::text
           || ' · ' || (select count(*) from iz where yon = 'iptal')::text
  union all select 4, 2, '4 İZ', 'kes artış toplamı (geri alınmamış) · iptal artış toplamı',
         coalesce((select round(sum(artis), 6)::text from iz where yon = 'kes' and not geri_alindi), '0') || ' · '
           || coalesce((select round(sum(artis), 6)::text from iz where yon = 'iptal'), '0')
  -- 5 REZERVASYON
  union all select 5, 0, '5 REZERVASYON', 'satır sayısı · toplam tüketilen · tüketileni > 0 olan satır',
         (select count(*) from rz)::text || ' · ' || coalesce((select round(sum(coalesce(tuketilen, 0)), 6)::text from rz), '0')
           || ' · ' || (select count(*) from rz where coalesce(tuketilen, 0) > 0)::text
  union all select 5, row_number() over (order by s.urun_ad, s.renk, s.beden, s.id)::int, '5 REZERVASYON',
         'rez ' || s.id || ' · ' || coalesce(s.urun_ad, '—') || ' · ' || coalesce(s.renk, '—') || ' · ' || coalesce(s.beden, '—'),
         'miktar ' || coalesce(s.miktar, 0)::text || ' · tüketilen ' || coalesce(s.tuketilen, 0)::text || ' · kalan '
           || (coalesce(s.miktar, 0) - coalesce(s.tuketilen, 0))::text
    from rz s where s.id in (select rez_id from iz)
  -- 6 STOK
  union all select 6, 0, '6 STOK', 'varyant sayısı (fişte geçen)', (select count(*) from st)::text
  union all select 6, row_number() over (order by st.urun_ad, st.renk_ad, st.olcu_ad)::int, '6 STOK',
         st.urun_ad || ' · ' || st.renk_ad || ' · ' || st.olcu_ad || ' (' || coalesce(st.birim, '?') || ')',
         'stok ' || round(st.stok, 6)::text || ' · fişin geçerli net etkisi ' || round(st.net_gecerli, 6)::text
           || ' · fiş geri alınınca beklenen ' || round(st.stok - st.net_gecerli, 6)::text
           || ' · fişin toplam net etkisi (iptal dahil) ' || round(st.net_hepsi, 6)::text
    from st
  -- 7 CARİ
  union all select 7, 1, '7 CARİ', 'üretime bağlı cari hareketi (geçerli / iptal) · geçerli tutar',
         (select count(*) from ch where not coalesce(iptal, false))::text || ' / ' || (select count(*) from ch where coalesce(iptal, false))::text
           || ' · ' || coalesce((select round(sum(tutar), 2)::text from ch where not coalesce(iptal, false)), '0')
  -- 8 SİPARİŞ
  union all select 8, 1, '8 SİPARİŞ', 'SAT-1020', case when exists (select 1 from sp) then 'VAR' else 'YOK (silinmiş)' end
  union all select 8, 2, '8 SİPARİŞ', 'no · tip · durum', coalesce(sp.siparis_no, '—') || ' · ' || coalesce(sp.tip, '—') || ' · ' || coalesce(sp.durum, '—') from sp
  union all select 8, 3, '8 SİPARİŞ', 'kalem sayısı · planlama bağı dolu kalem · toplam miktar',
         (select count(*) from public.siparis_kalemleri k join hedef on k.siparis_id = hedef.sip_id)::text || ' · '
           || (select count(*) from public.siparis_kalemleri k join hedef on k.siparis_id = hedef.sip_id
                where k.planlama is not null and k.planlama::text not in ('null', '{}', '""'))::text || ' · '
           || coalesce((select sum(k.miktar)::text from public.siparis_kalemleri k join hedef on k.siparis_id = hedef.sip_id), '0')
  -- 9 BAĞ
  union all select 9, 1, '9 BAĞ', 'SAT-1020 bağlı geçerli stok hareketi (rezervasyon bağı / sipariş bağı)',
         (select count(*) from public.stk_hareket h join hedef on h.rezervasyon_siparis_id = hedef.sip_id
           left join public.stk_fis x on x.id = h.fis_id where not coalesce(h.iptal, false) and not coalesce(x.iptal, false))::text || ' / '
           || (select count(*) from public.stk_hareket h join hedef on h.siparis_id = hedef.sip_id
           left join public.stk_fis x on x.id = h.fis_id where not coalesce(h.iptal, false) and not coalesce(x.iptal, false))::text
  union all select 9, 2, '9 BAĞ', 'SAT-1020 için alış rezervasyonu olan alış kalemi',
         (select count(*) from public.siparis_kalemleri k join public.siparisler a on a.id = k.siparis_id cross join hedef
           where a.tip = 'Alış' and jsonb_typeof(k.rezervasyonlar) = 'array'
             and exists (select 1 from jsonb_array_elements(k.rezervasyonlar) re where re ->> 'siparisId' = hedef.sip_id))::text
)
select bolum, kalem, deger, sira, alt from satir order by sira, alt;
