-- 186 · B2 ÖNERİSİ — SİPARİŞE BAĞLI OLMAYAN ALIŞ / SATIŞ FİŞİNİN CARİ YAZMASI İÇİN TÜRE ÖZEL YETKİ (İNCELEME İÇİN; KURULMADI)
--
-- Bulgu (CLAUDE-DORT-KULLANICI-DOGRULAMA §4 B2, 6 Aralık): cari / fiş yetkisi olmayan, ama stok / sipariş / üretim kaydetmesi olan hesap
-- müşteri kartından Alış fişi (müşteri iadesi) kesebiliyor ve fiş cari bakiyesini yazıyor. Sebep: `fis_kes` → `fis_tek_kes` cari satırlarını
-- `car_yaz` ile yazıyor; `car_yaz` YEDİ modülden (cari, fisler, muhasebe, siparis, uretim, stok, tanimlar) herhangi birinde kaydetmeyi kabul
-- ediyor. Kasa ayağı (`kas_yaz`) ise yalnız muhasebe / fisler / cari ile yazılıyor; tahsilat / ödeme bu yüzden zaten kısıtlı.
--
-- Önerilen kural (kullanıcı, 7 Aralık): alış / iade fişini ilgili fiş türüne açık yetkisi olan kullanıcı oluştursun; üretim ya da stok yetkisi
-- tek başına cari kartından bağımsız alış / iade kesmeye yetmesin. Üretim teslimi ve sevkin kendi işlemleri içindeki cari yazmaları korunsun.
--
-- NASIL: `car_hareket` tablosuna EKLEME ÖNCESİ bir tetik. Cari satırı bir fişe bağlıysa (fişsiz hareket zaten yazılamıyor) fişin türüne bakılır:
--   • Alış  (siparişe bağlı değilse) → muhasebe / fisler / cari modüllerinden birinde kaydetme   [kas_yaz ile aynı küme]
--   • Satış (siparişe bağlı değilse) → muhasebe / fisler / cari / siparis modüllerinden birinde kaydetme
--   • diğer türler (Üretim teslimi + işçilik, Tahsilat, Ödeme, Maaş, Virman, …) → bu tetik BAKMAZ; bugünkü kurallar aynen.
--   "Siparişe bağlı" = fiş başlığında ya da bir stok satırında sipariş / kalem bağı VAR ve her bağ SUNUCUDA geçerli: sipariş var, İptal değil,
--   carisi fişin carisi, TİPİ FİŞİN TÜRÜYLE AYNI (Alış fişi ↔ Alış siparişi, Satış fişi ↔ Satış siparişi); kalem o siparişin (ayrıntı işlevin içinde). Sevk (sipariş kartından satış fişi), alış siparişinin teslim alınması ve
--   Depo › Sevkiyat'ın siparişe çözülen kolisi bu yüzden etkilenmez; uydurma / başka carinin / iptal siparişin kimliği muafiyet getirmez.
--   `fis_tek_kes` stok satırlarını cari satırlarından ÖNCE yazar (stk_yaz → car_yaz), tetik çalıştığında bağ görünür.
-- Neden tetik, neden `fis_kes` değil: `fis_kes` / `fis_tek_kes` başka paketlerin (174, 178, 180) da değiştirdiği gövdeler; yeniden yazmak o
-- paketlerle sürüm kayması demek. Tetik bağımsız kurulur, bağımsız kaldırılır (186 geri al) ve eski istemcinin olası doğrudan `car_yaz`
-- çağrısını da kapsar. Yetki kararının kendisi bugünkü `yetki_var_mi` (Yönetici serbest; giriş kapalıysa serbest; JWT'siz bakım serbest).
--
-- KARARLAR (kullanıcı, 7 Aralık ikinci tur — K1 ve K3 uygun; K2'de yalnız üretim yetkisi yetmesin):
--   K1 Alış kümesi  : muhasebe / fisler / cari  (kasa yazmasıyla aynı)
--   K2 Satış kümesi : muhasebe / fisler / cari / siparis. Yalnız üretim / stok kaydetmesi olan hesap siparişsiz Satış kesemez.
--   K3 Ürünsüz kayıt (cari kartı, stoksuz Alış / Satış satırı) da aynı türde sayılır.
--   Maaş / Mesai / Gider ve diğer cari türleri bu paketin DIŞINDA (ayrı inceleme).
--   Tip eşleşmesi (kullanıcı, 8 Aralık — üçüncü tur): "Alış fişi yalnız geçerli Alış siparişinde, Satış fişi yalnız geçerli Satış siparişinde
--   muaf olsun. Uyumsuz bağ muafiyet sağlamasın; normal fiş yetkisi denetlensin." Ölçülen açık: Satış siparişine bağlı Alış (fiilen iade) ve
--   Alış siparişine bağlı Satış yalnız stok yetkili hesapta da muaf sayılıyordu (ekran bu bağı kurmaz; doğrudan API ile kuruluyordu).
--   Geçersiz bağ — tip uyumsuz dahil — REDDEDİLMEZ, yalnız muafiyet vermez (tür yetkisi olan kesmeye devam eder). Geçersiz bağı bütünüyle
--   reddetmek (B2-b) ayrı bir karardır; bu pakette YOK.
-- Etkisi kurulmadan ölçülür: 186-b2-fis-tur-yetkisi-salt-okur.sql (hangi kullanıcı neyi kaybeder; son 90 günde bu yoldan kesilen fişler).
-- Ret metni ekranda olduğu gibi görünür; işlem tek parça geri alınır (fiş, stok, cari — hiçbiri yazılmaz). Hata kodu 42501.
-- Tekrar çalıştırılabilir. Geri al: 186-b2-fis-tur-yetkisi-geri-al.sql.

create or replace function public.b2_fis_tur_yetki()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  f public.stk_fis;
  v_mod text[];
  v_ad text;
  v_bag int;
  v_gecersiz text;
begin
  if new.fis_id is null then return new; end if;
  select * into f from public.stk_fis where id = new.fis_id;
  if not found then return new; end if;
  v_mod := case f.tur
    when 'Alış'  then array['muhasebe', 'fisler', 'cari']                -- K1
    when 'Satış' then array['muhasebe', 'fisler', 'cari', 'siparis']     -- K2 (kullanıcı onayı 7 Aralık: yalnız üretim / stok yetkisi yetmez)
    else null end;
  if v_mod is null then return new; end if;

  -- SİPARİŞ BAĞI SUNUCUDA DOĞRULANIR (kullanıcı, 7 Aralık: "bağın sunucuda gerçek ve geçerli olduğunu doğrulayın; yalnız gönderilen sipariş
  -- kimliğine güvenmeyin"). Bağlar: fiş başlığındaki sipariş + fişin stok satırlarındaki sipariş / kalem (`fis_tek_kes` stok satırlarını cari
  -- satırlarından ÖNCE yazar; aynı işlemde görünür). Muafiyet için EN AZ BİR bağ olmalı ve HER bağ geçerli olmalı:
  --   • sipariş veritabanında VAR (kalem verilip sipariş verilmemişse kalemin siparişi),
  --   • sipariş İptal DEĞİL,
  --   • siparişin carisi = fişin carisi = bu cari satırının carisi (başka müşterinin siparişi muafiyet getirmez),
  --   • siparişin TİPİ = fişin TÜRÜ (8 Aralık: Satış siparişine bağlı Alış / Alış siparişine bağlı Satış muafiyet getirmez),
  --   • kalem verilmişse ve veritabanında varsa O siparişin kalemi.
  -- Aynı işlemde `alt` ile sonradan açılacak kalem (fis_kes `alt_yaz`ı cari satırından SONRA çalıştırır) henüz yoktur: o satırda kalem
  -- denetlenemez, bağ siparişin kendisiyle (var / İptal değil / aynı cari) doğrulanır; kalemin varlığını ve ürün / renk uyumunu `fis_kes`
  -- (KR005 / KR003) ayrıca denetler. Geçersiz bir bağ reddedilmez — yalnız muafiyet vermez; karar aşağıdaki tür yetkisine düşer.
  with bag as (
    select f.siparis_id as sid, null::text as kid where f.siparis_id is not null
    union all
    select h.siparis_id, h.kalem_id from public.stk_hareket h
     where h.fis_id = f.id and (h.siparis_id is not null or h.kalem_id is not null)
  ), den as (
    select b.sid, b.kid, k.id as k_id, k.siparis_id as k_sid, s.id as s_id, s.durum, s.cari_id as s_cari, s.tip as s_tip
      from bag b
      left join public.siparis_kalemleri k on k.id = b.kid
      left join public.siparisler s on s.id = coalesce(b.sid, k.siparis_id)
  )
  select count(*)::int,
         string_agg(distinct case
           when d.s_id is null then 'sipariş ' || coalesce(d.sid, '(kalem ' || d.kid || ')') || ' sunucuda yok'
           when d.durum = 'İptal' then 'sipariş ' || d.s_id || ' iptal'
           when d.s_cari is distinct from coalesce(f.cari_id, new.cari_id) or d.s_cari is distinct from new.cari_id
             then 'sipariş ' || d.s_id || ' bu carinin değil'
           when d.s_tip is distinct from f.tur
             then 'sipariş ' || d.s_id || ' bir ' || coalesce(d.s_tip, '(tipsiz)') || ' siparişi (' || f.tur || ' fişi yalnız ' || f.tur || ' siparişinde muaf)'
           when d.kid is not null and d.k_id is not null and d.k_sid is distinct from d.s_id
             then 'kalem ' || d.kid || ' bu siparişin (' || d.s_id || ') kalemi değil'
           else null end, '; ')
    into v_bag, v_gecersiz
    from den d;
  if v_bag > 0 and v_gecersiz is null then
    return new;   -- sevk (Satış ↔ Satış siparişi) / mal kabul (Alış ↔ Alış siparişi): doğrulanmış bağ, kendi işleminin cari yazması korunur
  end if;
  if public.yetki_var_mi(v_mod, 'kaydetme') then return new; end if;
  select string_agg(case m when 'muhasebe' then 'muhasebe' when 'fisler' then 'fişler' when 'cari' then 'cari' when 'siparis' then 'sipariş' else m end,
                    ', ' order by o) into v_ad from unnest(v_mod) with ordinality as u(m, o);
  raise exception 'Bu işlem için yetkiniz yok: siparişe bağlı olmayan % fişi cari bakiyesi yazar (gereken: % modüllerinden birinde kaydetme).%Hiçbir şey değişmedi.',
    f.tur, v_ad, case when v_gecersiz is not null then ' Sipariş bağı geçersiz: ' || v_gecersiz || '. ' else ' ' end using errcode = '42501';
end $$;

revoke all on function public.b2_fis_tur_yetki() from public, anon, authenticated;

drop trigger if exists b2_fis_tur_yetki on public.car_hareket;
create trigger b2_fis_tur_yetki before insert on public.car_hareket
  for each row execute function public.b2_fis_tur_yetki();

-- Kurulum denetimi: tetik var ve etkin mi.
select tgname, tgenabled from pg_trigger where tgrelid = 'public.car_hareket'::regclass and tgname = 'b2_fis_tur_yetki';
