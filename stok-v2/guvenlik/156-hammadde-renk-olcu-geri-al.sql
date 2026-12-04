-- 156 GERİ AL — hammadde renk / ölçü kullanımı paketini kaldırır. Herhangi bir kartta alan DOLUYSA reddeder (kullanıcının seçimi
-- kaybolmasın): önce o kartların alanları bilerek boşaltılmalı (ayrı onay). Tetikleyiciler ve işlevler kalkınca bugünkü davranış döner.
begin;
do $$
declare n int;
begin
  -- 162 kuruluyken 156 kaldırılırsa 162'nin hareket koruması (hy_hareket_koru) silinmiş hy_varyant_uygun'u çağırır: her stok hareketi
  -- yazması hata verir; etkinleştirme koruması da düşer. Önce 162 tam kaldırılmalı (162-pasif-varyant-yapi-geri-al.sql, "TAM KALDIRMA").
  if to_regproc('public.hy_pasif_varyant_engeli') is not null or to_regclass('public.hy_paket_kilidi') is not null then
    raise exception '156 geri alma: 162 (pasif varyant) kurulu — önce 162 tam kaldırılmalı (162 geri alma dosyasındaki TAM KALDIRMA); hiçbir şey değişmedi';
  end if;
  if to_regclass('public.urunler') is not null and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'urunler' and column_name = 'renk_kullanimi') then
    select count(*) into n from public.urunler where renk_kullanimi is not null or olcu_kullanimi is not null;
    if n > 0 then
      raise exception '156 geri alma: % kartta renk / ölçü kullanımı belirlenmiş — geri alma bu seçimleri siler; hiçbir şey değişmedi', n;
    end if;
  end if;
end $$;
drop trigger if exists rct_recete_koru_hy on public.urunler;
drop trigger if exists hy_kart_koru on public.urunler;
drop trigger if exists hy_varyant_koru on public.stk_varyant;
drop function if exists public.hy_recete_koru();
drop function if exists public.hy_kart_koru();
drop function if exists public.hy_varyant_koru();
drop function if exists public.hy_kart_kullanilmis(text);
drop function if exists public.hy_kart_kullanim_nedeni(text);
drop function if exists public.hy_surum();
drop function if exists public.hy_kart_kullanim_degistir(text, text, text, text, text);
drop function if exists public.hy_varyant_uygun(text, text, text, text);
alter table public.urunler drop constraint if exists urunler_renk_kullanimi_kontrol;
alter table public.urunler drop constraint if exists urunler_olcu_kullanimi_kontrol;
alter table public.urunler drop column if exists renk_kullanimi;
alter table public.urunler drop column if exists olcu_kullanimi;
commit;
