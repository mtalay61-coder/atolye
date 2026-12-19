-- M15 GERİ ALMA (19 Aralık 2026) — onaylar / cek_gorselleri RLS'i, politikaları, onay tetiği ve yardımcı işlevler kaldırılır. İdempotent.
-- NOT (sabitleme turu): M15'in eklediği cek_gorselleri.surum sütunu bu dosyada DÜŞÜRÜLMEZ (bilerek — M15 başlığı, ŞEMA EKSİĞİ).
-- Satırlar kalır.
-- DİKKAT: bu dosya M15 öncesi AÇIĞI geri getirir — her oturum açmış kullanıcı herkesin onay isteğini okuyup değiştirebilir (kendi isteğini
-- "Onaylandı" yapabilir), herhangi bir çek görselini kimliğiyle okuyup silebilir. TRUNCATE hakkı da authenticated'a geri verilir (M15 öncesi
-- ACL — pilotta okundu: truncate|cek_gorselleri|authenticated, truncate|onaylar|authenticated). Geri dönüş bakım aracıdır; kullanıcılar
-- dışarıdayken çalıştırılır ve M15 hemen yeniden kurulur. Hakları daha dar bırakmak AYRI karardır (o zaman son satırları çalıştırmayın).

drop trigger if exists m15_onay_koru on public.onaylar;
drop policy if exists m15_onay_oku on public.onaylar;
drop policy if exists m15_onay_ekle on public.onaylar;
drop policy if exists m15_onay_guncelle on public.onaylar;
drop policy if exists m15_onay_sil on public.onaylar;
alter table public.onaylar disable row level security;

drop policy if exists m15_cek_gorsel_oku on public.cek_gorselleri;
drop policy if exists m15_cek_gorsel_ekle on public.cek_gorselleri;
drop policy if exists m15_cek_gorsel_degistir on public.cek_gorselleri;
drop policy if exists m15_cek_gorsel_sil on public.cek_gorselleri;
alter table public.cek_gorselleri disable row level security;

drop function if exists public.m15_onay_koru();
drop function if exists public.m15__onay_gorur(jsonb);
drop function if exists public.m15__onay_yonetici();
drop function if exists public.m15__cek_gorsel_izin(text, text);
drop function if exists public.m15__bakim();

grant truncate on public.onaylar to authenticated;
grant truncate on public.cek_gorselleri to authenticated;
