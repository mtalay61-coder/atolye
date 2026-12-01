-- =====================================================================================================================
--  116-deneme-mamul-stok-hareket-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, düzeltme kaydı oluşturmaz (1 Aralık).
--  Soru: Deneme Ürün · 1009 - Bordo Süet / 40 stoğu (stk_stok) neden −4? Varyant KİMLİKLE seçilir (114 çıktısındaki
--  vry-d173e444c3e24656ba14dd948979fc52); karşılaştırma için aynı ürünün 1068 - Siyah / 40 varyantı (vry-9bd0a1567c584a85ae658f0b2fc10f43) da
--  listelenir. Her hareket: fiş, tür / kaynak, bağlı üretim (takip) ya da sipariş, miktar, satır / fiş iptali ve sebebi, ve yalnız
--  geçerli (iptalsiz) satırların zaman sırasıyla birikimli toplamı. Son satır her varyant için stk_stok ile hesaplanan toplamı yan yana verir.
--  SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with v as (select * from (values ('vry-d173e444c3e24656ba14dd948979fc52', 1), ('vry-9bd0a1567c584a85ae658f0b2fc10f43', 2)) t(id, sira)),
h as (
  select v.sira, h.*, f.tur, f.kaynak as fis_kaynak, f.iptal as fis_iptal, f.iptal_zamani as fis_iptal_zamani, f.iptal_sebebi, f.uretim_id as fis_uretim,
         (not h.iptal and not f.iptal) as gecerli
    from public.stk_hareket h join v on v.id = h.varyant_id join public.stk_fis f on f.id = h.fis_id
),
sonuc as (
  select h.sira * 10 as sira,
         concat_ws(' · ', coalesce(r.ad, 'renksiz') || ' / ' || coalesce(o.ad, 'ölçüsüz'),
                   to_char(h.tarih at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') || ' UTC', 'fiş ' || h.fis_id, 'tür ' || coalesce(h.tur, '?') || ' / ' || coalesce(h.fis_kaynak, '?'),
                   'üretim ' || coalesce((select coalesce(u.takip_kodu, u.siparis_no) from public.uretim u where u.id = coalesce(h.uretim_id, h.fis_uretim)), '-'),
                   'sipariş ' || coalesce(h.siparis_no, '-'), 'miktar ' || h.miktar::text,
                   case when h.gecerli then 'geçerli' else 'İPTAL' || case when h.fis_iptal then ' (fiş ' || coalesce(to_char(h.fis_iptal_zamani at time zone 'UTC', 'HH24:MI'), '?') || ' UTC · ' || coalesce(h.iptal_sebebi, '-') || ')' else ' (satır)' end end,
                   'geçerli birikimli ' || sum(case when h.gecerli then h.miktar else 0 end) over (partition by h.sira order by h.tarih, h.id)::text,
                   'satır ' || h.id) as satir, h.tarih, h.id
    from h join public.stk_varyant vv on vv.id = h.varyant_id left join public.stk_renk r on r.id = vv.renk_id left join public.stk_olcu o on o.id = vv.olcu_id
  union all
  select v.sira * 10 + 9, 'ÖZET · ' || coalesce(s.renk_ad, 'renksiz') || ' / ' || coalesce(s.olcu_ad, 'ölçüsüz') || ' · stk_stok ' || s.miktar::text
         || ' · geçerli hareket toplamı ' || coalesce((select sum(miktar) from h where h.varyant_id = v.id and h.gecerli), 0)::text
         || ' · geçerli satır ' || (select count(*) from h where h.varyant_id = v.id and h.gecerli)
         || ' · iptal satır ' || (select count(*) from h where h.varyant_id = v.id and not h.gecerli), null, null
    from v join public.stk_stok s on s.varyant_id = v.id
)
select sira, satir from sonuc order by sira, tarih, id;
