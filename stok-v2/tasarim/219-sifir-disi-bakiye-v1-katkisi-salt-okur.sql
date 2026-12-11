-- 219 — SIFIR DIŞI BAKİYELİ VARYANTLAR VE ESKİ v1 KAYITLARININ BUGÜNKÜ STOĞA KATKISI (SALT OKUR), 1. sürüm (11 Aralık).
-- Hiçbir şey yazmaz, düzeltmez, karar vermez; hiçbir işlev çağırmaz (yalnız PostgreSQL'in kendi query_to_xml / xpath / to_regclass'ı).
-- Supabase SQL Editor kuralı: dolar işareti yok. Kişi adı seçilmez (kullanıcı / oluşturan / iptal eden / cari alanları ve hareket
-- açıklaması seçilmez). Ürün / renk / ölçü adı seçilir.
--
-- NEDEN: 218'de stk_stok'ta sıfırdan farklı 4 varyant ve stk_hareket'te 4 geçerli satır çıktı (11 Aralık). Bu sorgu o varyantların
-- bakiyesini satır satır açar ve eski (v1) kayıtların bu bakiyeye NASIL girdiğini gösterir.
--
-- BUGÜNKÜ HESAP (canlıya hizalı yerel kopyadaki görünüm tanımından, tahmin değil):
--   stk_stok.miktar = Σ stk_hareket.miktar, yalnız fişi iptal DEĞİL ve satırı iptal DEĞİL olanlar (varyant başına).
--   varyantlar / stok_hareketleri = stk_stok / stk_hareket üzerinde GÖRÜNÜM (stk_eski_*_g); ayrı veri tutmaz.
-- v1 → v2 GÖÇÜ (stok-v2/stok-v2-goc.sql, stk_gecis):
--   eski stok_hareketleri satırları stk_hareket'e taşındı; fişleri stk_fis'te goc = true (fiş numarası yoksa "ESKI-<hareket>").
--   v1 ekranındaki kayıtlı miktar (varyantlar.miktar) hareket toplamından farklıysa fark TEK bir "GOC-ACILIS-<tarih>" fişiyle
--   (tür Açılış, goc = true, satır kimliği "goc-<varyant>") kapatıldı.
--   v1 tabloları silinmedi, adları eski_varyantlar / eski_stok_hareketleri oldu (stk_geri_don çalışmadıysa yerinde olmalı;
--   yoksa bu sorgu "YOK" yazar, hata vermez).
--
-- SÜTUNLAR: sira · bolum · kod · kimlik · ad · durum · ayrinti · miktar
--   0 BAĞLAM · 1 VARYANT (sıfır dışı bakiye, kaynağa göre ayrışım) · 2 HAREKET (o varyantların bütün satırları, sayılıyor mu)
--   3 ESKİ v1 (eski tablolarda aynı ürünlerin satırları) · 4 GÖÇ GENEL (v1 katkısının bütün stoktaki izi)
with
ayar as (select s.aktif, s.gecis, s.geri_donus, s.fis_aktif from public.stk_ayar s limit 1),
eski as (
  select to_regclass('public.eski_varyantlar') is not null ev_var, to_regclass('public.eski_stok_hareketleri') is not null eh_var
),
h as (
  select x.id, x.fis_id, x.varyant_id, x.urun_id, x.miktar, x.kaynak, x.tarih, coalesce(x.iptal, false) satir_iptal,
         f.id is not null fis_var, coalesce(f.iptal, false) fis_iptal, coalesce(f.goc, false) goc, f.tur, f.kaynak fis_kaynak,
         coalesce(f.id like 'GOC-ACILIS-%', false) goc_fark
    from public.stk_hareket x left join public.stk_fis f on f.id = x.fis_id
),
hs as (select h.*, (h.fis_var and not h.fis_iptal and not h.satir_iptal) sayilir from h),
v as (
  select s.varyant_id, s.urun_id, s.miktar, s.aktif, coalesce(u.ad, s.urun_id) || ' · ' || coalesce(s.renk_ad, '—') || ' · ' || coalesce(s.olcu_ad, '—') ad
    from public.stk_stok s left join public.urunler u on u.id = s.urun_id
   where coalesce(s.miktar, 0) <> 0
),
satir as (
  -- ── 0 BAĞLAM ──
  select 0 sira, 'BAĞLAM' bolum, 'B01' kod, null::text kimlik, 'stok v2 etkin / geçiş zamanı' ad,
         (select case when aktif then 'etkin' else 'ETKİN DEĞİL' end from ayar) durum,
         (select 'geçiş ' || coalesce(to_char(gecis, 'YYYY-MM-DD HH24:MI'), '—') || ' · geri dönüş ' || coalesce(to_char(geri_donus, 'YYYY-MM-DD HH24:MI'), '—')
                 || ' · fiş yolu ' || case when fis_aktif then 'etkin' else 'kapalı' end from ayar) ayrinti,
         null::numeric miktar
  union all select 0, 'BAĞLAM', 'B02', null, 'eski_varyantlar (v1 tablo)',
         case when (select ev_var from eski) then 'VAR' else 'YOK' end,
         case when (select ev_var from eski) then 'satır ' || (xpath('//n/text()', query_to_xml(
             'select count(*)::text n from public.eski_varyantlar', false, true, '')))[1]::text
           || ' · Σ miktar ' || (xpath('//n/text()', query_to_xml(
             'select coalesce(sum(case when jsonb_typeof(to_jsonb(v) -> ''miktar'') = ''number'' then (to_jsonb(v) ->> ''miktar'')::numeric else 0 end), 0)::text n from public.eski_varyantlar v', false, true, '')))[1]::text
           || ' · miktarı 0 olmayan satır ' || (xpath('//n/text()', query_to_xml(
             'select count(*)::text n from public.eski_varyantlar v where jsonb_typeof(to_jsonb(v) -> ''miktar'') = ''number'' and (to_jsonb(v) ->> ''miktar'')::numeric <> 0', false, true, '')))[1]::text
         else 'tablo yok (geri dönüşte ya da sonradan kaldırılmış olabilir)' end,
         null
  union all select 0, 'BAĞLAM', 'B03', null, 'eski_stok_hareketleri (v1 tablo)',
         case when (select eh_var from eski) then 'VAR' else 'YOK' end,
         case when (select eh_var from eski) then 'satır ' || (xpath('//n/text()', query_to_xml(
             'select count(*)::text n from public.eski_stok_hareketleri', false, true, '')))[1]::text
         else 'tablo yok' end,
         null
  union all select 0, 'BAĞLAM', 'B04', null, 'göç fişi (stk_fis.goc)', null,
         'bütün ' || (select count(*) from public.stk_fis where coalesce(goc, false)) || ' · geçerli ' || (select count(*) from public.stk_fis where coalesce(goc, false) and not coalesce(iptal, false))
         || ' · GOC-ACILIS fark fişi ' || (select count(*) from public.stk_fis where id like 'GOC-ACILIS-%'), null
  union all select 0, 'BAĞLAM', 'B05', null, 'stk_hareket satırı: göç / göç farkı / v2', null,
         'göç ' || (select count(*) from hs where goc and not goc_fark) || ' (sayılan ' || (select count(*) from hs where goc and not goc_fark and sayilir) || ')'
         || ' · göç farkı ' || (select count(*) from hs where goc_fark) || ' (sayılan ' || (select count(*) from hs where goc_fark and sayilir) || ')'
         || ' · v2 ' || (select count(*) from hs where not goc) || ' (sayılan ' || (select count(*) from hs where not goc and sayilir) || ')'
         || ' · fişi bulunmayan ' || (select count(*) from hs where not fis_var), null

  -- ── 1 VARYANT: sıfır dışı bakiye ve kaynağa göre ayrışımı ──
  union all
  select 1, 'VARYANT', 'V', v.varyant_id, v.ad, case when v.aktif then 'aktif' else 'pasif' end,
         'göç ' || coalesce((select sum(miktar) from hs where hs.varyant_id = v.varyant_id and sayilir and goc and not goc_fark), 0)
         || ' · göç farkı ' || coalesce((select sum(miktar) from hs where hs.varyant_id = v.varyant_id and sayilir and goc_fark), 0)
         || ' · v2 ' || coalesce((select sum(miktar) from hs where hs.varyant_id = v.varyant_id and sayilir and not goc), 0)
         || ' · sayılan satır ' || (select count(*) from hs where hs.varyant_id = v.varyant_id and sayilir)
         || ' · sayılmayan satır ' || (select count(*) from hs where hs.varyant_id = v.varyant_id and not sayilir),
         v.miktar
    from v

  -- ── 2 HAREKET: bu varyantların bütün satırları ──
  union all
  select 2, 'HAREKET', case when hs.goc_fark then 'H-GÖÇFARK' when hs.goc then 'H-GÖÇ' else 'H-V2' end, hs.id, v.ad,
         case when not hs.fis_var then 'SAYILMAZ: fiş yok' when hs.fis_iptal then 'sayılmaz: fiş iptal' when hs.satir_iptal then 'sayılmaz: satır iptal' else 'SAYILIR' end,
         'fiş ' || coalesce(hs.fis_id, '—') || ' · tür ' || coalesce(hs.tur, '—') || ' · kaynak ' || coalesce(hs.kaynak, hs.fis_kaynak, '—')
         || ' · tarih ' || coalesce(to_char(hs.tarih, 'YYYY-MM-DD HH24:MI'), '—'),
         hs.miktar
    from hs join v on v.varyant_id = hs.varyant_id

  -- ── 3 ESKİ v1: aynı ürünlerin eski tablolardaki satırları (tablo yoksa satır gelmez; B02 / B03 YOK der) ──
  union all
  select 3, 'ESKİ v1 VARYANT', 'E-V', null, u.ad,
         case when (select ev_var from eski) then 'eski_varyantlar' else 'YOK' end,
         case when (select ev_var from eski) then coalesce((xpath('//n/text()', query_to_xml(
             'select string_agg(coalesce(j ->> ''renk'', ''—'') || '' / '' || coalesce(j ->> ''beden'', ''—'') || '' = '' || coalesce(j ->> ''miktar'', ''boş''), '' | '' order by j ->> ''renk'', j ->> ''beden'') n'
             || ' from (select to_jsonb(v) j from public.eski_varyantlar v) x where j ->> ''urun_id'' = ' || quote_literal(u.urun_id)
             || ' and coalesce(j ->> ''miktar'', '''') not in ('''', ''0'')', false, true, '')))[1]::text, 'bu üründe miktarı 0 olmayan satır yok')
         else null end,
         null
    from (select distinct v.urun_id, coalesce(x.ad, v.urun_id) ad from v left join public.urunler x on x.id = v.urun_id) u
  union all
  select 3, 'ESKİ v1 HAREKET', 'E-H', null, u.ad,
         case when (select eh_var from eski) then 'eski_stok_hareketleri' else 'YOK' end,
         case when (select eh_var from eski) then coalesce((xpath('//n/text()', query_to_xml(
             'select (count(*) || '' satır · '' || string_agg(coalesce(j ->> ''renk'', ''—'') || '' / '' || coalesce(j ->> ''beden'', ''—'') || '' '' || coalesce(j ->> ''miktar'', ''boş'') || '' ('' || coalesce(j ->> ''kaynak'', ''—'') || '', fiş '' || coalesce(j ->> ''fis_no'', ''—'') || '')'', '' | '' order by j ->> ''tarih'', j ->> ''id'')) n'
             || ' from (select to_jsonb(h) j from public.eski_stok_hareketleri h) x where j ->> ''urun_id'' = ' || quote_literal(u.urun_id), false, true, '')))[1]::text, '0 satır')
         else null end,
         null
    from (select distinct v.urun_id, coalesce(x.ad, v.urun_id) ad from v left join public.urunler x on x.id = v.urun_id) u

  -- ── 4 GÖÇ GENEL: v1 katkısının bütün stoktaki izi ──
  union all select 4, 'GÖÇ GENEL', 'G01', null, 'sayılan göç satırı olan varyant', null,
         'bugün bakiyesi 0 olan ' || (select count(distinct hs.varyant_id) from hs join public.stk_stok s on s.varyant_id = hs.varyant_id
                                      where hs.goc and hs.sayilir and coalesce(s.miktar, 0) = 0),
         (select count(distinct varyant_id) from hs where goc and sayilir)
  union all select 4, 'GÖÇ GENEL', 'G02', null, 'Σ sayılan göç satırı (fark fişi hariç / dahil)', null,
         'fark fişi dahil ' || coalesce((select sum(miktar) from hs where goc and sayilir), 0),
         (select coalesce(sum(miktar), 0) from hs where goc and not goc_fark and sayilir)
  union all select 4, 'GÖÇ GENEL', 'G03', null, 'Σ sayılan v2 satırı', null, null,
         (select coalesce(sum(miktar), 0) from hs where not goc and sayilir)
  union all select 4, 'GÖÇ GENEL', 'G04', null, 'Σ stk_stok (bütün varyantlar; = G02 dahil + G03 olmalı)', null, null,
         (select coalesce(sum(miktar), 0) from public.stk_stok)
)
select sira, bolum, kod, kimlik, ad, durum, ayrinti, miktar from satir order by sira, case when sira in (0, 4) then kod end, bolum, ad nulls first, kod, kimlik;
