-- TASLAK — UYGULANMADI, CANLIDA ÇALIŞTIRILMAYACAK (9 Aralık). Açı fotoğrafları OKUMA erişimi için öneri B'nin sınanabilir hâli.
-- Karar kullanıcıda (OKUMA-ERISIMI-ONERI.md). Yalnız `okuma-oneri-sinama.sh` yerel kopyada koşar.
-- B: okuma = kullanıcı listesinde olan ve pasif olmayan hesap (rol / modül yetkisi aranmaz — katalog ve ürün kartı bugün istemcide
--    modül yetkisi istemeden her listedeki kullanıcıya açık); giriş sistemi bilerek kapalıysa herkes; Tanımlar satırı yok / bozuksa
--    yalnız jetonsuz (servis) çağrı. `yetki_var_mi` ile aynı e-posta eşleştirmesi (kullaniciAdi → <ad>@atolye.local).
create or replace function public.urg_okuyabilir() returns boolean
language plpgsql stable security definer set search_path = public as $$
declare t jsonb; k jsonb; eposta text; aday text;
begin
  select veri into t from public.tanimlar where id = 'tekil';
  if t is null or jsonb_typeof(t) <> 'object' or jsonb_typeof(t -> 'girisAktifMi') is distinct from 'boolean'
     or jsonb_typeof(t -> 'kullanicilar') is distinct from 'array' then
    return auth.jwt() is null;
  end if;
  if (t ->> 'girisAktifMi')::boolean = false then return true; end if;
  eposta := lower(coalesce(auth.jwt() ->> 'email', ''));
  if eposta = '' then return false; end if;
  for k in select jsonb_array_elements(t -> 'kullanicilar') loop
    aday := lower(coalesce(k ->> 'eposta', ''));
    if aday = '' then
      aday := regexp_replace(lower(translate(coalesce(k ->> 'kullaniciAdi', ''), 'ÇĞIİÖŞÜçğıöşü', 'CGIIOSUcgiosu')), '[^a-z0-9._-]', '', 'g') || '@atolye.local';
    end if;
    if aday = eposta then return not coalesce((k ->> 'pasif')::boolean, false); end if;
  end loop;
  return false;
end $$;
revoke all on function public.urg_okuyabilir() from public, anon;
grant execute on function public.urg_okuyabilir() to authenticated;

drop policy if exists "giris_yapmis_hersey" on public.urun_renk_gorselleri;
-- Okuma: listedeki etkin kullanıcı. Yazma politikaları açık kalır; yazma yetkisi satır kuralında (urg_satir_koru, stok modülü).
create policy "urg_okuma" on public.urun_renk_gorselleri for select to authenticated using (public.urg_okuyabilir());
create policy "urg_ekleme" on public.urun_renk_gorselleri for insert to authenticated with check (true);
create policy "urg_guncelleme" on public.urun_renk_gorselleri for update to authenticated using (true) with check (true);
create policy "urg_silme" on public.urun_renk_gorselleri for delete to authenticated using (true);
