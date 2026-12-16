-- BİRLEŞİK ŞABLONUN SINAMA VERİSİ EKİ (17 Aralık, 241 YÖ-2) — YALNIZ SINAMA ŞABLONU (tk_birlesik_*), temiz kuruluma GİRMEZ.
-- A1 takımının eski yol yükleri (test/model2/eski-yol-yuk.json "grup" / "odeme") kasa hareketini K1 hesabına yazar. Eski şablon (den210)
-- bu hesabı canlıya hizalı taban verisinden (test/sb/tohum-veri.sql: K1 «Merkez Kasa», TRY) alıyordu; temiz zincirde kasa hesabı yoktur
-- (kullanıcı açar). Hesap yokken S-3/0 KR010 ("kasa/banka hesabı yok veya kapalı (K1)") alıyor, S-3/2, /4, /5 zincirleme düşüyordu.
-- Aynı satır, aynı değerlerle (sahip alanı sınama hesabı).
insert into public.kas_hesap (id, tur, sira, veri, aktif, olusturan)
values ('K1', 'kasa', 1, '{"ad": "Merkez Kasa", "paraBirimi": "TRY"}'::jsonb, true, 'tk-yonetici@atolye.local')
on conflict (id) do nothing;
