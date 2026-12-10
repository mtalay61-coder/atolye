-- 199 ÜRETİM SİLME KORUMASI — DOĞRULA (SALT OKUR; 10 Aralık, birleşik son aday 1.744.467 geçiş planı).
-- NEDEN: Kullanıcı (10 Aralık): "199 kurulup doğrulanana kadar üretim silinmemesi koşulunu geçiş planında koru." 199'u SQL Editor'de
-- çalıştırmak tek başına yetmez: dosyanın doğru hâlinin kurulduğu, tetikleyicilerin doğru tablolara bağlı ve ETKİN olduğu, eski / elle
-- değiştirilmiş bir gövdenin kalmadığı görülmeli. Bu sorgu yalnız katalog okur (pg_proc, pg_trigger, pg_class); hiçbir şey yazmaz,
-- hiçbir üretimi silmeyi DENEMEZ (silme davranışı yerelde ölçüldü: claude-199-sunucu.js, claude-199-ekran.js).
-- Beklenen gövde özetleri `199-uretim-silme-koruma-uygula.sql` sha256 126cf530…ad07 hâlinden, yerel PostgreSQL'e kurularak alındı
-- (md5(prosrc), satır sonundaki \r temizlenerek: SQL Editor CRLF gönderirse de aynı çıksın).
-- SONUÇ: son satır "199 DOĞRULANDI" = evet ise bütün kontroller TAMAM. Tek satır bile EKSİK / FARKLI ise "hayır" — o durumda gerçek
-- firmada üretim SİLİNMEZ (geçiş planı), sebep düzeltilip sorgu yeniden çalıştırılır.
-- Supabase SQL Editor kuralı: bu dosyada gövde yok.
with beklenen_islev(ad, md5_govde, guvenlik_tanimli) as (values
  ('uretim_hareketli_silme_koru', 'a46a39ff37eea37abf8a97d0fce022bb', true),
  ('uretim_iptal_isaretle',       'a2fa55e77a01130b5fdc6a7ea5d0bef4', false)
), islev as (
  select b.ad, b.md5_govde as beklenen,
         (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = b.ad and p.pronargs = 0) as bulunan,
         b.guvenlik_tanimli,
         (select p.prosecdef from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = b.ad and p.pronargs = 0) as secdef
    from beklenen_islev b
), beklenen_tetik(tablo, ad, islev, arg) as (values
  ('uretim',      'a_uretim_hareketli_silme_koru', 'uretim_hareketli_silme_koru', ''),
  ('stk_fis',     'uretim_iptal_isaret',           'uretim_iptal_isaretle',       'F'),
  ('stk_hareket', 'uretim_iptal_isaret',           'uretim_iptal_isaretle',       'S'),
  ('car_hareket', 'uretim_iptal_isaret',           'uretim_iptal_isaretle',       'C'),
  ('uretim',      'uretim_silme_koru',             'uretim_silme_koru',           '')   -- 12 (199'un önkoşulu)
), tetik as (
  select b.*, t.tgenabled, p.proname as bagli_islev, pg_get_triggerdef(t.oid) as tanim
    from beklenen_tetik b
    left join pg_class c on c.relname = b.tablo and c.relnamespace = 'public'::regnamespace
    left join pg_trigger t on t.tgrelid = c.oid and t.tgname = b.ad and not t.tgisinternal
    left join pg_proc p on p.oid = t.tgfoid
), satirlar as (
  select 1 as sira, 'işlev ' || ad as kontrol, beklenen, coalesce(bulunan, '(yok)') as bulunan,
         case when bulunan is null then 'EKSİK' when bulunan <> beklenen or secdef <> guvenlik_tanimli then 'FARKLI' else 'TAMAM' end as sonuc
    from islev
  union all
  select 2, 'tetikleyici ' || tablo || '.' || ad,
         'etkin, ' || islev || '(' || arg || ')' ||
           case when ad = 'a_uretim_hareketli_silme_koru' then ', BEFORE DELETE' when ad = 'uretim_iptal_isaret' then ', AFTER UPDATE OF iptal' else '' end,
         coalesce(case tgenabled when 'O' then 'etkin' when 'D' then 'KAPALI' else tgenabled::text end || ', ' || bagli_islev, '(yok)'),
         case when tgenabled is null then 'EKSİK'
              when tgenabled <> 'O' or bagli_islev <> islev
                or (arg <> '' and tanim not like '%' || islev || '(''' || arg || ''')%')
                or (ad = 'a_uretim_hareketli_silme_koru' and tanim not like '%BEFORE DELETE%')
                or (ad = 'uretim_iptal_isaret' and tanim not like '%AFTER UPDATE OF iptal%') then 'FARKLI'
              else 'TAMAM' end
    from tetik
)
select kontrol, beklenen, bulunan, sonuc from satirlar
union all
select '199 DOĞRULANDI', 'evet', case when bool_and(sonuc = 'TAMAM') then 'evet' else 'hayır' end,
       case when bool_and(sonuc = 'TAMAM') then 'TAMAM' else 'EKSİK / FARKLI var — üretim silinmez' end
  from satirlar;
