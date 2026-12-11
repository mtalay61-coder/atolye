-- 207 · #427 (485 / 486 + 205 / 206) CANLI ÖN KONTROLÜ — SALT OKUR, TEK SORGU (11 Aralık 2026). Kullanıcı: "Canlı için gerekli salt okur ön
-- kontrolleri tek dosyada topla." Yerine geçtiği / topladığı: 203 (rez_tuketim_uygula parmak izi), 181'in cihaz bölümü (eşik 1.744.485),
-- 206 kurulumunun beklediği gövdeler / ayar / tetikleyiciler, KR161 / KR162'ye takılacak siparişler, geçişte işlenmeyecek eski fişler.
--
-- NE YAPMAZ: TEK SELECT — hiçbir tablo, işlev, ayar DEĞİŞMEZ; geçmiş kayıt düzeltilmez. Supabase SQL Editor'e yapıştırıp bir kez çalıştırın.
-- Adres çubuğundaki `/project/<ref>` 171 / 181 ile aynı proje olmalı; "0 PROJE" satırı 181'in "0 PROJE" satırıyla aynı kimliği vermeli.
--
-- SONUÇ SÜTUNU: TAMAM = beklenen · DUR = kurulum / kapı yükseltme yapılmaz, sonuç bildirilir · BİLGİ = karar için ölçüm (kendiliğinden dur
-- değil) · KARAR = kullanıcının vereceği karar gerekir. Gövde parmak izi iki biçimde: `md5_ham` = md5(prosrc) — 206 / 205 dosyalarının
-- denetimi BUNU kullanır; `md5_crsiz` = satır sonundaki CR atılmış (proje kuralı; editörden yapıştırılan gövdede CR olabilir). Ham değer
-- beklenenden farklı ama CR'siz değer aynıysa gövde aynıdır, yalnız satır sonları farklıdır — 206 dosyası yine DURUR (kendi denetimi ham);
-- bu durumda sonucu gönderin, dosya CR'siz karşılaştırmaya çevrilmeden kurulmaz.
-- "Yerel" beklenenler: canlıya hizalı yerel kopya den467'nin değerleri (206'nın bütün sınamaları bu gövdelerle yapıldı). Farklıysa sınamalar
-- canlı gövdeyi temsil etmeyebilir — DUR.
--
-- SIRA (167-YAYIN-SIRASI.md satır 12 ve test/inceleme/h1-h2-483/OKU.md "Kurulum sırası"): bu dosya → 485 yayını → cihazlar 485+ (bu dosya
-- yeniden, "5 CİHAZ") → min_istemci_surum = 1.744.485 → bu dosya yeniden ("3 AYAR" TAMAM olmalı) → 206 uygula → bu dosya yeniden ("1 GÖVDE"
-- 206 değerleri, "2 206 NESNESİ" VAR). Her adım ayrı onay.
-- 208 (11 Aralık, kilit sırası; 206'dan bağımsız, önce ya da sonra): 208 uygula → bu dosya yeniden ("1 GÖVDE" satırları fis_iptal_toplu,
-- uretim_plan_geri_al, uretim_sil, fis_iptal, fis_bag_coz "sonra" değerinde). 208'in kendi denetimi CR'SİZ md5 kullanır — canlıdaki CR'li
-- gövdeler kurulumu durdurmaz. 208 geri alındıysa aynı satırlar yine "önce" değerinde TAMAM (CR farkı).
with ayar as (select '1.744.485'::text esik, interval '30 days' pencere),
fn as (
  select p.proname ad, md5(p.prosrc) ham, md5(replace(p.prosrc, chr(13), '')) crsiz
    from pg_proc p where p.pronamespace = 'public'::regnamespace
),
bek(ad, beklenen_once, beklenen_sonra, guard, aciklama, sira) as (values
  ('rez_tuketim_uygula', '4b1d80621b5982f4f9a4f5df90013271 (178) | 8f98a96fb8ee0539c263a2472d2efd51 (205)', '071ddb5543752a9026909d05ea24baa9 (206)', true, '206 denetimi: ham md5 bu değerlerden biri olmalı', 1),
  ('fis_kes_rez',        'ef764b01263487d95e6e9bd494b8b2cd (178)', '9d71a7a9f9b7f7f2906f8e13ebc93ed8 (206)', true, '206 denetimi', 2),
  ('rez_fis_iptal_tetik','f7e2edd55b159602292fe6b91f8b410d (178)', 'fb39c643d8fc466f41580be551a22f2e (206)', true, '206 denetimi', 3),
  ('fis_iptal_rez',      'a35d2794c78c1b562b3840baf1ab6ce2 (178)', '5decbaba07943dde802494825e4d7ec7 (206)', true, '206 denetimi; 485 istemcisinin iptal yolu', 4),
  ('fis_iptal_toplu',    '926db5f07e59a9cea6261e11eba02315 (CR''siz; yerel, B4 dosya 41)', '0f7262e707329d3e40552cb9c3db6f84 (208)', false, '206 dokunmaz; fis_iptal_rez bunu çağırır · 208: üretim kilidi fişten önce', 5),
  ('b4_teslim_denetle',  '651dda83e5328bba55672c2639bafa83 (CR''siz; yerel)', 'değişmez', false, 'teslimin kilit sırası (üretim → atama) buna dayanır', 6),
  ('fis_kes',            '7d5732a2d8cb50d28d1178c85df6533e (CR''siz; yerel)', 'değişmez', false, 'sade teslim yolu; 206 tetikleyicisi bunun fişini hesaplar', 7),
  ('rez_tuketim_tamamla','ad15d5995dc48967e625046819b5510f (yerel)', 'değişmez', false, 'fişten sonra rezervasyon yazan yol (çift etki ölçümü bu gövdeyle)', 8),
  ('rez_tuketilen_koru', '1e9655b716b698475c1453e47ca2757b (yerel)', 'değişmez', false, 'REST tuketilen yazmasını yok sayar (178)', 9),
  ('degisiklik_bump',    '7d12cec999c92329d906fd27fdfac031 (yerel)', 'değişmez', false, 'ortak sayaç satırı: yazıcıları sıralar (kayıp güncelleme ölçümü buna dayanır)', 10),
  ('rez_satirlari',      '91272285d542e20625ac406c4b80d137 (yerel)', 'değişmez', false, '178 yardımcı işlevi', 11),
  ('uretim_plan_geri_al','fc6682ef4fc1f152359b50e6a22b1857 (yerel; 174 + 199)', 'ba347e5fc882b8c060446a56259113d9 (208)', false, 'önce: rezervasyonu üretimden ÖNCE kilitler (K1 dar pencere, INCELEME-PAKETI §4b) · 208: üretim → rezervasyon (§4d)', 12),
  ('uretim_sil',         'f4944ad29c228907ce9f4add44d07fea (yerel; 199)', '28854064e69a08ec93f293250dbcbba7 (208)', false, 'önce: kalem → fiş → üretim · 208: kalem → üretim → fiş (§4d)', 13),
  ('rez_sunucu_kilit',   '(yok — 206 ile gelir)', 'a4a93f3cec79f0e0518ba0b30e75b479 (206)', false, '206 erken rezervasyon kilidi (K1); kurulumdan önce satır boş', 14),
  ('fis_iptal',          'eced3aba9d69309ad0712280744e4d13 (CR''siz; yerel, B4 dosya 41)', '2aa4db5726d2173a196d7118c7f55c01 (208)', false, 'istemci tek fiş geri alma · önce: fiş → üretim · 208: üretim → fiş (§4d)', 15),
  ('fis_bag_coz',        '2dc15b16292bd157c1924279359c3027 (CR''siz; yerel)', 'e275a6565780201360dbeb5e5e449405 (208)', false, 'sipariş iptali · önce: fiş → üretim · 208: üretim → fiş (§4d)', 16)
),
g as (
  select k.ayrinti ->> 'cihaz' cihaz, k.kullanici_ad, k.zaman, k.ayrinti ->> 'surum' surum, k.ayrinti ->> 'cihazTarifi' tarif
    from public.gunluk k, ayar a where k.zaman > now() - a.pencere
),
cihaz as (
  select g.cihaz, string_agg(distinct coalesce(nullif(g.kullanici_ad, ''), '(girişsiz)'), ', ') kullanicilar,
         (array_agg(g.surum order by g.zaman desc))[1] son_surum, (array_agg(g.tarif order by g.zaman desc))[1] tarif, max(g.zaman) son
    from g where nullif(g.cihaz, '') is not null group by g.cihaz
),
eski_cihaz as (
  select c.* from cihaz c, ayar a
   where coalesce(c.son_surum, '') !~ '\A[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\Z'
      or string_to_array(c.son_surum, '.')::int[] < string_to_array(a.esik, '.')::int[]
),
-- KR161 adayı: satış siparişinde bir ürünün hem STOK rezervasyonu hem de bir ALIŞ siparişi kaleminde o siparişe ayrılmış payı var.
kr161 as (
  select distinct s.id sid, s.siparis_no, r.urun_id, coalesce(r.urun_ad, r.urun_id) urun_ad
    from public.stok_rezervasyonlari r join public.siparisler s on s.id::text = r.siparis_id
   where coalesce(r.miktar, 0) > 0
     and exists (select 1 from public.siparis_kalemleri k join public.siparisler a on a.id = k.siparis_id
                  where a.tip = 'Alış' and k.urun_id::text = r.urun_id and jsonb_typeof(k.rezervasyonlar) = 'array'
                    and exists (select 1 from jsonb_array_elements(k.rezervasyonlar) re where re ->> 'siparisId' = r.siparis_id))
),
-- KR162 adayı (aşağıdaki açıklama).
kr162 as (
  -- 206 `rez_sunucu_hesap` KR162 koşulunun AYNISI (11 Aralık düzeltmesi; ilk sürüm yalnız hareketin boş kimliğine bakıyordu): siparişin
  -- üretim hareketi başına, ona uyan rezervasyon anahtarı sayısı — boş kimlik (harekette YA DA rezervasyonda) joker. > 1 ise o siparişte o
  -- üründe iadeli teslim reddedilir.
  select x.sid, x.siparis_no, x.urun_id, max(x.anahtar) anahtar
    from (select s.id::text sid, s.siparis_no, h.urun_id,
                 (select count(distinct (r.renk_id, r.olcu_id)) from public.stok_rezervasyonlari r
                   where r.siparis_id = s.id::text and r.urun_id = h.urun_id
                     and (r.renk_id is null or v.renk_id is null or v.renk_id = r.renk_id)
                     and (r.olcu_id is null or v.olcu_id is null or v.olcu_id = r.olcu_id)) anahtar
            from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id join public.uretim u on u.id::text = h.uretim_id
            join public.siparisler s on s.id::text = u.rezervasyon_siparis_id::text
            left join public.stk_varyant v on v.id = h.varyant_id
           where f.uretim_id is not null and not coalesce(f.iptal, false) and not coalesce(h.iptal, false)) x
   where x.anahtar > 1
   group by x.sid, x.siparis_no, x.urun_id
),
-- Geçiş: siparişe bağlı açık (tamamlanmamış) üretimin, rezervasyon izi OLMAYAN geçerli üretim fişleri. 206 bunları yeniden hesaplamaz;
-- sonraki fiş rezFisler ile getirirse sırayla hesaplanır (G1 düzeltmesi, 11 Aralık).
gecis as (
  select f.id, f.uretim_id from public.stk_fis f join public.uretim u on u.id::text = f.uretim_id
   where f.uretim_id is not null and not coalesce(f.iptal, false) and nullif(btrim(coalesce(u.rezervasyon_siparis_id::text, '')), '') is not null
     and coalesce(u.asama, '') not in ('Tamamlandı', 'İptal')
     and not exists (select 1 from public.rez_tuketim_iz z where z.fis_id = f.id and z.yon = 'kes')
)
-- ── 0 PROJE ──
select '0 PROJE' bolum, 'SAT-1013 siparişi' kontrol, coalesce((select s.id::text || ' · ' || s.durum from public.siparisler s where s.siparis_no = 'SAT-1013' limit 1), 'YOK') deger,
       '181 "0 PROJE" ile aynı kimlik' beklenen, 'BİLGİ' sonuc, 0 sira
-- ── 1 GÖVDE ──
union all
select '1 GÖVDE', b.ad || coalesce(' — ' || b.aciklama, ''),
       coalesce('ham ' || f.ham || ' · crsiz ' || f.crsiz, 'İŞLEV YOK'),
       'önce: ' || b.beklenen_once || ' · sonra: ' || b.beklenen_sonra,
       case when f.ad is null and b.beklenen_once like '(yok%' then 'TAMAM (206 öncesi)'
            when f.ad is null then 'DUR'
            when position(f.ham in b.beklenen_once) > 0 or position(f.ham in b.beklenen_sonra) > 0 then 'TAMAM'
            when position(f.crsiz in b.beklenen_once) > 0 or position(f.crsiz in b.beklenen_sonra) > 0 then case when b.guard then 'DUR (yalnız CR farkı)' else 'TAMAM (CR farkı)' end
            else 'DUR' end,
       10 + b.sira
  from bek b left join fn f on f.ad = b.ad
-- ── 2 206 NESNESİ (kurulum ÖNCESİ yok, SONRASI var) ──
union all
select '2 206 NESNESİ', x.ad, case when x.var then 'VAR' else 'yok' end, 'kurulumdan önce yok · sonra VAR', 'BİLGİ', 30 + x.s
  from (values ('tablo rez_sunucu_fis', to_regclass('public.rez_sunucu_fis') is not null, 1),
               ('işlev rez_sunucu_hesap', to_regprocedure('public.rez_sunucu_hesap(text[],text)') is not null, 2),
               ('işlev rez_sunucu_tetik', to_regprocedure('public.rez_sunucu_tetik()') is not null, 3),
               ('tetikleyici rez_sunucu_hesap (stk_fis)', exists (select 1 from pg_trigger t where t.tgname = 'rez_sunucu_hesap' and t.tgrelid = 'public.stk_fis'::regclass), 4),
               ('işlev rez_sunucu_kilit', to_regprocedure('public.rez_sunucu_kilit()') is not null, 5),
               ('tetikleyici rez_sunucu_kilit (stk_fis)', exists (select 1 from pg_trigger t where t.tgname = 'rez_sunucu_kilit' and t.tgrelid = 'public.stk_fis'::regclass), 6)) x(ad, var, s)
-- ── 3 AYAR ──
union all
select '3 AYAR', 'min_istemci_surum (206 kurulumu için ≥ ' || a.esik || ')', coalesce(s.min_istemci_surum, '(boş)'), '≥ ' || a.esik,
       case when coalesce(s.min_istemci_surum, '') ~ '\A[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\Z'
                 and string_to_array(s.min_istemci_surum, '.')::int[] >= string_to_array(a.esik, '.')::int[] then 'TAMAM'
            else 'DUR (kapı yükseltilmeden 206 kurulmaz; önce "5 CİHAZ")' end, 40
  from public.stk_ayar s, ayar a where s.id = 'tekil'
union all
select '3 AYAR', 'rez_tuketim_kurulum damgası (178 kurulumu yazar)', coalesce(s.rez_tuketim_kurulum::text, 'BOŞ'), 'dolu',
       case when s.rez_tuketim_kurulum is not null then 'TAMAM' else 'DUR (yerel şablonda boş kalmıştı: iş verme KR147 — OKU.md "Şablon kurulum damgası")' end, 41
  from public.stk_ayar s where s.id = 'tekil'
-- ── 4 TETİKLEYİCİ / ORTAK SATIR ──
union all
select '4 TETİKLEYİCİ', t.ad, coalesce((select string_agg(pt.tgenabled::text, ',') from pg_trigger pt where pt.tgname = t.tg and pt.tgrelid = to_regclass(t.tablo) and not pt.tgisinternal), 'YOK'),
       'O (açık)', case when exists (select 1 from pg_trigger pt where pt.tgname = t.tg and pt.tgrelid = to_regclass(t.tablo) and pt.tgenabled = 'O') then 'TAMAM' else 'DUR' end, 50 + t.s
  from (values ('rez_fis_iptal — stk_fis (iptalde rezervasyonu geri alır)', 'rez_fis_iptal', 'public.stk_fis', 1),
               ('degisiklik_izle — stk_fis', 'degisiklik_izle', 'public.stk_fis', 2),
               ('degisiklik_izle — stk_hareket', 'degisiklik_izle', 'public.stk_hareket', 3),
               ('degisiklik_izle — stok_rezervasyonlari', 'degisiklik_izle', 'public.stok_rezervasyonlari', 4),
               ('rez_tuketilen_koru — stok_rezervasyonlari', 'rez_tuketilen_koru', 'public.stok_rezervasyonlari', 5),
               ('stk_istemci_koru — stk_fis (sürüm kapısı)', 'stk_istemci_koru', 'public.stk_fis', 6)) t(ad, tg, tablo, s)
union all
select '4 TETİKLEYİCİ', 'degisiklik ortak satırı (id tekil)', (select count(*)::text from public.degisiklik where id = 'tekil'), '1',
       case when (select count(*) from public.degisiklik where id = 'tekil') = 1 then 'TAMAM' else 'DUR' end, 57
-- ── 5 CİHAZ (son 30 gün, günlükteki cihaz kimliği; görünmeyen cihazın güvencesi sürüm kapısıdır — 181) ──
union all
select '5 CİHAZ', 'eşik altı cihaz sayısı (son sürümü < ' || a.esik || ')', (select count(*)::text from eski_cihaz), '0 (kapı yükseltmeden önce)',
       case when (select count(*) from eski_cihaz) = 0 then 'TAMAM' else 'KARAR' end, 60
  from ayar a
union all
select '5 CİHAZ', 'eşik altı: ' || coalesce(left(e.cihaz, 8), '?'), coalesce(e.son_surum, '?') || ' · ' || e.kullanicilar || ' · ' || coalesce(e.tarif, '') || ' · son ' || to_char(e.son, 'YYYY-MM-DD HH24:MI'),
       'uygulamayı yenilemeli ya da bilinçli devre dışı', 'KARAR', 61
  from eski_cihaz e
-- ── 6 ETKİ (206 kurulunca "işlem atomik olarak reddedildi; bu akış henüz desteklenmiyor" alacak siparişler — geçici güvenli duruş) ──
union all
select '6 ETKİ', 'KR161 adayı sipariş sayısı (stok + alış rezervasyonlu ürün; İADELİ teslim reddedilir)', (select count(distinct sid)::text from kr161), '—', 'BİLGİ', 70
union all
select '6 ETKİ', 'KR161: ' || k.siparis_no, k.urun_ad, 'iadeli teslim yapılamaz; iadesiz teslim / iş verme sürer', 'BİLGİ', 71 from kr161 k
union all
select '6 ETKİ', 'KR162 adayı sipariş sayısı (üretim hareketi birden çok rezervasyon anahtarına uyuyor; boş kimlik joker)', (select count(distinct sid)::text from kr162), '—', 'BİLGİ', 72
union all
select '6 ETKİ', 'KR162: ' || k.siparis_no, k.urun_id || ' · ' || k.anahtar || ' anahtar', 'iadeli teslim yapılamaz', 'BİLGİ', 73 from kr162 k
-- ── 7 GEÇİŞ (206 kurulmadan önce kesilmiş, izsiz fişler — yeniden hesaplanmaz, veri düzeltilmez) ──
union all
select '7 GEÇİŞ', 'açık üretimin izsiz geçerli üretim fişi', (select count(*)::text from gecis), '—', 'BİLGİ', 80
union all
select '7 GEÇİŞ', 'bu fişlerin üretim sayısı', (select count(distinct uretim_id)::text from gecis), '—', 'BİLGİ', 81
order by sira, kontrol;
