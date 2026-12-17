-- M7b2b GERİ ALMA — satinalma_planla işlevini kaldırır, M7b2 yazma kapısını M7b3 hâline döndürür (yalnız yerel). İdempotent.
-- Veri değiştirmez: bu işlevle açılmış alış siparişleri / bölünmüş kalemler ve pln_istek kayıtları olduğu gibi kalır (olağan kayıtlardır).
-- `pln_istek.kullanici` sütunu (B-1c) KALIR: kayıtlı istek sahipliğidir; 174 işlevleri onu okumaz / yazmaz (boş kalır), etkisizdir.
-- Geri alındıktan sonra istemci (bulut açıkken) satın alma planlamasını YAPMAZ, açık nedenle durur (paket yok iletisi) — eski parçalı yola
-- dönülmez (kullanıcı kararı, 6 Aralık: "Gerekli sunucu paketi yoksa işlem açık nedenle dursun; sessizce eski parçalı yola dönmesin.").
drop function if exists public.satinalma_planla(jsonb);

create or replace function public.mg__siparis_yazma_denetlenir()
returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_ctx text;
begin
  if not public.mg__siparis_bayrak() or auth.jwt() is null then return false; end if;
  get diagnostics v_ctx = pg_context;
  return v_ctx !~ 'function (public\.)?(uretim_planla|teklif_siparise_cevir)\(jsonb\)';
end $$;
revoke all on function public.mg__siparis_yazma_denetlenir() from public, anon, authenticated;

do $$
begin
  if md5(pg_get_functiondef('public.mg__siparis_yazma_denetlenir()'::regprocedure)) <> '879a6207b663128f92fb7d1b85b5b21d' then
    raise exception 'M7b2b geri alma: yazma kapısı M7b3 hâline dönmedi (md5 farklı).' using errcode = '55000';
  end if;
end $$;
