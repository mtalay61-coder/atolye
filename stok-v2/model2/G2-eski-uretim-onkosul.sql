-- G-2 ÖNKOŞUL DENETİMİ (229 G-A4-2; 221 geçiş önkoşulları) — SALT OKUR. Hiçbir şey yazmaz; canlıda da yalnız okur (kullanıcı çalıştırır).
-- Soru: D1'e geçmeden önce kapatılmamış ESKİ üretim var mı? Varsa geçiş "GEÇMEZ": eski üretimler D1'de bitirilmez (yeni geçiş yolu yok;
-- S-3 gevşemez), D0'da kapatılmalıdır. Model 2 kuruluysa aynı kural dönem değişiminde sunucuda da durdurur (M4, M2410).
-- Kural (M4 stk2_a4_acik_eski_uretim_v ile aynı):
--   aşaması 'Tamamlandı' değil (485'te üretimin kapandığı tek değer), YA DA tamamlanmamış eski ataması var.
--   'Planlandı' (hiç işlem görmemiş) eski üretim de sayılır: D1'de yeni modelde başlatılamaz (D1'den önce açılmış) ve eski yolda da
--   bitirilemez — D0'da tamamlanmalı ya da kaldırılmalıdır. Karar kullanıcınındır; sorgu yalnız listeler.
-- Bu dosya model 2 kurulmamış veritabanı içindir (canlı): orada her üretim sürüm 1'dir. Model 2 kurulu yerel kopyada
-- stk2_a4_acik_eski_uretim_v okunur.
-- Kişi / cari adı seçilmez; yalnız üretim kimliği, sipariş no, model, renk, aşama, adet ve açık eski iş SAYISI.
-- Tek sorgu (Supabase düzenleyicisi yalnız son sonucu gösterir): ilk satır özet, sonra üretimler.
with acik as (
  select u.id as uretim_id, u.siparis_no, u.model, u.renk, u.asama, u.adet, coalesce(u.stoga_eklendi_mi, false) as stoga_eklendi_mi,
    (select count(*) from public.uretim_atamalari a where a.uretim_id = u.id and coalesce(a.tamamlandi_mi, false) = false) as acik_eski_is
  from public.uretim u
  where coalesce(u.asama, '') <> 'Tamamlandı'
     or exists (select 1 from public.uretim_atamalari a where a.uretim_id = u.id and coalesce(a.tamamlandi_mi, false) = false)
)
select 0 as sira, 'ÖZET' as bolum, case when count(*) = 0 then 'GEÇER' else 'GEÇMEZ' end as sonuc,
  null::text as uretim_id, null::text as siparis_no, null::text as model, null::text as renk, null::text as asama, null::numeric as adet,
  null::boolean as stoga_eklendi_mi, count(*) as acik_eski_is_veya_uretim_sayisi
from acik
union all
select 1, 'ÜRETİM', concat_ws('; ', case when coalesce(asama, '') <> 'Tamamlandı' then format('aşama «%s»', coalesce(nullif(asama, ''), 'boş')) end,
    case when acik_eski_is > 0 then format('%s tamamlanmamış eski iş', acik_eski_is) end),
  uretim_id, siparis_no, model, renk, asama, adet, stoga_eklendi_mi, acik_eski_is
from acik
order by sira, siparis_no, uretim_id;
