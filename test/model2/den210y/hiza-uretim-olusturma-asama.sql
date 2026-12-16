-- ŞEMA HİZALAMA (seçim): eski den210 (canlı şema dökümünden) ile yerel taklit arasındaki iki uretim farkı — ikisi de model 2
-- sınamalarının eski den210'da GEÇMİŞ olmasından çıkarılır (döküm depoda yok):
--  · uretim.olusturma timestamptz (M3 `stk2_uretim_baslat` u.olusturma'yı dönem başlangıcıyla — timestamptz — karşılaştırır;
--    varsayılan now(): projedeki öteki olusturma sütunlarıyla aynı);
--  · uretim.asama varsayılanı 'Planlandı' (a3-sinama.js fikstürü uretim'i aşamasız ekler ve M3 'Planlandı' ister).
alter table public.uretim add column if not exists olusturma timestamptz default now();
alter table public.uretim alter column asama set default 'Planlandı';
