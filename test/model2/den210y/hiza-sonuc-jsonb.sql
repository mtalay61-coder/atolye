-- ŞEMA HİZALAMA (seçim): eski-tablolar.sql taklidinde uretim_atamalari.sonuc text; canlıda jsonb (196 canlıda bu sütunu jsonb
-- olarak birleştiren işlevle kuruldu — UNION text/jsonb eşleşmez). Canlı dökümü depoda yok; yalnız bu tür farkı kapatılır.
alter table public.uretim_atamalari alter column sonuc type jsonb using nullif(sonuc, '')::jsonb;
