-- =====================================================================================================================
--  eski-faturalar-yazma-kapat.sql — E-7 / 5-K1 açığı: ESKİ FATURA TABLOSU UYGULAMA ROLLERİNE YAZMAYA KAPALI (17 Aralık; YALNIZ YEREL —
--  temiz kurulum zinciri, kur.sh §4f. Canlıya / yayına kurulmadı.)
--  Geri alma: eski-faturalar-yazma-kapat-geri-al.sql.
-- =====================================================================================================================
--  KARAR (kullanıcı, 17 Aralık): "eski_faturalar için uygulama rollerinin ekleme, güncelleme ve silme haklarını kapat. Tabloyu veya veriyi
--  silme; gerekli yönetim erişimini koru."
--  SORUN (s3-yazicilar.js K BİLGİ satırı, ölçüldü): Liste v2 geçişi (13-liste-goc) `faturalar`'ı `eski_faturalar` adıyla saklar; temiz kurulumda
--  bu tablo eski kurulumdan kalan hakları taşıyordu — authenticated: INSERT / UPDATE / DELETE (+ SELECT / REFERENCES / TRIGGER), politika
--  `giris_yapmis_hersey` (USING true / WITH CHECK true), tek yazma kapısı `stk_istemci_koru` (yalnız sürüm). Yani doğru sürümü gönderen her
--  oturumlu kullanıcı fatura arşivine doğrudan REST ile yazabiliyordu; fatura gizliliği (7b-3) ve yetki denetimi bu yolda yok.
--  İstemci bu tabloyu KULLANMIyor: "faturalar" anahtarı `lst_kayit`'e gider (src/038 LISTE_V2_TABLOLARI → lst_yaz; okuma lst_belge /
--  teklif_oku — 7b-3 kapsamı). Bu yüzden kapatma uygulama yolunu değiştirmez (eski-faturalar.js ölçer).
--  NE YAPAR: authenticated / anon / PUBLIC'ten INSERT, UPDATE, DELETE (TRUNCATE de — hiçbirinde yok ama açıkça) geri alınır.
--  DOKUNMAZ: tablo, satırlar, politika, tetikleyiciler; SELECT (arşiv okuması — mevcut davranış; okuma kapsamı bu adımın konusu değil);
--  sahibin (postgres — SQL Editor / yönetim) tüm hakları; service_role'ün hakları (bugün bu tabloda hiç yok — yeni hak verilmez).
--  KAPSAM DIŞI (bilerek, karar yok): öteki eski_* arşiv tabloları (eski_teklifler, eski_koliler … — temiz kurulumda aynı durumdalar; ölçüm
--  eski-faturalar.js BİLGİ satırında), REFERENCES / TRIGGER hakları (istenen üç hak dışında).
--  İdempotent: ikinci çalıştırma aynı sonucu verir. Tek işlem: tablo yoksa DURUR, hiçbir şey değişmez.
-- =====================================================================================================================
begin;

do $$
begin
  if to_regclass('public.eski_faturalar') is null then
    raise exception 'DUR: public.eski_faturalar yok (Liste v2 geçişi yapılmamış ya da tablo başka adda) — hiçbir şey değişmedi';
  end if;
end $$;

revoke insert, update, delete, truncate on public.eski_faturalar from authenticated, anon, public;

do $$
begin
  if has_table_privilege('authenticated', 'public.eski_faturalar', 'insert')
     or has_table_privilege('authenticated', 'public.eski_faturalar', 'update')
     or has_table_privilege('authenticated', 'public.eski_faturalar', 'delete')
     or has_table_privilege('anon', 'public.eski_faturalar', 'insert')
     or has_table_privilege('anon', 'public.eski_faturalar', 'update')
     or has_table_privilege('anon', 'public.eski_faturalar', 'delete') then
    raise exception 'DUR: eski_faturalar yazma hakkı hâlâ açık (rol üyeliğinden mi geliyor?) — işlem geri alındı';
  end if;
end $$;

commit;
