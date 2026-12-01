#!/usr/bin/env bash
# AÇIK-2 — İSTEMCİ SÜRÜM KAPISI (stk_ayar.min_istemci_surum + stk_istemci_koru) HANGİ SÜRÜMÜ GEÇİRİR (1 Aralık). Yalnız yerel PostgreSQL.
# Kapının kuralı (stok-v2/fis-defteri.sql stk_istemci_koru): başlık `x-atolye-surum` X.Y.Z biçiminde değilse ya da
# string_to_array(surum,'.')::int[] < string_to_array(alt,'.')::int[] ise AT001 — ERP tablosuna HİÇBİR yazma olmaz. Karşılaştırma YALNIZ
# NUMARAYA bakar; kod tabanını bilmez. Her başlık için gerçek tetikleyiciyle oturum açmış kullanıcı yazması denenir (Tanımlar satırı,
# değeri aynen) ve ayrıca ÜRT teslimi (fis_kes) — 1.744.48 kuşağının yükü gibi işaretsiz.
# Tablo: sürüm · yayımlandı mı (surum.json geçmişi) · kod tabanı · tüketim işareti (1.744.69+) · alt sınır 1.744.90 · alt sınır 1.744.93
cd "$(dirname "$0")/../.."; DB=sk_sina; SABLON=${1:-b12_vosyr14}; gecen=0; kalan=0
psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template $SABLON" 2>/dev/null
Q() { psql -X -q -At -v ON_ERROR_STOP=1 -d $DB "$@"; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
yaz() { local bas="$1"; local h=$([ "$bas" = "-" ] && echo '{}' || echo "{\"x-atolye-surum\":\"$bas\"}")
  Q -c "begin" -c "select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true), set_config('request.headers', '$h', true)" \
    -c "set local role authenticated" -c "update public.tanimlar set veri = veri where id = 'tekil'" -c "commit" 2>&1 | grep -o 'AT001' | head -1; }
alt() { Q -c "update public.stk_ayar set min_istemci_surum = $([ "$1" = "-" ] && echo null || echo "'$1'") where id = 'tekil'" > /dev/null; }
# Sürüm · yayımlandı · kod tabanı · işaret (kaynak: surum.json geçmişi ve dalların src/079 / 015 dosyaları; yanıtta ayrıca gösterildi)
LISTE="-|—|başlıksız (1.743 öncesi)|yok
1.744.21|evet|kendisi|yok
1.744.48|evet (1.744.90'dan önceki yayın)|kendisi|yok
1.744.68|hayır|kendisi|yok
1.744.69|hayır|kendisi|VAR
1.744.84|hayır (geri dönüş dalı)|1.744.48|yok
1.744.88|hayır (geri dönüş dalı)|1.744.48|yok
1.744.89|hayır|kendisi|VAR
1.744.9|—|biçim (1.744.9 < 1.744.90)|—
1.744.90|evet (YAYINDA)|kendisi|VAR
1.744.91|hayır (geri dönüş dalı, KULLANILMAZ)|1.744.48|yok
1.744.92|hayır (aday seçeneği)|1.744.90 + gösterim|VAR
1.744.93|hayır (geri dönüş dalı)|1.744.90|VAR
1.744.94|hayır (aday)|1.744.90 + AÇIK-4|VAR
1.744.95|hayır (geri dönüş dalı)|1.744.90|VAR
1.745.0|—|ileride|VAR"
echo "surum-kapisi-sina · şablon $SABLON · kapı tetikleyicisi $(Q -c "select count(*) from pg_trigger t join pg_proc p on p.oid = t.tgfoid where p.proname = 'stk_istemci_koru'") tabloda"
alt -; k "K0 kapı kapalıyken (alt BOŞ) 1.744.48 başlığı yazar" "$(yaz 1.744.48)" ""
printf "\n  %-9s | %-34s | %-26s | %-6s | %-14s | %-14s\n" "sürüm" "yayımlandı" "kod tabanı" "işaret" "alt 1.744.90" "alt 1.744.93"
while IFS='|' read -r v yay kod isaret; do
  alt 1.744.90; a=$(yaz "$v"); alt 1.744.93; b=$(yaz "$v")
  printf "  %-9s | %-34s | %-26s | %-6s | %-14s | %-14s\n" "$v" "$yay" "$kod" "$isaret" "${a:-geçer}" "${b:-geçer}"
  echo "$v|${a:-geçer}|${b:-geçer}" >> /tmp/sk-sonuc.$$
done <<< "$LISTE"
s() { grep "^$1|" /tmp/sk-sonuc.$$ | cut -d'|' -f$2; }
echo
k "A1 alt 1.744.90: işaretsiz YAYIMLANMIŞ bütün sürümler (başlıksız, 1.744.21, 1.744.48) AT001" "$(s - 2) $(s 1.744.21 2) $(s 1.744.48 2)" "AT001 AT001 AT001"
k "A2 alt 1.744.90: yayındaki 1.744.90 ve geri dönüşler 1.744.93 / 1.744.95 geçer" "$(s 1.744.90 2) $(s 1.744.93 2) $(s 1.744.95 2)" "geçer geçer geçer"
k "A3 ÇELİŞKİNİN KANITI — alt 1.744.90: 1.744.91 numarası büyük olduğu için GEÇER, oysa kodu 1.744.48 (işaretsiz)" "$(s 1.744.91 2)" "geçer"
k "A4 alt 1.744.90: 1.744.84 / 1.744.88 (1.744.48 kodlu eski geri dönüşler) numarası küçük olduğu için AT001" "$(s 1.744.84 2) $(s 1.744.88 2)" "AT001 AT001"
k "A5 alt 1.744.93: 1.744.91 de AT001; ama yayındaki 1.744.90 da AT001 (1.744.94 yayınından ÖNCE uygulanamaz)" "$(s 1.744.91 3) $(s 1.744.90 3)" "AT001 AT001"
k "A6 alt 1.744.93: 1.744.93 / 1.744.94 / 1.744.95 geçer" "$(s 1.744.93 3) $(s 1.744.94 3) $(s 1.744.95 3)" "geçer geçer geçer"
k "A7 biçim: '1.744.9' (1.744.90 değil) alt 1.744.90'da AT001" "$(s 1.744.9 2)" "AT001"
rm -f /tmp/sk-sonuc.$$
# ÜRT teslimi de aynı kapıdan geçer: fis_kes'in yazdığı tablolar kapı içinde. İşaretsiz (1.744.48 kuşağı) yük, iki başlıkla.
echo; echo "— T · ÜRT teslimi (fis_kes, işaretsiz yük) alt 1.744.90 iken"
alt 1.744.90
Q -c "set session_replication_role = replica" -c "insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek, proses_ilerleme) values ('u-k', 'UK-1', 'ekr-bot', 'Siyah', '[{\"beden\":\"40\",\"miktar\":2}]', '{\"renkId\":\"r-siyah\",\"olcuIdleri\":{\"40\":\"b-40\"}}', '[{\"proses\":\"Dikim\",\"sira\":1}]')" \
  -c "insert into public.uretim_atamalari (id, uretim_id, proses, beden_miktarlari, miktar, verildi_mi, tamamlandi_mi, tamir_mi, ek) values ('k-a1', 'u-k', 'Dikim', '{\"40\":1}', 1, true, false, false, '{}'), ('k-a2', 'u-k', 'Dikim', '{\"40\":1}', 1, true, false, false, '{}')" > /dev/null
teslim() { local bas=$1 at=$2 n=$(date +%s%N)
  Q -c "begin" -c "select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true), set_config('request.headers', '{\"x-atolye-surum\":\"$bas\"}', true)" -c "set local role authenticated" \
    -c "select public.fis_kes('{\"istek\":\"sk-$n\",\"fis\":{\"tur\":\"Üretim\",\"onek\":\"ÜRT\",\"kaynak\":\"Üretim\",\"aile\":\"stok\",\"defter\":\"Genel\",\"uretimId\":\"u-k\",\"kalemler\":[],\"ek\":{\"proses\":\"Dikim\",\"uretimFisAdi\":\"UK-1-Dikim-$n\"}},\"stok\":{\"satirlar\":[{\"id\":\"sk-h-$n\",\"urunId\":\"ekr-bot\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"olcuId\":\"b-40\",\"olcu\":\"40\",\"miktar\":1,\"ek\":{\"uretimFisAdi\":\"UK-1-Dikim-$n-Giriş\"}}]},\"alt\":{\"uretim_atamalari\":{\"satirlar\":[{\"id\":\"$at\",\"uretim_id\":\"u-k\",\"proses\":\"Dikim\",\"beden_miktarlari\":{\"40\":1},\"miktar\":1,\"verildi_mi\":true,\"tamamlandi_mi\":true,\"sonuc\":{\"saglam\":{\"40\":1},\"tamir\":[],\"hurda\":[]}}],\"sil\":[]}}}'::jsonb)" \
    -c "commit" 2>&1 | grep -o 'AT001\|KR0[0-9]*' | head -1; }
f0=$(Q -c "select count(*) from public.stk_fis"); r=$(teslim 1.744.48 k-a1); f1=$(Q -c "select count(*) from public.stk_fis")
k "T1 başlık 1.744.48, işaretsiz teslim: AT001, fiş yazılmadı" "${r:-tamam}|$((f1 - f0))" "AT001|0"
r=$(teslim 1.744.91 k-a2); f2=$(Q -c "select count(*) from public.stk_fis")
if [ "$(Q -c "select public.rct_surum()")" -ge 15 ]; then
  k "T2 başlık 1.744.91 (1.744.48 kodu), AYNI işaretsiz teslim: kapıdan geçer ama Paket R sürüm 15 KR097 ile reddeder (sürüm başlığından bağımsız), fiş yazılmadı" "${r:-tamam}|$((f2 - f1))" "KR097|0"
else
  k "T2 başlık 1.744.91 (1.744.48 kodu), AYNI işaretsiz teslim: kapıdan GEÇER, fiş yazıldı — alt 1.744.90 bu sürümü ayırt edemez" "${r:-tamam}|$((f2 - f1))" "tamam|1"
fi
echo "SONUÇ: $gecen geçti · $kalan kaldı"
