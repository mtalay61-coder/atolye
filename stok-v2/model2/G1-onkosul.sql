-- G-1 ÖNKOŞUL DENETİMİ (221 §6) — SALT OKUR. Hiçbir şey yazmaz; canlıda da yalnız okur (kullanıcı çalıştırır).
-- Soru: D1'e geçmeden önce rezervasyonu dolu, henüz tam karşılanmamış ESKİ alış kalemi var mı? Varsa geçiş "GEÇMEZ": her satırın yolu
-- (D0'da kapatma ya da yeni modelde karşılığının açılışı) kayda geçmeden kesim yapılmaz.
-- Varsayım (yazılı): "tam karşılanmış" = karsilanan >= miktar. Sipariş durum metni YORUMLANMAZ (yalnız gösterilir); bu yüzden iptal
-- edilmiş ama karşılanmamış kalemler de listelenir — kullanıcı tek tek karar verir.
-- Kişi / cari adı seçilmez; yalnız kimlik, sipariş no, miktarlar.
select case when count(*) = 0 then 'GEÇER' else 'GEÇMEZ' end as g1_sonuc, count(*) as satir_sayisi
from public.siparis_kalemleri k
join public.siparisler s on s.id = k.siparis_id
where s.tip = 'Alış'
  and jsonb_typeof(k.rezervasyonlar) = 'array' and jsonb_array_length(k.rezervasyonlar) > 0
  and coalesce(k.karsilanan, 0) < k.miktar;

select s.siparis_no, s.durum, k.id as kalem_id, k.urun_id, k.miktar, k.karsilanan, jsonb_array_length(k.rezervasyonlar) as rezervasyon_sayisi
from public.siparis_kalemleri k
join public.siparisler s on s.id = k.siparis_id
where s.tip = 'Alış'
  and jsonb_typeof(k.rezervasyonlar) = 'array' and jsonb_array_length(k.rezervasyonlar) > 0
  and coalesce(k.karsilanan, 0) < k.miktar
order by s.siparis_no, k.id;
