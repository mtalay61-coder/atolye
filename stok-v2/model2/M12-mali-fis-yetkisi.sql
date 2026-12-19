-- M12 — ELLE KESİLEN MALİ FİŞTE TÜRE ÖZEL İŞLEM YETKİSİ + TUTAR GÖRME KOŞULU (19 Aralık 2026; YALNIZ YEREL — pilota / canlıya kurulmadı).
-- Önkoşul: 186 (b2_fis_tur_yetki, car_hareket tetiği) ve M7b1-cari / M7b1-fk (gorebilir, mg_cari_satir_gorur) kurulu. kur.sh'ta M11'den sonra.
-- Geri alma: M12-mali-fis-yetkisi-geri-al.sql (186 gövdesini birebir döndürür, kasa tetiğini kaldırır). İdempotent.
--
-- NEDEN (pilot K-1 yerel ölçümü, 19 Aralık; k1-ekran B1d): yalnız "cari kaydetme" yetkisi olan ve cari tutarlarını GÖREMEYEN kullanıcı müşteri
-- kartından "Ürünsüz kayıt" ile 55,55 tutarlı Alış fişi yazdı (fis_kes 200). Sebep: 186 K1 Alış kümesinde (muhasebe / fisler / cari) ve
-- K2 Satış kümesinde cari vardı; kasa ayağı (kas_yaz) da muhasebe / fisler / cari ile yazılıyor; tutarı görme koşulu yazmada hiç aranmıyordu
-- (KR168 yalnız GÖRÜNMEYEN MEVCUT kayda yazmayı keser, yeni kayda bakmaz).
-- KULLANICI (19 Aralık): "fis_kes ve ilgili girişlerde işlem türüne uygun modül / işlem yetkisini sunucuda doğrula. 'Herhangi bir modülde
-- yazabilir' yeterli olmasın. Mevcut kararımızdaki mali belge ve tutar görme koşulları korunsun. Cari kartı ekleme yetkisi tek başına alış fişi,
-- tahsilat veya ödeme yazdırmasın." Bu, 186 K1 / K2'deki "cari" üyeliğini kaldırır (kullanıcının açık yeni kararı).
--
-- KURAL (siparişe bağlı Alış / Satış muafiyeti 186'daki gibi, YALNIZ stoklu fişte — sevk, mal kabul, sipariş teslimi etkilenmez; para
-- fişinde sipariş kimliği muafiyet vermez):
--   Fiş türü                                   İşlem yetkisi (kaydetme)          Tutar görme (gorebilir; S-3 / mg_cari_satir_gorur ile aynı)
--   Alış  (siparişe bağlı stoklu fiş değil)     muhasebe / fisler                  cari ∧ alış
--   Satış (siparişe bağlı değil)                muhasebe / fisler / siparis (K2)   cari ∧ satış
--   Tahsilat, Ödeme, Cari virmanı,
--   Çek cirosu / iadesi / tahsili              muhasebe / fisler                  cari
--   Kasa-yalnız: Virman, Gider, Gelir           muhasebe / fisler                  cari (M7b1-fk: kasa hareketi tutarı cari izniyle görünür)
--   FATURA YOLU (M8 / M9 işlevleri; stk2.m8 / stk2.m9 işareti + fatura fişi)   186 kuralı BİREBİR (muhasebe / fisler / cari [/ siparis],
--                                              sipariş bağı muafiyeti dahil) — M12 bu yola dokunmaz; görme fatura işlevinin kendi kuralında.
--   Öteki türler (Üretim, İşçilik, Maaş, Mesai, Numune, Açılış, stok fişleri) → bu paket BAKMAZ (kendi kuralları: 186 dışı, M11 maaş, A4 işçilik).
-- SEÇİMLER (Claude; kullanıcı kararı değil — kurulum öncesi onaya sunulur):
--   * İşlem yetkisi için yeni izin anahtarı AÇILMADI; mevcut modül × kaydetme kullanıldı (muhasebe / fisler). K2'nin "siparis" üyeliği
--     korundu (siparişsiz Satış — kullanıcının 7 Aralık kararı; bu turda yalnız cari'nin kalkması istendi).
--   * Görme koşulu fis_iptal'in (937, karar b) yazma eşi: tutarını göremeyeceği mali fişi kesemez. Hata kodu 42501 (kalıcı yetki reddi).
--   * Denetim car_hareket VE kas_hareket EKLEME ÖNCESİ tetikle (fis_kes / fis_tek_kes / car_yaz / kas_yaz hangi yoldan gelirse); gövdeleri
--     değişmez (186 gerekçesi: o gövdeleri 174 / 178 / 180 / M7b1 de değiştiriyor). Tek işlem; ret = fiş, cari, kasa, stok hiçbiri yazılmaz.
--   * Yönetici / JWT'siz bakım: yetki_var_mi ve gorebilir'in kendi kuralı (serbest).

do $$
declare v text;
begin
  if to_regprocedure('public.mg_cari_satir_gorur(text, boolean, boolean, boolean)') is null or to_regprocedure('public.gorebilir(text)') is null
     or to_regprocedure('public.yetki_var_mi(text[], text)') is null or to_regclass('public.kas_hareket') is null then
    raise exception 'M12 önkoşulu eksik: M7b1 (gorebilir / mg_cari_satir_gorur) ya da kasa tablosu yok. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  select md5(prosrc) into v from pg_proc where oid = to_regprocedure('public.b2_fis_tur_yetki()');
  if v is null or (v <> '45338431c58e5a5ee1a74daec66f0212' and position('M12:' in (select prosrc from pg_proc where oid = 'public.b2_fis_tur_yetki()'::regprocedure)) = 0) then
    raise exception 'M12 önkoşulu: b2_fis_tur_yetki 186 hâlinde değil (md5 %). Hiçbir şey değişmedi.', coalesce(v, 'yok') using errcode = '55000';
  end if;
end $$;

-- Ortak karar: fiş türüne göre gereken modüller ve görme; siparişe bağlı Alış / Satış muafiyeti 186 ile aynı (yalnız car_hareket yolunda
-- satır bilgisiyle hesaplanır; kasa yolunda Alış / Satış türü kasa ayağı taşımaz — taşırsa muafiyetsiz kurala düşer).
create or replace function public.m12_mali_fis_karar(p_fis_id text, p_cari_id text, p_kasa boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  -- M12: tür → işlem yetkisi + görme
  f public.stk_fis; v_mod text[]; v_ad text; v_bag int; v_gecersiz text; c boolean; a boolean; s boolean; v_gor text; v_fatura boolean;
begin
  if p_fis_id is null then return; end if;
  select * into f from public.stk_fis where id = p_fis_id;
  if not found then return; end if;
  v_mod := case
    when f.tur = 'Alış' then array['muhasebe', 'fisler']
    when f.tur = 'Satış' then array['muhasebe', 'fisler', 'siparis']
    when f.tur in ('Tahsilat', 'Ödeme', 'Cari virmanı', 'Çek cirosu', 'Çek iadesi', 'Çek tahsili') then array['muhasebe', 'fisler']
    when p_kasa and f.tur in ('Virman', 'Gider', 'Gelir') then array['muhasebe', 'fisler']
    else null end;
  if v_mod is null then return; end if;

  -- FATURA YOLU (M8 stk2_m8_cari_yaz / M9 düzeltme): bu yazmalar elle kesilen mali fiş DEĞİL; kendi işlem yetkileri (fatura.satis / alis /
  -- alis_onay, M8 K-8-6; M9 stk2_m9_yetki) ve kendi görme kuralları (mg_fatura_gorur) var. M12'nin ilk sürümü bunları da kesti (regresyon
  -- 19 Aralık: e1 / f8 / e1-kapanis / s3-yazicilar / e8 fatura adımları 42501). Bu yolda 186 kuralı BİREBİR korunur — M12 ne gevşetir ne
  -- sıkılaştırır (fatura yetki modeli ayrı karar; yeniden onaya açılmadı). İşaret: M8 / M9'un kendi koruma tetiklerinin zaten güvendiği
  -- işlem-yerel ayar (stk2.m8 / stk2.m9); oturuma açık hiçbir yol bunu koyamaz (yalnız security definer fatura işlevleri), ve fişin
  -- kendisi de fatura fişi olmalı (istek 'fatura:' / 'fatura-duzeltme:' ya da kaynak 'fatura').
  v_fatura := not p_kasa
     and (coalesce(current_setting('stk2.m8', true), '') = '1' or coalesce(current_setting('stk2.m9', true), '') = '1')
     and (coalesce(f.istek, '') like 'fatura:%' or coalesce(f.istek, '') like 'fatura-duzeltme:%' or f.kaynak = 'fatura');
  if v_fatura then
    v_mod := case when f.tur = 'Satış' then array['muhasebe', 'fisler', 'cari', 'siparis'] else array['muhasebe', 'fisler', 'cari'] end;
  end if;

  -- 186 muafiyeti yalnız STOKLU fişte (aile 'stok': sevk, mal kabul, sipariş teslimi — 081 / 089 stoklu). M12 hedefli sınamasında ölçülen
  -- açık (19 Aralık): kasasız / ürünsüz PARA fişi (aile 'para') başlığına geçerli bir Satış siparişi kimliği yazılınca 186 muafiyet veriyordu →
  -- yalnız cari ya da yalnız stok kaydetmeli, tutarı görmeyen kullanıcı cari borcu yazabiliyordu. Para fişinde sipariş bağı muafiyet getirmez.
  if f.tur in ('Alış', 'Satış') and not p_kasa and (f.aile = 'stok' or v_fatura) then
    -- 186 muafiyeti (birebir): en az bir sipariş bağı ve hepsi sunucuda geçerli → sevk / mal kabul kendi cari yazmasını korur.
    with bag as (
      select f.siparis_id as sid, null::text as kid where f.siparis_id is not null
      union all
      select h.siparis_id, h.kalem_id from public.stk_hareket h
       where h.fis_id = f.id and (h.siparis_id is not null or h.kalem_id is not null)
    ), den as (
      select b.sid, b.kid, k.id as k_id, k.siparis_id as k_sid, s2.id as s_id, s2.durum, s2.cari_id as s_cari, s2.tip as s_tip
        from bag b
        left join public.siparis_kalemleri k on k.id = b.kid
        left join public.siparisler s2 on s2.id = coalesce(b.sid, k.siparis_id)
    )
    select count(*)::int,
           string_agg(distinct case
             when d.s_id is null then 'sipariş ' || coalesce(d.sid, '(kalem ' || d.kid || ')') || ' sunucuda yok'
             when d.durum = 'İptal' then 'sipariş ' || d.s_id || ' iptal'
             when d.s_cari is distinct from coalesce(f.cari_id, p_cari_id) or d.s_cari is distinct from p_cari_id
               then 'sipariş ' || d.s_id || ' bu carinin değil'
             when d.s_tip is distinct from f.tur
               then 'sipariş ' || d.s_id || ' bir ' || coalesce(d.s_tip, '(tipsiz)') || ' siparişi (' || f.tur || ' fişi yalnız ' || f.tur || ' siparişinde muaf)'
             when d.kid is not null and d.k_id is not null and d.k_sid is distinct from d.s_id
               then 'kalem ' || d.kid || ' bu siparişin (' || d.s_id || ') kalemi değil'
             else null end, '; ')
      into v_bag, v_gecersiz
      from den d;
    if v_bag > 0 and v_gecersiz is null then return; end if;
  end if;

  if v_fatura then
    -- 186 kuralı birebir (fatura yolu): ileti 186'nın anlamıyla; görme denetimi fatura işlevinin kendi kuralında (mg_fatura_gorur).
    if not public.yetki_var_mi(v_mod, 'kaydetme') then
      raise exception 'Bu işlem için yetkiniz yok: % fişi cari hareketi yazar (gereken: muhasebe, fişler, cari% modüllerinden birinde kaydetme).%',
        f.tur, case when f.tur = 'Satış' then ', sipariş' else '' end,
        case when v_gecersiz is not null then ' Sipariş bağı geçersiz: ' || v_gecersiz || '.' else '' end using errcode = '42501';
    end if;
    return;
  end if;
  if not public.yetki_var_mi(v_mod, 'kaydetme') then
    select string_agg(case m when 'muhasebe' then 'muhasebe' when 'fisler' then 'fişler' when 'siparis' then 'sipariş' else m end, ', ' order by o)
      into v_ad from unnest(v_mod) with ordinality as u(m, o);
    raise exception 'Bu işlem için yetkiniz yok: % fişi mali kayıt yazar (gereken: % modüllerinden birinde kaydetme; cari kartı yetkisi tek başına yetmez).%Hiçbir şey değişmedi.',
      f.tur, v_ad, case when v_gecersiz is not null then ' Sipariş bağı geçersiz: ' || v_gecersiz || '. ' else ' ' end using errcode = '42501';
  end if;
  c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
  if not public.mg_cari_satir_gorur(f.id, c, a, s) then
    v_gor := case when f.tur = 'Alış' then 'cari ve alış' when f.tur = 'Satış' then 'cari ve satış'
                  when f.aile = 'stok' then 'cari, alış ve satış' else 'cari' end;
    raise exception 'Bu işlem için yetkiniz yok: % fişinin tutarını görme yetkiniz yok (gereken görme izni: %); tutarını göremediğiniz mali fişi kesemezsiniz. Hiçbir şey değişmedi.',
      f.tur, v_gor using errcode = '42501';
  end if;
end $$;
revoke all on function public.m12_mali_fis_karar(text, text, boolean) from public, anon, authenticated;

-- 186 tetiği aynı adla, gövdesi ortak karara bağlanır (tetik tanımı değişmez: car_hareket BEFORE INSERT).
create or replace function public.b2_fis_tur_yetki()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- M12: 186 kuralı + M12 (cari kaydetme Alış / Satış / para fişine yetmez; tutar görme koşulu). Karar m12_mali_fis_karar'da.
  perform public.m12_mali_fis_karar(new.fis_id, new.cari_id, false);
  return new;
end $$;
revoke all on function public.b2_fis_tur_yetki() from public, anon, authenticated;

create or replace function public.m12_kasa_fis_yetki()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- M12: kasa ayağı (Tahsilat / Ödeme / Virman / Gider / Gelir / çek) aynı karar; cari'siz kasa fişi de kapsanır.
  perform public.m12_mali_fis_karar(new.fis_id, null, true);
  return new;
end $$;
revoke all on function public.m12_kasa_fis_yetki() from public, anon, authenticated;

drop trigger if exists m12_kasa_fis_yetki on public.kas_hareket;
create trigger m12_kasa_fis_yetki before insert on public.kas_hareket for each row execute function public.m12_kasa_fis_yetki();

select 'M12 kuruldu: ' || (select count(*) from pg_trigger where tgname in ('b2_fis_tur_yetki', 'm12_kasa_fis_yetki') and tgenabled = 'O') || '/2 tetik etkin';
