-- M16 TANIMLAR SATIR SİLME HAKKI DARALTMASI (19 Aralık 2026) — YALNIZ YEREL; pilota uygulanmadı.
-- Kullanıcı: "`tanimlar` için doğrudan DELETE, koşullu DELETE ve TRUNCATE yollarını ölç. Normal kullanımda ve bakım engeli sırasında yetkisiz
-- silme mümkün olmasın. Mevcut tetik yeterliyse kanıtla; gereksiz hak varsa daralt."
--
-- ÖLÇÜLEN DURUM (test/temiz-kurulum/k1-tanim-silme.js, M16 öncesi):
--   · authenticated'ın tanimlar üzerinde DELETE hakkı var; satır koruması `tanimlar_kullanici_koruma` (BEFORE DELETE) Yönetici olmayanı 42501
--     ile durduruyor, b3a deyim tetiği ERP listesinde olmayanı durduruyor; anon'un hakkı yok; TRUNCATE yalnız sahipte.
--   · AMA Yönetici oturumu doğrudan API ile tek `tekil` satırını silebiliyor (koşulsuz ya da `?id=eq.tekil`): bütün tanımlar (kullanıcı listesi
--     dahil) gider. İstemcide tanım satırı silen yol YOK (tanımlar TABLO_SEMA'da değil; tanım değişikliği tek satır PATCH; sıfırlama da boş
--     tanımları PATCH'ler) — hak gereksiz. Bakım engeli bu hakkı da kapsamıyordu.
-- NE YAPAR: anon ve authenticated'dan tanimlar üzerinde DELETE, TRUNCATE, REFERENCES, TRIGGER haklarını alır (SEÇİM: istemcinin kullanmadığı
-- tablo düzeyi haklar; okuma / ekleme / güncelleme sütun hakları ve tetikler DEĞİŞMEZ). Tanım öğesi çıkarma (tek satır güncellemesi) M14 kapısı
-- ve b3a2 kuralıyla sürer. Tanımlayıcı haklı sunucu işlevleri etkilenmez (sahip hakkıyla çalışır; tanimlar satırını silen işlev yok — ölçüldü).
-- İdempotent. Geri alma: M16-tanim-silme-hakki-geri-al.sql (DELETE / REFERENCES / TRIGGER'ı authenticated'a geri verir — taban hâli).
-- BAKIM ENGELİ AÇIKKEN DURUR (19 Aralık, sabitleme turu — tam sıra ölçümünde bulundu): engel M16'sız tabanda kurulduysa kaydı
-- (tanimlar, DELETE) satırını taşır; engel kaldırılınca o hak GERİ VERİLİR ve M16 sessizce bozulurdu. Sıra: önce engeli kaldır
-- (M14-bakim-yazma-engeli-kaldir.sql), sonra M16. M16 M14'ten bağımsızdır; bakım sırasında kurulması gerekmez.
do $$
begin
  if to_regclass('public.m14_bakim_engeli') is not null then
    raise exception 'M16: M14 bakım engeli açık (m14_bakim_engeli var) — engel kaldırılınca tanimlar DELETE geri gelir; önce engeli kaldır, DUR'
      using errcode = '55000';
  end if;
  if to_regclass('public.tanimlar') is null then
    raise exception 'M16: public.tanimlar yok' using errcode = '55000';
  end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.tanimlar'::regclass and tgname = 'tanimlar_kullanici_koruma' and not tgisinternal) then
    raise exception 'M16: tanimlar_kullanici_koruma tetiği yok — beklenmeyen taban, DUR' using errcode = '55000';
  end if;
  if exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and prosecdef = false
               and prosrc ~* '(delete\s+from|truncate)\s+(table\s+)?(public\.)?tanimlar\M') then
    raise exception 'M16: tanimlar satırını silen çağıran-haklı işlev var — hak alınırsa kırılır, DUR' using errcode = '55000';
  end if;
end $$;
revoke delete, truncate, references, trigger on public.tanimlar from anon, authenticated;
do $$
begin
  if has_table_privilege('authenticated', 'public.tanimlar', 'DELETE') or has_table_privilege('anon', 'public.tanimlar', 'DELETE')
     or has_table_privilege('authenticated', 'public.tanimlar', 'TRUNCATE') then
    raise exception 'M16: tanimlar DELETE / TRUNCATE hâlâ açık (PUBLIC hakkı?) — incele' using errcode = '55000';
  end if;
end $$;
