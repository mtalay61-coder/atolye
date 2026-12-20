-- M21 GERİ ALMA (21 Aralık 2026) — kasa_hesap_sil ve kas_hesap kapatma kapısı kaldırılır. İdempotent. Veri silmez / değiştirmez:
--   M21'in yazdığı çöp kayıtları ve niyetler M14'ün olağan kayıtlarıdır; yerinde kalır.
-- DİKKAT: geri alma sonrası 976 istemcisinin iki ayrı yazmalı hesap silmesi yeniden çöpsüz kapanma üretebilir (249 §16.27 olayı).
--   977 istemcisi kasa_hesap_sil yoksa (404 / PGRST202) silmeyi YAPMAZ.
-- İŞLEM DENETİMİ YOK. Tek başına: psql -1 -v ON_ERROR_STOP=1 -f M21-kasa-sil-tek-islem-geri-al.sql
drop trigger if exists m21_kasa_kapat_kapisi on public.kas_hesap;
drop function if exists public.kasa_hesap_sil(jsonb);
drop function if exists public.m21_kasa_kapat_kapisi();
drop function if exists public.m21__hata(text, text);
