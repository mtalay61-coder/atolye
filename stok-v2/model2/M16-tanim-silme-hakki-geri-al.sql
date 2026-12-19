-- M16 GERİ ALMA (19 Aralık 2026) — YALNIZ YEREL. Tabanın (k26_k1 = pilot okuması) tanimlar tablo haklarını geri verir:
-- authenticated: DELETE, REFERENCES, TRIGGER (TRUNCATE tabanda da yoktu; anon'un tabanda hakkı yoktu — verilmez).
-- UYARI: geri alma Yönetici oturumunun doğrudan API ile tek tanım satırını silebilmesini GERİ AÇAR (M16 başlığı). Bakım sırasında
-- BAKIM ENGELİ AÇIKKEN DURUR (19 Aralık, sabitleme turu — tam sıra ölçümünde bulundu: engel varken bu dosya DELETE'i geri veriyordu, engelin
-- kapattığı tanım silme yolu bakım sırasında açılıyordu). M16 M14'ten bağımsızdır: M14 geri alınırken M16'yı geri almak gerekmez. Gerçekten
-- gerekiyorsa sıra: engel YOKKEN bu dosya, sonra engel (engel o anki DELETE hakkını kaydeder ve alır).
do $$
begin
  if to_regclass('public.m14_bakim_engeli') is not null then
    raise exception 'M16 geri alma: M14 bakım engeli açık (m14_bakim_engeli var) — tanimlar DELETE bakım sırasında açılırdı, DUR'
      using errcode = '55000';
  end if;
end $$;
grant delete, references, trigger on public.tanimlar to authenticated;
