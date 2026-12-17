-- M11 GERİ ALMA — 7a ücret / maaş gizliliği. YALNIZ YEREL. Değerler ayrı tablodan `tanimlar` satırına GERİ KONUR (veri kaybı yok), sonra
-- tetikleyiciler / işlevler / tablo kaldırılır; tanimlar_oku, mg_urun_maskele, arsiv_oku, cop_oku M11 öncesi tanımlarına döner.
-- Maaş fişleri (stk_fis / car_hareket) DOKUNULMAZ; yalnız ay anahtarı benzersizlik dizini kalkar. Tek işlem; tekrar çalıştırılabilir.
begin;

-- 1. Değerleri satıra geri koy (ayırma tetikleyicisi önce kalkar; görüntü kopyası alınmaz).
drop trigger if exists a1_m11_ucret_ayir on public.tanimlar;
alter table public.tanimlar disable trigger arsiv_goruntu;
do $$ begin
  if to_regclass('public.tnm_ucret_gizli') is not null and to_regprocedure('public.m11_tanim_ucret_koy(jsonb)') is not null then
    update public.tanimlar set veri = public.m11_tanim_ucret_koy(veri) where id = 'tekil';
  end if;
end $$;
alter table public.tanimlar enable trigger arsiv_goruntu;

-- 2. Tetikleyiciler, dizin
drop trigger if exists a00_m11_urun_ucret_koru on public.urunler;
drop trigger if exists a00_m11_maas_fis_koru on public.stk_fis;
drop index if exists public.stk_fis_m11_maas_anahtari;

-- 3. Sarılan okumalar eski adlarına
drop function if exists public.arsiv_oku(text, integer);
drop function if exists public.cop_oku();
do $$ begin
  if to_regprocedure('public.arsiv_oku__m11(text, integer)') is not null then alter function public.arsiv_oku__m11(text, integer) rename to arsiv_oku; end if;
  if to_regprocedure('public.cop_oku__m11()') is not null then alter function public.cop_oku__m11() rename to cop_oku; end if;
end $$;
-- Yetki dizisi sırası M11 öncesiyle aynı olsun (authenticated, sonra service_role) — şema karşılaştırması (m11-geri-al.sh G-2) birebir.
revoke all on function public.arsiv_oku(text, integer) from public, anon, authenticated, service_role;
grant execute on function public.arsiv_oku(text, integer) to authenticated;
grant execute on function public.arsiv_oku(text, integer) to service_role;
-- Yetki dizisi sırası M11 öncesiyle aynı olsun (authenticated, sonra service_role) — şema karşılaştırması (m11-geri-al.sh G-2) birebir.
revoke all on function public.cop_oku() from public, anon, authenticated, service_role;
grant execute on function public.cop_oku() to authenticated;
grant execute on function public.cop_oku() to service_role;

-- 3b. veri_sifirla sarmalayıcısı kalkar; E1 ücret önerisinin tanimlar okuması M4 metnine döner (m11_tanim_ucret_koy kalkmadan ÖNCE).
do $$ begin
  if to_regprocedure('public.veri_sifirla__m11(text, text[])') is not null then
    drop function if exists public.veri_sifirla(text, text[]);
    alter function public.veri_sifirla__m11(text, text[]) rename to veri_sifirla;
  end if;
end $$;
revoke all on function public.veri_sifirla(text, text[]) from public, anon, authenticated;
do $$
declare d text; eski text := '(select veri from public.tanimlar where id = ''tekil'')';
        yeni text := '(select public.m11_tanim_ucret_koy(veri) from public.tanimlar where id = ''tekil'')';
begin
  d := pg_get_functiondef('public.stk2_a4_ucret_onerileri()'::regprocedure);
  if position(yeni in d) > 0 then execute replace(d, yeni, eski); end if;
end $$;

-- 4. M11 öncesi tanımlar (M7b4 tanimlar_oku, M7-0b1 mg_urun_maskele — IMMUTABLE)
CREATE OR REPLACE FUNCTION public.tanimlar_oku()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then
    raise exception 'Tanımlar yalnız oturumla okunur' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'surum', t.surum,
           'veri', case when jsonb_typeof(t.veri) = 'object' and t.veri ? 'kullanicilar'
                        then jsonb_set(t.veri, '{kullanicilar}', public.iz__kullanicilar_maskele(t.veri -> 'kullanicilar')) else t.veri end) order by t.id)
           from public.tanimlar t), '[]'::jsonb);
end $function$

;
CREATE OR REPLACE FUNCTION public.mg_urun_maskele(r jsonb, p_alis boolean, p_satis boolean, p_bicim text)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
declare
  ka text := case when p_bicim = 'satir' then 'alis_fiyati' else 'alisFiyati' end;
  ks text := case when p_bicim = 'satir' then 'satis_fiyati' else 'satisFiyati' end;
  kk text := case when p_bicim = 'satir' then 'fiyat_kurallari' else 'fiyatKurallari' end;
  g jsonb := '[]'::jsonb;
  ek jsonb;
  ef jsonb;
  k text;
begin
  if r is null or jsonb_typeof(r) <> 'object' or (p_alis and p_satis) then return r; end if;
  if not p_alis then r := r - ka; g := g || to_jsonb('alis_fiyati'::text); end if;
  if not p_satis then r := r - ks; g := g || to_jsonb('satis_fiyati'::text); end if;
  if not p_alis and not p_satis then
    r := r - kk; g := g || to_jsonb('fiyat_kurallari'::text);
  elsif r ? kk then
    r := jsonb_set(r, array[kk], public.mg_tip_suz(r -> kk, p_alis));
    g := g || to_jsonb(case when p_alis then 'fiyat_kurallari[Satış]' else 'fiyat_kurallari[Alış]' end);
  end if;
  -- `ek` içindeki tipli fiyat dizileri: ekFiyatlar (ek fiyat rozetleri) ve fiyatGecmisi (fiyat değişiklik günlüğü: eskiFiyat / yeniFiyat).
  -- İkisi de öğe başına `tip` taşır ('Alış' / 'Satış'; boş = Satış). Aynı kural: görmeyen tipin öğeleri çıkar, işaret eklenir.
  if p_bicim = 'satir' then ek := r -> 'ek'; else ek := r; end if;
  foreach k in array public.mg__ek_fiyat_dizileri() loop
    if jsonb_typeof(ek) = 'object' and ek ? k then
      if not p_alis and not p_satis then
        ek := ek - k; g := g || to_jsonb('ek.' || k);
      else
        ef := public.mg_tip_suz(ek -> k, p_alis);
        ek := jsonb_set(ek, array[k], ef);
        g := g || to_jsonb('ek.' || k || case when p_alis then '[Satış]' else '[Alış]' end);
      end if;
    elsif not p_alis and not p_satis then
      -- anahtar yoksa da işaretlenir: "yok" ile "gizli" ayrılamasın diye (yetkisiz oturum dizinin varlığını da öğrenmez).
      g := g || to_jsonb('ek.' || k);
    end if;
  end loop;
  if jsonb_typeof(ek) = 'object' then
    if p_bicim = 'satir' then r := jsonb_set(r, '{ek}', ek); else r := ek; end if;
  end if;
  return r || jsonb_build_object(case when p_bicim = 'satir' then 'gizli_alanlar' else 'gizliAlanlar' end, g);
end $function$

;

-- 5. M11 işlevleri ve tablo
drop function if exists public.maas_tahakkuk_kes(jsonb);
drop function if exists public.maas_tahakkuk_durumu(text);
drop function if exists public.m11_maas_fis_koru();
drop function if exists public.m11_maas_yazilmis(text);
drop function if exists public.m11_maas_anahtari(text, text);
drop function if exists public.m11_urun_ucret_koru();
drop function if exists public.m11_arsiv_satir_gizle(jsonb);
drop function if exists public.m11_tanim_oge_gizle(text, jsonb);
drop function if exists public.m11_tanim_ucret_koy(jsonb);
drop function if exists public.m11_tanim_gizle(jsonb);
drop function if exists public.m11_tanim_ucret_ayir();
drop function if exists public.m11__liste_ayir(jsonb, text, text, text, boolean, text);
drop function if exists public.m11__isle(text, text, text, jsonb, boolean, text);
drop function if exists public.m11__esit(jsonb, jsonb);
drop function if exists public.m11__bos(jsonb);
drop function if exists public.m11__sayi(jsonb);
drop function if exists public.m11_ucret_gorur_bellek();
drop function if exists public.m11_ucret_yazabilir();
drop function if exists public.m11_ucret_gorur();
drop table if exists public.tnm_ucret_gizli;

commit;
