-- K-6b PİLOT İKİ KASA ONARIMI — UYGULA (21 Aralık 2026). SONU COMMIT: DEĞİŞİKLİK KALICIDIR.
-- Kullanıcı onayı (21 Aralık): "A'yı a–d seçimleriyle … onaylıyorum. Onay yalnız pebqvacukggzgbdpnpab pilotu içindir."
-- Kaynak: k6b-iki-kasa-onarim-DENE.sql (231daad3; pilotta DENE rc=0, sonraki durum doğrulandı, ROLLBACK; kanıt-2 = kanıt-1b).
-- DENE'den farkları YALNIZ: (1) bu başlık ve çalıştırma satırı, (2) `-v onay=UYGULA` olmadan hiçbir şey açılmaz,
-- (3) son iki deyim: sonuç metni "UYGULA SONU — kalıcı" ve `commit;`. Koşullar, onarım ve sonraki durum denetimi BİREBİR aynı;
-- herhangi biri tutmazsa DUR → işlem geri alınır (ON_ERROR_STOP), hiçbir şey değişmez.
-- Önce: kanıt-3 (k6-kasa-kanit-salt-okur.sql) kanıt-1b ile birebir aynı olmalı. Sonra: kanıt-4 (beklenen satırlar 249 §16.30).
-- Geri dönüş (ayrı onay; kendisi bir silmedir): k6b-iki-kasa-onarim-GERI-AL.sql.
--
-- Neden (249 §16.27, pilot kanıtı): iki kasa ekrandan silindi, ikisinin de çöp kaydı sunucuda hiç yayınlanmadı.
--   · Kasa TL  `kasa-mxwchq1p-yfv4`: pasif; niyet `cop-mxwcjrbt-jrk0` bekliyor (yayın yok), çöp satırı yok — eşzamanlı yarış.
--   · KASA USD `kasa-mxwchwbj-col9`: pasif; niyet yok, çöp yok — pasife alma işlem izi 3016; cop_yaz sonra geldi, CP003.
-- Onarım çöp kutusunda olması gereken İKİ kaydı yazar. KASALARA DOKUNMAZ (pasif kalırlar, hareket / bakiye / ad değişmez).
--
-- NE DEĞİŞİR (yalnız bunlar):
--   1. `cop` + 1 satır: id `cop-mxwcjrbt-jrk0` (Kasa TL). İçerik = niyetin kendi içeriği (istemcinin silme anındaki çöp nesnesi);
--      kullaniciAd / kullaniciId = pasife alma işlem izinin (3032) sunucu kaydı; silinmeTarihi ve olusturma = niyetin oluşma anı
--      (= pasife alma anı). `cop_niyet` o satırda yalnız `yayin` dolar (M14 yayınıyla aynı iki yazma).
--   2. `cop` + 1 satır: id `cop-k6b-kasa-mxwchwbj-col9` (KASA USD). İçerik M21'in kurduğu biçimde, kas_hesap satırının `veri`sinden
--      (hareketler boş, ozet 'hareketsiz', geri alınamaz); kullanıcı = pasife alma izi 3016; silinmeTarihi / olusturma = iz 3016 zamanı.
--      `cop_niyet` + 1 satır (yayınlanmış): sahibi o kullanıcının Supabase kimliği — M21 bu hesap için artık KH005 yerine `zaten` döner.
--   3. Yan etkiler: `cop` tetikleri (b3a / iz / sürüm korumaları yönetim bağlantısında devre dışı — JWT yok), `degisiklik` sayacı yok
--      (cop'ta yok), `islem_izi` satırı yazılmaz (yönetim bağlantısı). Çöp kartları uygulamada bir sonraki okumada görünür.
-- NE DEĞİŞMEZ: kas_hesap (iki satır), kas_hareket, cariler, fişler, kullanıcılar, ayarlar, M14 / M21 kurulumu, yayın, surum.json.
--
-- SEÇİMLER (onaylanacak): (a) çöp zamanı = gerçek pasife alma anı — çöp kutusunun 30 / 90 gün sayacı o andan başlar (şimdiden değil);
-- (b) kullanıcı adı istemci verisinden değil sunucu işlem izinden; (c) USD için niyet satırı da açılır (M21 / cop_sil tutarlılığı);
-- (d) USD çöp kimliği `cop-k6b-…` — istemcinin o anki kimliği (`cop-mxwci7hf-6vmu`) sunucuda hiç yoktu, yeniden kullanılmadı (tarayıcıdaki
-- yedek kaydıyla çakışmasın).
-- UYARI: Kasa TL'nin bekleyen kaydı (`cop-mxwcjrbt-jrk0`) Yönetici tarayıcısının bekleyen defterinde duruyor. Onarımdan ÖNCE yeniden
-- gönderilirse sunucu CP003 verir ve niyeti SİLER → bu dosya DUR der (Kasa TL ancak USD gibi onarılır). Onarımdan SONRA gönderilirse
-- `zaten` döner, defter boşalır, ikinci çöp kaydı açılmaz (cop_yaz: aynı kimlik + aynı özet + yayınlanmış).
--
-- DÜZELTME (21 Aralık, kanıt-1 sonrası): 3016 / 3032 işlem izinin `islem_no` değeridir (k5 aracı `islem_no` bastı), `id` DEĞİL.
-- İlk sürüm `id = 3016 / 3032` arıyordu → pilotta iz bulunamadı (iz3016_usd=f, iz3032_tl=f, sahip=olculemedi). Pilotta id'ler 23 / 24.
-- Çalıştırma (kullanıcı; parola komutta / dosyada yok, -W sorar):
--   PGSSLMODE=require psql -X -W -h aws-1-eu-west-1.pooler.supabase.com -p 5432 -U postgres.pebqvacukggzgbdpnpab -d postgres \
--     -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -v onay=UYGULA -f k6b-iki-kasa-onarim-UYGULA.sql > ~/k6b-uygula.txt 2>&1 ; echo rc=$?
-- Beklenen: rc=0, son satırlar "UYGULA SONU — kalıcı" ve "COMMIT". Kişisel veri basmaz (kullanıcı yalnız ERP adıyla; e-posta / kimlik basılmaz).
\set ON_ERROR_STOP 1
\pset pager off
\if :{?proje}
\else
  \set proje ''
\endif
\if :{?onay}
\else
  \set onay ''
\endif
select :'onay' = 'UYGULA' as k6b_onay \gset
\if :k6b_onay
\else
  \echo 'DUR: -v onay=UYGULA verilmedi — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'k6b-uygula: onay — DUR'; end $$;
\endif
\if :{?yerel}
\else
  \set yerel hayir
\endif
select (:'yerel' = 'evet' and not exists (select 1 from pg_roles where rolname = 'supabase_admin'))
    or (:'proje' = 'pebqvacukggzgbdpnpab'
        and (position('pebqvacukggzgbdpnpab' in :'USER') > 0 or position('pebqvacukggzgbdpnpab' in :'HOST') > 0)
        and exists (select 1 from pg_roles where rolname = 'supabase_admin')) as k6b_baglanti \gset
\if :k6b_baglanti
\else
  \echo 'DUR: bağlantı pilot proje değil ya da -v proje=pebqvacukggzgbdpnpab verilmedi — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'k6b-uygula: bağlantı — DUR'; end $$;
\endif
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- 0. ÖN DURUM (salt okur)
select 'once' as asama, h.id, h.tur, h.aktif, h.veri ->> 'ad' as ad, h.guncelleme,
       (select count(*) from public.cop_niyet n where n.kaynak_tablo = 'kas_hesap' and n.kaynak_id = h.id) as niyet,
       (select count(*) from public.cop_niyet n where n.kaynak_tablo = 'kas_hesap' and n.kaynak_id = h.id and n.yayin is null) as bekleyen_niyet,
       (select count(*) from public.cop c where (c.veri -> 'veri') ->> 'id' = h.id) as cop,
       (select count(*) from public.kas_hareket x where x.hesap_id = h.id) as hareket
  from public.kas_hesap h where h.id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9') order by h.id;
select 'iz' as asama, i.id, i.islem_no, i.zaman, i.kullanici_ad, i.tablolar -> 'kas_hesap' as kas_hesap
  from public.islem_izi i where i.islem_no in (3016, 3032) order by i.id;

-- 1. KOŞULLAR — biri tutmazsa DUR (hiçbir şey değişmez).
do $$
declare
  tl public.kas_hesap; usd public.kas_hesap; n public.cop_niyet; i16 public.islem_izi; i32 public.islem_izi; adet int;
begin
  select * into tl from public.kas_hesap where id = 'kasa-mxwchq1p-yfv4' for update;
  select * into usd from public.kas_hesap where id = 'kasa-mxwchwbj-col9' for update;
  if tl.id is null or usd.id is null then raise exception 'DUR: kasa satırı yok'; end if;
  if tl.aktif or usd.aktif then raise exception 'DUR: kasalardan biri aktif (TL %, USD %)', tl.aktif, usd.aktif; end if;
  if tl.tur <> 'kasa' or usd.tur <> 'kasa' then raise exception 'DUR: tür kasa değil'; end if;
  select count(*) into adet from public.kas_hareket where hesap_id in (tl.id, usd.id);
  if adet <> 0 then raise exception 'DUR: kasalarda % hareket var (hareketsiz olmalı)', adet; end if;
  -- Kasa TL: tam bir niyet, beklenen kimlik, yayınlanmamış, çöp satırı yok.
  select count(*) into adet from public.cop_niyet where kaynak_tablo = 'kas_hesap' and kaynak_id = tl.id;
  if adet <> 1 then raise exception 'DUR: Kasa TL niyet sayısı % (1 olmalı — tarayıcı yeniden göndermiş olabilir)', adet; end if;
  select * into n from public.cop_niyet where kaynak_tablo = 'kas_hesap' and kaynak_id = tl.id for update;
  if n.id <> 'cop-mxwcjrbt-jrk0' or n.yayin is not null or n.cop_silindi is not null then
    raise exception 'DUR: Kasa TL niyeti beklenen durumda değil (id %, yayin %, cop_silindi %)', n.id, n.yayin, n.cop_silindi; end if;
  if n.ozet <> md5(n.icerik::text) or (n.icerik -> 'veri') ->> 'id' is distinct from tl.id then
    raise exception 'DUR: Kasa TL niyet içeriği tutarsız (özet ya da kaynak kimliği)'; end if;
  -- Kasa USD: niyet yok.
  select count(*) into adet from public.cop_niyet where kaynak_tablo = 'kas_hesap' and kaynak_id = usd.id;
  if adet <> 0 then raise exception 'DUR: KASA USD için % niyet var (0 olmalı)', adet; end if;
  -- İki kasa için çöp satırı yok; kullanılacak kimlikler boş.
  select count(*) into adet from public.cop where (veri -> 'veri') ->> 'id' in (tl.id, usd.id) or id in ('cop-mxwcjrbt-jrk0', 'cop-k6b-kasa-mxwchwbj-col9');
  if adet <> 0 then raise exception 'DUR: çöpte bu kasalara ait % satır var', adet; end if;
  select count(*) into adet from public.cop_niyet where id = 'cop-k6b-kasa-mxwchwbj-col9';
  if adet <> 0 then raise exception 'DUR: USD çöp kimliği niyette kullanılmış'; end if;
  -- İşlem izleri: 3016 USD'yi, 3032 TL'yi güncellemiş; kullanıcı kimliği dolu.
  select * into i16 from public.islem_izi where islem_no = 3016;
  select * into i32 from public.islem_izi where islem_no = 3032;
  if i16.id is null or not coalesce((i16.tablolar -> 'kas_hesap' -> 'guncelleme') ? usd.id, false) or i16.kullanici_id is null then
    raise exception 'DUR: işlem izi 3016 KASA USD güncellemesi değil ya da kullanıcısız'; end if;
  if i32.id is null or not coalesce((i32.tablolar -> 'kas_hesap' -> 'guncelleme') ? tl.id, false) or i32.kullanici_id is null then
    raise exception 'DUR: işlem izi 3032 Kasa TL güncellemesi değil ya da kullanıcısız'; end if;
  -- Kanıtla eşleşme: TL niyeti pasife alma iziyle aynı anda (ms düzeyi, 249 §16.27); USD'den sonra başka kas_hesap güncellemesi yok.
  if abs(extract(epoch from (n.olusturma - i32.zaman))) > 1 then raise exception 'DUR: TL niyet zamanı iz 3032 ile uyuşmuyor'; end if;
  if exists (select 1 from public.islem_izi i where i.id > i16.id and coalesce((i.tablolar -> 'kas_hesap' -> 'guncelleme') ? usd.id, false)) then
    raise exception 'DUR: KASA USD 3016''dan sonra yeniden güncellenmiş — pasife alma anı belirsiz'; end if;
  raise notice 'koşullar tamam';
end $$;

-- 2. ONARIM
do $$
declare
  tl public.kas_hesap; usd public.kas_hesap; n public.cop_niyet; i16 public.islem_izi; i32 public.islem_izi;
  t jsonb; k jsonb; eposta text; sahip uuid; adet int; v jsonb; zaman text;
begin
  select * into tl from public.kas_hesap where id = 'kasa-mxwchq1p-yfv4';
  select * into usd from public.kas_hesap where id = 'kasa-mxwchwbj-col9';
  select * into n from public.cop_niyet where id = 'cop-mxwcjrbt-jrk0' for update;
  select * into i16 from public.islem_izi where islem_no = 3016;
  select * into i32 from public.islem_izi where islem_no = 3032;
  -- Kasa TL: M14 yayınıyla aynı biçim (m14__yayinla), kullanıcı ve zaman sunucu izinden.
  zaman := to_char(n.olusturma at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v := n.icerik || jsonb_build_object('kullaniciAd', coalesce(i32.kullanici_ad, '—'), 'kullaniciId', i32.kullanici_id, 'silinmeTarihi', zaman);
  insert into public.cop (id, tur, baslik, veri, silen, olusturma) values (n.id, v ->> 'tur', v ->> 'baslik', v, i32.kullanici_ad, n.olusturma);
  update public.cop_niyet set yayin = now() where id = n.id;
  -- KASA USD: M21'in kurduğu çöp nesnesi; sahip = iz 3016 kullanıcısının Supabase kimliği (ERP listesindeki e-postası / türetilen adresi).
  select veri into t from public.tanimlar where id = 'tekil';
  select x into k from jsonb_array_elements(t -> 'kullanicilar') x where x ->> 'id' = i16.kullanici_id;
  if k is null then raise exception 'DUR: iz 3016 kullanıcısı ERP listesinde yok'; end if;
  eposta := lower(coalesce(nullif(k ->> 'eposta', ''),
    regexp_replace(lower(translate(coalesce(k ->> 'kullaniciAdi', ''), 'ÇĞIİÖŞÜçğıöşü', 'CGIIOSUcgiosu')), '[^a-z0-9._-]', '', 'g') || '@atolye.local'));
  select count(*) into adet from auth.users where lower(email) = eposta;
  if adet <> 1 then raise exception 'DUR: iz 3016 kullanıcısının Supabase kaydı tek değil (%)', adet; end if;
  select id into sahip from auth.users where lower(email) = eposta;
  zaman := to_char(i16.zaman at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v := jsonb_build_object('id', 'cop-k6b-kasa-mxwchwbj-col9', 'tur', usd.tur, 'baslik', coalesce(usd.veri ->> 'ad', usd.id), 'ozet', 'hareketsiz',
         'veri', usd.veri || jsonb_build_object('id', usd.id, 'hareketler', '[]'::jsonb), 'ustKayit', null, 'yanEtkiliMi', false,
         'geriAlinabilirMi', false, 'kullaniciAd', coalesce(i16.kullanici_ad, '—'), 'kullaniciId', i16.kullanici_id);
  insert into public.cop_niyet (id, sahip, kaynak_tablo, kaynak_id, icerik, ozet, olusturma, yayin)
    values ('cop-k6b-kasa-mxwchwbj-col9', sahip, 'kas_hesap', usd.id, v, md5(v::text), i16.zaman, now());
  v := v || jsonb_build_object('silinmeTarihi', zaman);
  insert into public.cop (id, tur, baslik, veri, silen, olusturma)
    values ('cop-k6b-kasa-mxwchwbj-col9', v ->> 'tur', v ->> 'baslik', v, i16.kullanici_ad, i16.zaman);
  raise notice 'onarım yazıldı (işlem açık)';
end $$;

-- 3. SONRAKİ DURUM — beklenen: iki kasa aktif=false (değişmedi), bekleyen niyet 0, yayınlanmış niyet 1, çöp 1, hareket 0.
select 'sonra' as asama, h.id, h.aktif, h.veri ->> 'ad' as ad, h.guncelleme,
       (select count(*) from public.cop_niyet n where n.kaynak_tablo = 'kas_hesap' and n.kaynak_id = h.id and n.yayin is null) as bekleyen_niyet,
       (select count(*) from public.cop_niyet n where n.kaynak_tablo = 'kas_hesap' and n.kaynak_id = h.id and n.yayin is not null) as yayinli_niyet,
       (select count(*) from public.cop c where (c.veri -> 'veri') ->> 'id' = h.id) as cop,
       (select count(*) from public.kas_hareket x where x.hesap_id = h.id) as hareket
  from public.kas_hesap h where h.id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9') order by h.id;
select 'cop' as asama, c.id, c.tur, c.baslik, c.olusturma, c.veri ->> 'kullaniciAd' as kullanici, c.veri ->> 'silinmeTarihi' as silinme,
       c.veri ->> 'ozet' as ozet, (c.veri -> 'veri') ->> 'id' as kaynak
  from public.cop c where c.id in ('cop-mxwcjrbt-jrk0', 'cop-k6b-kasa-mxwchwbj-col9') order by c.id;
do $$
declare a int;
begin
  select count(*) into a from public.kas_hesap where id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9') and not aktif;
  if a <> 2 then raise exception 'DUR: kasa durumu değişti'; end if;
  select count(*) into a from public.cop where (veri -> 'veri') ->> 'id' in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9');
  if a <> 2 then raise exception 'DUR: çöp satırı sayısı % (2 olmalı)', a; end if;
  select count(*) into a from public.cop_niyet where kaynak_tablo = 'kas_hesap' and kaynak_id in ('kasa-mxwchq1p-yfv4', 'kasa-mxwchwbj-col9') and yayin is null;
  if a <> 0 then raise exception 'DUR: bekleyen niyet kaldı (%)', a; end if;
  raise notice 'sonraki durum doğrulandı';
end $$;
select 'UYGULA SONU — kalıcı (commit)' as sonuc;
commit;
