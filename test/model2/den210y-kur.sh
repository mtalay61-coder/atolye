#!/usr/bin/env bash
# den210y / den210y_m70a — KAYBOLAN den210 / den210_m70a şablonlarının DEPODAKİ SQL'LERDEN yeniden kurulumu (16 Aralık; yalnız yerel PG).
# NEDEN: eski kapsayıcı kaybolunca den467 zinciri (canlı şema dökümünden kurulmuştu) de kayboldu; döküm depoda YOK. Bu betik canlıya
# kurulduğu belgelenen paketleri belgelenen sırada, her paketin KENDİ önkoşul / parmak izi denetimiyle kurar. Bir paketin önkoşulu
# tutmazsa betik durur (paketler o durumda hiçbir şey değiştirmez). SONUÇ "canlının aynısı" DEĞİLDİR; ölçülen yakınlık ve bilinen
# farklar test/model2/cikti/den210y-parmak-izi.txt'de (209 salt okur sorgusu + fis_satir_koru tam tanım md5'i).
# Satır sonu: canlıya Editor'e yapıştırılarak (CRLF) kurulan dosyalar CRLF verilir — fis_satir_koru'nun tam tanım md5'i
# (4cf33854…, eski den210 değeri) yalnız editor/18 CRLF ile tutar; Paket R 17 ise LF ile (163'ün R17 parmak izi 01741961… CR'siz).
# ŞEMA HİZALAMA (altı): surum_arttir + *_surum tetikleyicileri (gövde canlı envanter md5'iyle DOĞRULANDI; tanimlar.surum türü seçim);
# uretim_atamalari.sonuc ve uretim.ambalaj jsonb, uretim.olusturma timestamptz, uretim.asama varsayılanı (seçim: 196 canlıda,
# M3 / A3 eski den210da bu hâlle çalıştı); 197'nin kapı adımı public.surum okumadan (seçim).
# Önkoşul: test/inceleme/codex-dort-taban.js ile kurulmuş codex_four_template. Paket R/Y/S/K/V/Ö dosyaları yalnız
# origin/claude/paket-r-s17 dalında; 178 canlı gövdesi 348a156'da — ikisi git'ten okunur.
# Kullanım: PGUSER=postgres PGHOST=localhost test/model2/den210y-kur.sh
set -eu
cd "$(dirname "$0")/../.."
export PGUSER=${PGUSER:-postgres} PGHOST=${PGHOST:-localhost}
IS=$(mktemp -d "${TMPDIR:-/tmp}/den210y.XXXXXX")   # TMPDIR verilirse oraya; trap 'rm -rf "$IS"' EXIT
H=test/model2/den210y; E=stok-v2/editor; G=stok-v2/guvenlik
git fetch -q origin claude/paket-r-s17
for f in 52-k-uygula 59-v-uygula 62-o-uygula 71-s-uygula 73-y-uygula 78-r-uygula; do git show FETCH_HEAD:$G/$f.sql > "$IS/$f.sql"; done
git show 348a156:$G/178-rezervasyon-tuketim-uygula.sql > "$IS/178.sql"
yeni() { psql -X -q -d postgres -c "drop database if exists $2 with (force)" -c "create database $2 template $1" > /dev/null 2>&1; }
# ver: kip (crlf|lf) dosya — paket do bloğu düşerse dur; paket sonundaki SALT OKUR doğrulama sorgusunun yerel tabanda olmayan eski
# tabloya (hesaplar) bakması bilinen tek ihmal edilen hatadır (52 Paket K; do bloğu kurulmuştur).
ver() {
  if [ "$1" = crlf ]; then sed 's/\r$//; s/$/\r/' "$2" > "$IS/adim.sql"; else cp "$2" "$IS/adim.sql"; fi
  hata=$(psql -X -q -d "$DB" -f "$IS/adim.sql" 2>&1 >/dev/null | grep ERROR | grep -v 'relation "public.hesaplar" does not exist' || true)
  if [ -n "$hata" ]; then echo "DUR — $(basename "$2"): $(echo "$hata" | head -1 | cut -c1-300)"; exit 1; fi
  echo "  ✓ $1 $(basename "$2")"
}
DB=den210y; yeni codex_four_template $DB
for f in 1-kurulum 4-cari-kurulum 7-siparis-uretim-kurulum 9-kasa-kurulum 12-liste-kurulum 15-duzeltme 16-sifirla-kurulum 18-fis-defteri 19-fis-kural-ac 20-gece-denetimi 21-siparis-durum-kontrol; do ver crlf $E/$f.sql; done
ver crlf $G/12-uretim-sil-kur.sql; ver lf rls-yazma.sql; ver lf $H/hiza-surum.sql
ver crlf $G/27-b4-uygula.sql; ver crlf $G/28-b3a-uygula.sql; ver crlf $G/29-b3a2-uygula.sql; ver lf $G/31-yetki-ileti-uygula-satirsonu.sql
for f in 52-k-uygula 59-v-uygula 62-o-uygula 71-s-uygula 73-y-uygula; do ver crlf "$IS/$f.sql"; done
ver lf "$IS/78-r-uygula.sql"
ver lf $G/156-hammadde-renk-olcu-uygula.sql; ver lf $H/kapi-186.sql; ver lf $G/163-tuketim-hassasiyet-r18-uygula.sql
ver lf $G/174-plan-kaydi-uygula.sql; ver lf $H/kapi-283.sql; ver lf "$IS/178.sql"; ver lf $G/180-cari-tutar-denetimi-uygula.sql
ver lf $H/hiza-sonuc-jsonb.sql; ver lf $H/hiza-uretim-ambalaj-jsonb.sql; ver lf $H/hiza-uretim-olusturma-asama.sql; ver lf test/inceleme/zincir-fikstur.sql
ver lf $G/196-is-verme-iptal-uygula.sql; ver lf $H/kapi-293.sql; ver lf $G/186-b2-fis-tur-yetkisi-uygula.sql
ver lf urun-renk-gorselleri.sql; ver lf $G/199-uretim-silme-koruma-uygula.sql
ver lf $H/kapi-485.sql; ver lf $G/210-rez-sunucu-hesap-uygula.sql
echo "den210y hazır: fis_satir_koru $(psql -X -At -d den210y -c "select md5(pg_get_functiondef(oid)) from pg_proc where proname='fis_satir_koru'") (eski den210: 4cf338541a76c4626ef96801ba29f347)"
DB=den210y_m70a; yeni den210y $DB; ver lf stok-v2/model2/M7-0a-yazma-korumasi.sql
echo "den210y_m70a hazır"
