-- ŞEMA HİZALAMA: canlıda "eski elle kurulum" olan sürüm tetikleyicisi (depoda kaynağı yok; hazirla.sh yalnız boş taklit kurar).
-- GÖVDE DOĞRULANMIŞ: canlı envanterindeki md5(prosrc) b390a9be4ab76b930bc037d10e2b31b8 (t24/sonuc-faz04-envanter-canli-2026-11-20.txt)
-- aşağıdaki gövdenin md5'iyle birebir. search_path ve tetikleyiciler (BEFORE UPDATE, satır) aynı envanterden; cekler / hesaplar
-- yerel tabanda yok. tanimlar.surum sütun türü envanterde yok — SEÇİM: projedeki öteki surum sütunlarıyla aynı (integer default 1).
alter table public.tanimlar add column if not exists surum integer default 1;
alter table public.urunler add column if not exists surum integer default 1;
alter table public.cariler add column if not exists surum integer default 1;
create or replace function public.surum_arttir() returns trigger language plpgsql set search_path = public, extensions, pg_temp
as $$begin new.surum := coalesce(old.surum, 0) + 1; return new; end;$$;
do $$ declare t text; begin
  foreach t in array array['cariler', 'siparisler', 'tanimlar', 'uretim', 'urunler'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_surum', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.surum_arttir()', t || '_surum', t);
  end loop;
  if (select md5(prosrc) from pg_proc where oid = 'public.surum_arttir()'::regprocedure) <> 'b390a9be4ab76b930bc037d10e2b31b8' then
    raise exception 'surum_arttir gövdesi canlı envanteriyle aynı değil';
  end if;
end $$;
