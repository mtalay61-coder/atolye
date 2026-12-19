-- M15 ONAY İSTEKLERİ + ÇEK GÖRSELLERİ ERİŞİMİ (19 Aralık 2026) — YALNIZ YEREL; pilota kurulmadı.
-- Kullanıcı: "`onaylar` ve `cek_gorselleri` erişim tasarımını yerelde uygula. Onaylarda başka kişinin isteğini değiştirme ve kendini
-- Yönetici gibi gösterme reddedilsin. Çek görsellerinde yetki, bağlı çek kaydı üzerinden doğrulansın; yalnız görsel kimliğini bilmek erişim
-- sağlamasın."
--
-- ÖNCEKİ HÂL (yerelde ve pilotta okundu, 19 Aralık): iki tabloda da RLS KAPALI, politika yok, authenticated SIUDT. Yani her oturum açmış
-- kullanıcı herkesin onay isteğini okuyup değiştirebiliyor (kendi isteğini "Onaylandı" yapabiliyor), herhangi bir çek görselini kimliğiyle
-- okuyup silebiliyordu. Tek kısıt b3a_yazma_koru (herhangi bir modülde yazma yetkisi) ve sürüm kapısı (stk_istemci_koru — başlık sahte
-- gönderilebilir, güvenlik sınırı değil).
--
-- KURAL (seçimler "seçim" diye işaretli):
--   ONAYLAR (075 onayIste / onayaKarar biçimi: veri = {id, kullaniciId, kullaniciAd, modul, islemTipi, …, durum, kararTarihi?})
--   · Okuma: Yönetici hepsini; diğer kullanıcı yalnız veri.kullaniciId'si kendi kimliği (iz_kisi) olan isteği. (Panel yalnız Yönetici'de.)
--   · Ekleme: veri.kullaniciId oturumdaki kişi olmalı (başkası adına istek → M1503). Durum hem sütunda hem veride "Bekliyor", kararTarihi
--     yok (karar verilmiş istek eklemek = Yönetici taklidi → M1504). veri.kullaniciAd sunucuda oturumdaki kişinin adıyla YAZILIR (seçim:
--     reddetmek yerine düzeltmek — istemcinin `ad`ı ile tanımlardaki kullanıcı adı farklı olabilir; sahte ad kalmaz).
--   · Güncelleme: yalnız Yönetici (M1505), yalnız "Bekliyor" istekte (seçim, M1507), yalnız durum (Onaylandı / Reddedildi) + kararTarihi
--     (M1508); id, tip ve isteğin geri kalan içeriği değişmez (M1506). Aynı içeriğin yeniden gönderimi (yanıt kaybı, POST merge-duplicates
--     tekrarı) değişiklik değildir, geçer.
--   · Silme: yalnız Yönetici (seçim; istemcide istek silme yolu yok). TRUNCATE hakkı kaldırılır.
--   ÇEK GÖRSELLERİ (satır kimliği = çek kimliği; 088 cekGorselKaydet)
--   · Yetki BAĞLI ÇEK üzerinden: kas_cek'te aynı kimlikli satır olmalı. Kimliği bilmek yetmez: yetkisiz kullanıcı satırı hiç görmez.
--   · Okuma: bağlı çek var, iptal değil + Muhasebe / Fişler görüntüleme (kas_cek M13 okuma kuralıyla aynı modüller; muhasebe_oku iptal
--     çeki göstermez). Yönetici her satırı (iptal çekin ve yetim görseli de) görür.
--   · Ekleme: bağlı çek var ve iptal değil + Muhasebe / Fişler kaydetme ya da düzenleme (seçim: görsel çek eklerken de sonradan düzenleme
--     formundan da eklenir; istemci ikisini ayırmıyor).
--   · Değiştirme: bağlı çek var ve iptal değil + Muhasebe / Fişler düzenleme.
--   · Silme: bağlı çek var ve iptal değilse Muhasebe / Fişler düzenleme ya da silme (görseli kaldırmak çeki düzenlemektir); bağlı çeki
--     OLMAYAN (yetim) ya da İPTAL çekin görseli yalnız Yönetici (seçim — o satırları başkası görmüyor; PostgreSQL silmede okuma kuralını
--     da uyguladığı için görmediği satırı silemez). TRUNCATE hakkı kaldırılır.
--   JWT'siz bağlantı (bakım, SQL düzenleyici) ve service_role serbest (diğer paketlerle aynı).
-- Önkoşul: kas_cek (iptal sütunu), iz_kisi(), yonetici_mi(), yetki_var_mi(text[], text). M13'e BAĞLI DEĞİL (pilotta M13 yok).
-- Geri alma: M15-onay-cek-erisim-geri-al.sql (açığı yeniden açar — orada yazılı).

do $$
declare eksik text := '';
begin
  if to_regclass('public.onaylar') is null then eksik := eksik || ' onaylar'; end if;
  if to_regclass('public.cek_gorselleri') is null then eksik := eksik || ' cek_gorselleri'; end if;
  if to_regclass('public.kas_cek') is null then eksik := eksik || ' kas_cek'; end if;
  if eksik = '' then
    if (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'onaylar'
          and column_name in ('id', 'tip', 'veri', 'durum', 'surum')) <> 5 then eksik := eksik || ' onaylar(id,tip,veri,durum,surum)'; end if;
    if (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'cek_gorselleri'
          and column_name in ('id', 'on_yuz', 'arka_yuz')) <> 3 then eksik := eksik || ' cek_gorselleri(id,on_yuz,arka_yuz)'; end if;
    if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'kas_cek' and column_name = 'iptal') then
      eksik := eksik || ' kas_cek.iptal'; end if;
  end if;
  if to_regprocedure('public.iz_kisi()') is null then eksik := eksik || ' iz_kisi()'; end if;
  if to_regprocedure('public.yonetici_mi()') is null then eksik := eksik || ' yonetici_mi()'; end if;
  if to_regprocedure('public.yetki_var_mi(text[], text)') is null then eksik := eksik || ' yetki_var_mi(text[],text)'; end if;
  if eksik <> '' then
    raise exception 'M15 önkoşulu eksik:% — hiçbir şey değişmedi.', eksik using errcode = '55000';
  end if;
  -- Bilinmeyen politika varsa dur: kuralı sessizce birleştirmeyelim (izinli politikalar OR'lanır — eski geniş politika M15'i boşa çıkarırdı).
  if exists (select 1 from pg_policy where polrelid in ('public.onaylar'::regclass, 'public.cek_gorselleri'::regclass) and polname not like 'm15\_%') then
    raise exception 'M15 önkoşulu: onaylar / cek_gorselleri üstünde M15 dışı politika var — önce incele. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
end $$;

-- ── Ortak: bakım oturumu mu (JWT yok ya da service_role)? ───────────────────────────────────────────────────────────────────────────
create or replace function public.m15__bakim()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') = 'service_role'
$$;

-- ── ONAYLAR ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- Satırı görebilir mi: Yönetici ya da isteğin sahibi. iz_kisi / yetki_var_mi istemci rolüne açık değil — bu yüzden tanımlayıcı haklı.
create or replace function public.m15__onay_gorur(p_veri jsonb)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare k jsonb;
begin
  if public.m15__bakim() then return true; end if;
  if coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then return false; end if;
  if public.yonetici_mi() then return true; end if;
  k := public.iz_kisi();
  return k is not null and nullif(k ->> 'id', '') is not null and p_veri ->> 'kullaniciId' = k ->> 'id';
end $$;

create or replace function public.m15__onay_yonetici()
returns boolean language sql stable security definer set search_path = public as $$
  select public.m15__bakim() or (coalesce(auth.jwt() ->> 'role', '') = 'authenticated' and public.yonetici_mi())
$$;

create or replace function public.m15_onay_koru()
returns trigger language plpgsql security definer set search_path = public as $$
declare k jsonb; ad text;
begin
  if public.m15__bakim() then return new; end if;
  k := public.iz_kisi();
  if k is null or nullif(k ->> 'id', '') is null then
    raise exception 'M1501: oturumdaki kişi kullanıcı tanımlarında bulunamadı — onay isteği yazılmadı' using errcode = '42501';
  end if;
  if new.veri is null or jsonb_typeof(new.veri) <> 'object' or new.id is distinct from new.veri ->> 'id' then
    raise exception 'M1502: onay isteği biçimi geçersiz (veri nesne değil ya da kimlik tutmuyor)' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' then
    if new.veri ->> 'kullaniciId' is distinct from k ->> 'id' then
      raise exception 'M1503: başka bir kullanıcı adına onay isteği açılamaz' using errcode = '42501';
    end if;
    if coalesce(new.durum, '') <> 'Bekliyor' or coalesce(new.veri ->> 'durum', '') <> 'Bekliyor' or new.veri ? 'kararTarihi' then
      raise exception 'M1504: onay isteği yalnız "Bekliyor" durumunda açılır — karar yalnız Yönetici''nin' using errcode = '42501';
    end if;
    ad := nullif(k ->> 'ad', '');
    if ad is not null then new.veri := jsonb_set(new.veri, '{kullaniciAd}', to_jsonb(ad)); end if;
    return new;
  end if;
  -- UPDATE. Aynı içeriğin yeniden gönderimi (merge-duplicates tekrarı: INSERT tetiği ad düzeltmesini yapmış hâliyle gelir) değişiklik değil.
  if (new.id, new.tip, new.veri, new.durum, new.surum) is not distinct from (old.id, old.tip, old.veri, old.durum, old.surum) then
    return new;
  end if;
  if not public.yonetici_mi() then
    raise exception 'M1505: onay isteğine yalnız Yönetici karar verebilir; istek değiştirilmedi' using errcode = '42501';
  end if;
  if new.id is distinct from old.id or new.tip is distinct from old.tip
     or (new.veri - 'durum' - 'kararTarihi') is distinct from (old.veri - 'durum' - 'kararTarihi') then
    raise exception 'M1506: onay isteğinin içeriği değiştirilemez — yalnız karar (durum, karar tarihi) yazılır' using errcode = '42501';
  end if;
  if coalesce(old.durum, '') <> 'Bekliyor' then
    raise exception 'M1507: bu isteğe zaten karar verilmiş (%)', old.durum using errcode = '42501';
  end if;
  if coalesce(new.durum, '') not in ('Onaylandı', 'Reddedildi') or new.veri ->> 'durum' is distinct from new.durum
     or jsonb_typeof(new.veri -> 'kararTarihi') is distinct from 'string' then
    raise exception 'M1508: karar "Onaylandı" ya da "Reddedildi" olmalı; veri.durum sütunla aynı, kararTarihi dolu' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists m15_onay_koru on public.onaylar;
create trigger m15_onay_koru before insert or update on public.onaylar for each row execute function public.m15_onay_koru();

alter table public.onaylar enable row level security;
drop policy if exists m15_onay_oku on public.onaylar;
drop policy if exists m15_onay_ekle on public.onaylar;
drop policy if exists m15_onay_guncelle on public.onaylar;
drop policy if exists m15_onay_sil on public.onaylar;
create policy m15_onay_oku on public.onaylar for select to authenticated using (public.m15__onay_gorur(veri));
create policy m15_onay_ekle on public.onaylar for insert to authenticated with check (public.m15__onay_gorur(veri));
create policy m15_onay_guncelle on public.onaylar for update to authenticated using (public.m15__onay_gorur(veri)) with check (public.m15__onay_gorur(veri));
create policy m15_onay_sil on public.onaylar for delete to authenticated using (public.m15__onay_yonetici());
revoke truncate on public.onaylar from public, anon, authenticated;

-- ── ÇEK GÖRSELLERİ ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- Görsel satırına bu işlem için erişebilir mi — bağlı çek kaydı ve modül yetkisiyle. Yetkisiz kullanıcıda çekin var olup olmadığı fark
-- etmez (hep false): kimlik bilmek bilgi sızdırmaz.
create or replace function public.m15__cek_gorsel_izin(p_id text, p_islem text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare var_ boolean; ipt boolean;
begin
  if public.m15__bakim() then return true; end if;
  if coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then return false; end if;
  select true, k.iptal into var_, ipt from public.kas_cek k where k.id = p_id;
  var_ := coalesce(var_, false);
  if p_islem = 'oku' then
    -- Yönetici yetim / iptal çekin görselini de görür (görmediği satırı silemez — PostgreSQL silmede okuma kuralını da uygular).
    if public.yonetici_mi() then return true; end if;
    return var_ and not ipt and public.yetki_var_mi(array['muhasebe', 'fisler'], 'goruntuleme');
  elsif p_islem = 'ekle' then
    return var_ and not ipt and (public.yetki_var_mi(array['muhasebe', 'fisler'], 'kaydetme') or public.yetki_var_mi(array['muhasebe', 'fisler'], 'duzenleme'));
  elsif p_islem = 'degistir' then
    return var_ and not ipt and public.yetki_var_mi(array['muhasebe', 'fisler'], 'duzenleme');
  elsif p_islem = 'sil' then
    if not var_ or ipt then return public.yonetici_mi(); end if;
    return public.yetki_var_mi(array['muhasebe', 'fisler'], 'duzenleme') or public.yetki_var_mi(array['muhasebe', 'fisler'], 'silme');
  end if;
  return false;
end $$;

-- ŞEMA EKSİĞİ — `surum` SÜTUNU (sabitleme turu, 19 Aralık — M15 tarayıcı ölçümünde bulundu, ÇE1: istemci 1.744.971 POST 400 42703
-- `column "surum" of relation "cek_gorselleri" does not exist`). İstemci (040) sürüm desteği açıkken her tabloya yeni satırı `surum: 1`
-- ile yazar; temiz kurulumdaki tablo (test/ekran/sema-tamamla.sql: id, on_yuz, arka_yuz) bu sütunu taşımıyor → çek görseli HİÇ buluta
-- yazılamıyordu (M15'ten bağımsız, önceden var olan bulgu; pilot aynı kurulum betiğiyle kuruldu — pilotta sütun okunmadı: çıkarım).
-- Öteki istemci tablolarındaki gibi `integer default 1` (SEÇİM). Geri almada DÜŞÜRÜLMEZ (SEÇİM): sütun hak / politika taşımaz; düşürmek
-- çek görseli yazmasını yeniden bozardı.
alter table public.cek_gorselleri add column if not exists surum integer default 1;
alter table public.cek_gorselleri enable row level security;
drop policy if exists m15_cek_gorsel_oku on public.cek_gorselleri;
drop policy if exists m15_cek_gorsel_ekle on public.cek_gorselleri;
drop policy if exists m15_cek_gorsel_degistir on public.cek_gorselleri;
drop policy if exists m15_cek_gorsel_sil on public.cek_gorselleri;
create policy m15_cek_gorsel_oku on public.cek_gorselleri for select to authenticated using (public.m15__cek_gorsel_izin(id, 'oku'));
create policy m15_cek_gorsel_ekle on public.cek_gorselleri for insert to authenticated with check (public.m15__cek_gorsel_izin(id, 'ekle'));
create policy m15_cek_gorsel_degistir on public.cek_gorselleri for update to authenticated
  using (public.m15__cek_gorsel_izin(id, 'degistir')) with check (public.m15__cek_gorsel_izin(id, 'degistir'));
create policy m15_cek_gorsel_sil on public.cek_gorselleri for delete to authenticated using (public.m15__cek_gorsel_izin(id, 'sil'));
revoke truncate on public.cek_gorselleri from public, anon, authenticated;

-- İşlev hakları: politikalar istemci rolüyle değerlendirilir → authenticated EXECUTE gerekir. Yalnız kendi yetkisini söyler (sır değil).
revoke all on function public.m15__bakim() from public, anon;
revoke all on function public.m15__onay_gorur(jsonb) from public, anon;
revoke all on function public.m15__onay_yonetici() from public, anon;
revoke all on function public.m15__cek_gorsel_izin(text, text) from public, anon;
revoke all on function public.m15_onay_koru() from public, anon, authenticated;
grant execute on function public.m15__bakim() to authenticated;
grant execute on function public.m15__onay_gorur(jsonb) to authenticated;
grant execute on function public.m15__onay_yonetici() to authenticated;
grant execute on function public.m15__cek_gorsel_izin(text, text) to authenticated;
