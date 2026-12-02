#!/usr/bin/env python3
# PAKET R ÜRETİCİSİ — REÇETE SATIRI VE REÇETEYE BAĞLI TÜKETİM (29 Kasım). Çıktı: 78-r-uygula.sql · 78-r-geri-al.sql · 78-r-durum-salt-okur.sql
# Kapsam (kullanıcı kararları, 29 Kasım): yalnız HAMMADDE tarafı (mamul renk / beden kimlikleri sonraki adım). Reçetedeki yer tutucu
# ("Standart") satırların kimlik alanı DEĞİŞTİRİLMEZ, DOĞRULANMAZ, tüketimde YOK SAYILIR. Mevcut satırlar dönüştürülmez, doldurulmaz.
#   1) rct_recete_koru (tetikleyici, urunler.recete): yalnız DEĞİŞEN / YENİ satır doğrulanır. Satırdaki renk / ölçü kimliği kayıtlı olmalı ve
#      adıyla uyuşmalı; ölçü kimliği hammaddenin Beden / Boyut grubunda olmalı. Eski istemci adı değiştirip kimliği olduğu gibi taşırsa
#      (bayat kimlik) kayıt REDDEDİLMEZ: kimlik hammaddenin o adla tek varyantından yeniden bulunur, bulunamazsa o satırda boşaltılır.
#   2) rct_varyant_coz (fiş satırı → varyant): satır receteSatirId taşıyorsa reçete satırı okunur; satır yoksa, hammadde uyuşmuyorsa,
#      satırın kimliği kayıtlı değilse (eksik), adıyla çelişiyorsa ya da pasif kayda / pasif varyanta çıkıyorsa tüketim REDDEDİLİR
#      (fiş bütünüyle geri alınır: hareket de varyant da oluşmaz). receteSatirId taşımayan satır (eski istemci) Paket Y'den aynen geçer.
# Sürüm başlığı ölçüt değildir. Önkoşul: Paket Y (yer tutucu kuralıyla — KR077).
import os, re
D = os.path.dirname(os.path.abspath(__file__))
def q(g): return "'" + g.strip("\n").replace("'", "''") + "'"
F = {}
F["rct_satir_denetle"] = ("(yeni jsonb, eski jsonb, mamul text)", "jsonb", "stable", r"""
declare
  x jsonb := yeni;
  hid text := nullif(btrim(coalesce(yeni ->> 'hammaddeUrunId', '')), '');
  rad text := yeni ->> 'renk'; rid text := nullif(btrim(coalesce(yeni ->> 'renkId', '')), '');
  oad text := yeni ->> 'beden'; oid_ text := nullif(btrim(coalesce(yeni ->> 'olcuId', '')), '');
  mrad text := yeni ->> 'mamulRenk'; mrid text := nullif(btrim(coalesce(yeni ->> 'mamulRenkId', '')), '');
  mbad text := yeni ->> 'mamulBeden'; moid text := nullif(btrim(coalesce(yeni ->> 'mamulOlcuId', '')), '');
  hadi text; tip text; k_ad text; k_tur text; n int; aday text; bayat boolean; h_ayni boolean; m_ayni boolean; madi text; mtip text;
begin
  -- DEĞİŞMEYEN TARAF DOĞRULANMAZ (eski, çelişkili de olsa kaydı engellemez). Satırın iki tarafı AYRI izlenir:
  --   hammadde tarafı: hammadde, renk adı / kimliği, ölçü adı / kimliği      mamul tarafı: mamul rengi adı / kimliği, mamul bedeni adı / kimliği
  -- Miktar, birim, proses, açıklama hiçbir tarafı değiştirmez. Mamul rengi yeniden adlandırılınca yalnız mamul tarafı doğrulanır.
  h_ayni := eski is not null and (eski ->> 'hammaddeUrunId') is not distinct from (yeni ->> 'hammaddeUrunId') and (eski ->> 'renk') is not distinct from (yeni ->> 'renk')
     and nullif(eski ->> 'renkId', '') is not distinct from rid and (eski ->> 'beden') is not distinct from (yeni ->> 'beden') and nullif(eski ->> 'olcuId', '') is not distinct from oid_;
  m_ayni := eski is not null and (eski ->> 'mamulRenk') is not distinct from (yeni ->> 'mamulRenk') and nullif(eski ->> 'mamulRenkId', '') is not distinct from mrid
     and (eski ->> 'mamulBeden') is not distinct from (yeni ->> 'mamulBeden') and nullif(eski ->> 'mamulOlcuId', '') is not distinct from moid;
  -- KOPYA (sürüm 10, `rct_recete_koru` kopyalama eşleşmesi): eski satır yalnız bayat kimlik tespiti içindir; iki taraf da doğrulanır.
  if coalesce(eski ->> '__kopya', '') = 'true' then h_ayni := false; m_ayni := false; end if;
  if h_ayni and m_ayni then return yeni; end if;
  if not h_ayni and hid is not null then   -- hammaddesi henüz seçilmemiş taslak satırda hammadde tarafı yok
  select ad, coalesce(nullif(btrim(olcu_tipi), ''), 'Beden') into hadi, tip from public.urunler where id = hid;
  if not found then raise exception 'KR080: Reçete satırındaki hammadde kayıtlı değil (%) — reçete kaydedilmedi.', coalesce(yeni ->> 'hammaddeAd', hid) using errcode = 'KR080'; end if;
  -- RENK. Adı yer tutucu ("Standart" / boş) satır renksizdir: kimlik alanı ne taşırsa taşısın doğrulanmaz, değiştirilmez.
  if rid is not null and not public.stk_yer_tutucu_mu(rad) then
    select ad into k_ad from public.stk_renk where id = rid;
    if not found or public.stk_nrm(k_ad) is distinct from public.stk_nrm(rad) then
      -- BAYAT KİMLİK: ad değişti, kimlik eski satırdakiyle aynı kaldı (kimliği güncellemeyen istemci). Reddedilmez; kimlik yeniden bulunur.
      bayat := eski is not null and nullif(eski ->> 'renkId', '') is not distinct from rid and (eski ->> 'renk') is distinct from (yeni ->> 'renk');
      if not bayat then
        if k_ad is null then raise exception 'KR084: "%" satırındaki renk kimliği kayıtlı değil — reçete kaydedilmedi. Sayfayı yenileyip rengi yeniden seçin.', hadi using errcode = 'KR084'; end if;
        raise exception 'KR081: "%" satırında renk adı "%" ile kimliğin adı "%" çelişiyor — hangisi doğru belli değil, reçete kaydedilmedi.', hadi, btrim(rad), k_ad using errcode = 'KR081';
      end if;
      select count(distinct v.renk_id), min(v.renk_id) into n, aday from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = hid and public.stk_nrm(r.ad) = public.stk_nrm(rad);
      if n = 1 then x := jsonb_set(x, '{renkId}', to_jsonb(aday)); else x := x - 'renkId'; end if;
    end if;
  end if;
  -- YENİ PASİF BAĞLANTI ENGELLENİR (sürüm 6, inceleme bulgusu): yeni satırda ya da BAĞLANTISI DEĞİŞEN alanda (ad ya da kimlik eski satırdan
  -- farklı) kimlik pasif bir kayda çıkıyorsa reçete kaydedilmez. Eski satırın değişmeyen pasif bağlantısı (ör. yalnız ölçüsü ya da miktarı
  -- değişen satır) kaydı engellemez — o satırın engeli tüketimdedir.
  -- HAMMADDESİ DEĞİŞEN SATIR da yeni bağlantıdır (sürüm 7, inceleme bulgusu): renk / ölçü kimliği aynı kalsa bile bağ artık BAŞKA bir
  -- hammaddenin o rengine / ölçüsüne kurulur; pasifse reddedilir. Aynı hammaddede yalnız miktar düzenleme istisnası sürer.
  if (x ->> 'renkId') is not null and not public.stk_yer_tutucu_mu(rad)
     and (eski is null or (eski ->> 'hammaddeUrunId') is distinct from (yeni ->> 'hammaddeUrunId')   -- sürüm 7: hammadde değişimi de YENİ bağlantıdır
          or (eski ->> 'renk') is distinct from (yeni ->> 'renk') or nullif(eski ->> 'renkId', '') is distinct from nullif(x ->> 'renkId', ''))
     and exists (select 1 from public.stk_renk r where r.id = x ->> 'renkId' and not r.aktif) then
    raise exception 'KR082: "%" satırında "%" rengi PASİF bir kayda bağlı — pasif kayıtla yeni reçete bağlantısı kurulmaz, reçete kaydedilmedi. Kaydı Tanımlar''da etkinleştirin ya da başka kayıt seçin.', hadi, btrim(rad) using errcode = 'KR082'; end if;
  -- ÖLÇÜ (aynı kurallar + Beden / Boyut grubu).
  if oid_ is not null and not public.stk_yer_tutucu_mu(oad) then
    k_ad := null;
    select ad, tur into k_ad, k_tur from public.stk_olcu where id = oid_;
    if not found or public.stk_nrm(k_ad) is distinct from public.stk_nrm(oad) then
      bayat := eski is not null and nullif(eski ->> 'olcuId', '') is not distinct from oid_ and (eski ->> 'beden') is distinct from (yeni ->> 'beden');
      if not bayat then
        if k_ad is null then raise exception 'KR084: "%" satırındaki ölçü kimliği kayıtlı değil — reçete kaydedilmedi. Sayfayı yenileyip ölçüyü yeniden seçin.', hadi using errcode = 'KR084'; end if;
        raise exception 'KR081: "%" satırında ölçü adı "%" ile kimliğin adı "%" çelişiyor — hangisi doğru belli değil, reçete kaydedilmedi.', hadi, btrim(oad), k_ad using errcode = 'KR081';
      end if;
      select count(distinct v.olcu_id), min(v.olcu_id) into n, aday from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = hid and public.stk_nrm(o.ad) = public.stk_nrm(oad);
      if n = 1 then x := jsonb_set(x, '{olcuId}', to_jsonb(aday)); else x := x - 'olcuId'; end if;
    elsif tip in ('Beden', 'Boyut') and k_tur in ('Beden', 'Boyut') and k_tur <> tip then
      raise exception 'KR062: "%" hammaddesinin ölçü tipi % ama reçete satırındaki "%" ölçüsü % grubunda — reçete kaydedilmedi.', hadi, tip, k_ad, k_tur using errcode = 'KR062';
    end if;
  end if;
  if (x ->> 'olcuId') is not null and not public.stk_yer_tutucu_mu(oad)
     and (eski is null or (eski ->> 'hammaddeUrunId') is distinct from (yeni ->> 'hammaddeUrunId')
          or (eski ->> 'beden') is distinct from (yeni ->> 'beden') or nullif(eski ->> 'olcuId', '') is distinct from nullif(x ->> 'olcuId', ''))
     and exists (select 1 from public.stk_olcu o where o.id = x ->> 'olcuId' and not o.aktif) then
    raise exception 'KR082: "%" satırında "%" ölçüsü PASİF bir kayda bağlı — pasif kayıtla yeni reçete bağlantısı kurulmaz, reçete kaydedilmedi.', hadi, btrim(oad) using errcode = 'KR082'; end if;
  end if;
  -- MAMUL TARAFI (sürüm 5): satırın mamul rengi / bedeni kimliği kayıtlı olmalı ve adıyla uyuşmalı. "Tüm Bedenler" bir KAPSAMDIR, beden
  -- kaydı değildir: kimliği doğrulanmaz, değiştirilmez (yer tutucu alanla aynı kural). Bayat kimlik (ad değişti, kimlik eski kaldı)
  -- reddedilmez: MAMULÜN kendi varyantlarından yeniden bulunur, bulunamazsa boşaltılır.
  if not m_ayni and mamul is not null then
    select ad, coalesce(nullif(btrim(olcu_tipi), ''), 'Beden') into madi, mtip from public.urunler where id = mamul;
    madi := coalesce(madi, mamul);
    if mrid is not null and not public.stk_yer_tutucu_mu(mrad) then
      k_ad := null;
      select ad into k_ad from public.stk_renk where id = mrid;
      if not found or public.stk_nrm(k_ad) is distinct from public.stk_nrm(mrad) then
        bayat := eski is not null and nullif(eski ->> 'mamulRenkId', '') is not distinct from mrid and (eski ->> 'mamulRenk') is distinct from (yeni ->> 'mamulRenk');
        if not bayat then
          if k_ad is null then raise exception 'KR084: "%" reçetesinde mamul rengi kimliği kayıtlı değil ("%") — reçete kaydedilmedi. Sayfayı yenileyip yeniden deneyin.', madi, btrim(coalesce(mrad, '')) using errcode = 'KR084'; end if;
          raise exception 'KR081: "%" reçetesinde mamul rengi adı "%" ile kimliğin adı "%" çelişiyor — hangisi doğru belli değil, reçete kaydedilmedi.', madi, btrim(mrad), k_ad using errcode = 'KR081';
        end if;
        select count(distinct v.renk_id), min(v.renk_id) into n, aday from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = mamul and public.stk_nrm(r.ad) = public.stk_nrm(mrad);
        if n = 1 then x := jsonb_set(x, '{mamulRenkId}', to_jsonb(aday)); else x := x - 'mamulRenkId'; end if;
      end if;
    end if;
    if (x ->> 'mamulRenkId') is not null and not public.stk_yer_tutucu_mu(mrad)
       and (eski is null or (eski ->> 'mamulRenk') is distinct from (yeni ->> 'mamulRenk') or nullif(eski ->> 'mamulRenkId', '') is distinct from nullif(x ->> 'mamulRenkId', ''))
       and exists (select 1 from public.stk_renk r where r.id = x ->> 'mamulRenkId' and not r.aktif) then
      raise exception 'KR082: "%" reçetesinde mamul rengi "%" PASİF bir kayda bağlı — pasif kayıtla yeni reçete bağlantısı kurulmaz, reçete kaydedilmedi.', madi, btrim(mrad) using errcode = 'KR082'; end if;
    if moid is not null and btrim(coalesce(mbad, '')) <> 'Tüm Bedenler' and not public.stk_yer_tutucu_mu(mbad) then
      k_ad := null; k_tur := null;
      select ad, tur into k_ad, k_tur from public.stk_olcu where id = moid;
      if not found or public.stk_nrm(k_ad) is distinct from public.stk_nrm(mbad) then
        bayat := eski is not null and nullif(eski ->> 'mamulOlcuId', '') is not distinct from moid and (eski ->> 'mamulBeden') is distinct from (yeni ->> 'mamulBeden');
        if not bayat then
          if k_ad is null then raise exception 'KR084: "%" reçetesinde mamul bedeni kimliği kayıtlı değil ("%") — reçete kaydedilmedi. Sayfayı yenileyip yeniden deneyin.', madi, btrim(coalesce(mbad, '')) using errcode = 'KR084'; end if;
          raise exception 'KR081: "%" reçetesinde mamul bedeni adı "%" ile kimliğin adı "%" çelişiyor — hangisi doğru belli değil, reçete kaydedilmedi.', madi, btrim(mbad), k_ad using errcode = 'KR081';
        end if;
        select count(distinct v.olcu_id), min(v.olcu_id) into n, aday from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = mamul and public.stk_nrm(o.ad) = public.stk_nrm(mbad);
        if n = 1 then x := jsonb_set(x, '{mamulOlcuId}', to_jsonb(aday)); else x := x - 'mamulOlcuId'; end if;
      elsif mtip in ('Beden', 'Boyut') and k_tur in ('Beden', 'Boyut') and k_tur <> mtip then
        raise exception 'KR062: "%" mamulünün ölçü tipi % ama reçete satırındaki mamul bedeni "%" % grubunda — reçete kaydedilmedi.', madi, mtip, k_ad, k_tur using errcode = 'KR062';
      end if;
    end if;
    if (x ->> 'mamulOlcuId') is not null and btrim(coalesce(mbad, '')) <> 'Tüm Bedenler' and not public.stk_yer_tutucu_mu(mbad)
       and (eski is null or (eski ->> 'mamulBeden') is distinct from (yeni ->> 'mamulBeden') or nullif(eski ->> 'mamulOlcuId', '') is distinct from nullif(x ->> 'mamulOlcuId', ''))
       and exists (select 1 from public.stk_olcu o where o.id = x ->> 'mamulOlcuId' and not o.aktif) then
      raise exception 'KR082: "%" reçetesinde mamul bedeni "%" PASİF bir kayda bağlı — pasif kayıtla yeni reçete bağlantısı kurulmaz, reçete kaydedilmedi.', madi, btrim(mbad) using errcode = 'KR082'; end if;
  end if;
  return x;
end
""")
# ───────── SÜRÜM 10: SATIR KİMLİĞİ DEĞİŞEN SATIRIN ESKİSİ (30 Kasım, canlı gözlem bulgusu) ─────────
# Bulgu: yayındaki 1.744.48 (ve geri dönüş 1.744.72) ürün kartında hammadde rengini değiştirirken satırı SİLİP kimliksiz kopyasını ekler
# (`{...rest, renk: yeni}`: 160-urunkarti 3943, 4103, 4687, 4711, 4931) ya da eksik model rengi için başka model renginin satırını SİLMEDEN
# kopyalar (`{...rest, mamulRenk, renk}`: 4249, 4760, 5012). Kopya eski satırın renk kimliğini taşır; sunucu yeni satırı eskisiyle satır
# kimliğinden eşleştiremediği için "bayat kimlik" istisnası çalışmıyor, kayıt KR081 ile reddediliyordu (canlı: "Bej" ile "Standart").
# Kural (kullanıcı: "yalnız aynı hammadde + aynı eski renk kimliği eşleşmesini yeterli sayma; birden fazla silinen / yeni satırda yanlış
# eşleştirme yapılmamalı; belirsizlikte açıkça reddet"):
#   • Satır kimliğiyle eşleşen eski satır varsa o (bugünkü yol).
#   • YERİNE KOYMA: satır kimliği yeni olan satır, bu kayıtta SİLİNEN satırlardan TEK BİRİYLE "yerine koyma anahtarı"nda birebir aynıysa
#     ve o anahtarı taşıyan yeni satır da TEK ise, silinen satır onun eskisidir. Anahtar = satırın bütün alanları, satır kimliği ve
#     `renkGecmisten` hariç; dört ad / kimlik çiftinin (renk / renkId, beden / olcuId, mamulRenk / mamulRenkId, mamulBeden / mamulOlcuId)
#     her birinde kimlik DOLUYSA ad dışarıda (değişebilir, kimlik eşleşmeli), kimlik BOŞSA ad içeride (eşleşmeli). Miktar, birim, proses,
#     açıklama, hammadde, öteki her alan birebir.
#   • KOPYALAMA: yerine koyma eşleşmesi yoksa, bu kayıtta DEĞİŞMEDEN duran (satır kimliği eski ve yeni reçetede olan) satırlar arasında
#     "kopya anahtarı" aynı olan kaynak aranır. Anahtar = bütün alanlar; satır kimliği, `renkGecmisten`, renk adı, mamul rengi adı ve
#     kimliği hariç (renk kimliği İÇERİDE). Birden çok kaynak varsa hepsi aynı renk adı + kimliğini taşımalı; taşımıyorsa belirsiz.
#   • Kopya YENİ bağdır: "değişmeyen taraf doğrulanmaz" istisnası kopyaya uygulanmaz; kaynaktan yalnız bayat kimlik bilgisi (ad değişti,
#     kimlik kaynaktakiyle aynı) kullanılır. Çelişkili kaynağın adı ve kimliği aynen kopyalanırsa KR081.
#   • Bulunan eski satır `rct_satir_denetle`ye verilir: değişmeyen taraf doğrulanmaz, adı değişip kimliği eski kalan taraf "bayat" sayılır
#     ve kimlik YENİ ADDAN yeniden bulunur (bulunamazsa boşaltılır) — satır kimliği aynı kalan satırla aynı kural.
#   • BELİRSİZ (birden çok silinen aday, aynı anahtarlı birden çok yeni satır ya da çelişen kaynaklar): eski satır verilmez; satır yeni
#     satır olarak TAM doğrulanır ve ad / kimlik çelişkisi varsa KR081 "eşleşme belirsiz" iletisiyle reddedilir. Hiçbir satır tahminle
#     eşleştirilmez. Eşleşme hiç yoksa satır bugünkü gibi yeni satırdır (gerçek çelişki reddedilir).
F["rct_yerine_anahtar"] = ("(r jsonb)", "jsonb", "immutable", r"""
begin
  return r - array_remove(array['id', 'renkGecmisten',
    case when nullif(btrim(coalesce(r ->> 'renkId', '')), '') is not null then 'renk' end,
    case when nullif(btrim(coalesce(r ->> 'olcuId', '')), '') is not null then 'beden' end,
    case when nullif(btrim(coalesce(r ->> 'mamulRenkId', '')), '') is not null then 'mamulRenk' end,
    case when nullif(btrim(coalesce(r ->> 'mamulOlcuId', '')), '') is not null then 'mamulBeden' end], null);
end""")
F["rct_kopya_anahtar"] = ("(r jsonb)", "jsonb", "immutable", r"""
begin
  return r - array['id', 'renkGecmisten', 'renk', 'mamulRenk', 'mamulRenkId'];
end""")
# SÜRÜM 11 (30 Kasım, kullanıcı: "Kopyalama istisnası yalnız kaynaktan farklı mamul rengine yapılan, tek anlamlı eşleşmede çalışsın.
# Mamul kimliği varsa kimliği esas al; aynı adlı farklı kayıtları veya belirsizliği tahminle çözme."). Bulgu r-api A23: sürüm 10, aynı
# mamul rengine eklenen "ad Kahve + kimlik Siyah" satırını sağlıklı Siyah satırının kopyası sayıp kimliği addan yazıyordu. 1.744.48'in
# hücre yolu kopyayı HER ZAMAN başka (eksik) bir model rengine yapar; aynı model rengine kopya o yol değildir → istisna uygulanmaz.
# rct_mamul_renk_ayri(a, b, mamul): iki satırın mamul rengi KESİN farklı mı. true / false; karar verilemiyorsa NULL (belirsiz).
#   • Mamul rengi kimliği (yer tutucu adda yok sayılır) doluysa kimlik esastır — ad bakılmaz.
#   • Kimlik boşsa ad MAMULÜN varyantlarında aranır: tek kayıt → o kaydın kimliği; birden çok → NULL (aynı adlı farklı kayıtlar, tahmin
#     yok); hiç → yalnız ad.
#   • İki taraf da kimlikliyse kimlikler; ikisi de yalnız adsa normalize adlar karşılaştırılır. Biri kimlikli öteki yalnız ad ise: ad,
#     kimlikli kaydın adıyla da öteki adla da farklıysa farklı; değilse NULL.
F["rct_mamul_renk_ayri"] = ("(a jsonb, b jsonb, mamul text)", "boolean", "stable", r"""
declare
  ad_a text := btrim(coalesce(a ->> 'mamulRenk', '')); ad_b text := btrim(coalesce(b ->> 'mamulRenk', ''));
  yt_a boolean := public.stk_yer_tutucu_mu(nullif(ad_a, '')); yt_b boolean := public.stk_yer_tutucu_mu(nullif(ad_b, ''));
  id_a text; id_b text; n int; kad text;
begin
  if yt_a or yt_b then return not (yt_a and yt_b); end if;
  id_a := nullif(btrim(coalesce(a ->> 'mamulRenkId', '')), ''); id_b := nullif(btrim(coalesce(b ->> 'mamulRenkId', '')), '');
  if id_a is null then
    select count(distinct v.renk_id), min(v.renk_id) into n, id_a from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id
     where v.urun_id = mamul and public.stk_nrm(r.ad) = public.stk_nrm(ad_a);
    if n > 1 then return null; end if;
  end if;
  if id_b is null then
    select count(distinct v.renk_id), min(v.renk_id) into n, id_b from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id
     where v.urun_id = mamul and public.stk_nrm(r.ad) = public.stk_nrm(ad_b);
    if n > 1 then return null; end if;
  end if;
  if id_a is not null and id_b is not null then return id_a <> id_b; end if;
  if id_a is null and id_b is null then return public.stk_nrm(ad_a) is distinct from public.stk_nrm(ad_b); end if;
  select ad into kad from public.stk_renk where id = coalesce(id_a, id_b);
  if public.stk_nrm(ad_a) is distinct from public.stk_nrm(ad_b) and public.stk_nrm(coalesce(kad, '')) is distinct from public.stk_nrm(case when id_a is null then ad_a else ad_b end) then return true; end if;
  return null;
end""")
F["rct_recete_koru"] = ("()", "trigger", "volatile", r"""
declare
  x jsonb; e jsonb; y jsonb; sonuc jsonb := '[]'::jsonb; degisti boolean := false;
  eski_idler text[] := '{}'; yeni_idler text[] := '{}'; silinen jsonb := '[]'::jsonb; yeni_esz jsonb := '[]'::jsonb;
  k jsonb; ns int; ny int; nb int; na int; belirsiz boolean; nasil text;
begin
  if new.recete is null or jsonb_typeof(new.recete) <> 'array' then return new; end if;
  if tg_op = 'UPDATE' and new.recete is not distinct from old.recete then return new; end if;
  if auth.jwt() is null then return new; end if;   -- yönetim bağlantısı (SQL Editor): elle düzeltme yolu, doğrulama yok
  if tg_op = 'UPDATE' and jsonb_typeof(old.recete) = 'array' then
    eski_idler := array(select o ->> 'id' from jsonb_array_elements(old.recete) o where coalesce(o ->> 'id', '') <> '');
    yeni_idler := array(select n ->> 'id' from jsonb_array_elements(new.recete) n where coalesce(n ->> 'id', '') <> '');
    select coalesce(jsonb_agg(o), '[]'::jsonb) into silinen from jsonb_array_elements(old.recete) o
     where coalesce(o ->> 'id', '') <> '' and not ((o ->> 'id') = any(yeni_idler));
    select coalesce(jsonb_agg(n), '[]'::jsonb) into yeni_esz from jsonb_array_elements(new.recete) n
     where coalesce(n ->> 'id', '') = '' or not ((n ->> 'id') = any(eski_idler));
  end if;
  for x in select * from jsonb_array_elements(new.recete) loop
    e := null; belirsiz := false; nasil := null;
    if tg_op = 'UPDATE' and jsonb_typeof(old.recete) = 'array' and coalesce(x ->> 'id', '') <> '' then
      select o into e from jsonb_array_elements(old.recete) o where o ->> 'id' = x ->> 'id' limit 1;
    end if;
    if e is null and tg_op = 'UPDATE' and jsonb_typeof(old.recete) = 'array' then
      -- YERİNE KOYMA (silinen satırla bire bir)
      k := public.rct_yerine_anahtar(x);
      select count(*), min(o::text) into ns, nasil from jsonb_array_elements(silinen) o where public.rct_yerine_anahtar(o) = k;
      if ns > 0 then
        select count(*) into ny from jsonb_array_elements(yeni_esz) n where public.rct_yerine_anahtar(n) = k;
        if ns = 1 and ny = 1 then e := nasil::jsonb; else belirsiz := true; end if;
      else
        -- KOPYALAMA (değişmeden duran kaynak satır; adaylar aynı renk adı + kimliğini taşımalı)
        -- Sürüm 11: kaynak bu kayıtta BİREBİR aynı duruyor olmalı (değişmiş satır kaynak sayılmaz); her adayın mamul rengi yeni satırınkinden
        -- KESİN farklı olmalı (rct_mamul_renk_ayri true). Aynı mamul rengine (false) ya da karar verilemeyen (NULL) bir aday varsa satır
        -- hücre yolunun kopyası olamaz / tek anlamlı değildir: istisna yok — aynı renkte aday → yeni satır olarak tam doğrulanır (A23: KR081);
        -- karar verilemeyen aday → belirsiz. Adaylar aynı renk adı + kimliği + mamul rengi kimliğini taşımalı (sonuç tek anlamlı).
        k := public.rct_kopya_anahtar(x);
        select count(*), count(distinct jsonb_build_array(o -> 'renk', o -> 'renkId', nullif(o ->> 'mamulRenkId', ''))), min(o::text),
               count(*) filter (where public.rct_mamul_renk_ayri(o, x, new.id::text) is null),
               count(*) filter (where public.rct_mamul_renk_ayri(o, x, new.id::text) = false)
          into ns, ny, nasil, nb, na
          from jsonb_array_elements(old.recete) o where coalesce(o ->> 'id', '') <> '' and (o ->> 'id') = any(yeni_idler) and public.rct_kopya_anahtar(o) = k
           and exists (select 1 from jsonb_array_elements(new.recete) z where z ->> 'id' = o ->> 'id' and z = o);
        if ns > 0 and na > 0 then ns := 0; end if;
        if ns > 0 and nb > 0 then belirsiz := true; ns := 0; end if;
        if ns > 0 then
          -- Kopya YENİ bir bağdır: "değişmeyen taraf doğrulanmaz" istisnası UYGULANMAZ (`__kopya`). Kaynaktan yalnız "adı değişti, kimliği
          -- eski kaldı" (bayat) bilgisi kullanılır: 1.744.48 model rengini ve hammadde rengini değiştirip eski kimlikleri taşır → kimlikler
          -- YENİ adlardan yeniden bulunur. Çelişkili bir kaynağın adı da kimliği de AYNEN kopyalanırsa bayat değildir → KR081 (`r-sunucu` MK1).
          if ny = 1 then e := nasil::jsonb || '{"__kopya": true}'::jsonb; else belirsiz := true; end if;
        end if;
      end if;
    end if;
    if belirsiz then
      begin
        y := public.rct_satir_denetle(x, null, new.id::text);
      -- Sürüm 11: yalnız ad / kimlik ÇELİŞKİSİ (KR081) "eşleşme belirsiz" iletisine çevrilir. "Kimlik kayıtlı değil" (KR084) eşleşmeden
      -- bağımsız bir olgudur; KR081'e çevrilince kullanıcı yanlış neden görüyordu (r-sunucu MK2) — kendi koduyla geçer.
      exception when sqlstate 'KR081' then
        raise exception 'KR081: % — bu satır kaydedilen değişiklikte birden çok satırla eşleşiyor; hangisinin yerine geçtiği belli olmadığı için kimliği addan yeniden bulunmadı, reçete kaydedilmedi. Sayfayı yenileyip satırı yeniden düzenleyin.',
          regexp_replace(sqlerrm, '^KR081: ', '') using errcode = 'KR081';
      end;
    else
      y := public.rct_satir_denetle(x, e, new.id::text);
    end if;
    if y is distinct from x then degisti := true; end if;
    sonuc := sonuc || jsonb_build_array(y);
  end loop;
  if degisti then new.recete := sonuc; end if;
  return new;
end
""")
F["rct_varyant_coz"] = ("(s jsonb)", "text", "volatile", r"""
declare
  rsid text := nullif(btrim(coalesce(s ->> 'receteSatirId', '')), '');
  rurun text := nullif(btrim(coalesce(s ->> 'receteUrunId', '')), '');
  g_vid text := nullif(btrim(coalesce(s ->> 'varyantId', '')), '');
  g_rid text := nullif(btrim(coalesce(s ->> 'renkId', '')), '');
  g_oid text := nullif(btrim(coalesce(s ->> 'olcuId', '')), '');
  g_rad text := s ->> 'renk';
  g_oad text := coalesce(s ->> 'olcu', s ->> 'beden');
  amb boolean := coalesce(s ->> 'ambalajRengi', '') = 'true';
  x jsonb; hedef jsonb; vid text; mad text; hadi text; rid text; oid_ text; k_ad text; k_aktif boolean; v_aktif boolean; v_renk text; v_olcu text;
  u_urun text; u_renk text; u_no text; u_ek jsonb; u_bm jsonb; h_rid text; h_rad text; h_oid text; h_oad text; g_mik numeric; r_mik numeric; e_rid text; m_ad text; m_id text; m_n int; u_amb jsonb; a_kat text; a_tip text; a_renk text;
begin
  -- Reçete bağı taşımayan satır (eski istemci, reçetesiz hareket): Paket Y'nin doğrulamasından aynen geçer.
  if rsid is null and rurun is null then return public.stk_varyant_coz_k(s); end if;
  -- BAĞ İKİ ALANDIR (reçetenin ürünü + satır). Yalnız biri gelmişse satır "reçetesiz" sayılıp adla geçirilmez: yarım bağ reddedilir.
  -- DURDURMA KİPİ (geri alma hazırlığı; `78-r-durdur.sql`): paket KURULU kalır, reçeteye bağlı tüketim REDDEDİLİR. Paket kaldırılmadan
  -- önce açılır: açık sayfası yeni istemcide kalan cihaz tüketimi eski yoldan DENETİMSİZ geçiremez (paket yerinde ve reddediyor); istemci de
  -- `rct_surum()` 0 döndüğü için göndermez. Reçete bağı taşımayan satır (geri dönüş istemcisi, eski istemci) yukarıda Y yoluna gitti: etkilenmez.
  if public.rct_surum() < SURUM_SABITI then
    raise exception 'KR090: Reçeteye bağlı tüketim sunucuda geçici olarak DURDURULDU (uygulama sürümü değişiyor) — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyin; uygulama güncel sürüme geçince yeniden deneyin.' using errcode = 'KR090'; end if;
  -- YALNIZ TESLİM / ARA PROSES İŞLEMİNDEN (sürüm 8): reçeteye bağlı tüketimin bu teslimin beden dağılımına uygunluğu `fis_kes` içinde,
  -- teslim edilen işle (atama) birlikte denetlenir (`rct_teslim_denetle`). O bağlam olmadan (doğrudan stk_yaz / eski fiş kaydı yolu)
  -- reçeteye bağlı tüketim yazılmaz. Reçete bağı taşımayan satır (eski istemci) yukarıda Paket Y yoluna gitti: etkilenmez.
  if coalesce(current_setting('rct.fis_kes', true), '') <> '1' then
    raise exception 'KR091: Reçeteye bağlı tüketim yalnız üretim teslimi ya da ara proses işleminde (fiş defteri) yazılır — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip işlemi üretim kartından yeniden yapın.' using errcode = 'KR091'; end if;
  if rsid is null or rurun is null then
    raise exception 'KR085: Tüketim satırının reçete bağı eksik (% var, % yok) — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.',
      case when rsid is null then 'reçetenin ürünü' else 'reçete satırı' end, case when rsid is null then 'reçete satırı' else 'reçetenin ürünü' end using errcode = 'KR085'; end if;
  select u.ad, r.x into mad, x from public.urunler u left join lateral (select e as x from jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) e where e ->> 'id' = rsid limit 1) r on true where u.id = rurun;
  if mad is null or x is null then
    raise exception 'KR084: Tüketim satırının bağlı olduğu reçete satırı "%" reçetesinde bulunamadı (reçete değişmiş ya da satır başka bir reçeteye ait) — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.', coalesce(mad, rurun, '?') using errcode = 'KR084'; end if;
  hadi := coalesce(x ->> 'hammaddeAd', '?');
  -- ÜRETİM EMRİ: reçeteye bağlı tüketim bir üretim emrinin tüketimidir. Emir kimliği gelmeli (yoksa bağ yarımdır — KR085), emir SUNUCUDA
  -- KAYITLI olmalı (yoksa KR086: istemci emri henüz kaydedememiş, emir silinmiş ya da kimlik başka bir firmanın veritabanına ait — firmalar
  -- ayrı veritabanıdır, burada olmayan emir bu firmanın emri değildir) ve reçete o emrin ÜRÜNÜNÜN reçetesi olmalı (KR083).
  if nullif(btrim(coalesce(s ->> 'uretimId', '')), '') is null then
    raise exception 'KR085: Tüketim satırının reçete bağı eksik (üretim emri yok) — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.' using errcode = 'KR085'; end if;
  select urun_id, renk, siparis_no, case when jsonb_typeof(ek) = 'object' then ek else '{}'::jsonb end, case when jsonb_typeof(beden_miktarlari) = 'array' then beden_miktarlari else '[]'::jsonb end, to_jsonb(ambalaj)
    into u_urun, u_renk, u_no, u_ek, u_bm, u_amb from public.uretim where id = s ->> 'uretimId';
  if not found then
    raise exception 'KR086: Tüketim satırının üretim emri sunucuda kayıtlı değil — teslim kaydedilmedi, hiçbir şey yazılmadı. Emir henüz kaydedilmemiş ya da silinmiş olabilir; sayfayı yenileyip yeniden deneyin.' using errcode = 'KR086'; end if;
  if u_urun is distinct from rurun then
    raise exception 'KR083: Tüketim satırı "%" reçetesine bağlı ama üretim emri başka bir ürünün — teslim kaydedilmedi, hiçbir şey yazılmadı.', mad using errcode = 'KR083'; end if;
  -- KİMLİKSİZ (ESKİ) ÜRETİM EMRİ (kullanıcı kararı, 29 Kasım: "Kimliksiz emirle karşılaşılırsa açıklayıcı mesajla işlemi durdur; adla
  -- eşleştirme yolu ekleme"). Emrin rengi ve her bedeni kimliğiyle kayıtlı olmalı (Paket S yeni / değişen emre yazar: ek.renkId,
  -- ek.olcuIdleri). Kimliği yazılmamış emirde kimlikli tüketim YAPILMAZ; emir silinmez, değiştirilmez.
  if (not public.stk_yer_tutucu_mu(u_renk) and coalesce(u_ek ->> 'renkId', '') = '')
     or exists (select 1 from jsonb_array_elements(u_bm) b where not public.stk_yer_tutucu_mu(b ->> 'beden')
                  and coalesce(case when jsonb_typeof(u_ek -> 'olcuIdleri') = 'object' then u_ek -> 'olcuIdleri' ->> (b ->> 'beden') else null end, '') = '') then
    raise exception 'KR088: "%" üretim emri renk / beden KİMLİĞİ taşımıyor (kimlikler yazılmadan önce açılmış ya da rengi / bedeni tek bir kayda bağlanamamış emir) — teslim kaydedilmedi, hiçbir şey yazılmadı. Emir silinmedi, değiştirilmedi; durumu yöneticinize bildirin.', coalesce(u_no, s ->> 'uretimId') using errcode = 'KR088'; end if;
  -- SATIR EMRİN MAMULÜNE UYGUN MU (sürüm 5 — kullanıcı: "sunucu seçilen satırın emrin renk ve bedenine uygunluğunu doğrulasın … Yanlış
  -- mamul satırıyla tüketim reddedilsin"). Karşılaştırma KİMLİKLE: satırın mamul rengi kimliği emrin renk kimliği olmalı; beden satırıysa
  -- kimliği emrin bedenlerinden biri olmalı. Satırda kimlik henüz yazılı değilse (eski satır) adı MAMULÜN KENDİ varyantlarında tek kayda
  -- çıkmalı (emrin kimliği de aynı yolla yazıldı); çıkmıyorsa tahmin yok, ret. "Tüm Bedenler" kapsamdır: her bedende geçerli.
  e_rid := case when public.stk_yer_tutucu_mu(u_renk) then null else nullif(u_ek ->> 'renkId', '') end;
  m_ad := x ->> 'mamulRenk';
  if public.stk_yer_tutucu_mu(m_ad) then m_id := null;
  else
    m_id := nullif(btrim(coalesce(x ->> 'mamulRenkId', '')), '');
    if m_id is not null then
      select ad into k_ad from public.stk_renk where id = m_id;
      if not found or public.stk_nrm(k_ad) is distinct from public.stk_nrm(m_ad) then
        raise exception 'KR081: "%" reçetesinde "%" satırının mamul rengi adı "%" ile kimliği çelişiyor — teslim kaydedilmedi, hiçbir şey yazılmadı. Reçetede mamul rengini yeniden seçin.', mad, hadi, btrim(m_ad) using errcode = 'KR081'; end if;
    else
      select count(distinct v.renk_id), min(v.renk_id) into m_n, m_id from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = rurun and public.stk_nrm(r.ad) = public.stk_nrm(m_ad);
      if m_n <> 1 then
        raise exception 'KR089: "%" reçetesinde "%" satırının mamul rengi ("%") üründe tek bir renk kaydına bağlanamıyor (% kayıt) — hangi mamul renginin satırı olduğu belli değil; teslim kaydedilmedi, hiçbir şey yazılmadı.', mad, hadi, btrim(m_ad), m_n using errcode = 'KR089'; end if;
    end if;
  end if;
  if m_id is distinct from e_rid then
    raise exception 'KR089: "%" reçetesinde "%" satırı "%" mamul renginin satırı; "%" üretim emri "%" renginde — yanlış mamul satırıyla tüketim yapılmadı, teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.',
      mad, hadi, coalesce(nullif(btrim(coalesce(m_ad, '')), ''), 'renksiz'), coalesce(u_no, s ->> 'uretimId'), coalesce(nullif(btrim(coalesce(u_renk, '')), ''), 'renksiz') using errcode = 'KR089'; end if;
  m_ad := x ->> 'mamulBeden';
  if btrim(coalesce(m_ad, '')) <> 'Tüm Bedenler' and not public.stk_yer_tutucu_mu(m_ad) then
    m_id := nullif(btrim(coalesce(x ->> 'mamulOlcuId', '')), '');
    if m_id is not null then
      select ad into k_ad from public.stk_olcu where id = m_id;
      if not found or public.stk_nrm(k_ad) is distinct from public.stk_nrm(m_ad) then
        raise exception 'KR081: "%" reçetesinde "%" satırının mamul bedeni adı "%" ile kimliği çelişiyor — teslim kaydedilmedi, hiçbir şey yazılmadı.', mad, hadi, btrim(m_ad) using errcode = 'KR081'; end if;
    else
      select count(distinct v.olcu_id), min(v.olcu_id) into m_n, m_id from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = rurun and public.stk_nrm(o.ad) = public.stk_nrm(m_ad);
      if m_n <> 1 then
        raise exception 'KR089: "%" reçetesinde "%" satırının mamul bedeni ("%") üründe tek bir beden kaydına bağlanamıyor (% kayıt) — teslim kaydedilmedi, hiçbir şey yazılmadı.', mad, hadi, btrim(m_ad), m_n using errcode = 'KR089'; end if;
    end if;
    if not exists (select 1 from jsonb_each_text(case when jsonb_typeof(u_ek -> 'olcuIdleri') = 'object' then u_ek -> 'olcuIdleri' else '{}'::jsonb end) b where b.value = m_id) then
      raise exception 'KR089: "%" reçetesinde "%" satırı "%" bedeninin satırı; "%" üretim emrinde o beden yok — yanlış mamul satırıyla tüketim yapılmadı, teslim kaydedilmedi, hiçbir şey yazılmadı.', mad, hadi, btrim(m_ad), coalesce(u_no, s ->> 'uretimId') using errcode = 'KR089'; end if;
  end if;
  -- REÇETENİN GÖRÜLEN HÂLİ (bayat miktar / proses). Açık üretim emri reçeteyi DONDURMAZ: tüketim teslim anındaki GÜNCEL reçeteyle yapılır.
  -- İstemci hesabında kullandığı birim miktarı ve prosesi bildirir; sunucudaki satırla aynı değilse (reçete bu arada başka cihazda
  -- değişmiş) eski miktarla tüketim sessizce kabul EDİLMEZ — teslim reddedilir, kullanıcı yenileyip güncel reçeteyle teslim alır.
  begin g_mik := (s ->> 'receteMiktar')::numeric; exception when others then g_mik := null; end;
  begin r_mik := (x ->> 'miktar')::numeric; exception when others then r_mik := null; end;
  if g_mik is null or not (s ? 'receteProses') then
    raise exception 'KR085: Tüketim satırının reçete bağı eksik (reçetenin görülen birim miktarı / prosesi yok) — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.' using errcode = 'KR085'; end if;
  if g_mik is distinct from r_mik then
    raise exception 'KR087: "%" reçetesinde "%" satırının birim miktarı değişmiş (şimdi %, ekranda %) — eski miktarla tüketim yapılmadı, teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip güncel reçeteyle yeniden deneyin.', mad, hadi, coalesce(r_mik::text, '?'), g_mik using errcode = 'KR087'; end if;
  if btrim(coalesce(s ->> 'receteProses', '')) is distinct from btrim(coalesce(x ->> 'proses', '')) then
    raise exception 'KR087: "%" reçetesinde "%" satırının prosesi değişmiş (şimdi "%", ekranda "%") — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip güncel reçeteyle yeniden deneyin.', mad, hadi, btrim(coalesce(x ->> 'proses', '')), btrim(coalesce(s ->> 'receteProses', '')) using errcode = 'KR087'; end if;
  if (x ->> 'hammaddeUrunId') is distinct from (s ->> 'urunId') then
    raise exception 'KR083: "%" reçetesindeki "%" satırı başka bir hammaddeye ait — teslim kaydedilmedi, hiçbir şey yazılmadı.', mad, hadi using errcode = 'KR083'; end if;
  -- SATIRIN SAĞLIĞI. Adı yer tutucu olan alanın kimliği yok sayılır (canlıdaki "Standart" satırları).
  rid := case when public.stk_yer_tutucu_mu(x ->> 'renk') then null else nullif(btrim(coalesce(x ->> 'renkId', '')), '') end;
  oid_ := case when public.stk_yer_tutucu_mu(x ->> 'beden') then null else nullif(btrim(coalesce(x ->> 'olcuId', '')), '') end;
  if rid is not null then
    select ad, aktif into k_ad, k_aktif from public.stk_renk where id = rid;
    if not found then raise exception 'KR084: "%" reçetesinde "%" satırının renk kaydı YOK (silinmiş) — teslim kaydedilmedi, hiçbir şey yazılmadı. Reçetede rengi yeniden seçin.', mad, hadi using errcode = 'KR084'; end if;
    if public.stk_nrm(k_ad) is distinct from public.stk_nrm(x ->> 'renk') then
      raise exception 'KR081: "%" reçetesinde "%" satırının renk adı "%" ile kimliğin adı "%" çelişiyor — hangisinden düşüleceği belli değil, teslim kaydedilmedi, hiçbir şey yazılmadı.', mad, hadi, btrim(x ->> 'renk'), k_ad using errcode = 'KR081'; end if;
    if not k_aktif and not amb then raise exception 'KR082: "%" reçetesinde "%" satırı PASİF renk kaydına ("%") bağlı — pasif renge tüketim yapılmadı, hiçbir şey yazılmadı.', mad, hadi, k_ad using errcode = 'KR082'; end if;
  end if;
  if oid_ is not null then
    select ad, aktif into k_ad, k_aktif from public.stk_olcu where id = oid_;
    if not found then raise exception 'KR084: "%" reçetesinde "%" satırının ölçü kaydı YOK (silinmiş) — teslim kaydedilmedi, hiçbir şey yazılmadı.', mad, hadi using errcode = 'KR084'; end if;
    if public.stk_nrm(k_ad) is distinct from public.stk_nrm(x ->> 'beden') then
      raise exception 'KR081: "%" reçetesinde "%" satırının ölçü adı "%" ile kimliğin adı "%" çelişiyor — teslim kaydedilmedi, hiçbir şey yazılmadı.', mad, hadi, btrim(x ->> 'beden'), k_ad using errcode = 'KR081'; end if;
    if not k_aktif then raise exception 'KR082: "%" reçetesinde "%" satırı PASİF ölçü kaydına ("%") bağlı — tüketim yapılmadı, hiçbir şey yazılmadı.', mad, hadi, k_ad using errcode = 'KR082'; end if;
  end if;
  -- Tüketim satırındaki yer tutucu kaydın kimliği kimlik değildir (Paket Y ile aynı kural).
  if g_rid is not null and public.stk_yer_tutucu_mu(g_rad) and exists (select 1 from public.stk_renk r where r.id = g_rid and public.stk_yer_tutucu_mu(r.ad)) then g_rid := null; end if;
  if g_oid is not null and public.stk_yer_tutucu_mu(g_oad) and exists (select 1 from public.stk_olcu o where o.id = g_oid and public.stk_yer_tutucu_mu(o.ad)) then g_oid := null; end if;
  -- HEDEF VARYANT REÇETEDEN ÇÖZÜLÜR. Tüketim satırının gönderdiği renk / ölçü yalnız KARŞILAŞTIRILIR: reçeteden farklıysa (ekranda
  -- değiştirilmiş yük ya da istemcinin elindeki reçete BAYAT — satır bu arada başka cihazda değişmiş) tüketim reddedilir.
  if amb then
    -- SİPARİŞTE SEÇİLEN AMBALAJ RENGİ (055 ambalajRengiUygula): renk reçeteden değil emirdeki tercihten gelir. İSTEĞİN İŞARETİNE GÜVENİLMEZ
    -- (sürüm 6, inceleme bulgusu: işaret sıradan bir hammadde satırına eklenerek reçetenin renk denetimi aşılabiliyordu). Sunucu KENDİ
    -- verisinden doğrular: (1) satır değişken ambalaj mı — satırda `ambalajDegisken` true, ya da alan yoksa hammadde "Ambalaj" tipli ve
    -- mamul değil (istemcideki `ambalajDegiskenSatirMi` ile aynı kural); (2) emirde ambalaj tercihi var mı ve gönderilen renk O renk mi
    -- (tercih belirli bir ambalaj ürününe bağlıysa bu hammadde o ürün mü); (3) o renk hammaddenin ETKİN bir varyantı mı (izinli seçenek).
    select kategori, coalesce(malzeme_tipi, '') into a_kat, a_tip from public.urunler where id = s ->> 'urunId';
    if not (case when x ? 'ambalajDegisken' then coalesce(x ->> 'ambalajDegisken', '') = 'true' else coalesce(a_kat, '') <> 'Mamul' and a_tip = 'Ambalaj' end) then
      raise exception 'KR083: "%" reçetesinde "%" satırı değişken ambalaj satırı DEĞİL — rengi siparişten gelemez; reçetedeki renkten başka renkle tüketim yapılmadı, teslim kaydedilmedi, hiçbir şey yazılmadı.', mad, hadi using errcode = 'KR083'; end if;
    a_renk := nullif(btrim(coalesce(case when jsonb_typeof(u_amb) = 'object' then u_amb ->> 'renk' else null end, '')), '');
    if a_renk is null or public.stk_nrm(a_renk) is distinct from public.stk_nrm(g_rad)
       or (coalesce(u_amb ->> 'urunId', '') <> '' and (u_amb ->> 'urunId') is distinct from (s ->> 'urunId')) then
      raise exception 'KR083: "%" üretim emrinin ambalaj tercihi "%"; tüketim satırı "%" rengini gösteriyor — siparişte seçilmemiş ambalaj rengiyle tüketim yapılmadı, teslim kaydedilmedi, hiçbir şey yazılmadı.',
        coalesce(u_no, s ->> 'uretimId'), coalesce(a_renk, 'yok'), coalesce(nullif(btrim(coalesce(g_rad, '')), ''), 'renksiz') using errcode = 'KR083'; end if;
    if not exists (select 1 from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id where v.urun_id = s ->> 'urunId' and v.aktif and r.aktif
                     and public.stk_nrm(r.ad) = public.stk_nrm(g_rad) and (g_rid is null or r.id = g_rid)) then
      raise exception 'KR083: "%" ambalajının "%" renginde etkin bir stok kartı satırı yok — izinli olmayan ambalaj rengiyle tüketim yapılmadı, teslim kaydedilmedi, hiçbir şey yazılmadı.', hadi, btrim(coalesce(g_rad, '')) using errcode = 'KR083'; end if;
    -- (4) REÇETENİN İZİN LİSTESİ (sürüm 7, inceleme bulgusu): satırda DOLU bir `ambalajSecenekleri` listesi varsa renk o listede olmalı —
    -- stokta etkin ama reçetede izin verilmemiş renk, emrin tercihine yazılmış olsa da geçmez. Liste yoksa / boşsa / dizi değilse anlamı
    -- "hammaddenin güncel TÜM renkleri"dir (055 `ambalajRenkSecenekleri` ile aynı kural); o durumda (3) yeterlidir.
    if jsonb_typeof(x -> 'ambalajSecenekleri') = 'array' and jsonb_array_length(x -> 'ambalajSecenekleri') > 0
       and not exists (select 1 from jsonb_array_elements_text(x -> 'ambalajSecenekleri') i where public.stk_nrm(i) = public.stk_nrm(g_rad)) then
      raise exception 'KR083: "%" reçetesinde "%" ambalajı için "%" rengi izinli seçenekler arasında değil — reçetenin izin vermediği ambalaj rengiyle tüketim yapılmadı, teslim kaydedilmedi, hiçbir şey yazılmadı.', mad, hadi, btrim(coalesce(g_rad, '')) using errcode = 'KR083'; end if;
    h_rid := g_rid; h_rad := g_rad;
  else
    if (case when public.stk_yer_tutucu_mu(g_rad) then '' else public.stk_nrm(g_rad) end) is distinct from (case when public.stk_yer_tutucu_mu(x ->> 'renk') then '' else public.stk_nrm(x ->> 'renk') end)
       or (g_rid is not null and rid is not null and g_rid <> rid) then
      raise exception 'KR083: "%" reçetesinde "%" satırının rengi "%"; tüketim satırı başka bir renk gösteriyor ("%") — reçete değişmiş olabilir. Teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.',
        mad, hadi, coalesce(nullif(btrim(coalesce(x ->> 'renk', '')), ''), 'renksiz'), coalesce(nullif(btrim(coalesce(g_rad, '')), ''), 'renksiz') using errcode = 'KR083'; end if;
    h_rid := coalesce(rid, g_rid);   -- reçetede yalnız ad varsa (kimlik henüz yazılmamış satır) adı uyuşan gönderilen kimlik kullanılır
    h_rad := case when public.stk_yer_tutucu_mu(x ->> 'renk') then null else x ->> 'renk' end;
  end if;
  if (case when public.stk_yer_tutucu_mu(g_oad) then '' else public.stk_nrm(g_oad) end) is distinct from (case when public.stk_yer_tutucu_mu(x ->> 'beden') then '' else public.stk_nrm(x ->> 'beden') end)
     or (g_oid is not null and oid_ is not null and g_oid <> oid_) then
    raise exception 'KR083: "%" reçetesinde "%" satırının ölçüsü "%"; tüketim satırı başka bir ölçü gösteriyor ("%") — reçete değişmiş olabilir. Teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.',
      mad, hadi, coalesce(nullif(btrim(coalesce(x ->> 'beden', '')), ''), 'ölçüsüz'), coalesce(nullif(btrim(coalesce(g_oad, '')), ''), 'ölçüsüz') using errcode = 'KR083'; end if;
  h_oid := coalesce(oid_, g_oid);
  h_oad := case when public.stk_yer_tutucu_mu(x ->> 'beden') then null else x ->> 'beden' end;
  hedef := (s - 'varyantId' - 'renkId' - 'renk' - 'olcuId' - 'olcu' - 'beden') || jsonb_build_object('renkId', h_rid, 'renk', h_rad, 'olcuId', h_oid, 'olcu', h_oad);
  vid := public.stk_varyant_coz_k(hedef);
  -- Gönderilen varyant kimliği reçetenin çıktığı varyant değilse (ekran başka varyantı göstermiş): ret.
  if g_vid is not null and g_vid <> vid then
    raise exception 'KR083: "%" reçetesinde "%" satırı başka bir varyanta çıkıyor; tüketim satırının gösterdiği varyant o değil — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.', mad, hadi using errcode = 'KR083'; end if;
  -- PASİF RENGE / PASİF VARYANTA TÜKETİM REDDİ (kimlikli yolda da): düşülecek varyant ya da bağlı olduğu renk / ölçü kaydı pasifse.
  select v.aktif, r.ad, o.ad into v_aktif, v_renk, v_olcu from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id and not r.aktif left join public.stk_olcu o on o.id = v.olcu_id and not o.aktif where v.id = vid;
  if not coalesce(v_aktif, false) or v_renk is not null or v_olcu is not null then
    raise exception 'KR082: "%" reçetesinde "%" satırının düşeceği varyant ya da renk / ölçü kaydı PASİF — pasif kayda tüketim yapılmadı, hiçbir şey yazılmadı.', mad, hadi using errcode = 'KR082'; end if;
  return vid;
end
""")
# İSTEMCİNİN SORDUĞU SÜRÜM (sürüm 6, inceleme bulgusu: paket yokken yeni istemci reçete bağlı tüketimi eski yoldan denetimsiz gönderiyordu).
# İstemci tüketimden önce rpc/rct_surum çağırır; fonksiyon yoksa (paket kurulu değil) ya da sürüm eskiyse tüketimi GÖNDERMEZ.

# ───────── SÜRÜM 8: TÜKETİM × BU TESLİMİN BEDEN DAĞILIMI (29 Kasım, son inceleme bulgusu) ─────────
# Bulgu: tüketim satırının reçete satırı "emrin bedenlerinden birinin" satırı olunca kabul ediliyordu (KR089); 40 + 41'li emirde yalnız 41
# teslim edilirken 40'ın satırıyla tüketim geçiyordu; açık teslim formu sırasında reçetenin mamul bedeni / "Tüm Bedenler" kapsamı değişirse
# istemcinin eski hesabı da geçiyordu. Kural (kullanıcı: "Sunucu yalnız bedenin emirde bulunmasını değil, tüketimin bu teslimin beden
# dağılımına uygunluğunu doğrulamalı. Hatalı işlemde hiçbir kayıt veya miktar değişmemeli"):
#   BAĞLAM: fişin her prosesi için (satırların receteProses'i; işaretli fişte ek.proses) — aynı istekte TESLİM ALINAN iş (atama) varsa
#     dağılım = o işin teslim sonucu (sağlam + tamir + hurda, beden beden; her beden sunucudaki verilen işi aşamaz); yoksa adım emrin ARA
#     PROSESİ olmalı (emir adımlarında araProsesId / araProsesCariId) ve dağılım = emrin beden dağılımı; ikisi de değilse KR092.
#   BEKLENEN: güncel reçetenin o prosese ait, emrin mamul rengine uyan her satırı (istemci 079 / 080 ile AYNI seçim): "Tüm Bedenler" →
#     toplam adet; beden satırı → dağılımdaki o bedenin adedi (kimlikle; kimlik yoksa adla); adet 0 ise satır bu teslimde tüketilmez.
#     Tutar = birim × adet (2 basamak). İş verilirken hammadde ELLE verildiyse (sunucudaki işin ek.verilenHammaddeler, anahtar
#     hammadde|renk|boy) o anahtarın satırlarından TEK satır, tutar = elle verilen. Kalan (kısmi) işte: bkz. SÜRÜM 9 (aşağıda);
#     tamir işinde yalnız seçilen hammaddeler (tamir_hammaddeler).
#   KARŞILAŞTIRMA: beklenmeyen satır, aynı satır iki kez, yanlış tutar, EKSİK satır → KR093; teslim bütünüyle reddedilir (tek işlem).
# Denetim `fis_kes` içinde, satır doğrulamalarından (KR080–KR090) SONRA, alt kayıtlardan (atama) ÖNCE çalışır. İşaret
# (`fis.ek.receteTuketimi`, istemci 1.744.69+) ya da bağlı satır yoksa (eski istemci) denetim yapılmaz — bugünkü yol.
# ───────── SÜRÜM 12: REÇETE AÇIĞI — SATIR VAR, RENK UYMUYOR (1 Aralık, canlı bulgu) ─────────
# Bulgu: emrin mamul rengine uyan satır yoksa beklenen tüketim boş kalıyor, yalnız mamul yazan teslim kabul ediliyordu (10001'in silinen
# üretiminin teslimleri). Kullanıcı: "Bu proseste reçete satırı bulunduğu hâlde üretimin rengine hiçbir satır uymuyorsa teslim durdurulsun.
# Proseste hiç reçete satırı yoksa mevcut meşru akış korunsun. Yalnız onay sorusu, hatalı teslimi engellemez."
#   Sayılan satır: BEKLENEN'in aday satırı (kimliği olan, prosesi bu adım, hammaddesi kayıtlı; tamirde seçilen hammadde). Hiçbiri
#   `rct_mamul_renk_uygun` değilse KR094 (teslim bütünüyle reddedilir). Beden uyumsuzluğu (renk uyuyor, bu teslimde adet 0) KAPSAM DIŞI.
#   İlk kısmi teslimde elle verilenin tamamı düşülmüş eski kalan iş (`dusuldu`) denetlenmez. İşaretsiz (eski istemci) fiş: bugünkü yol.
# ───────── SÜRÜM 13: ÜRÜN DÜZEYİ RENK AÇIĞI (1 Aralık, AÇIK-4 — canlı olayın asıl yolu) ─────────
# Bulgu: üretim açılırken reçetede rengine (adla) uyan satır yoksa üretim tek "Üretim" adımı alıyordu; bu adımın reçete satırı olmadığı için
# sürüm 12 (adım düzeyi) bunu meşru "reçetesiz adım" sayıyordu. Kullanıcı: "Aynı durum eski istemci veya mevcut üretim üzerinden gelirse
# sunucu da teslimi reddetsin. Yalnız 'Üretim' adına bakarak karar verme; ürünün reçetesini ve renk eşleşmesini doğrula."
#   Fiş türü Üretim ve fişte üretim kimliği varsa: ürün reçetesinin kimlikli, hammaddesi kayıtlı satırları sayılır; en az biri varsa ve
#   hiçbiri emrin mamul rengine uymuyorsa KR095 — işaretsiz (eski istemci) ve bağsız fiş dahil, teslim bütünüyle reddedilir.
# ───────── SÜRÜM 14: BEDEN KAPSAMI (1 Aralık, AÇIK-1) ─────────
# Bulgu: rengi uyan satır olup emrin bir bedenine düşen satır yoksa o bedenin teslimi yalnız mamul yazıyordu (reçete onaydan sonra
# değişmiş açık üretim, onay kapısı olmayan hurda telafisi, ölçü adı / kimliği ayrışması). Kullanıcı: "Denetim, teslim edilen her beden için
# gerekli reçete kapsamını kimlikle doğrulasın. 40+41 emrinde yalnız 41 teslimi geçebilmeli; 41'in gerekli reçete kapsamı yoksa mamul
# girişi ve tüketim birlikte reddedilmeli."  → KR096 (yalnız işaretli fiş; işaretsiz eski istemci: AÇIK-2, sürüm kapısı).
# ───────── SÜRÜM 15: İŞARETSİZ / BAĞSIZ ÜRETİM FİŞİ (1 Aralık, AÇIK-2 — kullanıcı kararı: "B seçeneği") ─────────
# Sürüm kapısı (min_istemci_surum) yalnız numaraya bakar ve canlıda açılırsa fiş kurallarını da açar; bunun yerine sunucu üretim fişini
# kendisi tanır: işaretsiz (1.744.69 öncesi istemci), üretim bağı boş / kayıtsız ya da satırı başka üretime bağlı üretim fişi → KR097.
# ───────── SÜRÜM 9: KISMİ TESLİMİN KALANI ANAHTAR BAŞINA (30 Kasım, inceleme bulgusu) ─────────
# Bulgu: kalan iş tek genel bayrakla (ek.hammaddeDusuldu) işaretleniyordu; kalan teslimde HİÇBİR tüketim beklenmiyordu. Elle verilen
# toplam için doğru (ilk teslimde tamamen düştü), reçeteden hesaplanan hammadde için yanlış: 20 + 12 teslimde yalnız 20 çiftin malzemesi.
# Kullanıcı: "Aynı işte bazı hammaddeler elle verilmiş, bazıları reçeteden hesaplanmış olabilir; tek genel bayrak bunları ayıramaz."
#   • Elle verilen anahtar (iş verilirken ek.verilenHammaddeler; hammadde|renk|boy): toplamın tamamı işin İLK tesliminde, tek satırda —
#     bu teslimde o anahtarın bedeni olmasa da (malzeme ustaya bütünüyle verildi).
#   • Kısmi teslimde aynı istekte açılan kalan iş (ek.kismiKalanKaynak) ek.dusulenHammaddeler'de bu teslimde (ve öncekilerde) tamamen
#     düşülen anahtarları TAM taşır (küme eşitliği); verilen taşımaz. Kalan teslimde listedeki anahtar tüketilmez, öteki anahtarlar
#     reçeteden kalan teslimin adedi kadar. İki kısmi teslimin toplamı = tam teslim.
#   • Listesiz kalan iş (1.744.71 öncesi; genel bayrak): bugünkü gibi tüketim yok, kalanı da listesiz (eski emirlere dokunulmaz).
#   • Genel bayrak yeni kalan işte de yazılır: liste bilmeyen geri dönüş istemcisi kalan teslimde hiç düşmez (eski eksik düşüm; elle
#     verilenin iki kez düşülmesinden güvenli).
F["rct_sayi"] = ("(v jsonb)", "numeric", "immutable", r"""
begin
  if jsonb_typeof(v) = 'number' then return (v #>> '{}')::numeric; end if;
  if jsonb_typeof(v) = 'string' and btrim(v #>> '{}') ~ '^-?[0-9]+([.][0-9]+)?\Z' then return btrim(v #>> '{}')::numeric; end if;
  return null;
end""")
# JavaScript'in şablon metnindeki değer: alan yoksa "undefined", null ise "null" (istemcinin elle verilen anahtarı `${r.beden}` ile kurulur).
F["rct_js"] = ("(v jsonb)", "text", "immutable", r"""
begin
  if v is null then return 'undefined'; end if;
  if jsonb_typeof(v) = 'null' then return 'null'; end if;
  if jsonb_typeof(v) = 'string' then return v #>> '{}'; end if;
  return v::text;
end""")
# İstemcideki `receteMamulKimligi` (055): yazılı kimlik → yoksa adın MAMULÜN kendi varyantlarında tek kaydı → yoksa null.
F["rct_mamul_kimligi"] = ("(p_tur text, p_urun text, p_ad text, p_yazili text)", "text", "stable", r"""
declare n int; aday text;
begin
  if nullif(btrim(coalesce(p_yazili, '')), '') is not null then return btrim(p_yazili); end if;
  if public.stk_yer_tutucu_mu(p_ad) then return null; end if;
  if p_tur = 'renk' then
    select count(distinct v.renk_id), min(v.renk_id) into n, aday from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id
     where v.urun_id = p_urun and public.stk_nrm(r.ad) = public.stk_nrm(p_ad);
  else
    select count(distinct v.olcu_id), min(v.olcu_id) into n, aday from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id
     where v.urun_id = p_urun and public.stk_nrm(o.ad) = public.stk_nrm(p_ad);
  end if;
  return case when n = 1 then aday else null end;
end""")
# İstemcideki `receteSatiriMamulRenginde`: iki kimlik de biliniyorsa onlar, değilse ad (birebir).
F["rct_mamul_renk_uygun"] = ("(x jsonb, urun text, u_renk text, u_rid text)", "boolean", "stable", r"""
declare satir text := public.rct_mamul_kimligi('renk', urun, x ->> 'mamulRenk', x ->> 'mamulRenkId');
        hedef text := public.rct_mamul_kimligi('renk', urun, u_renk, u_rid);
begin
  if satir is not null and hedef is not null then return satir = hedef; end if;
  return coalesce(x ->> 'mamulRenk', '') = coalesce(u_renk, '');
end""")
# İstemcideki `receteSatiriBedenAdi`: satırın geçerli olduğu beden ADI (dağılımın bedenlerinden) ya da null.
F["rct_teslim_bedeni"] = ("(x jsonb, urun text, dag jsonb, olcu_idleri jsonb)", "text", "stable", r"""
declare satir text := public.rct_mamul_kimligi('olcu', urun, x ->> 'mamulBeden', x ->> 'mamulOlcuId'); hedef text; b text; adla text;
begin
  for b in select k from jsonb_object_keys(dag) k loop
    hedef := public.rct_mamul_kimligi('olcu', urun, b, case when jsonb_typeof(olcu_idleri) = 'object' then olcu_idleri ->> b end);
    if satir is not null and hedef is not null then
      if satir = hedef then return b; end if;
    elsif b = (x ->> 'mamulBeden') and adla is null then
      adla := b;
    end if;
  end loop;
  return adla;
end""")
F["rct_teslim_fis_denetle"] = ("(f jsonb, satirlar jsonb, atamalar jsonb)", "void", "volatile", r"""
declare
  isaret boolean := coalesce(f -> 'ek' ->> 'receteTuketimi', '') = 'true';
  bagli jsonb; un int; uid_ text;
  u_urun text; u_renk text; u_no text; u_ek jsonb; u_bm jsonb; u_pi jsonb; u_amb jsonb;
  rec jsonb; mad text; pr text; ne int; n jsonb; e public.uretim_atamalari;
  dag jsonb; toplam numeric; tamir boolean; tamir_h jsonb; dusuldu boolean; verilen jsonb; dagmetin text; isad text; dusulen jsonb; kl jsonb; kn int; gerek jsonb; yazili jsonb;
  x jsonb; s jsonb; hid text; hadi text; b text; adet numeric; birim numeric; tutar numeric; anahtar text; degisken boolean; etkin text;
  a_kat text; a_tip text; bek jsonb; gruplar jsonb; q numeric; rid text; sayi int; gtut numeric; tercih jsonb; pn int; rn int; kg text; kb text;
begin
  select coalesce(jsonb_agg(s0), '[]'::jsonb) into bagli from jsonb_array_elements(coalesce(satirlar, '[]'::jsonb)) s0
   where nullif(btrim(coalesce(s0 ->> 'receteSatirId', '')), '') is not null and nullif(btrim(coalesce(s0 ->> 'receteUrunId', '')), '') is not null;
  -- SÜRÜM 15 — İŞARETSİZ / BAĞSIZ ÜRETİM FİŞİ (KR097; AÇIK-2). Her şeyden ÖNCE: üretim fişi (türü / kaynağı Üretim, öneki ÜRT, fişte ya da
  -- herhangi bir stok satırında üretim kimliği) (1) reçete tüketim işaretini taşımalı — üretim fişini yalnız 1.744.69+ istemcinin teslim
  -- yükü (079 teslim, 080 ara proses) kurar ve HER zaman işaretler; işaretsiz fiş eski istemcidir (1.744.48 kuşağı, 1.744.91 dahil —
  -- sürüm başlığından bağımsız); (2) fişin üretim kimliği dolu olmalı ve sunucudaki bir üretimi göstermeli — boş bırakılırsa R8–R14
  -- denetimleri (hepsi üretim kaydından başlar) atlanırdı; (3) satırların üretim kimliği varsa fişinkiyle aynı olmalı.
  -- Kural fis_kes içinde, satır doğrulamalarından SONRA, alt kayıtlardan (atama) ÖNCE: ret = hiçbir fiş / hareket / atama yazılmaz.
  -- Fiş iptali (geri alma, fis_iptal) bu yoldan geçmez — eski işaretsiz teslimler geri alınabilir.
  if coalesce(f ->> 'tur', '') = 'Üretim' or coalesce(f ->> 'kaynak', '') = 'Üretim' or coalesce(f ->> 'onek', '') = 'ÜRT'
     or nullif(btrim(coalesce(f ->> 'uretimId', '')), '') is not null
     or exists (select 1 from jsonb_array_elements(coalesce(satirlar, '[]'::jsonb)) s0 where nullif(btrim(coalesce(s0 ->> 'uretimId', '')), '') is not null)
     -- Aynı istekte üretim işi (atama) yazılıyorsa fiş de üretim fişidir: türü "Giriş" yapılmış bağsız bir fişle iş tüketimsiz "teslim
     -- alındı" olarak kapatılamasın.
     or jsonb_array_length(coalesce(atamalar, '[]'::jsonb)) > 0 then
    if not isaret then
      raise exception 'KR097: Üretim teslimi reçete tüketim işareti taşımıyor (eski uygulama) — teslim kaydedilmedi. Uygulamayı yenileyip yeniden deneyin.' using errcode = 'KR097'; end if;
    if nullif(btrim(coalesce(f ->> 'uretimId', '')), '') is null or not exists (select 1 from public.uretim where id = f ->> 'uretimId') then
      raise exception 'KR097: Üretim fişinin üretim bağı yok ya da üretim sunucuda bulunamadı (%) — teslim kaydedilmedi. Sayfayı yenileyin.', coalesce(nullif(f ->> 'uretimId', ''), 'boş') using errcode = 'KR097'; end if;
    if exists (select 1 from jsonb_array_elements(coalesce(satirlar, '[]'::jsonb)) s0
                where nullif(btrim(coalesce(s0 ->> 'uretimId', '')), '') is not null and s0 ->> 'uretimId' <> f ->> 'uretimId') then
      raise exception 'KR097: Üretim fişinde başka bir üretime bağlı satır var — teslim kaydedilmedi.' using errcode = 'KR097'; end if;
  end if;
  -- SÜRÜM 13 — ÜRÜN DÜZEYİ RENK AÇIĞI (KR095; AÇIK-4). İŞARETTEN ve BAĞLI SATIRDAN ÖNCE: eski (işaretsiz) istemci ve reçete bağı taşımayan
  -- teslim de denetlenir. Adım adına ("Üretim") bakılmaz: üretimin ürününün reçetesinde kimlikli, hammaddesi kayıtlı satır VAR ve hiçbiri
  -- emrin mamul rengine (`rct_mamul_renk_uygun`, tüketimle aynı kimlik esaslı kural) uymuyorsa bu üretime teslim kabul edilmez. Reçetesiz
  -- ürün (sayılacak satır yok) ve ürün kartı olmayan üretim (numune) bugünkü yoldan geçer.
  if coalesce(f ->> 'tur', '') = 'Üretim' and nullif(btrim(coalesce(f ->> 'uretimId', '')), '') is not null then
    select urun_id, renk, case when jsonb_typeof(ek) = 'object' then ek else '{}'::jsonb end into u_urun, u_renk, u_ek from public.uretim where id = f ->> 'uretimId';
    if found then
      select u0.ad, case when jsonb_typeof(u0.recete) = 'array' then u0.recete else '[]'::jsonb end into mad, rec from public.urunler u0 where u0.id = u_urun;
      if found then
        select count(*), count(*) filter (where public.rct_mamul_renk_uygun(r, u_urun, u_renk, nullif(btrim(coalesce(u_ek ->> 'renkId', '')), '')))
          into pn, rn from jsonb_array_elements(coalesce(rec, '[]'::jsonb)) r
         where nullif(btrim(coalesce(r ->> 'id', '')), '') is not null and exists (select 1 from public.urunler h where h.id = r ->> 'hammaddeUrunId');
        -- İleti kısa, önemli kısım başta (istemciler ilk 160 karakteri gösterir).
        if pn > 0 and rn = 0 then
          raise exception 'KR095: Reçetede bu üretimin "%" rengine bağlı hiçbir satır yok — teslim kaydedilmedi. Reçeteye bu rengin satırlarını ekleyin (ürün: %, reçete satırı: %).',
            coalesce(u_renk, '?'), coalesce(mad, u_urun), pn using errcode = 'KR095'; end if;
      end if;
    end if;
  end if;
  if jsonb_array_length(bagli) = 0 and not isaret then return; end if;   -- eski istemci / reçetesiz fiş: bugünkü yol
  select count(distinct z), min(z) into un, uid_ from (
    select nullif(btrim(coalesce(s0 ->> 'uretimId', '')), '') as z from jsonb_array_elements(bagli) s0
    union all select nullif(btrim(coalesce(f ->> 'uretimId', '')), '')) q0 where z is not null;
  if un = 0 then return; end if;
  if un > 1 then
    raise exception 'KR093: Bir fişte birden çok üretim emrinin reçeteye bağlı tüketimi var — teslim kaydedilmedi, hiçbir şey yazılmadı.' using errcode = 'KR093'; end if;
  select urun_id, renk, siparis_no, case when jsonb_typeof(ek) = 'object' then ek else '{}'::jsonb end,
         case when jsonb_typeof(beden_miktarlari) = 'array' then beden_miktarlari else '[]'::jsonb end,
         case when jsonb_typeof(proses_ilerleme) = 'array' then proses_ilerleme else '[]'::jsonb end, to_jsonb(ambalaj)
    into u_urun, u_renk, u_no, u_ek, u_bm, u_pi, u_amb from public.uretim where id = uid_;
  if not found then return; end if;   -- bağlı satırda emir yoksa satır doğrulaması (KR086) zaten reddetti
  select u0.ad, case when jsonb_typeof(u0.recete) = 'array' then u0.recete else '[]'::jsonb end into mad, rec from public.urunler u0 where u0.id = u_urun;
  rec := coalesce(rec, '[]'::jsonb); mad := coalesce(mad, u_urun);
  if exists (select 1 from jsonb_array_elements(bagli) s0 where coalesce(public.rct_sayi(s0 -> 'miktar'), 0) >= 0) then
    raise exception 'KR093: Reçeteye bağlı satır tüketim (eksi miktar) olmalı — teslim kaydedilmedi, hiçbir şey yazılmadı.' using errcode = 'KR093'; end if;
  for pr in select distinct coalesce(s0 ->> 'receteProses', '') from jsonb_array_elements(bagli) s0
            union select coalesce(f -> 'ek' ->> 'proses', '') where isaret loop
    -- BAĞLAM: bu istekte teslim alınan iş ya da ara proses
    select count(*) into ne from jsonb_array_elements(coalesce(atamalar, '[]'::jsonb)) a
     where coalesce((a ->> 'tamamlandi_mi')::boolean, false) and a ->> 'uretim_id' = uid_ and coalesce(a ->> 'proses', '') = pr;
    if ne > 1 then
      raise exception 'KR093: "%" üretiminde "%" adımında aynı istekte birden çok iş teslim ediliyor — reçeteye bağlı tüketim hangi teslime ait belli değil; teslim kaydedilmedi, hiçbir şey yazılmadı.', coalesce(u_no, uid_), pr using errcode = 'KR093'; end if;
    tamir := false; tamir_h := '[]'::jsonb; dusuldu := false; verilen := '{}'::jsonb; dusulen := '[]'::jsonb; n := null; e := null;
    if ne = 1 then
      select a into n from jsonb_array_elements(atamalar) a
       where coalesce((a ->> 'tamamlandi_mi')::boolean, false) and a ->> 'uretim_id' = uid_ and coalesce(a ->> 'proses', '') = pr;
      select * into e from public.uretim_atamalari where id = n ->> 'id';
      if not found then
        raise exception 'KR093: Teslim alınan iş sunucuda yok (atama %) — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyin.', n ->> 'id' using errcode = 'KR093'; end if;
      select coalesce(jsonb_object_agg(z.bd, z.m), '{}'::jsonb) into dag from (
        select bd, sum(m) as m from (
          select kv.key as bd, public.rct_sayi(kv.value) as m from jsonb_each(case when jsonb_typeof(n -> 'sonuc' -> 'saglam') = 'object' then n -> 'sonuc' -> 'saglam' else '{}'::jsonb end) kv
          union all select y ->> 'beden', public.rct_sayi(y -> 'miktar') from jsonb_array_elements(case when jsonb_typeof(n -> 'sonuc' -> 'tamir') = 'array' then n -> 'sonuc' -> 'tamir' else '[]'::jsonb end) y
          union all select y ->> 'beden', public.rct_sayi(y -> 'miktar') from jsonb_array_elements(case when jsonb_typeof(n -> 'sonuc' -> 'hurda') = 'array' then n -> 'sonuc' -> 'hurda' else '[]'::jsonb end) y
        ) w where coalesce(bd, '') <> '' and m is not null group by bd having sum(m) > 0) z;
      for b, q in select key, value::numeric from jsonb_each_text(dag) loop
        if q > coalesce(public.rct_sayi(case when jsonb_typeof(e.beden_miktarlari) = 'object' then e.beden_miktarlari -> b end), 0) then
          raise exception 'KR093: "%" üretiminde "%" işinin teslimi % bedeninden % adet gösteriyor; iş bu bedenden % adet verilmiş — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyin.',
            coalesce(u_no, uid_), pr, b, q, coalesce(public.rct_sayi(case when jsonb_typeof(e.beden_miktarlari) = 'object' then e.beden_miktarlari -> b end), 0) using errcode = 'KR093'; end if;
      end loop;
      tamir := coalesce(e.tamir_mi, false);
      tamir_h := case when jsonb_typeof(e.tamir_hammaddeler) = 'array' then e.tamir_hammaddeler else '[]'::jsonb end;
      -- SÜRÜM 9: kalan işte karar ANAHTAR başına. Liste (ek.dusulenHammaddeler) varsa: listedeki anahtarın elle verilen toplamı önceki
      -- teslimde tamamen düşüldü (tüketim yok), öteki anahtarlar reçeteden bu teslimin adedi kadar. Liste YOKSA eski kalan iş (1.744.71
      -- öncesi; genel bayrak) → bugünkü gibi hiç tüketim (eski emirlere dokunulmaz).
      dusulen := case when jsonb_typeof(e.ek -> 'dusulenHammaddeler') = 'array' then e.ek -> 'dusulenHammaddeler' else '[]'::jsonb end;
      dusuldu := coalesce(e.ek ->> 'hammaddeDusuldu', '') = 'true' and jsonb_typeof(e.ek -> 'dusulenHammaddeler') is distinct from 'array';
      verilen := case when jsonb_typeof(e.ek -> 'verilenHammaddeler') = 'object' then e.ek -> 'verilenHammaddeler' else '{}'::jsonb end;
      isad := 'teslim edilen iş';
    else
      if not exists (select 1 from jsonb_array_elements(u_pi) y where coalesce(y ->> 'proses', '') = pr
                       and coalesce(nullif(btrim(coalesce(y ->> 'araProsesId', '')), ''), nullif(btrim(coalesce(y ->> 'araProsesCariId', '')), '')) is not null) then
        if not exists (select 1 from jsonb_array_elements(bagli) s0 where coalesce(s0 ->> 'receteProses', '') = pr) then continue; end if;
        raise exception 'KR092: "%" reçetesinin "%" adımı için reçeteye bağlı tüketim var ama bu istekte o adımın teslim edilen işi yok (ara proses de değil) — tüketim yalnız teslimle birlikte yapılır; teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.', mad, pr using errcode = 'KR092'; end if;
      select coalesce(jsonb_object_agg(z.bd, z.m), '{}'::jsonb) into dag from (
        select y ->> 'beden' as bd, sum(public.rct_sayi(y -> 'miktar')) as m from jsonb_array_elements(u_bm) y
         where coalesce(y ->> 'beden', '') <> '' group by 1 having sum(public.rct_sayi(y -> 'miktar')) > 0) z;
      isad := 'ara proses (emrin tamamı)';
    end if;
    select coalesce(sum(value::numeric), 0) into toplam from jsonb_each_text(dag);
    dagmetin := coalesce((select string_agg(key || ' × ' || value, ', ' order by key) from jsonb_each_text(dag)), 'yok');
    -- BEKLENEN: güncel reçeteden (istemci 079 / 080 ile aynı seçim)
    bek := '{}'::jsonb; gruplar := '{}'::jsonb;
    pn := 0; rn := 0;
    if not dusuldu then
      for x in select r from jsonb_array_elements(rec) r where nullif(btrim(coalesce(r ->> 'id', '')), '') is not null and coalesce(r ->> 'proses', '') = pr loop
        hid := x ->> 'hammaddeUrunId';
        select kategori, coalesce(malzeme_tipi, '') into a_kat, a_tip from public.urunler where id = hid;
        if not found then continue; end if;
        if tamir and not (tamir_h ? hid) then continue; end if;
        pn := pn + 1;   -- sürüm 12: bu prosesin (tamirde: seçilen hammaddenin) kayıtlı hammaddeli reçete satırı
        if not public.rct_mamul_renk_uygun(x, u_urun, u_renk, nullif(btrim(coalesce(u_ek ->> 'renkId', '')), '')) then continue; end if;
        rn := rn + 1;   -- … ve emrin mamul rengine uyan
        -- SÜRÜM 16 — "BU RENKTE KULLANILMAZ" (AÇIK-8): kullanıcının bu mamul rengi için hammaddeyi BİLİNÇLİ olarak dışarıda bıraktığı satır
        -- (`kullanilmaz: true`). Grubu bu renk için KAPSAR (KR094 / KR096 / KR098 saymaz eksik), ama TÜKETİM BEKLENMEZ: miktarı ne olursa olsun
        -- beklenene girmez; böyle bir satıra bağlı tüketim gelirse aşağıda KR093 ("bu teslimde tüketilemez") ile reddedilir — tahminle tüketim yok.
        if coalesce(x ->> 'kullanilmaz', '') = 'true' then continue; end if;
        if btrim(coalesce(x ->> 'mamulBeden', '')) = 'Tüm Bedenler' then b := 'Tüm Bedenler'; adet := toplam;
        else b := public.rct_teslim_bedeni(x, u_urun, dag, u_ek -> 'olcuIdleri'); adet := coalesce(public.rct_sayi(dag -> b), 0); end if;
        -- ELLE VERİLEN (anahtar istemcideki gibi: hammadde | siparişin kutu rengi uygulanmış renk | boy)
        degisken := case when x ? 'ambalajDegisken' then coalesce(x ->> 'ambalajDegisken', '') = 'true' else coalesce(a_kat, '') <> 'Mamul' and a_tip = 'Ambalaj' end;
        tercih := case when jsonb_typeof(u_amb) = 'object' then u_amb else null end;
        -- SÜRÜM 16 — KUTU SEÇİMİ (KR099; kullanıcı: "kutu seçimi ambalajlama aşamasında yapılıyorsa kontrol o aşamada çalışsın; önceki üretim
        -- teslimlerini kutu henüz seçilmedi diye durdurmasın. Bilinçli 'kutusuz' seçim ile eksik kutu seçimi ayrı olsun"). Değişken ambalaj (kutu)
        -- satırı yalnız KENDİ adımında beklenir (bu döngü yalnız bu adımın satırları) — önceki adımların teslimi kutu yüzünden durmaz. Bu adımda:
        --   · emirde bilinçli "kutusuz" (ambalaj.kutusuz) → kutu TÜKETİLMEZ (satır kapsar, tüketim beklenmez; gelirse KR093)
        --   · kutu rengi seçilmiş (ambalaj.renk; eski kayıtta ambalaj.urunId ile) → o renk (aşağıda, değişmedi)
        --   · hiçbiri yoksa reçetedeki varsayılan renk TAHMİNLE tüketilmez → KR099: mamul / tüketim / işçilik / atama birlikte reddedilir.
        -- SÜRÜM 17 — OTOMATİK KUTU SEÇİM SAYILMAZ (2 Aralık; kullanıcı: "'İşi Ver' sırasında otomatik doldurulan varsayılan kutu, kullanıcının
        -- bilinçli kutu seçimi sayılmamalı. Sunucu, istemci ekranından bağımsız olarak bunu ayırt etmeli; mevcut açık işlerdeki otomatik kutu
        -- kayıtları da korumayı aşmamalı. Kaynağı belirsiz kayıtlarda tahmin yapma."). Sürüm 16 iş verilirken yazılan verilen anahtarını
        -- (hammadde | renk | boy) seçim sayıyordu; oysa "İşi Ver" dokunulmayan hücreye reçete beklentisini yazar ve kutu satırı o anda
        -- reçetedeki VARSAYILAN renkle girer. Bu anahtar hiçbir zaman bir renk SEÇİMİ taşımaz (iş verme ekranında renk seçilmez, yalnız miktar),
        -- elle mi otomatik mi yazıldığı da kayıttan anlaşılamaz. Bu yüzden seçim YALNIZ emirdeki ambalaj kaydıdır (renk ya da kutusuz);
        -- verilen anahtarı ne olursa olsun KR099'u aşmaz. Seçimden sonra verilen miktar, anahtarın rengi seçilen renkle aynıysa yine kullanılır.
        if degisken then
          if tercih is not null and coalesce(tercih ->> 'kutusuz', '') = 'true' then continue; end if;
          if (tercih is null or coalesce(tercih ->> 'renk', '') = '') and adet > 0 then
            raise exception 'KR099: "%" üretiminde "%" adımında kutu seçilmemiş ("%") — teslim kaydedilmedi. Üretim kartında kutu rengini ya da "Kutusuz"u seçin.',
              coalesce(u_no, uid_), pr, coalesce(x ->> 'hammaddeAd', hid) using errcode = 'KR099';
          end if;
        end if;
        if tercih is null or coalesce(tercih ->> 'renk', '') = '' then etkin := public.rct_js(x -> 'renk');
        elsif coalesce(tercih ->> 'urunId', '') <> '' then etkin := case when hid = tercih ->> 'urunId' then tercih ->> 'renk' else public.rct_js(x -> 'renk') end;
        else etkin := case when degisken then tercih ->> 'renk' else public.rct_js(x -> 'renk') end;
        end if;
        anahtar := hid || '|' || etkin || '|' || public.rct_js(x -> 'beden');
        birim := public.rct_sayi(x -> 'miktar');
        -- Elle verilen toplamı önceki kısmi teslimde düşülmüş anahtar: bu teslimde tüketilmez (sürüm 9).
        if dusulen ? anahtar then continue; end if;
        -- Elle verilen anahtar ADETTEN BAĞIMSIZ: toplamın tamamı işin ilk tesliminde, tek satırda (bu teslimde o bedeni olmasa da).
        if not (verilen ? anahtar and public.rct_sayi(verilen -> anahtar -> 'verilen') is not null) and adet <= 0 then continue; end if;
        if verilen ? anahtar and public.rct_sayi(verilen -> anahtar -> 'verilen') is not null then
          if not gruplar ? anahtar then gruplar := gruplar || jsonb_build_object(anahtar, round(public.rct_sayi(verilen -> anahtar -> 'verilen'), 2)); end if;
          bek := bek || jsonb_build_object(x ->> 'id', jsonb_build_object('grup', anahtar, 'beden', b, 'adet', adet));
        else
          if birim is null then continue; end if;
          tutar := round(birim * adet, 2);
          if tutar <= 0 then continue; end if;
          bek := bek || jsonb_build_object(x ->> 'id', jsonb_build_object('tutar', tutar, 'beden', b, 'adet', adet, 'birim', birim));
        end if;
      end loop;
    end if;
    -- SÜRÜM 12 — REÇETE AÇIĞI (KR094): prosesin reçete satırı VAR ama hiçbiri emrin mamul rengine uymuyor → beklenen boş kalır ve teslim
    -- yalnız mamul yazardı (canlı: silinen 10001'in teslimleri). Satır hiç yoksa (tüketimi olmayan proses) bugünkü meşru yol sürer.
    if pn > 0 and rn = 0 then
      -- İleti kısa ve önemli kısım başta: istemciler (1.744.90 / 1.744.92 / 1.744.93) ret iletisinin ilk 160 karakterini gösterir.
      raise exception 'KR094: Reçetede "%" adımının "%" rengine uyan satırı yok — teslim kaydedilmedi. Reçeteye bu rengin satırını ekleyin (ürün: %, adımın satırı: %).',
        pr, coalesce(u_renk, '?'), mad, pn using errcode = 'KR094'; end if;
    -- SÜRÜM 14 — BEDEN KAPSAMI (KR096; AÇIK-1). Bu teslimde adedi olan HER beden için: adımın emrin rengine uyan (beklenenle aynı aday
    -- kümesi: kimlikli, prosesi bu adım, hammaddesi kayıtlı; tamirde seçilen) her hammadde grubunda (hammadde + açıklama — istemcinin onay
    -- kapısı `receteKapsamEksikleri` ile aynı gruplama) o bedene düşen bir satır (`rct_teslim_bedeni`, ölçü KİMLİĞİYLE; kimlik yoksa ad) ya da
    -- "Tüm Bedenler" satırı olmalı. Yoksa o bedenin teslimi hammaddesiz yalnız mamul yazardı → mamul girişi ve tüketim birlikte reddedilir.
    -- Yalnız BU teslimin bedenlerine bakılır: 40 + 41'li emirde yalnız 41 teslim edilirken 40'ın kapsamı aranmaz (kısmi teslim meşru).
    -- Elle verilen ya da önceki kısmi teslimde düşülen hammadde (verilen / dusulen anahtarı) adetten bağımsızdır, gruba bakılmaz.
    -- Sürüm 16: grup KART başınadır (hammadde + açıklama + eklemeId — ekrandaki kart); aynı adımda aynı hammaddenin iki kartı ayrı denetlenir.
    if not dusuldu then
      select g.grup, d.key into kg, kb
        from jsonb_each(dag) d
        cross join (select distinct (r ->> 'hammaddeUrunId') || '|' || coalesce(r ->> 'aciklama', '') || '|' || coalesce(r ->> 'eklemeId', '') as grup from jsonb_array_elements(rec) r
                     where nullif(btrim(coalesce(r ->> 'id', '')), '') is not null and coalesce(r ->> 'proses', '') = pr
                       and exists (select 1 from public.urunler h where h.id = r ->> 'hammaddeUrunId')
                       and (not tamir or tamir_h ? (r ->> 'hammaddeUrunId'))
                       and public.rct_mamul_renk_uygun(r, u_urun, u_renk, nullif(btrim(coalesce(u_ek ->> 'renkId', '')), ''))) g
       where coalesce(public.rct_sayi(d.value), 0) > 0
         and not exists (select 1 from jsonb_object_keys(verilen) k where k like split_part(g.grup, '|', 1) || '|%')
         and not exists (select 1 from jsonb_array_elements_text(dusulen) k where k like split_part(g.grup, '|', 1) || '|%')
         and not exists (select 1 from jsonb_array_elements(rec) r
                          where nullif(btrim(coalesce(r ->> 'id', '')), '') is not null and coalesce(r ->> 'proses', '') = pr
                            and (r ->> 'hammaddeUrunId') || '|' || coalesce(r ->> 'aciklama', '') || '|' || coalesce(r ->> 'eklemeId', '') = g.grup
                            and public.rct_mamul_renk_uygun(r, u_urun, u_renk, nullif(btrim(coalesce(u_ek ->> 'renkId', '')), ''))
                            and (btrim(coalesce(r ->> 'mamulBeden', '')) = 'Tüm Bedenler'
                                 or public.rct_teslim_bedeni(r, u_urun, jsonb_build_object(d.key, 1), u_ek -> 'olcuIdleri') = d.key))
       order by d.key, g.grup limit 1;
      if found then
        select coalesce(ad, split_part(kg, '|', 1)) into hadi from public.urunler where id = split_part(kg, '|', 1);
        -- İleti kısa, önemli kısım başta (istemciler ilk 160 karakteri gösterir).
        raise exception 'KR096: Reçetede "%" adımında "%" için "%" bedeninin satırı yok — teslim kaydedilmedi. Reçeteye bu bedenin satırını ekleyin (ürün: %).',
          pr, coalesce(hadi, split_part(kg, '|', 1)), kb, mad using errcode = 'KR096';
      end if;
    end if;
    -- SÜRÜM 16 — HAMMADDE KARTI RENK KAPSAMI (KR098; AÇIK-8). Beklenen kartlar EMRİN RENGİNE UYAN satırlardan DEĞİL, adımın BÜTÜN satırlarından
    -- çıkarılır: adımdaki (kimlikli, prosesi bu adım, hammaddesi kayıtlı; tamirde seçilen) her KART — hammadde + açıklama + eklemeId; ekrandaki
    -- kart, istemcinin onay kapısıyla aynı (kullanıcı: "aynı adımda aynı hammaddeye ait kartlar bağımsız tüketim kalemleriyse her kart ayrı
    -- denetlenmeli": 4 MM ve 8 MM SÜNGER iki karttır) — emrin rengine uyan en az bir satır taşımalı: tüketen satır ya da "bu renkte kullanılmaz"
    -- satırı. Yoksa kart bu renkte EŞLEŞTİRİLMEMİŞTİR → mamul girişi, tüketim, işçilik ve atama birlikte reddedilir (fis_kes içinde, tek işlem).
    -- POZİSYON: "N. Renk" açıklamalı kart yalnız N'inci bileşeni OLAN mamul rengi için gereklidir (istemci `grupYeniRenkSatirlari` (b) ile aynı:
    -- "1004 - Kırmızı/Bej" iki bileşenli; "1028 - Siyah" ve düz "Siyah" tek bileşenli → "2. Renk" kartı aranmaz).
    -- DEĞİŞKEN AMBALAJ (kutu) artık muaf DEĞİL (kullanıcı: "kutu da denetlensin"); kart yalnız kendi adımında aranır. Emir bilinçli "kutusuz" ise
    -- (ambalaj.kutusuz) kutu kartı aranmaz.
    -- Muaf: önceki kısmi teslimde elle verilen toplamı düşülmüş hammadde (`dusulen`); eski kalan iş (`dusuldu`). Elle verilen muaf DEĞİL.
    -- ESKİ PARÇALI KARTLAR (aynı kullanım renklere göre iki karta bölünmüş) bu kuralda eksik görünür; OTOMATİK birleştirilmez — kurulumdan önce
    -- 129 ile listelenip kullanıcı kararıyla düzeltilir.
    if not dusuldu and exists (select 1 from jsonb_each(dag) d where coalesce(public.rct_sayi(d.value), 0) > 0) then
      select g.grup into kg
        from (select distinct (r ->> 'hammaddeUrunId') || '|' || coalesce(r ->> 'aciklama', '') || '|' || coalesce(r ->> 'eklemeId', '') as grup,
                     coalesce(r ->> 'aciklama', '') as aciklama, r ->> 'hammaddeUrunId' as ghid
                from jsonb_array_elements(rec) r
               where nullif(btrim(coalesce(r ->> 'id', '')), '') is not null and coalesce(r ->> 'proses', '') = pr
                 and exists (select 1 from public.urunler h where h.id = r ->> 'hammaddeUrunId')
                 and (not tamir or tamir_h ? (r ->> 'hammaddeUrunId'))) g
       where (not (g.aciklama similar to '[0-9]+. Renk')
              or case when coalesce(u_renk, '') ~ '^[0-9]+\s*-\s*\S'
                      then coalesce(array_length(string_to_array(substring(btrim(coalesce(u_renk, '')) from '^.+ - (.+)'), '/'), 1), 0) >= substring(g.aciklama from '^[0-9]+')::int
                      else substring(g.aciklama from '^[0-9]+')::int = 1 end)
         and not (coalesce(case when jsonb_typeof(u_amb) = 'object' then u_amb ->> 'kutusuz' end, '') = 'true'
                  and exists (select 1 from jsonb_array_elements(rec) r join public.urunler h on h.id = r ->> 'hammaddeUrunId'
                               where (r ->> 'hammaddeUrunId') || '|' || coalesce(r ->> 'aciklama', '') || '|' || coalesce(r ->> 'eklemeId', '') = g.grup
                                 and coalesce(r ->> 'proses', '') = pr
                                 and case when r ? 'ambalajDegisken' then coalesce(r ->> 'ambalajDegisken', '') = 'true'
                                          else coalesce(h.kategori, '') <> 'Mamul' and coalesce(h.malzeme_tipi, '') = 'Ambalaj' end))
         and not exists (select 1 from jsonb_array_elements_text(dusulen) k where k like g.ghid || '|%')
         and not exists (select 1 from jsonb_array_elements(rec) r
                          where nullif(btrim(coalesce(r ->> 'id', '')), '') is not null and coalesce(r ->> 'proses', '') = pr
                            and (r ->> 'hammaddeUrunId') || '|' || coalesce(r ->> 'aciklama', '') || '|' || coalesce(r ->> 'eklemeId', '') = g.grup
                            and public.rct_mamul_renk_uygun(r, u_urun, u_renk, nullif(btrim(coalesce(u_ek ->> 'renkId', '')), '')))
       order by g.grup limit 1;
      if found then
        select coalesce(ad, split_part(kg, '|', 1)) into hadi from public.urunler where id = split_part(kg, '|', 1);
        hadi := coalesce(hadi, split_part(kg, '|', 1)) || case when split_part(kg, '|', 2) <> '' then ' (' || split_part(kg, '|', 2) || ')' else '' end;
        -- İleti kısa, önemli kısım başta (istemciler ilk 160 karakteri gösterir).
        raise exception 'KR098: Reçetede "%" adımında "%" için "%" rengi eşleştirilmemiş — teslim kaydedilmedi. Reçetede bu hücreyi eşleştirin ya da "Bu renkte kullanılmaz" seçin (ürün: %).',
          pr, hadi, coalesce(u_renk, '?'), mad using errcode = 'KR098';
      end if;
    end if;
    -- KARŞILAŞTIRMA
    for s in select s0 from jsonb_array_elements(bagli) s0 where coalesce(s0 ->> 'receteProses', '') = pr loop
      rid := s ->> 'receteSatirId'; q := abs(public.rct_sayi(s -> 'miktar'));
      select r into x from jsonb_array_elements(rec) r where r ->> 'id' = rid limit 1;
      hadi := coalesce(x ->> 'hammaddeAd', s ->> 'urunId', '?');
      if not bek ? rid then
        if x is not null and dusulen ? (coalesce(x ->> 'hammaddeUrunId', '') || '|' || public.rct_js(x -> 'renk') || '|' || public.rct_js(x -> 'beden')) then
          raise exception 'KR093: "%" üretiminde "%" işinde "%" elle verilen toplamı ilk (kısmi) teslimde tamamen düşüldü — kalan teslimde yeniden tüketilmez; teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyin.', coalesce(u_no, uid_), pr, hadi using errcode = 'KR093'; end if;
        if dusuldu then
          raise exception 'KR093: "%" üretiminde "%" işinin hammaddesi ilk (kısmi) teslimde düşüldü — kalan teslimde reçeteden ("%") yeniden tüketim yapılmaz; teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyin.', coalesce(u_no, uid_), pr, hadi using errcode = 'KR093'; end if;
        if tamir and not (tamir_h ? (x ->> 'hammaddeUrunId')) then
          raise exception 'KR093: "%" üretiminin "%" tamir işinde "%" hammaddesi seçilmemiş — tamirde yalnız seçilen hammaddeler tüketilir; teslim kaydedilmedi, hiçbir şey yazılmadı.', coalesce(u_no, uid_), pr, hadi using errcode = 'KR093'; end if;
        raise exception 'KR093: "%" reçetesinde "%" satırı (mamul bedeni "%") bu teslimde tüketilemez — bu teslim (%): %. Satır bu teslimde olmayan bedenin satırı ya da reçete form açıkken değişmiş; sayfayı yenileyip yeniden deneyin. Teslim kaydedilmedi, hiçbir şey yazılmadı.',
          mad, hadi, coalesce(x ->> 'mamulBeden', '?'), isad, dagmetin using errcode = 'KR093'; end if;
      select count(*) into sayi from jsonb_array_elements(bagli) s0 where s0 ->> 'receteSatirId' = rid and coalesce(s0 ->> 'receteProses', '') = pr;
      if sayi > 1 then
        raise exception 'KR093: "%" reçetesinde "%" satırı bu teslimde % kez tüketiliyor — teslim kaydedilmedi, hiçbir şey yazılmadı.', mad, hadi, sayi using errcode = 'KR093'; end if;
      if bek -> rid ? 'tutar' and abs(q - (bek -> rid ->> 'tutar')::numeric) > 0.005 then
        raise exception 'KR093: "%" reçetesinde "%" satırının tüketimi %; bu teslime göre % olmalı (birim % × % — %, bu teslim: %). Reçete form açıkken değişmiş olabilir; sayfayı yenileyip yeniden deneyin. Teslim kaydedilmedi, hiçbir şey yazılmadı.',
          mad, hadi, q, bek -> rid ->> 'tutar', bek -> rid ->> 'birim', bek -> rid ->> 'adet', bek -> rid ->> 'beden', dagmetin using errcode = 'KR093'; end if;
    end loop;
    for anahtar, gtut in select key, value::numeric from jsonb_each_text(gruplar) loop
      select count(*), coalesce(sum(abs(public.rct_sayi(s0 -> 'miktar'))), 0) into sayi, q from jsonb_array_elements(bagli) s0
       where coalesce(s0 ->> 'receteProses', '') = pr and (bek -> (s0 ->> 'receteSatirId') ->> 'grup') = anahtar;
      if (gtut > 0 and (sayi <> 1 or abs(q - gtut) > 0.005)) or (gtut <= 0 and sayi > 0) then
        raise exception 'KR093: "%" üretiminde "%" işi verilirken "%" elle % verildi; bu teslimde tüketim % (% satır) — elle verilen miktar tek satırda tüketilir. Teslim kaydedilmedi, hiçbir şey yazılmadı.', coalesce(u_no, uid_), pr, split_part(anahtar, '|', 1), gtut, q, sayi using errcode = 'KR093'; end if;
    end loop;
    for rid in select key from jsonb_each(bek) where value ? 'tutar' loop
      if not exists (select 1 from jsonb_array_elements(bagli) s0 where s0 ->> 'receteSatirId' = rid and coalesce(s0 ->> 'receteProses', '') = pr) then
        select r into x from jsonb_array_elements(rec) r where r ->> 'id' = rid limit 1;
        raise exception 'KR093: "%" reçetesinde "%" satırı (mamul bedeni "%") bu teslimde tüketilmedi — bu teslim (%): %, beklenen tüketim %. Reçete form açıkken değişmiş olabilir; sayfayı yenileyip yeniden deneyin. Teslim kaydedilmedi, hiçbir şey yazılmadı.',
          mad, coalesce(x ->> 'hammaddeAd', '?'), coalesce(x ->> 'mamulBeden', '?'), isad, dagmetin, bek -> rid ->> 'tutar' using errcode = 'KR093'; end if;
    end loop;
    -- KALAN İŞ (sürüm 9): bu teslim kısmiyse aynı istekte açılan kalan iş (ek.kismiKalanKaynak = bu iş) elle verilen toplamı bu teslimde
    -- (ya da daha önce) tamamen düşülen anahtarları TAM olarak taşımalı: eksik liste ikinci teslimde elle verileni yeniden düşürür, fazla
    -- liste reçeteden düşülmesi gerekeni atlatır, listesiz (eski biçim) kalan iş reçeteden hiç düşmez. Kalan iş "verilen" de taşımaz.
    if n is not null and isaret then
      select count(*), min(a::text)::jsonb into kn, kl from jsonb_array_elements(coalesce(atamalar, '[]'::jsonb)) a
       where coalesce(a -> 'ek' ->> 'kismiKalanKaynak', '') = n ->> 'id' and a ->> 'uretim_id' = uid_
         and not exists (select 1 from public.uretim_atamalari a0 where a0.id = a ->> 'id');
      if kn > 1 then
        raise exception 'KR093: "%" üretiminde "%" işinin kısmi tesliminde birden çok kalan iş açılıyor — teslim kaydedilmedi, hiçbir şey yazılmadı.', coalesce(u_no, uid_), pr using errcode = 'KR093'; end if;
      if kn = 1 then
        select coalesce(jsonb_agg(distinct z order by z), '[]'::jsonb) into gerek from (
          select jsonb_array_elements_text(dusulen) z union select jsonb_object_keys(gruplar)) q;
        yazili := case when jsonb_typeof(kl -> 'ek' -> 'dusulenHammaddeler') = 'array'
                       then (select coalesce(jsonb_agg(distinct z order by z), '[]'::jsonb) from jsonb_array_elements_text(kl -> 'ek' -> 'dusulenHammaddeler') z) end;
        if dusuldu then gerek := null; end if;   -- eski kalan işin kalanı: eski biçim sürer (liste yok)
        if yazili is distinct from gerek or (jsonb_typeof(kl -> 'ek' -> 'verilenHammaddeler') = 'object' and kl -> 'ek' -> 'verilenHammaddeler' <> '{}'::jsonb) then
          raise exception 'KR093: "%" üretiminde "%" işinin kalan işi düşülen hammadde listesini yanlış taşıyor (yazılan %, olması gereken %) — kalan teslimde tüketim yanlış olurdu; teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyin.',
            coalesce(u_no, uid_), pr, coalesce(yazili::text, 'liste yok'), coalesce(gerek::text, 'liste yok') using errcode = 'KR093'; end if;
      end if;
    end if;
  end loop;
end""")
F["rct_teslim_denetle"] = ("(p jsonb)", "void", "volatile", r"""
declare fj jsonb; sj jsonb; atamalar jsonb := public.stk_dizi(p -> 'alt' -> 'uretim_atamalari' -> 'satirlar');
begin
  for fj, sj in select p -> 'fis', public.stk_dizi(p -> 'stok' -> 'satirlar')
                union all select p -> 'bagli' -> 'fis', public.stk_dizi(p -> 'bagli' -> 'stok' -> 'satirlar') where jsonb_typeof(p -> 'bagli') = 'object' loop
    perform public.rct_teslim_fis_denetle(coalesce(fj, '{}'::jsonb), coalesce(sj, '[]'::jsonb), atamalar);
  end loop;
end""")

PAKET_SURUMU = 17
F["rct_surum"] = ("()", "integer", "stable", "begin return %d; end" % PAKET_SURUMU)
F["rct_varyant_coz"] = F["rct_varyant_coz"][:3] + (F["rct_varyant_coz"][3].replace("SURUM_SABITI", str(PAKET_SURUMU)),)
ACIK = {"rct_surum"}   # oturum açmış kullanıcı çağırabilir (yalnız bir sayı döner); ötekiler yalnız sunucu içinden
ESKI, YENI = "public.stk_varyant_coz_k(s)", "public.rct_varyant_coz(s)"
BASLIK = """-- =====================================================================================================================
--  78-r-%s.sql — ÜRETİLDİ (stok-v2/guvenlik/78-r-uret.py; ELLE DÜZENLENMEZ).
--  PAKET R — %s
--  SQL Editor: dosyanın TAMAMINI yapıştırıp bir kez Run. İlk ifade (do bloğu) ya bütünüyle uygulanır ya hiç; ikinci ifade salt okur.
-- =====================================================================================================================
"""
DURUM = """with satir as (
  select s.x ->> 'hammaddeUrunId' as hid, s.x ->> 'renk' as renk, nullif(btrim(coalesce(s.x ->> 'renkId', '')), '') as renk_id, s.x ->> 'beden' as beden, nullif(btrim(coalesce(s.x ->> 'olcuId', '')), '') as olcu_id, nullif(btrim(coalesce(s.x ->> 'mamulRenkId', '')), '') as mamul_renk_id, nullif(btrim(coalesce(s.x ->> 'mamulOlcuId', '')), '') as mamul_olcu_id, s.x ->> 'mamulBeden' as mamul_beden
    from public.urunler u cross join lateral jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) as s(x)
)
select 1 as no, 'reçete tetikleyicisi (urunler.recete)' as kontrol, (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'rct_recete_koru' and g.tgrelid = 'public.urunler'::regclass)::text || ' tetikleyici' as durum
union all select 2, 'fonksiyonlar (rct_satir_denetle, rct_recete_koru, rct_varyant_coz, rct_surum)', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('rct_satir_denetle', 'rct_recete_koru', 'rct_varyant_coz', 'rct_surum'))::text || ' / 4'
union all select 3, 'fiş yolu reçete denetiminden geçiyor (stk_yaz 2 yer, stk_fis_kaydet 1 yer → rct_varyant_coz)', (select case when (length(prosrc) - length(replace(prosrc, 'rct_varyant_coz(s)', ''))) / length('rct_varyant_coz(s)') = 2 then 'stk_yaz evet' else 'stk_yaz HAYIR' end from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
       || ' · ' || (select case when position('rct_varyant_coz(s)' in prosrc) > 0 then 'stk_fis_kaydet evet' else 'stk_fis_kaydet HAYIR' end from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
union all select 4, 'fonksiyonlar yalnız sunucu içinden çağrılır (anon / authenticated çalıştıramaz)', (select case when count(*) = 0 then '-' when bool_or(has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute')) then 'HAYIR — açık' else 'evet' end
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('rct_satir_denetle', 'rct_recete_koru', 'rct_varyant_coz'))
union all select 5, 'önkoşul: Paket Y yer tutucu kuralıyla kurulu', (select case when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null then 'Paket Y YOK' when (select position('KR077' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.stk_varyant_coz_k(jsonb)')) then 'evet' else 'Paket Y ESKİ sürüm (yer tutucu kuralı yok)' end)
union all select 6, 'reçete satırı (bilgi; paket mevcut satırlara dokunmaz)', (select count(*) from satir)::text || ' satır · renk kimliği dolu ' || (select count(*) from satir where renk_id is not null)::text || ' · ölçü kimliği dolu ' || (select count(*) from satir where olcu_id is not null)::text || ' · mamul rengi kimliği dolu ' || (select count(*) from satir where mamul_renk_id is not null)::text || ' · mamul bedeni kimliği dolu ' || (select count(*) from satir where mamul_olcu_id is not null)::text || ' · "Tüm Bedenler" kapsamlı ' || (select count(*) from satir where btrim(coalesce(mamul_beden, '')) = 'Tüm Bedenler')::text
       || ' · rengi yer tutucu olup kimlik alanı dolu (yok sayılır) ' || (select count(*) from satir where renk_id is not null and public.stk_yer_tutucu_mu(renk))::text
union all select 7, 'bugün tüketimi reddedilecek satır (bilgi): ad–kimlik çelişkili / kaydı yok / pasif renk', (select count(*) filter (where r.id is not null and public.stk_nrm(r.ad) is distinct from public.stk_nrm(s.renk))::text || ' / ' || count(*) filter (where r.id is null)::text || ' / ' || count(*) filter (where r.id is not null and not r.aktif)::text
       from satir s left join public.stk_renk r on r.id = s.renk_id where s.renk_id is not null and not public.stk_yer_tutucu_mu(s.renk))
union all select 9, 'önkoşul: Paket S (üretim emrine kimlik yazan tetikleyici)', (select case when count(*) = 1 then 'evet' else 'HAYIR' end from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'tanim_kimlik_koru' and g.tgrelid = 'public.uretim'::regclass)
union all select 10, 'kimlik taşımayan üretim emri (bilgi; bu emirlerde kimlikli tüketim KR088 ile durur — emirler silinmez, değiştirilmez)', (select count(*) filter (where k)::text || ' / ' || count(*)::text || ' emir' from (select (not public.stk_yer_tutucu_mu(u.renk) and coalesce(u.ek ->> 'renkId', '') = '')
       or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(u.beden_miktarlari) = 'array' then u.beden_miktarlari else '[]'::jsonb end) b where not public.stk_yer_tutucu_mu(b ->> 'beden') and coalesce(case when jsonb_typeof(u.ek -> 'olcuIdleri') = 'object' then u.ek -> 'olcuIdleri' ->> (b ->> 'beden') else null end, '') = '') as k from public.uretim u) q)
union all select 8, 'paket sürümü (istemci rct_surum ile sorar; yoksa / eskiyse reçeteye bağlı tüketimi göndermez)', (select case when to_regprocedure('public.rct_surum()') is null then 'ESKİ sürüm (rct_surum yok) — 78-r-uygula.sql yeniden çalıştırılmalı' else (select case when substring(p.prosrc from 'return ([0-9]+)') = '0' then 'DURDURULDU (rct_surum 0: reçeteye bağlı tüketim KR090 ile reddedilir; sürdürmek için 78-r-surdur.sql)' else 'sürüm ' || coalesce(substring(p.prosrc from 'return ([0-9]+)'), '?') end || ' · oturum açmış kullanıcı sorabilir: ' || case when has_function_privilege('authenticated', p.oid, 'execute') then 'evet' else 'HAYIR' end from pg_proc p where p.oid = to_regprocedure('public.rct_surum()')) end)
union all select 99, 'GENEL', case
    when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'rct_recete_koru') = 1
     and (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('rct_satir_denetle', 'rct_recete_koru', 'rct_varyant_coz', 'rct_surum')) = 4
     and (select position('rct_varyant_coz(s)' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
     and (select (length(prosrc) - length(replace(prosrc, 'rct_varyant_coz(s)', ''))) / length('rct_varyant_coz(s)') = 2 from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
     and (select position('rct_teslim_denetle(p)' in prosrc) > 0 and position('rct.fis_kes' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.fis_kes(jsonb)'))
     and to_regprocedure('public.rct_teslim_fis_denetle(jsonb,jsonb,jsonb)') is not null then case when (select substring(prosrc from 'return ([0-9]+)') = '0' from pg_proc where oid = to_regprocedure('public.rct_surum()')) then 'KURULU — DURDURULDU' else 'KURULU' end
    when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'rct_recete_koru') = 0
     and (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('rct_satir_denetle', 'rct_recete_koru', 'rct_varyant_coz', 'rct_surum')) = 0
     and (select position('rct_varyant_coz' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
     and (select position('rct_varyant_coz' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
     and coalesce((select position('rct_teslim_denetle' in prosrc) = 0 and position('rct.fis_kes' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.fis_kes(jsonb)')), true)
     and to_regprocedure('public.rct_teslim_denetle(jsonb)') is null then 'KURULU DEĞİL' else 'YARIM — sonucu gönder' end
order by 1;
"""
KAPI = "  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then\n    raise exception 'Paket R postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;\n  end if;\n"
# Fiş yolu: fis_kes → fis_tek_kes → stk_yaz (satırlar). stk_fis_kaydet eski fiş kaydı yolu. İkisi de aynı sarmalayıcıdan geçer.
YAMA = [("stk_yaz(jsonb)", 2), ("stk_fis_kaydet(jsonb)", 1)]
# fis_kes (sürüm 8): satırlardan ÖNCE "fis_kes yolu" işareti (rct_varyant_coz KR091), alt kayıtlardan ÖNCE teslim denetimi.
FK_A1 = "  fid := public.fis_tek_kes(p -> 'fis', p -> 'stok', p -> 'cari', p -> 'kasa', v_istek);"
FK_P1 = "  perform set_config('rct.fis_kes', '1', true);   -- Paket R: reçeteye bağlı tüketim yalnız bu yoldan (KR091)"
# TEK SATIRLIK kalıplar ve satır sonu chr(10) ile: canlıdaki gövde SQL Editor'den CRLF ile yapıştırılmış olabilir (yerel şablonda \r\r\n),
# bu dosya da CRLF ile yapıştırılabilir — çok satırlı metin sabiti iki durumda farklı baytlara dönüşür, eşleşme şaşar.
FK_A2 = "  if jsonb_typeof(p -> 'alt') = 'object' then"
FK_P2 = "  perform public.rct_teslim_denetle(p);   -- Paket R sürüm 8: tüketim × bu teslimin beden dağılımı (KR092 / KR093)"
def yama_fk(ileri):
    s = "  tanim := pg_get_functiondef(to_regprocedure('public.fis_kes(jsonb)'));\n"
    for a, pre in ((FK_A1, FK_P1), (FK_A2, FK_P2)):
        if ileri:
            s += f"  if position({q(pre)} in tanim) > 0 then\n    null;   -- zaten kurulu\n"
            s += f"  elsif (length(tanim) - length(replace(tanim, {q(a)}, ''))) / length({q(a)}) <> 1 then\n    raise exception 'fis_kes beklenen biçimde değil (Paket R sürüm 8 yaması). Hiçbir şey değişmedi — sonucu gönderin.';\n"
            s += f"  else\n    tanim := replace(tanim, {q(a)}, {q(pre)} || chr(10) || {q(a)});\n  end if;\n"
        else:
            s += f"  tanim := replace(replace(tanim, {q(pre)} || chr(13) || chr(10), ''), {q(pre)} || chr(10), '');\n"
            s += f"  if position({q(pre)} in tanim) > 0 then\n    raise exception 'fis_kes beklenen biçimde değil (Paket R sürüm 8 geri alması). Hiçbir şey değişmedi — sonucu gönderin.';\n  end if;\n"
    return s + "  execute tanim;\n"
def yama(a, b):
    s = ""
    for fn, adet in YAMA:
        s += f"  tanim := pg_get_functiondef(to_regprocedure('public.{fn}'));\n"
        s += f"  n := (length(tanim) - length(replace(tanim, {q(a)}, ''))) / length({q(a)});\n"
        s += f"  if n = 0 and (length(tanim) - length(replace(tanim, {q(b)}, ''))) / length({q(b)}) = {adet} then\n    null;   -- zaten bu hâlde\n"
        s += f"  elsif n <> {adet} then\n    raise exception '{fn} beklenen biçimde değil (% yer, beklenen {adet}). Hiçbir şey değişmedi — sonucu gönderin.', n;\n"
        s += f"  else\n    execute replace(tanim, {q(a)}, {q(b)});\n  end if;\n"
    return s
def uygula():
    s = BASLIK % ("uygula", "reçete satırındaki hammadde renk / ölçü kimliği sunucuda doğrulanır; reçeteye bağlı tüketimde eksik / çelişkili / pasif satır reddedilir.\n--  VERİYE DOKUNMAZ: mevcut reçete satırları dönüştürülmez, doldurulmaz; yer tutucu satırlardaki kimlik alanı değiştirilmez (yok sayılır).\n--  Yalnız bundan sonra DEĞİŞEN reçete satırına ve receteSatirId taşıyan tüketim satırına bakar; eski istemcinin yazmaları bugünkü gibi çalışır.")
    s += "do $$\ndeclare\n  tanim text; n int;\nbegin\n" + KAPI
    s += "  if to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null or (select position('KR077' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_varyant_coz_k(jsonb)'))\n     or to_regprocedure('public.stk_fis_kaydet(jsonb)') is null or to_regprocedure('public.stk_yaz(jsonb)') is null or to_regprocedure('public.stk_yer_tutucu_mu(text)') is null\n     or not exists (select 1 from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'tanim_kimlik_koru' and g.tgrelid = 'public.uretim'::regclass) then\n    raise exception 'Paket R önkoşulu eksik (Paket Y yer tutucu kuralıyla ve Paket S — üretim emrine kimlik yazan tetikleyici — kurulu olmalı). Hiçbir şey değişmedi.';\n  end if;\n"
    s += "  drop function if exists public.rct_satir_denetle(jsonb, jsonb);   -- önceki sürümlerin iki parametreli hâli\n"
    for ad, (arg, don, oyn, govde) in F.items():
        s += f"  create or replace function public.{ad}{arg} returns {don} language plpgsql {oyn} security definer set search_path = public as {q(govde)};\n"
        s += f"  revoke all on function public.{ad}{arg} from public, anon, authenticated;\n"
        if ad in ACIK: s += f"  grant execute on function public.{ad}{arg} to authenticated;\n"
    s += "  drop trigger if exists rct_recete_koru on public.urunler;\n  create trigger rct_recete_koru before insert or update of recete on public.urunler for each row execute function public.rct_recete_koru();\n"
    s += "  if to_regprocedure('public.fis_kes(jsonb)') is null or to_regprocedure('public.b4_teslim_denetle(jsonb)') is null then\n    raise exception 'Paket R sürüm 8 önkoşulu eksik: fis_kes ve B4 teslim denetimi (b4_teslim_denetle) kurulu olmalı. Hiçbir şey değişmedi.';\n  end if;\n"
    return s + yama(ESKI, YENI) + yama_fk(True) + "end $$;\n" + DURUM
def geri():
    s = BASLIK % ("geri-al", "GERİ ALMA (AYRI ONAYLA): tetikleyici ve fonksiyonlar kalkar, fiş yolu (stk_yaz, stk_fis_kaydet) Paket Y çağrısına döner.\n--  VERİYE DOKUNMAZ: reçete satırları, hareketler ve varyantlar yerinde kalır. Paket Y, Ö, V korumaları yerinde kalır.")
    s += "do $$\ndeclare\n  tanim text; n int;\nbegin\n" + KAPI
    s += "  if to_regprocedure('public.fis_kes(jsonb)') is not null then\n" + "\n".join("  " + l for l in yama_fk(False).rstrip("\n").split("\n")) + "\n  end if;\n"
    s += yama(YENI, ESKI) + "  drop trigger if exists rct_recete_koru on public.urunler;\n"
    s += "  drop function if exists public.rct_satir_denetle(jsonb, jsonb);\n"
    for ad, (arg, don, oyn, govde) in reversed(list(F.items())): s += f"  drop function if exists public.{ad}{re.sub(r'[a-z_]+ jsonb', 'jsonb', arg)};\n"
    return s + "end $$;\n" + DURUM
def kip(deger, ad, aciklama):
    s = BASLIK % (ad, aciklama)
    s += "do $$\nbegin\n" + KAPI
    s += "  if to_regprocedure('public.rct_surum()') is null or to_regprocedure('public.rct_varyant_coz(jsonb)') is null\n     or (select position('KR090' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.rct_varyant_coz(jsonb)')) then\n"
    s += "    raise exception 'Paket R (sürüm %d) kurulu değil — durdurma kipi yalnız kurulu pakette değişir. Hiçbir şey değişmedi.';\n  end if;\n" % PAKET_SURUMU
    s += "  create or replace function public.rct_surum() returns integer language plpgsql stable security definer set search_path = public as %s;\n" % q("begin return %d; end" % deger)
    return s + "end $$;\n" + DURUM
GECIS = """-- PAKET R — GERİ DÖNÜŞ GEÇİŞİNDE YARDIMCI GÖZLEM — SALT OKUR. Hiçbir şey yazmaz. Paket gerektirmez (yoksa 1. satır "yok" der).
-- Ne gösterir: reçete bağı GÖNDEREN (yeni istemci) ve GÖNDERMEYEN üretim tüketimleri, kullanıcı kullanıcı; saatler UTC.
-- NE KANITLAR: yalnız OLUMSUZ yönde. 2. satır > 0 ya da bir kullanıcının son tüketimi "REÇETE BAĞLI" ise o cihaz HÂLÂ yeni istemcidedir.
-- NE KANITLAMAZ: "bağsız" tüketim, cihazın geri dönüş sürümüne GEÇTİĞİNİ göstermez (reçetesiz hareket, eski kayıt, başka cihaz, hiç işlem
-- yapmamış açık sayfa aynı görünür). Cihazların sürümü EKRANDAN doğrulanır (kullanıcı menüsünün altındaki "v1.744.x" satırı); Paket R,
-- açık cihazların tamamı ekrandan doğrulanmadan geri alınmaz. Bu sorgu o doğrulamanın yerine geçmez.
with tuk as (
  select f.id, f.olusturma, coalesce(nullif(f.kullanici, ''), nullif(f.olusturan, ''), '?') as kim,
         exists (select 1 from public.stk_hareket h where h.fis_id = f.id and coalesce(h.ek ->> 'receteSatirId', '') <> '') as bagli
    from public.stk_fis f
   where f.olusturma > now() - interval '7 days'
     and exists (select 1 from public.stk_hareket h where h.fis_id = f.id and h.miktar < 0 and (h.uretim_id is not null or f.uretim_id is not null))
)
select 1 as sira, 'paket durumu' as konu, (select case when to_regprocedure('public.rct_surum()') is null then 'Paket R yok'
         when (select substring(prosrc from 'return ([0-9]+)') = '0' from pg_proc where oid = to_regprocedure('public.rct_surum()')) then 'DURDURULDU — reçeteye bağlı tüketim reddediliyor'
         else 'AÇIK — reçeteye bağlı tüketim kabul ediliyor (kaldırmadan önce 78-r-durdur.sql)' end) as deger
union all select 2, 'son 15 dakikada reçete bağlı (yeni istemci) üretim tüketimi', (select count(*)::text from tuk where bagli and olusturma > now() - interval '15 minutes')
union all select 3, 'son reçete bağlı üretim tüketimi (zaman · kullanıcı)', coalesce((select to_char(olusturma, 'YYYY-MM-DD HH24:MI:SS') || ' · ' || kim from tuk where bagli order by olusturma desc limit 1), 'son 7 günde yok')
union all select 4, 'son bağsız üretim tüketimi (zaman · kullanıcı) — yalnız gözlem, geçiş kanıtı DEĞİL', coalesce((select to_char(olusturma, 'YYYY-MM-DD HH24:MI:SS') || ' · ' || kim from tuk where not bagli order by olusturma desc limit 1), 'son 7 günde yok')
union all select 10 + (row_number() over (order by k.kim))::int, 'kullanıcı ' || k.kim, 'son tüketim ' || to_char(k.son, 'YYYY-MM-DD HH24:MI:SS') || ' · ' || case when k.son_bagli then 'REÇETE BAĞLI — cihaz hâlâ yeni istemcide' else 'bağsız — geçiş kanıtı değil; cihaz ekrandan doğrulanmalı' end
  from (select kim, max(olusturma) as son, (array_agg(bagli order by olusturma desc))[1] as son_bagli from tuk group by kim) k
order by 1;
"""
EK = (("78-r-durdur.sql", kip(0, "durdur", "DURDURMA (AYRI ONAYLA): paket kurulu kalır; reçeteye bağlı tüketim KR090 ile reddedilir, istemci de göndermez.\n--  Paket R geri alınmadan ÖNCE çalıştırılır. Reçete kaydı denetimi ve reçete bağı taşımayan tüketim (geri dönüş istemcisi) etkilenmez. VERİYE DOKUNMAZ.")),
      ("78-r-surdur.sql", kip(PAKET_SURUMU, "surdur", "SÜRDÜRME (AYRI ONAYLA): durdurma kipini kapatır; reçeteye bağlı tüketim yeniden kabul edilir. VERİYE DOKUNMAZ.")),
      ("78-r-gecis-salt-okur.sql", GECIS))
for ad, ic in (("78-r-uygula.sql", uygula()), ("78-r-geri-al.sql", geri()), ("78-r-durum-salt-okur.sql", "-- PAKET R DURUMU — SALT OKUR. Hiçbir şey yazmaz.\n" + DURUM)) + EK:
    assert len(re.findall(r"\$", ic)) in (0, 4), (ad, "dolar", len(re.findall(r"\$", ic)))
    open(os.path.join(D, ad), "w", encoding="utf8", newline="\n").write(ic); print(ad, len(ic), "bayt")
