-- 165 — SİPARİŞ HAMMADDE MUTABAKATI (SALT OKUR, 4 Aralık; 2. sürüm: kutu rengi emirdeki ambalaj tercihinden). TEK SORGU: dosyanın tamamını SQL Editor'e yapıştırıp bir kez çalıştırın.
-- Yalnız SELECT; yazma deyimi yok, hiçbir kayıt DEĞİŞMEZ. Çağrılan tek işlev (rct_mamul_renk_uygun) yalnız okur.
-- Sipariş numarası aşağıda TEK yerde: `p` satırı ('SAT-1013'). Başka sipariş için yalnız onu değiştirin.
--
-- AMAÇ (kullanıcı: "planlanan → üretilen → tüketilen → kalan ihtiyaç → ayrılmış stok → yoldaki → net eksik mutabakatı"):
-- aynı siparişin hammadde zincirini KAYITLARDAN (ekran hesabından değil) tek tabloda gösterir; ekranların (sipariş kartı, Planlama /
-- MRP, Depo) gösterdiği sayılar bununla karşılaştırılır. Miktarlar ortak kuralla (6 hane, tam çarpım) hesaplanır.
--
-- TANIMLAR (her hammadde / renk / ölçü için):
--   planlanan        = Σ reçete satırı × üretim emrinin beden adedi (Tüm Bedenler: toplam adet); emrin rengine uyan satırlar (sunucunun
--                      kendi işlevi rct_mamul_renk_uygun). Emir yoksa (henüz planlanmamış kalem) sipariş kalemi adediyle.
--   tamamlanan_kadar = Σ reçete satırı × o PROSESTE teslim alınmış adet (iş sonucu: sağlam + tamir + hurda; kısmi teslim beden beden).
--   tuketilen        = emrin fişlerinde reçeteye bağlı çıkış (−) toplamı; elle_verilen ayrıca; iade_ek = aynı emre bağlı reçete bağsız
--                      giriş / çıkış (artan iadesi +, ek alınan −).
--   kalan_ihtiyac    = planlanan − tamamlanan_kadar (henüz teslim alınmamış işin reçete ihtiyacı; elle verilmiş iş ayrıca görünür).
--   rezerve_kalan    = bu siparişin stok rezervasyonları: miktar − tüketilen (uretim_no / renk / beden adıyla).
--   yoldaki          = bu siparişe ayrılmış alış kalemi rezervasyonu: istemcinin kuralıyla — alış kaleminin gelmemiş kısmı
--                      (miktar − karşılanan) rezervasyonlara SIRAYLA dağıtılır (020 `rezervasyonKarsilama` ile aynı).
--   stok             = varyantın güncel stoğu (stk_stok, iptal hariç hareket toplamı); EKSİ olabilir — eksi ise ayrıca işaretlenir,
--                      sıfıra çekilmez (ekranlar arasındaki farkın kendisi bu).
--   net_eksik_kayit  = en fazla(0, kalan_ihtiyac − rezerve_kalan − yoldaki) — bu SİPARİŞE ayrılmış kaynaklarla karşılanmayan kısım.
--                      Serbest stoğun başka siparişlere ayrılıp ayrılmadığı burada hesaplanmaz (Planlama düzeltmesinin işi).
-- SINIRLAR: reçete GÜNCEL hâlinden okunur (emir açıldıktan sonra değiştiyse planlanan değişmiş görünür — "receteSatirId" ile yazılmış
-- tüketimin katsayısı ayrıca gösterilir); kutu (değişken ambalaj) rengi sunucunun teslim kuralıyla EMİRDEKİ ambalaj tercihinden gelir
-- (kutusuz → plana girmez; tercih yoksa varsayılan renkle gösterilir ve işaretlenir);
-- eşleştirme hammadde kimliği + renk / ölçü ADI (normalleştirilmiş; boş ad = '' — stk_nrm('') NULL döndüğü için) ile — kimliksiz eski kayıtlar için.
with
p as (select 'SAT-1013'::text as no),
sip as (select s.* from public.siparisler s, p where s.siparis_no = p.no),
kal as (select k.* from public.siparis_kalemleri k join sip on sip.id = k.siparis_id),
emir as (  -- siparişe bağlı üretim emirleri: kalemin planlama referansı ya da emrin rezervasyon siparişi
  select distinct u.* from public.uretim u
   where u.rezervasyon_siparis_id in (select id from sip)
      or u.siparis_no in (select k.planlama ->> 'referansNo' from kal k where k.planlama ->> 'tip' = 'Üretim')),
emir_beden as (
  select e.id as uretim_id, b ->> 'beden' as beden, (b ->> 'miktar')::numeric as adet
    from emir e cross join lateral jsonb_array_elements(case when jsonb_typeof(e.beden_miktarlari) = 'array' then e.beden_miktarlari else '[]'::jsonb end) b),
teslim as (  -- prosese göre teslim alınmış adet (beden beden)
  select a.uretim_id, a.proses, z.bd as beden, sum(z.m) as adet
    from public.uretim_atamalari a join emir e on e.id = a.uretim_id
    cross join lateral (
      select kv.key bd, (kv.value #>> '{}')::numeric m from jsonb_each(case when jsonb_typeof(a.sonuc -> 'saglam') = 'object' then a.sonuc -> 'saglam' else '{}'::jsonb end) kv
      union all select y ->> 'beden', (y ->> 'miktar')::numeric from jsonb_array_elements(case when jsonb_typeof(a.sonuc -> 'tamir') = 'array' then a.sonuc -> 'tamir' else '[]'::jsonb end) y
      union all select y ->> 'beden', (y ->> 'miktar')::numeric from jsonb_array_elements(case when jsonb_typeof(a.sonuc -> 'hurda') = 'array' then a.sonuc -> 'hurda' else '[]'::jsonb end) y) z
   where a.tamamlandi_mi and coalesce(z.bd, '') <> '' and not coalesce(a.tamir_mi, false)
   group by a.uretim_id, a.proses, z.bd),
rsat0 as (  -- emrin rengine uyan, tüketen reçete satırları; değişken ambalaj (kutu) bayrağı sunucuyla AYNI kuralla (Paket R:
            -- satırda ambalajDegisken yazıyorsa o, yoksa hammadde Mamul değil ve malzeme tipi 'Ambalaj')
  select e.id as uretim_id, e.siparis_no as uretim_no, x, coalesce(x ->> 'proses', '') as proses, (x ->> 'miktar')::numeric as k,
         btrim(coalesce(x ->> 'mamulBeden', '')) as mb, x ->> 'hammaddeUrunId' as urun_id,
         case when x ? 'ambalajDegisken' then coalesce(x ->> 'ambalajDegisken', '') = 'true'
              else coalesce(h.kategori, '') <> 'Mamul' and coalesce(h.malzeme_tipi, '') = 'Ambalaj' end as degisken,
         case when jsonb_typeof(to_jsonb(e.ambalaj)) = 'object' then to_jsonb(e.ambalaj) end as tercih
    from emir e join public.urunler m on m.id = e.urun_id
    cross join lateral jsonb_array_elements(case when jsonb_typeof(m.recete) = 'array' then m.recete else '[]'::jsonb end) x
    join public.urunler h on h.id = x ->> 'hammaddeUrunId'
   where jsonb_typeof(x -> 'miktar') = 'number' and coalesce(x ->> 'kullanilmaz', '') <> 'true'
     and public.rct_mamul_renk_uygun(x, e.urun_id, e.renk, nullif(btrim(coalesce(e.ek ->> 'renkId', '')), ''))),
rsat1 as (  -- ETKİN RENK = sunucunun teslimde beklediği renk: emirdeki ambalaj tercihi (renk; eski kayıtta urunId ile) değişken satıra
            -- uygulanır; tercih yoksa reçetedeki renk. Emirde bilinçli "kutusuz" → değişken satır TÜKETİLMEZ, plana girmez.
  select r.*, case
           when r.tercih is null or coalesce(r.tercih ->> 'renk', '') = '' then coalesce(r.x ->> 'renk', '')
           when coalesce(r.tercih ->> 'urunId', '') <> '' then case when r.urun_id = r.tercih ->> 'urunId' then r.tercih ->> 'renk' else coalesce(r.x ->> 'renk', '') end
           when r.degisken then r.tercih ->> 'renk' else coalesce(r.x ->> 'renk', '') end as renk,
         r.degisken and (r.tercih is null or coalesce(r.tercih ->> 'renk', '') = '') and coalesce(r.tercih ->> 'kutusuz', '') <> 'true' as secimsiz
    from rsat0 r
   where not (r.degisken and coalesce(r.tercih ->> 'kutusuz', '') = 'true')),
rsat as (
  select r.*, coalesce(public.stk_nrm(r.renk), '') as renk_n,
         coalesce(public.stk_nrm(case when coalesce(r.x ->> 'beden', '') in ('', 'Standart') then '' else r.x ->> 'beden' end), '') as olcu_n,
         case when coalesce(r.x ->> 'beden', '') in ('', 'Standart') then '' else r.x ->> 'beden' end as olcu
    from rsat1 r),
plan as (
  select r.urun_id, r.renk_n, r.olcu_n, min(r.renk) renk, min(r.olcu) olcu, bool_or(r.degisken) degisken, bool_or(r.secimsiz) secimsiz,
         sum(round(round(r.k, 6) * coalesce((select sum(b.adet) from emir_beden b where b.uretim_id = r.uretim_id and (r.mb = 'Tüm Bedenler' or b.beden = r.mb)), 0), 6)) as planlanan,
         sum(round(round(r.k, 6) * coalesce((select sum(t.adet) from teslim t where t.uretim_id = r.uretim_id and t.proses = r.proses and (r.mb = 'Tüm Bedenler' or t.beden = r.mb)), 0), 6)) as tamamlanan_kadar
    from rsat r group by r.urun_id, r.renk_n, r.olcu_n),
har as (
  select h.urun_id, coalesce(public.stk_nrm(coalesce(v.renk_ad, '')), '') renk_n, coalesce(public.stk_nrm(coalesce(v.olcu_ad, '')), '') olcu_n,
         min(coalesce(v.renk_ad, '')) renk, min(coalesce(v.olcu_ad, '')) olcu,
         -sum(h.miktar) filter (where h.ek ? 'receteSatirId' and h.miktar < 0) as tuketilen_recete,
         sum(h.miktar) filter (where not (h.ek ? 'receteSatirId')) as iade_ek,
         string_agg(distinct h.ek ->> 'receteMiktar', ', ') filter (where h.ek ? 'receteSatirId') as yazilan_katsayi
    from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
    join emir e on e.id = coalesce(f.uretim_id, h.uretim_id)
    left join public.stk_stok v on v.varyant_id = h.varyant_id
   where not h.iptal and not f.iptal and h.urun_id <> e.urun_id
   group by h.urun_id, coalesce(public.stk_nrm(coalesce(v.renk_ad, '')), ''), coalesce(public.stk_nrm(coalesce(v.olcu_ad, '')), '')),
elle as (
  select vv ->> 'urunId' as urun_id, coalesce(public.stk_nrm(coalesce(vv ->> 'renk', '')), '') renk_n,
         coalesce(public.stk_nrm(case when coalesce(vv ->> 'beden', '') in ('', 'Standart') then '' else vv ->> 'beden' end), '') olcu_n,
         sum((vv ->> 'verilen')::numeric) as elle_verilen
    from public.uretim_atamalari a join emir e on e.id = a.uretim_id
    cross join lateral jsonb_each(case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end) kv
    cross join lateral (select kv.value as vv) q
   where jsonb_typeof(vv -> 'verilen') = 'number'
   group by 1, 2, 3),
rez as (
  select r.urun_id, coalesce(public.stk_nrm(coalesce(r.renk, '')), '') renk_n, coalesce(public.stk_nrm(case when coalesce(r.beden, '') in ('', 'Standart') then '' else r.beden end), '') olcu_n,
         sum(r.miktar) rezerve, sum(coalesce(r.tuketilen, 0)) rezerve_tuketilen, sum(greatest(r.miktar - coalesce(r.tuketilen, 0), 0)) rezerve_kalan
    from public.stok_rezervasyonlari r
   where r.siparis_id in (select id from sip) or r.uretim_no in (select siparis_no from emir)
   group by 1, 2, 3),
alis as (  -- açık alış kalemlerinin rezervasyonları, kalemin gelmemiş kısmı sırayla dağıtılarak (istemci kuralı)
  select k.id as kalem_id, k.urun_id, coalesce(public.stk_nrm(coalesce(k.renk, '')), '') renk_n,
         coalesce(public.stk_nrm(case when coalesce(k.beden, '') in ('', 'Standart') then '' else k.beden end), '') olcu_n,
         greatest(k.miktar - coalesce(k.karsilanan, 0), 0) as bekleyen, r.ord, r.v ->> 'siparisId' as hedef,
         greatest(coalesce((r.v ->> 'miktar')::numeric, 0) - coalesce((r.v ->> 'tuketilen')::numeric, 0), 0) as rkalan
    from public.siparisler a join public.siparis_kalemleri k on k.siparis_id = a.id
    cross join lateral jsonb_array_elements(case when jsonb_typeof(k.rezervasyonlar) = 'array' then k.rezervasyonlar else '[]'::jsonb end) with ordinality r(v, ord)
   where a.tip = 'Alış' and coalesce(a.durum, '') not in ('İptal', 'Tamamlandı')),
alis_d as (
  select a.*, greatest(least(a.rkalan, a.bekleyen - coalesce(sum(a.rkalan) over (partition by a.kalem_id order by a.ord rows between unbounded preceding and 1 preceding), 0)), 0) as yolda
    from alis a),
yol as (
  select urun_id, renk_n, olcu_n, sum(yolda) yoldaki from alis_d where hedef in (select id from sip) group by 1, 2, 3),
stok as (
  select v.urun_id, coalesce(public.stk_nrm(coalesce(v.renk_ad, '')), '') renk_n, coalesce(public.stk_nrm(coalesce(v.olcu_ad, '')), '') olcu_n, sum(v.miktar) stok
    from public.stk_stok v group by 1, 2, 3),
anahtar as (
  select urun_id, renk_n, olcu_n from plan union select urun_id, renk_n, olcu_n from har
  union select urun_id, renk_n, olcu_n from rez union select urun_id, renk_n, olcu_n from yol union select urun_id, renk_n, olcu_n from elle)
select '1 MUTABAKAT' as bolum, u.ad as hammadde, coalesce(pl.renk, h.renk, '') as renk, coalesce(pl.olcu, h.olcu, '') as olcu,
       coalesce(pl.planlanan, 0) as planlanan, coalesce(pl.tamamlanan_kadar, 0) as tamamlanan_kadar,
       coalesce(h.tuketilen_recete, 0) as tuketilen_recete, coalesce(el.elle_verilen, 0) as elle_verilen, coalesce(h.iade_ek, 0) as iade_ek,
       coalesce(pl.planlanan, 0) - coalesce(pl.tamamlanan_kadar, 0) as kalan_ihtiyac,
       coalesce(rz.rezerve_kalan, 0) as rezerve_kalan, coalesce(y.yoldaki, 0) as yoldaki, coalesce(st.stok, 0) as stok,
       greatest(coalesce(pl.planlanan, 0) - coalesce(pl.tamamlanan_kadar, 0) - coalesce(rz.rezerve_kalan, 0) - coalesce(y.yoldaki, 0), 0) as net_eksik_kayit,
       concat_ws('; ',
         case when coalesce(st.stok, 0) < 0 then 'STOK EKSİ' end,
         case when pl.urun_id is null then 'planda yok: emrin reçetesinde bu hammadde / renk / ölçü beklenmiyor (reçete ya da ambalaj tercihi tüketimden sonra değişmiş olabilir)' end,
         case when pl.secimsiz then 'KUTU SEÇİLMEMİŞ: emirde ambalaj tercihi yok — reçetedeki varsayılan renkle gösterildi (teslim KR099 ile durur)' when pl.degisken then 'kutu: renk emirdeki ambalaj tercihinden' end,
         case when h.yazilan_katsayi is not null then 'yazılan katsayı ' || h.yazilan_katsayi end,
         case when coalesce(rz.rezerve_kalan, 0) > coalesce(pl.planlanan, 0) - coalesce(pl.tamamlanan_kadar, 0) then 'rezerve kalan > kalan ihtiyaç' end) as not_
  from anahtar a
  join public.urunler u on u.id = a.urun_id
  left join plan pl using (urun_id, renk_n, olcu_n)
  left join har h using (urun_id, renk_n, olcu_n)
  left join elle el using (urun_id, renk_n, olcu_n)
  left join rez rz using (urun_id, renk_n, olcu_n)
  left join yol y using (urun_id, renk_n, olcu_n)
  left join stok st using (urun_id, renk_n, olcu_n)
union all
select '0 EMİR', e.siparis_no || ' · ' || coalesce(e.model, '') || ' · ' || coalesce(e.renk, ''), e.asama,
       coalesce(case when coalesce(to_jsonb(e.ambalaj) ->> 'kutusuz', '') = 'true' then 'ambalaj: kutusuz' else 'ambalaj: ' || (to_jsonb(e.ambalaj) ->> 'renk') end, 'ambalaj: seçilmemiş'),
       e.adet, coalesce((select sum(t.adet) from teslim t where t.uretim_id = e.id), 0) /* tüm proseslerin toplamı */, null, null, null, null, null, null, null, null,
       'prosesler: ' || coalesce((select string_agg(coalesce(pi ->> 'proses', '?') || case when (pi ->> 'tamamlandiMi')::boolean then ' ✓' else '' end
                    || ' (' || coalesce((select sum(t.adet)::text from teslim t where t.uretim_id = e.id and t.proses = pi ->> 'proses'), '0') || ')', ' → ')
                  from jsonb_array_elements(case when jsonb_typeof(e.proses_ilerleme) = 'array' then e.proses_ilerleme else '[]'::jsonb end) pi), '')
  from emir e
union all
select '0 SİPARİŞ', s.siparis_no || ' · ' || coalesce(s.durum, ''), coalesce(k.urun_ad, '') || ' ' || coalesce(k.renk, ''), coalesce(k.beden, ''),
       k.miktar, k.karsilanan, null, null, null, null, null, null, null, null,
       'planlama: ' || coalesce(k.planlama ->> 'tip', '-') || ' ' || coalesce(k.planlama ->> 'referansNo', '')
  from sip s join kal k on k.siparis_id = s.id
order by 1, 2, 3, 4;
