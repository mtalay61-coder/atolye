-- M4 — A4 DİLİM 1: MALİ AYRIMIN SUNUCU ÇEKİRDEĞİ (229 3. sürüm §8 dilim 1) — YALNIZ YEREL. Canlıya / deneme projesine kurulmaz.
-- Önkoşul: M1 + M2 + M3 kurulu ve DEĞİŞMEMİŞ (stk2 işlev parmak izi 0e67d43b…). Hata kodları M24xx (A1 M20xx, A2 M21xx, A3 M22xx).
-- Dosya tek işlemdir; önkoşul tutmazsa hiçbir şey değişmez. Geri alma: M4-mali-geri-al.sql.
--
-- NEDEN (A4 dilim 0 ölçümü, A4-0-RAPOR §2): model 2 (sürüm 2) üretime eski yoldan işçilik yazılabiliyordu —
--   Y2b  ürünsüz kurgulanmış ÜRT teslim yükü (Yönetici)            → KABUL (car_hareket uretim_id = sürüm 2 üretim)
--   Y3   elle İşçilik para fişi, üretim bağlı (Yönetici)            → KABUL
--   Y6   uretim.ek.bolumTahakkuklari güncellemesi (Yönetici + dar üretim yetkilisi) → KABUL (mali bilgi üretim kaydında, herkesin okuduğu satırda)
-- S-3 (stk2_eski_yol_koru, M2080) yalnız MAL taşıyan cari satırını durdurur; ürünsüz para satırı ve üretim satırının ek alanı açıktı.
--
-- BU DİLİMDE (kullanıcı, 13 Aralık):
--   1. Eski fiş ve bölüm tahakkuku yollarından model 2'ye işçilik yazılması — Yönetici dahil — sunucuda engellenir. Bağımsız mali işlemler
--      (üretime bağlı olmayan para satırları) topluca KAPATILMAZ: yalnız üretime bağlı işçilik / mali satır durur.
--   2. G-A4-2: eski (sürüm 1) üretimler D1'de bitirilmez; yeni geçiş yolu AÇILMAZ. Açık eski üretim varken D1'e geçilemez (önkoşul, M2410);
--      liste stk2_a4_acik_eski_uretim_v / G2-eski-uretim-onkosul.sql. D1'de eski üretimin mal taşıyan teslim satırı S-3 ile aynı kodla
--      (M2080) ama açık iletiyle reddedilir; S-3 koruması GEVŞEMEZ (bu tetikleyici yalnız daha erken ve daha açık reddeder).
--      4. tur (kullanıcı): D1'de eski mali kayıtların İPTALİ topluca kilitlenmez — yalnız iptal işareti (fis_iptal'in yazdığı sütunlar) ve
--      üretim kaydındaki mali öğelerin ÇIKARILMASI serbest; yeni kayıt, tutar / bağ değişikliği ve iptalin geri çevrilmesi kilitli. Mal taşıyan
--      eski satırın iptali S-3'e takılır (gevşetilmedi) — geçmiş kayıtların iptal / düzeltme yolu dilim 4'ün açık işi.
--   3. Ücret tanımları kimlikle ve geçmişiyle (stk2_ucret_tanim). Ana proses / ara proses ayrımı korunur (adim_turu); genel ve ürüne özel,
--      kişisiz ve kişiye özel tanımların önceliği AÇIK (stk2_a4_ucret_bul).
--   4. Teslimde ücret aynı işlemde sabitlenir (stk2_iscilik_kayit): sabit (ücretli) / ucretsiz (doğrulanmış ücretsiz) / tanimsiz AYRI.
--      Tanımsız 0 SAYILMAZ (K-A4-4); sonradan tamamlama ya da ücretsiz doğrulama ayrı yetkiyle, gerekçeyle, izle (stk2_iscilik_iz).
--   5. Cari ya da hakediş fişi YAZILMAZ (bu dilimde yok). Teslim / geri alma dönüşleri DEĞİŞMEZ (tutar taşımaz).
--
-- YETKİLER (K-A4-10; Tanımlar → kullanıcı → yetkiler.ucret.*; Yönetici rolü hepsine sahip — yetki_var_mi kuralı):
--   ucret.tanimla           ücretli tanım ekleme / değiştirme / kaldırma; eski ücret önerisinin onayı
--   ucret.ucretsiz_dogrula  "ücretsiz" tanımı ve tanımsız teslimin ücretsiz doğrulanması
--   ucret.tamamla           tanımsız teslime ücret yazılması; çakışmalı teslimde ücretli adayın seçilmesi
--                           (çakışmada ücretsiz adayın seçilmesi ucret.ucretsiz_dogrula ister)
--   ucret.gor               ücret / tutar görme (tanım listesi, kayıtlardaki birim ücret ve tutar, öneri listesi, geçmiş).
--                           1-E turu kullanıcı kararları Q1 / Q2: öneri onayı ve tanım yazma / değiştirme / kaldırma (ücretli ve ücretsiz)
--                           kendi yazma yetkisine EK olarak ucret.gor ister — "görmediğini onaylamasın / değiştirmesin".
-- Yazma işlevlerinin dönüşü ve ret iletileri TUTAR TAŞIMAZ (görme yetkisini aşıp sızdırmasın).
--
-- ÖNCELİK (stk2_a4_ucret_bul; ilk bulunan karar verir — "ücretsiz" de bir karardır, aramayı bitirir):
--   1. ürün + adım (proses kimliği) + kişi (cari)
--   2. ürün + adım
--   3. genel + adım + kişi
--   4. genel + adım
--   hiçbiri → tanimsiz.
--   Aynı basamakta birden fazla geçerli tanım SESSİZCE SEÇİLMEZ ve FİZİKSEL TESLİMİ DURDURMAZ (kullanıcı, 5. tur): Teslim Al ve stok işlemleri
--   kaydedilir; işçilik kaydı 'cakismali' doğar — tutar seçilmez, aday tanımlar ve basamak kayıtta durur, hakedişe ALINAMAZ
--   (stk2_a4_hakedise_uygun). Yetkili çözüm stk2_iscilik_cakisma_coz ile: teslim anındaki adaylardan biri (değerleri teslimde
--   cakisma_degerler'e sabitlenir), tamamla / ücretsiz doğrula yetkisine EK olarak ücret görme yetkisi, gerekçe, ekranda görülen ücret ve
--   eski / yeni değer izi (stk2_iscilik_iz.eski / yeni). Tekil dizin çifti normalde engeller (NULL ürün / kişi coalesce ile aynı anahtar); bu yol bozulmuş
--   veri içindir. Kullanılan tanım ve basamak teslim kaydında izlenir (stk2_iscilik_kayit.tanim_id / oncelik).
--   Ürüne özel tanım genelden, aynı kapsamda kişiye özel tanım kişisizden önce gelir. NOT: A4-0 salt okur sorgusu (S5) canlıda ücretin
--   kişiye göre ayrıştığını gösteren işçilik satırı bulmadı (0 satır); kişiye özel tanım YENİ bir olanaktır, mevcut veriden taşınmaz.
--
-- ESKİ ÜCRETLER (4. tur): ad anahtarlı ücretler (urunler.proses_ucretleri, ek.araProsesUcretleri, tanimlar.araProsesler[].ucret) TAŞINMAZ:
--      salt okur kimlikli ÖNERİ listesi (stk2_ucret_tasima_onerileri, ucret.gor) + her öneri için ayrı, gerekçeli, ekranda görülen değerleri
--      geri gönderen KULLANICI DOĞRULAMASI (stk2_ucret_oneri_onayla, ucret.tanimla + ucret.gor; 1-E turu: ekranda görülen İÇERİK nesnesinin
--      tamamı geri gönderilir ve sunucuda bire bir karşılaştırılır; biçim farkıyla tek aday açık doğrulamayla onaylanabilir). Toplu onay yok. "Tek aday" yalnız eşlemeyi kolaylaştırır;
--      tutarın ve geçerlilik kapsamının doğruluğunu kanıtlamaz — onu doğrulayan kullanıcıdır.
--
-- KAPSAM DIŞI (sonraki dilimler): cari / hakediş yazımı, geçmiş mali kayıtların iptal / düzeltme yolu (dilim 4), mevcut ücret kopyalarının
-- gizlenmesi (A4-8), ekranlar.

begin;

-- ───────────────────────────── ÖNKOŞUL ─────────────────────────────
do $$
declare
  ad text;
  v_iz text;
begin
  if to_regclass('public.stk2_uretim_islem') is null or to_regclass('public.stk2_atama') is null then
    raise exception 'M4 önkoşulu: A3 (M3-uretim.sql) kurulu değil — kurulum yapılmadı';
  end if;
  foreach ad in array array['stk2_ucret_tanim', 'stk2_iscilik_kayit', 'stk2_iscilik_iz', 'stk2_ucret_istek', 'stk2_a4_acik_eski_uretim_v'] loop
    if to_regclass('public.' || ad) is not null then
      raise exception 'M4 önkoşulu: % zaten var — kurulum yapılmadı (önce geri al dosyasını çalıştırın ya da durumu inceleyin)', ad;
    end if;
  end loop;
  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text collate "C")) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from '0e67d43b6730eeedcaf36f4b3140d31d' then
    raise exception 'M4 önkoşulu: A1 + A2 + A3 işlevleri beklenen sürümde değil (parmak izi %) — kurulum yapılmadı', v_iz;
  end if;
  if to_regclass('public.car_hareket') is null or to_regclass('public.uretim') is null or to_regclass('public.cariler') is null
     or to_regclass('public.urunler') is null or to_regclass('public.tanimlar') is null or to_regclass('public.uretim_atamalari') is null then
    raise exception 'M4 önkoşulu: car_hareket / uretim / uretim_atamalari / cariler / urunler / tanimlar bulunamadı — kurulum yapılmadı';
  end if;
end $$;

-- ───────────────────────────── 1. ESKİ YOL İŞÇİLİK ENGELİ ─────────────────────────────
-- Üretimin sürümü: stk2_uretim satırı varsa 2. (uretim.surum sütunu satır sürümüdür, malzeme modeli DEĞİL.)
create function public.stk2_a4_surum2_mi(p_uretim text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select p_uretim is not null and exists (select 1 from public.stk2_uretim where uretim_id = p_uretim);
$$;

-- İşçilik satırı tanımı (485 istemcisi): ek.islemTipi = 'İşçilik' (079:939-947 teslim işçiliği; 078 elle "İşçilik" para fişi) ya da
-- ÜRT teslim işçiliğinin fiş adı '<siparişNo>-<proses>-İşçilik'. Ara proses satırı ('<siparişNo>-<ara proses>', 080:445) da ek.islemTipi
-- 'İşçilik' taşır.
create function public.stk2_a4_iscilik_mi(r jsonb) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select coalesce(r -> 'ek' ->> 'islemTipi', '') = 'İşçilik' or coalesce(r ->> 'fis_no', '') like '%-İşçilik';
$$;

-- S-3 (stk2_eski_yol_koru) ile BİREBİR aynı "mal taşıyan" ölçütü: ürün adı ya da ek.urunId / ek.miktar dolu.
create function public.stk2_a4_mal_tasir_mi(r jsonb) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select r ->> 'urun_ad' is not null or r -> 'ek' ->> 'urunId' is not null or r -> 'ek' ->> 'miktar' is not null;
$$;

create function public.stk2_a4_uretim_ad(p_uretim text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select coalesce(nullif(u.siparis_no, ''), u.id) from public.uretim u where u.id = p_uretim), p_uretim);
$$;

-- car_hareket (ve üretim bağlı stk_fis başlığı) için A4 koruması. Ad "a0_": BEFORE tetikleyicileri ad sırasıyla çalışır; S-3'ün
-- aa_stk2_eski_yol_koru'sundan ÖNCE ve kendi açık iletisiyle reddeder. Hiçbir satırı GEÇİRMEZ ki S-3 reddedecek olsun: S-3 kendi
-- koşuluyla ayrıca çalışmaya devam eder (bu tetikleyici yalnız ek ret ekler, istisna eklemez).
-- Kural (eski satır da yeni satır da ayrı ayrı denetlenir — bağ kaldırma / taşıma da yakalanır):
--   a. uretim_id sürüm 2 üretimse: her rol için RET (M2401). Model 2 üretimin mali kaydı yalnız sunucu yolundan (teslimde sabitleme)
--      gelir; eski yoldan (ÜRT teslim fişi, İşçilik para fişi, doğrudan yazma) hiçbir cari satırı bağlanamaz.
--   b. uretim_id boş ama işçilik satırı ve siparis_no bir sürüm 2 üretimin sipariş numarasıysa: RET (M2401) — bağı düşürülmüş işçilik.
--   c. D1 açıkken car_hareket satırı ESKİ (sürüm 1) üretime bağlıysa (yeni ya da eski hâli) ve mal / işçilik taşıyorsa:
--      INSERT: mal taşıyorsa M2080 (S-3 ile aynı kod) + açık ileti, işçilik satırıysa M2402 — eski üretim D1'de eski yoldan bitirilmez
--              (G-A4-2: yeni geçiş yolu yok; eski üretimler D0'da kapatılır).
--      UPDATE: yalnız İPTAL İŞARETİ serbest (fis_iptal'in yazdığı dört sütun: iptal false → true, iptal_zamani, iptal_eden, guncelleme).
--              Başka her sütunun değişmesi (tutar, cari, yön, üretim / sipariş bağı, ek, …) ya da iptalin geri çevrilmesi (true → false =
--              yeni kayıt) mal satırında M2080, işçilik satırında M2402. (Kullanıcı, 4. tur: "Eski mali kayıtların D1'de iptalini topluca
--              kilitleme. Yeni kayıt ve tutar değiştirme engelini koru; geçmiş kayıtların iptal / düzeltme yolunu 4. dilimde açıkça çöz.")
--      DELETE: bu tetikleyici engellemez (geçmiş kaydın kaldırılması yeni mali değer yazmaz).
--      DİKKAT — S-3 GEVŞEMEDİ: mal taşıyan eski satırın iptali / silinmesi D1'de S-3'ün (aa_stk2_eski_yol_koru) kendi kuralıyla M2080 alır;
--      bu tetikleyici ona istisna EKLEMEZ. Mal taşıyan geçmiş kaydın iptal / düzeltme yolu dilim 4'ün açık işidir.
--   Bunların dışındaki para satırları (üretime bağlı olmayan tahsilat / ödeme / masraf, ürünsüz bağımsız fişler) DEĞİŞMEZ.
create function public.stk2_a4_iscilik_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r jsonb;
  v_donem text;
  v_ur text;
  v_sip text;
  v_bag text;
  v_eski_ur text;
  v_mal boolean;
  v_isc boolean;
  v_serbest constant text[] := array['iptal', 'iptal_zamani', 'iptal_eden', 'guncelleme'];
begin
  select acik_donem into v_donem from public.stk2_ayar where id = 'tekil';
  foreach r in array array[case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end] loop
    continue when r is null;
    v_ur := nullif(r ->> 'uretim_id', '');
    if public.stk2_a4_surum2_mi(v_ur) then
      raise exception 'Üretim % yeni modelde (sürüm 2): işçilik / mali satır eski yoldan (üretim teslim fişi, İşçilik fişi, cari, doğrudan yazma) bu üretime bağlanamaz — ücret teslimde sunucuda sabitlenir; kayıt yapılmadı',
        public.stk2_a4_uretim_ad(v_ur) using errcode = 'M2401';
    end if;
    if tg_table_name = 'car_hareket' and v_ur is null and public.stk2_a4_iscilik_mi(r) then
      v_sip := nullif(btrim(coalesce(r ->> 'siparis_no', '')), '');
      if v_sip is not null then
        select u.id into v_bag from public.uretim u join public.stk2_uretim s on s.uretim_id = u.id where u.siparis_no = v_sip limit 1;
        if v_bag is not null then
          raise exception 'Sipariş % yeni modelde (sürüm 2) bir üretime ait: işçilik satırı eski yoldan yazılamaz — kayıt yapılmadı', v_sip
            using errcode = 'M2401';
        end if;
      end if;
    end if;
  end loop;
  -- Kural c (yalnız car_hareket, yalnız D0 dışı, DELETE hariç).
  if tg_table_name <> 'car_hareket' or tg_op = 'DELETE' or v_donem is null or v_donem = 'D0' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  v_ur := nullif(new.uretim_id, '');
  v_eski_ur := case when tg_op = 'UPDATE' then nullif(old.uretim_id, '') end;
  if not exists (select 1 from public.uretim where id in (v_ur, v_eski_ur)) then return new; end if;
  v_mal := public.stk2_a4_mal_tasir_mi(to_jsonb(new)) or (tg_op = 'UPDATE' and public.stk2_a4_mal_tasir_mi(to_jsonb(old)));
  v_isc := public.stk2_a4_iscilik_mi(to_jsonb(new)) or (tg_op = 'UPDATE' and public.stk2_a4_iscilik_mi(to_jsonb(old)));
  if not (v_mal or v_isc) then return new; end if;
  if tg_op = 'UPDATE' and (to_jsonb(new) - v_serbest) = (to_jsonb(old) - v_serbest) and not (old.iptal and not new.iptal) then
    return new;   -- yalnız iptal işareti (mal satırında S-3 ayrıca karar verir)
  end if;
  if v_mal then
    raise exception 'Eski üretim % (sürüm 1): açık dönem %''de eski yoldan teslim satırı yazılamaz / değiştirilemez — eski üretimler D0''da kapatılmalıdır (D1''e geçiş önkoşulu). Mal taşıyan cari satırı stok yarısı olmadan yazılamaz — kayıt yapılmadı',
      public.stk2_a4_uretim_ad(coalesce(v_ur, v_eski_ur)), v_donem using errcode = 'M2080';
  end if;
  if tg_op = 'INSERT' then
    raise exception 'Eski üretim % (sürüm 1) açık dönem %''de eski yoldan işçilikle bitirilemez: eski üretimler D0''da kapatılmalıdır (D1''e geçiş önkoşulu) — kayıt yapılmadı',
      public.stk2_a4_uretim_ad(v_ur), v_donem using errcode = 'M2402';
  end if;
  raise exception 'Eski üretim % (sürüm 1) işçilik kaydı açık dönem %''de değiştirilemez (yalnız iptal edilebilir; tutar / cari / bağ düzeltmesi 4. dilimin açık yolunda) — kayıt yapılmadı',
    public.stk2_a4_uretim_ad(coalesce(v_ur, v_eski_ur)), v_donem using errcode = 'M2402';
end $$;

create trigger a0_stk2_a4_iscilik_koru before insert or update or delete on public.car_hareket
  for each row execute function public.stk2_a4_iscilik_koru();
-- stk_fis: üretim bağlı fiş başlığı (ÜRT teslim fişi; İşçilik para fişinin üretim bağı) sürüm 2 üretime bağlanamaz (kural a). D1'deki eski
-- üretim kuralı (c) burada çalışmaz: stok aileli fiş S-3'te zaten M2003 ile durur, para aileli başlık mal / işçilik taşımaz (satırı
-- car_hareket'te denetlenir).
create trigger a0_stk2_a4_iscilik_koru before insert or update or delete on public.stk_fis
  for each row execute function public.stk2_a4_iscilik_koru();

-- ÜRETİM SATIRININ MALİ ALANLARI (Y6). 485 istemcisi bölüm tahakkukunu uretim.ek.bolumTahakkuklari'na yazar (079:913-917, 1106); üretim
-- satırı üretim okuma yetkisi olan herkese açıktır — mali bilgi orada SIZAR. Kural:
--   * sürüm 2 üretimde (her dönemde) ek'in mali anahtarları değişemez — her rol için RET (M2403);
--   * D1'de açılan yeni üretim satırı bu anahtarlarla yazılamaz (M2403);
--   * D1'de var olan (sürüm 1) üretimde YALNIZ ÇIKARMA serbest (geçmiş tahakkukun / ücret kopyasının iptali — kullanıcı, 4. tur: geçmiş
--     kayıtların iptali topluca kilitlenmez); EKLEME ya da DEĞER DEĞİŞİKLİĞİ M2403. Çıkarma tanımı (stk2_a4_yalniz_cikarma):
--       dizi: yeni dizinin her öğesi eski dizide BİREBİR aynı öğe olarak (çokluk dahil) vardır; nesne: yeni nesnenin her anahtarı eski
--       nesnede AYNI değerle vardır; anahtarın tamamen kalkması (null) çıkarmadır; başka her şey (tür değişimi, yeni öğe, öğe içi değişiklik) değildir.
--   * D0'da sürüm 1 üretim için DEĞİŞMEZ (eski yol aynen çalışır).
-- Mali anahtarlar: bolumTahakkuklari, prosesUcretleri, araProsesUcretleri, tamirUcret, iscilik. Diğer ek alanları serbest (not vb.).
create function public.stk2_a4_yalniz_cikarma(p_yeni jsonb, p_eski jsonb) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select case
    when p_yeni is null or p_yeni = 'null'::jsonb then true
    when p_eski is null then false
    when jsonb_typeof(p_yeni) = 'array' and jsonb_typeof(p_eski) = 'array' then
      not exists (select 1 from jsonb_array_elements(p_yeni) e group by e
                  having count(*) > (select count(*) from jsonb_array_elements(p_eski) o where o = e))
    when jsonb_typeof(p_yeni) = 'object' and jsonb_typeof(p_eski) = 'object' then
      not exists (select 1 from jsonb_each(p_yeni) k where (p_eski -> k.key) is distinct from k.value)
    else p_yeni = p_eski
  end;
$$;

create function public.stk2_a4_uretim_mali_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_donem text;
  v_degisen text;
  v_ekleyen text;
  v_s2 boolean;
begin
  select string_agg(k, ', ' order by k) into v_degisen
    from unnest(array['bolumTahakkuklari', 'prosesUcretleri', 'araProsesUcretleri', 'tamirUcret', 'iscilik']) k
    where (case when tg_op = 'UPDATE' then old.ek -> k end) is distinct from (new.ek -> k);
  if v_degisen is null then return new; end if;
  v_s2 := tg_op = 'UPDATE' and public.stk2_a4_surum2_mi(old.id);
  select acik_donem into v_donem from public.stk2_ayar where id = 'tekil';
  if v_s2 then
    raise exception 'Üretim % yeni modelde (sürüm 2): üretim kaydına mali alan (%) yazılamaz — işçilik ücreti teslimde sunucuda sabitlenir; kayıt yapılmadı',
      public.stk2_a4_uretim_ad(old.id), v_degisen using errcode = 'M2403';
  end if;
  if v_donem is not null and v_donem <> 'D0' then
    if tg_op = 'UPDATE' then
      select string_agg(k, ', ' order by k) into v_ekleyen
        from unnest(array['bolumTahakkuklari', 'prosesUcretleri', 'araProsesUcretleri', 'tamirUcret', 'iscilik']) k
        where not public.stk2_a4_yalniz_cikarma(new.ek -> k, old.ek -> k);
      if v_ekleyen is null then return new; end if;   -- yalnız çıkarma (geçmiş kaydın iptali)
      v_degisen := v_ekleyen;
    end if;
    raise exception 'Açık dönem %: üretim % kaydına mali alan (%) eski yoldan eklenemez / değiştirilemez (yalnız var olan öğe çıkarılabilir; eski üretimler D0''da kapatılmalıdır; yeni modelde ücret teslimde sabitlenir) — kayıt yapılmadı',
      v_donem, coalesce(nullif(new.siparis_no, ''), new.id), v_degisen using errcode = 'M2403';
  end if;
  return new;
end $$;

create trigger a0_stk2_a4_uretim_mali_koru before insert or update on public.uretim
  for each row execute function public.stk2_a4_uretim_mali_koru();

-- ───────────────────────────── 2. G-A4-2: D1 GEÇİŞ ÖNKOŞULU ─────────────────────────────
-- AÇIK ESKİ ÜRETİM: sürüm 1 (stk2_uretim satırı yok) ve
--   aşaması 'Tamamlandı' değil (485'te üretimin kapandığı tek değer: 079:140/165/1105 — bütün adımlar tamamsa 'Tamamlandı' + stoga_eklendi_mi),
--   YA DA tamamlanmamış eski ataması (uretim_atamalari.tamamlandi_mi ≠ true) var (Tamamlandı yazılmış ama açık işi kalan — 485 G1 kuralı
--   bunu engeller, burada ayrıca sayılır).
-- 'Planlandı' (hiç işlem görmemiş) eski üretim de AÇIKTIR: D1'de yeni modelde başlatılamaz (M3 stk2_uretim_baslat: "açık dönemden önce
-- açılmış" → M2204) ve eski yolda da bitirilemez — D0'da ya tamamlanmalı ya da kaldırılmalıdır (kullanıcı kararı; burada yalnız listelenir).
-- Kişi / cari adı SEÇİLMEZ.
create view public.stk2_a4_acik_eski_uretim_v as
  select u.id as uretim_id, u.siparis_no, u.model, u.renk, u.asama, u.adet, coalesce(u.stoga_eklendi_mi, false) as stoga_eklendi_mi,
    (select count(*) from public.uretim_atamalari a where a.uretim_id = u.id and coalesce(a.tamamlandi_mi, false) = false) as acik_eski_is,
    concat_ws('; ',
      case when coalesce(u.asama, '') <> 'Tamamlandı' then format('aşama «%s»', coalesce(nullif(u.asama, ''), 'boş')) end,
      case when exists (select 1 from public.uretim_atamalari a where a.uretim_id = u.id and coalesce(a.tamamlandi_mi, false) = false)
           then 'tamamlanmamış eski iş var' end) as neden
  from public.uretim u
  where not exists (select 1 from public.stk2_uretim s where s.uretim_id = u.id)
    and (coalesce(u.asama, '') <> 'Tamamlandı'
         or exists (select 1 from public.uretim_atamalari a where a.uretim_id = u.id and coalesce(a.tamamlandi_mi, false) = false));

-- Dönem değişimi (stk2_ayar.acik_donem D0 → başka) açık eski üretim varken DURUR. stk2_donem_ac'a değil ortak satıra bağlı: dönemi
-- değiştiren her yol (yerel sınama işlevi, ileride yazılacak kesim adımı, elle güncelleme) aynı önkoşula takılır.
create function public.stk2_a4_gecis_onkosul() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_sayi bigint;
  v_ornek text;
begin
  if old.acik_donem is distinct from 'D0' or new.acik_donem is not distinct from old.acik_donem then return new; end if;
  select count(*), string_agg(format('%s (%s)', coalesce(nullif(siparis_no, ''), uretim_id), neden), ', ' order by siparis_no, uretim_id)
    filter (where rn <= 10)
    into v_sayi, v_ornek
    from (select v.*, row_number() over (order by siparis_no, uretim_id) rn from public.stk2_a4_acik_eski_uretim_v v) x;
  if v_sayi > 0 then
    v_ornek := v_ornek || case when v_sayi > 10 then format(' … ve %s üretim daha', v_sayi - 10) else '' end;
    raise exception 'D1''e geçilemez: % açık eski üretim var (eski modelde, D0''da kapatılmalı): % — tam liste: G2-eski-uretim-onkosul.sql (stk2_a4_acik_eski_uretim_v); dönem değişmedi',
      v_sayi, v_ornek using errcode = 'M2410';
  end if;
  return new;
end $$;

create trigger stk2_a4_gecis_onkosul before update of acik_donem on public.stk2_ayar
  for each row execute function public.stk2_a4_gecis_onkosul();

-- ───────────────────────────── 3. ÜCRET TANIMLARI ─────────────────────────────
-- Satır DEĞİŞMEZ: ücret değişikliği yeni satır + eskinin geçersiz kılınmasıdır (aynı işlemde; onceki_id zinciri = geçmiş). Silinmez.
-- adim_turu: 'proses' = ana proses (Tanımlar prosesler[].id), 'ara_proses' = ara proses tanımı (Tanımlar araProsesler[].id) — 485'teki
-- ana proses ücreti (urun.prosesUcretleri) ile ara proses ücreti (urun.ek.araProsesUcretleri / tanım ücreti) ayrımı korunur. Ara proses
-- tanımının carisi (cariId / ürüne özel cari değişikliği) ücreti DEĞİL işi yapanı belirler; model 2'de işi yapan atamadaki kişidir
-- (stk2_atama.personel_id) ve teslim kaydına o yazılır.
-- kapsam: 'genel' (bütün ürünler) | 'urun' (urun_id dolu). cari_id dolu = kişiye özel.
-- durum: 'ucretli' (birim_ucret > 0) | 'ucretsiz' (birim_ucret boş; açık "bu iş ücretsiz" tanımı — ücretsiz doğrulama yetkisi ister).
create table public.stk2_ucret_tanim (
  id text primary key default ('uct-' || replace(gen_random_uuid()::text, '-', '')),
  istek text not null unique,
  kapsam text not null check (kapsam in ('genel', 'urun')),
  urun_id text references public.urunler (id),
  adim_turu text not null check (adim_turu in ('proses', 'ara_proses')),
  proses_id text not null check (btrim(proses_id) <> ''),
  cari_id text references public.cariler (id),
  durum text not null check (durum in ('ucretli', 'ucretsiz')),
  birim_ucret numeric,
  para_birimi text not null default 'TRY' check (para_birimi = 'TRY'),
  onceki_id text unique references public.stk2_ucret_tanim (id),
  gerekce text,
  olusturan uuid default auth.uid(),
  olusturma timestamptz not null default now(),
  gecersiz_zamani timestamptz,
  gecersiz_eden uuid,
  gecersiz_gerekce text,
  check ((kapsam = 'urun') = (urun_id is not null)),
  check ((durum = 'ucretli' and birim_ucret > 0 and birim_ucret = round(birim_ucret, 4)) or (durum = 'ucretsiz' and birim_ucret is null)),
  check ((gecersiz_zamani is null) = (gecersiz_gerekce is null)),
  check (gecersiz_gerekce is null or btrim(gecersiz_gerekce) <> ''),
  -- Eski (ad anahtarlı) ücretten kullanıcı doğrulamasıyla doğan tanımın kaynağı (stk2_ucret_oneri_onayla). Elle tanımda boş.
  oneri_anahtari text,
  oneri_kaynak text,
  check ((oneri_anahtari is null) = (oneri_kaynak is null))
);
-- Aynı (kapsam, ürün, adım türü, proses, kişi) için tek geçerli tanım.
create unique index stk2_ucret_tanim_tek on public.stk2_ucret_tanim (kapsam, coalesce(urun_id, ''), adim_turu, proses_id, coalesce(cari_id, ''))
  where gecersiz_zamani is null;

-- Ücret işlemlerinin istek kaydı (yanıt kaybında aynı istek aynı sonucu döndürür). stk2_istek KULLANILMAZ: ücret tanımı dönemden bağımsız
-- (D0'da da hazırlanabilir) ve stk2_istek'in işlem türleri stok defterine aittir. Sonuç TUTAR TAŞIMAZ.
create table public.stk2_ucret_istek (
  istek text primary key,
  islem text not null check (islem in ('ucret_tanimla', 'ucret_kaldir', 'iscilik_tamamla', 'iscilik_ucretsiz', 'ucret_oneri_onay', 'iscilik_cakisma_coz')),
  ozet text not null,
  sonuc jsonb not null,
  kullanici uuid default auth.uid(),
  zaman timestamptz not null default now()
);

-- ───────────────────────────── 4. TESLİMDE SABİTLEME ─────────────────────────────
-- Her geçerli Teslim Al işlemi (stk2_uretim_islem tur 'teslim_al', sağlam adet > 0) için TEK satır; işlemle AYNI veritabanı işleminde
-- yazılır. Hurdaya ücret YOK (K-A4-7): adet = işlemin sağlam teslim adedi (hurda hariç).
--   durum 'sabit'    : birim ücret + tutar sabit (kaynak 'tanim' ya da sonradan 'tamamlama').
--   durum 'ucretsiz' : doğrulanmış ücretsiz (kaynak 'ucretsiz_tanim' ya da sonradan 'ucretsiz_dogrulama'); tutar YOK — 0 tutarlı satır değil.
--   durum 'tanimsiz' : ücret bulunamadı (ya da tamir işi); 0 SAYILMAZ, hakedişe giremez (K-A4-4).
--   durum 'cakismali': ilk dolu öncelik basamağında birden fazla geçerli tanım vardı — tutar SEÇİLMEDİ; adaylar cakisma_tanimlar'da, basamak
--                      oncelik'te. Hakedişe giremez; yetkili çözümle (stk2_iscilik_cakisma_coz) 'sabit' / 'ucretsiz' olur (kaynak
--                      'cakisma_cozum'); aday listesi kalıcı iz olarak kalır.
-- Telafi işi (atama.telafi_islem_id dolu) normal proses ücretini alır (K-A4-7); tamir işi (atama.tur 'tamir') her zaman tanımsız başlar
-- (485'te elle girilen tamirUcret; model 2'de sonradan tamamlama ya da ücretsiz doğrulama).
-- Teslim geri alınırsa (işlem iptal) satır iptal olur (bu dilimde hakediş yok; sonraki dilimde kesin hakedişe girmiş satır sessizce
-- değişmez — K-A4-7).
create table public.stk2_iscilik_kayit (
  id text primary key default ('isk-' || replace(gen_random_uuid()::text, '-', '')),
  islem_id text not null unique references public.stk2_uretim_islem (id),
  donem_id text not null references public.stk2_donem (id),
  uretim_id text not null references public.stk2_uretim (uretim_id),
  urun_id text,
  adim_id text not null references public.stk2_uretim_adim (id),
  adim_turu text not null check (adim_turu in ('proses', 'ara_proses')),
  proses_id text not null,
  atama_id text not null references public.stk2_atama (id),
  atama_tur text not null check (atama_tur in ('normal', 'tamir')),
  telafi boolean not null,
  personel_id text not null,
  usta_rol text,
  adet numeric not null check (adet > 0),
  durum text not null check (durum in ('sabit', 'ucretsiz', 'tanimsiz', 'cakismali')),
  kaynak text check (kaynak in ('tanim', 'tamamlama', 'ucretsiz_tanim', 'ucretsiz_dogrulama', 'cakisma_cozum')),
  tanim_id text references public.stk2_ucret_tanim (id),
  oncelik smallint check (oncelik between 1 and 4),
  cakisma_tanimlar text[],
  -- Teslim anındaki aday değerleri (kullanıcı, A4/1 kabul turu: "Sonradan pasife alınmış aday, teslim anındaki sabitlenmiş değerleriyle
  -- değerlendirilebilir; güncel tanım değişiklikleri eski tutarı değiştirmesin"). [{tanim_id, durum, birim_ucret}] kimlik sırasıyla; teslimde
  -- yazılır, bir daha DEĞİŞMEZ (yazma koruması izinli sütunlar dışında tutar). Çözüm ücreti buradan okur, tanım tablosundan değil.
  cakisma_degerler jsonb,
  birim_ucret numeric,
  tutar numeric,
  olusturma timestamptz not null default now(),
  guncelleme timestamptz,
  iptal boolean not null default false,
  iptal_zamani timestamptz,
  check (iptal = (iptal_zamani is not null)),
  check ((durum in ('tanimsiz', 'cakismali') and kaynak is null and tanim_id is null and birim_ucret is null and tutar is null)
      or (durum = 'ucretsiz' and kaynak in ('ucretsiz_tanim', 'ucretsiz_dogrulama', 'cakisma_cozum') and birim_ucret is null and tutar is null)
      or (durum = 'sabit' and kaynak in ('tanim', 'tamamlama', 'cakisma_cozum') and birim_ucret > 0 and tutar = round(adet * birim_ucret, 2))),
  check ((coalesce(kaynak, '') in ('tanim', 'ucretsiz_tanim', 'cakisma_cozum')) = (tanim_id is not null)),
  check ((oncelik is null) = (tanim_id is null and cakisma_tanimlar is null)),
  check (cakisma_tanimlar is null or cardinality(cakisma_tanimlar) >= 2),
  check ((durum = 'cakismali' or coalesce(kaynak, '') = 'cakisma_cozum') = (cakisma_tanimlar is not null)),
  check (coalesce(kaynak, '') <> 'cakisma_cozum' or tanim_id = any (cakisma_tanimlar)),
  check ((cakisma_tanimlar is null) = (cakisma_degerler is null)),
  check (cakisma_degerler is null or (jsonb_typeof(cakisma_degerler) = 'array' and jsonb_array_length(cakisma_degerler) = cardinality(cakisma_tanimlar)))
);
create index stk2_iscilik_kayit_durum on public.stk2_iscilik_kayit (durum) where not iptal;

-- Durum değişiminin izi (tamamlama, ücretsiz doğrulama, iptal): kim, ne zaman, neden. Silinmez, değişmez.
create table public.stk2_iscilik_iz (
  id bigserial primary key,
  kayit_id text not null references public.stk2_iscilik_kayit (id),
  istek text unique,
  olay text not null check (olay in ('tamamla', 'ucretsiz_dogrula', 'iptal', 'cakisma_coz')),
  eski_durum text not null,
  yeni_durum text not null,
  birim_ucret numeric,
  gerekce text,
  eski jsonb,   -- çakışma çözümünde ZORUNLU: kaydın çözüm öncesi değerleri (durum, kaynak, tanım, basamak, birim ücret, tutar, adaylar)
  yeni jsonb,   -- ve çözüm sonrası değerleri. İz silinmez, değişmez.
  yapan uuid default auth.uid(),
  zaman timestamptz not null default now(),
  check (olay = 'iptal' or (gerekce is not null and btrim(gerekce) <> '')),
  check (olay <> 'cakisma_coz' or (eski is not null and yeni is not null))
);

-- Yazma koruması: tablolara yalnız A4 işlevleri yazar (işlem içi bayrak stk2.a4). Doğrudan yazma — sahibi bile olsa — reddedilir.
-- Satır silinmez. Güncelleme yalnız izinli geçişlerle: tanımda geçersiz kılma (bir kez), kayıtta tanimsiz → sabit / ucretsiz ve iptal.
create function public.stk2_a4_yazma_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(current_setting('stk2.a4', true), '') <> '1' then
    raise exception '% tablosuna doğrudan yazılamaz (yalnız A4 işlevleri yazar) — kayıt yapılmadı', tg_table_name using errcode = 'M2425';
  end if;
  if tg_op = 'DELETE' then
    raise exception '% satırı silinemez — kayıt yapılmadı', tg_table_name using errcode = 'M2425';
  end if;
  if tg_op = 'UPDATE' then
    if tg_table_name = 'stk2_ucret_tanim' then
      if old.gecersiz_zamani is not null or (to_jsonb(new) - array['gecersiz_zamani', 'gecersiz_eden', 'gecersiz_gerekce'])
         is distinct from (to_jsonb(old) - array['gecersiz_zamani', 'gecersiz_eden', 'gecersiz_gerekce']) then
        raise exception 'Ücret tanımı değişmez (yalnız bir kez geçersiz kılınır; değişiklik yeni tanımdır) — kayıt yapılmadı' using errcode = 'M2425';
      end if;
    elsif tg_table_name = 'stk2_iscilik_kayit' then
      if (to_jsonb(new) - array['durum', 'kaynak', 'tanim_id', 'birim_ucret', 'tutar', 'guncelleme', 'iptal', 'iptal_zamani'])
         is distinct from (to_jsonb(old) - array['durum', 'kaynak', 'tanim_id', 'birim_ucret', 'tutar', 'guncelleme', 'iptal', 'iptal_zamani'])
         or old.iptal
         or (new.durum is distinct from old.durum and (old.durum not in ('tanimsiz', 'cakismali') or new.iptal))
         or (new.durum is not distinct from old.durum
             and (new.kaynak, new.tanim_id, new.birim_ucret, new.tutar) is distinct from (old.kaynak, old.tanim_id, old.birim_ucret, old.tutar))
         or (new.tanim_id is distinct from old.tanim_id and old.durum <> 'cakismali') then
        raise exception 'İşçilik kaydı bu şekilde değiştirilemez (yalnız tanımsız / çakışmalı → sabit / ücretsiz ya da iptal) — kayıt yapılmadı' using errcode = 'M2425';
      end if;
    else
      raise exception '% satırı değiştirilemez — kayıt yapılmadı', tg_table_name using errcode = 'M2425';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger stk2_a4_yazma_koru before insert or update or delete on public.stk2_ucret_tanim
  for each row execute function public.stk2_a4_yazma_koru();
create trigger stk2_a4_yazma_koru before insert or update or delete on public.stk2_iscilik_kayit
  for each row execute function public.stk2_a4_yazma_koru();
create trigger stk2_a4_yazma_koru before insert or update or delete on public.stk2_iscilik_iz
  for each row execute function public.stk2_a4_yazma_koru();
create trigger stk2_a4_yazma_koru before insert or update or delete on public.stk2_ucret_istek
  for each row execute function public.stk2_a4_yazma_koru();

-- Yetki yardımcıları. stk2_yetki ile aynı kural (oturumsuz / service_role geçer; yoksa yetki_var_mi(['ucret'], işlem)).
create function public.stk2_a4_izin(p_islem text) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.jwt() is null or auth.jwt() ->> 'role' = 'service_role' then return true; end if;
  return coalesce(public.yetki_var_mi(array['ucret'], p_islem), false);
end $$;

-- GEÇMİŞİN İLGİLİ BELGE YETKİSİ (1-E kapanış turu). Kullanıcı: "Ücret görme tek başına bütün belgelerin geçmişini açmasın; ilgili belgeyi
-- görme hakkı da aransın." Ücret görme (ucret.gor) AYRICA şarttır; bu yardımcı yalnız "geçmişin konusu olan belgeyi görebilir mi" sorusunu
-- yanıtlar. Modül görüntüleme yetkileri uygulamanın sekme kapısıyla aynı anahtarlardır (100 SEKME_MODULU; Yönetici hepsine sahip —
-- yetki_var_mi). Tablo (BENİM SEÇİMİM — hangi modülün "ilgili belge" sayıldığı; 230 §3a):
--   ücret tanımı      proses / ara proses tanımı her zaman      → tanimlar.goruntuleme
--                     ürüne özel (kapsam 'urun')                 → + stok.goruntuleme   (ürün kartı / Modelhane stok modülünde)
--                     kişiye özel (cari_id dolu)                 → + cari.goruntuleme
--   işçilik kaydı     üretim                                     → uretim.goruntuleme
--                     işi yapan kişi (personel / fason; cari)    → + cari.goruntuleme
create function public.stk2_a4_modul_gor(p_modul text) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.jwt() is null or auth.jwt() ->> 'role' = 'service_role' then return true; end if;
  return coalesce(public.yetki_var_mi(array[p_modul], 'goruntuleme'), false);
end $$;
create function public.stk2_a4_tanim_belge_gor(p_kapsam text, p_cari text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.stk2_a4_modul_gor('tanimlar')
     and (p_kapsam is distinct from 'urun' or public.stk2_a4_modul_gor('stok'))
     and (p_cari is null or public.stk2_a4_modul_gor('cari'))
$$;

-- İŞÇİLİK BELGESİ (E2–E4 turu; kullanıcı, 14 Aralık: "İşçilik listesinde ücret görme + Üretim ve Cari görüntüleme yetkilerini sunucuda birlikte
-- denetle. Yetkisiz belge ve kişi bilgilerini de döndürme; yalnız tutarı gizlemekle yetinme."). İşçilik kaydı bir üretim belgesine (üretim, ürün,
-- adım) ve bir kişiye (usta) bağlıdır: liste ve kayda dokunan yazmalar ikisini görme hakkını ister; eksikse 42501 ve HİÇ satır dönmez
-- (tutarı boş, kimliği dolu satır döndürmek kimin hangi işi yaptığını yetkisize açardı). Yazmalara da uygulanması BENİM SEÇİMİM:
-- göremediği kaydı tamamlayan / doğrulayan / çözen olmasın. Sıra: ücret yetkisi → belge → varlık.
create function public.stk2_a4_iscilik_belge() returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not (public.stk2_a4_modul_gor('uretim') and public.stk2_a4_modul_gor('cari')) then
    raise exception 'İşçilik kayıtları için ilgili belgeleri görme yetkiniz yok (gereken: uretim görüntüleme ve cari görüntüleme)' using errcode = '42501';
  end if;
end $$;

-- Ücret arama (öncelik yukarıda). Döner: tanım kimliği, durum, birim ücret, öncelik basamağı (1..4); bulunamazsa tek satır, tanım boş.
-- SESSİZ SEÇİM YOK (kullanıcı, 4. ve 5. tur): ilk dolu basamakta birden fazla geçerli tanım varsa — tekil dizin (stk2_ucret_tanim_tek) bunu
-- normalde engeller; dizin bozulmuş / kaldırılmış ya da veri elle bozulmuşsa — hangisinin alınacağı SEÇİLMEZ: durum 'cakisma', tanım ve
-- ücret BOŞ, basamak ve aday kimlikleri (adaylar) dolu döner. Hata FIRLATMAZ: fiziksel teslim durmaz (teslim kaydı 'cakismali' doğar).
-- İç işlev: uygulama rollerine AÇILMAZ (sonuç tutar taşır).
create function public.stk2_a4_ucret_bul(p_urun text, p_adim_turu text, p_proses text, p_cari text,
  out tanim_id text, out durum text, out birim_ucret numeric, out oncelik smallint, out adaylar text[])
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  s record;
  v_n int;
  v_idler text[];
begin
  for s in select * from (values (1::smallint, 'urun', true), (2::smallint, 'urun', false), (3::smallint, 'genel', true), (4::smallint, 'genel', false))
             x (o, kapsam, kisili) order by o loop
    select count(*), array_agg(t.id order by t.id) into v_n, v_idler
      from public.stk2_ucret_tanim t
      where t.gecersiz_zamani is null and t.kapsam = s.kapsam and t.adim_turu = p_adim_turu and t.proses_id = p_proses
        and (s.kapsam = 'genel' or t.urun_id = p_urun)
        and (case when s.kisili then t.cari_id = p_cari else t.cari_id is null end);
    if v_n > 1 then
      durum := 'cakisma'; oncelik := s.o; adaylar := v_idler;
      return;
    elsif v_n = 1 then
      select t.id, t.durum, t.birim_ucret, s.o into tanim_id, durum, birim_ucret, oncelik
        from public.stk2_ucret_tanim t
        where t.gecersiz_zamani is null and t.kapsam = s.kapsam and t.adim_turu = p_adim_turu and t.proses_id = p_proses
          and (s.kapsam = 'genel' or t.urun_id = p_urun)
          and (case when s.kisili then t.cari_id = p_cari else t.cari_id is null end);
      return;
    end if;
  end loop;
  return;
end $$;

-- TESLİMDE SABİTLEME: stk2_uretim_islem'e Teslim Al satırı yazıldığında (stk2_teslim_al içinde, aynı işlem) işçilik kaydını yazar.
create function public.stk2_a4_teslim_sabitle() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  a public.stk2_atama;
  d public.stk2_uretim_adim;
  v_urun text;
  v_turu text;
  v_tanim text;
  v_tdurum text;
  v_birim numeric;
  v_oncelik smallint;
  v_durum text;
  v_kaynak text;
  v_adaylar text[];
  v_degerler jsonb;
begin
  if new.tur <> 'teslim_al' or new.atama_id is null or new.adet <= 0 then return null; end if;
  select * into a from public.stk2_atama where id = new.atama_id;
  select * into d from public.stk2_uretim_adim where id = a.adim_id;
  select urun_id into v_urun from public.uretim where id = new.uretim_id;
  v_turu := case when d.ara_proses_id is not null then 'ara_proses' else 'proses' end;
  if a.tur = 'tamir' then
    v_durum := 'tanimsiz';
  else
    select u.tanim_id, u.durum, u.birim_ucret, u.oncelik, u.adaylar into v_tanim, v_tdurum, v_birim, v_oncelik, v_adaylar
      from public.stk2_a4_ucret_bul(v_urun, v_turu, d.proses_id, a.personel_id) u;
    if v_tdurum = 'cakisma' then v_durum := 'cakismali';   -- teslim durmaz; tutar seçilmez (kullanıcı, 5. tur)
    elsif v_tanim is null then v_durum := 'tanimsiz';
    elsif v_tdurum = 'ucretsiz' then v_durum := 'ucretsiz'; v_kaynak := 'ucretsiz_tanim';
    else v_durum := 'sabit'; v_kaynak := 'tanim';
    end if;
  end if;
  if v_durum = 'cakismali' then
    -- Aday değerleri teslim anında, aynı işlemde sabitlenir (sonraki tanım değişikliği bunları değiştirmez).
    select jsonb_agg(jsonb_build_object('tanim_id', t.id, 'durum', t.durum, 'birim_ucret', t.birim_ucret) order by t.id) into v_degerler
      from public.stk2_ucret_tanim t where t.id = any (v_adaylar);
  end if;
  perform set_config('stk2.a4', '1', true);
  insert into public.stk2_iscilik_kayit (islem_id, donem_id, uretim_id, urun_id, adim_id, adim_turu, proses_id, atama_id, atama_tur, telafi,
    personel_id, usta_rol, adet, durum, kaynak, tanim_id, oncelik, cakisma_tanimlar, cakisma_degerler, birim_ucret, tutar)
  values (new.id, new.donem_id, new.uretim_id, v_urun, d.id, v_turu, d.proses_id, a.id, a.tur, a.telafi_islem_id is not null,
    a.personel_id, a.usta_rol, new.adet, v_durum, v_kaynak,
    case when v_durum in ('sabit', 'ucretsiz') then v_tanim end, case when v_durum <> 'tanimsiz' then v_oncelik end,
    case when v_durum = 'cakismali' then v_adaylar end, v_degerler,
    case when v_durum = 'sabit' then v_birim end, case when v_durum = 'sabit' then round(new.adet * v_birim, 2) end);
  return null;
end $$;

-- Teslim geri alındığında (işlem iptal) kayıt da iptal; iz yazılır.
create function public.stk2_a4_teslim_iptal() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  k public.stk2_iscilik_kayit;
begin
  if not (new.iptal and not old.iptal) or new.tur <> 'teslim_al' then return null; end if;
  select * into k from public.stk2_iscilik_kayit where islem_id = new.id for update;
  if not found or k.iptal then return null; end if;
  perform set_config('stk2.a4', '1', true);
  update public.stk2_iscilik_kayit set iptal = true, iptal_zamani = now(), guncelleme = now() where id = k.id;
  insert into public.stk2_iscilik_iz (kayit_id, olay, eski_durum, yeni_durum) values (k.id, 'iptal', k.durum, k.durum);
  return null;
end $$;

create trigger stk2_a4_teslim_sabitle after insert on public.stk2_uretim_islem
  for each row execute function public.stk2_a4_teslim_sabitle();
create trigger stk2_a4_teslim_iptal after update of iptal on public.stk2_uretim_islem
  for each row execute function public.stk2_a4_teslim_iptal();

-- ───────────────────────────── 5. YAZMA İŞLEVLERİ ─────────────────────────────
-- Ortak istek kalıbı: yük nesne, tanınmayan alan ret (M2420), istek zorunlu; aynı istek + aynı içerik → ilk sonuç; farklı içerik → M2426.
create function public.stk2_a4_istek(p jsonb, p_islem text, p_alanlar text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_istek text;
  v_var public.stk2_ucret_istek;
  v_anahtar text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Yük nesne olmalı' using errcode = 'M2420'; end if;
  select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(p) k where not (k = any (p_alanlar || array['istek']));
  if v_anahtar is not null then
    raise exception 'Tanınmayan alan: % — istek reddedildi (sessizce yok sayılmaz)', v_anahtar using errcode = 'M2420';
  end if;
  v_istek := btrim(coalesce(p ->> 'istek', ''));
  if v_istek = '' then raise exception 'İstek kimliği zorunlu' using errcode = 'M2420'; end if;
  perform pg_advisory_xact_lock(hashtextextended('stk2a4:' || v_istek, 0));
  select * into v_var from public.stk2_ucret_istek where istek = v_istek;
  if found then
    -- SAHİPLİK (A4/2 kabul öncesi tur, kullanıcı: "Kayıtlı istek sonucu döndürülmeden önce güncel yetki, işlem türü ve gerekiyorsa sahiplik
    -- denetlensin"). Kayıtlı sonuç yalnız isteği yazan kullanıcıya yeniden döner; başkasının istek kimliğini bilen (aynı gövdeyle bile) sonucu
    -- alamaz, yeni kayıt da oluşmaz. Oturumsuz çağrı (sınama / bakım; auth.uid() boş) bu denetimden muaf — yetki kuralıyla aynı (stk2_a4_izin).
    -- Güncel yetki ÇAĞIRAN uçta, bu işlevden ÖNCE denetlenir (yetkisi kaldırılmış kullanıcı kendi eski sonucunu da alamaz).
    if auth.uid() is not null and v_var.kullanici is distinct from auth.uid() then
      raise exception 'Bu istek kimliği başka bir kullanıcıya ait (%) — sonuç döndürülmedi, kayıt yapılmadı', v_istek using errcode = 'M2426';
    end if;
    if v_var.islem = p_islem and v_var.ozet = md5((p - 'istek')::text) then return v_var.sonuc; end if;
    raise exception 'Aynı istek kimliği farklı içerikle geldi (%) — kayıt yapılmadı', v_istek using errcode = 'M2426';
  end if;
  return null;
end $$;

create function public.stk2_a4_istek_kapat(p jsonb, p_islem text, p_sonuc jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform set_config('stk2.a4', '1', true);
  insert into public.stk2_ucret_istek (istek, islem, ozet, sonuc) values (btrim(p ->> 'istek'), p_islem, md5((p - 'istek')::text), p_sonuc);
  return p_sonuc;
end $$;

create function public.stk2_a4_gerekce(p jsonb) returns text
language plpgsql immutable set search_path = public, pg_temp as $$
declare
  v text := nullif(btrim(coalesce(p ->> 'gerekce', '')), '');
begin
  if v is null then raise exception 'Gerekçe zorunlu' using errcode = 'M2424'; end if;
  return v;
end $$;

-- ÜCRET TANIMLA / DEĞİŞTİR. Yük: {istek, kapsam: genel|urun, urun_id?, adim_turu: proses|ara_proses, proses_id, cari_id?, durum: ucretli|ucretsiz,
--   birim_ucret? (ücretli), onceki_id? (değiştirmede ZORUNLU: ekranın gördüğü geçerli tanım), gerekce? (değiştirmede ve ücretsizde zorunlu)}
-- Yetki: ücretli → ucret.tanimla; ücretsiz → ucret.ucretsiz_dogrula (açık "ücretsiz" kararı ayrı yetki; K-A4-10); her ikisinde EK olarak ucret.gor (Q2).
-- Aynı anahtarda geçerli tanım varsa onceki_id onunla AYNI olmalı (bayat ekran değişiklik yazmasın, M2422); eski tanım aynı işlemde
-- geçersiz kılınır, yenisi onceki_id ile bağlanır. Teslimde sabitlenmiş kayıtlar DEĞİŞMEZ (yeni ücret yalnız sonraki teslimlere).
-- Dönüş: {id, istek} — birim ücret / tutar DÖNMEZ.
create function public.stk2_ucret_tanimla(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_kapsam text := p ->> 'kapsam';
  v_urun text := nullif(btrim(coalesce(p ->> 'urun_id', '')), '');
  v_turu text := p ->> 'adim_turu';
  v_proses text := nullif(btrim(coalesce(p ->> 'proses_id', '')), '');
  v_cari text := nullif(btrim(coalesce(p ->> 'cari_id', '')), '');
  v_durum text := p ->> 'durum';
  v_ucret numeric;
  v_eski public.stk2_ucret_tanim;
  v_gerekce text := nullif(btrim(coalesce(p ->> 'gerekce', '')), '');
  v_id text;
begin
  -- YETKİ İSTEK DEFTERİNDEN ÖNCE (A4/2 kabul öncesi tur): kayıtlı sonuç da güncel yetkiyle döner. Durum yükten okunur (yeniden gönderimde
  -- yük aynıdır; farklıysa defter M2426 verir), yani tekrar da ilk işlemin istediği yetkiyi ister.
  if v_durum = 'ucretsiz' then
    perform public.stk2_yetki(array['ucret'], 'ucretsiz_dogrula');
  else
    perform public.stk2_yetki(array['ucret'], 'tanimla');
  end if;
  -- Kullanıcı kararı Q2 (1-E turu): tanım yazma / değiştirme kendi yazma yetkisine EK olarak ücret görme ister — değiştirmek için mevcut
  -- tanımı (onceki_id, değeri) görmek gerekir; görmediği ücreti yazan / değiştiren olmasın.
  perform public.stk2_yetki(array['ucret'], 'gor');
  v_onceki := public.stk2_a4_istek(p, 'ucret_tanimla',
    array['kapsam', 'urun_id', 'adim_turu', 'proses_id', 'cari_id', 'durum', 'birim_ucret', 'onceki_id', 'gerekce']);
  if v_onceki is not null then
    -- Değiştirme tekrarı: eski tanımın türünün kaldırma yetkisi de güncel olmalı (ilk işlemdeki E2–E4 kuralı).
    if nullif(p ->> 'onceki_id', '') is not null then
      perform public.stk2_yetki(array['ucret'], case when (select x.durum from public.stk2_ucret_tanim x where x.id = p ->> 'onceki_id') = 'ucretsiz'
        then 'ucretsiz_dogrula' else 'tanimla' end);
    end if;
    return v_onceki;
  end if;
  if v_kapsam is null or v_kapsam not in ('genel', 'urun') then raise exception 'Kapsam genel ya da urun olmalı' using errcode = 'M2420'; end if;
  if (v_kapsam = 'urun') <> (v_urun is not null) then
    raise exception 'Ürüne özel tanımda ürün zorunlu, genel tanımda ürün verilmez' using errcode = 'M2420';
  end if;
  if v_turu is null or v_turu not in ('proses', 'ara_proses') then raise exception 'Adım türü proses ya da ara_proses olmalı' using errcode = 'M2420'; end if;
  if v_durum is null or v_durum not in ('ucretli', 'ucretsiz') then raise exception 'Durum ucretli ya da ucretsiz olmalı' using errcode = 'M2420'; end if;
  if v_urun is not null and not exists (select 1 from public.urunler where id = v_urun) then
    raise exception 'Ürün bulunamadı: %', v_urun using errcode = 'M2420';
  end if;
  if v_cari is not null and not exists (select 1 from public.cariler where id = v_cari) then
    raise exception 'Cari bulunamadı: %', v_cari using errcode = 'M2420';
  end if;
  -- Proses kimliği Tanımlar'da, doğru listede olmalı (ad değil KİMLİK; ana / ara karışmaz).
  if v_proses is null or not exists (select 1 from public.tanimlar t,
       jsonb_array_elements(case when jsonb_typeof(t.veri -> (case when v_turu = 'proses' then 'prosesler' else 'araProsesler' end)) = 'array'
                                 then t.veri -> (case when v_turu = 'proses' then 'prosesler' else 'araProsesler' end) else '[]'::jsonb end) x
       where x ->> 'id' = v_proses) then
    raise exception '% kimliği Tanımlar''da bulunamadı: % — ücret ad ile değil kimlikle tanımlanır',
      case when v_turu = 'proses' then 'Proses' else 'Ara proses' end, coalesce(v_proses, '(boş)') using errcode = 'M2420';
  end if;
  if v_durum = 'ucretli' then
    begin
      v_ucret := (p ->> 'birim_ucret')::numeric;
    exception when others then
      raise exception 'Birim ücret sayı olmalı' using errcode = 'M2420';
    end;
    if v_ucret is null or v_ucret <= 0 then
      raise exception 'Ücretli tanımda birim ücret sıfırdan büyük olmalı (ücretsiz iş "ücretsiz" tanımıyla ayrı yetkiyle kaydedilir)' using errcode = 'M2420';
    end if;
    if v_ucret <> round(v_ucret, 4) then raise exception 'Birim ücret en çok 4 ondalık' using errcode = 'M2420'; end if;
  else
    if p ? 'birim_ucret' and p -> 'birim_ucret' <> 'null'::jsonb then
      raise exception 'Ücretsiz tanımda birim ücret verilmez' using errcode = 'M2420';
    end if;
    if v_gerekce is null then raise exception 'Gerekçe zorunlu (ücretsiz tanım)' using errcode = 'M2424'; end if;
  end if;
  -- Aynı anahtarın geçerli tanımı (satır kilidiyle; eşzamanlı ikinci değişiklik bekler, sonra bayat sayılır).
  select * into v_eski from public.stk2_ucret_tanim t
    where t.gecersiz_zamani is null and t.kapsam = v_kapsam and coalesce(t.urun_id, '') = coalesce(v_urun, '') and t.adim_turu = v_turu
      and t.proses_id = v_proses and coalesce(t.cari_id, '') = coalesce(v_cari, '')
    for update;
  if found then
    -- E2–E4 turu: değiştirmek eskisini kaldırmaktır — eski tanımın türünün kaldırma yetkisi de gerekir (ücretsizi ücretliyle değiştiren
    -- ucretsiz_dogrula, ücretliyi ücretsizle değiştiren tanimla ister). Yoksa kaldırma kuralı (stk2_ucret_tanim_kaldir) değiştirerek dolanılırdı.
    perform public.stk2_yetki(array['ucret'], case when v_eski.durum = 'ucretsiz' then 'ucretsiz_dogrula' else 'tanimla' end);
    if nullif(p ->> 'onceki_id', '') is distinct from v_eski.id then
      raise exception 'Bu kapsamda geçerli ücret tanımı var (%): değiştirmek için ekranın gördüğü tanım (onceki_id) ve gerekçe gönderilir — kayıt yapılmadı',
        v_eski.id using errcode = 'M2422';
    end if;
    if v_gerekce is null then raise exception 'Gerekçe zorunlu (ücret değişikliği)' using errcode = 'M2424'; end if;
    perform set_config('stk2.a4', '1', true);
    update public.stk2_ucret_tanim set gecersiz_zamani = now(), gecersiz_eden = auth.uid(), gecersiz_gerekce = 'yerine yeni tanım: ' || v_gerekce
      where id = v_eski.id;
  elsif nullif(p ->> 'onceki_id', '') is not null then
    raise exception 'Önceki tanım geçerli değil (değişmiş ya da kaldırılmış: %) — ekranı yenileyin; kayıt yapılmadı', p ->> 'onceki_id' using errcode = 'M2422';
  end if;
  perform set_config('stk2.a4', '1', true);
  begin
    insert into public.stk2_ucret_tanim (istek, kapsam, urun_id, adim_turu, proses_id, cari_id, durum, birim_ucret, onceki_id, gerekce)
      values (btrim(p ->> 'istek'), v_kapsam, v_urun, v_turu, v_proses, v_cari, v_durum, case when v_durum = 'ucretli' then v_ucret end,
        case when v_eski.id is not null then v_eski.id end, v_gerekce)
      returning id into v_id;
  exception when unique_violation then
    raise exception 'Bu kapsamda aynı anda başka bir ücret tanımı yazıldı — ekranı yenileyin; kayıt yapılmadı' using errcode = 'M2422';
  end;
  return public.stk2_a4_istek_kapat(p, 'ucret_tanimla', jsonb_build_object('id', v_id, 'istek', btrim(p ->> 'istek')));
end $$;

-- ÜCRET TANIMINI KALDIR (geçersiz kıl). Yük: {istek, tanim_id, gerekce}. Yetki: tanımın türüne göre (ücretli → tanimla, ücretsiz →
-- ucretsiz_dogrula) + ucret.gor (Q2). Sabitlenmiş kayıtlar değişmez.
-- E2 turu (14 Aralık): önceki gövde ücretsiz tanımda da ÖNCE ucret.tanimla istiyordu — 230 §3 tablosundan ("ücretsiz tanım yaz / kaldır =
-- ucretsiz_dogrula + gor") dardı; yazma işlevi (stk2_ucret_tanimla) ile de tutarsızdı. Artık yetki tanım okunduktan sonra türüne göre denetlenir.
-- Sıra: önce gor (görmeyen kimliğin varlığını öğrenmez; yetkisize 42501), sonra varlık, sonra türün yetkisi.
create function public.stk2_ucret_tanim_kaldir(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  t public.stk2_ucret_tanim;
  v_gerekce text;
begin
  if not (public.stk2_a4_izin('tanimla') or public.stk2_a4_izin('ucretsiz_dogrula')) then
    perform public.stk2_yetki(array['ucret'], 'tanimla');
  end if;
  perform public.stk2_yetki(array['ucret'], 'gor');   -- Q2: görmediği tanımı kaldıran olmasın
  -- Yetki defterden önce (A4/2 kabul öncesi tur). Tekrar, kaldırılan tanımın TÜRÜNE göre güncel yetkiyi de ister (ilk işlemdeki gibi).
  v_onceki := public.stk2_a4_istek(p, 'ucret_kaldir', array['tanim_id', 'gerekce']);
  if v_onceki is not null then
    perform public.stk2_yetki(array['ucret'], case when (select x.durum from public.stk2_ucret_tanim x where x.id = v_onceki ->> 'id') = 'ucretsiz'
      then 'ucretsiz_dogrula' else 'tanimla' end);
    return v_onceki;
  end if;
  select * into t from public.stk2_ucret_tanim where id = p ->> 'tanim_id' for update;
  if not found then raise exception 'Ücret tanımı bulunamadı: %', coalesce(p ->> 'tanim_id', '(boş)') using errcode = 'M2421'; end if;
  perform public.stk2_yetki(array['ucret'], case when t.durum = 'ucretsiz' then 'ucretsiz_dogrula' else 'tanimla' end);
  if t.gecersiz_zamani is not null then raise exception 'Ücret tanımı zaten geçersiz: %', t.id using errcode = 'M2421'; end if;
  v_gerekce := public.stk2_a4_gerekce(p);
  perform set_config('stk2.a4', '1', true);
  update public.stk2_ucret_tanim set gecersiz_zamani = now(), gecersiz_eden = auth.uid(), gecersiz_gerekce = v_gerekce where id = t.id;
  return public.stk2_a4_istek_kapat(p, 'ucret_kaldir', jsonb_build_object('id', t.id, 'istek', btrim(p ->> 'istek')));
end $$;

-- TANIMSIZ TESLİME ÜCRET YAZ (tamamla). Yük: {istek, kayit_id, birim_ucret, gerekce}. Yetki: ucret.tamamla. Yalnız iptal olmamış
-- 'tanimsiz' kayıt; sonuç 'sabit' (kaynak 'tamamlama'), tutar sunucuda hesaplanır (istemci tutarına güvenilmez). Dönüş tutar taşımaz.
create function public.stk2_iscilik_tamamla(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  k public.stk2_iscilik_kayit;
  v_ucret numeric;
  v_gerekce text;
begin
  perform public.stk2_yetki(array['ucret'], 'tamamla');   -- yetki + belge defterden önce (A4/2 kabul öncesi tur)
  perform public.stk2_a4_iscilik_belge();
  v_onceki := public.stk2_a4_istek(p, 'iscilik_tamamla', array['kayit_id', 'birim_ucret', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  v_gerekce := public.stk2_a4_gerekce(p);
  begin
    v_ucret := (p ->> 'birim_ucret')::numeric;
  exception when others then
    raise exception 'Birim ücret sayı olmalı' using errcode = 'M2420';
  end;
  if v_ucret is null or v_ucret <= 0 then
    raise exception 'Birim ücret sıfırdan büyük olmalı (ücretsiz iş ayrı yetkiyle "ücretsiz doğrula" ile kapanır)' using errcode = 'M2420';
  end if;
  if v_ucret <> round(v_ucret, 4) then raise exception 'Birim ücret en çok 4 ondalık' using errcode = 'M2420'; end if;
  select * into k from public.stk2_iscilik_kayit where id = p ->> 'kayit_id' for update;
  if not found then raise exception 'İşçilik kaydı bulunamadı: %', coalesce(p ->> 'kayit_id', '(boş)') using errcode = 'M2423'; end if;
  if k.iptal then raise exception 'İşçilik kaydı iptal (teslim geri alınmış): %', k.id using errcode = 'M2423'; end if;
  if k.durum <> 'tanimsiz' then
    raise exception 'Yalnız ücreti tanımsız teslim tamamlanır (bu kayıt: %) — kayıt yapılmadı',
      case k.durum when 'sabit' then 'ücret sabit' when 'cakismali' then 'ücret çakışmalı; çakışma çözümüyle kapanır' else 'ücretsiz' end
      using errcode = 'M2423';
  end if;
  perform set_config('stk2.a4', '1', true);
  update public.stk2_iscilik_kayit set durum = 'sabit', kaynak = 'tamamlama', birim_ucret = v_ucret, tutar = round(k.adet * v_ucret, 2),
    guncelleme = now() where id = k.id;
  insert into public.stk2_iscilik_iz (kayit_id, istek, olay, eski_durum, yeni_durum, birim_ucret, gerekce)
    values (k.id, btrim(p ->> 'istek'), 'tamamla', 'tanimsiz', 'sabit', v_ucret, v_gerekce);
  return public.stk2_a4_istek_kapat(p, 'iscilik_tamamla', jsonb_build_object('kayit_id', k.id, 'durum', 'sabit', 'istek', btrim(p ->> 'istek')));
end $$;

-- TANIMSIZ TESLİMİ ÜCRETSİZ DOĞRULA. Yük: {istek, kayit_id, gerekce}. Yetki: ucret.ucretsiz_dogrula. Sonuç 'ucretsiz' (kaynak
-- 'ucretsiz_dogrulama'): "ücretsiz — kapandı" (K-A4-8); hakediş ya da 0 tutarlı cari satırı oluşturmaz.
create function public.stk2_iscilik_ucretsiz_dogrula(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  k public.stk2_iscilik_kayit;
  v_gerekce text;
begin
  perform public.stk2_yetki(array['ucret'], 'ucretsiz_dogrula');   -- yetki + belge defterden önce (A4/2 kabul öncesi tur)
  perform public.stk2_a4_iscilik_belge();
  v_onceki := public.stk2_a4_istek(p, 'iscilik_ucretsiz', array['kayit_id', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  v_gerekce := public.stk2_a4_gerekce(p);
  select * into k from public.stk2_iscilik_kayit where id = p ->> 'kayit_id' for update;
  if not found then raise exception 'İşçilik kaydı bulunamadı: %', coalesce(p ->> 'kayit_id', '(boş)') using errcode = 'M2423'; end if;
  if k.iptal then raise exception 'İşçilik kaydı iptal (teslim geri alınmış): %', k.id using errcode = 'M2423'; end if;
  if k.durum <> 'tanimsiz' then
    raise exception 'Yalnız ücreti tanımsız teslim ücretsiz doğrulanır (bu kayıt: %) — kayıt yapılmadı',
      case k.durum when 'sabit' then 'ücret sabit' when 'cakismali' then 'ücret çakışmalı; çakışma çözümüyle kapanır' else 'zaten ücretsiz' end
      using errcode = 'M2423';
  end if;
  perform set_config('stk2.a4', '1', true);
  update public.stk2_iscilik_kayit set durum = 'ucretsiz', kaynak = 'ucretsiz_dogrulama', guncelleme = now() where id = k.id;
  insert into public.stk2_iscilik_iz (kayit_id, istek, olay, eski_durum, yeni_durum, gerekce)
    values (k.id, btrim(p ->> 'istek'), 'ucretsiz_dogrula', 'tanimsiz', 'ucretsiz', v_gerekce);
  return public.stk2_a4_istek_kapat(p, 'iscilik_ucretsiz', jsonb_build_object('kayit_id', k.id, 'durum', 'ucretsiz', 'istek', btrim(p ->> 'istek')));
end $$;

-- ÇAKIŞMALI TESLİMİN YETKİLİ ÇÖZÜMÜ (kullanıcı, 5. tur ve A4/1 kabul turu). Yük: {istek, kayit_id, tanim_id, birim_ucret, gerekce}.
-- Kurallar (kullanıcı, kabul turu — "Çözüm kuralları şöyle kalsın"):
--   * Ücretli aday için ucret.tamamla, ücretsiz aday için ucret.ucretsiz_dogrula yetkisi gerekir.
--   * AYRICA ucret.gor gerekir: "kullanıcı görmediği adayı onaylamasın". Görme yetkisi olmayan çözemez (42501).
--   * Yalnız teslim anındaki adaylardan seçilir (cakisma_tanimlar). Değer, teslim anında sabitlenen cakisma_degerler'den okunur: sonradan
--     geçersiz kılınmış aday teslim anındaki ücretiyle seçilebilir; güncel tanım (onceki_id zincirinin yenisi) aday DEĞİLDİR (M2420) ve
--     eski tutarı değiştirmez.
--   * Yeni ücret gerekiyorsa aday sessizce değiştirilmez; elle ücret yolu YOK — ayrı, yetkili düzeltme yolu (bu dilimde yok; dilim 4).
--   birim_ucret : ekranda görülen ücret aynen geri gönderilir (ücretli adayda zorunlu, ücretsiz adayda verilmez); teslim anındaki değerle aynı
--                 değilse M2422 (bayat ekran yazmasın).
--   gerekce     : zorunlu (M2424).
-- Eşzamanlılık: kayıt satırı FOR UPDATE ile kilitlenir; bekleyen ikinci çözüm kilidi aldığında kaydı güncel hâliyle okur — artık 'cakismali'
-- değilse M2423 (açık ileti: zaten çözüldü). Aynı istek kimliği danışma kilidiyle sıralanır: yanıt kaybındaki tekrar ilk sonucu alır.
-- Sonuç 'sabit' (tutar sunucuda, teslim anındaki ücretle) ya da 'ucretsiz', kaynak 'cakisma_cozum'; basamak ve aday değerleri korunur. İz:
-- olay 'cakisma_coz', eski ve yeni değerler. Dönüş ve iletiler tutar taşımaz.
create function public.stk2_iscilik_cakisma_coz(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  k public.stk2_iscilik_kayit;
  v_aday jsonb;
  v_gerekce text;
  v_ucret numeric;
  v_birim numeric;
  v_durum text;
  v_eski jsonb;
  v_yeni jsonb;
begin
  if not (public.stk2_a4_izin('tamamla') or public.stk2_a4_izin('ucretsiz_dogrula')) then
    perform public.stk2_yetki(array['ucret'], 'tamamla');
  end if;
  perform public.stk2_yetki(array['ucret'], 'gor');   -- görmediği adayı onaylamasın (kullanıcı, kabul turu)
  perform public.stk2_a4_iscilik_belge();
  -- Yetki + belge defterden önce (A4/2 kabul öncesi tur). Tekrar, ilk çözümün sonucuna (sabit / ucretsiz) göre güncel yetkiyi de ister.
  v_onceki := public.stk2_a4_istek(p, 'iscilik_cakisma_coz', array['kayit_id', 'tanim_id', 'birim_ucret', 'gerekce']);
  if v_onceki is not null then
    perform public.stk2_yetki(array['ucret'], case when v_onceki ->> 'durum' = 'ucretsiz' then 'ucretsiz_dogrula' else 'tamamla' end);
    return v_onceki;
  end if;
  v_gerekce := public.stk2_a4_gerekce(p);
  select * into k from public.stk2_iscilik_kayit where id = p ->> 'kayit_id' for update;
  if not found then raise exception 'İşçilik kaydı bulunamadı: %', coalesce(p ->> 'kayit_id', '(boş)') using errcode = 'M2423'; end if;
  if k.iptal then raise exception 'İşçilik kaydı iptal (teslim geri alınmış): %', k.id using errcode = 'M2423'; end if;
  if k.durum <> 'cakismali' then
    raise exception 'Bu teslimin ücret çakışması zaten çözülmüş ya da kayıt çakışmalı değil (bu kayıt: %) — kayıt yapılmadı; ekranı yenileyin', k.durum
      using errcode = 'M2423';
  end if;
  select e into v_aday from jsonb_array_elements(k.cakisma_degerler) e where e ->> 'tanim_id' = p ->> 'tanim_id';
  if v_aday is null then
    raise exception 'Seçilen tanım bu teslimin teslim anındaki adaylarından değil (adaylar: %) — kayıt yapılmadı', array_to_string(k.cakisma_tanimlar, ', ')
      using errcode = 'M2420';
  end if;
  if v_aday ->> 'durum' = 'ucretli' then
    perform public.stk2_yetki(array['ucret'], 'tamamla');
    begin
      v_ucret := (p ->> 'birim_ucret')::numeric;
    exception when others then
      raise exception 'Birim ücret sayı olmalı' using errcode = 'M2420';
    end;
    v_birim := (v_aday ->> 'birim_ucret')::numeric;
    if v_ucret is distinct from v_birim then
      raise exception 'Ekranda görülen ücret seçilen adayın teslim anındaki ücretiyle aynı değil — ekranı yenileyin; kayıt yapılmadı' using errcode = 'M2422';
    end if;
    v_durum := 'sabit';
  else
    perform public.stk2_yetki(array['ucret'], 'ucretsiz_dogrula');
    if p ? 'birim_ucret' and p -> 'birim_ucret' <> 'null'::jsonb then
      raise exception 'Seçilen aday ücretsiz; birim ücret verilmez — ekranı yenileyin; kayıt yapılmadı' using errcode = 'M2422';
    end if;
    v_durum := 'ucretsiz';
  end if;
  v_eski := jsonb_build_object('durum', k.durum, 'kaynak', k.kaynak, 'tanim_id', k.tanim_id, 'oncelik', k.oncelik, 'birim_ucret', k.birim_ucret,
    'tutar', k.tutar, 'adaylar', k.cakisma_degerler);
  perform set_config('stk2.a4', '1', true);
  update public.stk2_iscilik_kayit set durum = v_durum, kaynak = 'cakisma_cozum', tanim_id = v_aday ->> 'tanim_id',
    birim_ucret = case when v_durum = 'sabit' then v_birim end,
    tutar = case when v_durum = 'sabit' then round(k.adet * v_birim, 2) end, guncelleme = now()
    where id = k.id returning jsonb_build_object('durum', durum, 'kaynak', kaynak, 'tanim_id', tanim_id, 'oncelik', oncelik, 'birim_ucret', birim_ucret,
      'tutar', tutar, 'adaylar', cakisma_degerler) into v_yeni;
  insert into public.stk2_iscilik_iz (kayit_id, istek, olay, eski_durum, yeni_durum, birim_ucret, gerekce, eski, yeni)
    values (k.id, btrim(p ->> 'istek'), 'cakisma_coz', 'cakismali', v_durum, case when v_durum = 'sabit' then v_birim end, v_gerekce, v_eski, v_yeni);
  return public.stk2_a4_istek_kapat(p, 'iscilik_cakisma_coz', jsonb_build_object('kayit_id', k.id, 'durum', v_durum, 'istek', btrim(p ->> 'istek')));
end $$;

-- HAKEDİŞE UYGUNLUK (dilim 2'nin hakediş taslağı YALNIZ bunu geçen kaydı alır): iptal olmamış ve 'sabit'. Tanımsız, çakışmalı ve ücretsiz
-- kayıt hakedişe GİREMEZ (K-A4-4, K-A4-8, kullanıcı 5. tur). İç işlev (açılmaz).
create function public.stk2_a4_hakedise_uygun(p_kayit text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select not k.iptal and k.durum = 'sabit' from public.stk2_iscilik_kayit k where k.id = p_kayit), false);
$$;

-- ───────────────────────────── 5b. ESKİ ÜCRETLERDEN ÖNERİ + KULLANICI DOĞRULAMASI (taşıma YOK) ─────────────────────────────
-- Kullanıcı (4. tur): "51 eşleme adayını henüz taşıma; kimlikli öneri ve kullanıcı doğrulaması yoluyla ele al." ve "'51 tek aday' eşlemeyi
-- kolaylaştırır; ücret tutarlarının ve geçerlilik kapsamının doğru olduğunu tek başına kanıtlamaz."
-- 1-E turu (kullanıcı, 13 Aralık): "Öneri onayında kullanıcıya eski ücret, hedef ürün/proses, birim, para birimi ve kapsam açıkça gösterilsin.
-- Onay anında bayatlık yeniden denetlensin." — "Üç doğrulama kutusu tek başına güvence değil; esas güvence görülen kaydın sunucuda aynı
-- içerikle doğrulanması olsun." Bu yüzden her öneri bir İÇERİK nesnesi (icerik) taşır: ekran onu olduğu gibi gösterir ve onayda AYNEN geri
-- gönderir (gorulen); sunucu öneriyi aynı kilit altında yeniden hesaplar, iki nesne bire bir aynı değilse (ad, birim, ücret, kapsam, hedef,
-- sınıf, mevcut tanım — tek alan bile) yazmaz (M2422).
-- Adlar (ürün adı / birimi, proses adı) BURADAN gelir — ekran ad için ürün / Tanımlar tablolarını indirmez (kullanıcı: "geniş mali tablolar
-- indirilmesin; kimlik/ad bilgileri yetkili, sınırlı okuma yolundan gelsin"). Liste ucret.gor ister; yalnız önerideki kimliklerin adlarını verir.
-- Bu bölüm HİÇBİR ŞEYİ KENDİLİĞİNDEN YAZMAZ. Öneri listesi salt okurdur; her öneri ayrı istekle, gerekçeyle, tek tek onaylanır. Toplu yol YOK.
-- KAYNAKLAR (485'in ad / kimlik anahtarlı ücretleri; A4-0 S1 / S4a / S4c):
--   urun.proses_ucretleri          { "<proses ADI>": ücret }        → ürüne özel, ana proses; anahtar ADDIR, kimliğe eşlenmesi gerekir
--   urun.ek.araProsesUcretleri     { "<ara proses KİMLİĞİ>": ücret } → ürüne özel, ara proses
--   tanimlar.araProsesler[].ucret  ara proses tanımının ücreti       → genel, ara proses
--   Hiçbiri KİŞİ taşımaz: ara proses tanımının cariId'si ücreti değil işi yapanı belirler (K-A4-9); kişiye özel öneri yoktur.
--   Hiçbiri PARA BİRİMİ taşımaz (485 bu ücretleri işçilik fişine TL tutar olarak yazar); yeni tanım TRY'dir ve içerikte açıkça yazılır.
-- SINIF (onaylanabilir: 'tek_aday' ve — kullanıcı kararı Q3 — açık biçim doğrulamasıyla 'tek_aday_bicim'):
--   tek_aday         anahtar tam bir kayda birebir düşer (proses adı tam eşit ve aynı adda ara proses yok / ara kimliği listede bir kez)
--   tek_aday_bicim   ad YALNIZ boşluk (baş / son / iç fazla boşluk) ve büyük-küçük harf farkıyla TEK prosese düşer, aynı biçimde ara proses
--                    yok. Onay yükünde bicim_farki_onay: true ZORUNLU (sessiz eşleme yok). Not: lower() Türkçe I / ı ayrımını bilmez —
--                    yalnız I↔ı farkı olan ad eşleşmez (adaysiz kalır; güvenli yön: yanlış eşleme yerine eşleme yok).
--   belirsiz         birden çok aday (aynı adda / biçimde iki proses, proses + ara proses, aynı kimlikte iki ara kaydı) ya da aynı ürün +
--                    hedefe iki öneri (ör. "Kesim" ve "kesim ") — DURUR, onaylanmaz
--   adaysiz          aday yok (silinmiş / yeniden adlandırılmış)
--   gecersiz_deger   ücret sayı değil ya da > 0 değil (485'te 0 ile tanımsız aynı sonucu verir — "ücretsiz" kararı DEĞİLDİR, önerilmez)
--   tanim_var_ayni / tanim_var_farkli  hedef kapsamda geçerli tanım zaten var (onay yeni tanım yazmaz; değişiklik stk2_ucret_tanimla ile)
-- ÖNERİ ANAHTARI: md5(kaynak | ürün | kaynak anahtarı | ham değer | hedef kimliği) — kaynak değer ya da hedef değişince eski anahtar BAYAT olur.
-- Ad / birim / sınıf / mevcut tanım değişikliği anahtarı değiştirmez ama içeriği değiştirir → onay yine M2422.
create function public.stk2_a4_ucret_onerileri()
  returns table (oneri_anahtari text, kaynak text, urun_id text, kaynak_anahtar text, deger jsonb, sinif text, eslesme text, onaylanabilir boolean,
    kapsam text, adim_turu text, proses_id text, aday_kimlikler text, birim_ucret numeric, mevcut_tanim_id text, mevcut_durum text,
    mevcut_birim_ucret numeric, urun_ad text, urun_birim text, proses_ad text, para_birimi text, icerik jsonb)
language sql stable security definer set search_path = public, pg_temp as $$
  with tn as (select coalesce((select veri from public.tanimlar where id = 'tekil'), '{}'::jsonb) as veri),
  dizi as (select coalesce(case when jsonb_typeof(veri -> 'prosesler') = 'array' then veri -> 'prosesler' end, '[]'::jsonb) as prs,
                  coalesce(case when jsonb_typeof(veri -> 'araProsesler') = 'array' then veri -> 'araProsesler' end, '[]'::jsonb) as ara from tn),
  aday as (select x.id, x.ad, x.tur, lower(regexp_replace(btrim(coalesce(x.ad, '')), '\s+', ' ', 'g')) as nad from (
             select p ->> 'id' as id, p ->> 'ad' as ad, 'proses'::text as tur from dizi, jsonb_array_elements(dizi.prs) p
             union all select p ->> 'id', p ->> 'ad', 'ara_proses' from dizi, jsonb_array_elements(dizi.ara) p) x),
  ham as (
    select 'urun.proses_ucretleri'::text as kaynak, u.id as urun_id, k.key as anahtar, k.value as deger, 'urun'::text as kapsam, 'proses'::text as adim_turu,
      (select count(*) from aday a where a.tur = 'proses' and a.ad = k.key) as tam,
      (select count(*) from aday a where a.tur = 'ara_proses' and a.ad = k.key) as karsi,
      (select count(*) from aday a where a.tur = 'proses' and a.nad = lower(regexp_replace(btrim(k.key), '\s+', ' ', 'g'))) as bicim,
      (select count(*) from aday a where a.tur = 'ara_proses' and a.nad = lower(regexp_replace(btrim(k.key), '\s+', ' ', 'g'))) as karsi_bicim,
      (select string_agg(a.id, ',' order by a.id) from aday a where a.nad = lower(regexp_replace(btrim(k.key), '\s+', ' ', 'g'))) as adaylar,
      (select min(a.id) from aday a where a.tur = 'proses' and a.ad = k.key) as hedef,
      (select min(a.id) from aday a where a.tur = 'proses' and a.nad = lower(regexp_replace(btrim(k.key), '\s+', ' ', 'g'))) as bicim_hedef
    from public.urunler u, jsonb_each(case when jsonb_typeof(u.proses_ucretleri) = 'object' then u.proses_ucretleri else '{}'::jsonb end) k
    union all
    select 'urun.ek.araProsesUcretleri', u.id, k.key, k.value, 'urun', 'ara_proses',
      (select count(*) from aday a where a.tur = 'ara_proses' and a.id = k.key), 0, 0, 0,
      (select string_agg(a.id, ',' order by a.id) from aday a where a.tur = 'ara_proses' and a.id = k.key),
      (select min(a.id) from aday a where a.tur = 'ara_proses' and a.id = k.key), null
    from public.urunler u, jsonb_each(case when jsonb_typeof(u.ek -> 'araProsesUcretleri') = 'object' then u.ek -> 'araProsesUcretleri' else '{}'::jsonb end) k
    union all
    select 'tanimlar.araProsesler.ucret', null, p ->> 'id', p -> 'ucret', 'genel', 'ara_proses',
      (select count(*) from aday a where a.tur = 'ara_proses' and a.id = p ->> 'id'), 0, 0, 0,
      (select string_agg(a.id, ',' order by a.id) from aday a where a.tur = 'ara_proses' and a.id = p ->> 'id'), p ->> 'id', null
    from dizi, jsonb_array_elements(dizi.ara) p
    where p ? 'ucret' and p -> 'ucret' <> 'null'::jsonb and coalesce(p ->> 'id', '') <> ''),
  s1 as (
    select h.*,
      case when jsonb_typeof(h.deger) = 'number' and (h.deger #>> '{}')::numeric > 0 then (h.deger #>> '{}')::numeric end as ucret,
      case when not (jsonb_typeof(h.deger) = 'number' and (h.deger #>> '{}')::numeric > 0) then 'gecersiz_deger'
           when h.tam = 1 and h.karsi = 0 then 'tek_aday'
           when h.tam + h.karsi >= 1 then 'belirsiz'
           when h.bicim = 1 and h.karsi_bicim = 0 then 'tek_aday_bicim'
           when h.bicim + h.karsi_bicim >= 1 then 'belirsiz'
           else 'adaysiz' end as ilk
    from ham h),
  s1b as (select s1.*, case s1.ilk when 'tek_aday' then s1.hedef when 'tek_aday_bicim' then s1.bicim_hedef end as hdf from s1),
  s2 as (
    select s1b.*, t.id as tid, t.durum as tdurum, t.birim_ucret as tucret,
      count(*) filter (where s1b.hdf is not null) over (partition by s1b.kapsam, coalesce(s1b.urun_id, ''), s1b.adim_turu, s1b.hdf) as ayni_hedef
    from s1b left join public.stk2_ucret_tanim t on s1b.hdf is not null and t.gecersiz_zamani is null and t.kapsam = s1b.kapsam
      and coalesce(t.urun_id, '') = coalesce(s1b.urun_id, '') and t.adim_turu = s1b.adim_turu and t.proses_id = s1b.hdf and t.cari_id is null),
  s3 as (
    select s2.*,
      md5(concat_ws('|', s2.kaynak, coalesce(s2.urun_id, ''), s2.anahtar, s2.deger::text, coalesce(s2.hdf, ''))) as anahtar_md5,
      case when s2.hdf is null then s2.ilk
           when s2.ayni_hedef > 1 then 'belirsiz'
           when s2.tid is not null then case when s2.tdurum = 'ucretli' and s2.tucret = s2.ucret then 'tanim_var_ayni' else 'tanim_var_farkli' end
           else s2.ilk end as snf,
      case s2.ilk when 'tek_aday' then 'tam' when 'tek_aday_bicim' then 'bicim' end as esl,
      s2.hdf is not null and s2.ayni_hedef = 1 and s2.tid is null as onay,
      (select u.ad from public.urunler u where u.id = s2.urun_id) as uad,
      (select u.birim from public.urunler u where u.id = s2.urun_id) as ubirim,
      (select min(a.ad) from aday a where a.id = s2.hdf and a.tur = s2.adim_turu) as pad
    from s2)
  select s3.anahtar_md5, s3.kaynak, s3.urun_id, s3.anahtar, s3.deger, s3.snf, s3.esl, s3.onay, s3.kapsam, s3.adim_turu, s3.hdf, s3.adaylar,
    s3.ucret, s3.tid, s3.tdurum, s3.tucret, s3.uad, s3.ubirim, s3.pad, 'TRY'::text,
    jsonb_build_object('oneri_anahtari', s3.anahtar_md5, 'sinif', s3.snf, 'eslesme', s3.esl, 'onaylanabilir', s3.onay,
      'kaynak', s3.kaynak, 'kaynak_anahtar', s3.anahtar, 'eski_deger', s3.deger,
      'kapsam', s3.kapsam, 'kisi', 'kisiden_bagimsiz', 'urun_id', s3.urun_id, 'urun_ad', s3.uad, 'urun_birim', s3.ubirim,
      'adim_turu', s3.adim_turu, 'proses_id', s3.hdf, 'proses_ad', s3.pad, 'aday_kimlikler', s3.adaylar,
      'birim_ucret', s3.ucret, 'para_birimi', 'TRY', 'gecerlilik', 'sonraki_teslimler',
      'mevcut_tanim_id', s3.tid, 'mevcut_durum', s3.tdurum, 'mevcut_birim_ucret', s3.tucret)
  from s3
  order by s3.kaynak, s3.urun_id nulls first, s3.anahtar;
$$;

-- Öneri listesi: yalnız ucret.gor (liste ücret ve ad taşır). Salt okur.
create function public.stk2_ucret_tasima_onerileri()
  returns table (oneri_anahtari text, kaynak text, urun_id text, kaynak_anahtar text, deger jsonb, sinif text, eslesme text, onaylanabilir boolean,
    kapsam text, adim_turu text, proses_id text, aday_kimlikler text, birim_ucret numeric, mevcut_tanim_id text, mevcut_durum text,
    mevcut_birim_ucret numeric, urun_ad text, urun_birim text, proses_ad text, para_birimi text, icerik jsonb)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yetki(array['ucret'], 'gor');
  return query select * from public.stk2_a4_ucret_onerileri();
end $$;

-- TEK ÖNERİYİ ONAYLA. Yük: {istek, oneri_anahtari, gorulen, bicim_farki_onay?, gerekce}.
--   gorulen: ekranın listeden aldığı ve kullanıcıya gösterdiği icerik nesnesi, DEĞİŞTİRİLMEDEN. Sunucu öneriyi danışma kilidi altında yeniden
--            hesaplar; gorulen ile güncel icerik bire bir aynı değilse M2422 (bayat ekran: ad / birim / ücret / kapsam / hedef / mevcut tanım).
--   bicim_farki_onay: yalnız 'bicim' eşlemesinde ve true olarak (kullanıcı kararı Q3: açık doğrulama; sessiz eşleme yok). Tam eşlemede gönderilmez.
-- Yetki: ucret.tanimla + ucret.gor (kullanıcı kararı Q1: "görmediğini onaylamasın").
-- Öneri yoksa (kaynak / hedef değişti) M2422; tanım zaten varsa M2422 (iki kullanıcı aynı öneriyi onaylarsa ikinci buraya düşer); onaylanamaz
-- sınıf M2420; aynı anda yazılan tanım M2422 (tekil dizin). Aynı istek yeniden gelirse ilk sonuç döner (yanıt kaybı; çift tanım yok).
-- Sonuç: ücretli, kişisiz tanım (kaynağı oneri_anahtari / oneri_kaynak ile izli). Dönüş {id, istek} — tutar taşımaz.
create function public.stk2_ucret_oneri_onayla(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  o record;
  v_gerekce text;
  v_bicim boolean;
  v_id text;
begin
  perform public.stk2_yetki(array['ucret'], 'tanimla');   -- yetki defterden önce (A4/2 kabul öncesi tur)
  perform public.stk2_yetki(array['ucret'], 'gor');
  v_onceki := public.stk2_a4_istek(p, 'ucret_oneri_onay', array['oneri_anahtari', 'gorulen', 'bicim_farki_onay', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  v_gerekce := public.stk2_a4_gerekce(p);
  if jsonb_typeof(p -> 'gorulen') is distinct from 'object' then
    raise exception 'Ekranda görülen öneri içeriği (gorulen) zorunlu — onay görülen kayıtla sunucuda karşılaştırılır; kayıt yapılmadı' using errcode = 'M2420';
  end if;
  if p ? 'bicim_farki_onay' and jsonb_typeof(p -> 'bicim_farki_onay') is distinct from 'boolean' then
    raise exception 'bicim_farki_onay true / false olmalı' using errcode = 'M2420';
  end if;
  v_bicim := coalesce((p ->> 'bicim_farki_onay')::boolean, false);
  perform pg_advisory_xact_lock(hashtextextended('stk2a4:oneri', 0));
  select * into o from public.stk2_a4_ucret_onerileri() x where x.oneri_anahtari = p ->> 'oneri_anahtari';
  if not found then
    raise exception 'Öneri bulunamadı ya da bayat (eski ücret / Tanımlar değişmiş: %) — listeyi yenileyin; kayıt yapılmadı', coalesce(p ->> 'oneri_anahtari', '(boş)')
      using errcode = 'M2422';
  end if;
  if o.sinif in ('tanim_var_ayni', 'tanim_var_farkli') then
    raise exception 'Bu kapsamda geçerli ücret tanımı zaten var (%): öneri onaylanmaz (başka bir kullanıcı az önce onaylamış olabilir); değişiklik ücret tanımı ekranından — listeyi yenileyin; kayıt yapılmadı',
      o.mevcut_tanim_id using errcode = 'M2422';
  end if;
  if not o.onaylanabilir then
    raise exception 'Öneri onaylanamaz (sınıf: %; adaylar: %) — yalnız tek adaylı ve geçerli değerli öneri onaylanır; kayıt yapılmadı',
      o.sinif, coalesce(o.aday_kimlikler, 'yok') using errcode = 'M2420';
  end if;
  if (p -> 'gorulen') is distinct from o.icerik then
    raise exception 'Ekrandaki öneri sunucudaki güncel içerikle aynı değil (ürün / proses adı, birim, kapsam, hedef ya da ücret değişmiş) — listeyi yenileyin, değeri yeniden görün; kayıt yapılmadı'
      using errcode = 'M2422';
  end if;
  if o.eslesme = 'bicim' and not v_bicim then
    raise exception 'Bu öneride eski ad hedef prosesle yalnız boşluk / büyük-küçük harf farkıyla eşleşti: biçim farkı açıkça doğrulanmadan onaylanmaz (bicim_farki_onay); kayıt yapılmadı'
      using errcode = 'M2420';
  end if;
  if o.eslesme = 'tam' and v_bicim then
    raise exception 'Biçim farkı onayı yalnız biçim eşlemesinde gönderilir (bu öneri tam eşleşme) — ekran hatası; kayıt yapılmadı' using errcode = 'M2420';
  end if;
  perform set_config('stk2.a4', '1', true);
  begin
    insert into public.stk2_ucret_tanim (istek, kapsam, urun_id, adim_turu, proses_id, cari_id, durum, birim_ucret, gerekce, oneri_anahtari, oneri_kaynak)
      values (btrim(p ->> 'istek'), o.kapsam, o.urun_id, o.adim_turu, o.proses_id, null, 'ucretli', o.birim_ucret, v_gerekce, o.oneri_anahtari,
        o.kaynak || ':' || o.kaynak_anahtar || case when o.eslesme = 'bicim' then ' [biçim farkı kullanıcıca doğrulandı]' else '' end)
      returning id into v_id;
  exception when unique_violation then
    raise exception 'Bu kapsamda aynı anda başka bir ücret tanımı yazıldı — listeyi yenileyin; kayıt yapılmadı' using errcode = 'M2422';
  end;
  return public.stk2_a4_istek_kapat(p, 'ucret_oneri_onay', jsonb_build_object('id', v_id, 'istek', btrim(p ->> 'istek')));
end $$;

-- ───────────────────────────── 6. OKUMA (yetkiye göre) ─────────────────────────────
-- Ücret tanımları: yalnız ucret.gor. p_gecmis = true geçersiz kılınmışları da (geçmiş) döndürür — 1-E kapanış turu: geçersiz kılınmış (geçmiş)
-- satır yalnız o tanımın ilgili belgelerini görme hakkıyla döner (stk2_a4_tanim_belge_gor; geçmiş işleviyle AYNI kural — bu yol geçmiş
-- işlevini dolanmasın). Geçerli tanımlar değişmedi (ucret.gor).
-- AD YARDIMCISI (E2–E4 turu; S-1E-4 ilkesi): ekranlar ad için ürün / Tanımlar / cari tablolarını İNDİRMEZ — adlar yalnız listelenen satırların
-- kimlikleri için, listenin kendi yetkisiyle döner. Ad YALNIZ gösterimdir; hiçbir karar adla verilmez. Kayıt yoksa null (ekran kimliği gösterir).
create function public.stk2_a4_proses_ad(p_tur text, p_id text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select min(x ->> 'ad') from public.tanimlar t,
    jsonb_array_elements(case when jsonb_typeof(t.veri -> (case when p_tur = 'proses' then 'prosesler' else 'araProsesler' end)) = 'array'
                              then t.veri -> (case when p_tur = 'proses' then 'prosesler' else 'araProsesler' end) else '[]'::jsonb end) x
  where x ->> 'id' = p_id
$$;

-- E2–E4 turu: urun_ad / proses_ad / cari_ad eklendi (yalnız gösterim; S-1E-4). Her ad o belgenin görüntüleme yetkisiyle dolu döner
-- (ürün → stok, proses → tanimlar, kişi → cari; BENİM SEÇİMİM, 230 §3a ile aynı modüller); yetki yoksa null ve ekran yalnız kimliği gösterir.
create function public.stk2_ucret_tanimlari(p_gecmis boolean default false)
  returns table (id text, kapsam text, urun_id text, adim_turu text, proses_id text, cari_id text, durum text, birim_ucret numeric,
    para_birimi text, onceki_id text, gerekce text, olusturma timestamptz, gecerli boolean, gecersiz_zamani timestamptz, gecersiz_gerekce text,
    urun_ad text, proses_ad text, cari_ad text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_stok boolean := public.stk2_a4_modul_gor('stok');
  v_tan boolean := public.stk2_a4_modul_gor('tanimlar');
  v_cari boolean := public.stk2_a4_modul_gor('cari');
begin
  perform public.stk2_yetki(array['ucret'], 'gor');
  return query select t.id, t.kapsam, t.urun_id, t.adim_turu, t.proses_id, t.cari_id, t.durum, t.birim_ucret, t.para_birimi, t.onceki_id,
      t.gerekce, t.olusturma, t.gecersiz_zamani is null, t.gecersiz_zamani, t.gecersiz_gerekce,
      case when v_stok then (select u.ad from public.urunler u where u.id = t.urun_id) end,
      case when v_tan then public.stk2_a4_proses_ad(t.adim_turu, t.proses_id) end,
      case when v_cari then (select c.unvan from public.cariler c where c.id = t.cari_id) end
    from public.stk2_ucret_tanim t
    where t.gecersiz_zamani is null or (coalesce(p_gecmis, false) and public.stk2_a4_tanim_belge_gor(t.kapsam, t.cari_id))
    order by t.adim_turu, t.proses_id, t.kapsam, t.urun_id nulls first, t.cari_id nulls first, t.olusturma;
end $$;

-- İşçilik kayıtları: ucret.gor, ucret.tamamla ya da ucret.ucretsiz_dogrula yetkisiyle okunur. Birim ücret, tutar ve hangi tanımdan geldiği
-- YALNIZ ucret.gor ile dolu döner (tamamlayan / doğrulayan iş listesini görür, başkasının ücretini görmez).
-- p_durum: 'sabit' | 'ucretsiz' | 'tanimsiz' | 'cakismali' | null (hepsi). İptal kayıtlar p_iptal = true ile. Aday tanımlar (cakisma_tanimlar)
-- ve teslim anındaki aday değerleri (cakisma_adaylar) ücrete götürdüğü için yalnız ucret.gor ile dolu; hakedise_uygun herkese (stk2_a4_hakedise_uygun ile aynı kural).
create function public.stk2_iscilik_kayitlari(p_durum text default null, p_uretim text default null, p_iptal boolean default false)
  returns table (id text, islem_id text, uretim_id text, urun_id text, adim_id text, adim_turu text, proses_id text, atama_id text,
    atama_tur text, telafi boolean, personel_id text, usta_rol text, adet numeric, durum text, kaynak text, tanim_id text, oncelik smallint,
    birim_ucret numeric, tutar numeric, olusturma timestamptz, guncelleme timestamptz, iptal boolean, cakisma_tanimlar text[], cakisma_adaylar jsonb, hakedise_uygun boolean,
    siparis_no text, urun_ad text, proses_ad text, personel_ad text, cakisma_bugun jsonb)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_gor boolean := public.stk2_a4_izin('gor');
begin
  if not (v_gor or public.stk2_a4_izin('tamamla') or public.stk2_a4_izin('ucretsiz_dogrula')) then
    raise exception 'Bu işlem için yetkiniz yok (gereken: ucret modülünde gor, tamamla ya da ucretsiz_dogrula)' using errcode = '42501';
  end if;
  perform public.stk2_a4_iscilik_belge();   -- E2–E4 turu: belge + kişi görme hakkı yoksa hiç satır yok
  return query select k.id, k.islem_id, k.uretim_id, k.urun_id, k.adim_id, k.adim_turu, k.proses_id, k.atama_id, k.atama_tur, k.telafi,
      k.personel_id, k.usta_rol, k.adet, k.durum, k.kaynak,
      case when v_gor then k.tanim_id end, case when v_gor then k.oncelik end,
      case when v_gor then k.birim_ucret end, case when v_gor then k.tutar end, k.olusturma, k.guncelleme, k.iptal,
      case when v_gor then k.cakisma_tanimlar end, case when v_gor then k.cakisma_degerler end, (not k.iptal and k.durum = 'sabit'),
      (select u.siparis_no from public.uretim u where u.id = k.uretim_id), (select u.ad from public.urunler u where u.id = k.urun_id),
      public.stk2_a4_proses_ad(k.adim_turu, k.proses_id), (select c.unvan from public.cariler c where c.id = k.personel_id),
      -- Son tamamlama turu (kullanıcı: "Çakışma panelinde teslim anındaki değer ile adayın bugünkü durumunu açıkça ayır"): her adayın
      -- BUGÜNKÜ durumu — 'gecerli' | 'degistirildi' (yerine yazılan tanım: onceki_id bağı) | 'kaldirildi' (gerekçeli pasifleştirme, yerine yok).
      -- YALNIZ BİLGİ: çözüm her zaman teslim anındaki değerle yapılır (stk2_iscilik_cakisma_coz cakisma_degerler'i okur, burayı okumaz).
      -- Yerine yazılan tanımın değeri ücrete götürdüğü için yalnız ucret.gor ile (cakisma_adaylar ile aynı kural).
      case when v_gor and k.cakisma_tanimlar is not null then (
        select jsonb_agg(jsonb_build_object('tanim_id', a.id,
            'durum', case when t.id is null then 'yok' when t.gecersiz_zamani is null then 'gecerli' when y.id is not null then 'degistirildi' else 'kaldirildi' end,
            'gecersiz_zamani', t.gecersiz_zamani, 'gecersiz_gerekce', t.gecersiz_gerekce,
            'yerine_id', y.id, 'yerine_durum', y.durum, 'yerine_birim_ucret', y.birim_ucret, 'yerine_gecerli', y.gecersiz_zamani is null and y.id is not null)
          order by a.n)
        from unnest(k.cakisma_tanimlar) with ordinality a(id, n)
        left join public.stk2_ucret_tanim t on t.id = a.id
        left join lateral (select y0.* from public.stk2_ucret_tanim y0 where y0.onceki_id = a.id order by y0.olusturma desc limit 1) y on true) end
    from public.stk2_iscilik_kayit k
    where (p_durum is null or k.durum = p_durum) and (p_uretim is null or k.uretim_id = p_uretim) and (coalesce(p_iptal, false) or not k.iptal)
    order by k.olusturma, k.id;
end $$;

-- GEÇMİŞ (1-E turu; 230 S-1E-1). Kullanıcı: "Geçmiş okuma işlevi belge ve ücret görme yetkilerini denetlesin; doğrudan tablo okuması
-- açılmasın." Tablolar kapalı kalır; geçmiş yalnız bu işlevle, tek belge için okunur:
--   p_tur 'tanim'   p_kimlik = ücret tanımı kimliği → aynı anahtarın (kapsam, ürün, adım türü, proses, kişi) bütün tanımları: tanımlanma
--                   (değer, gerekçe, öneriden mi) ve geçersiz kılınma (gerekçe) olayları, zaman sırasıyla.
--   p_tur 'iscilik' p_kimlik = işçilik kaydı kimliği → stk2_iscilik_iz satırları (tamamlama, ücretsiz doğrulama, çakışma çözümü, iptal;
--                   eski / yeni değer, gerekçe).
-- Yetki, belge türüne göre (1-E kapanış turu; kullanıcı: "Ücret görme tek başına bütün belgelerin geçmişini açmasın; ilgili belgeyi görme
-- hakkı da aransın"). Sıra: tür (M2420) → ücret yetkileri (42501) → belge var mı (M2421) → ilgili belge yetkisi (42501):
--   tanım    ucret.gor                                         + stk2_a4_tanim_belge_gor (tanimlar; ürüne özelse stok; kişiye özelse cari)
--   işçilik  (gor | tamamla | ucretsiz_dogrula) ve ucret.gor   + uretim.goruntuleme + cari.goruntuleme
-- Ücret yetkisi belgenin varlığından ÖNCE denetlenir: ücret yetkisi olmayan kimliğin var olup olmadığını öğrenmez. Ücret görücü olmayan
-- kimliğe M2421 alır — tanım / işçilik listesini zaten okuyabildiği için yeni bilgi değildir; ilgili belge yetkisi kimliğe bağlı olduğundan
-- (kapsam / kişi) belgeyi okumadan denetlenemez. Yapan kişi kimliği DÖNMEZ (yalnız "ben miyim"; ad gösterimi kuralı dilim 6 / K-A4-5).
create function public.stk2_ucret_gecmisi(p_tur text, p_kimlik text)
  returns table (sira integer, zaman timestamptz, olay text, ilgili_kimlik text, durum text, eski_durum text, yeni_durum text,
    birim_ucret numeric, para_birimi text, gerekce text, kaynak text, eski jsonb, yeni jsonb, yapan_ben boolean)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  t public.stk2_ucret_tanim;
begin
  if p_tur is null or p_tur not in ('tanim', 'iscilik') then
    raise exception 'Geçmiş türü tanim ya da iscilik olmalı' using errcode = 'M2420';
  end if;
  if p_tur = 'iscilik' and not (public.stk2_a4_izin('gor') or public.stk2_a4_izin('tamamla') or public.stk2_a4_izin('ucretsiz_dogrula')) then
    raise exception 'Bu işlem için yetkiniz yok (gereken: ucret modülünde gor, tamamla ya da ucretsiz_dogrula)' using errcode = '42501';
  end if;
  perform public.stk2_yetki(array['ucret'], 'gor');
  if p_tur = 'tanim' then
    select * into t from public.stk2_ucret_tanim where id = p_kimlik;
    if not found then raise exception 'Ücret tanımı bulunamadı: %', coalesce(p_kimlik, '(boş)') using errcode = 'M2421'; end if;
    if not public.stk2_a4_tanim_belge_gor(t.kapsam, t.cari_id) then
      raise exception 'Bu geçmiş için ilgili belgeyi görme yetkiniz yok (gereken: tanimlar görüntüleme%)',
        case when t.kapsam = 'urun' then ', stok görüntüleme' else '' end || case when t.cari_id is not null then ', cari görüntüleme' else '' end
        using errcode = '42501';
    end if;
    return query
      with zincir as (select x.* from public.stk2_ucret_tanim x
                      where x.kapsam = t.kapsam and coalesce(x.urun_id, '') = coalesce(t.urun_id, '') and x.adim_turu = t.adim_turu
                        and x.proses_id = t.proses_id and coalesce(x.cari_id, '') = coalesce(t.cari_id, '')),
      olaylar as (
        select z.olusturma as zm, 'tanimlandi'::text as ol, z.id, z.durum, z.birim_ucret, z.para_birimi, z.gerekce,
          coalesce(z.oneri_kaynak, case when z.onceki_id is not null then 'degisiklik:' || z.onceki_id else 'elle' end) as kyn,
          z.olusturan = auth.uid() as ben, 1 as ek
        from zincir z
        union all
        -- GÖSTERİM KURALI (E2–E4 turu; yalnız bu okumanın satır sırası): değiştirmede eskinin geçersiz kılınması ve yenisinin yazılması
        -- AYNI veritabanı işleminde olur ve ikisi aynı zaman damgasını (now()) taşır — veritabanında aralarında bir "önce / sonra" yoktur.
        -- Okunur olsun diye eşit zamanda «geçersiz kılındı» önce LİSTELENİR (ek = 0 / 1). Bu, işlemin gerçek sırasını DEĞİŞTİRMEZ, kayıtlara
        -- hiçbir şey yazmaz ve bir sıra iddiası değildir; yalnız ekrandaki satır düzenidir.
        select z.gecersiz_zamani, 'gecersiz_kilindi', z.id, z.durum, z.birim_ucret, z.para_birimi, z.gecersiz_gerekce, null,
          z.gecersiz_eden = auth.uid(), 0
        from zincir z where z.gecersiz_zamani is not null)
      select (row_number() over (order by o.zm, o.ek, o.id))::integer, o.zm, o.ol, o.id, o.durum, null::text, null::text, o.birim_ucret, o.para_birimi,
        o.gerekce, o.kyn, null::jsonb, null::jsonb, coalesce(o.ben, false)
      from olaylar o order by o.zm, o.ek, o.id;
  else
    if not exists (select 1 from public.stk2_iscilik_kayit where id = p_kimlik) then
      raise exception 'İşçilik kaydı bulunamadı: %', coalesce(p_kimlik, '(boş)') using errcode = 'M2421';
    end if;
    if not (public.stk2_a4_modul_gor('uretim') and public.stk2_a4_modul_gor('cari')) then
      raise exception 'Bu geçmiş için ilgili belgeyi görme yetkiniz yok (gereken: uretim görüntüleme ve cari görüntüleme)' using errcode = '42501';
    end if;
    return query
      select (row_number() over (order by i.zaman, i.id))::integer, i.zaman, i.olay, i.kayit_id, null::text, i.eski_durum, i.yeni_durum,
        i.birim_ucret, 'TRY'::text, i.gerekce, null::text, i.eski, i.yeni, coalesce(i.yapan = auth.uid(), false)
      from public.stk2_iscilik_iz i where i.kayit_id = p_kimlik order by i.zaman, i.id;
  end if;
end $$;

-- ───────────────────────────── 7. ERİŞİM ─────────────────────────────
-- Yeni tablolar ve görünüm uygulama rollerine KAPALI (RLS açık, politika yok, hak yok): ücret yalnız yukarıdaki işlevlerle, yetkiye göre.
-- İç işlevler (stk2_a4_*) açılmaz; yalnız 10 uç işlev authenticated'a açılır (1-E turu: + stk2_ucret_gecmisi).
do $$
declare
  t text;
  r text;
  roller text[];
begin
  select coalesce(array_agg(rolname order by rolname), '{}') into roller from pg_roles where rolname in ('anon', 'authenticated', 'service_role');
  foreach t in array array['stk2_ucret_tanim', 'stk2_iscilik_kayit', 'stk2_iscilik_iz', 'stk2_ucret_istek'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
  end loop;
  revoke all on public.stk2_a4_acik_eski_uretim_v from public;
  foreach r in array roller loop execute format('revoke all on public.stk2_a4_acik_eski_uretim_v from %I', r); end loop;
  revoke all on sequence public.stk2_iscilik_iz_id_seq from public;
  foreach r in array roller loop execute format('revoke all on sequence public.stk2_iscilik_iz_id_seq from %I', r); end loop;
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2_a4%' or p.proname in ('stk2_ucret_tanimla', 'stk2_ucret_tanim_kaldir',
             'stk2_iscilik_tamamla', 'stk2_iscilik_ucretsiz_dogrula', 'stk2_ucret_tanimlari', 'stk2_iscilik_kayitlari', 'stk2_ucret_tasima_onerileri',
             'stk2_ucret_oneri_onayla', 'stk2_iscilik_cakisma_coz', 'stk2_ucret_gecmisi')) loop
    execute format('revoke all on function %s from public', t);
    foreach r in array roller loop execute format('revoke all on function %s from %I', t, r); end loop;
  end loop;
  if 'authenticated' = any (roller) then
    for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname in ('stk2_ucret_tanimla', 'stk2_ucret_tanim_kaldir', 'stk2_iscilik_tamamla',
               'stk2_iscilik_ucretsiz_dogrula', 'stk2_ucret_tanimlari', 'stk2_iscilik_kayitlari', 'stk2_ucret_tasima_onerileri', 'stk2_ucret_oneri_onayla',
               'stk2_iscilik_cakisma_coz', 'stk2_ucret_gecmisi') loop
      execute format('grant execute on function %s to authenticated', t);
    end loop;
  end if;
end $$;

commit;
