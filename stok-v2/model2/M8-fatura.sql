-- M8 — DİLİM 8: SATIŞ / ALIŞ FATURASI (YALNIZ YEREL). Canlıya / deneme projesine kurulmaz.
-- Kapsam ve kararlar: stok-v2/tasarim/243-DILIM-8-FATURA-KAPSAMI.md (§6 K-8-1…K-8-7, kullanıcı 17 Aralık). Hata kodları M2800–M2829 (958: M2814 cari yok, M2815 cari pasif).
-- Önkoşul: M4-5 (bağ defteri) + M5 (SEV) + M7b2 (sipariş fiyat gizliliği) kurulu. Dosya tek işlemdir. Geri alma: M8-fatura-geri-al.sql.
--
-- RESMÎ E-FATURA DEĞİLDİR. Buradaki fatura uygulamanın İÇ mali kaydıdır (cari + stok bağı). Numara (SF-/AF-yıl-sıra) iç belge numarasıdır;
-- e-fatura / e-arşiv numarası değildir ve hiçbir dış servise veri gönderilmez (243 §5, K-8-5).
--
-- NE EKLER:
--   * stk2_fatura (başlık) + stk2_fatura_satir (satır; fiyat, KDV oranı ve kaynakları, tutarlar YAZIM ANINDA SABİTLENİR) + numara sayacı.
--   * stk2_fatura_onizle   : sunucu hesabı (fiyat kaynak kalemden, KDV oranı + kaynağı, tutarlar) + bayatlık izi. Yazmaz.
--   * stk2_satis_faturasi_yaz : D1 — kesin irsaliye (SEV) satırlarından kısmi / çok irsaliyeli satış faturası; bağ `sonradan` + `kesin`;
--                             cari: para fişi (SF) + tek car_hareket (Borç). Yeni stok hareketi YOK.
--   * stk2_alis_faturasi_yaz  : D2 — mal kabul (ALG) satırlarından alış faturası `bekleyen`; bağ `bekleyen` (Σ'ya sayılır); cari YAZILMAZ.
--   * stk2_alis_faturasi_onayla: S1 — bekleyen → kesin; bayatlık denetimi; bağ kesinleşir; cari: para fişi (AF) + tek car_hareket (Alacak).
--   * stk2_alis_faturasi_iptal : yalnız BEKLEYEN alış faturası; bağ çözülür. Kesin fatura için iptal işlevi YOK (K-8-4; mali düzeltme açık iş).
--   * stk2_sevk_faturali_yaz  : A1 BİRLİKTE — kullanıcı seçerse sevk (stk2_sevk_yaz'ın kendisi) + satış faturası TEK işlemde; bağ `birlikte`
--                             (işlem grubu + S-3 kapısı). Biri reddedilirse hiçbiri kalmaz. Faturasız sevk ve sonradan fatura yolları aynen sürer.
--   * Sıfır toplamlı fatura (açık 0 fiyat): belge + satır + bağ yazılır, para fişi / cari satırı YAZILMAZ (kullanıcı 17 Aralık).
--   * İz: hazırlayan (olusturan + olusturan_eposta), onaylayan (onaylayan + onaylayan_eposta), iptal eden ayrı sütunlarda.
--   * Okuma görünümleri (tutar maskeli), alış "faturalanacak" görünümü, denetim görünümü.
-- NE DEĞİŞTİRİR: stk2_istek işlem denetimi (+ beş işlem adı); stk2_a2_fis_ac (M2) — yalnız faturalı sevk içinde (stk2.m8_grup dolu) SEV
--   fişine işlem grubu yazan kanca; başka her çağrıda davranış özgünle aynı (geri alma özgün metni geri yükler). Başka gövde değişmez.
--
-- KURALLAR (karar → kural):
--   K-8-1 Fiyat yükte GELMEZ (gelirse açık ret). Kaynak: satış → irsaliye satırının kalemi; alış → kabul satırının alış kalemi
--         (siparis_kalemleri.fiyat). null → ret (eksik). 0 → GEÇERLİ açık sıfır, öyle sabitlenir. Satırdaki birim_fiyat kopyadır: kalem
--         fiyatı sonradan değişse de bu fatura değişmez.
--   K-8-2 KDV oranı: kalem ek.kdvOrani (sayı) → yoksa urunler.kdv_orani → ikisi de yoksa ret. %0 geçerli. Kalemde anahtar var ama sayı
--         değilse "bozuk" diye ret (sessizce ürüne düşülmez). Oran ve kaynağı satırda saklanır, önizlemede döner.
--         Bayatlık: önizleme izi (fiyat, oran, kaynak, para birimi, katsayı, cari + başlık: tarih, kur, kur tarihi, defter) yazımda geri
--         istenir; değiştiyse ret. Alış onayında
--         (kesinleştirme) kaynak yeniden hesaplanır, saklı değerden farklıysa ret.
--   K-8-3 Faturada tek para birimi. TRY'de kur 1; dövizde kur > 0 ve kur tarihi zorunlu; ikisi faturaya sabitlenir. Hesap ve yuvarlama
--         sunucuda: satır matrahı = round(miktar_ana × birim_fiyat / katsayı, 2), satır KDV = round(matrah × oran / 100, 2).
--   K-8-4 Kesin faturanın para fişi ve cari satırı hiçbir yoldan değiştirilemez / iptal edilemez (M2809); bağ M4-5'te zaten çözülemez.
--   K-8-5 İç numara; alışta tedarikçi belge numarası zorunlu ve aynı cari için tekil (iptal edilmiş hariç).
--   K-8-6 Yetkiler: fatura.satis, fatura.alis, fatura.alis_onay + kalemin siparişinin fiyatını görme izni (M7b2). Cari satırını yazan
--         mevcut koşul (b2_fis_tur_yetki: muhasebe / fişler / cari [/ sipariş] kaydetme) DEĞİŞTİRİLMEDİ — fatura onu da geçmek zorunda.
--   K-8-7 İskonto / masraf yok; yük ve satır anahtarları kapalı listedir, bilinmeyen her anahtar adıyla reddedilir.
-- SEÇİMLER (kararı yok; 243'e yazıldı): cari satırı fatura para biriminde yazılır (TRY karşılığı ek.tryKarsiligi); para birimi
--   eşlemesi ₺/TL/TRY/boş → TRY, $/USD → USD, €/EUR → EUR, öteki → ret; fatura tarihi verilmezse bugün (İstanbul), gelecek tarih ret;
--   defter (Genel / Resmi / Muhasebe) yükte zorunlu; bir stok satırı bir faturada tek satır; bağ defterine fatura tablosuna yabancı anahtar
--   EKLENMEDİ (M4-5 sınamaları serbest kimlikli bağ yazıyor) — tutarlılık stk2_m8_denetim_v F2'de.
-- KİLİT SIRASI: istek (danışma) → kapı (stk2_ayar paylaşımlı) → fatura satırı (onay / iptal) → stok hareketleri (kimlik sırası; bagla /
--   bag_kesinlestir) → numara sayacı → para fişi. A5 / M4-5 ile aynı yön (hareket kilidi fiş yazımından önce).

begin;

-- ───────────────────────────── ÖNKOŞUL ─────────────────────────────
do $$
declare
  ad text;
begin
  foreach ad in array array['stk2_s3_bag', 'stk2_sevk_satir', 'stk2_kabul_satir', 'stk2_kalem_esleme'] loop
    if to_regclass('public.' || ad) is null then raise exception 'M8 önkoşulu: % yok (M4-5 / M5 / A2 kurulu değil) — kurulum yapılmadı', ad; end if;
  end loop;
  foreach ad in array array['stk2_fatura', 'stk2_fatura_satir', 'stk2_fatura_sayac'] loop
    if to_regclass('public.' || ad) is not null then raise exception 'M8 önkoşulu: % zaten var — kurulum yapılmadı', ad; end if;
  end loop;
  if to_regprocedure('public.stk2_s3_bagla(jsonb)') is null or to_regprocedure('public.stk2_s3_bag_kesinlestir(text,text)') is null
     or to_regprocedure('public.stk2_s3_bag_coz(text,text,text)') is null or to_regprocedure('public.mg_siparis_fiyat_gorur(text)') is null
     or to_regprocedure('public.fis_no_al(text)') is null or to_regprocedure('public.stk2_a2_istek(jsonb,text,text[])') is null then
    raise exception 'M8 önkoşulu: bağ / gizlilik / istek işlevlerinden biri yok — kurulum yapılmadı';
  end if;
  if position('h.tur in (''CIK'', ''SEV'')' in pg_get_functiondef('public.stk2_s3_bagla(jsonb)'::regprocedure)) = 0 then
    raise exception 'M8 önkoşulu: stk2_s3_bagla SEV satırını kabul etmiyor (M5 kurulu değil) — kurulum yapılmadı';
  end if;
end $$;

alter table public.stk2_istek drop constraint stk2_istek_islem_check;
alter table public.stk2_istek add constraint stk2_istek_islem_check
  check (islem in ('fis', 'geri_al', 'tahsis', 'tahsis_transfer', 'yolda', 'esleme', 'kabul', 'kabul_tartim', 'kabul_sayim', 'kabul_onay',
                   'uretim_baslat', 'is_ver', 'teslim_al', 'iade_al', 'aktar', 'malzeme_kapat', 'is_iptal', 'uretim_geri_al', 'eksikle_kapat',
                   'yolda_bayat_coz', 'recete_dogrula', 'hurda_telafi', 'hurda_akibet', 'hurda_durum', 'usta_fason',
                   'satis_esleme', 'satis_ihtiyac', 'sevk', 'sevk_bilgi',
                   'satis_faturasi', 'alis_faturasi', 'alis_fatura_onay', 'alis_fatura_iptal', 'sevk_fatura'));

-- ───────────────────────────── TABLOLAR ─────────────────────────────
create table public.stk2_fatura_sayac (
  seri text not null check (seri in ('SF', 'AF')),
  yil int not null,
  son int not null check (son > 0),
  primary key (seri, yil)
);

create table public.stk2_fatura (
  id text primary key default 'ft-' || replace(gen_random_uuid()::text, '-', ''),
  no text not null unique,                       -- İÇ belge numarası (e-fatura numarası DEĞİL)
  tur text not null check (tur in ('satis', 'alis')),
  durum text not null check (durum in ('bekleyen', 'kesin', 'iptal')),
  donem_id text not null,
  cari_id text not null references public.cariler (id),
  fatura_tarihi date not null,
  para_birimi text not null check (para_birimi in ('TRY', 'USD', 'EUR')),
  kur numeric not null check (kur > 0),
  kur_tarihi date not null,
  defter text not null check (defter in ('Genel', 'Resmi', 'Muhasebe')),
  tedarikci_belge_no text,                       -- alışta karşı tarafın belge numarası
  aciklama text,
  matrah numeric not null check (matrah >= 0),
  kdv_tutari numeric not null check (kdv_tutari >= 0),
  toplam numeric not null check (toplam >= 0),
  toplam_try numeric not null check (toplam_try >= 0),
  stk_fis_id text,                               -- kesin + toplamı > 0 faturanın para fişi
  car_hareket_id text,                           -- kesin + toplamı > 0 faturanın TEK cari satırı
  islem_grubu text,                              -- sevk + fatura birlikte yazıldıysa (A1) sevk fişiyle ortak grup
  sevk_fis_id text,                              -- birlikte yazıldığı irsaliye (SEV) fişi
  istek text not null unique,
  olusturan uuid default auth.uid(),             -- HAZIRLAYAN (iz; onaylayanla aynı kişi olabilir, ayrı sütunda)
  olusturan_eposta text,
  olusturma timestamptz not null default now(),
  onaylayan uuid,
  onaylayan_eposta text,
  onay_zamani timestamptz,
  iptal_eden uuid,
  iptal_eden_eposta text,
  iptal_zamani timestamptz,
  iptal_nedeni text,
  check (para_birimi <> 'TRY' or kur = 1),
  check (toplam = matrah + kdv_tutari),
  check ((tur = 'alis') = (tedarikci_belge_no is not null and btrim(tedarikci_belge_no) <> '')),
  check (tur = 'alis' or durum = 'kesin'),       -- satış faturası onay istemez (237 §2 A1); bekleyen / iptal yalnız alışta
  -- Kullanıcı (17 Aralık): sıfır toplamlı belge için anlamsız cari hareketi üretilmez. Kesin + toplam > 0 ⇔ para fişi + cari satırı.
  check ((durum = 'kesin' and toplam > 0) = (stk_fis_id is not null)),
  check ((stk_fis_id is null) = (car_hareket_id is null)),
  check ((islem_grubu is null) = (sevk_fis_id is null)),
  check (islem_grubu is null or tur = 'satis'),
  check ((durum = 'iptal') = (iptal_zamani is not null and btrim(coalesce(iptal_nedeni, '')) <> '')),
  check (tur = 'satis' or (durum = 'kesin') = (onay_zamani is not null))
);
create unique index stk2_fatura_tedarikci_tekil on public.stk2_fatura (cari_id, lower(btrim(tedarikci_belge_no)))
  where tur = 'alis' and durum <> 'iptal';
create unique index stk2_fatura_fis_tekil on public.stk2_fatura (stk_fis_id) where stk_fis_id is not null;

create table public.stk2_fatura_satir (
  id bigint generated always as identity primary key,
  fatura_id text not null references public.stk2_fatura (id),
  satir_no int not null check (satir_no > 0),
  kaynak_tur text not null check (kaynak_tur in ('sevk', 'kabul')),
  kaynak_satir_id bigint not null,               -- stk2_sevk_satir.id / stk2_kabul_satir.id
  stok_hareket_id bigint not null references public.stk2_hareket (id),
  siparis_id text not null,
  kalem_id text not null,
  esleme_id bigint not null,
  urun_id text not null,
  varyant_id text not null,
  miktar numeric not null check (miktar > 0),    -- ana birim (bağ defteriyle aynı)
  katsayi numeric not null check (katsayi > 0),  -- 1 kalem birimi = katsayi ana birim (eşlemeden)
  kalem_birim_id text,
  birim_fiyat numeric not null check (birim_fiyat >= 0),   -- kalem biriminde; YAZIM ANINDA kopyalandı (K-8-1)
  fiyat_kaynak text not null check (fiyat_kaynak = 'kalem'),
  kdv_orani numeric not null check (kdv_orani >= 0 and kdv_orani <= 100),
  kdv_kaynak text not null check (kdv_kaynak in ('kalem', 'urun')),
  matrah numeric not null check (matrah >= 0),
  kdv_tutari numeric not null check (kdv_tutari >= 0),
  toplam numeric not null,
  check (toplam = matrah + kdv_tutari),
  check (matrah = round(miktar * birim_fiyat / katsayi, 2)),
  check (kdv_tutari = round(matrah * kdv_orani / 100, 2)),
  unique (fatura_id, satir_no),
  unique (fatura_id, stok_hareket_id)
);
create index stk2_fatura_satir_hareket on public.stk2_fatura_satir (stok_hareket_id);

-- Tablolara yalnız M8 işlevleri (işlem içi işaret) yazar; satır asla değişmez / silinmez; başlıkta yalnız durum geçişi alanları değişir.
create function public.stk2_m8_tablo_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Fatura kaydı silinmez (%)', tg_table_name using errcode = 'M2809';
  end if;
  if coalesce(current_setting('stk2.m8', true), '') <> '1' then
    raise exception 'Fatura tabloları yalnız fatura işlevleriyle yazılır (%) — kayıt yapılmadı', tg_table_name using errcode = 'M2809';
  end if;
  if tg_table_name = 'stk2_fatura_sayac' then return new; end if;   -- numara sayacı yalnız artar (stk2_m8_no)
  if tg_op = 'UPDATE' then
    if tg_table_name <> 'stk2_fatura' then
      raise exception 'Fatura satırı değişmez (fiyat / oran / tutar sabittir)' using errcode = 'M2809';
    end if;
    if old.durum <> 'bekleyen'
       or (to_jsonb(new) - array['durum', 'stk_fis_id', 'car_hareket_id', 'onaylayan', 'onaylayan_eposta', 'onay_zamani', 'iptal_eden', 'iptal_eden_eposta',
                                 'iptal_zamani', 'iptal_nedeni'])
          is distinct from (to_jsonb(old) - array['durum', 'stk_fis_id', 'car_hareket_id', 'onaylayan', 'onaylayan_eposta', 'onay_zamani', 'iptal_eden',
                                 'iptal_eden_eposta', 'iptal_zamani', 'iptal_nedeni']) then
      raise exception 'Fatura % değiştirilemez: yalnız bekleyen alış faturası onaylanır ya da iptal edilir', old.no using errcode = 'M2809';
    end if;
  end if;
  return new;
end $$;
create trigger stk2_m8_tablo_koru before insert or update or delete on public.stk2_fatura
  for each row execute function public.stk2_m8_tablo_koru();
create trigger stk2_m8_tablo_koru before insert or update or delete on public.stk2_fatura_satir
  for each row execute function public.stk2_m8_tablo_koru();
create trigger stk2_m8_tablo_koru before insert or update or delete on public.stk2_fatura_sayac
  for each row execute function public.stk2_m8_tablo_koru();

-- K-8-4: kesin faturanın para fişi ve cari satırı sıradan iptal / silme / düzenlemeyle değişmez (fis_iptal, toplu iptal, doğrudan yazma,
-- SQL Editor dahil). Fatura kimliği taşıyan fiş / cari satırı da yalnız M8 işleviyle doğar.
create function public.stk2_m8_fis_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fis text;
begin
  if tg_table_name = 'stk_fis' then
    if tg_op <> 'INSERT' and exists (select 1 from public.stk2_fatura f where f.stk_fis_id = old.id) then
      raise exception 'Fiş % bir faturanın mali kaydı: sıradan iptal / değişiklik yapılamaz — kesin fatura ancak mali düzeltme belgesiyle düzeltilir (açık iş); kayıt yapılmadı',
        old.id using errcode = 'M2809';
    end if;
    if tg_op <> 'DELETE' and (coalesce(new.istek, '') like 'fatura:%' or new.kaynak = 'fatura')
       and coalesce(current_setting('stk2.m8', true), '') <> '1' then
      raise exception 'Fatura fişi yalnız fatura işleviyle yazılır — kayıt yapılmadı' using errcode = 'M2809';
    end if;
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op <> 'INSERT' then
    v_fis := old.fis_id;
    if exists (select 1 from public.stk2_fatura f where f.stk_fis_id = v_fis or f.car_hareket_id = old.id) then
      raise exception 'Cari satırı % bir faturanın mali kaydı: sıradan iptal / değişiklik yapılamaz — kayıt yapılmadı', old.id using errcode = 'M2809';
    end if;
  end if;
  if tg_op <> 'DELETE' and coalesce(current_setting('stk2.m8', true), '') <> '1'
     and ((new.ek ? 'faturaId') or exists (select 1 from public.stk_fis f where f.id = new.fis_id and (coalesce(f.istek, '') like 'fatura:%' or f.kaynak = 'fatura'))) then
    raise exception 'Fatura cari satırı yalnız fatura işleviyle yazılır — kayıt yapılmadı' using errcode = 'M2809';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger a3_stk2_m8_fis_koru before insert or update or delete on public.stk_fis
  for each row execute function public.stk2_m8_fis_koru();
create trigger a3_stk2_m8_fis_koru before insert or update or delete on public.car_hareket
  for each row execute function public.stk2_m8_fis_koru();

-- ───────────────────────────── YARDIMCILAR (iç; oturumlara kapalı) ─────────────────────────────
create function public.stk2_m8_pb(p text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case when nullif(btrim(coalesce(p, '')), '') is null or btrim(p) in ('₺', 'TL', 'TRY') then 'TRY'
              when btrim(p) in ('$', 'USD') then 'USD'
              when btrim(p) in ('€', 'EUR') then 'EUR' end
$$;

create function public.stk2_m8_yetki_ad(p_tur text, p_islem text) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  -- K-8-6: fatura.satis / fatura.alis / fatura.alis_onay (yetkiler.fatura.<islem>). Yönetici her şeyi yapar (yetki_var_mi).
  perform public.stk2_yetki(array['fatura'], p_islem);
end $$;

-- Satırların sunucu hesabı. p_tur: satis / alis. p_kalan: true → miktar ≤ faturalanabilir denetlenir (yazım / önizleme); onayda false
-- (satır zaten kendi bekleyen bağıyla ayrılmış). Fiyat görme izni burada denetlenir: fiyat döndüren her yol bu işlevden geçer.
-- Hata iletilerine FİYAT DEĞERİ YAZILMAZ.
-- p_kip:
--   'hareket' — p_satirlar [{stok_hareket_id, miktar}]: var olan irsaliye / mal kabul satırları (sonradan fatura, birlikte yazımın ikinci yarısı).
--   'kalem'   — p_satirlar [{kalem_id, katsayi, miktar}]: henüz yazılmamış sevkin satırları (yalnız birlikte önizleme; satış). Stok satırı yok.
-- Döner: iz (stok satırı kimlikleriyle; sonradan faturanın önizleme izi) ve iz_kalem (stok satırı kimliği OLMADAN, satır sırasıyla — birlikte
-- önizlemede sevk henüz yazılmadığından kimlik bilinmez; yazımda aynı iz gerçek satırlardan yeniden hesaplanır).
create function public.stk2_m8_hesap(p_tur text, p_satirlar jsonb, p_kalan boolean, p_kip text default 'hareket') returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  s jsonb;
  v_i int := 0;
  v_hid bigint;
  v_m numeric;
  v_anahtar text;
  v_gorulen text[] := '{}';
  v_cari text;
  v_pb text;
  v_satirlar jsonb := '[]'::jsonb;
  v_matrah numeric := 0;
  v_kdv numeric := 0;
  v_iz jsonb := '[]'::jsonb;
  v_izk jsonb := '[]'::jsonb;
  r record;
  v_kpb text;
  v_oran numeric;
  v_okaynak text;
  v_sm numeric;
  v_sk numeric;
  v_kalan numeric;
  v_siparisler text[] := '{}';
  v_kalem text;
  v_gkat numeric;
  v_pasif boolean;
begin
  if p_kip not in ('hareket', 'kalem') or (p_kip = 'kalem' and p_tur <> 'satis') then
    raise exception 'Hesap kipi geçersiz' using errcode = 'M2800';
  end if;
  if jsonb_typeof(p_satirlar) is distinct from 'array' or jsonb_array_length(p_satirlar) = 0 or jsonb_array_length(p_satirlar) > 500 then
    raise exception 'Faturada 1–500 satır olmalı' using errcode = 'M2800';
  end if;
  for s in select x from jsonb_array_elements(p_satirlar) x loop
    v_i := v_i + 1;
    if jsonb_typeof(s) <> 'object' then raise exception 'Satır % nesne olmalı' , v_i using errcode = 'M2800'; end if;
    select string_agg(k, ', ' order by k) into v_anahtar from jsonb_object_keys(s) k
      where k not in (case when p_kip = 'hareket' then 'stok_hareket_id' else 'kalem_id' end, 'miktar', case when p_kip = 'kalem' then 'katsayi' else '' end);
    if v_anahtar is not null then
      -- K-8-7 / K-8-1: fiyat, iskonto, masraf, tutar … satırda gelmez; sessizce yok sayılmaz.
      raise exception 'Satır %: tanınmayan alan % — istek reddedildi (fiyat / iskonto / masraf / tutar faturada gönderilmez; sunucu hesaplar)', v_i, v_anahtar
        using errcode = 'M2801';
    end if;
    begin
      v_m := (s ->> 'miktar')::numeric;
      if p_kip = 'hareket' then v_hid := (s ->> 'stok_hareket_id')::bigint; else v_hid := null; v_gkat := (s ->> 'katsayi')::numeric; end if;
    exception when others then
      raise exception 'Satır %: stok satırı / miktar sayı olmalı', v_i using errcode = 'M2800';
    end;
    if (p_kip = 'hareket' and v_hid is null) or v_m is null or v_m <= 0 then
      raise exception 'Satır %: stok satırı ve pozitif miktar zorunlu', v_i using errcode = 'M2800';
    end if;
    if p_kip = 'hareket' then
      if v_hid::text = any (v_gorulen) then
        raise exception 'Satır %: stok satırı % aynı faturada iki kez — tek satırda toplayın', v_i, v_hid using errcode = 'M2800';
      end if;
      v_gorulen := v_gorulen || v_hid::text;
    end if;

    if p_kip = 'kalem' then
      v_kalem := s ->> 'kalem_id';
      select null::bigint hid, false h_iptal, -v_m h_miktar, null::text fis_no, 'SEV'::text fis_tur, false fis_iptal, 0::bigint kaynak_id,
             k.siparis_id, k.id kalem_id, null::bigint esleme_id, k.urun_id, null::text varyant_id, sp.cari_id, sp.tip sip_tip, sp.siparis_no
        into r
        from public.siparis_kalemleri k left join public.siparisler sp on sp.id = k.siparis_id
       where k.id = v_kalem;
      if r.kalem_id is null then raise exception 'Satır %: kalem % bulunamadı', v_i, coalesce(v_kalem, '(boş)') using errcode = 'M2802'; end if;
    elsif p_tur = 'satis' then
      select h.id hid, h.iptal h_iptal, h.miktar h_miktar, f.no fis_no, f.tur fis_tur, f.iptal fis_iptal, ss.id kaynak_id, ss.siparis_id, ss.kalem_id,
             ss.esleme_id, ss.urun_id, ss.varyant_id, sv.cari_id, sp.tip sip_tip, sp.siparis_no
        into r
        from public.stk2_hareket h join public.stk2_fis f on f.id = h.fis_id
        left join public.stk2_sevk_satir ss on ss.hareket_id = h.id
        left join public.stk2_sevk sv on sv.fis_id = ss.fis_id
        left join public.siparisler sp on sp.id = ss.siparis_id
       where h.id = v_hid;
    else
      select h.id hid, h.iptal h_iptal, h.miktar h_miktar, f.no fis_no, f.tur fis_tur, f.iptal fis_iptal, ks.id kaynak_id, k0.siparis_id,
             ks.alis_kalem_id kalem_id, ks.esleme_id, ks.urun_id, ks.varyant_id, sp.cari_id, sp.tip sip_tip, sp.siparis_no
        into r
        from public.stk2_hareket h join public.stk2_fis f on f.id = h.fis_id
        left join public.stk2_kabul_satir ks on ks.alg_hareket_id = h.id
        left join public.siparis_kalemleri k0 on k0.id = ks.alis_kalem_id
        left join public.siparisler sp on sp.id = k0.siparis_id
       where h.id = v_hid;
    end if;
    if p_kip = 'hareket' then
      if r.hid is null then raise exception 'Satır %: stok satırı % bulunamadı', v_i, v_hid using errcode = 'M2802'; end if;
      if r.h_iptal or r.fis_iptal then
        raise exception 'Satır %: stok satırı % (fiş %) geri alınmış — faturalanamaz', v_i, v_hid, r.fis_no using errcode = 'M2802';
      end if;
      if r.kaynak_id is null or (p_tur = 'satis' and r.fis_tur <> 'SEV') or (p_tur = 'alis' and r.fis_tur <> 'ALG') then
        raise exception 'Satır %: stok satırı % (fiş % / %) bu faturanın kaynağı değil (satış → irsaliye satırı, alış → mal kabul satırı)',
          v_i, v_hid, r.fis_no, r.fis_tur using errcode = 'M2802';
      end if;
    end if;
    if r.sip_tip is distinct from (case when p_tur = 'satis' then 'Satış' else 'Alış' end) then
      raise exception 'Satır %: kaynak kalemin siparişi % bir % siparişi değil', v_i, coalesce(r.siparis_no, r.siparis_id),
        case when p_tur = 'satis' then 'satış' else 'alış' end using errcode = 'M2802';
    end if;
    if nullif(r.cari_id, '') is null then
      raise exception 'Satır %: kaynak siparişin carisi yok', v_i using errcode = 'M2802';
    end if;
    if v_cari is null then v_cari := r.cari_id;
    elsif v_cari <> r.cari_id then
      raise exception 'Satır %: farklı cari — bir faturada tek cari olur', v_i using errcode = 'M2803';
    end if;
    -- Fiyat görme izni (M7b2; siparişin türüne göre alış / satış fiyatı). Fiyatı görmeyen kullanıcı fiyat taşıyan belgeyi kesemez / göremez.
    if not (r.siparis_id = any (v_siparisler)) then
      if not public.mg_siparis_fiyat_gorur(r.siparis_id) then
        raise exception 'Bu siparişin (%) fiyatını görme izniniz yok — fatura hesaplanamaz', coalesce(r.siparis_no, r.siparis_id) using errcode = '42501';
      end if;
      v_siparisler := v_siparisler || r.siparis_id;
    end if;

    -- Kaynak kalem: fiyat, para birimi, KDV; eşleme: katsayı (kalem kipinde çağıranın eşlemeden verdiği katsayı).
    declare
      v_fiyat numeric;
      v_ek jsonb;
      v_ukdv numeric;
      v_kat numeric;
      v_bid text;
    begin
      select k.fiyat, k.para_birimi, coalesce(k.ek, '{}'::jsonb), u.kdv_orani, e.katsayi, e.birim_id
        into v_fiyat, v_kpb, v_ek, v_ukdv, v_kat, v_bid
        from public.siparis_kalemleri k left join public.urunler u on u.id = k.urun_id
        left join public.stk2_kalem_esleme e on e.id = r.esleme_id
       where k.id = r.kalem_id;
      if not found then raise exception 'Satır %: kaynak kalem bulunamadı', v_i using errcode = 'M2802'; end if;
      if p_kip = 'kalem' then v_kat := v_gkat; end if;
      if v_kat is null or v_kat <= 0 then raise exception 'Satır %: kalem eşlemesinin katsayısı yok', v_i using errcode = 'M2802'; end if;
      if v_fiyat is null then
        -- K-8-1: eksik fiyat faturayı durdurur (açık 0 değil). Değer iletiye yazılmaz.
        raise exception 'Satır %: kaynak kalemin (sipariş %) fiyatı yok — önce kalem fiyatı girilmeli; fatura yazılmadı', v_i, coalesce(r.siparis_no, r.siparis_id)
          using errcode = 'M2804';
      end if;
      if v_fiyat < 0 then raise exception 'Satır %: kaynak kalemin fiyatı geçersiz (eksi)', v_i using errcode = 'M2804'; end if;
      v_kpb := public.stk2_m8_pb(v_kpb);
      if v_kpb is null then raise exception 'Satır %: kalemin para birimi tanınmıyor', v_i using errcode = 'M2806'; end if;
      if v_pb is null then v_pb := v_kpb;
      elsif v_pb <> v_kpb then
        raise exception 'Satır %: farklı para birimi — bir faturada tek para birimi olur (K-8-3)', v_i using errcode = 'M2806';
      end if;
      -- K-8-2: kalem → ürün → ret. Kalemde anahtar var ama sayı değilse bozuk (ürüne düşülmez).
      if v_ek ? 'kdvOrani' and jsonb_typeof(v_ek -> 'kdvOrani') <> 'null' then
        if jsonb_typeof(v_ek -> 'kdvOrani') <> 'number' then
          raise exception 'Satır %: kalemin KDV oranı bozuk (sayı değil) — kalem düzeltilmeli', v_i using errcode = 'M2805';
        end if;
        v_oran := (v_ek ->> 'kdvOrani')::numeric; v_okaynak := 'kalem';
      elsif v_ukdv is not null then
        v_oran := v_ukdv; v_okaynak := 'urun';
      else
        raise exception 'Satır %: KDV oranı yok (ne kalemde ne üründe) — fatura yazılmadı', v_i using errcode = 'M2805';
      end if;
      if v_oran < 0 or v_oran > 100 then raise exception 'Satır %: KDV oranı geçersiz', v_i using errcode = 'M2805'; end if;

      v_kalan := null;
      if p_kalan and p_kip = 'hareket' then
        v_kalan := abs(r.h_miktar)
          - coalesce((select sum(x.miktar) from public.stk2_s3_bag x where x.stok_hareket_id = v_hid and x.durum <> 'cozuldu'), 0)
          - coalesce((select sum(x.miktar) from public.stk2_s3_iade_bag x where x.kaynak_hareket_id = v_hid and not x.cozuldu), 0);
        if v_m > v_kalan then
          raise exception 'Satır %: stok satırı % (fiş %) için faturalanabilir kalan % — istenen % (aynı miktar iki kez faturalanamaz)',
            v_i, v_hid, r.fis_no, trim_scale(v_kalan), trim_scale(v_m) using errcode = 'M2505';
        end if;
      end if;
      -- Kullanıcı (17 Aralık): KDV SATIR BAŞINA yuvarlanır; başlık = yuvarlanmış satırların toplamı (yeniden yuvarlama yok).
      v_sm := round(v_m * v_fiyat / v_kat, 2);
      v_sk := round(v_sm * v_oran / 100, 2);
      v_matrah := v_matrah + v_sm;
      v_kdv := v_kdv + v_sk;
      v_satirlar := v_satirlar || jsonb_build_object('satir_no', v_i, 'stok_hareket_id', v_hid, 'kaynak_tur', case when p_tur = 'satis' then 'sevk' else 'kabul' end,
        'kaynak_satir_id', case when p_kip = 'hareket' then r.kaynak_id end, 'kaynak_fis_no', r.fis_no, 'siparis_id', r.siparis_id, 'siparis_no', r.siparis_no,
        'kalem_id', r.kalem_id, 'esleme_id', r.esleme_id, 'urun_id', r.urun_id, 'varyant_id', r.varyant_id, 'miktar', v_m, 'katsayi', v_kat,
        'kalem_birim_id', v_bid, 'kalem_miktar', trim_scale(round(v_m / v_kat, 6)), 'birim_fiyat', v_fiyat, 'fiyat_kaynak', 'kalem',
        'kdv_orani', v_oran, 'kdv_kaynak', v_okaynak, 'matrah', v_sm, 'kdv_tutari', v_sk, 'toplam', v_sm + v_sk, 'faturalanabilir', v_kalan);
      v_iz := v_iz || jsonb_build_array(jsonb_build_array(v_hid, r.kalem_id, v_fiyat, v_kpb, v_oran, v_okaynak, v_kat));
      v_izk := v_izk || jsonb_build_array(jsonb_build_array(r.kalem_id, v_fiyat, v_kpb, v_oran, v_okaynak, v_kat, trim_scale(v_m)));
    end;
  end loop;
  -- 958 (5-K3): cari VAR ve PASİF DEĞİL. Ortak hesap yolu: önizleme (sonradan satış / alış ve faturalı sevk), sonradan satış / alış yazımı,
  -- faturalı sevkin iki hesabı ve alış onayı buradan geçer — hepsi aynı kuralla reddeder. Burada kilitsiz okuma (işlev `stable`; önizleme
  -- kilit tutmaz); yazan yollar ayrıca `stk2_m8_cari_kilit` ile paylaşımlı kilit altında yeniden denetler (pasifleştirme yarışı).
  -- Okuma ekranları / eski kesin belgeler bu işlevden geçmez → etkilenmez.
  if v_cari is not null then
    select coalesce(c.pasif, false) into v_pasif from public.cariler c where c.id = v_cari;
    if not found then
      raise exception 'Cari % bulunamadı (silinmiş olabilir) — fatura hesaplanmadı, kayıt yapılmadı', v_cari using errcode = 'M2814';
    end if;
    if v_pasif then
      raise exception 'Cari % pasif — pasif cariye fatura / faturalı sevk yazılmaz ve bekleyen fatura onaylanmaz; kayıt yapılmadı (cari önce aktife alınmalı)',
        coalesce((select nullif(c.unvan, '') from public.cariler c where c.id = v_cari), v_cari) using errcode = 'M2815';
    end if;
  end if;
  return jsonb_build_object('tur', p_tur, 'cari_id', v_cari, 'para_birimi', v_pb, 'matrah', v_matrah, 'kdv_tutari', v_kdv,
    'toplam', v_matrah + v_kdv, 'satirlar', v_satirlar,
    'iz', case when p_kip = 'hareket' then md5(jsonb_build_array(p_tur, v_cari, v_pb, v_iz)::text) end,
    'iz_kalem', md5(jsonb_build_array(p_tur, v_cari, v_pb, v_izk)::text));
end $$;

-- 958 (5-K3): yazan yolların cari kilidi. Cari satırı PAYLAŞIMLI (FOR SHARE) kilitlenir ve pasiflik kilit altında yeniden okunur
-- (READ COMMITTED: kilit beklenirse en son işlenmiş sürüm döner). Sonuç: pasifleştirme (cariler UPDATE — korumali_yaz / doğrudan yazma)
-- ile fatura yazımı sıraya girer — pasifleştirme önce işlenirse yazım M2815 ile durur; yazım önce kilitlediyse pasifleştirme yazımın
-- bitmesini bekler (o an aktif olan cariye yazılmış belge geçerlidir). Mevcut desen: `satinalma_planla`, `stk2_is_ver` (cari FOR SHARE).
-- KİLİT SIRASI (yeni terslik yok): yazımda stk2_ayar (paylaşımlı, kapı) → stk2_fatura / stk2_hareket → CARİ → değişiklik sayacı
-- (stk_fis / car_hareket / sipariş tetikleyicileri); pasifleştirme cari → değişiklik sayacı. Faturalı sevkte kilit sevk yazılmadan
-- (sevk yarısı sayaç tetikleyicisine dokunmadan) alınır. Pasifleştirme stk2_ayar / stk2_fatura / stk2_hareket kilitlemez.
create function public.stk2_m8_cari_kilit(p_cari text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_pasif boolean;
  v_unvan text;
begin
  select coalesce(c.pasif, false), nullif(c.unvan, '') into v_pasif, v_unvan from public.cariler c where c.id = p_cari for share;
  if p_cari is null or not found then
    raise exception 'Cari % bulunamadı (silinmiş olabilir) — fatura hesaplanmadı, kayıt yapılmadı', coalesce(p_cari, '(boş)') using errcode = 'M2814';
  end if;
  if v_pasif then
    raise exception 'Cari % pasif — pasif cariye fatura / faturalı sevk yazılmaz ve bekleyen fatura onaylanmaz; kayıt yapılmadı (cari önce aktife alınmalı)',
      coalesce(v_unvan, p_cari) using errcode = 'M2815';
  end if;
end $$;

-- Başlık alanlarının denetimi: tarih, para birimi / kur, defter. Döner: {tarih, kur, kur_tarihi, defter, aciklama}.
-- Kullanıcı (17 Aralık): tarih verilmezse bugün (İstanbul), gelecek tarih ret; kur tarihi ile belge tarihi ayrı saklanır; defter zorunlu.
create function public.stk2_m8_baslik(p jsonb, p_pb text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
  v_tarih date;
  v_kur numeric;
  v_kur_tarihi date;
begin
  begin
    v_tarih := coalesce(nullif(p ->> 'tarih', '')::date, v_bugun);
    v_kur := nullif(p ->> 'kur', '')::numeric;
    v_kur_tarihi := nullif(p ->> 'kur_tarihi', '')::date;
  exception when others then
    raise exception 'Tarih / kur / kur tarihi biçimi geçersiz' using errcode = 'M2807';
  end;
  if v_tarih > v_bugun then raise exception 'Fatura tarihi gelecekte olamaz' using errcode = 'M2807'; end if;
  if p_pb = 'TRY' then
    if v_kur is not null and v_kur <> 1 then raise exception 'TRY faturada kur 1 olur (gelen kur reddedildi)' using errcode = 'M2807'; end if;
    v_kur := 1;
    v_kur_tarihi := coalesce(v_kur_tarihi, v_tarih);
  else
    if v_kur is null or v_kur <= 0 then raise exception '% faturada pozitif kur zorunlu', p_pb using errcode = 'M2807'; end if;
    if v_kur_tarihi is null then raise exception '% faturada kurun tarihi zorunlu', p_pb using errcode = 'M2807'; end if;
    if scale(v_kur) > 6 then raise exception 'Kur en çok 6 ondalık olur' using errcode = 'M2807'; end if;
  end if;
  if v_kur_tarihi > v_bugun then raise exception 'Kur tarihi gelecekte olamaz' using errcode = 'M2807'; end if;
  if coalesce(p ->> 'defter', '') not in ('Genel', 'Resmi', 'Muhasebe') then
    raise exception 'Defter Genel / Resmi / Muhasebe olmalı (zorunlu)' using errcode = 'M2807';
  end if;
  return jsonb_build_object('tarih', v_tarih, 'kur', trim_scale(v_kur), 'kur_tarihi', v_kur_tarihi, 'defter', p ->> 'defter',
    'aciklama', nullif(btrim(coalesce(p ->> 'aciklama', '')), ''));
end $$;

-- Önizleme izi = satır izi + başlık (tarih, kur, kur tarihi, defter). Önizlemede görülen başlıktan farklı bir başlıkla yazım bayattır (M2810):
-- kullanıcı onayladığı tarih / kur / defterle yazıldığını bilir.
create function public.stk2_m8_iz(p_iz text, b jsonb) returns text
language sql immutable set search_path = public, pg_temp as $$
  select md5(p_iz || '|' || jsonb_build_array(b ->> 'tarih', b ->> 'kur', b ->> 'kur_tarihi', b ->> 'defter')::text)
$$;

create function public.stk2_m8_no(p_seri text, p_tarih date) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_yil int := extract(year from p_tarih)::int;
  n int;
begin
  insert into public.stk2_fatura_sayac as s (seri, yil, son) values (p_seri, v_yil, 1)
    on conflict (seri, yil) do update set son = s.son + 1 returning son into n;
  return p_seri || '-' || v_yil || '-' || lpad(n::text, 6, '0');
end $$;

-- Cari kaydı: para fişi (aile para, SF / AF) + TEK car_hareket. A4 hakediş kalıbı (stk2_a4o_fis_yaz). Fişin türü Satış / Alış: M7b1 cari
-- gizliliği (mg_cari_satir_gorur) ve b2 cari yazma koşulu türe göre çalışır — ikisi de aynen uygulanır. Cari satırı BELGE PARA BİRİMİNDE.
-- Çağıran toplam > 0 olduğunda çağırır (sıfır toplamlı belge cari hareketi üretmez).
create function public.stk2_m8_cari_yaz(f public.stk2_fatura) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onek text := case when f.tur = 'satis' then 'SF' else 'AF' end;
  v_fid text;
  v_cid text := 'hrk-' || replace(gen_random_uuid()::text, '-', '');
  v_ek jsonb;
begin
  if f.toplam <= 0 then raise exception 'Sıfır toplamlı fatura cari hareketi üretmez (iç hata)' using errcode = 'M2800'; end if;
  v_fid := public.fis_no_al(v_onek);
  v_ek := jsonb_build_object('faturaId', f.id, 'faturaNo', f.no, 'matrah', f.matrah, 'kdvTutari', f.kdv_tutari, 'kur', f.kur,
    'kurTarihi', f.kur_tarihi, 'tryKarsiligi', f.toplam_try, 'tedarikciBelgeNo', f.tedarikci_belge_no);
  perform set_config('fis.kapi', 'acik', true);
  perform set_config('fis.aktif', v_fid, true);
  insert into public.stk_fis (id, aile, onek, istek, tur, kaynak, tarih, cari_id, siparis_id, siparis_no, uretim_id, aciklama,
                              kullanici, olusturan, ek, defter, kasa_hesap_id, para_birimi, kur, tutar, kdv, kalemler)
  values (v_fid, 'para', v_onek, 'fatura:' || f.id, case when f.tur = 'satis' then 'Satış' else 'Alış' end, 'fatura', now(), f.cari_id, null, null, null,
          coalesce(f.aciklama, case when f.tur = 'satis' then 'Satış faturası ' else 'Alış faturası ' end || f.no),
          null, lower(auth.jwt() ->> 'email'), jsonb_build_object('faturaId', f.id, 'faturaNo', f.no), f.defter, null, f.para_birimi,
          case when f.para_birimi = 'TRY' then null else f.kur end, f.toplam, f.kdv_tutari, '[]'::jsonb);
  insert into public.car_hareket (id, cari_id, tarih, zaman, yon, tutar, para_birimi, odeme_sekli, vade, defter, fis_no,
                                  siparis_no, uretim_id, urun_ad, renk, aciklama, ek, olusturan)
  values (v_cid, f.cari_id, f.fatura_tarihi::text, to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
          case when f.tur = 'satis' then 'Borç' else 'Alacak' end, f.toplam, f.para_birimi, null, null, f.defter, v_fid,
          null, null, null, null, coalesce(f.aciklama, case when f.tur = 'satis' then 'Satış faturası ' else 'Alış faturası ' end || f.no), v_ek,
          lower(auth.jwt() ->> 'email'));
  perform set_config('fis.aktif', '', true);
  perform set_config('fis.kapi', '', true);
  return jsonb_build_object('stk_fis_id', v_fid, 'car_hareket_id', v_cid);
end $$;

-- Satış faturası / alış faturası İÇ yazıcısı (izin, istek, önizleme izi çağıranda denetlenmiş). Satış → kesin (+ cari, toplam > 0 ise);
-- alış → bekleyen. p_grup verilirse bağ BİRLİKTE (aynı işlemde yazılan sevk fişi; S-3 kapısı bagla'da), verilmezse SONRADAN.
create function public.stk2_m8_fatura_ic(p_tur text, h jsonb, b jsonb, p_istek text, p_donem text, p_tbn text, p_grup text, p_sevk_fis text)
  returns public.stk2_fatura
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  f public.stk2_fatura;
  c jsonb;
  v_bag jsonb := '[]'::jsonb;
  s jsonb;
begin
  perform set_config('stk2.m8', '1', true);
  f.id := 'ft-' || replace(gen_random_uuid()::text, '-', '');
  f.no := public.stk2_m8_no(case when p_tur = 'satis' then 'SF' else 'AF' end, (b ->> 'tarih')::date);
  f.tur := p_tur; f.donem_id := p_donem; f.cari_id := h ->> 'cari_id'; f.fatura_tarihi := (b ->> 'tarih')::date;
  f.para_birimi := h ->> 'para_birimi'; f.kur := (b ->> 'kur')::numeric; f.kur_tarihi := (b ->> 'kur_tarihi')::date; f.defter := b ->> 'defter';
  f.tedarikci_belge_no := p_tbn; f.aciklama := b ->> 'aciklama';
  f.matrah := (h ->> 'matrah')::numeric; f.kdv_tutari := (h ->> 'kdv_tutari')::numeric; f.toplam := (h ->> 'toplam')::numeric;
  f.toplam_try := round(f.toplam * f.kur, 2); f.istek := p_istek; f.olusturan := auth.uid(); f.olusturma := now();
  f.olusturan_eposta := lower(auth.jwt() ->> 'email');
  f.islem_grubu := p_grup; f.sevk_fis_id := p_sevk_fis;

  for s in select x from jsonb_array_elements(h -> 'satirlar') x loop
    v_bag := v_bag || jsonb_build_object('mali_satir_no', (s ->> 'satir_no')::int, 'stok_hareket_id', (s ->> 'stok_hareket_id')::bigint,
      'miktar', (s ->> 'miktar')::numeric);
  end loop;

  if p_tur = 'satis' then
    f.durum := 'kesin';
    if f.toplam > 0 then
      c := public.stk2_m8_cari_yaz(f);
      f.stk_fis_id := c ->> 'stk_fis_id'; f.car_hareket_id := c ->> 'car_hareket_id';
    end if;
  else
    f.durum := 'bekleyen';
  end if;
  insert into public.stk2_fatura select f.*;
  for s in select x from jsonb_array_elements(h -> 'satirlar') x loop
    insert into public.stk2_fatura_satir (fatura_id, satir_no, kaynak_tur, kaynak_satir_id, stok_hareket_id, siparis_id, kalem_id, esleme_id, urun_id,
      varyant_id, miktar, katsayi, kalem_birim_id, birim_fiyat, fiyat_kaynak, kdv_orani, kdv_kaynak, matrah, kdv_tutari, toplam)
    values (f.id, (s ->> 'satir_no')::int, s ->> 'kaynak_tur', (s ->> 'kaynak_satir_id')::bigint, (s ->> 'stok_hareket_id')::bigint, s ->> 'siparis_id',
      s ->> 'kalem_id', (s ->> 'esleme_id')::bigint, s ->> 'urun_id', s ->> 'varyant_id', (s ->> 'miktar')::numeric, (s ->> 'katsayi')::numeric,
      s ->> 'kalem_birim_id', (s ->> 'birim_fiyat')::numeric, 'kalem', (s ->> 'kdv_orani')::numeric, s ->> 'kdv_kaynak', (s ->> 'matrah')::numeric,
      (s ->> 'kdv_tutari')::numeric, (s ->> 'toplam')::numeric);
  end loop;
  -- Bağ (M4-5): kapı, kalan (M2505), tür uyumu, birlikte → grup + bu işlem + aynı kullanıcı (M2507), sonradan → önceki işlem (M2508).
  perform public.stk2_s3_bagla(jsonb_build_object('mali_belge_tur', case when p_tur = 'satis' then 'satis_faturasi' else 'alis_faturasi' end,
    'mali_belge_id', f.id, 'bag_turu', case when p_grup is null then 'sonradan' else 'birlikte' end, 'islem_grubu', p_grup,
    'durum', case when p_tur = 'satis' then 'kesin' else 'bekleyen' end, 'satirlar', v_bag));
  perform set_config('stk2.m8', '', true);
  return f;
end $$;

-- Yanıt (istek kaydına da yazılır): FİYAT / TUTAR YOK — stk2_istek.sonuc kalıcıdır; tutarlar görünümden, okuyanın görme izniyle okunur.
create function public.stk2_m8_sonuc(f public.stk2_fatura, p_satir int) returns jsonb
language sql stable set search_path = public, pg_temp as $$
  select jsonb_build_object('fatura_id', f.id, 'no', f.no, 'tur', f.tur, 'durum', f.durum, 'cari_id', f.cari_id, 'istek', f.istek,
    'stk_fis_id', f.stk_fis_id, 'cari_hareketi', f.car_hareket_id is not null, 'satir_sayisi', p_satir)
$$;

-- Faturalı sevkin fatura yarısının ön hesabı (kalem kipi): sevk satırlarını sevkin kullanacağı eşleme ve birim çevrimiyle ana miktara çevirir
-- (sevk_yaz ile aynı işlevler) ve hesaplar. Önizleme ve yazım (sevk yazılmadan ÖNCE — bayat / eksik fiyat / sahte iz sevk numarası tüketmeden
-- düşsün) kullanır. Eşleme henüz yoksa bir ALT İŞLEMDE kurulup geri alınır; kalıcı yazma yoktur.
create function public.stk2_m8_sevk_hesap(p jsonb, p_donem text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_donem text := p_donem;
  s jsonb;
  v_i int := 0;
  v_kat numeric;
  v_urun text;
  v_bid text;
  v_ana numeric;
  v_emik numeric;
  v_satirlar jsonb := '[]'::jsonb;
  v_kalan numeric;
  v_anahtar text;
  m record;
  e public.stk2_kalem_esleme;
  x record;
begin
  -- Faturalı sevk: sevk satırlarını sevkin kullanacağı eşleme ve birim çevrimiyle ana miktara çevir (sevk_yaz ile aynı işlevler).
  if jsonb_typeof(p -> 'satirlar') is distinct from 'array' or jsonb_array_length(p -> 'satirlar') = 0 or jsonb_array_length(p -> 'satirlar') > 500 then
    raise exception 'Sevkte 1–500 satır olmalı' using errcode = 'M2015';
  end if;
  if not exists (select 1 from public.siparisler where id = p ->> 'siparis_id' and tip = 'Satış') then
    raise exception 'Satış siparişi yok: %', coalesce(p ->> 'siparis_id', '(boş)') using errcode = 'M2520';
  end if;
  create temp table if not exists stk2_m8_onz (kalem_id text, ana numeric, emik numeric) on commit drop;
  truncate pg_temp.stk2_m8_onz;
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    if jsonb_typeof(s) <> 'object' then raise exception 'Satır % nesne değil', v_i using errcode = 'M2012'; end if;
    select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(s) k
      where k not in ('kalem_id', 'depo_id', 'girilen_miktar', 'birim_id', 'katsayi', 'ana_miktar');
    if v_anahtar is not null then raise exception 'Satır %: tanınmayan alan % — istek reddedildi (fiyat gönderilmez)', v_i, v_anahtar using errcode = 'M2801'; end if;
    if not exists (select 1 from public.siparis_kalemleri where id = s ->> 'kalem_id' and siparis_id = p ->> 'siparis_id') then
      raise exception 'Satır %: kalem % bu siparişin kalemi değil', v_i, coalesce(s ->> 'kalem_id', '(boş)') using errcode = 'M2520';
    end if;
    -- Eşleme: sevkin kullanacağını (varsa geçerli olan + bayatlık denetimi; yoksa kimlikten kurulan) alt işlemde al, değerleri tut,
    -- alt işlemi geri al (stk2.yaz da alt işlemle geri döner). Eşleme hatası (M2111 / M2114 …) önizlemede aynen görünür.
    begin
      perform set_config('stk2.yaz', '1', true);
      e := public.stk2_a5_esleme_al(s ->> 'kalem_id', v_donem);
      v_kat := e.katsayi; v_urun := e.urun_id; v_bid := e.birim_id; v_emik := e.ana_miktar;
      raise exception using errcode = 'M28GA';
    exception when sqlstate 'M28GA' then null;
    end;
    if not (s ? 'birim_id') then s := s || jsonb_build_object('birim_id', v_bid); end if;
    select * into m from public.stk2_a2_miktar(s, v_urun, 'satis', v_i);
    v_ana := m.ana;
    insert into pg_temp.stk2_m8_onz values (s ->> 'kalem_id', v_ana, v_emik);
    v_satirlar := v_satirlar || jsonb_build_object('kalem_id', s ->> 'kalem_id', 'katsayi', v_kat, 'miktar', v_ana);
  end loop;
  -- Kalem kalanı (sevk_yaz M2521 ile aynı ölçü; önizlemede bilgi — yazım kilit altında yeniden denetler).
  for x in select o.kalem_id, sum(o.ana) ana, max(o.emik) emik from pg_temp.stk2_m8_onz o group by o.kalem_id order by o.kalem_id loop
    v_kalan := x.emik - public.stk2_a5_kalem_sevk(x.kalem_id, v_donem);
    if x.ana > v_kalan then
      raise exception 'Kalem %: sevk (% ana) kalanı (%) aşıyor — fazla sevk yapılmaz', public.stk2_a2_kalem_ad(x.kalem_id), trim_scale(x.ana),
        trim_scale(v_kalan) using errcode = 'M2521';
    end if;
  end loop;
  return public.stk2_m8_hesap('satis', v_satirlar, false, 'kalem');
end $$;

-- ───────────────────────────── AÇIK UÇLAR ─────────────────────────────
-- Önizleme. Yazmaz (kalıcı iz bırakmaz). Yük:
--   {tur: satis|alis, satirlar: [{stok_hareket_id, miktar}], defter, tarih?, kur?, kur_tarihi?, aciklama?}      — sonradan fatura
--   {tur: satis_sevk, siparis_id, satirlar: [sevk satırı: {kalem_id, depo_id, girilen_miktar, birim_id?, katsayi?, ana_miktar?}],
--    defter, tarih?, kur?, kur_tarihi?, aciklama?}                                                                 — faturalı sevk (birlikte)
-- Döner: hesap (fiyat, oran + kaynak her satırda), baslik (tarih, kur, kur tarihi, defter), toplam_try ve iz (yazımda onizleme_iz).
-- VOLATILE: faturalı sevk önizlemesi eşlemesi henüz yazılmamış kalemin eşlemesini bir ALT İŞLEMDE kurup geri alır (sevkin kuracağı eşlemenin
-- aynısı; adla eşleme yok). Önizleme sevk numarası tüketmez.
create function public.stk2_fatura_onizle(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_anahtar text;
  v_tur text;
  v_donem text;
  h jsonb;
  b jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Yük nesne olmalı' using errcode = 'M2800'; end if;
  v_tur := p ->> 'tur';
  select string_agg(k, ', ' order by k) into v_anahtar from jsonb_object_keys(p) k
    where k not in ('tur', 'satirlar', 'defter', 'tarih', 'kur', 'kur_tarihi', 'aciklama', case when v_tur = 'satis_sevk' then 'siparis_id' else 'tur' end);
  if v_anahtar is not null then raise exception 'Tanınmayan alan: % — istek reddedildi', v_anahtar using errcode = 'M2801'; end if;
  if v_tur = 'satis' then perform public.stk2_m8_yetki_ad('satis', 'satis');
  elsif v_tur = 'satis_sevk' then
    perform public.stk2_yetki(array['stok'], 'sevk');
    perform public.stk2_m8_yetki_ad('satis', 'satis');
  elsif v_tur = 'alis' then
    if not coalesce(public.yetki_var_mi(array['fatura'], 'alis'), false) and not coalesce(public.yetki_var_mi(array['fatura'], 'alis_onay'), false)
       and auth.jwt() is not null and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
      raise exception 'Bu işlem için yetkiniz yok (gereken: fatura alış ya da alış onayı)' using errcode = '42501';
    end if;
  else raise exception 'tur satis, satis_sevk ya da alis olmalı' using errcode = 'M2800';
  end if;

  if v_tur <> 'satis_sevk' then
    h := public.stk2_m8_hesap(v_tur, p -> 'satirlar', true, 'hareket');
    b := public.stk2_m8_baslik(p, h ->> 'para_birimi');
    return h - 'iz_kalem' || jsonb_build_object('baslik', b, 'toplam_try', round((h ->> 'toplam')::numeric * (b ->> 'kur')::numeric, 2),
      'iz', public.stk2_m8_iz(h ->> 'iz', b), 'bag_turu', 'sonradan');
  end if;

  v_donem := public.stk2_kapi();
  h := public.stk2_m8_sevk_hesap(p, v_donem);
  b := public.stk2_m8_baslik(p, h ->> 'para_birimi');
  return h - 'iz' - 'iz_kalem' || jsonb_build_object('baslik', b, 'toplam_try', round((h ->> 'toplam')::numeric * (b ->> 'kur')::numeric, 2),
    'iz', public.stk2_m8_iz(h ->> 'iz_kalem', b), 'bag_turu', 'birlikte');
end $$;

-- Ortak sonradan yazıcı (satış kesin / alış bekleyen). p_tur satis|alis.
create function public.stk2_m8_fatura_yaz(p jsonb, p_tur text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_istek text;
  h jsonb;
  b jsonb;
  f public.stk2_fatura;
  v_sonuc jsonb;
  v_tbn text;
begin
  v_onceki := public.stk2_a2_istek(p, case when p_tur = 'satis' then 'satis_faturasi' else 'alis_faturasi' end,
    case when p_tur = 'satis' then array['satirlar', 'onizleme_iz', 'tarih', 'kur', 'kur_tarihi', 'defter', 'aciklama']
         else array['satirlar', 'onizleme_iz', 'tarih', 'kur', 'kur_tarihi', 'defter', 'aciklama', 'tedarikci_belge_no'] end);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_m8_yetki_ad(p_tur, p_tur);

  -- Stok satırlarını kimlik sırasıyla kilitle (bagla da kilitler; hesap kalanı kilitten SONRA okunsun diye burada). Eşzamanlı iki fatura
  -- aynı satırı isterse ikincisi birincinin bitmesini bekler, sonra kalanı görür (M2505).
  perform 1 from public.stk2_hareket where id in (select (x ->> 'stok_hareket_id')::bigint from jsonb_array_elements(
    case when jsonb_typeof(p -> 'satirlar') = 'array' then p -> 'satirlar' else '[]'::jsonb end) x
    where (x ->> 'stok_hareket_id') ~ '^[0-9]{1,18}$') order by id for update;
  h := public.stk2_m8_hesap(p_tur, p -> 'satirlar', true, 'hareket');
  perform public.stk2_m8_cari_kilit(h ->> 'cari_id');   -- 958: pasifleştirme yarışı (kilit stok satırlarından SONRA)
  b := public.stk2_m8_baslik(p, h ->> 'para_birimi');
  if nullif(p ->> 'onizleme_iz', '') is null then
    raise exception 'Önizleme izi zorunlu: fatura önce önizlenir (oran, kaynak, tutar, tarih, kur, defter) — kayıt yapılmadı' using errcode = 'M2810';
  end if;
  if p ->> 'onizleme_iz' <> public.stk2_m8_iz(h ->> 'iz', b) then
    raise exception 'Önizleme bayat: önizlemeden sonra fiyat / KDV oranı / kaynağı / para birimi ya da tarih / kur / defter değişti — yeniden önizleyin; kayıt yapılmadı'
      using errcode = 'M2810';
  end if;
  if p_tur = 'alis' then
    v_tbn := nullif(btrim(coalesce(p ->> 'tedarikci_belge_no', '')), '');
    if v_tbn is null then raise exception 'Tedarikçinin belge numarası zorunlu (alış faturası)' using errcode = 'M2808'; end if;
    if length(v_tbn) > 60 then raise exception 'Tedarikçi belge numarası en çok 60 karakter' using errcode = 'M2808'; end if;
    if exists (select 1 from public.stk2_fatura x where x.tur = 'alis' and x.durum <> 'iptal' and x.cari_id = h ->> 'cari_id'
               and lower(btrim(x.tedarikci_belge_no)) = lower(v_tbn)) then
      raise exception 'Bu tedarikçinin % numaralı belgesi zaten kayıtlı — aynı alış faturası iki kez girilemez', v_tbn using errcode = 'M2808';
    end if;
  end if;

  v_istek := public.stk2_a2_istek_ac(p, case when p_tur = 'satis' then 'satis_faturasi' else 'alis_faturasi' end);
  f := public.stk2_m8_fatura_ic(p_tur, h, b, v_istek, v_donem, v_tbn, null, null);
  v_sonuc := public.stk2_m8_sonuc(f, jsonb_array_length(h -> 'satirlar'));
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- Yük: {istek, satirlar: [{stok_hareket_id, miktar}], onizleme_iz, defter, tarih?, kur?, kur_tarihi?, aciklama?}
create function public.stk2_satis_faturasi_yaz(p jsonb) returns jsonb
language sql security definer set search_path = public, pg_temp as $$ select public.stk2_m8_fatura_yaz(p, 'satis') $$;
-- Yük: yukarıdaki + tedarikci_belge_no (zorunlu).
create function public.stk2_alis_faturasi_yaz(p jsonb) returns jsonb
language sql security definer set search_path = public, pg_temp as $$ select public.stk2_m8_fatura_yaz(p, 'alis') $$;

-- FATURALI SEVK (A1 birlikte; kullanıcı 17 Aralık): sevk + satış faturası TEK sunucu işleminde. Biri reddedilirse hiçbiri kalmaz (tek işlev =
-- tek veritabanı işlemi; hata her iki yarıyı geri alır). Yük:
--   {istek, siparis_id, teslim?, aciklama?, satirlar: [sevk satırı — stk2_sevk_yaz ile aynı],
--    fatura: {onizleme_iz, defter, tarih?, kur?, kur_tarihi?, aciklama?}}
-- İzin: stok.sevk VE fatura.satis. Sevk yarısı stk2_sevk_yaz'ın kendisi (aynı denetim ve kilitler); fiş, stk2_a2_fis_ac kancasıyla işlem
-- grubunu taşır; fatura yarısı bu grupla BİRLİKTE bağlanır (S-3 kapısı). Tekrar gönderim: dış istek (sevk_fatura) saklı sonucu döner;
-- iç sevk isteği dış istekten türer (istek + '/sevk'). Eşzamanlı iki faturalı sevk: sevk_yaz'ın kalem kilidi + kalan (M2521).
create function public.stk2_sevk_faturali_yaz(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_istek text;
  v_fat jsonb;
  v_anahtar text;
  v_grup text;
  v_sevk jsonb;
  v_hsat jsonb;
  h jsonb;
  b jsonb;
  f public.stk2_fatura;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'sevk_fatura', array['siparis_id', 'teslim', 'aciklama', 'satirlar', 'fatura']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'sevk');
  perform public.stk2_m8_yetki_ad('satis', 'satis');
  v_fat := p -> 'fatura';
  if v_fat is null or jsonb_typeof(v_fat) <> 'object' then raise exception 'fatura nesnesi zorunlu (faturalı sevk)' using errcode = 'M2800'; end if;
  select string_agg(k, ', ' order by k) into v_anahtar from jsonb_object_keys(v_fat) k
    where k not in ('onizleme_iz', 'defter', 'tarih', 'kur', 'kur_tarihi', 'aciklama');
  if v_anahtar is not null then
    raise exception 'fatura: tanınmayan alan % — istek reddedildi (fiyat / iskonto / masraf gönderilmez)', v_anahtar using errcode = 'M2801';
  end if;
  if nullif(v_fat ->> 'onizleme_iz', '') is null then
    raise exception 'Önizleme izi zorunlu: faturalı sevk önce önizlenir — kayıt yapılmadı' using errcode = 'M2810';
  end if;

  -- Ön denetim (sevk yazılmadan): önizleme izi bugünkü fiyat / KDV / başlıkla uyuşmuyorsa sevk numarası tüketilmeden ret. Sevkten sonraki
  -- denetim (aşağıda) aradaki eşzamanlı değişikliği yakalar; o yolda ve cari yazma koşulu (b2) reddinde kayıt kalmaz ama SEV sıra numarası
  -- tüketilmiş olur (PostgreSQL dizisi işlemle geri alınmaz; faturasız sevkte M2060 / M2523 / M2526 retlerinde de böyledir).
  h := public.stk2_m8_sevk_hesap(p, v_donem);
  -- 958: cari kilidi SEVK YAZILMADAN (sevk yarısı değişiklik sayacına dokunmadan önce; pasifleştirmeyle aynı sıra: cari → sayaç). Pasifse
  -- sevk numarası da tüketilmez.
  perform public.stk2_m8_cari_kilit(h ->> 'cari_id');
  b := public.stk2_m8_baslik(v_fat, h ->> 'para_birimi');
  if v_fat ->> 'onizleme_iz' <> public.stk2_m8_iz(h ->> 'iz_kalem', b) then
    raise exception 'Önizleme bayat: önizlemeden sonra fiyat / KDV / para birimi / miktar ya da tarih / kur / defter değişti — sevk de fatura da yazılmadı; yeniden önizleyin'
      using errcode = 'M2810';
  end if;

  v_istek := public.stk2_a2_istek_ac(p, 'sevk_fatura');
  v_grup := 'sevkfat:' || md5(v_istek);
  perform set_config('stk2.m8_grup', v_grup, true);
  v_sevk := public.stk2_sevk_yaz(jsonb_build_object('istek', v_istek || '/sevk', 'siparis_id', p -> 'siparis_id', 'teslim', p -> 'teslim',
    'aciklama', p -> 'aciklama', 'satirlar', p -> 'satirlar') - (case when p ? 'teslim' then '' else 'teslim' end)
    - (case when p ? 'aciklama' then '' else 'aciklama' end));
  perform set_config('stk2.m8_grup', '', true);
  if not exists (select 1 from public.stk2_fis where id = v_sevk ->> 'fis_id' and islem_grubu = v_grup and olusturma = now()) then
    -- İç istek kimliği daha önce başka bir sevkte kullanılmışsa sevk_yaz eski sonucu döner; bu işlemin sevki değildir.
    raise exception 'Faturalı sevkin sevk yarısı bu işlemde yazılmadı (iç istek çakışması) — kayıt yapılmadı' using errcode = 'M2507';
  end if;

  select jsonb_agg(jsonb_build_object('stok_hareket_id', (x ->> 'hareket_id')::bigint, 'miktar', abs((x ->> 'miktar')::numeric))
                   order by (x ->> 'satir_no')::int)
    into v_hsat from jsonb_array_elements(v_sevk -> 'satirlar') x;
  h := public.stk2_m8_hesap('satis', v_hsat, true, 'hareket');
  b := public.stk2_m8_baslik(v_fat, h ->> 'para_birimi');
  if v_fat ->> 'onizleme_iz' <> public.stk2_m8_iz(h ->> 'iz_kalem', b) then
    raise exception 'Önizleme bayat: önizlemeden sonra fiyat / KDV / para birimi / miktar ya da tarih / kur / defter değişti — sevk de fatura da yazılmadı; yeniden önizleyin'
      using errcode = 'M2810';
  end if;
  f := public.stk2_m8_fatura_ic('satis', h, b, v_istek, v_donem, null, v_grup, v_sevk ->> 'fis_id');
  v_sonuc := jsonb_build_object('sevk', v_sevk - 'istek', 'fatura', public.stk2_m8_sonuc(f, jsonb_array_length(h -> 'satirlar')), 'istek', v_istek,
    'islem_grubu', v_grup);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- S1 onayı. Yük: {istek, fatura_id}. Bekleyen → kesin. Kaynak yeniden hesaplanır: saklı fiyat / oran / kaynak / para birimi / katsayı
-- değiştiyse ret (bayat; fatura iptal edilip yeniden kesilir). Bağların tamamı hâlâ bekleyen olmalı. Hazırlayan kendi faturasını iki yetkisi
-- de varsa onaylayabilir (kullanıcı 17 Aralık); hazırlayan (olusturan*) ve onaylayan (onaylayan*) ayrı sütunlarda iz bırakır.
create function public.stk2_alis_faturasi_onayla(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_istek text;
  f public.stk2_fatura;
  h jsonb;
  v_n int;
  v_fark int;
  c jsonb;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'alis_fatura_onay', array['fatura_id']);
  if v_onceki is not null then return v_onceki; end if;
  perform public.stk2_kapi();
  perform public.stk2_m8_yetki_ad('alis', 'alis_onay');
  select * into f from public.stk2_fatura where id = p ->> 'fatura_id' for update;
  if not found or f.tur <> 'alis' then raise exception 'Alış faturası bulunamadı' using errcode = 'M2812'; end if;
  if f.durum <> 'bekleyen' then
    raise exception 'Fatura % onay beklemiyor (durum %)', f.no, f.durum using errcode = 'M2812';
  end if;
  perform 1 from public.stk2_hareket where id in (select stok_hareket_id from public.stk2_fatura_satir where fatura_id = f.id) order by id for update;
  select count(*) into v_n from public.stk2_fatura_satir fs
    where fs.fatura_id = f.id and exists (select 1 from public.stk2_s3_bag b where b.mali_belge_tur = 'alis_faturasi' and b.mali_belge_id = f.id
      and b.mali_satir_no = fs.satir_no and b.stok_hareket_id = fs.stok_hareket_id and b.miktar = fs.miktar and b.durum = 'bekleyen');
  if v_n <> (select count(*) from public.stk2_fatura_satir where fatura_id = f.id) then
    raise exception 'Fatura %: bağlı mal kabul satırlarından biri artık bu faturaya bağlı değil — fatura iptal edilip yeniden kesilmeli', f.no
      using errcode = 'M2811';
  end if;
  h := public.stk2_m8_hesap('alis', (select jsonb_agg(jsonb_build_object('stok_hareket_id', stok_hareket_id, 'miktar', miktar) order by satir_no)
    from public.stk2_fatura_satir where fatura_id = f.id), false, 'hareket');
  perform public.stk2_m8_cari_kilit(f.cari_id);   -- 958: bekleyen faturanın carisi onaydan önce pasifleştirildiyse onaylanmaz (M2815)
  select count(*) into v_fark from public.stk2_fatura_satir fs join jsonb_array_elements(h -> 'satirlar') x on (x ->> 'satir_no')::int = fs.satir_no
    where fs.fatura_id = f.id and ((x ->> 'birim_fiyat')::numeric is distinct from fs.birim_fiyat or (x ->> 'kdv_orani')::numeric is distinct from fs.kdv_orani
      or x ->> 'kdv_kaynak' is distinct from fs.kdv_kaynak or (x ->> 'katsayi')::numeric is distinct from fs.katsayi
      or (x ->> 'stok_hareket_id')::bigint is distinct from fs.stok_hareket_id);
  if v_fark > 0 or h ->> 'para_birimi' is distinct from f.para_birimi or h ->> 'cari_id' is distinct from f.cari_id then
    raise exception 'Fatura % bayat: kesilmesinden sonra kaynak kalemde fiyat / KDV oranı / kaynağı / para birimi değişti (% satır) — onaylanmadı; iptal edip yeniden kesin',
      f.no, v_fark using errcode = 'M2810';
  end if;
  v_istek := public.stk2_a2_istek_ac(p, 'alis_fatura_onay');
  perform set_config('stk2.m8', '1', true);
  perform public.stk2_s3_bag_kesinlestir('alis_faturasi', f.id);
  if f.toplam > 0 then c := public.stk2_m8_cari_yaz(f); end if;
  update public.stk2_fatura set durum = 'kesin', stk_fis_id = c ->> 'stk_fis_id', car_hareket_id = c ->> 'car_hareket_id', onaylayan = auth.uid(),
    onaylayan_eposta = lower(auth.jwt() ->> 'email'), onay_zamani = now() where id = f.id
    returning * into f;
  perform set_config('stk2.m8', '', true);
  v_sonuc := public.stk2_m8_sonuc(f, v_n) || jsonb_build_object('istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- Bekleyen alış faturası iptali. Yük: {istek, fatura_id, neden}. Kesin fatura iptal edilmez (K-8-4).
create function public.stk2_alis_faturasi_iptal(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_istek text;
  f public.stk2_fatura;
  v_neden text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'alis_fatura_iptal', array['fatura_id', 'neden']);
  if v_onceki is not null then return v_onceki; end if;
  perform public.stk2_kapi();
  if not coalesce(public.yetki_var_mi(array['fatura'], 'alis'), false) and not coalesce(public.yetki_var_mi(array['fatura'], 'alis_onay'), false)
     and auth.jwt() is not null and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'Bu işlem için yetkiniz yok (gereken: fatura alış ya da alış onayı)' using errcode = '42501';
  end if;
  v_neden := nullif(btrim(coalesce(p ->> 'neden', '')), '');
  if v_neden is null then raise exception 'İptal nedeni zorunlu' using errcode = 'M2813'; end if;
  select * into f from public.stk2_fatura where id = p ->> 'fatura_id' for update;
  if not found or f.tur <> 'alis' then raise exception 'Alış faturası bulunamadı' using errcode = 'M2813'; end if;
  if f.durum = 'kesin' then
    raise exception 'Kesin fatura % sıradan iptal edilemez — mali düzeltme / iade belgesi henüz yok (açık iş)', f.no using errcode = 'M2809';
  end if;
  if f.durum <> 'bekleyen' then raise exception 'Fatura % zaten iptal' , f.no using errcode = 'M2813'; end if;
  v_istek := public.stk2_a2_istek_ac(p, 'alis_fatura_iptal');
  perform set_config('stk2.m8', '1', true);
  perform public.stk2_s3_bag_coz('alis_faturasi', f.id, 'alış faturası iptal: ' || v_neden);
  update public.stk2_fatura set durum = 'iptal', iptal_eden = auth.uid(), iptal_eden_eposta = lower(auth.jwt() ->> 'email'), iptal_zamani = now(),
    iptal_nedeni = v_neden where id = f.id;
  perform set_config('stk2.m8', '', true);
  v_sonuc := jsonb_build_object('fatura_id', f.id, 'no', f.no, 'durum', 'iptal', 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- Belirsiz sonucun doğrulanması (istemci: yanıt gelmedi → aynı istek kimliğiyle sor). Yalnız kendi fatura isteği; yalnız fatura izni olan
-- (ya da sevk + fatura) kullanıcı. Döner {islem, sonuc (DAR: kimlik / numara / durum — tutar yok), zaman} ya da null (işlenmiş istek yok).
-- stk2_istek_sonuc (M3) stok / üretim izni ister: yalnız fatura izni olan kullanıcı orada 42501 alır — bu yüzden ayrı uç.
create function public.stk2_fatura_istek_sonuc(p_istek text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  x public.stk2_istek;
  s jsonb;
begin
  if auth.jwt() is not null and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    if not coalesce(public.yetki_var_mi(array['fatura'], 'satis'), false) and not coalesce(public.yetki_var_mi(array['fatura'], 'alis'), false)
       and not coalesce(public.yetki_var_mi(array['fatura'], 'alis_onay'), false) then
      raise exception 'Bu işlem için yetkiniz yok (gereken: bir fatura yetkisi)' using errcode = '42501';
    end if;
    select * into x from public.stk2_istek i where i.istek = p_istek and i.kullanici is not null and i.kullanici = auth.uid()
      and i.islem in ('satis_faturasi', 'alis_faturasi', 'alis_fatura_onay', 'alis_fatura_iptal', 'sevk_fatura');
  else
    select * into x from public.stk2_istek i where i.istek = p_istek
      and i.islem in ('satis_faturasi', 'alis_faturasi', 'alis_fatura_onay', 'alis_fatura_iptal', 'sevk_fatura');
  end if;
  if not found then return null; end if;
  s := case when x.islem = 'sevk_fatura' then coalesce(x.sonuc -> 'fatura', '{}'::jsonb) || jsonb_build_object('sevk_no', x.sonuc -> 'sevk' ->> 'no',
         'sevk_fis_id', x.sonuc -> 'sevk' ->> 'fis_id') else coalesce(x.sonuc, '{}'::jsonb) end;
  return jsonb_build_object('islem', x.islem, 'zaman', x.zaman, 'sonuc', (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(s) e
    where e.key in ('fatura_id', 'no', 'tur', 'durum', 'cari_hareketi', 'sevk_no', 'sevk_fis_id', 'istek')));
end $$;

-- A1 kancası: stk2_a2_fis_ac (M2) yalnız faturalı sevk içinde (stk2.m8_grup dolu) SEV fişine işlem grubunu yazar ve S-3 grup işaretini
-- (stk2.grup_yazildi, M1 stk2_fis_yaz ile aynı biçim) koyar. Başka her çağrıda (faturasız sevk dahil) davranış M2 özgün işleviyle AYNI.
-- Geri alma özgün metni geri yükler (M8-fatura-geri-al.sql).
create or replace function public.stk2_a2_fis_ac(p_tur text, p_donem text, p_istek text, p_kaynak text, p_hedef text, p_neden text, p_aciklama text)
  returns public.stk2_fis
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  f public.stk2_fis;
  v_grup text := case when p_tur = 'SEV' then nullif(current_setting('stk2.m8_grup', true), '') end;
begin
  insert into public.stk2_fis (no, tur, donem_id, istek, kaynak_depo_id, hedef_depo_id, neden_id, aciklama, olusturan, islem_grubu)
    values (p_tur || '-' || to_char(now(), 'YYMMDD') || lpad(nextval('public.stk2_fis_no_seq')::text, 6, '0'), p_tur, p_donem, p_istek,
      p_kaynak, p_hedef, p_neden, nullif(p_aciklama, ''), auth.uid(), v_grup)
    returning * into f;
  if v_grup is not null then
    perform set_config('stk2.grup_yazildi', coalesce(current_setting('stk2.grup_yazildi', true), '') || '|' || v_grup || '|', true);
  end if;
  return f;
end $$;

-- ───────────────────────────── OKUMA (görünümler; tutar maskeli) ─────────────────────────────
-- Belge görme: ilgili fatura izni ya da cari / muhasebe görüntüleme. Tutar görme: cari tutar görme (M7b1 'cari') VE türün fiyat görme
-- izni (alış / satış). Görmeyene tutar sütunları NULL ve `tutar_gizli = true` (gizli ≠ 0; istemci "gizli" yazar). Oran ve kaynağı fiyat
-- değildir, görünür. Görünümler sahibinin haklarıyla tablo okur; koşul görünümün içinde (security_barrier). İç yardımcı çağrılmaz
-- (görünümdeki işlev çağrısı okuyanın çalıştırma izniyle denetlenir) — aşağıdaki iki işlev oturumlara açıktır, yalnız evet / hayır döner.
create function public.stk2_m8_okur(p_tur text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') = 'service_role'
      or coalesce(public.yetki_var_mi(array['fatura'], case when p_tur = 'satis' then 'satis' else 'alis' end), false)
      or (p_tur = 'alis' and coalesce(public.yetki_var_mi(array['fatura'], 'alis_onay'), false))
      or coalesce(public.yetki_var_mi(array['cari'], 'goruntuleme'), false) or coalesce(public.yetki_var_mi(array['muhasebe'], 'goruntuleme'), false)
$$;
create function public.stk2_m8_tutar_gorur(p_tur text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.gorebilir('cari') and public.gorebilir(case when p_tur = 'satis' then 'satis' else 'alis' end)
$$;

create view public.stk2_fatura_v with (security_barrier) as
  select f.id, f.no, f.tur, f.durum, f.cari_id, c.unvan as cari_ad, f.fatura_tarihi, f.para_birimi, f.kur, f.kur_tarihi, f.defter, f.tedarikci_belge_no,
    f.aciklama, f.stk_fis_id, f.car_hareket_id is not null as cari_hareketi, f.islem_grubu, f.sevk_fis_id, sf.no as sevk_fis_no,
    f.olusturan_eposta, f.olusturma, f.onaylayan_eposta, f.onay_zamani, f.iptal_eden_eposta, f.iptal_zamani, f.iptal_nedeni,
    (select count(*) from public.stk2_fatura_satir s where s.fatura_id = f.id) as satir_sayisi,
    not public.stk2_m8_tutar_gorur(f.tur) as tutar_gizli,
    case when public.stk2_m8_tutar_gorur(f.tur) then f.matrah end as matrah,
    case when public.stk2_m8_tutar_gorur(f.tur) then f.kdv_tutari end as kdv_tutari,
    case when public.stk2_m8_tutar_gorur(f.tur) then f.toplam end as toplam,
    case when public.stk2_m8_tutar_gorur(f.tur) then f.toplam_try end as toplam_try
  from public.stk2_fatura f left join public.cariler c on c.id = f.cari_id left join public.stk2_fis sf on sf.id = f.sevk_fis_id
  where public.stk2_m8_okur(f.tur);

create view public.stk2_fatura_satir_v with (security_barrier) as
  select s.fatura_id, f.no as fatura_no, f.tur, f.durum, s.satir_no, s.kaynak_tur, s.kaynak_satir_id, s.stok_hareket_id, hf.no as kaynak_fis_no,
    s.siparis_id, sp.siparis_no, s.kalem_id, s.urun_id, u.ad as urun_ad, s.varyant_id, s.miktar, s.katsayi, s.kalem_birim_id,
    trim_scale(round(s.miktar / s.katsayi, 6)) as kalem_miktar, s.kdv_orani, s.kdv_kaynak, s.fiyat_kaynak,
    not public.stk2_m8_tutar_gorur(f.tur) as tutar_gizli,
    case when public.stk2_m8_tutar_gorur(f.tur) then s.birim_fiyat end as birim_fiyat,
    case when public.stk2_m8_tutar_gorur(f.tur) then s.matrah end as matrah,
    case when public.stk2_m8_tutar_gorur(f.tur) then s.kdv_tutari end as kdv_tutari,
    case when public.stk2_m8_tutar_gorur(f.tur) then s.toplam end as toplam
  from public.stk2_fatura_satir s join public.stk2_fatura f on f.id = s.fatura_id
    join public.stk2_hareket h on h.id = s.stok_hareket_id join public.stk2_fis hf on hf.id = h.fis_id
    left join public.siparisler sp on sp.id = s.siparis_id left join public.urunler u on u.id = s.urun_id
  where public.stk2_m8_okur(f.tur);

-- Alış: faturalanacak mal kabul satırları (fiyatsız; M4-5 kalanı satır içinde — stk2_sevk_satir_v kalıbı).
create view public.stk2_kabul_faturalanacak_v with (security_barrier) as
  select ks.id as kabul_satir_id, ks.kabul_id, k.no as kabul_no, ks.alg_hareket_id as stok_hareket_id, hf.no as fis_no, h.olusturma as tarih,
    ks.alis_kalem_id as kalem_id, k0.siparis_id, sp.siparis_no, sp.cari_id, c.unvan as cari_ad, ks.urun_id, u.ad as urun_ad, ks.varyant_id,
    h.miktar,
    coalesce((select sum(x.miktar) from public.stk2_s3_bag x where x.stok_hareket_id = h.id and x.durum = 'kesin'), 0) as faturalanan_kesin,
    coalesce((select sum(x.miktar) from public.stk2_s3_bag x where x.stok_hareket_id = h.id and x.durum = 'bekleyen'), 0) as faturalanan_bekleyen,
    abs(h.miktar)
      - coalesce((select sum(x.miktar) from public.stk2_s3_bag x where x.stok_hareket_id = h.id and x.durum <> 'cozuldu'), 0)
      - coalesce((select sum(x.miktar) from public.stk2_s3_iade_bag x where x.kaynak_hareket_id = h.id and not x.cozuldu), 0) as faturalanabilir
  from public.stk2_kabul_satir ks
    join public.stk2_kabul k on k.id = ks.kabul_id
    join public.stk2_hareket h on h.id = ks.alg_hareket_id and not h.iptal
    join public.stk2_fis hf on hf.id = h.fis_id and not hf.iptal
    left join public.siparis_kalemleri k0 on k0.id = ks.alis_kalem_id
    left join public.siparisler sp on sp.id = k0.siparis_id
    left join public.cariler c on c.id = sp.cari_id
    left join public.urunler u on u.id = ks.urun_id
  where public.stk2_m8_okur('alis');

-- Satış: faturalanacak irsaliye satırları (fiyatsız; M4-5 kalanı satır içinde). Fatura izni olan ama stok / sipariş okuma izni olmayan
-- kullanıcı da faturalayacağı satırı görebilsin diye (stk2_sevk_satir_v stk2_a5_okur ister). Yalnız geçerli (geri alınmamış) satırlar.
create view public.stk2_sevk_faturalanacak_v with (security_barrier) as
  select s.id as sevk_satir_id, s.fis_id, f.no as fis_no, f.olusturma as tarih, s.satir_no, s.siparis_id, sp.siparis_no, sv.cari_id, c.unvan as cari_ad,
    s.kalem_id, s.urun_id, u.ad as urun_ad, r.ad as renk_ad, o.ad as olcu_ad, s.girilen_miktar, b.ad as birim_ad, s.miktar, s.hareket_id as stok_hareket_id,
    coalesce((select sum(x.miktar) from public.stk2_s3_bag x where x.stok_hareket_id = h.id and x.durum = 'kesin'), 0) as faturalanan_kesin,
    abs(h.miktar)
      - coalesce((select sum(x.miktar) from public.stk2_s3_bag x where x.stok_hareket_id = h.id and x.durum <> 'cozuldu'), 0)
      - coalesce((select sum(x.miktar) from public.stk2_s3_iade_bag x where x.kaynak_hareket_id = h.id and not x.cozuldu), 0) as faturalanabilir
  from public.stk2_sevk_satir s
    join public.stk2_sevk sv on sv.fis_id = s.fis_id
    join public.stk2_fis f on f.id = s.fis_id and not f.iptal
    join public.stk2_hareket h on h.id = s.hareket_id and not h.iptal
    left join public.siparisler sp on sp.id = s.siparis_id
    left join public.cariler c on c.id = sv.cari_id
    left join public.stk_varyant v on v.id = s.varyant_id
    left join public.urunler u on u.id = s.urun_id
    left join public.stk_renk r on r.id = v.renk_id
    left join public.stk_olcu o on o.id = v.olcu_id
    left join public.birim b on b.id = s.girilen_birim_id
  where public.stk2_m8_okur('satis');

-- Denetim (M8). Hepsi 0 olmalı. İşlev çağrısı yok.
create view public.stk2_m8_denetim_v as
  select 'F1'::text as kod, 'kesin faturanın para fişi / cari satırı yok, iptal ya da tutarı / birimi / carisi / yönü uyuşmuyor'::text as aciklama, count(*) as sayi
    from public.stk2_fatura f
    left join public.stk_fis sf on sf.id = f.stk_fis_id
    left join public.car_hareket ch on ch.id = f.car_hareket_id
    where f.durum = 'kesin' and f.toplam > 0 and (sf.id is null or ch.id is null or sf.iptal or ch.iptal or ch.fis_id is distinct from sf.id or ch.tutar <> f.toplam
      or ch.para_birimi is distinct from f.para_birimi or ch.cari_id <> f.cari_id or sf.tutar <> f.toplam
      or ch.yon is distinct from case when f.tur = 'satis' then 'Borç' else 'Alacak' end
      or (select count(*) from public.car_hareket x where x.fis_id = sf.id) <> 1)
  union all
  select 'F2', 'fatura satırı ile etkin bağ kümesi uyuşmuyor (kesin → kesin bağ, bekleyen → bekleyen bağ, iptal → bağ yok)', count(*)
    from public.stk2_fatura f
    where exists (select fs.satir_no, fs.stok_hareket_id, fs.miktar from public.stk2_fatura_satir fs where fs.fatura_id = f.id and f.durum <> 'iptal'
                  except select b.mali_satir_no, b.stok_hareket_id, b.miktar from public.stk2_s3_bag b
                   where b.mali_belge_id = f.id and b.mali_belge_tur = case when f.tur = 'satis' then 'satis_faturasi' else 'alis_faturasi' end and b.durum = f.durum)
       or exists (select 1 from public.stk2_s3_bag b where b.mali_belge_id = f.id and b.durum <> 'cozuldu'
                  and (b.durum <> f.durum or not exists (select 1 from public.stk2_fatura_satir fs where fs.fatura_id = f.id and fs.satir_no = b.mali_satir_no
                       and fs.stok_hareket_id = b.stok_hareket_id and fs.miktar = b.miktar)))
  union all
  select 'F3', 'başlık tutarları satırların toplamı değil ya da TRY karşılığı ≠ round(toplam × kur, 2)', count(*) from public.stk2_fatura f
    where f.matrah <> coalesce((select sum(s.matrah) from public.stk2_fatura_satir s where s.fatura_id = f.id), -1)
       or f.kdv_tutari <> coalesce((select sum(s.kdv_tutari) from public.stk2_fatura_satir s where s.fatura_id = f.id), -1)
       or f.toplam_try <> round(f.toplam * f.kur, 2)
  union all
  select 'F4', 'etkin fatura bağı faturası olmayan belgeye işaret ediyor (fatura kimliği biçiminde)', count(*) from public.stk2_s3_bag b
    where b.durum <> 'cozuldu' and b.mali_belge_id like 'ft-%' and not exists (select 1 from public.stk2_fatura f where f.id = b.mali_belge_id)
  union all
  select 'F5', 'fatura satırının kaynağı (irsaliye / kabul satırı) stok satırıyla uyuşmuyor', count(*) from public.stk2_fatura_satir s
    where (s.kaynak_tur = 'sevk' and not exists (select 1 from public.stk2_sevk_satir x where x.id = s.kaynak_satir_id and x.hareket_id = s.stok_hareket_id and x.kalem_id = s.kalem_id))
       or (s.kaynak_tur = 'kabul' and not exists (select 1 from public.stk2_kabul_satir x where x.id = s.kaynak_satir_id and x.alg_hareket_id = s.stok_hareket_id and x.alis_kalem_id = s.kalem_id))
  union all
  select 'F6', 'faturalı miktar stok satırını aşıyor', count(*) from (
    select h.id from public.stk2_hareket h join public.stk2_s3_bag b on b.stok_hareket_id = h.id and b.durum <> 'cozuldu'
    group by h.id, h.miktar having sum(b.miktar) > abs(h.miktar)) z
  union all
  select 'F7', 'sıfır toplamlı ya da kesin olmayan faturanın para fişi / cari satırı var (fatura kimliğiyle)', count(*) from public.stk2_fatura f
    where (f.durum <> 'kesin' or f.toplam = 0)
      and (f.stk_fis_id is not null or exists (select 1 from public.car_hareket ch where ch.ek ->> 'faturaId' = f.id)
           or exists (select 1 from public.stk_fis x where x.istek = 'fatura:' || f.id))
  union all
  select 'F8', 'birlikte (faturalı sevk) faturanın sevk fişi grubu / bağ türü uyuşmuyor', count(*) from public.stk2_fatura f
    where f.islem_grubu is not null and (
      not exists (select 1 from public.stk2_fis x where x.id = f.sevk_fis_id and x.tur = 'SEV' and x.islem_grubu = f.islem_grubu)
      or exists (select 1 from public.stk2_s3_bag b where b.mali_belge_id = f.id and (b.bag_turu <> 'birlikte' or b.islem_grubu is distinct from f.islem_grubu))
      or exists (select 1 from public.stk2_fatura_satir s join public.stk2_hareket h on h.id = s.stok_hareket_id
                 where s.fatura_id = f.id and h.fis_id <> f.sevk_fis_id));

-- ───────────────────────────── ERİŞİM ─────────────────────────────
do $$
declare
  t text;
  r text;
  roller text[];
begin
  select coalesce(array_agg(rolname order by rolname), '{}') into roller from pg_roles where rolname in ('anon', 'authenticated', 'service_role');
  foreach t in array array['stk2_fatura', 'stk2_fatura_satir', 'stk2_fatura_sayac'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
  end loop;
  foreach t in array array['stk2_fatura_v', 'stk2_fatura_satir_v', 'stk2_kabul_faturalanacak_v', 'stk2_sevk_faturalanacak_v', 'stk2_m8_denetim_v'] loop
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
  end loop;
  if 'authenticated' = any (roller) then
    foreach t in array array['stk2_fatura_v', 'stk2_fatura_satir_v', 'stk2_kabul_faturalanacak_v', 'stk2_sevk_faturalanacak_v'] loop
      execute format('grant select on public.%I to authenticated', t);
    end loop;
  end if;
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2_m8%' or p.proname in ('stk2_fatura_onizle', 'stk2_satis_faturasi_yaz', 'stk2_alis_faturasi_yaz',
             'stk2_alis_faturasi_onayla', 'stk2_alis_faturasi_iptal', 'stk2_sevk_faturali_yaz', 'stk2_fatura_istek_sonuc')) loop
    execute format('revoke all on function %s from public', t);
    foreach r in array roller loop execute format('revoke all on function %s from %I', t, r); end loop;
  end loop;
  if 'authenticated' = any (roller) then
    for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname in ('stk2_fatura_onizle', 'stk2_satis_faturasi_yaz', 'stk2_alis_faturasi_yaz', 'stk2_alis_faturasi_onayla',
               'stk2_alis_faturasi_iptal', 'stk2_sevk_faturali_yaz', 'stk2_fatura_istek_sonuc', 'stk2_m8_okur', 'stk2_m8_tutar_gorur') loop
      execute format('grant execute on function %s to authenticated', t);
    end loop;
  end if;
end $$;

commit;
