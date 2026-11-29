-- =====================================================================================================================
--  77-canli-recete-tuketim-karsilastirma-salt-okur.sql — REÇETE SATIRI ↔ TÜKETİMİN BULDUĞU VARYANT (29 Kasım)
--  SALT OKUR: tek SELECT; hiçbir şey yazmaz, varyant açmaz, doldurmaz. Supabase SQL Editor'e TAMAMI yapıştırılır; sonuç tablosu gönderilir.
--  Her reçete satırı için İKİ çözüm hesaplanır ve karşılaştırılır (ikisi de yalnız OKUYARAK — sunucunun yazan çözücüleri çağrılmaz):
--    BUGÜN  : yayındaki istemci satırı renk ADI + ölçü ADI ile gönderir; sunucu rengi adla (etkin olan, tür sırası, kimlik sırası), ölçüyü
--             hammaddenin o adla varyantından / grubundan bulur ve o renk + ölçü kimliğindeki varyantı kullanır.
--    YENİ   : tasarımdaki kural — ad yer tutucuysa ("Standart" / boş) kimlik YOK SAYILIR (renksiz / ölçüsüz); değilse satırdaki renk
--             kimliği (kayıt var, adı uyuşuyor, etkin); ölçü hammaddenin o adla TEK varyantından. Varyant = ürün + renk kimliği + ölçü kimliği.
--  Bölüm 1 özet · 2 karşılaştırma sonucu (sınıf başına satır) · 3 rengi yer tutucu olup kimlik alanı DOLU satırlar: reçetedeki kimlik ↔ bugün
--  bulunan varyant (hammadde + ölçü başına bir satır) · 4 yer tutucu adlı renk / ölçü KAYITLARI ve bağlı varyantlar · 5 mamul bedeni kapsamı
--  ("Tüm Bedenler" = kapsam seçeneği) · 6 doldurulacak alanlar · 8 FARKLILIKLAR ve çözülemeyenler (en çok 200 satır; boşsa fark yok).
-- =====================================================================================================================
with satir as (
  select u.id as urun_id, u.ad as urun_ad, s.sira,
         s.x ->> 'hammaddeUrunId' as hid, s.x ->> 'hammaddeAd' as hammadde_ad_yazan,
         s.x ->> 'renk' as renk, nullif(btrim(coalesce(s.x ->> 'renkId', '')), '') as renk_id,
         s.x ->> 'beden' as beden, s.x ->> 'mamulRenk' as mamul_renk, s.x ->> 'mamulBeden' as mamul_beden
    from public.urunler u
   cross join lateral jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality as s(x, sira)
),
h as (
  select st.*, hu.ad as ham_ad, (hu.id is not null) as ham_var, coalesce(nullif(btrim(hu.olcu_tipi), ''), 'Beden') as ham_tip,
         public.stk_yer_tutucu_mu(st.renk) as renk_yt, public.stk_yer_tutucu_mu(st.beden) as olcu_yt,
         (select r.ad from public.stk_renk r where r.id = st.renk_id) as kimlik_ad,
         (select r.tur from public.stk_renk r where r.id = st.renk_id) as kimlik_tur,
         (select r.aktif from public.stk_renk r where r.id = st.renk_id) as kimlik_aktif
    from satir st left join public.urunler hu on hu.id = st.hid
),
coz as (
  select h.*,
    -- BUGÜN: renk adla (sunucunun stk_renk_coz sırası), yer tutucuda renksiz
    case when h.renk_yt then null else (select r.id from public.stk_renk r where public.stk_nrm(r.ad) = public.stk_nrm(h.renk)
           order by r.aktif desc, case r.tur when 'model' then 0 when 'renk' then 1 else 2 end, r.id limit 1) end as bugun_renk,
    -- ölçü: hammaddenin o adla varyantlarındaki ölçü kayıtları (bugün ve yeni kural aynı kaynaktan)
    case when h.olcu_yt then 0 else (select count(distinct v.olcu_id) from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = h.hid and public.stk_nrm(o.ad) = public.stk_nrm(h.beden)) end as olcu_aday,
    case when h.olcu_yt then null else (select min(v.olcu_id) from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = h.hid and public.stk_nrm(o.ad) = public.stk_nrm(h.beden)) end as olcu_id,
    -- YENİ: yer tutucuda kimlik yok sayılır; değilse satırdaki kimlik (geçerliyse), yoksa hammaddenin o adla TEK renk kaydı
    case when h.renk_yt then null
         when h.renk_id is not null and h.kimlik_ad is not null and public.stk_nrm(h.kimlik_ad) = public.stk_nrm(h.renk) and h.kimlik_aktif then h.renk_id
         when h.renk_id is null and (select count(distinct v.renk_id) from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = h.hid and public.stk_nrm(r.ad) = public.stk_nrm(h.renk)) = 1
           then (select min(v.renk_id) from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = h.hid and public.stk_nrm(r.ad) = public.stk_nrm(h.renk))
         else 'COZULEMEDI' end as yeni_renk
  from h
),
v as (
  select c.*,
    -- aynı adla birden çok ölçü kaydı varsa sunucu bugün de seçmez (KR061): varyant yok sayılır
    case when c.olcu_aday > 1 then null else (select vv.id from public.stk_varyant vv where vv.urun_id = c.hid and coalesce(vv.renk_id, '') = coalesce(c.bugun_renk, '') and coalesce(vv.olcu_id, '') = coalesce(c.olcu_id, '')) end as bugun_varyant,
    case when c.yeni_renk = 'COZULEMEDI' or c.olcu_aday > 1 or (not c.olcu_yt and c.olcu_aday = 0) then null
         else (select vv.id from public.stk_varyant vv where vv.urun_id = c.hid and coalesce(vv.renk_id, '') = coalesce(c.yeni_renk, '') and coalesce(vv.olcu_id, '') = coalesce(c.olcu_id, '')) end as yeni_varyant
  from coz c
),
k as (
  select v.*, bv.aktif as bv_aktif, bv.renk_id as bv_renk, bv.olcu_id as bv_olcu,
         (select o.ad || ' [' || o.tur || case when o.aktif then '' else ', pasif' end || ']' from public.stk_olcu o where o.id = bv.olcu_id) as bv_olcu_ad,
         (select r.ad || ' [' || r.tur || case when r.aktif then '' else ', pasif' end || ']' from public.stk_renk r where r.id = bv.renk_id) as bv_renk_ad,
    case
      when not v.ham_var then 'Z1 hammadde ürünü kayıtlı değil'
      when v.bugun_varyant is null and v.yeni_varyant is null then 'Z2 ikisi de varyant bulamıyor'
      when v.bugun_varyant is null then 'Z3 bugün varyant bulunamıyor, yeni kural buluyor'
      when v.yeni_varyant is null then 'Z4 bugün bulunuyor, YENİ KURAL ÇÖZEMİYOR'
      when v.bugun_varyant <> v.yeni_varyant then 'Z5 FARKLI VARYANT (bugün ≠ yeni)'
      when not bv.aktif or exists (select 1 from public.stk_renk r where r.id = bv.renk_id and not r.aktif) or exists (select 1 from public.stk_olcu o where o.id = bv.olcu_id and not o.aktif) then 'Z6 aynı varyant ama PASİF (varyant ya da renk / ölçü kaydı)'
      when v.renk_yt and v.renk_id is not null then 'A2 AYNI varyant — rengi yer tutucu, satırdaki kimlik yok sayıldı (renksiz varyant)'
      else 'A1 AYNI varyant'
    end as sonuc
  from v left join public.stk_varyant bv on bv.id = v.bugun_varyant
),
fark as (select k.*, row_number() over (order by k.urun_ad, k.sira) as rn from k where k.sonuc !~ '^A')
select 1 as bolum, 'ÖZET' as baslik, 'reçete satırı' as sinif, (select count(*) from k)::text as adet, 'reçetesi olan ürün: ' || (select count(distinct urun_id) from k)::text as ayrinti
union all select 1, 'ÖZET', 'bugün ve yeni kural AYNI varyanta ulaşıyor', (select count(*) from k where sonuc ~ '^A')::text, 'farklı / çözülemeyen: ' || (select count(*) from fark)::text
union all select 2, 'KARŞILAŞTIRMA', sonuc, count(*)::text, 'ürün: ' || count(distinct urun_id)::text from k group by sonuc
union all select 3, 'YER TUTUCU RENK + DOLU KİMLİK', urun_ad || ' → ' || coalesce(ham_ad, '?') || ' · ölçü "' || coalesce(beden, '') || '"',
       count(*)::text || ' satır',
       'reçete: renk "' || coalesce(max(renk), '') || '", kimlik ' || coalesce(max(kimlik_ad) || ' [' || max(kimlik_tur) || case when bool_and(kimlik_aktif) then '' else ', pasif' end || ']', 'KAYIT YOK')
         || ' → bugün bulunan varyant: ' || coalesce(string_agg(distinct bugun_varyant, ','), 'YOK') || ' · rengi: ' || coalesce(max(bv_renk_ad), 'RENKSİZ (renk bağı yok)') || ' · ölçüsü: ' || coalesce(max(bv_olcu_ad), 'ölçüsüz')
         || ' · varyant ' || case when bool_and(coalesce(bv_aktif, false)) then 'etkin' else 'PASİF / yok' end || ' · yeni kural: ' || case when count(distinct yeni_varyant) = 1 and max(yeni_varyant) = max(bugun_varyant) then 'AYNI varyant' else 'FARKLI / çözülemedi' end
  from k where renk_yt and renk_id is not null group by urun_ad, ham_ad, beden
union all select 4, 'YER TUTUCU ADLI KAYIT', 'renk kaydı "' || r.ad || '" [' || r.tur || case when r.aktif then '' else ', pasif' end || '] · kimlik sonu …' || right(r.id, 4),
       (select count(*) from public.stk_varyant vv where vv.renk_id = r.id)::text || ' varyant',
       'bu kayda bağlı varyant sayısı (0 ise kayıt yalnız Tanımlar / reçete kimliğinde duruyor; renksiz varyantların renk bağı boş) · reçetede bu kimliği taşıyan satır: '
         || (select count(*) from satir s where s.renk_id = r.id)::text from public.stk_renk r where public.stk_yer_tutucu_mu(r.ad)
union all select 4, 'YER TUTUCU ADLI KAYIT', 'ölçü kaydı "' || o.ad || '" [' || o.tur || case when o.aktif then '' else ', pasif' end || ']',
       (select count(*) from public.stk_varyant vv where vv.olcu_id = o.id)::text || ' varyant', 'bu kayda bağlı varyant sayısı' from public.stk_olcu o where public.stk_yer_tutucu_mu(o.ad)
union all select 4, 'YER TUTUCU ADLI KAYIT', 'Tanımlar''daki renk listesinde adı yer tutucu olan kayıt', (select count(*) from public.tanimlar t cross join lateral jsonb_array_elements(coalesce(t.veri -> 'renkler', '[]'::jsonb)) x where public.stk_yer_tutucu_mu(x ->> 'ad'))::text, 'ekranda renk seçilmeyen satıra bu kaydın kimliği yazılmış olabilir'
union all select 5, 'MAMUL BEDENİ KAPSAMI', case when public.stk_yer_tutucu_mu(mamul_beden) or public.stk_nrm(mamul_beden) = public.stk_nrm('Tüm Bedenler') then 'kapsam: BÜTÜN BEDENLER (seçenek; beden adı değil)'
         when exists (select 1 from public.stk_varyant vv join public.stk_olcu o on o.id = vv.olcu_id where vv.urun_id = k.urun_id and public.stk_nrm(o.ad) = public.stk_nrm(k.mamul_beden)) then 'tek beden — mamulde VAR'
         else 'tek beden — mamulde YOK (gerçek eksik)' end, count(*)::text, 'ürün: ' || count(distinct urun_id)::text from k group by 3
union all select 5, 'HAMMADDE ÖLÇÜSÜ KAPSAMI', case when olcu_yt then 'ölçüsüz hammadde (yer tutucu; ölçü adı değil)' when olcu_aday = 1 then 'tek ölçü — hammaddede VAR (tek kayıt)' when olcu_aday = 0 then 'tek ölçü — hammaddede YOK (gerçek eksik)' else 'aynı adla birden çok ölçü kaydı' end, count(*)::text, 'ürün: ' || count(distinct urun_id)::text from k group by 3
union all select 6, 'DOLDURULACAK (yalnız kimlik; karar ve onay sonrası)', 'hammadde ölçü kimliği yazılabilir satır', (select count(*) from k where sonuc ~ '^A' and not olcu_yt and olcu_aday = 1)::text, 'ölçüsüz (gerekmez): ' || (select count(*) from k where olcu_yt)::text
union all select 6, 'DOLDURULACAK (yalnız kimlik; karar ve onay sonrası)', 'renk kimliği zaten doğru satır', (select count(*) from k where sonuc ~ '^A1' and not renk_yt and renk_id is not null)::text, 'renk kimliği boş olup yazılabilir: ' || (select count(*) from k where sonuc ~ '^A1' and not renk_yt and renk_id is null)::text
union all select 6, 'DOLDURULACAK (yalnız kimlik; karar ve onay sonrası)', 'rengi yer tutucu, kimlik alanı dolu (yok sayılır; boşaltma ayrı karar)', (select count(*) from k where renk_yt and renk_id is not null)::text, ''
union all select 8, 'FARK ' || lpad(rn::text, 3, '0'), f.urun_ad || ' · satır ' || f.sira || ' → ' || coalesce(f.ham_ad, f.hammadde_ad_yazan, '?'),
       f.sonuc, 'renk "' || coalesce(f.renk, '') || '"' || case when f.renk_id is not null then ' [kimlik: ' || coalesce(f.kimlik_ad, 'KAYIT YOK') || ']' else '' end || ' · ölçü "' || coalesce(f.beden, '') || '" · bugün: ' || coalesce(f.bugun_varyant, 'yok') || ' · yeni: ' || coalesce(f.yeni_varyant, 'yok')
  from fark f where f.rn <= 200
order by 1, 2, 3;
