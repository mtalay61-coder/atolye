-- =====================================================================================================================
--  88-canli-renksiz-barkod-etki-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, paket gerektirmez (30 Kasım).
--  Karar (kullanıcı): renksiz varyantın barkodunda renk kodu 0000 olacak. Bugün Tanımlar'da "Standart" adlı gerçek bir renk kaydı varsa
--  (canlı: barkod kodu 21) uygulama renksiz varyantın barkoduna O kaydın kodunu yazıyor (077 `renkKoduBul`). Bu sorgu değişikliğin
--  dokunacağı varyantları sayar ve listeler: eski barkod (… 0021 …) → yeni barkod (… 0000 …). Ölçü kodu Tanımlar'ın beden listesinden
--  adla ve ölçü tipiyle bulunur (uygulamadaki gibi); "Standart" ölçü 00. Stoğu / hareketi olan satır, etiketi basılmış olma olasılığı
--  yüksek olandır. Ürün adları sizin verinizdir; paylaşmadan önce bakın. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with tr as (select x from public.tanimlar t, jsonb_array_elements(case when jsonb_typeof(t.veri -> 'renkler') = 'array' then t.veri -> 'renkler' else '[]'::jsonb end) x),
tb as (select x from public.tanimlar t, jsonb_array_elements(case when jsonb_typeof(t.veri -> 'bedenler') = 'array' then t.veri -> 'bedenler' else '[]'::jsonb end) x),
std as (select x ->> 'id' as id, x ->> 'barkodKodu' as kod from tr where lower(btrim(x ->> 'ad')) = 'standart' order by x ->> 'id' limit 1),
v as (select v.id, u.id as urun_id, u.ad as urun_ad, u.kategori, u.stok_no, coalesce(nullif(btrim(u.olcu_tipi), ''), 'Beden') as tip, o.ad as olcu_ad,
             (select s.miktar from public.stk_stok s where s.varyant_id = v.id) as miktar,
             (select count(*) from public.stk_hareket h where h.varyant_id = v.id and not coalesce(h.iptal, false)) as h_n
        from public.stk_varyant v join public.urunler u on u.id = v.urun_id left join public.stk_olcu o on o.id = v.olcu_id
       where v.renk_id is null and v.aktif),
b as (select v.*,
             case when v.olcu_ad is null or lower(btrim(v.olcu_ad)) in ('standart', '') then coalesce((select x ->> 'barkodKodu' from tb where lower(btrim(x ->> 'ad')) = 'standart' and coalesce(x ->> 'tip', 'Beden') = v.tip limit 1), '0')
                  else (select x ->> 'barkodKodu' from tb where lower(btrim(x ->> 'ad')) = lower(btrim(v.olcu_ad)) and coalesce(x ->> 'tip', 'Beden') = v.tip limit 1) end as bkod
        from v),
c as (select b.*,
             case when b.stok_no is null or (select kod from std) is null or b.bkod is null then null
                  else '90' || lpad(b.stok_no::text, 4, '0') || lpad((select kod from std), 4, '0') || lpad(b.bkod, 2, '0') end as eski,
             case when b.stok_no is null or b.bkod is null then null
                  else '90' || lpad(b.stok_no::text, 4, '0') || '0000' || lpad(b.bkod, 2, '0') end as yeni
        from b)
select '0 · Tanımlar' as bolum, 1 as no, 'Tanımlar''da "Standart" adlı renk kaydı (kimlik · barkod kodu)' as kontrol,
       coalesce((select id || ' · ' || coalesce(kod, 'kodsuz') from std), 'YOK — renksiz barkodu zaten 0000, değişiklik hiçbir barkodu değiştirmez') as durum
union all select '0 · Tanımlar', 2, 'aynı adda ("Standart") renk kaydı sayısı', (select count(*) from tr where lower(btrim(x ->> 'ad')) = 'standart')::text
union all select '1 · sayım', 10, 'renksiz (renk_id boş) etkin varyant / stok numarası olan', (select count(*) from c)::text || ' / ' || (select count(*) from c where stok_no is not null)::text
union all select '1 · sayım', 11, 'barkodu DEĞİŞECEK renksiz varyant (eski ≠ yeni)', (select count(*) from c where eski is not null and eski <> yeni)::text
union all select '1 · sayım', 12, '… bunlardan stoğu olan / iptal edilmemiş hareketi olan (etiket basılmış olabilir)',
       (select count(*) from c where eski is not null and eski <> yeni and coalesce(miktar, 0) <> 0)::text || ' / ' || (select count(*) from c where eski is not null and eski <> yeni and h_n > 0)::text
union all select '1 · sayım', 13, 'ölçü kodu Tanımlar''da bulunamayan renksiz varyant (uygulama bunlara bugün de barkod basamaz)', (select count(*) from c where stok_no is not null and bkod is null)::text
union all select '2 · liste', 100 + (row_number() over (order by (coalesce(miktar, 0) <> 0 or h_n > 0) desc, urun_ad, olcu_ad))::int,
       coalesce(urun_ad, urun_id) || ' (' || coalesce(kategori, '-') || ', stok no ' || stok_no || ')' || coalesce(' · ölçü ' || olcu_ad, ''),
       eski || ' → ' || yeni || ' · stok ' || coalesce(miktar::text, '0') || ' · hareket ' || h_n
  from c where eski is not null and eski <> yeni
order by 2;
