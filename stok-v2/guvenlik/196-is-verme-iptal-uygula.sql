-- 196 — İŞ VERME İPTALİ TEK SUNUCU İŞLEMİ (7 Aralık). YEREL HAZIRLIK — canlıya kurulum AYRI ONAY.
-- Kullanıcı: "Mevcut UI düzeltmesini koru. Ayrı bir yerel dalda iş verme iptalini tek sunucu işlemine taşı: emir/adım güncellemesi ve atama
-- silme ya birlikte gerçekleşsin ya da hiçbir şey değişmesin. Yetkiyi, güncel atamayı ve iptal edilebilirliğini sunucuda doğrula. Aynı isteğin
-- yeniden gelmesi ikinci işlem oluşturmasın."
--
-- NEDEN (195 §5, ölçüldü): 1.744.292'ye kadar iş verme iptali İKİ AYRI istek — (1) PATCH uretim (adım verildiMi=false), (2) rpc/alt_yaz
-- (uretim_atamalari satırını sil). Arada ortak işlem yok: (2) kalıcı retle dönerse (KRnnn / AT001) emir "verilmedi" der, atama sunucuda
-- kalır (YARIM, kendiliğinden düzelmez); bağlantı aradan koparsa yarım hâl bağlantı gelene dek sürer. Ayrıca iyimser yerel değişiklik
-- fark belleğine girdiği için başka cihazın arada yaptığı değişikliğin üstüne yazabiliyordu.
--
-- İŞLEV: is_verme_iptal(p) — TEK İŞLEM (ya hepsi ya hiçbiri):
--   • istek kimliği zorunlu (yoksa HİÇBİR ŞEY yazmadan 22023); aynı istek ikinci kez gelirse ilk sonucu döner (uis_istek), ikinci iptal
--     yapılmaz; aynı kimlik FARKLI içerikle gelirse KR151; BAŞKA kullanıcıdan gelirse KR157 (önceki sonuç dönmez).
--   • yetki: üretim modülünde kaydetme (stk_yetki; Yönetici her zaman), HER çağrıda — yeniden gönderimde de, önceki sonuca bakmadan önce
--     (8 Aralık, inceleme #408). Yetkisiz → 42501, hiçbir şey değişmez, önceki sonuç dönmez.
--   • kilit sırası (alt_yaz ile aynı yön): istek (danışma kilidi) → emir satırı (FOR UPDATE) → atama satırı (FOR UPDATE) → yazmalar.
--   • GÜNCEL ATAMA kilit altında okunur: emir / adım yoksa KR152; atama yoksa (başka cihaz iptal etti / teslim zinciri değiştirdi) KR153;
--     teslim alınmışsa KR154 (önce teslim geri alınır); istemcinin gördüğü hâl (miktar, personel, tamir işareti) sunucudakinden farklıysa
--     KR155 (bayat ekran — yenileyip yeniden deneyin). Hepsinde HİÇBİR ŞEY değişmez.
--   • DEĞİŞİKLİĞİ SUNUCU HESAPLAR (istemcinin gönderdiği emir satırı yazılmaz): güncel emir satırında yalnız ilgili adımın verildiMi=false
--     (1.744.292 istemcisiyle aynı kural) ve adımın JSON atama listesinden bu atama (eski yol) çıkar; atama satırı silinir. Başka cihazın
--     emre yaptığı öteki değişiklikler EZİLMEZ.
--   • TAMİR İŞİ (tamir_mi): kalan atamalar teslimliyse adım / emir tamamlanır — 079 `tamirGeriAlinincaDurum` ile aynı hesap (toplam adet −
--     önceki adımların hurdası; adımda en az bir atama, hepsi teslimli, teslim miktarı yeter): adım tamamlandiMi + tamamlanmaTarihi (en son
--     teslim), bütün adımlar tamamsa asama 'Tamamlandı' + stoga_eklendi_mi. Olağan atamada bu hesap yapılmaz (istemciyle aynı).
--   • STOK, CARİ, FİŞ YAZILMAZ: verilmiş ama teslim alınmamış işin stok / işçilik etkisi yoktur (malzeme ve işçilik teslimde yazılır).
--
-- RET KODLARI (yeni: KR151–KR156; KR150 başka pakette):
--   KR151 aynı istek kimliği farklı içerikle      KR152 emir / adım yok
--   KR153 atama sunucuda yok (iptal edilmiş / değişmiş)   KR154 atama teslim alınmış     KR155 atama başka cihazda değişmiş (bayat ekran)
--   KR156 iptal edilmiş atama kimliği yeniden eklenmek istendi (bayat cihazın alt_yaz yazması — tetikleyici, aşağıda)
--   KR157 istek kimliği başka bir kullanıcıya ait (önceki sonuç yalnız isteği gönderen kullanıcıya döner)
--
-- KURULUM SIRASI: önce bu dosya, sonra istemci 1.744.293. 1.744.293 işlevi bulamazsa iş verme iptalini YAPMAZ, açık iletiyle durur
-- (iki ayrı yazmalı eski yola dönmez). Eski istemciler (≤ 1.744.292) bu işlevi çağırmaz, eski iki istekli yolu kullanmayı sürdürür —
-- yarım kayıt riski onlarda sürer; kapı (stk_ayar.min_istemci_surum) 1.744.293'e yükseltilince kapanır. Kapı 293, normal kullanıma
-- dönmeden ÖNCE ZORUNLU adımdır (197 §2 adım 4; ayrı onay; 197-kapi-293-uygula.sql).
-- Tekrar çalıştırılabilir. Geri alma: 196-is-verme-iptal-geri-al.sql — YALNIZ işlevi kaldırır, KR156 koruması ve istek defteri KALIR
-- (geri dönüş istemcisi 1.744.294 = 283 kodu; onun işleyişini değiştirmez). Korumanın kaldırılması ayrı karar: 196-is-verme-iptal-koruma-kaldir.sql (riski orada: bayat
-- cihaz iptal edilmiş atamayı stok ve işçiliğiyle yeniden yazabilir; defter silinince yeniden kurulum eski iptalleri korumaz). Veri DEĞİŞMEZ (geçmiş kayıtlar düzeltilmez; canlıda silinmiş
-- atamalar geri yazılmaz).
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok, başka yerde dolar işareti yok.
begin;

do $$ begin
  if to_regclass('public.uretim_atamalari') is null or to_regclass('public.uretim') is null
     or to_regprocedure('public.stk_yetki(text[],text)') is null or to_regprocedure('public.stk_dizi(jsonb)') is null then
    raise exception '196: alt v2 (uretim_atamalari) ya da fiş defteri (stk_yetki) kurulu değil — hiçbir şey değiştirilmedi.';
  end if;
end $$;

-- İSTEK DEFTERİ: aynı istek kimliğiyle gelen ikinci çağrı (yanıtı yolda kaybolmuş ilk çağrının yeniden gönderimi) ilk sonucu alır.
-- Aynı zamanda sunucu tarafı iz: kim, hangi emir / atama, ne zaman. Yalnız bu dosyanın işlevi (security definer) okur / yazar; istemciye kapalı.
create table if not exists public.uis_istek (
  istek text primary key,
  islem text not null,
  ozet text not null,
  uretim_id text,
  atama_id text,
  kullanici text,
  sonuc jsonb not null,
  olusturma timestamptz not null default now()
);
alter table public.uis_istek enable row level security;
revoke all on public.uis_istek from public, anon, authenticated;

-- Bir adımın (iptal SONRASI) atamaları: tablo satırları + yalnız JSON'da duran eski atamalar (tabloda aynı kimlik varsa tablo esas).
create or replace function public.uis_adim_atamalari(p_uretim text, p_proses text, p_adim jsonb, p_haric text)
returns table (id text, miktar numeric, tamamlandi boolean, tarih text, sonuc jsonb)
language sql stable security definer set search_path = public as $$
  select a.id, coalesce(a.miktar, 0), coalesce(a.tamamlandi_mi, false), a.tamamlanma_tarihi::text, a.sonuc
    from public.uretim_atamalari a
   where a.uretim_id = p_uretim and a.proses = p_proses and a.id is distinct from p_haric
  union all
  select j ->> 'id', coalesce(nullif(j ->> 'miktar', '')::numeric, 0), coalesce((j ->> 'tamamlandiMi')::boolean, false),
         j ->> 'tamamlanmaTarihi', j -> 'sonuc'
    from jsonb_array_elements(case when jsonb_typeof(p_adim -> 'atamalar') = 'array' then p_adim -> 'atamalar' else '[]'::jsonb end) j
   where (j ->> 'id') is distinct from p_haric
     and not exists (select 1 from public.uretim_atamalari t where t.id = j ->> 'id')
$$;
revoke all on function public.uis_adim_atamalari(text, text, jsonb, text) from public, anon, authenticated;

-- p: { istek, uretimId, proses, atamaId, once: { miktar, personelId, tamirMi }, istemci? }
-- Döner: { iptal: true, uretimId, proses, atamaId, surum (emrin yeni sürümü), adimTamamlandi, emirTamamlandi, tekrar? }
create or replace function public.is_verme_iptal(p jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_istek text := nullif(btrim(coalesce(p ->> 'istek', '')), '');
  v_uretim text := nullif(btrim(coalesce(p ->> 'uretimId', '')), '');
  v_proses text := nullif(coalesce(p ->> 'proses', ''), '');
  v_atama text := nullif(btrim(coalesce(p ->> 'atamaId', '')), '');
  v_once jsonb := case when jsonb_typeof(p -> 'once') = 'object' then p -> 'once' else '{}'::jsonb end;
  v_ozet text;
  v_onceki jsonb;
  v_onceki_ozet text;
  v_onceki_kullanici text;
  v_kullanici text := lower(nullif(coalesce(auth.jwt() ->> 'email', ''), ''));
  v_bulundu boolean;
  v_u public.uretim%rowtype;
  v_a public.uretim_atamalari%rowtype;
  v_tabloda boolean := false;
  v_json jsonb;
  v_idx int;
  v_adim jsonb;
  v_miktar numeric;
  v_personel text;
  v_tamir boolean;
  v_tamamlandi boolean;
  v_yeni jsonb;
  v_adim_tamam boolean := false;
  v_emir_tamam boolean := false;
  v_toplam numeric;
  v_onceki_hurda numeric;
  v_tamamlanan numeric;
  v_sayi int;
  v_hepsi boolean;
  v_son text;
  v_asama text;
  v_stoga boolean;
  v_surum int;
  v_sonuc jsonb;
begin
  if v_istek is null then
    raise exception 'İş verme iptali: istek kimliği yok — hiçbir kayıt değişmedi' using errcode = '22023';
  end if;
  if v_uretim is null or v_proses is null or v_atama is null then
    raise exception 'İş verme iptali: emir, proses ya da atama kimliği eksik — hiçbir kayıt değişmedi' using errcode = '22023';
  end if;
  v_ozet := md5(concat_ws('|', v_uretim, v_proses, v_atama, coalesce(v_once ->> 'miktar', ''), coalesce(v_once ->> 'personelId', ''),
    coalesce(v_once ->> 'tamirMi', '')));
  -- KİLİT 1 — aynı istek eşzamanlı: ikincisi birincinin bitmesini bekler, sonra onun sonucunu alır (ikinci iptal yapılmaz).
  perform pg_advisory_xact_lock(hashtext('is_verme_iptal:' || v_istek));
  select sonuc, ozet, kullanici into v_onceki, v_onceki_ozet, v_onceki_kullanici from public.uis_istek where istek = v_istek;
  v_bulundu := found;
  -- YETKİ HER ÇAĞRIDA (8 Aralık, inceleme #408): ilk gönderimde de yeniden gönderimde de önce yetki. Eskiden önceki sonuç yetki denetiminden
  -- ÖNCE dönüyordu — yeni yazma olmasa da yetkisi kaldırılmış bir oturum önceki sonucu okuyabiliyordu (196 T11 önce ölçümü).
  -- Yetkisiz yeniden gönderim AYNI kullanıcınınsa ileti bunu söyler (ilk gönderim iptali yapmıştı; bu gönderim hiçbir şey değiştirmedi) —
  -- "yapılmadı" sanılıp ekranın yanlış yorumlanmasın diye; sonuç verisi DÖNMEZ. Başkasının isteğiyse yalnız olağan yetki iletisi.
  begin
    perform public.stk_yetki(array['uretim'], 'kaydetme');
  exception when insufficient_privilege then
    if v_bulundu and v_onceki_kullanici is not distinct from v_kullanici then
      raise exception 'Bu işlem için yetkiniz yok: bu yeniden gönderim reddedildi. İLK gönderim iptali YAPMIŞTI; bu yeniden gönderimde hiçbir kayıt değişmedi — listeyi yenileyin'
        using errcode = '42501';
    end if;
    raise;
  end;
  if v_bulundu then
    -- İstek kimliği yalnız onu ilk gönderen kullanıcıya sonuç döndürür; başka kullanıcı (yetkili olsa da) önceki sonucu okuyamaz.
    if v_onceki_kullanici is distinct from v_kullanici then
      raise exception 'KR157: Bu istek kimliği başka bir kullanıcıya ait — hiçbir kayıt değişmedi' using errcode = 'KR157';
    end if;
    if v_onceki_ozet is distinct from v_ozet then
      raise exception 'KR151: Aynı istek kimliği farklı içerikle gönderildi — hiçbir kayıt değişmedi' using errcode = 'KR151';
    end if;
    return v_onceki || jsonb_build_object('tekrar', true);
  end if;

  -- KİLİT 2 — emir satırı. Teslim / iş verme / öteki cihazın PATCH'i bu satırı bekler; iptal bitince güncel hâlin üstüne yazarlar.
  select * into v_u from public.uretim where id = v_uretim for update;
  if not found then
    raise exception 'KR152: Üretim emri sunucuda yok (silinmiş olabilir) — hiçbir kayıt değişmedi' using errcode = 'KR152';
  end if;
  select (o - 1)::int, e into v_idx, v_adim
    from jsonb_array_elements(case when jsonb_typeof(v_u.proses_ilerleme) = 'array' then v_u.proses_ilerleme else '[]'::jsonb end)
      with ordinality t(e, o)
   where e ->> 'proses' = v_proses
   order by o limit 1;
  if v_idx is null then
    raise exception 'KR152: Emirde "%" adımı yok — hiçbir kayıt değişmedi', v_proses using errcode = 'KR152';
  end if;

  -- KİLİT 3 — atama satırı (güncel hâl kilit altında okunur).
  select * into v_a from public.uretim_atamalari where id = v_atama for update;
  if found then
    v_tabloda := true;
    if v_a.uretim_id is distinct from v_uretim or v_a.proses is distinct from v_proses then
      raise exception 'KR153: Atama bu emrin "%" adımına ait değil — hiçbir kayıt değişmedi', v_proses using errcode = 'KR153';
    end if;
    v_miktar := coalesce(v_a.miktar, 0); v_personel := v_a.personel_id; v_tamir := coalesce(v_a.tamir_mi, false);
    v_tamamlandi := coalesce(v_a.tamamlandi_mi, false);
  else
    select j into v_json from jsonb_array_elements(case when jsonb_typeof(v_adim -> 'atamalar') = 'array' then v_adim -> 'atamalar' else '[]'::jsonb end) j
     where j ->> 'id' = v_atama limit 1;
    if v_json is null then
      raise exception 'KR153: Bu iş sunucuda artık yok (başka cihazda iptal edilmiş ya da değişmiş olabilir) — hiçbir kayıt değişmedi; listeyi yenileyin'
        using errcode = 'KR153';
    end if;
    v_miktar := coalesce(nullif(v_json ->> 'miktar', '')::numeric, 0); v_personel := nullif(v_json ->> 'personelId', '');
    v_tamir := coalesce((v_json ->> 'tamirMi')::boolean, false); v_tamamlandi := coalesce((v_json ->> 'tamamlandiMi')::boolean, false);
  end if;
  if v_tamamlandi then
    raise exception 'KR154: Bu iş teslim alınmış — önce teslimi geri alın; hiçbir kayıt değişmedi' using errcode = 'KR154';
  end if;
  if (v_once ? 'miktar' and coalesce(nullif(v_once ->> 'miktar', '')::numeric, -1) <> v_miktar)
     or (v_once ? 'personelId' and nullif(v_once ->> 'personelId', '') is distinct from v_personel)
     or (v_once ? 'tamirMi' and coalesce((v_once ->> 'tamirMi')::boolean, false) <> v_tamir) then
    -- İleti yalnız sunucudaki güncel değerleri söyler (personel kimliği ekranda adla görünür; kimliği iletiye koymayız).
    raise exception 'KR155: Bu iş başka bir cihazda değişmiş (sunucuda: % adet, %) — hiçbir kayıt değişmedi; listeyi yenileyip yeniden deneyin',
      v_miktar, case when v_tamir then 'tamir işi' else 'olağan iş' end using errcode = 'KR155';
  end if;

  -- YENİ ADIM: verildiMi=false; JSON listesinde duruyorsa atama oradan çıkar.
  v_adim := v_adim || jsonb_build_object('verildiMi', false);
  if jsonb_typeof(v_adim -> 'atamalar') = 'array' then
    v_adim := jsonb_set(v_adim, '{atamalar}', coalesce((select jsonb_agg(j order by n) from jsonb_array_elements(v_adim -> 'atamalar') with ordinality x(j, n)
      where (j ->> 'id') is distinct from v_atama), '[]'::jsonb));
  end if;

  -- TAMİR: adım / emir tamamlanması (079 tamirGeriAlinincaDurum ile aynı hesap).
  if v_tamir and not coalesce((v_adim ->> 'tamamlandiMi')::boolean, false) then
    select coalesce(sum(coalesce(nullif(b ->> 'miktar', '')::numeric, 0)), 0) into v_toplam
      from jsonb_array_elements(case when jsonb_typeof(v_u.beden_miktarlari) = 'array' then v_u.beden_miktarlari else '[]'::jsonb end) b;
    select coalesce(sum(coalesce(nullif(h ->> 'miktar', '')::numeric, 0)), 0) into v_onceki_hurda
      from jsonb_array_elements(v_u.proses_ilerleme) with ordinality t(e, o),
           lateral public.uis_adim_atamalari(v_uretim, e ->> 'proses', e, null) x,
           lateral jsonb_array_elements(case when jsonb_typeof(x.sonuc -> 'hurda') = 'array' then x.sonuc -> 'hurda' else '[]'::jsonb end) h
     where o - 1 < v_idx and x.tamamlandi;
    select count(*), coalesce(bool_and(x.tamamlandi), false), coalesce(sum(case when x.tamamlandi then x.miktar else 0 end), 0), max(x.tarih)
      into v_sayi, v_hepsi, v_tamamlanan, v_son
      from public.uis_adim_atamalari(v_uretim, v_proses, v_adim, v_atama) x;
    v_adim_tamam := v_sayi > 0 and v_hepsi and v_tamamlanan >= greatest(0, v_toplam - v_onceki_hurda);
    if v_adim_tamam then
      v_adim := v_adim || jsonb_build_object('tamamlandiMi', true,
        'tamamlanmaTarihi', coalesce(v_son, to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')));
    end if;
  end if;

  select jsonb_agg(case when o - 1 = v_idx then v_adim else e end order by o) into v_yeni
    from jsonb_array_elements(v_u.proses_ilerleme) with ordinality t(e, o);
  v_asama := v_u.asama; v_stoga := v_u.stoga_eklendi_mi;
  if v_adim_tamam and not exists (select 1 from jsonb_array_elements(v_yeni) e where not coalesce((e ->> 'tamamlandiMi')::boolean, false)) then
    v_emir_tamam := true; v_asama := 'Tamamlandı'; v_stoga := true;
  end if;

  -- YAZMALAR (aynı işlem): atama satırı silinir (arsiv_silinen tetikleyicisi arşive kopyalar), emir güncellenir.
  if v_tabloda then
    delete from public.uretim_atamalari where id = v_atama;
  end if;
  update public.uretim set proses_ilerleme = v_yeni, asama = v_asama, stoga_eklendi_mi = v_stoga
   where id = v_uretim
  returning surum into v_surum;

  v_sonuc := jsonb_build_object('iptal', true, 'uretimId', v_uretim, 'proses', v_proses, 'atamaId', v_atama, 'surum', v_surum,
    'miktar', v_miktar, 'personelId', v_personel, 'tamirMi', v_tamir, 'adimTamamlandi', v_adim_tamam, 'emirTamamlandi', v_emir_tamam);
  insert into public.uis_istek (istek, islem, ozet, uretim_id, atama_id, kullanici, sonuc)
  values (v_istek, 'is_verme_iptal', v_ozet, v_uretim, v_atama, v_kullanici, v_sonuc);
  return v_sonuc;
end $$;
revoke all on function public.is_verme_iptal(jsonb) from public, anon;
grant execute on function public.is_verme_iptal(jsonb) to authenticated;

-- İPTAL EDİLMİŞ ATAMA GERİ DİRİLMEZ (KR156, iki cihaz ölçümü): iptalden sonra BAYAT bir cihaz (o atamayı hâlâ ekranında gören, 1.744.292 ve
-- öncesi dahil) teslim alırsa alt satırı `alt_yaz` ile YENİDEN EKLER (upsert) — ölçüldü: atama "teslimli" olarak geri geliyor, emrin adımı
-- "verilmedi" kalıyor (kayık). Emrin satırı sürüm koşuluyla korunur ama alt satır yazması korunmuyordu. Bu dosyanın iptal ettiği atama
-- kimliği (uis_istek.atama_id) bir daha EKLENEMEZ: yazma KR156 ile reddedilir, istemci bunu kalıcı ret sayar (kayıt incelemeye alınır, kendiliğinden
-- yeniden gönderilmez). Atama kimlikleri tek kullanımlıktır (uid); meşru bir yol aynı kimliği yeniden eklemez. Yalnız EKLEME denetlenir
-- (var olan satırın güncellenmesine ve silinmesine dokunulmaz); 196 öncesi silinmiş atamalar defterde olmadığı için etkilenmez.
create index if not exists uis_istek_atama on public.uis_istek (atama_id);
create or replace function public.uis_iptal_atama_koru() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.uis_istek i where i.atama_id = new.id::text and i.islem = 'is_verme_iptal') then
    raise exception 'KR156: Bu iş başka bir cihazda iptal edilmiş — yeniden yazılamaz; hiçbir kayıt değişmedi. Listeyi yenileyin (satır: %)', new.id
      using errcode = 'KR156';
  end if;
  return new;
end $$;
revoke all on function public.uis_iptal_atama_koru() from public, anon, authenticated;
drop trigger if exists uis_iptal_atama_koru on public.uretim_atamalari;
create trigger uis_iptal_atama_koru before insert on public.uretim_atamalari
  for each row execute function public.uis_iptal_atama_koru();

commit;
