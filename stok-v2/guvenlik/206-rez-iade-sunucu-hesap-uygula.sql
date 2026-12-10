-- 206 — İADELİ TESLİMDE REZERVASYON ETKİSİNİ SUNUCU HESAPLAR (10 Aralık, denetim 467 İC2). YEREL HAZIRLIK — canlıya kurulum AYRI ONAY.
-- 205'in YERİNE kurulur (205 kurulu değilse doğrudan 178 gövdesinin üstüne). 204 KURULMAZ.
-- Kullanıcı (10 Aralık): "İadeli teslimde rezervasyon yükü eksik diye denetim atlanmasın. Güncel kayıtları aynı işlem içinde okuyup gerekli
-- kilitlerle doğru etkiyi hesapla; güvenle hesaplanamıyorsa hiçbir şey yazmadan açıkça reddet. İstemci tazelemesi kullanıcı deneyimini
-- destekleyebilir, doğruluğun tek güvencesi olmasın."
--
-- NEDEN (485 ekranında ölçüldü, test/inceleme/h1-h2-483/OKU.md "İki cihaz"):
--   İC1 — eski ekranlı B, A'nın tüketiminden habersiz "once 0 → sonra 1" gönderdi; 205 bayat yükü denetlemeden 178'in ek-fark kuralıyla
--         uyguladı (sonuç bu kez rastlantıyla doğru).
--   İC2 — A atama-1'i geri aldı; eski ekranlı B'nin hesabında rezervasyon farkı 0 çıktı ve teslim SADE `fis_kes` ile gitti (rezervasyon yükü
--         yok) → 205 HİÇ çalışmadı: rezervasyon tüketileni 0 kaldı (doğrusu 1), ayrılmış 3 (doğrusu 2), serbest 16 (doğrusu 17).
--   Kök neden: 205 istemcinin gönderdiğini DENETLİYORDU; yük yoksa ya da bayatsa denetim atlanıyordu. Doğruluk istemcideydi.
--
-- 206 — SUNUCU HESAPLAR, İSTEMCİNİN FARKI O ANAHTARDA YOK SAYILIR:
--   Bir üretim fişinde (ya da bir `fis_kes_rez` çağrısının fişlerinde) bir ürün için "-İade" girişi varsa, siparişin o ürün / renk kimliği /
--   ölçü kimliğindeki BÜTÜN stok rezervasyonları kimlik sırasıyla kilitlenir; güncel değerlerden (bu işlemin içinden) hesaplanır:
--     K = Σ max(0, miktar − tüketilen) · T0 = Σ tüketilen
--     net = Σ çıkış (EkMalzeme hariç) − Σ "-İade"   (siparişe bağlı bütün emirlerin iptal edilmemiş üretim hareketleri, bu çağrının fişleri hariç)
--     önceki = max(0, net − T0) · düş = min(K, çıkış) · rezsiz = çıkış − düş + önceki · iadeRez = min(T0 + düş, max(0, iade − rezsiz))
--   ve istemci 1.744.485 `teslimRezervasyonHesapla` ile AYNI satır dağılımı uygulanır: önce düş FIFO (tarih, kimlik) kalanı olan satırlara,
--   sonra iadeRez FIFO tüketileni olan satırlara geri. Her satır için iz yazılır (fark 0 olsa da — "sunucu hesapladı" işareti; fiş iptali izi
--   tersine çevirir, `rez_tuketim_tamamla` izi görünce istemci farkını yeniden uygulamaz).
--   İki giriş yolu, aynı hesap:
--     · `fis_kes_rez` → `rez_tuketim_uygula('kes')`: önce sunucu hesabı, sonra istemci farkları YALNIZ hesaplanmayan satırlarda (178 kuralı).
--     · Yük yok (sade `fis_kes`, ya da `fis_kes_rez` boş yükle): stk_fis üstünde ERTELENMİŞ kısıt tetikleyicisi `rez_iade_sunucu` işlem
--       sonunda (bütün satırlar yazılmışken) aynı hesabı yapar. Bu işlemde zaten hesaplanmış ya da izi olan fiş atlanır.
--   Hata olursa (her iki yolda) işlem bütünüyle geri alınır: fiş, stok, cari, atama, rezervasyon — hiçbir şey yazılmaz.
--
-- GÜVENLE HESAPLANAMAYAN → KR161, hiçbir şey yazılmaz:
--   · Siparişin o üründe hem stok rezervasyonu hem ALIŞ rezervasyonu varsa. Alış payları siparis_kalemleri.rezervasyonlar (JSON) içinde,
--     istemci fişten SONRA ayrı REST yazmasıyla güncelliyor — fişle aynı işlemde değil; başka cihazın yazması yolda olabilir. İstemcinin
--     iade sırası (havuz → stok → alış) ve önceki teslim hesabı (T0'a alış tüketileni girer) alış değerine bağlı; o değer güvenilir değil.
--     BEDELİ: böyle bir siparişte iadeli teslim kaydedilemez (iadesiz teslim sürer). Bu durumun çözümü (alış paylarını sunucu tablosuna
--     taşımak) ayrı iş — BAŞLATILMADI.
-- KAPSAM DIŞI (bilerek, ölçüldü / belgelendi): iadesiz teslim ve iş verme — 178'in kuralı sürer (istemci farkı, bayatsa güncel değere eklenir,
--   0..miktar ve fiş satırı sınırı). Alış tüketileni sunucu denetiminde değil (değişmedi).
-- EŞZAMANLILIK: satırlar kimlik sırasıyla kilitlenir; net, kilit ALINDIKTAN sonraki deyimde okunur (READ COMMITTED: önce işlenen fiş ve iptal
--   görünür). Kalan pencere: izi olmayan (rezervasyon etkisi 0) eski bir fişin AYNI ANDA iptali net'e kilitsiz girer — belgelendi.
--
-- KURULUM SIRASI: 205 ile aynı (istemci 1.744.485 yayında, min_istemci_surum ≥ 1.744.485) → bu dosya. İstemci değişikliği GEREKMEZ.
-- PARMAK İZİ: değiştirilecek rez_tuketim_uygula gövdesi md5(prosrc): 4b1d80621b5982f4f9a4f5df90013271 (178), 8f98a96fb8ee0539c263a2472d2efd51
--   (205) ya da ae9dfcb8e26ed669e050445135760d51 (bu dosya — yeniden çalıştırma). Geri alma: 206-rez-iade-sunucu-hesap-geri-al.sql (→ 205).
-- Veri DEĞİŞMEZ: geçmiş rezervasyonlar düzeltilmez (kullanıcı kararı: otomatik düzeltme yok).
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok, başka yerde dolar işareti yok.
begin;

do $$
declare
  v_min text;
begin
  if to_regprocedure('public.rez_tuketim_uygula(text[],jsonb,text)') is null then
    raise exception '206: rez_tuketim_uygula yok (178 kurulu değil) — hiçbir şey değiştirilmedi.';
  end if;
  if (select md5(prosrc) from pg_proc where oid = 'public.rez_tuketim_uygula(text[],jsonb,text)'::regprocedure)
     not in ('4b1d80621b5982f4f9a4f5df90013271', '8f98a96fb8ee0539c263a2472d2efd51', 'ae9dfcb8e26ed669e050445135760d51') then
    raise exception '206: rez_tuketim_uygula beklenen gövde değil (178 / 205 değil, elle değişiklik ya da 204) — hiçbir şey değiştirilmedi. 203 sorgusunun sonucunu gönderin.';
  end if;
  select min_istemci_surum into v_min from public.stk_ayar where id = 'tekil';
  if coalesce(v_min, '') !~ '\A[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\Z'
     or string_to_array(v_min, '.')::int[] < array[1, 744, 485] then
    raise exception '206: stk_ayar.min_istemci_surum en az 1.744.485 olmalı (şu an: %) — geri alma 205 gövdesine döner ve 205 bu eşiği ister. Hiçbir şey değiştirilmedi.', coalesce(v_min, 'boş');
  end if;
end $$;

-- SUNUCU HESABI. p_fisler: bu çağrının fişleri (iz SONUNCUSUNA yazılır — teslimde tek fiş; `fis_kes_rez`te yeni fiş, `rez_tuketim_tamamla`da
-- kesilmiş fiş). Döner: hesaplanan satırların kimlikleri (fark 0 olanlar dahil). Çağıran: rez_tuketim_uygula ('kes') ve rez_iade_sunucu_tetik.
create or replace function public.rez_iade_sunucu_uygula(p_fisler text[], p_sid text) returns text[]
language plpgsql security definer set search_path = public as $$
declare
  v_fis text;
  v_idler text[] := '{}';
  g record;
  r record;
  v_tuk numeric; v_iad numeric; v_rmik numeric; v_rtuk numeric; v_net numeric; v_onc numeric;
  v_dus numeric; v_rz numeric; v_iadeR numeric; v_kal numeric; v_m numeric; v_yeni numeric;
  v_hedef jsonb;
begin
  if p_sid is null or coalesce(array_length(p_fisler, 1), 0) = 0 then return v_idler; end if;
  v_fis := p_fisler[array_upper(p_fisler, 1)];
  -- Bu işlemde hesaplandı işareti (ertelenmiş tetikleyici aynı fişi ikinci kez hesaplamasın).
  perform set_config('rez.iade_islenen', coalesce(current_setting('rez.iade_islenen', true), '') || ',' || array_to_string(p_fisler, ',') || ',', true);
  -- Fişlerde geçen ürünlerin bu siparişteki BÜTÜN stok rezervasyonları, kimlik sırasıyla (rez_tuketim_uygula ile aynı sıra → kilitlenme yok).
  perform 1 from public.stok_rezervasyonlari s
   where s.siparis_id::text = p_sid
     and s.urun_id::text in (select h.urun_id::text from public.stk_hareket h where h.fis_id = any(p_fisler))
   order by s.id for update;
  for g in select distinct s.urun_id::text urun, s.renk_id::text renk, s.olcu_id::text olcu
             from public.stok_rezervasyonlari s
            where s.siparis_id::text = p_sid
              and s.urun_id::text in (select h.urun_id::text from public.stk_hareket h
                                       where h.fis_id = any(p_fisler) and h.miktar > 0 and coalesce(h.ek ->> 'uretimFisAdi', '') like '%-İade')
            order by 1, 2, 3 loop
    -- Bu çağrının fişlerinde anahtarın çıkışı ve iadesi (renk / ölçü kimliği boşsa eşleşir — 205 v_kap kuralı).
    select coalesce(sum(-h.miktar) filter (where h.miktar < 0 and coalesce(h.ek ->> 'uretimFisAdi', '') not like '%-EkMalzeme'), 0),
           coalesce(sum(h.miktar) filter (where h.miktar > 0 and coalesce(h.ek ->> 'uretimFisAdi', '') like '%-İade'), 0)
      into v_tuk, v_iad
      from public.stk_hareket h left join public.stk_varyant v on v.id = h.varyant_id
     where h.fis_id = any(p_fisler) and h.urun_id::text = g.urun and not coalesce(h.iptal, false)
       and (g.renk is null or v.renk_id is null or v.renk_id::text = g.renk)
       and (g.olcu is null or v.olcu_id is null or v.olcu_id::text = g.olcu);
    continue when v_iad < 0.000001;
    -- KR161: alış rezervasyonu da varsa güvenle hesaplanamaz (yukarıda NEDEN).
    if exists (select 1 from public.siparis_kalemleri k join public.siparisler sp on sp.id = k.siparis_id
                where sp.tip = 'Alış' and k.urun_id::text = g.urun and jsonb_typeof(k.rezervasyonlar) = 'array'
                  and exists (select 1 from jsonb_array_elements(k.rezervasyonlar) re where re ->> 'siparisId' = p_sid)) then
      raise exception 'KR161: İadeli teslimin rezervasyon etkisi güvenle hesaplanamıyor (ürün %): bu siparişte aynı ürün için hem stok hem alış rezervasyonu var; alış payları fişle aynı işlemde yazılmıyor. Teslim KAYDEDİLMEDİ, hiçbir kayıt değişmedi. İadesiz teslim kaydedilebilir; iade için yöneticiye bildirin.',
        g.urun using errcode = 'KR161';
    end if;
    select coalesce(sum(greatest(coalesce(s.miktar, 0) - coalesce(s.tuketilen, 0), 0)), 0), coalesce(sum(coalesce(s.tuketilen, 0)), 0)
      into v_rmik, v_rtuk
      from public.stok_rezervasyonlari s
     where s.siparis_id::text = p_sid and s.urun_id::text = g.urun
       and s.renk_id::text is not distinct from g.renk and s.olcu_id::text is not distinct from g.olcu;
    -- Önceki teslimlerin net tüketimi (kilitten SONRA okunur: önce işlenmiş fiş / iptal görünür).
    select coalesce(sum(case when h.miktar < 0 and coalesce(h.ek ->> 'uretimFisAdi', '') not like '%-EkMalzeme' then -h.miktar
                             when h.miktar > 0 and coalesce(h.ek ->> 'uretimFisAdi', '') like '%-İade' then -h.miktar else 0 end), 0)
      into v_net
      from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
           join public.uretim u on u.id::text = h.uretim_id::text
           left join public.stk_varyant v on v.id = h.varyant_id
     where u.rezervasyon_siparis_id::text = p_sid and h.urun_id::text = g.urun
       and not coalesce(f.iptal, false) and not coalesce(h.iptal, false) and f.uretim_id is not null
       and h.fis_id <> all(p_fisler)
       and (g.renk is null or v.renk_id is null or v.renk_id::text = g.renk)
       and (g.olcu is null or v.olcu_id is null or v.olcu_id::text = g.olcu);
    v_onc := greatest(v_net - v_rtuk, 0);
    v_dus := least(v_rmik, v_tuk);
    v_rz := v_tuk - v_dus + v_onc;
    v_iadeR := least(v_rtuk + v_dus, greatest(v_iad - v_rz, 0));
    -- Satır dağılımı (istemci stokRezervasyonTuket ile aynı): 1) düş FIFO kalanı olana, 2) iadeR FIFO tüketileni olana.
    v_hedef := '{}'::jsonb;
    v_kal := v_dus;
    for r in select s.id::text id, coalesce(s.miktar, 0) miktar, coalesce(s.tuketilen, 0) tuk from public.stok_rezervasyonlari s
              where s.siparis_id::text = p_sid and s.urun_id::text = g.urun
                and s.renk_id::text is not distinct from g.renk and s.olcu_id::text is not distinct from g.olcu
              order by s.tarih, s.id loop
      v_m := least(greatest(r.miktar - r.tuk, 0), greatest(v_kal, 0));
      v_hedef := v_hedef || jsonb_build_object(r.id, r.tuk + v_m);
      v_kal := v_kal - v_m;
    end loop;
    v_kal := v_iadeR;
    for r in select s.id::text id from public.stok_rezervasyonlari s
              where s.siparis_id::text = p_sid and s.urun_id::text = g.urun
                and s.renk_id::text is not distinct from g.renk and s.olcu_id::text is not distinct from g.olcu
              order by s.tarih, s.id loop
      v_yeni := (v_hedef ->> r.id)::numeric;
      v_m := least(v_yeni, greatest(v_kal, 0));
      v_hedef := v_hedef || jsonb_build_object(r.id, v_yeni - v_m);
      v_kal := v_kal - v_m;
    end loop;
    perform set_config('rez.kapi', 'acik', true);
    for r in select s.id, s.id::text sid, coalesce(s.tuketilen, 0) tuk, coalesce(s.miktar, 0) miktar from public.stok_rezervasyonlari s
              where s.siparis_id::text = p_sid and s.urun_id::text = g.urun
                and s.renk_id::text is not distinct from g.renk and s.olcu_id::text is not distinct from g.olcu
              order by s.id loop
      v_yeni := round(least(greatest((v_hedef ->> r.sid)::numeric, 0), r.miktar), 6);
      if abs(v_yeni - r.tuk) >= 0.000001 then
        update public.stok_rezervasyonlari set tuketilen = v_yeni where id = r.id;
      end if;
      insert into public.rez_tuketim_iz (fis_id, rez_id, yon, artis, once, sonra) values (v_fis, r.sid, 'kes', v_yeni - r.tuk, r.tuk, v_yeni);
      v_idler := v_idler || r.sid;
    end loop;
    perform set_config('rez.kapi', '', true);
  end loop;
  return v_idler;
end $$;
revoke all on function public.rez_iade_sunucu_uygula(text[], text) from public, anon, authenticated;

-- YÜKSÜZ YOL: işlem sonunda (fişin bütün satırları yazılmışken) hesaplanmamış iadeli üretim fişini hesaplar.
create or replace function public.rez_iade_sunucu_tetik() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_sid text;
  v_iptal boolean;
begin
  if new.uretim_id is null then return null; end if;
  select f.iptal into v_iptal from public.stk_fis f where f.id = new.id;
  if not found or coalesce(v_iptal, false) then return null; end if;
  if position(',' || new.id::text || ',' in coalesce(current_setting('rez.iade_islenen', true), '')) > 0 then return null; end if;
  if exists (select 1 from public.rez_tuketim_iz z where z.fis_id = new.id::text) then return null; end if;
  if not exists (select 1 from public.stk_hareket h where h.fis_id = new.id and h.miktar > 0 and not coalesce(h.iptal, false)
                    and coalesce(h.ek ->> 'uretimFisAdi', '') like '%-İade') then return null; end if;
  select nullif(btrim(coalesce(u.rezervasyon_siparis_id::text, '')), '') into v_sid from public.uretim u where u.id::text = new.uretim_id::text;
  if v_sid is null then return null; end if;
  perform public.rez_iade_sunucu_uygula(array[new.id::text], v_sid);
  return null;
end $$;
revoke all on function public.rez_iade_sunucu_tetik() from public, anon, authenticated;

drop trigger if exists rez_iade_sunucu on public.stk_fis;
create constraint trigger rez_iade_sunucu after insert on public.stk_fis
  deferrable initially deferred for each row execute function public.rez_iade_sunucu_tetik();

create or replace function public.rez_tuketim_uygula(p_fisler text[], p_rez jsonb, p_yon text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_rez jsonb := public.stk_dizi(p_rez);
  v_uretim text;
  v_sid text;
  v_hata text;
  v_kap jsonb := '[]'::jsonb;     -- [{fis, urun, renk, olcu, tuk, iad}] — fiş sırasıyla
  v_k jsonb;
  v_i int;
  x jsonb;
  r public.stok_rezervasyonlari;
  v_once numeric; v_sonra numeric; v_d numeric; v_cur numeric; v_hedef numeric; v_a numeric;
  v_tur text; v_kalan numeric; v_m numeric; v_pay jsonb; v_kalan_a numeric;
  v_idler text[] := '{}';
  v_sunucu text[] := '{}';   -- 206: sunucunun hesapladığı satırlar (istemci farkı yok sayılır)
begin
  if p_yon not in ('kes', 'iptal_eski') then raise exception 'rez_tuketim_uygula: yön %', p_yon using errcode = '22023'; end if;
  -- Boş yük: hesap (iade varsa) ertelenmiş tetikleyicide (206 rez_iade_sunucu).
  if jsonb_array_length(v_rez) = 0 then return '[]'::jsonb; end if;
  -- KR146 BİÇİM: her girdi { id metin, once sayı ≥ 0, sonra sayı ≥ 0 }, en çok 6 ondalık, kimlik bir kez.
  if exists (select 1 from jsonb_array_elements(v_rez) e
              where jsonb_typeof(e) <> 'object' or coalesce(btrim(e ->> 'id'), '') = ''
                 or jsonb_typeof(e -> 'once') is distinct from 'number' or jsonb_typeof(e -> 'sonra') is distinct from 'number'
                 or (e ->> 'once')::numeric < 0 or (e ->> 'sonra')::numeric < 0
                 or (e ->> 'once')::numeric <> round((e ->> 'once')::numeric, 6) or (e ->> 'sonra')::numeric <> round((e ->> 'sonra')::numeric, 6))
     or (select count(*) from jsonb_array_elements(v_rez)) <> (select count(distinct e ->> 'id') from jsonb_array_elements(v_rez) e) then
    raise exception 'KR146: Rezervasyon tüketim yükü tutarsız (kimlik / önceki / sonraki değer; en çok 6 ondalık, kimlik bir kez). Hiçbir kayıt değişmedi'
      using errcode = 'KR146';
  end if;
  -- KR147 BAĞ — fişler: hepsi üretim fişi, aynı emir; emir sunucuda ve siparişe bağlı.
  select string_agg(distinct coalesce(fid, '?'), ', ') into v_hata from unnest(p_fisler) fid
   where not exists (select 1 from public.stk_fis f where f.id = fid and f.uretim_id is not null
                       and f.iptal = (p_yon = 'iptal_eski'));
  if v_hata is not null or coalesce(array_length(p_fisler, 1), 0) = 0 then
    raise exception 'KR147: Rezervasyon tüketimi bu fişe bağlanamaz (%: üretim fişi değil, emri yok ya da durumu uygun değil). Hiçbir kayıt değişmedi', coalesce(v_hata, 'fiş yok')
      using errcode = 'KR147';
  end if;
  select min(f.uretim_id), count(distinct f.uretim_id) into v_uretim, v_i from public.stk_fis f where f.id = any(p_fisler);
  if v_i <> 1 then
    raise exception 'KR147: Rezervasyon tüketiminin fişleri farklı emirlerin (%). Hiçbir kayıt değişmedi', array_to_string(p_fisler, ', ') using errcode = 'KR147';
  end if;
  select nullif(btrim(coalesce(u.rezervasyon_siparis_id::text, '')), '') into v_sid from public.uretim u where u.id::text = v_uretim;
  if v_sid is null then
    raise exception 'KR147: Emir (%) sunucuda yok ya da bir satış siparişine bağlı değil — rezervasyon tüketimi yazılamaz. Hiçbir kayıt değişmedi', v_uretim
      using errcode = 'KR147';
  end if;
  -- Rezervasyon satırları kimlik sırasıyla kilitlenir (KR149: yok). 206: sunucu hesabının satırları (siparişin, fişlerdeki ürünlerde)
  -- AYNI deyimde — iki ayrı kilit sırası iki işlemi kilitleyebilirdi.
  v_idler := array(select e ->> 'id' from jsonb_array_elements(v_rez) e order by e ->> 'id');
  perform 1 from public.stok_rezervasyonlari s
   where s.id::text = any(v_idler)
      or (p_yon = 'kes' and s.siparis_id::text = v_sid
          and s.urun_id::text in (select h.urun_id::text from public.stk_hareket h where h.fis_id = any(p_fisler)))
   order by s.id for update;
  select string_agg(i, ', ') into v_hata from unnest(v_idler) i where not exists (select 1 from public.stok_rezervasyonlari s where s.id::text = i);
  if v_hata is not null then
    raise exception 'KR149: Rezervasyon sunucuda yok (%) — bu arada silinmiş (plan geri alma / sipariş iptali). Sayfayı yenileyip yeniden deneyin. Hiçbir kayıt değişmedi', v_hata
      using errcode = 'KR149';
  end if;
  select string_agg(s.id::text || ' (sipariş ' || coalesce(s.siparis_id::text, 'yok') || ')', ', ') into v_hata
    from public.stok_rezervasyonlari s where s.id::text = any(v_idler) and s.siparis_id::text is distinct from v_sid;
  if v_hata is not null then
    raise exception 'KR147: Rezervasyon bu emrin siparişine (%) ait değil: %. Hiçbir kayıt değişmedi', v_sid, v_hata using errcode = 'KR147';
  end if;
  -- Fişlerin satır kapasitesi: [fiş, ürün, renk kimliği, ölçü kimliği] başına reçete / elle ÇIKIŞ (EkMalzeme hariç) ve "-İade" GİRİŞ.
  select coalesce(jsonb_agg(jsonb_build_object('fis', a.fis_id, 'urun', a.urun_id, 'renk', a.renk_id, 'olcu', a.olcu_id, 'tuk', a.tuk, 'iad', a.iad)
                            order by array_position(p_fisler, a.fis_id), a.urun_id, a.renk_id, a.olcu_id), '[]'::jsonb)
    into v_kap
    from (select h.fis_id, h.urun_id::text urun_id, v.renk_id::text renk_id, v.olcu_id::text olcu_id,
                 coalesce(sum(-h.miktar) filter (where h.miktar < 0 and coalesce(h.ek ->> 'uretimFisAdi', '') not like '%-EkMalzeme'), 0) tuk,
                 coalesce(sum(h.miktar) filter (where h.miktar > 0 and coalesce(h.ek ->> 'uretimFisAdi', '') like '%-İade'), 0) iad
            from public.stk_hareket h left join public.stk_varyant v on v.id = h.varyant_id
           where h.fis_id = any(p_fisler)
           group by 1, 2, 3, 4) a;

  -- 206: iadeli anahtarlar SUNUCUDA hesaplanır (204/205'in KR160 eşitlik denetiminin yerine). Bayat ya da eksik yük artık sonucu etkilemez.
  if p_yon = 'kes' then v_sunucu := public.rez_iade_sunucu_uygula(p_fisler, v_sid); end if;

  perform set_config('rez.kapi', 'acik', true);
  for x in select e from jsonb_array_elements(v_rez) e order by e ->> 'id' loop
    continue when (x ->> 'id') = any(v_sunucu);   -- 206: sunucu hesapladı, istemci farkı yok sayılır
    select * into r from public.stok_rezervasyonlari s where s.id::text = x ->> 'id';
    v_once := (x ->> 'once')::numeric; v_sonra := (x ->> 'sonra')::numeric; v_d := v_sonra - v_once;
    if abs(v_d) < 0.000001 then continue; end if;
    -- Kapasite türü: kesimde artış tüketim, düşüş iade; eski fiş geri almasında tersi.
    v_tur := case when (p_yon = 'kes') = (v_d > 0) then 'tuk' else 'iad' end;
    v_kalan := abs(v_d);
    v_pay := '[]'::jsonb;
    for v_i in 0 .. jsonb_array_length(v_kap) - 1 loop
      exit when v_kalan < 0.000001;
      v_k := v_kap -> v_i;
      continue when v_k ->> 'urun' is distinct from r.urun_id::text;
      continue when r.renk_id is not null and v_k ->> 'renk' is not null and v_k ->> 'renk' <> r.renk_id::text;
      continue when r.olcu_id is not null and v_k ->> 'olcu' is not null and v_k ->> 'olcu' <> r.olcu_id::text;
      v_m := least(v_kalan, (v_k ->> v_tur)::numeric);
      continue when v_m <= 0;
      v_kap := jsonb_set(v_kap, array[v_i::text, v_tur], to_jsonb((v_k ->> v_tur)::numeric - v_m));
      v_pay := v_pay || jsonb_build_array(jsonb_build_object('fis', v_k ->> 'fis', 'm', v_m));
      v_kalan := v_kalan - v_m;
    end loop;
    if v_kalan >= 0.000001 then
      raise exception 'KR148: Rezervasyon % (%) için % % fişin satırlarını aşıyor (fiş: %, karşılanmayan %). Hiçbir kayıt değişmedi',
        r.id, coalesce(r.urun_ad, r.urun_id::text), case when v_tur = 'tuk' then 'tüketim' else 'iade' end, round(abs(v_d), 6),
        array_to_string(p_fisler, ', '), round(v_kalan, 6) using errcode = 'KR148';
    end if;
    v_cur := coalesce(r.tuketilen, 0);
    v_hedef := case when abs(v_cur - v_once) < 0.000001 then v_sonra else v_cur + v_d end;
    v_hedef := round(least(greatest(v_hedef, 0), coalesce(r.miktar, 0)), 6);
    v_a := v_hedef - v_cur;
    if abs(v_a) < 0.000001 then continue; end if;
    update public.stok_rezervasyonlari set tuketilen = v_hedef where id = r.id;
    -- İz fiş başına: uygulanan (kırpılmış olabilir) fark, kapasitenin kullanıldığı fişlere sırayla paylaştırılır.
    v_kalan_a := abs(v_a);
    for v_k in select y from jsonb_array_elements(v_pay) y loop
      exit when v_kalan_a < 0.000001;
      v_m := least(v_kalan_a, (v_k ->> 'm')::numeric);
      insert into public.rez_tuketim_iz (fis_id, rez_id, yon, artis, once, sonra)
      values (v_k ->> 'fis', r.id::text, p_yon, sign(v_a) * v_m, v_cur, v_hedef);
      v_kalan_a := v_kalan_a - v_m;
    end loop;
  end loop;
  perform set_config('rez.kapi', '', true);
  -- 206: yanıt sunucunun hesapladığı satırları da taşır (istemci yerel listesini onlarla günceller).
  return public.rez_satirlari(array(select distinct unnest(v_idler || v_sunucu)));
end $$;
revoke all on function public.rez_tuketim_uygula(text[], jsonb, text) from public, anon, authenticated;

commit;

-- Kurulumdan sonra (bilgi): select md5(prosrc) from pg_proc where oid = 'public.rez_tuketim_uygula(text[],jsonb,text)'::regprocedure;
