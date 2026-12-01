-- =====================================================================================================================
--  120-acik7-recete-renk-kimlik-tarama-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, fonksiyon kurmaz, düzeltme yapmaz (2 Aralık).
--  AÇIK-7 canlı taraması. Soru: bütün ürün reçetelerinde (a) hammadde RENGİ (ad) ile renk KİMLİĞİ (renkId), (b) MAMUL rengi (ad) ile mamul
--  renk kimliği (mamulRenkId) uyumlu mu; uyumsuz satırlar sunucuda (Paket R ≥ 11) teslimde ne olur; hangileri "yeni renk ekleyince satır
--  kopyalanırken kimlik eski renkten kaldı" hatasının izini taşıyor; hangi açık üretimler etkileniyor; düzeltme KESİN mi, KARAR mı gerekli?
--  Sınıflar (sunucunun kendi kuralıyla: stk_yer_tutucu_mu / stk_nrm, rct_varyant_coz, rct_mamul_kimligi):
--    K1 ÇELİŞKİ      — hammadde rengi gerçek ad, kimlik BAŞKA bir renk kaydı          → teslim DURUR (KR081)
--    K2 KAYIT YOK    — hammadde rengi gerçek ad, kimlik hiçbir kayda çıkmıyor         → teslim DURUR (KR084)
--    K3 PASİF        — ad ve kimlik uyumlu ama renk kaydı pasif                       → teslim DURUR (KR082; değişken ambalaj hariç)
--    K4 YER TUTUCU + KİMLİK — hammadde rengi "Standart"/boş, kimlik dolu              → kimlik YOK SAYILIR, tüketim hammaddenin RENKSİZ varyantına
--       (hammaddede renksiz varyant yoksa teslimde yeni bir renksiz varyant açılır — stk_varyant_coz_k)
--    M1 MAMUL ÇELİŞKİ — mamul rengi gerçek ad, mamulRenkId başka renk kaydı            → satır yazan rengin emriyle EŞLEŞMEZ, KİMLİĞİN rengindeki
--       emirlere uygulanır (istemci de sunucu da kimliği önce okur) — o renkte ÇİFT / yanlış tüketim riski; "açık üretim" o emirleri sayar
--    M2 MAMUL KAYIT YOK — mamulRenkId hiçbir kayda çıkmıyor                            → aynı
--    K5 KARIŞIK HAMMADDE (bilgi) — hammadde rengi "Standart"/boş, hammaddenin hem renkli hem renksiz etkin varyantı var: renksiz seçimi
--       bir tahmin olabilir (AÇIK-7 ii) — doğru olup olmadığına kullanıcı bakar; sorgu öneri yapmaz
--  "kopya izi": aynı reçete grubunda (ürün + ekleme + hammadde + proses + açıklama) BAŞKA bir mamul renginin satırı aynı kimliği taşıyor ve
--  o satırda ad ile kimlik uyumlu → bu satırın kimliği oradan kopyalanmış (AÇIK-7 i).
--  "öneri": KESİN yalnız sunucunun zaten uyguladığı davranışı kayda geçiren düzeltme (K4: kimliği boşalt — tüketim değişmez). Adın kendi
--  kaydı ürünün / hammaddenin varyantlarında TEK ise "ADLA TEK EŞLEŞME: <kimlik>" (yine kullanıcı onayı ister); 0 ya da >1 ise KARAR GEREKLİ.
--  Tahminle düzeltme önerilmez.
--  "açık üretim": bu ürünün, satırın mamul rengine (rct_mamul_renk_uygun) uyan ve tamamlanmamış adımı olan emir sayısı.
--  Önkoşul: Paket R sürüm 11+ (canlıda 15). Ürün / renk adları sizin verinizdir. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with satir as (
  select p.id as urun_id, p.ad as urun_ad, s.x, s.n,
         nullif(btrim(coalesce(s.x ->> 'renkId', '')), '') as rid,
         nullif(btrim(coalesce(s.x ->> 'mamulRenkId', '')), '') as mrid,
         public.stk_yer_tutucu_mu(s.x ->> 'renk') as yer_tutucu,
         public.stk_yer_tutucu_mu(s.x ->> 'mamulRenk') as m_yer_tutucu,
         concat_ws('|', p.id, coalesce(s.x ->> 'eklemeId', ''), coalesce(s.x ->> 'hammaddeUrunId', ''), coalesce(s.x ->> 'proses', ''), coalesce(s.x ->> 'aciklama', '')) as grup
    from public.urunler p
   cross join lateral jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) with ordinality as s(x, n)
   where coalesce(s.x ->> 'hammaddeUrunId', '') <> ''
),
s2 as (
  select s.*, r.ad as k_ad, r.aktif as k_aktif, (r.id is not null) as k_var, mr.ad as mk_ad, (mr.id is not null) as mk_var,
         exists (select 1 from public.stk_varyant v where v.urun_id = s.x ->> 'hammaddeUrunId' and v.renk_id is null and coalesce(v.aktif, true)) as renksiz_var,
         exists (select 1 from public.stk_varyant v where v.urun_id = s.x ->> 'hammaddeUrunId' and v.renk_id is not null and coalesce(v.aktif, true)) as renkli_var,
         -- adın kendi kaydı: hammaddenin varyantlarında bu ada çıkan renk kayıtları (tek ise kesin aday)
         (select count(distinct v.renk_id) from public.stk_varyant v join public.stk_renk rr on rr.id = v.renk_id
           where v.urun_id = s.x ->> 'hammaddeUrunId' and public.stk_nrm(rr.ad) = public.stk_nrm(s.x ->> 'renk')) as h_ad_n,
         (select min(v.renk_id) from public.stk_varyant v join public.stk_renk rr on rr.id = v.renk_id
           where v.urun_id = s.x ->> 'hammaddeUrunId' and public.stk_nrm(rr.ad) = public.stk_nrm(s.x ->> 'renk')) as h_ad_id,
         (select count(distinct v.renk_id) from public.stk_varyant v join public.stk_renk rr on rr.id = v.renk_id
           where v.urun_id = s.urun_id and public.stk_nrm(rr.ad) = public.stk_nrm(s.x ->> 'mamulRenk')) as m_ad_n,
         (select min(v.renk_id) from public.stk_varyant v join public.stk_renk rr on rr.id = v.renk_id
           where v.urun_id = s.urun_id and public.stk_nrm(rr.ad) = public.stk_nrm(s.x ->> 'mamulRenk')) as m_ad_id
    from satir s left join public.stk_renk r on r.id = s.rid left join public.stk_renk mr on mr.id = s.mrid
),
sinif as (
  select s.*,
         case when not s.yer_tutucu and s.rid is not null and s.k_var and public.stk_nrm(s.k_ad) is distinct from public.stk_nrm(s.x ->> 'renk') then 'K1'
              when not s.yer_tutucu and s.rid is not null and not s.k_var then 'K2'
              when not s.yer_tutucu and s.rid is not null and s.k_var and not s.k_aktif and coalesce(s.x ->> 'ambalajDegisken', '') <> 'true' then 'K3'
              when s.yer_tutucu and s.rid is not null then 'K4'
              else null end as k,
         case when s.mrid is not null and not s.m_yer_tutucu and s.mk_var and public.stk_nrm(s.mk_ad) is distinct from public.stk_nrm(s.x ->> 'mamulRenk') then 'M1'
              when s.mrid is not null and not s.mk_var then 'M2'
              else null end as m,
         (s.yer_tutucu and s.renksiz_var and s.renkli_var) as karisik,
         exists (select 1 from satir o join public.stk_renk orr on orr.id = o.rid
                  where o.grup = s.grup and o.n <> s.n and o.rid = s.rid and (o.x ->> 'mamulRenk') is distinct from (s.x ->> 'mamulRenk')
                    and not o.yer_tutucu and public.stk_nrm(orr.ad) = public.stk_nrm(o.x ->> 'renk')) as kopya_izi,
         exists (select 1 from satir o join public.stk_renk orr on orr.id = o.mrid
                  where o.grup = s.grup and o.n <> s.n and o.mrid = s.mrid and (o.x ->> 'mamulRenk') is distinct from (s.x ->> 'mamulRenk')
                    and public.stk_nrm(orr.ad) = public.stk_nrm(o.x ->> 'mamulRenk')) as m_kopya_izi,
         (select count(*) from public.uretim u
           where u.urun_id = s.urun_id and public.rct_mamul_renk_uygun(s.x, s.urun_id, u.renk, u.ek ->> 'renkId')
             and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(u.proses_ilerleme) = 'array' then u.proses_ilerleme else '[]'::jsonb end) a
                          where coalesce(a ->> 'tamamlandiMi', '') <> 'true')) as acik_uretim
    from s2 s
),
sonuc as (
  select 0 as sira, 'ÖZET' as bolum,
         concat_ws(' · ', 'reçete satırı ' || count(*), 'renk kimliği dolu ' || count(*) filter (where rid is not null),
                   'mamul renk kimliği dolu ' || count(*) filter (where mrid is not null),
                   'K1 çelişki (KR081) ' || count(*) filter (where k = 'K1'), 'K2 kayıt yok (KR084) ' || count(*) filter (where k = 'K2'),
                   'K3 pasif (KR082) ' || count(*) filter (where k = 'K3'),
                   'K4 yer tutucu + kimlik ' || count(*) filter (where k = 'K4') || ' (kopya izi ' || count(*) filter (where k = 'K4' and kopya_izi)
                     || ', hammaddede renksiz varyant yok ' || count(*) filter (where k = 'K4' and not renksiz_var) || ')',
                   'M1 mamul çelişki ' || count(*) filter (where m = 'M1') || ' (kopya izi ' || count(*) filter (where m = 'M1' and m_kopya_izi) || ')',
                   'M2 mamul kayıt yok ' || count(*) filter (where m = 'M2'),
                   'K5 karışık hammaddede yer tutucu ' || count(*) filter (where karisik),
                   'teslimi DURDURAN satırı olan ürün ' || count(distinct urun_id) filter (where k in ('K1', 'K2', 'K3') or m is not null),
                   'bu satırlara uyan açık üretim ' || coalesce(sum(acik_uretim) filter (where k in ('K1', 'K2', 'K3') or m is not null), 0)) as satir
    from sinif
  union all
  select case k when 'K1' then 1 when 'K2' then 2 when 'K3' then 3 else 5 end,
         case k when 'K1' then 'K1 · hammadde ÇELİŞKİ — teslim durur (KR081)' when 'K2' then 'K2 · hammadde KAYIT YOK — teslim durur (KR084)'
                when 'K3' then 'K3 · hammadde PASİF — teslim durur (KR082)' else 'K4 · yer tutucu + kimlik (kimlik yok sayılır → renksiz)' end,
         concat_ws(' · ', coalesce(urun_ad, urun_id), 'mamul ' || coalesce(x ->> 'mamulRenk', '-') || ' / ' || coalesce(x ->> 'mamulBeden', '-'),
                   'hammadde ' || coalesce((select h.ad from public.urunler h where h.id = x ->> 'hammaddeUrunId'), x ->> 'hammaddeUrunId'),
                   'yazan renk "' || coalesce(x ->> 'renk', '') || '"', 'kimlik ' || rid || ' → ' || coalesce('"' || k_ad || '"', 'KAYIT YOK') || case when k_var and not k_aktif then ' (pasif)' else '' end,
                   'proses ' || coalesce(nullif(x ->> 'proses', ''), '-'),
                   case when kopya_izi then 'KOPYA İZİ' end,
                   case when k = 'K4' and not renksiz_var then 'hammaddede RENKSİZ VARYANT YOK (teslimde yeni renksiz varyant açılır)' end,
                   case when karisik then 'karışık hammadde (renkli + renksiz) — renksiz seçimi ayrıca kontrol' end,
                   'ÖNERİ ' || case when k = 'K4' then 'KESİN: kimliği boşalt (sunucu zaten yok sayıyor; tüketim değişmez)'
                                    when k in ('K1', 'K2') and h_ad_n = 1 then 'ADLA TEK EŞLEŞME: kimlik → ' || h_ad_id || ' (kullanıcı onayı)'
                                    else 'KARAR GEREKLİ (' || case when k = 'K3' then 'pasif renk' else 'adın hammaddede ' || coalesce(h_ad_n, 0) || ' kaydı var' end || ')' end,
                   'açık üretim ' || acik_uretim, 'satır ' || coalesce(x ->> 'id', '#' || n))
    from sinif where k is not null
  union all
  select 4, case m when 'M1' then 'M1 · MAMUL rengi ÇELİŞKİ — satır kimliğin rengindeki emirlere uygulanır' else 'M2 · MAMUL rengi KAYIT YOK — emirle eşleşmez' end,
         concat_ws(' · ', coalesce(urun_ad, urun_id), 'yazan mamul rengi "' || coalesce(x ->> 'mamulRenk', '') || '"',
                   'mamul kimliği ' || mrid || ' → ' || coalesce('"' || mk_ad || '"', 'KAYIT YOK'),
                   'hammadde ' || coalesce((select h.ad from public.urunler h where h.id = x ->> 'hammaddeUrunId'), x ->> 'hammaddeUrunId') || ' "' || coalesce(x ->> 'renk', '') || '"',
                   case when m_kopya_izi then 'KOPYA İZİ' end,
                   'ÖNERİ ' || case when m_ad_n = 1 then 'ADLA TEK EŞLEŞME: mamul kimliği → ' || m_ad_id || ' (kullanıcı onayı)'
                                    else 'KARAR GEREKLİ (adın üründe ' || coalesce(m_ad_n, 0) || ' kaydı var)' end,
                   'açık üretim ' || acik_uretim, 'satır ' || coalesce(x ->> 'id', '#' || n))
    from sinif where m is not null
  union all
  select 6, 'K5 · karışık hammaddede yer tutucu (bilgi; öneri yok)',
         concat_ws(' · ', coalesce(urun_ad, urun_id), 'mamul ' || coalesce(x ->> 'mamulRenk', '-') || ' / ' || coalesce(x ->> 'mamulBeden', '-'),
                   'hammadde ' || coalesce((select h.ad from public.urunler h where h.id = x ->> 'hammaddeUrunId'), x ->> 'hammaddeUrunId'),
                   'yazan renk "' || coalesce(x ->> 'renk', '') || '"', 'hammaddenin renkleri: '
                   || coalesce((select string_agg(distinct coalesce(r.ad, 'renksiz'), ', ') from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id
                                 where v.urun_id = x ->> 'hammaddeUrunId' and coalesce(v.aktif, true)), '-'),
                   'açık üretim ' || acik_uretim, 'satır ' || coalesce(x ->> 'id', '#' || n))
    from sinif where karisik and k is null
)
select sira, bolum, satir from sonuc order by sira, satir;
