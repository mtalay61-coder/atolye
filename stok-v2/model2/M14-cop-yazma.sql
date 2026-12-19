-- M14 — ÇÖP KAYDI YALNIZ DAR SUNUCU İŞLEVİYLE YAZILIR; KAYNAK SİLMESİYLE AYNI İŞLEMDE YAYINLANIR (19 Aralık 2026;
-- YALNIZ YEREL — pilota / canlıya kurulmadı).
-- Önkoşul: M7b4 (iz_kisi, iz_cop_silen_zorla; cop.veri / cop.silen doğrudan SELECT hakkı kaldırılmış), yetki_var_mi, silinen_arsiv.silen,
-- lst_kayit.iptal_eden. kur.sh'ta M13'ten sonra. Geri alma: M14-cop-yazma-geri-al.sql. İdempotent.
--
-- NEDEN (249 §10.4, ölçüldü): istemci çöp kaydını `POST cop` + `Prefer: resolution=merge-duplicates` ile yazıyordu. PostgREST bunu
--   `INSERT … ON CONFLICT (id) DO UPDATE SET veri = EXCLUDED.veri, silen = EXCLUDED.silen …` yapar; DO UPDATE bu sütunları OKUMAK ister,
--   M7-0b1 / M7b4 o sütunlarda SELECT'i kaldırdı → her giriş yapmış kullanıcıda 42501 (403). Üstelik çöp kaydı kaynak silmeden AYRI istekle
--   gidiyordu: bugün kaynak siliniyor, çöp kaydı HER ZAMAN düşüyordu (asıl silme başarılı, çöp kaydı yok). Ayrıca doğrudan INSERT / UPDATE
--   hakkı herkesin başka kullanıcının çöp kaydını PATCH ile değiştirebilmesi demekti (veri, başlık; silen tetikle korunuyordu).
-- KULLANICI (19 Aralık): "Yalnız çöp yazmasına özel dar bir sunucu işlevi hazırla. Genel tablo yazma yetkisi veya gizli sütunlara SELECT açma.
--   Kullanıcı ve silen bilgisi sunucudaki oturumdan alınsın. Kaynak kaydı silme yetkisi doğrulansın; başka kullanıcının çöp kaydı
--   değiştirilemesin. Aynı isteğin tekrarı ikinci çöp kaydı oluşturmasın. Asıl silme başarılı, çöp kaydı başarısız kalabiliyor mu incele.
--   Gerekliyse ikisini aynı işlemde tamamla; ayrı istemci istekleriyle başarı varsayma."
--
-- TASARIM
--   cop_yaz(p {kayitlar:[<istemcinin çöp nesnesi>]}) — tek giriş noktası (definer; authenticated EXECUTE). Her kayıt için:
--     · oturum: authenticated JWT + ERP kullanıcısı (iz_kisi) şart; değilse tüm çağrı 42501.
--     · tür → modül + kaynak (m14__tur, aşağıda; SEÇİM): kullanıcının o modüllerden birinde `silme` yetkisi (yetki_var_mi) yoksa CP001.
--     · kimlik = tekrar anahtarı. Aynı kimlik başka kullanıcının niyeti / çöp kaydıysa CP002 (değiştirilmez). Aynı kullanıcı + aynı içerik →
--       ikinci kayıt YOK (durum `zaten` ya da `bekliyor`); aynı kullanıcı + farklı içerik → CP004 (üstüne yazılmaz).
--     · kaynak silindi KANITI (m14__kanit): satır tablosu → satır yok VE son silinen_arsiv DELETE kaydının `silen`i bu oturum (auth.uid());
--       liste → lst_kayit iptal VE iptal_eden bu oturumun e-postası; tanım / hareket → yalnız YOKLUK (atıf kanıtı yok — ZAYIF, bkz. sınırlar).
--         silindi  → çöp kaydı ŞİMDİ yazılır (durum `yayinlandi`);
--         duruyor  → niyet saklanır, çöp kaydı YAZILMAZ (durum `bekliyor`) — kaynak silinince AYNI İŞLEMDE yayınlanır (aşağıda);
--         kanitsiz → CP003 (kaynak yok ama bu oturum silmedi: başkası sildi ya da hiç yoktu).
--     · Kullanıcı ve silen bilgisi oturumdan: veri.kullaniciAd / kullaniciId = iz_kisi; veri.silinmeTarihi = sunucu zamanı (yayın anı);
--       cop.silen iz_cop_silen_zorla tetiğiyle (M7b4) iz_kisi adı.
--     · Mali görme koruması (a0_cop_fiyat_gizlilik, KR167) niyette DENEME yazmasıyla uygulanır (geri alınan alt işlem): kaynak silinirken
--       yayın tetiği aynı kuraldan düşmesin.
--   AYNI İŞLEM: cop_niyet satırı (sahip, kaynak) silme tetiğine (m14_cop_yayinla, AFTER DELETE urunler / cariler / siparisler / uretim;
--     AFTER UPDATE OF iptal lst_kayit) kaynağı silen oturumun bekleyen niyetini AYNI işlemde çöpe yazdırır. Yayın hatası (beklenmeyen) silmeyi
--     DURDURMAZ (alt işlem): niyet `son_hata` ile kalır; sonraki cop_yaz çağrısı yayını yeniden dener, yine düşerse CP005 döner — başarı
--     varsayılmaz.
--     İstemci (965) çöp niyetini silme isteğinden ÖNCE gönderir; önce silme gitmişse (sıra kaçtıysa) cop_yaz kanıtla aynı sonucu verir.
--   Haklar: cop'ta authenticated'ın INSERT ve UPDATE hakkı KALDIRILIR (yalnız bu işlev yazar). SELECT'e dokunulmaz (veri / silen kapalı
--     kalır). DELETE (kalıcı silme / boşaltma / geri yükleme sonrası çıkarma) DEĞİŞMEDİ — bkz. sınırlar. cop_niyet: hiçbir istemci rolüne hak
--     yok, RLS açık + politika yok. Yardımcı işlevlerin EXECUTE hakkı public / anon / authenticated'dan alınır.
-- SEÇİMLER (Claude; kurulum öncesi onaya sunulur): tür → modül eşlemesi (m14__tur); niyet içerik sınırı 2 MB; tanım / hareket için yokluk
--   kanıtı; niyet saklama 30 gün (yayınlanmamış niyet sonra budanır).
-- BİLİNEN SINIRLAR: (1) DELETE hakkı açık: silme yetkili herhangi bir kullanıcı (b3a) PostgREST ile başkasının çöp kaydını silebilir (önceden de
--   böyle; arşive düşer). (2) Tanım ve stok / cari hareketi çöp kayıtlarında silenin kim olduğu sunucuda kanıtlanamıyor (tanımlar tek satır,
--   hareketler fiş iptaliyle) — yalnız yokluk + modül silme yetkisi. (3) cop'ta TRUNCATE / REFERENCES / TRIGGER hakları varsayılan ACL'den
--   (PostgREST bunları çağıramaz) — dokunulmadı.

do $$
begin
  if to_regprocedure('public.iz_kisi()') is null or to_regprocedure('public.yetki_var_mi(text[], text)') is null
     or to_regprocedure('public.iz_cop_silen_zorla()') is null or to_regprocedure('public.a0_cop_fiyat_gizlilik()') is null then
    raise exception 'M14 önkoşulu eksik: M7b4 / M7-0b1 / yetki_var_mi yok. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'silinen_arsiv' and column_name = 'silen')
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'lst_kayit' and column_name = 'iptal_eden') then
    raise exception 'M14 önkoşulu eksik: silinen_arsiv.silen ya da lst_kayit.iptal_eden yok. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  if has_column_privilege('authenticated', 'public.cop', 'veri', 'SELECT') or has_column_privilege('authenticated', 'public.cop', 'silen', 'SELECT') then
    raise exception 'M14 önkoşulu tutmuyor: authenticated cop.veri / cop.silen okuyabiliyor (M7b4 kurulu değil). Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
end $$;

-- NİYET: silinmesi beklenen kaynağın çöp kaydı. Kimlik = çöp kaydı kimliği (istemci uid) = tekrar anahtarı.
create table if not exists public.cop_niyet (
  id            text primary key,
  sahip         uuid not null,          -- auth.uid() — yalnız bu oturumun silmesi yayınlar
  kaynak_tablo  text not null,          -- urunler / cariler / siparisler / uretim / lst:<liste> / tanimlar / hareket
  kaynak_id     text not null,
  icerik        jsonb not null,         -- istemcinin çöp nesnesi (yayında kimlik / zaman alanları oturumdan yazılır)
  ozet          text not null,          -- md5(icerik) — aynı kimlikle farklı içerik ayrımı
  olusturma     timestamptz not null default now(),
  yayin         timestamptz,
  son_hata      text
);
create index if not exists cop_niyet_kaynak on public.cop_niyet (kaynak_tablo, kaynak_id) where yayin is null;
alter table public.cop_niyet enable row level security;
revoke all on public.cop_niyet from public, anon, authenticated;

-- TÜR → modül listesi + kaynak (SEÇİM). Modül anahtarları tanimlar.kullanicilar[].yetkiler.<modül>.silme.
create or replace function public.m14__tur(p_tur text) returns jsonb
language sql immutable set search_path = public as $$
  select case p_tur
    when 'urun'         then '{"mod":["stok"],"tablo":"urunler"}'
    when 'cari'         then '{"mod":["cari"],"tablo":"cariler"}'
    when 'siparis'      then '{"mod":["siparis"],"tablo":"siparisler"}'
    when 'uretim'       then '{"mod":["uretim"],"tablo":"uretim"}'
    when 'koli'         then '{"mod":["stok","siparis"],"liste":"koliler"}'
    when 'teklif'       then '{"mod":["siparis","cari"],"liste":"teklifler"}'
    when 'model'        then '{"mod":["uretim","stok"],"liste":"modeller"}'
    when 'gorev'        then '{"mod":["tanimlar","stok","uretim","siparis","cari","fisler","muhasebe"],"liste":"gorevler"}'
    when 'tanim'        then '{"mod":["tanimlar","stok"],"tanim":true}'
    when 'stokHareketi' then '{"mod":["stok"],"hareket":true}'
    when 'cariHareketi' then '{"mod":["cari","muhasebe"],"hareket":true}'
  end::jsonb
$$;

-- Kaynak anahtarı: {tablo, id} — tanımda id = '<alan>/<öğe kimliği ya da değeri>'.
create or replace function public.m14__kaynak(c jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare t jsonb := public.m14__tur(c ->> 'tur'); v jsonb := c -> 'veri'; k jsonb;
begin
  if t is null or jsonb_typeof(v) is distinct from 'object' then return null; end if;
  if t ? 'tanim' then
    k := v -> 'kayit';
    if coalesce(v ->> 'alan', '') = '' or k is null then return null; end if;
    return jsonb_build_object('tablo', 'tanimlar', 'id', (v ->> 'alan') || '/' || coalesce(case when jsonb_typeof(k) = 'object' then k ->> 'id' end, k #>> '{}'));
  end if;
  if coalesce(v ->> 'id', '') = '' then return null; end if;
  return jsonb_build_object('tablo', case when t ? 'liste' then 'lst:' || (t ->> 'liste') when t ? 'hareket' then 'hareket' else t ->> 'tablo' end, 'id', v ->> 'id');
end $$;

-- KANIT: 'silindi' | 'duruyor' | 'kanitsiz'. Definer (satır tablosu / arşiv okuması); EXECUTE yalnız işlevlere.
create or replace function public.m14__kanit(p_tablo text, p_id text) returns text
language plpgsql stable security definer set search_path = public as $$
declare var boolean; son uuid; l record; alan text; oge text; t jsonb;
begin
  if p_tablo in ('urunler', 'cariler', 'siparisler', 'uretim') then
    execute format('select exists (select 1 from public.%I where id::text = $1)', p_tablo) into var using p_id;
    if var then return 'duruyor'; end if;
    select a.silen into son from public.silinen_arsiv a where a.tablo = p_tablo and a.satir_id = p_id and a.islem = 'DELETE' order by a.id desc limit 1;
    return case when son is not null and son = auth.uid() then 'silindi' else 'kanitsiz' end;
  elsif p_tablo like 'lst:%' then
    select k.iptal, k.iptal_eden into l from public.lst_kayit k where k.tablo = substr(p_tablo, 5) and k.id = p_id;
    if not found then return 'kanitsiz'; end if;
    if not l.iptal then return 'duruyor'; end if;
    return case when lower(coalesce(l.iptal_eden, '')) = lower(coalesce(auth.jwt() ->> 'email', '')) and coalesce(l.iptal_eden, '') <> ''
                then 'silindi' else 'kanitsiz' end;
  elsif p_tablo = 'tanimlar' then
    alan := split_part(p_id, '/', 1); oge := substr(p_id, length(alan) + 2);
    select veri -> alan into t from public.tanimlar where id = 'tekil';
    if jsonb_typeof(t) = 'array' and exists (select 1 from jsonb_array_elements(t) e(x)
         where (jsonb_typeof(x) = 'object' and x ->> 'id' = oge) or (jsonb_typeof(x) in ('string', 'number') and x #>> '{}' = oge)) then
      return 'duruyor';
    end if;
    return 'silindi';                                      -- ZAYIF: yokluk (atıf yok)
  elsif p_tablo = 'hareket' then
    if exists (select 1 from public.stk_hareket h where h.id = p_id and not h.iptal)
       or exists (select 1 from public.car_hareket h where h.id = p_id and not coalesce((to_jsonb(h) ->> 'iptal')::boolean, false)) then
      return 'duruyor';
    end if;
    return 'silindi';                                      -- ZAYIF: yokluk / iptal (atıf yok)
  end if;
  return 'kanitsiz';
end $$;

-- YAYIN: niyeti çöp kaydına çevirir (kimlik / zaman oturumdan). Çağıran: cop_yaz ve silme tetiği. cop'un kendi tetikleri (sürüm, b3a, mali
-- görme maskesi, silen zorlaması) olağan biçimde çalışır.
create or replace function public.m14__yayinla(p_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n public.cop_niyet; z jsonb := public.iz_kisi(); v jsonb; zaman text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  select * into n from public.cop_niyet where id = p_id for update;
  if not found or n.yayin is not null then return null; end if;
  v := n.icerik || jsonb_build_object('kullaniciAd', coalesce(z ->> 'ad', '—'), 'kullaniciId', z ->> 'id', 'silinmeTarihi', zaman);
  insert into public.cop (id, tur, baslik, veri) values (n.id, v ->> 'tur', v ->> 'baslik', v);
  update public.cop_niyet set yayin = now(), son_hata = null where id = p_id;
  return jsonb_build_object('kullaniciAd', v ->> 'kullaniciAd', 'kullaniciId', v ->> 'kullaniciId', 'silinmeTarihi', zaman);
end $$;

-- SİLME TETİĞİ: kaynağı silen oturumun bekleyen niyetleri AYNI işlemde yayınlanır. Hata silmeyi durdurmaz (alt işlem), niyette kalır.
create or replace function public.m14_cop_yayinla() returns trigger
language plpgsql security definer set search_path = public as $$
declare t text; kid text; nid text;
begin
  if auth.uid() is null then return null; end if;
  if tg_table_name = 'lst_kayit' then t := 'lst:' || new.tablo; kid := new.id; else t := tg_table_name; kid := old.id::text; end if;
  for nid in select id from public.cop_niyet where kaynak_tablo = t and kaynak_id = kid and sahip = auth.uid() and yayin is null order by olusturma loop
    begin
      perform public.m14__yayinla(nid);
    exception when others then
      update public.cop_niyet set son_hata = sqlstate || ': ' || left(sqlerrm, 300) where id = nid;
    end;
  end loop;
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['urunler', 'cariler', 'siparisler', 'uretim'] loop
    execute format('drop trigger if exists m14_cop_yayinla on public.%I', t);
    execute format('create trigger m14_cop_yayinla after delete on public.%I for each row execute function public.m14_cop_yayinla()', t);
  end loop;
  drop trigger if exists m14_cop_yayinla on public.lst_kayit;
  create trigger m14_cop_yayinla after update of iptal on public.lst_kayit for each row
    when (new.iptal and not old.iptal) execute function public.m14_cop_yayinla();
end $$;

-- GİRİŞ NOKTASI. Döner: [{id, durum: yayinlandi|zaten|bekliyor|ret, kod?, sebep?, kayit?}] — kayıtlar birbirinden bağımsız (alt işlem).
create or replace function public.cop_yaz(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  z jsonb := public.iz_kisi();
  c jsonb; kid text; tur jsonb; kay jsonb; n public.cop_niyet; kanit text; ozet text; sonuc jsonb := '[]'::jsonb; r jsonb; k jsonb;
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' or auth.uid() is null or z is null then
    raise exception 'Çöp kaydı yazılamadı: oturum ERP kullanıcısı değil. Hiçbir şey değişmedi.' using errcode = '42501';
  end if;
  if jsonb_typeof(p -> 'kayitlar') is distinct from 'array' or jsonb_array_length(p -> 'kayitlar') > 200 then
    raise exception 'Çöp kaydı yükü bozuk (kayitlar dizisi, en çok 200). Hiçbir şey değişmedi.' using errcode = '22023';
  end if;
  -- Bakım: 30 günden eski, yayınlanmamış niyetler (kaynak hiç silinmedi) budanır.
  delete from public.cop_niyet where yayin is null and olusturma < now() - interval '30 days';
  for c in select x from jsonb_array_elements(p -> 'kayitlar') e(x) loop
    kid := c ->> 'id';
    begin
      if jsonb_typeof(c) is distinct from 'object' or coalesce(kid, '') !~ '^[A-Za-z0-9_.:-]{1,100}$' then
        raise exception 'CP000: çöp kaydının kimliği bozuk' using errcode = 'CP000';
      end if;
      tur := public.m14__tur(c ->> 'tur');
      kay := public.m14__kaynak(c);
      if tur is null or kay is null then
        raise exception 'CP000: çöp kaydının türü (%) ya da kaynağı tanınmıyor', coalesce(c ->> 'tur', '—') using errcode = 'CP000';
      end if;
      if pg_column_size(c) > 2 * 1024 * 1024 then
        raise exception 'CP000: çöp kaydı çok büyük (2 MB sınırı)' using errcode = 'CP000';
      end if;
      if not public.yetki_var_mi(array(select jsonb_array_elements_text(tur -> 'mod')), 'silme') then
        raise exception 'CP001: bu kaydı silme yetkiniz yok (%); çöp kaydı yazılmadı', c ->> 'tur' using errcode = 'CP001';
      end if;
      ozet := md5(c::text);
      select * into n from public.cop_niyet where id = kid;
      if found then
        if n.sahip <> auth.uid() then
          raise exception 'CP002: bu çöp kaydı başka bir kullanıcıya ait; değiştirilmedi' using errcode = 'CP002';
        end if;
        if n.ozet <> ozet then
          raise exception 'CP004: aynı kimlikle farklı içerik; mevcut çöp kaydı değiştirilmedi' using errcode = 'CP004';
        end if;
        if n.yayin is not null then
          select jsonb_build_object('kullaniciAd', v.veri ->> 'kullaniciAd', 'kullaniciId', v.veri ->> 'kullaniciId', 'silinmeTarihi', v.veri ->> 'silinmeTarihi')
            into k from public.cop v where v.id = kid;
          r := jsonb_build_object('id', kid, 'durum', 'zaten', 'kayit', k);
          sonuc := sonuc || jsonb_build_array(r); continue;
        end if;
        -- Silme tetiğinde yayın düşmüşse (son_hata) aşağıda yeniden denenir; yine düşerse CP005 döner (başarı varsayılmaz).
      else
        if exists (select 1 from public.cop where id = kid) then
          raise exception 'CP002: bu kimlikle sahibi doğrulanamayan bir çöp kaydı var; değiştirilmedi' using errcode = 'CP002';
        end if;
        -- Mali görme koruması DENEMESİ (KR167 vb. burada çıksın, silme tetiğinde değil): geri alınan alt işlem.
        begin
          insert into public.cop (id, tur, baslik, veri) values (kid, c ->> 'tur', c ->> 'baslik', c);
          raise exception using errcode = 'CPDNM';
        exception when sqlstate 'CPDNM' then null;
        end;
      end if;
      kanit := public.m14__kanit(kay ->> 'tablo', kay ->> 'id');
      if kanit = 'kanitsiz' then
        -- Hata fırlatılmaz (alt işlem geri alınır, budama da giderdi): niyet silinir, ret döner.
        delete from public.cop_niyet where id = kid and yayin is null;
        r := jsonb_build_object('id', kid, 'durum', 'ret', 'kod', 'CP003',
               'sebep', 'CP003: kaynak kayıt bu oturumda silinmedi (başkası silmiş ya da hiç yok); çöp kaydı yazılmadı');
      elsif n.id is null then
        insert into public.cop_niyet (id, sahip, kaynak_tablo, kaynak_id, icerik, ozet) values (kid, auth.uid(), kay ->> 'tablo', kay ->> 'id', c, ozet);
      end if;
      if kanit = 'silindi' then
        begin
          k := public.m14__yayinla(kid);
        exception when others then
          raise exception 'CP005: kaynak silindi ama çöp kaydı yayınlanamadı (% %)', sqlstate, left(sqlerrm, 200) using errcode = 'CP005';
        end;
        r := jsonb_build_object('id', kid, 'durum', 'yayinlandi', 'kayit', k);
      elsif kanit = 'duruyor' then
        r := jsonb_build_object('id', kid, 'durum', 'bekliyor');
      end if;
    exception when others then
      r := jsonb_build_object('id', kid, 'durum', 'ret', 'kod', sqlstate, 'sebep', left(sqlerrm, 300));
    end;
    sonuc := sonuc || jsonb_build_array(r);
    n := null;
  end loop;
  return sonuc;
end $$;

-- HAKLAR. Çöpe yalnız cop_yaz yazar; SELECT / DELETE değişmez.
revoke insert, update on public.cop from authenticated;
revoke insert, update on public.cop from anon;
revoke all on function public.m14__tur(text), public.m14__kaynak(jsonb), public.m14__kanit(text, text), public.m14__yayinla(text),
  public.m14_cop_yayinla() from public, anon, authenticated;
revoke all on function public.cop_yaz(jsonb) from public, anon;
grant execute on function public.cop_yaz(jsonb) to authenticated;
