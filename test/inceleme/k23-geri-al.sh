#!/usr/bin/env bash
# K23-GA — M7b4 GERİ ALMA + YENİDEN KURULUM (948; kullanıcı, 17 Aralık: "islem_izi geri almada korunabilir; ancak kalan tablonun hakları,
# politikaları ve yeniden kurulum davranışı da doğrulansın.")
# Yalnız yerel PG. Girdi:
#   K23GA_KAYNAK  M7b4 948 kurulu, islem_izi DOLU taban (varsayılan k23_taze — k23-iz-yollari.js bırakır)
#   K23GA_REF     M7b3 zincir şablonu (M7b4 öncesi; varsayılan tk_m7b3f) — geri alınmış hâlin karşılaştırılacağı parmak izi
# Kendi kopyalarını (k23ga_*) kurar ve sonunda siler. Çıktı: k23-geri-al-sonuc.txt (yol / e-posta yok).
set -u
KOK="$(cd "$(dirname "$0")/../.." && pwd)"
KAYNAK="${K23GA_KAYNAK:-k23_taze}"; REF="${K23GA_REF:-tk_m7b3f}"
ON="$KOK/stok-v2/model2/M7b4-islem-izi.sql"; GA="$KOK/stok-v2/model2/M7b4-islem-izi-geri-al.sql"
CIKTI="${K23GA_CIKTI:-$(dirname "$0")/k23-geri-al-sonuc.txt}"
P() { PGOPTIONS="-c client_min_messages=warning" psql -U "${PGUSER:-postgres}" -h "${PGHOST:-localhost}" -X -q -At -v ON_ERROR_STOP=1 "$@"; }
GECEN=0; KALAN=0; : > "$CIKTI"
yaz() { echo "$1" | tee -a "$CIKTI"; }
ok() { if [ "$2" = "1" ]; then GECEN=$((GECEN+1)); yaz "GEÇTİ $1 — $3"; else KALAN=$((KALAN+1)); yaz "KALDI $1 — $3"; fi; }
# Katalog parmak izi: işlev gövdesi + hak + definer, ilişki + hak + seçenek, sütun hakları, görünüm tanımı, politikalar, tetikleyiciler.
parmak() { P -d "$1" <<'SQL'
select 'F '||p.oid::regprocedure::text||' '||md5(p.prosrc)||' '||coalesce(p.proacl::text,'')||' '||p.prosecdef from pg_proc p where p.pronamespace='public'::regnamespace
union all select 'R '||c.relname||' '||c.relkind::text||' '||coalesce(c.relacl::text,'')||' '||coalesce(c.reloptions::text,'')||' rls='||c.relrowsecurity from pg_class c where c.relnamespace='public'::regnamespace and c.relkind in ('r','v','m','p','S')
union all select 'A '||c.relname||'.'||a.attname||' '||coalesce(a.attacl::text,'') from pg_class c join pg_attribute a on a.attrelid=c.oid and a.attnum>0 and not a.attisdropped where c.relnamespace='public'::regnamespace and a.attacl is not null
union all select 'V '||c.relname||' '||md5(pg_get_viewdef(c.oid)) from pg_class c where c.relnamespace='public'::regnamespace and c.relkind='v'
union all select 'P '||tablename||' '||policyname||' '||permissive||' '||cmd||' '||md5(coalesce(qual,'')||coalesce(with_check,'')) from pg_policies where schemaname='public'
union all select 'T '||tgrelid::regclass::text||' '||tgname||' '||md5(pg_get_triggerdef(oid)) from pg_trigger where not tgisinternal and tgrelid::regclass::text not like 'auth.%'
union all select 'I '||indexrelid::regclass::text from pg_index i join pg_class c on c.oid=i.indrelid where c.relnamespace='public'::regnamespace
order by 1;
SQL
}
kopya() { P -d postgres -c "drop database if exists $1" -c "create database $1 template $2" >/dev/null; }
sil() { P -d postgres -c "drop database if exists $1" >/dev/null; }
yaz "# K23-GA — M7b4 geri alma + yeniden kurulum; kaynak: M7b4 kurulu dolu taban; referans: M7b3 zincir şablonu (M7b4 öncesi)"

# ── G1 geri alma: islem_izi korunur, kilitli kalır ──
kopya k23ga_a "$KAYNAK"
N0=$(P -d k23ga_a -c "select count(*) from islem_izi")
P -d k23ga_a -f "$GA" >/dev/null 2>"$KOK/.k23ga.err"; RC=$?
ok "G1-0 geri alma betiği hatasız" "$([ $RC = 0 ] && echo 1)" "rc=$RC $(sed 's#[^ ]*/stok-v2/#stok-v2/#g' "$KOK/.k23ga.err" | head -c 200 | tr '\n' ' ')"; rm -f "$KOK/.k23ga.err"
N1=$(P -d k23ga_a -c "select count(*) from islem_izi")
ok "G1-1 islem_izi korundu (satır sayısı aynı, iz silinmez)" "$([ "$N0" = "$N1" ] && [ "$N0" -gt 0 ] && echo 1)" "önce $N0 · sonra $N1"
H=$(P -d k23ga_a -c "select c.relrowsecurity::text||' '||coalesce(c.relacl::text,'-')||' '||(select count(*) from pg_policies where tablename='islem_izi')
  ||' '||(has_table_privilege('authenticated','islem_izi','SELECT') or has_table_privilege('authenticated','islem_izi','INSERT') or has_table_privilege('authenticated','islem_izi','UPDATE') or has_table_privilege('authenticated','islem_izi','DELETE')
     or has_table_privilege('anon','islem_izi','SELECT') or has_table_privilege('anon','islem_izi','INSERT') or has_table_privilege('public','islem_izi','SELECT'))::text
  ||' '||(has_sequence_privilege('authenticated','islem_izi_id_seq','USAGE') or has_sequence_privilege('anon','islem_izi_id_seq','USAGE') or has_sequence_privilege('public','islem_izi_id_seq','USAGE'))::text
  from pg_class c where c.oid='public.islem_izi'::regclass")
ok "G1-2 kalan islem_izi: RLS açık, politika yok, anon / authenticated / public hakkı yok (tablo + dizi)" "$(echo "$H" | grep -qE '^true [^ ]+ 0 false false$' && ! echo "$H" | grep -qE 'authenticated=|anon=|^true =' && echo 1)" "$H"
T=$(P -d k23ga_a -c "select count(*) from pg_trigger where tgname in ('iz_islem_ekle','iz_islem_guncelle','a0_kullanici_maske_geri')")
F=$(P -d k23ga_a -c "select count(*) from pg_proc where proname in ('iz_islem_yaz','iz__kendi_izli_baglam','tanimlar_oku','iz__kullanicilar_maskele','a0_kullanici_maske_geri')")
ok "G1-3 iz tetikleyicileri ve 948 işlevleri kaldırıldı (yeni yazma iz üretmez)" "$([ "$T" = 0 ] && [ "$F" = 0 ] && echo 1)" "tetikleyici $T · işlev $F"
V=$(P -d k23ga_a -c "select has_table_privilege('authenticated','tanimlar','SELECT')::text||' '||has_column_privilege('authenticated','tanimlar','veri','SELECT')::text")
ok "G1-4 tanimlar okuma hakkı geri geldi (tablo düzeyi; veri sütunu okunur)" "$([ "$V" = "true true" ] && echo 1)" "$V"
parmak "$REF" > "$KOK/.k23ga.ref"; parmak k23ga_a > "$KOK/.k23ga.a"
FARK=$(diff "$KOK/.k23ga.ref" "$KOK/.k23ga.a" | grep -E '^[<>]' | sed 's/ [0-9a-f]\{32\}//')
BEKLENEN=$(printf '%s\n' "$FARK" | grep -vE '^> (R islem_izi |R islem_izi_id_seq |I islem_izi_pkey|I islem_izi_islem_no)$' | grep -vE '^> (R islem_izi r |R islem_izi_id_seq S )' | grep -v '^$')
ok "G1-5 geri alınmış parmak izi = M7b3 referansı + yalnız islem_izi (tablo, dizi, iki dizin)" "$([ -z "$BEKLENEN" ] && echo 1)" "fark satırı $(printf '%s\n' "$FARK" | grep -c '^[<>]') · beklenmeyen: $(printf '%s' "$BEKLENEN" | tr '\n' '|' | head -c 400)"

# ── G2 yeniden kurulum: aynı biçim dolu tablo yeniden kullanılır; ikinci kurulum aynı sonuç ──
P -d k23ga_a -f "$ON" >/dev/null 2>"$KOK/.k23ga.err"; RC=$?
N2=$(P -d k23ga_a -c "select count(*) from islem_izi")
ok "G2-1 geri almadan sonra yeniden kurulum hatasız; dolu islem_izi korunur" "$([ $RC = 0 ] && [ "$N2" = "$N0" ] && echo 1)" "rc=$RC · satır $N2 $(sed 's#[^ ]*/stok-v2/#stok-v2/#g' "$KOK/.k23ga.err" | head -c 200 | tr '\n' ' ')"; rm -f "$KOK/.k23ga.err"
parmak k23ga_a > "$KOK/.k23ga.b"; parmak "$KAYNAK" > "$KOK/.k23ga.k"
D=$(diff "$KOK/.k23ga.k" "$KOK/.k23ga.b" | grep -c '^[<>]')
ok "G2-2 yeniden kurulan parmak izi = ilk kurulum (kaynak taban)" "$([ "$D" = 0 ] && echo 1)" "fark $D"
P -d k23ga_a -f "$ON" >/dev/null 2>&1; RC=$?
parmak k23ga_a > "$KOK/.k23ga.c"
D2=$(diff "$KOK/.k23ga.b" "$KOK/.k23ga.c" | grep -c '^[<>]'); N3=$(P -d k23ga_a -c "select count(*) from islem_izi")
ok "G2-3 ikinci kurulum (üst üste) hatasız, parmak izi ve satır sayısı aynı" "$([ $RC = 0 ] && [ "$D2" = 0 ] && [ "$N3" = "$N0" ] && echo 1)" "rc=$RC · fark $D2 · satır $N3"
M=$(P -d k23ga_a -c "select has_column_privilege('authenticated','tanimlar','veri','SELECT')::text||' '||has_column_privilege('authenticated','tanimlar','surum','SELECT')::text")
ok "G2-4 yeniden kurulumda tanimlar.veri yine kapalı, surum açık" "$([ "$M" = "false true" ] && echo 1)" "$M"
sil k23ga_a

# ── G3 947 ara biçimi: boşsa yeni biçimle kurulur; doluysa kurulum DURUR, iz silinmez ──
for durum in bos dolu; do
  kopya k23ga_b "$REF"
  P -d k23ga_b -c "create table public.islem_izi (id bigserial primary key, zaman timestamptz default now(), tablo text, islem text, satirlar jsonb)" >/dev/null
  [ $durum = dolu ] && P -d k23ga_b -c "insert into public.islem_izi (tablo, islem, satirlar) values ('tanimlar', 'update', '[\"tekil\"]')" >/dev/null
  P -d k23ga_b -f "$ON" >/dev/null 2>"$KOK/.k23ga.err"; RC=$?
  ESKI=$(P -d k23ga_b -c "select count(*) from pg_attribute where attrelid='public.islem_izi'::regclass and attname='tablo' and not attisdropped")
  NN=$(P -d k23ga_b -c "select count(*) from public.islem_izi")
  if [ $durum = bos ]; then
    ok "G3-1 947 biçimi BOŞ: kurulum hatasız, tablo yeni biçimde" "$([ $RC = 0 ] && [ "$ESKI" = 0 ] && echo 1)" "rc=$RC · eski sütun $ESKI"
  else
    ok "G3-2 947 biçimi DOLU: kurulum durur (rc≠0), eski iz satırı yerinde" "$([ $RC != 0 ] && [ "$ESKI" = 1 ] && [ "$NN" = 1 ] && grep -q 'eski biçimde ve dolu' "$KOK/.k23ga.err" && echo 1)" "rc=$RC · eski sütun $ESKI · satır $NN"
  fi
  rm -f "$KOK/.k23ga.err"; sil k23ga_b
done
rm -f "$KOK/.k23ga.ref" "$KOK/.k23ga.a" "$KOK/.k23ga.b" "$KOK/.k23ga.c" "$KOK/.k23ga.k"
yaz "# Toplam: $GECEN geçti, $KALAN kaldı"
[ $KALAN = 0 ]
