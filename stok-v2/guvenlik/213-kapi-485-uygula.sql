-- 213 KAPI 485 — sürüm kapısını (stk_ayar.min_istemci_surum) 1.744.293'ten 1.744.485'e çeker. Ayrı onayla; kullanıcı SQL Editor'de
-- çalıştırır. Sıra (167-YAYIN-SIRASI.md, test/inceleme/h1-h2-483/OKU.md): 485 yayında (#428, 0d299f0) → cihazlar 485 ya da kayıtlı devre
-- dışı kararı (212) → 207 → BU DOSYA → 207 (DUR / KARAR satırı kalmamalı) → 210 → 207 → 208 → 207 + 209.
--
-- NEDEN: 210 kurulum önkoşulu kapı ≥ 1.744.485 (485 altı istemci H1 / H2 / H3 hatalı farkı gönderir; 210 sunucu hesabı 485 istemcisiyle
-- sınandı). Kapı 485 olunca 485 altı istemci HİÇBİR yazma yapamaz: AT001 "Uygulama eski (…) — en az 1.744.485 gerekiyor; uygulamayı
-- yenileyin".
--
-- KAPIYA TAKILAN KAYIT KAYBOLMAZ (212): eşik altı cihazın yazması reddedilir, kayıt cihazın tarayıcısında bekleyen defterde "inceleme"
-- işaretli kalır, Kayıt Durumu'nda görünür; cihaz 485'e güncellenince kendiliğinden yeniden gönderilir (030 eskiSurumKapisiReddiMi).
-- Eski sürümdeki cihaz uygulamayı açınca surum.json'u okuyup 485'e geçer. Tarayıcı verileri TEMİZLENMEZ.
--
-- ÖNKOŞULLAR (hepsi sağlanmadan ÇALIŞTIRMAYIN):
--   1. surum.json 1.744.485 yayında (doğrulandı 11 Aralık: yayındaki dosya = 0d299f0'daki, sha256 6f4cbc1b…).
--   2. 211-485-gecis-cihaz-salt-okur.sql: her cihaz ya "TAMAM" ya da 212'de DEVRE DIŞI kararlı; kullanılan cihazların Kayıt Durumu boş.
--   3. 207-427-canli-on-kontrol-salt-okur.sql: "1 GÖVDE" satırlarında DUR yok (kapı satırı 1.744.293 → DUR beklenir, yalnız o).
-- Bu dosya mevcut kapının TAM OLARAK 1.744.293 olduğunu denetler; değilse HİÇBİR ŞEY yapmadan durur.
-- Kapı geri dönüşte İNDİRİLMEZ: geri dönüş 1.744.486 > 1.744.485 (AT001'e takılmaz). İndirmek ayrı karardır (en alttaki satır yorum).
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok, başka yerde dolar işareti yok.
do $$
declare
  v_kapi text;
  v_surum text;
begin
  select veri ->> 'surum' into v_surum from public.surum limit 1;
  select min_istemci_surum into v_kapi from public.stk_ayar where id = 'tekil' for update;
  if v_kapi is distinct from '1.744.293' then
    raise exception 'Kapı yükseltilmedi: mevcut kapı % (beklenen 1.744.293) — hiçbir şey değişmedi', coalesce(v_kapi, 'boş');
  end if;
  update public.stk_ayar set min_istemci_surum = '1.744.485' where id = 'tekil';
  raise notice 'Kapı 1.744.293 → 1.744.485. Bulut sürüm kaydı: % (surum.json ayrıca 1.744.485 olmalı)', coalesce(v_surum, 'yok');
end $$;
select id, min_istemci_surum from public.stk_ayar where id = 'tekil';
-- AYRI KARAR (geri dönüş adımı DEĞİL): update public.stk_ayar set min_istemci_surum = '1.744.293' where id = 'tekil';
