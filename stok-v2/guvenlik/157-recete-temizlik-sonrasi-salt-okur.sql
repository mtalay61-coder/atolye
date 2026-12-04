-- =====================================================================================================================
--  157-recete-temizlik-sonrasi-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz (4 Aralık).
--  Durum: kullanıcı reçetelerin hepsini sildi ("alt yapı temiz şekilde tekrardan girmek için"). Yeniden girişten ÖNCE üç soru:
--    1  Reçete gerçekten boş mu?   (kart başına satır sayısı; boş değilse hangi kartlarda kaldı)
--    2  Açık iş var mı?            Verilmiş, teslim alınmamış iş + mamulünün reçetesi şimdi boş → teslimde reçeteye bağlı tüketim
--                                  üretilemez. Bu işlerin teslimi reçete yeniden girilene kadar BEKLETİLMELİ (aksi hâlde mamul girer,
--                                  hammadde düşmez ya da sunucu reddeder). Liste: emir, proses, verilen malzeme var mı.
--    3  Hammadde kartlarının kullanım kilidi var mı?  156'nın kullanım tanımıyla (stok hareketi · rezervasyon · reçete · üretimde verilen malzeme ·
--                                  tamir · ambalaj tercihi) kart başına İLK neden; boş = kilitsiz → kartın renk / ölçü YAPISI değiştirilebilir
--                                  (bu, mevcut varyantların her seçeneğe uyduğu demek DEĞİL — uyum 159'da). Rezervasyon yalnız BEKLEYENSE sayılır (156).
--  156 kurulu olmasa da çalışır (yeni sütun / işlev okunmaz). SQL Editor: tamamını yapıştırıp Run. Tek tablo: sira | bolum | anahtar | ayrinti.
-- =====================================================================================================================
with rec as (
  select p.id, p.ad, p.kategori, jsonb_array_length(p.recete) as n
    from public.urunler p where jsonb_typeof(p.recete) = 'array' and jsonb_array_length(p.recete) > 0
),
acik as (
  select a.id as atama_id, a.proses, u.siparis_no, u.urun_id, m.ad as mamul_ad,
         coalesce(jsonb_typeof(m.recete) = 'array' and jsonb_array_length(m.recete) > 0, false) as recete_var,
         (jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' and a.ek -> 'verilenHammaddeler' <> '{}'::jsonb) as verilen_var
    from public.uretim_atamalari a join public.uretim u on u.id = a.uretim_id left join public.urunler m on m.id = u.urun_id
   where coalesce(a.verildi_mi, false) and not coalesce(a.tamamlandi_mi, false)
),
ham as (
  select h.id, h.ad,
    case
      when exists (select 1 from public.stk_hareket x where x.urun_id = h.id and not x.iptal) then 'stok hareketi var'
      -- REZERVASYON (4 Aralık, 158 canlı: 25 satırın 25'i yetim): yalnız GERÇEKTEN BEKLEYEN ihtiyaç kilitler — kalan > 0 ve bağlı
      -- üretim duruyor (ya da üretim numarası yok). Uygulamanın kendi görünümüyle aynı kural (020 gecerliRezervasyonlar: üretimi
      -- listede olmayan rezervasyon kapanmış sayılır). Yetim / tamamen tüketilmiş satır kartı kilitlemez; tüketildiyse stok hareketi
      -- zaten ilk koşulda kilitler.
      when exists (select 1 from public.stok_rezervasyonlari s where s.urun_id = h.id
                    and coalesce(s.miktar, 0) - coalesce(s.tuketilen, 0) > 0
                    and (nullif(btrim(coalesce(s.uretim_no, '')), '') is null
                         or exists (select 1 from public.uretim ur
                                    where ur.siparis_no::text = s.uretim_no::text
                                       -- BELİRSİZ BAĞ GÜVENLİ YÖNE (4 Aralık, kullanıcı: "boşluklu numarayı uygulama da yetim sayıyor diye güvenli
                                       -- kabul etmeyelim"): numara birebir tutmasa da boşluk / büyük-küçük harf / baştaki sıfırlar atılınca
                                       -- tutuyorsa ya da üretimin KİMLİĞİNE eşitse rezervasyon bağlı SAYILIR ve kartı kilitler. Yalnız hiçbir
                                       -- biçimde üretime bağlanamayan satır yetimdir. Liste: 158 bölüm 4 (otomatik eşleştirme / temizlik yok).
                                       or lower(regexp_replace(btrim(ur.siparis_no::text), '^0+', '')) = lower(regexp_replace(btrim(s.uretim_no::text), '^0+', ''))
                                       or ur.id::text = btrim(s.uretim_no::text)))) then 'stok rezervasyonu var'
      when exists (select 1 from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) x
                    where x ->> 'hammaddeUrunId' = h.id) then 'bir reçetede hammadde'
      when exists (select 1 from public.uretim_atamalari a,
                          jsonb_each(case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end) kv
                    where split_part(kv.key, '|', 1) = h.id or kv.value ->> 'urunId' = h.id) then 'üretimde verilen malzeme'
      when exists (select 1 from public.uretim_atamalari a
                    where jsonb_typeof(a.tamir_hammaddeler) = 'array' and a.tamir_hammaddeler ? h.id) then 'tamir işinde seçilen hammadde'
      when exists (select 1 from public.siparisler s where strpos(s.ambalaj::text, to_jsonb(h.id)::text) > 0)
        or exists (select 1 from public.siparis_kalemleri k where strpos(k.ambalaj::text, to_jsonb(h.id)::text) > 0)
        or exists (select 1 from public.uretim u where strpos(u.ambalaj::text, to_jsonb(h.id)::text) > 0) then 'sipariş / üretim ambalaj tercihinde'
    end as neden
    from public.urunler h where coalesce(h.kategori, '') <> 'Mamul'
)
select 1 as sira, '1 reçete' as bolum, 'özet' as anahtar,
       format('reçetesi dolu kart %s · toplam satır %s', (select count(*) from rec), (select coalesce(sum(n), 0) from rec)) as ayrinti
union all
select 2, '1 reçete', r.ad, format('%s satır (%s) — silinmemiş', r.n, coalesce(r.kategori, '?')) from rec r
union all
select 3, '2 açık iş', 'özet',
       format('verilmiş, teslim alınmamış iş %s · mamul reçetesi BOŞ olan %s (bunların %s tanesinde verilen malzeme kayıtlı)',
              (select count(*) from acik), (select count(*) from acik where not recete_var), (select count(*) from acik where not recete_var and verilen_var))
union all
select 4, '2 açık iş', coalesce(a.siparis_no, '?') || ' · ' || coalesce(a.mamul_ad, a.urun_id, '?'),
       format('proses %s · verilen malzeme %s — reçete girilene kadar teslim BEKLETİLMELİ', coalesce(a.proses, '?'), case when a.verilen_var then 'VAR' else 'yok' end)
  from acik a where not a.recete_var
union all
select 5, '3 hammadde', 'özet',
       format('hammadde kartı %s · kilitsiz (renk / ölçü YAPISI değiştirilebilir — mevcut varyantların uyumu ayrıca: 159) %s · kullanımda (kilitli) %s', (select count(*) from ham),
              (select count(*) from ham where neden is null), (select count(*) from ham where neden is not null))
union all
select 6, '3 hammadde', h.ad, coalesce('KULLANIMDA — ' || h.neden, 'kilitsiz — yapı değiştirilebilir (varyant uyumu: 159)') from ham h
order by 1, 3;
