-- 199 ÜRETİM SİLME KORUMASI — UYGULA (9 Aralık; kullanıcı kararı, DEVAM-NOTU "ÜRETİM SİLME KORUMASI — KARARLAR"). YAZAR; veriye dokunmaz.
--
-- NEDEN: Kullanıcı: "hareketi olan üretimin kolay silinmemesi lazım; yapılan üretim geri alınamaz, sadece deneme verisinde silmek doğru;
-- yanlışlıkla tıklama ya da yanlış personele verme durumunda başlamamış üretim adımı geri alınabilir." Bugün `uretim_sil` (12) silme
-- yetkisi olan herkese — Yönetici her zaman — teslimli bir üretimi tek onayla sildiriyor: fişleri iptal ediyor, sonra üretimi siliyor.
-- Mevcut `uretim_silme_koru` (KR010) yalnız GEÇERLİ hareket kaldıysa durduruyor; `uretim_sil` fişleri AYNI işlemde önce iptal ettiği için
-- o koruma bu yolu durdurmaz (tasarımı gereği: "yarım silme" kalmasın diye yazılmıştı, "silinmesin" diye değil).
--
-- KURAL (kullanıcının seçtiği: "Hiç iş verilmemişse"): gerçek firmada bir üretim YALNIZ hiç iş verilmemişse ve hiç fişi/hareketi yoksa
-- silinir — Yönetici dahil, hangi yoldan gelirse gelsin (uretim_sil, uretim_plan_geri_al, eski istemcinin REST DELETE'i).
--   KR158 — teslim / fiş geçmişi: bu üretime bağlı stok fişi, stok hareketi ya da cari hareketi VAR (bugün iptal edilmiş olsa da — KARARLA FARKLI, aşağıda), ya da
--           bir adım / atama tamamlanmış, ya da mamul stoğa eklenmiş. Yapılmış üretim silinmez; teslim yanlışsa "Teslimi geri al"
--           (onaylı, fiş iptal yetkisiyle) ile düzeltilir, üretim kaydı kalır.
--   KR159 — verilmiş iş: teslim yok ama bir adım personele verilmiş (uretim_atamalari satırı, ya da eski JSON'da verildiMi / atama).
--           Önce "İş vermeyi iptal et" (196 is_verme_iptal) ile iş geri alınır; sonra üretim silinebilir.
-- !! KURULMADAN ÖNCE DÜZELTİLMELİ — KULLANICI KARARIYLA FARK (9 Aralık): "İptal edilmiş fişin geçmişte bulunması tek başına silmeyi
-- engellemesin. Ancak silme işlemi teslim fişlerini kendiliğinden iptal ederek bu korumayı aşamasın." Bu dosya bugün ÖNCEDEN iptal
-- edilmiş fiş / stok / cari hareketini de sayıyor (KR158) — karar bunu istemiyor. Doğrusu: yalnız geçerli kayıtlar + BU işlemde iptal
-- edilenler (`iptal_zamani = now()`; `uretim_sil` fişleri silmeden hemen önce kendisi iptal ettiği için bunlar sayılmalı).
-- Ayrıntı ve fark tablosu: 199-URETIM-SILME-KORUMA.md "KARAR (9 Aralık)". Düzeltme ayrı onayla yapılacak.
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
--
-- ÖNKOŞUL: 12 (uretim_silme_koru) kurulu. Yoksa hiçbir şey değiştirmeden durur.
-- GERİ AL: 199-uretim-silme-koruma-geri-al.sql (yalnız bu tetikleyiciyi ve işlevi kaldırır).
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok.
begin;
do $$
begin
  if to_regprocedure('public.uretim_silme_koru()') is null or to_regclass('public.uretim_atamalari') is null then
    raise exception '199: 12 (uretim_silme_koru) ya da uretim_atamalari yok — hiçbir şey değiştirilmedi.';
  end if;
end $$;

create or replace function public.uretim_hareketli_silme_koru() returns trigger
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_teslim text;
  v_is text;
begin
  if auth.jwt() is null then return old; end if;   -- SQL Editor / bakım
  -- KR158: fiş / hareket izi (iptal edilmiş dahil) ya da tamamlanmış adım / atama / stoğa eklenmiş mamul. İleti kullanıcıya gider:
  -- fiş numaraları (Fişler sekmesinde aranabilir) ve sayılar; satır kimlikleri değil. "(iptal)" yalnız ÖNCEDEN iptal edilmiş fişte:
  -- uretim_sil fişleri bu işlemde iptal etmiş olabilir (iptal_zamani = now(), işlem başı) — ret onu da geri alacağı için gösterilmez.
  select concat_ws(' · ',
      (select 'fiş ' || string_agg(f.id || case when f.iptal and f.iptal_zamani is distinct from now() then ' (iptal)' else '' end, ', ' order by f.id) from public.stk_fis f where f.uretim_id = old.id),
      (select count(*) || ' stok hareketi' from public.stk_hareket h where h.uretim_id = old.id having count(*) > 0),
      (select count(*) || ' cari hareketi' from public.car_hareket c where c.uretim_id = old.id having count(*) > 0),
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
    raise exception 'KR158: Bu üretim yapılmış (%) — teslim / fiş geçmişi olan üretim silinemez; teslim yanlışsa "Teslimi geri al" ile düzeltin. Hiçbir kayıt değişmedi', left(v_teslim, 400)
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
