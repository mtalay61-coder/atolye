#!/usr/bin/env bash
# 163 (Paket R 18) + 162 (pasif varyant) BİRLİKTE — sunucu sınaması (4 Aralık). Yalnız yerel PostgreSQL.
# Şablon b17_162 = R17 + 156 + 162 (canlıda kurulması beklenen sıra). Denetlenen: 163 yalnız rct_teslim_fis_denetle ve rct_surum'u
# değiştirir; 162'nin işlevleri, tetikleyicileri, politikaları, yetkileri değişmez; geri alma katalog dökümünü BİREBİR eski hâline getirir;
# parmak izi korkuluğu başka bir değişikliği (uygulamada da geri almada da) ezmeden durur.
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; DB=r18_162; gecen=0; kalan=0
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
Q() { psql -X -q -At -h localhost -U postgres -d $DB "$@"; }
yeni() { psql -X -q -h localhost -U postgres -d postgres -c "drop database if exists $DB" -c "create database $DB template ${1:-b17_162}" >/dev/null; }
# Katalog dökümü: public işlev gövdeleri + yetkiler, tetikleyiciler, politikalar, tablo yetkileri — satır satır (farkı adıyla gösterir).
dok() { Q -c "select 'F ' || p.oid::regprocedure || ' ' || md5(pg_get_functiondef(p.oid)) || ' ' || coalesce(p.proacl::text, '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f'
  union all select 'T ' || tgrelid::regclass || ' ' || tgname || ' ' || md5(pg_get_triggerdef(oid)) || ' ' || tgenabled::text from pg_trigger where not tgisinternal
  union all select 'P ' || schemaname || '.' || tablename || ' ' || policyname || ' ' || md5(coalesce(qual, '') || coalesce(with_check, '') || cmd || roles::text) from pg_policies
  union all select 'A ' || c.oid::regclass || ' ' || coalesce(c.relacl::text, '') from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'
  order by 1"; }
dolu() { [ -n "$1" ] || { echo "DÖKÜM BOŞ"; exit 9; }; }
fark() { dolu "$1"; dolu "$2"; diff <(echo "$1") <(echo "$2") | grep '^[<>]' | sed 's/ [0-9a-f]\{32\}.*//' | sort -u | tr '\n' ';'; }
uygula() { psql -X -q -h localhost -U postgres -d $DB -v ON_ERROR_STOP=1 -f $G/163-tuketim-hassasiyet-r18-$1.sql 2>&1 | grep -E '^psql.*ERROR' | sed 's/.*ERROR: *//' | cut -c1-120; }

echo "r18-162-birlikte · şablon b17_162"
yeni; once=$(dok)
k "başlangıç: rct_surum 17, hy_surum 3 (162 kurulu)" "$(Q -c 'select public.rct_surum() || '"'"'/'"'"' || public.hy_surum()')" "17/3"
r=$(uygula uygula); k "163 uygula hatasız" "$r" ""
sonra=$(dok)
k "163 yalnız iki işlevi değiştirdi (162 işlev / tetikleyici / politika / yetki aynı)" "$(fark "$once" "$sonra")" "< F rct_surum();< F rct_teslim_fis_denetle(jsonb,jsonb,jsonb);> F rct_surum();> F rct_teslim_fis_denetle(jsonb,jsonb,jsonb);"
k "rct_surum 18, hy_surum 3" "$(Q -c 'select public.rct_surum() || '"'"'/'"'"' || public.hy_surum()')" "18/3"
k "162 koruması yerinde (hy_varyant_koru / hy_hareket_koru / hy_kart_koru tetikleyicileri etkin)" "$(Q -c "select count(*) from pg_trigger t join pg_proc p on p.oid = t.tgfoid where p.proname in ('hy_varyant_koru','hy_hareket_koru','hy_kart_koru','hy_varyant_etkin_koru') and t.tgenabled = 'O'")" "$(echo "$once" | grep -c '^T ' >/dev/null; psql -X -q -At -h localhost -U postgres -d b17_162 -c "select count(*) from pg_trigger t join pg_proc p on p.oid = t.tgfoid where p.proname in ('hy_varyant_koru','hy_hareket_koru','hy_kart_koru','hy_varyant_etkin_koru') and t.tgenabled = 'O'")"
r=$(uygula uygula); k "163 ikinci kez (18 üstüne) hatasız, döküm aynı" "$r|$(fark "$sonra" "$(dok)")" "|"
r=$(uygula geri-al); k "163 geri al hatasız" "$r" ""
k "geri alma sonrası katalog BİREBİR başlangıç (162 dahil)" "$(fark "$once" "$(dok)")" ""
k "rct_surum 17, hy_surum 3" "$(Q -c 'select public.rct_surum() || '"'"'/'"'"' || public.hy_surum()')" "17/3"
r=$(uygula geri-al); k "geri al ikinci kez (17 üstüne) hatasız, döküm aynı" "$r|$(fark "$once" "$(dok)")" "|"

echo "■ parmak izi korkuluğu"
yeni; Q -c "select 1" >/dev/null
# Başka bir değişikliği taklit et: gövdeye zararsız bir yorum ekle (davranış aynı, parmak izi farklı).
Q -c "do \$x\$ declare d text; begin d := pg_get_functiondef('public.rct_teslim_fis_denetle(jsonb,jsonb,jsonb)'::regprocedure); execute replace(d, 'declare', E'declare\n  -- başka paket'); end \$x\$" 
degisik=$(dok)
r=$(uygula uygula); k "R17 olmayan gövdeye 163 kurulmaz (ret)" "$(echo "$r" | grep -c 'beklenen R17 gövdesi değil')" "1"
k "ret sonrası hiçbir şey değişmedi (rct_surum 17, katalog aynı)" "$(Q -c 'select public.rct_surum()')|$(fark "$degisik" "$(dok)")" "17|"
yeni; uygula uygula >/dev/null
Q -c "do \$x\$ declare d text; begin d := pg_get_functiondef('public.rct_teslim_fis_denetle(jsonb,jsonb,jsonb)'::regprocedure); execute replace(d, 'declare', E'declare\n  -- sonraki paket'); end \$x\$"
degisik=$(dok)
r=$(uygula geri-al); k "163'ten sonra başkasının değiştirdiği gövde geri almada ezilmez (ret)" "$(echo "$r" | grep -c '163 R18 gövdesi değil')" "1"
k "ret sonrası hiçbir şey değişmedi (rct_surum 18, katalog aynı)" "$(Q -c 'select public.rct_surum()')|$(fark "$degisik" "$(dok)")" "18|"
psql -X -q -h localhost -U postgres -d postgres -c "drop database if exists $DB" >/dev/null
echo "SONUÇ: $gecen geçti · $kalan kaldı"; exit $kalan
