-- 179 SALT OKUR — cihaz (oturum) sürüm durumu. Kapıdan (min_istemci_surum) ÖNCE çalıştırılır. Hiçbir şey yazmaz.
-- Eşik: 163 için '1.744.186', 178 için '1.744.238' — aşağıdaki satırda değiştirin. Pencere: son 14 gün.
-- Karar: "EŞİK ALTI" satırı yoksa (yalnız özet satırı "eşik altı 0") kapı kapatılabilir. Varsa o e-postaların kullanıcıları uygulamayı
-- yenilesin; ardından en az bir yazma yapsınlar ve sorgu yeniden çalıştırılsın (eski satır `son` zamanıyla kalır — yeni sürüm satırının
-- `son`u daha yeni olmalı). "başlıksız" / "geçersiz" sürüm de eşik altı sayılır.
begin transaction read only;
with ayar as (select '1.744.186'::text esik, interval '14 days' pencere),
iz as (
  select c.*, (c.surum !~ '\A[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\Z' or string_to_array(c.surum, '.')::int[] < string_to_array(a.esik, '.')::int[]) eski,
         -- aynı e-postanın eşik üstü bir sürümle DAHA SONRA yazması var mı (yenilemiş)
         exists (select 1 from public.stk_cihaz_surum y where y.eposta = c.eposta and y.surum ~ '\A[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\Z'
                   and string_to_array(y.surum, '.')::int[] >= string_to_array(a.esik, '.')::int[] and y.son > c.son) yeniledi
    from public.stk_cihaz_surum c, ayar a where c.son > now() - a.pencere
)
select case when eski and not yeniledi then 'EŞİK ALTI' when eski then 'eski (sonra yeniledi)' else 'uygun' end durum,
       eposta, surum, ilk, son, yazma, son_tablo
  from iz
union all
select 'ÖZET', 'eşik ' || (select esik from ayar), 'eşik altı ' || count(*) filter (where eski and not yeniledi),
       min(ilk), max(son), count(*), 'izlenen oturum-sürüm çifti (son 14 gün)'
  from iz
order by 1, 5 desc;
rollback;
