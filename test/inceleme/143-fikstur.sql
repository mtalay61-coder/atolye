-- 143 taramasının yerel sınaması için ek kurgu (b12_kr083 kopyası üzerine; CANLIDA ÇALIŞTIRILMAZ).
-- İki ek ürün (izinli listeleri farklı) + üç kalemli açık sipariş: KUTU ortak ND, PELUR tek kalem ND, KOLİ [Kahve] ∩ [Tanca] = boş.
-- Biçim çeşitleri: sipariş {kutusuz}, kalem {renk, urunId}, kalem surum 2.
insert into urunler (id, ad, kategori, recete)
select 'ekr-bot2', 'Ekran Bot 2', 'Mamul', jsonb_build_array(
   (recete->0) || '{"ambalajSecenekleri": ["Tanca", "New Diamond"]}',
   (recete->2) || '{"ambalajSecenekleri": ["Kahve"]}') from urunler where id = 'ekr-bot';
insert into urunler (id, ad, kategori, recete)
select 'ekr-bot3', 'Ekran Bot 3', 'Mamul', jsonb_build_array((recete->2) || '{"ambalajSecenekleri": ["Tanca"]}') from urunler where id = 'ekr-bot';
insert into siparisler (id, siparis_no, tip, durum, ambalaj) values ('sp-143', 'SAT-143', 'satis', 'Bekliyor', '{"kutusuz": true}');
insert into siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, ambalaj, ek) values
 ('k143-1', 'sp-143', 'ekr-bot',  'Ekran Bot',   'Siyah', '40', 1, '{"renk": "Tanca", "urunId": "h-kutu"}', '{"renkId": "r-siyah"}'),
 ('k143-2', 'sp-143', 'ekr-bot2', 'Ekran Bot 2', 'Siyah', '40', 1, null, '{"renkId": "r-siyah"}'),
 ('k143-3', 'sp-143', 'ekr-bot3', 'Ekran Bot 3', 'Siyah', '40', 1, '{"surum": 2, "secimler": {}}', '{"renkId": "r-siyah"}');
-- Sürüm 2 (çelişki listesi): ekr-bot2'nin KOLİ satırı açıkça sabit; PELUR kartı işaretli + ekr-bot3'e açık sabit PELUR satırı.
-- Beklenen: KOLİ/ekr-bot2 → ADAY (kart işaretsiz), PELUR/ekr-bot3 → ÇELİŞKİ (kart işaretli). Kart işareti yalnız bu kopya veritabanında.
update urunler set recete = jsonb_set(recete, '{1,ambalajDegisken}', 'false') where id = 'ekr-bot2';
update urunler set ek = coalesce(ek, '{}'::jsonb) || '{"siparisteDegisen": true}' where id = 'h-pelur';
update urunler set recete = recete || jsonb_build_array((select recete->1 from urunler where id = 'ekr-bot') || '{"id": "pelur-sabit", "ambalajDegisken": false}') where id = 'ekr-bot3';
