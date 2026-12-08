#!/usr/bin/env bash
# 186 KURULUM PAKETİNİN DOĞRULAMA SORGULARI — YEREL SINAMA (8 Aralık). Yalnız yerel PostgreSQL; canlıya dokunmaz.
# Şablon B2_SABLON (canlıya hizalı: pk247c180 + zincir-fikstur + 196 + kapı 1.744.293; 196 ile gelen uis_istek dahil).
# Sınanan: (1) 186-b2-dogrula-kurulum-salt-okur.sql — doğru kurulumu TAMAM, altı bozuk durumu yakalıyor mu;
#          (2) 186-b2-dogrula-yonetici-salt-okur.sql — Yönetici / dar yetki / kayıtsız kimlik için yetki_var_mi kararı, oturumda iz bırakmıyor mu;
#          (3) 190 — başlangıç → 186 kurulumu → bitiş arasında FARK yok mu; araya tek bir yazma girince FARK veriyor mu.
# Koşu: B2_SABLON=b2c_sablon bash test/inceleme/claude-186-dogrula-sinama.sh
set -u
cd "$(dirname "$0")/../.."
SABLON="${B2_SABLON:-b2c_sablon}"
G=stok-v2/guvenlik
P=(psql -h localhost -U postgres -v ON_ERROR_STOP=1 -q)
K=$G/186-b2-dogrula-kurulum-salt-okur.sql
Y=$G/186-b2-dogrula-yonetici-salt-okur.sql
U=$G/186-b2-fis-tur-yetkisi-uygula.sql
R=$G/186-b2-fis-tur-yetkisi-geri-al.sql
D190=$G/190-bakim-penceresi-yazma-denetimi-salt-okur.sql
TMP=$(mktemp -d)
gecti=0; kaldi=0
yeni() { "${P[@]}" -d postgres -c "drop database if exists $1 with (force)" -c "create database $1 template $2" 2>/dev/null; }
sil() { "${P[@]}" -d postgres -c "drop database if exists $1 with (force)" 2>/dev/null; }
# Kurulum sorgusunun tek satırı (| ayraçlı) beklenenle karşılaştırılır.
TAMAM_SATIR='1|45338431c58e5a5ee1a74daec66f0212|t|4042|f|t|t|1|t|t|t|1|t'
kurulum() { "${P[@]}" -d "$1" -At -F '|' -f "$K"; }
bek() { local ad="$1" got="$2" want="$3"; if [ "$got" = "$want" ]; then gecti=$((gecti+1)); echo "PASS $ad: $got"; else kaldi=$((kaldi+1)); echo "FAIL $ad: $got (beklenen $want)"; fi; }
sha256sum "$U" "$R" "$K" "$Y" "$D190" | sed 's/^/SHA /'
# Ön denetim (8 Aralık, ilk koşu GEÇERSİZ: yerel PostgreSQL kapalıydı, bütün denetimler boş çıktıyla düştü ve "FARK yok" boş çıktıda
# yanlışlıkla PASS verdi): bağlantı ve şablon yoksa hiçbir denetim çalıştırılmaz.
"${P[@]}" -d "$SABLON" -Atc "select 1" >/dev/null 2>&1 || { echo "BLOCKED yerel PostgreSQL ya da şablon $SABLON yok"; echo "TOTAL 0 PASS 1 FAIL"; exit 1; }

# ── (1) Kurulum doğrulaması ──
yeni b186d "$SABLON"; "${P[@]}" -d b186d -f "$U" >/dev/null 2>&1
bek "A doğru kurulum" "$(kurulum b186d)" "$TAMAM_SATIR"
"${P[@]}" -d b186d -f "$U" >/dev/null 2>&1
bek "B uygula ikinci kez (yinelenebilir, aynı parmak izi)" "$(kurulum b186d)" "$TAMAM_SATIR"
"${P[@]}" -d b186d -c "alter table public.car_hareket disable trigger b2_fis_tur_yetki"
bek "C tetik devre dışı → tetik_etkin false" "$(kurulum b186d | cut -d'|' -f9)" "f"
"${P[@]}" -d b186d -c "alter table public.car_hareket enable trigger b2_fis_tur_yetki"
yeni b186d2 b186d
"${P[@]}" -d b186d2 -c "create or replace function public.b2_fis_tur_yetki() returns trigger language plpgsql security definer set search_path = public as 'begin return new; end'"
bek "D gövde değiştirilmiş → govde_ayni false, uzunluk 21" "$(kurulum b186d2 | cut -d'|' -f3,4)" "f|21"
"${P[@]}" -d b186d2 -f "$U" >/dev/null 2>&1
"${P[@]}" -d b186d2 -c "create function public.b2_sahte() returns trigger language plpgsql as 'begin return new; end'" \
  -c "drop trigger b2_fis_tur_yetki on public.car_hareket" \
  -c "create trigger b2_fis_tur_yetki before insert on public.car_hareket for each row execute function public.b2_sahte()"
bek "E tetik başka işleve bağlı → dogru_isleve_bagli false, isleve_bagli_tetik 0" "$(kurulum b186d2 | cut -d'|' -f11,12)" "f|0"
"${P[@]}" -d b186d2 -c "drop trigger b2_fis_tur_yetki on public.car_hareket" \
  -c "create trigger b2_fis_tur_yetki after insert on public.car_hareket for each row execute function public.b2_fis_tur_yetki()"
bek "F AFTER INSERT → before_insert_satir false" "$(kurulum b186d2 | cut -d'|' -f10)" "f"
"${P[@]}" -d b186d2 -c "drop trigger b2_fis_tur_yetki on public.car_hareket" \
  -c "create trigger b2_fis_tur_yetki before insert on public.car_hareket for each row execute function public.b2_fis_tur_yetki()" \
  -c "grant execute on function public.b2_fis_tur_yetki() to authenticated"
bek "G işlev istemciye açık → istemciye_kapali false" "$(kurulum b186d2 | cut -d'|' -f13)" "f"
sil b186d2

# ── (2) Yönetici yetki kararı (veritabanı düzeyi; uygulama oturumu / uçtan uca fiş testi DEĞİL) ──
"${P[@]}" -d b186d -c "update public.tanimlar set veri = jsonb_set(veri, '{kullanicilar}', '[
  {\"id\":\"u1\",\"kullaniciAdi\":\"Ali\",\"eposta\":\"ali@atolye.local\",\"rol\":\"Yönetici\"},
  {\"id\":\"u2\",\"kullaniciAdi\":\"Şükrü İş\",\"rol\":\"Yönetici\"},
  {\"id\":\"u3\",\"kullaniciAdi\":\"Stokcu\",\"eposta\":\"STOKCU@atolye.local\",\"rol\":\"Kullanıcı\",\"yetkiler\":{\"stok\":{\"kaydetme\":true}}},
  {\"id\":\"u4\",\"kullaniciAdi\":\"Fisci\",\"eposta\":\"fisci@atolye.local\",\"rol\":\"Kullanıcı\",\"yetkiler\":{\"fisler\":{\"kaydetme\":true}}}]'::jsonb) where id = 'tekil'"
echo "Yönetici sorgusu (u1 e-postalı Yönetici, yetki tanımı yok; u2 e-postasız Yönetici; u3 yalnız stok; u4 fişler):"
"${P[@]}" -d b186d -f "$Y" | sed 's/^/  /'
bek "Yönetici satırları (alış, satış)" "$("${P[@]}" -d b186d -At -F '|' -f "$Y" | awk -F'|' '$2=="Yönetici"{print $3$4}' | sort | tr '\n' ' ')" "tt tt "
bek "Kullanıcı satırları (stok: ff, fişler: tt)" "$("${P[@]}" -d b186d -At -F '|' -f "$Y" | awk -F'|' '$2=="Kullanıcı"{print $3$4}' | sort | tr '\n' ' ')" "ff tt "
bek "Kayıtsız deneme kimliği" "$("${P[@]}" -d b186d -At -F '|' -f "$Y" | awk -F'|' '$1==2{print $3$4}')" "ff"
# Aynı oturumda (tek stdin) Yönetici sorgusu + kimlik okuması; son satır "iz:" önekiyle ayırt edilir.
# (8 Aralık 2. koşu GEÇERSİZ: -f ile -c ayrı verilince son satır boş geliyordu, ölçüm hatası.)
bek "Sorgudan sonra oturumda kimlik kalmadı" "$({ cat "$Y"; echo; echo "select 'iz:' || coalesce(nullif(current_setting('request.jwt.claims', true), ''), '(yok)');"; } | "${P[@]}" -d b186d -At | grep '^iz:')" "iz:(yok)"

# ── Geri al ve hiç kurulmamış ──
"${P[@]}" -d b186d -f "$R" >/dev/null
bek "H geri al sonrası → islev 0, tetik 0" "$(kurulum b186d | cut -d'|' -f1,8)" "0|0"
sil b186d
yeni b186d0 "$SABLON"
bek "I hiç kurulmamış → islev 0, tetik 0" "$(kurulum b186d0 | cut -d'|' -f1,8)" "0|0"
sil b186d0

# ── (3) 190 penceresi: başlangıç → 186 kurulumu → bitiş ──
yeni b186p "$SABLON"
"${P[@]}" -d b186p -At -F '|' -f "$D190" > "$TMP/bas.txt"
python3 - "$TMP/bas.txt" "$D190" "$TMP/bitis.sql" <<'PY'
import sys
simdi = open(sys.argv[1]).read().splitlines()[0].split("|")[4]
s = open(sys.argv[2]).read(); a = "null::text                      as baslangic"
assert s.count(a) == 1
open(sys.argv[3], "w").write(s.replace(a, "'" + simdi.replace("'", "''") + "'::text as baslangic"))
PY
yeni b186p2 b186p
"${P[@]}" -d b186p -f "$U" >/dev/null 2>&1
"${P[@]}" -d b186p -At -F '|' -f "$TMP/bitis.sql" > "$TMP/bitis.txt"
echo "190 bitiş (186 kurulumu arada) — durum sayıları:"; awk -F'|' '$1!=0 {print $6}' "$TMP/bitis.txt" | sort | uniq -c | sed 's/^/  /'
echo "190 bitiş — FARK / ÖLÇÜLEMEDİ satırları:"; awk -F'|' '$6 ~ /FARK|ÖLÇÜLEMEDİ/ {print "  "$1" | "$3" | "$6" | "substr($7,1,140)}' "$TMP/bitis.txt"
bek "190: bitiş çıktısı dolu (TAMAM satırı > 40) ve FARK satırı yok" "$(awk -F'|' '$6=="TAMAM"{t++} $6=="FARK"{f++} END{print (t>40) "|" f+0}' "$TMP/bitis.txt")" "1|0"
bek "190: uis_istek karşılaştırıldı" "$(awk -F'|' '$3=="uis_istek"{print $6}' "$TMP/bitis.txt")" "TAMAM"
bek "190: ÖLÇÜLEMEDİ yalnız yerelde olmayan storage + bu pencerede beklenen test siparişi" \
  "$(awk -F'|' '$6=="ÖLÇÜLEMEDİ"{print $1}' "$TMP/bitis.txt" | sort -n | tr '\n' ' ')" "53 61 "
"${P[@]}" -d b186p2 -c "update public.cariler set telefon = '000' where id = 'inc-musteri'"
bek "190 pozitif denetim: aradaki tek cari düzenlemesi → cariler FARK" "$("${P[@]}" -d b186p2 -At -F '|' -f "$TMP/bitis.sql" | awk -F'|' '$6=="FARK"{print $3}' | tr '\n' ' ')" "cariler "
sil b186p; sil b186p2
rm -rf "${TMP:?}"
echo "TOTAL $gecti PASS $kaldi FAIL"
[ "$kaldi" -eq 0 ]
