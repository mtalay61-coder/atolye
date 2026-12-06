-- ZİNCİR DÖRT BÖLÜM SINAMASININ FİKSTÜRÜ (6 Aralık). Şablon: pk174d (R18 + 174 + inc-bot fikstürü) — bu dosya yalnız sınama kopyasına uygulanır.
-- Neden ayrı fikstür: şablondaki SAT-9001 kalemleri 2 + 3 çift, fiyatsız; reçetenin hammaddesi (ekr-bot, bedenli mamul) renksiz — kısmi planlama,
-- kısmi teslim, kısmi sevk ve kısmi tahsilatın hepsini sayıyla ayırt edebilmek için büyük ve fiyatlı kalem, renkli/ölçüsüz tek hammadde, işçilik
-- ücreti ve açılış stoku gerekiyor. Beklenen değerler (elle, reçeteden):
--   SAT-9001  kl-inc-40: 10 çift × 100 TRY (beden 40) · kl-inc-41: 6 çift × 100 TRY (beden 41)
--   Reçete    inc-bot, Tüm Bedenler: çift başı 0,5 metre ZC Deri (Siyah, Standart), proses Üretim
--   İşçilik   Üretim 5 TRY / çift (personel ZC Usta)
--   Stok      ZC Deri açılış 20 metre (Sayım fişi f-zc-acilis); inc-bot 0
-- Sürüm kapısı (min_istemci_surum) kurulu şablonda (pk178) fis_kural_aktif() doğru döner ve doğrudan fiş yazımı kapanır; açılış
-- sayımı fikstürün kendi verisi olduğundan kapı bu oturum için açılır (canlıda bu dosya hiç çalışmaz).
set fis.kapi = 'acik';
update public.siparisler set tip = 'Satış' where id = 'sp-inc-1';
update public.siparis_kalemleri set miktar = 10, fiyat = 100, para_birimi = 'TRY', birim = 'çift' where id = 'kl-inc-40';
update public.siparis_kalemleri set miktar = 6, fiyat = 100, para_birimi = 'TRY', birim = 'çift' where id = 'kl-inc-41';
update public.tanimlar set veri = veri || '{"prosesler":[{"id":"p-uretim","ad":"Üretim","sira":1}]}'::jsonb where id = 'tekil';
insert into public.cariler (id, unvan, tip, ek, bagli_prosesler) values ('zc-usta', 'ZC Usta', 'Personel', '{}'::jsonb, '["Üretim"]'::jsonb);
insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no, alis_fiyati) values ('zc-deri', 'ZC Deri', 'Hammadde', 'Kumaş', 'Standart', 'metre', 990, 40);
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-zc-deri', 'zc-deri', 'r-siyah', null);
begin; -- satırsız fiş denetimi ertelenmiş; fiş ve satırı tek işlemde
insert into public.stk_fis (id, tur, tarih) values ('f-zc-acilis', 'Sayım', now());
insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('h-zc-acilis', 'f-zc-acilis', 'v-zc-deri', 'zc-deri', 20, 'Sayım', now());
commit;
update public.urunler set proses_ucretleri = '{"Üretim":5}'::jsonb, satis_fiyati = 100,
  recete = jsonb_build_array(jsonb_build_object('id', 'rs-zc-1', 'eklemeId', 'e-zc-1', 'hammaddeUrunId', 'zc-deri', 'hammaddeAd', 'ZC Deri',
    'renk', 'Siyah', 'renkId', 'r-siyah', 'beden', 'Standart', 'mamulRenk', '1054 - Siyah/Vizon Yılan', 'mamulRenkId', 'k-1054',
    'mamulBeden', 'Tüm Bedenler', 'miktar', 0.5, 'birim', 'metre', 'proses', 'Üretim')),
  ek = coalesce(ek, '{}'::jsonb) || jsonb_build_object('receteOnay', jsonb_build_object('imza', 'zincir-1', 'onaylayan', 'Fikstür', 'tarih', '2026-12-06T09:00:00Z'))
 where id = 'inc-bot';
