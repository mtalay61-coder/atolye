#!/usr/bin/env bash
# ÖLÇÜM — PG DÖKÜMÜ + GERİ ALMA BETİĞİNİN ETKİSİ (inceleme #421). Geçici kopyada: kurulum (bu daldaki dosya) → iki açı ekle, birini sil
# (arşive düşer) → pg_dump'ta görsel var mı → geri alma öncesi / sonrası katalog (tablo, tetikleyici, politika, yetki, indeks, kısıt, satır).
# Kullanım (depo kökünden): test/inceleme/renk-aci-401/olcum/dokum-geri-al.sh
set -u
KOK="$(cd "$(dirname "$0")/../../../.." && pwd)"; P() { sudo -u postgres "$@"; }; DB=olcum_dokum
P dropdb --if-exists $DB >/dev/null 2>&1; P createdb -T "${EKRAN_DB:-atolye_ekran}" $DB
P psql -X -q -v ON_ERROR_STOP=1 -d $DB < "$KOK/urun-renk-gorselleri.sql" >/dev/null
P psql -X -q -d $DB >/dev/null <<'SQL'
insert into urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, sira, gorsel) values
  ('d1','U1','R1','Siyah','Önden',0,'data:image/jpeg;base64,AA'), ('d2','U1','R1','Siyah','Yandan',1,'data:image/jpeg;base64,AA');
delete from urun_renk_gorselleri where id = 'd2';
SQL
echo "== pg_dump (yalnız veri)"
echo "  urun_renk_gorselleri satırları (data:image geçen): $(P pg_dump -a -t public.urun_renk_gorselleri $DB | grep -c 'data:image')"
echo "  silinen_arsiv'de silinmiş açı (görselli): $(P pg_dump -a -t public.silinen_arsiv $DB | grep -c 'urun_renk_gorselleri.*data:image')"
Q="select 'tablo '||c.relname, 'RLS '||c.relrowsecurity::text from pg_class c where c.relname like 'urun_renk_gorselleri%' and c.relkind='r'
union all select 'tetikleyici '||tgname, tgrelid::regclass::text from pg_trigger where tgrelid::regclass::text like '%urun_renk_gorselleri%' and not tgisinternal
union all select 'politika '||policyname, tablename||' '||array_to_string(roles,',') from pg_policies where tablename like 'urun_renk_gorselleri%'
union all select 'yetki '||grantee, table_name||' '||string_agg(privilege_type,',' order by privilege_type) from information_schema.role_table_grants where table_name like 'urun_renk_gorselleri%' group by grantee, table_name
union all select 'indeks '||indexname, tablename from pg_indexes where tablename like 'urun_renk_gorselleri%'
union all select 'kısıt '||conname, conrelid::regclass::text from pg_constraint where conrelid::regclass::text like '%urun_renk_gorselleri%'
union all select 'işlev '||proname, '' from pg_proc where proname='urg_satir_koru'
union all select 'arşivdeki silinmiş açı', count(*)::text from silinen_arsiv where tablo like 'urun_renk_gorselleri%'"
echo; echo "== geri alma ÖNCESİ"; P psql -X -q -At -F' | ' -d $DB -c "$Q union all select 'satır sayısı', (select count(*)::text from public.urun_renk_gorselleri) order by 1"
echo; echo "== geri alma çıktısı"; P psql -X -q -v ON_ERROR_STOP=1 -d $DB < "$KOK/urun-renk-gorselleri-geri-al.sql"
echo "== geri alma SONRASI"; P psql -X -q -At -F' | ' -d $DB -c "$Q union all select 'satır sayısı', (select count(*)::text from public.urun_renk_gorselleri_kapali) order by 1"
P dropdb $DB
