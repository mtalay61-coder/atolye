-- TOPLU ONARIM TARAMASI — SALT OKUR (28 Kasım). Hiçbir şey yazmaz, hiçbir şeyi düzeltmez.
-- Bütün hammadde varyantları, renk / ölçü kayıtları ve bütün reçete satırları taranır; her bulgu üç sınıftan birine konur:
--   1 KESİN DÜZELTİLEBİLİR — tek bir hedef var, ikiz oluşmaz; değişiklik yalnız bir bağ alanıdır (önce → sonra yazılı).
--   2 KARAR GEREKLİ         — veri tek başına doğruyu söylemiyor (birden çok aday, ikiz riski, ya da hedef yok).
--   3 DEĞİŞMEYECEK          — bilgi: kullanılmayan / zararsız kayıt; onarım planına girmez.
-- "bağlantı" sütunu: etkilenen varyanttaki geçerli / iptal hareket, net stok, ürünün harici barkod satırı ve rezervasyonu.
-- Hiçbir öneri varyant kimliğini, miktarı, hareketi, barkodu ya da adı değiştirmez; silme / birleştirme / yeni varyant önerilmez.
with
u as (select id, ad, stok_no, kategori, coalesce(nullif(btrim(olcu_tipi), ''), 'Beden') as tip, malzeme_tipi, recete, harici_barkodlar from public.urunler),
v as (select sv.id, sv.urun_id, sv.renk_id, sv.olcu_id, sv.aktif, r.ad as renk, r.aktif as renk_aktif, r.tur as renk_tur, o.ad as olcu, o.tur as olcu_tur, o.aktif as olcu_aktif,
        (select x.id from public.stk_renk x where public.stk_nrm(x.ad) = public.stk_nrm(r.ad) order by x.aktif desc, case x.tur when 'model' then 0 when 'renk' then 1 else 2 end, x.id limit 1) as renk_cozum,
        (select count(*) from public.stk_renk x where x.aktif and x.id <> sv.renk_id and public.stk_nrm(x.ad) = public.stk_nrm(r.ad)) as renk_etkin_baska,
        (select count(*) from public.stk_hareket h where h.varyant_id = sv.id and not coalesce(h.iptal, false)) as h_gecerli, (select count(*) from public.stk_hareket h where h.varyant_id = sv.id and coalesce(h.iptal, false)) as h_iptal,
        (select coalesce(sum(h.miktar) filter (where not coalesce(h.iptal, false)), 0) from public.stk_hareket h where h.varyant_id = sv.id) as net
   from public.stk_varyant sv left join public.stk_renk r on r.id = sv.renk_id left join public.stk_olcu o on o.id = sv.olcu_id),
vb as (select v.*, u.ad as urun, u.stok_no, u.tip, u.kategori,
         'hareket ' || v.h_gecerli || ' geçerli / ' || v.h_iptal || ' iptal · net ' || v.net
         || ' · harici barkod satırı ' || (select count(*) from jsonb_array_elements(case when jsonb_typeof(u.harici_barkodlar) = 'array' then u.harici_barkodlar else '[]'::jsonb end) b
                                             where coalesce(public.stk_nrm(b ->> 'renk'), '') = coalesce(public.stk_nrm(v.renk), '') and coalesce(public.stk_nrm(b ->> 'beden'), '') = coalesce(public.stk_nrm(v.olcu), ''))
         || ' · reçetede bu hammadde ' || (select count(*) from u m, jsonb_array_elements(case when jsonb_typeof(m.recete) = 'array' then m.recete else '[]'::jsonb end) t where t ->> 'hammaddeUrunId' = v.urun_id) || ' satır' as bag
         from v join u on u.id = v.urun_id),
rs as (select m.id as urun_id, m.ad as urun, m.stok_no, t.sira, t.r, t.r ->> 'hammaddeUrunId' as ham, t.r ->> 'renk' as renk, t.r ->> 'renkId' as renk_id, t.r ->> 'mamulRenk' as mamul_renk, t.r ->> 'mamulRenkId' as mamul_renk_id, t.r ->> 'beden' as beden
         from u m, jsonb_array_elements(case when jsonb_typeof(m.recete) = 'array' then m.recete else '[]'::jsonb end) with ordinality t(r, sira)),
-- ölçü grubu çelişkisi: hedef = ürünün grubundaki aynı adlı ölçü kaydı
og as (select vb.*, (select count(*) from public.stk_olcu x where x.tur = vb.tip and x.aktif and public.stk_nrm(x.ad) = public.stk_nrm(vb.olcu)) as hedef_say,
              (select min(x.id) from public.stk_olcu x where x.tur = vb.tip and x.aktif and public.stk_nrm(x.ad) = public.stk_nrm(vb.olcu)) as hedef
         from vb where vb.tip in ('Beden', 'Boyut') and vb.olcu_tur in ('Beden', 'Boyut') and vb.olcu_tur <> vb.tip),
-- reçete: hammadde rengi ad–kimlik çelişkisi; hedef = o hammaddenin, satırdaki ADI taşıyan varyantının renk kaydı
rc as (select rs.*, hr.ad as kimlik_ad, (select h.ad from u h where h.id = rs.ham) as ham_ad,
              (select count(distinct x.renk_id) from v x where x.urun_id = rs.ham and public.stk_nrm(x.renk) = public.stk_nrm(rs.renk)) as ad_aday,
              (select min(x.renk_id) from v x where x.urun_id = rs.ham and public.stk_nrm(x.renk) = public.stk_nrm(rs.renk)) as ad_hedef,
              (select count(*) from v x where x.urun_id = rs.ham and x.renk_id = rs.renk_id) as kimlik_varyant
         from rs left join public.stk_renk hr on hr.id = rs.renk_id
        where coalesce(rs.renk_id, '') <> '' and (hr.id is null or public.stk_nrm(hr.ad) is distinct from public.stk_nrm(rs.renk))),
b(sinif, tur, urun, kayit, once, sonra, gerekce, baglanti) as (
  -- A · ölçü grubu
  select case when og.hedef_say = 1 and not exists (select 1 from v x where x.urun_id = og.urun_id and coalesce(x.renk_id, '') = coalesce(og.renk_id, '') and x.olcu_id = og.hedef) then '1 KESİN DÜZELTİLEBİLİR' else '2 KARAR GEREKLİ' end,
         'A ölçü grubu', og.urun || ' [' || coalesce(og.stok_no::text, '-') || '] · ' || og.kategori, 'varyant ' || og.id || ' · renk ' || coalesce(og.renk, '(yok)') || ' · ölçü "' || og.olcu || '"',
         'olcu_id ' || og.olcu_id || ' [' || og.olcu_tur || ']', case when og.hedef_say = 1 then 'olcu_id ' || og.hedef || ' [' || og.tip || ']' else '(belirlenemedi)' end,
         'ürün kartının ölçü tipi ' || og.tip || '; varyant ' || og.olcu_tur || ' kaydına bağlı' || case when og.hedef_say = 0 then ' · ' || og.tip || ' grubunda bu adla etkin kayıt YOK' when og.hedef_say > 1 then ' · ' || og.tip || ' grubunda bu adla ' || og.hedef_say || ' etkin kayıt (belirsiz)'
           when exists (select 1 from v x where x.urun_id = og.urun_id and coalesce(x.renk_id, '') = coalesce(og.renk_id, '') and x.olcu_id = og.hedef) then ' · hedef kayda bağlı varyant ZATEN var (ikiz olurdu)' else ' · hedef tek, ikiz yok' end, og.bag from og
  union all
  -- B · varyantın renk kaydı pasif ya da adı başka kayda çözülüyor
  select case when vb.renk_etkin_baska = 1 and not vb.renk_aktif and not exists (select 1 from v x where x.urun_id = vb.urun_id and x.renk_id = vb.renk_cozum and coalesce(x.olcu_id, '') = coalesce(vb.olcu_id, '')) then '2 KARAR GEREKLİ' when vb.renk_cozum = vb.renk_id then '3 DEĞİŞMEYECEK' else '2 KARAR GEREKLİ' end,
         'B varyantın renk kaydı', vb.urun || ' [' || coalesce(vb.stok_no::text, '-') || '] · ' || vb.kategori, 'varyant ' || vb.id || ' · renk "' || vb.renk || '" · ölçü ' || coalesce(vb.olcu, '(yok)'),
         'renk_id ' || vb.renk_id || case when vb.renk_aktif then ' [etkin]' else ' [PASİF]' end, case when vb.renk_cozum <> vb.renk_id then 'öneri: renk_id ' || vb.renk_cozum || ' [aynı adlı etkin kayıt]' else '(değişmez)' end,
         case when vb.renk_cozum <> vb.renk_id then 'ad sunucuda başka kayda çözülüyor: adla gelen işlem bu varyantı bulamaz' else 'renk kaydı pasif ama bu adın tek karşılığı' end
           || case when exists (select 1 from v x where x.urun_id = vb.urun_id and x.renk_id = vb.renk_cozum and x.id <> vb.id and coalesce(x.olcu_id, '') = coalesce(vb.olcu_id, '')) then ' · üründe önerilen kayda bağlı varyant ZATEN var (ikiz)' else '' end
           || ' · doğru rengin hangisi olduğu üretim bilgisidir', vb.bag
    from vb where vb.renk_id is not null and (not vb.renk_aktif or vb.renk_cozum <> vb.renk_id)
  union all
  -- C · reçete satırında hammadde rengi ad–kimlik çelişkisi
  select '2 KARAR GEREKLİ', 'C reçete renk ad–kimlik', rc.urun || ' [' || coalesce(rc.stok_no::text, '-') || ']', 'reçete satırı ' || rc.sira || ' · hammadde ' || coalesce(rc.ham_ad, '(yok)') || ' · mamul rengi ' || coalesce(rc.mamul_renk, '-'),
         'renk "' || coalesce(rc.renk, '') || '" · renkId ' || rc.renk_id || ' → ' || coalesce('"' || rc.kimlik_ad || '"', '(kayıt yok)'),
         case when rc.ad_aday = 1 then 'ADA göre: renkId ' || rc.ad_hedef else 'ADA göre hedef ' || rc.ad_aday || ' aday' end || ' ║ KİMLİĞE göre: renk adı "' || coalesce(rc.kimlik_ad, '?') || '"',
         'ad ile kimlik farklı rengi gösteriyor; hammaddede adla ' || rc.ad_aday || ' renk kaydı, kimlikle ' || rc.kimlik_varyant || ' varyant · hangisinin doğru olduğu üretim bilgisidir', ''
    from rc
  union all
  -- D · reçete satırında mamul rengi ad–kimlik çelişkisi
  select '2 KARAR GEREKLİ', 'D reçete mamul rengi ad–kimlik', rs.urun || ' [' || coalesce(rs.stok_no::text, '-') || ']', 'reçete satırı ' || rs.sira,
         'mamulRenk "' || coalesce(rs.mamul_renk, '') || '" · mamulRenkId ' || rs.mamul_renk_id || ' → ' || coalesce('"' || mr.ad || '"', '(kayıt yok)'), '(belirlenemedi)', 'mamul rengi adı ile kimliği farklı', ''
    from rs left join public.stk_renk mr on mr.id = rs.mamul_renk_id where coalesce(rs.mamul_renk_id, '') <> '' and (mr.id is null or public.stk_nrm(mr.ad) is distinct from public.stk_nrm(rs.mamul_renk))
  union all
  -- E · reçete satırının hammaddesi yok
  select '2 KARAR GEREKLİ', 'E reçete hammaddesi yok', rs.urun || ' [' || coalesce(rs.stok_no::text, '-') || ']', 'reçete satırı ' || rs.sira, 'hammaddeUrunId ' || coalesce(rs.ham, '(boş)'), '(belirlenemedi)', 'hammadde ürünü bulunamadı', ''
    from rs where coalesce(rs.ham, '') = '' or not exists (select 1 from u h where h.id = rs.ham)
  union all
  -- F · aynı üründe aynı adla birden çok varyant (ikiz)
  select '2 KARAR GEREKLİ', 'F ikiz varyant', min(vb.urun) || ' [' || coalesce(min(vb.stok_no)::text, '-') || ']', 'renk "' || coalesce(min(vb.renk), '-') || '" · ölçü "' || coalesce(min(vb.olcu), '-') || '" ×' || count(*),
         string_agg(vb.id || ' (net ' || vb.net || ', hareket ' || vb.h_gecerli || ')', ' ; ' order by vb.id), '(otomatik birleştirme yok)', 'aynı ürün, aynı ad, farklı renk / ölçü kaydı', ''
    from vb group by vb.urun_id, coalesce(public.stk_nrm(vb.renk), ''), coalesce(public.stk_nrm(vb.olcu), '') having count(*) > 1
  union all
  -- G · aynı adla birden çok ETKİN renk kaydı
  select case when count(*) filter (where n > 0) <= 1 then '3 DEĞİŞMEYECEK' else '2 KARAR GEREKLİ' end, 'G aynı adla birden çok etkin renk', '(Tanımlar)', '"' || min(ad) || '" ×' || count(*),
         string_agg(id || ' [' || tur || '] varyant ' || n || ' · reçete ' || rn, ' ; ' order by id), '(otomatik birleştirme / silme yok)',
         case when count(*) filter (where n > 0) <= 1 then 'yalnız biri kullanılıyor; kullanılmayan kayıt eşleşmeye girmez' else 'birden çoğu kullanılıyor — hangisinin geçerli olduğu karar ister' end, ''
    from (select s.id, s.ad, s.tur, (select count(*) from v x where x.renk_id = s.id) n, (select count(*) from rs where rs.renk_id = s.id or rs.mamul_renk_id = s.id) rn from public.stk_renk s where s.aktif) q group by public.stk_nrm(ad) having count(*) > 1
  union all
  -- H · aynı grupta aynı adla birden çok ETKİN ölçü kaydı
  select '2 KARAR GEREKLİ', 'H aynı grupta aynı adla birden çok etkin ölçü', '(Tanımlar)', '"' || min(o.ad) || '" [' || o.tur || '] ×' || count(*), string_agg(o.id, ' ; ' order by o.id), '(otomatik birleştirme / silme yok)', 'grup içinde ad belirsiz', ''
    from public.stk_olcu o where o.aktif and o.tur in ('Beden', 'Boyut') group by o.tur, public.stk_nrm(o.ad) having count(*) > 1
  union all
  -- I · pasif varyant / pasif ölçü kaydına bağlı varyant (bilgi)
  select '3 DEĞİŞMEYECEK', 'I pasif varyant ya da pasif ölçü kaydı', vb.urun || ' [' || coalesce(vb.stok_no::text, '-') || '] · ' || vb.kategori, 'varyant ' || vb.id || ' · renk ' || coalesce(vb.renk, '(yok)') || ' · ölçü ' || coalesce(vb.olcu, '(yok)'),
         case when not vb.aktif then 'varyant PASİF' else 'varyant etkin' end || case when vb.olcu_id is not null and not vb.olcu_aktif then ' · ölçü kaydı PASİF' else '' end, '(değişmez)', 'pasiflik bilerek yapılmış olabilir; onarım kapsamında değil', vb.bag
    from vb where vb.kategori = 'Hammadde' and (not vb.aktif or (vb.olcu_id is not null and not vb.olcu_aktif))
  union all
  select '0 ÖZET', 'taranan', '', 'ürün ' || (select count(*) from u) || ' (hammadde ' || (select count(*) from u where kategori = 'Hammadde') || ') · varyant ' || (select count(*) from v) || ' (hammadde ' || (select count(*) from vb where kategori = 'Hammadde') || ')',
         'reçete satırı ' || (select count(*) from rs) || ' · renk kaydı ' || (select count(*) from public.stk_renk) || ' · ölçü kaydı ' || (select count(*) from public.stk_olcu), '', '', ''
)
select sinif, tur, urun, kayit, once, sonra, gerekce, baglanti from b order by 1, 2, 3, 4;
