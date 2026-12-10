-- 202 · SALT OKUR — İşi Ver'de beden kutusu dizesi hatasından (310 atamaHammaddeleri, 467) etkilenmiş olabilecek işler.
-- Bir işe yazılan "beklenen" (reçete önerisi; kutu boşsa "verilen" de budur) miktar, EMRİN TAMAMININ reçete ihtiyacının üst sınırını aşıyorsa listelenir.
-- Üst sınır = emir adedi × o hammaddenin reçetedeki TÜM satır katsayılarının toplamı (bedenli satırlar da her bedene sayılır → yanlış alarm vermez;
-- bazı etkilenmiş işleri kaçırabilir). Hiçbir şey yazmaz.
select u.siparis_no emir, u.adet::float emir_adedi, a.id atama, a.beden_miktarlari atama_bedenleri, a.tamamlandi_mi teslim_alindi,
       v.key hammadde_anahtari, (v.value ->> 'beklenen')::numeric beklenen, (v.value ->> 'verilen')::numeric verilen,
       round(u.adet * r.katsayi, 6) emir_ust_siniri
  from public.uretim_atamalari a
  join public.uretim u on u.id = a.uretim_id
  join public.urunler p on p.id = u.urun_id
  cross join lateral jsonb_each(coalesce(a.ek -> 'verilenHammaddeler', '{}'::jsonb)) v
  cross join lateral (select coalesce(sum(nullif(x ->> 'miktar', '')::numeric), 0) katsayi
                        from jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) x
                       where x ->> 'hammaddeUrunId' = split_part(v.key, '|', 1)) r
 where jsonb_typeof(v.value) = 'object'
   and r.katsayi > 0
   and coalesce((v.value ->> 'beklenen')::numeric, 0) > u.adet * r.katsayi * 1.01   -- yalnız "beklenen": elle bilerek fazla verilen (verilen > beklenen) hata değildir
 order by u.siparis_no, a.id;
