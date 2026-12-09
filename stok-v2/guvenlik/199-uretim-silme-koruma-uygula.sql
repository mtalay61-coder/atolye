-- 199 ÜRETİM SİLME KORUMASI — UYGULA (9 Aralık; kullanıcı kararı, DEVAM-NOTU "ÜRETİM SİLME KORUMASI — KARARLAR"). YAZAR; veriye dokunmaz.
--
-- NEDEN: Kullanıcı: "hareketi olan üretimin kolay silinmemesi lazım; yapılan üretim geri alınamaz, sadece deneme verisinde silmek doğru;
-- yanlışlıkla tıklama ya da yanlış personele verme durumunda başlamamış üretim adımı geri alınabilir." Bugün `uretim_sil` (12) silme
-- yetkisi olan herkese — Yönetici her zaman — teslimli bir üretimi tek onayla sildiriyor: fişleri iptal ediyor, sonra üretimi siliyor.
-- Mevcut `uretim_silme_koru` (KR010) yalnız GEÇERLİ hareket kaldıysa durduruyor; `uretim_sil` fişleri AYNI işlemde önce iptal ettiği için
-- o koruma bu yolu durdurmaz (tasarımı gereği: "yarım silme" kalmasın diye yazılmıştı, "silinmesin" diye değil).
--
-- KURAL (kullanıcı kararları: "Hiç iş verilmemişse" + 9 Aralık): gerçek firmada bir üretim yalnız GEÇERLİ teslimi ve açık işi yoksa
-- silinir — Yönetici dahil, hangi yoldan gelirse gelsin (uretim_sil, uretim_plan_geri_al, eski istemcinin REST DELETE'i).
--   KR158 — geçerli teslim: bu üretime bağlı GEÇERLİ (iptal edilmemiş) stok fişi, stok hareketi ya da cari hareketi var, ya da bir adım /
--           atama tamamlanmış, ya da mamul stoğa eklenmiş. Teslim yanlışsa "Teslimi geri al" (onaylı, fiş iptal yetkisiyle) ile düzeltilir.
--   KR159 — verilmiş iş: teslim yok ama bir adım personele verilmiş (uretim_atamalari satırı, ya da eski JSON'da verildiMi / atama).
--           Önce "İş vermeyi iptal et" (196 is_verme_iptal) ile iş geri alınır; sonra üretim silinebilir.
--   ÖNCEDEN iptal edilmiş fiş / hareket (teslim daha önce, AYRI bir işlemde geri alınmış) tek başına silmeyi ENGELLEMEZ (9 Aralık kararı):
--   "Teslimi geri al → İş vermeyi iptal et → Üretimi sil" yolu açıktır; iptal edilmiş fiş Fişler'de iz olarak kalır (fiş silinmez).
--
-- KORUMAYI AŞMA YOK — "BU İŞLEMDE İPTAL EDİLEN" GEÇERLİ SAYILIR: `uretim_sil` (12) silmeden hemen önce, AYNI veritabanı işleminde
-- fis_iptal_toplu ile fişleri iptal ediyor; yalnız "iptal değil" sayılsaydı geçerli teslim bu yoldan silinirdi. Bu yüzden stk_fis /
-- stk_hareket / car_hareket satırı üretime bağlıyken iptal=false → true olduğunda bir AFTER tetikleyici (uretim_iptal_isaretle) satırın
-- kimliğini işleme yerel bir ayara yazar (`uretim.bu_islemde_iptal`, set_config(..., true)); silme denetimi bu listedeki satırları GEÇERLİ
-- sayar. Liste işlem bitince kendiliğinden boşalır; bir SAVEPOINT geri alınırsa o alt işlemde eklenenler de geri alınır (PostgreSQL ayar
-- yığını alt işlemlere duyarlı). Zaman damgası (iptal_zamani = now()) KULLANILMAZ: eşitliğe dayalı ayrım kırılgandır (ör. aynı işlemde
-- önceden yazılmış bir iptal zamanı, saat ayarı); işaret yalnız bu işlemde gerçekten olan geçişi kaydeder.
-- Uygulama bu ayarı DEĞİŞTİREMEZ: PostgREST istemciye SET / set_config vermez (P12 ayrıca ölçer); işaret ancak denetimi SIKILAŞTIRIR —
-- silinmesi ya da hiç yazılmaması yalnız "önceden iptal" ile "bu işlemde iptal"i karıştırırdı, o da tetikleyici kurulu olduğu sürece olmaz.
--
-- DENEME VERİSİ: demo firma sunucusuzdur (yerel veritabanı); bu tetikleyici ona hiç dokunmaz. İstemci demo'da silmeye izin verir.
-- SQL Editor / bakım oturumu (jwt yok) MUAFTIR — mevcut 12 korumalarıyla aynı; gerektiğinde bilerek, elle temizlik yapılabilsin.
-- Çöpten geri yükleme, düzenleme, teslim, iş verme / iptal, fiş işlemleri ETKİLENMEZ (yalnız DELETE).
--
-- EŞZAMANLILIK (claude-199-sunucu.js P8–P11, yerel PG ölçümü):
--   iş verme önce (açık işlem) → silme bekler → KR159 (P8)
--   silme önce (açık işlem) → iş verme (alt_yaz) bekler → FK 23503 ile düşer, sahipsiz atama kalmaz (P9)
--   silme önce (açık işlem) → teslim (fis_kes) bekler → uretim_bag_koru KR010, fiş / stok / cari hareketi kalmaz (P10)
--   teslim önce (açık işlem) → silme bekler → uretim_sil / uretim_plan_geri_al KR010, REST DELETE KR158; teslim yerinde (P11)
--   aynı işlemde iptal + silme (fis_iptal_toplu → DELETE; SAVEPOINT içinde iptal + RELEASE) → KR158; ROLLBACK TO SAVEPOINT → fiş geçerli → KR158 (P13)
--
-- ÖNKOŞUL: 12 (uretim_silme_koru) kurulu. Yoksa hiçbir şey değiştirmeden durur.
-- GERİ AL: 199-uretim-silme-koruma-geri-al.sql (yalnız bu dosyanın tetikleyicilerini ve işlevlerini kaldırır).
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok.
begin;
do $$
begin
  if to_regprocedure('public.uretim_silme_koru()') is null or to_regclass('public.uretim_atamalari') is null then
    raise exception '199: 12 (uretim_silme_koru) ya da uretim_atamalari yok — hiçbir şey değiştirilmedi.';
  end if;
end $$;

-- BU İŞLEMDE İPTAL EDİLENLERİN İŞARETİ. Çağıranın yetkisiyle çalışır (security definer DEĞİL: yalnız işleme yerel bir ayar yazar).
-- Argüman önek: F = stk_fis, S = stk_hareket, C = car_hareket (kimlikler tablolar arasında çakışabilir).
create or replace function public.uretim_iptal_isaretle() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  perform set_config('uretim.bu_islemde_iptal',
    (coalesce(nullif(current_setting('uretim.bu_islemde_iptal', true), ''), '[]')::jsonb || to_jsonb(tg_argv[0] || old.id))::text, true);
  return null;
end $$;
revoke all on function public.uretim_iptal_isaretle() from public, anon, authenticated;
drop trigger if exists uretim_iptal_isaret on public.stk_fis;
create trigger uretim_iptal_isaret after update of iptal on public.stk_fis for each row
  when (old.uretim_id is not null and not old.iptal and new.iptal) execute function public.uretim_iptal_isaretle('F');
drop trigger if exists uretim_iptal_isaret on public.stk_hareket;
create trigger uretim_iptal_isaret after update of iptal on public.stk_hareket for each row
  when (old.uretim_id is not null and not old.iptal and new.iptal) execute function public.uretim_iptal_isaretle('S');
drop trigger if exists uretim_iptal_isaret on public.car_hareket;
create trigger uretim_iptal_isaret after update of iptal on public.car_hareket for each row
  when (old.uretim_id is not null and not old.iptal and new.iptal) execute function public.uretim_iptal_isaretle('C');

create or replace function public.uretim_hareketli_silme_koru() returns trigger
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_teslim text;
  v_is text;
  v_isaret jsonb := coalesce(nullif(current_setting('uretim.bu_islemde_iptal', true), ''), '[]')::jsonb;   -- bu işlemde iptal edilenler
begin
  if auth.jwt() is null then return old; end if;   -- SQL Editor / bakım
  -- KR158: GEÇERLİ fiş / hareket (iptal edilmemiş ya da BU işlemde iptal edilmiş — uretim_sil'in kendi iptali korumayı aşamasın) ya da
  -- tamamlanmış adım / atama / stoğa eklenmiş mamul. Önceden (ayrı işlemde) iptal edilmiş fiş / hareket sayılmaz. İleti kullanıcıya gider:
  -- fiş numaraları (Fişler sekmesinde aranabilir) ve sayılar; satır kimlikleri değil.
  select concat_ws(' · ',
      (select 'fiş ' || string_agg(f.id, ', ' order by f.id) from public.stk_fis f
        where f.uretim_id = old.id and (not f.iptal or v_isaret ? ('F' || f.id))),
      (select count(*) || ' stok hareketi' from public.stk_hareket h
        where h.uretim_id = old.id and (not h.iptal or v_isaret ? ('S' || h.id)) having count(*) > 0),
      (select count(*) || ' cari hareketi' from public.car_hareket c
        where c.uretim_id = old.id and (not c.iptal or v_isaret ? ('C' || c.id)) having count(*) > 0),
      (select count(*) || ' teslim alınmış atama' from public.uretim_atamalari a where a.uretim_id = old.id and coalesce(a.tamamlandi_mi, false) having count(*) > 0),
      (select 'tamamlanmış adım: ' || string_agg(coalesce(e ->> 'proses', '?'), ', ')
         from jsonb_array_elements(case when jsonb_typeof(old.proses_ilerleme) = 'array' then old.proses_ilerleme else '[]'::jsonb end) e
        where coalesce((e ->> 'tamamlandiMi')::boolean, false)
           or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(e -> 'atamalar') = 'array' then e -> 'atamalar' else '[]'::jsonb end) j
                       where coalesce((j ->> 'tamamlandiMi')::boolean, false))),
      case when coalesce(old.stoga_eklendi_mi, false) then 'mamul stoğa eklendi' end)
    into v_teslim;
  v_teslim := nullif(v_teslim, '');
  if v_teslim is not null then
    raise exception 'KR158: Bu üretimin geçerli teslimi var (%) — geçerli teslimi olan üretim silinemez; silmek için önce "Teslimi geri al", sonra açık işleri "İş vermeyi iptal et". Hiçbir kayıt değişmedi', left(v_teslim, 400)
      using errcode = 'KR158';
  end if;
  -- KR159: verilmiş ama teslim alınmamış iş
  select string_agg(distinct x, ', ' order by x) into v_is from (
    select coalesce(a.proses, '?') as x from public.uretim_atamalari a where a.uretim_id = old.id
    union select coalesce(e ->> 'proses', '?')
      from jsonb_array_elements(case when jsonb_typeof(old.proses_ilerleme) = 'array' then old.proses_ilerleme else '[]'::jsonb end) e
     where coalesce((e ->> 'verildiMi')::boolean, false)
        or (jsonb_typeof(e -> 'atamalar') = 'array' and jsonb_array_length(e -> 'atamalar') > 0)
  ) t;
  if v_is is not null then
    raise exception 'KR159: Bu üretimde personele verilmiş iş var (%) — önce "İş vermeyi iptal et" ile işi geri alın, sonra silin. Hiçbir kayıt değişmedi', left(v_is, 300)
      using errcode = 'KR159';
  end if;
  return old;
end $$;
revoke all on function public.uretim_hareketli_silme_koru() from public, anon, authenticated;
-- Ad "a_" ile başlar: BEFORE tetikleyicileri ad sırasıyla çalışır; uretim_silme_koru'nun iz yazmasından ÖNCE reddetsin (ret zaten
-- her şeyi geri alır, sıra yalnız gereksiz işi önler).
drop trigger if exists a_uretim_hareketli_silme_koru on public.uretim;
create trigger a_uretim_hareketli_silme_koru before delete on public.uretim for each row execute function public.uretim_hareketli_silme_koru();
commit;
