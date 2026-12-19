-- M19 — CARİ KİŞİSEL BİLGİSİ BELGE BAĞINA, SATIŞ FİŞİ OKUMASI SİPARİŞ BAĞINA, YENİ CARİ CARİ KAYDETME YETKİSİNE, ESKİ STOK HAREKETİ
-- OKUMASI KAPALI, YENİ STOK HAREKETİ OKUMASI STOK / İLGİLİ ÜRETİM / SİPARİŞ GÖRÜNTÜLEME YETKİSİNE BAĞLANIR (19 Aralık 2026; YALNIZ YEREL —
-- pilota / canlıya kurulmadı).
-- Önkoşul: M12 … M18 (P-7 paketi) kurulu; M13'ün değiştirilen dört işlevi M13'teki hâlde (md5) ya da M19 hâlinde (idempotent).
-- Geri alma: M19-belge-bagli-okuma-geri-al.sql (M13 gövdeleri ve politika birebir, görünümler önceki tanımla, yeni nesneler kaldırılır).
--
-- KULLANICI (19 Aralık, 249 §16.14):
--   "Dokuz seçimi topluca onaylamıyorum. Yukarıdaki dar kapsamları mevcut M13 davranışıyla karşılaştır. Zaten bu şekilde sınırlı olanları
--    kanıtıyla kapat; yalnız gerçekten geniş kalan yerleri değiştir. … Ayrıca hızlı cari eklemede Cari kaydetme yetkisi istensin. Eski stok
--    tablosu için veri taşıma beklemeyelim; veri taşımayacağız. Kullanılmadığı doğrulanan yolun gereksiz okuma hakkını kapat. Yeni stok
--    hareketlerinin miktar ve konumu da ticari bilgidir; Stok veya ilgili Üretim/Sipariş görüntüleme gereksin."
--   Resmi unvan: "Resmi unvanı Cari görüntüleme yetkisi olanlar görsün. Fişler yetkilisi ise yalnız erişebildiği belgenin ilgili carisinin
--    resmi unvanını fatura/irsaliye için görebilsin; bütün carilerin resmi unvanına genel erişim açılmasın. Diğer kullanıcılar kısa unvan ve
--    kodla aramaya devam etsin."
--   Belge bağı: "S-1 ve S-2 daraltılsın. İlişki, yalnız kaydın varlığına değil, kullanıcının sunucuda erişmeye yetkili olduğu fiş/fatura/
--    irsaliye/sevk veya siparişe dayansın. Siparişlerin bugün herkese okunabiliyor olması adres erişimi için yetki kanıtı sayılmasın. İlgisiz
--    bir cari kimliği gönderilerek kişisel bilgi alınamadığı hedefli testle doğrulansın. S-3 önceki kararımızdaki gibi Üretim/Sipariş
--    görüntüleme yetkisine bağlı kalsın."
--   Eski stok hareketi: "Satır kuralıyla kapat" (istemcinin iki okuma yolu hata almadan boş liste alır; pilotta satır sayısı 0 değilse dur).
--
-- DEĞİŞENLER (M13'ün öteki kuralları — S-3, S-4, S-5, S-6, S-8 — AYNEN; kanıt k1-okuma-m13 195/195):
--   [B1] BELGE BAĞI — m19__belge_carileri(): oturumdaki kullanıcının SUNUCUDA OKUYABİLDİĞİ belgelerin carileri:
--          · stk_fis (cari_id): stk_fis okuma kuralı (aşağıdaki [S7] dahil) — m13_fis_gorur ile AYNI ifade (bayraklar sorgu başına bir kez);
--          · stk2_fatura (cari_id): stk2_m8_okur(tür) — fatura okuma kuralı (M8);
--          · stk2_sevk (cari_id; irsaliye / sevk): stk2_a5_okur() — sevk okuma kuralı (M5 A5);
--          · siparisler (cari_id): YALNIZ Sipariş görüntüleme varsa (sipariş satırı bugün herkese açık; bu açıklık yetki kanıtı SAYILMAZ).
--        Sayılmayanlar (daha dar; seçim): eski `faturalar` (json; maskeli işlevle okunur), stk2_kabul (alış teslim alma; görünümü herkese
--        açık → kanıt sayılamaz), stk2_mali_fis (doğrudan okuma hakkı yok), car_hareket (fiş başlığı stk_fis üstünden sayılır).
--   [S-1] Fişler görüntüleme: fatura alıcı bilgisi (telefon, vergi_no, adres, ek{resmiUnvan, vergiDairesi, tckn, il, ilce, eposta,
--         efaturaMukellef, efaturaEtiket}) YALNIZ [B1]'deki carilerde (satır başına; eskiden bütün cariler).
--   [S-2] Stok görüntüleme: adres + ek{subeler} YALNIZ [B1]'deki carilerde (eskiden bütün cariler).
--   [RU]  resmiUnvan herkese açık ek anahtarlarından ÇIKTI: Cari görüntüleme (tam) ya da [S-1] (belgeye bağlı Fişler yetkilisi).
--         Öteki kullanıcılar kısa unvan + kodla arar (005 / 239 / 339 resmi unvan yoksa kısa unvanı kullanır).
--   Yazma koruması M1301 aynı bayraklarla (belge bağı satırın ESKİ kimliğiyle): görmediği alan (artık resmiUnvan dahil) değiştirilemez.
--   [S7] Para fişi başlığı Sipariş görüntüleme ile YALNIZ siparişe bağlıysa (siparis_id dolu) okunur; "tür = Satış" tek başına yetmez
--        (M13'te siparişsiz Satış fişi her Sipariş görüntüleyene açıktı — tek gerçekten geniş kalan S-7 dalı). Üretim dalı ve stok ailesi
--        AYNEN (stok ailesi: yazma M2003 ile kapalı, pilotta satır sayısı önkoşulla 0 doğrulanır).
--   [HC]  HIZLI CARİ: YENİ cari satırı Cari kaydetme yetkisi ister (m19_cari_ekleme_koru, BEFORE INSERT). b3a2'nin "Sipariş / Stok
--         kaydetme ile yalnız unvan + tip" istisnası bu tetikle KAPANIR (b3a2 gövdesi değişmedi; ret b3a2_red → KR040, istemcinin bildiği
--         kalıcı ret). Mevcut satıra upsert (merge-duplicates) yeni satır değildir → güncelleme tetiklerine kalır. JWT'siz / service_role /
--         Yönetici serbest (b3a2_serbest). Site kaydı onayı (22, kurulu değil) da yeni cari açar → aynı kural (Cari kaydetme) geçerli olur.
--   [EH]  ESKİ STOK HAREKETİ (stk_hareket): authenticated için kısıtlayıcı "okuma yok" satır kuralı (m19_okuma, false). İstemci yolları
--         (045 stok_hareketleri, 078 uretimAdimiSunucudaGecerliMi, varyantlar → stk_stok) hata almadan BOŞ okur — tablo zaten boş (bu dosya
--         satır varsa DURUR: veri taşıma yok, ayrı karar). Kullanılmayan sahip-çalışır görünüm stk2_eski_bakiye_v'nin authenticated okuma
--         hakkı kaldırılır (istemcide yok — src taraması; satır kuralını sahip olarak atlıyordu).
--   [YH]  YENİ STOK HAREKETİ (stk2_hareket; miktar + konum): m19__stk2_fis_gorur(fiş) = Stok görüntüleme
--         ∨ (fiş üretime bağlı — stk2_uretim_islem / stk2_uretim_islem_fis / stk2_usta_hareket — ∧ Üretim görüntüleme)
--         ∨ (fiş siparişe bağlı — stk2_sevk / stk2_sevk_satir — ∧ Sipariş görüntüleme). Yönetici / JWT'siz / service_role serbest (m13__gorur).
--         Uygulandığı yerler: stk2_hareket tablosu (kısıtlayıcı politika), sahip-çalışır görünümler stk2_hareket_v (satır),
--         stk2_fis_kullanim_v (iki fiş de), stk2_fis_v (hareketten gelen satir_sayisi / depolar → yetkisizde null; başlık satırı aynen).
--         Değişmeyenler (kendi kuralları ya da hareket ayrıntısı yok): fatura / sevk satır görünümleri (M5 / M8 security_barrier kuralları),
--         stk2_ihtiyac_v (ihtiyaç toplamı), stk2_denetim_v / a2 / a5 (yalnız tutarlılık sayıları: kod, açıklama, sayı).
-- SEÇİMLER (Claude; kullanıcı kararı değil): [B1] belge listesi ve sayılmayanlar; [S7]'nin "siparis_id dolu" ölçütü; [YH] bağ tabloları ve
--   stk2_fis_v'de başlığın kalıp yalnız hareket alanlarının gizlenmesi; [HC] ret kodu KR040.
-- BİLİNEN SINIRLAR (ölçülmedi / bu pakette değişmedi — 249 §16.14): stok bakiyeleri (stk_bakiye, stk2_bakiye_v), usta / fire / tahsis /
--   yolda tabloları (stk2_usta_hareket, stk2_uretim_fire, stk_tahsis …) ve stk2_fis başlığındaki kaynak / hedef depo herkese açık kalır.

do $$
declare v text; f text; beklenen jsonb := jsonb_build_object(
  'public.cariler_oku(text[],integer,integer,text[])', 'aa1e301b7ee6096c3a23cd261692438b',
  'public.m13_cari_yazma_koru()', '78ee7d7a4f6535c79366e88f48ce7211',
  'public.m13__cari_ek_izinli(boolean,boolean)', 'e6c60c957ec3d916b31250dc0b836811',
  'public.m13_fis_gorur(text,text,text,text)', '1377dd627aecc65ca3d3a37d389cce07');
  n bigint;
begin
  if to_regprocedure('public.onay_karar_uygula(jsonb)') is null or to_regprocedure('public.m13__gorur(text[])') is null
     or to_regprocedure('public.stk2_a5_okur()') is null or to_regprocedure('public.stk2_m8_okur(text)') is null
     or to_regprocedure('public.b3a2_red(text,text)') is null or to_regprocedure('public.b3a2_serbest()') is null
     or to_regclass('public.stk2_hareket') is null or to_regclass('public.stk2_sevk') is null or to_regclass('public.stk2_fatura') is null
     or to_regclass('public.stk2_uretim_islem_fis') is null or to_regclass('public.stk2_usta_hareket') is null then
    raise exception 'M19 önkoşulu eksik: M12 … M18 (P-7) / M5 / M8 / b3a2 yok. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  for f in select jsonb_object_keys(beklenen) loop
    select md5(prosrc) into v from pg_proc where oid = to_regprocedure(f);
    if v is null or (v <> beklenen ->> f and (select position('M19:' in prosrc) from pg_proc where oid = to_regprocedure(f)) = 0) then
      raise exception 'M19 önkoşulu: % beklenen (M13) hâlde değil (md5 %). Hiçbir şey değişmedi.', f, coalesce(v, 'yok') using errcode = '55000';
    end if;
  end loop;
  if not exists (select 1 from pg_policy where polrelid = 'public.stk_fis'::regclass and polname = 'm13_okuma') then
    raise exception 'M19 önkoşulu: stk_fis m13_okuma politikası yok. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  -- [EH] Eski stok hareketi BOŞ olmalı: veri taşımıyoruz; satır varsa okumayı kapatmak veri gizler — ayrı karar (kullanıcı: "0 değilse dur").
  select count(*) into n from public.stk_hareket;
  if n <> 0 then
    raise exception 'M19 DUR: stk_hareket % satır (0 bekleniyordu). Eski stok hareketi okuması kapatılmadı; ayrı karar gerekir. Hiçbir şey değişmedi.', n
      using errcode = '55000';
  end if;
end $$;

-- ── [B1] BELGE BAĞI ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- Definer (belge tablolarının çoğunda authenticated doğrudan okuma hakkı yok); YALNIZ kendi erişimini söyler: dönen cari kimlikleri
-- kullanıcının zaten okuyabildiği belgelerden. Yetki bayrakları sorgu başına bir kez (satır başına yetki_var_mi yok).
-- stk_fis dalı m13_fis_gorur ile AYNI ifade (sınama ikisini satır satır karşılaştırır).
create or replace function public.m19__belge_carileri()
returns setof text language sql stable security definer set search_path = public as $$
  -- M19: erişilebilen belgelerin carileri
  with y as (select public.m13__gorur(array['cari', 'muhasebe', 'fisler']) cmf, public.m13__gorur(array['siparis']) sp,
                    public.m13__gorur(array['uretim']) ur, public.m13__gorur(array['stok', 'fisler', 'uretim', 'siparis', 'cari', 'muhasebe']) sa,
                    coalesce(public.stk2_m8_okur('satis'), false) m8s, coalesce(public.stk2_m8_okur('alis'), false) m8a,
                    coalesce(public.stk2_a5_okur(), false) a5)
  select f.cari_id from public.stk_fis f, y
   where f.cari_id is not null
     and case when f.aile = 'para' then y.cmf or (f.siparis_id is not null and y.sp) or (f.uretim_id is not null and y.ur) else y.sa end
  union
  select x.cari_id from public.stk2_fatura x, y where x.cari_id is not null and case when x.tur = 'satis' then y.m8s else y.m8a end
  union
  select s.cari_id from public.stk2_sevk s, y where y.a5 and s.cari_id is not null
  union
  select p.cari_id from public.siparisler p, y where y.sp and p.cari_id is not null
$$;
revoke all on function public.m19__belge_carileri() from public, anon, authenticated;

-- ── [RU] Görünür ek anahtarları: resmiUnvan fatura bilgisine taşındı ────────────────────────────────────────────────────────────────
create or replace function public.m13__cari_ek_izinli(p_fatura boolean, p_sevk boolean)
returns text[] language sql immutable set search_path = public as $$
  -- M19: resmiUnvan yalnız fatura bayrağıyla (belgeye bağlı Fişler) — Cari görüntüleme tam satırı zaten görür
  select array['fiyatGrubuId', 'altTip', 'ulke', '__yz']
         || case when p_fatura then array['resmiUnvan', 'vergiDairesi', 'tckn', 'il', 'ilce', 'eposta', 'efaturaMukellef', 'efaturaEtiket'] else '{}'::text[] end
         || case when p_sevk then array['subeler'] else '{}'::text[] end
$$;
revoke all on function public.m13__cari_ek_izinli(boolean, boolean) from public, anon, authenticated;

-- ── [S-1] [S-2] cariler_oku: bayraklar SATIR başına belge bağıyla ───────────────────────────────────────────────────────────────────
create or replace function public.cariler_oku(p_sutunlar text[] default null, p_sinir integer default null, p_atla integer default 0,
                                              p_idler text[] default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t boolean; fa boolean; sv boolean; rs boolean;
begin
  -- M13: cari okuma (kişisel bilgi Cari görüntüleme ister)
  -- M19: fatura alıcı bilgisi (S-1) ve sevk adresi (S-2) yalnız erişilebilen belgenin carisinde; p_idler ile ilgisiz cari istemek bilgi vermez
  perform public.mg__oturum_denetle();
  t := public.m13__gorur(array['cari']); fa := public.m13__gorur(array['fisler']); sv := public.m13__gorur(array['stok']);
  rs := public.m13__gorur(array['uretim', 'siparis']);
  return coalesce((select jsonb_agg(public.m13_cari_maskele(
           case when p_sutunlar is null then c.j
                else (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(c.j) e
                       where e.key = 'id' or e.key = any (p_sutunlar)) end, t, fa and c.bagli, sv and c.bagli, rs) order by c.id)
    from (select x.id, to_jsonb(x) j,
                 (not t and (fa or sv) and x.id in (select b from public.m19__belge_carileri() b)) bagli
            from public.cariler x where p_idler is null or x.id = any (p_idler) order by x.id
           offset greatest(coalesce(p_atla, 0), 0) limit p_sinir) c), '[]'::jsonb);
end $$;
revoke all on function public.cariler_oku(text[], integer, integer, text[]) from public, anon;
grant execute on function public.cariler_oku(text[], integer, integer, text[]) to authenticated;

create or replace function public.m13_cari_yazma_koru()
returns trigger language plpgsql security definer set search_path = public as $$
declare fa boolean; sv boolean; rs boolean; bagli boolean := false;
begin
  -- M13: görmediği cari alanını değiştiremez (M1301)
  -- M19: S-1 / S-2 bayrakları okumayla aynı belge bağıyla (satırın eski kimliği)
  if public.m13__gorur(array['cari']) then return new; end if;
  fa := public.m13__gorur(array['fisler']); sv := public.m13__gorur(array['stok']); rs := public.m13__gorur(array['uretim', 'siparis']);
  if fa or sv then bagli := exists (select 1 from public.m19__belge_carileri() b where b = old.id); end if;
  fa := fa and bagli; sv := sv and bagli;
  if public.m13__cari_gizli_kisim(to_jsonb(old), fa, sv, rs) is distinct from public.m13__cari_gizli_kisim(to_jsonb(new), fa, sv, rs) then
    raise exception 'M1301: Cari kartının görme yetkiniz olmayan bilgisi (iletişim / kimlik / adres) değiştirilemez; kayıt yazılmadı.'
      using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.m13_cari_yazma_koru() from public, anon, authenticated;

-- ── [HC] Yeni cari: Cari kaydetme ───────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.m19_cari_ekleme_koru()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- M19: yeni cari kartı Cari kaydetme ister (hızlı ekleme dahil)
  if public.b3a2_serbest() then return new; end if;
  -- Upsert (merge-duplicates) mevcut satırda yeni kart açmaz: BEFORE INSERT çakışmadan önce çalışır, güncelleme tetikleri ayrıca denetler.
  if exists (select 1 from public.cariler c where c.id = new.id) then return new; end if;
  if public.yetki_var_mi(array['cari'], 'kaydetme') then return new; end if;
  perform public.b3a2_red('yeni cari kartı (' || coalesce(new.unvan, '') || ')', 'cari: kaydetme');
  return null;
end $$;
revoke all on function public.m19_cari_ekleme_koru() from public, anon, authenticated;
drop trigger if exists m19_cari_ekleme_koru on public.cariler;
create trigger m19_cari_ekleme_koru before insert on public.cariler for each row execute function public.m19_cari_ekleme_koru();

-- ── [S7] Para fişi: Sipariş görüntüleme yalnız siparişe bağlı fişte ─────────────────────────────────────────────────────────────────
create or replace function public.m13_fis_gorur(p_aile text, p_tur text, p_siparis_id text, p_uretim_id text)
returns boolean language sql stable security definer set search_path = public as $$
  -- M13: fiş başlığı
  -- M19: "tür = Satış" tek başına Sipariş görüntüleyene açmaz (S-7)
  select case when p_aile = 'para'
              then public.m13__gorur(array['cari', 'muhasebe', 'fisler'])
                   or (p_siparis_id is not null and public.m13__gorur(array['siparis']))
                   or (p_uretim_id is not null and public.m13__gorur(array['uretim']))
              else public.m13__gorur(array['stok', 'fisler', 'uretim', 'siparis', 'cari', 'muhasebe']) end
$$;
revoke all on function public.m13_fis_gorur(text, text, text, text) from public, anon, authenticated;
drop policy if exists m13_okuma on public.stk_fis;
create policy m13_okuma on public.stk_fis as restrictive for select to authenticated
  using (case when aile = 'para'
              then (select public.m13__gorur(array['cari', 'muhasebe', 'fisler']))
                   or (siparis_id is not null and (select public.m13__gorur(array['siparis'])))
                   or (uretim_id is not null and (select public.m13__gorur(array['uretim'])))
              else (select public.m13__gorur(array['stok', 'fisler', 'uretim', 'siparis', 'cari', 'muhasebe'])) end);

-- ── [EH] Eski stok hareketi: okuma yok ──────────────────────────────────────────────────────────────────────────────────────────────
drop policy if exists m19_okuma on public.stk_hareket;
create policy m19_okuma on public.stk_hareket as restrictive for select to authenticated using (false);
revoke select on public.stk2_eski_bakiye_v from authenticated;

-- ── [YH] Yeni stok hareketi: Stok ya da ilgili Üretim / Sipariş görüntüleme ─────────────────────────────────────────────────────────
create or replace function public.m19__stk2_fis_gorur(p_fis text)
returns boolean language sql stable security definer set search_path = public as $$
  -- M19: stok hareketi (miktar / konum) okuma
  select public.m13__gorur(array['stok'])
      or (public.m13__gorur(array['uretim'])
          and (exists (select 1 from public.stk2_uretim_islem_fis x where x.fis_id = p_fis)
               or exists (select 1 from public.stk2_uretim_islem i where i.fis_id = p_fis)
               or exists (select 1 from public.stk2_usta_hareket u where u.fis_id = p_fis)))
      or (public.m13__gorur(array['siparis'])
          and (exists (select 1 from public.stk2_sevk s where s.fis_id = p_fis)
               or exists (select 1 from public.stk2_sevk_satir s where s.fis_id = p_fis)))
$$;
revoke all on function public.m19__stk2_fis_gorur(text) from public, anon;
grant execute on function public.m19__stk2_fis_gorur(text) to authenticated;   -- politika ifadesi çağırır; yalnız kendi erişimini söyler

drop policy if exists m19_okuma on public.stk2_hareket;
create policy m19_okuma on public.stk2_hareket as restrictive for select to authenticated
  using ((select public.m13__gorur(array['stok'])) or public.m19__stk2_fis_gorur(fis_id));

-- Sahip-çalışır görünümler (tablo kuralını sahip olarak atlarlar): kural görünümün İÇİNDE. Sütunlar / sıra / türler aynen (create or replace).
create or replace view public.stk2_hareket_v as
 SELECT h.id, h.fis_id, h.donem_id, h.satir_no, h.varyant_id, h.urun_id, u.ad AS urun_ad, v.renk_id, r.ad AS renk_ad, r.kod AS renk_kod,
    v.olcu_id, o.ad AS olcu_ad, h.depo_id, d.ad AS depo_ad, h.girilen_miktar, h.girilen_birim_id, bg.ad AS girilen_birim_ad, h.katsayi,
    h.miktar, a.ana_birim_id, ba.ad AS ana_birim_ad, h.iptal
   FROM stk2_hareket h
     LEFT JOIN stk_varyant v ON v.id = h.varyant_id
     LEFT JOIN urunler u ON u.id = h.urun_id
     LEFT JOIN stk_renk r ON r.id = v.renk_id
     LEFT JOIN stk_olcu o ON o.id = v.olcu_id
     JOIN stk_depo d ON d.id = h.depo_id
     JOIN birim bg ON bg.id = h.girilen_birim_id
     LEFT JOIN urun_stok_ayar a ON a.urun_id = h.urun_id
     LEFT JOIN birim ba ON ba.id = a.ana_birim_id
  WHERE public.m19__stk2_fis_gorur(h.fis_id);

create or replace view public.stk2_fis_kullanim_v as
 SELECT g.fis_id AS giris_fis_id, c.fis_id AS kullanan_fis_id, fc.no AS kullanan_fis_no, sum(k.miktar) AS miktar
   FROM stk_kaynak_bag k
     JOIN stk2_hareket g ON g.id = k.giris_hareket_id
     JOIN stk2_hareket c ON c.id = k.cikis_hareket_id
     JOIN stk2_fis fc ON fc.id = c.fis_id
  WHERE NOT k.cozuldu AND g.fis_id <> c.fis_id AND public.m19__stk2_fis_gorur(g.fis_id) AND public.m19__stk2_fis_gorur(c.fis_id)
  GROUP BY g.fis_id, c.fis_id, fc.no;

create or replace view public.stk2_fis_v as
 SELECT f.id, f.no, f.tur, f.donem_id, f.istek, f.olusturma, f.kaynak_depo_id, dk.ad AS kaynak_depo_ad, f.hedef_depo_id, dh.ad AS hedef_depo_ad,
    f.neden_id, n.ad AS neden_ad, f.aciklama, f.islem_grubu, f.iptal, f.iptal_zamani, f.iptal_istek, f.iptal_neden_id, ni.ad AS iptal_neden_ad,
    f.iptal_aciklama,
    CASE WHEN public.m19__stk2_fis_gorur(f.id) THEN ( SELECT count(*) AS count FROM stk2_hareket h WHERE h.fis_id = f.id) END AS satir_sayisi,
    CASE WHEN public.m19__stk2_fis_gorur(f.id) THEN ( SELECT string_agg(DISTINCT d.ad, ', '::text) AS string_agg
           FROM stk2_hareket h JOIN stk_depo d ON d.id = h.depo_id WHERE h.fis_id = f.id) END AS depolar
   FROM stk2_fis f
     LEFT JOIN stk_depo dk ON dk.id = f.kaynak_depo_id
     LEFT JOIN stk_depo dh ON dh.id = f.hedef_depo_id
     LEFT JOIN stk2_neden n ON n.id = f.neden_id
     LEFT JOIN stk2_neden ni ON ni.id = f.iptal_neden_id;
