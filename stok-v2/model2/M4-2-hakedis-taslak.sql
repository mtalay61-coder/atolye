-- M4-2 — A4 DİLİM 2: HAKEDİŞ TASLAĞI (sunucu) — YALNIZ YEREL. Canlıya / deneme projesine kurulmaz.
-- Kapsam ve kabul ölçütleri: stok-v2/tasarim/231-A4-2-HAKEDIS-TASLAGI-KAPSAMI.md (2. sürüm: kullanıcı kararları K-H1–K-H8 + Ö-1 ölçümü).
-- Önkoşul: M1–M4 kurulu ve DEĞİŞMEMİŞ (stk2 işlev parmak izi 8ecb384d…). Hata kodları M2430–M2437 (dilim 1 M2420–M2427).
-- Dosya tek işlemdir; önkoşul tutmazsa hiçbir şey değişmez. Geri alma: M4-2-hakedis-taslak-geri-al.sql.
--
-- NE YAPAR: dönem hakedişi TASLAĞI — işçilik kayıtlarından miktar AYIRIR. Cari, mali fiş, stok YAZILMAZ; onay / red / kesin hakediş YOK
-- (dilim 3). Kullanıcı (14 Aralık): "Taslak cari veya mali fiş oluşturmasın."
--
-- KULLANICI KARARLARI (14 Aralık; 231 §9):
--   K-H1  Ayrı "Hakediş hazırla" yetkisi: hakedis.hazirla. Hazırlama muhasebe onayı ya da ödeme yetkisi VERMEZ (onay dilim 3'te ayrı anahtar).
--         Taslak tutar gösterdiği ve işçilik belgesine dokunduğu için ayrıca ücret görme + Üretim ve Cari görüntüleme ister (dilim 1'in
--         "görmediğini onaylamasın" ve işçilik belge kuralının aynısı — 231 K-H1 önerisi, kullanıcı itiraz etmedi).
--   K-H2  Başlangıç / bitiş tarihi (haftalık / aylık hızlı seçim ekranın işidir). Dönem dışı kayıt açık seçim + gerekçeyle alınır ve satırda
--         ayrı işaretlenir (donem_disi). Teslim tarihi Europe/Istanbul saatine göre (BENİM SEÇİMİM: atölyenin yerel günü).
--   K-H3  Aynı kişi için birden çok açık taslak olabilir. Bir işçilik kaydı için taslaklara ayrılan + kesin hakedişe giren toplam, kaydın
--         hakedişe esas miktarını (adet; hurda hariç) AŞAMAZ — sayı taslağa değil miktara bakar; kayıt kilitlenerek denetlenir.
--   K-H4  Fiziksel silme YOK: taslak "iptal" durumuna geçer, gerekçe zorunlu, ayrılan miktar serbest kalır, satırlar ve iz korunur.
--   K-H5  Miktar kaynak işçilik kaydının hassasiyetine uyar (kaydın adedi kaç ondalıksa en çok o kadar — BENİM YORUMUM: kayıtta ayrı birim
--         alanı yok, hassasiyet kaydın kendi adedinden okunur). Ara parçalar aşağı kesilir (trunc, 2 ondalık); kaydı TAMAMLAYAN parça kalan
--         tutarı alır — kuruş farkı son parçada kapanır, parçaların toplamı kaynak tutarı hiçbir zaman AŞMAZ.
--   K-H6  Yalnız TASLAKTAKİ teslim geri alınırsa ilgili pay aynı işlemde taslaktan düşer (satır 'dustu', geçmiş saklanır), taslak
--         "değişti — yeniden kontrol gerekli" işaretlenir. Kesin hakediş bu yolu kullanmaz (dilim 3'te kesin durum doğunca bu tetikleyici
--         taslak DIŞINDAKİ başlıkta işlemi durdurur; düzeltme dilim 4).
--   K-H7  Ayrı belirsiz işlem kaydı (istemci; ekran yok bu turda). Sunucu: istek defteri (aynı istek + aynı içerik → ilk sonuç; farklı
--         içerik → ret) ve sonuç sorgusu stk2_hakedis_istek_sonuc.
--   K-H8  "Kalanın tamamını al" ekranın işidir; sunucu kaydetmeden ÖNCE özet için salt okur önizleme verir (stk2_hakedis_onizle: miktar,
--         tutar ve son parça kuralı kaydetmeyle aynı hesap).
--
-- Ö-1 ÖLÇÜMÜ (231; kullanıcı: "maaşlı / bölüm personeli ile hakedişe tabi fason / parça başı ayrımı güvenilir değilse tahminle dahil etme"):
--   * Fason: güvenilir. İş verilirken rol cari KİMLİĞİYLE (stk2_usta_fason) belirlenir, işe (stk2_atama.usta_rol) ve teslimde işçilik
--     kaydına (stk2_iscilik_kayit.usta_rol) sabitlenir; sonradan etiket / tip değişse de kayıt değişmez.
--   * Personel (cariler.tip = 'Personel'): GÜVENİLİR DEĞİL. Model 1 (015 iscilikBolumu) maaşlı bölüm ile parça başını üç işaretle ayırır:
--     Fasoncu etiketi (ad), bölümün personel listesi (tanimlar.bolumler[].personel[].cariId — kimlik ama sabitlenmemiş, sonradan değişir) ve
--     prosesin bölüme bağlanması (tanimlar.bolumler[].prosesler — proses ADI). Model 2 işçilik kaydı bunların hiçbirini teslim anında
--     sabitlemez. Yerel tabanlarda (den210, den210_208) bölüm ve personel verisi yok — dağılım ölçülemedi.
--   → Bu dilimde YALNIZ usta_rol = 'fason' kayıtlar hakedişe alınır. Personel kayıtları "çalışan türü belirsiz" (M2431) ile reddedilir —
--     tahminle dahil edilmez. Öneri (231 §9, kod DEĞİL): teslimde kimlikle sabitlenen hakediş sınıfı (fason / parça başı / maaşlı bölüm).
--
-- UYGUNLUK (ZORUNLU, 229 7. sürüm): taslağa yalnız stk2_a4_hakedise_uygun true (iptalsiz ve 'sabit') kayıt girer — dilim 1'in işlevi TEK
--   kaynaktır, kural kopyalanmaz (stk2_a4h_engel onu çağırır). Üstüne Ö-1 kuralı (fason). tanimsiz / cakismali / ucretsiz / iptal → M2430.
--
-- KİLİT SIRASI (231 §3.7; teslim geri alma yolu kaydı kilitleyip sonra taslağa dokunduğu için HER yol aynı sırayı izler):
--   işçilik kaydı(ları) kimlik sırasıyla FOR UPDATE → taslak başlığı FOR UPDATE → satır.
--   Teslim geri alma: stk2_uretim_islem → (M4 stk2_a4_teslim_iptal) işçilik kaydı → (bu dosya stk2_a4h_kayit_iptal) başlık → satır.
--   Gözden geçirme yalnız başlığı kilitler (kayda dokunmaz; döngü oluşmaz).
--
-- YAZMA DÖNÜŞLERİ VE İLETİLER TUTAR TAŞIMAZ (A4-O6). Tutar yalnız okuma işlevlerinde, ücret görme yetkisiyle.

begin;

-- ───────────────────────────── ÖNKOŞUL ─────────────────────────────
do $$
declare
  ad text;
  v_iz text;
begin
  if to_regclass('public.stk2_iscilik_kayit') is null or to_regprocedure('public.stk2_a4_hakedise_uygun(text)') is null then
    raise exception 'M4-2 önkoşulu: A4 dilim 1 (M4-mali.sql) kurulu değil — kurulum yapılmadı';
  end if;
  foreach ad in array array['stk2_hakedis', 'stk2_hakedis_satir', 'stk2_hakedis_iz', 'stk2_hakedis_istek', 'stk2_a4h_denetim_v'] loop
    if to_regclass('public.' || ad) is not null then
      raise exception 'M4-2 önkoşulu: % zaten var — kurulum yapılmadı (önce geri al dosyasını çalıştırın ya da durumu inceleyin)', ad;
    end if;
  end loop;
  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text)) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from '8ecb384dd5231fd3850b8acb455aa541' then
    raise exception 'M4-2 önkoşulu: A1–A4 işlevleri beklenen sürümde değil (parmak izi %) — kurulum yapılmadı', v_iz;
  end if;
end $$;

-- ───────────────────────────── 1. TABLOLAR ─────────────────────────────
-- Taslak başlığı. Silinmez. surum her değişiklikte bir artar: ekran gördüğü sürümü geri gönderir, farklıysa yazma yok (M2434 — bayat ekran).
create table public.stk2_hakedis (
  id text primary key default ('hkd-' || replace(gen_random_uuid()::text, '-', '')),
  istek text not null unique,
  personel_id text not null check (btrim(personel_id) <> ''),
  donem_bas date not null,
  donem_bit date not null,
  durum text not null default 'taslak' check (durum in ('taslak', 'iptal')),
  degisti boolean not null default false,
  degisti_neden text,
  surum int not null default 1 check (surum >= 1),
  olusturan uuid default auth.uid(),
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now(),
  iptal_zamani timestamptz,
  iptal_eden uuid,
  iptal_gerekce text,
  check (donem_bit >= donem_bas),
  check (degisti = (degisti_neden is not null)),
  check ((durum = 'iptal') = (iptal_zamani is not null)),
  check (durum <> 'iptal' or (iptal_gerekce is not null and btrim(iptal_gerekce) <> ''))
);
create index stk2_hakedis_personel on public.stk2_hakedis (personel_id) where durum = 'taslak';

-- Taslak satırı: bir işçilik kaydından ayrılan pay. birim_ucret kayıttan kopyadır (dondurulmuş; değişmez). Etkin pay = durum 'gecerli'.
-- Aynı taslakta aynı kayıt bir kez etkin olur (miktar değişikliği = çıkar + yeniden ekle; ikisi de izde).
create table public.stk2_hakedis_satir (
  id text primary key default ('hks-' || replace(gen_random_uuid()::text, '-', '')),
  hakedis_id text not null references public.stk2_hakedis (id),
  kayit_id text not null references public.stk2_iscilik_kayit (id),
  miktar numeric not null check (miktar > 0),
  birim_ucret numeric not null check (birim_ucret > 0),
  tutar numeric not null check (tutar >= 0 and tutar = round(tutar, 2)),
  son_parca boolean not null,
  donem_disi boolean not null,
  donem_disi_gerekce text,
  durum text not null default 'gecerli' check (durum in ('gecerli', 'cikarildi', 'dustu', 'taslak_iptal')),
  cikis_gerekce text,
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now(),
  check (donem_disi = (donem_disi_gerekce is not null and btrim(donem_disi_gerekce) <> '')),
  check (durum <> 'cikarildi' or (cikis_gerekce is not null and btrim(cikis_gerekce) <> ''))
);
create unique index stk2_hakedis_satir_tek on public.stk2_hakedis_satir (hakedis_id, kayit_id) where durum = 'gecerli';
create index stk2_hakedis_satir_kayit on public.stk2_hakedis_satir (kayit_id) where durum = 'gecerli';

-- İz: her olay eklenir, değişmez, silinmez. Teslim geri almayla düşen pay da iz bırakır (istek yok, gerekçe sistem metni).
create table public.stk2_hakedis_iz (
  id bigserial primary key,
  hakedis_id text not null references public.stk2_hakedis (id),
  satir_id text references public.stk2_hakedis_satir (id),
  istek text,
  olay text not null check (olay in ('ac', 'satir_ekle', 'satir_cikar', 'satir_dustu', 'gozden_gecir', 'iptal')),
  eski jsonb,
  yeni jsonb,
  gerekce text,
  yapan uuid default auth.uid(),
  zaman timestamptz not null default now(),
  check (olay not in ('satir_cikar', 'iptal', 'satir_dustu') or (gerekce is not null and btrim(gerekce) <> ''))
);

-- İstek defteri (dilim 1 kalıbı; ayrı tablo — stk2_ucret_istek'in işlem listesi dilim 1'de sabittir, değiştirilmez).
create table public.stk2_hakedis_istek (
  istek text primary key,
  islem text not null check (islem in ('hakedis_ac', 'hakedis_satir_ekle', 'hakedis_satir_cikar', 'hakedis_iptal', 'hakedis_gozden_gecir')),
  ozet text not null,
  sonuc jsonb not null,
  kullanici uuid default auth.uid(),
  zaman timestamptz not null default now()
);

-- Yazma koruması: yalnız bu dosyanın işlevleri yazar (işlem içi bayrak stk2.a4h). Silme yok. Güncelleme yalnız izinli geçişler:
--   başlık  : değişmez sütunlar (kimlik, istek, kişi, dönem, hazırlayan, oluşturma) aynı; iptal edilmiş başlık değişmez; sürüm tam bir artar.
--   satır   : yalnız 'gecerli' → çıkarıldı / düştü / taslak iptal (bir kez); pay, ücret, tutar değişmez.
--   iz, istek: değişmez.
create function public.stk2_a4h_yazma_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(current_setting('stk2.a4h', true), '') <> '1' then
    raise exception '% tablosuna doğrudan yazılamaz (yalnız hakediş taslağı işlevleri yazar) — kayıt yapılmadı', tg_table_name using errcode = 'M2425';
  end if;
  if tg_op = 'DELETE' then
    raise exception '% satırı silinemez — kayıt yapılmadı', tg_table_name using errcode = 'M2425';
  end if;
  if tg_op = 'UPDATE' then
    if tg_table_name = 'stk2_hakedis' then
      if old.durum <> 'taslak' or new.surum <> old.surum + 1
         or (new.id, new.istek, new.personel_id, new.donem_bas, new.donem_bit, new.olusturan, new.olusturma)
            is distinct from (old.id, old.istek, old.personel_id, old.donem_bas, old.donem_bit, old.olusturan, old.olusturma) then
        raise exception 'Hakediş taslağı bu şekilde değiştirilemez — kayıt yapılmadı' using errcode = 'M2425';
      end if;
    elsif tg_table_name = 'stk2_hakedis_satir' then
      if old.durum <> 'gecerli' or new.durum = 'gecerli'
         or (to_jsonb(new) - array['durum', 'cikis_gerekce', 'guncelleme']) is distinct from (to_jsonb(old) - array['durum', 'cikis_gerekce', 'guncelleme']) then
        raise exception 'Hakediş satırı bu şekilde değiştirilemez (yalnız geçerli → çıkarıldı / düştü / taslak iptal) — kayıt yapılmadı' using errcode = 'M2425';
      end if;
    else
      raise exception '% satırı değiştirilemez — kayıt yapılmadı', tg_table_name using errcode = 'M2425';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger stk2_a4h_yazma_koru before insert or update or delete on public.stk2_hakedis
  for each row execute function public.stk2_a4h_yazma_koru();
create trigger stk2_a4h_yazma_koru before insert or update or delete on public.stk2_hakedis_satir
  for each row execute function public.stk2_a4h_yazma_koru();
create trigger stk2_a4h_yazma_koru before insert or update or delete on public.stk2_hakedis_iz
  for each row execute function public.stk2_a4h_yazma_koru();
create trigger stk2_a4h_yazma_koru before insert or update or delete on public.stk2_hakedis_istek
  for each row execute function public.stk2_a4h_yazma_koru();

-- ───────────────────────────── 2. YARDIMCILAR ─────────────────────────────
-- Yetki (K-H1): sıra hazırla → ücret görme → işçilik belgesi (Üretim + Cari görüntüleme). Okuma ve yazma aynı kuralı kullanır.
create function public.stk2_a4h_yetki() returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yetki(array['hakedis'], 'hazirla');
  perform public.stk2_yetki(array['ucret'], 'gor');
  perform public.stk2_a4_iscilik_belge();
end $$;

create function public.stk2_a4h_istek(p jsonb, p_islem text, p_alanlar text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_istek text;
  v_var public.stk2_hakedis_istek;
  v_anahtar text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Yük nesne olmalı' using errcode = 'M2420'; end if;
  select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(p) k where not (k = any (p_alanlar || array['istek']));
  if v_anahtar is not null then
    raise exception 'Tanınmayan alan: % — istek reddedildi (sessizce yok sayılmaz)', v_anahtar using errcode = 'M2420';
  end if;
  v_istek := btrim(coalesce(p ->> 'istek', ''));
  if v_istek = '' then raise exception 'İstek kimliği zorunlu' using errcode = 'M2420'; end if;
  perform pg_advisory_xact_lock(hashtextextended('stk2a4h:' || v_istek, 0));
  select * into v_var from public.stk2_hakedis_istek where istek = v_istek;
  if found then
    if v_var.islem = p_islem and v_var.ozet = md5((p - 'istek')::text) then return v_var.sonuc; end if;
    raise exception 'Aynı istek kimliği farklı içerikle geldi (%) — kayıt yapılmadı', v_istek using errcode = 'M2426';
  end if;
  return null;
end $$;

create function public.stk2_a4h_istek_kapat(p jsonb, p_islem text, p_sonuc jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform set_config('stk2.a4h', '1', true);
  insert into public.stk2_hakedis_istek (istek, islem, ozet, sonuc) values (btrim(p ->> 'istek'), p_islem, md5((p - 'istek')::text), p_sonuc);
  return p_sonuc;
end $$;

create function public.stk2_a4h_metin(p jsonb, p_alan text, p_ad text) returns text
language plpgsql immutable set search_path = public, pg_temp as $$
declare
  v text := nullif(btrim(coalesce(p ->> p_alan, '')), '');
begin
  if v is null then raise exception '% zorunlu', p_ad using errcode = case when p_alan = 'gerekce' then 'M2424' else 'M2420' end; end if;
  return v;
end $$;

create function public.stk2_a4h_surum(p jsonb) returns int
language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if jsonb_typeof(p -> 'surum') is distinct from 'number' then
    raise exception 'Ekranın gördüğü taslak sürümü (surum) zorunlu' using errcode = 'M2420';
  end if;
  return (p ->> 'surum')::int;
exception when invalid_text_representation or numeric_value_out_of_range then
  raise exception 'surum tam sayı olmalı' using errcode = 'M2420';
end $$;

-- Teslim günü (K-H2): atölyenin yerel günü.
create function public.stk2_a4h_gun(p_zaman timestamptz) returns date
language sql immutable set search_path = public, pg_temp as $$
  select (p_zaman at time zone 'Europe/Istanbul')::date
$$;

-- Bir kayıt neden alınamaz? null = alınabilir. Uygunluk dilim 1'in işlevinden (TEK kaynak), sonra Ö-1 (yalnız fason).
create function public.stk2_a4h_engel(p_kayit text) returns text
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  k public.stk2_iscilik_kayit;
begin
  select * into k from public.stk2_iscilik_kayit where id = p_kayit;
  if not found then return 'yok'; end if;
  if not public.stk2_a4_hakedise_uygun(k.id) then
    return case when k.iptal then 'iptal' else k.durum end;   -- tanimsiz | cakismali | ucretsiz
  end if;
  if k.usta_rol is distinct from 'fason' then return 'calisan_belirsiz'; end if;
  return null;
end $$;

create function public.stk2_a4h_engel_metni(p_engel text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case p_engel
    when 'iptal' then 'teslim geri alınmış'
    when 'tanimsiz' then 'ücret tanımsız — önce E3''te tamamlanmalı'
    when 'cakismali' then 'ücret çakışmalı — önce E3''te çözülmeli'
    when 'ucretsiz' then 'ücretsiz — kapandı (hakedişe girmez)'
    when 'calisan_belirsiz' then 'çalışan türü belirsiz: personel işinde maaşlı bölüm / parça başı ayrımı teslimde kimlikle sabitlenmemiş — hakedişe alınmaz (yalnız fason)'
    when 'yok' then 'işçilik kaydı bulunamadı'
    else p_engel end
$$;

-- Kaydın etkin dağılımı: taslaklardaki etkin pay (miktar, tutar). Kesin hakediş dilim 3'te eklenecek; formül şimdiden "taslak + kesin".
create function public.stk2_a4h_dagilim(p_kayit text, out taslakta numeric, out kesin numeric, out dolu_tutar numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum(s.miktar), 0), 0::numeric, coalesce(sum(s.tutar), 0)
    from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id
   where s.kayit_id = p_kayit and s.durum = 'gecerli' and h.durum = 'taslak'
$$;

-- Parça tutarı (K-H5). Kaydı tamamlayan parça (bu pay + dolu = adet) kalanı alır; ara parça aşağı kesilir → Σ ≤ kaynak tutar her zaman,
-- tamamlandığında Σ = kaynak tutar tam. Ara parçaların kesik toplamı ≤ Σ(miktar × ücret) ≤ adet × ücret → kalan negatif olamaz; yine de denetlenir.
create function public.stk2_a4h_parca(p_adet numeric, p_birim numeric, p_tutar numeric, p_miktar numeric, p_dolu_miktar numeric, p_dolu_tutar numeric,
  out tutar numeric, out son_parca boolean)
language plpgsql immutable set search_path = public, pg_temp as $$
begin
  son_parca := (p_miktar + p_dolu_miktar = p_adet);
  tutar := case when son_parca then p_tutar - p_dolu_tutar else trunc(p_miktar * p_birim, 2) end;
  if tutar < 0 or p_dolu_tutar + tutar > p_tutar then
    raise exception 'Parça tutarı kaynak kaydın tutarını aşardı — kayıt yapılmadı (denetim hatası)' using errcode = 'M2437';
  end if;
end $$;

-- Miktar: sayı, > 0, kaynak kaydın hassasiyetinde (K-H5).
create function public.stk2_a4h_miktar(p jsonb, p_adet numeric) returns numeric
language plpgsql immutable set search_path = public, pg_temp as $$
declare
  v numeric;
begin
  if jsonb_typeof(p -> 'miktar') is distinct from 'number' then raise exception 'Miktar sayı olmalı' using errcode = 'M2420'; end if;
  v := (p ->> 'miktar')::numeric;
  if v <= 0 then raise exception 'Miktar sıfırdan büyük olmalı' using errcode = 'M2432'; end if;
  if scale(trim_scale(v)) > scale(trim_scale(p_adet)) then
    raise exception 'Miktar en çok % ondalık olabilir (kaynak işçilik kaydının hassasiyeti) — yuvarlanmaz', scale(trim_scale(p_adet)) using errcode = 'M2436';
  end if;
  return v;
end $$;

-- ───────────────────────────── 3. YAZMA İŞLEVLERİ ─────────────────────────────
-- TASLAK AÇ. Yük: {istek, personel_id, donem_bas, donem_bit} (tarih 'YYYY-AA-GG'). Dönüş: {hakedis_id, surum, istek}.
create function public.stk2_hakedis_taslak_ac(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_kisi text;
  v_bas date;
  v_bit date;
  v_id text;
begin
  v_onceki := public.stk2_a4h_istek(p, 'hakedis_ac', array['personel_id', 'donem_bas', 'donem_bit']);
  if v_onceki is not null then return v_onceki; end if;
  perform public.stk2_a4h_yetki();
  v_kisi := public.stk2_a4h_metin(p, 'personel_id', 'Çalışan (personel_id)');
  begin
    v_bas := (p ->> 'donem_bas')::date;
    v_bit := (p ->> 'donem_bit')::date;
  exception when others then
    raise exception 'Dönem tarihleri YYYY-AA-GG olmalı' using errcode = 'M2420';
  end;
  if v_bas is null or v_bit is null then raise exception 'Dönem başlangıcı ve bitişi zorunlu' using errcode = 'M2420'; end if;
  if v_bit < v_bas then raise exception 'Dönem bitişi başlangıçtan önce olamaz' using errcode = 'M2420'; end if;
  if not exists (select 1 from public.cariler c where c.id = v_kisi) then
    raise exception 'Çalışan bulunamadı: %', v_kisi using errcode = 'M2433';
  end if;
  perform set_config('stk2.a4h', '1', true);
  insert into public.stk2_hakedis (istek, personel_id, donem_bas, donem_bit) values (btrim(p ->> 'istek'), v_kisi, v_bas, v_bit) returning id into v_id;
  insert into public.stk2_hakedis_iz (hakedis_id, istek, olay, yeni)
    values (v_id, btrim(p ->> 'istek'), 'ac', jsonb_build_object('personel_id', v_kisi, 'donem_bas', v_bas, 'donem_bit', v_bit));
  return public.stk2_a4h_istek_kapat(p, 'hakedis_ac', jsonb_build_object('hakedis_id', v_id, 'surum', 1, 'istek', btrim(p ->> 'istek')));
end $$;

-- SATIR EKLE. Yük: {istek, hakedis_id, surum, kayit_id, miktar, donem_disi_gerekce?}. Dönüş: {hakedis_id, satir_id, surum, istek} — tutar YOK.
-- İstemci tutar / birim ücret / uygunluk göndermez (tanınmayan alan M2420). Kilit: kayıt → başlık.
create function public.stk2_hakedis_satir_ekle(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  k public.stk2_iscilik_kayit;
  h public.stk2_hakedis;
  v_surum int;
  v_miktar numeric;
  v_engel text;
  d record;
  v_bekleyen numeric;
  v_gun date;
  v_disi_gerekce text;
  pc record;
  v_satir text;
begin
  v_onceki := public.stk2_a4h_istek(p, 'hakedis_satir_ekle', array['hakedis_id', 'surum', 'kayit_id', 'miktar', 'donem_disi_gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  perform public.stk2_a4h_yetki();
  v_surum := public.stk2_a4h_surum(p);
  select * into k from public.stk2_iscilik_kayit where id = p ->> 'kayit_id' for update;
  if not found then raise exception 'İşçilik kaydı bulunamadı: %', coalesce(p ->> 'kayit_id', '(boş)') using errcode = 'M2433'; end if;
  select * into h from public.stk2_hakedis where id = p ->> 'hakedis_id' for update;
  if not found then raise exception 'Hakediş taslağı bulunamadı: %', coalesce(p ->> 'hakedis_id', '(boş)') using errcode = 'M2433'; end if;
  if h.durum <> 'taslak' then raise exception 'Hakediş taslağı iptal edilmiş: % — kayıt yapılmadı', h.id using errcode = 'M2433'; end if;
  if h.surum <> v_surum then
    raise exception 'Taslak başka bir işlemle değişti (ekranın sürümü %, güncel %) — listeyi yenileyin, kayıt yapılmadı', v_surum, h.surum using errcode = 'M2434';
  end if;
  if k.personel_id is distinct from h.personel_id then
    raise exception 'İşçilik kaydı % bu taslağın çalışanına ait değil — kayıt yapılmadı', k.id using errcode = 'M2433';
  end if;
  v_engel := public.stk2_a4h_engel(k.id);
  if v_engel is not null then
    raise exception 'İşçilik kaydı % hakedişe alınamaz: % — kayıt yapılmadı', k.id, public.stk2_a4h_engel_metni(v_engel)
      using errcode = case when v_engel = 'calisan_belirsiz' then 'M2431' else 'M2430' end;
  end if;
  if exists (select 1 from public.stk2_hakedis_satir s where s.hakedis_id = h.id and s.kayit_id = k.id and s.durum = 'gecerli') then
    raise exception 'İşçilik kaydı % bu taslakta zaten var — miktarı değiştirmek için satırı çıkarıp yeniden ekleyin', k.id using errcode = 'M2432';
  end if;
  v_miktar := public.stk2_a4h_miktar(p, k.adet);
  d := public.stk2_a4h_dagilim(k.id);
  v_bekleyen := k.adet - d.taslakta - d.kesin;
  if v_miktar > v_bekleyen then
    raise exception 'Miktar bekleyeni aşıyor (istenen %, bekleyen %; kayıt %) — kayıt yapılmadı', trim_scale(v_miktar), trim_scale(v_bekleyen), k.id
      using errcode = 'M2432';
  end if;
  v_gun := public.stk2_a4h_gun(k.olusturma);
  v_disi_gerekce := nullif(btrim(coalesce(p ->> 'donem_disi_gerekce', '')), '');
  if v_gun between h.donem_bas and h.donem_bit then
    if v_disi_gerekce is not null then
      raise exception 'Teslim dönem içinde; dönem dışı gerekçesi gönderilmemeli (kayıt %)', k.id using errcode = 'M2435';
    end if;
  elsif v_disi_gerekce is null then
    raise exception 'Teslim (%) taslağın dönemi dışında: açık seçim için dönem dışı gerekçesi zorunlu — kayıt yapılmadı', v_gun using errcode = 'M2435';
  end if;
  pc := public.stk2_a4h_parca(k.adet, k.birim_ucret, k.tutar, v_miktar, d.taslakta + d.kesin, d.dolu_tutar);
  perform set_config('stk2.a4h', '1', true);
  insert into public.stk2_hakedis_satir (hakedis_id, kayit_id, miktar, birim_ucret, tutar, son_parca, donem_disi, donem_disi_gerekce)
    values (h.id, k.id, v_miktar, k.birim_ucret, pc.tutar, pc.son_parca, v_disi_gerekce is not null, v_disi_gerekce) returning id into v_satir;
  update public.stk2_hakedis set surum = surum + 1, guncelleme = now() where id = h.id;
  insert into public.stk2_hakedis_iz (hakedis_id, satir_id, istek, olay, yeni, gerekce)
    values (h.id, v_satir, btrim(p ->> 'istek'), 'satir_ekle', jsonb_build_object('kayit_id', k.id, 'miktar', v_miktar, 'birim_ucret', k.birim_ucret,
      'tutar', pc.tutar, 'son_parca', pc.son_parca, 'donem_disi', v_disi_gerekce is not null), v_disi_gerekce);
  return public.stk2_a4h_istek_kapat(p, 'hakedis_satir_ekle',
    jsonb_build_object('hakedis_id', h.id, 'satir_id', v_satir, 'surum', h.surum + 1, 'istek', btrim(p ->> 'istek')));
end $$;

-- SATIR ÇIKAR. Yük: {istek, hakedis_id, surum, satir_id, gerekce}. Pay serbest kalır; satır 'cikarildi' olarak kalır (silinmez).
create function public.stk2_hakedis_satir_cikar(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_surum int;
  v_gerekce text;
  v_kayit text;
  h public.stk2_hakedis;
  s public.stk2_hakedis_satir;
begin
  v_onceki := public.stk2_a4h_istek(p, 'hakedis_satir_cikar', array['hakedis_id', 'surum', 'satir_id', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  perform public.stk2_a4h_yetki();
  v_surum := public.stk2_a4h_surum(p);
  v_gerekce := public.stk2_a4h_metin(p, 'gerekce', 'Gerekçe');
  select kayit_id into v_kayit from public.stk2_hakedis_satir where id = p ->> 'satir_id' and hakedis_id = p ->> 'hakedis_id';
  if not found then raise exception 'Taslak satırı bulunamadı: %', coalesce(p ->> 'satir_id', '(boş)') using errcode = 'M2433'; end if;
  perform 1 from public.stk2_iscilik_kayit where id = v_kayit for update;
  select * into h from public.stk2_hakedis where id = p ->> 'hakedis_id' for update;
  if h.durum <> 'taslak' then raise exception 'Hakediş taslağı iptal edilmiş: % — kayıt yapılmadı', h.id using errcode = 'M2433'; end if;
  if h.surum <> v_surum then
    raise exception 'Taslak başka bir işlemle değişti (ekranın sürümü %, güncel %) — listeyi yenileyin, kayıt yapılmadı', v_surum, h.surum using errcode = 'M2434';
  end if;
  select * into s from public.stk2_hakedis_satir where id = p ->> 'satir_id' for update;
  if s.durum <> 'gecerli' then
    raise exception 'Taslak satırı artık geçerli değil (%): % — kayıt yapılmadı', s.durum, s.id using errcode = 'M2433';
  end if;
  perform set_config('stk2.a4h', '1', true);
  update public.stk2_hakedis_satir set durum = 'cikarildi', cikis_gerekce = v_gerekce, guncelleme = now() where id = s.id;
  update public.stk2_hakedis set surum = surum + 1, guncelleme = now() where id = h.id;
  insert into public.stk2_hakedis_iz (hakedis_id, satir_id, istek, olay, eski, gerekce)
    values (h.id, s.id, btrim(p ->> 'istek'), 'satir_cikar', jsonb_build_object('kayit_id', s.kayit_id, 'miktar', s.miktar, 'tutar', s.tutar), v_gerekce);
  return public.stk2_a4h_istek_kapat(p, 'hakedis_satir_cikar',
    jsonb_build_object('hakedis_id', h.id, 'satir_id', s.id, 'surum', h.surum + 1, 'istek', btrim(p ->> 'istek')));
end $$;

-- TASLAK İPTAL (K-H4). Yük: {istek, hakedis_id, surum, gerekce}. Fiziksel silme yok; etkin satırlar 'taslak_iptal', pay serbest.
-- Kilit: taslağın etkin satırlarının kayıtları kimlik sırasıyla → başlık. Kayıt kilitleri ile başlık kilidi arasında eklenen satır başlığın
-- sürümünü artırır → sürüm denetimi (M2434) yakalar; kilitlenmemiş kayda dokunulmaz.
create function public.stk2_hakedis_taslak_iptal(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_surum int;
  v_gerekce text;
  h public.stk2_hakedis;
  v_eski jsonb;
begin
  v_onceki := public.stk2_a4h_istek(p, 'hakedis_iptal', array['hakedis_id', 'surum', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  perform public.stk2_a4h_yetki();
  v_surum := public.stk2_a4h_surum(p);
  v_gerekce := public.stk2_a4h_metin(p, 'gerekce', 'Gerekçe');
  perform 1 from public.stk2_iscilik_kayit k
    where k.id in (select s.kayit_id from public.stk2_hakedis_satir s where s.hakedis_id = p ->> 'hakedis_id' and s.durum = 'gecerli')
    order by k.id for update;
  select * into h from public.stk2_hakedis where id = p ->> 'hakedis_id' for update;
  if not found then raise exception 'Hakediş taslağı bulunamadı: %', coalesce(p ->> 'hakedis_id', '(boş)') using errcode = 'M2433'; end if;
  if h.durum <> 'taslak' then raise exception 'Hakediş taslağı zaten iptal: % — kayıt yapılmadı', h.id using errcode = 'M2433'; end if;
  if h.surum <> v_surum then
    raise exception 'Taslak başka bir işlemle değişti (ekranın sürümü %, güncel %) — listeyi yenileyin, kayıt yapılmadı', v_surum, h.surum using errcode = 'M2434';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('satir_id', s.id, 'kayit_id', s.kayit_id, 'miktar', s.miktar, 'tutar', s.tutar) order by s.id), '[]'::jsonb)
    into v_eski from public.stk2_hakedis_satir s where s.hakedis_id = h.id and s.durum = 'gecerli';
  perform set_config('stk2.a4h', '1', true);
  update public.stk2_hakedis_satir set durum = 'taslak_iptal', guncelleme = now() where hakedis_id = h.id and durum = 'gecerli';
  update public.stk2_hakedis set durum = 'iptal', iptal_zamani = now(), iptal_eden = auth.uid(), iptal_gerekce = v_gerekce,
    surum = surum + 1, guncelleme = now() where id = h.id;
  insert into public.stk2_hakedis_iz (hakedis_id, istek, olay, eski, gerekce)
    values (h.id, btrim(p ->> 'istek'), 'iptal', jsonb_build_object('satirlar', v_eski), v_gerekce);
  return public.stk2_a4h_istek_kapat(p, 'hakedis_iptal', jsonb_build_object('hakedis_id', h.id, 'surum', h.surum + 1, 'istek', btrim(p ->> 'istek')));
end $$;

-- GÖZDEN GEÇİRİLDİ (K-H6 "değişti — yeniden kontrol gerekli" işaretini kaldırır). Yük: {istek, hakedis_id, surum}. İşaret yoksa M2433.
create function public.stk2_hakedis_gozden_gecir(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_surum int;
  h public.stk2_hakedis;
begin
  v_onceki := public.stk2_a4h_istek(p, 'hakedis_gozden_gecir', array['hakedis_id', 'surum']);
  if v_onceki is not null then return v_onceki; end if;
  perform public.stk2_a4h_yetki();
  v_surum := public.stk2_a4h_surum(p);
  select * into h from public.stk2_hakedis where id = p ->> 'hakedis_id' for update;
  if not found then raise exception 'Hakediş taslağı bulunamadı: %', coalesce(p ->> 'hakedis_id', '(boş)') using errcode = 'M2433'; end if;
  if h.durum <> 'taslak' then raise exception 'Hakediş taslağı iptal edilmiş: % — kayıt yapılmadı', h.id using errcode = 'M2433'; end if;
  if h.surum <> v_surum then
    raise exception 'Taslak başka bir işlemle değişti (ekranın sürümü %, güncel %) — listeyi yenileyin, kayıt yapılmadı', v_surum, h.surum using errcode = 'M2434';
  end if;
  if not h.degisti then raise exception 'Taslakta "değişti" işareti yok: %', h.id using errcode = 'M2433'; end if;
  perform set_config('stk2.a4h', '1', true);
  update public.stk2_hakedis set degisti = false, degisti_neden = null, surum = surum + 1, guncelleme = now() where id = h.id;
  insert into public.stk2_hakedis_iz (hakedis_id, istek, olay, eski)
    values (h.id, btrim(p ->> 'istek'), 'gozden_gecir', jsonb_build_object('degisti_neden', h.degisti_neden));
  return public.stk2_a4h_istek_kapat(p, 'hakedis_gozden_gecir', jsonb_build_object('hakedis_id', h.id, 'surum', h.surum + 1, 'istek', btrim(p ->> 'istek')));
end $$;

-- ───────────────────────────── 4. TESLİM GERİ ALMA → TASLAKTAN DÜŞME (K-H6) ─────────────────────────────
-- M4 stk2_a4_teslim_iptal işçilik kaydını iptal ederken (kayıt kilitli) aynı işlemde çalışır. Kesin hakediş dilim 2'de yoktur; taslak DIŞI
-- bir başlıkta etkin pay bulunursa (dilim 3 sonrası kesin) işlemi DURDURUR — kesinleşmiş hakediş bu yolla değişmez (düzeltme dilim 4).
create function public.stk2_a4h_kayit_iptal() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s record;
  v_neden text;
begin
  if not (new.iptal and not old.iptal) then return null; end if;
  for s in select x.id, x.hakedis_id, x.miktar, x.tutar from public.stk2_hakedis_satir x
            where x.kayit_id = new.id and x.durum = 'gecerli' order by x.hakedis_id, x.id loop
    if (select h.durum from public.stk2_hakedis h where h.id = s.hakedis_id for update) <> 'taslak' then
      raise exception 'Teslim (işçilik kaydı %) taslak dışındaki bir hakedişte — bu yolla geri alınamaz (düzeltme belgesi gerekir)', new.id
        using errcode = 'M2437';
    end if;
    v_neden := format('Teslim geri alındı (işçilik kaydı %s) — pay taslaktan düştü; yeniden kontrol gerekli', new.id);
    perform set_config('stk2.a4h', '1', true);
    update public.stk2_hakedis_satir set durum = 'dustu', guncelleme = now() where id = s.id;
    update public.stk2_hakedis set degisti = true, degisti_neden = v_neden, surum = surum + 1, guncelleme = now() where id = s.hakedis_id;
    insert into public.stk2_hakedis_iz (hakedis_id, satir_id, olay, eski, gerekce)
      values (s.hakedis_id, s.id, 'satir_dustu', jsonb_build_object('kayit_id', new.id, 'miktar', s.miktar, 'tutar', s.tutar), v_neden);
  end loop;
  return null;
end $$;

create trigger stk2_a4h_kayit_iptal after update of iptal on public.stk2_iscilik_kayit
  for each row execute function public.stk2_a4h_kayit_iptal();

-- ───────────────────────────── 5. OKUMA (hazırla + ücret görme + belge) ─────────────────────────────
-- ADAYLAR: çalışanın iptalsiz işçilik kayıtları — dönem içindekilerin HEPSİ (alınamayanlar nedeniyle), dönem dışından yalnız bekleyeni
-- olanlar (önceki dönemden kalan; donem_ici false). Her satırda teslim / taslakta / kesin / bekleyen ve alınabilirlik + neden.
create function public.stk2_hakedis_adaylari(p_personel text, p_bas date, p_bit date)
  returns table (kayit_id text, teslim_zamani timestamptz, teslim_gunu date, donem_ici boolean, uretim_id text, siparis_no text, urun_id text, urun_ad text,
    adim_turu text, proses_id text, proses_ad text, atama_tur text, telafi boolean, usta_rol text, durum text, adet numeric, taslakta numeric,
    kesin numeric, bekleyen numeric, birim_ucret numeric, tutar numeric, alinabilir boolean, neden text, neden_metni text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4h_yetki();
  if p_bas is null or p_bit is null or p_bit < p_bas then raise exception 'Geçerli bir dönem gerekli' using errcode = 'M2420'; end if;
  return query
    with x as (
      select k.*, d.taslakta d_t, d.kesin d_k, public.stk2_a4h_engel(k.id) engel, public.stk2_a4h_gun(k.olusturma) gun
        from public.stk2_iscilik_kayit k, lateral public.stk2_a4h_dagilim(k.id) d
       where k.personel_id = p_personel and not k.iptal)
    select x.id, x.olusturma, x.gun, x.gun between p_bas and p_bit, x.uretim_id,
        (select u.siparis_no from public.uretim u where u.id = x.uretim_id), x.urun_id, (select u.ad from public.urunler u where u.id = x.urun_id),
        x.adim_turu, x.proses_id, public.stk2_a4_proses_ad(x.adim_turu, x.proses_id), x.atama_tur, x.telafi, x.usta_rol, x.durum, x.adet, x.d_t,
        x.d_k, x.adet - x.d_t - x.d_k, x.birim_ucret, x.tutar, x.engel is null and x.adet - x.d_t - x.d_k > 0, x.engel, public.stk2_a4h_engel_metni(x.engel)
      from x
     where x.gun between p_bas and p_bit or (x.engel is null and x.adet - x.d_t - x.d_k > 0)
     order by x.olusturma, x.id;
end $$;

-- ÖNİZLEME (K-H8): kaydetmeden önce seçilen miktarın tutarı (son parça kuralı dahil) ve sonrası bekleyen. Yazmaz, kilit almaz; kayıt
-- anında aynı hesap kilit altında yeniden yapılır (araya giren değişiklik → kayıt anındaki değer geçerli). Yük: {kayit_id, miktar}.
create function public.stk2_hakedis_onizle(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  k public.stk2_iscilik_kayit;
  v_anahtar text;
  v_miktar numeric;
  v_engel text;
  d record;
  pc record;
begin
  perform public.stk2_a4h_yetki();
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Yük nesne olmalı' using errcode = 'M2420'; end if;
  select string_agg(x, ', ') into v_anahtar from jsonb_object_keys(p) x where x not in ('kayit_id', 'miktar');
  if v_anahtar is not null then raise exception 'Tanınmayan alan: %', v_anahtar using errcode = 'M2420'; end if;
  select * into k from public.stk2_iscilik_kayit where id = p ->> 'kayit_id';
  if not found then raise exception 'İşçilik kaydı bulunamadı: %', coalesce(p ->> 'kayit_id', '(boş)') using errcode = 'M2433'; end if;
  v_engel := public.stk2_a4h_engel(k.id);
  d := public.stk2_a4h_dagilim(k.id);
  if v_engel is not null then
    return jsonb_build_object('kayit_id', k.id, 'alinabilir', false, 'neden', v_engel, 'neden_metni', public.stk2_a4h_engel_metni(v_engel));
  end if;
  v_miktar := public.stk2_a4h_miktar(p, k.adet);
  if v_miktar > k.adet - d.taslakta - d.kesin then
    return jsonb_build_object('kayit_id', k.id, 'alinabilir', false, 'neden', 'bekleyeni_asiyor', 'bekleyen', k.adet - d.taslakta - d.kesin);
  end if;
  pc := public.stk2_a4h_parca(k.adet, k.birim_ucret, k.tutar, v_miktar, d.taslakta + d.kesin, d.dolu_tutar);
  return jsonb_build_object('kayit_id', k.id, 'alinabilir', true, 'miktar', v_miktar, 'birim_ucret', k.birim_ucret, 'tutar', pc.tutar,
    'son_parca', pc.son_parca, 'bekleyen_once', k.adet - d.taslakta - d.kesin, 'bekleyen_sonra', k.adet - d.taslakta - d.kesin - v_miktar,
    'para_birimi', 'TRY');
end $$;

-- TASLAK LİSTESİ. p_personel null = hepsi; iptal edilmişler p_iptal = true ile. Hazırlayan kimliği DÖNMEZ (yalnız "ben miyim"; K-A4-5).
create function public.stk2_hakedis_taslaklari(p_personel text default null, p_iptal boolean default false)
  returns table (id text, personel_id text, personel_ad text, donem_bas date, donem_bit date, durum text, degisti boolean, degisti_neden text,
    surum int, satir_sayisi int, toplam_miktar numeric, toplam_tutar numeric, donem_disi_satir int, olusturma timestamptz, guncelleme timestamptz,
    hazirlayan_ben boolean, iptal_gerekce text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4h_yetki();
  return query
    select h.id, h.personel_id, (select c.unvan from public.cariler c where c.id = h.personel_id), h.donem_bas, h.donem_bit, h.durum, h.degisti,
        h.degisti_neden, h.surum, count(s.id)::int, coalesce(sum(s.miktar), 0), coalesce(sum(s.tutar), 0), count(s.id) filter (where s.donem_disi)::int,
        h.olusturma, h.guncelleme, h.olusturan is not distinct from auth.uid(), h.iptal_gerekce
      from public.stk2_hakedis h
      left join public.stk2_hakedis_satir s on s.hakedis_id = h.id and s.durum = 'gecerli'
     where (p_personel is null or h.personel_id = p_personel) and (coalesce(p_iptal, false) or h.durum = 'taslak')
     group by h.id
     order by h.olusturma, h.id;
end $$;

-- TASLAK AYRINTISI: başlık + bütün satırlar (etkin ve çıkmış) + iz. Yapan kimliği dönmez (yapan_ben).
create function public.stk2_hakedis_ayrinti(p_id text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  h public.stk2_hakedis;
begin
  perform public.stk2_a4h_yetki();
  select * into h from public.stk2_hakedis where id = p_id;
  if not found then raise exception 'Hakediş taslağı bulunamadı: %', coalesce(p_id, '(boş)') using errcode = 'M2433'; end if;
  return jsonb_build_object(
    'baslik', jsonb_build_object('id', h.id, 'personel_id', h.personel_id, 'personel_ad', (select c.unvan from public.cariler c where c.id = h.personel_id),
      'donem_bas', h.donem_bas, 'donem_bit', h.donem_bit, 'durum', h.durum, 'degisti', h.degisti, 'degisti_neden', h.degisti_neden, 'surum', h.surum,
      'olusturma', h.olusturma, 'hazirlayan_ben', h.olusturan is not distinct from auth.uid(), 'iptal_zamani', h.iptal_zamani, 'iptal_gerekce', h.iptal_gerekce,
      'toplam_miktar', (select coalesce(sum(s.miktar), 0) from public.stk2_hakedis_satir s where s.hakedis_id = h.id and s.durum = 'gecerli'),
      'toplam_tutar', (select coalesce(sum(s.tutar), 0) from public.stk2_hakedis_satir s where s.hakedis_id = h.id and s.durum = 'gecerli'),
      'para_birimi', 'TRY'),
    'satirlar', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kayit_id', s.kayit_id, 'miktar', s.miktar, 'birim_ucret', s.birim_ucret,
        'tutar', s.tutar, 'son_parca', s.son_parca, 'donem_disi', s.donem_disi, 'donem_disi_gerekce', s.donem_disi_gerekce, 'durum', s.durum,
        'cikis_gerekce', s.cikis_gerekce, 'olusturma', s.olusturma, 'teslim_zamani', k.olusturma, 'uretim_id', k.uretim_id, 'proses_id', k.proses_id,
        'adim_turu', k.adim_turu, 'atama_tur', k.atama_tur, 'telafi', k.telafi) order by s.olusturma, s.id), '[]'::jsonb)
      from public.stk2_hakedis_satir s join public.stk2_iscilik_kayit k on k.id = s.kayit_id where s.hakedis_id = h.id),
    'iz', (select coalesce(jsonb_agg(jsonb_build_object('olay', i.olay, 'satir_id', i.satir_id, 'eski', i.eski, 'yeni', i.yeni, 'gerekce', i.gerekce,
        'zaman', i.zaman, 'yapan_ben', i.yapan is not distinct from auth.uid() and i.yapan is not null) order by i.id), '[]'::jsonb)
      from public.stk2_hakedis_iz i where i.hakedis_id = h.id));
end $$;

-- İSTEK SONUCU (K-H7, "Sonucu doğrula"): istek işlendiyse ilk sonuç (tutar taşımaz), işlenmediyse null. Yalnız hazırla + görme + belge.
create function public.stk2_hakedis_istek_sonuc(p_istek text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4h_yetki();
  return (select jsonb_build_object('islem', i.islem, 'sonuc', i.sonuc) from public.stk2_hakedis_istek i where i.istek = btrim(coalesce(p_istek, '')));
end $$;

-- ───────────────────────────── 6. DENETİM (MB-3 ve taslak bütünlüğü) ─────────────────────────────
-- Her sınamadan sonra 0 satır. Uygulama rollerine kapalı.
create view public.stk2_a4h_denetim_v as
  with pay as (
    select s.kayit_id, sum(s.miktar) miktar, sum(s.tutar) tutar
      from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id
     where s.durum = 'gecerli' and h.durum = 'taslak' group by s.kayit_id)
  select 'MB-3 ayrılan > hakedişe esas' kural, k.id kimlik, format('ayrılan %s, adet %s', trim_scale(p.miktar), trim_scale(k.adet)) ayrinti
    from pay p join public.stk2_iscilik_kayit k on k.id = p.kayit_id where p.miktar > k.adet
  union all
  select 'parça tutarları > kaynak tutar', k.id, 'kaynak tutarı aşıldı' from pay p join public.stk2_iscilik_kayit k on k.id = p.kayit_id where p.tutar > k.tutar
  union all
  select 'tamamlanan kayıtta tutar ≠ kaynak', k.id, 'son parça kuralı tutmadı' from pay p join public.stk2_iscilik_kayit k on k.id = p.kayit_id
   where p.miktar = k.adet and p.tutar <> k.tutar
  union all
  select 'iptal kayda etkin pay', s.kayit_id, s.id from public.stk2_hakedis_satir s join public.stk2_iscilik_kayit k on k.id = s.kayit_id
   where s.durum = 'gecerli' and k.iptal
  union all
  select 'uygun olmayan kayda etkin pay', s.kayit_id, s.id from public.stk2_hakedis_satir s
   where s.durum = 'gecerli' and public.stk2_a4h_engel(s.kayit_id) is not null
  union all
  select 'iptal taslakta etkin satır', s.hakedis_id, s.id from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id
   where s.durum = 'gecerli' and h.durum <> 'taslak'
  union all
  select 'satır ücreti kayıttan farklı', s.id, s.kayit_id from public.stk2_hakedis_satir s join public.stk2_iscilik_kayit k on k.id = s.kayit_id
   where s.birim_ucret is distinct from k.birim_ucret
  union all
  select 'satır başka çalışanın kaydı', s.id, s.kayit_id from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id
   join public.stk2_iscilik_kayit k on k.id = s.kayit_id where k.personel_id is distinct from h.personel_id;

-- ───────────────────────────── 7. ERİŞİM ─────────────────────────────
-- Tablolar, dizi ve denetim görünümü uygulama rollerine KAPALI (RLS açık, politika yok, hak yok). İç işlevler (stk2_a4h_*) açılmaz;
-- yalnız 10 uç işlev authenticated'a açılır.
do $$
declare
  t text;
  r text;
  roller text[];
  uc text[] := array['stk2_hakedis_taslak_ac', 'stk2_hakedis_satir_ekle', 'stk2_hakedis_satir_cikar', 'stk2_hakedis_taslak_iptal',
    'stk2_hakedis_gozden_gecir', 'stk2_hakedis_adaylari', 'stk2_hakedis_onizle', 'stk2_hakedis_taslaklari', 'stk2_hakedis_ayrinti', 'stk2_hakedis_istek_sonuc'];
begin
  select coalesce(array_agg(rolname order by rolname), '{}') into roller from pg_roles where rolname in ('anon', 'authenticated', 'service_role');
  foreach t in array array['stk2_hakedis', 'stk2_hakedis_satir', 'stk2_hakedis_iz', 'stk2_hakedis_istek'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
  end loop;
  revoke all on public.stk2_a4h_denetim_v from public;
  foreach r in array roller loop execute format('revoke all on public.stk2_a4h_denetim_v from %I', r); end loop;
  revoke all on sequence public.stk2_hakedis_iz_id_seq from public;
  foreach r in array roller loop execute format('revoke all on sequence public.stk2_hakedis_iz_id_seq from %I', r); end loop;
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2_a4h%' or p.proname = any (uc)) loop
    execute format('revoke all on function %s from public', t);
    foreach r in array roller loop execute format('revoke all on function %s from %I', t, r); end loop;
  end loop;
  if 'authenticated' = any (roller) then
    for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname = any (uc) loop
      execute format('grant execute on function %s to authenticated', t);
    end loop;
  end if;
end $$;

commit;
