-- =====================================================================================================================
--  100-canli-yalniz-mamul-teslim-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, fonksiyon kurmaz, paket gerektirmez (1 Aralık).
--  Soru: tek fiş defterindeki (ÜRT-…) üretim teslim fişlerinden hangileri mamulü stoğa ekleyip HİÇ hammadde düşmedi?
--  Bunlar HATA DEĞİL, İNCELEME ADAYIDIR: reçetede o proses için satır yoksa (ör. Kesim'de düşülen bir ürünün Dikim teslimi) yalnız
--  mamul yazmak doğrudur. Sunucu (Paket R 11) da bu ayrımı yapamaz: beklenen tüketimi teslim anındaki reçeteden istemciyle aynı
--  kuralla hesaplar; reçetede bu üretimin rengine / bedenine uyan satır yoksa beklenen boştur ve yalnız mamul yazan teslim kabul edilir.
--  Kurallar:
--    * Geçerli ve iptal edilmiş fişler AYRI gösterilir (iptal: fiş ya da bütün satırları iptal). İptaller yalnız iz içindir.
--    * Aday: fişte mamul (üretimin ürünü) girişi var, üretimin ürünü olmayan hiçbir eksi (çıkış) satırı yok. İşçilik / para satırı
--      sayılmaz (stok hareketi değil).
--    * Reçete bilgisi BUGÜNKÜ reçetedir ve yalnız BİLGİ olarak verilir — teslim anındaki reçete farklı olabilir. Bugün eşleşen satır
--      "o gün de vardı" sayılmaz. Tek ipucu satır kimliğindeki oluşturma zamanı (uygulama kimliği Date.now() taban 36 ile üretir):
--      satır teslimden SONRA oluşturulduysa teslim anında o kimlikle yoktu. Önce oluşturulduysa bile sonradan DÜZENLENMİŞ olabilir
--      (renk / beden / proses değişimi kimliği değiştirmez) — bu durumda sonuç "belirsiz" kalır.
--    * Eşleşme kuralı (yaklaşık, istemci 055 / sunucu rct_mamul_renk_uygun ile aynı yön): satırda ve üretimde renk kimliği ikisi de
--      varsa kimlikle, değilse adla. Kimlik birleştirme (renk takma adları) burada YAPILMAZ → "bugün eşleşmiyor" de yalnız ipucudur.
--  Sütunlar: durum · sınıf · fiş · tarih (UTC) · istemci işareti · üretim · ürün · üretim rengi · proses · mamul + · bugünkü reçete.
--  Ürün / üretim adları sizin verinizdir; paylaşmadan önce bakın. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with fis as (
  select f.id, f.uretim_id, f.olusturma, f.iptal as fis_iptal, coalesce(f.ek, '{}'::jsonb) as fek
    from public.stk_fis f
   where f.id like 'ÜRT-%' and f.uretim_id is not null
),
satir as (
  select x.id, x.uretim_id, x.olusturma, x.fek, u.id as u_var, u.urun_id, u.renk as u_renk, coalesce(u.takip_kodu, u.siparis_no) as takip, u.siparis_no as u_sno,
         nullif(btrim(coalesce(u.ek ->> 'renkId', '')), '') as u_renk_id,
         count(h.id) as hareket,
         count(h.id) filter (where coalesce(h.iptal, false)) as iptal_hareket,
         -- Üretim kaydı silinmişse ürün kimliği yok: artı satırların toplamı ve ürünü (mamul olduğu varsayılmaz, yalnız gösterilir).
         coalesce(sum(h.miktar) filter (where h.miktar > 0 and (u.urun_id is null or h.urun_id = u.urun_id)), 0) as mamul_giris,
         min(h.urun_id) filter (where h.miktar > 0) as arti_urun,
         count(h.id) filter (where (u.urun_id is null or h.urun_id <> u.urun_id) and h.miktar < 0) as hammadde_cikis,
         x.fis_iptal,
         min(h.ek ->> 'uretimFisAdi') filter (where h.miktar > 0 and (u.urun_id is null or h.urun_id = u.urun_id)) as giris_adi
    from fis x
    left join public.uretim u on u.id = x.uretim_id
    left join public.stk_hareket h on h.fis_id = x.id
   group by x.id, x.uretim_id, x.olusturma, x.fek, x.fis_iptal, u.id, u.urun_id, u.renk, u.takip_kodu, u.siparis_no, u.ek
),
aday as (
  select s.*,
         -- Silinen üretimde (uretim kaydı yok) ürün fişin mamul satırından bulunamaz: ürün kimliği ancak üretim kaydında. O zaman aday
         -- ölçütü "hiç eksi satır yok ve artı satır var" olur (aşağıda), sınıf "üretim kaydı yok".
         case when s.fis_iptal or (s.hareket > 0 and s.iptal_hareket = s.hareket) then 'İPTAL' else 'GEÇERLİ' end as durum,
         -- Proses: fişin ekinden (1.744.69+); yoksa mamul satırının eski adından ("<sipariş no>-<proses>[-atama eki]-Giriş").
         coalesce(nullif(s.fek ->> 'proses', ''),
                  case when s.u_sno is not null and left(coalesce(s.giris_adi, ''), length(s.u_sno) + 1) = s.u_sno || '-'
                       then nullif(regexp_replace(substr(s.giris_adi, length(s.u_sno) + 2), '-Giriş', ''), '') end,
                  '(satır adı: ' || s.giris_adi || ')') as proses
    from satir s
),
aday2 as (
  select a.* from aday a
   where (a.u_var is not null and a.mamul_giris > 0 and a.hammadde_cikis = 0)
      or (a.u_var is null and a.hammadde_cikis = 0
          and exists (select 1 from public.stk_hareket h where h.fis_id = a.id and h.miktar > 0))
),
-- BUGÜNKÜ reçete: proses satırları ve üretimin rengine uyanlar; kimlikten oluşturma zamanı (recete-<taban36>-xxxx).
rec as (
  select a.id as fis_id, r.x,
         (coalesce(r.x ->> 'proses', '') = coalesce(a.proses, '')) as proses_uyar,
         case when nullif(btrim(coalesce(r.x ->> 'mamulRenkId', '')), '') is not null and a.u_renk_id is not null
              then r.x ->> 'mamulRenkId' = a.u_renk_id
              else coalesce(r.x ->> 'mamulRenk', '') = coalesce(a.u_renk, '') end as renk_uyar,
         (select to_timestamp(sum((position(ch in '0123456789abcdefghijklmnopqrstuvwxyz') - 1)::numeric * power(36::numeric, length(z.t) - i)) / 1000.0)
            from (select split_part(coalesce(r.x ->> 'id', ''), '-', 2) as t) z, generate_series(1, length(z.t)) i, substr(z.t, i, 1) ch
           where length(z.t) between 6 and 10 and translate(z.t, '0123456789abcdefghijklmnopqrstuvwxyz', '') = '') as satir_olusturma
    from aday2 a
    join public.uretim u on u.id = a.uretim_id
    join public.urunler p on p.id = u.urun_id
   cross join lateral jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) as r(x)
),
rec_ozet as (
  select fis_id,
         count(*) filter (where proses_uyar) as proses_satiri,
         count(*) filter (where proses_uyar and renk_uyar) as eslesen,
         min(satir_olusturma) filter (where proses_uyar and renk_uyar) as eslesen_ilk,
         max(satir_olusturma) filter (where proses_uyar and renk_uyar) as eslesen_son,
         string_agg(case when proses_uyar then coalesce(x ->> 'hammaddeAd', x ->> 'hammaddeUrunId', '?') || ' · mamul rengi ' || coalesce(x ->> 'mamulRenk', '-')
                         || ' · mamul bedeni ' || coalesce(x ->> 'mamulBeden', '-') || ' · miktar ' || coalesce(x ->> 'miktar', '?')
                         || ' · oluşturma ' || coalesce(to_char(satir_olusturma at time zone 'UTC', 'DD.MM HH24:MI'), 'kimlikten okunamadı')
                         || case when renk_uyar then ' (bugün renk uyar)' else ' (bugün renk uymaz)' end end, ' | ') as satirlar
    from rec group by fis_id
),
sonuc as (
  select a.durum,
         case when a.durum = 'İPTAL' then 'iz (iptal edilmiş — stokta etkisi yok)'
              when a.u_var is null then 'üretim kaydı yok — reçeteyle karşılaştırılamaz, elle incele'
              when coalesce(o.proses_satiri, 0) = 0 then 'bugünkü reçetede bu proses için satır yok — meşru olabilir (tüketim başka proseste?)'
              when coalesce(o.eslesen, 0) = 0 then 'EŞLEŞME HATASI ADAYI — bugün proses satırı var, hiçbiri bu üretimin rengine uymuyor'
              when o.eslesen_ilk is not null and o.eslesen_ilk > a.olusturma then 'eşleşen satır(lar) teslimden SONRA oluşturulmuş — teslim anında o kimlikle yoktu'
              else 'BELİRSİZ — bugün eşleşen satır var ve teslimden önce oluşturulmuş; satır sonradan düzenlenmiş ya da beden uymamış olabilir'
         end as sinif,
         a.id as fis, to_char(a.olusturma at time zone 'UTC', 'YYYY-MM-DD HH24:MI') as tarih_utc,
         case when a.fek ->> 'receteTuketimi' = 'true' then 'işaretli (1.744.69+)' else 'işaretsiz (eski istemci)' end as istemci,
         case when a.olusturma >= timestamptz '2026-12-01 11:21:00+00' then '1.744.90 yayını sonrası' else 'yayın öncesi' end as donem,
         coalesce(a.takip, '(üretim yok: ' || a.uretim_id || ')') as uretim, coalesce(p.ad, a.urun_id, '?') as urun, coalesce(a.u_renk, '?') as uretim_rengi,
         coalesce(a.proses, '?') as proses, a.mamul_giris as mamul_arti,
         coalesce(o.proses_satiri, 0) || ' proses satırı, ' || coalesce(o.eslesen, 0) || ' bugün uyan' || coalesce(' — ' || o.satirlar, '') as bugunku_recete_yalniz_bilgi
    from aday2 a
    left join rec_ozet o on o.fis_id = a.id
    left join public.urunler p on p.id = coalesce(a.urun_id, a.arti_urun)
)
select sira, durum, sinif, fis, tarih_utc, istemci, donem, uretim, urun, uretim_rengi, proses, mamul_arti, bugunku_recete_yalniz_bilgi from (
  select case when durum = 'GEÇERLİ' then 1 else 2 end as sira, * from sonuc
  union all
  select 0, 'ÖZET', 'geçerli aday ' || (select count(*) from sonuc where durum = 'GEÇERLİ') || ' · iptal aday ' || (select count(*) from sonuc where durum = 'İPTAL')
         || ' · taranan ÜRT üretim fişi ' || (select count(*) from fis), null, null, null, null, null, null, null, null, null, null
) t
order by sira, tarih_utc, fis;
