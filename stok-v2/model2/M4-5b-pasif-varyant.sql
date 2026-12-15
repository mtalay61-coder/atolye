-- M4-5b — PASİF VARYANT KURALI (model 2 ortak sunucu katmanı; YALNIZ YEREL). Canlıya / deneme projesine kurulmaz. Ekran YOK.
-- Neden: dilim 5 kabul öncesi R-4 ölçümü (15 Aralık) — model 2 yazıcıları pasif varyantı REDDETMİYORDU (stk2_fis_yaz yalnız varlığa
-- bakıyor, M2040). Kullanıcı kararı (15 Aralık, «ayrı ve zorunlu düzeltme»):
--   * Pasif varyantla YENİ NORMAL İŞLEM başlatılmaz: giriş, çıkış / sevk, transfer, ayırma ve ustaya verme sunucuda reddedilir.
--   * Geçmişi sonuçlandıran GERİ ALMA, AYIRMAYI ÇÖZME ve GERÇEK MALZEME İADESİ yalnız pasiflik nedeniyle engellenmez; bunlar kaynak belgeye
--     bağlı ve miktarla sınırlıdır.
--   * Eski bir işi pasif varyantla sürdürmek gerekiyorsa yetkili kişi varyantı AÇIKÇA yeniden etkinleştirir (bu paket yeni etkinleştirme yolu
--     açmaz; mevcut model 1 yolu ve yetkisi geçerli).
--   * Kontrol ORTAK sunucu katmanında; model 1'in davranışı değişmez (model 1 tablolarına tetikleyici eklenmez, model 1 işlevi değişmez).
--
-- NEREDE: model 2'nin varyant taşıyan dört satır defterine BEFORE INSERT tetikleyici — stk2_hareket (fiziksel), stk_tahsis (ayırma),
-- stk_yolda_bag (alıştan yolda ayırma), stk2_usta_hareket (ustadaki malzeme). Model 2'nin BÜTÜN yazıcıları (stk2_fis_yaz, stk2_tahsis_yaz,
-- stk2_tahsis_transfer, stk2_yolda_yaz, stk2_kabul_onay/ALG, stk2_uretim_baslat, stk2_is_ver, stk2_teslim_al, stk2_iade_al, stk2_aktar,
-- stk2_malzeme_kapat, stk2_yolda_bayat_coz ve ileride dilim 8 / A5 yazıcıları) bu dört defterden birine satır ekleyerek yazar; geri alma
-- yolları ise satır EKLEMEZ, var olanı iptal eder (UPDATE) — bu yüzden geri alma tetikleyiciye hiç uğramaz ve pasiflikten etkilenmez.
-- Yazıcı gövdeleri DEĞİŞMEZ (M4-5 ile aynı ilke): yeni bir yazıcı eklendiğinde kural kendiliğinden uygulanır.
--
-- SINIFLAMA. Yalnız varyant PASİFSE bakılır; etkin varyantta hiçbir şey değişmez.
--   SERBEST (kaynağa bağlı, miktarla sınırlı):
--     * AYIRMA DEFTERLERİNDE (stk_tahsis, stk_yolda_bag) AZALTAN satır (miktar < 0), hangi fişte olursa olsun: ayırmayı çözme (ÇÖZ),
--       alıştan ayırmayı çözme (YOL «çöz»), bayat kalem çözme (YCZ), kapatmada çözme (KAP). Azaltan satır yalnız var olan ayırmayı
--       tüketir: bakiye ≥ 0 ve kaynak bağı (stk2_tahsis_kaynak_bag / stk2_yolda_kaynak_bag) miktarı sınırlar. Aynı fişte yeni bir şey
--       yaratan satır varsa (UST'te ustaya verme, TRF / DEV'de hedefe ayırma, ALG'de depo girişi) o satır reddedilir ve fişin TAMAMI düşer.
--     * IAD (ustadan malzeme iadesi: İade al / Teslim Al içindeki iade) ve KAP (malzeme kapatma) fişlerinin depo girişi ve (hedef «ihtiyaç»
--       ise) yeniden ayırması: iadenin kendisidir; usta bakiyesi ≥ 0 + stk2_usta_kaynak_bag sınırlar.
--     * Usta defterinde (stk2_usta_hareket) satir_turu = 'iade'.
--     * GIR YALNIZ kaynağa bağlı satış iadesi olarak: aynı işlemde M4-5 iade bağı (stk2_s3_iade_bag) satırın TAMAMINI geri alınmamış, aynı
--       varyantta bir sevk satırına bağlamalı (iade ≤ faturalanmamış kalan, M2511). Bağ fiş satırından SONRA yazıldığı için bu denetim işlem
--       sonunda (ertelenmiş kısıt tetikleyicisi) yapılır; bağsız ya da eksik bağlı GİR işlemin tamamını geri çevirir.
--     * Geri alma: satır eklemez (iptal UPDATE'i) → tetikleyiciye uğramaz.
--   RET (yeni normal işlem; M2043): fiziksel defterde (stk2_hareket) IAD / KAP / bağlı GIR dışındaki her fiş türü — GIR (bağsız), CIK, TRF,
--     SAY, ACL, ACD, ALG, UST, TUK, MAM, AKT …; ayırma defterlerinde IAD / KAP dışındaki ARTIRAN satır — AYR, DEV hedefi, TRF hedefi, YOL
--     «bağla», ALG; usta defterinde ust, ust_fazla, akt_giris, akt_cikis, tuketim, fire.
--   SEÇİMLER (kullanıcı onayına sunuldu, A4-5-RAPOR §10): SAY / ACL / ACD (sayım, açılış) da yeni hareket sayıldı; DEV (ayırmayı başka
--     ihtiyaca devretme) yeni ayırma sayıldı; AKT (ustadan ustaya) transfer sayıldı; TUK / MAM (Teslim Al tüketimi, mamul girişi) işi
--     sürdürmek sayıldı; KAP içindeki fire reddedildi (fire iade değildir). Hepsinde çözüm: yetkili kişi varyantı yeniden etkinleştirir.
--
-- EŞZAMANLILIK: tetikleyici varyant satırını FOR SHARE kilitler (etkin varyantta da). Pasifleştirme (stk_varyant UPDATE) böylece yazma
-- işlemi kesinleşene kadar bekler; pasifleştirme önce kilitlediyse yazma bekler ve kesinleşmiş pasif değeri görür (READ COMMITTED + FOR
-- SHARE en son sürümü okur) → ret. Ertelenmiş GİR denetimi de aynı kilidi alır. Sonuç: her yazma ya pasifleştirmeden önce tamamlanır ya
-- da pasif değeri görür; arada yarım kalan iş yoktur. Yan etki (model 1): model 1'in aynı varyant satırını güncellemesi, o varyantı yazan
-- bir model 2 işlemi bitene kadar (milisaniyeler) bekler; ret ya da davranış değişikliği yoktur.
--
-- Hata kodu: M2043 (M2040 «varyant yok» ailesi). Önkoşul: M4-5 kurulu. Dosya tek işlemdir. Geri alma: M4-5b-pasif-varyant-geri-al.sql.

begin;

-- ───────────────────────────── ÖNKOŞUL ─────────────────────────────
do $$
begin
  if to_regclass('public.stk2_s3_iade_bag') is null or to_regprocedure('public.stk2_s3_iade_bagla(jsonb)') is null then
    raise exception 'M4-5b önkoşulu: M4-5 (M4-5-s3-butunluk.sql) kurulu değil — kurulum yapılmadı';
  end if;
  if to_regprocedure('public.stk2_pv_koru()') is not null or to_regprocedure('public.stk2_pv_iade_denetle()') is not null then
    raise exception 'M4-5b önkoşulu: pasif varyant kuralı zaten kurulu — kurulum yapılmadı';
  end if;
end $$;

-- ───────────────────────────── 1. SATIR TETİKLEYİCİSİ (anında) ─────────────────────────────
-- Dört defterde ortak: varyant_id, fis_id, miktar (işaretli). Usta defterinde ayrıca satir_turu.
create function public.stk2_pv_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_aktif boolean;
  v_tur text;
  v_no text;
  v_ad text;
  v_neden text;
begin
  -- Kilit HER ZAMAN alınır (etkin varyantta da): pasifleştirme bu işlem kesinleşene kadar bekler (üst açıklama, EŞZAMANLILIK).
  select aktif into v_aktif from public.stk_varyant where id = new.varyant_id for share;
  if not found or v_aktif then return new; end if;   -- varyant yoksa yazıcının kendi denetimi (M2040) karar verir
  select tur, no into v_tur, v_no from public.stk2_fis where id = new.fis_id;
  if tg_table_name = 'stk2_usta_hareket' then
    if new.satir_turu = 'iade' then return new; end if;
    v_neden := case new.satir_turu when 'ust' then 'ustaya verme' when 'ust_fazla' then 'ustaya fazla verme'
      when 'akt_giris' then 'ustadan ustaya aktarma' when 'akt_cikis' then 'ustadan ustaya aktarma'
      when 'tuketim' then 'teslimde tüketim' when 'fire' then 'fire' else new.satir_turu end;
  elsif v_tur in ('IAD', 'KAP') then
    return new;   -- iadenin depo girişi / yeniden ayırması, kapatmadaki çözme
  elsif tg_table_name in ('stk_tahsis', 'stk_yolda_bag') and new.miktar < 0 then
    return new;   -- var olan ayırmayı çözen satır
  elsif v_tur = 'GIR' and tg_table_name = 'stk2_hareket' then
    return new;   -- yalnız kaynağa bağlı iade olarak geçer: işlem sonunda stk2_pv_iade_denetle karar verir
  else
    v_neden := case v_tur when 'GIR' then 'giriş' when 'CIK' then 'çıkış / sevk' when 'TRF' then 'transfer' when 'SAY' then 'sayım'
      when 'ACL' then 'açılış' when 'ACD' then 'açılış düzeltmesi' when 'AYR' then 'ayırma' when 'DEV' then 'ayırma devri'
      when 'COZ' then 'ayırma' when 'YCZ' then 'alıştan ayırma' when 'YOL' then 'alıştan ayırma (yolda)' when 'ALG' then 'mal kabul girişi'
      when 'UST' then 'ustaya verme' when 'TUK' then 'teslimde tüketim' when 'MAM' then 'mamul girişi' when 'AKT' then 'ustadan ustaya aktarma'
      else coalesce(v_tur, '?') end;
  end if;
  v_ad := public.stk2_ad('varyant', new.varyant_id);
  raise exception 'Varyant pasif: % — pasif varyantla yeni işlem (%) yapılmaz; geri alma, ayırma çözme ve kaynağa bağlı iade serbesttir. İşi sürdürmek gerekiyorsa yetkili kişi varyantı önce yeniden etkinleştirmeli — kayıt yapılmadı (fiş türü %)',
    v_ad, v_neden, coalesce(v_tur, '?') using errcode = 'M2043';
end $$;

create trigger stk2_pv_koru before insert on public.stk2_hareket for each row execute function public.stk2_pv_koru();
create trigger stk2_pv_koru before insert on public.stk_tahsis for each row execute function public.stk2_pv_koru();
create trigger stk2_pv_koru before insert on public.stk_yolda_bag for each row execute function public.stk2_pv_koru();
create trigger stk2_pv_koru before insert on public.stk2_usta_hareket for each row execute function public.stk2_pv_koru();

-- ───────────────────────────── 2. KAYNAĞA BAĞLI İADE (işlem sonunda) ─────────────────────────────
-- Pasif varyantın GİR satırı, işlem kesinleşirken satırın TAMAMI çözülmemiş iade bağıyla (stk2_s3_iade_bag) geri alınmamış bir sevk
-- satırına bağlıysa kalır; değilse M2043 ve BÜTÜN işlem geri döner (fiş, bakiye, mali yarı dahil). Bağın kendi kuralları (aynı varyant,
-- kaynak CIK geri alınmamış, iade ≤ faturalanmamış kalan) stk2_s3_iade_bagla'da (M2510 / M2511).
create function public.stk2_pv_iade_denetle() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  h public.stk2_hareket;
  v_aktif boolean;
  v_tur text;
  v_bag numeric;
begin
  select * into h from public.stk2_hareket where id = new.id;
  if not found or h.iptal then return null; end if;
  select tur into v_tur from public.stk2_fis where id = h.fis_id;
  if v_tur is distinct from 'GIR' then return null; end if;
  select aktif into v_aktif from public.stk_varyant where id = h.varyant_id for share;
  if v_aktif is distinct from false then return null; end if;
  select coalesce(sum(b.miktar), 0) into v_bag from public.stk2_s3_iade_bag b
    join public.stk2_hareket k on k.id = b.kaynak_hareket_id
    where b.iade_hareket_id = h.id and not b.cozuldu and not k.iptal and k.varyant_id = h.varyant_id;
  if v_bag <> h.miktar then
    raise exception 'Varyant pasif: % — pasif varyanta giriş yalnız kaynak sevke bağlı iade olarak yazılır (satır miktarı %, bağlı iade %); işi sürdürmek gerekiyorsa yetkili kişi varyantı önce yeniden etkinleştirmeli — kayıt yapılmadı',
      public.stk2_ad('varyant', h.varyant_id), trim_scale(h.miktar), trim_scale(v_bag) using errcode = 'M2043';
  end if;
  return null;
end $$;

create constraint trigger stk2_pv_iade_denetle after insert on public.stk2_hareket deferrable initially deferred
  for each row when (new.miktar > 0) execute function public.stk2_pv_iade_denetle();

-- İç işlevler: hiçbir uygulama rolüne açılmaz (tetikleyici olarak çalışır).
revoke all on function public.stk2_pv_koru() from public, anon, authenticated, service_role;
revoke all on function public.stk2_pv_iade_denetle() from public, anon, authenticated, service_role;

commit;
