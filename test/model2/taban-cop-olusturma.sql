-- YEREL TABAN FARKI DÜZELTMESİ (yalnız sınama şablonu; canlıya ait değil). test/ekran/sema-tamamla.sql cop tablosunu `olusturma`
-- sütunsuz kuruyor; depodaki canlı dökümü (test/sb/tohum-veri.sql:66 COPY public.cop (…, olusturma)) bu sütunu taşıyor ve M7-0b1
-- mg__haklari_uygula(true) onu adıyla izinlendiriyor (yoksa bayrak açılamaz: 42703). Tür seçimi timestamptz (dökümde tür satırı yok).
alter table public.cop add column if not exists olusturma timestamptz default now();

-- İKİNCİ FARK (16 Aralık, K12 fikstüründe görüldü): yeniden kurulan tabanda `cop` tablosunda arsiv_silinen tetikleyicisi YOK
-- (silinen-arsiv.sql §5 listesinde 'cop' var; cop sonradan sema-tamamla.sql ile kurulduğu için bağlanmamış). Aynı ifade:
do $$ begin
  if to_regprocedure('public.arsive_kopyala_silinen()') is not null then
    drop trigger if exists arsiv_silinen on public.cop;
    create trigger arsiv_silinen before delete on public.cop for each row execute function public.arsive_kopyala_silinen();
  end if;
end $$;
