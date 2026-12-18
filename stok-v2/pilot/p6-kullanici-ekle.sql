-- =====================================================================================================================
--  PİLOT P-6 — PANELDE AÇILAN HESABI UYGULAMA KULLANICI LİSTESİNE EKLE (18 Aralık 2026; plan: wplan 248 P-6)
-- =====================================================================================================================
--  NEDEN: pilotta Edge Function'lar kurulmaz (kullanıcı kararı, 18 Aralık; geniş service_role hakkı verilmez). Uygulamanın Tanımlar ›
--  Kullanıcılar › Ekle düğmesi Yönetici OTURUMU AÇIKKEN hesabı `kullanici` fonksiyonuyla açar; fonksiyon yoksa kullanıcıyı EKLEMEZ
--  (130-tanimlar kullaniciEkle — bilinçli: hesapsız kayıt giriş yapamaz). Hesap panelde açılır; bu dosya aynı e-postayı Tanımlar'ın
--  kullanıcı listesine ekler (kur.sh §5'in ilk Yönetici satırıyla aynı yol: SQL Editor, JWT'siz).
--  KULLANIM: yalnız PİLOT projesinin SQL Editor'ünde. Önce panel › Authentication › Add user (e-posta + parola, "Auto confirm").
--  Sonra aşağıdaki dört değeri doldur, dosyanın TAMAMINI çalıştır. Her kullanıcı için ayrı çalıştırılır.
--  YETKİLER BOŞ başlar: Yönetici uygulamada Tanımlar › Kullanıcılar'dan modül yetkilerini verir (o ekran Edge Function kullanmaz).
--  DURUR (hiçbir şey yazmadan): hesap auth.users'ta yoksa, e-posta ya da kullanıcı adı listede zaten varsa, rol geçersizse.
--  Parola bu dosyaya ve Tanımlar'a GİRMEZ.
-- =====================================================================================================================
do $$
declare
  -- ▼▼ DOLDUR ▼▼
  v_eposta  text := 'kullanici@ornek.local';   -- panelde açılan hesabın e-postası
  v_ad      text := 'Ad Soyad';                -- ekranda görünen ad
  v_kadi    text := 'kullaniciadi';            -- giriş ekranındaki kullanıcı adı
  v_rol     text := 'Personel';                -- Yönetici | Personel | Kullanıcı
  -- ▲▲ DOLDUR ▲▲
  v_liste jsonb;
begin
  v_eposta := lower(btrim(v_eposta)); v_kadi := btrim(v_kadi); v_ad := btrim(v_ad);
  if v_eposta = '' or v_kadi = '' or v_ad = '' then raise exception 'DUR — e-posta, ad ve kullanıcı adı dolu olmalı'; end if;
  if v_rol not in ('Yönetici', 'Personel', 'Kullanıcı') then raise exception 'DUR — rol geçersiz: %', v_rol; end if;
  if to_regclass('auth.users') is null
     or not exists (select 1 from auth.users where lower(email) = v_eposta) then
    raise exception 'DUR — % için panelde (Authentication) hesap yok; önce hesabı açın', v_eposta;
  end if;
  select coalesce(veri -> 'kullanicilar', '[]'::jsonb) into v_liste from public.tanimlar where id = 'tekil' for update;
  if v_liste is null then raise exception 'DUR — tanimlar tekil satırı yok (kurulum tamam mı?)'; end if;
  if exists (select 1 from jsonb_array_elements(v_liste) k where lower(k ->> 'eposta') = v_eposta) then
    raise exception 'DUR — % listede zaten var', v_eposta; end if;
  if exists (select 1 from jsonb_array_elements(v_liste) k where lower(k ->> 'kullaniciAdi') = lower(v_kadi)) then
    raise exception 'DUR — kullanıcı adı % listede zaten var', v_kadi; end if;
  update public.tanimlar
     set veri = jsonb_set(veri, '{kullanicilar}', v_liste || jsonb_build_array(jsonb_build_object(
           'id', 'u-' || substr(md5(v_eposta), 1, 12), 'ad', v_ad, 'kullaniciAdi', v_kadi, 'eposta', v_eposta, 'rol', v_rol,
           'yetkiler', '{}'::jsonb, 'bulutHesabi', true, 'kayitKaynagi', 'kullanici')))
   where id = 'tekil';
  raise notice 'EKLENDİ: % (%), rol %, yetkiler boş — Yönetici uygulamadan yetki versin', v_kadi, v_eposta, v_rol;
end $$;
