-- =====================================================================================================================
--  TEMEL ŞEMA — KAYNAKLI TÜR / KISIT HİZALAMASI (17 Aralık 2026; 241 §10.3 A-1, görev 19) — YALNIZ temiz kurulum zinciri (kur.sh)
-- =====================================================================================================================
--  NEDEN: zincirin temel tabloları `stok-v2/test/eski-tablolar.sql` + `test/ekran/sema-tamamla.sql` ile kurulur; ikincisinde
--  sütun türleri istemci şemasından TAHMİN edilmiştir (sayı → numeric, nesne → jsonb, gerisi text). Depoda bu sütunlardan bazılarını
--  canlıya EKLEYEN dosyalar var (kökteki `*.sql`; DEVAM-NOTU'nda "SQL Editor'de çalıştırılmalı" diye kayıtlı). O dosyalar
--  `add column if not exists` kullandığı için tahmin edilmiş sütun önce kurulunca türü DÜZELTMEZLER — bu dosya o farkı kapatır.
--
--  ÖLÇÜM (yerel araç: zincirdeki her public sütun ↔ test dışı SQL kaynaklarının create table / add column bildirimi):
--   1289 sütun: 1102 kaynakla aynı · 184 kaynaksız (ilk DDL'i depoda yok — A-1 açık) · 3 tür farkı (aşağıda).
--   Kaynak dosyalarındaki indekslerden zincirde olmayan: `cariler_kod_tekil`, `urunler_stok_no_tekil` (+ site portal, K-T5 dışarıda).
--
--  YAPILAN (her satırın kaynağı yanında): tür farkını kaynak türüne çevir; kaynakta yazan varsayılan / NOT NULL'u ver. İndeksler bu
--  dosyada DEĞİL: kaynak dosyalar (cari-kodu.sql, barkod-semasi.sql …) bu dosyadan sonra OLDUĞU GİBİ çalıştırılır (kur.sh).
--  Tablolar bu adımda boştur (temiz kurulum; `using` dönüşümü yalnız biçim içindir). Dolu bir tabanda ÇALIŞTIRILMAZ.
--
--  KAYNAKSIZ 184 sütun bu dosyayla KESİNLEŞMEZ: türleri tahmin olarak kalır. Kesinleşmesi canlıdan salt okur şema çıktısıyla olur
--  (241 A-1 seçenek a / b — kullanıcı çalıştırır; karar uygulama planında).
-- =====================================================================================================================
do $$
declare t text;
begin
  foreach t in array array['urunler', 'cariler', 'teklifler', 'faturalar', 'koliler', 'gorevler', 'modeller', 'fis_defteri', 'mesajlar'] loop
    if to_regclass('public.' || t) is not null then
      execute format('select 1 from public.%I limit 1', t);
      if found then raise exception 'sema-kaynak-hizala: % dolu — bu dosya yalnız boş temiz kurulum tabanında çalışır', t; end if;
    end if;
  end loop;
end $$;

-- Tür farkları (zincirde text idi):
alter table public.cariler alter column kod type integer using kod::integer;                   -- cari-kodu.sql:12
alter table public.urunler alter column sezon_yili type integer using sezon_yili::integer;     -- sezon-yili.sql:13
alter table public.urunler alter column stok_no type integer using stok_no::integer;           -- barkod-semasi.sql:13

-- Varsayılan / NOT NULL (kaynakta yazılı, zincirde yoktu):
alter table public.urunler alter column satis_para_birimi set default '₺';                      -- satis-para-birimi.sql:14
alter table public.urunler alter column recete_gerceklesme set default '{}'::jsonb;              -- recete-gerceklesme.sql:17
alter table public.urunler alter column harici_barkodlar set default '[]'::jsonb;                -- harici-barkod.sql:10
alter table public.urunler alter column harici_barkodlar set not null;                           -- harici-barkod.sql:10

-- Eski liste tabloları (geçişte `eski_*` adını alır, salt okunur arşiv; temiz kurulumda boş): kaynaktaki `veri` kısıtı.
alter table public.teklifler   alter column veri set default '[]'::jsonb, alter column veri set not null;   -- teklifler.sql:28
alter table public.faturalar   alter column veri set default '[]'::jsonb, alter column veri set not null;   -- faturalar.sql:29
alter table public.koliler     alter column veri set default '{}'::jsonb, alter column veri set not null;   -- koli.sql:24
alter table public.gorevler    alter column veri set default '[]'::jsonb, alter column veri set not null;   -- gorevler.sql:27
alter table public.mesajlar    alter column veri set default '[]'::jsonb, alter column veri set not null;   -- gorevler.sql:45
alter table public.fis_defteri alter column veri set default '[]'::jsonb, alter column veri set not null;   -- gorevler.sql:83
alter table public.modeller    alter column veri set default '[]'::jsonb, alter column veri set not null;   -- gorevler.sql:104
