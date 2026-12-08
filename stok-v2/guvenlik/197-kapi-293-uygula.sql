-- 197 KAPI 293 — sürüm kapısını (stk_ayar.min_istemci_surum) 1.744.283'ten 1.744.293'e çeker. 197 §2 adım 4: NORMAL KULLANIMA DÖNMEDEN
-- ÖNCE ZORUNLU (8 Aralık, inceleme #408); ayrı onayla, kullanıcı SQL Editor'de çalıştırır.
--
-- NEDEN: kapı 283'te kaldıkça 283'teki (ya da daha eski) bir cihaz iş vermeyi eski İKİ İSTEKLİ yolla iptal etmeyi sürdürür — I3 kusuru,
-- yarım kayıt riski ve 196 korumasının (KR156, istek defteri) dışında kalma o cihazda sürer. Kapı 293 olunca 293 altı istemci HİÇBİR
-- yazma yapamaz: AT001 "Uygulama eski (…) — en az 1.744.293 gerekiyor; uygulamayı yenileyin" (yerelde ölçüldü: 283 teslim geri alma →
-- AT001, sunucuda hiçbir şey değişmedi; 293 istemcisi kapı 293'te KP / KPT / N3 / N9'u olağan tamamladı).
--
-- ÖNKOŞULLAR (hepsi sağlanmadan ÇALIŞTIRMAYIN):
--   1. 196 (KR157'li, 8 Aralık hâli) kurulu — bu dosya denetler, değilse HİÇBİR ŞEY yapmadan durur. surum.json 1.744.293 — dosya bunu
--      okuyamaz (bulut sürüm kaydını yalnız bildirir); yayın ve cihazların geçişi önceden doğrulanır (madde 2–3).
--   2. 181-yayin-oncesi-cihaz-kapi-salt-okur.sql eşik 1.744.293: yazan hiçbir cihaz EŞİK ALTI değil (cihaz kimliğiyle; 7 gün asgari pencere).
--   3. Kullanılacak HER cihazda (telefon, tablet, bilgisayar) uygulama 293'te açılmış ve "Kayıt Durumu"nda bekleyen ya da incelemede
--      kayıt YOK. Neden: 283'te bekleyen bir kayıt kapı yükseldikten sonra gönderilemez (AT001); cihaz 293'e geçince yeniden denenir, ama
--      ancak kayıt cihazda durduğu sürece — o yüzden önce boşaltılır, kapı sonra.
-- Kapı geri dönüşte İNDİRİLMEZ: geri dönüş 1.744.294 > 1.744.293 (AT001'e takılmaz). İndirmek ayrı karardır (aşağıdaki satır yorum).
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok, başka yerde dolar işareti yok.
do $$
declare
  v_kapi text;
  v_surum text;
begin
  if to_regprocedure('public.is_verme_iptal(jsonb)') is null then
    raise exception 'Kapı yükseltilmedi: 196 (is_verme_iptal) kurulu değil — hiçbir şey değişmedi';
  end if;
  if position('KR157' in pg_get_functiondef('public.is_verme_iptal(jsonb)'::regprocedure)) = 0 then
    raise exception 'Kapı yükseltilmedi: kurulu 196 eski hâl (yeniden gönderimde yetki denetimi yok) — önce güncel 196-is-verme-iptal-uygula.sql; hiçbir şey değişmedi';
  end if;
  select veri ->> 'surum' into v_surum from public.surum limit 1;
  select min_istemci_surum into v_kapi from public.stk_ayar where id = 'tekil' for update;
  if v_kapi is distinct from '1.744.283' then
    raise exception 'Kapı yükseltilmedi: mevcut kapı % (beklenen 1.744.283) — hiçbir şey değişmedi', coalesce(v_kapi, 'boş');
  end if;
  update public.stk_ayar set min_istemci_surum = '1.744.293' where id = 'tekil';
  raise notice 'Kapı 1.744.283 → 1.744.293. Bulut sürüm kaydı: % (surum.json ayrıca 1.744.293 olmalı)', coalesce(v_surum, 'yok');
end $$;
select id, min_istemci_surum from public.stk_ayar where id = 'tekil';
-- AYRI KARAR (geri dönüş adımı DEĞİL): update public.stk_ayar set min_istemci_surum = '1.744.283' where id = 'tekil';
