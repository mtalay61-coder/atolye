-- =====================================================================================================================
--  CANLI TEMEL ŞEMA TÜRLERİ — SALT OKUR (17 Aralık 2026; 241 A-1, görev 19). HİÇBİR ŞEY YAZMAZ, DEĞİŞTİRMEZ.
-- =====================================================================================================================
--  NEDEN: temiz kurulum zincirindeki 184 temel sütunun (cariler, siparisler, siparis_kalemleri, urunler, uretim, uretim_atamalari,
--  stok_rezervasyonlari, cop, onaylar, gunluk, tanimlar ve geçişin `eski_*` arşivleri) ilk DDL'i depoda yok; türleri istemci şemasından
--  tahmin edildi (`test/temiz-kurulum/cikti/sema-kaynak.txt`, KAYNAKSIZ listesi). Kesinleşmeleri için canlının gerçek türü gerekir.
--  Bu sorgu canlıdaki hâli tek tablo olarak verir; çıktı (CSV) yerelde zincirle karşılaştırılır. Kaynak seçimi (241 A-1 a / b / c)
--  uygulama planının kararıdır; bu dosya o kararı vermez, yalnız ölçüm sağlar.
--
--  KİM ÇALIŞTIRIR: kullanıcı, Supabase > SQL Editor (Claude canlıya bağlanmaz). Çıktıda iş verisi YOK: yalnız tablo / sütun adı, tür,
--  NOT NULL, varsayılan ifadesi.
-- =====================================================================================================================
select c.relname                                   as tablo,
       a.attname                                   as sutun,
       format_type(a.atttypid, a.atttypmod)        as tur,
       a.attnotnull                                as not_null,
       coalesce(pg_get_expr(d.adbin, d.adrelid), '') as varsayilan
from pg_attribute a
join pg_class c on c.oid = a.attrelid
left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
where c.relnamespace = 'public'::regnamespace
  and c.relkind = 'r'
  and a.attnum > 0
  and not a.attisdropped
order by 1, a.attnum;
