-- ŞEMA HİZALAMA (seçim): test/ekran/sema-tamamla.sql taklidinde uretim.ambalaj text; eski den210 (canlı şema dökümünden) jsonb idi —
-- model 2 M3 (`stk2_recete_ihtiyac`: jsonb_typeof(ambalaj)) o tabanda çalıştı, text'te "jsonb_typeof(text) yok" ile düşer.
-- Yalnız bu sütunun türü; değer jsonb'ye çevrilemiyorsa (bozuk metin) kurulum durur.
alter table public.uretim alter column ambalaj type jsonb using nullif(ambalaj, '')::jsonb;
