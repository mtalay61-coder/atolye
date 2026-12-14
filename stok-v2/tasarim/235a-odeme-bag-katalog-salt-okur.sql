-- 235a — Ödeme ↔ borç/hakediş bağı: CANLI katalog için SALT OKUR tarama (yalnız şema ve işlev adları/gövdeleri; VERİ OKUMAZ).
-- Kullanıcı elle çalıştırır (Supabase SQL düzenleyicisi). Claude çalıştırmaz. Hiçbir şey yazmaz; begin read only ile sarılıdır.
-- Amaç: yerel, canlıya hizalı şablonda bulunan sonucun ("kimlikli bağ yok, cari bakiye esaslı") canlıda da geçerli olduğunu doğrulamak.
begin transaction read only;

-- 1) car_hareket / stk_fis / hesap_hareketleri sütunları: bir ödemeyi borca bağlayan sütun var mı?
select table_name, column_name, data_type
  from information_schema.columns
 where table_schema = 'public' and table_name in ('car_hareket', 'stk_fis', 'hesap_hareketleri', 'cekler', 'fis_cek_iz')
 order by table_name, ordinal_position;

-- 2) Adında ödeme / mahsup / kapama geçen tablo ya da görünüm var mı?
select table_name, table_type
  from information_schema.tables
 where table_schema = 'public' and table_name ~* '(odeme|mahsup|kapama|kapat|eslestir|virman|tahsil)'
 order by 1;

-- 3) Gövdesinde bu desenler geçen işlevler (yalnız ad; gövde dökülmez).
select p.proname
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.prosrc ~* '(mahsup|kapama|kapatma|eşleştir|eslestir|bagli_fis|muhasebe_bag_id|virman)'
 order by 1;

rollback;
-- Yerel şablondaki beklenen: (1) bağ sütunu yok — yalnız stk_fis.bagli_fis (aynı işlem fiş çifti) ve hesap_hareketleri.muhasebe_bag_id;
-- (2) boş ya da cari dışı; (3) fis_baslik_koru, fis_iptal, fis_iptal_rez, fis_iptal_toplu, fis_kes, uretim_sil, hy_kart_kullanim_nedeni,
-- rct_teslim_fis_denetle, rct_varyant_coz (+ model 2 işlevleri canlıda yoksa onlar görünmez). Farklı çıkan her ad ayrıca okunur.
