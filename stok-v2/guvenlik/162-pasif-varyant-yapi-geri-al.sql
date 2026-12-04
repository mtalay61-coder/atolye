-- 162 GERİ ALMA — kart yapısı değişikliğinde pasif varyantları yeniden 156'daki gibi KATI say (KR122 pasifler dahil). 4 Aralık. Yerel hazırlık.
-- Ne yapar: yalnız hy_kart_koru'yu 156'daki gövdesine döndürür (aşağıdaki gövde 156-hammadde-renk-olcu-uygula.sql'den birebir).
-- Ne YAPMAZ (bilerek): pasif varyantı etkinleştirme koruması (hy_varyant_koru `aktif`) ve hareket koruması (hy_hareket_koru, KR126) KALIR.
--   Neden: 162 kuruluyken yapısı değiştirilmiş bir kartta (ör. Sünger ölçüsüz) pasif 4 MM / 8 MM varyantları durur. Korumalar kaldırılırsa
--   bunlar yeniden etkinleştirilebilir ya da eski fişleri geri alınarak YENİ yapıya aykırı stok oluşur. Bütün varyantları yapıya uyan kartta
--   bu iki koruma hiçbir şeyi değiştirmez (156'nın KR120 kuralının devamı).
-- 156 YENİDEN KURULUM KİLİDİ de KALIR (hy_neden dönüş türü + hy_paket_kilidi): 162 geri alındıktan sonra da 156 (eski kopyası dahil)
--   yeniden çalıştırılamaz, 156 geri alma dosyası çalışamaz — korumalar sessizce düşmesin.
-- TAM KALDIRMA (korumalar + kilit; AYRI ONAY, elle): önce aşağıdaki ön sorgu BOŞ dönmeli (yoksa yapısı değişmiş kartta pasif varyant
--   yeniden etkinleştirilebilir / eski fişi geri alınabilir). Sonra TEK işlemde:
--     begin;
--     drop view public.hy_paket_kilidi;
--     drop trigger hy_hareket_koru on public.stk_hareket;
--     drop function public.hy_hareket_koru();
--     drop trigger hy_varyant_etkin_koru on public.stk_varyant;
--     drop function public.hy_varyant_etkin_koru();
--     drop function public.hy_pasif_varyantlar(text);
--     drop function public.hy_pasif_varyant_engeli(text);
--     drop function public.hy_rezervasyon_acik(numeric, numeric, text);
--     drop function public.hy_varyant_uygun(text, text, text, text);
--     drop domain public.hy_neden;
--     commit;
--   ve HEMEN ardından 156-hammadde-renk-olcu-uygula.sql (hy_varyant_uygun'u text ile, hy_varyant_koru'yu `aktif`siz kurar, hy_surum 2).
--   İkisinin ARASINDA 156 tetikleyicileri hy_varyant_uygun'u bulamaz: varyant / kart / reçete yazmaları HATAYLA reddedilir (güvenli yön,
--   veri değişmez); 156 kurulunca düzelir. (Sınama GK8.) 156'yı da kaldırmak gerekirse ondan sonra 156-hammadde-renk-olcu-geri-al.sql.
-- Veri DEĞİŞMEZ: hiçbir varyant, hareket, kart alanı yazılmaz. Kart alanı 162 ile değiştirilmiş kartlar olduğu gibi kalır.
-- Ön sorgu (bilgi, salt okur): yapısı belirlenmiş kartta yapıya UYMAYAN pasif varyantlar —
--   select u.ad, v.id, public.hy_varyant_uygun(v.renk_id, v.olcu_id, u.renk_kullanimi, u.olcu_kullanimi) from public.stk_varyant v
--     join public.urunler u on u.id = v.urun_id where not v.aktif and (u.renk_kullanimi is not null or u.olcu_kullanimi is not null)
--     and public.hy_varyant_uygun(v.renk_id, v.olcu_id, u.renk_kullanimi, u.olcu_kullanimi) is not null;
begin;
do $$
begin
  if to_regproc('public.hy_pasif_varyant_engeli') is null then
    raise exception '162 geri alma: 162 kurulu değil; hiçbir şey değişmedi';
  end if;
end $$;

create or replace function public.hy_kart_koru() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; ornek text; neden text;
begin
  -- Mamul kapsam dışı: alanlar boş tutulur (her zaman renkli + beden; mevcut kurallar).
  if coalesce(new.kategori, '') = 'Mamul' then new.renk_kullanimi := null; new.olcu_kullanimi := null; return new; end if;
  if auth.jwt() is null then return new; end if;
  -- Yeni kart: varyantı yok, her değer serbest. Toplu yazma (insert … on conflict) var olan satırda INSERT tetikleyicisinden sonra
  -- UPDATE tetikleyicisine de girer: asıl koruma UPDATE'te.
  if tg_op = 'INSERT' then return new; end if;
  if coalesce(current_setting('hy.kart_degistir', true), '') is distinct from new.id then
    -- Bayat / eski cihaz ya da yeni alanı bilmeyen istemci: alan değişmez, yazmanın geri kalanı kaydedilir (ret değil — toplu ürün yazması
    -- düşmesin). Gönderilen değer boş, eski dolu değer ya da başka değer olabilir; sonuç hep sunucudaki değer.
    new.renk_kullanimi := old.renk_kullanimi; new.olcu_kullanimi := old.olcu_kullanimi;
    return new;
  end if;
  if new.renk_kullanimi is not distinct from old.renk_kullanimi and new.olcu_kullanimi is not distinct from old.olcu_kullanimi then return new; end if;
  -- Belirlenmiş değer BAŞKA değere: yalnız kart hiç kullanılmamışsa (kullanıcı kararı: "kullanılmadıysa düzeltilebilir").
  if (old.renk_kullanimi is not null and new.renk_kullanimi is distinct from old.renk_kullanimi)
     or (old.olcu_kullanimi is not null and new.olcu_kullanimi is distinct from old.olcu_kullanimi) then
    neden := public.hy_kart_kullanim_nedeni(new.id);
    if neden is not null then
      raise exception 'KR121: "%" hammaddesi kullanılmış (%) — renk / ölçü kullanımı artık değiştirilemez. Hiçbir şey kaydedilmedi.', new.ad, neden using errcode = 'KR121';
    end if;
  end if;
  -- Yeni yapı mevcut BÜTÜN varyantlara (pasifler dahil — yeniden etkinleştirilebilirler) uymalı.
  select count(*), min(public.hy_varyant_uygun(v.renk_id, v.olcu_id, new.renk_kullanimi, new.olcu_kullanimi))
    into n, ornek
    from public.stk_varyant v where v.urun_id = new.id and public.hy_varyant_uygun(v.renk_id, v.olcu_id, new.renk_kullanimi, new.olcu_kullanimi) is not null;
  if n > 0 then
    raise exception 'KR122: "%" hammaddesinin % varyantı seçilen renk / ölçü kullanımına uymuyor (ör. %) — önce varyantları düzeltin. Hiçbir şey kaydedilmedi.', new.ad, n, ornek using errcode = 'KR122';
  end if;
  return new;
end $$;

-- hy_surum 3 kalır: istemci (1.744.124) pasif varyant listesini hy_pasif_varyantlar ile okur; işlev salt okurdur, kalması zararsız.
commit;
