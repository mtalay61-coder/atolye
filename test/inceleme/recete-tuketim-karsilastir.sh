#!/usr/bin/env bash
# REÇETE TÜKETİMİ — BUGÜNKÜ YOL ↔ KİMLİKLİ YOL, SUNUCUNUN GERÇEK ÇÖZÜCÜSÜYLE (29 Kasım). Yalnız yerel PostgreSQL.
# Her reçete satırı için sunucunun stk_varyant_coz fonksiyonu ÜÇ biçimde çağrılır (işlem sonunda GERİ ALINIR; kalıcı hiçbir şey yazılmaz):
#   bugün  : yalnız ADLA (yayındaki istemcinin gönderdiği biçim)
#   yeni   : tasarımdaki kural — yer tutucu adda kimlik YOK, değilse satırın renk kimliği + hammaddenin o adla tek ölçü kimliği
#   tehlike: yer tutucu satırdaki renk kimliği olduğu gibi GÖNDERİLSEYDİ (kural neden gerekli)
# Ayrıca 77 numaralı salt okur sorgunun "bugün" hesabı gerçek çözücünün sonucuyla karşılaştırılır.
set -uo pipefail
cd "$(dirname "$0")/../.."; DB=${1:-env_c}
psql -X -q -At -v ON_ERROR_STOP=1 -d "$DB" <<'SQL'
begin;
select set_config('request.jwt.claims', '{"role":"authenticated","email":"ali@atolye.local"}', true);
create temp table t_once on commit drop as select count(*) as n from public.stk_varyant;
create temp table t_sonuc (sira int, hammadde text, renk text, renk_id text, olcu text, bugun text, yeni text, tehlike text) on commit drop;
do $$
declare
  r record; b text; y text; t text; oid_ text; n int;
begin
  for r in select s.sira::int, s.x ->> 'hammaddeUrunId' hid, hu.ad ham, s.x ->> 'renk' renk, nullif(s.x ->> 'renkId', '') rid, s.x ->> 'beden' beden
             from public.urunler u cross join lateral jsonb_array_elements(u.recete) with ordinality s(x, sira) join public.urunler hu on hu.id = s.x ->> 'hammaddeUrunId'
            where jsonb_typeof(u.recete) = 'array' order by u.ad, s.sira loop
    begin b := public.stk_varyant_coz(r.hid, null, r.renk, null, r.beden); exception when others then b := 'RET ' || sqlstate; end;
    select count(distinct v.olcu_id), min(v.olcu_id) into n, oid_ from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = r.hid and public.stk_nrm(o.ad) = public.stk_nrm(r.beden);
    begin y := public.stk_varyant_coz(r.hid, case when public.stk_yer_tutucu_mu(r.renk) then null else r.rid end, r.renk, case when n = 1 then oid_ else null end, r.beden); exception when others then y := 'RET ' || sqlstate; end;
    t := null;
    if public.stk_yer_tutucu_mu(r.renk) and r.rid is not null then
      begin t := public.stk_varyant_coz(r.hid, r.rid, r.renk, case when n = 1 then oid_ else null end, r.beden); exception when others then t := 'RET ' || sqlstate; end;
    end if;
    insert into t_sonuc values (r.sira, r.ham, r.renk, r.rid, r.beden, b, y, t);
  end loop;
end $$;
select 'satır ' || sira || ' · ' || hammadde || ' · renk "' || renk || '"' || coalesce(' [' || renk_id || ']', '') || ' · ölçü "' || olcu || '" → bugün ' || bugun || ' · yeni ' || yeni
       || case when bugun = yeni then ' · AYNI' else ' · FARKLI' end
       || coalesce(' · yer tutucu kimliği GÖNDERİLSEYDİ: ' || tehlike || case when tehlike <> bugun then ' ← BAŞKA / YENİ varyant' else '' end, '') from t_sonuc order by sira;
select 'ÖZET: ' || count(*) || ' satır · bugün = yeni: ' || count(*) filter (where bugun = yeni) || ' · farklı: ' || count(*) filter (where bugun <> yeni)
       || ' · yer tutucu kimliği gönderilseydi başka varyanta giden: ' || count(*) filter (where tehlike is not null and tehlike <> bugun)
       || ' · işlem içinde açılan varyant: ' || ((select count(*) from public.stk_varyant) - (select n from t_once)) from t_sonuc;
rollback;
SQL
echo "geri alındıktan sonra varyant sayısı: $(psql -X -At -d "$DB" -c "select count(*) from public.stk_varyant")"
echo "77 sorgusunun 'bugün' hesabı (varyant kimlikleri, satır sırasıyla) gerçek çözücüyle karşılaştırma için: sorgu sonucu 2. bölüm"
psql -X -At -d "$DB" -f stok-v2/guvenlik/77-canli-recete-tuketim-karsilastirma-salt-okur.sql | grep "^[12]|" | cut -c1-160
