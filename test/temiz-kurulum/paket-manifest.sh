#!/usr/bin/env bash
# =====================================================================================================================
#  KURULUM PAKETİ MANİFESTİ (18 Aralık 2026; 959 son aday sonrası — kullanıcı: "Son kurulum paketini 42d8725b üzerinden sabitle …
#  Test edilen istemci, SQL paketleri ve dosya özetlerini tek manifestte göster.")
#
#  NE YAPAR: verilen commit'in AĞACINI (çalışma kopyası değil — `git archive`) geçici klasöre açar ve oradaki `kur.sh`'ı, `psql` yerine
#  KAYITÇI bir taklitle çalıştırır. Taklit hiçbir yere bağlanmaz; kur.sh'ın `-f` ile verdiği her dosyanın içeriğinin sha256'sını sırayla
#  yazar. Böylece liste kur.sh'ın KENDİ mantığından çıkar (elle çıkarılmış liste değil): adım sırası, kip (lf / crlf), kaynak yol, git
#  blob kimliği ve UYGULANAN içeriğin özeti (crlf dönüşümü, `insert` ayıklaması, yetki_var_mi kesiti sonrası — veritabanına giden metin).
#
#  NEDEN TAKLİT: Claude Supabase'e / canlıya bağlanmaz; pilotun hangi dosyaları hangi sırayla uygulayacağı bağlantısız bilinmeli. Taklit
#  "veritabanı var mı" / "public boş mu" sorularına 0 döner, ötekilere boş — kur.sh'ın veri_yok denetimi boş yanıtla geçer. Özet (§6)
#  satırları bu yüzden boştur; gerçek parmak izi yerel kurulumdan gelir (manifestte ayrıca yazılır).
#
#  KULLANIM:  test/temiz-kurulum/paket-manifest.sh <commit> [<istemci.html>] > manifest.txt
#    · iki kip birlikte: KUR_KIP=supabase (pilot) ve yerel; yalnız farklı adımlar ayrıca gösterilir.
#    · <istemci.html> verilirse sha256'sı ve gömülü SURUM yazılır (HTML commit'lenmez — yayın kapsam dışı).
#  YALNIZ OKUR: depo / veritabanı değişmez. Geçici klasör betiğin kendi mktemp'i (çıkışta kaldırılır).
# =====================================================================================================================
set -euo pipefail
cd "$(dirname "$0")/../.."
C=${1:?"kullanım: $0 <commit> [<istemci.html>]"}
HTML=${2:-}
TAM=$(git rev-parse --verify "$C^{commit}")
IS=$(mktemp -d "${TMPDIR:-/tmp}/paket-manifest.XXXXXX"); trap 'rm -rf "$IS"' EXIT
mkdir -p "$IS/agac" "$IS/bin"
git archive "$TAM" | tar -x -C "$IS/agac"

# Kayıtçı psql: -f dosyasının sha256'sı → $KAYIT; sayım soruları için 0. Başka hiçbir şey yapmaz.
cat > "$IS/bin/psql" <<'TAKLIT'
#!/usr/bin/env bash
f=""; c=""
while [ $# -gt 0 ]; do case "$1" in -f) f=$2; shift 2;; -c) c="$c $2"; shift 2;; *) shift;; esac; done
if [ -n "$f" ]; then sha256sum "$f" | cut -c1-64 >> "$KAYIT"; exit 0; fi
case "$c" in *pg_database*|*"relkind in ('r','p','v','m')"*) echo 0;; esac
exit 0
TAKLIT
chmod +x "$IS/bin/psql"

kos() { # $1 kip → $IS/$1.liste: "adım<TAB>kip<TAB>kaynak<TAB>uygulanan sha256"
  : > "$IS/$1.sha"
  ( cd "$IS/agac"; printf 'KUR\n' | PATH="$IS/bin:$PATH" KAYIT="$IS/$1.sha" KUR_KIP=$1 PGHOST=pilot-yer-tutucu PGUSER=yer-tutucu \
      YONETICI_EPOSTA=yonetici@ornek.local TMPDIR="$IS" bash stok-v2/temiz-kurulum/kur.sh "$([ "$1" = yerel ] && echo pm_yok || echo postgres)" ) > "$IS/$1.cikti"
  grep -E '^  ✓ +[0-9]+ ' "$IS/$1.cikti" | sed -E 's/^  ✓ +([0-9]+) +([a-z]+) +(.*)$/\1\t\2\t\3/' \
    | sed -E "s#\t$IS/temiz-kurulum\.[A-Za-z0-9]+/#\tTÜRETİLEN:#" > "$IS/$1.adim"
  [ "$(wc -l < "$IS/$1.adim")" = "$(wc -l < "$IS/$1.sha")" ] || { echo "DUR — $1: adım sayısı ($(wc -l < "$IS/$1.adim")) ≠ uygulanan dosya ($(wc -l < "$IS/$1.sha"))" >&2; exit 1; }
  paste "$IS/$1.adim" "$IS/$1.sha" > "$IS/$1.liste"
}
kos supabase
kos yerel

blob() { case "$1" in TÜRETİLEN:*|"") echo "-";; *) [ -f "$IS/agac/$1" ] && git rev-parse --short=12 "$TAM:$1" || echo "-";; esac; }
SURUM=$(git show "$TAM:src/015-sabitler.jsx" | sed -n 's/^const SURUM = "\([0-9.]*\)".*/\1/p' | head -1)

echo "# KURULUM PAKETİ MANİFESTİ — commit $TAM (uygulama $SURUM)"
echo "# Üretim: test/temiz-kurulum/paket-manifest.sh (commit ağacından, kayıtçı psql ile; bağlantı yok)."
echo "# Özet sütunu: veritabanına GİDEN metnin sha256'sı (crlf adımlarında CRLF'e çevrilmiş hâl). blob: git nesne kimliği (ilk 12)."
echo "# Parametreli adımlar (ilk Yönetici e-postası, sürüm kapısı) yer tutucu değerle özetlendi — gerçek kurulumda özetleri farklıdır."
echo
echo "## 1. SQL paketi — pilot sırası (KUR_KIP=supabase), $(wc -l < "$IS/supabase.liste") adım"
echo "# adım | kip | kaynak | blob | uygulanan sha256"
while IFS=$'\t' read -r n k y h; do printf '%3s | %-4s | %s | %s | %s\n' "$n" "$k" "$y" "$(blob "$y")" "$h"; done < "$IS/supabase.liste"
echo
echo "## 2. Yerel kip (yerel sınamaların kurduğu) ile fark"
diff <(cut -f2- "$IS/supabase.liste") <(cut -f2- "$IS/yerel.liste") | sed 's/^/# /' || true
echo "# (beklenen: yalnız adım 1 — pilotta salt okur rol / auth denetimi, yerelde Supabase taklidi; öteki adımlar ve özetleri aynı)"
echo
echo "## 3. Edge Function kaynakları (panelden kurulur; kur.sh dışında)"
for f in $(git ls-tree --name-only "$TAM" | grep -E '^supabase-.*\.ts$'); do printf '%s | %s | %s\n' "$f" "$(git rev-parse --short=12 "$TAM:$f")" "$(git show "$TAM:$f" | sha256sum | cut -c1-64)"; done
echo
echo "## 4. İstemci"
echo "src ağacı: $(git rev-parse "$TAM:src") (SURUM $SURUM)"
if [ -n "$HTML" ]; then
  gom=$(grep -o 'SURUM = "[0-9.]*"' "$HTML" | head -1 || true)
  echo "paket: $(basename "$HTML") | sha256 $(sha256sum "$HTML" | cut -c1-64) | $(wc -c < "$HTML") bayt | gömülü: ${gom:-okunamadı} (commit'lenmedi; yayın kapsam dışı)"
fi

# ONCEKI=<commit> verilirse: o commit'ten bu yana değişen dosyalar, sınıfıyla (paket = kur.sh'ın uyguladığı ya da Edge Function / istemci
# kaynağı; düzenek = sınama betiği; çıktı = sınama çıktısı; belge). Kurulum paketi farkı açıkça ayrılsın diye.
if [ -n "${ONCEKI:-}" ]; then
  OT=$(git rev-parse --verify "$ONCEKI^{commit}")
  echo
  echo "## 5. $(git rev-parse --short=8 "$OT") → $(git rev-parse --short=8 "$TAM") farkı"
  cut -f3 "$IS/supabase.liste" "$IS/yerel.liste" | sort -u > "$IS/paket.yollar"
  git diff --name-status "$OT" "$TAM" | while IFS=$'\t' read -r d y; do
    if grep -qxF "$y" "$IS/paket.yollar"; then s="PAKET (kur.sh adımı $(awk -F'\t' -v y="$y" '$3 == y { print $1 }' "$IS/supabase.liste"))"
    elif [[ "$y" == src/* || "$y" == supabase-*.ts ]]; then s="PAKET (istemci / Edge Function)"
    elif [[ "$y" == */cikti/* || "$y" == *-sonuc.txt ]]; then s="çıktı"
    elif [[ "$y" == test/* ]]; then s="düzenek"
    else s="belge / öteki"; fi
    printf '%s | %s | %s\n' "$d" "$y" "$s"
  done
fi
