-- PLAN KAYDI SINAMALARININ FİKSTÜRÜ (6 Aralık, kapanış 4). Şablon: b17_156_r18 + 174-plan-kaydi-uygula.sql + bu dosya = pk174.
-- Neden: 174'ün sunucu doğrulamaları (KR142 reçete onayı, KR143 rezervasyon) reçetesiz ürüne planlama yaptırmaz. Şablondaki SAT-9001'in ürünü
-- inc-bot'a tek satırlık reçete (Tüm Bedenler, çift başı 0,5 Adet ekr-bot — sınamaların önceki yükündeki rezervasyonla aynı miktar) ve onay
-- verilir. Onay SQL'den yazılır (yönetici yolu); damgayı (sunucuOzet) 174'ün tetikleyicisi ekler.
update public.urunler set recete = jsonb_build_array(jsonb_build_object(
    'id', 'rs-inc-1', 'hammaddeUrunId', 'ekr-bot', 'hammaddeAd', 'Ekran Bot', 'mamulRenk', '1054 - Siyah/Vizon Yılan',
    'mamulBeden', 'Tüm Bedenler', 'miktar', 0.5, 'birim', 'Adet', 'proses', 'Üretim')),
  ek = coalesce(ek, '{}'::jsonb) || jsonb_build_object('receteOnay', jsonb_build_object('imza', 'fikstur-1', 'onaylayan', 'Fikstür', 'tarih', '2026-12-06T09:00:00Z'))
 where id = 'inc-bot';
